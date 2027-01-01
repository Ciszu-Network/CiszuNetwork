import { LevelConfig, ChartData, ChartNote, LevelManifest, EventsData, NoteType, LevelDifficulty } from '@/types/level';
import { generateChart } from '@/data/charts';
import { OFFICIAL_CHARTS, CHART_COMPLEXITIES, type ChartComplexity } from './charts';
import { COMPLEXITY_SPEEDS } from '@/lib/levels/speed';

type LevelModule = {
  config: LevelConfig;
  events: import('@/types/level').LevelEvent[];
};

export interface LoadedLevel {
  config: LevelConfig;
  chart: ChartData;
  events: EventsData;
}

export interface ChartSummary {
  complexity: ChartComplexity;
  noteCount: number;
  holdCount: number;
  chordCount: number;
  durationSec: number;
  speed?: number;
}

import * as oledDarkness from './oled_darkness';
import * as neonDreams from './neon_dreams';
import * as digitalSoul from './digital_soul';
import * as cyberBeat from './cyber_beat';

import * as prismOverture from './prism_overture';
import * as solarCadence from './solar_cadence';
import * as echoChamber from './echo_chamber';
import * as rivalFrequency from './rival_frequency';
import * as forgeOfBeats from './forge_of_beats';
import * as bazaarPulse from './bazaar_pulse';
import * as starfallStage from './starfall_stage';
import * as storyLantern from './story_lantern';
import * as glassPause from './glass_pause';
import * as tuningLantern from './tuning_lantern';
import * as victoryHorizon from './victory_horizon';
import * as silentCombo from './silent_combo';

const levelModules: Record<string, LevelModule> = {
  oled_darkness: oledDarkness as unknown as LevelModule,
  neon_dreams: neonDreams as unknown as LevelModule,
  digital_soul: digitalSoul as unknown as LevelModule,
  cyber_beat: cyberBeat as unknown as LevelModule,
  prism_overture: prismOverture as unknown as LevelModule,
  solar_cadence: solarCadence as unknown as LevelModule,
  echo_chamber: echoChamber as unknown as LevelModule,
  rival_frequency: rivalFrequency as unknown as LevelModule,
  forge_of_beats: forgeOfBeats as unknown as LevelModule,
  bazaar_pulse: bazaarPulse as unknown as LevelModule,
  starfall_stage: starfallStage as unknown as LevelModule,
  story_lantern: storyLantern as unknown as LevelModule,
  glass_pause: glassPause as unknown as LevelModule,
  tuning_lantern: tuningLantern as unknown as LevelModule,
  victory_horizon: victoryHorizon as unknown as LevelModule,
  silent_combo: silentCombo as unknown as LevelModule,
};

export { CHART_COMPLEXITIES };
export type { ChartComplexity };

const VALID_TYPES = new Set<NoteType>(['tap', 'hold', 'mine']);

/** Fallback determinista (solo si faltara el JSON oficial de una pista). */
function generateFallbackNotes(levelId: string, durationSec: number, bpm: number, difficulty: LevelDifficulty): ChartNote[] {
  const procedural = generateChart(levelId, durationSec, bpm, difficulty);
  const seed = Array.from(levelId).reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const seededRandom = (s: number) => {
    const x = Math.sin(s) * 10000;
    return x - Math.floor(x);
  };
  return procedural.events.map((e, index) => {
    const holdChance = difficulty === 'Easy' ? 0.06 : difficulty === 'Normal' ? 0.1 : difficulty === 'Hard' ? 0.14 : difficulty === 'Convert' ? 0.16 : difficulty === 'Unclassified' ? 0.1 : 0.18;
    if (seededRandom(seed + index) < holdChance) {
      const duration = 0.4 + seededRandom(seed + index + 999) * 0.7;
      return {
        time: Math.round(e.time * 100) / 100,
        lane: e.lane,
        type: 'hold' as NoteType,
        endTime: Math.round((e.time + duration) * 100) / 100,
      };
    }
    return { time: Math.round(e.time * 100) / 100, lane: e.lane, type: 'tap' as NoteType };
  });
}

function normalizeChartNotes(raw: unknown): ChartNote[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const notes: ChartNote[] = [];
  for (const item of raw as Array<Record<string, unknown>>) {
    const time = Number(item.time);
    const lane = Number(item.lane);
    const type = String(item.type) as NoteType;
    if (!Number.isFinite(time) || time < 0 || lane < 0 || lane > 3 || !VALID_TYPES.has(type)) continue;
    const key = `${time.toFixed(3)}:${lane}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (type === 'hold') {
      const endTime = Number(item.endTime);
      if (Number.isFinite(endTime) && endTime - time >= 0.25) {
        notes.push({ time, lane, type, endTime });
      }
      continue;
    }
    notes.push({ time, lane, type });
  }
  return notes.sort((a, b) => a.time - b.time || a.lane - b.lane);
}

export function getLevel(levelId: string, complexity: ChartComplexity = 'normal'): LoadedLevel | null {
  const mod = levelModules[levelId];
  if (!mod) return null;

  const cfg = mod.config;
  const entry = OFFICIAL_CHARTS[levelId]?.[complexity] ?? OFFICIAL_CHARTS[levelId]?.normal;
  let notes = normalizeChartNotes(entry?.notes);
  if (notes.length === 0) {
    notes = generateFallbackNotes(cfg.id, cfg.durationSec, cfg.bpm, cfg.difficulty);
  }

  return {
    config: {
      ...cfg,
      complexitySpeed: COMPLEXITY_SPEEDS[complexity] ?? 1,
      trackSpeed: 1,
    },
    chart: {
      formatVersion: String(entry?.formatVersion ?? '1.0'),
      offset: Number(entry?.offset ?? cfg.offset ?? 0),
      notes,
    },
    events: {
      formatVersion: '1.0',
      events: mod.events,
    },
  };
}

export function getChartSummary(trackId: string, complexity: ChartComplexity = 'normal'): ChartSummary | null {
  const entry = OFFICIAL_CHARTS[trackId]?.[complexity] ?? OFFICIAL_CHARTS[trackId]?.normal;
  if (!entry) return null;
  const notes = normalizeChartNotes(entry.notes);
  return {
    complexity,
    noteCount: notes.length,
    holdCount: notes.filter((note) => note.type === 'hold').length,
    chordCount: Number(entry.chordCount ?? 0),
    durationSec: Number(entry.durationSec ?? 0),
    speed: COMPLEXITY_SPEEDS[complexity] ?? 1,
  };
}

export function getAllLevels(): LevelManifest[] {
  return Object.values(levelModules).map((mod) => ({
    id: mod.config.id,
    title: mod.config.title,
    artist: mod.config.artist,
    album: mod.config.album,
    durationSec: mod.config.durationSec,
    bpm: mod.config.bpm,
    difficulty: mod.config.difficulty,
    difficultyRating: mod.config.difficultyRating,
    uploadedBy: mod.config.uploadedBy,
    verified: mod.config.verified,
    safeForWork: mod.config.safeForWork,
    colors: mod.config.colors,
    coverUrl: mod.config.files.disc,
  }));
}

export function getLevelsByAlbum(album: string): LevelManifest[] {
  return getAllLevels().filter((l) => l.album === album);
}

export function getAlbums(): string[] {
  const albums = new Set<string>();
  Object.values(levelModules).forEach((mod) => albums.add(mod.config.album));
  return Array.from(albums);
}
