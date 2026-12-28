import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../../auth/2fa/_lib';
import { cleanupStaleRooms, pingRoomMember, touchRoom } from '../../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 90 });
const uuid = /^[0-9a-f-]{36}$/i;
const actionSchema = z.object({
  action: z.enum(['join', 'leave', 'ready', 'level', 'start', 'finish', 'heartbeat']),
  ready: z.boolean().optional(),
  track_id: z.string().trim().max(80).nullable().optional(),
  level_id: z.string().uuid().nullable().optional(),
  level_title: z.string().trim().max(120).nullable().optional(),
  score: z.number().int().min(0).max(999_999_999).optional(),
});

type Row = Record<string, any>;

async function profilesFor(admin: any, ids: string[]) {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return new Map<string, Row>();
  const { data } = await admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url').in('id', unique);
  return new Map<string, Row>(((data ?? []) as Row[]).map((row) => [row.id, row]));
}

async function detail(admin: any, id: string): Promise<Row | null> {
  const { data: room, error } = await admin.schema('muzicmania').from('multiplayer_rooms').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!room) return null;
  const { data: players } = await admin
    .schema('muzicmania')
    .from('multiplayer_room_players')
    .select('*')
    .eq('room_id', id)
    .order('joined_at', { ascending: true });
  const list = (players ?? []) as Row[];
  const profiles = await profilesFor(admin, list.map((player) => player.user_id));
  return { ...(room as Row), players: list.map((player) => ({ ...player, profile: profiles.get(player.user_id) ?? null })) } as Row;
}

async function insertMember(admin: any, roomId: string, userId: string, players: Row[]): Promise<void> {
  const usedSlots = new Set(players.map((player) => Number(player.slot)));
  let slot = 0;
  while (usedSlots.has(slot)) slot += 1;
  const { error } = await admin.schema('muzicmania').from('multiplayer_room_players').insert({
    room_id: roomId,
    user_id: userId,
    slot,
    team: Math.floor(slot / 2),
    ready: false,
    last_seen: new Date().toISOString(),
  });
  if (error && !String(error.message).toLowerCase().includes('duplicate')) throw new Error(error.message);
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.test(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const admin = adminClient() as any;
    await cleanupStaleRooms(admin);
    const room = await detail(admin, id);
    if (!room) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const member = (room.players as Row[]).some((player) => player.user_id === user.userId);
    if (!member && room.status === 'playing') return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    if (member) await pingRoomMember(admin, id, user.userId);
    return NextResponse.json({ room }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'room_error' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.test(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, actionSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });

  try {
    const admin = adminClient() as any;
    await cleanupStaleRooms(admin);
    const action = parsed.data.action;
    let room = await detail(admin, id);

    // Salir es idempotente: nunca devuelve not_in_room aunque la fila del
    // jugador ya no exista (sala limpiada, bug de estado o doble clic).
    if (action === 'leave') {
      if (!room) return NextResponse.json({ success: true, left: true, closed: true });
      const hostId = String(room.host_id);
      if (hostId === user.userId) {
        await admin.schema('muzicmania').from('multiplayer_rooms').delete().eq('id', id);
        return NextResponse.json({ success: true, left: true, closed: true });
      }
      await admin
        .schema('muzicmania')
        .from('multiplayer_room_players')
        .delete()
        .eq('room_id', id)
        .eq('user_id', user.userId);
      const { data: remainingRows } = await admin
        .schema('muzicmania')
        .from('multiplayer_room_players')
        .select('user_id')
        .eq('room_id', id);
      const remaining = (remainingRows ?? []) as Row[];
      const hostPresent = remaining.some((player) => player.user_id === hostId);
      if (remaining.length === 0 || !hostPresent) {
        await admin.schema('muzicmania').from('multiplayer_rooms').delete().eq('id', id);
        return NextResponse.json({ success: true, left: true, closed: true });
      }
      return NextResponse.json({ success: true, left: true, closed: false, room: await detail(admin, id) });
    }

    if (!room) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const players = room.players as Row[];
    let member = players.find((player) => player.user_id === user.userId);
    const isHost = room.host_id === user.userId;

    if (action === 'heartbeat') {
      if (member) await pingRoomMember(admin, id, user.userId);
      return NextResponse.json({ room: await detail(admin, id) });
    }

    if (action === 'join') {
      if (room.status !== 'waiting') return NextResponse.json({ error: 'room_not_waiting' }, { status: 409 });
      if (member) {
        await pingRoomMember(admin, id, user.userId);
        return NextResponse.json({ room: await detail(admin, id) });
      }
      if (players.length >= Number(room.max_players)) return NextResponse.json({ error: 'room_full' }, { status: 409 });
      await insertMember(admin, id, user.userId, players);
      await touchRoom(admin, id);
      return NextResponse.json({ room: await detail(admin, id) });
    }

    if (action === 'ready') {
      if (!member) {
        // Auto-reparación de salas en espera con la fila del jugador perdida.
        if (room.status === 'waiting' && players.length < Number(room.max_players)) {
          await insertMember(admin, id, user.userId, players);
          room = await detail(admin, id);
          member = (room?.players as Row[] | undefined)?.find((player) => player.user_id === user.userId);
        }
        if (!member) return NextResponse.json({ error: 'not_in_room' }, { status: 409 });
      }
      await admin
        .schema('muzicmania')
        .from('multiplayer_room_players')
        .update({ ready: parsed.data.ready === true, last_seen: new Date().toISOString() })
        .eq('room_id', id)
        .eq('user_id', user.userId);
      await touchRoom(admin, id);
    } else if (action === 'level') {
      if (!isHost) return NextResponse.json({ error: 'host_only' }, { status: 403 });
      if (room.status !== 'waiting') return NextResponse.json({ error: 'room_not_waiting' }, { status: 409 });
      await admin.schema('muzicmania').from('multiplayer_rooms').update({
        track_id: parsed.data.track_id ?? null,
        level_id: parsed.data.level_id ?? null,
        level_title: parsed.data.level_title ?? null,
      }).eq('id', id);
    } else if (action === 'start') {
      if (!isHost) return NextResponse.json({ error: 'host_only' }, { status: 403 });
      if (room.status !== 'waiting') return NextResponse.json({ error: 'room_not_waiting' }, { status: 409 });
      if (players.length < Number(room.max_players)) return NextResponse.json({ error: 'room_not_full' }, { status: 409 });
      if (players.some((player) => !player.ready)) return NextResponse.json({ error: 'players_not_ready' }, { status: 409 });
      await admin.schema('muzicmania').from('multiplayer_rooms').update({ status: 'playing', started_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq('id', id);
      await admin.schema('muzicmania').from('multiplayer_room_players').update({ last_seen: new Date().toISOString() }).eq('room_id', id);
    } else if (action === 'finish') {
      if (member) {
        await admin.schema('muzicmania').from('multiplayer_room_players').update({
          ...(parsed.data.score !== undefined ? { score: parsed.data.score } : {}),
          finished: true,
          last_seen: new Date().toISOString(),
        }).eq('room_id', id).eq('user_id', user.userId);
      }
      const { data: progress } = await admin.schema('muzicmania').from('multiplayer_room_players').select('finished').eq('room_id', id);
      if ((progress ?? []).length > 0 && (progress ?? []).every((player: Row) => player.finished === true)) {
        await admin.schema('muzicmania').from('multiplayer_rooms').update({ status: 'finished', updated_at: new Date().toISOString() }).eq('id', id);
      } else {
        await touchRoom(admin, id);
      }
    }

    return NextResponse.json({ room: await detail(admin, id) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'room_action_error' }, { status: 500 });
  }
}
