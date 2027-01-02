export type RankedDivisionId =
  | 'tierra'
  | 'madera'
  | 'piedra'
  | 'bronce'
  | 'hierro'
  | 'oro'
  | 'diamante'
  | 'platino'
  | 'muzicmaniatico';

export type RankedStyle = 'pvp' | 'team' | 'ffa';

export interface RankedDivisionDef {
  id: RankedDivisionId;
  label: string;
  minPoints: number;
  icon: string;
  color: string;
  color2: string;
  rewardXp: number;
  rewardBeatz: number;
}

export interface RankedTierState {
  tier: 1 | 2 | 3;
  label: string;
  roman: 'I' | 'II' | 'III';
}

/** Divisiones de menor a mayor. El piso de división es `minPoints`. */
export const RANKED_DIVISIONS: RankedDivisionDef[] = [
  { id: 'tierra', label: 'Tierra', minPoints: 0, icon: 'globe', color: '#b08968', color2: '#6b4f3a', rewardXp: 0, rewardBeatz: 0 },
  { id: 'madera', label: 'Madera', minPoints: 100, icon: 'flag', color: '#d97706', color2: '#7c4a16', rewardXp: 700, rewardBeatz: 15 },
  { id: 'piedra', label: 'Piedra', minPoints: 200, icon: 'shield', color: '#a8b3c4', color2: '#4b5563', rewardXp: 1000, rewardBeatz: 25 },
  { id: 'bronce', label: 'Bronce', minPoints: 400, icon: 'medal', color: '#cd7f32', color2: '#8a4b1f', rewardXp: 1400, rewardBeatz: 40 },
  { id: 'hierro', label: 'Hierro', minPoints: 700, icon: 'target', color: '#7c8fa6', color2: '#334155', rewardXp: 1800, rewardBeatz: 60 },
  { id: 'oro', label: 'Oro', minPoints: 1100, icon: 'trophy', color: '#facc15', color2: '#b45309', rewardXp: 2400, rewardBeatz: 85 },
  { id: 'diamante', label: 'Diamante', minPoints: 1600, icon: 'star', color: '#38bdf8', color2: '#1d4ed8', rewardXp: 3200, rewardBeatz: 120 },
  { id: 'platino', label: 'Platino', minPoints: 2200, icon: 'sparkles', color: '#67e8f9', color2: '#0f766e', rewardXp: 4200, rewardBeatz: 160 },
  { id: 'muzicmaniatico', label: 'Muzicmaniático', minPoints: 3000, icon: 'crown', color: '#f472b6', color2: '#7e22ce', rewardXp: 5000, rewardBeatz: 220 },
];

export const RANKED_TIER_XP = 400;
export const RANKED_PASS_XP_REQUIREMENT = 10000;
export const RANKED_TIER_LABELS: Record<1 | 2 | 3, string> = { 1: 'I', 2: 'II', 3: 'III' };

export interface RankedFormatDef {
  id: string;
  label: string;
  players: number;
  teams: number[][];
  style: RankedStyle;
  icon: string;
  hint: string;
}

/** Todos los formatos tienen menos de 5 jugadores. */
export const RANKED_FORMATS: RankedFormatDef[] = [
  { id: '1v1', label: '1 VS 1', players: 2, teams: [[0], [1]], style: 'pvp', icon: 'target', hint: 'Duelo directo PVP' },
  { id: '1v2', label: '1 VS 2', players: 3, teams: [[0], [1, 2]], style: 'pvp', icon: 'swords', hint: 'Uno contra dos' },
  { id: '1v3', label: '1 VS 3', players: 4, teams: [[0], [1, 2, 3]], style: 'pvp', icon: 'flame', hint: 'Reto asimétrico' },
  { id: '2v2', label: '2 VS 2', players: 4, teams: [[0, 1], [2, 3]], style: 'team', icon: 'users', hint: 'Dos parejas' },
  { id: '1v2v1', label: '1 VS 2 VS 1', players: 4, teams: [[0], [1, 2], [3]], style: 'team', icon: 'gamepad', hint: 'Tres bandos' },
  { id: 'ffa3', label: 'FFA 3', players: 3, teams: [[0], [1], [2]], style: 'ffa', icon: 'star', hint: 'Todos contra todos' },
  { id: 'ffa4', label: '1 VS 1 VS 1 VS 1', players: 4, teams: [[0], [1], [2], [3]], style: 'ffa', icon: 'trophy', hint: 'FFA de cuatro' },
];

