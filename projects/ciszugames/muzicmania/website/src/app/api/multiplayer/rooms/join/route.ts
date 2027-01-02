import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../../auth/2fa/_lib';
import { cleanupStaleRooms, pingRoomMember, touchRoom } from '../../_lib';
import { formatForMode, teamForSlot } from '@/lib/ranked/rankedSystem';
import { checkRankedSanction } from '@/lib/ranked/rankedServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const schema = z.object({ code: z.string().trim().min(4).max(12) });

type Row = Record<string, any>;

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
  const ids = Array.from(new Set(list.map((player) => player.user_id).filter(Boolean)));
  const profiles = ids.length > 0
    ? ((await admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url').in('id', ids)).data ?? [])
    : [];
  const profileMap = new Map<string, Row>((profiles as Row[]).map((profile) => [String(profile.id), profile]));
  return {
    ...(room as Row),
    players: list.map((player) => ({ ...player, profile: profileMap.get(String(player.user_id)) ?? null })),
  };
}

/** Unirse a una sala por código (pública o privada). */
export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  const code = parsed.data.code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!code) return NextResponse.json({ error: 'invalid_code' }, { status: 400 });

  try {
    const admin = adminClient() as any;
    await cleanupStaleRooms(admin);
    const { data: roomRow, error } = await admin
      .schema('muzicmania')
      .from('multiplayer_rooms')
      .select('*')
      .eq('code', code)
      .in('status', ['waiting', 'playing'])
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!roomRow) return NextResponse.json({ error: 'room_not_found' }, { status: 404 });
    const room = await detail(admin, String(roomRow.id));
    if (!room) return NextResponse.json({ error: 'room_not_found' }, { status: 404 });

    const players = (room.players ?? []) as Row[];
    const member = players.find((player) => player.user_id === user.userId);
    if (member) {
      await pingRoomMember(admin, room.id, user.userId);
      return NextResponse.json({ room: await detail(admin, room.id) });
    }
    if (room.ranked) {
      const sanction = await checkRankedSanction(admin, user.userId);
      if (sanction.blocked) return NextResponse.json({ error: 'ranked_banned', message: sanction.reason || 'Ranked bloqueado temporalmente.' }, { status: 403 });
    }
    if (room.status !== 'waiting') return NextResponse.json({ error: 'room_not_waiting' }, { status: 409 });
    const format = formatForMode(String(room.mode));
    if (players.length >= Number(room.max_players ?? format.players)) return NextResponse.json({ error: 'room_full' }, { status: 409 });

    // No permitir estar en dos salas activas a la vez.
    const { data: existing } = await admin
      .schema('muzicmania')
      .from('multiplayer_room_players')
      .select('room_id, multiplayer_rooms!inner(status)')
      .eq('user_id', user.userId)
      .in('multiplayer_rooms.status', ['waiting', 'playing'])
      .limit(1);
    const other = ((existing ?? []) as Row[]).find((row) => String(row.room_id) !== String(room.id));
    if (other?.room_id) {
      return NextResponse.json({ error: 'already_in_room', room_id: other.room_id }, { status: 409 });
    }

    const usedSlots = new Set(players.map((player) => Number(player.slot)));
    let slot = 0;
    while (usedSlots.has(slot)) slot += 1;
    const { error: joinError } = await admin.schema('muzicmania').from('multiplayer_room_players').insert({
      room_id: room.id,
      user_id: user.userId,
      slot,
      team: teamForSlot(format.id, slot),
      ready: false,
      last_seen: new Date().toISOString(),
    });
    if (joinError && !String(joinError.message).toLowerCase().includes('duplicate')) throw new Error(joinError.message);
    await touchRoom(admin, room.id);
    return NextResponse.json({ room: await detail(admin, room.id) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'join_room_error' }, { status: 500 });
  }
}
