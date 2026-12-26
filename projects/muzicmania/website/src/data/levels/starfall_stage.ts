import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'starfall_stage',
  title: "Starfall Stage",
  artist: 'CiszukoAntony',
  album: "Prism Overture",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Lluvia de estrellas y tambores épicos para los eventos de temporada.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-12-26',
  durationSec: 64,
  bpm: 134,
  offset: 0.0,
  difficulty: 'Hard',
  difficultyRating: 11,
  safeForWork: true,
  colors: {
    primary: '#fb923c',
    secondary: '#ef4444',
    background: '#1a0808',
    gradient: 'from-orange-500 to-rose-500',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/starfall_stage/starfall_stage.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/starfall_stage/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/starfall_stage/disc.svg'),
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
