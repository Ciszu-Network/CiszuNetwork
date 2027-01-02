'use client';

import React from 'react';
import type { EventType, LevelDifficulty } from '@/types/level';
import type { EditorElementKind } from '@/types/level';

export type EditorIconName =
  | 'settings' | 'eye' | 'eyeOff' | 'edit' | 'pen' | 'record' | 'play' | 'pause' | 'stop'
  | 'skipBack' | 'skipForward' | 'save' | 'folder' | 'file' | 'upload' | 'download' | 'music'
  | 'image' | 'layers' | 'project' | 'inspector' | 'timeline' | 'arrows' | 'events' | 'keyframe'
  | 'search' | 'plus' | 'minus' | 'trash' | 'copy' | 'lock' | 'unlock' | 'chevronDown'
  | 'chevronRight' | 'close' | 'check' | 'warning' | 'info' | 'palette' | 'camera' | 'sparkles'
  | 'person' | 'background' | 'shader' | 'particles' | 'flash' | 'pulse' | 'bounce' | 'speed'
  | 'bpm' | 'volume' | 'zoom' | 'shake' | 'skin' | 'text' | 'title' | 'shapes' | 'grid' | 'move'
  | 'cursor' | 'clock' | 'refresh' | 'external' | 'sliders' | 'layout' | 'maximize' | 'minimize'
  | 'hand'
  | 'wand' | 'flag' | 'list' | 'heart' | 'bolt' | 'diamond' | 'circle' | 'triangle' | 'star'
  | 'window' | 'auto' | 'keyboard' | 'monitor' | 'sun' | 'moon' | 'puzzle' | 'gamepad' | 'arrow'
  | 'hold' | 'mine' | 'undo' | 'redo' | 'wave' | 'bars' | 'spectrum' | 'difficultyEasy'
  | 'difficultyNormal' | 'difficultyHard' | 'difficultyConvert' | 'difficultyExpert' | 'scene';

