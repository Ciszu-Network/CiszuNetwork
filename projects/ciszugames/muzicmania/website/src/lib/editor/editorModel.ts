import type { Track } from '@/data/tracks';
import type {
  ChartData,
  ChartNote,
  AutoEventConfig,
  EditorAutomation,
  EditorColumnConfig,
  EditorEasing,
  EditorElement,
  EditorElementKind,
  EditorGroup,
  EditorKeyframe,
  EditorLayer,
  EditorScene,
  EventCondition,
  EventScope,
  EventType,
  HudConfig,
  LevelDifficulty,
  LevelEvent,
  NoteTriggerEvent,
  NoteTriggerType,
  NoteType,
  SpeedKeyframe,
} from '@/types/level';
import { scanEditorContent, type PolicyScanResult } from '@/lib/contentPolicy';
import { normalizeUnlockInstruction, normalizeUnlockRequirements, type UnlockInstruction, type UnlockRequirements } from '@/lib/albums/albumMode';

export type ChartComplexityId = 'easy' | 'normal' | 'hard' | 'expert';
export type EditorSnapshot = Omit<EditorProjectState, 'status' | 'publishedAt' | 'updatedAt'>;

export interface CustomLevelSummary {
  id: string;
  user_id: string;
  title: string;
  description: string;
  track_id: string;
  difficulty: LevelDifficulty;
  bpm: number;
  chart_offset: number;
  status: 'draft' | 'published';
  archived: boolean;
  plays: number;
  likes: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  official?: boolean;
  official_slot?: string | null;
  artist?: string;
  artist_user_id?: string | null;
  author?: string;
  uploaded_by?: string | null;
  complexity?: string | null;
  difficultyRating?: number | null;
  deleted_at?: string | null;
  tags?: string[] | null;
  album_id?: string | null;
  audio_url?: string | null;
  cover_url?: string | null;
  disc_url?: string | null;
  easy_speed?: number | null;
  normal_speed?: number | null;
  hard_speed?: number | null;
  duration_sec?: number;
  source_url?: string | null;
  license?: string | null;
  license_url?: string | null;
  unlock_by_order?: boolean | null;
  unlock_requirements?: UnlockRequirements | null;
  unlock_by_instruction?: UnlockInstruction | null;
  album?: {
    id: string;
    name: string;
    visibility?: string;
    cover_url?: string | null;
    user_id?: string;
  } | null;
  publisher?: {
    id: string;
    username?: string | null;
    display_name?: string | null;
    avatar_url?: string | null;
  } | null;
}

export interface CustomLevelDetail extends CustomLevelSummary {
  chart: ChartData;
}

export interface EditorRecording {
  id: string;
  label: string;
  start: number;
  end: number;
  createdAt: string;
  notes: ChartNote[];
}

export interface EditorChartVariant {
  notes: ChartNote[];
  events: LevelEvent[];
  elements: EditorElement[];
  speed?: number;
  trackSpeed?: number;
}

export interface EditorProjectState {
  id: string | null;
  title: string;
  description: string;
  trackId: string;
  difficulty: LevelDifficulty;
  difficultyRating?: number;
  bpm: number;
  chartOffset: number;
  complexity: ChartComplexityId;
  /** Chartes de las demás complejidades (slots de charteo). */
  variants?: Partial<Record<ChartComplexityId, EditorChartVariant>>;
  tags: string[];
  status: 'draft' | 'published';
  archived: boolean;
  official: boolean;
  officialSlot: string | null;
  artist: string;
  artistLocked: boolean;
  /** Perfil real enlazado como artista/autor del track (null = autor genérico). */
  artistUserId: string | null;
  albumId: string | null;
  unlockByOrder: boolean;
  unlockRequirements: UnlockRequirements;
  unlockByInstruction: UnlockInstruction;
  audioUrl: string;
  coverUrl: string;
  discUrl: string;
  backgroundUrl: string;
  /** Espera tras el último chart antes de terminar el nivel (1–8 s, default 2.3). */
  endDelaySec: number;
  /** Velocidad de caída (chart) de la complejidad actual. */
  chartSpeed: number;
  /** Velocidad base del track (audio) 1.0 = normal. */
  trackSpeed: number;
  /** Keyframes globales de velocidad (chart/audio) con easing. */
  speedKeyframes: SpeedKeyframe[];
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  durationSec: number;
  publishedAt: string | null;
  updatedAt: string | null;
  notes: ChartNote[];
  events: LevelEvent[];
  elements: EditorElement[];
  /** Escena: capas, grupos, columnas, HUD y automatizaciones. */
  scene: EditorScene;
  recordings: EditorRecording[];
  createdAt?: string | null;
}

export type EditorSpecialSelection =
  | { kind: 'column'; lane: number }
  | { kind: 'hudPanel'; panel: import('@/types/level').HudPanelId }
  | { kind: 'group'; id: string }
  | { kind: 'layer'; id: string };

export const GAMEPLAY_GROUP_ID = 'gameplay_root';
export const GAMEPLAY_LAYER_ID = 'layer_gameplay';
export const CHART_LAYER_ID = 'layer_chart';
export const HUD_LAYER_ID = 'layer_hud';
export const HUD_GROUP_ID = 'group_hud';
export const ARROWS_GROUP_ID = 'group_arrows';

export const HUD_PANEL_DEFS: Array<{ id: import('@/types/level').HudPanelId; label: string; description: string }> = [
  { id: 'song', label: 'Canción', description: 'Portada, disco, título, autor y publicador' },
  { id: 'score', label: 'Puntuación', description: 'Partitura actual' },
  { id: 'combo', label: 'Combo', description: 'Combo activo' },
  { id: 'maxCombo', label: 'Combo máximo', description: 'Mejor combo de la partida' },
  { id: 'kps', label: 'KPS', description: 'Pulsaciones por segundo' },
  { id: 'mistakes', label: 'Errores', description: 'Contador de errores' },
  { id: 'accuracy', label: 'Precisión', description: 'Porcentaje de precisión' },
  { id: 'hits', label: 'Aciertos', description: 'Desglose Perfect / Great / Good / Meh / Bad / Very Bad / Miss' },
  { id: 'progress', label: 'Progreso', description: 'Progreso del chart y flechas acertadas' },
  { id: 'record', label: 'Récord personal', description: 'Mejor puntuación personal' },
  { id: 'life', label: 'Vida', description: 'Barra de vida inferior' },
  { id: 'tempo', label: 'Tempo / duración', description: 'Barra de duración inferior' },
];

export function defaultHudPanelConfig(): import('@/types/level').HudPanelConfig {
  return { opacity: 1, x: 0, y: 0, scale: 1, rotation: 0 };
}

export function createDefaultHudPanels(): Record<import('@/types/level').HudPanelId, import('@/types/level').HudPanelConfig> {
  return Object.fromEntries(HUD_PANEL_DEFS.map((def) => [def.id, defaultHudPanelConfig()])) as Record<import('@/types/level').HudPanelId, import('@/types/level').HudPanelConfig>;
}

export function createDefaultColumns(): EditorColumnConfig[] {
  return [0, 1, 2, 3].map((lane) => ({
    lane,
    name: `Columna ${lane + 1}`,
    visible: true,
    opacity: 1,
    rotation: 0,
    offsetX: 0,
    offsetY: 0,
    scale: 1,
    speed: 1,
    color: null,
    keyframes: [],
  }));
}

export function createDefaultHud(): HudConfig {
  return { visible: true, opacity: 1, scale: 1, x: 0, y: 0, rotation: 0, showScore: true, showLife: true, showCombo: true, showSongInfo: true, panels: createDefaultHudPanels() };
}

export function createDefaultAutomation(): EditorAutomation {
  return {
    bounce: { enabled: false, intensity: 0.6, duration: 0.35, guide: 'musical', magnitude: 0.06 },
    pulse: { enabled: false, intensity: 0.5, duration: 0.4, guide: 'musical', magnitude: 0.1 },
    flash: { enabled: false, intensity: 0.4, duration: 0.25, guide: 'pattern', color: '#ffffff' },
    autoWait: { enabled: false, intensity: 1, duration: 0.35, guide: 'pattern', inSec: 0.4, outSec: 0.5, lookaheadSec: 3, fadeSec: 0.35 },
  };
}

export function createDefaultScene(): EditorScene {
  return {
    layers: [
      { id: GAMEPLAY_LAYER_ID, name: 'Gameplay', kind: 'gameplay', order: -1000, system: true, editable: false, opacity: 1, visible: true },
      { id: CHART_LAYER_ID, name: 'Espectro de flechas', kind: 'chart', parentId: GAMEPLAY_LAYER_ID, order: 0, system: true, editable: false, opacity: 1, visible: true },
      { id: HUD_LAYER_ID, name: 'GUI', kind: 'hud', parentId: GAMEPLAY_LAYER_ID, order: 1000, system: true, editable: false, opacity: 1, visible: true, mask: false },
    ],
    groups: [
      { id: GAMEPLAY_GROUP_ID, name: 'Gameplay', root: true, system: true, x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, layerId: GAMEPLAY_LAYER_ID },
      { id: ARROWS_GROUP_ID, name: 'Flechas', system: true, x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, parentId: GAMEPLAY_GROUP_ID, layerId: CHART_LAYER_ID },
      { id: HUD_GROUP_ID, name: 'GUI', system: true, x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, parentId: GAMEPLAY_GROUP_ID, layerId: HUD_LAYER_ID },
    ],
    columns: createDefaultColumns(),
    hud: createDefaultHud(),
    automation: createDefaultAutomation(),
  };
}

