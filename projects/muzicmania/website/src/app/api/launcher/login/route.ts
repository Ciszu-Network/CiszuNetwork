import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHmac } from 'crypto';
import { createRateLimiter } from '@ciszunetwork/utils';
import { launcherSecret } from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });

/**
 * Login directo para el launcher (sin webview): email + contraseña contra
 * Supabase y devuelve el payload de sesión que consume Tauri.
 */
export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = limiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limited' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetInMs / 1000)) } },
    );
  }

  const body = (await request.json().catch(() => null)) as { email?: string; password?: string } | null;
  const email = body?.email?.trim();
  const password = body?.password;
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
  if (error || !auth.user) {
    return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('username, display_name, avatar_url, role')
    .eq('id', auth.user.id)
    .maybeSingle();

  const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
  const signature = createHmac('sha256', secret)
    .update(`launcher-notifications:${auth.user.id}:${expiresAt}`)
    .digest('base64url');

  return NextResponse.json(
    {
      session: {
        guest: false,
        user_id: auth.user.id,
        username: profile?.username || '',
        display_name: profile?.display_name || profile?.username || '',
        avatar_url: profile?.avatar_url || '',
        launcher_token: `${auth.user.id}.${expiresAt}.${signature}`,
        role: profile?.role || '',
        remember: true,
      },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
