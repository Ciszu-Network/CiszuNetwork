import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'glass_pause',
  title: "Glass Pause",
  artist: 'CiszukoAntony',
  album: "Prism Overture",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Cristal en suspensión: interludio sereno para cuando el jugador pausa.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-12-26',
  durationSec: 52,
  bpm: 92,
  offset: 0.0,
  difficulty: 'Easy',
  difficultyRating: 1,
  safeForWork: true,
  colors: {
    primary: '#67e8f9',
    secondary: '#a5b4fc',
    background: '#081226',
    gradient: 'from-cyan-300 to-fuchsia-300',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/glass_pause/glass_pause.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/glass_pause/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/glass_pause/disc.svg'),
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
  { time: 5.7, type: 'bump', data: 1.2 },
  { time: 10.7, type: 'background_change', data: 'neon_velocity' },
  { time: 16.3, type: 'bump', data: 1.6 },
  { time: 21.8, type: 'background_change', data: 'cyber_grid' },
  { time: 27.3, type: 'note_skin_change', data: 'minimal' },
  { time: 31.4, type: 'bump', data: 2.0 },
  { time: 35.6, type: 'background_change', data: 'digital_storm' },
  { time: 39.7, type: 'bump', data: 2.2 },
  { time: 42.5, type: 'note_skin_change', data: 'shiny' },
  { time: 44.8, type: 'bump', data: 2.4 },
  { time: 46.6, type: 'scene_change', data: 'outro' },
];
