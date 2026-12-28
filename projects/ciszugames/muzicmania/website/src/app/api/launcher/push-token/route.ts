import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient } from '../../auth/2fa/_lib';
import { launcherSecret, verifyLauncherToken } from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });

const schema = z.object({
  token: z.string().trim().min(20).max(4096),
  platform: z.enum(['android', 'ios']).default('android'),
  app_version: z.string().trim().max(40).optional(),
});

function verifyToken(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;
  const secret = launcherSecret();
  if (!secret) return null;
  return verifyLauncherToken(header.slice('Bearer '.length).trim(), secret);
}

function clientIp(request: Request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

/** Registra o actualiza el token FCM/APNs del dispositivo para el usuario de la sesión móvil. */
export async function POST(request: NextRequest) {
  const userId = verifyToken(request);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const rl = limiter.allow(clientIp(request));
  if (!rl.allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetInMs / 1000)) } });
  }
  const parsed = await parseJsonBody(request, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  const admin = adminClient() as any;
  const now = new Date().toISOString();
  const { error } = await admin.schema('muzicmania').from('mobile_push_tokens').upsert({
    token: parsed.data.token,
    user_id: userId,
    platform: parsed.data.platform,
    app_version: parsed.data.app_version ?? null,
    updated_at: now,
  }, { onConflict: 'token' });
  if (error) return NextResponse.json({ error: 'push_token_save_failed' }, { status: 500 });
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}

/** Elimina el token del dispositivo (logout o notificaciones desactivadas). */
export async function DELETE(request: NextRequest) {
  const userId = verifyToken(request);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const rl = limiter.allow(clientIp(request));
  if (!rl.allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetInMs / 1000)) } });
  }
  const parsed = await parseJsonBody(request, schema.pick({ token: true }));
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  const admin = adminClient() as any;
  const { error } = await admin.schema('muzicmania').from('mobile_push_tokens')
    .delete()
    .eq('token', parsed.data.token)
    .eq('user_id', userId);
  if (error) return NextResponse.json({ error: 'push_token_delete_failed' }, { status: 500 });
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
