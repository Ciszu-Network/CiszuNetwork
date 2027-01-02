import type { Track } from '@/data/tracks';
import type { ChartData, LevelConfig } from '@/types/level';
import type { LoadedLevel } from '@/data/levels';
import { resolveAssetPath } from '@ciszunetwork/cdn';
import {
  SEASON_CONFIGS,
  buildActiveSeason,
  getSeasonByKey,
  getSeasonForDate,
  type ActiveSeason,
  type SeasonId,
} from '@/lib/seasons';

import newYearChart from '@/data/levels/charts/events/event_new_year.json';
import valentineChart from '@/data/levels/charts/events/event_valentine.json';
import springChart from '@/data/levels/charts/events/event_spring.json';
import easterChart from '@/data/levels/charts/events/event_easter.json';
import flowersChart from '@/data/levels/charts/events/event_flowers.json';
import summerChart from '@/data/levels/charts/events/event_summer.json';
import beachChart from '@/data/levels/charts/events/event_beach.json';
import festivalChart from '@/data/levels/charts/events/event_festival.json';
import schoolChart from '@/data/levels/charts/events/event_school.json';
import halloweenChart from '@/data/levels/charts/events/event_halloween.json';
import autumnChart from '@/data/levels/charts/events/event_autumn.json';
import christmasChart from '@/data/levels/charts/events/event_christmas.json';

export interface SeasonEventTrack extends Track {
  eventKey: string;
  seasonSlug: SeasonId;
  month: number;
  seasonalEvent: true;
  audioOgg: string;
  coverPath: string;
  bannerPath: string;
}

const EVENT_DURATIONS: Record<string, number> = {
  event_new_year: 49,
  event_valentine: 55,
  event_spring: 51,
  event_easter: 53,
  event_flowers: 58,
  event_summer: 46,
  event_beach: 50,
  event_festival: 44,
  event_school: 48,
  event_halloween: 45,
  event_autumn: 56,
  event_christmas: 52,
};

const EVENT_CHARTS: Record<string, unknown> = {
  event_new_year: newYearChart,
  event_valentine: valentineChart,
  event_spring: springChart,
  event_easter: easterChart,
  event_flowers: flowersChart,
  event_summer: summerChart,
  event_beach: beachChart,
  event_festival: festivalChart,
  event_school: schoolChart,
  event_halloween: halloweenChart,
  event_autumn: autumnChart,
  event_christmas: christmasChart,
};

const COLOR_KEY_BY_MONTH: Track['colorKey'][] = ['cyan', 'pink', 'green', 'purple', 'pink', 'blue', 'cyan', 'purple', 'orange', 'orange', 'orange', 'pink'];
const GRAD_BY_MONTH = [
  'from-yellow-300 to-sky-400', 'from-rose-400 to-fuchsia-500', 'from-emerald-300 to-pink-300', 'from-yellow-200 to-violet-300',
  'from-pink-400 to-amber-300', 'from-sky-400 to-yellow-300', 'from-cyan-300 to-pink-300', 'from-violet-400 to-orange-300',
  'from-amber-300 to-cyan-300', 'from-orange-500 to-purple-700', 'from-amber-600 to-yellow-400', 'from-red-500 to-emerald-500',
];

const BASE_TRACKS: SeasonEventTrack[] = SEASON_CONFIGS.map((config) => {
  const start = buildActiveSeason(config, new Date().getUTCFullYear());
  const id = config.song.trackId;
  const duration = EVENT_DURATIONS[id] ?? 50;
  const baseDir = `projects/muzicmania/content/music/albums/seasonal_events/${id}`;
  const audioPath = resolveAssetPath(`${baseDir}/${id}.ogg`);
  const coverPath = resolveAssetPath(`${baseDir}/cover.png`);
  const bannerPath = resolveAssetPath(`${baseDir}/banner.png`);
  return {
    id,
    name: config.song.title.en,
    artist: config.song.artist,
    album: 'Seasonal Events',
    duration: `${Math.floor(duration / 60)}:${String(duration % 60).padStart(2, '0')}`,
    duration_sec: duration,
    bpm: config.song.bpm,
    difficulty: config.song.difficulty,
    stars: config.song.difficulty === 'Easy' ? 3 : config.song.difficulty === 'Normal' ? 6 : config.song.difficulty === 'Hard' ? 11 : 15,
    plays: 0,
    downloads: 0,
    likes: 0,
    colorKey: COLOR_KEY_BY_MONTH[config.month - 1],
    bgColor: config.colors.background,
    hexColor: config.colors.primary,
    hexColor2: config.colors.secondary,
    grad: GRAD_BY_MONTH[config.month - 1],
    url: audioPath,
    cover_url: coverPath,
    description: config.song.description.en,
    copyright: `© ${start.year} CiszukoAntony Music · MuzicMania Seasonal Events`,
    release_date: `${start.year}-${String(config.month).padStart(2, '0')}-01`,
    icon: config.currency.icon,
    on_soundcloud: false,
    eventKey: start.eventKey,
    seasonSlug: config.id,
    month: config.month,
    seasonalEvent: true,
    audioOgg: audioPath,
    coverPath,
    bannerPath,
  };
});

