import { NextRequest, NextResponse } from 'next/server';
import { adminClient, optionalAuthenticate } from '../../auth/2fa/_lib';
import { seasonKeyNow } from '@/lib/ranked/rankedServer';
import { formatForMode, normalizeFormatId, stateFromPoints, RANKED_DIVISIONS, type RankedStyle } from '@/lib/ranked/rankedSystem';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const optional = await optionalAuthenticate(req);
  if (optional.apiTokenRejected) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const seasonKey = url.searchParams.get('season') || seasonKeyNow();
  const modeFilter = url.searchParams.get('mode');
  const styleFilter = url.searchParams.get('style');
  const divisionFilter = url.searchParams.get('division');
  const scope = url.searchParams.get('scope') || 'global';
  const system = url.searchParams.get('system') === 'casual' ? 'casual' : 'ranked';
  const modeList = (url.searchParams.get('modes') || modeFilter || '').split(',').map((value) => value.trim()).filter((value) => value && value !== 'all').map((value) => normalizeFormatId(value));
  const setList = (url.searchParams.get('styles') || styleFilter || '').split(',').map((value) => value.trim()).filter((value) => value && value !== 'all');
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get('limit') ?? 50)));
  try {
    const admin = adminClient() as any;
    if (system === 'casual') {
      const { data: matchesRaw } = await admin.schema('muzicmania').from('ranked_matches')
        .select('mode_key,style,winner_user_id,loser_user_ids,points_delta,created_at')
        .order('created_at', { ascending: false })
        .limit(600);
      const stats = new Map<string, { user_id: string; points: number; matches: number; wins: number; losses: number; peak_points: number; mode_key: string; modes: number; style: string }>();
      for (const row of (matchesRaw ?? []) as Array<Record<string, any>>) {
        const delta = row.points_delta as Record<string, any> | null;
        if (!delta?.casual) continue;
        const format = formatForMode(row.mode_key);
        if (modeList.length > 0 && !modeList.includes(format.id)) continue;
        if (setList.length > 0 && !setList.includes(format.style)) continue;
        const winners = Array.isArray(delta.winners) ? delta.winners as string[] : [];
        const losers = Array.isArray(row.loser_user_ids) ? row.loser_user_ids as string[] : [];
        const byUser = (delta.byUser ?? {}) as Record<string, { beatz?: number }>;
        for (const userId of Array.from(new Set([...winners, ...losers]))) {
          if (!userId) continue;
          const existing = stats.get(userId);
          const won = winners.includes(userId);
          const beatz = Number(byUser[userId]?.beatz ?? 0);
          if (!existing) {
            stats.set(userId, { user_id: userId, points: beatz, matches: 1, wins: won ? 1 : 0, losses: won ? 0 : 1, peak_points: beatz, mode_key: format.id, modes: 1, style: format.style });
          } else {
            existing.points += beatz;
            existing.matches += 1;
            if (won) existing.wins += 1; else existing.losses += 1;
            existing.peak_points = Math.max(existing.peak_points, existing.points);
          }
        }
      }
      const users = Array.from(stats.values()).sort((a, b) => b.points - a.points || b.wins - a.wins || a.matches - b.matches).slice(0, limit);
      const ids = users.map((entry) => entry.user_id);
      const profiles = ids.length > 0 ? ((await admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url,profile_frame,equipped_title').in('id', ids)).data ?? []) : [];
      const profileMap = new Map<string, Record<string, unknown>>((profiles as Array<Record<string, unknown>>).map((profile) => [String(profile.id), profile]));
      const data = users.map((entry, index) => {
        const profile = profileMap.get(entry.user_id) ?? {};
        return {
          rank: index + 1,
          user_id: entry.user_id,
          username: profile.username ?? null,
          display_name: profile.display_name ?? null,
          avatar_url: profile.avatar_url ?? null,
          profile_frame: profile.profile_frame ?? null,
          equipped_title: profile.equipped_title ?? null,
          mode_key: entry.mode_key,
          matches: entry.matches,
          wins: entry.wins,
          losses: entry.losses,
          peak_points: entry.peak_points,
          points: entry.points,
          division: 'casual',
          division_label: 'Casual',
          tier: 1,
          tier_label: 'Casual',
          progress: 0,
          next_tier_at: 0,
          next_division_at: null,
        };
      });
      return NextResponse.json({
        system,
        seasonKey,
        scope,
        filters: { mode: modeFilter || 'all', style: styleFilter || 'all', division: divisionFilter || 'all' },
        divisions: RANKED_DIVISIONS.map((division) => ({ id: division.id, label: division.label, color: division.color, minPoints: division.minPoints, icon: division.icon })),
        data,
      }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const { data: rowsRaw, error } = await admin.schema('muzicmania')
      .from('ranked_profiles')
      .select('user_id,mode_key,points,division,tier,peak_points,matches,wins,losses,updated_at')
      .eq('season_key', seasonKey)
      .gt('matches', 0)
      .order('points', { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    const rows = ((rowsRaw ?? []) as Array<Record<string, any>>).map((row) => {
      const format = formatForMode(row.mode_key);
      return { ...row, mode_key: format.id, style: format.style } as Record<string, any> & { mode_key: string; style: RankedStyle };
    });
    const filtered = rows.filter((row) => {
      if (modeList.length > 0 && !modeList.includes(row.mode_key)) return false;
      if (setList.length > 0 && !setList.includes(row.style)) return false;
      if (divisionFilter && divisionFilter !== 'all') {
        const state = stateFromPoints(Number(row.points ?? 0));
        if (state.division.id !== divisionFilter) return false;
      }
      return true;
    });
    // Agrupar por usuario según scope.
    const byUser = new Map<string, { user_id: string; points: number; matches: number; wins: number; losses: number; peak_points: number; mode_key?: string; modes: number }>();
    for (const row of filtered) {
      const existing = byUser.get(row.user_id);
      if (!existing) {
        byUser.set(row.user_id, {
          user_id: row.user_id,
          points: Number(row.points ?? 0),
          matches: Number(row.matches ?? 0),
          wins: Number(row.wins ?? 0),
          losses: Number(row.losses ?? 0),
          peak_points: Number(row.peak_points ?? 0),
          mode_key: row.mode_key,
          modes: 1,
        });
      } else {
        existing.points += Number(row.points ?? 0);
        existing.matches += Number(row.matches ?? 0);
        existing.wins += Number(row.wins ?? 0);
        existing.losses += Number(row.losses ?? 0);
        existing.peak_points = Math.max(existing.peak_points, Number(row.peak_points ?? 0));
        existing.modes += 1;
      }
    }
    let users = Array.from(byUser.values()).map((entry) => ({
      ...entry,
      points: scope === 'global' ? Math.round(entry.points / Math.max(1, entry.modes)) : entry.points,
    }));
    users.sort((a, b) => b.points - a.points || b.wins - a.wins || a.matches - b.matches);
    users = users.slice(0, limit);
    const ids = users.map((entry) => entry.user_id);
    const profiles = ids.length > 0
      ? ((await admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url,profile_frame,equipped_title,show_ranked_stats_public').in('id', ids)).data ?? [])
      : [];
    const profileMap = new Map<string, Record<string, unknown>>((profiles as Array<Record<string, unknown>>).map((profile) => [String(profile.id), profile]));
    const data = users.map((entry, index) => {
      const profile = profileMap.get(entry.user_id) ?? {};
      const state = stateFromPoints(entry.points);
      return {
        rank: index + 1,
        user_id: entry.user_id,
        username: profile.username ?? null,
        display_name: profile.display_name ?? null,
        avatar_url: profile.avatar_url ?? null,
        profile_frame: profile.profile_frame ?? null,
        equipped_title: profile.equipped_title ?? null,
        mode_key: entry.mode_key ?? null,
        matches: entry.matches,
        wins: entry.wins,
        losses: entry.losses,
        peak_points: entry.peak_points,
        points: entry.points,
        division: state.division.id,
        division_label: state.division.label,
        tier: state.tier,
        tier_label: state.tierLabel,
        progress: state.progress,
        next_tier_at: state.nextTierAt,
        next_division_at: state.nextDivisionAt,
        hidden: profile.show_ranked_stats_public === false && optional.user?.userId !== entry.user_id && scope !== 'global',
      };
    });
    return NextResponse.json({
      system,
      seasonKey,
      scope,
      filters: { mode: modeFilter || 'all', style: styleFilter || 'all', division: divisionFilter || 'all' },
      divisions: RANKED_DIVISIONS.map((division) => ({ id: division.id, label: division.label, color: division.color, minPoints: division.minPoints, icon: division.icon })),
      data,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'ranked_leaderboard_error' }, { status: 500 });
  }
}