const P: Record<EditorIconName, React.ReactNode> = {
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.09a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.09a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51 1Z" /></>,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="m3 3 18 18" /><path d="M10.6 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17.7 17.7 0 0 1-3.2 4.2" /><path d="M6.6 6.7A17.6 17.6 0 0 0 2 12s3.6 7 10 7a10.2 10.2 0 0 0 4.3-.9" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
  edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
  pen: <><path d="m15 5 4 4" /><path d="M13 7 4 16v4h4l9-9" /><path d="M16 4a2.8 2.8 0 0 1 4 4l-1 1-4-4Z" /></>,
  record: <circle cx="12" cy="12" r="7" fill="currentColor" />,
  play: <path d="m7 4 13 8-13 8Z" fill="currentColor" />,
  pause: <><rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" /><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" /></>,
  stop: <rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" />,
  skipBack: <><path d="M19 20 9 12l10-8Z" fill="currentColor" /><path d="M5 4v16" /></>,
  skipForward: <><path d="m5 4 10 8-10 8Z" fill="currentColor" /><path d="M19 4v16" /></>,
  save: <><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" /><path d="M7 3v6h9V3" /><path d="M7 21v-7h10v7" /></>,
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6" /></>,
  upload: <><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></>,
  download: <><path d="M12 4v12" /><path d="m7 11 5 5 5-5" /><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></>,
  music: <><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
  layers: <><path d="m12 2 10 5-10 5L2 7Z" /><path d="m2 12 10 5 10-5" /><path d="m2 17 10 5 10-5" /></>,
  project: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18" /><path d="M8 4v5" /></>,
  inspector: <><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /><path d="M11 8v6M8 11h6" /></>,
  timeline: <><path d="M3 5v14" /><path d="M7 5v9" /><path d="M11 5v14" /><path d="M15 5v7" /><path d="M19 5v14" /></>,
  arrows: <><path d="M12 3v18" /><path d="m6 9 6-6 6 6" /><path d="m6 15 6 6 6-6" /></>,
  events: <><path d="M13 2 4 14h7l-1 8 10-13h-7Z" /></>,
  keyframe: <path d="m12 3 9 9-9 9-9-9Z" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  trash: <><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="m6 7 1 14h10l1-14" /><path d="M10 11v6M14 11v6" /></>,
  copy: <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  unlock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 7.5-2" /></>,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  close: <path d="M18 6 6 18M6 6l12 12" />,
  check: <path d="m5 12 4 4L19 6" />,
  warning: <><path d="M12 3 2 21h20Z" /><path d="M12 9v5M12 17v.01" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" /></>,
  palette: <><circle cx="12" cy="12" r="9" /><circle cx="8" cy="9" r="1" fill="currentColor" /><circle cx="12" cy="7" r="1" fill="currentColor" /><circle cx="16" cy="9" r="1" fill="currentColor" /><path d="M12 21a4 4 0 0 1 0-8 2 2 0 0 0 0-4" /></>,
  camera: <><path d="M4 8h3l2-2h6l2 2h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13" r="3" /></>,
  sparkles: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z" /><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z" /></>,
  person: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  background: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 16 9 10l4 4 3-3 5 5" /><circle cx="8" cy="8" r="1" /></>,
  shader: <><path d="M12 3 3 8l9 5 9-5Z" /><path d="m3 12 9 5 9-5" /><path d="m3 16 9 5 9-5" /></>,
  particles: <><circle cx="6" cy="7" r="1.5" fill="currentColor" /><circle cx="12" cy="4" r="1.5" fill="currentColor" /><circle cx="18" cy="8" r="1.5" fill="currentColor" /><circle cx="9" cy="14" r="1.5" fill="currentColor" /><circle cx="16" cy="15" r="1.5" fill="currentColor" /><circle cx="7" cy="20" r="1.5" fill="currentColor" /><circle cx="19" cy="20" r="1.5" fill="currentColor" /></>,
  flash: <path d="M13 2 4 14h7l-1 8 10-13h-7Z" />,
  pulse: <><circle cx="12" cy="12" r="3" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" /></>,
  bounce: <><path d="M3 18h18" /><path d="M6 18a6 6 0 0 1 12 0" /><path d="M12 6v4M10 8l2 2 2-2" /></>,
  speed: <><path d="M4 12a8 8 0 0 1 16 0" /><path d="m12 12 4-4" /><path d="M4 17h16" /></>,
  bpm: <><path d="M3 12h4l2-7 4 14 2-7h6" /></>,
  volume: <><path d="M4 9v6h4l5 4V5L8 9Z" /><path d="M16 8a5 5 0 0 1 0 8M19 5a9 9 0 0 1 0 14" /></>,
  zoom: <><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3M11 8v6M8 11h6" /></>,
  shake: <><rect x="8" y="8" width="8" height="8" rx="1" /><path d="M3 8v8M5 6v12M21 8v8M19 6v12" /></>,
  skin: <><path d="m12 3 4 4-4 4-4-4Z" /><path d="m12 13 4 4-4 4-4-4Z" /></>,
  text: <><path d="M5 6V4h14v2" /><path d="M12 4v16" /><path d="M9 20h6" /></>,
  title: <><path d="M4 5v3M4 5h16v3" /><path d="M12 5v14" /><path d="M9 19h6" /></>,
  shapes: <><rect x="3" y="3" width="8" height="8" rx="1" /><circle cx="17" cy="7" r="4" /><path d="m7 14 4 7H3Z" /><path d="m17 13 4 1-1 4-4-1Z" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  move: <><path d="M12 2v20M2 12h20" /><path d="m9 5 3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3" /></>,
  cursor: <path d="m4 3 7 17 2.5-6.5L20 11Z" />,
  hand: <><path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11" /><path d="M11 11V4.5a1.5 1.5 0 0 1 3 0V11" /><path d="M14 11V6a1.5 1.5 0 0 1 3 0v6" /><path d="M17 10.5V8a1.5 1.5 0 0 1 3 0v6.5a7 7 0 0 1-7 7h-1.2a6 6 0 0 1-4.8-2.4l-3.3-4.4a1.6 1.6 0 0 1 2.5-2l1.8 1.8" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  refresh: <><path d="M20 11a8 8 0 0 0-14-5L4 8" /><path d="M4 4v4h4" /><path d="M4 13a8 8 0 0 0 14 5l2-2" /><path d="M20 20v-4h-4" /></>,
  external: <><path d="M14 3h7v7" /><path d="M10 14 21 3" /><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5" /></>,
  sliders: <><path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h7M15 18h5" /><circle cx="16" cy="6" r="2" /><circle cx="8" cy="12" r="2" /><circle cx="13" cy="18" r="2" /></>,
  layout: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18M9 21V9" /></>,
  maximize: <><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" /></>,
  minimize: <><path d="M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5" /></>,
  wand: <><path d="m15 4 5 5L8 21l-5-5Z" /><path d="m13 6 5 5" /><path d="M5 3v3M3 5h4M19 15v3M17 17h4" /></>,
  flag: <><path d="M5 21V4" /><path d="M5 4c5-3 9 3 14 0v10c-5 3-9-3-14 0" /></>,
  list: <><path d="M8 6h13M8 12h13M8 18h13" /><circle cx="4" cy="6" r="1" fill="currentColor" /><circle cx="4" cy="12" r="1" fill="currentColor" /><circle cx="4" cy="18" r="1" fill="currentColor" /></>,
  heart: <path d="M12 21s-8-4.7-8-11a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 6.3-8 11-8 11Z" />,
  bolt: <path d="M13 2 4 14h7l-1 8 10-13h-7Z" />,
  diamond: <path d="m12 2 10 10-10 10L2 12Z" />,
  circle: <circle cx="12" cy="12" r="9" />,
  triangle: <path d="M12 3 2 21h20Z" />,
  star: <path d="m12 2 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1Z" />,
  window: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 8h18" /><circle cx="6.5" cy="6" r=".6" fill="currentColor" /><circle cx="9" cy="6" r=".6" fill="currentColor" /></>,
  auto: <><path d="M4 20V8l8-5 8 5v12" /><path d="m9 15 3-3 3 3" /><path d="M12 12v7" /></>,
  keyboard: <><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M18 13h.01M9 13h6M8 17h8" /></>,
  monitor: <><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" /></>,
  moon: <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.7 6.7 0 0 0 9.8 9.8Z" />,
  puzzle: <path d="M19 13h-2V8a2 2 0 0 0-2-2h-4V4a2 2 0 1 0-4 0v2H5a2 2 0 0 0-2 2v4h2a2 2 0 1 1 0 4H3v4a2 2 0 0 0 2 2h4v-2a2 2 0 1 1 4 0v2h4a2 2 0 0 0 2-2v-5h2a2 2 0 1 0 0-4Z" />,
  gamepad: <><rect x="2" y="7" width="20" height="11" rx="5" /><path d="M7 11v4M5 13h4M15 12h.01M18 14h.01" /></>,
  arrow: <><path d="M12 3v18" /><path d="m6 9 6-6 6 6" /></>,
  hold: <><path d="M12 4v16" /><path d="m7 8 5-5 5 5" /><path d="M5 20h14" /></>,
  mine: <><circle cx="12" cy="12" r="8" /><path d="m9 9 6 6M15 9l-6 6" /></>,
  undo: <><path d="M9 14 4 9l5-5" /><path d="M4 9h11a5 5 0 0 1 0 10h-2" /></>,
  redo: <><path d="m15 14 5-5-5-5" /><path d="M20 9H9a5 5 0 0 0 0 10h2" /></>,
  wave: <path d="M2 12c2-7 4-7 6 0s4 7 6 0 4-7 6 0 2 4 2 4" />,
  bars: <><path d="M4 20V10M9 20V4M14 20v-8M19 20V7" /></>,
  spectrum: <><path d="M3 18V9M7 18V5M11 18v-7M15 18V6M19 18v-5" /></>,
  difficultyEasy: <><path d="M5 19c8 0 14-4 14-14-8 0-14 4-14 14Z" /><path d="M5 19c3-5 7-8 11-10" /></>,
  difficultyNormal: <><circle cx="12" cy="12" r="8" /><path d="M9 12h.01M15 12h.01M9 16c2 1.5 4 1.5 6 0" /></>,
  difficultyHard: <path d="M12 22c4-2 7-5 7-10a7 7 0 0 0-14 0c0 3 2 5 3 6 0-2 1-3 2-4 0 3 1 5 2 8Z" />,
  difficultyConvert: <><path d="m12 2 2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8Z" /><circle cx="12" cy="12" r="2.2" /></>,
  difficultyExpert: <><path d="m3 8 4 3 5-6 5 6 4-3-2 11H5Z" /><path d="M5 19h14" /></>,
  scene: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="m3 15 4-4 4 4 3-3 7 6" /><circle cx="8" cy="8" r="1" fill="currentColor" /></>,
};

