import { Buffer } from 'node:buffer';
import { NextResponse } from 'next/server';
import {
  OAUTH_CALLBACKS,
  ensureOAuthAccount,
  fillEmptyProfileFields,
  linkOAuthIdentity,
  createOAuthTicket,
  oauthFail,
  oauthSuccessRedirect,
  parseState,
} from '../../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CLIENT_ID = process.env.GOOGLE_LOGIN_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_LOGIN_CLIENT_SECRET;

function decodeIdToken(idToken: string): {
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
} | null {
  try {
    return JSON.parse(Buffer.from(idToken.split('.')[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

/**
 * Vuelta de Google. Reglas del ecosistema:
 * - Si el correo ya existe, entra en la cuenta global CISZU ID.
 * - Si no existe, crea la cuenta (registro OAuth habilitado en todas las webs).
 * - Se vincula el proveedor al usuario y solo se rellenan campos vacíos.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = parseState(url.searchParams.get('state') || '');
  if (!code || !state || state.provider !== 'google') return oauthFail(null, 'invalid_state');
  if (!CLIENT_ID || !CLIENT_SECRET) return oauthFail(state.origin, 'oauth_not_configured');

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        redirect_uri: OAUTH_CALLBACKS.google,
        grant_type: 'authorization_code',
      }),
    });
    const tokens = (await tokenRes.json().catch(() => ({}))) as { id_token?: string; error?: string };
    if (!tokenRes.ok || !tokens.id_token) return oauthFail(state.origin, tokens.error || 'token_exchange_failed');

    const googleProfile = decodeIdToken(tokens.id_token);
    const email = googleProfile?.email?.toLowerCase();
    if (!email || !googleProfile?.email_verified) return oauthFail(state.origin, 'email_not_verified');

    const account = await ensureOAuthAccount({
      site: state.site,
      email,
      provider: 'google',
      displayName: googleProfile.name ?? null,
      avatarUrl: googleProfile.picture ?? null,
    });
    if (!account) return oauthFail(state.origin, 'account_failed');
    const registered = account.profile;

    await fillEmptyProfileFields(state.site, registered.id, {
      avatar_url: googleProfile.picture ?? null,
      display_name: googleProfile.name ?? null,
    });
    await linkOAuthIdentity({
      userId: registered.id,
      email,
      provider: 'google',
      originSite: state.site,
    });

    const ticket = await createOAuthTicket({
      userId: registered.id,
      site: state.site,
      email,
      provider: 'google',
    });
    if (!ticket) return oauthFail(state.origin, 'session_failed');
    return oauthSuccessRedirect(state.origin, 'google', ticket);
  } catch {
    return oauthFail(state.origin, 'oauth_failed');
  }
}
