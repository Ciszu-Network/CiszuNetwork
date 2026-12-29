import { randomInt } from 'crypto';
import {
  analyzeText,
  analysisReason,
  type AutomodAnalysis,
  type AutomodCategory,
  type AutomodSeverity,
} from './automod';

/**
 * Automod de MuzicMania — capa servidor.
 *
 * El bot oficial `automod` (perfil + user_roles role=bot) actúa como actor
 * (`bot:automod`). Todas las acciones quedan en `muzicmania.automod_detections`
 * y las sanciones en `public.sanctions` (apelables) o `anticheat.sanctions`
 * (eliminación de cuenta). Los mensajes de sistema se insertan en
 * `muzicmania.chat_messages` con `message_type='system'` y quedan archivados
 * por el trigger de `chat_message_archive`.
 */

export const AUTOMOD_ACTOR = 'bot:automod';
export const AUTOMOD_BOT_ID = 'a0a0a0a0-0000-4000-8000-000000000001';
export const AUTOMOD_NAME = 'Automod';

export type ChatScope = 'global' | 'room' | 'group' | 'dm' | 'blog';
export type ModerationScope = ChatScope | 'all';
export type SanctionKind = 'warn' | 'mute_chat' | 'room_kick' | 'ban' | 'account_delete';

type Admin = any;
type Row = Record<string, any>;

export interface ActiveSanction {
  id: string;
  type: string;
  scope: string | null;
  reason: string;
  actor: string;
  source: 'manual' | 'anticheat';
  createdAt: string;
  expiresAt: string | null;
  appealable: boolean;
}

export interface AutomodModerationResult {
  action: string;
  sanctionId: string | null;
  sanctionSource: 'manual' | 'anticheat' | null;
  restrictionId: string | null;
  expiresAt: string | null;
  appealable: boolean;
  message: string;
  reason: string;
  categories: AutomodCategory[];
  severity: AutomodSeverity;
}

function nowIso(): string {
  return new Date().toISOString();
}

function expiresIso(hours?: number | null): string | null {
  if (typeof hours !== 'number' || !Number.isFinite(hours) || hours <= 0) return null;
  return new Date(Date.now() + hours * 3600 * 1000).toISOString();
}

function isActive(row: Row, now = Date.now()): boolean {
  if (row?.lifted_at) return false;
  if (!row?.expires_at) return true;
  const ts = Date.parse(String(row.expires_at));
  return Number.isFinite(ts) ? ts > now : true;
}

function normalizeScope(scope?: string | null): ModerationScope {
  if (scope === 'room' || scope === 'group' || scope === 'dm' || scope === 'blog' || scope === 'all') return scope;
  return 'global';
}

export function chatKeyFor(scope: ChatScope, opts: { roomId?: string | null; groupId?: string | null; userId?: string; recipientId?: string | null } = {}): string {
  if (scope === 'room' && opts.roomId) return `room:${opts.roomId}`;
  if (scope === 'group' && opts.groupId) return `group:${opts.groupId}`;
  if (scope === 'dm') {
    const a = opts.userId ?? '';
    const b = opts.recipientId ?? '';
    return `dm:${[a, b].sort().join(':')}`;
  }
  return scope;
}

export function scopeLabel(scope: ModerationScope): string {
  switch (scope) {
    case 'room': return 'la sala';
    case 'group': return 'el grupo';
    case 'dm': return 'el mensaje directo';
    case 'blog': return 'el blog';
    case 'global': return 'el chat global';
    default: return 'todos los chats';
  }
}

export function chatKeyFromSearch(scope: string, opts: { with?: string | null; groupId?: string | null; roomId?: string | null; userId: string }): string {
  if (scope === 'dm' && opts.with) return chatKeyFor('dm', { userId: opts.userId, recipientId: opts.with });
  if (scope === 'group' && opts.groupId) return chatKeyFor('group', { groupId: opts.groupId });
  if (scope === 'room' && opts.roomId) return chatKeyFor('room', { roomId: opts.roomId });
  return scope === 'blog' ? 'blog' : 'global';
}

export async function resolveProfileByIdentifier(admin: Admin, identifier: string): Promise<Row | null> {
  const raw = String(identifier ?? '').trim();
  if (!raw) return null;
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw);
  let query = admin.schema('muzicmania').from('profiles').select('id,username,display_name,role');
  if (isUuid) query = query.eq('id', raw);
  else query = query.ilike('username', raw.replace(/^@/, ''));
  const { data } = await query.limit(1).maybeSingle();
  return (data as Row | null) ?? null;
}

