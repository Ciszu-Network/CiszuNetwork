import { z } from 'zod';
import { scanEditorContent, type PolicyScanResult } from '@/lib/contentPolicy';
import { isForbiddenUrl } from '@/lib/automod';
import type { ChartData, EditorElement, LevelEvent } from '@/types/level';

const eventScopeSchema = z.object({
  background: z.boolean().optional(),
  arrows: z.boolean().optional(),
  hud: z.boolean().optional(),
  gui: z.boolean().optional(),
  columns: z.array(z.number().int().min(0).max(3)).max(4).optional(),
  groups: z.array(z.string().trim().max(64)).max(100).optional(),
  layers: z.array(z.string().trim().max(64)).max(40).optional(),
  elements: z.array(z.string().trim().max(64)).max(200).optional(),
});

export const noteTriggerSchema = z.object({
  type: z.enum([
    'pulse', 'bounce', 'flash', 'particle_effect', 'shader', 'camera_shake', 'camera_zoom',
    'character_change', 'background_change', 'sound', 'combo_bonus',
  ]),
  data: z.union([z.string().trim().max(160), z.number().finite().min(-100000).max(100000)]).optional(),
  intensity: z.number().min(0).max(4).optional(),
  duration: z.number().min(0).max(30).optional(),
  target: z.string().trim().max(60).optional(),
  fadeIn: z.number().min(0).max(10).optional(),
  fadeOut: z.number().min(0).max(10).optional(),
  guide: z.enum(['musical', 'generative', 'pattern']).optional(),
  magnitude: z.number().min(0).max(5).optional(),
  scope: eventScopeSchema.optional(),
});

export const noteSchema = z.object({
  time: z.number().min(0).max(3600),
  lane: z.number().int().min(0).max(3),
  type: z.enum(['tap', 'hold', 'mine']),
  endTime: z.number().min(0).max(3600).optional(),
  hitEvents: z.array(noteTriggerSchema).max(8).optional(),
  missEvents: z.array(noteTriggerSchema).max(8).optional(),
  skin: z.string().trim().max(40).optional(),
});

const safeColor = z.string().trim().max(40).regex(/^(#[0-9a-fA-F]{3,8}|rgba?\([0-9.,\s%]+\)|[a-zA-Z]{3,20})$/);
const easingSchema = z.enum(['linear', 'ease_in', 'ease_out', 'ease_in_out', 'bounce', 'elastic']);

const eventSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  time: z.number().min(0).max(3600),
  type: z.enum([
    'scene_change', 'background_change', 'note_skin_change', 'bpm_change', 'shader', 'bump', 'pulse', 'bounce',
    'camera_shake', 'camera_zoom', 'character_change', 'speed_change', 'track_speed_change', 'volume_change', 'particle_effect', 'flash',
  ]),
  data: z.union([z.string().trim().max(300), z.number().finite().min(-100000).max(100000)]),
  duration: z.number().min(0).max(60).optional(),
  easing: easingSchema.optional(),
  lane: z.number().int().min(0).max(3).optional(),
  label: z.string().trim().max(120).optional(),
  color: safeColor.optional(),
  target: z.enum(['all', 'background', 'arrows']).optional(),
  fadeIn: z.number().min(0).max(10).optional(),
  fadeOut: z.number().min(0).max(10).optional(),
  guide: z.enum(['musical', 'generative', 'pattern']).optional(),
  magnitude: z.number().min(0).max(5).optional(),
  scope: eventScopeSchema.optional(),
  conditions: z.array(z.object({
    metric: z.enum(['pauses', 'misses', 'hits', 'combo', 'life', 'accuracy', 'score', 'time', 'fail_streak', 'hit_streak']),
    operator: z.enum(['>=', '<=', '==', '>', '<', '!=']),
    value: z.number().finite(),
  })).max(12).optional(),
  conditionLogic: z.enum(['and', 'or']).optional(),
  auto: z.boolean().optional(),
});

