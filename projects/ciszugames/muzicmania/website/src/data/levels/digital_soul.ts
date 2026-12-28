import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'digital_soul',
  title: "Digital Soul",
  artist: 'CiszukoAntony',
  album: "Genesis Neon",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "El corazón pulsante de la máquina. Melódico y emocional.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-01-15',
  durationSec: 155,
  bpm: 128,
  offset: 0.0,
  difficulty: 'Hard',
  difficultyRating: 12,
  safeForWork: true,
  colors: {
    primary: '#b400ff',
    secondary: '#ff33cc',
    background: '#0a0018',
    gradient: 'from-neon-purple to-neon-pink',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/digital_soul/digital_soul.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/digital_soul/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/digital_soul/disc.svg'),
  },
  stats: {
    plays: 980,
    downloads: 320,
    likes: 0,
    globalRecordScore: 3100000,
    globalRecordUser: "DigiGod",
  },
};

export const events: LevelEvent[] = [
  { time: 0, type: 'scene_change', data: 'intro' },
  { time: 5.0, type: 'scene_change', data: 'main' },
  { time: 13.9, type: 'bump', data: 1.2 },
  { time: 30.3, type: 'background_change', data: 'neon_velocity' },
  { time: 48.2, type: 'bump', data: 1.6 },
  { time: 66.1, type: 'background_change', data: 'cyber_grid' },
  { time: 84.0, type: 'note_skin_change', data: 'minimal' },
  { time: 97.4, type: 'bump', data: 2.0 },
  { time: 110.8, type: 'background_change', data: 'digital_storm' },
  { time: 124.2, type: 'bump', data: 2.2 },
  { time: 133.1, type: 'note_skin_change', data: 'shiny' },
  { time: 140.6, type: 'bump', data: 2.4 },
  { time: 146.5, type: 'scene_change', data: 'outro' },
];
