import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { TRACKS_DATA } from '@/data/tracks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 40 });
const TRACK_IDS = new Set(TRACKS_DATA.map((track) => track.id));

interface LikeRow {
  id?: string;
  user_id?: string;
  track_id?: string;
}

/**
 * Like/unlike real de un track. Requiere sesión CISZU ID válida (Bearer) y
 * persiste en `muzicmania.likes`; el trigger `update_track_like_count`
 * actualiza `muzicmania.track_stats.like_count`.
 */
export async function POST(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { track_id?: unknown; liked?: unknown }
    | null;
  const trackId = typeof body?.track_id === 'string' ? body.track_id.trim() : '';
  if (!TRACK_IDS.has(trackId)) {
    return NextResponse.json({ error: 'invalid_track' }, { status: 400 });
  }

  try {
    const admin = adminClient() as any;
    const schema = admin.schema('muzicmania');

    const { data: existing } = await schema
      .from('likes')
      .select('id, user_id, track_id')
      .eq('user_id', user.userId)
      .eq('track_id', trackId)
      .maybeSingle();

    const currentlyLiked = Boolean(existing);
    const nextLiked =
      typeof body?.liked === 'boolean' ? body.liked : !currentlyLiked;

    if (nextLiked && !currentlyLiked) {
      const { error } = await schema.from('likes').insert({
        user_id: user.userId,
        track_id: trackId,
      });
      if (error) {
        const duplicate = String((error as { code?: string }).code || '') === '23505'
          || String((error as { message?: string }).message || '').toLowerCase().includes('duplicate');
        if (!duplicate) {
          return NextResponse.json({ error: 'like_failed' }, { status: 500 });
        }
      }
    } else if (!nextLiked && currentlyLiked) {
      const { error } = await schema
        .from('likes')
        .delete()
        .eq('user_id', user.userId)
        .eq('track_id', trackId);
      if (error) {
        return NextResponse.json({ error: 'unlike_failed' }, { status: 500 });
      }
    }

    const { data: statRow } = await schema
      .from('track_stats')
      .select('play_count, like_count')
      .eq('track_id', trackId)
      .maybeSingle();

    const { data: existingLikes } = await schema
      .from('likes')
      .select('id')
      .eq('track_id', trackId);

    const likes = Array.isArray(existingLikes)
      ? existingLikes.length
      : Math.max(0, Number(statRow?.like_count) || 0);

    return NextResponse.json(
      {
        success: true,
        liked: nextLiked,
        likes,
        plays: Math.max(0, Number(statRow?.play_count) || 0),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json({ error: 'like_failed' }, { status: 500 });
  }
}
