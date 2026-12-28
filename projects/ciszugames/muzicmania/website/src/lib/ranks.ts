import { MUZIC_RANKS } from './muzicTerms';

export interface AccountRank {
  key: string;
  name: string;
  minLevel: number;
  color: string;
  border: string;
  glow: string;
}

/** Paletas por decena: de la voz (cálida) al piano (ámbar). */
const PALETTES = [
  { color: 'text-rose-200', border: 'border-rose-400/40', glow: 'shadow-rose-400/10' },
  { color: 'text-orange-200', border: 'border-orange-400/40', glow: 'shadow-orange-400/10' },
  { color: 'text-amber-200', border: 'border-amber-400/40', glow: 'shadow-amber-400/10' },
  { color: 'text-lime-200', border: 'border-lime-400/40', glow: 'shadow-lime-400/10' },
  { color: 'text-emerald-200', border: 'border-emerald-400/40', glow: 'shadow-emerald-400/10' },
  { color: 'text-cyan-200', border: 'border-cyan-400/40', glow: 'shadow-cyan-400/10' },
  { color: 'text-sky-200', border: 'border-sky-400/40', glow: 'shadow-sky-400/10' },
  { color: 'text-indigo-200', border: 'border-indigo-400/40', glow: 'shadow-indigo-400/10' },
  { color: 'text-fuchsia-200', border: 'border-fuchsia-400/40', glow: 'shadow-fuchsia-400/10' },
  { color: 'text-yellow-100', border: 'border-yellow-300/50', glow: 'shadow-yellow-300/20' },
];

/** Rangos 1-100: instrumentos y voces; el 100 es Piano. */
export const ACCOUNT_RANKS: AccountRank[] = MUZIC_RANKS.map((name, index) => {
  const minLevel = index + 1;
  const palette = PALETTES[Math.min(PALETTES.length - 1, Math.floor(index / 10))];
  return { key: `rank-${minLevel}`, name, minLevel, ...palette };
});

export function rankForLevel(level: number | null | undefined): AccountRank {
  const value = Math.max(1, Number(level ?? 1));
  let current = ACCOUNT_RANKS[0];
  for (const rank of ACCOUNT_RANKS) {
    if (value >= rank.minLevel) current = rank;
  }
  return current;
}

export function nextRankForLevel(level: number | null | undefined): AccountRank | null {
  const value = Math.max(1, Number(level ?? 1));
  return ACCOUNT_RANKS.find((rank) => rank.minLevel > value) ?? null;
}

export function levelProgress(level: number | null | undefined, xp: number | null | undefined) {
  const current = Math.max(1, Number(level ?? 1));
  const next = nextRankForLevel(current);
  const nextLevel = next?.minLevel ?? current;
  const span = Math.max(1, nextLevel - current);
  const progress = Number(xp ?? 0) % 100;
  return {
    percent: next ? Math.min(100, Math.max(0, progress)) : 100,
    next,
    span,
  };
}
