import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { isUserDnd, presenceBatch } from '@ciszunetwork/utils/presence';
import { adminClient, apiTokenAllows, authenticate } from '../auth/2fa/_lib';
import { analyzeText } from '@/lib/automod';
import { chatKeyFromSearch, checkChatGuard, recordChatAutomod, type ChatScope } from '@/lib/automodServer';
import { isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const postSchema = z.object({
  scope: z.enum(['global', 'room', 'dm', 'blog', 'group']),
  content: z.string().trim().min(1).max(1000),
  room_id: z.string().uuid().optional(),
  group_id: z.string().uuid().optional(),
  to: z.string().uuid().optional(),
  client_id: z.string().trim().max(80).optional(),
});
const readSchema = z.object({
  scope: z.enum(['global', 'blog', 'dm', 'group']).optional(),
  with: z.string().uuid().optional(),
  group_id: z.string().uuid().optional(),
  chat_key: z.string().max(160).optional(),
});
type Row = Record<string, any>;

const STAFF_ROLES = new Set(['owner', 'admin', 'mod', 'moderator', 'staff', 'ceo', 'supervisor', 'manager']);
const DM_KEY_RE = /^dm:([0-9a-f-]{36}):([0-9a-f-]{36})$/i;

function dmKey(a: string, b: string): string {
  return `dm:${[a, b].sort().join(':')}`;
}

function chatKeyFor(scope: string, userId: string, opts: { with?: string | null; groupId?: string | null; roomId?: string | null }): string {
  if (scope === 'dm' && opts.with) return dmKey(userId, opts.with);
  if (scope === 'group' && opts.groupId) return `group:${opts.groupId}`;
  if (scope === 'room' && opts.roomId) return `room:${opts.roomId}`;
  if (scope === 'blog') return 'blog';
  return 'global';
}

async function profilesFor(admin: any, ids: string[]) {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return new Map<string, Row>();
  const { data } = await admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url,deleted_at,show_online_status,show_last_seen').in('id', unique);
  const { data: roles } = await admin.schema('public').from('user_roles').select('user_id,role').eq('website', 'muzicmania').in('user_id', unique);
  const roleMap = new Map<string, string>(((roles ?? []) as Row[]).map((row) => [String(row.user_id), String(row.role ?? '')]));
  return new Map<string, Row>(
    ((data ?? []) as Row[]).map((row) => {
      const role = (roleMap.get(String(row.id)) ?? '').toLowerCase();
      return [row.id, { ...row, role, is_staff: STAFF_ROLES.has(role) }];
    }),
  );
}

async function withProfiles(admin: any, rows: Row[]): Promise<Row[]> {
  const profiles = await profilesFor(admin, rows.map((row) => row.sender_id));
  return rows.map((row) => ({ ...row, sender: profiles.get(row.sender_id) ?? null }) as Row);
}

async function roomMember(admin: any, roomId: string, userId: string) {
  const { data } = await admin.schema('muzicmania').from('multiplayer_room_players').select('room_id').eq('room_id', roomId).eq('user_id', userId).maybeSingle();
  return Boolean(data);
}

async function groupMember(admin: any, groupId: string, userId: string) {
  const { data } = await admin.schema('muzicmania').from('chat_group_members').select('group_id').eq('group_id', groupId).eq('user_id', userId).maybeSingle();
  return Boolean(data);
}

async function isStaff(admin: any, userId: string) {
  const { data } = await admin
    .schema('public')
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .eq('website', 'muzicmania')
    .maybeSingle();
  const role = ((data as { role?: string } | null)?.role ?? '').toLowerCase();
  return STAFF_ROLES.has(role);
}

async function isBlockedEitherWay(admin: any, a: string, b: string) {
  const { data } = await admin
    .schema('muzicmania')
    .from('user_blocks')
    .select('blocker_id,blocked_id')
    .or(`and(blocker_id.eq.${a},blocked_id.eq.${b}),and(blocker_id.eq.${b},blocked_id.eq.${a})`)
    .limit(1);
  return Array.isArray(data) && data.length > 0;
}

async function dmPermission(admin: any, viewerId: string, targetId: string): Promise<{ ok: boolean; reason?: string }> {
  if (viewerId === targetId) return { ok: true };
  if (await isBotAccount(admin, targetId)) return { ok: false, reason: 'bot_account' };
  if (await isBlockedEitherWay(admin, viewerId, targetId)) return { ok: false, reason: 'blocked' };
  const { data: target } = await admin
    .schema('muzicmania')
    .from('profiles')
    .select('id,deleted_at,dm_privacy')
    .eq('id', targetId)
    .maybeSingle();
  if (!target) return { ok: false, reason: 'user_not_found' };
  if (target.deleted_at) return { ok: false, reason: 'user_deleted' };
  try {
    const { data: status } = await admin.schema('public').from('account_public_status').select('status').eq('user_id', targetId).maybeSingle();
    if (status && String(status.status ?? '').toLowerCase().includes('deactivat')) return { ok: false, reason: 'user_inactive' };
  } catch {
    /* tabla opcional */
  }
  const privacy = String(target.dm_privacy ?? 'everyone');
  if (privacy === 'nobody') return { ok: false, reason: 'privacy_restricted' };
  if (privacy === 'friends') {
    const { data: friendship } = await admin
      .schema('muzicmania')
      .from('friend_requests')
      .select('id')
      .eq('status', 'accepted')
      .or(`and(sender_id.eq.${viewerId},recipient_id.eq.${targetId}),and(sender_id.eq.${targetId},recipient_id.eq.${viewerId})`)
      .limit(1)
      .maybeSingle();
    if (!friendship) return { ok: false, reason: 'privacy_restricted' };
  }
  return { ok: true };
}

async function stateFor(admin: any, userId: string, chatKey: string) {
  const { data } = await admin
    .schema('muzicmania')
    .from('chat_user_state')
    .select('last_read_at,cleared_at,hidden,muted')
    .eq('user_id', userId)
    .eq('chat_key', chatKey)
    .maybeSingle();
  return (data ?? { last_read_at: null, cleared_at: null, hidden: false, muted: false }) as Row;
}

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const scope = url.searchParams.get('scope') ?? 'global';
  try {
    const admin = adminClient() as any;
    if (scope === 'threads') {
      const { data, error } = await admin
        .schema('muzicmania')
        .from('chat_messages')
        .select('*')
        .eq('scope', 'dm')
        .or(`sender_id.eq.${user.userId},recipient_id.eq.${user.userId}`)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as Row[];
      const byUser = new Map<string, Row>();
      const unreadByUser = new Map<string, number>();
      for (const row of rows) {
        const other = row.sender_id === user.userId ? row.recipient_id : row.sender_id;
        if (!other) continue;
        if (!byUser.has(other)) byUser.set(other, row);
        if (row.recipient_id === user.userId && !row.read_at) unreadByUser.set(other, (unreadByUser.get(other) ?? 0) + 1);
      }
      const profiles = await profilesFor(admin, Array.from(byUser.keys()));
      const { count: unread } = await admin
        .schema('muzicmania')
        .from('chat_messages')
        .select('id', { count: 'exact', head: true })
        .eq('scope', 'dm')
        .eq('recipient_id', user.userId)
        .is('read_at', null);
      return NextResponse.json({
        threads: Array.from(byUser.entries()).map(([other, last]) => ({
          user: profiles.get(other) ?? { id: other, username: null, display_name: null, avatar_url: null },
          lastMessage: last.content,
          lastAt: last.created_at,
          unread: unreadByUser.get(other) ?? 0,
        })),
        unread: Number(unread ?? 0),
      }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (scope === 'room') {
      const roomId = url.searchParams.get('room_id') ?? '';
      if (!roomId || !(await roomMember(admin, roomId, user.userId))) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
      const { data, error } = await admin.schema('muzicmania').from('chat_messages').select('*').eq('scope', 'room').eq('room_id', roomId).order('created_at', { ascending: false }).limit(80);
      if (error) throw new Error(error.message);
      const key = chatKeyFor('room', user.userId, { roomId });
      return NextResponse.json({ messages: (await withProfiles(admin, (data ?? []) as Row[])).reverse(), chat_key: key, state: await stateFor(admin, user.userId, key) }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (scope === 'group') {
      const groupId = url.searchParams.get('group_id') ?? '';
      if (!/^[0-9a-f-]{36}$/i.test(groupId) || !(await groupMember(admin, groupId, user.userId))) {
        return NextResponse.json({ error: 'forbidden' }, { status: 403 });
      }
      const [{ data: group }, { data: members }, { data, error }] = await Promise.all([
        admin.schema('muzicmania').from('chat_groups').select('id,name,owner_id,created_at').eq('id', groupId).maybeSingle(),
        admin.schema('muzicmania').from('chat_group_members').select('user_id,joined_at').eq('group_id', groupId),
        admin.schema('muzicmania').from('chat_messages').select('*').eq('scope', 'group').eq('group_id', groupId).order('created_at', { ascending: false }).limit(100),
      ]);
      if (error) throw new Error(error.message);
      const memberIds = ((members ?? []) as Row[]).map((row) => String(row.user_id));
      const profiles = await profilesFor(admin, [...memberIds, user.userId]);
      const key = chatKeyFor('group', user.userId, { groupId });
      return NextResponse.json({
        messages: (await withProfiles(admin, (data ?? []) as Row[])).reverse(),
        chat_key: key,
        state: await stateFor(admin, user.userId, key),
        group: group
          ? { ...group, members: memberIds.map((id) => profiles.get(id) ?? { id, username: null, display_name: null, avatar_url: null }) }
          : null,
      }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (scope === 'dm') {
      const withUser = url.searchParams.get('with') ?? '';
      if (!/^[0-9a-f-]{36}$/i.test(withUser)) return NextResponse.json({ error: 'invalid_user' }, { status: 400 });
      const key = dmKey(user.userId, withUser);
      const [state, permission] = await Promise.all([stateFor(admin, user.userId, key), dmPermission(admin, user.userId, withUser)]);
      const { data, error } = await admin
        .schema('muzicmania')
        .from('chat_messages')
        .select('*')
        .eq('scope', 'dm')
        .or(`and(sender_id.eq.${user.userId},recipient_id.eq.${withUser}),and(sender_id.eq.${withUser},recipient_id.eq.${user.userId})`)
        .order('created_at', { ascending: false })
        .limit(150);
      if (error) throw new Error(error.message);
      let rows = (await withProfiles(admin, (data ?? []) as Row[])).reverse();
      if (state.cleared_at) rows = rows.filter((row) => Date.parse(row.created_at) > Date.parse(state.cleared_at));
      const targetBase = (await profilesFor(admin, [withUser])).get(withUser) ?? null;
      let targetProfile: Row | null = targetBase;
      if (targetBase) {
        const presence = await presenceBatch(admin, [withUser], 'muzicmania');
        const raw = presence[withUser];
        const showOnline = targetBase.show_online_status !== false;
        const showLastSeen = targetBase.show_last_seen !== false;
        const rawStatus = raw?.status === 'dnd' || raw?.status === 'offline' ? raw.status : 'active';
        const status = showOnline ? rawStatus : 'offline';
        targetProfile = {
          ...targetBase,
          online: showOnline && status !== 'offline',
          status,
          last_seen_at: showLastSeen ? raw?.updated_at ?? null : null,
          is_bot: permission.reason === 'bot_account',
        };
      }
      const notices: Array<{ kind: string; message: string }> = [];
      if (!permission.ok) {
        if (permission.reason === 'blocked') notices.push({ kind: 'blocked', message: 'No puedes intercambiar mensajes con esta cuenta porque hay un bloqueo activo.' });
        else if (permission.reason === 'user_deleted') notices.push({ kind: 'deleted', message: 'Esta cuenta fue eliminada. Ya no recibirá mensajes.' });
        else if (permission.reason === 'user_inactive') notices.push({ kind: 'inactive', message: 'Esta cuenta está desactivada temporalmente.' });
        else if (permission.reason === 'bot_account') notices.push({ kind: 'bot', message: 'Esta es una cuenta bot oficial: no recibe mensajes directos ni interacciones.' });
        else if (permission.reason === 'privacy_restricted') notices.push({ kind: 'privacy', message: 'Esta cuenta cambió su privacidad: solo amigos (o nadie) pueden enviarle mensajes directos.' });
      }
      return NextResponse.json({
        messages: rows,
        chat_key: key,
        state,
        can_send: permission.ok,
        target: targetProfile,
        notices,
      }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (scope === 'blog') {
      const key = 'blog';
      const state = await stateFor(admin, user.userId, key);
      const { data, error } = await admin
        .schema('muzicmania')
        .from('chat_messages')
        .select('*')
        .eq('scope', 'blog')
        .order('created_at', { ascending: false })
        .limit(120);
      if (error) throw new Error(error.message);
      let rows = (await withProfiles(admin, (data ?? []) as Row[])).reverse();
      if (state.cleared_at) rows = rows.filter((row) => Date.parse(row.created_at) > Date.parse(state.cleared_at));
      return NextResponse.json(
        { messages: rows, chat_key: key, state, can_send: await isStaff(admin, user.userId) },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const key = 'global';
    const state = await stateFor(admin, user.userId, key);
    const { data, error } = await admin.schema('muzicmania').from('chat_messages').select('*').eq('scope', 'global').order('created_at', { ascending: false }).limit(120);
    if (error) throw new Error(error.message);
    let rows = (await withProfiles(admin, (data ?? []) as Row[])).reverse();
    if (state.cleared_at) rows = rows.filter((row) => Date.parse(row.created_at) > Date.parse(state.cleared_at));
    return NextResponse.json({ messages: rows, chat_key: key, state, can_send: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'chat_error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, postSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  if (user.apiToken) {
    const requiredScope = parsed.data.scope === 'global' || parsed.data.scope === 'blog' ? 'comments:write' : 'messages:write';
    if (!apiTokenAllows(user, requiredScope)) {
      return NextResponse.json({ error: 'insufficient_scope', required_scope: requiredScope }, { status: 403 });
    }
  }
  try {
    const admin = adminClient() as any;
    if (await isBotAccount(admin, user.userId)) {
      return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden enviar mensajes.' }, { status: 403 });
    }
    if (parsed.data.scope === 'room') {
      if (!parsed.data.room_id || !(await roomMember(admin, parsed.data.room_id, user.userId))) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }
    if (parsed.data.scope === 'group') {
      if (!parsed.data.group_id || !(await groupMember(admin, parsed.data.group_id, user.userId))) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    }
    if (parsed.data.scope === 'dm') {
      if (!parsed.data.to) return NextResponse.json({ error: 'recipient_required' }, { status: 400 });
      const permission = await dmPermission(admin, user.userId, parsed.data.to);
      if (!permission.ok) {
        if (permission.reason === 'bot_account') {
          return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot oficiales no reciben mensajes directos.' }, { status: 403 });
        }
        return NextResponse.json({ error: permission.reason ?? 'dm_not_allowed' }, { status: 403 });
      }
    }
    if (parsed.data.scope === 'blog' && !(await isStaff(admin, user.userId))) {
      return NextResponse.json({ error: 'staff_only' }, { status: 403 });
    }
    if (parsed.data.scope === 'dm' && parsed.data.room_id) {
      return NextResponse.json({ error: 'invalid_scope' }, { status: 400 });
    }

    const chatScope = parsed.data.scope as ChatScope;
    const chatKey = chatKeyFromSearch(chatScope, {
      with: parsed.data.to,
      groupId: parsed.data.group_id,
      roomId: parsed.data.room_id,
      userId: user.userId,
    });
    const guard = await checkChatGuard(admin, { userId: user.userId, scope: chatScope, chatKey });
    if (!guard.ok) {
      return NextResponse.json(
        {
          error: guard.code ?? 'sanctioned',
          message: guard.message ?? 'No puedes enviar mensajes en este momento.',
          sanction: guard.sanction ?? guard.restriction ?? null,
          appealable: guard.appealable !== false,
          appealUrl: '/appeal',
        },
        { status: 403 },
      );
    }

    const analysis = analyzeText(parsed.data.content);
    if (analysis.forbiddenLinks.length > 0) {
      const moderation = await recordChatAutomod(admin, {
        userId: user.userId,
        scope: chatScope,
        chatKey,
        roomId: parsed.data.room_id ?? null,
        groupId: parsed.data.group_id ?? null,
        messageId: null,
        originalContent: parsed.data.content,
        storedContent: analysis.censored,
        analysis,
        blocked: true,
      });
      return NextResponse.json(
        {
          error: 'forbidden_link',
          message: 'Automod bloqueó este mensaje: el enlace pertenece a una página prohibida.',
          moderation,
          appealUrl: '/appeal',
        },
        { status: 422 },
      );
    }

    const storedContent = analysis.censored;
    const censored = storedContent !== parsed.data.content;
    const { data, error } = await admin.schema('muzicmania').from('chat_messages').insert({
      scope: parsed.data.scope,
      room_id: parsed.data.scope === 'room' ? parsed.data.room_id : null,
      group_id: parsed.data.scope === 'group' ? parsed.data.group_id : null,
      sender_id: user.userId,
      recipient_id: parsed.data.scope === 'dm' ? parsed.data.to : null,
      content: storedContent,
      message_type: 'user',
      metadata: censored || analysis.harmfulMatches.length > 0
        ? { automod: { censored, categories: analysis.categories.filter((c) => c !== 'mild') } }
        : {},
    }).select('*').single();
    if (error) throw new Error(error.message);

    let moderation: Awaited<ReturnType<typeof recordChatAutomod>> = null;
    if (analysis.totalWeight > 0 || analysis.forbiddenLinks.length > 0) {
      moderation = await recordChatAutomod(admin, {
        userId: user.userId,
        scope: chatScope,
        chatKey,
        roomId: parsed.data.room_id ?? null,
        groupId: parsed.data.group_id ?? null,
        messageId: Number(data.id),
        originalContent: parsed.data.content,
        storedContent,
        analysis,
      });
    }
    const profile = (await profilesFor(admin, [user.userId])).get(user.userId) ?? null;
    const nowIso = new Date().toISOString();
    const keys: Array<{ userId: string; key: string }> = [];
    if (parsed.data.scope === 'dm' && parsed.data.to) {
      keys.push({ userId: user.userId, key: dmKey(user.userId, parsed.data.to) });
      keys.push({ userId: parsed.data.to, key: dmKey(user.userId, parsed.data.to) });
    } else if (parsed.data.scope === 'group' && parsed.data.group_id) {
      const { data: members } = await admin.schema('muzicmania').from('chat_group_members').select('user_id').eq('group_id', parsed.data.group_id);
      for (const member of (members ?? []) as Row[]) keys.push({ userId: String(member.user_id), key: `group:${parsed.data.group_id}` });
    } else if (parsed.data.scope === 'global' || parsed.data.scope === 'blog') {
      keys.push({ userId: user.userId, key: parsed.data.scope });
    }
    await Promise.all(
      keys.map((entry) =>
        admin.schema('muzicmania').from('chat_user_state').upsert(
          { user_id: entry.userId, chat_key: entry.key, hidden: false, updated_at: nowIso },
          { onConflict: 'user_id,chat_key' },
        ),
      ),
    ).catch(() => undefined);

    // Aviso de mensaje directo: notificación clickable + sonido en el cliente.
    if (parsed.data.scope === 'dm' && parsed.data.to && !(await isUserDnd(admin, parsed.data.to, 'muzicmania'))) {
      const senderName = ((profile as { display_name?: string | null; username?: string | null } | null)?.display_name ||
        (profile as { username?: string | null } | null)?.username) || 'Alguien';
      try {
        await admin
          .schema('muzicmania')
          .from('notifications')
          .insert({
            user_id: parsed.data.to,
            kind: 'social',
            title: 'Nuevo mensaje',
            body: `${senderName} te ha enviado un mensaje.`,
            href: `/messages?with=${user.userId}`,
            metadata: { sender_id: user.userId, action: 'message' },
          });
      } catch {
        /* la notificación es opcional: el mensaje ya quedó guardado */
      }
    }
    return NextResponse.json({ message: { ...data, sender: profile, client_id: parsed.data.client_id ?? null }, moderation }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'chat_send_error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const parsed = await parseJsonBody(req, readSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  try {
    const admin = adminClient() as any;
    let chatKey = parsed.data.chat_key ?? '';
    let withUser = parsed.data.with ?? null;
    if (!chatKey && parsed.data.scope === 'dm' && withUser) chatKey = dmKey(user.userId, withUser);
    else if (!chatKey && parsed.data.scope === 'group' && parsed.data.group_id) chatKey = `group:${parsed.data.group_id}`;
    else if (!chatKey && (parsed.data.scope === 'global' || parsed.data.scope === 'blog')) chatKey = parsed.data.scope;
    if (!chatKey && DM_KEY_RE.test(parsed.data.chat_key ?? '')) {
      const match = (parsed.data.chat_key as string).match(DM_KEY_RE);
      if (match) withUser = match[1] === user.userId ? match[2] : match[1];
    }
    if (!chatKey && parsed.data.scope === 'dm') return NextResponse.json({ error: 'invalid_chat' }, { status: 400 });
    const nowIso = new Date().toISOString();
    if (chatKey) {
      await admin.schema('muzicmania').from('chat_user_state').upsert(
        { user_id: user.userId, chat_key: chatKey, last_read_at: nowIso, updated_at: nowIso },
        { onConflict: 'user_id,chat_key' },
      );
    }
    if (parsed.data.scope === 'dm' && withUser) {
      await admin.schema('muzicmania').from('chat_messages').update({ read_at: nowIso }).eq('scope', 'dm').eq('sender_id', withUser).eq('recipient_id', user.userId).is('read_at', null);
    }
    return NextResponse.json({ success: true, chat_key: chatKey || null, read_at: nowIso });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'chat_read_error' }, { status: 500 });
  }
}