const LEGACY_FORMATS: Record<string, string> = {
  duo: '2v2',
  trio: 'ffa3',
  '1v1v1v1': 'ffa4',
  '1v1v1': 'ffa3',
};

export function normalizeFormatId(raw: string | null | undefined): string {
  const value = String(raw ?? '1v1').trim();
  if (LEGACY_FORMATS[value]) return LEGACY_FORMATS[value];
  return RANKED_FORMATS.some((format) => format.id === value) ? value : '1v1';
}

export function formatForMode(mode: string | null | undefined): RankedFormatDef {
  const id = normalizeFormatId(mode);
  return RANKED_FORMATS.find((format) => format.id === id) ?? RANKED_FORMATS[0];
}

export function styleForMode(mode: string | null | undefined): RankedStyle {
  return formatForMode(mode).style;
}

export function teamForSlot(mode: string | null | undefined, slot: number): number {
  const format = formatForMode(mode);
  const index = format.teams.findIndex((team) => team.includes(slot));
  if (index >= 0) return index;
  return Math.max(0, Math.min(format.teams.length - 1, slot % format.teams.length));
}

export function slotsForTeam(mode: string | null | undefined, team: number): number[] {
  const format = formatForMode(mode);
  return format.teams[team] ?? [];
}

export function rankedSeasonKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const quarter = Math.floor(date.getUTCMonth() / 3) + 1;
  return `ranked-${year}-Q${quarter}`;
}

export interface RankedPointsState {
  division: RankedDivisionDef;
  divisionIndex: number;
  tier: 1 | 2 | 3;
  tierLabel: string;
  tierRoman: 'I' | 'II' | 'III';
  points: number;
  floor: number;
  nextTierAt: number;
  nextDivisionAt: number | null;
  progress: number;
}

export function divisionByIndex(index: number): RankedDivisionDef {
  return RANKED_DIVISIONS[Math.max(0, Math.min(RANKED_DIVISIONS.length - 1, index))];
}

export function stateFromPoints(rawPoints: number): RankedPointsState {
  const points = Math.max(0, Math.floor(Number(rawPoints) || 0));
  let index = 0;
  for (let i = RANKED_DIVISIONS.length - 1; i >= 0; i -= 1) {
    if (points >= RANKED_DIVISIONS[i].minPoints) { index = i; break; }
  }
  const division = RANKED_DIVISIONS[index];
  const nextDivision = RANKED_DIVISIONS[index + 1] ?? null;
  const divisionEndExclusive = nextDivision ? nextDivision.minPoints : division.minPoints + 1000;
  const span = Math.max(1, divisionEndExclusive - division.minPoints);
  const tierSize = span / 3;
  const offset = Math.max(0, points - division.minPoints);
  const tier = Math.max(1, Math.min(3, Math.floor(offset / tierSize) + 1)) as 1 | 2 | 3;
  const tierStart = division.minPoints + Math.floor((tier - 1) * tierSize);
  const nextTierAt = tier < 3
    ? division.minPoints + Math.floor(tier * tierSize)
    : divisionEndExclusive;
  return {
    division,
    divisionIndex: index,
    tier,
    tierLabel: `${division.label} ${RANKED_TIER_LABELS[tier]}`,
    tierRoman: RANKED_TIER_LABELS[tier] as 'I' | 'II' | 'III',
    points,
    floor: division.minPoints,
    nextTierAt: tier < 3 ? nextTierAt : (nextDivision ? nextDivision.minPoints : division.minPoints + 1000),
    nextDivisionAt: nextDivision ? nextDivision.minPoints : null,
    progress: Math.max(0, Math.min(100, Math.round(((points - tierStart) / Math.max(1, (tier < 3 ? nextTierAt : divisionEndExclusive) - tierStart)) * 100))),
  };
}

