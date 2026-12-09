import { NextResponse } from 'next/server';
import { createHmac, randomUUID } from 'node:crypto';
import { GOOGLE_OAUTH_CALLBACK, OAUTH_ALLOWED_ORIGINS, oauthSecret } from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * OAuth de Google con callback propio (dominio de la web, no de Supabase).
 *
 * El consentimiento muestra `ciszunetwork.vercel.app` en vez de
 * `obwzzmbvkrcscqwptlqo.supabase.co`, que resultaba sospechoso. El intercambio
 * de código y la creación del usuario ocurren en el servidor.
 */

const CLIENT_ID = process.env.GOOGLE_LOGIN_CLIENT_ID;

export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = (url.searchParams.get('origin') || '').replace(/\/$/, '');
  const site = (url.searchParams.get('site') || 'ciszunetwork').slice(0, 40);
  if (!OAUTH_ALLOWED_ORIGINS.has(origin)) {
    return NextResponse.json({ error: 'origin_not_allowed' }, { status: 400 });
  }
  if (!CLIENT_ID) {
    return NextResponse.json({ error: 'oauth_not_configured' }, { status: 501 });
  }

  const payload = Buffer.from(
    JSON.stringify({
      origin,
      site,
      exp: Date.now() + 10 * 60_000,
      nonce: randomUUID(),
    }),
  ).toString('base64url');
  const signature = createHmac('sha256', oauthSecret()).update(payload).digest('base64url');

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: GOOGLE_OAUTH_CALLBACK,
    response_type: 'code',
    scope: 'openid email profile',
    state: `${payload}.${signature}`,
    access_type: 'online',
    prompt: 'select_account',
  });
  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
}
