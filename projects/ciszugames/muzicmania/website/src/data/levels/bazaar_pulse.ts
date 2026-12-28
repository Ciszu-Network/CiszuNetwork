import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'bazaar_pulse',
  title: "Bazaar Pulse",
  artist: 'CiszukoAntony',
  album: "Prism Overture",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Pulso de bazar lleno de brillo y misterio para pasear por Twangies.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-12-26',
  durationSec: 64,
  bpm: 120,
  offset: 0.0,
  difficulty: 'Normal',
  difficultyRating: 7,
  safeForWork: true,
  colors: {
    primary: '#facc15',
    secondary: '#f97316',
    background: '#1a1404',
    gradient: 'from-yellow-400 to-fuchsia-500',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/bazaar_pulse/bazaar_pulse.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/bazaar_pulse/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/bazaar_pulse/disc.svg'),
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
  { time: 3.2, type: 'scene_change', data: 'main' },
  { time: 6.6, type: 'bump', data: 1.2 },
  { time: 13.0, type: 'background_change', data: 'neon_velocity' },
  { time: 20.0, type: 'bump', data: 1.6 },
  { time: 26.9, type: 'background_change', data: 'cyber_grid' },
  { time: 33.9, type: 'note_skin_change', data: 'minimal' },
  { time: 39.1, type: 'bump', data: 2.0 },
  { time: 44.3, type: 'background_change', data: 'digital_storm' },
  { time: 49.6, type: 'bump', data: 2.2 },
  { time: 53.0, type: 'note_skin_change', data: 'shiny' },
  { time: 55.9, type: 'bump', data: 2.4 },
  { time: 58.3, type: 'scene_change', data: 'outro' },
];