export const SEASON_EVENT_TRACKS: SeasonEventTrack[] = BASE_TRACKS;

export function eventTrackForSeason(season: ActiveSeason): SeasonEventTrack {
  const base = BASE_TRACKS.find((track) => track.month === season.month) ?? BASE_TRACKS[11];
  return {
    ...base,
    name: season.song.title.en,
    description: season.song.description.en,
    bpm: season.song.bpm,
    difficulty: season.song.difficulty,
    eventKey: season.eventKey,
    release_date: `${season.year}-${String(season.month).padStart(2, '0')}-01`,
    copyright: `© ${season.year} CiszukoAntony Music · MuzicMania Seasonal Events`,
  };
}

export function getSeasonEventChart(trackId: string): ChartData {
  const raw = (EVENT_CHARTS[trackId] ?? EVENT_CHARTS.event_christmas) as { notes?: unknown; events?: unknown; elements?: unknown; meta?: unknown; offset?: number; formatVersion?: string };
  return {
    formatVersion: raw.formatVersion ?? '1.0',
    offset: Number(raw.offset ?? 0),
    notes: Array.isArray(raw.notes) ? raw.notes as ChartData['notes'] : [],
    events: Array.isArray(raw.events) ? raw.events as ChartData['events'] : [],
    elements: Array.isArray(raw.elements) ? raw.elements as ChartData['elements'] : [],
    meta: (raw.meta ?? {}) as ChartData['meta'],
  };
}

export function getSeasonEventLevel(seasonOrKey: ActiveSeason | string): { season: ActiveSeason; track: SeasonEventTrack; level: LoadedLevel } | null {
  const season = typeof seasonOrKey === 'string' ? getSeasonByKey(seasonOrKey) : seasonOrKey;
  if (!season) return null;
  const track = eventTrackForSeason(season);
  const chart = getSeasonEventChart(track.id);
  const config: LevelConfig = {
    formatVersion: '1.0',
    id: track.id,
    title: `${season.eventTitle.en} · ${season.song.title.en}`,
    artist: season.song.artist,
    album: 'Seasonal Events',
    uploadedBy: 'MuzicMania',
    uploadedById: 'muzicmania',
    verified: true,
    description: season.song.description.en,
    copyright: track.copyright,
    releaseDate: track.release_date,
    durationSec: track.duration_sec,
    bpm: season.song.bpm,
    offset: 0,
    difficulty: season.song.difficulty,
    difficultyRating: track.stars,
    safeForWork: true,
    colors: {
      primary: season.colors.primary,
      secondary: season.colors.secondary,
      background: season.colors.background,
      gradient: season.colors.gradient,
    },
    files: {
      audio: track.audioOgg,
      banner: track.bannerPath,
      disc: resolveAssetPath(`projects/muzicmania/content/music/albums/seasonal_events/${track.id}/disc.svg`),
    },
    stats: { plays: 0, downloads: 0, likes: 0, globalRecordScore: 0, globalRecordUser: '' },
  };
  return {
    season,
    track,
    level: {
      config,
      chart,
      events: { formatVersion: '1.0', events: chart.events ?? [] },
    },
  };
}

export function currentSeasonEventTrack(): SeasonEventTrack {
  const season = getSeasonForDate();
  return eventTrackForSeason(season);
}