const keyframeSchema = z.object({
  time: z.number().min(0).max(3600),
  x: z.number().min(-5000).max(5000).optional(),
  y: z.number().min(-5000).max(5000).optional(),
  scale: z.number().min(0.05).max(20).optional(),
  rotation: z.number().min(-3600).max(3600).optional(),
  opacity: z.number().min(0).max(1).optional(),
  color: safeColor.optional(),
  speed: z.number().min(0.25).max(3).optional(),
  trackSpeed: z.number().min(0.5).max(2).optional(),
  sides: z.number().min(3).max(64).optional(),
  strokeWidth: z.number().min(0).max(100).optional(),
  easing: easingSchema.optional(),
});

const speedKeyframeSchema = z.object({
  time: z.number().min(0).max(3600),
  speed: z.number().min(0.25).max(3).optional(),
  trackSpeed: z.number().min(0.5).max(2).optional(),
  easing: easingSchema.optional(),
});

const safeImageUrl = z.string().trim().max(500).refine((value) => {
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !isForbiddenUrl(value);
  } catch {
    return false;
  }
}, 'invalid_image_url');

const elementSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().max(80),
  kind: z.enum(['rect', 'circle', 'triangle', 'diamond', 'star', 'ring', 'text', 'title', 'image', 'arrow', 'shape', 'polygon', 'line', 'path', 'brush']),
  x: z.number().min(-5000).max(5000),
  y: z.number().min(-5000).max(5000),
  width: z.number().min(1).max(3000),
  height: z.number().min(1).max(3000),
  rotation: z.number().min(-3600).max(3600),
  scale: z.number().min(0.05).max(20),
  opacity: z.number().min(0).max(1),
  color: safeColor,
  stroke: safeColor.optional(),
  text: z.string().max(160).optional(),
  fontSize: z.number().min(6).max(300).optional(),
  imageUrl: safeImageUrl.optional(),
  zIndex: z.number().int().min(-1000).max(1000),
  visible: z.boolean(),
  locked: z.boolean().optional(),
  startTime: z.number().min(0).max(3600),
  endTime: z.number().min(0).max(3600),
  keyframes: z.array(keyframeSchema).max(120),
  groupId: z.string().trim().max(64).nullable().optional(),
  layerId: z.string().trim().max(64).nullable().optional(),
  fillEnabled: z.boolean().optional(),
  strokeEnabled: z.boolean().optional(),
  strokeWidth: z.number().min(0).max(100).optional(),
  sides: z.number().min(3).max(64).optional(),
  vector: z.boolean().optional(),
  points: z.array(z.object({ x: z.number().finite().min(-5000).max(5000), y: z.number().finite().min(-5000).max(5000) })).max(2000).optional(),
  openPath: z.boolean().optional(),
  fontFamily: z.string().trim().max(80).optional(),
  fontWeight: z.number().min(100).max(900).optional(),
  fontStyle: z.enum(['normal', 'italic']).optional(),
  letterSpacing: z.number().min(-20).max(50).optional(),
  underline: z.boolean().optional(),
  blendMode: z.string().trim().max(32).optional(),
  filters: z.object({
    blur: z.number().min(0).max(50).optional(),
    brightness: z.number().min(0).max(4).optional(),
    contrast: z.number().min(0).max(4).optional(),
    saturate: z.number().min(0).max(4).optional(),
    hueRotate: z.number().min(-360).max(360).optional(),
    grayscale: z.number().min(0).max(1).optional(),
    sepia: z.number().min(0).max(1).optional(),
  }).optional(),
  mask: z.boolean().optional(),
  rasterized: z.boolean().optional(),
  editable: z.boolean().optional(),
  system: z.enum(['hud', 'chart', 'gameplay']).nullable().optional(),
});

const recordingSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().max(80),
  start: z.number().min(0).max(3600),
  end: z.number().min(0).max(3600),
  createdAt: z.string().max(40),
  notes: z.array(noteSchema).max(5000),
});

