import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { isUserDnd } from '@ciszunetwork/utils/presence';
import { adminClient, apiTokenAllows, authenticate } from '../../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const schema = z.object({
  targetId: z.string().uuid(),
  action: z.enum([
    'nickname',
    'mute',
    'unmute',
    'block',
    'unblock',
    'report',
    'delete_chat',
    'clear_chat',
    'delete_friend',
    'follow',
    'unfollow',
    'accept_friend',
    'reject_friend',
  ]),
  value: z.string().trim().max(200).optional(),
});

function dmKey(a: string, b: string) {
  return `dm:${[a, b].sort().join(':')}`;
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  const { targetId, action } = parsed.data;
  if (targetId === user.userId) return NextResponse.json({ error: 'self_action' }, { status: 409 });
  if (user.apiToken) {
    const requiredScope = action === 'follow' || action === 'unfollow'
      ? 'follows:write'
      : action === 'accept_friend' || action === 'reject_friend' || action === 'delete_friend'
        ? 'friends:write'
        : action === 'report'
          ? 'reports:write'
          : 'social:manage';
    if (!apiTokenAllows(user, requiredScope)) {
      return NextResponse.json({ error: 'insufficient_scope', required_scope: requiredScope }, { status: 403 });
    }
  }

  try {
    const admin = adminClient() as any;
    const me = user.userId;
    const nowIso = new Date().toISOString();

    const { data: targetProfile } = await admin
      .schema('muzicmania')
      .from('profiles')
      .select('id,username,display_name,dm_privacy,deleted_at')
      .eq('id', targetId)
      .maybeSingle();
    if (action !== 'clear_chat' && action !== 'delete_chat' && !targetProfile) {
      return NextResponse.json({ error: 'user_not_found' }, { status: 404 });
    }
    const targetDeleted = Boolean((targetProfile as { deleted_at?: string | null } | null)?.deleted_at);
    if (
      targetDeleted &&
      ['nickname', 'mute', 'block', 'report', 'follow', 'accept_friend'].includes(action)
    ) {
      return NextResponse.json(
        { error: 'user_deleted', message: 'Esta cuenta fue eliminada y no admite interacciones.' },
        { status: 409 },
      );
    }
    const { data: myProfile } = await admin
      .schema('muzicmania')
      .from('profiles')
      .select('id,username,display_name')
      .eq('id', me)
      .maybeSingle();
    const myName = (myProfile as Row | null)?.display_name || (myProfile as Row | null)?.username || 'Alguien';
    const myUsername = (myProfile as Row | null)?.username || 'usuario';
    if (action !== 'clear_chat' && action !== 'delete_chat') {
      if (await isBotAccount(admin, me) || await isBotAccount(admin, targetId)) {
        return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot oficiales no admiten interacciones.' }, { status: 403 });
      }
    }

    switch (action) {
      case 'nickname': {
        const nickname = (parsed.data.value ?? '').trim();
        if (!nickname) {
          await admin.schema('muzicmania').from('social_nicknames').delete().eq('owner_id', me).eq('target_id', targetId);
          return NextResponse.json({ success: true, nickname: null });
        }
        if (nickname.length > 40) return NextResponse.json({ error: 'nickname_too_long' }, { status: 400 });
        if (/[<>\u0000-\u001F]/.test(nickname)) return NextResponse.json({ error: 'invalid_characters' }, { status: 400 });
        const { error } = await admin
          .schema('muzicmania')
          .from('social_nicknames')
          .upsert({ owner_id: me, target_id: targetId, nickname, updated_at: nowIso }, { onConflict: 'owner_id,target_id' });
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true, nickname });
      }
      case 'mute': {
        const { error } = await admin
          .schema('muzicmania')
          .from('user_mutes')
          .upsert({ muter_id: me, muted_id: targetId, created_at: nowIso }, { onConflict: 'muter_id,muted_id', ignoreDuplicates: true });
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true, muted: true });
      }
      case 'unmute': {
        const { error } = await admin.schema('muzicmania').from('user_mutes').delete().eq('muter_id', me).eq('muted_id', targetId);
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true, muted: false });
      }
      case 'block': {
        const { error } = await admin
          .schema('muzicmania')
          .from('user_blocks')
          .upsert({ blocker_id: me, blocked_id: targetId, created_at: nowIso }, { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true });
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        // Un bloqueo elimina la relación de amistad y seguimientos cruzados.
        await Promise.all([
          admin.schema('muzicmania').from('friend_requests').delete().or(`and(sender_id.eq.${me},recipient_id.eq.${targetId}),and(sender_id.eq.${targetId},recipient_id.eq.${me})`),
          admin.schema('muzicmania').from('follows').delete().eq('follower_id', me).eq('following_id', targetId),
          admin.schema('muzicmania').from('follows').delete().eq('follower_id', targetId).eq('following_id', me),
        ]);
        return NextResponse.json({ success: true, blocked: true });
      }
      case 'unblock': {
        const { error } = await admin.schema('muzicmania').from('user_blocks').delete().eq('blocker_id', me).eq('blocked_id', targetId);
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true, blocked: false });
      }
      case 'report': {
        const reason = (parsed.data.value ?? '').trim().slice(0, 200);
        const { error } = await admin.schema('muzicmania').from('social_reports').insert({
          reporter_id: me,
          target_id: targetId,
          reason,
        });
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true, reported: true });
      }
      case 'delete_chat': {
        const key = dmKey(me, targetId);
        await admin
          .schema('muzicmania')
          .from('chat_user_state')
          .upsert({ user_id: me, chat_key: key, hidden: true, cleared_at: nowIso, updated_at: nowIso }, { onConflict: 'user_id,chat_key' });
        await admin.schema('muzicmania').from('chat_messages').update({ read_at: nowIso }).eq('scope', 'dm').eq('sender_id', targetId).eq('recipient_id', me).is('read_at', null);
        return NextResponse.json({ success: true, deleted: true, chat_key: key });
      }
      case 'clear_chat': {
        const key = dmKey(me, targetId);
        await admin
          .schema('muzicmania')
          .from('chat_user_state')
          .upsert({ user_id: me, chat_key: key, cleared_at: nowIso, hidden: false, updated_at: nowIso }, { onConflict: 'user_id,chat_key' });
        return NextResponse.json({ success: true, cleared: true, chat_key: key });
      }
      case 'delete_friend': {
        const { error } = await admin
          .schema('muzicmania')
          .from('friend_requests')
          .delete()
          .or(`and(sender_id.eq.${me},recipient_id.eq.${targetId}),and(sender_id.eq.${targetId},recipient_id.eq.${me})`);
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true, removed: true });
      }
      case 'follow': {
        const { error } = await admin
          .schema('muzicmania')
          .from('follows')
          .upsert({ follower_id: me, following_id: targetId }, { onConflict: 'follower_id,following_id', ignoreDuplicates: true });
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        if (targetProfile && !(await isUserDnd(admin, targetId, 'muzicmania'))) {
          try {
            const followBody = `@${myUsername} empezó a seguirte.`;
            const followHref = `/profile/@${encodeURIComponent(myUsername)}`;
            await admin.schema('muzicmania').from('notifications').insert({
              user_id: targetId,
              kind: 'social',
              title: 'Nuevo seguidor',
              body: followBody,
              href: followHref,
              metadata: { action: 'follow', follower_id: me },
            });
            void import('@/lib/mobilePush')
              .then(({ sendMobilePush }) =>
                sendMobilePush(admin as never, targetId, {
                  title: 'Nuevo seguidor',
                  body: followBody,
                  href: followHref,
                  kind: 'social',
                }),
              )
              .catch(() => undefined);
          } catch {
            /* notificación opcional */
          }
        }
        return NextResponse.json({ success: true, following: true });
      }
      case 'unfollow': {
        const { error } = await admin.schema('muzicmania').from('follows').delete().eq('follower_id', me).eq('following_id', targetId);
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true, following: false });
      }
      case 'accept_friend':
      case 'reject_friend': {
        const { data: request, error } = await admin
          .schema('muzicmania')
          .from('friend_requests')
          .update({ status: action === 'accept_friend' ? 'accepted' : 'rejected', resolved_at: nowIso })
          .eq('sender_id', targetId)
          .eq('recipient_id', me)
          .eq('status', 'pending')
          .select('id')
          .maybeSingle();
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        if (!request) return NextResponse.json({ error: 'friend_request_not_found' }, { status: 404 });
        if (action === 'accept_friend' && targetProfile && !(await isUserDnd(admin, targetId, 'muzicmania'))) {
          try {
            const acceptedBody2 = `${myName} aceptó tu solicitud de amistad. ¡Ya pueden chatear!`;
            const acceptedHref2 = `/messages?with=${encodeURIComponent(me)}`;
            await admin.schema('muzicmania').from('notifications').insert({
              user_id: targetId,
              kind: 'social',
              title: 'Solicitud aceptada',
              body: acceptedBody2,
              href: acceptedHref2,
              metadata: { action: 'friend_accepted', friend_id: me },
            });
            void import('@/lib/mobilePush')
              .then(({ sendMobilePush }) =>
                sendMobilePush(admin as never, targetId, {
                  title: 'Solicitud aceptada',
                  body: acceptedBody2,
                  href: acceptedHref2,
                  kind: 'social',
                }),
              )
              .catch(() => undefined);
          } catch {
            /* notificación opcional */
          }
        }
        return NextResponse.json({ success: true, accepted: action === 'accept_friend' });
      }
      default:
        return NextResponse.json({ error: 'unknown_action' }, { status: 400 });
    }
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'action_failed' }, { status: 500 });
  }
}

type Row = Record<string, any>;
