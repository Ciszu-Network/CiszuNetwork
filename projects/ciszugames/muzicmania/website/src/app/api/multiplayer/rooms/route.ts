import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { cleanupStaleRooms } from '../_lib';
import { formatForMode, teamForSlot } from '@/lib/ranked/rankedSystem';
import { checkRankedSanction } from '@/lib/ranked/rankedServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });
const createSchema = z.object({
  mode: z.string().trim().max(16),
  track_id: z.string().trim().max(80).optional(),
  level_id: z.string().uuid().optional(),
  level_title: z.string().trim().max(120).optional(),
  is_private: z.boolean().optional(),
  code: z.string().trim().max(12).optional(),
  ranked: z.boolean().optional(),
  rules: z.record(z.string(), z.unknown()).optional(),
});

type Row = Record<string, any>;

function code() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

async function profilesFor(admin: any, ids: string[]) {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  if (unique.length === 0) return new Map<string, Row>();
  const { data } = await admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url').in('id', unique);
  return new Map<string, Row>(((data ?? []) as Row[]).map((row) => [row.id, row]));
}

async function shapeRoom(admin: any, room: Row): Promise<Row> {
  const { data: players } = await admin
    .schema('muzicmania')
    .from('multiplayer_room_players')
    .select('*')
    .eq('room_id', room.id)
    .order('joined_at', { ascending: true });
  const list = (players ?? []) as Row[];
  const profiles = await profilesFor(admin, list.map((player) => player.user_id));
  return {
    ...room,
    players: list.map((player) => ({ ...player, profile: profiles.get(player.user_id) ?? null })),
  };
}

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const admin = adminClient() as any;
    await cleanupStaleRooms(admin);
    const { data, error } = await admin
      .schema('muzicmania')
      .from('multiplayer_rooms')
      .select('*')
      .in('status', ['waiting', 'playing'])
      .eq('is_private', false)
      .order('created_at', { ascending: false })
      .limit(30);
    if (error) throw new Error(error.message);
    const rooms = (await Promise.all(((data ?? []) as Row[]).map((room) => shapeRoom(admin, room))))
      // Nunca exponer salas vacías o sin su host (restos de una sala bugeada).
      .filter((room: Row) => room.players.length > 0 && room.players.some((player: Row) => player.user_id === room.host_id));
    return NextResponse.json({ rooms }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'rooms_error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const parsed = await parseJsonBody(req, createSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  const requestedCode = parsed.data.code
    ? parsed.data.code.toUpperCase().replace(/[^A-Z0-9]/g, '')
    : '';
  if (parsed.data.is_private === true && requestedCode && (requestedCode.length < 4 || requestedCode.length > 12)) {
    return NextResponse.json({ error: 'invalid_code', message: 'El código debe tener entre 4 y 12 letras o números.' }, { status: 400 });
  }

  try {
    const admin = adminClient() as any;
    const format = formatForMode(parsed.data.mode);
    const ranked = parsed.data.ranked === true;
    if (ranked) {
      const sanction = await checkRankedSanction(admin, user.userId);
      if (sanction.blocked) {
        return NextResponse.json({ error: 'ranked_banned', message: sanction.permanent ? 'Cuenta baneada permanentemente del modo ranked.' : `Ranked bloqueado hasta ${sanction.bannedUntil ?? 'nuevo aviso'}: ${sanction.reason}` }, { status: 403 });
      }
    }
    await cleanupStaleRooms(admin);
    const { data: existing } = await admin
      .schema('muzicmania')
      .from('multiplayer_room_players')
      .select('room_id, multiplayer_rooms!inner(status)')
      .eq('user_id', user.userId)
      .in('multiplayer_rooms.status', ['waiting', 'playing'])
      .limit(1)
      .maybeSingle();
    if (existing?.room_id) return NextResponse.json({ error: 'already_in_room', room_id: existing.room_id }, { status: 409 });

    let room: Row | null = null;
    const attempts = requestedCode ? 1 : 5;
    for (let attempt = 0; attempt < attempts && !room; attempt += 1) {
      const { data, error } = await admin
        .schema('muzicmania')
        .from('multiplayer_rooms')
        .insert({
          code: requestedCode || code(),
          host_id: user.userId,
          mode: format.id,
          max_players: format.players,
          track_id: parsed.data.track_id ?? null,
          level_id: parsed.data.level_id ?? null,
          level_title: parsed.data.level_title ?? null,
          is_private: parsed.data.is_private === true,
          status: 'waiting',
          ranked,
          style: format.style,
          room_rules: parsed.data.rules ?? {},
        })
        .select('*')
        .maybeSingle();
      if (!error && data) room = data as Row;
      else if (error && requestedCode && /duplicate|unique/i.test(String(error.message))) {
        return NextResponse.json({ error: 'code_taken', message: 'Ese código ya está en uso. Elige otro diferente.' }, { status: 409 });
      } else if (error && !String(error.message).includes('duplicate')) throw new Error(error.message);
    }
    if (!room) throw new Error('no_code_available');

    const { error: joinError } = await admin.schema('muzicmania').from('multiplayer_room_players').insert({
      room_id: room.id,
      user_id: user.userId,
      slot: 0,
      team: 0,
      ready: false,
      last_seen: new Date().toISOString(),
    });
    if (joinError) {
      await admin.schema('muzicmania').from('multiplayer_rooms').delete().eq('id', room.id);
      throw new Error(joinError.message);
    }
    return NextResponse.json({ room: await shapeRoom(admin, room) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'create_room_error' }, { status: 500 });
  }
}
