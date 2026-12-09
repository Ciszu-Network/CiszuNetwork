import { NextResponse } from 'next/server';
import { OAUTH_ALLOWED_ORIGINS, OAUTH_CALLBACKS, OAUTH_SITE_SCHEMA, signState } from '../../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CLIENT_ID = process.env.GOOGLE_LOGIN_CLIENT_ID;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = (url.searchParams.get('origin') || '').replace(/\/$/, '');
  const site = (url.searchParams.get('site') || 'ciszunetwork').slice(0, 40);
  if (!OAUTH_ALLOWED_ORIGINS.has(origin) || !OAUTH_SITE_SCHEMA[site]) {
    return NextResponse.json({ error: 'origin_not_allowed' }, { status: 400 });
  }
  if (!CLIENT_ID) {
    return NextResponse.json({ error: 'oauth_not_configured' }, { status: 501 });
  }

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: OAUTH_CALLBACKS.google,
    response_type: 'code',
    scope: 'openid email profile',
    state: signState({ origin, site, provider: 'google' }),
    access_type: 'online',
    prompt: 'select_account',
  });
  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}
