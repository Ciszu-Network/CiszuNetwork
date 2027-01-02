import { useRef, useCallback, useEffect, RefObject } from 'react';
import { LevelEvent, ArrowSkinId, NoteTriggerEvent } from '@/types/level';
import { getArrowSkin } from '@/lib/arrowSkins';
import { EMPTY_RUNTIME_STATS, eventPassesConditions, scopeHasSpecificity, type RuntimeStats } from '@/lib/sceneRuntime';

export interface EventsState {
  currentBpm: number;
  currentSpeed: number;
  currentTrackSpeed: number;
  currentSkin: ArrowSkinId;
  currentVolume: number;
  bumps: Array<{ intensity: number; decayStart: number }>;
  activeShader: string | null;
  scene: string;
  background: string | null;
  backgroundPrev: string | null;
  backgroundChangedAt: number;
  backgroundFadeIn: number;
  backgroundFadeOut: number;
  pulseTarget: string;
  bounceTarget: string;
  flashTarget: string;
  flashDuration: number;
  character: string | null;
  flashColor: string | null;
  flashUntil: number;
  pulseUntil: number;
  pulseIntensity: number;
  bounceUntil: number;
  bounceIntensity: number;
  shakeUntil: number;
  shakeIntensity: number;
  zoomUntil: number;
  zoom: number;
}

export interface EventsEngineResult {
  eventsStateRef: React.MutableRefObject<EventsState>;
  processEvents: (elapsed: number) => void;
  triggerEvents: (events: NoteTriggerEvent[] | undefined, elapsed: number) => void;
  resetEvents: () => void;
  getEffectiveBpm: () => number;
}

function initialState(initialBpm: number, initialTrackSpeed = 1): EventsState {
  return {
    currentBpm: initialBpm,
    currentSpeed: 1,
    currentTrackSpeed: Math.max(0.5, Math.min(2, Number(initialTrackSpeed) || 1)),
    currentSkin: 'default',
    currentVolume: 1,
    bumps: [],
    activeShader: null,
    scene: 'default',
    background: null,
    backgroundPrev: null,
    backgroundChangedAt: -1,
    backgroundFadeIn: 0.6,
    backgroundFadeOut: 0.6,
    pulseTarget: 'all',
    bounceTarget: 'all',
    flashTarget: 'all',
    flashDuration: 0.3,
    character: null,
    flashColor: null,
    flashUntil: -1,
    pulseUntil: -1,
    pulseIntensity: 0,
    bounceUntil: -1,
    bounceIntensity: 0,
    shakeUntil: -1,
    shakeIntensity: 0,
    zoomUntil: -1,
    zoom: 1,
  };
}

function resolveEventTarget(ev: LevelEvent): string {
  const scope = ev.scope;
  if (scope && scopeHasSpecificity(scope)) {
    const hasBackground = scope.background === true;
    const hasArrows = scope.arrows === true || (Array.isArray(scope.columns) && scope.columns.length > 0);
    const hasHud = scope.hud === true || scope.gui === true;
    const hasOther = Boolean(
      scope.columns?.length || scope.elements?.length || scope.groups?.length || scope.layers?.length,
    );
    if (hasBackground && !hasArrows && !hasHud && !hasOther) return 'background';
    if (hasArrows && !hasBackground && !hasHud && !scope.columns?.length && !scope.elements?.length && !scope.groups?.length && !scope.layers?.length) return 'arrows';
    return '__scoped__';
  }
  return ev.target || 'all';
}

