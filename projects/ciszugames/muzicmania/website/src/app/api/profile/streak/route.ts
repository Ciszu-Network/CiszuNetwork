import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient } from '../../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 90 });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Resumen público de la racha de juego de un perfil (sin datos privados). */
export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) {
    return NextResponse.json({ success: false, error: 'rate_limited' }, { status: 429 });
  }
  const userId = (req.nextUrl.searchParams.get('userId') || '').trim();
  if (!UUID_RE.test(userId)) {
    return NextResponse.json({ success: false, error: 'invalid_user' }, { status: 400 });
  }
  try {
    const admin = adminClient() as any;
    if (await isBotAccount(admin, userId)) {
      return NextResponse.json({ success: true, streak: null, bot: true }, { headers: { 'Cache-Control': 'public, s-maxage=120' } });
    }
    const { data, error } = await admin
      .schema('muzicmania')
      .from('play_streaks')
      .select('current_days,longest_days,state,goal_days,updated_at,last_played_date,freeze_until')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) {
      return NextResponse.json({ success: false, error: 'streak_load_failed' }, { status: 500 });
    }
    const row = (data ?? {}) as {
      current_days?: number;
      longest_days?: number;
      state?: string;
      goal_days?: number | null;
      updated_at?: string | null;
      last_played_date?: string | null;
      freeze_until?: string | null;
    };
    const todayUtc = new Date().toISOString().slice(0, 10);
    const playedToday = String(row.last_played_date ?? '') === todayUtc;
    return NextResponse.json({
      success: true,
      streak: {
        current_days: Number(row.current_days ?? 0),
        longest_days: Number(row.longest_days ?? 0),
        state: row.state ?? 'inactive',
        goal_days: row.goal_days ?? null,
        updated_at: row.updated_at ?? null,
        last_played_date: row.last_played_date ?? null,
        freeze_until: row.freeze_until ?? null,
        played_today: playedToday,
        active_today: (row.state ?? 'inactive') === 'active' && Number(row.current_days ?? 0) > 0 && playedToday,
      },
    }, { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' } });
  } catch {
    return NextResponse.json({ success: false, error: 'streak_load_failed' }, { status: 500 });
  }
}