export function divisionMeta(id: string | null | undefined): RankedDivisionDef {
  return RANKED_DIVISIONS.find((division) => division.id === id) ?? RANKED_DIVISIONS[0];
}

export interface RankedProfileRow {
  user_id: string;
  season_key: string;
  mode_key: string;
  points: number;
  division: string;
  tier: number;
  peak_points: number;
  matches: number;
  wins: number;
  losses: number;
  updated_at?: string;
}

export function isUnrankedProfile(row: Pick<RankedProfileRow, 'matches'> | null | undefined): boolean {
  return !row || Number(row.matches ?? 0) <= 0;
}

export function rankedWinGain(divisionIndex: number, tier: number, style: RankedStyle, teamSize: number): number {
  const base = 22 + divisionIndex * 3 + (tier - 1) * 2;
  if (style === 'team' && teamSize > 1) return Math.max(1, Math.round(base / teamSize));
  return base;
}

export function rankedLossPenalty(divisionIndex: number, tier: number, style: RankedStyle, teamSize: number): number {
  const base = 12 + divisionIndex * 2 + (tier - 1) * 2;
  if (style === 'team' && teamSize > 1) return Math.max(1, Math.round((base * 2) / teamSize));
  return Math.max(1, Math.round(base * 0.85));
}

export interface RankedDeltaInput {
  points: number;
  matches: number;
  won: boolean;
  style: RankedStyle;
  teamSize?: number;
  isPlacement?: boolean;
}

export interface RankedRewardResult {
  before: RankedPointsState;
  after: RankedPointsState;
  delta: number;
  xp: number;
  beatz: number;
  promotedTier: boolean;
  promotedDivision: boolean;
  placement: boolean;
  tierRewards: Array<{ division: string; tier: 1 | 2 | 3; xp: number }>;
  divisionRewards: Array<{ division: string; xp: number; beatz: number }>;
}

function rewardsBetween(beforePoints: number, afterPoints: number, isPlacement: boolean): Pick<RankedRewardResult, 'xp' | 'beatz' | 'promotedTier' | 'promotedDivision' | 'tierRewards' | 'divisionRewards'> {
  const before = stateFromPoints(beforePoints);
  const after = stateFromPoints(afterPoints);
  const tierStepBefore = before.divisionIndex * 3 + before.tier;
  const tierStepAfter = after.divisionIndex * 3 + after.tier;
  const tierRewards: Array<{ division: string; tier: 1 | 2 | 3; xp: number }> = [];
  const divisionRewards: Array<{ division: string; xp: number; beatz: number }> = [];
  if (tierStepAfter > tierStepBefore) {
    for (let step = tierStepBefore + 1; step <= tierStepAfter; step += 1) {
      const tierNum = ((step - 1) % 3) + 1;
      const divisionIdx = Math.floor((step - 1) / 3);
      const meta = divisionByIndex(divisionIdx);
      tierRewards.push({ division: meta.id, tier: tierNum as 1 | 2 | 3, xp: RANKED_TIER_XP });
      if (tierNum === 1 && divisionIdx > 0) {
        divisionRewards.push({ division: meta.id, xp: meta.rewardXp, beatz: meta.rewardBeatz });
      }
    }
  }
  const xp = tierRewards.reduce((sum, item) => sum + item.xp, 0) + divisionRewards.reduce((sum, item) => sum + item.xp, 0);
  const beatz = divisionRewards.reduce((sum, item) => sum + item.beatz, 0);
  return {
    xp,
    beatz,
    promotedTier: tierStepAfter > tierStepBefore,
    promotedDivision: after.divisionIndex > before.divisionIndex,
    tierRewards,
    divisionRewards,
  };
}

