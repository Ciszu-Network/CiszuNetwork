import { NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { authenticate, adminClient } from '../../auth/2fa/_lib';
import { recordDevice, requestDeviceContext } from './_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 15 });

/** Dispositivos conectados de la cuenta (historial por sesión). */
export async function GET(request: Request) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const admin = adminClient() as any;
    const { data, error } = await admin
      .schema('internal')
      .from('account_devices')
      .select('id, site, browser, os, device_type, ip, country, region, city, first_seen, last_seen')
      .eq('user_id', user.userId)
      .order('last_seen', { ascending: false })
      .limit(30);
    if (error) throw error;
    return NextResponse.json({ devices: data ?? [] }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'devices_error' },
      { status: 500 },
    );
  }
}

/** Registra (o refresca) el dispositivo actual con las cabeceras del request. */
export async function POST(request: Request) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const ctx = requestDeviceContext(request);
  const result = await recordDevice({ userId: user.userId, site: 'muzicmania', ...ctx });
  return NextResponse.json({ success: true, ...result }, { headers: { 'Cache-Control': 'no-store' } });
}
