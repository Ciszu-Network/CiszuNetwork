import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';
import {
  canManageAlbum,
  getAlbumMemberIds,
  getCommunityAlbum,
  profilesByIds,
} from '@/lib/communityAlbums';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const addSchema = z.object({
  username: z.string().trim().min(1).max(40).optional(),
  user_id: z.string().uuid().optional(),
}).refine((value) => Boolean(value.username || value.user_id), { message: 'user_required' });
const removeSchema = z.object({ user_id: z.string().uuid() });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function membersPayload(admin: any, albumId: string) {
  const ids = await getAlbumMemberIds(admin, albumId);
  const profiles = await profilesByIds(admin, ids);
  return ids.map((id) => profiles.get(id) ?? { id, username: null, display_name: null, avatar_url: null });
}

async function requireAlbumManager(req: NextRequest, id: string) {
  if (!UUID.test(id)) return { error: NextResponse.json({ error: 'invalid_id' }, { status: 400 }) } as const;
  const user = await authenticate(req);
  if (!user) return { error: NextResponse.json({ error: 'unauthorized' }, { status: 401 }) } as const;
  const admin = adminClient() as any;
  const album = await getCommunityAlbum(admin, id);
  if (!album) return { error: NextResponse.json({ error: 'not_found' }, { status: 404 }) } as const;
  if (!(await canManageAlbum(admin, user.userId, album))) {
    return { error: NextResponse.json({ error: 'forbidden' }, { status: 403 }) } as const;
  }
  return { admin, user, album } as const;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const ctx = await requireAlbumManager(req, id);
  if ('error' in ctx) return ctx.error;
  return NextResponse.json({ members: await membersPayload(ctx.admin, id) }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const ctx = await requireAlbumManager(req, id);
  if ('error' in ctx) return ctx.error;
  const parsed = await parseJsonBody(req, addSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  try {
    const admin = ctx.admin;
    let targetId = parsed.data.user_id ?? '';
    if (!targetId && parsed.data.username) {
      const username = parsed.data.username.replace(/^@/, '').toLowerCase();
      const { data: profile } = await admin
        .schema('muzicmania')
        .from('profiles')
        .select('id')
        .ilike('username', username)
        .maybeSingle();
      if (!profile?.id) return NextResponse.json({ error: 'user_not_found' }, { status: 404 });
      targetId = String(profile.id);
    }
    if (targetId === ctx.album.user_id) return NextResponse.json({ error: 'already_owner' }, { status: 409 });
    if (await isBotAccount(admin, targetId)) {
      return NextResponse.json({ error: 'bot_account_restricted' }, { status: 409 });
    }
    const { error } = await admin
      .schema('muzicmania')
      .from('community_album_members')
      .upsert({ album_id: id, user_id: targetId, added_by: ctx.user.userId }, { onConflict: 'album_id,user_id', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true, members: await membersPayload(admin, id) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'member_add_failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const ctx = await requireAlbumManager(req, id);
  if ('error' in ctx) return ctx.error;
  const parsed = await parseJsonBody(req, removeSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  try {
    const { error } = await ctx.admin
      .schema('muzicmania')
      .from('community_album_members')
      .delete()
      .eq('album_id', id)
      .eq('user_id', parsed.data.user_id);
    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true, members: await membersPayload(ctx.admin, id) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'member_remove_failed' }, { status: 500 });
  }
}
