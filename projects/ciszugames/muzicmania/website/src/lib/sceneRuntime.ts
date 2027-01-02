import type {
  AutoEventConfig,
  EditorAutomation,
  EditorColumnConfig,
  EditorColumnKeyframe,
  EditorElement,
  EditorGroup,
  EditorKeyframe,
  EditorScene,
  EventCondition,
  EventScope,
  LevelEvent,
} from '@/types/level';
import { resolveElementAt, type ResolvedElement } from '@/lib/editor/editorModel';

export interface RuntimeStats {
  pauses: number;
  misses: number;
  hits: number;
  combo: number;
  life: number;
  accuracy: number;
  score: number;
  failStreak: number;
  hitStreak: number;
  elapsed: number;
}

export const EMPTY_RUNTIME_STATS: RuntimeStats = {
  pauses: 0,
  misses: 0,
  hits: 0,
  combo: 0,
  life: 100,
  accuracy: 100,
  score: 0,
  failStreak: 0,
  hitStreak: 0,
  elapsed: 0,
};

export interface TargetEffect {
  opacityMul: number;
  scaleMul: number;
  rotationAdd: number;
  xAdd: number;
  yAdd: number;
  filterCss: string;
  flashColor: string | null;
  flashAlpha: number;
}

export interface ColumnRuntimeState {
  lane: number;
  visible: boolean;
  opacity: number;
  rotation: number;
  offsetX: number;
  offsetY: number;
  scale: number;
  speed: number;
  color: string | null;
  blendMode?: string;
  filterCss: string;
}

export interface HudRuntimeState {
  visible: boolean;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  filterCss: string;
}

export interface GroupRuntimeState {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  visible: boolean;
  filterCss: string;
}

