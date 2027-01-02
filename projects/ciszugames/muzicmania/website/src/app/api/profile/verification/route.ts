import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 120 });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Cuenta verificada es una etiqueta manual (`verified` u `official`) otorgada
 * por el equipo. El rango OFICIAL va junto al verificado como "VERIFICADO
 * OFICIAL". Se devuelven emailVerified/2FA como información de seguridad, pero
 * no otorgan la etiqueta por sí solos.
 */
export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ verified: false, error: 'rate_limited' }, { status: 429 });
  const userId = (req.nextUrl.searchParams.get('userId') || '').trim();
  if (!UUID_RE.test(userId)) return NextResponse.json({ verified: false, error: 'invalid_user' }, { status: 400 });
  try {
    const admin = adminClient() as any;
    const [{ data: profile }, { data: otp }, { data: factors }, { data: tags }] = await Promise.all([
      admin.schema('muzicmania').from('profiles').select('email_verified').eq('id', userId).maybeSingle(),
      admin.schema('public').from('two_factor_settings').select('enabled').eq('user_id', userId).eq('website', 'muzicmania').maybeSingle(),
      admin.schema('internal').from('mfa_factors').select('id').eq('user_id', userId).eq('site', 'muzicmania').not('confirmed_at', 'is', null).is('disabled_at', null).limit(1),
      admin.schema('public').from('account_tags').select('tag').eq('user_id', userId),
    ]);
    const emailVerified = profile?.email_verified === true;
    const has2fa = otp?.enabled === true || (Array.isArray(factors) && factors.length > 0);
    const tagSet = new Set(((tags ?? []) as Array<{ tag?: string }>).map((row) => String(row.tag ?? '').trim().toLowerCase()));
    const official = tagSet.has('official');
    const verified = official || tagSet.has('verified');
    return NextResponse.json(
      { verified, official, emailVerified, twoFactorEnabled: has2fa },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch {
    return NextResponse.json({ verified: false, official: false, emailVerified: false, twoFactorEnabled: false }, { status: 200 });
  }
}
