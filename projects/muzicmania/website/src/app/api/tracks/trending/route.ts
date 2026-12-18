import { NextRequest, NextResponse } from 'next/server';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { TRACKS_DATA } from '@/data/tracks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface StatRow {
  track_id?: string | null;
  play_count?: number | string | null;
  like_count?: number | string | null;
}

interface CustomLevelRow {
  track_id?: string | null;
  plays?: number | string | null;
  likes?: number | string | null;
  official?: boolean | null;
}

interface LikeRow {
  track_id?: string | null;
}

export interface TrendingTrack {
  track_id: string;
  plays: number;
  likes: number;
  custom_levels: number;
  custom_plays: number;
  custom_likes: number;
  trend_score: number;
}

/**
 * Trending Tracks genuino: combina la actividad real de cada track
 * (`track_stats` y `likes`) con los niveles propios de la comunidad
 * (`custom_levels`: publicados, con sus reproducciones y likes). No usa el
 * orden estático del catálogo salvo como desempate cuando todo está a cero.
 */
export async function GET(request: NextRequest) {
  try {
    const admin = adminClient() as any;

    const [statsRes, levelsRes] = await Promise.all([
      admin.schema('muzicmania').from('track_stats').select('track_id, play_count, like_count'),
      admin
        .schema('muzicmania')
        .from('custom_levels')
        .select('track_id, plays, likes, official')
        .eq('archived', false),
    ]);

    const statByTrack = new Map<string, { plays: number; likes: number }>();
    for (const row of ((Array.isArray(statsRes?.data) ? statsRes.data : []) as StatRow[])) {
      if (!row.track_id) continue;
      statByTrack.set(row.track_id, {
        plays: Math.max(0, Number(row.play_count) || 0),
        likes: Math.max(0, Number(row.like_count) || 0),
      });
    }

    const customByTrack = new Map<string, { levels: number; plays: number; likes: number }>();
    for (const row of ((Array.isArray(levelsRes?.data) ? levelsRes.data : []) as CustomLevelRow[])) {
      if (!row.track_id) continue;
      const current = customByTrack.get(row.track_id) ?? { levels: 0, plays: 0, likes: 0 };
      current.levels += 1;
      current.plays += Math.max(0, Number(row.plays) || 0);
      current.likes += Math.max(0, Number(row.likes) || 0);
      customByTrack.set(row.track_id, current);
    }

    const catalogOrder = new Map(TRACKS_DATA.map((track, index) => [track.id, index]));
    const trending: TrendingTrack[] = TRACKS_DATA.map((track) => {
      const stat = statByTrack.get(track.id) ?? { plays: 0, likes: 0 };
      const custom = customByTrack.get(track.id) ?? { levels: 0, plays: 0, likes: 0 };
      const trendScore =
        stat.plays +
        stat.likes * 5 +
        custom.plays * 0.5 +
        custom.likes * 3 +
        custom.levels * 15;
      return {
        track_id: track.id,
        plays: stat.plays,
        likes: stat.likes,
        custom_levels: custom.levels,
        custom_plays: custom.plays,
        custom_likes: custom.likes,
        trend_score: Math.round(trendScore * 100) / 100,
      };
    }).sort((a, b) => {
      if (b.trend_score !== a.trend_score) return b.trend_score - a.trend_score;
      return (catalogOrder.get(a.track_id) ?? 0) - (catalogOrder.get(b.track_id) ?? 0);
    });

    let likedTrackIds: string[] = [];
    // Sin sesión no se valida el token ni se consultan likes: respuesta pública cacheable en CDN.
    const hasAuth = Boolean(request.headers.get('authorization'));
    const user = hasAuth ? await authenticate(request).catch(() => null) : null;
    if (user) {
      const { data: likeRows } = await admin
        .schema('muzicmania')
        .from('likes')
        .select('track_id')
        .eq('user_id', user.userId);
      likedTrackIds = ((Array.isArray(likeRows) ? likeRows : []) as LikeRow[])
        .map((row) => row.track_id)
        .filter((value): value is string => typeof value === 'string');
    }

    return NextResponse.json(
      { success: true, trending, liked_track_ids: likedTrackIds },
      { headers: { 'Cache-Control': user ? 'private, no-store' : 'public, s-maxage=300, stale-while-revalidate=1800' } },
    );
  } catch {
    return NextResponse.json(
      {
        success: true,
        trending: TRACKS_DATA.map((track) => ({
          track_id: track.id,
          plays: 0,
          likes: 0,
          custom_levels: 0,
          custom_plays: 0,
          custom_likes: 0,
          trend_score: 0,
        })),
        liked_track_ids: [],
      },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } },
    );
  }
}
