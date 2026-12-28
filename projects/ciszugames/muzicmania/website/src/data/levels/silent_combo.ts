import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'silent_combo',
  title: "Silent Combo",
  artist: 'CiszukoAntony',
  album: "Prism Overture",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Combo silencioso: pulso oscuro y tenso para el final de una partida fallida.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-12-26',
  durationSec: 53,
  bpm: 146,
  offset: 0.0,
  difficulty: 'Expert',
  difficultyRating: 16,
  safeForWork: true,
  colors: {
    primary: '#ef4444',
    secondary: '#7f1d1d',
    background: '#140207',
    gradient: 'from-red-500 to-purple-800',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/silent_combo/silent_combo.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/silent_combo/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/silent_combo/disc.svg'),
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