export function EditorIcon({
  name,
  size = 14,
  className = '',
  strokeWidth = 1.9,
}: {
  name: EditorIconName | string;
  size?: number;
  className?: string;
  strokeWidth?: number;
}) {
  const node = P[name as EditorIconName];
  if (!node) return <span className={className} style={{ width: size, height: size, display: 'inline-block' }} aria-hidden="true">•</span>;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {node}
    </svg>
  );
}

export const EVENT_ICON: Record<EventType, EditorIconName> = {
  scene_change: 'scene',
  background_change: 'background',
  note_skin_change: 'skin',
  bpm_change: 'bpm',
  shader: 'shader',
  bump: 'arrow',
  pulse: 'pulse',
  bounce: 'bounce',
  camera_shake: 'shake',
  camera_zoom: 'zoom',
  character_change: 'person',
  speed_change: 'speed',
  track_speed_change: 'speed',
  volume_change: 'volume',
  particle_effect: 'particles',
  flash: 'flash',
};

export const EVENT_GROUP_ICON: Record<string, EditorIconName> = {
  energia: 'bolt',
  camara: 'camera',
  escena: 'background',
  personaje: 'person',
  ritmo: 'bpm',
  notas: 'skin',
};

export const ELEMENT_KIND_ICON: Record<EditorElementKind, EditorIconName> = {
  rect: 'grid',
  circle: 'circle',
  triangle: 'triangle',
  diamond: 'diamond',
  star: 'star',
  ring: 'circle',
  arrow: 'arrow',
  text: 'text',
  title: 'title',
  image: 'image',
  shape: 'shapes',
  polygon: 'shapes',
  line: 'wave',
  path: 'pen',
  brush: 'edit',
};