const metaSchema = z.object({
  complexity: z.enum(['easy', 'normal', 'hard', 'expert']).optional(),
  difficultyRating: z.number().min(0).max(20).optional(),
  speed: z.number().min(0.25).max(3).optional(),
  trackSpeed: z.number().min(0.5).max(2).optional(),
  safeForWork: z.boolean().optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(12).optional(),
  editorVersion: z.string().trim().max(20).optional(),
  snapBeats: z.number().min(0.0625).max(8).optional(),
  artistLocked: z.boolean().optional(),
  backgroundUrl: z.string().trim().max(500).optional(),
  endDelaySec: z.number().min(1).max(8).optional(),
  recordings: z.array(recordingSchema).max(24).optional(),
});

const chartVariantSchema = z.object({
  offset: z.number().min(-30).max(30).optional(),
  notes: z.array(noteSchema).max(5000),
  events: z.array(eventSchema).max(1000).optional(),
  elements: z.array(elementSchema).max(200).optional(),
  speed: z.number().min(0.25).max(3).optional(),
  trackSpeed: z.number().min(0.5).max(2).optional(),
});

const sceneSchema = z.object({}).passthrough();

export const chartSchema = z.object({
  formatVersion: z.string().max(12).optional(),
  offset: z.number().min(-30).max(30).optional(),
  notes: z.array(noteSchema).max(5000),
  events: z.array(eventSchema).max(1000).optional(),
  elements: z.array(elementSchema).max(200).optional(),
  scene: sceneSchema.optional(),
  variants: z.partialRecord(z.enum(['easy', 'normal', 'hard', 'expert']), chartVariantSchema).optional(),
  speedKeyframes: z.array(speedKeyframeSchema).max(200).optional(),
  meta: metaSchema.optional(),
});

