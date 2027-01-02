export type LevelDifficulty = 'Easy' | 'Normal' | 'Hard' | 'Convert' | 'Expert' | 'Unclassified';
export type NoteType = 'tap' | 'hold' | 'mine';
export type ArrowSkinId = string;

export interface LevelFileRefs {
  audio: string;
  banner: string;
  disc: string;
}

export interface LevelColors {
  primary: string;
  secondary: string;
  background: string;
  gradient: string;
}

export interface LevelStats {
  plays: number;
  downloads: number;
  likes: number;
  globalRecordScore: number;
  globalRecordUser: string;
}

export interface LevelConfig {
  formatVersion: string;
  id: string;
  title: string;
  artist: string;
  album: string;
  uploadedBy: string;
  uploadedById: string;
  verified: boolean;
  description: string;
  copyright: string;
  releaseDate: string;
  durationSec: number;
  bpm: number;
  offset: number;
  difficulty: LevelDifficulty;
  difficultyRating: number;
  safeForWork: boolean;
  colors: LevelColors;
  files: LevelFileRefs;
  stats: LevelStats;
  songs?: string[];
  /** URL del disco propio del nivel (independiente de la portada). */
  discUrl?: string;
  /** Multiplicador de velocidad de caída del chart para la complejidad jugada. */
  complexitySpeed?: number;
  /** Velocidad base del track (audio) para la complejidad jugada. */
  trackSpeed?: number;
  backgroundUrl?: string;
  /** Espera configurable tras el último chart antes de finalizar el nivel (1–8 s). */
  endDelaySec?: number;
}

// ── Editor profesional ─────────────────────────────────────────────────────
export type EditorEasing = 'linear' | 'ease_in' | 'ease_out' | 'ease_in_out' | 'bounce' | 'elastic';
export type EditorElementKind = 'rect' | 'circle' | 'triangle' | 'diamond' | 'star' | 'ring' | 'text' | 'title' | 'image' | 'arrow';

export interface EditorKeyframe {
  time: number;
  x?: number;
  y?: number;
  scale?: number;
  rotation?: number;
  opacity?: number;
  color?: string;
  speed?: number;
  trackSpeed?: number;
  easing?: EditorEasing;
}

export interface SpeedKeyframe {
  time: number;
  speed?: number;
  trackSpeed?: number;
  easing?: EditorEasing;
}

export interface EditorElement {
  id: string;
  name: string;
  kind: EditorElementKind;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  scale: number;
  opacity: number;
  color: string;
  stroke?: string;
  text?: string;
  fontSize?: number;
  imageUrl?: string;
  zIndex: number;
  visible: boolean;
  locked?: boolean;
  startTime: number;
  endTime: number;
  keyframes: EditorKeyframe[];
}

export type NoteTriggerType =
  | 'pulse'
  | 'bounce'
  | 'flash'
  | 'particle_effect'
  | 'shader'
  | 'camera_shake'
  | 'camera_zoom'
  | 'character_change'
  | 'background_change'
  | 'sound'
  | 'combo_bonus';

export interface NoteTriggerEvent {
  type: NoteTriggerType;
  data?: string | number;
  intensity?: number;
  duration?: number;
  target?: string;
  fadeIn?: number;
  fadeOut?: number;
}

export interface ChartNote {
  time: number;
  lane: number;
  type: NoteType;
  endTime?: number;
  /** Efectos exactos cuando el jugador acierta esta flecha. */
  hitEvents?: NoteTriggerEvent[];
  /** Efectos exactos cuando esta flecha se falla (no se pulsa a tiempo). */
  missEvents?: NoteTriggerEvent[];
  /** Skin específica para esta flecha (opcional). */
  skin?: string;
}

export interface ChartVariantData {
  notes: ChartNote[];
  events?: LevelEvent[];
  elements?: EditorElement[];
  offset?: number;
  /** Velocidad de caída (chart) propia de esta complejidad. */
  speed?: number;
  /** Velocidad base del track (audio) para esta complejidad. */
  trackSpeed?: number;
}

export interface ChartData {
  formatVersion: string;
  offset: number;
  notes: ChartNote[];
  /** Eventos visuales/de juego del chart (pulse, bounce, cambios de fondo…). */
  events?: LevelEvent[];
  /** Elementos gráficos/títulos con capas z-index y keyframes. */
  elements?: EditorElement[];
  /** Chartes alternativos por complejidad (easy/normal/hard). */
  variants?: Partial<Record<'easy' | 'normal' | 'hard' | 'expert', ChartVariantData>>;
  /** Keyframes globales de velocidad (chart y track) con easing. */
  speedKeyframes?: SpeedKeyframe[];
  meta?: {
    complexity?: 'easy' | 'normal' | 'hard' | 'expert';
    difficultyRating?: number;
    speed?: number;
    trackSpeed?: number;
    safeForWork?: boolean;
    tags?: string[];
    editorVersion?: string;
    snapBeats?: number;
    [key: string]: unknown;
  };
}

export type EventType =
  | 'scene_change'
  | 'background_change'
  | 'note_skin_change'
  | 'bpm_change'
  | 'shader'
  | 'bump'
  | 'pulse'
  | 'bounce'
  | 'camera_shake'
  | 'camera_zoom'
  | 'character_change'
  | 'speed_change'
  | 'track_speed_change'
  | 'volume_change'
  | 'particle_effect'
  | 'flash';

export interface LevelEvent {
  id?: string;
  time: number;
  type: EventType;
  data: string | number;
  duration?: number;
  easing?: EditorEasing;
  lane?: number;
  label?: string;
  color?: string;
  /** Elemento objetivo para pulse/bounce/flash (all, background, arrows). */
  target?: string;
  /** Segundos de transición de entrada para background_change. */
  fadeIn?: number;
  /** Segundos de transición de salida para background_change. */
  fadeOut?: number;
}

export interface EventsData {
  formatVersion: string;
  events: LevelEvent[];
}

export interface LevelPack {
  id: string;
  name: string;
  description: string;
  coverUrl: string;
  songIds: string[];
}

export interface LevelManifest {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  bpm: number;
  difficulty: LevelDifficulty;
  difficultyRating: number;
  uploadedBy: string;
  verified: boolean;
  safeForWork: boolean;
  colors: LevelColors;
  coverUrl: string;
}

export const LEVEL_FORMAT_VERSION = '1.0';
