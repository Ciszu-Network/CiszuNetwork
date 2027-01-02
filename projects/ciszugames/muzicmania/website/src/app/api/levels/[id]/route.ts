import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { buildDebugStatus } from '@ciszu/ui/server';
import { adminClient, authenticate, optionalAuthenticate, verifyStaffElevation } from '../../auth/2fa/_lib';
import { checkContentGuard, moderateContentForContext } from '@/lib/automodServer';
import { chartSchema, normalizeChart, scanLevelDocument } from '@/lib/levels/chartSchema';
import { validateComplexityStructure } from '@/lib/levels/difficultyDetection';
import { policyCategoryLabel } from '@/lib/contentPolicy';
import { canAddLevelToAlbum, getCommunityAlbum, isCommunityBucketUrl, isHttpsUrl, isMuzicStaff, profilesByIds } from '@/lib/communityAlbums';
import {
  MUZIC_LEVEL_AUTHOR,
  complexityForDifficultyName,
  deletedAtOfChart,
  resolveLevelAuthor,
} from '@/lib/levels/levelMeta';

import { validateUnlockConsistency } from '@/lib/albums/unlockServer';
import { syncArtistMention } from '@/lib/artistMentionsServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 40 });
const uuid = /^[0-9a-f-]{36}$/i;

const patchSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(600).optional(),
    difficulty: z.enum(['Easy', 'Normal', 'Hard', 'Convert', 'Expert', 'Unclassified']).optional(),
    bpm: z.number().min(40).max(400).optional(),
    chart_offset: z.number().min(-30).max(30).optional(),
    chart: chartSchema.optional(),
    status: z.enum(['draft', 'published']).optional(),
    archived: z.boolean().optional(),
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
    restore: z.boolean().optional(),
    unlock_by_order: z.boolean().optional(),
    unlock_requirements: z.object({ albums: z.array(z.string().trim().max(120)).max(80).optional(), tracks: z.array(z.string().trim().max(120)).max(80).optional() }).optional(),
    unlock_by_instruction: z.object({ requirePremium: z.boolean().optional(), minXp: z.number().min(0).max(100000000).optional(), minLevel: z.number().min(0).max(100000).optional(), tags: z.array(z.string().trim().max(40)).max(30).optional() }).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'empty_update' });

type Row = Record<string, any>;

