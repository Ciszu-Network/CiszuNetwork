import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { buildDebugStatus } from '@ciszu/ui/server';
import { adminClient, authenticate, optionalAuthenticate, verifyStaffElevation } from '../auth/2fa/_lib';
import { checkContentGuard, moderateContentForContext } from '@/lib/automodServer';
import { chartSchema, normalizeChart, scanLevelDocument } from '@/lib/levels/chartSchema';
import { policyCategoryLabel } from '@/lib/contentPolicy';
import { canAddLevelToAlbum, getCommunityAlbum, isCommunityBucketUrl, isHttpsUrl, isMuzicStaff, profilesByIds } from '@/lib/communityAlbums';
import { validateUnlockConsistency } from '@/lib/albums/unlockServer';
import { syncArtistMention } from '@/lib/artistMentionsServer';
import {
  LEVEL_TRASH_RETENTION_MS,
  MUZIC_LEVEL_AUTHOR,
  complexityForDifficultyName,
  resolveLevelAuthor,
} from '@/lib/levels/levelMeta';

const LEVEL_LIST_COLUMNS = [
  'id', 'user_id', 'title', 'description', 'track_id', 'difficulty', 'bpm', 'chart_offset',
  'status', 'archived', 'official', 'official_slot', 'plays', 'likes', 'created_at',
  'updated_at', 'published_at', 'artist', 'artist_user_id', 'album_id', 'audio_url', 'cover_url', 'disc_url',
  'duration_sec', 'source_url', 'license', 'license_url',
  'complexity:chart->meta->>complexity',
  'difficultyRating:chart->meta->>difficultyRating',
  'tags:chart->meta->tags',
  'easy_speed:chart->variants->easy->>speed',
  'normal_speed:chart->variants->normal->>speed',
  'hard_speed:chart->variants->hard->>speed',
  'deleted_at:chart->meta->>deletedAt',
  'unlock_by_order', 'unlock_requirements', 'unlock_by_instruction',
].join(',');

async function purgeExpiredDeletedLevels(sb: any, userId?: string): Promise<void> {
  try {
    let query = sb
      .schema('muzicmania')
      .from('custom_levels')
      .select('id,deleted_at:chart->meta->>deletedAt')
      .limit(500);
    if (userId) query = query.eq('user_id', userId);
    const { data } = await query;
    const cutoff = Date.now() - LEVEL_TRASH_RETENTION_MS;
    const expired = ((data ?? []) as Row[])
      .filter((row) => {
        const stamp = row.deleted_at ? Date.parse(String(row.deleted_at)) : NaN;
        return Number.isFinite(stamp) && stamp <= cutoff;
      })
      .map((row) => String(row.id));
    if (expired.length === 0) return;
    await sb.schema('muzicmania').from('custom_levels').delete().in('id', expired);
  } catch {
    /* la limpieza oportunista nunca bloquea la biblioteca */
  }
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });

const createSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(600).optional(),
  track_id: z.string().trim().min(1).max(80),
  difficulty: z.enum(['Easy', 'Normal', 'Hard', 'Convert', 'Expert', 'Unclassified']).optional(),
  bpm: z.number().min(40).max(400),
  chart_offset: z.number().min(-30).max(30).optional(),
  chart: chartSchema,
  official: z.boolean().optional(),
  official_slot: z.string().trim().max(80).optional(),
  artist: z.string().trim().max(120).optional(),
  artist_user_id: z.string().uuid().nullable().optional(),
  album_id: z.string().uuid().nullable().optional(),
  audio_url: z.string().trim().max(500).nullable().optional(),
  cover_url: z.string().trim().max(500).nullable().optional(),
  disc_url: z.string().trim().max(500).nullable().optional(),
  source_url: z.string().trim().max(500).nullable().optional(),
  license: z.string().trim().max(120).nullable().optional(),
  license_url: z.string().trim().max(500).nullable().optional(),
  duration_sec: z.number().int().min(0).max(3600).optional(),
  unlock_by_order: z.boolean().optional(),
  unlock_requirements: z.object({ albums: z.array(z.string().trim().max(120)).max(80).optional(), tracks: z.array(z.string().trim().max(120)).max(80).optional() }).optional(),
  unlock_by_instruction: z.object({ requirePremium: z.boolean().optional(), minXp: z.number().min(0).max(100000000).optional(), minLevel: z.number().min(0).max(100000).optional(), tags: z.array(z.string().trim().max(40)).max(30).optional() }).optional(),
});

