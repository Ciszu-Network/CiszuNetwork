import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { checkBotId } from 'botid/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { createLoginTicket, secondFactorState } from '@ciszunetwork/utils/mfa-server';
import { factorLabel } from '@ciszunetwork/utils/mfa-core';
import { adminClient } from '../../auth/2fa/_lib';
import { buildLauncherPayload, launcherSecret, validateStaffElevation } from '../_lib';
import { getMuzicPremiumState } from '@/lib/premium/server';
import { recordDevice, requestDeviceContext } from '../../account/devices/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });

/**
 * Login directo para el launcher (sin webview).
 *
 * Capa 1: email + contraseña contra Supabase.
 * Capa 2: si la cuenta tiene TOTP, passkey, SMS o OTP por email, NO se entrega
 *         sesión: se devuelve un ticket de un solo uso y los métodos activos.
 * Guard de staff: después de la capa 2, una clave `ELEV-` de un solo uso.
 */
export async function POST(request: Request) {
  try {
    const verification = await checkBotId();
    if (verification.isBot) {
      return NextResponse.json({ error: 'bot_detected' }, { status: 403 });
    }
  } catch {
    // Sin BotID disponible se mantiene el rate limit como segunda barrera.
  }
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = limiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limited' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetInMs / 1000)) } },
    );
  }

  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
    staffCode?: string;
  } | null;
  const email = body?.email?.trim();
  const password = body?.password;
  const staffCode = body?.staffCode?.trim();
  if (!email || !password) {
    return NextResponse.json({ error: 'missing_credentials' }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secret = launcherSecret();
  if (!url || !anon || !secret) {
    return NextResponse.json({ error: 'launcher_login_unavailable' }, { status: 501 });
  }

  const supabase = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: auth, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !auth.user || !auth.session) {
    return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .schema('muzicmania')
    .from('profiles')
    .select('username, display_name, avatar_url, role')
    .eq('id', auth.user.id)
    .maybeSingle();

  const role = String(profile?.role || '').toLowerCase();
  const state = await secondFactorState(auth.user.id, 'muzicmania').catch(() => null);

  if (state?.required) {
    const { ticket } = await createLoginTicket(auth.user.id, 'muzicmania', {
      access_token: auth.session.access_token,
      refresh_token: auth.session.refresh_token,
      expires_at: auth.session.expires_at,
    });
    return NextResponse.json(
      {
        mfa_required: true,
        ticket,
        factors: state.available.map((type) => ({ type, label: factorLabel(type) })),
        email_hint: email.replace(/^(.{2}).*(@.*)$/, '$1•••$2'),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const admin = adminClient();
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
  return NextResponse.json(buildLauncherPayload(auth.user.id, profile, secret, premium.entitlement.hasPremium), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
