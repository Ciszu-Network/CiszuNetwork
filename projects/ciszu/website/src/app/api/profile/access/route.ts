import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { createRateLimiter } from '@ciszunetwork/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Acceso restringido al perfil de Ciszuko Antony en Ciszu Network.
 * La contraseña vive únicamente en el vault (CISZU_PROFILE_PASSWORD) y se
 * valida en servidor; la cookie es HttpOnly y firmada con HMAC.
 */
const COOKIE_NAME = 'ciszu-profile-unlock';
const COOKIE_MAX_AGE = 12 * 60 * 60;
const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });

function getPassword(): string {
  return (process.env.CISZU_PROFILE_PASSWORD || '').trim();
}

function expectedToken(): string | null {
  const password = getPassword();
  if (!password) return null;
  return createHmac('sha256', password).update('ciszu-profile-access-v1').digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  try {
    return timingSafeEqual(ba, bb);
  } catch {
    return false;
  }
}

function isUnlocked(req: NextRequest): boolean {
  const expected = expectedToken();
  if (!expected) return false;
  const cookie = req.cookies.get(COOKIE_NAME)?.value ?? '';
  return Boolean(cookie) && safeEqual(cookie, expected);
}

export async function GET(req: NextRequest) {
  if (!getPassword()) {
    return NextResponse.json({ unlocked: false, configured: false }, { status: 503 });
  }
  return NextResponse.json(
    { unlocked: isUnlocked(req), configured: true },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) {
    return NextResponse.json({ ok: false, error: 'rate_limited' }, { status: 429 });
  }
  const password = getPassword();
  if (!password) {
    return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  }
  const body = (await req.json().catch(() => ({}))) as { password?: string };
  const provided = String(body.password ?? '');
  if (!provided || !safeEqual(provided, password)) {
    return NextResponse.json({ ok: false, error: 'invalid_password' }, { status: 401 });
  }
  const token = expectedToken();
  if (!token) return NextResponse.json({ ok: false, error: 'not_configured' }, { status: 503 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: COOKIE_MAX_AGE,
  });
  return res;
}