export async function getActiveSanctions(admin: Admin, userId: string): Promise<{
  all: ActiveSanction[];
  manual: ActiveSanction[];
  anticheat: ActiveSanction[];
  hasBan: boolean;
  hasGlobalMute: boolean;
  hasDelete: boolean;
  activeBan: ActiveSanction | null;
  activeMute: ActiveSanction | null;
  activeDelete: ActiveSanction | null;
}> {
  const [{ data: manualRows }, { data: acRows }] = await Promise.all([
    admin.schema('public').from('sanctions')
      .select('id,type,scope,reason,actor,created_at,expires_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(60),
    admin.schema('anticheat').from('sanctions')
      .select('id,type,reason,issued_by,created_at,expires_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(60),
  ]);
  const now = Date.now();
  const manual: ActiveSanction[] = ((manualRows ?? []) as Row[]).filter((row) => isActive(row, now)).map((row) => ({
    id: String(row.id),
    type: String(row.type ?? ''),
    scope: row.scope ? String(row.scope) : null,
    reason: String(row.reason ?? ''),
    actor: String(row.actor ?? 'staff'),
    source: 'manual',
    createdAt: String(row.created_at ?? ''),
    expiresAt: (row.expires_at as string | null) ?? null,
    appealable: String(row.type) !== 'delete',
  }));
  const anticheat: ActiveSanction[] = ((acRows ?? []) as Row[]).filter((row) => isActive(row, now)).map((row) => ({
    id: String(row.id),
    type: String(row.type ?? ''),
    scope: null,
    reason: String(row.reason ?? ''),
    actor: String(row.issued_by ?? 'muzicmania_anticheat'),
    source: 'anticheat',
    createdAt: String(row.created_at ?? ''),
    expiresAt: (row.expires_at as string | null) ?? null,
    appealable: String(row.type) !== 'delete',
  }));
  const all = [...manual, ...anticheat];
  const activeDelete = all.find((s) => s.type === 'delete') ?? null;
  const activeBan = all.find((s) => s.type === 'ban') ?? null;
  const activeMute = manual.find((s) => s.type === 'mute' && (!s.scope || s.scope === 'global')) ?? null;
  return {
    all,
    manual,
    anticheat,
    hasBan: all.some((s) => s.type === 'ban'),
    hasGlobalMute: Boolean(activeMute),
    hasDelete: Boolean(activeDelete),
    activeBan,
    activeMute,
    activeDelete,
  };
}

export async function getActiveChatRestrictions(admin: Admin, userId: string, scope?: ChatScope, chatKey?: string | null): Promise<Row[]> {
  const { data } = await admin.schema('muzicmania').from('chat_restrictions')
    .select('*')
    .eq('user_id', userId)
    .is('lifted_at', null)
    .order('created_at', { ascending: false })
    .limit(50);
  const now = Date.now();
  return ((data ?? []) as Row[]).filter((row) => {
    if (!isActive(row, now)) return false;
    if (!scope) return true;
    if (row.scope === 'all' || row.scope === 'global' && scope === 'global') return true;
    if (row.scope === scope) {
      if (!row.chat_key) return true;
      return !chatKey || row.chat_key === chatKey;
    }
    if (row.chat_key && chatKey && row.chat_key === chatKey) return true;
    return false;
  });
}

export async function checkChatGuard(admin: Admin, opts: { userId: string; scope: ChatScope; chatKey: string }): Promise<{
  ok: boolean;
  code?: 'banned' | 'chat_muted';
  message?: string;
  sanction?: ActiveSanction | null;
  restriction?: Row | null;
  appealable?: boolean;
}> {
  const sanctions = await getActiveSanctions(admin, opts.userId);
  if (sanctions.activeDelete) {
    return {
      ok: false,
      code: 'banned',
      message: 'Tu cuenta fue eliminada por una infracción grave y no puede enviar mensajes.',
      sanction: sanctions.activeDelete,
      appealable: false,
    };
  }
  if (sanctions.activeBan) {
    return {
      ok: false,
      code: 'banned',
      message: 'Tu cuenta está baneada. Puedes apelar esta sanción en /appeal.',
      sanction: sanctions.activeBan,
      appealable: true,
    };
  }
  if (sanctions.activeMute) {
    const until = sanctions.activeMute.expiresAt ? ` hasta ${new Date(sanctions.activeMute.expiresAt).toLocaleString('es-VE')}` : '';
    return {
      ok: false,
      code: 'chat_muted',
      message: `Estás silenciado en los chats${until}. Puedes apelar en /appeal.`,
      sanction: sanctions.activeMute,
      appealable: true,
    };
  }
  const restrictions = await getActiveChatRestrictions(admin, opts.userId, opts.scope, opts.chatKey);
  if (restrictions.length > 0) {
    const restriction = restrictions[0];
    const until = restriction.expires_at ? ` hasta ${new Date(String(restriction.expires_at)).toLocaleString('es-VE')}` : '';
    return {
      ok: false,
      code: 'chat_muted',
      message: `Estás silenciado en ${scopeLabel(normalizeScope(restriction.scope))}${until}. Motivo: ${restriction.reason ?? 'moderación'}. Puedes apelar en /appeal.`,
      restriction,
      appealable: true,
    };
  }
  return { ok: true };
}

export async function checkContentGuard(admin: Admin, userId: string): Promise<{ ok: boolean; message?: string; sanction?: ActiveSanction | null }> {
  const sanctions = await getActiveSanctions(admin, userId);
  if (sanctions.activeDelete) return { ok: false, message: 'Tu cuenta fue eliminada por una infracción grave.', sanction: sanctions.activeDelete };
  if (sanctions.activeBan) return { ok: false, message: 'Tu cuenta está baneada; no puedes publicar contenido. Apela en /appeal.', sanction: sanctions.activeBan };
  return { ok: true };
}

export async function countAutomodSanctions(admin: Admin, userId: string, days = 30): Promise<number> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const [{ count: manualCount }, { count: acCount }] = await Promise.all([
    admin.schema('public').from('sanctions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('actor', AUTOMOD_ACTOR)
      .gte('created_at', since),
    admin.schema('anticheat').from('sanctions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('issued_by', 'muzicmania_automod')
      .gte('created_at', since),
  ]);
  return Number(manualCount ?? 0) + Number(acCount ?? 0);
}

export async function countActiveStrikes(admin: Admin, userId: string): Promise<number> {
  const { data } = await admin.schema('anticheat').from('strikes')
    .select('id')
    .eq('user_id', userId)
    .eq('game', 'muzicmania')
    .gte('expires_at', nowIso());
  return ((data ?? []) as Row[]).length;
}

export async function insertNotification(admin: Admin, userId: string, input: { title: string; body: string; href?: string; kind?: string; metadata?: Record<string, unknown> }): Promise<void> {
  try {
    await admin.schema('muzicmania').from('notifications').insert({
      user_id: userId,
      kind: input.kind ?? 'security',
      title: input.title,
      body: input.body,
      href: input.href ?? '/appeal',
      metadata: input.metadata ?? {},
    });
    void import('./mobilePush')
      .then(({ sendMobilePush }) =>
        sendMobilePush(admin as never, userId, {
          title: input.title,
          body: input.body,
          href: input.href ?? '/appeal',
          kind: input.kind ?? 'security',
        }),
      )
      .catch(() => undefined);
  } catch {
    /* la notificación nunca debe tumbar la moderación */
  }
}

export async function logModerationAction(admin: Admin, input: {
  targetUserId: string;
  actor: string;
  action: string;
  reason: string;
  details?: Record<string, unknown>;
  expiresAt?: string | null;
}): Promise<void> {
  try {
    await admin.schema('public').from('moderation_actions').insert({
      website: 'muzicmania',
      target_user_id: input.targetUserId,
      actor: input.actor,
      action: input.action,
      reason: input.reason,
      details: input.details ?? {},
      expires_at: input.expiresAt ?? null,
    });
  } catch {
    /* auditoría best-effort: automod_detections conserva el evento */
  }
}

export async function postSystemMessage(admin: Admin, opts: {
  scope: ChatScope;
  roomId?: string | null;
  groupId?: string | null;
  recipientId?: string | null;
  content: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (opts.scope === 'dm') return; // los DM no tienen mensajes de sistema visibles en el hilo actual
  const content = String(opts.content ?? '').trim().slice(0, 1000);
  if (!content) return;
  if (opts.scope === 'room') {
    if (!opts.roomId) return;
    const { data: room } = await admin.schema('muzicmania').from('multiplayer_rooms').select('id').eq('id', opts.roomId).maybeSingle();
    if (!room) return;
  }
  if (opts.scope === 'group') {
    if (!opts.groupId) return;
    const { data: group } = await admin.schema('muzicmania').from('chat_groups').select('id').eq('id', opts.groupId).maybeSingle();
    if (!group) return;
  }
  try {
    await admin.schema('muzicmania').from('chat_messages').insert({
      scope: opts.scope,
      room_id: opts.scope === 'room' ? opts.roomId : null,
      group_id: opts.scope === 'group' ? opts.groupId : null,
      recipient_id: null,
      sender_id: null,
      content,
      message_type: 'system',
      metadata: { actor: AUTOMOD_ACTOR, automod: true, ...(opts.metadata ?? {}) },
    });
  } catch {
    /* el mensaje de sistema es best-effort */
  }
}

export async function recordAutomodDetection(admin: Admin, input: {
  userId: string | null;
  scope: string;
  roomId?: string | null;
  groupId?: string | null;
  messageId?: number | null;
  chatKey?: string | null;
  content?: string | null;
  censoredContent?: string | null;
  analysis?: AutomodAnalysis | null;
  categories?: AutomodCategory[];
  severity?: AutomodSeverity;
  weight?: number;
  action?: string;
  sanctionId?: string | null;
  actor?: string;
  metadata?: Record<string, unknown>;
}): Promise<string | null> {
  try {
    const analysis = input.analysis ?? null;
    const categories = input.categories ?? (analysis ? Array.from(new Set(analysis.categories.filter((c) => c !== 'mild'))) : []);
    const terms = analysis ? analysis.harmfulMatches.map((m) => m.term).slice(0, 30) : [];
    const { data } = await admin.schema('muzicmania').from('automod_detections').insert({
      user_id: input.userId,
      scope: input.scope,
      room_id: input.roomId ?? null,
      group_id: input.groupId ?? null,
      message_id: input.messageId ?? null,
      chat_key: input.chatKey ?? null,
      content: input.content ?? null,
      censored_content: input.censoredContent ?? null,
      matched_terms: terms,
      categories,
      severity: input.severity ?? analysis?.severity ?? 'low',
      weight: input.weight ?? analysis?.harmWeight ?? 0,
      action: input.action ?? 'none',
      sanction_id: input.sanctionId ?? null,
      actor: input.actor ?? AUTOMOD_ACTOR,
      metadata: input.metadata ?? {},
    }).select('id').single();
    return data?.id ? String(data.id) : null;
  } catch (error) {
    console.error('[automod] detection insert failed', error instanceof Error ? error.message : String(error));
    return null;
  }
}

async function updateDetectionAction(admin: Admin, detectionId: string | null, action: string, sanctionId: string | null): Promise<void> {
  if (!detectionId) return;
  try {
    await admin.schema('muzicmania').from('automod_detections').update({ action, sanction_id: sanctionId }).eq('id', detectionId);
  } catch {
    /* noop */
  }
}

export interface KickRoomResult {
  roomId: string;
  roomCode: string | null;
  closed: boolean;
  newHostId: string | null;
}

export async function kickUserFromRooms(admin: Admin, userId: string, opts: { roomId?: string | null; actor: string; reason: string; username?: string | null; systemMessage?: boolean }): Promise<KickRoomResult[]> {
  let query = admin.schema('muzicmania').from('multiplayer_room_players').select('room_id,multiplayer_rooms!inner(id,code,host_id,status)').eq('user_id', userId);
  if (opts.roomId) query = query.eq('room_id', opts.roomId);
  const { data: memberships } = await query;
  const results: KickRoomResult[] = [];
  const displayName = opts.username ? `@${opts.username}` : 'el usuario';
  for (const membership of (memberships ?? []) as Row[]) {
    const room = (membership.multiplayer_rooms ?? {}) as Row;
    const roomId = String(membership.room_id ?? room.id ?? '');
    if (!roomId) continue;
    const { data: roomRow } = await admin.schema('muzicmania').from('multiplayer_rooms').select('id,code,host_id').eq('id', roomId).maybeSingle();
    if (!roomRow) {
      await admin.schema('muzicmania').from('multiplayer_room_players').delete().eq('room_id', roomId).eq('user_id', userId);
      continue;
    }
    await admin.schema('muzicmania').from('multiplayer_room_players').delete().eq('room_id', roomId).eq('user_id', userId);
    const { data: remainingRows } = await admin.schema('muzicmania').from('multiplayer_room_players')
      .select('user_id')
      .eq('room_id', roomId)
      .order('joined_at', { ascending: true });
    const remaining = (remainingRows ?? []) as Row[];
    let closed = false;
    let newHostId: string | null = null;
    if (remaining.length === 0) {
      await admin.schema('muzicmania').from('multiplayer_rooms').delete().eq('id', roomId);
      closed = true;
    } else {
      if (String(roomRow.host_id) === userId) {
        newHostId = String(remaining[0].user_id);
        await admin.schema('muzicmania').from('multiplayer_rooms').update({ host_id: newHostId, updated_at: nowIso() }).eq('id', roomId);
      } else {
        await admin.schema('muzicmania').from('multiplayer_rooms').update({ updated_at: nowIso() }).eq('id', roomId);
      }
      if (opts.systemMessage !== false) {
        await postSystemMessage(admin, {
          scope: 'room',
          roomId,
          content: `${opts.actor === AUTOMOD_ACTOR ? 'Automod' : 'Moderación'} expulsó a ${displayName} de la sala. Motivo: ${opts.reason}. Apelable en /appeal.`,
          metadata: { action: 'room_kick', target_user_id: userId },
        });
      }
    }
    results.push({ roomId, roomCode: roomRow.code ? String(roomRow.code) : null, closed, newHostId });
  }
  return results;
}

export interface ApplySanctionInput {
  userId: string;
  kind: SanctionKind;
  scope?: ModerationScope;
  chatKey?: string | null;
  roomId?: string | null;
  groupId?: string | null;
  hours?: number | null;
  reason: string;
  actor?: string;
  source?: 'automod' | 'manual';
  trigger?: string;
  metadata?: Record<string, unknown>;
}

export async function applySanction(admin: Admin, input: ApplySanctionInput): Promise<AutomodModerationResult> {
  const actor = input.actor ?? AUTOMOD_ACTOR;
  const source = input.source ?? (actor === AUTOMOD_ACTOR ? 'automod' : 'manual');
  const expiresAt = expiresIso(input.hours);
  const reason = String(input.reason ?? 'Infracción de las normas').trim().slice(0, 1000) || 'Infracción de las normas';
  const profile = await resolveProfileByIdentifier(admin, input.userId);
  const username = profile?.username ? String(profile.username) : null;
  const handle = username ? `@${username}` : 'un usuario';
  const durationText = expiresAt
    ? `hasta ${new Date(expiresAt).toLocaleString('es-VE')}`
    : input.kind === 'ban' || input.kind === 'account_delete' ? 'permanente' : 'indefinido';
  const actorLabel = actor === AUTOMOD_ACTOR ? AUTOMOD_NAME : actor;
  let sanctionId: string | null = null;
  let sanctionSource: 'manual' | 'anticheat' | null = null;
  let restrictionId: string | null = null;
  let message = '';
  let action = input.kind;
  const metadata = { ...(input.metadata ?? {}), trigger: input.trigger ?? 'automod', actor, source };

  if (input.kind === 'warn') {
    message = `Aviso de ${actorLabel}: ${reason}. Puedes revisar las normas y apelar en /appeal.`;
    await insertNotification(admin, input.userId, {
      title: 'Aviso de moderación',
      body: message,
      href: '/appeal',
      metadata,
    });
    await logModerationAction(admin, { targetUserId: input.userId, actor, action: 'warn', reason, details: metadata, expiresAt });
    return {
      action: 'warn', sanctionId: null, sanctionSource: null, restrictionId: null, expiresAt: null,
      appealable: false, message, reason, categories: [], severity: 'low',
    };
  }

  if (input.kind === 'mute_chat') {
    const scope = normalizeScope(input.scope);
    const isGlobalAccountMute = scope === 'all';
    const effectiveScope: ChatScope = scope === 'all' || scope === 'global' ? 'global' : scope;
    const chatKey = input.chatKey ?? (effectiveScope === 'global' ? 'global' : effectiveScope === 'blog' ? 'blog' : null);
    const sanctionScope = isGlobalAccountMute ? 'global' : `chat:${effectiveScope}`;
    const { data: sanction, error } = await admin.schema('public').from('sanctions').insert({
      user_id: input.userId,
      type: 'mute',
      scope: sanctionScope,
      reason,
      actor,
      expires_at: expiresAt,
    }).select('id').single();
    if (error) console.error('[automod] mute sanction insert failed', error.message);
    sanctionId = sanction?.id ? String(sanction.id) : null;
    sanctionSource = sanctionId ? 'manual' : null;

    const { data: restriction } = await admin.schema('muzicmania').from('chat_restrictions').insert({
      user_id: input.userId,
      scope: isGlobalAccountMute ? 'all' : effectiveScope,
      chat_key: chatKey,
      room_id: effectiveScope === 'room' ? input.roomId ?? null : null,
      group_id: effectiveScope === 'group' ? input.groupId ?? null : null,
      reason,
      source: source === 'automod' ? 'automod' : 'manual',
      actor,
      expires_at: expiresAt,
      metadata: { sanction_id: sanctionId, ...metadata },
    }).select('id').single();
    restrictionId = restriction?.id ? String(restriction.id) : null;
    if (restrictionId && sanctionId) {
      await admin.schema('muzicmania').from('chat_restrictions').update({ metadata: { sanction_id: sanctionId, ...metadata } }).eq('id', restrictionId);
    }

    message = `${actorLabel} silenció a ${handle} en ${isGlobalAccountMute ? 'todos los chats' : scopeLabel(effectiveScope)} (${durationText}). Motivo: ${reason}. Puedes apelar en /appeal.`;
    await insertNotification(admin, input.userId, {
      title: 'Sanción de Automod: silencio temporal',
      body: `Fuiste silenciado en ${isGlobalAccountMute ? 'todos los chats' : scopeLabel(effectiveScope)} (${durationText}). Motivo: ${reason}. Aplicado por: ${actorLabel}. Puedes apelar en /appeal.`,
      href: '/appeal',
      metadata: { ...metadata, sanction_id: sanctionId, restriction_id: restrictionId, expires_at: expiresAt, scope: effectiveScope },
    });
    await postSystemMessage(admin, {
      scope: effectiveScope,
      roomId: effectiveScope === 'room' ? input.roomId : null,
      groupId: effectiveScope === 'group' ? input.groupId : null,
      content: `${actorLabel} silenció a ${handle} en ${effectiveScope === 'global' ? 'este chat' : 'esta conversación'} (${durationText}). Motivo: ${reason}. Apelable en /appeal.`,
      metadata: { action: 'mute_chat', target_user_id: input.userId, sanction_id: sanctionId },
    });
    await logModerationAction(admin, {
      targetUserId: input.userId,
      actor,
      action: 'mute_chat',
      reason,
      details: { ...metadata, scope: effectiveScope, restriction_id: restrictionId, sanction_id: sanctionId },
      expiresAt,
    });
    return {
      action: isGlobalAccountMute ? 'mute' : 'mute_chat',
      sanctionId, sanctionSource, restrictionId, expiresAt,
      appealable: true, message, reason,
      categories: [], severity: 'medium',
    };
  }

  if (input.kind === 'room_kick') {
    const rooms = await kickUserFromRooms(admin, input.userId, {
      roomId: input.roomId ?? null,
      actor,
      reason,
      username,
    });
    const { data: warning } = await admin.schema('public').from('sanctions').insert({
      user_id: input.userId,
      type: 'warning',
      scope: 'global',
      reason: `Expulsión de sala: ${reason}`,
      actor,
      expires_at: null,
    }).select('id').single();
    sanctionId = warning?.id ? String(warning.id) : null;
    sanctionSource = sanctionId ? 'manual' : null;
    const codes = rooms.map((r) => r.roomCode).filter(Boolean).join(', ');
    message = `${actorLabel} expulsó a ${handle} de la sala${codes ? ` (${codes})` : ''}. Motivo: ${reason}. Puedes apelar en /appeal.`;
    await insertNotification(admin, input.userId, {
      title: 'Expulsión de sala — Automod',
      body: `Fuiste expulsado de la sala${codes ? ` ${codes}` : ''} por: ${reason}. Aplicado por: ${actorLabel}. Puedes apelar en /appeal.`,
      href: '/appeal',
      metadata: { ...metadata, sanction_id: sanctionId, rooms: rooms.map((r) => r.roomId) },
    });
    await logModerationAction(admin, {
      targetUserId: input.userId,
      actor,
      action: 'room_kick',
      reason,
      details: { ...metadata, rooms: rooms.map((r) => r.roomId), sanction_id: sanctionId },
    });
    return {
      action: 'room_kick', sanctionId, sanctionSource, restrictionId: null, expiresAt: null,
      appealable: Boolean(sanctionId), message, reason,
      categories: [], severity: 'high',
    };
  }

  if (input.kind === 'ban') {
    const { data: sanction, error } = await admin.schema('public').from('sanctions').insert({
      user_id: input.userId,
      type: 'ban',
      scope: 'global',
      reason,
      actor,
      expires_at: expiresAt,
    }).select('id').single();
    if (error) console.error('[automod] ban insert failed', error.message);
    sanctionId = sanction?.id ? String(sanction.id) : null;
    sanctionSource = sanctionId ? 'manual' : null;
    const kicked = await kickUserFromRooms(admin, input.userId, { actor, reason, username });
    message = `${actorLabel} baneó a ${handle} (${durationText}). Motivo: ${reason}. Puedes apelar en /appeal.`;
    await insertNotification(admin, input.userId, {
      title: 'Sanción de Automod: cuenta baneada',
      body: `Tu cuenta fue baneada (${durationText}). Motivo: ${reason}. Aplicado por: ${actorLabel}. Puedes apelar en /appeal.`,
      href: '/appeal',
      metadata: { ...metadata, sanction_id: sanctionId, expires_at: expiresAt, kicked_rooms: kicked.map((r) => r.roomId) },
    });
    await postSystemMessage(admin, {
      scope: 'global',
      content: `${actorLabel} baneó a ${handle} (${durationText}). Motivo: ${reason}. Apelable en /appeal.`,
      metadata: { action: input.hours ? 'ban_temp' : 'ban_perm', target_user_id: input.userId, sanction_id: sanctionId },
    });
    await logModerationAction(admin, {
      targetUserId: input.userId,
      actor,
      action: 'ban',
      reason,
      details: { ...metadata, sanction_id: sanctionId },
      expiresAt,
    });
    return {
      action: 'ban', sanctionId, sanctionSource, restrictionId: null, expiresAt,
      appealable: true, message, reason,
      categories: [], severity: 'high',
    };
  }

  // account_delete
  const { data: acSanction } = await admin.schema('anticheat').from('sanctions').insert({
    game: 'muzicmania',
    user_id: input.userId,
    type: 'delete',
    reason,
    issued_by: 'muzicmania_automod',
    expires_at: null,
  }).select('id').single();
  sanctionId = acSanction?.id ? String(acSanction.id) : null;
  sanctionSource = sanctionId ? 'anticheat' : null;
  action = 'account_delete';
  try {
    const suffix = randomInt(0, 1_000_000_000_000).toString().padStart(12, '0');
    const deletedUsername = `del-${suffix}`;
    if (profile) {
      await admin.from('account_deletions').upsert({
        user_id: input.userId,
        requested_at: nowIso(),
        expires_at: new Date(Date.now() + 15 * 86_400_000).toISOString(),
        status: 'pending',
        recovered_at: null,
        no_delete_until: null,
        backup: {
          display_name: profile.display_name ?? null,
          username: profile.username ?? null,
          deleted_by: AUTOMOD_ACTOR,
          reason,
          removed_public_at: nowIso(),
        },
      }, { onConflict: 'user_id' });
      await admin.schema('muzicmania').from('profiles')
        .update({ display_name: 'Deleted Account', username: deletedUsername, avatar_url: null })
        .eq('id', input.userId);
      try {
        await admin.auth.admin.updateUserById(input.userId, {
          data: { display_name: 'Deleted Account', username: deletedUsername, account_type: 'deleted', deleted_at: nowIso() },
        });
      } catch {
        /* auth metadata best-effort */
      }
    }
  } catch (error) {
    console.error('[automod] account deletion failed', error instanceof Error ? error.message : String(error));
  }
  message = `${actorLabel} eliminó la cuenta de ${handle} por una infracción grave. Motivo: ${reason}.`;
  await insertNotification(admin, input.userId, {
    title: 'Cuenta eliminada por Automod',
    body: `Tu cuenta fue eliminada por una infracción grave: ${reason}. Aplicado por: ${actorLabel}.`,
    href: '/appeal',
    metadata: { ...metadata, sanction_id: sanctionId, account_delete: true },
  });
  await postSystemMessage(admin, {
    scope: 'global',
    content: `${actorLabel} eliminó la cuenta de ${handle} por infracción grave. Motivo: ${reason}.`,
    metadata: { action: 'account_delete', target_user_id: input.userId, sanction_id: sanctionId },
  });
  await logModerationAction(admin, { targetUserId: input.userId, actor, action: 'delete_account', reason, details: { ...metadata, sanction_id: sanctionId } });
  return {
    action, sanctionId, sanctionSource, restrictionId: null, expiresAt: null,
    appealable: false, message, reason,
    categories: ['extreme'], severity: 'critical',
  };
}

function decideEscalation(input: {
  sanctionCount: number;
  activeStrikes: number;
  priorDetections: number;
  analysis: AutomodAnalysis;
  hasRoom: boolean;
  trigger: 'chat' | 'content' | 'report';
  reasonGroup?: 'abuse' | 'sexual' | 'scam' | 'other';
}): { kind: SanctionKind; hours: number | null; reason: string } {
  const { sanctionCount, activeStrikes, priorDetections, analysis, hasRoom, trigger, reasonGroup } = input;
  const reason = `Automod detectó ${analysisReason(analysis)}`;
  if (trigger === 'report') {
    const severe = reasonGroup === 'abuse' || reasonGroup === 'sexual' || reasonGroup === 'scam';
    return {
      kind: severe ? 'ban' : 'mute_chat',
      hours: targetReportHours(reasonGroup),
      reason: reason.replace('Automod detectó', 'Automod aplicó sanción temporal por volumen de denuncias:'),
    };
  }
  if (analysis.hasExtreme) {
    return { kind: 'account_delete', hours: null, reason: `Infracción grave detectada por Automod: ${analysisReason(analysis)}` };
  }
  if (sanctionCount + (activeStrikes >= 2 ? 1 : 0) >= 3) {
    return { kind: 'ban', hours: null, reason: `${reason} (reincidencia: baneo permanente)` };
  }
  if (sanctionCount === 2) {
    return { kind: 'ban', hours: analysis.severity === 'high' ? 168 : 24, reason: `${reason} (reincidencia: baneo temporal)` };
  }
  if (sanctionCount === 1) {
    if (trigger === 'chat' && hasRoom && !analysis.hasExtreme) {
      return { kind: 'room_kick', hours: null, reason: `${reason} (segunda infracción: expulsión de la sala)` };
    }
    return { kind: 'mute_chat', hours: 24, reason: `${reason} (reincidencia: silencio temporal de 24 h)` };
  }
  // Primera detección: solo censura + aviso. Varias detecciones empiezan a sancionar.
  if (priorDetections <= 0) {
    return { kind: 'warn', hours: null, reason: `${analysisReason(analysis)}. Tu mensaje fue censurado; reincidir conlleva sanciones.` };
  }
  return { kind: 'mute_chat', hours: analysis.severity === 'high' ? 60 : 15, reason: `${reason} (reincidencia: silencio temporal)` };
}

function targetReportHours(group?: 'abuse' | 'sexual' | 'scam' | 'other'): number {
  if (group === 'abuse' || group === 'sexual') return 48;
  if (group === 'scam') return 24;
  return 12;
}

export function decisionForChat(analysis: AutomodAnalysis, sanctionCount: number, activeStrikes: number, hasRoom: boolean, priorDetections = 0) {
  return decideEscalation({ sanctionCount, activeStrikes, priorDetections, analysis, hasRoom, trigger: 'chat' });
}

async function countPriorHarmfulDetections(admin: Admin, userId: string, sinceHours = 24): Promise<number> {
  const since = new Date(Date.now() - sinceHours * 3600_000).toISOString();
  const { count } = await admin.schema('muzicmania').from('automod_detections')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gt('weight', 0)
    .gte('created_at', since);
  return Number(count ?? 0);
}

export async function recordChatAutomod(admin: Admin, input: {
  userId: string;
  scope: ChatScope;
  chatKey: string;
  roomId?: string | null;
  groupId?: string | null;
  messageId?: number | null;
  originalContent: string;
  storedContent: string;
  analysis: AutomodAnalysis;
  blocked?: boolean;
}): Promise<AutomodModerationResult | null> {
  const { analysis } = input;
  if (analysis.totalWeight <= 0 && analysis.forbiddenLinks.length === 0) return null;
  const onlyMild = analysis.harmWeight === 0 && analysis.forbiddenLinks.length === 0;
  const sanctionCount = onlyMild ? 0 : await countAutomodSanctions(admin, input.userId);
  const activeStrikes = onlyMild ? 0 : await countActiveStrikes(admin, input.userId);
  const priorDetections = onlyMild ? 0 : await countPriorHarmfulDetections(admin, input.userId, 24);
  const detectionId = await recordAutomodDetection(admin, {
    userId: input.userId,
    scope: `chat_${input.scope}`,
    roomId: input.roomId ?? null,
    groupId: input.groupId ?? null,
    messageId: input.messageId ?? null,
    chatKey: input.chatKey,
    content: input.originalContent,
    censoredContent: input.storedContent,
    analysis,
    severity: analysis.severity,
    weight: analysis.harmWeight,
    action: onlyMild ? 'none' : undefined,
    metadata: { blocked: Boolean(input.blocked), chat_scope: input.scope },
  });

  if (onlyMild) {
    return {
      action: 'none', sanctionId: null, sanctionSource: null, restrictionId: null, expiresAt: null,
      appealable: false, message: '', reason: 'insulto leve permitido', categories: ['mild'], severity: 'low',
    };
  }

  const hasRoom = Boolean(input.roomId);
  const decision = decisionForChat(analysis, sanctionCount, activeStrikes, hasRoom, priorDetections);
  const result = await applySanction(admin, {
    userId: input.userId,
    kind: decision.kind,
    scope: decision.kind === 'room_kick' ? 'room' : input.scope,
    chatKey: input.chatKey,
    roomId: input.roomId ?? null,
    groupId: input.groupId ?? null,
    hours: decision.hours,
    reason: decision.reason,
    actor: AUTOMOD_ACTOR,
    source: 'automod',
    trigger: input.blocked ? 'blocked_link' : 'chat_message',
    metadata: { detection_id: detectionId, chat_scope: input.scope, message_scope: input.scope },
  });
  if (result.action === 'warn') {
    const profile = await resolveProfileByIdentifier(admin, input.userId);
    const handle = profile?.username ? `@${profile.username}` : 'un usuario';
    await postSystemMessage(admin, {
      scope: input.scope,
      roomId: input.roomId ?? null,
      groupId: input.groupId ?? null,
      content: `Automod censuró un mensaje de ${handle} en ${input.scope === 'global' ? 'el chat global' : input.scope === 'blog' ? 'el blog' : 'esta conversación'}. Motivo: ${analysisReason(analysis)}. Reincidir conlleva sanción.`,
      metadata: { action: 'censor', target_user_id: input.userId, detection_id: detectionId },
    });
    const censorMessage = `Automod censuró tu mensaje por ${analysisReason(analysis)}. Reincidir conlleva silencio, expulsión o baneo.`;
    await updateDetectionAction(admin, detectionId, 'censor', null);
    return {
      ...result,
      action: 'censor',
      appealable: false,
      message: censorMessage,
      reason: analysisReason(analysis),
      categories: analysis.categories.filter((c) => c !== 'mild'),
      severity: analysis.severity,
    };
  }
  await updateDetectionAction(admin, detectionId, result.action, result.sanctionId);
  return {
    ...result,
    reason: analysisReason(analysis),
    categories: analysis.categories.filter((c) => c !== 'mild'),
    severity: analysis.severity,
  };
}

export async function moderateContentForContext(admin: Admin, input: {
  userId: string;
  content: string;
  context: 'profile_name' | 'profile_bio' | 'profile_link' | 'level_title' | 'level_description' | 'level_artist' | 'album_name' | 'album_description' | 'group_name' | 'other';
}): Promise<{ ok: boolean; analysis: AutomodAnalysis; message?: string; categories?: AutomodCategory[]; moderation?: AutomodModerationResult | null }> {
  const analysis = analyzeText(input.content ?? '');
  if (analysis.harmWeight === 0 && analysis.forbiddenLinks.length === 0) {
    return { ok: true, analysis };
  }
  const sanctionCount = await countAutomodSanctions(admin, input.userId);
  const activeStrikes = await countActiveStrikes(admin, input.userId);
  const priorDetections = await countPriorHarmfulDetections(admin, input.userId, 24);
  const detectionId = await recordAutomodDetection(admin, {
    userId: input.userId,
    scope: input.context,
    content: input.content,
    censoredContent: analysis.censored,
    analysis,
    severity: analysis.severity,
    weight: analysis.harmWeight,
    metadata: { context: input.context },
  });
  const decision = decideEscalation({ sanctionCount, activeStrikes, priorDetections, analysis, hasRoom: false, trigger: 'content' });
  const moderation = await applySanction(admin, {
    userId: input.userId,
    kind: decision.kind === 'room_kick' ? 'mute_chat' : decision.kind,
    scope: 'global',
    hours: decision.hours,
    reason: `${decision.reason} (${input.context})`,
    actor: AUTOMOD_ACTOR,
    source: 'automod',
    trigger: `content:${input.context}`,
    metadata: { detection_id: detectionId, context: input.context },
  });
  await updateDetectionAction(admin, detectionId, moderation.action === 'warn' ? 'censor' : moderation.action, moderation.sanctionId);
  return {
    ok: false,
    analysis,
    message: moderation.action === 'warn'
      ? `Automod bloqueó este contenido: ${analysisReason(analysis)}. Edita el texto para continuar; reincidir conlleva sanciones.`
      : `Automod bloqueó este contenido: ${analysisReason(analysis)}. Edita el texto para continuar.`,
    categories: analysis.categories.filter((c) => c !== 'mild'),
    moderation: moderation.action === 'warn' ? { ...moderation, action: 'censor', message: undefined } as unknown as AutomodModerationResult : moderation,
  };
}

export async function applyReportThreshold(admin: Admin, input: { targetId: string; reason: string }): Promise<AutomodModerationResult | null> {
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { data } = await admin.schema('muzicmania').from('reports')
    .select('reporter_id,reason,status,created_at')
    .eq('target_id', input.targetId)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(200);
  const rows = ((data ?? []) as Row[]).filter((row) => String(row.status ?? '') !== 'dismissed');
  if (rows.length === 0) return null;
  const groupOf = (reason: string): 'abuse' | 'sexual' | 'scam' | 'other' => {
    if (reason === 'hate' || reason === 'harassment') return 'abuse';
    if (reason === 'nudity') return 'sexual';
    if (reason === 'scam' || reason === 'spam') return 'scam';
    return 'other';
  };
  const byGroup = new Map<string, Set<string>>();
  const allReporters = new Set<string>();
  for (const row of rows) {
    const group = groupOf(String(row.reason ?? 'other'));
    const reporters = byGroup.get(group) ?? new Set<string>();
    reporters.add(String(row.reporter_id));
    byGroup.set(group, reporters);
    allReporters.add(String(row.reporter_id));
  }
  let triggerGroup: 'abuse' | 'sexual' | 'scam' | 'other' | null = null;
  let triggerCount = 0;
  for (const [group, reporters] of byGroup.entries()) {
    if (reporters.size >= 3 && reporters.size > triggerCount) {
      triggerGroup = group as 'abuse' | 'sexual' | 'scam' | 'other';
      triggerCount = reporters.size;
    }
  }
  if (!triggerGroup && allReporters.size >= 5) {
    triggerGroup = 'other';
    triggerCount = allReporters.size;
  }
  if (!triggerGroup) return null;

  const recent = await admin.schema('muzicmania').from('automod_detections')
    .select('id')
    .eq('user_id', input.targetId)
    .eq('scope', 'report_threshold')
    .gte('created_at', new Date(Date.now() - 12 * 3600_000).toISOString())
    .limit(1);
  if (((recent.data ?? []) as Row[]).length > 0) return null;

  const hours = targetReportHours(triggerGroup);
  const severe = triggerGroup === 'abuse' || triggerGroup === 'sexual' || triggerGroup === 'scam';
  const reason = `Volumen de denuncias: ${triggerCount} denunciantes distintos en 24 h (${triggerGroup})`;
  const detectionId = await recordAutomodDetection(admin, {
    userId: input.targetId,
    scope: 'report_threshold',
    content: reason,
    categories: [triggerGroup === 'sexual' ? 'sexual' : triggerGroup === 'abuse' ? 'harassment' : 'insult'],
    severity: severe ? 'high' : 'medium',
    weight: Math.max(6, triggerCount * 2),
    metadata: { reason_group: triggerGroup, reporters: triggerCount, report_reason: input.reason },
  });
  const result = await applySanction(admin, {
    userId: input.targetId,
    kind: severe ? 'ban' : 'mute_chat',
    scope: 'global',
    hours,
    reason: `Automod aplicó sanción temporal por volumen de denuncias (${triggerCount} denunciantes en 24 h, categoría ${triggerGroup}).`,
    actor: AUTOMOD_ACTOR,
    source: 'automod',
    trigger: 'report_threshold',
    metadata: { detection_id: detectionId, reporters: triggerCount, group: triggerGroup },
  });
  await updateDetectionAction(admin, detectionId, result.action, result.sanctionId);
  return { ...result, categories: [triggerGroup === 'sexual' ? 'sexual' : triggerGroup === 'abuse' ? 'harassment' : 'insult'], severity: severe ? 'high' : 'medium' };
}
