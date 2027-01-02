import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate, optionalAuthenticate } from '../../auth/2fa/_lib';
import { checkContentGuard, moderateContentForContext } from '@/lib/automodServer';
import {
  ALBUM_VISIBILITY_VALUES,
  canAddLevelToAlbum,
  canManageAlbum,
  canSeeAlbum,
  getAlbumMemberIds,
  getCommunityAlbum,
  isCommunityBucketUrl,
  isHttpsUrl,
  isMuzicStaff,
  profilesByIds,
  publicAlbum,
  type CommunityAlbumRow,
} from '@/lib/communityAlbums';
import { MUZIC_LEVEL_AUTHOR, complexityForDifficultyName, resolveLevelAuthor } from '@/lib/levels/levelMeta';

import { validateUnlockConsistency } from '@/lib/albums/unlockServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 80 });
const patchSchema = z.object({
  name: z.string().trim().min(1).max(80).refine((value) => !/[<>\u0000-\u001F]/.test(value), 'invalid_characters').optional(),
  description: z.string().trim().max(500).optional(),
  visibility: z.enum(ALBUM_VISIBILITY_VALUES as [string, ...string[]]).optional(),
  cover_url: z.string().trim().max(500).optional().nullable(),
  explicit_order: z.boolean().optional(),
  unlock_by_order: z.boolean().optional(),
  unlock_requirements: z.object({ albums: z.array(z.string().trim().max(120)).max(80).optional(), tracks: z.array(z.string().trim().max(120)).max(80).optional() }).optional(),
  unlock_by_instruction: z.object({ requirePremium: z.boolean().optional(), minXp: z.number().min(0).max(100000000).optional(), minLevel: z.number().min(0).max(100000).optional(), tags: z.array(z.string().trim().max(40)).max(30).optional() }).optional(),
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const LEVEL_SUMMARY_COLUMNS = 'id,user_id,title,description,track_id,difficulty,bpm,chart_offset,status,archived,plays,likes,created_at,updated_at,published_at,official,official_slot,artist,artist_user_id,album_id,audio_url,cover_url,duration_sec,source_url,license,license_url,unlock_by_order,unlock_requirements,unlock_by_instruction';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const { user: viewer, apiTokenRejected } = await optionalAuthenticate(req);
  if (apiTokenRejected) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const admin = adminClient() as any;
    const album = await getCommunityAlbum(admin, id);
    if (!album) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    if (!(await canSeeAlbum(admin, viewer?.userId ?? null, album))) {
      return NextResponse.json({ error: 'not_found' }, { status: 404 });
    }
    const staff = viewer ? await isMuzicStaff(admin, viewer.userId) : false;
    const canEdit = Boolean(viewer && (album.user_id === viewer.userId || staff));
    const canAdd = Boolean(viewer && await canAddLevelToAlbum(admin, viewer.userId, album));
    const members = await getAlbumMemberIds(admin, id);
    let levelsQuery = admin
      .schema('muzicmania')
      .from('custom_levels')
      .select(LEVEL_SUMMARY_COLUMNS)
      .eq('album_id', id)
      .eq('archived', false);
    if (!canEdit) levelsQuery = levelsQuery.eq('status', 'published');
    const { data: levelsData, error: levelsError } = await levelsQuery.order('published_at', { ascending: false, nullsFirst: false }).limit(200);
    if (levelsError) throw new Error(levelsError.message);
    const levels = Array.isArray(levelsData) ? levelsData : [];
    const [profiles, memberProfiles] = await Promise.all([
      profilesByIds(admin, [album.user_id, ...levels.map((level: any) => String(level.user_id))]),
      canEdit ? profilesByIds(admin, members) : Promise.resolve(new Map()),
    ]);
    return NextResponse.json({
      album: publicAlbum(album, {
        owner: profiles.get(album.user_id) ?? null,
        level_count: levels.filter((level: any) => level.status === 'published').length,
        member_count: members.length,
        can_edit: canEdit,
        can_add: canAdd,
        is_member: Boolean(viewer && members.includes(viewer.userId)),
        is_staff: staff,
      }),
      members: canEdit
        ? members.map((memberId) => memberProfiles.get(memberId) ?? { id: memberId, username: null, display_name: null, avatar_url: null })
        : [],
      levels: levels.map((level: any) => {
        const publisher = profiles.get(String(level.user_id)) ?? null;
        const uploadedBy = level.official
          ? MUZIC_LEVEL_AUTHOR
          : (publisher?.display_name || publisher?.username || null);
        return {
          ...level,
          complexity: complexityForDifficultyName(level.difficulty),
          uploaded_by: uploadedBy,
          author: resolveLevelAuthor(level, { uploadedBy }),
          publisher,
          album: { id: album.id, name: album.name, visibility: album.visibility, cover_url: album.cover_url ?? null },
        };
      }),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'album_load_failed' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, patchSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  try {
    const admin = adminClient() as any;
    const album = await getCommunityAlbum(admin, id);
    if (!album) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    if (!(await canManageAlbum(admin, user.userId, album))) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }
    const guard = await checkContentGuard(admin, user.userId);
    if (!guard.ok) {
      return NextResponse.json({ error: 'automod_restricted', message: guard.message, sanction: guard.sanction ?? null }, { status: 403 });
    }
    for (const check of [
      ...(parsed.data.name !== undefined ? [{ field: 'name', content: parsed.data.name, context: 'album_name' as const }] : []),
      ...(parsed.data.description !== undefined ? [{ field: 'description', content: parsed.data.description, context: 'album_description' as const }] : []),
    ]) {
      const result = await moderateContentForContext(admin, { userId: user.userId, content: check.content, context: check.context });
      if (!result.ok) {
        return NextResponse.json(
          { error: 'automod_blocked', field: check.field, issue: result.message, message: result.message, categories: result.categories ?? [], moderation: result.moderation ?? null },
          { status: 422 },
        );
      }
    }
    const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (parsed.data.name !== undefined) update.name = parsed.data.name;
    if (parsed.data.description !== undefined) update.description = parsed.data.description;
    if (parsed.data.visibility !== undefined) update.visibility = parsed.data.visibility;
    if (parsed.data.cover_url !== undefined) {
      const cover = parsed.data.cover_url?.trim() || null;
      if (cover && !isCommunityBucketUrl(cover) && !isHttpsUrl(cover)) {
        return NextResponse.json({ error: 'invalid_cover_url' }, { status: 400 });
      }
      update.cover_url = cover;
    }
    if (parsed.data.explicit_order !== undefined) update.explicit_order = parsed.data.explicit_order;
    if (parsed.data.unlock_by_order !== undefined) update.unlock_by_order = parsed.data.unlock_by_order;
    if (parsed.data.unlock_requirements !== undefined) {
      update.unlock_requirements = {
        albums: Array.from(new Set(parsed.data.unlock_requirements.albums ?? [])),
        tracks: Array.from(new Set(parsed.data.unlock_requirements.tracks ?? [])),
      };
    }
    if (parsed.data.unlock_by_instruction !== undefined) {
      update.unlock_by_instruction = parsed.data.unlock_by_instruction;
    }
    if (parsed.data.unlock_by_order !== undefined || parsed.data.unlock_requirements !== undefined) {
      const unlockCheck = await validateUnlockConsistency(admin, {
        nodeKey: `album:${id}`,
        requirements: update.unlock_requirements ?? album.unlock_requirements,
        unlockByOrder: update.unlock_by_order !== undefined ? update.unlock_by_order === true : album.unlock_by_order === true,
      });
      if (!unlockCheck.ok) {
        return NextResponse.json({ error: 'unlock_inconsistency', message: unlockCheck.message, cycles: unlockCheck.cycles }, { status: 409 });
      }
    }
    if (Object.keys(update).length <= 1) return NextResponse.json({ error: 'empty_update' }, { status: 400 });
    const { data, error } = await admin
      .schema('muzicmania')
      .from('community_albums')
      .update(update)
      .eq('id', id)
      .select('id,user_id,name,description,cover_url,visibility,explicit_order,unlock_by_order,unlock_requirements,unlock_by_instruction,created_at,updated_at')
      .single();
    if (error) throw new Error(error.message);
    const updated = data as CommunityAlbumRow;
    const profiles = await profilesByIds(admin, [updated.user_id]);
    const staff = await isMuzicStaff(admin, user.userId);
    return NextResponse.json({
      album: publicAlbum(updated, {
        owner: profiles.get(updated.user_id) ?? null,
        can_edit: true,
        can_add: true,
        is_staff: staff,
      }),
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'album_update_failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  try {
    const admin = adminClient() as any;
    const album = await getCommunityAlbum(admin, id);
    if (!album) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    if (!(await canManageAlbum(admin, user.userId, album))) {
      return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }
    const { error } = await admin.schema('muzicmania').from('community_albums').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'album_delete_failed' }, { status: 500 });
  }
}
