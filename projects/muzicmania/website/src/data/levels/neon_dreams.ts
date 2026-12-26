import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'neon_dreams',
  title: "Neon Dreams",
  artist: 'CiszukoAntony',
  album: "Genesis Neon",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Una odisea synthwave profunda a través de una metrópolis digital.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-01-10',
  durationSec: 270,
  bpm: 124,
  offset: 0.0,
  difficulty: 'Normal',
  difficultyRating: 5,
  safeForWork: true,
  colors: {
    primary: '#68cfff',
    secondary: '#4800ff',
    background: '#00101a',
    gradient: 'from-neon-blue to-neon-purple',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/neon_dreams/neon_dreams.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/neon_dreams/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/neon_dreams/disc.svg'),
  },
  stats: {
    plays: 1250,
    downloads: 450,
    likes: 0,
    globalRecordScore: 2450000,
    globalRecordUser: "NeonRider",
  },
};

export const events: LevelEvent[] = [
  { time: 0, type: 'scene_change', data: 'intro' },
  { time: 7.3, type: 'scene_change', data: 'main' },
  { time: 23.1, type: 'bump', data: 1.2 },
  { time: 52.2, type: 'background_change', data: 'neon_velocity' },
  { time: 83.8, type: 'bump', data: 1.6 },
  { time: 115.5, type: 'background_change', data: 'cyber_grid' },
  { time: 147.2, type: 'note_skin_change', data: 'minimal' },
  { time: 171.0, type: 'bump', data: 2.0 },
  { time: 194.7, type: 'background_change', data: 'digital_storm' },
  { time: 218.5, type: 'bump', data: 2.2 },
  { time: 234.3, type: 'note_skin_change', data: 'shiny' },
  { time: 247.5, type: 'bump', data: 2.4 },
  { time: 258.1, type: 'scene_change', data: 'outro' },
];
