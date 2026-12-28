import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 120 });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Cuenta verificada = email confirmado + 2FA activo en MuzicMania.
 * El OTP por correo cuenta como 2FA cuando el usuario lo activó y confirmó su
 * primer código (two_factor_settings.enabled). El rango "OFICIAL" es aparte y
 * se otorga manualmente como tag de cuenta.
 */
export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ verified: false, error: 'rate_limited' }, { status: 429 });
  const userId = (req.nextUrl.searchParams.get('userId') || '').trim();
  if (!UUID_RE.test(userId)) return NextResponse.json({ verified: false, error: 'invalid_user' }, { status: 400 });
  try {
    const admin = adminClient() as any;
    const [{ data: profile }, { data: otp }, { data: factors }] = await Promise.all([
      admin.schema('muzicmania').from('profiles').select('email_verified').eq('id', userId).maybeSingle(),
      admin.schema('public').from('two_factor_settings').select('enabled').eq('user_id', userId).eq('website', 'muzicmania').maybeSingle(),
      admin.schema('internal').from('mfa_factors').select('id').eq('user_id', userId).eq('site', 'muzicmania').not('confirmed_at', 'is', null).is('disabled_at', null).limit(1),
    ]);
    const emailVerified = profile?.email_verified === true;
    const has2fa = otp?.enabled === true || (Array.isArray(factors) && factors.length > 0);
    return NextResponse.json(
      { verified: emailVerified && has2fa, emailVerified, twoFactorEnabled: has2fa },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch {
    return NextResponse.json({ verified: false, emailVerified: false, twoFactorEnabled: false }, { status: 200 });
  }
}
