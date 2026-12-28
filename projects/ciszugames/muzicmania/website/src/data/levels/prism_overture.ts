import { LevelConfig, LevelEvent } from '@/types/level';
import { assetResolver } from '@ciszunetwork/cdn';

export const config: LevelConfig = {
  formatVersion: '1.0',
  id: 'prism_overture',
  title: "Prism Overture",
  artist: 'CiszukoAntony',
  album: "Prism Overture",
  uploadedBy: 'MuzicMania',
  uploadedById: 'muzicmania_official',
  verified: true,
  description: "Obertura prismática del menú: arpegios luminosos y un tema heroico para abrir MuzicMania.",
  copyright: '© 2026 CiszukoAntony Music',
  releaseDate: '2026-12-26',
  durationSec: 69,
  bpm: 112,
  offset: 0.0,
  difficulty: 'Normal',
  difficultyRating: 5,
  safeForWork: true,
  colors: {
    primary: '#00e5ff',
    secondary: '#a855f7',
    background: '#05021a',
    gradient: 'from-cyan-400 to-fuchsia-500',
  },
  files: {
    audio: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/prism_overture/prism_overture.ogg'),
    banner: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/prism_overture/banner.png'),
    disc: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/prism_overture/disc.svg'),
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
  { time: 3.3, type: 'scene_change', data: 'main' },
  { time: 7.0, type: 'bump', data: 1.2 },
  { time: 14.0, type: 'background_change', data: 'neon_velocity' },
  { time: 21.5, type: 'bump', data: 1.6 },
  { time: 29.1, type: 'background_change', data: 'cyber_grid' },
  { time: 36.6, type: 'note_skin_change', data: 'minimal' },
  { time: 42.3, type: 'bump', data: 2.0 },
  { time: 48.0, type: 'background_change', data: 'digital_storm' },
  { time: 53.7, type: 'bump', data: 2.2 },
  { time: 57.4, type: 'note_skin_change', data: 'shiny' },
  { time: 60.6, type: 'bump', data: 2.4 },
  { time: 63.1, type: 'scene_change', data: 'outro' },
];
