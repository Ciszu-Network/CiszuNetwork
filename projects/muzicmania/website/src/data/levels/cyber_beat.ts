import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'cyber_beat',
  title: "Cyber Beat",
  artist: 'CiszukoAntony',
  album: "Genesis Neon",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Energía rítmica de alta precisión para máxima concentración.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-01-15',
  durationSec: 139,
  bpm: 140,
  offset: 0.0,
  difficulty: 'Expert',
  difficultyRating: 18,
  safeForWork: true,
  colors: {
    primary: '#ff33cc',
    secondary: '#59b4ff',
    background: '#1a0010',
    gradient: 'from-neon-pink to-neon-blue',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/cyber_beat/cyber_beat.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/cyber_beat/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/cyber_beat/disc.svg'),
  },
  stats: {
    plays: 2500,
    downloads: 890,
    likes: 0,
    globalRecordScore: 4500000,
    globalRecordUser: "CyberPhantom",
  },
};

export const events: LevelEvent[] = [
  { time: 0, type: 'scene_change', data: 'intro' },
  { time: 4.7, type: 'scene_change', data: 'main' },
  { time: 12.6, type: 'bump', data: 1.2 },
  { time: 27.3, type: 'background_change', data: 'neon_velocity' },
  { time: 43.2, type: 'bump', data: 1.6 },
  { time: 59.2, type: 'background_change', data: 'cyber_grid' },
  { time: 75.2, type: 'note_skin_change', data: 'minimal' },
  { time: 87.1, type: 'bump', data: 2.0 },
  { time: 99.1, type: 'background_change', data: 'digital_storm' },
  { time: 111.1, type: 'bump', data: 2.2 },
  { time: 119.0, type: 'note_skin_change', data: 'shiny' },
  { time: 125.7, type: 'bump', data: 2.4 },
  { time: 131.0, type: 'scene_change', data: 'outro' },
];
