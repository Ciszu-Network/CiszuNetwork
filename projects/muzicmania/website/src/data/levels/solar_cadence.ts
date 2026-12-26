import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'solar_cadence',
  title: "Solar Cadence",
  artist: 'CiszukoAntony',
  album: "Prism Overture",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Cadencia solar enérgica para elegir tu siguiente Melodevyl en solitario.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-12-26',
  durationSec: 61,
  bpm: 126,
  offset: 0.0,
  difficulty: 'Normal',
  difficultyRating: 6,
  safeForWork: true,
  colors: {
    primary: '#ffd166',
    secondary: '#ff7b00',
    background: '#1a0b04',
    gradient: 'from-amber-400 to-pink-500',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/solar_cadence/solar_cadence.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/solar_cadence/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/solar_cadence/disc.svg'),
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
  { time: 6.4, type: 'bump', data: 1.2 },
  { time: 12.4, type: 'background_change', data: 'neon_velocity' },
  { time: 19.1, type: 'bump', data: 1.6 },
  { time: 25.6, type: 'background_change', data: 'cyber_grid' },
  { time: 32.2, type: 'note_skin_change', data: 'minimal' },
  { time: 37.2, type: 'bump', data: 2.0 },
  { time: 42.1, type: 'background_change', data: 'digital_storm' },
  { time: 47.1, type: 'bump', data: 2.2 },
  { time: 50.4, type: 'note_skin_change', data: 'shiny' },
  { time: 53.1, type: 'bump', data: 2.4 },
  { time: 55.4, type: 'scene_change', data: 'outro' },
];
