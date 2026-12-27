import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient } from '../../auth/2fa/_lib';
import { TRACKS_DATA } from '@/data/tracks';
import { SEASON_CONFIGS } from '@/lib/seasons';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 120 });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Mejores canciones reales del perfil (top 3 por puntuación, una por track). */
export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ songs: [], error: 'rate_limited' }, { status: 429 });
  const userId = (req.nextUrl.searchParams.get('userId') || '').trim();
  if (!UUID_RE.test(userId)) return NextResponse.json({ songs: [], error: 'invalid_user' }, { status: 400 });
  try {
    const admin = adminClient() as any;
    const { data: rows, error } = await admin
      .schema('muzicmania')
      .from('scores')
      .select('track_id,score,accuracy,max_combo,difficulty,created_at')
      .eq('user_id', userId)
      .order('score', { ascending: false })
      .limit(80);
    if (error) throw new Error(error.message);
    const seen = new Set<string>();
    const best: Array<Record<string, any>> = [];
    for (const row of (rows ?? []) as Array<Record<string, any>>) {
      const trackId = String(row.track_id ?? '');
      if (!trackId || seen.has(trackId)) continue;
      seen.add(trackId);
      best.push(row);
      if (best.length >= 3) break;
    }
    const communityIds = best
      .map((row) => String(row.track_id ?? ''))
      .filter((id) => id.startsWith('community_'))
      .map((id) => id.slice('community_'.length))
      .filter((id) => UUID_RE.test(id));
    const customTitles = new Map<string, { title?: string; difficulty?: string }>();
    if (communityIds.length > 0) {
      const { data: levels } = await admin
        .schema('muzicmania')
        .from('custom_levels')
        .select('id,title,difficulty')
        .in('id', communityIds);
      for (const level of (levels ?? []) as Array<Record<string, any>>) {
        customTitles.set(String(level.id), { title: String(level.title ?? ''), difficulty: String(level.difficulty ?? '') });
      }
    }
    const eventTitles = new Map<string, string>();
    for (const season of SEASON_CONFIGS) eventTitles.set(season.song.trackId, season.song.title.en);
    const songs = best.map((row, index) => {
      const trackId = String(row.track_id ?? '');
      const known = TRACKS_DATA.find((track) => track.id === trackId);
      let title = known?.name ?? eventTitles.get(trackId) ?? '';
      let difficulty = String(row.difficulty ?? known?.difficulty ?? 'Normal');
      let levelId: string | null = null;
      if (trackId.startsWith('community_')) {
        levelId = trackId.slice('community_'.length);
        const custom = customTitles.get(levelId);
        title = custom?.title || 'Nivel comunitario';
        difficulty = custom?.difficulty || difficulty;
      }
      if (!title) title = trackId.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
      return {
        rank: index + 1,
        trackId,
        levelId,
        title,
        difficulty,
        score: Number(row.score ?? 0),
        accuracy: Number(row.accuracy ?? 0),
        maxCombo: Number(row.max_combo ?? 0),
        createdAt: row.created_at ?? null,
      };
    });
    return NextResponse.json({ songs }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } });
  } catch {
    return NextResponse.json({ songs: [] }, { status: 200 });
  }
}