function triggerToEvent(trigger: NoteTriggerEvent, elapsed: number): LevelEvent | null {
  const duration = trigger.duration ?? 0.35;
  switch (trigger.type) {
    case 'pulse':
      return { time: elapsed, type: 'pulse', data: trigger.intensity ?? (typeof trigger.data === 'number' ? trigger.data : 1), duration, ...(trigger.target ? { target: trigger.target as LevelEvent['target'] } : {}), ...(trigger.guide ? { guide: trigger.guide } : {}), ...(trigger.magnitude !== undefined ? { magnitude: trigger.magnitude } : {}), ...(trigger.scope ? { scope: trigger.scope } : {}) };
    case 'bounce':
      return { time: elapsed, type: 'bounce', data: trigger.intensity ?? (typeof trigger.data === 'number' ? trigger.data : 1), duration, ...(trigger.target ? { target: trigger.target as LevelEvent['target'] } : {}), ...(trigger.guide ? { guide: trigger.guide } : {}), ...(trigger.magnitude !== undefined ? { magnitude: trigger.magnitude } : {}), ...(trigger.scope ? { scope: trigger.scope } : {}) };
    case 'flash':
      return { time: elapsed, type: 'flash', data: trigger.data ?? '#ffffff', duration, ...(trigger.target ? { target: trigger.target as LevelEvent['target'] } : {}), ...(trigger.guide ? { guide: trigger.guide } : {}), ...(trigger.magnitude !== undefined ? { magnitude: trigger.magnitude } : {}), ...(trigger.scope ? { scope: trigger.scope } : {}) };
    case 'particle_effect':
      return { time: elapsed, type: 'particle_effect', data: trigger.data ?? 'aurora', duration };
    case 'shader':
      return { time: elapsed, type: 'shader', data: trigger.data ?? 'neon', duration };
    case 'camera_shake':
      return { time: elapsed, type: 'camera_shake', data: trigger.intensity ?? (typeof trigger.data === 'number' ? trigger.data : 10), duration };
    case 'camera_zoom':
      return { time: elapsed, type: 'camera_zoom', data: trigger.intensity ?? (typeof trigger.data === 'number' ? trigger.data : 1.06), duration };
    case 'character_change':
      return { time: elapsed, type: 'character_change', data: trigger.data ?? trigger.target ?? 'Neon Dancer', duration: 0 };
    case 'background_change': {
      const fadeIn = trigger.fadeIn !== undefined ? Math.max(0, Math.min(10, Number(trigger.fadeIn) || 0)) : undefined;
      const fadeOut = trigger.fadeOut !== undefined ? Math.max(0, Math.min(10, Number(trigger.fadeOut) || 0)) : undefined;
      return {
        time: elapsed,
        type: 'background_change',
        data: trigger.data ?? trigger.target ?? '#0b1026',
        duration: trigger.duration ?? 0,
        ...(fadeIn !== undefined ? { fadeIn } : {}),
        ...(fadeOut !== undefined ? { fadeOut } : {}),
      };
    }
    default:
      return null;
  }
}

