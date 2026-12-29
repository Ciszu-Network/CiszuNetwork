import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';
import { checkContentGuard } from '@/lib/automodServer';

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
  'audio/wave': 'wav',
  'audio/mp4': 'm4a',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/aacp': 'aac',
};
const IMAGE_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};
const EXT_TO_MIME: Record<string, string> = {
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  opus: 'audio/opus',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

function ascii(bytes: Uint8Array, start: number, length: number): string {
  let out = '';
  for (let i = start; i < Math.min(bytes.length, start + length); i += 1) out += String.fromCharCode(bytes[i]);
  return out;
}

function sniffAudioMime(bytes: Uint8Array): string {
  if (bytes.length < 4) return '';
  const head = ascii(bytes, 0, 12);
  if (head.startsWith('OggS')) return 'audio/ogg';
  if (head.startsWith('RIFF') && ascii(bytes, 8, 4) === 'WAVE') return 'audio/wav';
  if (ascii(bytes, 4, 4) === 'ftyp') return 'audio/mp4';
  if (head.startsWith('ID3')) return 'audio/mpeg';
  if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) {
    // Cabecera ADTS AAC (layer 00) vs MPEG audio.
    const layer = (bytes[1] >> 1) & 0x03;
    return layer === 0 ? 'audio/aac' : 'audio/mpeg';
  }
  if (head.startsWith('fLaC')) return 'audio/flac';
  return '';
}

function sniffImageMime(bytes: Uint8Array): string {
  if (bytes.length < 12) return '';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') return 'image/webp';
  return '';
}

function hasAudioMagic(bytes: Uint8Array, mime: string): boolean {
  if (bytes.length < 4) return false;
  if (mime === 'audio/mpeg' || mime === 'audio/mp3') {
    return ascii(bytes, 0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
  }
  if (mime === 'audio/ogg' || mime === 'audio/opus') return ascii(bytes, 0, 4) === 'OggS';
  if (mime === 'audio/wav' || mime === 'audio/x-wav' || mime === 'audio/wave') return ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WAVE';
  if (mime === 'audio/mp4' || mime === 'audio/m4a' || mime === 'audio/x-m4a') return ascii(bytes, 4, 4) === 'ftyp';
  if (mime === 'audio/aac' || mime === 'audio/aacp') return ascii(bytes, 0, 3) === 'ID3' || bytes[0] === 0xff;
  return false;
}

function resolveMime(file: File, bytes: Uint8Array, kindHint: 'audio' | 'cover' | ''): string {
  const declared = String(file.type || '').split(';')[0].trim().toLowerCase();
  const ext = (file.name.split('.').pop() || '').trim().toLowerCase();
  const byExt = EXT_TO_MIME[ext] || '';
  const sniffed = sniffAudioMime(bytes) || sniffImageMime(bytes);
  const candidates = [declared, byExt, sniffed].filter(Boolean);
  if (kindHint === 'audio') {
    return candidates.find((mime) => Boolean(AUDIO_TYPES[mime])) || sniffed || declared || byExt;
  }
  return candidates.find((mime) => Boolean(IMAGE_TYPES[mime])) || sniffed || declared || byExt;
}

function jsonError(error: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error, ...extra }, { status });
}

