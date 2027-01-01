import type { ChartData, LevelDifficulty } from '@/types/level';
import { COMPLEXITY_SPEEDS, clampChartSpeed } from './speed';

export const DIFFICULTY_ORDER: LevelDifficulty[] = ['Easy', 'Normal', 'Hard', 'Convert', 'Expert'];

export const DIFFICULTY_TIER_INDEX: Record<LevelDifficulty, number> = {
  Unclassified: -1,
  Easy: 0,
  Normal: 1,
  Hard: 2,
  Convert: 3,
  Expert: 4,
};

export const DIFFICULTY_RATING_RANGES: Record<Exclude<LevelDifficulty, 'Unclassified'>, [number, number]> = {
  Easy: [1, 4],
  Normal: [5, 8],
  Hard: [9, 12],
  Convert: [13, 15],
  Expert: [16, 20],
};

export interface DetectionVariantInput {
  notes?: unknown[];
  events?: unknown[];
  speed?: number;
}

export interface DifficultyDetectionInput {
  durationSec: number;
  bpm: number;
  variants?: Partial<Record<'easy' | 'normal' | 'hard' | 'expert', DetectionVariantInput>> | null;
  notes?: unknown[];
  events?: unknown[];
  difficulty?: LevelDifficulty | string | null;
  difficultyRating?: number | null;
}

export interface DifficultyDetectionResult {
  difficulty: LevelDifficulty;
  rating: number;
  score: number;
  tierIndex: number;
  counts: { easy: number; normal: number; hard: number };
  metrics: {
    durationSec: number;
    bpm: number;
    density: number;
    speed: number;
    eventRate: number;
    holdRatio: number;
    complexitySpread: number;
  };
  declaredDifficulty: LevelDifficulty | null;
  suspectedMismatch: boolean;
  mismatchReasons: string[];
}

function clampRating(value: number): number {
  return Math.max(1, Math.min(20, Math.round(value)));
}

export function difficultyFromRating(rating: number): Exclude<LevelDifficulty, 'Unclassified'> {
  if (rating <= 4) return 'Easy';
  if (rating <= 8) return 'Normal';
  if (rating <= 12) return 'Hard';
  if (rating <= 15) return 'Convert';
  return 'Expert';
}

export function defaultRatingForDifficulty(difficulty: LevelDifficulty): number {
  switch (difficulty) {
    case 'Easy': return 2;
    case 'Normal': return 5;
    case 'Hard': return 10;
    case 'Convert': return 14;
    case 'Expert': return 17;
    default: return 0;
  }
}

function countNotes(variant: DetectionVariantInput | undefined, fallback: unknown[] | undefined): number {
  if (variant && Array.isArray(variant.notes) && variant.notes.length > 0) return variant.notes.length;
  if (Array.isArray(fallback)) return fallback.length;
  return 0;
}

function countHolds(notes: unknown[] | undefined): number {
  if (!Array.isArray(notes)) return 0;
  let holds = 0;
  for (const note of notes) {
    if (note && typeof note === 'object' && (note as { type?: unknown }).type === 'hold') holds += 1;
  }
  return holds;
}

/**
 * Detecta de forma determinista la dificultad general de un nivel a partir de:
 * densidad de flechas (especialmente la complejidad más alta), BPM, velocidad de
 * caída, cantidad de cambios de eventos por minuto y variedad de complejidades.
 * Es la base del botón "Colocar dificultad automáticamente" y del auditor devcon.
 */
