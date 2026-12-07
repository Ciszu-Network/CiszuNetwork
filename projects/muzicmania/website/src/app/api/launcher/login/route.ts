import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createHash, createHmac } from 'crypto';
import { checkBotId } from 'botid/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient } from '../../auth/2fa/_lib';
import { launcherSecret } from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });

/**
 * Login directo para el launcher (sin webview): email + contraseña contra
 * Supabase y devuelve el payload de sesión que consume Tauri.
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

  const body = (await request.json().catch(() => null)) as { email?: string; password?: string; staffCode?: string } | null;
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
  if (error || !auth.user) {
    return NextResponse.json({ error: 'invalid_credentials' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .schema('muzicmania')
    .from('profiles')
    .select('username, display_name, avatar_url, role')
    .eq('id', auth.user.id)
    .maybeSingle();

  const role = String(profile?.role || '').toLowerCase();
  const staffRoles = new Set(['admin', 'owner', 'mod', 'moderator', 'staff', 'ceo', 'supervisor', 'manager']);
  if (staffRoles.has(role)) {
    if (!staffCode) {
      return NextResponse.json({ error: 'staff_guard_required' }, { status: 428 });
    }
    const codeHash = createHash('sha256').update(staffCode).digest('hex');
    const admin = adminClient();
    const { data: rows } = await admin
      .schema('public')
      .from('staff_elevations')
      .select('id, code_hash, expires_at, used_at')
      .eq('user_id', auth.user.id)
      .order('created_at', { ascending: false })
      .limit(5);
    const now = Date.now();
    const list = (rows as Array<{ id: string; code_hash: string; expires_at: string; used_at: string | null }> | null) ?? [];
    const match = list.find((row) => !row.used_at && Date.parse(row.expires_at) > now && row.code_hash === codeHash);
    if (!match) {
      return NextResponse.json({ error: 'invalid_staff_code' }, { status: 401 });
    }
    await admin.schema('public').from('staff_elevations').update({ used_at: new Date(now).toISOString() }).eq('id', match.id);
  }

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
