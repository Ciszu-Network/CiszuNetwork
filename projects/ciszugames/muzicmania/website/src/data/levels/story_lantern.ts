import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'story_lantern',
  title: "Story Lantern",
  artist: 'CiszukoAntony',
  album: "Prism Overture",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Linterna de historia: notas íntimas y texturas nocturnas para el modo narrativo.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-12-26',
  durationSec: 58,
  bpm: 100,
  offset: 0.0,
  difficulty: 'Easy',
  difficultyRating: 2,
  safeForWork: true,
  colors: {
    primary: '#94a3b8',
    secondary: '#a78bfa',
    background: '#0a0d1a',
    gradient: 'from-slate-400 to-sky-400',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/story_lantern/story_lantern.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/story_lantern/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/story_lantern/disc.svg'),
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
  { time: 3.0, type: 'scene_change', data: 'main' },
  { time: 6.2, type: 'bump', data: 1.2 },
  { time: 11.9, type: 'background_change', data: 'neon_velocity' },
  { time: 18.1, type: 'bump', data: 1.6 },
  { time: 24.4, type: 'background_change', data: 'cyber_grid' },
  { time: 30.6, type: 'note_skin_change', data: 'minimal' },
  { time: 35.3, type: 'bump', data: 2.0 },
  { time: 40.0, type: 'background_change', data: 'digital_storm' },
  { time: 44.6, type: 'bump', data: 2.2 },
  { time: 47.8, type: 'note_skin_change', data: 'shiny' },
  { time: 50.4, type: 'bump', data: 2.4 },
  { time: 52.4, type: 'scene_change', data: 'outro' },
];
