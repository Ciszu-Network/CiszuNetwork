import { NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { isBotRequest } from '@/lib/botId';
import { adminClient } from '../../../auth/2fa/_lib';
import { buildLauncherPayload, launcherSecret } from '../../_lib';
import { getMuzicPremiumState } from '@/lib/premium/server';
import { recordDevice, requestDeviceContext } from '../../../account/devices/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 15 });

interface GoogleTokenInfo {
  aud?: string;
  iss?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  picture?: string;
  sub?: string;
  error_description?: string;
}

function allowedAudiences(): string[] {
  return [
    process.env.GOOGLE_MOBILE_SERVER_CLIENT_ID,
    process.env.GOOGLE_MOBILE_CLIENT_ID,
    process.env.GOOGLE_LOGIN_CLIENT_ID,
    process.env.GOOGLE_IOS_CLIENT_ID,
  ]
    .flatMap((value) => (value || '').split(','))
    .map((value) => value.trim())
    .filter(Boolean);
}

function sanitizeUsername(email: string, userId: string): string {
  const raw = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
  return raw.length >= 3 ? raw : `user_${userId.slice(0, 8)}`;
}

/**
 * Login nativo con Google para MuzicMania Mobile.
 * Recibe el ID token emitido por el selector de cuentas del teléfono
 * (Credential Manager en Android / ASWebAuthenticationSession en iOS),
 * lo verifica con Google y emite la misma sesión de launcher (token HMAC
 * de alcance limitado) que usa la web para el puente de sesión.
 */
export async function POST(request: Request) {
  if (await isBotRequest()) {
    return NextResponse.json({ error: 'bot_detected' }, { status: 403 });
  }
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = limiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const audiences = allowedAudiences();
  if (audiences.length === 0) {
    return NextResponse.json({ error: 'oauth_not_configured' }, { status: 501 });
  }
  const secret = launcherSecret();
  if (!secret) return NextResponse.json({ error: 'launcher_login_unavailable' }, { status: 501 });

  const body = (await request.json().catch(() => null)) as {
    id_token?: string;
    platform?: string;
    device_model?: string;
    app_version?: string;
  } | null;
  const idToken = body?.id_token?.trim();
  if (!idToken || idToken.length > 5000) {
    return NextResponse.json({ error: 'missing_id_token' }, { status: 400 });
  }

  let tokenInfo: GoogleTokenInfo | null = null;
  try {
    const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    tokenInfo = (await response.json().catch(() => null)) as GoogleTokenInfo | null;
    if (!response.ok) tokenInfo = null;
  } catch {
    tokenInfo = null;
  }
  if (!tokenInfo || tokenInfo.error_description) {
    return NextResponse.json({ error: 'google_token_invalid' }, { status: 401 });
  }
  const issuer = String(tokenInfo.iss || '');
  if (!/^accounts\.google\.com$|^https:\/\/accounts\.google\.com$/.test(issuer)) {
    return NextResponse.json({ error: 'google_token_invalid' }, { status: 401 });
  }
  if (!tokenInfo.aud || !audiences.includes(tokenInfo.aud)) {
    return NextResponse.json({ error: 'google_audience_mismatch' }, { status: 401 });
  }
  const email = String(tokenInfo.email || '').trim().toLowerCase();
  const verified = tokenInfo.email_verified === true || tokenInfo.email_verified === 'true';
  if (!email || !verified) {
    return NextResponse.json({ error: 'google_email_unverified' }, { status: 401 });
  }

  const admin = adminClient() as any;
  let profile = (
    await admin
      .schema('muzicmania')
      .from('profiles')
      .select('id, username, display_name, avatar_url, role, label_skin, label_skin_animated, profile_frame')
      .ilike('email', email)
      .maybeSingle()
  ).data as Record<string, unknown> | null;

  if (!profile) {
    let userId = '';
    const created = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: {
        username: sanitizeUsername(email, tokenInfo.sub || email),
        display_name: tokenInfo.name || email.split('@')[0],
        ...(tokenInfo.picture ? { avatar_url: tokenInfo.picture } : {}),
      },
      app_metadata: { provider: 'google', providers: ['google'] },
    });
    if (created?.data?.user?.id) {
      userId = String(created.data.user.id);
    } else {
      return NextResponse.json({ error: 'google_account_unavailable' }, { status: 500 });
    }
    const username = sanitizeUsername(email, userId);
    const insert = await admin.schema('muzicmania').from('profiles').insert({
      id: userId,
      username,
      display_name: tokenInfo.name || username,
      email,
      avatar_url: tokenInfo.picture || null,
    });
    if (insert.error) {
      const retry = await admin.schema('muzicmania').from('profiles').insert({
        id: userId,
        username: `${username.slice(0, 16)}_${userId.slice(0, 6)}`,
        display_name: tokenInfo.name || username,
        email,
        avatar_url: tokenInfo.picture || null,
      });
      if (retry.error) {
        return NextResponse.json({ error: 'google_profile_failed' }, { status: 500 });
      }
    }
    profile = (
      await admin
        .schema('muzicmania')
        .from('profiles')
        .select('id, username, display_name, avatar_url, role, label_skin, label_skin_animated, profile_frame')
        .eq('id', userId)
        .maybeSingle()
    ).data;
  }

  if (!profile?.id) {
    return NextResponse.json({ error: 'google_profile_missing' }, { status: 500 });
  }
  const userId = String(profile.id);

  const deviceCtx = requestDeviceContext(request);
  void recordDevice({ userId, site: 'muzicmania', ...deviceCtx });

  const premium = await getMuzicPremiumState(userId).catch(() => null);
  return NextResponse.json(
    buildLauncherPayload(userId, profile as never, secret, premium?.entitlement?.hasPremium),
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
