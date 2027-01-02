import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../../auth/2fa/_lib';
import { cleanupStaleRooms, pingRoomMember, touchRoom } from '../../_lib';
import { formatForMode } from '@/lib/ranked/rankedSystem';
import { applyCasualReward, applyRankedMatch, checkRankedSanction } from '@/lib/ranked/rankedServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 120 });
const uuid = /^[0-9a-f-]{36}$/i;
const actionSchema = z.object({
  action: z.enum(['join', 'leave', 'ready', 'level', 'start', 'finish', 'heartbeat', 'forfeit', 'switch_team', 'album_vote']),
  accept: z.boolean().optional(),
  ready: z.boolean().optional(),
  track_id: z.string().trim().max(80).nullable().optional(),
  level_id: z.string().uuid().nullable().optional(),
  level_title: z.string().trim().max(120).nullable().optional(),
  score: z.number().int().min(0).max(999_999_999).optional(),
  target_user_id: z.string().uuid().optional(),
  team: z.number().int().min(0).max(3).optional(),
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

async function insertMember(admin: any, roomId: string, userId: string, players: Row[], mode: string): Promise<void> {
  const usedSlots = new Set(players.map((player) => Number(player.slot)));
  let slot = 0;
  while (usedSlots.has(slot)) slot += 1;
  const format = formatForMode(mode);
  const teamIndex = format.teams.findIndex((team) => team.includes(slot));
  const { error } = await admin.schema('muzicmania').from('multiplayer_room_players').insert({
    room_id: roomId,
    user_id: userId,
    slot,
    team: teamIndex >= 0 ? teamIndex : 0,
    ready: false,
    last_seen: new Date().toISOString(),
  });
  if (error && !String(error.message).toLowerCase().includes('duplicate')) throw new Error(error.message);
}

async function finalizeRoom(admin: any, roomId: string, options: { skipAlbumAdvance?: boolean } = {}): Promise<{ room: Row | null; ranked?: any; casual?: any; albumAdvance?: any }> {
  let room = await detail(admin, roomId);
  if (!room) return { room: null };
  if (room.status !== 'playing') return { room };
  const rules = (room.room_rules && typeof room.room_rules === 'object') ? room.room_rules as Row : {};
  const album = rules.album && typeof rules.album === 'object' ? rules.album as Row : null;
  const albumTracks = album && Array.isArray(album.tracks) ? album.tracks as Row[] : [];
  if (!options.skipAlbumAdvance && rules.album_mode === true && album && albumTracks.length > 1) {
    const currentIndex = Math.max(0, Number(album.index ?? 0));
    if (currentIndex < albumTracks.length - 1) {
      const next = albumTracks[currentIndex + 1];
      if (next) {
        const nextRules = {
          ...rules,
          album: { ...album, index: currentIndex + 1, votes: (album.votes && typeof album.votes === 'object') ? album.votes : {} },
        };
        await admin.schema('muzicmania').from('multiplayer_rooms').update({
          status: 'waiting',
          track_id: next.kind === 'static' ? String(next.trackId ?? '') : null,
          level_id: next.kind === 'custom' ? String(next.id ?? '') : null,
          level_title: String(next.title ?? 'Nivel del álbum'),
          room_rules: nextRules,
          updated_at: new Date().toISOString(),
        }).eq('id', roomId);
        await admin.schema('muzicmania').from('multiplayer_room_players').update({
          ready: false,
          finished: false,
          score: 0,
          last_seen: new Date().toISOString(),
        }).eq('room_id', roomId);
        return { room: await detail(admin, roomId), albumAdvance: { index: currentIndex + 1, total: albumTracks.length, title: String(next.title ?? '') } };
      }
    }
  }
  if (room.status !== 'finished') {
    await admin.schema('muzicmania').from('multiplayer_rooms').update({
      status: 'finished',
      updated_at: new Date().toISOString(),
    }).eq('id', roomId);
    room = await detail(admin, roomId);
  }
  if (!room) return { room: null };
  let ranked: any = null;
  let casual: any = null;
  try {
    if (room.ranked) {
      const { data: existing } = await admin.schema('muzicmania').from('ranked_matches')
        .select('id,points_delta').eq('room_id', roomId).limit(1).maybeSingle();
      if (!existing) {
        ranked = await applyRankedMatch(admin, { room, players: room.players as Row[] });
      }
    } else {
      const { data: existing } = await admin.schema('muzicmania').from('ranked_matches')
        .select('id').eq('room_id', roomId).limit(1).maybeSingle();
      if (!existing) {
        casual = await applyCasualReward(admin, room, room.players as Row[]);
      }
    }
  } catch { /* el resultado de la sala no debe romperse */ }
  return { room, ranked, casual };
}

/** Desconexión: victoria para los conectados tras 10s (casual) o 20s (ranked). */
async function maybeForfeitDisconnected(admin: any, roomId: string, viewerId: string): Promise<{ room: Row | null; ranked?: any; casual?: any } | null> {
  const room = await detail(admin, roomId);
  if (!room || room.status !== 'playing') return null;
  const players = room.players as Row[];
  if (!players.some((player) => player.user_id === viewerId)) return null;
  const threshold = room.ranked ? 20_000 : 10_000;
  const now = Date.now();
  const isStale = (player: Row) => {
    if (player.user_id === viewerId) return false;
    if (player.finished === true) return false;
    const seen = player.last_seen ? Date.parse(String(player.last_seen)) : 0;
    return Number.isFinite(seen) && now - seen > threshold;
  };
  const stale = players.filter(isStale);
  if (stale.length === 0) return null;
  const active = players.filter((player) => !stale.some((entry) => entry.user_id === player.user_id));
  if (active.length === 0) return null;
  for (const player of stale) {
    await admin.schema('muzicmania').from('multiplayer_room_players').update({
      finished: true,
      score: 0,
      last_seen: new Date(now - threshold - 1000).toISOString(),
    }).eq('room_id', roomId).eq('user_id', player.user_id);
  }
  for (const player of active) {
    if (player.finished === true) continue;
    await admin.schema('muzicmania').from('multiplayer_room_players').update({
      finished: true,
      score: Math.max(Number(player.score ?? 0), 1),
      last_seen: new Date().toISOString(),
    }).eq('room_id', roomId).eq('user_id', player.user_id);
  }
  return finalizeRoom(admin, roomId, { skipAlbumAdvance: true });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.test(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const admin = adminClient() as any;
    await cleanupStaleRooms(admin);
    let room = await detail(admin, id);
    if (!room) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    const member = (room.players as Row[]).some((player) => player.user_id === user.userId);
    if (!member && room.status === 'playing') return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    if (member) await pingRoomMember(admin, id, user.userId);

    const forfeit = await maybeForfeitDisconnected(admin, id, user.userId);
    if (forfeit?.room) {
      return NextResponse.json({ room: forfeit.room, ranked: forfeit.ranked ?? null, casual: forfeit.casual ?? null }, { headers: { 'Cache-Control': 'no-store' } });
    }
    room = await detail(admin, id);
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

    if (action === 'leave') {
      if (!room) return NextResponse.json({ success: true, left: true, closed: true });
      if (room.status === 'playing') {
        await admin.schema('muzicmania').from('multiplayer_room_players').update({
          finished: true,
          score: 0,
          last_seen: new Date().toISOString(),
        }).eq('room_id', id).eq('user_id', user.userId);
        const refreshed = await detail(admin, id);
        const allFinished = (refreshed?.players as Row[] | undefined)?.every((player) => player.finished === true);
        if (allFinished) {
          const result = await finalizeRoom(admin, id, { skipAlbumAdvance: true });
          return NextResponse.json({ success: true, left: true, closed: true, ...result, room: result.room });
        }
        return NextResponse.json({ success: true, left: true, closed: false, room: refreshed });
      }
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

    if (action === 'forfeit') {
      if (!member) return NextResponse.json({ error: 'not_in_room' }, { status: 409 });
      await admin.schema('muzicmania').from('multiplayer_room_players').update({
        finished: true,
        score: 0,
        last_seen: new Date().toISOString(),
      }).eq('room_id', id).eq('user_id', user.userId);
      const refreshed = await detail(admin, id);
      const allFinished = (refreshed?.players as Row[] | undefined)?.every((player) => player.finished === true);
      if (allFinished) {
        const result = await finalizeRoom(admin, id);
        return NextResponse.json({ room: result.room, ranked: result.ranked ?? null, casual: result.casual ?? null });
      }
      return NextResponse.json({ room: refreshed });
    }

    if (action === 'album_vote') {
      if (!member) return NextResponse.json({ error: 'not_in_room' }, { status: 409 });
      if (room.status !== 'waiting') return NextResponse.json({ error: 'room_not_waiting' }, { status: 409 });
      const rules = (room.room_rules && typeof room.room_rules === 'object') ? room.room_rules as Row : {};
      const album = rules.album && typeof rules.album === 'object' ? rules.album as Row : null;
      if (rules.album_mode !== true || !album) return NextResponse.json({ error: 'no_album_mode' }, { status: 400 });
      const votes = { ...((album.votes && typeof album.votes === 'object') ? album.votes as Row : {}) };
      if (parsed.data.accept === false) delete votes[user.userId];
      else votes[user.userId] = true;
      await admin.schema('muzicmania').from('multiplayer_rooms').update({
        room_rules: { ...rules, album: { ...album, votes } },
        updated_at: new Date().toISOString(),
      }).eq('id', id);
      await touchRoom(admin, id);
      return NextResponse.json({ room: await detail(admin, id) });
    }

    if (action === 'join') {

      if (room.status !== 'waiting') return NextResponse.json({ error: 'room_not_waiting' }, { status: 409 });
      if (room.ranked) {
        const sanction = await checkRankedSanction(admin, user.userId);
        if (sanction.blocked) return NextResponse.json({ error: 'ranked_banned', message: sanction.reason || 'Ranked bloqueado temporalmente.' }, { status: 403 });
      }
      if (member) {
        await pingRoomMember(admin, id, user.userId);
        return NextResponse.json({ room: await detail(admin, id) });
      }
      const format = formatForMode(String(room.mode));
      if (players.length >= Number(room.max_players ?? format.players)) return NextResponse.json({ error: 'room_full' }, { status: 409 });
      await insertMember(admin, id, user.userId, players, format.id);
      await touchRoom(admin, id);
      return NextResponse.json({ room: await detail(admin, id) });
    }

    if (action === 'ready') {
      if (!member) {
        if (room.status === 'waiting' && players.length < Number(room.max_players)) {
          await insertMember(admin, id, user.userId, players, formatForMode(String(room.mode)).id);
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
    } else if (action === 'switch_team') {
      if (!isHost) return NextResponse.json({ error: 'host_only' }, { status: 403 });
      if (room.status !== 'waiting') return NextResponse.json({ error: 'room_not_waiting' }, { status: 409 });
      const format = formatForMode(String(room.mode));
      const targetId = parsed.data.target_user_id ?? user.userId;
      const nextTeam = Number(parsed.data.team ?? 0);
      if (!Number.isInteger(nextTeam) || nextTeam < 0 || nextTeam >= format.teams.length) {
        return NextResponse.json({ error: 'invalid_team' }, { status: 400 });
      }
      if (!players.some((player) => player.user_id === targetId)) return NextResponse.json({ error: 'not_in_room' }, { status: 404 });
      await admin.schema('muzicmania').from('multiplayer_room_players')
        .update({ team: nextTeam })
        .eq('room_id', id)
        .eq('user_id', targetId);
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
      const expectedPlayers = formatForMode(String(room.mode)).players;
      if (players.length < expectedPlayers) return NextResponse.json({ error: 'room_not_full' }, { status: 409 });
      const rules = (room.room_rules && typeof room.room_rules === 'object') ? room.room_rules as Row : {};
      if (rules.album_mode === true) {
        const album = rules.album && typeof rules.album === 'object' ? rules.album as Row : {};
        const votes = (album.votes && typeof album.votes === 'object') ? album.votes as Row : {};
        if (players.some((player) => votes[player.user_id] !== true)) return NextResponse.json({ error: 'album_not_accepted', message: 'Todos los jugadores deben aceptar el modo álbum antes de iniciar.' }, { status: 409 });
      }
      if (players.some((player) => !player.ready)) return NextResponse.json({ error: 'players_not_ready' }, { status: 409 });
      const now = new Date().toISOString();
      await admin.schema('muzicmania').from('multiplayer_rooms').update({ status: 'playing', started_at: now, updated_at: now }).eq('id', id);
      await admin.schema('muzicmania').from('multiplayer_room_players').update({ last_seen: now, finished: false, score: 0 }).eq('room_id', id);
    } else if (action === 'finish') {
      if (room.status !== 'playing') return NextResponse.json({ room });
      if (member) {
        await admin.schema('muzicmania').from('multiplayer_room_players').update({
          ...(parsed.data.score !== undefined ? { score: parsed.data.score } : {}),
          finished: true,
          last_seen: new Date().toISOString(),
        }).eq('room_id', id).eq('user_id', user.userId);
      }
      const { data: progress } = await admin.schema('muzicmania').from('multiplayer_room_players').select('finished').eq('room_id', id);
      if ((progress ?? []).length > 0 && (progress ?? []).every((player: Row) => player.finished === true)) {
        const result = await finalizeRoom(admin, id);
        return NextResponse.json({ room: result.room, ranked: result.ranked ?? null, casual: result.casual ?? null });
      }
      await touchRoom(admin, id);
    }

    return NextResponse.json({ room: await detail(admin, id) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'room_action_error' }, { status: 500 });
  }
}
