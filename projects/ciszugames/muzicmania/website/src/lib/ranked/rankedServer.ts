import 'server-only';
import { getSeasonForDate, seasonLevelForXp } from '@/lib/seasons';
import {
  applyRankedDelta,
  formatForMode,
  isUnrankedProfile,
  rankedSeasonKey,
  stateFromPoints,
  type RankedPointsState,
  type RankedProfileRow,
  type RankedStyle,
  type RankedRewardResult,
} from './rankedSystem';

type Admin = any;

export interface RankedMatchUserResult {
  user_id: string;
  won: boolean;
  delta: number;
  pointsBefore: number;
  pointsAfter: number;
  divisionBefore: string;
  divisionAfter: string;
  tierBefore: number;
  tierAfter: number;
  xp: number;
  beatz: number;
  promotedTier: boolean;
  promotedDivision: boolean;
  placement: boolean;
  compensated?: boolean;
  sanctioned?: boolean;
  unrankedBefore: boolean;
}

export interface RankedMatchPayload {
  matchId: string | null;
  seasonKey: string;
  modeKey: string;
  style: RankedStyle;
  tie: boolean;
  flagged: boolean;
  createdAt: string;
  byUser: Record<string, RankedMatchUserResult>;
  sanction?: { user_id: string; strikes: number; banned_until: string | null; permanently_banned: boolean; message: string } | null;
}

export function seasonKeyNow(): string {
  try {
    return getSeasonForDate().seasonKey;
  } catch {
    return rankedSeasonKey();
  }
}

export async function fetchRankedProfiles(admin: Admin, userId: string, seasonKey: string): Promise<RankedProfileRow[]> {
  const { data } = await admin.schema('muzicmania')
    .from('ranked_profiles')
    .select('user_id,season_key,mode_key,points,division,tier,peak_points,matches,wins,losses,updated_at')
    .eq('user_id', userId)
    .eq('season_key', seasonKey)
    .limit(40);
  return (Array.isArray(data) ? data : []) as RankedProfileRow[];
}

export async function checkRankedSanction(admin: Admin, userId: string): Promise<{ blocked: boolean; bannedUntil: string | null; permanent: boolean; reason: string; strikes: number }> {
  try {
    const { data } = await admin.schema('muzicmania')
      .from('ranked_sanctions')
      .select('strikes,banned_until,permanently_banned,reason')
      .eq('user_id', userId)
      .maybeSingle();
    if (!data) return { blocked: false, bannedUntil: null, permanent: false, reason: '', strikes: 0 };
    const permanent = data.permanently_banned === true;
    const bannedUntil = data.banned_until ? String(data.banned_until) : null;
    const active = permanent || (bannedUntil ? Date.parse(bannedUntil) > Date.now() : false);
    return { blocked: active, bannedUntil, permanent, reason: String(data.reason ?? ''), strikes: Number(data.strikes ?? 0) };
  } catch {
    return { blocked: false, bannedUntil: null, permanent: false, reason: '', strikes: 0 };
  }
}

