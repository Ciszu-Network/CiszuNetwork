import { NextResponse } from 'next/server';
import { OAUTH_ALLOWED_ORIGINS, OAUTH_CALLBACKS, OAUTH_SITE_SCHEMA, signState } from '../../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CLIENT_ID = process.env.GITHUB_OAUTH_CLIENT_ID;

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
    redirect_uri: OAUTH_CALLBACKS.github,
    scope: 'read:user user:email',
    state: signState({ origin, site, provider: 'github' }),
    allow_signup: 'false',
  });
  return NextResponse.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
}