export type EditorChartInput = z.infer<typeof chartSchema>;

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function normalizeScene(raw: unknown) {
  const defaultColumns: Array<import('@/types/level').EditorColumnConfig> = [0, 1, 2, 3].map((lane) => ({ lane, name: `Columna ${lane + 1}`, visible: true, opacity: 1, rotation: 0, offsetX: 0, offsetY: 0, scale: 1, speed: 1, color: null, keyframes: [] }));
  if (!raw || typeof raw !== 'object') return undefined;
  const data = raw as Record<string, any>;
  const clamp = (value: unknown, min: number, max: number, fallback: number) => {
    const num = Number(value);
    return Number.isFinite(num) ? Math.max(min, Math.min(max, num)) : fallback;
  };
  const layersRaw = Array.isArray(data.layers) ? data.layers : [];
  const groupsRaw = Array.isArray(data.groups) ? data.groups : [];
  const columnsRaw = Array.isArray(data.columns) ? data.columns : [];
  const hudRaw = data.hud && typeof data.hud === 'object' ? data.hud : {};
  const autoRaw = data.automation && typeof data.automation === 'object' ? data.automation : {};
  const normalizeLayerRow = (row: any): import('@/types/level').EditorLayer => ({
    id: String(row.id).slice(0, 64),
    name: String(row.name ?? 'Capa').slice(0, 80),
    kind: ['gameplay', 'chart', 'hud', 'graphics', 'vector', 'raster'].includes(String(row.kind)) ? row.kind : 'graphics',
    ...(row.parentId ? { parentId: String(row.parentId).slice(0, 64) } : {}),
    locked: Boolean(row.locked),
    visible: row.visible !== false,
    opacity: clamp(row.opacity, 0, 1, 1),
    ...(typeof row.blendMode === 'string' ? { blendMode: row.blendMode.slice(0, 32) } : {}),
    ...(row.filters && typeof row.filters === 'object' ? { filters: row.filters } : {}),
    system: Boolean(row.system),
    editable: row.editable !== false,
    order: clamp(row.order, -1000, 1000, 0),
    vector: row.vector === true,
    mask: row.mask === true,
  });
  const mandatoryLayerDefs: Array<import('@/types/level').EditorLayer> = [
    { id: 'layer_gameplay', name: 'Gameplay', kind: 'gameplay', order: -1000, system: true, editable: false, opacity: 1, visible: true },
    { id: 'layer_chart', name: 'Espectro de flechas', kind: 'chart', parentId: 'layer_gameplay', order: 0, system: true, editable: false, opacity: 1, visible: true },
    { id: 'layer_hud', name: 'GUI', kind: 'hud', parentId: 'layer_gameplay', order: 1000, system: true, editable: false, opacity: 1, visible: true },
  ];
  const normalizedRawLayers = layersRaw.slice(0, 40).filter((row: any) => row && typeof row === 'object' && String(row.id ?? '').trim()).map(normalizeLayerRow);
  const layers: import('@/types/level').EditorLayer[] = mandatoryLayerDefs.map((def) => {
    const found = normalizedRawLayers.find((row: any) => row.id === def.id);
    return found ? { ...def, ...found, name: def.name, kind: def.kind, system: true, editable: false, mask: false, order: def.order } : def;
  });
  for (const row of normalizedRawLayers) {
    if (layers.some((layer) => layer.id === row.id) || layers.length >= 40) continue;
    layers.push(row);
  }
  layers.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const normalizeGroupRow = (row: any): import('@/types/level').EditorGroup => ({
    id: String(row.id).slice(0, 64),
    name: String(row.name ?? 'Grupo').slice(0, 80),
    ...(row.parentId ? { parentId: String(row.parentId).slice(0, 64) } : {}),
    ...(row.layerId ? { layerId: String(row.layerId).slice(0, 64) } : {}),
    locked: Boolean(row.locked),
    visible: row.visible !== false,
    x: clamp(row.x, -5000, 5000, 0),
    y: clamp(row.y, -5000, 5000, 0),
    scale: clamp(row.scale, 0.05, 20, 1),
    rotation: clamp(row.rotation, -3600, 3600, 0),
    opacity: clamp(row.opacity, 0, 1, 1),
    ...(row.startTime !== undefined ? { startTime: clamp(row.startTime, 0, 3600, 0) } : {}),
    ...(row.endTime !== undefined ? { endTime: clamp(row.endTime, 0, 3600, 0) } : {}),
    ...(Array.isArray(row.keyframes) ? { keyframes: row.keyframes.slice(0, 200) } : {}),
    system: Boolean(row.system),
    root: Boolean(row.root),
  });
  const mandatoryGroups: Array<import('@/types/level').EditorGroup> = [
    { id: 'gameplay_root', name: 'Gameplay', root: true, system: true, x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, layerId: 'layer_gameplay' },
    { id: 'group_arrows', name: 'Flechas', system: true, x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, parentId: 'gameplay_root', layerId: 'layer_chart' },
    { id: 'group_hud', name: 'GUI', system: true, x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, parentId: 'gameplay_root', layerId: 'layer_hud' },
  ];
  const normalizedRawGroups = groupsRaw.slice(0, 300).filter((row: any) => row && typeof row === 'object' && String(row.id ?? '').trim()).map(normalizeGroupRow);
  const groups: import('@/types/level').EditorGroup[] = mandatoryGroups.map((def) => ({ ...def }));
  for (const row of normalizedRawGroups) {
    if (groups.some((group) => group.id === row.id) || groups.length >= 300) continue;
    groups.push({ ...row, parentId: row.parentId || 'gameplay_root' });
  }
  const columns = defaultColumns.map((def) => {
    const found = columnsRaw.find((row: any) => row && Number(row.lane) === def.lane);
    if (!found) return def;
    return {
      ...def,
      ...(typeof found.name === 'string' ? { name: found.name.slice(0, 60) } : {}),
      visible: found.visible !== false,
      opacity: clamp(found.opacity, 0, 1, 1),
      rotation: clamp(found.rotation, -3600, 3600, 0),
      offsetX: clamp(found.offsetX, -3000, 3000, 0),
      offsetY: clamp(found.offsetY, -3000, 3000, 0),
      scale: clamp(found.scale, 0.05, 10, 1),
      speed: clamp(found.speed, 0.25, 4, 1),
      color: typeof found.color === 'string' && found.color ? found.color.slice(0, 40) : null,
      ...(typeof found.blendMode === 'string' ? { blendMode: found.blendMode.slice(0, 32) } : {}),
      ...(found.filters && typeof found.filters === 'object' ? { filters: found.filters } : {}),
      keyframes: Array.isArray(found.keyframes) ? found.keyframes.slice(0, 200) as import('@/types/level').EditorColumnKeyframe[] : [],
    };
  });
  const panelIds = ['song', 'score', 'combo', 'maxCombo', 'kps', 'mistakes', 'accuracy', 'hits', 'progress', 'record', 'life', 'tempo'] as const;
  const rawPanels = hudRaw.panels && typeof hudRaw.panels === 'object' ? hudRaw.panels as Record<string, any> : {};
  const panels = Object.fromEntries(panelIds.map((id) => {
    const src = rawPanels[id] && typeof rawPanels[id] === 'object' ? rawPanels[id] : {};
    return [id, {
      opacity: clamp(src.opacity, 0, 1, 1),
      x: clamp(src.x, -3000, 3000, 0),
      y: clamp(src.y, -3000, 3000, 0),
      scale: clamp(src.scale, 0.05, 5, 1),
      rotation: clamp(src.rotation, -3600, 3600, 0),
    }];
  }));
  const hud = {
    visible: true,
    opacity: clamp(hudRaw.opacity, 0, 1, 1),
    scale: clamp(hudRaw.scale, 0.1, 5, 1),
    x: clamp(hudRaw.x, -3000, 3000, 0),
    y: clamp(hudRaw.y, -3000, 3000, 0),
    rotation: clamp(hudRaw.rotation, -3600, 3600, 0),
    showScore: true,
    showLife: true,
    showCombo: true,
    showSongInfo: true,
    panels,
  };
  const normalizeAuto = (key: 'bounce' | 'pulse' | 'flash' | 'autoWait', fallback: Record<string, any>) => {
    const src = autoRaw[key] && typeof autoRaw[key] === 'object' ? autoRaw[key] : {};
    return {
      ...fallback,
      enabled: src.enabled === true,
      intensity: clamp(src.intensity, 0, 4, fallback.intensity),
      duration: clamp(src.duration, 0.05, 10, fallback.duration),
      guide: ['musical', 'generative', 'pattern'].includes(String(src.guide)) ? src.guide : fallback.guide,
      magnitude: clamp(src.magnitude, 0, 2, fallback.magnitude ?? 0),
      ...(typeof src.color === 'string' ? { color: src.color.slice(0, 40) } : fallback.color ? { color: fallback.color } : {}),
      ...(key === 'autoWait' ? {
        inSec: clamp(src.inSec, 0, 10, fallback.inSec ?? 2),
        outSec: clamp(src.outSec, 0, 10, fallback.outSec ?? 3),
        lookaheadSec: clamp(src.lookaheadSec, 0.5, 20, fallback.lookaheadSec ?? 3),
        fadeSec: clamp(src.fadeSec, 0.05, 5, fallback.fadeSec ?? 0.35),
      } : {}),
    };
  };
  return {
    layers,
    groups,
    columns,
    hud,
    automation: {
      bounce: normalizeAuto('bounce', { enabled: false, intensity: 0.6, duration: 0.35, guide: 'musical', magnitude: 0.06 }),
      pulse: normalizeAuto('pulse', { enabled: false, intensity: 0.5, duration: 0.4, guide: 'musical', magnitude: 0.1 }),
      flash: normalizeAuto('flash', { enabled: false, intensity: 0.4, duration: 0.25, guide: 'pattern', color: '#ffffff' }),
      autoWait: normalizeAuto('autoWait', { enabled: false, intensity: 1, duration: 0.35, guide: 'pattern', inSec: 0.4, outSec: 0.5, lookaheadSec: 3, fadeSec: 0.35 }),
    },
  };
}

