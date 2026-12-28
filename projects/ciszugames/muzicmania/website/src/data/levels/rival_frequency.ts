import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'rival_frequency',
  title: "Rival Frequency",
  artist: 'CiszukoAntony',
  album: "Prism Overture",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Frecuencia rival: pulso competitivo para salas 1v1, dúos y tríos.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-12-26',
  durationSec: 70,
  bpm: 138,
  offset: 0.0,
  difficulty: 'Hard',
  difficultyRating: 12,
  safeForWork: true,
  colors: {
    primary: '#ff2e88',
    secondary: '#8b5cf6',
    background: '#1a0414',
    gradient: 'from-pink-500 to-violet-600',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/rival_frequency/rival_frequency.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/rival_frequency/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/rival_frequency/disc.svg'),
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
  { time: 3.3, type: 'scene_change', data: 'main' },
  { time: 7.1, type: 'bump', data: 1.2 },
  { time: 14.2, type: 'background_change', data: 'neon_velocity' },
  { time: 21.8, type: 'bump', data: 1.6 },
  { time: 29.5, type: 'background_change', data: 'cyber_grid' },
  { time: 37.2, type: 'note_skin_change', data: 'minimal' },
  { time: 43.0, type: 'bump', data: 2.0 },
  { time: 48.7, type: 'background_change', data: 'digital_storm' },
  { time: 54.5, type: 'bump', data: 2.2 },
  { time: 58.3, type: 'note_skin_change', data: 'shiny' },
  { time: 61.5, type: 'bump', data: 2.4 },
  { time: 64.1, type: 'scene_change', data: 'outro' },
];
