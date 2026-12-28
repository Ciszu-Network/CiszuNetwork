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
    }

    return NextResponse.json(
      { success: true, stats, liked },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json({ success: false, error: 'stats_unavailable' }, { status: 500 });
  }
}