function normalizeTriggerEvents(raw: z.infer<typeof noteTriggerSchema>[] | undefined) {
  if (!raw || raw.length === 0) return undefined;
  return raw.map((event) => ({
    type: event.type,
    ...(event.data !== undefined ? { data: event.data } : {}),
    ...(event.intensity !== undefined ? { intensity: round3(event.intensity) } : {}),
    ...(event.duration !== undefined ? { duration: round3(event.duration) } : {}),
    ...(event.target ? { target: event.target } : {}),
    ...(event.fadeIn !== undefined ? { fadeIn: round3(event.fadeIn) } : {}),
    ...(event.fadeOut !== undefined ? { fadeOut: round3(event.fadeOut) } : {}),
    ...(event.guide ? { guide: event.guide } : {}),
    ...(event.magnitude !== undefined ? { magnitude: round3(event.magnitude) } : {}),
    ...(event.scope ? { scope: event.scope } : {}),
  }));
}

function normalizeEvent(event: z.infer<typeof eventSchema>): LevelEvent {
  return {
    ...(event.id ? { id: event.id } : {}),
    time: round3(event.time),
    type: event.type,
    data: typeof event.data === 'number' ? round3(event.data) : event.data,
    ...(event.duration !== undefined ? { duration: round3(event.duration) } : {}),
    ...(event.easing ? { easing: event.easing } : {}),
    ...(event.lane !== undefined ? { lane: event.lane } : {}),
    ...(event.label ? { label: event.label } : {}),
    ...(event.color ? { color: event.color } : {}),
    ...(event.target ? { target: event.target } : {}),
    ...(event.fadeIn !== undefined ? { fadeIn: round3(event.fadeIn) } : {}),
    ...(event.fadeOut !== undefined ? { fadeOut: round3(event.fadeOut) } : {}),
    ...(event.guide ? { guide: event.guide } : {}),
    ...(event.magnitude !== undefined ? { magnitude: round3(event.magnitude) } : {}),
    ...(event.scope ? { scope: event.scope } : {}),
    ...(event.conditions && event.conditions.length > 0 ? { conditions: event.conditions } : {}),
    ...(event.conditionLogic ? { conditionLogic: event.conditionLogic } : {}),
    ...(event.auto ? { auto: true } : {}),
  };
}