export function applyRankedDelta(input: RankedDeltaInput): RankedRewardResult {
  const before = stateFromPoints(input.points);
  const placement = input.isPlacement || Number(input.matches || 0) <= 0;
  let nextPoints = before.points;
  if (input.won) {
    const gain = rankedWinGain(before.divisionIndex, before.tier, input.style, input.teamSize ?? 1);
    nextPoints = placement && before.points === 0 ? Math.max(gain, 30) : before.points + gain;
  } else if (placement) {
    nextPoints = Math.max(before.floor, before.points + 8);
  } else {
    const loss = rankedLossPenalty(before.divisionIndex, before.tier, input.style, input.teamSize ?? 1);
    nextPoints = Math.max(before.floor, before.points - loss);
  }
  nextPoints = Math.max(0, Math.round(nextPoints));
  const after = stateFromPoints(nextPoints);
  const reward = rewardsBetween(before.points, nextPoints, placement);
  let xp = reward.xp;
  if (after.division.id === 'muzicmaniatico' && before.division.id !== 'muzicmaniatico') {
    // Muzicmaniático garantiza al menos la mitad del pase de temporada.
    xp = Math.max(xp, Math.ceil(RANKED_PASS_XP_REQUIREMENT / 2));
  }
  return {
    before,
    after,
    delta: nextPoints - before.points,
    xp,
    beatz: reward.beatz,
    promotedTier: reward.promotedTier,
    promotedDivision: reward.promotedDivision,
    placement,
    tierRewards: reward.tierRewards,
    divisionRewards: reward.divisionRewards,
  };
}

export interface RankedAggregate {
  modeKey: string;
  format: RankedFormatDef;
  state: RankedPointsState;
  peakPoints: number;
  matches: number;
  wins: number;
  losses: number;
  unranked: boolean;
}

export function buildRankedAggregates(rows: RankedProfileRow[]): {
  byMode: Record<string, RankedAggregate>;
  byStyle: Record<RankedStyle, { points: number; matches: number; wins: number; losses: number }>;
  global: { points: number; matches: number; wins: number; losses: number; state: RankedPointsState };
} {
  const byMode: Record<string, RankedAggregate> = {};
  const byStyle: Record<RankedStyle, { points: number; matches: number; wins: number; losses: number }> = {
    pvp: { points: 0, matches: 0, wins: 0, losses: 0 },
    team: { points: 0, matches: 0, wins: 0, losses: 0 },
    ffa: { points: 0, matches: 0, wins: 0, losses: 0 },
  };
  const total = { points: 0, matches: 0, wins: 0, losses: 0 };
  for (const row of rows) {
    const format = formatForMode(row.mode_key);
    const normalizedKey = format.id;
    const state = stateFromPoints(row.points);
    byMode[normalizedKey] = {
      modeKey: normalizedKey,
      format,
      state,
      peakPoints: Math.max(Number(row.peak_points ?? 0), Number(row.points ?? 0)),
      matches: Number(row.matches ?? 0),
      wins: Number(row.wins ?? 0),
      losses: Number(row.losses ?? 0),
      unranked: isUnrankedProfile(row),
    };
    const style = format.style;
    byStyle[style].points += Number(row.points ?? 0);
    byStyle[style].matches += Number(row.matches ?? 0);
    byStyle[style].wins += Number(row.wins ?? 0);
    byStyle[style].losses += Number(row.losses ?? 0);
    total.points += Number(row.points ?? 0);
    total.matches += Number(row.matches ?? 0);
    total.wins += Number(row.wins ?? 0);
    total.losses += Number(row.losses ?? 0);
  }
  if (total.matches > 0) total.points = Math.round(total.points / Math.max(1, Object.keys(byMode).length));
  return {
    byMode,
    byStyle,
    global: { ...total, state: stateFromPoints(total.points) },
  };
}
