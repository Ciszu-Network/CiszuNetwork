import { NextRequest, NextResponse } from 'next/server';
import { adminClient, optionalAuthenticate } from '../../auth/2fa/_lib';
import { getMuzicPremiumState } from '@/lib/premium/server';
import { getSeasonByKey } from '@/lib/seasons';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const optional = await optionalAuthenticate(req);
  if (optional.apiTokenRejected) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const user = optional.user;
  if (!user) {
    return NextResponse.json({
      completedAlbums: [],
      completedTracks: [],
      likedAlbums: [],
      profile: null,
    }, { headers: { 'Cache-Control': 'no-store' } });
  }
  try {
    const admin = adminClient() as any;
    const [profileRes, tagsRes, completionsRes, scoresRes, likesRes, premiumState] = await Promise.all([
      admin.schema('muzicmania').from('profiles').select('xp,level,historical_xp,historical_level').eq('id', user.userId).maybeSingle(),
      admin.schema('public').from('account_tags').select('tag').eq('user_id', user.userId),
      admin.schema('muzicmania').from('album_completions').select('album_key,album_id,album_name').eq('user_id', user.userId).limit(500),
      admin.schema('muzicmania').from('scores').select('track_id').eq('user_id', user.userId).eq('won', true).limit(2000),
      admin.schema('muzicmania').from('album_likes').select('album_key').eq('user_id', user.userId).limit(500),
      getMuzicPremiumState(user.userId).catch(() => null),
    ]);
    const completedAlbums = new Set<string>();
    for (const row of (completionsRes?.data ?? []) as Array<Record<string, unknown>>) {
      if (row.album_key) completedAlbums.add(String(row.album_key));
      if (row.album_id) {
        completedAlbums.add(String(row.album_id));
        completedAlbums.add(`community:${String(row.album_id)}`);
      }
      if (row.album_name) completedAlbums.add(String(row.album_name));
    }
    const completedTracks = new Set<string>();
    for (const row of (scoresRes?.data ?? []) as Array<Record<string, unknown>>) {
      if (!row.track_id) continue;
      const id = String(row.track_id);
      completedTracks.add(id);
      if (id.startsWith('community_')) completedTracks.add(id.slice('community_'.length));
    }
    const profileRow = profileRes?.data as Record<string, unknown> | null;
    return NextResponse.json({
      completedAlbums: Array.from(completedAlbums),
      completedTracks: Array.from(completedTracks),
      likedAlbums: ((likesRes?.data ?? []) as Array<{ album_key?: string }>).map((row) => String(row.album_key ?? '')).filter(Boolean),
      profile: {
        premium: Boolean(premiumState?.entitlement?.hasPremium),
        xp: Number(profileRow?.xp ?? 0),
        level: Number(profileRow?.level ?? 1),
        tags: ((tagsRes?.data ?? []) as Array<{ tag?: string }>).map((row) => String(row.tag ?? '').toLowerCase()).filter(Boolean),
      },
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ completedAlbums: [], completedTracks: [], likedAlbums: [], profile: null }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
