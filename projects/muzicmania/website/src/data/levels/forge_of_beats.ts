import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'forge_of_beats',
  title: "Forge of Beats",
  artist: 'CiszukoAntony',
  album: "Prism Overture",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Yunque de ritmo para Rhythmor: percusión mecánica y arpegios de taller.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-12-26',
  durationSec: 65,
  bpm: 132,
  offset: 0.0,
  difficulty: 'Hard',
  difficultyRating: 13,
  safeForWork: true,
  colors: {
    primary: '#10b981',
    secondary: '#84cc16',
    background: '#04140c',
    gradient: 'from-emerald-500 to-lime-400',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/forge_of_beats/forge_of_beats.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/forge_of_beats/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/forge_of_beats/disc.svg'),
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
