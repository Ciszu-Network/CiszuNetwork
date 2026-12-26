import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const targetSchema = z.object({ userId: z.string().uuid() });

function clientIp(request: NextRequest): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

async function counts(admin: any, userId: string) {
  const [followers, following] = await Promise.all([
    admin.schema('muzicmania').from('follows').select('*', { count: 'exact', head: true }).eq('following_id', userId),
    admin.schema('muzicmania').from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', userId),
  ]);
  return { followers: followers.count ?? 0, following: following.count ?? 0 };
}

export async function GET(request: NextRequest) {
  if (!limiter.allow(clientIp(request)).allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const url = new URL(request.url);
  const userId = url.searchParams.get('user') || '';
  if (!/^[0-9a-f-]{36}$/i.test(userId)) {
    return NextResponse.json({ error: 'user_required' }, { status: 400 });
  }
  const admin = adminClient() as any;
  if (await isBotAccount(admin, userId)) {
    return NextResponse.json({
      followers: 0,
      following: 0,
      isFollowing: false,
      isFollowedBy: false,
      friend: false,
      canMessage: false,
      canFollow: false,
      isBot: true,
    }, { headers: { 'Cache-Control': 'no-store' } });
  }
  const totals = await counts(admin, userId);
  const viewer = await authenticate(request).catch(() => null);
  let isFollowing = false;
  let isFollowedBy = false;
  let canMessage = true;
  let friend = false;

  if (viewer && viewer.userId !== userId) {
    const [outgoing, incoming, profile, friendship] = await Promise.all([
      admin.schema('muzicmania').from('follows').select('follower_id').eq('follower_id', viewer.userId).eq('following_id', userId).maybeSingle(),
      admin.schema('muzicmania').from('follows').select('follower_id').eq('follower_id', userId).eq('following_id', viewer.userId).maybeSingle(),
      admin.schema('muzicmania').from('profiles').select('dm_privacy').eq('id', userId).maybeSingle(),
      admin.schema('muzicmania').from('friend_requests')
        .select('id')
        .eq('status', 'accepted')
        .or(`and(sender_id.eq.${viewer.userId},recipient_id.eq.${userId}),and(sender_id.eq.${userId},recipient_id.eq.${viewer.userId})`)
        .limit(1)
        .maybeSingle(),
    ]);
    isFollowing = Boolean(outgoing.data);
    isFollowedBy = Boolean(incoming.data);
    friend = Boolean(friendship.data);
    const privacy = (profile.data as { dm_privacy?: string } | null)?.dm_privacy ?? 'everyone';
    canMessage = privacy === 'everyone' || (privacy === 'friends' && friend);
  }

  return NextResponse.json({
    ...totals,
    isFollowing,
    isFollowedBy,
    friend,
    canMessage,
  }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: NextRequest) {
  if (!limiter.allow(clientIp(request)).allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const viewer = await authenticate(request);
  if (!viewer) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const parsed = await parseJsonBody(request, targetSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  if (parsed.data.userId === viewer.userId) {
    return NextResponse.json({ error: 'self_follow' }, { status: 409 });
  }
  const admin = adminClient() as any;
  if (await isBotAccount(admin, parsed.data.userId) || await isBotAccount(admin, viewer.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot oficiales no admiten seguidores.' }, { status: 403 });
  }
  const { error } = await admin.schema('muzicmania').from('follows').upsert(
    { follower_id: viewer.userId, following_id: parsed.data.userId },
    { onConflict: 'follower_id,following_id', ignoreDuplicates: true },
  );
  if (error) return NextResponse.json({ error: 'follow_failed' }, { status: 500 });
  try {
    const { data: follower } = await admin.schema('muzicmania').from('profiles').select('username').eq('id', viewer.userId).maybeSingle();
    const username = (follower as { username?: string | null } | null)?.username || 'usuario';
    await admin.schema('muzicmania').from('notifications').insert({
      user_id: parsed.data.userId,
      kind: 'social',
      title: 'Nuevo seguidor',
      body: `@${username} empezó a seguirte.`,
      href: `/profile/@${encodeURIComponent(username)}`,
      metadata: { action: 'follow', follower_id: viewer.userId },
    });
  } catch {
    /* notificación opcional */
  }
  return NextResponse.json({ following: true });
}

export async function DELETE(request: NextRequest) {
  if (!limiter.allow(clientIp(request)).allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const viewer = await authenticate(request);
  if (!viewer) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const parsed = await parseJsonBody(request, targetSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  const admin = adminClient() as any;
  if (await isBotAccount(admin, parsed.data.userId) || await isBotAccount(admin, viewer.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot oficiales no admiten seguidores.' }, { status: 403 });
  }
  const { error } = await admin.schema('muzicmania').from('follows')
    .delete()
    .eq('follower_id', viewer.userId)
    .eq('following_id', parsed.data.userId);
  if (error) return NextResponse.json({ error: 'unfollow_failed' }, { status: 500 });
  return NextResponse.json({ following: false });
}
