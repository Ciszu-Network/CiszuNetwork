import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { seasonLevelProgress } from '@/lib/seasons';
import { resolveAgendaContext } from '@/lib/agendaServer';
import { ingestMuzicmaniaAnticheat } from '@/lib/anticheatServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });
const schema = z.object({
  session_id: z.string().uuid(),
  score: z.number().int().min(0).max(9_999_999),
  accuracy: z.number().min(0).max(100),
  max_combo: z.number().int().min(0).max(10_000_000),
  perfect: z.number().int().min(0).max(10_000_000),
  great: z.number().int().min(0).max(10_000_000),
  good: z.number().int().min(0).max(10_000_000),
  miss: z.number().int().min(0).max(10_000_000),
  grade: z.string().trim().max(16).optional(),
  won: z.boolean().optional(),
  duration_seconds: z.number().int().min(0).max(86_400).optional(),
});

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  }

  const admin = adminClient() as any;
  const now = new Date().toISOString();
  const { data: session, error: sessionError } = await admin
    .schema('muzicmania')
    .from('score_sessions')
    .update({ consumed_at: now })
    .eq('id', parsed.data.session_id)
    .eq('user_id', user.userId)
    .is('consumed_at', null)
    .gt('expires_at', now)
    .select('id, track_id, difficulty')
    .maybeSingle();

  if (sessionError) return NextResponse.json({ error: 'session_lookup_failed' }, { status: 500 });
  if (!session) return NextResponse.json({ error: 'invalid_or_used_session' }, { status: 409 });

  const hitsTotal = parsed.data.perfect + parsed.data.great + parsed.data.good;
  if (parsed.data.score > 0 && hitsTotal <= 0) {
    return NextResponse.json({ error: 'invalid_stats' }, { status: 400 });
  }
  if (parsed.data.max_combo > hitsTotal) {
    return NextResponse.json({ error: 'invalid_stats' }, { status: 400 });
  }

  try {
    await ingestMuzicmaniaAnticheat({
      userId: user.userId,
      email: user.email,
      entry: {
        trackId: String(session.track_id ?? ''),
        score: parsed.data.score,
        accuracy: parsed.data.accuracy,
        maxCombo: parsed.data.max_combo,
        difficulty: session.difficulty ?? null,
        durationSeconds: parsed.data.duration_seconds,
      },
    });
  } catch {
    /* el anticheat nunca debe bloquear el guardado de una partida válida */
  }

  const { data: beforeProfile } = await admin
    .schema('muzicmania')
    .from('profiles')
    .select('xp,level,xp_booster_until')
    .eq('id', user.userId)
    .maybeSingle();
  const boosterActive = Boolean(
    beforeProfile?.xp_booster_until && Date.parse(String(beforeProfile.xp_booster_until)) > Date.now(),
  );

  const { error } = await admin.schema('muzicmania').rpc('submit_game_score_as', {
    p_user_id: user.userId,
    p_track_id: session.track_id,
    p_score: parsed.data.score,
    p_combo: parsed.data.max_combo,
    p_accuracy: parsed.data.accuracy,
    p_grade: parsed.data.grade ?? null,
    p_max_combo: parsed.data.max_combo,
    p_perfect: parsed.data.perfect,
    p_great: parsed.data.great,
    p_good: parsed.data.good,
    p_miss: parsed.data.miss,
    p_difficulty: session.difficulty,
    p_won: parsed.data.won ?? true,
    p_duration_seconds: parsed.data.duration_seconds ?? 0,
  });

  if (error) {
    return NextResponse.json({ error: 'score_save_failed' }, { status: 500 });
  }
  let streakData: Record<string, unknown> | null = null;
  let grantedItems: unknown[] = [];
  try {
    const { data: streak } = await admin.schema('muzicmania').rpc('streak_record_play', { p_user_id: user.userId });
    if (streak && typeof streak === 'object') streakData = streak as Record<string, unknown>;
    const days = Math.max(0, Number(streakData?.current_days ?? 0));
    if (days > 0) {
      const { data: granted } = await admin.schema('muzicmania').rpc('grant_earned_cosmetics', {
        p_user_id: user.userId,
        p_grant: 'streak',
        p_value: days,
      });
      if (Array.isArray(granted)) grantedItems = granted;
    }
  } catch {
    /* la racha nunca debe romper el guardado de la partida */
  }

  const { data: afterProfile } = await admin
    .schema('muzicmania')
    .from('profiles')
    .select('xp,level,xp_booster_until')
    .eq('id', user.userId)
    .maybeSingle();
  const beforeXp = Number(beforeProfile?.xp ?? 0);
  const afterXp = Number(afterProfile?.xp ?? beforeXp);
  const resolved = await resolveAgendaContext(new Date(), user.userId);
  const season = resolved.season;
  const { data: seasonProgress } = await admin
    .schema('muzicmania')
    .from('season_progress')
    .select('xp,level')
    .eq('user_id', user.userId)
    .eq('season_key', season.seasonKey)
    .maybeSingle();
  const seasonXp = Number(seasonProgress?.xp ?? 0);
  const seasonLvl = seasonLevelProgress(seasonXp);
  return NextResponse.json({
    ok: true,
    xp_gained: Math.max(0, afterXp - beforeXp),
    total_xp: afterXp,
    level: Number(afterProfile?.level ?? beforeProfile?.level ?? 1),
    xp_booster_active: boosterActive,
    xp_booster_multiplier: boosterActive ? 2 : 1,
    xp_booster_until: boosterActive ? afterProfile?.xp_booster_until ?? beforeProfile?.xp_booster_until ?? null : null,
    season_key: season.seasonKey,
    season_xp: seasonXp,
    season_level: seasonLvl.level,
    season_level_percent: seasonLvl.percent,
    streak: streakData,
    granted_items: grantedItems,
    historical_xp: Number((await admin.schema('muzicmania').from('profiles').select('historical_xp,historical_level').eq('id', user.userId).maybeSingle()).data?.historical_xp ?? 0),
    historical_level: Number((await admin.schema('muzicmania').from('profiles').select('historical_xp,historical_level').eq('id', user.userId).maybeSingle()).data?.historical_level ?? 0),
  });
}
