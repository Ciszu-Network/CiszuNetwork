import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { isUserDnd, isUserOffline } from '@ciszunetwork/utils/presence';
import { adminClient, authenticate } from '../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });
const createSchema = z.object({ username: z.string().trim().min(1).max(30) });
const actionSchema = z.object({ id: z.string().uuid(), action: z.enum(['accept', 'reject']) });
const removeSchema = z.object({ userId: z.string().uuid() });

async function friendData(admin: any, userId: string) {
  const [{ data: received }, { data: sent }] = await Promise.all([
    admin.schema('muzicmania').from('friend_requests')
      .select('id,sender_id,status,created_at')
      .eq('recipient_id', userId)
      .order('created_at', { ascending: false })
      .limit(50),
    admin.schema('muzicmania').from('friend_requests')
      .select('id,recipient_id,status,created_at')
      .eq('sender_id', userId)
      .order('created_at', { ascending: false })
      .limit(50),
  ]);
  const ids = Array.from(new Set([...(received ?? []).map((row: any) => row.sender_id), ...(sent ?? []).map((row: any) => row.recipient_id)]));
  const { data: people } = ids.length
    ? await admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url').in('id', ids)
    : { data: [] };
  const profiles = Object.fromEntries((people ?? []).map((person: any) => [person.id, person]));
  return {
    received: (received ?? []).map((row: any) => ({ ...row, user: profiles[row.sender_id] ?? null })),
    sent: (sent ?? []).map((row: any) => ({ ...row, user: profiles[row.recipient_id] ?? null })),
  };
}

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const admin = adminClient() as any;
  const withId = new URL(req.url).searchParams.get('with');
  if (withId) {
    if (!/^[0-9a-f-]{36}$/i.test(withId)) return NextResponse.json({ error: 'invalid_user' }, { status: 400 });
    if (await isBotAccount(admin, withId)) {
      return NextResponse.json({ relation: 'none', bot: true }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const { data } = await admin.schema('muzicmania').from('friend_requests')
      .select('id,sender_id,recipient_id,status')
      .or(`and(sender_id.eq.${user.userId},recipient_id.eq.${withId}),and(sender_id.eq.${withId},recipient_id.eq.${user.userId})`)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!data) return NextResponse.json({ relation: 'none' }, { headers: { 'Cache-Control': 'no-store' } });
    const status = (data as { status?: string }).status;
    if (status === 'accepted') return NextResponse.json({ relation: 'friends', requestId: data.id }, { headers: { 'Cache-Control': 'no-store' } });
    if (status === 'pending') {
      const outgoing = (data as { sender_id?: string }).sender_id === user.userId;
      return NextResponse.json({ relation: outgoing ? 'pending_out' : 'pending_in', requestId: data.id }, { headers: { 'Cache-Control': 'no-store' } });
    }
    return NextResponse.json({ relation: 'none' }, { headers: { 'Cache-Control': 'no-store' } });
  }
  return NextResponse.json(await friendData(admin, user.userId), { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, createSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  const admin = adminClient() as any;
  const username = parsed.data.username.replace(/^@/, '');
  const { data: recipient, error: recipientError } = await admin.schema('muzicmania').from('profiles')
    .select('id,username,display_name')
    .ilike('username', username)
    .maybeSingle();
  if (recipientError) return NextResponse.json({ error: 'friend_lookup_failed' }, { status: 500 });
  if (!recipient) return NextResponse.json({ error: 'user_not_found' }, { status: 404 });
  if (recipient.id === user.userId) return NextResponse.json({ error: 'self_friend_request' }, { status: 409 });
  if (await isBotAccount(admin, recipient.id) || await isBotAccount(admin, user.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot oficiales no admiten solicitudes de amistad.' }, { status: 403 });
  }
  if (await isUserOffline(admin, recipient.id, 'muzicmania')) {
    return NextResponse.json({ error: 'recipient_offline' }, { status: 409 });
  }
  const { data, error } = await admin.schema('muzicmania').from('friend_requests')
    .insert({ sender_id: user.userId, recipient_id: recipient.id })
    .select('id,status,created_at')
    .single();
  if (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'friend_request_pending' }, { status: 409 });
    return NextResponse.json({ error: 'friend_request_failed' }, { status: 500 });
  }
  const { data: sender } = await admin.schema('muzicmania').from('profiles')
    .select('username')
    .eq('id', user.userId)
    .maybeSingle();
  if (!(await isUserDnd(admin, recipient.id, 'muzicmania'))) {
    try {
      const pushBody = `@${(sender as { username?: string } | null)?.username || 'un jugador'} quiere ser tu amigo.`;
      await admin.schema('muzicmania').from('notifications').insert({
        user_id: recipient.id,
        kind: 'friend',
        title: 'Solicitud de amistad',
        body: pushBody,
        href: '/social?tab=requests',
        metadata: { sender_id: user.userId },
      });
      void import('@/lib/mobilePush')
        .then(({ sendMobilePush }) =>
          sendMobilePush(admin as never, recipient.id, {
            title: 'Solicitud de amistad',
            body: pushBody,
            href: '/social?tab=requests',
            kind: 'friend',
          }),
        )
        .catch(() => undefined);
    } catch {
      /* la notificación es opcional: la solicitud ya quedó creada */
    }
  }
  return NextResponse.json({ request: data });
}

export async function PATCH(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const parsed = await parseJsonBody(req, actionSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  const admin = adminClient() as any;
  const { data, error } = await admin.schema('muzicmania').from('friend_requests')
    .update({ status: parsed.data.action === 'accept' ? 'accepted' : 'rejected', resolved_at: new Date().toISOString() })
    .eq('id', parsed.data.id)
    .eq('recipient_id', user.userId)
    .eq('status', 'pending')
    .select('id,status,sender_id')
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'friend_update_failed' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'friend_request_not_found' }, { status: 404 });
  if (parsed.data.action === 'accept' && (data as { sender_id?: string }).sender_id) {
    const senderId = String((data as { sender_id?: string }).sender_id);
    try {
      if (!(await isUserDnd(admin, senderId, 'muzicmania'))) {
        const { data: me } = await admin.schema('muzicmania').from('profiles').select('username,display_name').eq('id', user.userId).maybeSingle();
        const myName = (me as { display_name?: string | null; username?: string | null } | null)?.display_name || (me as { username?: string | null } | null)?.username || 'Un jugador';
        const acceptedBody = `${myName} aceptó tu solicitud de amistad. ¡Ya pueden chatear!`;
        const acceptedHref = `/messages?with=${encodeURIComponent(user.userId)}`;
        await admin.schema('muzicmania').from('notifications').insert({
          user_id: senderId,
          kind: 'social',
          title: 'Solicitud aceptada',
          body: acceptedBody,
          href: acceptedHref,
          metadata: { action: 'friend_accepted', friend_id: user.userId },
        });
        void import('@/lib/mobilePush')
          .then(({ sendMobilePush }) =>
            sendMobilePush(admin as never, senderId, {
              title: 'Solicitud aceptada',
              body: acceptedBody,
              href: acceptedHref,
              kind: 'social',
            }),
          )
          .catch(() => undefined);
      }
    } catch {
      /* notificación opcional */
    }
  }
  return NextResponse.json({ request: data });
}

export async function DELETE(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const parsed = await parseJsonBody(req, removeSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  if (parsed.data.userId === user.userId) return NextResponse.json({ error: 'self_friend' }, { status: 409 });
  const admin = adminClient() as any;
  if (await isBotAccount(admin, parsed.data.userId) || await isBotAccount(admin, user.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot oficiales no admiten interacciones.' }, { status: 403 });
  }
  const { error } = await admin.schema('muzicmania').from('friend_requests')
    .delete()
    .or(`and(sender_id.eq.${user.userId},recipient_id.eq.${parsed.data.userId}),and(sender_id.eq.${parsed.data.userId},recipient_id.eq.${user.userId})`);
  if (error) return NextResponse.json({ error: 'friend_remove_failed' }, { status: 500 });
  return NextResponse.json({ removed: true });
}
