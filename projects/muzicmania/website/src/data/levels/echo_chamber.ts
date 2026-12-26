import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'echo_chamber',
  title: "Echo Chamber",
  artist: 'CiszukoAntony',
  album: "Prism Overture",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Cámara de ecos para jugar en local: delays amplios y campanas cristalinas.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-12-26',
  durationSec: 65,
  bpm: 118,
  offset: 0.0,
  difficulty: 'Easy',
  difficultyRating: 3,
  safeForWork: true,
  colors: {
    primary: '#34d399',
    secondary: '#22d3ee',
    background: '#031317',
    gradient: 'from-emerald-400 to-indigo-500',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/echo_chamber/echo_chamber.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/echo_chamber/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/echo_chamber/disc.svg'),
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
  { time: 6.7, type: 'bump', data: 1.2 },
  { time: 13.2, type: 'background_change', data: 'neon_velocity' },
  { time: 20.3, type: 'bump', data: 1.6 },
  { time: 27.4, type: 'background_change', data: 'cyber_grid' },
  { time: 34.5, type: 'note_skin_change', data: 'minimal' },
  { time: 39.8, type: 'bump', data: 2.0 },
  { time: 45.1, type: 'background_change', data: 'digital_storm' },
  { time: 50.4, type: 'bump', data: 2.2 },
  { time: 53.9, type: 'note_skin_change', data: 'shiny' },
  { time: 56.9, type: 'bump', data: 2.4 },
  { time: 59.2, type: 'scene_change', data: 'outro' },
];