export const DIFFICULTY_META: Record<LevelDifficulty, { label: string; tier: string; color: string; icon: EditorIconName; short: string }> = {
  Easy: { label: 'Acoustics', tier: 'Fácil', color: '#34d399', icon: 'difficultyEasy', short: 'FÁCIL' },
  Normal: { label: 'Tuning', tier: 'Normal', color: '#22d3ee', icon: 'difficultyNormal', short: 'NORMAL' },
  Hard: { label: 'Chorus', tier: 'Difícil', color: '#a78bfa', icon: 'difficultyHard', short: 'DIFÍCIL' },
  Convert: { label: 'Convert', tier: 'Muy difícil', color: '#f472b6', icon: 'difficultyConvert', short: 'MUY DIFÍCIL' },
  Expert: { label: 'Symphony', tier: 'Experto', color: '#f59e0b', icon: 'difficultyExpert', short: 'EXPERTO' },
  Unclassified: { label: 'Sin clasificar', tier: 'Sin clasificar', color: '#94a3b8', icon: 'info', short: 'SIN CLASIFICAR' },
};

export const ELEMENT_KIND_GLYPH: Record<EditorElementKind, string> = {
  rect: '▭',
  circle: '●',
  triangle: '▲',
  diamond: '◆',
  star: '★',
  ring: '◎',
  arrow: '➤',
  text: 'T',
  title: 'H1',
  image: '🖼',
  shape: '⬟',
  polygon: '⬠',
  line: '╱',
  path: '✎',
  brush: '🖌',
};

export const SPECTRUM_ICON: Record<string, EditorIconName> = {
  heat: 'spectrum',
  wave: 'wave',
  bars: 'bars',
};