function normalizeElement(element: z.infer<typeof elementSchema>): EditorElement {
  const startTime = round3(Math.max(0, Math.min(element.startTime, element.endTime)));
  const endTime = round3(Math.max(element.startTime, element.endTime));
  return {
    id: element.id,
    name: element.name || 'Elemento',
    kind: element.kind,
    x: round3(element.x),
    y: round3(element.y),
    width: round3(element.width),
    height: round3(element.height),
    rotation: round3(element.rotation),
    scale: round3(element.scale),
    opacity: round3(element.opacity),
    color: element.color,
    ...(element.stroke ? { stroke: element.stroke } : {}),
    ...(element.text !== undefined ? { text: element.text.slice(0, 160) } : {}),
    ...(element.fontSize !== undefined ? { fontSize: round3(element.fontSize) } : {}),
    ...(element.imageUrl ? { imageUrl: element.imageUrl } : {}),
    zIndex: element.zIndex,
    visible: element.visible,
    ...(element.locked ? { locked: true } : {}),
    ...(element.groupId ? { groupId: element.groupId } : {}),
    ...(element.layerId ? { layerId: element.layerId } : {}),
    ...(element.fillEnabled !== undefined ? { fillEnabled: element.fillEnabled } : {}),
    ...(element.strokeEnabled !== undefined ? { strokeEnabled: element.strokeEnabled } : {}),
    ...(element.strokeWidth !== undefined ? { strokeWidth: round3(element.strokeWidth) } : {}),
    ...(element.sides !== undefined ? { sides: element.sides } : {}),
    ...(element.vector ? { vector: true } : {}),
    ...(element.points ? { points: element.points.map((p) => ({ x: round3(p.x), y: round3(p.y) })) } : {}),
    ...(element.openPath ? { openPath: true } : {}),
    ...(element.fontFamily ? { fontFamily: element.fontFamily } : {}),
    ...(element.fontWeight !== undefined ? { fontWeight: element.fontWeight } : {}),
    ...(element.fontStyle ? { fontStyle: element.fontStyle } : {}),
    ...(element.letterSpacing !== undefined ? { letterSpacing: round3(element.letterSpacing) } : {}),
    ...(element.underline ? { underline: true } : {}),
    ...(element.blendMode ? { blendMode: element.blendMode } : {}),
    ...(element.filters ? { filters: element.filters } : {}),
    ...(element.mask ? { mask: true } : {}),
    ...(element.rasterized ? { rasterized: true } : {}),
    ...(element.editable === false ? { editable: false } : {}),
    ...(element.system ? { system: element.system } : {}),
    startTime,
    endTime,
    keyframes: element.keyframes
      .slice()
      .sort((a, b) => a.time - b.time)
      .map((frame) => ({
        time: round3(frame.time),
        ...(frame.x !== undefined ? { x: round3(frame.x) } : {}),
        ...(frame.y !== undefined ? { y: round3(frame.y) } : {}),
        ...(frame.scale !== undefined ? { scale: round3(frame.scale) } : {}),
        ...(frame.rotation !== undefined ? { rotation: round3(frame.rotation) } : {}),
        ...(frame.opacity !== undefined ? { opacity: round3(frame.opacity) } : {}),
        ...(frame.color ? { color: frame.color } : {}),
        ...(frame.speed !== undefined ? { speed: round3(frame.speed) } : {}),
        ...(frame.trackSpeed !== undefined ? { trackSpeed: round3(frame.trackSpeed) } : {}),
        ...(frame.sides !== undefined ? { sides: frame.sides } : {}),
        ...(frame.strokeWidth !== undefined ? { strokeWidth: round3(frame.strokeWidth) } : {}),
        ...(frame.easing ? { easing: frame.easing } : {}),
      })),
  };
}

