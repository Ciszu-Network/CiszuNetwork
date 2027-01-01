import type { ChartComplexity } from '@/data/levels/charts';

/** Multiplicadores de velocidad de caída (chart) por complejidad. */
export const COMPLEXITY_SPEEDS: Record<ChartComplexity, number> = {
  easy: 0.85,
  normal: 1,
  hard: 1.2,
};

export const TRACK_SPEED_MIN = 0.5;
export const TRACK_SPEED_MAX = 2;
export const CHART_SPEED_MIN = 0.25;
export const CHART_SPEED_MAX = 3;

export function clampChartSpeed(value: unknown, fallback = 1): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.max(CHART_SPEED_MIN, Math.min(CHART_SPEED_MAX, n)) * 100) / 100;
}

export function clampTrackSpeed(value: unknown, fallback = 1): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(Math.max(TRACK_SPEED_MIN, Math.min(TRACK_SPEED_MAX, n)) * 100) / 100;
}

export function formatSpeedMultiplier(value: number): string {
  const n = Number(value) || 1;
  return `×${n.toFixed(2).replace(/0$/, '').replace(/\.0$/, '.0')}`;
}
