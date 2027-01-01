import { NextRequest, NextResponse } from 'next/server';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { TRACKS_DATA } from '@/data/tracks';
import { EVENT_TRACK_IDS } from '@/lib/trackIds';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface TrackStatRow {
  track_id?: string | null;
  play_count?: number | string | null;
  like_count?: number | string | null;
}

interface LikeRow {
  track_id?: string | null;
}

/**
 * Estadísticas reales de los tracks (plays/likes persistidos en
 * `muzicmania.track_stats`) + IDs que el usuario autenticado ya marcó con like.
 */
export async function GET(request: NextRequest) {
  try {
    const admin = adminClient() as any;
    const { data: statsRows } = await admin
      .schema('muzicmania')
      .from('track_stats')
      .select('track_id, play_count, like_count');

    const stats: Record<string, { plays: number; likes: number }> = {};
    for (const track of TRACKS_DATA) stats[track.id] = { plays: 0, likes: 0 };
    for (const id of EVENT_TRACK_IDS) stats[id] = { plays: 0, likes: 0 };
    for (const row of (Array.isArray(statsRows) ? statsRows : []) as TrackStatRow[]) {
      if (!row.track_id) continue;
      stats[row.track_id] = {
        plays: Math.max(0, Number(row.play_count) || 0),
        likes: Math.max(0, Number(row.like_count) || 0),
      };
    }

    // Niveles comunitarios: plays/likes propios de custom_levels.
    const { data: customLevels } = await admin
      .schema('muzicmania')
      .from('custom_levels')
      .select('id,plays,likes')
      .eq('status', 'published')
      .eq('archived', false)
      .limit(500);
    for (const level of (Array.isArray(customLevels) ? customLevels : []) as Array<{ id?: string; plays?: number; likes?: number }>) {
      if (!level.id) continue;
      stats[`community_${level.id}`] = {
        plays: Math.max(0, Number(level.plays) || 0),
        likes: Math.max(0, Number(level.likes) || 0),
      };
    }

    let liked: string[] = [];
    const user = await authenticate(request);
    if (user) {
      const { data: likeRows } = await admin
        .schema('muzicmania')
        .from('likes')
        .select('track_id')
        .eq('user_id', user.userId);
      liked = ((Array.isArray(likeRows) ? likeRows : []) as LikeRow[])
        .map((row) => row.track_id)
        .filter((value): value is string => typeof value === 'string');
      const { data: customLikeRows } = await admin
        .schema('muzicmania')
        .from('custom_level_likes')
        .select('level_id')
        .eq('user_id', user.userId);
      for (const row of (Array.isArray(customLikeRows) ? customLikeRows : []) as Array<{ level_id?: string }>) {
        if (row.level_id) liked.push(`community_${row.level_id}`);
      }
    }

    return NextResponse.json(
      { success: true, stats, liked },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json({ success: false, error: 'stats_unavailable' }, { status: 500 });
  }
}
