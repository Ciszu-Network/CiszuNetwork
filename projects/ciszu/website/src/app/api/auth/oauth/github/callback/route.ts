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

const CLIENT_ID = process.env.GITHUB_OAUTH_CLIENT_ID;
const CLIENT_SECRET = process.env.GITHUB_OAUTH_CLIENT_SECRET;

/**
 * Vuelta de GitHub. Mismas reglas que Google: entra si el correo ya existe o
 * crea la cuenta global si es nuevo; vincula el proveedor y nunca sobrescribe
 * datos configurados.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = parseState(url.searchParams.get('state') || '');
  if (!code || !state || state.provider !== 'github') return oauthFail(null, 'invalid_state');
  if (!CLIENT_ID || !CLIENT_SECRET) return oauthFail(state.origin, 'oauth_not_configured');

  try {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        code,
        redirect_uri: OAUTH_CALLBACKS.github,
      }),
    });
    const tokens = (await tokenRes.json().catch(() => ({}))) as { access_token?: string; error?: string };
    if (!tokenRes.ok || !tokens.access_token) return oauthFail(state.origin, tokens.error || 'token_exchange_failed');

    const headers = {
      Authorization: `Bearer ${tokens.access_token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'ciszu-network-oauth',
    };
    const [userRes, emailsRes] = await Promise.all([
      fetch('https://api.github.com/user', { headers }),
      fetch('https://api.github.com/user/emails', { headers }),
    ]);
    const ghUser = (await userRes.json().catch(() => ({}))) as {
      email?: string | null;
      name?: string | null;
      login?: string;
      avatar_url?: string | null;
    };
    const emails = (await emailsRes.json().catch(() => [])) as Array<{
      email?: string;
      primary?: boolean;
      verified?: boolean;
    }>;
    const primary = Array.isArray(emails)
      ? emails.find((entry) => entry.primary && entry.verified)?.email
        || emails.find((entry) => entry.verified)?.email
      : null;
    const email = (primary || ghUser.email || '').toLowerCase();
    if (!email) return oauthFail(state.origin, 'email_not_available');

    const account = await ensureOAuthAccount({
      site: state.site,
      email,
      provider: 'github',
      displayName: ghUser.name ?? ghUser.login ?? null,
      avatarUrl: ghUser.avatar_url ?? null,
    });
    if (!account) return oauthFail(state.origin, 'account_failed');
    const registered = account.profile;

    await fillEmptyProfileFields(state.site, registered.id, {
      avatar_url: ghUser.avatar_url ?? null,
      display_name: ghUser.name ?? ghUser.login ?? null,
    });
    await linkOAuthIdentity({
      userId: registered.id,
      email,
      provider: 'github',
      originSite: state.site,
    });

    const ticket = await createOAuthTicket({
      userId: registered.id,
      site: state.site,
      email,
      provider: 'github',
    });
    if (!ticket) return oauthFail(state.origin, 'session_failed');
    return oauthSuccessRedirect(state.origin, 'github', ticket);
  } catch {
    return oauthFail(state.origin, 'oauth_failed');
  }
}
