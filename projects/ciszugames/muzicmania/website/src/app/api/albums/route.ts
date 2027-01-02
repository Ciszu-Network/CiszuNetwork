import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate, optionalAuthenticate } from '../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';
import { checkContentGuard, moderateContentForContext } from '@/lib/automodServer';
import {
  ALBUM_VISIBILITY_VALUES,
  canAddLevelToAlbum,
  canManageAlbum,
  getAlbumMemberIds,
  isCommunityBucketUrl,
  isHttpsUrl,
  isMuzicStaff,
  profilesByIds,
  publicAlbum,
  type CommunityAlbumRow,
} from '@/lib/communityAlbums';

import { validateUnlockConsistency } from '@/lib/albums/unlockServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const createSchema = z.object({
  name: z.string().trim().min(1).max(80).refine((value) => !/[<>\u0000-\u001F]/.test(value), 'invalid_characters'),
  description: z.string().trim().max(500).optional(),
  visibility: z.enum(ALBUM_VISIBILITY_VALUES as [string, ...string[]]).default('closed_public'),
  cover_url: z.string().trim().max(500).optional().nullable(),
  explicit_order: z.boolean().optional(),
  unlock_by_order: z.boolean().optional(),
  unlock_requirements: z.object({ albums: z.array(z.string().trim().max(120)).max(80).optional(), tracks: z.array(z.string().trim().max(120)).max(80).optional() }).optional(),
  unlock_by_instruction: z.object({ requirePremium: z.boolean().optional(), minXp: z.number().min(0).max(100000000).optional(), minLevel: z.number().min(0).max(100000).optional(), tags: z.array(z.string().trim().max(40)).max(30).optional() }).optional(),
});

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const sp = req.nextUrl.searchParams;
  const mine = sp.get('mine') === '1';
  const q = (sp.get('q') ?? '').trim().slice(0, 80);
  const { user, apiTokenRejected } = await optionalAuthenticate(req);
  if (apiTokenRejected) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (mine && !user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  try {
    const admin = adminClient() as any;
    const staff = user ? await isMuzicStaff(admin, user.userId) : false;
    let query = admin
      .schema('muzicmania')
      .from('community_albums')
      .select('id,user_id,name,description,cover_url,visibility,explicit_order,unlock_by_order,unlock_requirements,unlock_by_instruction,created_at,updated_at');
    if (mine) {
      const { data: memberships } = await admin
        .schema('muzicmania')
        .from('community_album_members')
        .select('album_id')
        .eq('user_id', user!.userId);
      const memberIds = ((memberships ?? []) as Array<{ album_id?: string }>)
        .map((row) => String(row.album_id ?? ''))
        .filter(Boolean);
      query = memberIds.length
        ? query.or(`user_id.eq.${user!.userId},id.in.(${memberIds.join(',')})`)
        : query.eq('user_id', user!.userId);
    } else if (!staff) {
      query = query.in('visibility', ['open_public', 'closed_public']);
    }
    if (sp.get('visibility') && ALBUM_VISIBILITY_VALUES.includes(sp.get('visibility') as never)) {
      query = query.eq('visibility', sp.get('visibility'));
    }
    if (q) {
      const safe = q.replace(/[%_(),]/g, ' ');
      query = query.or(`name.ilike.%${safe}%,description.ilike.%${safe}%`);
    }
    const { data, error } = await query.order('updated_at', { ascending: false }).limit(200);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    const albums = (data ?? []) as CommunityAlbumRow[];
    const ids = albums.map((album) => album.id);
    const [profiles, levelsCountRes, membersCountRes, myMembershipsRes] = await Promise.all([
      profilesByIds(admin, albums.map((album) => album.user_id)),
      ids.length
        ? admin.schema('muzicmania').from('custom_levels').select('album_id').in('album_id', ids).eq('status', 'published').eq('archived', false)
        : Promise.resolve({ data: [] }),
      ids.length
        ? admin.schema('muzicmania').from('community_album_members').select('album_id').in('album_id', ids)
        : Promise.resolve({ data: [] }),
      user && ids.length
        ? admin.schema('muzicmania').from('community_album_members').select('album_id').eq('user_id', user.userId).in('album_id', ids)
        : Promise.resolve({ data: [] }),
    ]);
    const levelCount = new Map<string, number>();
    for (const row of (levelsCountRes?.data ?? []) as Array<{ album_id?: string }>) {
      if (row.album_id) levelCount.set(row.album_id, (levelCount.get(row.album_id) ?? 0) + 1);
    }
    const memberCount = new Map<string, number>();
    for (const row of (membersCountRes?.data ?? []) as Array<{ album_id?: string }>) {
      if (row.album_id) memberCount.set(row.album_id, (memberCount.get(row.album_id) ?? 0) + 1);
    }
    const memberships = new Set(
      ((myMembershipsRes?.data ?? []) as Array<{ album_id?: string }>).map((row) => String(row.album_id)),
    );
    const result = albums
      .filter((album) => album.visibility !== 'private' || (user && (album.user_id === user.userId || staff)))
      .map((album) => {
        const canManage = Boolean(user && (album.user_id === user.userId || staff));
        const canAdd = Boolean(
          user && (album.user_id === user.userId || staff || album.visibility === 'open_public' || (album.visibility === 'closed_public' && memberships.has(album.id))),
        );
        return publicAlbum(album, {
          owner: profiles.get(album.user_id) ?? null,
          level_count: levelCount.get(album.id) ?? 0,
          member_count: memberCount.get(album.id) ?? 0,
          can_edit: canManage,
          can_add: canAdd,
          is_member: memberships.has(album.id),
          is_staff: staff,
        });
      });
    return NextResponse.json({ albums: result }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'albums_load_failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, createSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  const coverUrl = parsed.data.cover_url?.trim() || null;
  if (coverUrl && !isCommunityBucketUrl(coverUrl) && !isHttpsUrl(coverUrl)) {
    return NextResponse.json({ error: 'invalid_cover_url' }, { status: 400 });
  }

  try {
    const admin = adminClient() as any;
    if (await isBotAccount(admin, user.userId)) {
      return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden crear álbumes.' }, { status: 403 });
    }
    const guard = await checkContentGuard(admin, user.userId);
    if (!guard.ok) {
      return NextResponse.json({ error: 'automod_restricted', message: guard.message, sanction: guard.sanction ?? null }, { status: 403 });
    }
    for (const check of [
      { field: 'name', content: parsed.data.name, context: 'album_name' as const },
      ...(parsed.data.description ? [{ field: 'description', content: parsed.data.description, context: 'album_description' as const }] : []),
    ]) {
      const result = await moderateContentForContext(admin, { userId: user.userId, content: check.content, context: check.context });
      if (!result.ok) {
        return NextResponse.json(
          { error: 'automod_blocked', field: check.field, issue: result.message, message: result.message, categories: result.categories ?? [], moderation: result.moderation ?? null },
          { status: 422 },
        );
      }
    }
    const { data: existing } = await admin
      .schema('muzicmania')
      .from('community_albums')
      .select('id')
      .eq('user_id', user.userId)
      .limit(100);
    if ((existing ?? []).length >= 100) return NextResponse.json({ error: 'album_limit_reached' }, { status: 409 });
    const provisionalId = crypto.randomUUID();
    const unlockCheck = await validateUnlockConsistency(admin, {
      nodeKey: `album:${provisionalId}`,
      requirements: parsed.data.unlock_requirements,
      unlockByOrder: parsed.data.unlock_by_order === true,
    });
    if (!unlockCheck.ok) {
      return NextResponse.json({ error: 'unlock_inconsistency', message: unlockCheck.message, cycles: unlockCheck.cycles }, { status: 409 });
    }
    const { data, error } = await admin
      .schema('muzicmania')
      .from('community_albums')
      .insert({
        id: provisionalId,
        user_id: user.userId,
        name: parsed.data.name,
        description: parsed.data.description ?? '',
        visibility: parsed.data.visibility,
        cover_url: coverUrl,
        explicit_order: parsed.data.explicit_order === true,
        unlock_by_order: parsed.data.unlock_by_order === true,
        unlock_requirements: parsed.data.unlock_requirements ?? { albums: [], tracks: [] },
        unlock_by_instruction: parsed.data.unlock_by_instruction ?? {},
      })
      .select('id,user_id,name,description,cover_url,visibility,explicit_order,unlock_by_order,unlock_requirements,unlock_by_instruction,created_at,updated_at')
      .single();
    if (error) throw new Error(error.message);
    const album = data as CommunityAlbumRow;
    const profiles = await profilesByIds(admin, [user.userId]);
    const staff = await isMuzicStaff(admin, user.userId);
    return NextResponse.json({
      album: publicAlbum(album, {
        owner: profiles.get(user.userId) ?? null,
        can_edit: true,
        can_add: true,
        is_staff: staff,
      }),
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'album_create_failed' }, { status: 500 });
  }
}
