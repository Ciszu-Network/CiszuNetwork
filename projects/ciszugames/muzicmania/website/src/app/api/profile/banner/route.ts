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

const limiter = createRateLimiter({ windowMs: 60_000, max: 8 });
const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

function storageClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return null;
  return { url, service, client: createClient(url, service) };
}

/** Lista los banners ya subidos por el usuario para reutilizarlos. */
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
  const { data: files, error } = await storage.client.storage.from('avatars').list(user.userId, {
    limit: 100,
    sortBy: { column: 'created_at', order: 'desc' },
  });
  if (error) return NextResponse.json({ error: 'list_failed' }, { status: 500 });
  const photoFiles = (files ?? []) as Array<{ name: string; created_at?: string | null; updated_at?: string | null }>;
  const photos = photoFiles
    .filter((file) => /\.(jpe?g|png|webp)$/i.test(file.name) && file.name.startsWith('banner-'))
    .map((file) => {
      const { data } = storage.client.storage.from('avatars').getPublicUrl(`${user.userId}/${file.name}`);
      return {
        name: file.name,
        url: data.publicUrl,
        created_at: file.created_at ?? file.updated_at ?? null,
      };
    });
  return NextResponse.json({ success: true, kind: 'banner', photos }, { headers: { 'Cache-Control': 'private, no-store' } });
}

/** Sube el banner a Storage y guarda la URL pública en el perfil (o aplica una URL confiable). */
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
  if (contentType.includes('application/json')) {
    const body = (await req.json().catch(() => ({}))) as { url?: string };
    const raw = String(body.url ?? '').trim();
    if (!raw || raw.length > 500 || !isTrustedImageUrl(raw)) {
      return NextResponse.json({ error: 'invalid_url' }, { status: 400 });
    }
    if (isForbiddenUrl(raw)) {
      return NextResponse.json({ error: 'forbidden_link', message: 'Automod bloqueó este enlace de imagen.' }, { status: 422 });
    }
    const { error } = await admin.schema('muzicmania').from('profiles').update({ banner_url: raw }).eq('id', user.userId);
    if (error) return NextResponse.json({ error: 'profile_update_failed' }, { status: 500 });
    return NextResponse.json({ banner_url: raw });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) return NextResponse.json({ error: 'file_required' }, { status: 400 });
  if (!TYPES[file.type]) return NextResponse.json({ error: 'invalid_file_type' }, { status: 400 });
  if (file.size <= 0 || file.size > 8 * 1024 * 1024) {
    return NextResponse.json({ error: 'invalid_file_size' }, { status: 400 });
  }

  const rawBuffer = Buffer.from(await file.arrayBuffer());
  const sanitized = await sanitizeUploadedImage(rawBuffer, file.type, 'banner');
  if (!sanitized) return NextResponse.json({ error: 'invalid_image', message: 'La imagen no es válida o no cumple los límites de seguridad.' }, { status: 400 });

  const storage = storageClient();
  if (!storage) return NextResponse.json({ error: 'storage_unavailable' }, { status: 500 });
  const path = `${user.userId}/banner-${Date.now()}.${sanitized.ext}`;
  const { error: uploadError } = await storage.client.storage.from('avatars').upload(path, sanitized.buffer, {
    contentType: sanitized.contentType,
    upsert: true,
  });
  if (uploadError) return NextResponse.json({ error: 'upload_failed' }, { status: 500 });

  const { data } = storage.client.storage.from('avatars').getPublicUrl(path);
  const bannerUrl = data.publicUrl;
  const { error } = await admin
    .schema('muzicmania')
    .from('profiles')
    .update({ banner_url: bannerUrl })
    .eq('id', user.userId);
  if (error) return NextResponse.json({ error: 'profile_update_failed' }, { status: 500 });

  return NextResponse.json({ banner_url: bannerUrl });
}