export function normalizeScene(raw: unknown): EditorScene {
  const base = createDefaultScene();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Record<string, unknown>;
  const layersRaw = Array.isArray(data.layers) ? data.layers : [];
  const groupsRaw = Array.isArray(data.groups) ? data.groups : [];
  const columnsRaw = Array.isArray(data.columns) ? data.columns : [];
  const hudRaw = data.hud && typeof data.hud === 'object' ? data.hud as Record<string, unknown> : {};
  const autoRaw = data.automation && typeof data.automation === 'object' ? data.automation as Record<string, unknown> : {};
  const layers = base.layers.map((layer) => {
    const found = layersRaw.find((entry: any) => entry && entry.id === layer.id) as Record<string, unknown> | undefined;
    return found ? { ...layer, ...found, kind: layer.kind, name: layer.name, system: true, editable: false, mask: false, order: layer.order } : layer;
  });
  for (const entry of layersRaw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const id = String(row.id ?? '').trim();
    if (!id || layers.some((layer) => layer.id === id)) continue;
    if (layers.length >= 40) break;
    const kind = ['graphics', 'vector', 'raster'].includes(String(row.kind)) ? String(row.kind) as EditorLayer['kind'] : 'graphics';
    layers.push({
      id,
      name: String(row.name ?? 'Capa').slice(0, 80),
      kind,
      parentId: row.parentId ? String(row.parentId) : GAMEPLAY_LAYER_ID,
      locked: Boolean(row.locked),
      visible: row.visible !== false,
      opacity: Number.isFinite(Number(row.opacity)) ? Math.max(0, Math.min(1, Number(row.opacity))) : 1,
      blendMode: typeof row.blendMode === 'string' ? row.blendMode : undefined,
      filters: row.filters && typeof row.filters === 'object' ? row.filters as EditorLayer['filters'] : undefined,
      order: Number.isFinite(Number(row.order)) ? Number(row.order) : 10 + layers.length,
      vector: row.vector === true || kind === 'vector',
      mask: row.mask === true,
    });
  }
  layers.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const groups: EditorGroup[] = base.groups.map((group) => ({ ...group }));
  for (const entry of groupsRaw) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const id = String(row.id ?? '').trim();
    if (!id) continue;
    const existingIndex = groups.findIndex((group) => group.id === id);
    const isSystem = existingIndex >= 0 && groups[existingIndex].system;
    if (isSystem) continue;
    if (groups.length >= 300) break;
    groups.push({
      id,
      name: String(row.name ?? 'Grupo').slice(0, 80),
      parentId: row.parentId ? String(row.parentId) : GAMEPLAY_GROUP_ID,
      layerId: row.layerId ? String(row.layerId) : undefined,
      locked: Boolean(row.locked),
      visible: row.visible !== false,
      x: Number.isFinite(Number(row.x)) ? Number(row.x) : 0,
      y: Number.isFinite(Number(row.y)) ? Number(row.y) : 0,
      scale: Number.isFinite(Number(row.scale)) ? Math.max(0.05, Math.min(20, Number(row.scale))) : 1,
      rotation: Number.isFinite(Number(row.rotation)) ? Number(row.rotation) : 0,
      opacity: Number.isFinite(Number(row.opacity)) ? Math.max(0, Math.min(1, Number(row.opacity))) : 1,
      keyframes: Array.isArray(row.keyframes) ? row.keyframes as EditorKeyframe[] : [],
      system: false,
    });
  }
  for (const sys of base.groups) {
    if (!groups.some((group) => group.id === sys.id)) groups.push(sys);
  }
  const columns = base.columns.map((def) => {
    const found = columnsRaw.find((entry: any) => entry && Number(entry.lane) === def.lane) as Record<string, unknown> | undefined;
    if (!found) return def;
    return {
      ...def,
      ...(typeof found.name === 'string' ? { name: found.name.slice(0, 60) } : {}),
      visible: found.visible !== false,
      opacity: Number.isFinite(Number(found.opacity)) ? Math.max(0, Math.min(1, Number(found.opacity))) : 1,
      rotation: Number.isFinite(Number(found.rotation)) ? Number(found.rotation) : 0,
      offsetX: Number.isFinite(Number(found.offsetX)) ? Number(found.offsetX) : 0,
      offsetY: Number.isFinite(Number(found.offsetY)) ? Number(found.offsetY) : 0,
      scale: Number.isFinite(Number(found.scale)) ? Math.max(0.05, Math.min(10, Number(found.scale))) : 1,
      speed: Number.isFinite(Number(found.speed)) ? Math.max(0.25, Math.min(4, Number(found.speed))) : 1,
      color: typeof found.color === 'string' && found.color ? found.color : null,
      blendMode: typeof found.blendMode === 'string' ? found.blendMode : undefined,
      filters: found.filters && typeof found.filters === 'object' ? found.filters as EditorColumnConfig['filters'] : undefined,
      keyframes: Array.isArray(found.keyframes) ? found.keyframes as EditorColumnConfig['keyframes'] : [],
    };
  });
  const panelsRaw = hudRaw.panels && typeof hudRaw.panels === 'object' ? hudRaw.panels as Record<string, unknown> : {};
  const panels = Object.fromEntries(HUD_PANEL_DEFS.map((def) => {
    const source = panelsRaw[def.id] && typeof panelsRaw[def.id] === 'object' ? panelsRaw[def.id] as Record<string, unknown> : {};
    return [def.id, {
      opacity: Number.isFinite(Number(source.opacity)) ? Math.max(0, Math.min(1, Number(source.opacity))) : 1,
      x: Number.isFinite(Number(source.x)) ? Number(source.x) : 0,
      y: Number.isFinite(Number(source.y)) ? Number(source.y) : 0,
      scale: Number.isFinite(Number(source.scale)) ? Math.max(0.05, Math.min(5, Number(source.scale))) : 1,
      rotation: Number.isFinite(Number(source.rotation)) ? Number(source.rotation) : 0,
    }];
  })) as HudConfig['panels'];
  const hud: HudConfig = {
    ...base.hud,
    visible: true,
    opacity: Number.isFinite(Number(hudRaw.opacity)) ? Math.max(0, Math.min(1, Number(hudRaw.opacity))) : 1,
    scale: Number.isFinite(Number(hudRaw.scale)) ? Math.max(0.1, Math.min(5, Number(hudRaw.scale))) : 1,
    x: Number.isFinite(Number(hudRaw.x)) ? Number(hudRaw.x) : 0,
    y: Number.isFinite(Number(hudRaw.y)) ? Number(hudRaw.y) : 0,
    rotation: Number.isFinite(Number(hudRaw.rotation)) ? Number(hudRaw.rotation) : 0,
    showScore: true,
    showLife: true,
    showCombo: true,
    showSongInfo: true,
    panels,
  };
  const autoDefaults = createDefaultAutomation();
  const normalizeAuto = (key: keyof EditorAutomation): AutoEventConfig => {
    const fallback = autoDefaults[key];
    const source = autoRaw[key] && typeof autoRaw[key] === 'object' ? autoRaw[key] as Record<string, unknown> : {};
    return {
      ...fallback,
      enabled: source.enabled === true,
      intensity: Number.isFinite(Number(source.intensity)) ? Math.max(0, Math.min(4, Number(source.intensity))) : fallback.intensity,
      duration: Number.isFinite(Number(source.duration)) ? Math.max(0.05, Math.min(10, Number(source.duration))) : fallback.duration,
      guide: ['musical', 'generative', 'pattern'].includes(String(source.guide)) ? String(source.guide) as AutoEventConfig['guide'] : fallback.guide,
      magnitude: Number.isFinite(Number(source.magnitude)) ? Math.max(0, Math.min(2, Number(source.magnitude))) : fallback.magnitude,
      color: typeof source.color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(source.color) ? source.color : fallback.color,
      inSec: Number.isFinite(Number(source.inSec)) ? Math.max(0, Math.min(10, Number(source.inSec))) : fallback.inSec,
      outSec: Number.isFinite(Number(source.outSec)) ? Math.max(0, Math.min(10, Number(source.outSec))) : fallback.outSec,
      lookaheadSec: Number.isFinite(Number(source.lookaheadSec)) ? Math.max(0.5, Math.min(20, Number(source.lookaheadSec))) : fallback.lookaheadSec,
      fadeSec: Number.isFinite(Number(source.fadeSec)) ? Math.max(0.05, Math.min(5, Number(source.fadeSec))) : fallback.fadeSec,
    };
  };
  return {
    layers,
    groups,
    columns,
    hud,
    automation: {
      bounce: normalizeAuto('bounce'),
      pulse: normalizeAuto('pulse'),
      flash: normalizeAuto('flash'),
      autoWait: normalizeAuto('autoWait'),
    },
  };
}

export interface ImportedProjectResult {
  project?: EditorProjectState;
  error?: string;
  policy?: PolicyScanResult;
}

export interface ComplexityPreset {
  id: ChartComplexityId;
  label: string;
  short: string;
  color: string;
  snapBeats: number;
  densityBeats: number;
  /** Multiplicador de velocidad de caída (chart) por defecto para esta complejidad. */
  speed: number;
  description: string;
}

export const COMPLEXITY_PRESETS: Record<ChartComplexityId, ComplexityPreset> = {
  easy: {
    id: 'easy',
    label: 'Fácil',
    short: 'FÁCIL',
    color: '#34d399',
    snapBeats: 1,
    densityBeats: 2,
        speed: 0.85,
description: 'Cuadrícula por pulso completo, notas cada 2 tiempos y holds largos.',
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    short: 'NORMAL',
    color: '#38bdf8',
    snapBeats: 0.5,
    densityBeats: 1,
        speed: 1,
description: 'Medio tiempo, notas por pulso y holds ocasionales.',
  },
  hard: {
    id: 'hard',
    label: 'Difícil',
    short: 'DIFÍCIL',
    color: '#f97316',
    snapBeats: 0.25,
    densityBeats: 0.5,
        speed: 1.2,
description: 'Subdivisión de corcheas, mayor densidad y minas puntuales.',
  },
  expert: {
    id: 'expert',
    label: 'Experto',
    short: 'EXPERTO',
    color: '#f43f5e',
    snapBeats: 0.125,
    densityBeats: 0.5,
        speed: 1.35,
description: 'Máxima precisión: semicorcheas, patrones rápidos y holds cortos.',
  },
};

export const COMPLEXITY_LIST: ComplexityPreset[] = Object.values(COMPLEXITY_PRESETS);
export const CHART_SLOT_COMPLEXITIES: ComplexityPreset[] = COMPLEXITY_LIST.filter((item) => item.id !== 'expert');

export function difficultyRatingForDifficulty(difficulty: LevelDifficulty): number {
  switch (difficulty) {
    case 'Easy': return 2;
    case 'Normal': return 5;
    case 'Hard': return 9;
    case 'Convert': return 12;
    case 'Expert': return 16;
    default: return 0;
  }
}

export function complexityForDifficulty(difficulty: LevelDifficulty): ChartComplexityId {
  switch (difficulty) {
    case 'Easy': return 'easy';
    case 'Normal': return 'normal';
    case 'Hard':
    case 'Convert': return 'hard';
    case 'Expert': return 'expert';
    default: return 'normal';
  }
}

export function difficultyForComplexity(complexity: ChartComplexityId): LevelDifficulty {
  switch (complexity) {
    case 'easy': return 'Easy';
    case 'normal': return 'Normal';
    case 'hard': return 'Hard';
    default: return 'Expert';
  }
}

export interface ElementKindDef {
  kind: EditorElementKind;
  label: string;
  glyph: string;
  defaultWidth: number;
  defaultHeight: number;
  defaultColor: string;
  defaultText?: string;
}

