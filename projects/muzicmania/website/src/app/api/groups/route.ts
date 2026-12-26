import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../auth/2fa/_lib';
import { checkContentGuard, moderateContentForContext } from '@/lib/automodServer';
import { botAccountIdSet, isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });
const createSchema = z.object({
  name: z.string().trim().min(1).max(60).refine((value) => !/[<>\u0000-\u001F]/.test(value), 'invalid_characters'),
  memberIds: z.array(z.string().uuid()).min(1).max(3),
});
const leaveSchema = z.object({ groupId: z.string().uuid() });
type Row = Record<string, any>;

async function loadGroups(admin: any, userId: string) {
  const { data: memberships } = await admin
    .schema('muzicmania')
    .from('chat_group_members')
    .select('group_id,joined_at')
    .eq('user_id', userId)
    .order('joined_at', { ascending: false });
  const groupIds = ((memberships ?? []) as Row[]).map((row) => String(row.group_id));
  if (groupIds.length === 0) return [];
  const [{ data: groups }, { data: members }, { data: messages }] = await Promise.all([
    admin.schema('muzicmania').from('chat_groups').select('id,name,owner_id,created_at').in('id', groupIds),
    admin.schema('muzicmania').from('chat_group_members').select('group_id,user_id,joined_at').in('group_id', groupIds),
    admin.schema('muzicmania').from('chat_messages').select('group_id,content,created_at,sender_id').eq('scope', 'group').in('group_id', groupIds).order('created_at', { ascending: false }).limit(400),
  ]);
  const memberRows = (members ?? []) as Row[];
  const userIds = Array.from(new Set(memberRows.map((row) => String(row.user_id))));
  const { data: profiles } = userIds.length
    ? await admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url').in('id', userIds)
    : { data: [] };
  const profileMap = new Map<string, Row>(((profiles ?? []) as Row[]).map((row) => [String(row.id), row]));
  const lastByGroup = new Map<string, Row>();
  for (const row of (messages ?? []) as Row[]) {
    if (!lastByGroup.has(String(row.group_id))) lastByGroup.set(String(row.group_id), row);
  }
  return ((groups ?? []) as Row[])
    .map((group): Row => {
      const ids = memberRows.filter((row) => String(row.group_id) === String(group.id)).map((row) => String(row.user_id));
      const last = lastByGroup.get(String(group.id));
      return {
        ...group,
        members: ids.map((id) => profileMap.get(id) ?? { id, username: null, display_name: null, avatar_url: null }),
        member_ids: ids,
        last_message: last?.content ?? null,
        last_at: last?.created_at ?? null,
      };
    })
    .sort((a, b) => (Date.parse(b.last_at ?? b.created_at) || 0) - (Date.parse(a.last_at ?? a.created_at) || 0));
}

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  try {
    const admin = adminClient() as any;
    return NextResponse.json({ groups: await loadGroups(admin, user.userId) }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'groups_load_failed' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, createSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  const memberIds = Array.from(new Set(parsed.data.memberIds.filter((id) => id !== user.userId)));
  if (memberIds.length === 0) return NextResponse.json({ error: 'members_required' }, { status: 400 });
  if (memberIds.length > 3) return NextResponse.json({ error: 'max_four_members' }, { status: 400 });
  try {
    const admin = adminClient() as any;
    if (await isBotAccount(admin, user.userId) || (await botAccountIdSet(admin, memberIds)).size > 0) {
      return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden unirse a grupos.' }, { status: 403 });
    }
    const guard = await checkContentGuard(admin, user.userId);
    if (!guard.ok) {
      return NextResponse.json({ error: 'automod_restricted', message: guard.message, sanction: guard.sanction ?? null }, { status: 403 });
    }
    const nameCheck = await moderateContentForContext(admin, { userId: user.userId, content: parsed.data.name, context: 'group_name' });
    if (!nameCheck.ok) {
      return NextResponse.json({ error: 'automod_blocked', field: 'name', issue: nameCheck.message, message: nameCheck.message, categories: nameCheck.categories ?? [], moderation: nameCheck.moderation ?? null }, { status: 422 });
    }
    const { data: profiles } = await admin.schema('muzicmania').from('profiles').select('id').in('id', memberIds);
    const validIds = ((profiles ?? []) as Row[]).map((row) => String(row.id));
    if (validIds.length !== memberIds.length) return NextResponse.json({ error: 'member_not_found' }, { status: 404 });

    const { data: group, error } = await admin
      .schema('muzicmania')
      .from('chat_groups')
      .insert({ name: parsed.data.name, owner_id: user.userId })
      .select('id,name,owner_id,created_at')
      .single();
    if (error) throw new Error(error.message);
    const rows = [user.userId, ...validIds].map((id) => ({ group_id: group.id, user_id: id }));
    const { error: memberError } = await admin.schema('muzicmania').from('chat_group_members').insert(rows);
    if (memberError) {
      await admin.schema('muzicmania').from('chat_groups').delete().eq('id', group.id);
      throw new Error(memberError.message);
    }

    const { data: me } = await admin.schema('muzicmania').from('profiles').select('display_name,username').eq('id', user.userId).maybeSingle();
    const myName = (me as Row | null)?.display_name || (me as Row | null)?.username || 'Alguien';
    await Promise.all(
      validIds.map((memberId) =>
        admin
          .schema('muzicmania')
          .from('notifications')
          .insert({
            user_id: memberId,
            kind: 'social',
            title: 'Nuevo grupo',
            body: `${myName} te añadió al grupo "${parsed.data.name}".`,
            href: `/messages?group=${encodeURIComponent(group.id)}`,
            metadata: { action: 'group_invite', group_id: group.id },
          })
          .then(() => undefined)
          .catch(() => undefined),
      ),
    );

    const groups = await loadGroups(admin, user.userId);
    return NextResponse.json({ group: groups.find((item: Row) => item.id === group.id) ?? group, groups }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'group_create_failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, leaveSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  try {
    const admin = adminClient() as any;
    const groupId = parsed.data.groupId;
    const { data: membership } = await admin
      .schema('muzicmania')
      .from('chat_group_members')
      .select('user_id')
      .eq('group_id', groupId)
      .eq('user_id', user.userId)
      .maybeSingle();
    if (!membership) return NextResponse.json({ error: 'not_a_member' }, { status: 403 });
    await admin.schema('muzicmania').from('chat_group_members').delete().eq('group_id', groupId).eq('user_id', user.userId);
    const { data: remaining } = await admin.schema('muzicmania').from('chat_group_members').select('user_id').eq('group_id', groupId).limit(1);
    if (!remaining || remaining.length === 0) {
      await admin.schema('muzicmania').from('chat_groups').delete().eq('id', groupId);
    } else {
      const { data: group } = await admin.schema('muzicmania').from('chat_groups').select('owner_id').eq('id', groupId).maybeSingle();
      if (group && (group as Row).owner_id === user.userId) {
        await admin.schema('muzicmania').from('chat_groups').update({ owner_id: (remaining[0] as Row).user_id }).eq('id', groupId);
      }
    }
    return NextResponse.json({ success: true, groups: await loadGroups(admin, user.userId) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'group_leave_failed' }, { status: 500 });
  }
}
