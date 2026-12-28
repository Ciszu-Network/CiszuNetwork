import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'tuning_lantern',
  title: "Tuning Lantern",
  artist: 'CiszukoAntony',
  album: "Prism Overture",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Linterna de ajustes: un taller cálido y claro para el menú de opciones.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-12-26',
  durationSec: 53,
  bpm: 108,
  offset: 0.0,
  difficulty: 'Normal',
  difficultyRating: 4,
  safeForWork: true,
  colors: {
    primary: '#5eead4',
    secondary: '#93c5fd',
    background: '#0a1218',
    gradient: 'from-teal-300 to-indigo-300',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/tuning_lantern/tuning_lantern.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/tuning_lantern/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/tuning_lantern/disc.svg'),
  },
  stats: {
    plays: 0,
    downloads: 0,
    likes: 0,
    globalRecordScore: 0,
    globalRecordUser: "",
  },
};

export const events: LevelEvent[] = [
  { time: 0, type: 'scene_change', data: 'intro' },
  { time: 2.9, type: 'scene_change', data: 'main' },
  { time: 5.8, type: 'bump', data: 1.2 },
  { time: 10.9, type: 'background_change', data: 'neon_velocity' },
  { time: 16.6, type: 'bump', data: 1.6 },
  { time: 22.2, type: 'background_change', data: 'cyber_grid' },
  { time: 27.9, type: 'note_skin_change', data: 'minimal' },
  { time: 32.1, type: 'bump', data: 2.0 },
  { time: 36.3, type: 'background_change', data: 'digital_storm' },
  { time: 40.5, type: 'bump', data: 2.2 },
  { time: 43.4, type: 'note_skin_change', data: 'shiny' },
  { time: 45.7, type: 'bump', data: 2.4 },
  { time: 47.6, type: 'scene_change', data: 'outro' },
];