type Row = Record<string, any>;

function safeQuery(value: string | null): string {
  return (value ?? '').replace(/[%_(),]/g, ' ').trim().slice(0, 80);
}

async function titleAlreadyExists(sb: any, title: string, excludeId?: string): Promise<boolean> {
  const wanted = title.trim().toLowerCase();
  if (!wanted) return false;
  const pattern = title.trim().replace(/[%_]/g, ' ').trim();
  let query = sb
    .schema('muzicmania')
    .from('custom_levels')
    .select('id,title')
    .ilike('title', pattern)
    .limit(80);
  if (excludeId) query = query.neq('id', excludeId);
  const { data } = await query;
  return (Array.isArray(data) ? data : []).some((row: Row) => String(row.title ?? '').trim().toLowerCase() === wanted);
}

export async function GET(req: NextRequest) {
  let sb: any;
  try {
    sb = adminClient();
  } catch {
    return NextResponse.json({ error: 'supabase_not_configured' }, { status: 500 });
  }

  const url = new URL(req.url);
  const scopeParam = url.searchParams.get('scope');
  const scope = scopeParam === 'mine' ? 'mine' : scopeParam === 'official' ? 'official' : scopeParam === 'admin' ? 'admin' : 'public';
  const q = safeQuery(url.searchParams.get('q'));
  const difficulty = url.searchParams.get('difficulty');
  const track = safeQuery(url.searchParams.get('track'));
  const includeArchived = url.searchParams.get('archived') === '1';
  const state = url.searchParams.get('state') ?? '';
  const includeAllMine = scope === 'mine' && (state === 'all' || includeArchived);
  let publicViewer: Awaited<ReturnType<typeof optionalAuthenticate>>['user'] = null;
  if (scope === 'public' || scope === 'official') {
    const optional = await optionalAuthenticate(req);
    if (optional.apiTokenRejected) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    publicViewer = optional.user;
  }

  let query = sb
    .schema('muzicmania')
    .from('custom_levels')
    .select(LEVEL_LIST_COLUMNS);

  if (scope === 'admin') {
    const user = await authenticate(req);
    if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    const debug = await buildDebugStatus({
      admin: sb,
      user,
      site: 'muzicmania',
      elevationToken: req.headers.get('x-staff-elevation'),
      verifyElevation: verifyStaffElevation,
    });
    if (!debug.authorized || !debug.features.officialEditor || (debug.staff?.role !== 'owner' && debug.staff?.role !== 'admin')) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }
    await purgeExpiredDeletedLevels(sb);
    query = query.order('updated_at', { ascending: false });
  } else if (scope === 'mine') {
    const user = await authenticate(req);
    if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    await purgeExpiredDeletedLevels(sb, user.userId);
    query = query.eq('user_id', user.userId).order('updated_at', { ascending: false });
    if (!includeAllMine) query = query.eq('archived', false);
  } else if (scope === 'official') {
    query = query.eq('official', true).eq('status', 'published').eq('archived', false).order('updated_at', { ascending: false });
  } else {
    query = query.eq('status', 'published').eq('archived', false).order('published_at', { ascending: false });
  }

  if (q) query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%,artist.ilike.%${q}%`);
  if (difficulty && ['Easy', 'Normal', 'Hard', 'Convert', 'Expert', 'Unclassified'].includes(difficulty)) query = query.eq('difficulty', difficulty);
  if (track) query = query.eq('track_id', track);

  const { data, error } = await query.limit(scope === 'mine' && state === 'all' ? 200 : scope === 'public' ? 300 : scope === 'official' ? 150 : 150);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  let rows = (data ?? []) as Row[];
  if (scope === 'mine') {
    // Sin `state=all`/`archived=1` también se ocultan los niveles en papelera
    // (aunque su `archived` sea true). Con `state=all` se devuelven todos
    // para que el preeditor pueda filtrar publicados/borradores/archivados/borrados.
    if (!includeAllMine) rows = rows.filter((row) => !row.deleted_at);
  } else {
    rows = rows.filter((row) => !row.deleted_at);
  }
  const db = sb.schema('muzicmania');
  const albumIds = Array.from(new Set(rows.map((row) => row.album_id).filter(Boolean))) as string[];
  const albumMap = new Map<string, Row>();
  if (albumIds.length > 0) {
    const { data: albums } = await db
      .from('community_albums')
      .select('id,user_id,name,description,cover_url,visibility')
      .in('id', albumIds);
    for (const album of (albums ?? []) as Row[]) albumMap.set(String(album.id), album);
  }
  if (scope === 'public') {
    const staff = publicViewer ? await isMuzicStaff(sb, publicViewer.userId) : false;
    rows = rows.filter((row) => {
      if (!row.album_id) return true;
      const album = albumMap.get(String(row.album_id));
      if (!album || album.visibility !== 'private') return true;
      return Boolean(publicViewer && (album.user_id === publicViewer.userId || staff));
    });
  }
  const publisherMap = await profilesByIds(sb, rows.map((row) => String(row.user_id)));
  const publisherIds = Array.from(new Set(rows.map((row) => String(row.user_id)).filter(Boolean)));
  const verifiedPublishers = new Set<string>();
  if (publisherIds.length > 0) {
    try {
      const { data: tagRows } = await sb.schema('public').from('account_tags').select('user_id,tag').in('user_id', publisherIds);
      for (const tagRow of (tagRows ?? []) as Row[]) {
        const tag = String(tagRow.tag ?? '').trim().toLowerCase();
        if (tag === 'verified' || tag === 'official') verifiedPublishers.add(String(tagRow.user_id));
      }
    } catch { /* tags opcionales */ }
  }
  const enriched = rows.map((row) => {
    const publisher = publisherMap.get(String(row.user_id)) ?? null;
    const uploader = row.official
      ? MUZIC_LEVEL_AUTHOR
      : (publisher?.display_name || publisher?.username || null);
    return {
      ...row,
      complexity: row.complexity || complexityForDifficultyName(row.difficulty),
      difficultyRating: Number(row.difficultyRating) || null,
      easy_speed: Number(row.easy_speed) || null,
      normal_speed: Number(row.normal_speed) || null,
      hard_speed: Number(row.hard_speed) || null,
      deleted_at: row.deleted_at ?? null,
      author: resolveLevelAuthor(row, { uploadedBy: uploader }),
      uploaded_by: uploader,
      album: row.album_id ? albumMap.get(String(row.album_id)) ?? null : null,
      publisher,
      publisher_verified: verifiedPublishers.has(String(row.user_id)),
    };
  });
  // La comunidad publica y espera ver su nivel de inmediato: sin caché de borde
  // para `scope=public` (antes s-maxage=120 + stale-while-revalidate=600 podía
  // ocultar un nivel recién publicado hasta 12 minutos).
  const cacheControl = scope === 'public'
    ? 'no-store'
    : scope === 'official'
      ? 'public, s-maxage=300, stale-while-revalidate=900'
      : 'private, no-store';
  return NextResponse.json({ levels: enriched }, { headers: { 'Cache-Control': cacheControl } });
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const parsed = await parseJsonBody(req, createSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  }
  const chart = normalizeChart(parsed.data.chart, parsed.data.chart_offset ?? 0);
  if (!chart) return NextResponse.json({ error: 'invalid_chart' }, { status: 400 });

  const scan = scanLevelDocument({
    title: parsed.data.title,
    description: parsed.data.description,
    chart: parsed.data.chart,
  });
  if (!scan.ok) {
    return NextResponse.json(
      {
        error: 'content_blocked',
        message: `Filtro de contenido: ${Array.from(new Set(scan.categories)).map(policyCategoryLabel).join(', ')}. Edita el texto marcado antes de guardar.`,
        categories: scan.categories,
        issues: scan.issues,
      },
      { status: 422 },
    );
  }
  chart.meta = { ...(chart.meta ?? {}), safeForWork: scan.safeForWork };

  const sb = adminClient() as any;
  const guard = await checkContentGuard(sb, user.userId);
  if (!guard.ok) {
    return NextResponse.json({ error: 'automod_restricted', message: guard.message, sanction: guard.sanction ?? null }, { status: 403 });
  }
  const textChecks: Array<{ field: string; content: string; context: 'level_title' | 'level_description' }> = [
    { field: 'title', content: parsed.data.title, context: 'level_title' },
  ];
  if (parsed.data.description) textChecks.push({ field: 'description', content: parsed.data.description, context: 'level_description' });
  for (const check of textChecks) {
    const result = await moderateContentForContext(sb, { userId: user.userId, content: check.content, context: check.context });
    if (!result.ok) {
      return NextResponse.json(
        { error: 'automod_blocked', field: check.field, issue: result.message, message: result.message, categories: result.categories ?? [], moderation: result.moderation ?? null },
        { status: 422 },
      );
    }
  }

  const audioUrl = parsed.data.audio_url?.trim() || null;
  const rawArtist = parsed.data.artist?.trim() ?? '';
  const requestedArtistUserId = parsed.data.artist_user_id || null;
  let linkedArtistProfile: Row | null = null;
  if (requestedArtistUserId) {
    const { data: artistProfile } = await sb.schema('muzicmania').from('profiles')
      .select('id,username,display_name')
      .eq('id', requestedArtistUserId)
      .maybeSingle();
    if (!artistProfile) return NextResponse.json({ error: 'artist_not_found', message: 'La cuenta de artista seleccionada no existe.' }, { status: 404 });
    linkedArtistProfile = artistProfile as Row;
  }
  // La música del catálogo MuzicMania siempre declara autor MuzicMania.
  const artist = audioUrl
    ? (linkedArtistProfile
      ? String(linkedArtistProfile.display_name || linkedArtistProfile.username || '').trim()
      : rawArtist)
    : MUZIC_LEVEL_AUTHOR;
  const artistUserId = audioUrl ? requestedArtistUserId : null;
  if (audioUrl && artist) {
    const artistCheck = await moderateContentForContext(sb, { userId: user.userId, content: artist, context: 'level_artist' });
    if (!artistCheck.ok) {
      return NextResponse.json(
        { error: 'automod_blocked', field: 'artist', issue: artistCheck.message, message: artistCheck.message, categories: artistCheck.categories ?? [], moderation: artistCheck.moderation ?? null },
        { status: 422 },
      );
    }
  }
  const coverUrl = parsed.data.cover_url?.trim() || null;
  const discUrl = parsed.data.disc_url?.trim() || null;
  const sourceUrl = parsed.data.source_url?.trim() || null;
  const licenseUrl = parsed.data.license_url?.trim() || null;
  const license = parsed.data.license?.trim() || null;
  if (audioUrl && !isCommunityBucketUrl(audioUrl)) {
    return NextResponse.json({ error: 'invalid_audio_url', message: 'El audio debe subirse desde el editor a MuzicMania (bucket comunitario).' }, { status: 400 });
  }
  if (audioUrl && !artist) {
    return NextResponse.json({ error: 'artist_required', message: 'No se detectó el autor del audio: indícalo manualmente antes de guardar.' }, { status: 400 });
  }
  if (await titleAlreadyExists(sb, parsed.data.title)) {
    return NextResponse.json({ error: 'title_taken', message: 'Ya existe un nivel con ese nombre. Elige otro título.' }, { status: 409 });
  }
  if (audioUrl && !license) {
    return NextResponse.json({ error: 'license_required', message: 'Indica la licencia de uso (por ejemplo CC0, CC BY 4.0 u obra propia).' }, { status: 400 });
  }
  if (coverUrl && !isCommunityBucketUrl(coverUrl) && !isHttpsUrl(coverUrl)) {
    return NextResponse.json({ error: 'invalid_cover_url' }, { status: 400 });
  }
  if (discUrl && !isCommunityBucketUrl(discUrl) && !isHttpsUrl(discUrl)) {
    return NextResponse.json({ error: 'invalid_disc_url' }, { status: 400 });
  }
  if (sourceUrl && !isHttpsUrl(sourceUrl)) return NextResponse.json({ error: 'invalid_source_url' }, { status: 400 });
  if (licenseUrl && !isHttpsUrl(licenseUrl)) return NextResponse.json({ error: 'invalid_license_url' }, { status: 400 });

  const albumId = parsed.data.album_id || null;
  if (albumId) {
    const album = await getCommunityAlbum(sb, albumId);
    if (!album) return NextResponse.json({ error: 'album_not_found' }, { status: 404 });
    if (!(await canAddLevelToAlbum(sb, user.userId, album))) {
      return NextResponse.json({ error: 'album_not_allowed', message: 'No puedes añadir niveles a este álbum.' }, { status: 403 });
    }
  }

  const wantsOfficial = parsed.data.official === true;
  if (wantsOfficial) {
    if (!parsed.data.official_slot) return NextResponse.json({ error: 'official_slot_required' }, { status: 400 });
    const debug = await buildDebugStatus({
      admin: sb,
      user,
      site: 'muzicmania',
      elevationToken: req.headers.get('x-staff-elevation'),
      verifyElevation: verifyStaffElevation,
    });
    if (!debug.authorized || !debug.features.officialEditor) {
      return NextResponse.json({ error: 'forbidden_official_editor' }, { status: 403 });
    }
  }

  try {
    const levelId = crypto.randomUUID();
    const unlockCheck = await validateUnlockConsistency(sb, {
      nodeKey: `track:${levelId}`,
      requirements: parsed.data.unlock_requirements,
      unlockByOrder: parsed.data.unlock_by_order === true,
    });
    if (!unlockCheck.ok) {
      return NextResponse.json({ error: 'unlock_inconsistency', message: unlockCheck.message, cycles: unlockCheck.cycles }, { status: 409 });
    }
    const { data, error } = await sb
      .schema('muzicmania')
      .from('custom_levels')
      .insert({
        id: levelId,
        user_id: user.userId,
        title: parsed.data.title,
        description: parsed.data.description ?? '',
        track_id: parsed.data.track_id,
        difficulty: parsed.data.difficulty ?? 'Unclassified',
        bpm: parsed.data.bpm,
        chart_offset: chart.offset,
        chart,
        status: 'draft',
        archived: false,
        official: wantsOfficial,
        official_slot: wantsOfficial ? parsed.data.official_slot : null,
        artist,
        artist_user_id: artistUserId,
        album_id: albumId,
        audio_url: audioUrl,
        cover_url: coverUrl,
        disc_url: discUrl,
        source_url: sourceUrl,
        license,
        license_url: licenseUrl,
        duration_sec: parsed.data.duration_sec ?? 0,
        unlock_by_order: parsed.data.unlock_by_order === true,
        unlock_requirements: parsed.data.unlock_requirements ?? { albums: [], tracks: [] },
        unlock_by_instruction: parsed.data.unlock_by_instruction ?? {},
      })
      .select('id')
      .single();
    if (error) throw new Error(error.message);
    if (artistUserId && audioUrl) {
      await syncArtistMention(sb, { levelId: levelId, levelTitle: parsed.data.title, artistUserId, publisherUserId: user.userId });
    }
    return NextResponse.json({ id: data.id, level: data }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'create_level_error' }, { status: 500 });
  }
}