export function detectLevelDifficulty(input: DifficultyDetectionInput): DifficultyDetectionResult {
  const durationSec = Math.max(5, Number(input.durationSec) || 0);
  const bpm = Math.max(40, Number(input.bpm) || 120);
  const variants = input.variants ?? {};
  const easyCount = countNotes(variants.easy, undefined);
  const normalCount = countNotes(variants.normal, input.notes);
  const hardCount = countNotes(variants.hard, undefined);
  const counts = { easy: easyCount, normal: normalCount, hard: hardCount };
  const chosenKey: 'easy' | 'normal' | 'hard' = hardCount > 0 ? 'hard' : normalCount > 0 ? 'normal' : 'easy';
  const chosenCount = counts[chosenKey];
  const baseSpeed = clampChartSpeed(variants[chosenKey]?.speed, COMPLEXITY_SPEEDS[chosenKey]);
  const density = chosenCount / durationSec;
  const eventsSource = Array.isArray(variants[chosenKey]?.events) && variants[chosenKey]!.events!.length > 0
    ? variants[chosenKey]!.events!
    : (Array.isArray(input.events) ? input.events : []);
  const meaningfulEvents = eventsSource.filter((ev) => {
    if (!ev || typeof ev !== 'object') return false;
    const type = String((ev as { type?: unknown }).type ?? '');
    return type === 'background_change' || type === 'speed_change' || type === 'track_speed_change'
      || type === 'camera_shake' || type === 'camera_zoom' || type === 'particle_effect'
      || type === 'flash' || type === 'scene_change' || type === 'shader' || type === 'bounce';
  }).length;
  const eventRate = (meaningfulEvents / durationSec) * 60;
  const chosenNotes = variants[chosenKey]?.notes ?? input.notes;
  const holdRatio = chosenCount > 0 ? countHolds(chosenNotes) / chosenCount : 0;
  const complexitySpread = [easyCount, normalCount, hardCount].filter((n) => n > 0).length;

  if (chosenCount === 0) {
    return {
      difficulty: 'Unclassified',
      rating: 0,
      score: 0,
      tierIndex: -1,
      counts,
      metrics: { durationSec, bpm, density: 0, speed: baseSpeed, eventRate, holdRatio, complexitySpread },
      declaredDifficulty: normalizeDeclaredDifficulty(input.difficulty),
      suspectedMismatch: false,
      mismatchReasons: [],
    };
  }

  const bpmFactor = Math.max(0, Math.min(8, ((bpm - 60) / 140) * 6));
  const densityFactor = Math.max(0, density - 1.2) * 1.85;
  const speedFactor = Math.max(-0.8, Math.min(1.6, (baseSpeed - 1) * 2.2));
  const eventFactor = Math.min(1.4, eventRate * 0.045);
  const holdFactor = Math.min(0.7, holdRatio * 1.6);
  const spreadFactor = complexitySpread >= 3 ? 0.45 : complexitySpread === 2 ? 0.2 : 0;
  const score = 1.2 + bpmFactor + densityFactor + speedFactor + eventFactor + holdFactor + spreadFactor;
  const rating = clampRating(score);
  const difficulty = difficultyFromRating(rating);
  const declared = normalizeDeclaredDifficulty(input.difficulty);
  const mismatchReasons: string[] = [];
  if (declared && declared !== 'Unclassified') {
    const declaredTier = DIFFICULTY_TIER_INDEX[declared];
    const detectedTier = DIFFICULTY_TIER_INDEX[difficulty];
    if (Math.abs(declaredTier - detectedTier) >= 2) {
      mismatchReasons.push(`Declarada ${declared} pero el análisis sugiere ${difficulty} (${rating}★).`);
    }
    const declaredRating = Number(input.difficultyRating);
    if (Number.isFinite(declaredRating) && declaredRating > 0 && Math.abs(declaredRating - rating) >= 5) {
      mismatchReasons.push(`Estrellas declaradas ${Math.round(declaredRating)} vs ${rating} detectadas.`);
    }
  } else if (declared === 'Unclassified' && rating >= 13) {
    mismatchReasons.push(`Sin clasificar pero el nivel tiene densidad alta (${rating}★ estimadas).`);
  }
  return {
    difficulty,
    rating,
    score,
    tierIndex: DIFFICULTY_TIER_INDEX[difficulty],
    counts,
    metrics: { durationSec, bpm, density, speed: baseSpeed, eventRate, holdRatio, complexitySpread },
    declaredDifficulty: declared,
    suspectedMismatch: mismatchReasons.length > 0,
    mismatchReasons,
  };
}

export function normalizeDeclaredDifficulty(value: unknown): LevelDifficulty | null {
  const text = String(value ?? '').trim().toLowerCase();
  if (!text) return null;
  const map: Record<string, LevelDifficulty> = {
    easy: 'Easy', normal: 'Normal', hard: 'Hard', convert: 'Convert', expert: 'Expert', unclassified: 'Unclassified',
  };
  return map[text] ?? null;
}

export interface ComplexityValidationResult {
  ok: boolean;
  error?: string;
  counts: { easy: number; normal: number; hard: number };
}

/** Valida la regla de publicación: Normal obligatorio y flechas crecientes por complejidad. */
export function validateComplexityStructure(
  variants: Partial<Record<'easy' | 'normal' | 'hard' | 'expert', { notes?: unknown[] }>> | null | undefined,
  fallbackNotes?: unknown[],
): ComplexityValidationResult {
  const v = variants ?? {};
  const easy = Array.isArray(v.easy?.notes) ? v.easy!.notes!.length : 0;
  const normal = Array.isArray(v.normal?.notes) ? v.normal!.notes!.length : (Array.isArray(fallbackNotes) ? fallbackNotes.length : 0);
  const hard = Array.isArray(v.hard?.notes) ? v.hard!.notes!.length : 0;
  const counts = { easy, normal, hard };
  if (normal <= 0) {
    return { ok: false, counts, error: 'El nivel debe tener al menos la complejidad Normal con flechas.' };
  }
  if (easy > 0 && easy >= normal) {
    return { ok: false, counts, error: `La complejidad Fácil (${easy}) debe tener menos flechas que Normal (${normal}).` };
  }
  if (hard > 0 && hard <= normal) {
    return { ok: false, counts, error: `La complejidad Difícil (${hard}) debe tener más flechas que Normal (${normal}).` };
  }
  return { ok: true, counts };
}

export function detectChartDifficulty(chart: ChartData, meta: { durationSec?: number; bpm?: number; difficulty?: LevelDifficulty | string | null } = {}): DifficultyDetectionResult {
  const variants = chart.variants && Object.keys(chart.variants).length > 0
    ? chart.variants
    : { normal: { notes: chart.notes, events: chart.events, speed: chart.meta?.complexity === 'normal' ? chart.meta?.speed : undefined } };
  return detectLevelDifficulty({
    durationSec: Number(meta.durationSec) || 0,
    bpm: Number(meta.bpm) || 120,
    variants,
    notes: chart.notes,
    events: chart.events,
    difficulty: meta.difficulty,
    difficultyRating: chart.meta?.difficultyRating,
  });
}
