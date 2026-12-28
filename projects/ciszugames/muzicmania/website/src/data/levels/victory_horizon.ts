import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'victory_horizon',
  title: "Victory Horizon",
  artist: 'CiszukoAntony',
  album: "Prism Overture",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Horizonte de victoria: fanfarria synthwave para la pantalla de resultados.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-12-26',
  durationSec: 59,
  bpm: 130,
  offset: 0.0,
  difficulty: 'Hard',
  difficultyRating: 10,
  safeForWork: true,
  colors: {
    primary: '#fde047',
    secondary: '#fb7185',
    background: '#170a04',
    gradient: 'from-yellow-300 to-purple-500',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/victory_horizon/victory_horizon.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/victory_horizon/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/victory_horizon/disc.svg'),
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
  { time: 3.1, type: 'scene_change', data: 'main' },
  { time: 6.2, type: 'bump', data: 1.2 },
  { time: 12.1, type: 'background_change', data: 'neon_velocity' },
  { time: 18.4, type: 'bump', data: 1.6 },
  { time: 24.8, type: 'background_change', data: 'cyber_grid' },
  { time: 31.1, type: 'note_skin_change', data: 'minimal' },
  { time: 35.9, type: 'bump', data: 2.0 },
  { time: 40.7, type: 'background_change', data: 'digital_storm' },
  { time: 45.5, type: 'bump', data: 2.2 },
  { time: 48.6, type: 'note_skin_change', data: 'shiny' },
  { time: 51.3, type: 'bump', data: 2.4 },
  { time: 53.4, type: 'scene_change', data: 'outro' },
];
