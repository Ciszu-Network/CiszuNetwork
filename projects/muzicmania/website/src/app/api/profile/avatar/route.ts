import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { isTrustedImageUrl } from '@/lib/trustedImageHosts';
import { isForbiddenUrl } from '@/lib/automod';
import { checkContentGuard } from '@/lib/automodServer';
import { sanitizeUploadedImage } from '@/lib/imageAutomod';
import { isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });
const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

function storageClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return null;
  return { url, service, client: createClient(url, service) };
}

/** Lista las fotos/banners ya subidos por el usuario para reutilizarlos. */
export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (await isBotAccount(adminClient() as any, user.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden personalizar su perfil.' }, { status: 403 });
  }
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const storage = storageClient();
  if (!storage) return NextResponse.json({ error: 'storage_unavailable' }, { status: 500 });
  const kind = req.nextUrl.searchParams.get('kind') === 'banner' ? 'banner' : 'avatar';
  const { data: files, error } = await storage.client.storage.from('avatars').list(user.userId, {
    limit: 100,
    sortBy: { column: 'created_at', order: 'desc' },
  });
  if (error) return NextResponse.json({ error: 'list_failed' }, { status: 500 });
  const photoFiles = (files ?? []) as Array<{ name: string; created_at?: string | null; updated_at?: string | null }>;
  const photos = photoFiles
    .filter((file) => /\.(jpe?g|png|webp)$/i.test(file.name))
    .filter((file) => (kind === 'banner' ? file.name.startsWith('banner-') : !file.name.startsWith('banner-')))
    .map((file) => {
      const { data } = storage.client.storage.from('avatars').getPublicUrl(`${user.userId}/${file.name}`);
      return {
        name: file.name,
        url: data.publicUrl,
        created_at: file.created_at ?? file.updated_at ?? null,
      };
    });
  return NextResponse.json({ success: true, kind, photos }, { headers: { 'Cache-Control': 'private, no-store' } });
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const admin = adminClient() as any;
  if (await isBotAccount(admin, user.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden personalizar su perfil.' }, { status: 403 });
  }
  const guard = await checkContentGuard(admin, user.userId);
  if (!guard.ok) {
    return NextResponse.json({ error: 'automod_restricted', message: guard.message, sanction: guard.sanction ?? null }, { status: 403 });
  }
  const contentType = req.headers.get('content-type') ?? '';

  // Reutilizar una foto subida o usar un enlace externo confiable.
  if (contentType.includes('application/json')) {
    const body = (await req.json().catch(() => ({}))) as { url?: string };
    const raw = String(body.url ?? '').trim();
    if (!raw || raw.length > 500 || !isTrustedImageUrl(raw)) {
      return NextResponse.json({ error: 'invalid_url' }, { status: 400 });
    }
    if (isForbiddenUrl(raw)) {
      return NextResponse.json({ error: 'forbidden_link', message: 'Automod bloqueó este enlace de imagen.' }, { status: 422 });
    }
    const { error } = await admin.schema('muzicmania').from('profiles').update({ avatar_url: raw }).eq('id', user.userId);
    if (error) return NextResponse.json({ error: 'profile_update_failed' }, { status: 500 });
    return NextResponse.json({ avatar_url: raw });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'file_required' }, { status: 400 });
  if (!TYPES[file.type]) return NextResponse.json({ error: 'invalid_file_type' }, { status: 400 });
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) return NextResponse.json({ error: 'invalid_file_size' }, { status: 400 });

  const rawBuffer = Buffer.from(await file.arrayBuffer());
  const sanitized = await sanitizeUploadedImage(rawBuffer, file.type, 'avatar');
  if (!sanitized) return NextResponse.json({ error: 'invalid_image', message: 'La imagen no es válida o no cumple los límites de seguridad.' }, { status: 400 });

  const storage = storageClient();
  if (!storage) return NextResponse.json({ error: 'storage_unavailable' }, { status: 500 });
  const path = `${user.userId}/${Date.now()}.${sanitized.ext}`;
  const { error: uploadError } = await storage.client.storage.from('avatars').upload(path, sanitized.buffer, {
    contentType: sanitized.contentType,
    upsert: true,
  });
  if (uploadError) return NextResponse.json({ error: 'upload_failed' }, { status: 500 });
  const { data } = storage.client.storage.from('avatars').getPublicUrl(path);
  const avatarUrl = data.publicUrl;

  const { error } = await admin.schema('muzicmania').from('profiles').update({ avatar_url: avatarUrl }).eq('id', user.userId);
  if (error) return NextResponse.json({ error: 'profile_update_failed' }, { status: 500 });
  return NextResponse.json({ avatar_url: avatarUrl });
}