/** Valida y normaliza cualquier chart (legacy o documento rico del editor). */
function normalizeNoteList(rawNotes: z.infer<typeof noteSchema>[]) {
  return rawNotes
    .slice()
    .sort((a, b) => a.time - b.time || a.lane - b.lane)
    .map((note) => {
      const hitEvents = normalizeTriggerEvents(note.hitEvents);
      const missEvents = normalizeTriggerEvents(note.missEvents);
      return {
        time: round3(note.time),
        lane: note.lane,
        type: note.type,
        ...(note.type === 'hold' && note.endTime !== undefined
          ? { endTime: round3(Math.max(note.time + 0.05, note.endTime)) }
          : {}),
        ...(hitEvents ? { hitEvents } : {}),
        ...(missEvents ? { missEvents } : {}),
        ...(note.skin ? { skin: note.skin } : {}),
      };
    });
}

export function normalizeChart(raw: unknown, fallbackOffset = 0): ChartData | null {
  const parsed = chartSchema.safeParse(raw);
  if (!parsed.success) return null;
  const data = parsed.data;
  const notes = normalizeNoteList(data.notes);
  const variants: NonNullable<ChartData['variants']> = {};
  if (data.variants) {
    for (const [key, variant] of Object.entries(data.variants)) {
      if (!variant) continue;
      variants[key as keyof typeof variants] = {
        offset: round3(variant.offset ?? fallbackOffset),
        notes: normalizeNoteList(variant.notes),
        ...(variant.events && variant.events.length > 0 ? { events: variant.events.slice().sort((a, b) => a.time - b.time).map(normalizeEvent) } : {}),
        ...(variant.elements && variant.elements.length > 0 ? { elements: variant.elements.map(normalizeElement) } : {}),
        ...(variant.speed !== undefined ? { speed: round3(variant.speed) } : {}),
        ...(variant.trackSpeed !== undefined ? { trackSpeed: round3(variant.trackSpeed) } : {}),
      };
    }
  }
  return {
    formatVersion: data.formatVersion ?? '1.0',
    offset: data.offset ?? fallbackOffset,
    notes,
    ...(data.events && data.events.length > 0
      ? { events: data.events.slice().sort((a, b) => a.time - b.time).map(normalizeEvent) }
      : {}),
    ...(data.elements && data.elements.length > 0
      ? { elements: data.elements.map(normalizeElement) }
      : {}),
    ...(data.scene ? { scene: normalizeScene(data.scene) } : {}),
    ...(Object.keys(variants).length > 0 ? { variants } : {}),
    ...(data.speedKeyframes && data.speedKeyframes.length > 0
      ? { speedKeyframes: data.speedKeyframes.slice().sort((a, b) => a.time - b.time).map((frame) => ({
        time: round3(frame.time),
        ...(frame.speed !== undefined ? { speed: round3(frame.speed) } : {}),
        ...(frame.trackSpeed !== undefined ? { trackSpeed: round3(frame.trackSpeed) } : {}),
        ...(frame.easing ? { easing: frame.easing } : {}),
      })) }
      : {}),
    ...(data.meta ? {
      meta: {
        ...(data.meta.complexity ? { complexity: data.meta.complexity } : {}),
        ...(data.meta.difficultyRating !== undefined ? { difficultyRating: data.meta.difficultyRating } : {}),
        ...(data.meta.speed !== undefined ? { speed: round3(data.meta.speed) } : {}),
        ...(data.meta.trackSpeed !== undefined ? { trackSpeed: round3(data.meta.trackSpeed) } : {}),
        ...(data.meta.safeForWork !== undefined ? { safeForWork: data.meta.safeForWork } : {}),
        ...(data.meta.tags ? { tags: Array.from(new Set(data.meta.tags)) } : {}),
        ...(data.meta.editorVersion ? { editorVersion: data.meta.editorVersion } : {}),
        ...(data.meta.snapBeats !== undefined ? { snapBeats: data.meta.snapBeats } : {}),
        ...(data.meta.artistLocked !== undefined ? { artistLocked: data.meta.artistLocked } : {}),
        ...(data.meta.backgroundUrl ? { backgroundUrl: data.meta.backgroundUrl } : {}),
        ...(data.meta.endDelaySec !== undefined ? { endDelaySec: round3(data.meta.endDelaySec) } : {}),
        ...(data.meta.recordings && data.meta.recordings.length > 0 ? { recordings: data.meta.recordings } : {}),
      },
    } : {}),
  };
}

/** Escanea título/descripción + textos del chart (elementos, eventos, tags). */
export function scanLevelDocument(input: {
  title?: string | null;
  description?: string | null;
  chart?: unknown;
}): PolicyScanResult {
  const parsed = chartSchema.safeParse(input.chart);
  const chart = parsed.success ? parsed.data : null;
  return scanEditorContent({
    title: input.title,
    description: input.description,
    tags: chart?.meta?.tags ?? [],
    elements: (chart?.elements ?? []).map((element) => ({ name: element.name, text: element.text })),
    events: (chart?.events ?? []).map((event) => ({ label: event.label, data: event.data })),
  });
}

export function chartForClientNormalized(raw: unknown, fallbackOffset = 0): ChartData | null {
  return normalizeChart(raw, fallbackOffset);
}