export async function POST(req: NextRequest) {
  try {
    const user = await authenticate(req);
    if (!user) return jsonError('unauthorized', 401, { message: 'Inicia sesión para subir archivos.' });

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    if (!limiter.allow(ip).allowed) return jsonError('rate_limited', 429, { message: 'Demasiadas subidas seguidas. Espera un momento.' });

    const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
    const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    if (!supabaseUrl || !serviceKey) {
      return jsonError('storage_unavailable', 500, { message: 'El almacenamiento de archivos no está configurado en el servidor.' });
    }

    const admin = adminClient() as any;
    if (await isBotAccount(admin, user.userId)) {
      return jsonError('bot_account_restricted', 403, { message: 'Las cuentas bot no pueden subir archivos.' });
    }
    const guard = await checkContentGuard(admin, user.userId);
    if (!guard.ok) {
      return jsonError('automod_restricted', 403, { message: guard.message, sanction: guard.sanction ?? null });
    }

    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return jsonError('file_required', 400, { message: 'No se recibió el archivo.' });
    const purposeParam = String(req.nextUrl.searchParams.get('purpose') || form.get('purpose') || 'level').toLowerCase();
    const purpose = purposeParam === 'album' ? 'album' : 'level';
    const kindParam = String(form.get('kind') || '').toLowerCase();
    const kindHint: 'audio' | 'cover' | '' = kindParam === 'audio' ? 'audio' : kindParam === 'cover' || purpose === 'album' ? 'cover' : '';
    if (file.size <= 0) return jsonError('empty_file', 400, { message: 'El archivo está vacío.' });

    const initial = new Uint8Array(await file.arrayBuffer());
    const detectedMime = resolveMime(file, initial, kindHint);
    const audioExt = AUDIO_TYPES[detectedMime];
    const imageExt = IMAGE_TYPES[detectedMime];
    const kind = kindHint || (audioExt ? 'audio' : imageExt ? 'cover' : '');
    if (!kind) {
      return jsonError('invalid_file_type', 400, {
        message: `Tipo de archivo no permitido (${detectedMime || 'desconocido'}). Audio: MP3, OGG, OPUS, WAV, M4A, AAC · Imagen: PNG, JPG, WebP.`,
      });
    }
    if (kind === 'audio' && purpose === 'album') return jsonError('album_cover_only', 400, { message: 'Los álbumes solo aceptan portada de imagen.' });
    const ext = kind === 'audio' ? audioExt : imageExt;
    if (!ext) {
      return jsonError('invalid_file_type', 400, {
        message: kind === 'audio'
          ? 'Formato de audio no permitido. Usa MP3, OGG, OPUS, WAV, M4A o AAC.'
          : 'Formato de imagen no permitido. Usa PNG, JPG o WebP.',
      });
    }
    if (kind === 'audio' && file.size > MAX_AUDIO_BYTES) {
      return jsonError('file_too_large', 413, { max_mb: 25, message: 'El audio supera el límite de 25 MB.' });
    }
    if (kind === 'cover' && file.size > MAX_IMAGE_BYTES) {
      return jsonError('file_too_large', 413, { max_mb: 3, message: 'La imagen supera el límite de 3 MB.' });
    }

    const folder = purpose === 'album' ? 'albums/covers' : kind === 'audio' ? 'levels/audio' : 'levels/covers';
    let bytes = initial;
    let finalMime = detectedMime;
    let finalExt = ext;
    if (kind === 'cover') {
      // Import dinámico: sharp solo se carga para imágenes y no rompe la subida de audio
      // en entornos serverless donde el binario nativo no está disponible.
      let sanitized: { buffer: Buffer; contentType: string; ext: string } | null = null;
      try {
        const { sanitizeUploadedImage } = await import('@/lib/imageAutomod');
        sanitized = await sanitizeUploadedImage(Buffer.from(bytes), detectedMime, 'cover');
      } catch (cause) {
        return jsonError('image_processing_unavailable', 500, {
          message: `No se pudo procesar la imagen en el servidor: ${cause instanceof Error ? cause.message : 'error desconocido'}`,
        });
      }
      if (!sanitized) {
        return jsonError('invalid_image', 400, { message: 'La imagen no es válida o no cumple los límites de seguridad.' });
      }
      bytes = new Uint8Array(sanitized.buffer);
      finalMime = sanitized.contentType;
      finalExt = sanitized.ext;
    } else if (!hasAudioMagic(bytes, detectedMime)) {
      return jsonError('invalid_audio_file', 400, { message: 'El archivo no parece un audio válido (cabecera desconocida).' });
    }

    const objectPath = `${folder}/${user.userId}/${randomUUID()}.${finalExt}`;
    const uploadUrl = `${supabaseUrl}/storage/v1/object/${BUCKET}/${objectPath}`;
    let upload: Response;
    try {
      upload = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': finalMime || (kind === 'audio' ? 'audio/mpeg' : 'image/png'),
          'Cache-Control': '31536000',
          'x-upsert': 'false',
        },
        body: new Uint8Array(bytes),
      });
    } catch (cause) {
      return jsonError('upload_failed', 502, {
        message: `No se pudo conectar con el almacenamiento: ${cause instanceof Error ? cause.message : 'error de red'}`,
      });
    }
    if (!upload.ok) {
      const detail = await upload.text().catch(() => '');
      return jsonError('upload_failed', 502, {
        message: 'El almacenamiento rechazó el archivo.',
        detail: detail.slice(0, 300),
      });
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
    const message = error instanceof Error ? error.message : 'upload_failed';
    return jsonError('upload_failed', 500, { message: message || 'No se pudo completar la subida.' });
  }
}
