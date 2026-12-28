import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'oled_darkness',
  title: "OLED Darkness",
  artist: 'CiszukoAntony',
  album: "Genesis Neon",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Texturas atmosféricas y líneas de bajo profundas.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-01-25',
  durationSec: 213,
  bpm: 110,
  offset: 0.0,
  difficulty: 'Easy',
  difficultyRating: 2,
  safeForWork: true,
  colors: {
    primary: '#59b4ff',
    secondary: '#68cfff',
    background: '#000a1a',
    gradient: 'from-neon-blue to-neon-cyan',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/oled_darkness/oled_darkness.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/oled_darkness/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/oled_darkness/disc.svg'),
  },
  stats: {
    plays: 750,
    downloads: 120,
    likes: 0,
    globalRecordScore: 1250000,
    globalRecordUser: "CiszuMaster",
  },
};

export const events: LevelEvent[] = [
  { time: 0, type: 'scene_change', data: 'intro' },
  { time: 6.1, type: 'scene_change', data: 'main' },
  { time: 18.6, type: 'bump', data: 1.2 },
  { time: 41.3, type: 'background_change', data: 'neon_velocity' },
  { time: 66.2, type: 'bump', data: 1.6 },
  { time: 91.0, type: 'background_change', data: 'cyber_grid' },
  { time: 115.8, type: 'note_skin_change', data: 'minimal' },
  { time: 134.5, type: 'bump', data: 2.0 },
  { time: 153.1, type: 'background_change', data: 'digital_storm' },
  { time: 171.7, type: 'bump', data: 2.2 },
  { time: 184.2, type: 'note_skin_change', data: 'shiny' },
  { time: 194.5, type: 'bump', data: 2.4 },
  { time: 202.8, type: 'scene_change', data: 'outro' },
];
