import { NextResponse } from 'next/server';
import { checkBotId } from 'botid/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient } from '../../auth/2fa/_lib';
import { buildLauncherPayload, launcherSecret, validateStaffElevation, type LauncherProfile } from '../_lib';
import { getMuzicPremiumState } from '@/lib/premium/server';
import { recordDevice, requestDeviceContext } from '../../account/devices/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 15 });

/**
 * Cierra el login del launcher después de la capa 2.
 *
 * Recibe el access token que devolvió la verificación MFA y, si la cuenta es
 * staff, exige la clave `ELEV-`. Solo entonces entrega el payload final con
 * el `launcher_token`.
 */
export async function POST(request: Request) {
  try {
    const verification = await checkBotId();
    if (verification.isBot) {
      return NextResponse.json({ error: 'bot_detected' }, { status: 403 });
    }
  } catch {
    // Rate limit como segunda barrera.
  }
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = limiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as {
    accessToken?: string;
    staffCode?: string;
  } | null;
  const accessToken = body?.accessToken?.trim();
  const staffCode = body?.staffCode?.trim();
  if (!accessToken) {
    return NextResponse.json({ error: 'missing_session' }, { status: 400 });
  }

  const secret = launcherSecret();
  if (!secret) {
    return NextResponse.json({ error: 'launcher_login_unavailable' }, { status: 501 });
  }

  const admin = adminClient();
  const { data: auth, error } = await admin.auth.getUser(accessToken);
  if (error || !auth.user) {
    return NextResponse.json({ error: 'invalid_session' }, { status: 401 });
  }

  const { data: profile } = await admin
    .schema('muzicmania')
    .from('profiles')
    .select('username, display_name, avatar_url, role, label_skin, label_skin_animated, profile_frame')
    .eq('id', auth.user.id)
    .maybeSingle();

  const launcherProfile = (profile ?? null) as LauncherProfile | null;
  const role = String(launcherProfile?.role || '').toLowerCase();
  const staffError = await validateStaffElevation({
    userId: auth.user.id,
    role,
    staffCode,
    admin,
  });
  if (staffError) {
    return NextResponse.json({ error: staffError.error }, { status: staffError.status });
  }

  // Registro del dispositivo (launcher): historial + aviso de seguridad.
  const deviceCtx = requestDeviceContext(request);
  void recordDevice({ userId: auth.user.id, site: 'muzicmania', ...deviceCtx });

  const premium = await getMuzicPremiumState(auth.user.id);
  return NextResponse.json(buildLauncherPayload(auth.user.id, launcherProfile, secret, premium.entitlement.hasPremium), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
