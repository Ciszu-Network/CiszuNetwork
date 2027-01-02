import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { fetchRankedProfiles, seasonKeyNow, checkRankedSanction } from '@/lib/ranked/rankedServer';
import { buildRankedAggregates, formatForMode, stateFromPoints } from '@/lib/ranked/rankedSystem';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 40 });
const schema = z.object({ emblem_mode: z.string().trim().max(40).nullable().optional() });

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const admin = adminClient() as any;
    const seasonKey = seasonKeyNow();
    const [rows, profileRes, sanction] = await Promise.all([
      fetchRankedProfiles(admin, user.userId, seasonKey),
      admin.schema('muzicmania').from('profiles')
        .select('ranked_emblem_mode,ranked_emblem_division,ranked_emblem_tier,show_ranked_stats_public')
        .eq('id', user.userId).maybeSingle(),
      checkRankedSanction(admin, user.userId),
    ]);
    const aggregates = buildRankedAggregates(rows);
    const profile = profileRes?.data as Record<string, unknown> | null;
    const emblemMode = profile?.ranked_emblem_mode ? formatForMode(String(profile.ranked_emblem_mode)).id : (rows[0]?.mode_key ? formatForMode(rows[0].mode_key).id : null);
    const emblemRow = emblemMode ? rows.find((row) => formatForMode(row.mode_key).id === emblemMode) : null;
    const emblemState = emblemRow
      ? stateFromPoints(Number(emblemRow.points ?? 0))
      : (profile?.ranked_emblem_division
        ? stateFromPoints(0)
        : null);
    const emblem = emblemMode
      ? {
          mode: emblemMode,
          division: emblemRow ? stateFromPoints(Number(emblemRow.points ?? 0)).division.id : String(profile?.ranked_emblem_division ?? 'tierra'),
          tier: emblemRow ? stateFromPoints(Number(emblemRow.points ?? 0)).tier : Number(profile?.ranked_emblem_tier ?? 1),
          unranked: emblemRow ? Number(emblemRow.matches ?? 0) <= 0 : false,
          label: emblemRow ? stateFromPoints(Number(emblemRow.points ?? 0)).tierLabel : 'Tierra I',
        }
      : null;
    void emblemState;
    return NextResponse.json({
      seasonKey,
      rows,
      byMode: aggregates.byMode,
      byStyle: aggregates.byStyle,
      global: aggregates.global,
      emblem,
      isUnranked: rows.length === 0 || rows.every((row) => Number(row.matches ?? 0) <= 0),
      sanction,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'ranked_profile_error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  try {
    const admin = adminClient() as any;
    const seasonKey = seasonKeyNow();
    const rows = await fetchRankedProfiles(admin, user.userId, seasonKey);
    const requested = parsed.data.emblem_mode;
    if (!requested) {
      await admin.schema('muzicmania').from('profiles').update({
        ranked_emblem_mode: null,
        ranked_emblem_division: null,
        ranked_emblem_tier: null,
      }).eq('id', user.userId);
      return NextResponse.json({ ok: true, emblem: null });
    }
    const format = formatForMode(requested);
    const row = rows.find((entry) => formatForMode(entry.mode_key).id === format.id);
    if (!row) return NextResponse.json({ error: 'not_played' }, { status: 404 });
    const state = stateFromPoints(Number(row.points ?? 0));
    await admin.schema('muzicmania').from('profiles').update({
      ranked_emblem_mode: format.id,
      ranked_emblem_division: state.division.id,
      ranked_emblem_tier: state.tier,
    }).eq('id', user.userId);
    return NextResponse.json({
      ok: true,
      emblem: { mode: format.id, division: state.division.id, tier: state.tier, unranked: Number(row.matches ?? 0) <= 0, label: state.tierLabel },
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'ranked_emblem_error' }, { status: 500 });
  }
}
