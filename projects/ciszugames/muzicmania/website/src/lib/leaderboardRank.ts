/**
 * Cálculo de la posición global real de un perfil.
 *
 * Replica los filtros y el orden por defecto de `/api/leaderboard`:
 * - excluye perfiles ocultos (bots, anticheat, tests) igual que el endpoint;
 * - ordena por `highest_score = max(highest_score, high_score)` descendente y,
 *   en empate, por username ascendente (comparador exacto del leaderboard).
 */

export const LEADERBOARD_BOT_USERNAMES = new Set([
  'muzicmania',
  'ciszubot',
  'ciszunetwork',
  'muzicmania_anticheat',
]);

export const LEADERBOARD_TEST_USERNAME_RE = /^(localtest|e2emx|prodmx|promo\.admin)/i;

export function toLeaderboardNumber(value: unknown): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

export interface LeaderboardRankProfile {
  id: string;
  username: string;
  role?: string | null;
  email?: string | null;
  highest_score?: unknown;
  high_score?: unknown;
  xp?: unknown;
  deleted_at?: string | null;
}

export interface GlobalRankResult {
  rank: number | null;
  total: number;
  score: number | null;
}

export function leaderboardScore(profile: LeaderboardRankProfile): number {
  return Math.max(
    toLeaderboardNumber(profile.highest_score),
    toLeaderboardNumber(profile.high_score),
  );
}

export function isLeaderboardHiddenProfile(
  profile: LeaderboardRankProfile,
  roleByUser: Map<string, string>,
  tagsByUser: Map<string, Set<string>>,
): boolean {
  if (profile.deleted_at) return true;
  const id = String(profile.id ?? '');
  const role = roleByUser.get(id) || String(profile.role ?? '').toLowerCase();
  const tags = tagsByUser.get(id) ?? new Set<string>();
  const email = String(profile.email ?? '').toLowerCase();
  const username = String(profile.username ?? '');
  const lowerUsername = username.toLowerCase();

  const isBot =
    role === 'bot' ||
    LEADERBOARD_BOT_USERNAMES.has(lowerUsername) ||
    email.startsWith('bot+') ||
    tags.has('bot');
  const isAnticheat =
    lowerUsername === 'muzicmania_anticheat' ||
    email.includes('anticheat') ||
    tags.has('anticheat');
  const isTest =
    tags.has('test') ||
    email.endsWith('@example.com') ||
    LEADERBOARD_TEST_USERNAME_RE.test(username);

  return isBot || isAnticheat || isTest;
}

export function compareLeaderboardDefault(
  a: LeaderboardRankProfile,
  b: LeaderboardRankProfile,
): number {
  const scoreDiff = leaderboardScore(b) - leaderboardScore(a);
  if (scoreDiff !== 0) return scoreDiff;
  return String(a.username ?? '').toLowerCase().localeCompare(String(b.username ?? '').toLowerCase());
}

export function computeGlobalRank(
  profiles: LeaderboardRankProfile[],
  roleByUser: Map<string, string>,
  tagsByUser: Map<string, Set<string>>,
  targetId: string,
): GlobalRankResult {
  const ranked = profiles
    .filter((profile) => !isLeaderboardHiddenProfile(profile, roleByUser, tagsByUser))
    .sort(compareLeaderboardDefault);

  const index = ranked.findIndex((profile) => profile.id === targetId);
  if (index === -1) {
    return { rank: null, total: ranked.length, score: null };
  }

  return {
    rank: index + 1,
    total: ranked.length,
    score: leaderboardScore(ranked[index]),
  };
}
