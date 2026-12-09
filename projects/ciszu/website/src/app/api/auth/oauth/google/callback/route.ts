import { NextResponse } from 'next/server';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { adminClient } from '../../../2fa/_lib';
import { GOOGLE_OAUTH_CALLBACK, OAUTH_ALLOWED_ORIGINS, oauthSecret } from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CLIENT_ID = process.env.GOOGLE_LOGIN_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_LOGIN_CLIENT_SECRET;

interface StatePayload {
  origin: string;
  site: string;
  exp: number;
}

function parseState(state: string): StatePayload | null {
  const [payload, signature] = state.split('.');
  if (!payload || !signature) return null;
  const expected = createHmac('sha256', oauthSecret()).update(payload).digest('base64url');
  const given = Buffer.from(signature);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as StatePayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    if (!OAUTH_ALLOWED_ORIGINS.has(parsed.origin)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function decodeIdToken(idToken: string): {
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  sub?: string;
} | null {
  try {
    const part = idToken.split('.')[1];
    return JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function fail(origin: string | null, reason: string) {
  const target = origin && OAUTH_ALLOWED_ORIGINS.has(origin) ? origin : 'https://ciszunetwork.vercel.app';
  return NextResponse.redirect(`${target}/login?oauth_error=${encodeURIComponent(reason)}`);
}

/** Intercambia el código con Google y devuelve la sesión a la web de origen. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const stateRaw = url.searchParams.get('state') || '';
  const state = parseState(stateRaw);
  if (!code || !state) return fail(null, 'invalid_state');
  if (!CLIENT_ID || !CLIENT_SECRET) return fail(state.origin, 'oauth_not_configured');

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        redirect_uri: GOOGLE_OAUTH_CALLBACK,
        grant_type: 'authorization_code',
      }),
    });
    const tokens = (await tokenRes.json().catch(() => ({}))) as { id_token?: string; error?: string };
    if (!tokenRes.ok || !tokens.id_token) return fail(state.origin, tokens.error || 'token_exchange_failed');

    const profile = decodeIdToken(tokens.id_token);
    const email = profile?.email?.toLowerCase();
    if (!email || !profile?.email_verified) return fail(state.origin, 'email_not_verified');

    const admin = adminClient() as any;
    // Crea la cuenta si es nueva; si el username derivado del email choca con
    // otro, reintenta con sufijo. Si ya existe, sigue con el vínculo por email.
    const create = await admin.auth.admin
      .createUser({
        email,
        email_confirm: true,
        user_metadata: {
          full_name: profile.name ?? null,
          avatar_url: profile.picture ?? null,
          provider: 'google',
        },
      })
      .catch(() => ({ error: null }));
    if (create?.error && /duplicate|unique|already/i.test(String(create.error.message || ''))) {
      const suffix = randomUUID().slice(0, 4);
      await admin.auth.admin
        .createUser({
          email,
          email_confirm: true,
          user_metadata: {
            username: `${email.split('@')[0]}_${suffix}`,
            full_name: profile.name ?? null,
            avatar_url: profile.picture ?? null,
            provider: 'google',
          },
        })
        .catch(() => undefined);
    }

    const { data: link, error: linkError } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email,
    });
    const hashedToken = link?.properties?.hashed_token;
    if (linkError || !hashedToken) return fail(state.origin, 'session_failed');

    return NextResponse.redirect(
      `${state.origin}/login?oauth_token_hash=${encodeURIComponent(hashedToken)}&oauth_provider=google`,
    );
  } catch {
    return fail(state.origin, 'oauth_failed');
  }
}
