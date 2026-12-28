import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { presenceBatch } from '@ciszunetwork/utils/presence';
import { adminClient, authenticate } from '../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });
type Row = Record<string, any>;

async function profilesByIds(admin: any, ids: string[]) {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return new Map<string, Row>();
  const { data } = await admin
    .schema('muzicmania')
    .from('profiles')
    .select('id,username,display_name,avatar_url,dm_privacy,deleted_at,show_online_status,show_last_seen')
    .in('id', unique);
  return new Map<string, Row>(((data ?? []) as Row[]).map((row) => [String(row.id), row]));
}

function mergePerson(
  id: string,
  profile: Row | undefined,
  extra: {
    presence?: Row;
    nickname?: string | null;
    muted?: boolean;
    blocked?: boolean;
    isFollowing?: boolean;
    followsMe?: boolean;
    isFriend?: boolean;
    unread?: number | boolean;
  },
) {
  const showOnline = profile?.show_online_status !== false;
  const showLastSeen = profile?.show_last_seen !== false;
  const rawStatus = extra.presence?.status === 'dnd' || extra.presence?.status === 'offline' ? extra.presence.status : 'active';
  const status = showOnline ? rawStatus : 'offline';
  const online = showOnline && status !== 'offline';
  const lastSeenAt = showLastSeen ? extra.presence?.updated_at ?? null : null;
  return {
    id,
    username: profile?.username ?? null,
    display_name: profile?.display_name ?? null,
    avatar_url: profile?.avatar_url ?? null,
    dm_privacy: profile?.dm_privacy ?? 'everyone',
    deleted_at: profile?.deleted_at ?? null,
    show_online_status: profile?.show_online_status !== false,
    show_last_seen: profile?.show_last_seen !== false,
    online,
    status,
    last_seen_at: lastSeenAt,
    nickname: extra.nickname ?? null,
    muted: Boolean(extra.muted),
    blocked: Boolean(extra.blocked),
    is_following: Boolean(extra.isFollowing),
    follows_me: Boolean(extra.followsMe),
    is_friend: Boolean(extra.isFriend),
    unread: typeof extra.unread === 'number' ? extra.unread : 0,
  };
}

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const me = user.userId;
  try {
    const admin = adminClient() as any;
    const [
      friendRows,
      incomingRows,
      outgoingRows,
      followRows,
      followersRes,
      blockRows,
      muteRows,
      nicknameRows,
      unreadDmRows,
      stateRows,
      groupMemberRows,
    ] = await Promise.all([
      admin.schema('muzicmania').from('friend_requests').select('id,sender_id,recipient_id,status,created_at').or(`sender_id.eq.${me},recipient_id.eq.${me}`).eq('status', 'accepted'),
      admin.schema('muzicmania').from('friend_requests').select('id,sender_id,recipient_id,status,created_at').eq('recipient_id', me).eq('status', 'pending').order('created_at', { ascending: false }),
      admin.schema('muzicmania').from('friend_requests').select('id,sender_id,recipient_id,status,created_at').eq('sender_id', me).eq('status', 'pending').order('created_at', { ascending: false }),
      admin.schema('muzicmania').from('follows').select('follower_id,following_id,created_at').eq('follower_id', me),
      admin.schema('muzicmania').from('follows').select('follower_id,following_id,created_at').eq('following_id', me),
      admin.schema('muzicmania').from('user_blocks').select('blocker_id,blocked_id').or(`blocker_id.eq.${me},blocked_id.eq.${me}`),
      admin.schema('muzicmania').from('user_mutes').select('muted_id').eq('muter_id', me),
      admin.schema('muzicmania').from('social_nicknames').select('target_id,nickname').eq('owner_id', me),
      admin.schema('muzicmania').from('chat_messages').select('sender_id').eq('scope', 'dm').eq('recipient_id', me).is('read_at', null),
      admin.schema('muzicmania').from('chat_user_state').select('chat_key,last_read_at').eq('user_id', me),
      admin.schema('muzicmania').from('chat_group_members').select('group_id').eq('user_id', me),
    ]);

    const friends = (friendRows.data ?? []) as Row[];
    const incoming = (incomingRows.data ?? []) as Row[];
    const outgoing = (outgoingRows.data ?? []) as Row[];
    const followingRows = (followRows.data ?? []) as Row[];
    const followerRows = (followersRes.data ?? []) as Row[];
    const blocks = (blockRows.data ?? []) as Row[];

    const blockedByMe = new Map<string, boolean>();
    for (const row of blocks) {
      if (row.blocker_id === me) blockedByMe.set(String(row.blocked_id), true);
    }
    const blockedIds = new Set<string>();
    for (const row of blocks) {
      blockedIds.add(row.blocker_id === me ? String(row.blocked_id) : String(row.blocker_id));
    }

    const friendIds = new Set<string>();
    for (const row of friends) {
      const other = row.sender_id === me ? row.recipient_id : row.sender_id;
      if (other) friendIds.add(String(other));
    }
    const followingIds = new Set<string>(((followingRows ?? []) as Row[]).map((row) => String(row.following_id)));
    const followerIds = new Set<string>(((followerRows ?? []) as Row[]).map((row) => String(row.follower_id)));
    const requestIds = new Set<string>([
      ...incoming.map((row) => String(row.sender_id)),
      ...outgoing.map((row) => String(row.recipient_id)),
    ]);
    const allIds = new Set<string>([
      ...friendIds,
      ...followingIds,
      ...followerIds,
      ...requestIds,
      ...Array.from(blockedByMe.keys()),
    ]);

    const profiles = await profilesByIds(admin, Array.from(allIds));
    const presence = await presenceBatch(admin, Array.from(allIds), 'muzicmania');
    const mutedSet = new Set(((muteRows.data ?? []) as Row[]).map((row) => String(row.muted_id)));
    const nicknameMap = new Map<string, string>(((nicknameRows.data ?? []) as Row[]).map((row) => [String(row.target_id), String(row.nickname)]));
    const unreadMap = new Map<string, number>();
    for (const row of (unreadDmRows.data ?? []) as Row[]) {
      const sender = String(row.sender_id);
      unreadMap.set(sender, (unreadMap.get(sender) ?? 0) + 1);
    }

    const build = (id: string, extra: Partial<{ isFriend: boolean; isFollowing: boolean; followsMe: boolean; unread: number | boolean }> = {}) =>
      mergePerson(id, profiles.get(id), {
        presence: presence[id],
        nickname: nicknameMap.get(id) ?? null,
        muted: mutedSet.has(id),
        blocked: blockedByMe.has(id),
        isFriend: extra.isFriend ?? friendIds.has(id),
        isFollowing: extra.isFollowing ?? followingIds.has(id),
        followsMe: extra.followsMe ?? followerIds.has(id),
        unread: typeof extra.unread === 'number' ? extra.unread : extra.unread === false ? 0 : unreadMap.get(id) ?? 0,
      });

    const visible = (id: string) => !blockedIds.has(id);
    const friendList = Array.from(friendIds).filter(visible).map((id) => build(id));
    const following = Array.from(followingIds).filter(visible).map((id) => build(id, { isFollowing: true }));
    const followers = Array.from(followerIds).filter(visible).map((id) => build(id, { followsMe: true }));

    const incomingList = incoming
      .filter((row) => visible(String(row.sender_id)))
      .map((row) => ({ ...row, user: profiles.get(String(row.sender_id)) ?? null, person: build(String(row.sender_id), { unread: false }) }));
    const outgoingList = outgoing
      .filter((row) => visible(String(row.recipient_id)))
      .map((row) => ({ ...row, user: profiles.get(String(row.recipient_id)) ?? null, person: build(String(row.recipient_id), { unread: false }) }));

    const blocked = Array.from(blockedByMe.keys()).map((id) =>
      mergePerson(id, profiles.get(id), { presence: presence[id], blocked: true, unread: false }),
    );

    // Unread globals/blog/groups (silenciado por defecto el global se contabiliza igual; el cliente lo muestra).
    const stateMap = new Map<string, string | null>(((stateRows.data ?? []) as Row[]).map((row) => [String(row.chat_key), row.last_read_at ?? null]));
    const groupIds = ((groupMemberRows.data ?? []) as Row[]).map((row) => String(row.group_id));
    const unreadGlobal = await admin
      .schema('muzicmania')
      .from('chat_messages')
      .select('id', { count: 'exact', head: true })
      .eq('scope', 'global')
      .gt('created_at', stateMap.get('global') ?? '1970-01-01T00:00:00.000Z');
    const unreadBlog = await admin
      .schema('muzicmania')
      .from('chat_messages')
      .select('id', { count: 'exact', head: true })
      .eq('scope', 'blog')
      .gt('created_at', stateMap.get('blog') ?? '1970-01-01T00:00:00.000Z');
    const groupUnread: Record<string, number> = {};
    await Promise.all(
      groupIds.map(async (groupId) => {
        const { count } = await admin
          .schema('muzicmania')
          .from('chat_messages')
          .select('id', { count: 'exact', head: true })
          .eq('scope', 'group')
          .eq('group_id', groupId)
          .gt('created_at', stateMap.get(`group:${groupId}`) ?? '1970-01-01T00:00:00.000Z');
        if (count && count > 0) groupUnread[groupId] = count;
      }),
    );

    return NextResponse.json(
      {
        friends: friendList,
        followers,
        following,
        incoming: incomingList,
        outgoing: outgoingList,
        blocked,
        incomingCount: incomingList.length,
        unread: {
          dm: Array.from(unreadMap.values()).reduce((sum, value) => sum + value, 0),
          global: Number(unreadGlobal.count ?? 0),
          blog: Number(unreadBlog.count ?? 0),
          groups: Object.values(groupUnread).reduce((sum, value) => sum + value, 0),
          group_unread: groupUnread,
          dm_unread: Object.fromEntries(unreadMap.entries()),
        },
        groupIds,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'social_load_failed' }, { status: 500 });
  }
}