async function titleAlreadyExists(sb: any, title: string, excludeId: string): Promise<boolean> {
  const wanted = title.trim().toLowerCase();
  if (!wanted) return false;
  const pattern = title.trim().replace(/[%_]/g, ' ').trim();
  const { data } = await sb
    .schema('muzicmania')
    .from('custom_levels')
    .select('id,title')
    .ilike('title', pattern)
    .neq('id', excludeId)
    .limit(80);
  return (Array.isArray(data) ? data : []).some((row: Row) => String(row.title ?? '').trim().toLowerCase() === wanted);
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.test(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });

  try {
    const { user: viewer, apiTokenRejected } = await optionalAuthenticate(req);
    if (apiTokenRejected) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    const sb = adminClient() as any;
    const { data, error } = await sb
      .schema('muzicmania')
      .from('custom_levels')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });

    const row = data as Row;
    if (row.album_id) {
      const album = await getCommunityAlbum(sb, String(row.album_id));
      if (album && album.visibility === 'private') {
        const staff = viewer ? await isMuzicStaff(sb, viewer.userId) : false;
        const allowed = Boolean(viewer && (album.user_id === viewer.userId || row.user_id === viewer.userId || staff));
        if (!allowed) return NextResponse.json({ error: 'not_found' }, { status: 404 });
      }
    }
    const publicLevel = row.status === 'published' && !row.archived;
    if (!publicLevel) {
      const user = viewer;
      if (!user) return NextResponse.json({ error: 'not_found' }, { status: 404 });
      if (user.userId !== row.user_id) {
        const debug = await buildDebugStatus({
          admin: sb,
          user,
          site: 'muzicmania',
          elevationToken: req.headers.get('x-staff-elevation'),
          verifyElevation: verifyStaffElevation,
        });
        const adminEditor = debug.authorized
          && (debug.staff?.role === 'owner' || debug.staff?.role === 'admin')
          && debug.features.officialEditor;
        if (!adminEditor) return NextResponse.json({ error: 'not_found' }, { status: 404 });
      }
    } else {
      void sb
        .schema('muzicmania')
        .from('custom_levels')
        .update({ plays: Number(row.plays ?? 0) + 1 })
        .eq('id', id);
    }

    let album: Row | null = null;
    if (row.album_id) {
      try { album = await getCommunityAlbum(sb, String(row.album_id)); } catch { album = null; }
    }
    const publisherMap = await profilesByIds(sb, [String(row.user_id)]);
    const publisher = publisherMap.get(String(row.user_id)) ?? null;
    const uploader = row.official
      ? MUZIC_LEVEL_AUTHOR
      : (publisher?.display_name || publisher?.username || null);
    const enriched = {
      ...row,
      complexity: (row.chart?.meta?.complexity as string | undefined) || complexityForDifficultyName(row.difficulty),
      deleted_at: deletedAtOfChart(row.chart),
      author: resolveLevelAuthor(row, { uploadedBy: uploader }),
      uploaded_by: uploader,
      album,
      publisher,
    };
    return NextResponse.json({ level: enriched }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'level_error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.test(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });

  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const parsed = await parseJsonBody(req, patchSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  }

  try {
    const sb = adminClient() as any;
    const { data: current, error: readError } = await sb
      .schema('muzicmania')
      .from('custom_levels')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (readError) throw new Error(readError.message);
    if (!current) return NextResponse.json({ error: 'not_found' }, { status: 404 });

    const isOwner = current.user_id === user.userId;
    const currentDeletedAt = deletedAtOfChart(current.chart);
    const wantsRestore = parsed.data.restore === true;
    const needsOfficialAccess = current.official === true || parsed.data.official === true || parsed.data.official_slot !== undefined;
    let adminEditor = false;
    if (!isOwner || needsOfficialAccess) {
      const debug = await buildDebugStatus({
        admin: sb,
        user,
        site: 'muzicmania',
        elevationToken: req.headers.get('x-staff-elevation'),
        verifyElevation: verifyStaffElevation,
      });
      adminEditor = debug.authorized
        && (debug.staff?.role === 'owner' || debug.staff?.role === 'admin')
        && debug.features.officialEditor;
      if (!isOwner && !adminEditor) {
        return NextResponse.json({ error: 'not_found' }, { status: 404 });
      }
      if (needsOfficialAccess && !adminEditor) {
        return NextResponse.json({ error: 'forbidden_official_editor' }, { status: 403 });
      }
    }

    if (!adminEditor) {
      const guard = await checkContentGuard(sb, user.userId);
      if (!guard.ok) {
        return NextResponse.json({ error: 'automod_restricted', message: guard.message, sanction: guard.sanction ?? null }, { status: 403 });
      }
    }

    if (wantsRestore) {
      const chart: Row = current.chart && typeof current.chart === 'object'
        ? { ...(current.chart as Row) }
        : { formatVersion: '1.0', offset: Number(current.chart_offset ?? 0), notes: [] };
      const meta = { ...((chart.meta && typeof chart.meta === 'object') ? chart.meta as Row : {}) };
      const previousStatus = meta.deletedFromStatus === 'published' ? 'published' : 'draft';
      const previousArchived = Boolean(meta.deletedFromArchived);
      delete meta.deletedAt;
      delete meta.deletedFromStatus;
      delete meta.deletedFromArchived;
      chart.meta = meta;
      const restoreUpdate: Row = {
        chart,
        status: previousStatus,
        archived: previousArchived,
        updated_at: new Date().toISOString(),
      };
      let restoreQuery = sb.schema('muzicmania').from('custom_levels').update(restoreUpdate).eq('id', id);
      if (!adminEditor) restoreQuery = restoreQuery.eq('user_id', user.userId);
      const { data: restored, error: restoreError } = await restoreQuery
        .select('id,user_id,title,description,track_id,difficulty,bpm,chart_offset,status,archived,official,official_slot,plays,likes,created_at,updated_at,published_at,artist,artist_user_id,album_id,audio_url,cover_url,disc_url,duration_sec,source_url,license,license_url,unlock_by_order,unlock_requirements,unlock_by_instruction')
        .single();
      if (restoreError) throw new Error(restoreError.message);
      return NextResponse.json({ level: { ...(restored as Row), deleted_at: null }, restored: true });
    }

    if (currentDeletedAt) {
      return NextResponse.json({ error: 'level_deleted', message: 'Este nivel está en la papelera. Recupéralo antes de editarlo.' }, { status: 409 });
    }

    const effectiveTitle = parsed.data.title ?? current.title;
    const effectiveDescription = parsed.data.description ?? current.description;
    if (parsed.data.title !== undefined && String(effectiveTitle).trim().toLowerCase() !== String(current.title ?? '').trim().toLowerCase()) {
      if (await titleAlreadyExists(sb, String(effectiveTitle), id)) {
        return NextResponse.json({ error: 'title_taken', message: 'Ya existe un nivel con ese nombre. Elige otro título.' }, { status: 409 });
      }
    }
    if (parsed.data.title !== undefined || parsed.data.description !== undefined || parsed.data.status === 'published' || parsed.data.chart !== undefined || parsed.data.chart_offset !== undefined) {
      const chartScan = scanLevelDocument({
        title: String(effectiveTitle ?? ''),
        description: String(effectiveDescription ?? ''),
        chart: parsed.data.chart ?? current.chart,
      });
      if (!chartScan.ok) {
        return NextResponse.json(
          {
            error: 'content_blocked',
            message: `Filtro de contenido: ${Array.from(new Set(chartScan.categories)).map(policyCategoryLabel).join(', ')}. Edita el texto marcado antes de guardar.`,
            categories: chartScan.categories,
            issues: chartScan.issues,
          },
          { status: 422 },
        );
      }
      const textChecks: Array<{ field: string; content: string; context: 'level_title' | 'level_description' }> = [
        { field: 'title', content: String(effectiveTitle ?? ''), context: 'level_title' },
      ];
      if (effectiveDescription) textChecks.push({ field: 'description', content: String(effectiveDescription), context: 'level_description' });
      for (const check of textChecks) {
        const result = await moderateContentForContext(sb, { userId: user.userId, content: check.content, context: check.context });
        if (!result.ok) {
          return NextResponse.json(
            { error: 'automod_blocked', field: check.field, issue: result.message, message: result.message, categories: result.categories ?? [], moderation: result.moderation ?? null },
            { status: 422 },
          );
        }
      }
    }

    const nextAudioUrl = parsed.data.audio_url !== undefined ? (parsed.data.audio_url?.trim() || null) : (current.audio_url ?? null);
    const nextArtistUserId = parsed.data.artist_user_id !== undefined
      ? (parsed.data.artist_user_id || null)
      : (current.artist_user_id ?? null);
    let linkedArtistProfile: Row | null = null;
    if (nextAudioUrl && nextArtistUserId) {
      const { data: artistProfile } = await sb.schema('muzicmania').from('profiles')
        .select('id,username,display_name')
        .eq('id', nextArtistUserId)
        .maybeSingle();
      if (!artistProfile) return NextResponse.json({ error: 'artist_not_found', message: 'La cuenta de artista seleccionada no existe.' }, { status: 404 });
      linkedArtistProfile = artistProfile as Row;
    }
    let nextArtist = linkedArtistProfile
      ? String(linkedArtistProfile.display_name || linkedArtistProfile.username || '').trim()
      : (parsed.data.artist !== undefined ? parsed.data.artist.trim() : String(current.artist ?? ''));
    if (!nextAudioUrl) nextArtist = MUZIC_LEVEL_AUTHOR;
    if (parsed.data.artist !== undefined && nextArtist) {
      const artistCheck = await moderateContentForContext(sb, { userId: user.userId, content: nextArtist, context: 'level_artist' });
      if (!artistCheck.ok) {
        return NextResponse.json(
          { error: 'automod_blocked', field: 'artist', issue: artistCheck.message, message: artistCheck.message, categories: artistCheck.categories ?? [], moderation: artistCheck.moderation ?? null },
          { status: 422 },
        );
      }
    }
    const nextCoverUrl = parsed.data.cover_url !== undefined ? (parsed.data.cover_url?.trim() || null) : (current.cover_url ?? null);
    const nextDiscUrl = parsed.data.disc_url !== undefined ? (parsed.data.disc_url?.trim() || null) : (current.disc_url ?? null);
    const nextSourceUrl = parsed.data.source_url !== undefined ? (parsed.data.source_url?.trim() || null) : (current.source_url ?? null);
    const nextLicense = parsed.data.license !== undefined ? (parsed.data.license?.trim() || null) : (current.license ?? null);
    const nextLicenseUrl = parsed.data.license_url !== undefined ? (parsed.data.license_url?.trim() || null) : (current.license_url ?? null);
    if (parsed.data.audio_url !== undefined && nextAudioUrl && !isCommunityBucketUrl(nextAudioUrl)) {
      return NextResponse.json({ error: 'invalid_audio_url', message: 'El audio debe subirse desde el editor a MuzicMania (bucket comunitario).' }, { status: 400 });
    }
    if (parsed.data.cover_url !== undefined && nextCoverUrl && !isCommunityBucketUrl(nextCoverUrl) && !isHttpsUrl(nextCoverUrl)) {
      return NextResponse.json({ error: 'invalid_cover_url' }, { status: 400 });
    }
    if (parsed.data.disc_url !== undefined && nextDiscUrl && !isCommunityBucketUrl(nextDiscUrl) && !isHttpsUrl(nextDiscUrl)) {
      return NextResponse.json({ error: 'invalid_disc_url' }, { status: 400 });
    }
    if (parsed.data.source_url !== undefined && nextSourceUrl && !isHttpsUrl(nextSourceUrl)) {
      return NextResponse.json({ error: 'invalid_source_url' }, { status: 400 });
    }
    if (parsed.data.license_url !== undefined && nextLicenseUrl && !isHttpsUrl(nextLicenseUrl)) {
      return NextResponse.json({ error: 'invalid_license_url' }, { status: 400 });
    }
    if (nextAudioUrl && !nextArtist) {
      return NextResponse.json({ error: 'artist_required', message: 'No se detectó el autor del audio: indícalo manualmente antes de guardar.' }, { status: 400 });
    }
    if (nextAudioUrl && !nextLicense) {
      return NextResponse.json({ error: 'license_required', message: 'Indica la licencia de uso del audio.' }, { status: 400 });
    }
    const nextAlbumId: string | null = parsed.data.album_id !== undefined ? (parsed.data.album_id || null) : (current.album_id ?? null);
    if (parsed.data.album_id !== undefined && nextAlbumId && nextAlbumId !== current.album_id) {
      const album = await getCommunityAlbum(sb, nextAlbumId);
      if (!album) return NextResponse.json({ error: 'album_not_found' }, { status: 404 });
      if (!(await canAddLevelToAlbum(sb, user.userId, album))) {
        return NextResponse.json({ error: 'album_not_allowed', message: 'No puedes añadir niveles a este álbum.' }, { status: 403 });
      }
    }

    const update: Row = {};
    if (parsed.data.title !== undefined) update.title = parsed.data.title;
    if (parsed.data.description !== undefined) update.description = parsed.data.description;
    if (parsed.data.difficulty !== undefined) update.difficulty = parsed.data.difficulty;
    if (parsed.data.bpm !== undefined) update.bpm = parsed.data.bpm;
    if (parsed.data.archived !== undefined) update.archived = parsed.data.archived;
    if (parsed.data.artist !== undefined || nextArtist !== String(current.artist ?? '') || !nextAudioUrl) update.artist = nextArtist;
    if (parsed.data.artist_user_id !== undefined || nextArtistUserId !== (current.artist_user_id ?? null) || !nextAudioUrl) update.artist_user_id = nextAudioUrl ? nextArtistUserId : null;
    if (parsed.data.album_id !== undefined) update.album_id = nextAlbumId;
    if (parsed.data.unlock_by_order !== undefined) update.unlock_by_order = parsed.data.unlock_by_order;
    if (parsed.data.unlock_requirements !== undefined) {
      update.unlock_requirements = {
        albums: Array.from(new Set(parsed.data.unlock_requirements.albums ?? [])),
        tracks: Array.from(new Set(parsed.data.unlock_requirements.tracks ?? [])),
      };
    }
    if (parsed.data.unlock_by_instruction !== undefined) update.unlock_by_instruction = parsed.data.unlock_by_instruction;
    if (parsed.data.unlock_by_order !== undefined || parsed.data.unlock_requirements !== undefined) {
      const unlockCheck = await validateUnlockConsistency(sb, {
        nodeKey: `track:${id}`,
        requirements: update.unlock_requirements ?? current.unlock_requirements,
        unlockByOrder: update.unlock_by_order !== undefined ? update.unlock_by_order === true : current.unlock_by_order === true,
      });
      if (!unlockCheck.ok) {
        return NextResponse.json({ error: 'unlock_inconsistency', message: unlockCheck.message, cycles: unlockCheck.cycles }, { status: 409 });
      }
    }
    if (parsed.data.audio_url !== undefined) update.audio_url = nextAudioUrl;
    if (parsed.data.cover_url !== undefined) update.cover_url = nextCoverUrl;
    if (parsed.data.disc_url !== undefined) update.disc_url = nextDiscUrl;
    if (parsed.data.source_url !== undefined) update.source_url = nextSourceUrl;
    if (parsed.data.license !== undefined) update.license = nextLicense;
    if (parsed.data.license_url !== undefined) update.license_url = nextLicenseUrl;
    if (parsed.data.duration_sec !== undefined) update.duration_sec = parsed.data.duration_sec;
    if (needsOfficialAccess && parsed.data.official !== undefined) update.official = parsed.data.official;
    if (needsOfficialAccess && parsed.data.official_slot !== undefined) update.official_slot = parsed.data.official_slot;

    if (parsed.data.chart !== undefined || parsed.data.chart_offset !== undefined) {
      const chart = normalizeChart(parsed.data.chart ?? current.chart, parsed.data.chart_offset ?? current.chart_offset);
      if (!chart) return NextResponse.json({ error: 'invalid_chart' }, { status: 400 });
      const contentScan = scanLevelDocument({ title: effectiveTitle, description: effectiveDescription, chart });
      chart.meta = { ...(chart.meta ?? {}), safeForWork: contentScan.safeForWork };
      update.chart = chart;
      update.chart_offset = chart.offset;
    }

    const nextStatus = parsed.data.status ?? current.status;
    const nextArchived = parsed.data.archived ?? current.archived;
    if (nextStatus === 'published') {
      const chart = update.chart ?? current.chart;
      const notes = Array.isArray(chart?.notes) ? chart.notes : [];
      if (notes.length === 0) {
        return NextResponse.json({ error: 'empty_chart' }, { status: 400 });
      }
      const structure = validateComplexityStructure(chart?.variants, notes);
      if (!structure.ok) {
        return NextResponse.json(
          { error: 'invalid_complexity_order', message: structure.error, counts: structure.counts },
          { status: 400 },
        );
      }
      if (nextArchived) {
        return NextResponse.json({ error: 'archived_cannot_publish' }, { status: 400 });
      }
    }
    if (parsed.data.status !== undefined) update.status = parsed.data.status;

    let updateQuery = sb
      .schema('muzicmania')
      .from('custom_levels')
      .update(update)
      .eq('id', id);
    if (!adminEditor) updateQuery = updateQuery.eq('user_id', user.userId);
    const { data, error } = await updateQuery
      .select('id,user_id,title,description,track_id,difficulty,bpm,chart_offset,status,archived,official,official_slot,plays,likes,created_at,updated_at,published_at,artist,artist_user_id,album_id,audio_url,cover_url,disc_url,duration_sec,source_url,license,license_url,unlock_by_order,unlock_requirements,unlock_by_instruction')
      .single();
    if (error) throw new Error(error.message);
    const effectiveArtistUserId = (data as Row).artist_user_id ? String((data as Row).artist_user_id) : null;
    const effectiveAudioUrl = (data as Row).audio_url ? String((data as Row).audio_url) : '';
    const effectivePublished = nextStatus === 'published' || (parsed.data.status === undefined && (data as Row).status === 'published');
    if (effectiveArtistUserId && effectiveAudioUrl && (effectivePublished || parsed.data.artist_user_id !== undefined || parsed.data.status === 'published')) {
      await syncArtistMention(sb, {
        levelId: id,
        levelTitle: String((data as Row).title ?? effectiveTitle ?? ''),
        artistUserId: effectiveArtistUserId,
        publisherUserId: String((data as Row).user_id ?? user.userId),
      });
    }
    let reward: Row | null = null;
    if (nextStatus === 'published') {
      const { data: rewardData, error: rewardError } = await sb.schema('muzicmania').rpc('grant_level_upload_reward', {
        p_user_id: user.userId,
        p_level_id: id,
      });
      if (rewardError) console.error('[levels/reward]', { levelId: id, message: String(rewardError.message ?? '').slice(0, 200) });
      else if (rewardData && typeof rewardData === 'object') reward = rewardData as Row;
    }
    return NextResponse.json({ level: data, reward });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'update_level_error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.test(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });

  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  try {
    const sb = adminClient() as any;
    const { data: current } = await sb
      .schema('muzicmania')
      .from('custom_levels')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (!current) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const isOwner = current.user_id === user.userId;
    let adminEditor = false;
    if (!isOwner || current.official === true) {
      const debug = await buildDebugStatus({
        admin: sb,
        user,
        site: 'muzicmania',
        elevationToken: req.headers.get('x-staff-elevation'),
        verifyElevation: verifyStaffElevation,
      });
      adminEditor = debug.authorized
        && (debug.staff?.role === 'owner' || debug.staff?.role === 'admin')
        && debug.features.officialEditor;
      if (!isOwner && !adminEditor) return NextResponse.json({ error: 'not_found' }, { status: 404 });
      if (current.official === true && !adminEditor) return NextResponse.json({ error: 'forbidden_official_editor' }, { status: 403 });
    }

    // Soft-delete: el nivel va a la papelera durante 10 días y luego se purga.
    const chart: Row = current.chart && typeof current.chart === 'object'
      ? { ...(current.chart as Row) }
      : { formatVersion: '1.0', offset: Number(current.chart_offset ?? 0), notes: [] };
    const existingMeta = chart.meta && typeof chart.meta === 'object' ? chart.meta as Row : {};
    const alreadyDeletedAt = typeof existingMeta.deletedAt === 'string' && existingMeta.deletedAt ? existingMeta.deletedAt : null;
    const deletedAt = alreadyDeletedAt ?? new Date().toISOString();
    chart.meta = {
      ...existingMeta,
      deletedAt,
      deletedFromStatus: existingMeta.deletedFromStatus ?? (current.status === 'published' ? 'published' : 'draft'),
      deletedFromArchived: existingMeta.deletedFromArchived ?? Boolean(current.archived),
    };
    let trashQuery = sb
      .schema('muzicmania')
      .from('custom_levels')
      .update({
        chart,
        status: 'draft',
        archived: true,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (!adminEditor) trashQuery = trashQuery.eq('user_id', user.userId);
    const { error } = await trashQuery;
    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true, softDeleted: true, deleted_at: deletedAt });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'delete_level_error' }, { status: 500 });
  }
}
