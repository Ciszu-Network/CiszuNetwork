import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { ALL_LIBRARY_TRACK_IDS } from '@/lib/trackIds';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 40 });
const TRACK_IDS = ALL_LIBRARY_TRACK_IDS;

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
  const communityLevelId = trackId.startsWith('community_') ? trackId.slice('community_'.length) : '';
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (communityLevelId) {
    if (!uuidRe.test(communityLevelId)) return NextResponse.json({ error: 'invalid_track' }, { status: 400 });
  } else if (!TRACK_IDS.has(trackId)) {
    return NextResponse.json({ error: 'invalid_track' }, { status: 400 });
  }

  try {
    const admin = adminClient() as any;
    const schema = admin.schema('muzicmania');

    if (communityLevelId) {
      const { data: level } = await schema
        .from('custom_levels')
        .select('id,likes,status,archived')
        .eq('id', communityLevelId)
        .maybeSingle();
      if (!level || level.status !== 'published' || level.archived) {
        return NextResponse.json({ error: 'invalid_track' }, { status: 404 });
      }
      const { data: existingLike } = await schema
        .from('custom_level_likes')
        .select('level_id')
        .eq('level_id', communityLevelId)
        .eq('user_id', user.userId)
        .maybeSingle();
      const currentlyLiked = Boolean(existingLike);
      const nextLiked = typeof body?.liked === 'boolean' ? body.liked : !currentlyLiked;
      let likes = Math.max(0, Number(level.likes ?? 0));
      if (nextLiked && !currentlyLiked) {
        const { error } = await schema.from('custom_level_likes').insert({ level_id: communityLevelId, user_id: user.userId });
        if (!error) {
          const { data: updated } = await schema.from('custom_levels').update({ likes: likes + 1 }).eq('id', communityLevelId).select('likes').maybeSingle();
          likes = Math.max(0, Number(updated?.likes ?? likes + 1));
        }
      } else if (!nextLiked && currentlyLiked) {
        await schema.from('custom_level_likes').delete().eq('level_id', communityLevelId).eq('user_id', user.userId);
        const { data: updated } = await schema.from('custom_levels').update({ likes: Math.max(0, likes - 1) }).eq('id', communityLevelId).select('likes').maybeSingle();
        likes = Math.max(0, Number(updated?.likes ?? likes - 1));
      }
      return NextResponse.json(
        { success: true, liked: nextLiked, likes, plays: 0 },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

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