async function upsertProfile(admin: Admin, userId: string, seasonKey: string, modeKey: string, patch: {
  points: number;
  peak_points: number;
  matches: number;
  wins: number;
  losses: number;
  division: string;
  tier: number;
}) {
  await admin.schema('muzicmania').from('ranked_profiles').upsert({
    user_id: userId,
    season_key: seasonKey,
    mode_key: modeKey,
    ...patch,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,season_key,mode_key' });
}

async function getProfile(admin: Admin, userId: string, seasonKey: string, modeKey: string): Promise<RankedProfileRow> {
  const { data } = await admin.schema('muzicmania')
    .from('ranked_profiles')
    .select('user_id,season_key,mode_key,points,division,tier,peak_points,matches,wins,losses,updated_at')
    .eq('user_id', userId)
    .eq('season_key', seasonKey)
    .eq('mode_key', modeKey)
    .maybeSingle();
  return (data as RankedProfileRow | null) ?? {
    user_id: userId, season_key: seasonKey, mode_key: modeKey, points: 0, division: 'tierra', tier: 1,
    peak_points: 0, matches: 0, wins: 0, losses: 0,
  };
}

async function awardSeasonXp(admin: Admin, userId: string, seasonKey: string, amount: number): Promise<void> {
  if (amount <= 0) return;
  try {
    const { data } = await admin.schema('muzicmania').from('season_progress')
      .select('xp,level').eq('user_id', userId).eq('season_key', seasonKey).maybeSingle();
    const nextXp = Math.max(0, Number(data?.xp ?? 0) + amount);
    const level = seasonLevelForXp(nextXp);
    await admin.schema('muzicmania').from('season_progress').upsert({
      user_id: userId,
      season_key: seasonKey,
      xp: nextXp,
      level,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,season_key' });
  } catch { /* las recompensas no deben tumbar la partida */ }
}

async function awardBeatz(admin: Admin, userId: string, amount: number, referenceId: string): Promise<void> {
  if (amount <= 0) return;
  try {
    await admin.schema('muzicmania').rpc('wallet_apply', {
      p_user_id: userId,
      p_delta: Math.round(amount),
      p_reason: 'Recompensa ranked',
      p_reference_type: 'ranked_reward',
      p_reference_id: null,
      p_idempotency_key: `ranked:${referenceId}:${userId}`,
      p_metadata: { source: 'ranked' },
    });
  } catch { /* best-effort */ }
}

function stateToResult(userId: string, won: boolean, reward: RankedRewardResult, unrankedBefore: boolean): RankedMatchUserResult {
  return {
    user_id: userId,
    won,
    delta: reward.delta,
    pointsBefore: reward.before.points,
    pointsAfter: reward.after.points,
    divisionBefore: reward.before.division.id,
    divisionAfter: reward.after.division.id,
    tierBefore: reward.before.tier,
    tierAfter: reward.after.tier,
    xp: reward.xp,
    beatz: reward.beatz,
    promotedTier: reward.promotedTier,
    promotedDivision: reward.promotedDivision,
    placement: reward.placement,
    unrankedBefore,
  };
}

async function setDefaultEmblem(admin: Admin, userId: string, modeKey: string, after: RankedPointsState): Promise<void> {
  try {
    const { data } = await admin.schema('muzicmania').from('profiles')
      .select('ranked_emblem_mode').eq('id', userId).maybeSingle();
    if (data && !data.ranked_emblem_mode) {
      await admin.schema('muzicmania').from('profiles').update({
        ranked_emblem_mode: modeKey,
        ranked_emblem_division: after.division.id,
        ranked_emblem_tier: after.tier,
      }).eq('id', userId);
    }
  } catch { /* noop */ }
}

async function resolveExpectedDuration(admin: Admin, room: Record<string, any>): Promise<number> {
  if (room.level_id) {
    try {
      const { data } = await admin.schema('muzicmania').from('custom_levels')
        .select('duration_sec').eq('id', room.level_id).maybeSingle();
      const value = Number(data?.duration_sec ?? 0);
      if (value > 0) return value;
    } catch { /* fallback */ }
  }
  const trackId = String(room.track_id ?? '');
  try {
    const mod = await import('@/data/tracks');
    const track = mod.TRACKS_DATA.find((item: { id: string; duration_sec?: number }) => item.id === trackId);
    if (track && Number(track.duration_sec) > 0) return Number(track.duration_sec);
  } catch { /* fallback */ }
  return 180;
}

interface ApplyInput {
  room: Record<string, any>;
  players: Array<Record<string, any>>;
  expectedDurationSec?: number;
  elapsedSec?: number;
  forceTie?: boolean;
}

export async function applyRankedMatch(admin: Admin, input: ApplyInput): Promise<RankedMatchPayload | null> {
  const { room, players } = input;
  if (!room?.ranked) return null;
  if (!players || players.length < 2) return null;
  const seasonKey = seasonKeyNow();
  const format = formatForMode(room.mode);
  const modeKey = format.id;
  const style = format.style;
  const createdAt = new Date().toISOString();
  const byUser: Record<string, RankedMatchUserResult> = {};
  const loserIds = new Set<string>();

  // Resolver ganador de forma determinista usando team del jugador.
  const resolved = players.map((player, index) => ({
    user_id: player.user_id,
    score: Math.max(0, Number(player.score ?? 0)),
    team: resolveTeam(format, player, index),
  }));
  const scoresByTeam = new Map<number, number>();
  const membersByTeam = new Map<number, string[]>();
  for (const entry of resolved) {
    scoresByTeam.set(entry.team, (scoresByTeam.get(entry.team) ?? 0) + entry.score);
    const list = membersByTeam.get(entry.team) ?? [];
    list.push(entry.user_id);
    membersByTeam.set(entry.team, list);
  }
  const rankedTeams = Array.from(scoresByTeam.entries()).sort((a, b) => b[1] - a[1]);
  let tie = Boolean(input.forceTie);
  if (!tie && rankedTeams.length >= 2) {
    if (rankedTeams[0][1] === rankedTeams[1][1]) tie = true;
  } else if (rankedTeams.length < 2) {
    tie = true;
  }

  let winners: string[] = [];
  if (!tie) {
    if (style === 'ffa') {
      const sortedPlayers = [...resolved].sort((a, b) => b.score - a.score);
      if (sortedPlayers[0].score === sortedPlayers[1]?.score) tie = true;
      else winners = [sortedPlayers[0].user_id];
    } else {
      winners = membersByTeam.get(rankedTeams[0][0]) ?? [];
    }
  }
  const winnerSet = new Set(winners);
  for (const entry of resolved) if (!winnerSet.has(entry.user_id)) loserIds.add(entry.user_id);

  // Anti-cheat: mismo usuario ganando repetidamente a ambos en menos de la mitad de duración.
  let flagged = false;
  let sanction: RankedMatchPayload['sanction'] = null;
  if (!tie && style === 'ffa' && winners.length === 1 && loserIds.size >= 2) {
    const elapsed = input.elapsedSec ?? (room.started_at ? Math.max(0, (Date.now() - Date.parse(room.started_at)) / 1000) : expectedDuration(room, input.expectedDurationSec));
    const expected = input.expectedDurationSec && input.expectedDurationSec > 0 ? input.expectedDurationSec : await resolveExpectedDuration(admin, room);
    if (elapsed < expected * 0.5) {
      try {
        const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
        const { data: previous } = await admin.schema('muzicmania').from('ranked_matches')
          .select('id,created_at,loser_user_ids,winner_user_id')
          .eq('winner_user_id', winners[0])
          .gte('created_at', since)
          .order('created_at', { ascending: false })
          .limit(12);
        const victims = new Set(loserIds);
        const repeats = ((previous ?? []) as Array<Record<string, unknown>>).filter((row) => {
          const loss = Array.isArray(row.loser_user_ids) ? (row.loser_user_ids as string[]) : [];
          return loss.filter((id) => victims.has(id)).length >= 2;
        });
        if (repeats.length >= 1) flagged = true;
      } catch { flagged = false; }
    }
  }

  if (flagged && winners.length === 1) {
    const cheater = winners[0];
    let matchId: string | null = null;
    try {
      const { data: inserted } = await admin.schema('muzicmania').from('ranked_matches').insert({
        room_id: room.id ?? null,
        season_key: seasonKey,
        mode_key: modeKey,
        style,
        winner_user_id: cheater,
        loser_user_ids: Array.from(loserIds),
        points_delta: { flagged: true, byUser: {} },
      }).select('id').maybeSingle();
      matchId = inserted?.id ? String(inserted.id) : null;
    } catch { /* noop */ }

    // Sanción escalable: 1h → 24h → ban permanente.
    try {
      const { data: existingSanction } = await admin.schema('muzicmania').from('ranked_sanctions')
        .select('strikes,permanently_banned').eq('user_id', cheater).maybeSingle();
      const strikes = Number(existingSanction?.strikes ?? 0) + 1;
      const permanent = strikes >= 3 || existingSanction?.permanently_banned === true;
      const bannedUntil = permanent ? null : new Date(Date.now() + (strikes === 1 ? 60 * 60_000 : 24 * 60 * 60_000)).toISOString();
      const reason = 'Anti-cheat ranked: victorias repetidas anómalas contra los mismos rivales en menos de la mitad de la duración.';
      await admin.schema('muzicmania').from('ranked_sanctions').upsert({
        user_id: cheater,
        strikes,
        banned_until: bannedUntil,
        permanently_banned: permanent,
        reason,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });
      sanction = { user_id: cheater, strikes, banned_until: bannedUntil, permanently_banned: permanent, message: reason };
    } catch { /* noop */ }

    // Remover progreso reciente del tramposo en este modo.
    try {
      const cheaterProfile = await getProfile(admin, cheater, seasonKey, modeKey);
      const beforeState = stateFromPoints(Number(cheaterProfile.points ?? 0));
      const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
      const { data: recentRows } = await admin.schema('muzicmania').from('ranked_matches')
        .select('points_delta').eq('winner_user_id', cheater).gte('created_at', since).limit(30);
      let recentGain = 0;
      for (const row of (recentRows ?? []) as Array<Record<string, unknown>>) {
        const delta = row.points_delta as Record<string, any> | null;
        const mine = delta?.byUser?.[cheater];
        if (mine && Number(mine.delta) > 0) recentGain += Number(mine.delta);
      }
      const removed = Math.min(Math.max(0, recentGain), Math.max(0, Number(cheaterProfile.points ?? 0) - beforeState.floor));
      const nextPoints = Math.max(0, Number(cheaterProfile.points ?? 0) - removed);
      const afterState = stateFromPoints(nextPoints);
      try { await admin.schema('muzicmania').rpc('refresh_user_badges', { p_user: cheater }); } catch { /* noop */ }
      await upsertProfile(admin, cheater, seasonKey, modeKey, {
        points: afterState.points,
        peak_points: Math.max(Number(cheaterProfile.peak_points ?? 0), afterState.points),
        matches: Number(cheaterProfile.matches ?? 0),
        wins: Number(cheaterProfile.wins ?? 0),
        losses: Number(cheaterProfile.losses ?? 0),
        division: afterState.division.id,
        tier: afterState.tier,
      });
      byUser[cheater] = {
        user_id: cheater,
        won: false,
        delta: -removed,
        pointsBefore: Number(cheaterProfile.points ?? 0),
        pointsAfter: nextPoints,
        divisionBefore: beforeState.division.id,
        divisionAfter: afterState.division.id,
        tierBefore: beforeState.tier,
        tierAfter: afterState.tier,
        xp: 0,
        beatz: 0,
        promotedTier: false,
        promotedDivision: false,
        placement: false,
        unrankedBefore: false,
        sanctioned: true,
      };
    } catch { /* noop */ }

    // Compensar víctimas actuales como si hubieran ganado.
    for (const victim of loserIds) {
      try {
        const profile = await getProfile(admin, victim, seasonKey, modeKey);
        const beforeUnranked = isUnrankedProfile(profile);
        const reward = applyRankedDelta({ points: Number(profile.points ?? 0), matches: Number(profile.matches ?? 0), won: true, style: 'ffa', teamSize: 1 });
        await upsertProfile(admin, victim, seasonKey, modeKey, {
          points: reward.after.points,
          peak_points: Math.max(Number(profile.peak_points ?? 0), reward.after.points),
          matches: Number(profile.matches ?? 0) + 1,
          wins: Number(profile.wins ?? 0) + 1,
          losses: Number(profile.losses ?? 0),
          division: reward.after.division.id,
          tier: reward.after.tier,
        });
        if (reward.xp > 0 || reward.beatz > 0) {
          await awardSeasonXp(admin, victim, seasonKey, reward.xp);
          await awardBeatz(admin, victim, reward.beatz, matchId ?? `comp:${victim}:${Date.now()}`);
        }
        try { await admin.schema('muzicmania').rpc('refresh_user_badges', { p_user: victim }); } catch { /* noop */ }
        const result = stateToResult(victim, true, reward, beforeUnranked);
        result.compensated = true;
        byUser[victim] = result;
      } catch { /* noop */ }
    }

    // Compensar víctimas de partidas recientes del tramposo (sin duplicar).
    try {
      const since = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
      const { data: recentMatches } = await admin.schema('muzicmania').from('ranked_matches')
        .select('id,mode_key,loser_user_ids,created_at').eq('winner_user_id', cheater).neq('id', matchId ?? '00000000-0000-0000-0000-000000000000').gte('created_at', since).limit(15);
      for (const oldMatch of (recentMatches ?? []) as Array<Record<string, unknown>>) {
        const oldId = String(oldMatch.id);
        const oldMode = formatForMode(String(oldMatch.mode_key ?? modeKey));
        const oldLosers = Array.isArray(oldMatch.loser_user_ids) ? oldMatch.loser_user_ids as string[] : [];
        for (const victim of oldLosers) {
          if (!victim || victim === cheater) continue;
          const { data: existingComp } = await admin.schema('muzicmania').from('ranked_compensations')
            .select('match_id').eq('match_id', oldId).eq('user_id', victim).maybeSingle();
          if (existingComp) continue;
          const profile = await getProfile(admin, victim, seasonKey, oldMode.id);
          const reward = applyRankedDelta({ points: Number(profile.points ?? 0), matches: Number(profile.matches ?? 0), won: true, style: oldMode.style, teamSize: 1 });
          await upsertProfile(admin, victim, seasonKey, oldMode.id, {
            points: reward.after.points,
            peak_points: Math.max(Number(profile.peak_points ?? 0), reward.after.points),
            matches: Number(profile.matches ?? 0) + 1,
            wins: Number(profile.wins ?? 0) + 1,
            losses: Number(profile.losses ?? 0),
            division: reward.after.division.id,
            tier: reward.after.tier,
          });
          await admin.schema('muzicmania').from('ranked_compensations').upsert({
            match_id: oldId, user_id: victim, points: reward.delta,
          }, { onConflict: 'match_id,user_id' });
        }
      }
    } catch { /* noop */ }

    if (matchId) {
      await admin.schema('muzicmania').from('ranked_matches').update({
        points_delta: { flagged: true, byUser },
      }).eq('id', matchId);
    }
    return {
      matchId,
      seasonKey,
      modeKey,
      style,
      tie: false,
      flagged: true,
      createdAt,
      byUser,
      sanction,
    };
  }

  if (tie) {
    for (const entry of resolved) {
      const profile = await getProfile(admin, entry.user_id, seasonKey, modeKey);
      const state = stateFromPoints(Number(profile.points ?? 0));
      byUser[entry.user_id] = {
        user_id: entry.user_id,
        won: false,
        delta: 0,
        pointsBefore: Number(profile.points ?? 0),
        pointsAfter: Number(profile.points ?? 0),
        divisionBefore: state.division.id,
        divisionAfter: state.division.id,
        tierBefore: state.tier,
        tierAfter: state.tier,
        xp: 0,
        beatz: 0,
        promotedTier: false,
        promotedDivision: false,
        placement: false,
        unrankedBefore: isUnrankedProfile(profile),
      };
    }
    let matchId: string | null = null;
    try {
      const { data: inserted } = await admin.schema('muzicmania').from('ranked_matches').insert({
        room_id: room.id ?? null,
        season_key: seasonKey,
        mode_key: modeKey,
        style,
        winner_user_id: null,
        loser_user_ids: [],
        points_delta: { tie: true, byUser },
      }).select('id').maybeSingle();
      matchId = inserted?.id ? String(inserted.id) : null;
    } catch { /* noop */ }
    return { matchId, seasonKey, modeKey, style, tie: true, flagged: false, createdAt, byUser };
  }

  // Resultado normal.
  const referenceId = `${room.id ?? 'room'}:${Date.now()}`;
  for (const entry of resolved) {
    const teamMembers = membersByTeam.get(entry.team)?.length ?? 1;
    const won = winnerSet.has(entry.user_id);
    const profile = await getProfile(admin, entry.user_id, seasonKey, modeKey);
    const beforeUnranked = isUnrankedProfile(profile);
    const reward = applyRankedDelta({
      points: Number(profile.points ?? 0),
      matches: Number(profile.matches ?? 0),
      won,
      style,
      teamSize: teamMembers,
    });
    await upsertProfile(admin, entry.user_id, seasonKey, modeKey, {
      points: reward.after.points,
      peak_points: Math.max(Number(profile.peak_points ?? 0), reward.after.points),
      matches: Number(profile.matches ?? 0) + 1,
      wins: Number(profile.wins ?? 0) + (won ? 1 : 0),
      losses: Number(profile.losses ?? 0) + (won ? 0 : 1),
      division: reward.after.division.id,
      tier: reward.after.tier,
    });
    if (reward.xp > 0) await awardSeasonXp(admin, entry.user_id, seasonKey, reward.xp);
    if (reward.beatz > 0) await awardBeatz(admin, entry.user_id, reward.beatz, referenceId);
    await setDefaultEmblem(admin, entry.user_id, modeKey, reward.after);
    try { await admin.schema('muzicmania').rpc('refresh_user_badges', { p_user: entry.user_id }); } catch { /* noop */ }
    byUser[entry.user_id] = stateToResult(entry.user_id, won, reward, beforeUnranked);
  }
  let matchId: string | null = null;
  try {
    const { data: inserted } = await admin.schema('muzicmania').from('ranked_matches').insert({
      room_id: room.id ?? null,
      season_key: seasonKey,
      mode_key: modeKey,
      style,
      winner_user_id: winners[0] ?? null,
      loser_user_ids: Array.from(loserIds),
      points_delta: {
        byUser,
        winnerIds: winners,
        loserIds: Array.from(loserIds),
      },
    }).select('id').maybeSingle();
    matchId = inserted?.id ? String(inserted.id) : null;
  } catch { /* noop */ }
  return { matchId, seasonKey, modeKey, style, tie: false, flagged: false, createdAt, byUser };
}

function expectedDuration(room: Record<string, any>, provided?: number): number {
  if (provided && provided > 0) return provided;
  return 180;
}

export async function applyCasualReward(admin: Admin, room: Record<string, any>, players: Array<Record<string, any>>): Promise<{ tie: boolean; winners: string[]; byUser: Record<string, { beatz: number }> }> {
  const format = formatForMode(room.mode);
  const resolved = players.map((player, index) => ({
    user_id: player.user_id,
    score: Math.max(0, Number(player.score ?? 0)),
    team: resolveTeam(format, player, index),
  }));
  const scoreByTeam = new Map<number, number>();
  const membersByTeam = new Map<number, string[]>();
  for (const entry of resolved) {
    scoreByTeam.set(entry.team, (scoreByTeam.get(entry.team) ?? 0) + entry.score);
    const list = membersByTeam.get(entry.team) ?? [];
    list.push(entry.user_id);
    membersByTeam.set(entry.team, list);
  }
  const sortedTeams = Array.from(scoreByTeam.entries()).sort((a, b) => b[1] - a[1]);
  let tie = sortedTeams.length < 2 || sortedTeams[0][1] === sortedTeams[1][1];
  let winners: string[] = [];
  if (!tie) {
    if (format.style === 'ffa') {
      const sortedPlayers = [...resolved].sort((a, b) => b.score - a.score);
      if (sortedPlayers[0].score === sortedPlayers[1]?.score) tie = true;
      else winners = [sortedPlayers[0].user_id];
    } else {
      winners = membersByTeam.get(sortedTeams[0][0]) ?? [];
    }
  }
  const byUser: Record<string, { beatz: number }> = {};
  if (!tie) {
    const reward = 10;
    for (const winner of winners) {
      await awardBeatz(admin, winner, reward, `casual:${room.id ?? 'room'}:${Date.now()}`);
      byUser[winner] = { beatz: reward };
    }
  }
  try {
    await admin.schema('muzicmania').from('ranked_matches').insert({
      room_id: room.id ?? null,
      season_key: rankedSeasonKey(),
      mode_key: format.id,
      style: format.style,
      winner_user_id: winners[0] ?? null,
      loser_user_ids: resolved.filter((entry) => !winners.includes(entry.user_id)).map((entry) => entry.user_id),
      points_delta: { casual: true, tie, winners, byUser },
    });
  } catch { /* noop */ }
  return { tie, winners, byUser };
}

function resolveTeam(format: ReturnType<typeof formatForMode>, player: Record<string, any>, index: number): number {
  const slot = Number(player.slot ?? index);
  const bySlot = format.teams.findIndex((team) => team.includes(slot));
  if (player.team !== undefined && player.team !== null) {
    const t = Number(player.team);
    if (t >= 0 && t < format.teams.length) return t;
  }
  return bySlot >= 0 ? bySlot : 0;
}
