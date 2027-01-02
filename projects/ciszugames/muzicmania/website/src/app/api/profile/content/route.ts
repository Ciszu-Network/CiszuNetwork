import { NextRequest, NextResponse } from 'next/server';
import { adminClient, optionalAuthenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LEVEL_COLUMNS = 'id,user_id,title,description,difficulty,bpm,cover_url,disc_url,plays,likes,artist,album_id,published_at,created_at,status,archived,official,audio_url,deleted_at:chart->meta->>deletedAt';

export async function GET(req: NextRequest) {
  const userId = (req.nextUrl.searchParams.get('userId') || '').trim();
  if (!UUID_RE.test(userId)) return NextResponse.json({ error: 'invalid_user' }, { status: 400 });
  const optional = await optionalAuthenticate(req);
  const viewerId = optional.user?.userId ?? null;
  const isOwner = viewerId === userId;
  try {
    const admin = adminClient() as any;
    const { data: profile } = await admin.schema('muzicmania').from('profiles')
      .select('id,username,display_name,show_published_levels_public,show_artist_levels_public')
      .eq('id', userId).maybeSingle();
    if (!profile) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const showPublished = profile.show_published_levels_public !== false || isOwner;
    const showArtist = profile.show_artist_levels_public !== false || isOwner;

    const [publishedRes, mentionsRes] = await Promise.all([
      showPublished
        ? admin.schema('muzicmania').from('custom_levels').select(LEVEL_COLUMNS)
          .eq('user_id', userId).eq('status', 'published').eq('archived', false)
          .order('published_at', { ascending: false }).limit(60)
        : Promise.resolve({ data: [] }),
      showArtist
        ? admin.schema('muzicmania').from('artist_mentions').select('level_id,status,created_at,responded_at')
          .eq('artist_user_id', userId).eq('status', 'accepted').order('created_at', { ascending: false }).limit(100)
        : Promise.resolve({ data: [] }),
    ]);

    const publishedRows = ((publishedRes.data ?? []) as Array<Record<string, any>>).filter((row) => !row.deleted_at);
    const mentionRows = (mentionsRes.data ?? []) as Array<Record<string, any>>;
    const mentionLevelIds = mentionRows.map((row) => String(row.level_id));
    let artistRows: Array<Record<string, any>> = [];
    if (mentionLevelIds.length > 0) {
      const { data: levels } = await admin.schema('muzicmania').from('custom_levels').select(LEVEL_COLUMNS)
        .in('id', mentionLevelIds).eq('status', 'published').eq('archived', false).limit(100);
      const candidateRows = ((levels ?? []) as Array<Record<string, any>>).filter((row) => !row.deleted_at);
      const publisherIds = Array.from(new Set(candidateRows.map((row) => String(row.user_id)).filter(Boolean)));
      const verifiedPublishers = new Set<string>();
      if (publisherIds.length > 0) {
        const { data: tags } = await admin.schema('public').from('account_tags')
          .select('user_id,tag').in('user_id', publisherIds);
        for (const row of (tags ?? []) as Array<{ user_id?: string; tag?: string }>) {
          const tag = String(row.tag ?? '').toLowerCase();
          if (tag === 'verified' || tag === 'official') verifiedPublishers.add(String(row.user_id));
        }
      }
      const mentionByLevel = new Map(mentionRows.map((row) => [String(row.level_id), row]));
      artistRows = candidateRows
        .filter((row) => verifiedPublishers.has(String(row.user_id)))
        .map((row) => ({
          ...row,
          mention: mentionByLevel.get(String(row.id)) ?? null,
          verified_publisher: true,
        }));
    }

    const allRows = [...publishedRows, ...artistRows];
    const albumIds = Array.from(new Set(allRows.map((row) => row.album_id).filter(Boolean)));
    const albumMap = new Map<string, Record<string, any>>();
    if (albumIds.length > 0) {
      const { data: albums } = await admin.schema('muzicmania').from('community_albums')
        .select('id,name,cover_url,visibility').in('id', albumIds);
      for (const album of (albums ?? []) as Array<Record<string, any>>) albumMap.set(String(album.id), album);
    }
    const publisherIds = Array.from(new Set(allRows.map((row) => String(row.user_id)).filter(Boolean)));
    const publisherMap = new Map<string, Record<string, any>>();
    if (publisherIds.length > 0) {
      const { data: profiles } = await admin.schema('muzicmania').from('profiles')
        .select('id,username,display_name,avatar_url').in('id', publisherIds);
      for (const row of (profiles ?? []) as Array<Record<string, any>>) publisherMap.set(String(row.id), row);
    }
    const shape = (row: Record<string, any>) => ({
      ...row,
      album: row.album_id ? albumMap.get(String(row.album_id)) ?? null : null,
      publisher: publisherMap.get(String(row.user_id)) ?? null,
    });
    return NextResponse.json({
      userId,
      isOwner,
      showPublished,
      showArtist,
      publishedLevels: showPublished ? publishedRows.map(shape) : [],
      artistLevels: showArtist ? artistRows.map(shape) : [],
      counts: {
        published: showPublished ? publishedRows.length : 0,
        artist: showArtist ? artistRows.length : 0,
      },
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'profile_content_error' }, { status: 500 });
  }
}
