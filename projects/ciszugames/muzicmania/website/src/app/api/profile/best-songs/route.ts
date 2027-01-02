import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient } from '../../auth/2fa/_lib';
import { TRACKS_DATA } from '@/data/tracks';
import { trackCover } from '@/utils/musicAssets';
import { SEASON_CONFIGS } from '@/lib/seasons';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 120 });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Mejores canciones reales del perfil (una por track) + todos los récords. */
export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ songs: [], records: [], error: 'rate_limited' }, { status: 429 });
  const userId = (req.nextUrl.searchParams.get('userId') || '').trim();
  if (!UUID_RE.test(userId)) return NextResponse.json({ songs: [], records: [], error: 'invalid_user' }, { status: 400 });
  try {
    const admin = adminClient() as any;
    const { data: rows, error } = await admin
      .schema('muzicmania')
      .from('scores')
      .select('track_id,score,accuracy,max_combo,difficulty,created_at,xp_gained,duration_seconds')
      .eq('user_id', userId)
      .order('score', { ascending: false })
      .limit(600);
    if (error) throw new Error(error.message);
    const seen = new Set<string>();
    const best: Array<Record<string, any>> = [];
    for (const row of (rows ?? []) as Array<Record<string, any>>) {
      const trackId = String(row.track_id ?? '');
      if (!trackId || seen.has(trackId)) continue;
      seen.add(trackId);
      best.push(row);
    }
    const allTrackIds = best.map((row) => String(row.track_id ?? ''));
    const communityIds = allTrackIds
      .filter((id) => id.startsWith('community_'))
      .map((id) => id.slice('community_'.length))
      .filter((id) => UUID_RE.test(id));
    const customLevels = new Map<string, Record<string, any>>();
    if (communityIds.length > 0) {
      const { data: levels } = await admin
        .schema('muzicmania')
        .from('custom_levels')
        .select('id,title,difficulty,artist,cover_url,disc_url,status,archived,album_id,duration_sec')
        .in('id', communityIds);
      for (const level of (levels ?? []) as Array<Record<string, any>>) {
        customLevels.set(String(level.id), level);
      }
    }
    const albumIds = Array.from(new Set(Array.from(customLevels.values()).map((level) => level.album_id).filter(Boolean)));
    const albums = new Map<string, { name?: string; cover_url?: string }>();
    if (albumIds.length > 0) {
      const { data: albumRows } = await admin
        .schema('muzicmania')
        .from('community_albums')
        .select('id,name,cover_url')
        .in('id', albumIds);
      for (const album of (albumRows ?? []) as Array<Record<string, any>>) {
        albums.set(String(album.id), { name: String(album.name ?? ''), cover_url: album.cover_url ? String(album.cover_url) : undefined });
      }
    }
    const eventTitles = new Map<string, { title: string; cover?: string; slug: string }>();
    for (const season of SEASON_CONFIGS) {
      eventTitles.set(season.song.trackId, {
        title: season.song.title.en,
        cover: trackCover(season.song.trackId),
        slug: season.slug,
      });
    }
    const records = best.slice(0, 200).map((row, index) => {
      const trackId = String(row.track_id ?? '');
      const known = TRACKS_DATA.find((track) => track.id === trackId);
      const event = eventTitles.get(trackId);
      let title = known?.name ?? event?.title ?? '';
      let artist = known?.artist ?? 'MuzicMania';
      let album = known?.album ?? null;
      let difficulty = String(row.difficulty ?? known?.difficulty ?? 'Normal');
      let levelId: string | null = null;
      let coverUrl = known?.cover_url || (known ? trackCover(known.id) : event?.cover || trackCover(trackId));
      let levelHref: string | null = null;
      let libraryHref: string | null = null;
      let playable = Boolean(known || event);
      if (trackId.startsWith('community_')) {
        levelId = trackId.slice('community_'.length);
        const custom = customLevels.get(levelId);
        title = String(custom?.title || 'Nivel comunitario');
        difficulty = String(custom?.difficulty || difficulty);
        artist = String(custom?.artist || 'Comunidad');
        const albumRow = custom?.album_id ? albums.get(String(custom.album_id)) : null;
        album = albumRow?.name ?? null;
        coverUrl = String(custom?.cover_url || custom?.disc_url || albumRow?.cover_url || '');
        playable = Boolean(custom && custom.status === 'published' && !custom.archived);
        levelHref = playable ? `/play?level=${encodeURIComponent(levelId)}` : null;
        libraryHref = `/library?level=${encodeURIComponent(levelId)}`;
      } else if (known) {
        levelHref = `/play?track=${encodeURIComponent(trackId)}`;
        libraryHref = `/library?track=${encodeURIComponent(trackId)}`;
      } else if (event) {
        const eventYear = new Date(row.created_at || Date.now()).getUTCFullYear();
        const eventKey = `event_${event.slug}_${eventYear}`;
        levelHref = `/play?event=${encodeURIComponent(eventKey)}`;
        libraryHref = `/library?track=${encodeURIComponent(trackId)}`;
      }
      if (!title) title = trackId.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
      return {
        rank: index + 1,
        trackId,
        levelId,
        title,
        artist,
        album,
        difficulty,
        score: Number(row.score ?? 0),
        accuracy: Number(row.accuracy ?? 0),
        maxCombo: Number(row.max_combo ?? 0),
        xpGained: Number(row.xp_gained ?? 0),
        durationSeconds: Number(row.duration_seconds ?? 0),
        createdAt: row.created_at ?? null,
        coverUrl: coverUrl || '',
        levelHref,
        libraryHref,
        isCommunity: trackId.startsWith('community_'),
        playable,
      };
    });
    return NextResponse.json({ songs: records.slice(0, 10), records }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ songs: [], records: [] }, { status: 200 });
  }
}