export const ELEMENT_KIND_DEFS: ElementKindDef[] = [
  { kind: 'rect', label: 'Rectángulo', glyph: '▭', defaultWidth: 180, defaultHeight: 100, defaultColor: '#22d3ee' },
  { kind: 'circle', label: 'Círculo', glyph: '●', defaultWidth: 120, defaultHeight: 120, defaultColor: '#a855f7' },
  { kind: 'triangle', label: 'Triángulo', glyph: '▲', defaultWidth: 130, defaultHeight: 120, defaultColor: '#f472b6' },
  { kind: 'diamond', label: 'Rombo', glyph: '◆', defaultWidth: 120, defaultHeight: 120, defaultColor: '#facc15' },
  { kind: 'star', label: 'Estrella', glyph: '★', defaultWidth: 130, defaultHeight: 130, defaultColor: '#fde047' },
  { kind: 'ring', label: 'Anillo', glyph: '◎', defaultWidth: 140, defaultHeight: 140, defaultColor: '#34d399' },
  { kind: 'arrow', label: 'Flecha gráfica', glyph: '➤', defaultWidth: 140, defaultHeight: 140, defaultColor: '#ff33cc' },
  { kind: 'text', label: 'Texto', glyph: 'T', defaultWidth: 320, defaultHeight: 70, defaultColor: '#ffffff', defaultText: 'Texto del nivel' },
  { kind: 'title', label: 'Título', glyph: 'H1', defaultWidth: 520, defaultHeight: 110, defaultColor: '#00e5ff', defaultText: 'TÍTULO DEL NIVEL' },
  { kind: 'image', label: 'Imagen', glyph: '🖼', defaultWidth: 220, defaultHeight: 160, defaultColor: '#94a3b8' },
  { kind: 'shape', label: 'Figura', glyph: '⬟', defaultWidth: 150, defaultHeight: 150, defaultColor: '#f472b6' },
  { kind: 'polygon', label: 'Polígono', glyph: '⬠', defaultWidth: 150, defaultHeight: 150, defaultColor: '#22d3ee' },
  { kind: 'line', label: 'Línea', glyph: '╱', defaultWidth: 200, defaultHeight: 60, defaultColor: '#ffffff' },
  { kind: 'path', label: 'Vector', glyph: '✎', defaultWidth: 200, defaultHeight: 160, defaultColor: '#a855f7' },
  { kind: 'brush', label: 'Pincel', glyph: '🖌', defaultWidth: 180, defaultHeight: 120, defaultColor: '#34d399' },
];

export type EventDataKind = 'number' | 'text' | 'color' | 'character' | 'background' | 'skin' | 'shader' | 'particle';

export interface EventTypeDef {
  type: EventType;
  label: string;
  group: 'ritmo' | 'energia' | 'escena' | 'personaje' | 'camara' | 'notas';
  color: string;
  dataKind: EventDataKind;
  defaultData: string | number;
  defaultDuration: number;
  hint: string;
}

export const EVENT_TYPE_DEFS: EventTypeDef[] = [
  { type: 'pulse', label: 'Pulse', group: 'energia', color: '#22d3ee', dataKind: 'number', defaultData: 1, defaultDuration: 0.35, hint: 'Pulso de brillo/escala del escenario. Dato: intensidad 0.1–3.' },
  { type: 'bounce', label: 'Bounce', group: 'energia', color: '#a855f7', dataKind: 'number', defaultData: 1, defaultDuration: 0.45, hint: 'Rebote vertical del escenario. Dato: intensidad 0.1–3.' },
  { type: 'flash', label: 'Flash', group: 'energia', color: '#ffffff', dataKind: 'color', defaultData: '#ffffff', defaultDuration: 0.25, hint: 'Destello de pantalla. Dato: color hexadecimal.' },
  { type: 'shader', label: 'Shader', group: 'escena', color: '#818cf8', dataKind: 'shader', defaultData: 'neon', defaultDuration: 2, hint: 'Capa de shader/overlay: neon, retro, glitch, bloom, scanlines.' },
  { type: 'background_change', label: 'Cambio de fondo', group: 'escena', color: '#fb923c', dataKind: 'background', defaultData: '#0b1026', defaultDuration: 0, hint: 'Color hex, tema (aurora, sunset, ocean, galaxy…) o URL de imagen https del fondo.' },
  { type: 'scene_change', label: 'Cambio de escena', group: 'escena', color: '#f472b6', dataKind: 'text', defaultData: 'escena_1', defaultDuration: 0, hint: 'Identificador de escena personalizada.' },
  { type: 'character_change', label: 'Cambio de personaje', group: 'personaje', color: '#34d399', dataKind: 'character', defaultData: 'Neon Dancer', defaultDuration: 0, hint: 'Personaje futuro/actual que aparece en el escenario (nombre o id).' },
  { type: 'particle_effect', label: 'Partículas', group: 'energia', color: '#facc15', dataKind: 'particle', defaultData: 'aurora', defaultDuration: 1.2, hint: 'Estallido de partículas: aurora, confetti, ember, frost, galaxy.' },
  { type: 'camera_shake', label: 'Sacudida de cámara', group: 'camara', color: '#ef4444', dataKind: 'number', defaultData: 12, defaultDuration: 0.4, hint: 'Intensidad de shake en píxeles (1–60).' },
  { type: 'camera_zoom', label: 'Zoom de cámara', group: 'camara', color: '#60a5fa', dataKind: 'number', defaultData: 1.08, defaultDuration: 0.6, hint: 'Factor de zoom (0.7–1.5).' },
  { type: 'bump', label: 'Bump clásico', group: 'energia', color: '#f97316', dataKind: 'number', defaultData: 1, defaultDuration: 0.5, hint: 'Compatibilidad con eventos bump existentes.' },
  { type: 'speed_change', label: 'Velocidad de caída', group: 'ritmo', color: '#f43f5e', dataKind: 'number', defaultData: 1, defaultDuration: 0, hint: 'Multiplicador de velocidad de caída del chart (0.5–2.5). No cambia la canción.' },
  { type: 'track_speed_change', label: 'Velocidad del track', group: 'ritmo', color: '#fb7185', dataKind: 'number', defaultData: 1, defaultDuration: 0, hint: 'Multiplicador de velocidad del audio/canción (0.5–2.0). No cambia el chart.' },
  { type: 'bpm_change', label: 'BPM', group: 'ritmo', color: '#e879f9', dataKind: 'number', defaultData: 120, defaultDuration: 0, hint: 'Nuevo BPM efectivo (40–400).' },
  { type: 'volume_change', label: 'Volumen', group: 'ritmo', color: '#94a3b8', dataKind: 'number', defaultData: 1, defaultDuration: 0, hint: 'Volumen efectivo (0–1).' },
  { type: 'note_skin_change', label: 'Skin de flechas', group: 'notas', color: '#2dd4bf', dataKind: 'skin', defaultData: 'prism', defaultDuration: 0, hint: 'Cambia la skin visual de las flechas (id de ARROW_SKINS).' },
];

export const EVENT_TYPE_MAP: Record<EventType, EventTypeDef> = Object.fromEntries(
  EVENT_TYPE_DEFS.map((def) => [def.type, def]),
) as Record<EventType, EventTypeDef>;

export const EVENT_GROUPS: Array<{ id: EventTypeDef['group']; label: string; color: string }> = [
  { id: 'energia', label: 'Energía', color: '#22d3ee' },
  { id: 'camara', label: 'Cámara', color: '#60a5fa' },
  { id: 'escena', label: 'Escena / fondo', color: '#fb923c' },
  { id: 'personaje', label: 'Personaje', color: '#34d399' },
  { id: 'ritmo', label: 'Ritmo', color: '#e879f9' },
  { id: 'notas', label: 'Notas', color: '#2dd4bf' },
];

export const CHARACTER_OPTIONS: Array<{ id: string; label: string; description: string; color: string }> = [
  { id: 'Neon Dancer', label: 'Neon Dancer', description: 'Anfitriona neón clásica de MuzicMania', color: '#22d3ee' },
  { id: 'Prism Pilot', label: 'Prism Pilot', description: 'Piloto prismático del escenario', color: '#a855f7' },
  { id: 'Ciszubot', label: 'Ciszubot', description: 'Mascota robótica de Ciszu Network', color: '#ff33cc' },
  { id: 'MuzicMania', label: 'MuzicMania', description: 'Presentador oficial del juego', color: '#facc15' },
  { id: 'Autumn', label: 'Autumn', description: 'Anfitriona del evento de otoño', color: '#fb923c' },
  { id: 'Beach', label: 'Beach', description: 'Anfitriona del evento de verano', color: '#38bdf8' },
  { id: 'Christmas', label: 'Christmas', description: 'Anfitrión del evento navideño', color: '#f87171' },
  { id: 'Easter', label: 'Easter', description: 'Anfitrión del evento de Pascua', color: '#facc15' },
  { id: 'Festival', label: 'Festival', description: 'Anfitrión del evento de festival', color: '#f472b6' },
  { id: 'Flowers', label: 'Flowers', description: 'Anfitriona del evento floral', color: '#f9a8d4' },
  { id: 'Halloween', label: 'Halloween', description: 'Anfitrión del evento de Halloween', color: '#f97316' },
  { id: 'New Year', label: 'New Year', description: 'Anfitrión de año nuevo', color: '#fde047' },
  { id: 'School', label: 'School', description: 'Anfitrión del evento escolar', color: '#60a5fa' },
  { id: 'Spring', label: 'Spring', description: 'Anfitriona de primavera', color: '#34d399' },
  { id: 'Summer', label: 'Summer', description: 'Anfitriona de verano', color: '#fbbf24' },
  { id: 'Valentine', label: 'Valentine', description: 'Anfitriona de San Valentín', color: '#fb7185' },
];

export const BACKGROUND_THEMES = [
  { id: 'aurora', label: 'Aurora', from: '#062033', to: '#180a38' },
  { id: 'sunset', label: 'Atardecer', from: '#2a1206', to: '#2a0820' },
  { id: 'ocean', label: 'Océano', from: '#041a2a', to: '#081a34' },
  { id: 'galaxy', label: 'Galaxia', from: '#100a2e', to: '#290b37' },
  { id: 'toxic', label: 'Tóxico', from: '#071a10', to: '#132004' },
  { id: 'crimson', label: 'Carmesí', from: '#25060b', to: '#1a0514' },
  { id: 'neon', label: 'Neón', from: '#06152e', to: '#1b0733' },
] as const;

export interface NoteTriggerDef {
  type: NoteTriggerType;
  label: string;
  defaultData?: string | number;
  defaultDuration: number;
}

export const NOTE_TRIGGER_DEFS: NoteTriggerDef[] = [
  { type: 'pulse', label: 'Pulse', defaultDuration: 0.35 },
  { type: 'bounce', label: 'Bounce', defaultDuration: 0.45 },
  { type: 'flash', label: 'Flash', defaultData: '#ffffff', defaultDuration: 0.25 },
  { type: 'particle_effect', label: 'Partículas', defaultData: 'aurora', defaultDuration: 0.8 },
  { type: 'shader', label: 'Shader', defaultData: 'neon', defaultDuration: 1.2 },
  { type: 'camera_shake', label: 'Sacudida', defaultData: 10, defaultDuration: 0.35 },
  { type: 'camera_zoom', label: 'Zoom', defaultData: 1.06, defaultDuration: 0.5 },
  { type: 'character_change', label: 'Cambiar personaje', defaultData: 'Neon Dancer', defaultDuration: 0 },
  { type: 'background_change', label: 'Cambiar fondo', defaultData: '#0b1026', defaultDuration: 0 },
  { type: 'sound', label: 'Sonido', defaultData: 'hit', defaultDuration: 0 },
  { type: 'combo_bonus', label: 'Bonus de combo', defaultData: 1, defaultDuration: 0 },
];

