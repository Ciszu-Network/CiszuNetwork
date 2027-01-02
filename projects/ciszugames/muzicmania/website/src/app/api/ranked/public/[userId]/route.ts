import { NextRequest, NextResponse } from 'next/server';
import { adminClient, optionalAuthenticate } from '../../../auth/2fa/_lib';
import { fetchRankedProfiles, seasonKeyNow } from '@/lib/ranked/rankedServer';
import { buildRankedAggregates, formatForMode, stateFromPoints } from '@/lib/ranked/rankedSystem';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  if (!UUID_RE.test(userId)) return NextResponse.json({ error: 'invalid_user' }, { status: 400 });
  const optional = await optionalAuthenticate(req);
  const viewerId = optional.user?.userId ?? null;
  const isOwner = viewerId === userId;
  try {
    const admin = adminClient() as any;
    const { data: profile } = await admin.schema('muzicmania').from('profiles')
      .select('ranked_emblem_mode,ranked_emblem_division,ranked_emblem_tier,show_ranked_stats_public,show_ranked_modes_public,show_ranked_styles_public,show_ranked_history_public')
      .eq('id', userId).maybeSingle();
    if (!profile) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const showStats = profile.show_ranked_stats_public !== false || isOwner;
    const showModes = profile.show_ranked_modes_public !== false || isOwner;
    const showStyles = profile.show_ranked_styles_public !== false || isOwner;
    const showHistory = profile.show_ranked_history_public !== false || isOwner;
    const seasonKey = seasonKeyNow();
    const rows = await fetchRankedProfiles(admin, userId, seasonKey);
    const aggregates = buildRankedAggregates(rows);
    const emblemRow = profile.ranked_emblem_mode
      ? rows.find((row) => formatForMode(row.mode_key).id === formatForMode(profile.ranked_emblem_mode).id)
      : rows[0];
    const emblemState = emblemRow ? stateFromPoints(Number(emblemRow.points ?? 0)) : null;
    const emblem = emblemRow && emblemState
      ? {
          mode: formatForMode(emblemRow.mode_key).id,
          division: emblemState.division.id,
          tier: emblemState.tier,
          unranked: Number(emblemRow.matches ?? 0) <= 0,
          label: emblemState.tierLabel,
        }
      : null;
    let history: Array<Record<string, unknown>> = [];
    if (showHistory && showStats) {
      const { data: matches } = await admin.schema('muzicmania').from('ranked_matches')
        .select('id,room_id,mode_key,style,winner_user_id,loser_user_ids,points_delta,created_at')
        .eq('season_key', seasonKey)
        .or(`winner_user_id.eq.${userId},loser_user_ids.cs.{${userId}}`)
        .order('created_at', { ascending: false })
        .limit(12);
      history = ((matches ?? []) as Array<Record<string, any>>).filter((row) => !row.points_delta?.casual).map((row) => {
        const byUser = row.points_delta?.byUser?.[userId] ?? null;
        return {
          id: row.id,
          mode_key: formatForMode(row.mode_key).id,
          style: row.style,
          created_at: row.created_at,
          won: Boolean(byUser?.won),
          delta: Number(byUser?.delta ?? 0),
          division_after: byUser?.divisionAfter ?? null,
          tier_after: byUser?.tierAfter ?? null,
          tie: Boolean(row.points_delta?.tie),
        };
      });
    }
    return NextResponse.json({
      userId,
      isOwner,
      seasonKey,
      privacy: { showStats, showModes, showStyles, showHistory },
      unranked: rows.length === 0 || rows.every((row) => Number(row.matches ?? 0) <= 0),
      emblem,
      global: showStats ? {
        points: aggregates.global.points,
        matches: aggregates.global.matches,
        wins: aggregates.global.wins,
        losses: aggregates.global.losses,
        division: aggregates.global.state.division.id,
        tier: aggregates.global.state.tier,
        label: aggregates.global.state.tierLabel,
        progress: aggregates.global.state.progress,
        nextTierAt: aggregates.global.state.nextTierAt,
        nextDivisionAt: aggregates.global.state.nextDivisionAt,
      } : null,
      byMode: showStats && showModes ? aggregates.byMode : null,
      byStyle: showStats && showStyles ? aggregates.byStyle : null,
      history: showStats && showHistory ? history : [],
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'public_ranked_error' }, { status: 500 });
  }
}
