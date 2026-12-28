import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';
import { checkContentGuard } from '@/lib/automodServer';
import { sanitizeUploadedImage } from '@/lib/imageAutomod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });
const BUCKET = 'muzicmania-community';
const AUDIO_TYPES: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/ogg': 'ogg',
  'audio/opus': 'opus',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
};
const IMAGE_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

function hasAudioMagic(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length < 4) return false;
  const ascii = (start: number, length: number) => String.fromCharCode(...bytes.slice(start, start + length));
  if (mime === 'audio/mpeg' || mime === 'audio/mp3') {
    return ascii(0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  }
  if (mime === 'audio/ogg' || mime === 'audio/opus') return ascii(0, 4) === 'OggS';
  if (mime === 'audio/wav' || mime === 'audio/x-wav') return ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WAVE';
  if (mime === 'audio/mp4' || mime === 'audio/m4a' || mime === 'audio/x-m4a') return ascii(4, 4) === 'ftyp';
  if (mime === 'audio/aac') return ascii(0, 3) === 'ID3' || bytes[0] === 0xff;
  return false;
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!supabaseUrl || !serviceKey) return NextResponse.json({ error: 'storage_unavailable' }, { status: 500 });

  try {
    const admin = adminClient() as any;
    if (await isBotAccount(admin, user.userId)) {
      return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden subir archivos.' }, { status: 403 });
    }
    const guard = await checkContentGuard(admin, user.userId);
    if (!guard.ok) {
      return NextResponse.json({ error: 'automod_restricted', message: guard.message, sanction: guard.sanction ?? null }, { status: 403 });
    }
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return NextResponse.json({ error: 'file_required' }, { status: 400 });
    const purposeParam = String(req.nextUrl.searchParams.get('purpose') || form.get('purpose') || 'level').toLowerCase();
    const purpose = purposeParam === 'album' ? 'album' : 'level';
    const kindParam = String(form.get('kind') || '').toLowerCase();
    const mime = String(file.type || '').toLowerCase();
    const audioExt = AUDIO_TYPES[mime];
    const imageExt = IMAGE_TYPES[mime];
    const kind = kindParam === 'audio' ? 'audio' : kindParam === 'cover' || purpose === 'album' ? 'cover' : audioExt ? 'audio' : imageExt ? 'cover' : '';
    if (!kind) return NextResponse.json({ error: 'invalid_file_type' }, { status: 400 });
    if (kind === 'audio' && purpose === 'album') return NextResponse.json({ error: 'album_cover_only' }, { status: 400 });
    const ext = kind === 'audio' ? audioExt : imageExt;
    if (!ext) return NextResponse.json({ error: 'invalid_file_type' }, { status: 400 });
    if (kind === 'audio' && file.size > MAX_AUDIO_BYTES) return NextResponse.json({ error: 'file_too_large', max_mb: 25 }, { status: 413 });
    if (kind === 'cover' && file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: 'file_too_large', max_mb: 3 }, { status: 413 });
    if (file.size <= 0) return NextResponse.json({ error: 'empty_file' }, { status: 400 });

    const folder = purpose === 'album' ? 'albums/covers' : kind === 'audio' ? 'levels/audio' : 'levels/covers';
    let bytes = new Uint8Array(await file.arrayBuffer());
    let finalMime = mime;
    let finalExt = ext;
    if (kind === 'cover') {
      const sanitized = await sanitizeUploadedImage(Buffer.from(bytes), mime, 'cover');
      if (!sanitized) {
        return NextResponse.json({ error: 'invalid_image', message: 'La imagen no es válida o no cumple los límites de seguridad.' }, { status: 400 });
      }
      bytes = new Uint8Array(sanitized.buffer);
      finalMime = sanitized.contentType;
      finalExt = sanitized.ext;
    } else if (kind === 'audio' && !hasAudioMagic(bytes, mime)) {
      return NextResponse.json({ error: 'invalid_audio_file', message: 'El archivo no parece un audio válido.' }, { status: 400 });
    }
    const objectPath = `${folder}/${user.userId}/${randomUUID()}.${finalExt}`;
    const uploadUrl = `${supabaseUrl}/storage/v1/object/${BUCKET}/${objectPath}`;
    const upload = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': finalMime || (kind === 'audio' ? 'audio/mpeg' : 'image/png'),
        'Cache-Control': '31536000',
        'x-upsert': 'false',
      },
      body: bytes,
    });
    if (!upload.ok) {
      const detail = await upload.text().catch(() => '');
      return NextResponse.json({ error: 'upload_failed', detail: detail.slice(0, 200) }, { status: 502 });
    }
    const url = `${supabaseUrl}/storage/v1/object/public/${BUCKET}/${objectPath}`;
    return NextResponse.json({
      success: true,
      url,
      path: objectPath,
      kind,
      purpose,
      name: file.name,
      size: file.size,
      content_type: finalMime,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'upload_failed' }, { status: 500 });
  }
}