export function useEventsEngine(
  events: LevelEvent[],
  initialBpm: number,
  _canvasRef: RefObject<HTMLCanvasElement | null>,
  onBackgroundChange?: (bg: string) => void,
  onSkinChange?: (skinId: ArrowSkinId) => void,
  initialTrackSpeed = 1,
  getRuntimeStats?: () => RuntimeStats
): EventsEngineResult {
  const eventsStateRef = useRef<EventsState>(initialState(initialBpm, initialTrackSpeed));

  const processedIndexRef = useRef(0);
  const sortedEventsRef = useRef<LevelEvent[]>(
    [...events].sort((a, b) => a.time - b.time)
  );

  // Los eventos pueden llegar después del primer render (nivel cargado async).
  useEffect(() => {
    sortedEventsRef.current = [...events].sort((a, b) => a.time - b.time);
    processedIndexRef.current = 0;
  }, [events]);

  const applyEvent = useCallback((ev: LevelEvent, elapsed: number) => {
    const state = eventsStateRef.current;
    const duration = ev.duration ?? (ev.type === 'pulse' || ev.type === 'bounce' || ev.type === 'bump' || ev.type === 'camera_shake' || ev.type === 'camera_zoom' || ev.type === 'flash' ? 0.4 : 2);

    switch (ev.type) {
      case 'bpm_change':
        state.currentBpm = Number(ev.data) || state.currentBpm;
        break;
      case 'speed_change':
        state.currentSpeed = Math.max(0.25, Math.min(3, Number(ev.data) || 1));
        break;
      case 'track_speed_change':
        state.currentTrackSpeed = Math.max(0.5, Math.min(2, Number(ev.data) || 1));
        break;
      case 'note_skin_change':
        state.currentSkin = String(ev.data) as ArrowSkinId;
        onSkinChange?.(String(ev.data) as ArrowSkinId);
        break;
      case 'volume_change':
        state.currentVolume = Math.max(0, Math.min(1, Number(ev.data)));
        break;
      case 'bump':
      case 'pulse': {
        const intensity = Math.max(0.1, Math.min(3, Number(ev.data) || 1));
        state.bumps.push({ intensity, decayStart: elapsed });
        state.pulseUntil = Math.max(state.pulseUntil, elapsed + duration);
        state.pulseIntensity = intensity;
        state.pulseTarget = resolveEventTarget(ev);
        break;
      }
      case 'bounce':
        state.bounceUntil = Math.max(state.bounceUntil, elapsed + duration);
        state.bounceIntensity = Math.max(0.1, Math.min(3, Number(ev.data) || 1));
        state.bounceTarget = resolveEventTarget(ev);
        break;
      case 'camera_shake':
        state.shakeUntil = Math.max(state.shakeUntil, elapsed + duration);
        state.shakeIntensity = Math.max(1, Math.min(60, Number(ev.data) || 12));
        break;
      case 'camera_zoom':
        state.zoomUntil = Math.max(state.zoomUntil, elapsed + duration);
        state.zoom = Math.max(0.7, Math.min(1.5, Number(ev.data) || 1.08));
        break;
      case 'flash':
        state.flashColor = typeof ev.data === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(ev.data) ? ev.data : (ev.color && /^#[0-9a-fA-F]{3,8}$/.test(ev.color) ? ev.color : '#ffffff');
        state.flashUntil = Math.max(state.flashUntil, elapsed + duration);
        state.flashDuration = Math.max(0.05, duration);
        state.flashTarget = resolveEventTarget(ev);
        break;
      case 'shader':
        state.activeShader = String(ev.data);
        break;
      case 'scene_change':
        state.scene = String(ev.data);
        break;
      case 'background_change': {
        const nextBackground = String(ev.data);
        const defaultFade = ev.duration && ev.duration > 0 ? ev.duration : 0.6;
        state.backgroundPrev = state.background;
        state.background = nextBackground;
        state.backgroundChangedAt = elapsed;
        state.backgroundFadeIn = Math.max(0, Math.min(10, Number(ev.fadeIn ?? defaultFade)));
        state.backgroundFadeOut = Math.max(0, Math.min(10, Number(ev.fadeOut ?? defaultFade)));
        onBackgroundChange?.(nextBackground);
        break;
      }
      case 'character_change':
        state.character = String(ev.data);
        break;
      case 'particle_effect':
        break;
    }
  }, [onBackgroundChange, onSkinChange]);

  const processEvents = useCallback((elapsed: number) => {
    const list = sortedEventsRef.current;
    const stats = getRuntimeStats ? getRuntimeStats() : { ...EMPTY_RUNTIME_STATS, elapsed };
    for (let i = processedIndexRef.current; i < list.length; i++) {
      const ev = list[i];
      if (ev.time > elapsed) break;
      processedIndexRef.current = i + 1;
      if (!eventPassesConditions(ev, stats, elapsed)) continue;
      applyEvent(ev, elapsed);
    }

    const state = eventsStateRef.current;
    const aliveBumps = state.bumps.filter((b) => elapsed - b.decayStart < 0.5);
    if (aliveBumps.length !== state.bumps.length) state.bumps = aliveBumps;
  }, [applyEvent, getRuntimeStats]);

  const triggerEvents = useCallback((triggers: NoteTriggerEvent[] | undefined, elapsed: number) => {
    if (!triggers || triggers.length === 0) return;
    for (const trigger of triggers) {
      const ev = triggerToEvent(trigger, elapsed);
      if (ev) applyEvent(ev, elapsed);
    }
  }, [applyEvent]);

  const resetEvents = useCallback(() => {
    eventsStateRef.current = initialState(initialBpm, initialTrackSpeed);
    processedIndexRef.current = 0;
  }, [initialBpm, initialTrackSpeed]);

  const getEffectiveBpm = useCallback(() => {
    return eventsStateRef.current.currentBpm;
  }, []);

  return { eventsStateRef, processEvents, triggerEvents, resetEvents, getEffectiveBpm };
}
