import { randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { discordRedirectUri, oauthUrl } from '@/lib/auth';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const state = randomBytes(32).toString('base64url');
  const res = NextResponse.redirect(oauthUrl(state, discordRedirectUri(request)));
  res.cookies.set('ciszubot_oauth_state', state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 600,
    path: '/',
  });
  return res;
}