export interface AutoRuntimeState {
  bounce: number;
  pulse: number;
  flashAlpha: number;
  flashColor: string | null;
  arrowsVisibility: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function filterCssFrom(filters: unknown): string {
  if (!filters || typeof filters !== 'object') return '';
  const record = filters as Record<string, number | undefined>;
  const parts: string[] = [];
  const blur = Number(record.blur);
  const brightness = Number(record.brightness);
  const contrast = Number(record.contrast);
  const saturate = Number(record.saturate);
  const hueRotate = Number(record.hueRotate);
  const grayscale = Number(record.grayscale);
  const sepia = Number(record.sepia);
  if (Number.isFinite(blur) && blur > 0) parts.push(`blur(${blur}px)`);
  if (Number.isFinite(brightness) && brightness !== 0 && brightness !== 1) parts.push(`brightness(${brightness})`);
  if (Number.isFinite(contrast) && contrast !== 0 && contrast !== 1) parts.push(`contrast(${contrast})`);
  if (Number.isFinite(saturate) && saturate !== 0 && saturate !== 1) parts.push(`saturate(${saturate})`);
  if (Number.isFinite(hueRotate) && hueRotate !== 0) parts.push(`hue-rotate(${hueRotate}deg)`);
  if (Number.isFinite(grayscale) && grayscale > 0) parts.push(`grayscale(${grayscale})`);
  if (Number.isFinite(sepia) && sepia > 0) parts.push(`sepia(${sepia})`);
  return parts.join(' ');
}

export function combineFilters(...parts: Array<string | undefined | null>): string {
  return parts.filter((part): part is string => Boolean(part && part.trim())).join(' ');
}

export function evaluateCondition(condition: EventCondition, stats: RuntimeStats): boolean {
  const raw = (stats as unknown as Record<string, number | undefined>)[condition.metric];
  const actual = Number.isFinite(Number(raw)) ? Number(raw) : 0;
  const expected = Number(condition.value) || 0;
  switch (condition.operator) {
    case '>=': return actual >= expected;
    case '<=': return actual <= expected;
    case '==': return Math.abs(actual - expected) < 0.0001;
    case '>': return actual > expected;
    case '<': return actual < expected;
    case '!=': return Math.abs(actual - expected) >= 0.0001;
    default: return true;
  }
}

export function eventPassesConditions(event: LevelEvent, stats: RuntimeStats, elapsed: number): boolean {
  const conditions = Array.isArray(event.conditions) ? event.conditions : [];
  if (conditions.length === 0) return true;
  const merged = { ...stats, elapsed: stats.elapsed || elapsed };
  const results = conditions.map((condition) => evaluateCondition(condition, merged));
  return event.conditionLogic === 'or' ? results.some(Boolean) : results.every(Boolean);
}

export interface EventTargetContext {
  kind: 'background' | 'arrows' | 'column' | 'hud' | 'element' | 'group' | 'layer';
  lane?: number;
  id?: string;
  layerId?: string | null;
  groupChain?: string[];
}

export function scopeHasSpecificity(scope: EventScope | undefined): boolean {
  if (!scope) return false;
  return Boolean(
    scope.background || scope.arrows || scope.hud || scope.gui
    || (Array.isArray(scope.columns) && scope.columns.length > 0)
    || (Array.isArray(scope.groups) && scope.groups.length > 0)
    || (Array.isArray(scope.layers) && scope.layers.length > 0)
    || (Array.isArray(scope.elements) && scope.elements.length > 0)
  );
}

export function eventAffectsTarget(event: LevelEvent, target: EventTargetContext): boolean {
  const scope = event.scope;
  if (scope && scopeHasSpecificity(scope)) {
    if (target.kind === 'background') return scope.background === true;
    if (target.kind === 'hud') return scope.hud === true || scope.gui === true;
    if (target.kind === 'arrows') return scope.arrows === true || (Array.isArray(scope.columns) && scope.columns.length > 0);
    if (target.kind === 'column') {
      if (scope.arrows === true) return true;
      return typeof target.lane === 'number' && Array.isArray(scope.columns) && scope.columns.includes(target.lane);
    }
    if (target.kind === 'element') {
      if (scope.arrows === true) return true;
      if (target.id && Array.isArray(scope.elements) && scope.elements.includes(target.id)) return true;
      if (target.layerId && Array.isArray(scope.layers) && scope.layers.includes(target.layerId)) return true;
      if (Array.isArray(scope.groups) && target.groupChain?.some((groupId) => scope.groups!.includes(groupId))) return true;
      return false;
    }
    if (target.kind === 'group') {
      if (target.id && Array.isArray(scope.groups) && scope.groups.includes(target.id)) return true;
      if (Array.isArray(scope.groups) && target.groupChain?.some((groupId) => scope.groups!.includes(groupId))) return true;
      if (target.layerId && Array.isArray(scope.layers) && scope.layers.includes(target.layerId)) return true;
      return false;
    }
    if (target.kind === 'layer') {
      return Boolean(target.id && Array.isArray(scope.layers) && scope.layers.includes(target.id));
    }
    return false;
  }
  const legacy = String(event.target || 'all');
  if (legacy === 'background') return target.kind === 'background';
  if (legacy === 'arrows') return target.kind === 'arrows' || target.kind === 'column';
  if (legacy === 'hud' || legacy === 'gui') return target.kind === 'hud';
  // all: todos los elementos de gameplay, pero nunca el HUD salvo que lo pida el scope.
  return target.kind !== 'hud';
}

function guideWave(guide: LevelEvent['guide'], time: number, bpm: number, seed = 0): number {
  if (guide === 'generative') {
    const base = time * 4.1 + seed * 1.7;
    return clamp(0.45 + 0.35 * Math.sin(base) + 0.2 * Math.sin(base * 0.37 + 1.3), 0, 1);
  }
  if (guide === 'pattern') {
    const beat = 60 / Math.max(40, bpm || 120);
    const phase = (time % beat) / beat;
    return Math.pow(Math.max(0, 1 - phase), 2.2);
  }
  // musical: sigue el pulso con un pequeño acento por tiempo fuerte
  const beatHz = Math.max(0.5, (bpm || 120) / 60);
  const pulse = 0.5 + 0.5 * Math.sin(time * beatHz * Math.PI * 2 - Math.PI / 2);
  return 0.25 + 0.75 * pulse;
}

export function activeEventsAt(events: LevelEvent[] | undefined, time: number, stats: RuntimeStats): LevelEvent[] {
  if (!Array.isArray(events) || events.length === 0) return [];
  return events.filter((event) => {
    if (event.time > time + 0.001) return false;
    const defDuration = event.type === 'pulse' || event.type === 'bounce' || event.type === 'bump' || event.type === 'flash' ? 0.4 : 2;
    const duration = event.duration ?? defDuration;
    if (duration > 0 && time > event.time + duration + 0.001) return false;
    const persistent = event.type === 'shader' || event.type === 'background_change' || event.type === 'scene_change' || event.type === 'character_change' || event.type === 'note_skin_change' || event.type === 'bpm_change' || event.type === 'speed_change' || event.type === 'track_speed_change' || event.type === 'volume_change';
    if (!persistent && duration <= 0) return false;
    return eventPassesConditions(event, stats, time);
  });
}

export function targetEffectFromEvents(
  events: LevelEvent[] | undefined,
  target: EventTargetContext,
  time: number,
  bpm: number,
  stats: RuntimeStats,
): TargetEffect {
  const effect: TargetEffect = {
    opacityMul: 1,
    scaleMul: 1,
    rotationAdd: 0,
    xAdd: 0,
    yAdd: 0,
    filterCss: '',
    flashColor: null,
    flashAlpha: 0,
  };
  if (!Array.isArray(events) || events.length === 0) return effect;
  const filters: string[] = [];
  for (const event of events) {
    if (event.time > time + 0.001) break;
    if (!eventAffectsTarget(event, target)) continue;
    if (!eventPassesConditions(event, stats, time)) continue;
    const defDuration = event.type === 'pulse' || event.type === 'bounce' || event.type === 'bump' || event.type === 'flash' ? 0.4 : 0.5;
    const duration = Math.max(0.05, event.duration ?? defDuration);
    const age = time - event.time;
    if (age < 0 || age > duration) continue;
    const decay = Math.max(0, 1 - age / duration);
    const strength = clamp(Number(event.data) || 1, 0.1, 4) * decay * (Number(event.magnitude) > 0 ? 1 + Number(event.magnitude) : 1);
    const wave = guideWave(event.guide, time, bpm, event.time * 0.13);
    if (event.type === 'pulse' || event.type === 'bump') {
      const sat = 1 + strength * (0.25 + wave * 0.5);
      const contrast = 1 + strength * (0.08 + wave * 0.28);
      const brightness = 1 + strength * (0.04 + wave * 0.22);
      filters.push(`saturate(${sat.toFixed(3)})`, `contrast(${contrast.toFixed(3)})`, `brightness(${brightness.toFixed(3)})`);
      effect.opacityMul *= clamp(1 - strength * 0.05 * (1 - wave), 0.6, 1);
    } else if (event.type === 'bounce') {
      const amount = strength * (0.04 + wave * 0.11);
      effect.scaleMul *= 1 + amount;
      effect.rotationAdd += Math.sin(time * Math.max(0.5, (bpm || 120) / 60) * Math.PI * 2) * strength * 2.2;
      effect.yAdd += Math.sin(age * 18) * strength * 2;
    } else if (event.type === 'flash') {
      const color = typeof event.data === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(event.data)
        ? event.data
        : (event.color && /^#[0-9a-fA-F]{3,8}$/.test(event.color) ? event.color : '#ffffff');
      effect.flashColor = color;
      effect.flashAlpha = Math.max(effect.flashAlpha, clamp(strength * 0.55, 0, 0.85));
      effect.filterCss = combineFilters(effect.filterCss, `brightness(${(1 + strength * 0.45).toFixed(3)})`);
    }
  }
  effect.filterCss = combineFilters(filterCssFrom(undefined), ...filters, effect.filterCss);
  return effect;
}

function interpolateKeyframeValue(frames: EditorKeyframe[] | undefined, time: number, base: Record<string, number | undefined>): Record<string, number | undefined> {
  if (!frames || frames.length === 0) return base;
  const sorted = [...frames].sort((a, b) => a.time - b.time);
  let prev: EditorKeyframe | null = null;
  let next: EditorKeyframe | null = null;
  for (const frame of sorted) {
    if (frame.time <= time) prev = frame;
    else if (!next) next = frame;
  }
  if (!prev && !next) return base;
  if (!next) {
    const result: Record<string, number | undefined> = { ...base };
    for (const key of ['x', 'y', 'scale', 'rotation', 'opacity']) {
      const value = (prev as unknown as Record<string, number | undefined> | null)?.[key];
      if (value !== undefined) result[key] = value;
    }
    return result;
  }
  if (!prev) {
    const result: Record<string, number | undefined> = { ...base };
    for (const key of ['x', 'y', 'scale', 'rotation', 'opacity']) {
      const value = (next as unknown as Record<string, number | undefined>)[key];
      if (value !== undefined) result[key] = value;
    }
    return result;
  }
  const span = Math.max(0.0001, next.time - prev.time);
  const t = clamp((time - prev.time) / span, 0, 1);
  const eased = prev.easing === 'ease_in' ? t * t : prev.easing === 'ease_out' ? 1 - (1 - t) * (1 - t) : prev.easing === 'ease_in_out' ? (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2) : t;
  const result: Record<string, number | undefined> = { ...base };
  for (const key of ['x', 'y', 'scale', 'rotation', 'opacity']) {
    const start = (prev as unknown as Record<string, number | undefined>)[key] ?? base[key] ?? 0;
    const end = (next as unknown as Record<string, number | undefined>)[key] ?? start;
    result[key] = start + (end - start) * eased;
  }
  return result;
}

function interpolateColumnFrames(frames: EditorColumnKeyframe[] | undefined, time: number, column: EditorColumnConfig): EditorColumnConfig {
  if (!frames || frames.length === 0) return column;
  const sorted = [...frames].sort((a, b) => a.time - b.time);
  let prev: EditorColumnKeyframe | null = null;
  let next: EditorColumnKeyframe | null = null;
  for (const frame of sorted) {
    if (frame.time <= time) prev = frame;
    else if (!next) next = frame;
  }
  if (!prev && !next) return column;
  if (!prev || !next) {
    const frame = (prev ?? next)!;
    return {
      ...column,
      ...(frame.opacity !== undefined ? { opacity: frame.opacity } : {}),
      ...(frame.rotation !== undefined ? { rotation: frame.rotation } : {}),
      ...(frame.offsetX !== undefined ? { offsetX: frame.offsetX } : {}),
      ...(frame.offsetY !== undefined ? { offsetY: frame.offsetY } : {}),
      ...(frame.scale !== undefined ? { scale: frame.scale } : {}),
      ...(frame.speed !== undefined ? { speed: frame.speed } : {}),
      ...(frame.color !== undefined ? { color: frame.color } : {}),
    };
  }
  const span = Math.max(0.0001, next.time - prev.time);
  const t = clamp((time - prev.time) / span, 0, 1);
  const lerp = (a: number, b: number) => a + (b - a) * t;
  return {
    ...column,
    opacity: lerp(prev.opacity ?? column.opacity, next.opacity ?? prev.opacity ?? column.opacity),
    rotation: lerp(prev.rotation ?? column.rotation, next.rotation ?? prev.rotation ?? column.rotation),
    offsetX: lerp(prev.offsetX ?? column.offsetX, next.offsetX ?? prev.offsetX ?? column.offsetX),
    offsetY: lerp(prev.offsetY ?? column.offsetY, next.offsetY ?? prev.offsetY ?? column.offsetY),
    scale: lerp(prev.scale ?? column.scale, next.scale ?? prev.scale ?? column.scale),
    speed: lerp(prev.speed ?? column.speed, next.speed ?? prev.speed ?? column.speed),
    color: next.color ?? prev.color ?? column.color ?? null,
  };
}

export function autoGuideValue(config: AutoEventConfig, time: number, bpm: number, seed = 0): number {
  if (!config.enabled) return 0;
  const pulse = config.guide === 'generative'
    ? guideWave('generative', time, bpm, seed)
    : config.guide === 'pattern'
      ? guideWave('pattern', time, bpm, seed)
      : 0.3 + 0.7 * Math.abs(Math.sin(time * Math.max(0.5, (bpm || 120) / 60) * Math.PI));
  if (config.duration > 0 && config.guide === 'pattern') {
    const phase = (time % Math.max(0.1, config.duration)) / Math.max(0.1, config.duration);
    return Math.pow(Math.max(0, 1 - phase), 2) * Math.max(0.05, config.intensity);
  }
  return pulse * Math.max(0.05, config.intensity || 1);
}

export function evaluateAutoEvents(
  automation: EditorAutomation | undefined,
  notes: Array<{ time: number; endTime?: number }> | undefined,
  time: number,
  bpm: number,
): AutoRuntimeState {
  const state: AutoRuntimeState = { bounce: 0, pulse: 0, flashAlpha: 0, flashColor: null, arrowsVisibility: 1 };
  if (!automation) return state;
  if (automation.bounce?.enabled) {
    state.bounce = autoGuideValue(automation.bounce, time, bpm, 1) * (0.6 + Number(automation.bounce.magnitude || 0));
  }
  if (automation.pulse?.enabled) {
    state.pulse = autoGuideValue(automation.pulse, time, bpm, 2) * (0.6 + Number(automation.pulse.magnitude || 0));
  }
  if (automation.flash?.enabled) {
    const raw = autoGuideValue(automation.flash, time, bpm, 3);
    state.flashAlpha = clamp(raw * 0.5, 0, 0.8);
    state.flashColor = automation.flash.color || '#ffffff';
  }
  const autoWait = automation.autoWait;
  if (autoWait?.enabled && Array.isArray(notes) && notes.length > 0) {
    const sorted = [...notes].sort((a, b) => a.time - b.time);
    const next = sorted.find((note) => note.time >= time - 0.05);
    const prev = [...sorted].reverse().find((note) => note.time <= time + 0.05);
    const inSec = Math.max(0, Number(autoWait.inSec ?? 2));
    const outSec = Math.max(0, Number(autoWait.outSec ?? 3));
    const fadeSec = Math.max(0.05, Number(autoWait.fadeSec ?? 0.35));
    const prevEnd = prev ? Math.max(prev.time, prev.endTime ?? prev.time) : 0;
    const sincePrev = prev ? time - prevEnd : 999;
    const untilNext = next ? next.time - time : 999;
    if (untilNext <= outSec) {
      // Aparece con antelación configurable antes del próximo chart.
      state.arrowsVisibility = clamp(1 - Math.max(0, (untilNext - outSec) / fadeSec) * 0, 0, 1);
      if (untilNext > outSec) state.arrowsVisibility = 0;
    } else if (sincePrev < inSec) {
      state.arrowsVisibility = 1;
    } else {
      state.arrowsVisibility = 0;
    }
    const fadeIn = outSec > 0 ? clamp((outSec - Math.min(untilNext, outSec)) / Math.min(fadeSec, Math.max(0.05, outSec)) + (untilNext <= outSec ? 1 : 0), 0, 1) : 1;
    if (untilNext <= outSec) {
      const fadeStart = outSec;
      const progress = clamp(1 - Math.max(0, untilNext) / Math.max(0.05, fadeStart), 0, 1);
      state.arrowsVisibility = clamp(Math.min(1, progress / Math.max(0.01, Math.min(1, fadeSec / Math.max(0.05, outSec)))), 0, 1);
      if (untilNext <= Math.max(0, outSec - fadeSec)) state.arrowsVisibility = 1;
    } else if (sincePrev >= inSec) {
      state.arrowsVisibility = 0;
    } else {
      state.arrowsVisibility = 1;
    }
    if (!prev && untilNext > outSec) state.arrowsVisibility = 0;
  }
  return state;
}

export function resolveColumnStates(
  scene: EditorScene | undefined,
  time: number,
  notes: Array<{ time: number; endTime?: number }> | undefined,
  bpm: number,
): ColumnRuntimeState[] {
  const defaults = scene?.columns?.length
    ? scene.columns
    : [0, 1, 2, 3].map((lane) => ({ lane, name: `Columna ${lane + 1}`, visible: true, opacity: 1, rotation: 0, offsetX: 0, offsetY: 0, scale: 1, speed: 1, color: null, keyframes: [] }));
  const auto = evaluateAutoEvents(scene?.automation, notes, time, bpm);
  const sorted = defaults.slice().sort((a, b) => a.lane - b.lane).slice(0, 4);
  return [0, 1, 2, 3].map((lane) => {
    const base = sorted.find((col) => col.lane === lane) ?? { lane, name: `Columna ${lane + 1}`, visible: true, opacity: 1, rotation: 0, offsetX: 0, offsetY: 0, scale: 1, speed: 1, color: null, keyframes: [] };
    const animated = interpolateColumnFrames(base.keyframes, time, base);
    return {
      lane,
      visible: animated.visible !== false && auto.arrowsVisibility > 0.001,
      opacity: clamp(Number(animated.opacity ?? 1) * auto.arrowsVisibility, 0, 1),
      rotation: Number(animated.rotation) || 0,
      offsetX: Number(animated.offsetX) || 0,
      offsetY: Number(animated.offsetY) || 0,
      scale: Math.max(0.05, Number(animated.scale) || 1),
      speed: Math.max(0.25, Number(animated.speed) || 1),
      color: animated.color || null,
      blendMode: animated.blendMode,
      filterCss: filterCssFrom(animated.filters),
    };
  });
}

export function resolveGroupState(
  scene: EditorScene | undefined,
  groupId: string | null | undefined,
  time: number,
  events: LevelEvent[] | undefined,
  bpm: number,
  stats: RuntimeStats,
): GroupRuntimeState {
  const base: GroupRuntimeState = { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, visible: true, filterCss: '' };
  if (!scene || !groupId) return base;
  const groups = scene.groups ?? [];
  const chain: EditorGroup[] = [];
  let cursor = groups.find((group) => group.id === groupId);
  const guard = new Set<string>();
  while (cursor && !guard.has(cursor.id)) {
    guard.add(cursor.id);
    chain.unshift(cursor);
    cursor = cursor.parentId ? groups.find((group) => group.id === cursor!.parentId) : undefined;
  }
  if (chain.length === 0) return base;
  const result: GroupRuntimeState = { ...base };
  const groupIds = chain.map((group) => group.id);
  for (const group of chain) {
    if (group.visible === false) result.visible = false;
    const resolved = interpolateKeyframeValue(group.keyframes, time, {
      x: group.x,
      y: group.y,
      scale: group.scale,
      rotation: group.rotation,
      opacity: group.opacity,
    });
    result.x += Number(resolved.x) || 0;
    result.y += Number(resolved.y) || 0;
    result.scale *= Math.max(0.05, Number(resolved.scale) || 1);
    result.rotation += Number(resolved.rotation) || 0;
    result.opacity *= clamp(Number(resolved.opacity ?? 1), 0, 1);
    const effect = targetEffectFromEvents(events, { kind: 'group', id: group.id, layerId: group.layerId, groupChain: groupIds }, time, bpm, stats);
    result.x += effect.xAdd;
    result.y += effect.yAdd;
    result.scale *= effect.scaleMul;
    result.rotation += effect.rotationAdd;
    result.opacity *= effect.opacityMul;
    result.filterCss = combineFilters(result.filterCss, effect.filterCss);
  }
  return result;
}

export function resolveColumnStatesWithEvents(
  scene: EditorScene | undefined,
  events: LevelEvent[] | undefined,
  notes: Array<{ time: number; endTime?: number }> | undefined,
  time: number,
  bpm: number,
  stats: RuntimeStats,
): ColumnRuntimeState[] {
  const base = resolveColumnStates(scene, time, notes, bpm);
  return base.map((col) => {
    const effect = targetEffectFromEvents(events, { kind: 'column', lane: col.lane, id: `column:${col.lane}` }, time, bpm, stats);
    return {
      ...col,
      opacity: clamp(col.opacity * effect.opacityMul, 0, 1),
      rotation: col.rotation + effect.rotationAdd,
      offsetX: col.offsetX + effect.xAdd,
      offsetY: col.offsetY + effect.yAdd,
      scale: col.scale * effect.scaleMul,
      filterCss: combineFilters(col.filterCss, effect.filterCss),
      color: effect.flashColor && effect.flashAlpha > 0.35 ? effect.flashColor : col.color,
      visible: col.visible && effect.opacityMul > 0.02,
    };
  });
}

export function resolveHudState(
  scene: EditorScene | undefined,
  time: number,
  events: LevelEvent[] | undefined,
  bpm: number,
  stats: RuntimeStats,
): HudRuntimeState {
  const hud = scene?.hud;
  const base: HudRuntimeState = {
    visible: hud ? hud.visible !== false : true,
    x: Number(hud?.x) || 0,
    y: Number(hud?.y) || 0,
    scale: Math.max(0.1, Number(hud?.scale) || 1),
    rotation: Number(hud?.rotation) || 0,
    opacity: hud ? clamp(Number(hud.opacity ?? 1), 0, 1) : 1,
    filterCss: '',
  };
  const groupState = resolveGroupState(scene, 'group_hud', time, events, bpm, stats);
  base.x += groupState.x;
  base.y += groupState.y;
  base.scale *= groupState.scale;
  base.rotation += groupState.rotation;
  base.opacity *= groupState.opacity;
  base.visible = base.visible && groupState.visible;
  base.filterCss = combineFilters(base.filterCss, groupState.filterCss);
  const effect = targetEffectFromEvents(events, { kind: 'hud', id: 'group_hud', layerId: 'layer_hud' }, time, bpm, stats);
  base.x += effect.xAdd;
  base.y += effect.yAdd;
  base.scale *= effect.scaleMul;
  base.rotation += effect.rotationAdd;
  base.opacity *= effect.opacityMul;
  base.filterCss = combineFilters(base.filterCss, effect.filterCss);
  return base;
}

export function resolveElementRuntime(
  element: EditorElement,
  scene: EditorScene | undefined,
  events: LevelEvent[] | undefined,
  time: number,
  bpm: number,
  stats: RuntimeStats,
): { resolved: ResolvedElement; group: GroupRuntimeState; effect: TargetEffect; layerOpacity: number; layerVisible: boolean; layerFilter: string; layerBlend: string | undefined; layerTransform?: GroupRuntimeState } {
  const resolved = resolveElementAt(element, time);
  const groups = scene?.groups ?? [];
  const groupChain: string[] = [];
  let cursor = element.groupId ? groups.find((group) => group.id === element.groupId) : undefined;
  const guard = new Set<string>();
  let rootGroup: EditorGroup | undefined = cursor;
  while (cursor && !guard.has(cursor.id)) {
    guard.add(cursor.id);
    groupChain.push(cursor.id);
    rootGroup = cursor;
    cursor = cursor.parentId ? groups.find((group) => group.id === cursor!.parentId) : undefined;
  }
  const group = resolveGroupState(scene, rootGroup?.id ?? element.groupId, time, events, bpm, stats);
  const effect = targetEffectFromEvents(events, {
    kind: 'element',
    id: element.id,
    layerId: element.layerId ?? null,
    groupChain,
  }, time, bpm, stats);
  const layer = scene?.layers?.find((entry) => entry.id === element.layerId);
  const layerVisible = layer ? layer.visible !== false : true;
  const layerOpacity = layer ? clamp(Number(layer.opacity ?? 1), 0, 1) : 1;
  const layerFilter = filterCssFrom(layer?.filters);
  return { resolved, group, effect, layerOpacity, layerVisible, layerFilter, layerBlend: layer?.blendMode };
}

export function eventScopeSummary(event: LevelEvent): string {
  const scope = event.scope;
  if (scope && scopeHasSpecificity(scope)) {
    const parts: string[] = [];
    if (scope.background) parts.push('Fondo');
    if (scope.hud || scope.gui) parts.push('HUD');
    if (scope.arrows) parts.push('Flechas');
    if (scope.columns?.length) parts.push(`Columnas ${scope.columns.map((lane) => lane + 1).join(',')}`);
    if (scope.groups?.length) parts.push(`${scope.groups.length} grupo(s)`);
    if (scope.layers?.length) parts.push(`${scope.layers.length} capa(s)`);
    if (scope.elements?.length) parts.push(`${scope.elements.length} elemento(s)`);
    return parts.join(' · ') || 'Nada';
  }
  return event.target === 'background' ? 'Fondo' : event.target === 'arrows' ? 'Flechas' : event.target === 'hud' ? 'HUD' : 'Todo el gameplay';
}

export function isVectorElement(element: EditorElement): boolean {
  return element.kind === 'path' || element.kind === 'brush' || element.kind === 'line' || element.kind === 'polygon' || element.vector === true || (Array.isArray(element.points) && element.points.length > 0);
}