export const NOTE_TRIGGER_MAP: Record<NoteTriggerType, NoteTriggerDef> = Object.fromEntries(
  NOTE_TRIGGER_DEFS.map((def) => [def.type, def]),
) as Record<NoteTriggerType, NoteTriggerDef>;

export const EASING_OPTIONS: Array<{ id: EditorEasing; label: string }> = [
  { id: 'linear', label: 'Lineal' },
  { id: 'ease_in', label: 'Ease In' },
  { id: 'ease_out', label: 'Ease Out' },
  { id: 'ease_in_out', label: 'Ease In Out' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'elastic', label: 'Elastic' },
];

export const LANE_COLORS = ['#ff33cc', '#68cfff', '#b400ff', '#59b4ff'];
export const LANE_GLYPHS = ['←', '↓', '↑', '→'];
export const LANE_ROTATIONS = [-90, 180, 0, 90];

export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 720;

export function makeId(prefix = 'id'): string {
  try {
    if (typeof globalThis !== 'undefined' && typeof globalThis.crypto?.randomUUID === 'function') {
      return `${prefix}_${globalThis.crypto.randomUUID().slice(0, 8)}`;
    }
  } catch {
    /* fallback */
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function formatTime(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatTimePrecise(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toFixed(2).padStart(5, '0')}`;
}

export function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function snapTime(time: number, bpm: number, snapBeats: number): number {
  const beatSec = 60 / Math.max(40, bpm || 120);
  const step = Math.max(0.015625, beatSec * Math.max(0.0625, snapBeats || 0.5));
  return round3(Math.max(0, Math.round(time / step) * step));
}

export function trackDurationOf(trackId: string, tracks: Track[]): number {
  return tracks.find((track) => track.id === trackId)?.duration_sec ?? 180;
}

export function createEmptyProject(track: Track | undefined): EditorProjectState {
  const defaultTrackId = track?.id ?? '';
  const baseDifficulty: LevelDifficulty = track?.difficulty ?? 'Unclassified';
  const complexity = complexityForDifficulty(baseDifficulty);
  return {
    id: null,
    title: track ? `Mi versión de ${track.name}` : 'Nuevo Melodevyl',
    description: '',
    trackId: defaultTrackId,
    difficulty: baseDifficulty,
    difficultyRating: difficultyRatingForDifficulty(baseDifficulty),
    bpm: track?.bpm ?? 120,
    chartOffset: 0,
    complexity,
    variants: {},
    tags: [],
    status: 'draft',
    archived: false,
    official: false,
    officialSlot: null,
    artist: track ? 'MuzicMania' : '',
    artistLocked: Boolean(track),
    artistUserId: null,
    albumId: null,
    unlockByOrder: false,
    unlockRequirements: { albums: [], tracks: [] },
    unlockByInstruction: {},
    audioUrl: '',
    coverUrl: '',
    discUrl: '',
    backgroundUrl: '',
    endDelaySec: 2.3,
    chartSpeed: COMPLEXITY_PRESETS[complexity]?.speed ?? 1,
    trackSpeed: 1,
    speedKeyframes: [],
    sourceUrl: '',
    license: '',
    licenseUrl: '',
    durationSec: track?.duration_sec ?? 0,
    publishedAt: null,
    updatedAt: null,
    notes: [],
    events: [],
    elements: [],
    scene: createDefaultScene(),
    recordings: [],
  };
}

function normalizeRecordings(value: unknown): EditorRecording[] {
  if (!Array.isArray(value)) return [];
  const list: EditorRecording[] = [];
  for (const item of value.slice(-24)) {
    if (!item || typeof item !== 'object') continue;
    const raw = item as Record<string, unknown>;
    const notes = (Array.isArray(raw.notes) ? raw.notes : [])
      .filter((note): note is Record<string, unknown> => Boolean(note && typeof note === 'object'))
      .map((note) => ({
        time: round3(Math.max(0, Number(note.time) || 0)),
        lane: Math.max(0, Math.min(3, Math.round(Number(note.lane) || 0))),
        type: (note.type === 'hold' || note.type === 'mine' ? note.type : 'tap') as NoteType,
        ...(note.type === 'hold' && note.endTime !== undefined ? { endTime: round3(Math.max(Number(note.time) + 0.05, Number(note.endTime))) } : {}),
      }))
      .sort((a, b) => a.time - b.time || a.lane - b.lane);
    if (notes.length === 0) continue;
    list.push({
      id: typeof raw.id === 'string' && raw.id ? raw.id : makeId('rec'),
      label: typeof raw.label === 'string' && raw.label ? raw.label.slice(0, 80) : `Toma ${list.length + 1}`,
      start: round3(Math.max(0, Number(raw.start) || 0)),
      end: round3(Math.max(Number(raw.start) || 0, Number(raw.end) || 0)),
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
      notes,
    });
  }
  return list;
}

function normalizeVariantPayload(raw: unknown): EditorChartVariant | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const notes: ChartNote[] = (Array.isArray(data.notes) ? data.notes : [])
    .filter((note): note is Record<string, unknown> => Boolean(note && typeof note === 'object'))
    .filter((note) => Number.isFinite(Number(note.time)) && Number.isFinite(Number(note.lane)))
    .slice(0, 5000)
    .map((note) => ({
      time: round3(Math.max(0, Number(note.time))),
      lane: Math.max(0, Math.min(3, Math.round(Number(note.lane)))),
      type: (note.type === 'hold' || note.type === 'mine' ? note.type : 'tap') as NoteType,
      ...(note.type === 'hold' && note.endTime !== undefined ? { endTime: round3(Math.max(Number(note.time) + 0.05, Number(note.endTime))) } : {}),
      ...(Array.isArray(note.hitEvents) ? { hitEvents: (note.hitEvents as Partial<NoteTriggerEvent>[]).filter((ev) => ev && ev.type && ev.type in NOTE_TRIGGER_MAP).map((ev) => cloneTriggerEvent(ev as NoteTriggerEvent)) } : {}),
      ...(Array.isArray(note.missEvents) ? { missEvents: (note.missEvents as Partial<NoteTriggerEvent>[]).filter((ev) => ev && ev.type && ev.type in NOTE_TRIGGER_MAP).map((ev) => cloneTriggerEvent(ev as NoteTriggerEvent)) } : {}),
      ...(note.skin ? { skin: String(note.skin).slice(0, 40) } : {}),
    }))
    .sort((a, b) => a.time - b.time || a.lane - b.lane);
  const events: LevelEvent[] = (Array.isArray(data.events) ? data.events : [])
    .filter((event): event is Record<string, unknown> => Boolean(event && typeof event === 'object' && Number.isFinite(Number(event.time))))
    .slice(0, 1000)
    .map((event) => normalizeClientEvent({ ...event, id: String(event.id || makeId('ev')) } as Partial<LevelEvent>));
  const elements: EditorElement[] = (Array.isArray(data.elements) ? data.elements : [])
    .filter((element): element is Record<string, unknown> => Boolean(element && typeof element === 'object'))
    .slice(0, 200)
    .map((element) => normalizeClientElement({ ...element, id: String(element.id || makeId('el')) } as Partial<EditorElement>));
  return {
    notes, events, elements,
    ...(Number.isFinite(Number(data.speed)) ? { speed: Math.max(0.25, Math.min(3, Number(data.speed))) } : {}),
    ...(Number.isFinite(Number(data.trackSpeed)) ? { trackSpeed: Math.max(0.5, Math.min(2, Number(data.trackSpeed))) } : {}),
  };
}

function normalizeSpeedKeyframes(raw: unknown): SpeedKeyframe[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((frame): frame is Record<string, unknown> => Boolean(frame && typeof frame === 'object' && Number.isFinite(Number(frame.time))))
    .slice(0, 200)
    .map((frame) => ({
      time: round3(Math.max(0, Number(frame.time))),
      ...(frame.speed !== undefined && Number.isFinite(Number(frame.speed)) ? { speed: Math.max(0.25, Math.min(3, Number(frame.speed))) } : {}),
      ...(frame.trackSpeed !== undefined && Number.isFinite(Number(frame.trackSpeed)) ? { trackSpeed: Math.max(0.5, Math.min(2, Number(frame.trackSpeed))) } : {}),
      ...(frame.easing ? { easing: frame.easing as EditorEasing } : {}),
    }))
    .sort((a, b) => a.time - b.time);
}

export function projectFromLevelDetail(level: CustomLevelDetail, tracks: Track[]): EditorProjectState {
  const track = tracks.find((item) => item.id === level.track_id);
  const rawChart = (level.chart ?? { formatVersion: '1.0', offset: 0, notes: [] }) as ChartData;
  const meta = rawChart.meta ?? {};
  const complexityCandidate = String(meta.complexity ?? level.complexity ?? '');
  const complexity = (complexityCandidate in COMPLEXITY_PRESETS)
    ? complexityCandidate as ChartComplexityId
    : complexityForDifficulty(level.difficulty);
  const variants: Partial<Record<ChartComplexityId, EditorChartVariant>> = {};
  if (rawChart.variants && typeof rawChart.variants === 'object') {
    for (const key of ['easy', 'normal', 'hard', 'expert'] as const) {
      if (key === complexity) continue;
      const normalized = normalizeVariantPayload((rawChart.variants as Record<string, unknown>)[key]);
      if (normalized) variants[key] = normalized;
    }
  }
  const difficultyRating = level.difficulty === 'Unclassified'
    ? 0
    : Math.max(1, Math.min(20, Math.round(Number(meta.difficultyRating) || difficultyRatingForDifficulty(level.difficulty))));
  const notes: ChartNote[] = (Array.isArray(rawChart.notes) ? rawChart.notes : [])
    .filter((note) => note && Number.isFinite(Number(note.time)) && Number.isFinite(Number(note.lane)))
    .map((note) => ({
      time: round3(Number(note.time)),
      lane: Math.max(0, Math.min(3, Math.round(Number(note.lane)))),
      type: (note.type === 'hold' || note.type === 'mine' ? note.type : 'tap') as NoteType,
      ...(note.type === 'hold' && note.endTime !== undefined ? { endTime: round3(Math.max(Number(note.time) + 0.05, Number(note.endTime))) } : {}),
      ...(Array.isArray(note.hitEvents) && note.hitEvents.length > 0 ? { hitEvents: note.hitEvents.map(cloneTriggerEvent) } : {}),
      ...(Array.isArray(note.missEvents) && note.missEvents.length > 0 ? { missEvents: note.missEvents.map(cloneTriggerEvent) } : {}),
      ...(note.skin ? { skin: String(note.skin).slice(0, 40) } : {}),
    }))
    .sort((a, b) => a.time - b.time || a.lane - b.lane);
  const events: LevelEvent[] = (Array.isArray(rawChart.events) ? rawChart.events : [])
    .filter((event) => event && Number.isFinite(Number(event.time)))
    .map((event) => normalizeClientEvent(event));
  const elements: EditorElement[] = (Array.isArray(rawChart.elements) ? rawChart.elements : [])
    .map((element) => normalizeClientElement(element));
  const tags = Array.isArray(meta.tags) ? meta.tags.map(String).slice(0, 12) : [];
  return {
    id: level.id,
    title: level.title,
    description: level.description ?? '',
    trackId: level.track_id || track?.id || '',
    difficulty: level.difficulty,
    difficultyRating,
    bpm: Number(level.bpm) || track?.bpm || 120,
    chartOffset: Number(level.chart_offset ?? rawChart.offset ?? 0) || 0,
    complexity,
    variants,
    chartSpeed: (() => {
      const fromVariant = rawChart.variants?.[complexity as keyof NonNullable<ChartData['variants']>]?.speed;
      const value = Number(fromVariant ?? meta.speed);
      return Number.isFinite(value) && value > 0 ? Math.max(0.25, Math.min(3, value)) : (COMPLEXITY_PRESETS[complexity]?.speed ?? 1);
    })(),
    trackSpeed: (() => {
      const fromVariant = rawChart.variants?.[complexity as keyof NonNullable<ChartData['variants']>]?.trackSpeed;
      const value = Number(fromVariant ?? meta.trackSpeed);
      return Number.isFinite(value) && value > 0 ? Math.max(0.5, Math.min(2, value)) : 1;
    })(),
    speedKeyframes: normalizeSpeedKeyframes(rawChart.speedKeyframes),
    tags,
    status: level.status,
    archived: Boolean(level.archived),
    official: Boolean(level.official),
    officialSlot: level.official_slot ?? null,
    artist: level.audio_url ? (level.artist || '') : 'MuzicMania',
    artistLocked: !level.audio_url || Boolean(meta.artistLocked),
    artistUserId: level.audio_url ? (level.artist_user_id ?? null) : null,
    albumId: level.album_id ?? level.album?.id ?? null,
    unlockByOrder: level.unlock_by_order === true,
    unlockRequirements: normalizeUnlockRequirements(level.unlock_requirements),
    unlockByInstruction: normalizeUnlockInstruction(level.unlock_by_instruction),
    audioUrl: level.audio_url || '',
    coverUrl: level.cover_url || '',
    discUrl: level.disc_url || '',
    backgroundUrl: typeof meta.backgroundUrl === 'string' ? meta.backgroundUrl : '',
    endDelaySec: (() => {
      const value = Number(meta.endDelaySec);
      return Number.isFinite(value) ? Math.max(1, Math.min(8, value)) : 2.3;
    })(),
    sourceUrl: level.source_url || '',
    license: level.license || '',
    licenseUrl: level.license_url || '',
    durationSec: Number(level.duration_sec) || track?.duration_sec || 0,
    publishedAt: level.published_at,
    updatedAt: level.updated_at,
    notes,
    events,
    elements,
    scene: normalizeScene(rawChart.scene),
    recordings: normalizeRecordings(meta.recordings),
    createdAt: level.created_at,
  };
}

function cloneTriggerEvent(event: NoteTriggerEvent): NoteTriggerEvent {
  return {
    type: event.type,
    ...(event.data !== undefined ? { data: event.data } : {}),
    ...(event.intensity !== undefined ? { intensity: Number(event.intensity) } : {}),
    ...(event.duration !== undefined ? { duration: Number(event.duration) } : {}),
    ...(event.target ? { target: String(event.target) } : {}),
    ...(event.fadeIn !== undefined ? { fadeIn: Math.max(0, Math.min(10, Number(event.fadeIn) || 0)) } : {}),
    ...(event.fadeOut !== undefined ? { fadeOut: Math.max(0, Math.min(10, Number(event.fadeOut) || 0)) } : {}),
    ...(event.guide === 'musical' || event.guide === 'generative' || event.guide === 'pattern' ? { guide: event.guide } : {}),
    ...(event.magnitude !== undefined ? { magnitude: Math.max(0, Math.min(5, Number(event.magnitude) || 0)) } : {}),
    ...(event.scope && typeof event.scope === 'object' ? { scope: event.scope } : {}),
  };
}

function normalizeClientEvent(event: Partial<LevelEvent>): LevelEvent {
  const type = (event.type && event.type in EVENT_TYPE_MAP ? event.type : 'pulse') as EventType;
  const def = EVENT_TYPE_MAP[type];
  const rawData = event.data;
  const data = rawData === undefined || rawData === null || rawData === ''
    ? def.defaultData
    : (def.dataKind === 'number' ? Number(rawData) || 0 : rawData);
  return {
    id: event.id || makeId('ev'),
    time: round3(Math.max(0, Number(event.time) || 0)),
    type,
    data,
    duration: Number.isFinite(Number(event.duration)) ? round3(Math.max(0, Number(event.duration))) : def.defaultDuration,
    ...(event.easing ? { easing: event.easing } : {}),
    ...(event.lane !== undefined ? { lane: Math.max(0, Math.min(3, Number(event.lane))) } : {}),
    ...(event.label ? { label: String(event.label).slice(0, 120) } : {}),
    ...(event.color ? { color: String(event.color).slice(0, 40) } : {}),
    ...(event.target ? { target: String(event.target).slice(0, 30) } : {}),
    ...(event.fadeIn !== undefined ? { fadeIn: round3(Math.max(0, Math.min(10, Number(event.fadeIn) || 0))) } : {}),
    ...(event.fadeOut !== undefined ? { fadeOut: round3(Math.max(0, Math.min(10, Number(event.fadeOut) || 0))) } : {}),
    ...(event.guide && ['musical', 'generative', 'pattern'].includes(event.guide) ? { guide: event.guide } : {}),
    ...(event.magnitude !== undefined ? { magnitude: Math.max(0, Math.min(5, Number(event.magnitude) || 0)) } : {}),
    ...(event.scope && typeof event.scope === 'object' ? { scope: event.scope as EventScope } : {}),
    ...(Array.isArray(event.conditions) && event.conditions.length > 0 ? { conditions: event.conditions as EventCondition[] } : {}),
    ...(event.conditionLogic === 'or' || event.conditionLogic === 'and' ? { conditionLogic: event.conditionLogic } : {}),
    ...(event.auto ? { auto: true } : {}),
  };
}

function normalizeClientElement(element: Partial<EditorElement>): EditorElement {
  const def = ELEMENT_KIND_DEFS.find((entry) => entry.kind === element.kind) ?? ELEMENT_KIND_DEFS[0];
  const start = Math.max(0, Number(element.startTime) || 0);
  const end = Math.max(start, Number(element.endTime) || 0);
  const width = Math.max(1, Number(element.width) || def.defaultWidth);
  const height = Math.max(1, Number(element.height) || def.defaultHeight);
  const zIndex = Number.isFinite(Number(element.zIndex)) ? Math.round(Number(element.zIndex)) : 0;
  return {
    id: element.id || makeId('el'),
    name: element.name || def.label,
    kind: def.kind,
    x: Number.isFinite(Number(element.x)) ? Number(element.x) : STAGE_WIDTH / 2,
    y: Number.isFinite(Number(element.y)) ? Number(element.y) : STAGE_HEIGHT / 2,
    width,
    height,
    rotation: Number.isFinite(Number(element.rotation)) ? Number(element.rotation) : 0,
    scale: Number.isFinite(Number(element.scale)) && Number(element.scale) > 0 ? Number(element.scale) : 1,
    opacity: Number.isFinite(Number(element.opacity)) ? Math.max(0, Math.min(1, Number(element.opacity))) : 1,
    color: element.color || def.defaultColor,
    ...(element.stroke ? { stroke: element.stroke } : {}),
    ...(element.text !== undefined ? { text: element.text } : def.defaultText !== undefined ? { text: def.defaultText } : {}),
    ...(element.fontSize !== undefined ? { fontSize: Number(element.fontSize) } : {}),
    ...(element.imageUrl ? { imageUrl: element.imageUrl } : {}),
    zIndex,
    visible: element.visible !== false,
    ...(element.locked ? { locked: true } : {}),
    ...(element.groupId ? { groupId: String(element.groupId) } : {}),
    ...(element.layerId ? { layerId: String(element.layerId) } : {}),
    fillEnabled: element.fillEnabled !== false,
    strokeEnabled: element.strokeEnabled === true || Boolean(element.stroke),
    strokeWidth: Number.isFinite(Number(element.strokeWidth)) ? Math.max(0, Math.min(100, Number(element.strokeWidth))) : 3,
    ...(element.sides !== undefined ? { sides: Math.max(3, Math.min(64, Math.round(Number(element.sides) || 5))) } : {}),
    ...(element.vector ? { vector: true } : {}),
    ...(Array.isArray(element.points) ? { points: element.points.slice(0, 2000).map((p) => ({ x: Number(p.x) || 0, y: Number(p.y) || 0 })) } : {}),
    ...(element.openPath ? { openPath: true } : {}),
    ...(element.fontFamily ? { fontFamily: String(element.fontFamily).slice(0, 80) } : {}),
    ...(element.fontWeight !== undefined ? { fontWeight: Math.max(100, Math.min(900, Math.round(Number(element.fontWeight) || 700))) } : {}),
    ...(element.fontStyle ? { fontStyle: element.fontStyle === 'italic' ? 'italic' : 'normal' } : {}),
    ...(element.letterSpacing !== undefined ? { letterSpacing: Number(element.letterSpacing) || 0 } : {}),
    ...(element.underline ? { underline: true } : {}),
    ...(element.blendMode ? { blendMode: String(element.blendMode).slice(0, 32) } : {}),
    ...(element.filters && typeof element.filters === 'object' ? { filters: element.filters } : {}),
    ...(element.mask ? { mask: true } : {}),
    ...(element.rasterized ? { rasterized: true } : {}),
    ...(element.editable === false ? { editable: false } : {}),
    ...(element.system ? { system: element.system } : {}),
    startTime: round3(start),
    endTime: round3(end),
    keyframes: (Array.isArray(element.keyframes) ? element.keyframes : []).map((frame) => ({
      time: round3(Math.max(0, Number(frame.time) || 0)),
      ...(frame.x !== undefined ? { x: Number(frame.x) } : {}),
      ...(frame.y !== undefined ? { y: Number(frame.y) } : {}),
      ...(frame.scale !== undefined ? { scale: Number(frame.scale) } : {}),
      ...(frame.rotation !== undefined ? { rotation: Number(frame.rotation) } : {}),
      ...(frame.opacity !== undefined ? { opacity: Number(frame.opacity) } : {}),
      ...(frame.color ? { color: frame.color } : {}),
      ...(frame.sides !== undefined ? { sides: Math.max(3, Math.min(64, Math.round(Number(frame.sides) || 5))) } : {}),
      ...(frame.strokeWidth !== undefined ? { strokeWidth: Math.max(0, Number(frame.strokeWidth) || 0) } : {}),
      ...(frame.easing ? { easing: frame.easing } : {}),
    })).sort((a, b) => a.time - b.time),
  };
}

export function createElement(kind: EditorElementKind, x: number, y: number, zIndex: number, time = 0): EditorElement {
  const def = ELEMENT_KIND_DEFS.find((entry) => entry.kind === kind) ?? ELEMENT_KIND_DEFS[0];
  return {
    id: makeId('el'),
    name: def.label,
    kind: def.kind,
    x,
    y,
    width: def.defaultWidth,
    height: def.defaultHeight,
    rotation: 0,
    scale: 1,
    opacity: 1,
    color: def.defaultColor,
    ...(def.defaultText !== undefined ? { text: def.defaultText } : {}),
    groupId: GAMEPLAY_GROUP_ID,
    fillEnabled: true,
    strokeEnabled: false,
    strokeWidth: 3,
    ...(def.kind === 'shape' || def.kind === 'polygon' || def.kind === 'star' ? { sides: 5 } : {}),
    ...(def.kind === 'path' || def.kind === 'brush' ? { vector: true, points: [] } : {}),
    ...(def.kind === 'text' || def.kind === 'title' ? { fontFamily: 'Rajdhani', fontWeight: 700, fontStyle: 'normal' as const } : {}),
    ...(def.kind === 'text' ? { fontSize: 34 } : {}),
    ...(def.kind === 'title' ? { fontSize: 58 } : {}),
    zIndex,
    visible: true,
    startTime: 0,
    endTime: 0,
    keyframes: [],
  };
}

export function createEvent(type: EventType, time: number, lane?: number): LevelEvent {
  const def = EVENT_TYPE_MAP[type] ?? EVENT_TYPE_DEFS[0];
  return {
    id: makeId('ev'),
    time: round3(Math.max(0, time)),
    type: def.type,
    data: def.defaultData,
    duration: def.defaultDuration,
    ...(lane !== undefined ? { lane } : {}),
    label: def.label,
  };
}

export function createTriggerEvent(type: NoteTriggerType): NoteTriggerEvent {
  const def = NOTE_TRIGGER_MAP[type] ?? NOTE_TRIGGER_DEFS[0];
  return {
    type: def.type,
    ...(def.defaultData !== undefined ? { data: def.defaultData } : {}),
    duration: def.defaultDuration,
    ...(def.type === 'background_change' ? { fadeIn: 0.6, fadeOut: 0.6 } : {}),
  };
}

export function buildChartData(project: EditorProjectState): ChartData {
  const notes = project.notes
    .slice()
    .sort((a, b) => a.time - b.time || a.lane - b.lane)
    .map((note) => ({
      time: round3(note.time),
      lane: note.lane,
      type: note.type,
      ...(note.type === 'hold' && note.endTime !== undefined ? { endTime: round3(Math.max(note.time + 0.05, note.endTime)) } : {}),
      ...(note.hitEvents && note.hitEvents.length > 0 ? { hitEvents: note.hitEvents } : {}),
      ...(note.missEvents && note.missEvents.length > 0 ? { missEvents: note.missEvents } : {}),
      ...(note.skin ? { skin: note.skin } : {}),
    }));
  const events = project.events
    .slice()
    .sort((a, b) => a.time - b.time)
    .map((event) => ({
      ...event,
      time: round3(Math.max(0, event.time)),
      data: typeof event.data === 'number' ? round3(event.data) : event.data,
      ...(event.duration !== undefined ? { duration: round3(Math.max(0, event.duration)) } : {}),
    }));
  const elements = project.elements.map((element) => {
    const clean: EditorElement = {
      ...element,
      name: (element.name || 'Elemento').slice(0, 80),
      startTime: round3(Math.max(0, element.startTime)),
      endTime: round3(Math.max(element.startTime, element.endTime)),
      keyframes: element.keyframes.slice().sort((a, b) => a.time - b.time),
    };
    if (!clean.stroke) delete clean.stroke;
    if (!clean.imageUrl || !clean.imageUrl.trim()) delete clean.imageUrl;
    if (clean.text !== undefined) clean.text = clean.text.slice(0, 160);
    if (clean.kind !== 'text' && clean.kind !== 'title') delete clean.fontSize;
    return clean;
  });
  const preset = COMPLEXITY_PRESETS[project.complexity] ?? COMPLEXITY_PRESETS.normal;
  const offset = round3(Number(project.chartOffset) || 0);
  const builtVariants: NonNullable<ChartData['variants']> = {};
  for (const [key, variant] of Object.entries(project.variants ?? {})) {
    if (!variant || !['easy', 'normal', 'hard', 'expert'].includes(key)) continue;
    if (key === project.complexity) continue;
    if (!Array.isArray(variant.notes) || variant.notes.length === 0) continue;
    builtVariants[key as keyof NonNullable<ChartData['variants']>] = {
      notes: variant.notes,
      ...(variant.events.length > 0 ? { events: variant.events } : {}),
      ...(variant.elements.length > 0 ? { elements: variant.elements } : {}),
      offset,
      ...(Number.isFinite(Number(variant.speed)) ? { speed: Math.max(0.25, Math.min(3, Number(variant.speed))) } : {}),
      ...(Number.isFinite(Number(variant.trackSpeed)) ? { trackSpeed: Math.max(0.5, Math.min(2, Number(variant.trackSpeed))) } : {}),
    };
  }
  if (notes.length > 0) {
    builtVariants[project.complexity] = {
      notes,
      ...(events.length > 0 ? { events } : {}),
      ...(elements.length > 0 ? { elements } : {}),
      offset,
      speed: Math.max(0.25, Math.min(3, Number(project.chartSpeed) || preset.speed || 1)),
      trackSpeed: Math.max(0.5, Math.min(2, Number(project.trackSpeed) || 1)),
    };
  }
  const baseVariant = builtVariants.normal ?? builtVariants[project.complexity];
  const baseNotes = baseVariant?.notes ?? notes;
  const baseEvents = baseVariant?.events ?? (events.length > 0 ? events : []);
  const baseElements = baseVariant?.elements ?? (elements.length > 0 ? elements : []);
  const speedKeyframes = normalizeSpeedKeyframes(project.speedKeyframes);
  const metaComplexity = builtVariants.normal ? 'normal' : project.complexity;
  const metaSpeed = baseVariant?.speed ?? Math.max(0.25, Math.min(3, Number(project.chartSpeed) || preset.speed || 1));
  const metaTrackSpeed = baseVariant?.trackSpeed ?? Math.max(0.5, Math.min(2, Number(project.trackSpeed) || 1));
  return {
    formatVersion: '1.0',
    offset,
    notes: baseNotes,
    ...(baseEvents.length > 0 ? { events: baseEvents } : {}),
    ...(baseElements.length > 0 ? { elements: baseElements } : {}),
    scene: normalizeScene(project.scene),
    ...(Object.keys(builtVariants).length > 0 ? { variants: builtVariants } : {}),
    ...(speedKeyframes.length > 0 ? { speedKeyframes } : {}),
    meta: {
      complexity: metaComplexity,
      difficultyRating: project.difficulty === 'Unclassified' ? 0 : Math.max(1, Math.min(20, Math.round(Number(project.difficultyRating) || difficultyRatingForDifficulty(project.difficulty)))),
      speed: metaSpeed,
      trackSpeed: metaTrackSpeed,
      safeForWork: true,
      ...(project.tags.length > 0 ? { tags: project.tags } : {}),
      ...(project.recordings.length > 0 ? { recordings: project.recordings.slice(-12) } : {}),
      artistLocked: project.artistLocked,
      ...(project.backgroundUrl.trim() ? { backgroundUrl: project.backgroundUrl.trim() } : {}),
      endDelaySec: Math.max(1, Math.min(8, Number(project.endDelaySec) || 2.3)),
      editorVersion: '2.2',
      snapBeats: preset.snapBeats,
    },
  };
}
export function projectPolicyScan(project: EditorProjectState): PolicyScanResult {
  return scanEditorContent({
    title: project.title,
    description: project.description,
    tags: project.tags,
    elements: project.elements.map((element) => ({ name: element.name, text: element.text })),
    events: project.events.map((event) => ({ label: event.label, data: event.data })),
  });
}

export function exportProjectFile(project: EditorProjectState, tracks: Track[]): string {
  const track = tracks.find((item) => item.id === project.trackId);
  return JSON.stringify({
    format: 'melodevyl-editor',
    version: 2,
    exportedAt: new Date().toISOString(),
    title: project.title,
    description: project.description,
    track_id: project.trackId,
    track_name: track?.name ?? null,
    artist: project.artist,
    artist_user_id: project.artistUserId,
    artist_locked: project.artistLocked,
    album_id: project.albumId,
    unlock_by_order: project.unlockByOrder,
    unlock_requirements: project.unlockRequirements,
    unlock_by_instruction: project.unlockByInstruction,
    audio_url: project.audioUrl || null,
    cover_url: project.coverUrl || null,
    disc_url: project.discUrl || null,
    background_url: project.backgroundUrl || null,
    end_delay_sec: project.endDelaySec,
    chart_speed: project.chartSpeed,
    track_speed: project.trackSpeed,
    speed_keyframes: project.speedKeyframes,
    source_url: project.sourceUrl || null,
    license: project.license || null,
    license_url: project.licenseUrl || null,
    duration_sec: project.durationSec,
    difficulty: project.difficulty,
    bpm: project.bpm,
    chart_offset: project.chartOffset,
    complexity: project.complexity,
    tags: project.tags,
    recordings: project.recordings,
    chart: buildChartData(project),
  }, null, 2);
}

export function parseProjectFile(text: string, tracks: Track[]): ImportedProjectResult {
  let raw: any;
  try {
    raw = JSON.parse(text);
  } catch {
    return { error: 'El archivo no es un JSON válido.' };
  }
  if (!raw || typeof raw !== 'object') return { error: 'El archivo está vacío o no contiene un proyecto.' };

  const wrapped = raw.format === 'melodevyl-editor' || raw.project || raw.chart;
  const source = raw.project && typeof raw.project === 'object' ? raw.project : raw;
  const chartRaw = wrapped && raw.chart && typeof raw.chart === 'object' && !raw.notes ? raw.chart : source.chart ?? source;
  if (!chartRaw || typeof chartRaw !== 'object') {
    return { error: 'El archivo no contiene un chart reconocible (falta notes[]).' };
  }
  if (!Array.isArray(chartRaw.notes)) {
    return { error: 'El chart no tiene una lista notes[] válida.' };
  }
  if (chartRaw.notes.length > 5000) {
    return { error: 'El chart supera el límite de 5000 notas.' };
  }

  const trackIdCandidate = String(raw.track_id ?? source.track_id ?? source.trackId ?? '');
  const matchedTrack = tracks.find((track) => track.id === trackIdCandidate);
  const track = matchedTrack ?? tracks[0];
  const difficultyRaw = String(raw.difficulty ?? source.difficulty ?? track?.difficulty ?? 'Normal');
  const difficulty: LevelDifficulty = (['Easy', 'Normal', 'Hard', 'Convert', 'Expert', 'Unclassified'].includes(difficultyRaw)
    ? difficultyRaw
    : track?.difficulty ?? 'Unclassified') as LevelDifficulty;
  const meta = (chartRaw.meta && typeof chartRaw.meta === 'object' ? chartRaw.meta : {}) as Record<string, unknown>;
  const complexityRaw = String(raw.complexity ?? meta.complexity ?? complexityForDifficulty(difficulty));
  const complexity: ChartComplexityId = (complexityRaw in COMPLEXITY_PRESETS ? complexityRaw : complexityForDifficulty(difficulty)) as ChartComplexityId;

  const notes: ChartNote[] = chartRaw.notes
    .filter((note: any) => note && Number.isFinite(Number(note.time)) && Number.isFinite(Number(note.lane)))
    .map((note: any) => ({
      time: round3(Math.max(0, Number(note.time))),
      lane: Math.max(0, Math.min(3, Math.round(Number(note.lane)))),
      type: (note.type === 'hold' || note.type === 'mine' ? note.type : 'tap') as NoteType,
      ...(note.type === 'hold' && note.endTime !== undefined
        ? { endTime: round3(Math.max(Number(note.time) + 0.05, Number(note.endTime))) }
        : {}),
      ...(Array.isArray(note.hitEvents)
        ? { hitEvents: note.hitEvents.filter((event: any) => event && event.type in NOTE_TRIGGER_MAP).map(cloneTriggerEvent) }
        : {}),
      ...(Array.isArray(note.missEvents)
        ? { missEvents: note.missEvents.filter((event: any) => event && event.type in NOTE_TRIGGER_MAP).map(cloneTriggerEvent) }
        : {}),
      ...(note.skin ? { skin: String(note.skin).slice(0, 40) } : {}),
    }))
    .sort((a: ChartNote, b: ChartNote) => a.time - b.time || a.lane - b.lane);

  const events: LevelEvent[] = (Array.isArray(chartRaw.events) ? chartRaw.events : [])
    .filter((event: any) => event && Number.isFinite(Number(event.time)))
    .slice(0, 1000)
    .map((event: any) => normalizeClientEvent({ ...event, id: event.id || makeId('ev') }));
  const elements: EditorElement[] = (Array.isArray(chartRaw.elements) ? chartRaw.elements : [])
    .filter((element: any) => element && typeof element === 'object')
    .slice(0, 200)
    .map((element: any) => normalizeClientElement({ ...element, id: element.id || makeId('el') }));

  const title = String(raw.title ?? source.title ?? track?.name ?? 'Proyecto importado').slice(0, 120).trim() || 'Proyecto importado';
  const description = String(raw.description ?? source.description ?? '').slice(0, 600);
  const bpm = Math.max(40, Math.min(400, Number(raw.bpm ?? source.bpm ?? track?.bpm ?? 120) || 120));
  const chartOffset = Math.max(-30, Math.min(30, Number(raw.chart_offset ?? source.chart_offset ?? chartRaw.offset ?? 0) || 0));
  const tags = Array.isArray(raw.tags ?? source.tags ?? meta.tags)
    ? (raw.tags ?? source.tags ?? meta.tags as unknown[]).map((tag: unknown) => String(tag).slice(0, 30)).filter(Boolean).slice(0, 12)
    : [];

  const variants: Partial<Record<ChartComplexityId, EditorChartVariant>> = {};
  if (chartRaw.variants && typeof chartRaw.variants === 'object') {
    for (const key of ['easy', 'normal', 'hard', 'expert'] as const) {
      if (key === complexity) continue;
      const normalized = normalizeVariantPayload((chartRaw.variants as Record<string, unknown>)[key]);
      if (normalized) variants[key] = normalized;
    }
  }
  const project: EditorProjectState = {
    id: null,
    title,
    description,
    trackId: track?.id ?? trackIdCandidate,
    difficulty,
    difficultyRating: difficulty === 'Unclassified' ? 0 : Math.max(1, Math.min(20, Math.round(Number(meta.difficultyRating) || difficultyRatingForDifficulty(difficulty)))),
    bpm,
    chartOffset,
    complexity,
    variants,
    chartSpeed: (() => {
      const fromVariant = (chartRaw.variants as Record<string, { speed?: number }> | undefined)?.[complexity]?.speed;
      const value = Number(fromVariant ?? raw.chart_speed ?? source.chart_speed ?? meta.speed);
      return Number.isFinite(value) && value > 0 ? Math.max(0.25, Math.min(3, value)) : (COMPLEXITY_PRESETS[complexity]?.speed ?? 1);
    })(),
    trackSpeed: (() => {
      const fromVariant = (chartRaw.variants as Record<string, { trackSpeed?: number }> | undefined)?.[complexity]?.trackSpeed;
      const value = Number(fromVariant ?? raw.track_speed ?? source.track_speed ?? meta.trackSpeed);
      return Number.isFinite(value) && value > 0 ? Math.max(0.5, Math.min(2, value)) : 1;
    })(),
    speedKeyframes: normalizeSpeedKeyframes(raw.speed_keyframes ?? source.speed_keyframes ?? chartRaw.speedKeyframes),
    tags,
    status: 'draft',
    archived: false,
    official: false,
    officialSlot: null,
    artist: (() => {
      const audioUrl = String(raw.audio_url ?? source.audio_url ?? '');
      if (!audioUrl) return 'MuzicMania';
      return String(raw.artist ?? source.artist ?? '').slice(0, 120);
    })(),
    artistUserId: (() => {
      const audioUrl = String(raw.audio_url ?? source.audio_url ?? '');
      if (!audioUrl) return null;
      const value = String(raw.artist_user_id ?? source.artist_user_id ?? meta.artistUserId ?? '').trim();
      return /^[0-9a-f-]{36}$/i.test(value) ? value : null;
    })(),
    artistLocked: (() => {
      const audioUrl = String(raw.audio_url ?? source.audio_url ?? '');
      if (!audioUrl) return true;
      const value = meta.artistLocked ?? raw.artist_locked ?? source.artistLocked ?? source.artist_locked;
      return value === true;
    })(),
    albumId: null,
    unlockByOrder: raw.unlock_by_order === true || source.unlock_by_order === true,
    unlockRequirements: normalizeUnlockRequirements(raw.unlock_requirements ?? source.unlock_requirements),
    unlockByInstruction: normalizeUnlockInstruction(raw.unlock_by_instruction ?? source.unlock_by_instruction),
    audioUrl: String(raw.audio_url ?? source.audio_url ?? ''),
    coverUrl: String(raw.cover_url ?? source.cover_url ?? ''),
    discUrl: String(raw.disc_url ?? source.disc_url ?? ''),
    backgroundUrl: String(raw.background_url ?? source.background_url ?? meta.backgroundUrl ?? ''),
    endDelaySec: (() => {
      const value = Number(raw.end_delay_sec ?? source.end_delay_sec ?? meta.endDelaySec);
      return Number.isFinite(value) ? Math.max(1, Math.min(8, value)) : 2.3;
    })(),
    sourceUrl: String(raw.source_url ?? source.source_url ?? ''),
    license: String(raw.license ?? source.license ?? ''),
    licenseUrl: String(raw.license_url ?? source.license_url ?? ''),
    durationSec: Number(raw.duration_sec ?? source.duration_sec ?? track?.duration_sec ?? 0) || 0,
    publishedAt: null,
    updatedAt: null,
    notes,
    events,
    elements,
    scene: normalizeScene(chartRaw.scene ?? source.scene ?? raw.scene),
    recordings: normalizeRecordings(raw.recordings ?? source.recordings ?? meta.recordings),
  };
  return { project, policy: projectPolicyScan(project) };
}

export function buildLevelPayload(project: EditorProjectState, publish: boolean) {
  const chart = buildChartData(project);
  const scan = projectPolicyScan(project);
  const audioUrl = project.audioUrl.trim() || null;
  const artist = audioUrl ? project.artist.trim() : 'MuzicMania';
  return {
    ...(project.official ? { official: true, official_slot: project.officialSlot ?? project.trackId } : {}),
    title: project.title.trim(),
    description: project.description.trim(),
    track_id: project.trackId,
    difficulty: project.difficulty,
    bpm: Number(project.bpm),
    chart_offset: Number(project.chartOffset),
    artist,
    artist_user_id: audioUrl ? (project.artistUserId || null) : null,
    album_id: project.albumId || null,
    unlock_by_order: project.unlockByOrder === true,
    unlock_requirements: normalizeUnlockRequirements(project.unlockRequirements),
    unlock_by_instruction: normalizeUnlockInstruction(project.unlockByInstruction),
    audio_url: audioUrl,
    cover_url: project.coverUrl.trim() || null,
    disc_url: project.discUrl.trim() || null,
    source_url: project.sourceUrl.trim() || null,
    license: project.license.trim() || null,
    license_url: project.licenseUrl.trim() || null,
    duration_sec: Math.max(0, Math.round(Number(project.durationSec) || 0)),
    chart: { ...chart, meta: { ...(chart.meta ?? {}), safeForWork: scan.safeForWork } },
    ...(publish ? { status: 'published' as const } : {}),
  };
}

export function buildDraftDetail(project: EditorProjectState, tracks: Track[], userId: string | null): CustomLevelDetail {
  const now = new Date().toISOString();
  const track = tracks.find((item) => item.id === project.trackId);
  return {
    id: project.id ?? `draft_${Date.now()}`,
    user_id: userId ?? '',
    title: project.title || track?.name || 'Borrador',
    description: project.description,
    track_id: project.trackId,
    difficulty: project.difficulty,
    bpm: project.bpm,
    chart_offset: project.chartOffset,
    status: project.status,
    archived: project.archived,
    plays: 0,
    likes: 0,
    created_at: project.createdAt ?? now,
    updated_at: now,
    published_at: project.publishedAt,
    official: project.official,
    official_slot: project.officialSlot,
    artist: project.audioUrl ? project.artist : 'MuzicMania',
    artist_user_id: project.audioUrl ? (project.artistUserId || null) : null,
    album_id: project.albumId,
    unlock_by_order: project.unlockByOrder === true,
    unlock_requirements: project.unlockRequirements,
    unlock_by_instruction: project.unlockByInstruction,
    audio_url: project.audioUrl || null,
    cover_url: project.coverUrl || null,
    disc_url: project.discUrl || null,
    duration_sec: Math.max(0, Math.round(Number(project.durationSec) || 0)) || track?.duration_sec || 0,
    source_url: project.sourceUrl || null,
    license: project.license || null,
    license_url: project.licenseUrl || null,
    chart: buildChartData(project),
  };
}

// ── Keyframes / easing ──────────────────────────────────────────────────────
function easeValue(t: number, easing: EditorEasing = 'linear'): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'ease_in': return x * x;
    case 'ease_out': return 1 - (1 - x) * (1 - x);
    case 'ease_in_out': return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 'bounce': {
      const n1 = 7.5625;
      const d1 = 2.75;
      let y = x;
      if (y < 1 / d1) return n1 * y * y;
      if (y < 2 / d1) { y -= 1.5 / d1; return n1 * y * y + 0.75; }
      if (y < 2.5 / d1) { y -= 2.25 / d1; return n1 * y * y + 0.9375; }
      y -= 2.625 / d1;
      return n1 * y * y + 0.984375;
    }
    case 'elastic': {
      const c4 = (2 * Math.PI) / 3;
      return x === 0 ? 0 : x === 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
    }
    default: return x;
  }
}

function parseHex(color: string): [number, number, number] | null {
  const value = color.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(value)) {
    return [parseInt(value.slice(1, 3), 16), parseInt(value.slice(3, 5), 16), parseInt(value.slice(5, 7), 16)];
  }
  if (/^#[0-9a-fA-F]{3}$/.test(value)) {
    return [parseInt(value[1] + value[1], 16), parseInt(value[2] + value[2], 16), parseInt(value[3] + value[3], 16)];
  }
  return null;
}

export function interpolateColor(from: string, to: string, t: number): string {
  const a = parseHex(from);
  const b = parseHex(to);
  if (!a || !b) return t < 0.5 ? from : to;
  const c = a.map((value, index) => Math.round(value + (b[index] - value) * Math.max(0, Math.min(1, t))));
  return `#${c.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

export interface ResolvedElement {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  scale: number;
  opacity: number;
  color: string;
  visible: boolean;
  sides: number;
  strokeWidth: number;
}

export function resolveElementAt(element: EditorElement, time: number): ResolvedElement {
  const props: ResolvedElement = {
    x: element.x,
    y: element.y,
    width: element.width,
    height: element.height,
    rotation: element.rotation,
    scale: element.scale,
    opacity: element.opacity,
    color: element.color,
    visible: element.visible && time >= element.startTime - 0.001 && (element.endTime <= 0 || time <= element.endTime + 0.001),
    sides: Math.max(3, Math.round(Number(element.sides ?? 5) || 5)),
    strokeWidth: Math.max(0, Number(element.strokeWidth ?? 3) || 0),
  };
  const frames = element.keyframes.slice().sort((a, b) => a.time - b.time);
  if (frames.length === 0) return props;

  // Valores base + último keyframe anterior; si no hay anterior, se usa la base.
  let prevFrame: EditorKeyframe | null = null;
  let nextFrame: EditorKeyframe | null = null;
  for (const frame of frames) {
    if (frame.time <= time) prevFrame = frame;
    else if (!nextFrame) nextFrame = frame;
  }
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  type AnimKey = 'x' | 'y' | 'scale' | 'rotation' | 'opacity' | 'color' | 'sides' | 'strokeWidth';
  const keys: AnimKey[] = ['x', 'y', 'scale', 'rotation', 'opacity', 'color', 'sides', 'strokeWidth'];
  const start: Record<AnimKey, any> = { x: props.x, y: props.y, scale: props.scale, rotation: props.rotation, opacity: props.opacity, color: props.color, sides: props.sides, strokeWidth: props.strokeWidth };
  const end: Record<AnimKey, any> = { ...start };
  for (const key of keys) {
    const base = props[key] as any;
    if (prevFrame) {
      const prevValue = prevFrame[key] !== undefined ? prevFrame[key] : base;
      start[key] = prevValue;
      end[key] = prevValue;
    }
    if (nextFrame && prevFrame) {
      end[key] = nextFrame[key] !== undefined ? nextFrame[key] : start[key];
    }
  }
  if (!nextFrame || !prevFrame) {
    return { ...props, x: start.x, y: start.y, scale: start.scale, rotation: start.rotation, opacity: start.opacity, color: start.color, sides: start.sides, strokeWidth: start.strokeWidth };
  }
  const span = Math.max(0.0001, nextFrame.time - prevFrame.time);
  const rawT = Math.max(0, Math.min(1, (time - prevFrame.time) / span));
  const eased = easeValue(rawT, prevFrame.easing ?? 'linear');
  return {
    ...props,
    x: lerp(start.x, end.x, eased),
    y: lerp(start.y, end.y, eased),
    scale: lerp(start.scale, end.scale, eased),
    rotation: lerp(start.rotation, end.rotation, eased),
    opacity: lerp(start.opacity, end.opacity, eased),
    color: interpolateColor(start.color, end.color, eased),
    sides: Math.max(3, Math.round(lerp(start.sides, end.sides, eased))),
    strokeWidth: lerp(start.strokeWidth, end.strokeWidth, eased),
  };
}

/** Genera un chart base determinista según la complejidad elegida. */
export interface ElementLocalBounds { minX: number; maxX: number; minY: number; maxY: number }

export function elementLocalBounds(element: EditorElement, resolved: ResolvedElement): ElementLocalBounds {
  const width = Math.max(1, resolved.width * Math.abs(resolved.scale || 1));
  const height = Math.max(1, resolved.height * Math.abs(resolved.scale || 1));
  if (Array.isArray(element.points) && element.points.length > 0) {
    const scaleX = element.width > 0 ? width / element.width : Math.abs(resolved.scale || 1);
    const scaleY = element.height > 0 ? height / element.height : Math.abs(resolved.scale || 1);
    let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity;
    for (const point of element.points) {
      const px = point.x * scaleX;
      const py = point.y * scaleY;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    if (!Number.isFinite(minX)) return { minX: -width / 2, maxX: width / 2, minY: -height / 2, maxY: height / 2 };
    const pad = Math.max(2, (element.strokeWidth ?? 3) / 2);
    return { minX: minX - pad, maxX: maxX + pad, minY: minY - pad, maxY: maxY + pad };
  }
  return { minX: -width / 2, maxX: width / 2, minY: -height / 2, maxY: height / 2 };
}

export interface ElementWorldBounds { x: number; y: number; width: number; height: number; rotation: number; minX: number; maxX: number; minY: number; maxY: number }

export function elementWorldBounds(element: EditorElement, time: number): ElementWorldBounds {
  const resolved = resolveElementAt(element, time);
  const local = elementLocalBounds(element, resolved);
  const cx = (local.minX + local.maxX) / 2;
  const cy = (local.minY + local.maxY) / 2;
  const angle = (resolved.rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const x = resolved.x + cx * cos - cy * sin;
  const y = resolved.y + cx * sin + cy * cos;
  return { x, y, width: Math.max(1, local.maxX - local.minX), height: Math.max(1, local.maxY - local.minY), rotation: resolved.rotation, minX: local.minX, maxX: local.maxX, minY: local.minY, maxY: local.maxY };
}

/** Hit-test visual real de un elemento (incluye trazos vectoriales/pincel y rotación). */
export function elementContainsPoint(element: EditorElement, x: number, y: number, time: number): boolean {
  const resolved = resolveElementAt(element, time);
  if (!resolved.visible || !element.visible) return false;
  const local = elementLocalBounds(element, resolved);
  const angle = (-resolved.rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = x - resolved.x;
  const dy = y - resolved.y;
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const pad = 6;
  return lx >= local.minX - pad && lx <= local.maxX + pad && ly >= local.minY - pad && ly <= local.maxY + pad;
}

export function generateSkeletonNotes(project: EditorProjectState, tracks: Track[]): ChartNote[] {
  const track = tracks.find((item) => item.id === project.trackId);
  const duration = Number(project.durationSec) || track?.duration_sec || 180;
  const bpm = Math.max(40, project.bpm || track?.bpm || 120);
  const preset = COMPLEXITY_PRESETS[project.complexity] ?? COMPLEXITY_PRESETS.normal;
  const beatSec = 60 / bpm;
  const stepSec = beatSec * preset.densityBeats;
  const seedSource = `${project.trackId}:${project.complexity}:${project.title}`;
  let seed = Array.from(seedSource).reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) >>> 0, 2166136261);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  const laneText: Record<ChartComplexityId, number[]> = {
    easy: [3, 1, 2, 0],
    normal: [3, 1, 2, 0, 1, 3, 2, 0],
    hard: [3, 1, 2, 0, 1, 3, 0, 2, 3, 1, 2, 0],
    expert: [3, 1, 2, 0, 1, 3, 2, 0, 0, 2, 3, 1, 1, 3, 2, 0],
  };
  const lanes = laneText[project.complexity] ?? laneText.normal;
  const notes: ChartNote[] = [];
  const start = Math.max(1, beatSec * 2);
  const end = Math.max(start + stepSec, duration - 1.2);
  let index = 0;
  let lastLane = -1;
  for (let time = start; time <= end && notes.length < 5000; time += stepSec, index += 1) {
    // En difícil/experto se omiten algunos pasos para que no sea mecánico.
    if (project.complexity === 'hard' && index > 0 && index % 17 === 0) continue;
    if (project.complexity === 'expert' && index > 0 && index % 23 === 0) continue;
    let lane = lanes[(index + Math.floor(rand() * 2)) % lanes.length];
    if (lane === lastLane) lane = (lane + 1 + Math.floor(rand() * 2)) % 4;
    lastLane = lane;
    const snap = snapTime(time, bpm, preset.snapBeats);
    if (snap >= duration - 0.5) break;
    const stepInCsv = index % 4;
    const holdChance = project.complexity === 'easy' ? 0.18 : project.complexity === 'normal' ? 0.12 : 0.08;
    if (stepInCsv === 1 && rand() < holdChance) {
      const holdBeats = project.complexity === 'easy' ? 2 : 1;
      const endTime = Math.min(duration - 0.3, snap + beatSec * holdBeats + stepSec);
      notes.push({ time: snap, lane, type: 'hold', endTime: round3(Math.max(snap + 0.3, endTime)) });
    } else if ((project.complexity === 'hard' && index % 13 === 6) || (project.complexity === 'expert' && index % 11 === 5)) {
      notes.push({ time: snap, lane: (lane + 2) % 4, type: 'mine' });
    } else {
      notes.push({ time: snap, lane, type: 'tap' });
    }
  }
  return notes.sort((a, b) => a.time - b.time || a.lane - b.lane);
}
