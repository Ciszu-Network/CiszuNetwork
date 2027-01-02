'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Track } from '@/data/tracks';
import type { ChartNote, EditorElement, LevelEvent, NoteTriggerEvent } from '@/types/level';
import {
  ELEMENT_KIND_DEFS,
  EVENT_TYPE_MAP,
  LANE_COLORS,
  LANE_ROTATIONS,
  NOTE_TRIGGER_MAP,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  formatTimePrecise,
  elementContainsPoint,
  elementLocalBounds,
  elementWorldBounds,
  makeId,
  resolveElementAt,
  round3,
  type EditorProjectState,
} from '@/lib/editor/editorModel';
import { getArrowSkin, getArrowSkinVisual, type ArrowState } from '@/lib/arrowSkins';
import { trackCover as trackCoverLocal, trackDisc as trackDiscLocal } from '@/utils/musicAssets';
import {
  activeEventsAt,
  combineFilters,
  evaluateAutoEvents,
  eventPassesConditions,
  resolveColumnStatesWithEvents,
  resolveElementRuntime,
  resolveHudState,
  targetEffectFromEvents,
  type RuntimeStats,
} from '@/lib/sceneRuntime';
import { applySceneMaskClip, drawSceneElement } from '@/lib/canvasSceneRenderer';
import GameplayHud from '@/components/play/GameplayHud';

export type EditorTool =
  | 'select'
  | 'lasso'
  | 'zoom'
  | 'hand'
  | 'tap'
  | 'hold'
  | 'mine'
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'diamond'
  | 'star'
  | 'ring'
  | 'arrow'
  | 'text'
  | 'title'
  | 'image'
  | 'shape'
  | 'pen'
  | 'brush'
  | 'eraser'
  | 'wand'
  | 'fill';

export interface CanvasView {
  zoom: number;
  x: number;
  y: number;
}

export const DEFAULT_CANVAS_VIEW: CanvasView = { zoom: 1, x: 0, y: 0 };
const MIN_CANVAS_ZOOM = 0.25;
const MAX_CANVAS_ZOOM = 5;

interface EditorCanvasProps {
  project: EditorProjectState;
  tracks: Track[];
  currentTime: number;
  isPlaying: boolean;
  playbackKey: number;
  centerMode: 'preview' | 'editor';
  tool: EditorTool;
  selectedElementId: string | null;
  selectedElementIds?: Set<string>;
  selectedNoteKey: string | null;
  selectedNoteKeys?: Set<string>;
  dark: boolean;
  previewSkin?: string;
  botMode?: boolean;
  keyMap?: Record<string, number>;
  /** Vista (zoom/pan) del lienzo. Si se pasa, el estado vive en el padre. */
  view?: CanvasView;
  onViewChange?: (view: CanvasView) => void;
  /** Habilita rueda del ratón, lupa y mano para mover la mesa de trabajo. */
  allowViewControls?: boolean;
  onSelectElement: (id: string | null, additive?: boolean) => void;
  onSelectElements?: (ids: Set<string>) => void;
  onSelectNote: (key: string | null, additive?: boolean) => void;
  onSelectNotes?: (keys: Set<string>) => void;
  onBeginGesture: () => void;
  onUpdateElement: (id: string, patch: Partial<EditorElement>) => void;
  onResizeHold?: (index: number, endTime: number) => void;
  onDuplicateElement?: (id: string) => void;
  onPlaceElement: (kind: EditorElement['kind'], x: number, y: number) => void;
  onPlaceNote: (type: 'tap' | 'hold' | 'mine', lane: number, time: number, exact?: boolean) => void;
  onPlaceVectorPoint?: (x: number, y: number, mode: 'pen' | 'brush', phase: 'start' | 'move' | 'end') => void;
  onDeleteElement?: (id: string) => void;
  onUpdateGroup?: (id: string, patch: { x?: number; y?: number }) => void;
  onEraseAt?: (x: number, y: number) => void;
  wandTolerance?: number;
  activeColor?: string;
  selectedHudPanel?: import('@/types/level').HudPanelId | null;
  onSelectHudPanel?: (panel: import('@/types/level').HudPanelId) => void;
  selectedColumn?: number | null;
  onSelectColumn?: (lane: number) => void;
  selectedSpectrumGroup?: boolean;
  onSelectSpectrumGroup?: () => void;
  gridEnabled?: boolean;
  gridSize?: number;
  snapSettings?: { pixel: boolean; element: boolean; vector: boolean; grid: boolean; threshold: number };
  activeLayerId?: string | null;
  fillTolerance?: number;
  onCopySelection?: () => void;
  onPasteSelection?: () => void;
  onDeleteSelection?: () => void;
  onInvertSelection?: () => void;
  hasItemClipboard?: boolean;
}

const PLAYFIELD_WIDTH = 400;
const PLAYFIELD_LEFT = (STAGE_WIDTH - PLAYFIELD_WIDTH) / 2;
const LANE_WIDTH = PLAYFIELD_WIDTH / 4;
const HIT_LINE_Y = 628;
const PLAYFIELD_TOP = 26;
const PLAYFIELD_BOTTOM = 694;
const PIXELS_PER_SECOND = 420;
const HIT_TOLERANCE = 0.22;
const DEFAULT_KEY_MAP: Record<string, number> = {
  ArrowLeft: 0, KeyA: 0,
  ArrowDown: 1, KeyS: 1,
  ArrowUp: 2, KeyW: 2, KeyK: 2,
  ArrowRight: 3, KeyD: 3, KeyL: 3,
};

const BG_THEMES: Record<string, [string, string, string]> = {
  aurora: ['#062033', '#07122c', '#180a38'],
  sunset: ['#2a1206', '#1c0a12', '#2a0820'],
  ocean: ['#041a2a', '#06122a', '#081a34'],
  galaxy: ['#100a2e', '#15103a', '#290b37'],
  toxic: ['#071a10', '#0a1408', '#132004'],
  crimson: ['#25060b', '#140708', '#1a0514'],
  neon: ['#06152e', '#05021a', '#1b0733'],
};

function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{3,8}$/.test(value.trim());
}

function resolveBackground(value: string | null, track: Track | undefined): { from: string; to: string; accent: string } {
  const accent = track?.hexColor ?? '#00e5ff';
  if (value) {
    const key = value.trim().toLowerCase();
    if (key in BG_THEMES) {
      const [from, via, to] = BG_THEMES[key];
      return { from, to: `${via}` === `${from}` ? to : to, accent: track?.hexColor2 ?? accent };
    }
    if (isHexColor(key)) return { from: key, to: '#03040a', accent };
  }
  return { from: track?.bgColor ?? '#080a1a', to: '#03040a', accent };
}

interface EventFrameState {
  speed: number;
  skin: string | null;
  flash: { color: string; alpha: number } | null;
  pulse: number;
  bounce: number;
  shake: number;
  zoom: number;
  shader: string | null;
  character: string | null;
  background: string | null;
  backgroundPrev: string | null;
  backgroundTime: number;
  backgroundFadeIn: number;
  backgroundFadeOut: number;
  particles: Array<{ name: string; progress: number }>;
  autoFlash: { color: string; alpha: number } | null;
}

function computeEventState(events: LevelEvent[], time: number, stats?: RuntimeStats): EventFrameState {
  const state: EventFrameState = {
    speed: 1,
    skin: null,
    flash: null,
    pulse: 0,
    bounce: 0,
    shake: 0,
    zoom: 1,
    shader: null,
    character: null,
    background: null,
    backgroundPrev: null,
    backgroundTime: -1,
    backgroundFadeIn: 0.6,
    backgroundFadeOut: 0.6,
    particles: [],
    autoFlash: null,
  };
  const sorted = [...events].sort((a, b) => a.time - b.time);
  for (const event of sorted) {
    if (event.time > time + 0.001) break;
    if (event.time > time) break;
    if (stats && !eventPassesConditions(event, stats, time)) continue;
    const def = EVENT_TYPE_MAP[event.type];
    const duration = event.duration ?? def?.defaultDuration ?? 0.4;
    const age = time - event.time;
    const active = duration > 0 && age >= 0 && age <= duration;
    const decay = active ? Math.max(0, 1 - age / Math.max(0.05, duration)) : 0;

    switch (event.type) {
      case 'speed_change':
        state.speed = Math.max(0.25, Math.min(3, Number(event.data) || 1));
        break;
      case 'note_skin_change':
        state.skin = String(event.data || '');
        break;
      case 'background_change': {
        state.backgroundPrev = state.background;
        state.background = String(event.data ?? '');
        state.backgroundTime = event.time;
        const fallbackFade = event.duration && event.duration > 0 ? event.duration : 0.6;
        state.backgroundFadeIn = Math.max(0, Math.min(10, Number(event.fadeIn ?? fallbackFade)));
        state.backgroundFadeOut = Math.max(0, Math.min(10, Number(event.fadeOut ?? fallbackFade)));
        break;
      }
      case 'character_change':
        state.character = String(event.data || '');
        break;
      case 'shader':
        if (active || duration <= 0) state.shader = String(event.data || 'neon');
        break;
      case 'flash': {
        const strength = 0.25 + Math.min(1, Math.max(0, Number(event.data) || 0)) * 0.6;
        if (active) state.flash = { color: isHexColor(String(event.data)) ? String(event.data) : '#ffffff', alpha: Math.max(0, decay * (isHexColor(String(event.data)) ? strength : 0.75)) };
        break;
      }
      case 'pulse':
        if (active) state.pulse = Math.max(state.pulse, decay * Math.max(0.1, Math.min(3, Number(event.data) || 1)));
        break;
      case 'bounce':
      case 'bump':
        if (active) state.bounce = Math.max(state.bounce, Math.sin(Math.min(1, age / Math.max(0.05, duration)) * Math.PI) * Math.max(0.1, Math.min(3, Number(event.data) || 1)));
        break;
      case 'camera_shake':
        if (active) state.shake = Math.max(state.shake, decay * Math.max(1, Math.min(60, Number(event.data) || 12)));
        break;
      case 'camera_zoom':
        if (active) state.zoom = 1 + (Math.max(0.7, Math.min(1.5, Number(event.data) || 1.08)) - 1) * Math.sin(Math.min(1, age / Math.max(0.05, duration)) * Math.PI);
        break;
      case 'particle_effect':
        if (active) state.particles.push({ name: String(event.data || 'aurora'), progress: Math.min(1, age / Math.max(0.05, duration)) });
        break;
      default:
        break;
    }
  }
  return state;
}

function triggerToLevelEvent(trigger: NoteTriggerEvent, time: number): LevelEvent | null {
  if (trigger.type === 'sound' || trigger.type === 'combo_bonus') return null;
  const def = EVENT_TYPE_MAP[trigger.type as keyof typeof EVENT_TYPE_MAP];
  if (!def) return null;
  let data: string | number = trigger.data !== undefined ? trigger.data : def.defaultData;
  if ((trigger.type === 'pulse' || trigger.type === 'bounce') && trigger.intensity !== undefined) data = trigger.intensity;
  if (trigger.type === 'camera_shake' && trigger.intensity !== undefined) data = trigger.intensity;
  if (trigger.type === 'camera_zoom' && trigger.intensity !== undefined) data = trigger.intensity;
  if (trigger.target && (trigger.type === 'character_change' || trigger.type === 'background_change')) data = trigger.target;
  return {
    id: makeId('nev'),
    time: round3(time),
    type: def.type,
    data,
    duration: trigger.duration ?? def.defaultDuration,
    ...(trigger.target ? { label: trigger.target } : {}),
  };
}

function drawStar(ctx: CanvasRenderingContext2D, points: number, outer: number, inner: number) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const angle = (Math.PI / points) * i - Math.PI / 2;
    const radius = i % 2 === 0 ? outer : inner;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawTextBlock(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, bold: boolean, width: number) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${bold ? '900 italic ' : '700 '}${Math.max(8, size)}px "Rajdhani", "Segoe UI", sans-serif`;
  const lines = text.split('\n').slice(0, 6);
  const lineHeight = size * 1.12;
  const maxChars = Math.max(6, Math.floor(width / (size * 0.46)));
  const wrapped: string[] = [];
  for (const line of lines) {
    if (line.length <= maxChars) {
      wrapped.push(line);
    } else {
      let rest = line;
      while (rest.length > 0 && wrapped.length < 12) {
        wrapped.push(rest.slice(0, maxChars));
        rest = rest.slice(maxChars);
      }
    }
  }
  const startY = y - ((wrapped.length - 1) * lineHeight) / 2;
  wrapped.forEach((line, index) => {
    if (bold) {
      ctx.lineWidth = Math.max(2, size * 0.08);
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.strokeText(line, x, startY + index * lineHeight);
    }
    ctx.fillText(line, x, startY + index * lineHeight);
  });
  ctx.restore();
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawElementShape(
  ctx: CanvasRenderingContext2D,
  element: EditorElement,
  resolved: ReturnType<typeof resolveElementAt>,
  images: Map<string, HTMLImageElement | 'error'>,
) {
  if (!resolved.visible || resolved.opacity <= 0.001) return;
  const w = resolved.width * resolved.scale;
  const h = resolved.height * resolved.scale;
  ctx.save();
  ctx.globalAlpha = resolved.opacity;
  ctx.translate(resolved.x, resolved.y);
  ctx.rotate((resolved.rotation * Math.PI) / 180);
  ctx.fillStyle = resolved.color;
  ctx.strokeStyle = element.stroke ?? resolved.color;
  ctx.lineWidth = 3;
  ctx.shadowColor = resolved.color;
  ctx.shadowBlur = 14;

  if (element.kind === 'rect') {
    roundedRectPath(ctx, -w / 2, -h / 2, w, h, 14);
    ctx.fill();
    if (element.stroke) ctx.stroke();
  } else if (element.kind === 'circle') {
    ctx.beginPath();
    ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    if (element.stroke) ctx.stroke();
  } else if (element.kind === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(w / 2, h / 2);
    ctx.lineTo(-w / 2, h / 2);
    ctx.closePath();
    ctx.fill();
    if (element.stroke) ctx.stroke();
  } else if (element.kind === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(w / 2, 0);
    ctx.lineTo(0, h / 2);
    ctx.lineTo(-w / 2, 0);
    ctx.closePath();
    ctx.fill();
    if (element.stroke) ctx.stroke();
  } else if (element.kind === 'star') {
    ctx.scale(w / 2, h / 2);
    drawStar(ctx, 5, 1, 0.44);
    ctx.fill();
    if (element.stroke) {
      ctx.lineWidth = 3 / Math.max(0.1, Math.min(w, h) / 2);
      ctx.stroke();
    }
  } else if (element.kind === 'ring') {
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(2, w / 2 - 4), Math.max(2, h / 2 - 4), 0, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(6, Math.min(w, h) * 0.13);
    ctx.stroke();
  } else if (element.kind === 'arrow') {
    const s = Math.min(w, h) / 2;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.78, s * 0.1);
    ctx.lineTo(s * 0.28, s * 0.02);
    ctx.lineTo(s * 0.28, s * 0.85);
    ctx.lineTo(-s * 0.28, s * 0.85);
    ctx.lineTo(-s * 0.28, s * 0.02);
    ctx.lineTo(-s * 0.78, s * 0.1);
    ctx.closePath();
    ctx.fill();
    if (element.stroke) ctx.stroke();
  } else if (element.kind === 'text' || element.kind === 'title') {
    ctx.shadowBlur = element.kind === 'title' ? 22 : 8;
    drawTextBlock(ctx, element.text || (element.kind === 'title' ? 'TÍTULO' : 'Texto'), 0, 0, element.fontSize ?? (element.kind === 'title' ? 58 : 34), resolved.color, element.kind === 'title', w);
  } else if (element.kind === 'image') {
    const url = element.imageUrl;
    if (!url) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(148,163,184,0.18)';
      roundedRectPath(ctx, -w / 2, -h / 2, w, h, 12);
      ctx.fill();
      ctx.strokeStyle = resolved.color;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
      drawTextBlock(ctx, 'IMAGEN', 0, 0, 18, resolved.color, false, w);
    } else {
      let image = images.get(url);
      if (!image) {
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.onload = () => images.set(url, img);
        img.onerror = () => images.set(url, 'error');
        images.set(url, img);
        image = img;
      }
      if (image !== 'error' && image.complete && image.naturalWidth > 0) {
        const ratio = Math.min(w / image.naturalWidth, h / image.naturalHeight);
        const dw = image.naturalWidth * ratio;
        const dh = image.naturalHeight * ratio;
        ctx.shadowBlur = 0;
        ctx.drawImage(image, -dw / 2, -dh / 2, dw, dh);
      } else {
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(148,163,184,0.15)';
        roundedRectPath(ctx, -w / 2, -h / 2, w, h, 12);
        ctx.fill();
        ctx.strokeStyle = resolved.color;
        ctx.stroke();
        drawTextBlock(ctx, image === 'error' ? 'IMAGEN NO DISPONIBLE' : 'CARGANDO IMAGEN…', 0, 0, 16, resolved.color, false, w);
      }
    }
  }
  ctx.restore();
}

function drawBackground(
  ctx: CanvasRenderingContext2D,
  track: Track | undefined,
  bgValue: string | null,
  accent: string,
  pulse: number,
  backgroundUrl?: string,
  images?: Map<string, HTMLImageElement | 'error'>,
) {
  const { from, to, accent: resolvedAccent } = resolveBackground(bgValue, track);
  const grad = ctx.createLinearGradient(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  grad.addColorStop(0, from);
  grad.addColorStop(0.55, from);
  grad.addColorStop(1, to);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

  const imageUrl = (backgroundUrl || '').trim() || (/^https?:\/\//i.test(bgValue ?? '') || (bgValue ?? '').startsWith('/') ? String(bgValue) : '');
  if (imageUrl && images) {
    let image = images.get(`bg:${imageUrl}`);
    if (!image) {
      const img = new Image();
      img.referrerPolicy = 'no-referrer';
      img.onload = () => images.set(`bg:${imageUrl}`, img);
      img.onerror = () => images.set(`bg:${imageUrl}`, 'error');
      images.set(`bg:${imageUrl}`, img);
      image = img;
    }
    if (image !== 'error' && image.complete && image.naturalWidth > 0) {
      const ratio = Math.max(STAGE_WIDTH / image.naturalWidth, STAGE_HEIGHT / image.naturalHeight);
      const dw = image.naturalWidth * ratio;
      const dh = image.naturalHeight * ratio;
      ctx.save();
      const inheritedAlpha = ctx.globalAlpha;
      ctx.globalAlpha = inheritedAlpha * 0.9;
      ctx.drawImage(image, (STAGE_WIDTH - dw) / 2, (STAGE_HEIGHT - dh) / 2, dw, dh);
      ctx.globalAlpha = inheritedAlpha;
      ctx.fillStyle = 'rgba(3,6,15,0.42)';
      ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
      ctx.restore();
    }
  }

  // Orbes de luz
  const orbColor = track?.hexColor2 ?? resolvedAccent ?? accent;
  const gradient = ctx.createRadialGradient(STAGE_WIDTH * 0.2, STAGE_HEIGHT * 0.25, 10, STAGE_WIDTH * 0.2, STAGE_HEIGHT * 0.25, 480);
  gradient.addColorStop(0, `${orbColor}30`);
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  const gradient2 = ctx.createRadialGradient(STAGE_WIDTH * 0.82, STAGE_HEIGHT * 0.72, 10, STAGE_WIDTH * 0.82, STAGE_HEIGHT * 0.72, 520);
  gradient2.addColorStop(0, `${resolvedAccent}26`);
  gradient2.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient2;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

  // Retícula tenue
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= STAGE_WIDTH; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, STAGE_HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y <= STAGE_HEIGHT; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(STAGE_WIDTH, y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.08 + Math.min(0.3, pulse * 0.18);
  ctx.fillStyle = resolvedAccent;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  ctx.restore();
}

function drawCharacter(ctx: CanvasRenderingContext2D, name: string) {
  ctx.save();
  ctx.translate(150, 500);
  const grad = ctx.createLinearGradient(-80, -160, 80, 120);
  grad.addColorStop(0, 'rgba(0,240,255,0.9)');
  grad.addColorStop(1, 'rgba(255,51,204,0.85)');
  ctx.fillStyle = grad;
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 28;
  ctx.beginPath();
  ctx.arc(0, -88, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-72, 90);
  ctx.quadraticCurveTo(-64, -24, 0, -30);
  ctx.quadraticCurveTo(64, -24, 72, 90);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(5,6,15,0.8)';
  roundedRectPath(ctx, -92, 108, 184, 34, 12);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 15px "Rajdhani", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name.slice(0, 22), 0, 125);
  ctx.restore();
}

function drawParticleBurst(ctx: CanvasRenderingContext2D, centerX: number, centerY: number, progress: number, palette: string[]) {
  const count = 22;
  ctx.save();
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count;
    const radius = progress * (90 + (i % 4) * 28);
    const alpha = Math.max(0, 1 - progress);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = palette[i % palette.length];
    ctx.beginPath();
    ctx.arc(centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius - progress * 60, 3 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export default function EditorCanvas({
  project,
  tracks,
  currentTime,
  isPlaying,
  playbackKey,
  centerMode,
  tool,
  selectedElementId,
  selectedElementIds,
  selectedNoteKey,
  selectedNoteKeys,
  dark,
  previewSkin = 'default',
  botMode = false,
  keyMap,
  view: controlledView,
  onViewChange,
  allowViewControls = false,
  onSelectElement,
  onSelectElements,
  onSelectNote,
  onSelectNotes,
  onBeginGesture,
  onUpdateElement,
  onResizeHold,
  onDuplicateElement,
  onPlaceElement,
  onPlaceNote,
  onPlaceVectorPoint,
  onDeleteElement,
  onUpdateGroup,
  onEraseAt,
  wandTolerance = 12,
  activeColor = '#22d3ee',
  selectedHudPanel = null,
  onSelectHudPanel,
  selectedColumn = null,
  onSelectColumn,
  selectedSpectrumGroup = false,
  onSelectSpectrumGroup,
  gridEnabled = false,
  gridSize = 40,
  snapSettings = { pixel: true, element: true, vector: true, grid: true, threshold: 10 },
  activeLayerId = null,
  fillTolerance = 15,
  onCopySelection,
  onPasteSelection,
  onDeleteSelection,
  onInvertSelection,
  hasItemClipboard = false,
}: EditorCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [internalView, setInternalView] = useState<CanvasView>(DEFAULT_CANVAS_VIEW);
  const view = controlledView ?? internalView;
  const viewRef = useRef(view);
  viewRef.current = view;
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const imagesRef = useRef<Map<string, HTMLImageElement | 'error'>>(new Map());
  const bgCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const hitSetRef = useRef<Set<string>>(new Set());
  const missedSetRef = useRef<Set<string>>(new Set());
  const triggeredRef = useRef<LevelEvent[]>([]);
  const hitsRef = useRef(0);
  const missesRef = useRef(0);
  const laneFlashRef = useRef<number[]>([0, 0, 0, 0]);
  const hoverRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const lassoRef = useRef<{ mode: 'marquee' | 'lasso'; startX: number; startY: number; points: Array<{ x: number; y: number }>; additive: boolean } | null>(null);
  const brushRef = useRef(false);
  const groupDragRef = useRef<{ groupId: string; startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);
  const holdDragRef = useRef<{ index: number; noteTime: number; startY: number; origEndTime: number } | null>(null);
  const transformDragRef = useRef<{
    mode: 'resize' | 'rotate';
    handle: string;
    id: string;
    origElement: EditorElement;
    origResolved: ReturnType<typeof resolveElementAt>;
    origLocal: { minX: number; maxX: number; minY: number; maxY: number };
    box: { x: number; y: number; width: number; height: number; rotation: number };
    startX: number;
    startY: number;
    startAngle: number;
  } | null>(null);
  const eraserRef = useRef(false);
  const [enteredGroupId, setEnteredGroupId] = useState<string | null>(null);
  useEffect(() => { setEnteredGroupId(null); }, [project.id]);
  const [canvasMenu, setCanvasMenu] = useState<{ x: number; y: number } | null>(null);
  const useStateRef = useRef({ project, tracks, currentTime, isPlaying, playbackKey, centerMode, tool, selectedElementId, selectedElementIds, selectedNoteKey, selectedNoteKeys, dark, previewSkin, botMode, keyMap, enteredGroupId, wandTolerance, activeColor, selectedHudPanel, selectedColumn, selectedSpectrumGroup, gridEnabled, gridSize, snapSettings, activeLayerId, fillTolerance });
  useStateRef.current = { project, tracks, currentTime, isPlaying, playbackKey, centerMode, tool, selectedElementId, selectedElementIds, selectedNoteKey, selectedNoteKeys, dark, previewSkin, botMode, keyMap, enteredGroupId, wandTolerance, activeColor, selectedHudPanel, selectedColumn, selectedSpectrumGroup, gridEnabled, gridSize, snapSettings, activeLayerId, fillTolerance };
  const callbackRef = useRef({ onSelectElement, onSelectElements, onSelectNote, onSelectNotes, onBeginGesture, onUpdateElement, onResizeHold, onPlaceElement, onPlaceNote, onPlaceVectorPoint, onDeleteElement, onUpdateGroup, onEraseAt, onSelectColumn, onSelectSpectrumGroup, onDuplicateElement });
  callbackRef.current = { onSelectElement, onSelectElements, onSelectNote, onSelectNotes, onBeginGesture, onUpdateElement, onResizeHold, onPlaceElement, onPlaceNote, onPlaceVectorPoint, onDeleteElement, onUpdateGroup, onEraseAt, onSelectColumn, onSelectSpectrumGroup, onDuplicateElement };

  const snapPointToGrid = useCallback((x: number, y: number) => {
    let nx = x;
    let ny = y;
    if (gridEnabled && snapSettings.grid && gridSize > 0) {
      nx = Math.round(nx / gridSize) * gridSize;
      ny = Math.round(ny / gridSize) * gridSize;
    } else if (snapSettings.pixel) {
      nx = Math.round(nx);
      ny = Math.round(ny);
    }
    return { x: nx, y: ny };
  }, [gridEnabled, gridSize, snapSettings.grid, snapSettings.pixel]);

  const snapToNearestVectorPoint = useCallback((x: number, y: number) => {
    if (!snapSettings.vector) return { x, y };
    const state = useStateRef.current;
    let best: { x: number; y: number; dist: number } | null = null;
    for (const element of state.project.elements) {
      if (!element.visible || !element.points || element.points.length === 0) continue;
      const res = resolveElementAt(element, state.currentTime);
      const scaleX = element.width > 0 ? (res.width * Math.abs(res.scale)) / element.width : 1;
      const scaleY = element.height > 0 ? (res.height * Math.abs(res.scale)) / element.height : 1;
      const angle = (res.rotation * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      for (const pt of element.points) {
        const lx = pt.x * scaleX;
        const ly = pt.y * scaleY;
        const wx = res.x + lx * cos - ly * sin;
        const wy = res.y + lx * sin + ly * cos;
        const dist = Math.hypot(wx - x, wy - y);
        if (dist <= snapSettings.threshold && (!best || dist < best.dist)) best = { x: wx, y: wy, dist };
      }
    }
    return best ? { x: best.x, y: best.y } : { x, y };
  }, [snapSettings.threshold, snapSettings.vector]);

  const snapElementDrag = useCallback((moving: EditorElement, nextX: number, nextY: number) => {
    const state = useStateRef.current;
    const resolved = resolveElementAt(moving, state.currentTime);
    const halfW = (resolved.width * Math.abs(resolved.scale)) / 2;
    const halfH = (resolved.height * Math.abs(resolved.scale)) / 2;
    let nx = nextX;
    let ny = nextY;
    if (snapSettings.element) {
      let bestDx = 0;
      let bestDy = 0;
      let bestAbsX = snapSettings.threshold + 1;
      let bestAbsY = snapSettings.threshold + 1;
      const movingX = [nx - halfW, nx, nx + halfW];
      const movingY = [ny - halfH, ny, ny + halfH];
      for (const other of state.project.elements) {
        if (other.id === moving.id || !other.visible) continue;
        const r = resolveElementAt(other, state.currentTime);
        if (!r.visible) continue;
        const ohw = (r.width * Math.abs(r.scale)) / 2;
        const ohh = (r.height * Math.abs(r.scale)) / 2;
        const otherX = [r.x - ohw, r.x, r.x + ohw];
        const otherY = [r.y - ohh, r.y, r.y + ohh];
        for (const mx of movingX) {
          for (const ox of otherX) {
            const d = ox - mx;
            if (Math.abs(d) <= snapSettings.threshold && Math.abs(d) < bestAbsX) { bestAbsX = Math.abs(d); bestDx = d; }
          }
        }
        for (const my of movingY) {
          for (const oy of otherY) {
            const d = oy - my;
            if (Math.abs(d) <= snapSettings.threshold && Math.abs(d) < bestAbsY) { bestAbsY = Math.abs(d); bestDy = d; }
          }
        }
      }
      nx += bestDx;
      ny += bestDy;
    }
    if (gridEnabled && snapSettings.grid && gridSize > 0) {
      nx = Math.round(nx / gridSize) * gridSize;
      ny = Math.round(ny / gridSize) * gridSize;
    } else if (snapSettings.pixel) {
      nx = Math.round(nx);
      ny = Math.round(ny);
    }
    return { x: nx, y: ny };
  }, [gridEnabled, gridSize, snapSettings.element, snapSettings.grid, snapSettings.pixel, snapSettings.threshold]);


  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const sync = () => {
      setViewportSize((prev) => (
        prev.width === el.clientWidth && prev.height === el.clientHeight
          ? prev
          : { width: el.clientWidth, height: el.clientHeight }
      ));
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const updateView = useCallback((next: CanvasView) => {
    const normalized: CanvasView = {
      zoom: Math.max(MIN_CANVAS_ZOOM, Math.min(MAX_CANVAS_ZOOM, next.zoom)),
      x: next.x,
      y: next.y,
    };
    viewRef.current = normalized;
    if (onViewChange) onViewChange(normalized);
    else setInternalView(normalized);
  }, [onViewChange]);

  const setZoomAt = useCallback((nextZoom: number, clientX: number, clientY: number) => {
    const el = viewportRef.current;
    if (!el || !allowViewControls) return;
    const width = el.clientWidth;
    const height = el.clientHeight;
    if (!width || !height) return;
    const current = viewRef.current;
    const zoom = Math.max(MIN_CANVAS_ZOOM, Math.min(MAX_CANVAS_ZOOM, nextZoom));
    if (Math.abs(zoom - current.zoom) < 0.0005) return;
    const fit = Math.min(width / STAGE_WIDTH, height / STAGE_HEIGHT);
    const rect = el.getBoundingClientRect();
    const px = clientX - rect.left - width / 2;
    const py = clientY - rect.top - height / 2;
    const oldScale = fit * current.zoom;
    const newScale = fit * zoom;
    const stageX = (px - current.x) / oldScale;
    const stageY = (py - current.y) / oldScale;
    updateView({
      zoom,
      x: px - stageX * newScale,
      y: py - stageY * newScale,
    });
  }, [allowViewControls, updateView]);

  const zoomAtCenter = useCallback((factor: number) => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setZoomAt(viewRef.current.zoom * factor, rect.left + el.clientWidth / 2, rect.top + el.clientHeight / 2);
  }, [setZoomAt]);

  useEffect(() => {
    if (!allowViewControls) return;
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? el.clientHeight : 1;
      const delta = Math.max(-240, Math.min(240, event.deltaY * unit));
      setZoomAt(viewRef.current.zoom * Math.exp(-delta * 0.0015), event.clientX, event.clientY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [allowViewControls, setZoomAt]);

  const fitScale = viewportSize.width > 0 && viewportSize.height > 0
    ? Math.min(viewportSize.width / STAGE_WIDTH, viewportSize.height / STAGE_HEIGHT)
    : 1;
  const canvasScale = fitScale * view.zoom;

  // Limpieza de estado de playtest al iniciar una reproducción nueva.
  useEffect(() => {
    hitSetRef.current = new Set();
    missedSetRef.current = new Set();
    triggeredRef.current = [];
    hitsRef.current = 0;
    missesRef.current = 0;
    laneFlashRef.current = [0, 0, 0, 0];
  }, [playbackKey]);

  const noteKeyAt = useCallback((_index: number, note: ChartNote) => `${note.time.toFixed(3)}:${note.lane}`, []);

  // Input de teclado para el playtest: aciertos y fallos disparan eventos exactos.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const state = useStateRef.current;
      if (!state.isPlaying || isTypingTarget(event.target)) return;
      const lane = (state.keyMap && Object.keys(state.keyMap).length > 0 ? state.keyMap : DEFAULT_KEY_MAP)[event.code];
      if (lane === undefined) return;
      event.preventDefault();
      const nowTs = performance.now();
      laneFlashRef.current[lane] = nowTs;
      const time = useStateRef.current.currentTime;
      const notes = useStateRef.current.project.notes;
      let bestIndex = -1;
      let bestDist = Infinity;
      for (let i = 0; i < notes.length; i += 1) {
        const note = notes[i];
        if (note.lane !== lane || note.type === 'mine') continue;
        const key = noteKeyAt(i, note);
        if (hitSetRef.current.has(key) || missedSetRef.current.has(key)) continue;
        const dist = Math.abs(note.time - time);
        if (dist <= HIT_TOLERANCE && dist < bestDist) {
          bestDist = dist;
          bestIndex = i;
        }
      }
      if (bestIndex >= 0) {
        const note = notes[bestIndex];
        hitSetRef.current.add(noteKeyAt(bestIndex, note));
        hitsRef.current += 1;
        const triggers = (note.hitEvents ?? []).map((trigger) => triggerToLevelEvent(trigger, time)).filter(Boolean) as LevelEvent[];
        if (triggers.length > 0) triggeredRef.current.push(...triggers);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [noteKeyAt]);

  // Bucle de dibujo continuo (30 fps en pausa, 60 fps reproduciendo).
  useEffect(() => {
    let raf = 0;
    let lastDraw = 0;
    let lastMissCheck = 0;

    const drawFrame = (timestamp: number) => {
      raf = requestAnimationFrame(drawFrame);
      const state = useStateRef.current;
      const pausedDraw = !state.isPlaying && timestamp - lastDraw < 33;
      if (pausedDraw) return;
      lastDraw = timestamp;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { project: p, tracks: trackList, currentTime: time, isPlaying: playing, centerMode: mode, tool: activeTool } = state;
      const notes = p.notes;
      const track = trackList.find((item) => item.id === p.trackId);

      const botActive = Boolean(state.botMode);
      // Bot de preview: pulsa todas las flechas con 100% de precisión.
      if (playing && botActive && timestamp - lastMissCheck > 30) {
        for (let i = 0; i < notes.length; i += 1) {
          const note = notes[i];
          if (note.type === 'mine') continue;
          const key = noteKeyAt(i, note);
          if (hitSetRef.current.has(key) || missedSetRef.current.has(key)) continue;
          if (note.time <= time + 0.012) {
            hitSetRef.current.add(key);
            hitsRef.current += 1;
            laneFlashRef.current[note.lane] = performance.now();
            const triggers = (note.hitEvents ?? []).map((trigger) => triggerToLevelEvent(trigger, note.time)).filter(Boolean) as LevelEvent[];
            if (triggers.length > 0) triggeredRef.current.push(...triggers);
          }
        }
      }

      // Detección de fallos en reproducción (no para minas).
      if (playing && !botActive && timestamp - lastMissCheck > 40) {
        lastMissCheck = timestamp;
        for (let i = 0; i < notes.length; i += 1) {
          const note = notes[i];
          if (note.type === 'mine') continue;
          const key = noteKeyAt(i, note);
          if (hitSetRef.current.has(key) || missedSetRef.current.has(key)) continue;
          if (note.time < time - HIT_TOLERANCE) {
            missedSetRef.current.add(key);
            missesRef.current += 1;
            const triggers = (note.missEvents ?? []).map((trigger) => triggerToLevelEvent(trigger, time)).filter(Boolean) as LevelEvent[];
            if (triggers.length > 0) triggeredRef.current.push(...triggers);
          }
        }
        if (triggeredRef.current.length > 80) triggeredRef.current = triggeredRef.current.slice(-60);
      }

      // Los eventos disparados por notas ya están guardados con el tiempo de
      // juego en que se pulsó/falló la flecha: se combinan con los del chart.
      const allEvents = [...p.events, ...triggeredRef.current];
      const scene = p.scene;
      const autoRuntime = evaluateAutoEvents(scene?.automation, p.notes, time, p.bpm);
      const runtimeStats: RuntimeStats = {
        pauses: 0,
        misses: missesRef.current,
        hits: hitsRef.current,
        combo: hitsRef.current > 0 ? hitsRef.current : 0,
        life: Math.max(0, 100 - missesRef.current * 6),
        accuracy: hitsRef.current + missesRef.current > 0 ? (hitsRef.current / (hitsRef.current + missesRef.current)) * 100 : 100,
        score: hitsRef.current * 300,
        failStreak: 0,
        hitStreak: 0,
        elapsed: time,
      };
      const eventState = computeEventState(allEvents, time, runtimeStats);
      eventState.pulse = Math.max(eventState.pulse, autoRuntime.pulse);
      eventState.bounce = Math.max(eventState.bounce, autoRuntime.bounce);
      const columns = resolveColumnStatesWithEvents(scene, allEvents, p.notes, time, p.bpm, runtimeStats);
      const hudRuntime = resolveHudState(scene, time, allEvents, p.bpm, runtimeStats);
      const bgEffect = targetEffectFromEvents(allEvents, { kind: 'background' }, time, p.bpm, runtimeStats);
      const layerById = new Map((scene?.layers ?? []).map((layer) => [layer.id, layer]));
      const isHudElement = (element: EditorElement) => element.system === 'hud' || element.layerId === 'layer_hud' || layerById.get(element.layerId ?? '')?.kind === 'hud';
      const chartOrder = layerById.get('layer_chart')?.order ?? 0;
      const layerOrderOf = (element: EditorElement) => element.layerId ? (layerById.get(element.layerId)?.order ?? 0) : -1;
      const baseSkinVisual = getArrowSkinVisual(state.previewSkin || 'default');
      const lanePalette = baseSkinVisual.colors.length > 0 ? baseSkinVisual.colors : LANE_COLORS;
      const laneColor = (lane: number) => columns[lane]?.color || lanePalette[lane % lanePalette.length] || LANE_COLORS[lane] || '#22d3ee';
      const bg = resolveBackground(eventState.background, track);
      const shakeX = eventState.shake > 0 ? (Math.random() - 0.5) * eventState.shake : 0;
      const shakeY = eventState.shake > 0 ? (Math.random() - 0.5) * eventState.shake : 0;

      ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
      ctx.save();
      ctx.translate(STAGE_WIDTH / 2 + shakeX, STAGE_HEIGHT / 2 + shakeY);
      ctx.scale(eventState.zoom, eventState.zoom);
      ctx.translate(-STAGE_WIDTH / 2, -STAGE_HEIGHT / 2 - eventState.bounce * 18);

      ctx.save();
      if (bgEffect.filterCss) ctx.filter = bgEffect.filterCss;
      const bgFadeSince = eventState.backgroundTime >= 0 ? time - eventState.backgroundTime : Infinity;
      const bgInAlpha = eventState.backgroundFadeIn <= 0 ? 1 : Math.max(0, Math.min(1, bgFadeSince / eventState.backgroundFadeIn));
      const bgOutAlpha = eventState.backgroundFadeOut <= 0 ? 0 : Math.max(0, 1 - Math.max(0, bgFadeSince / eventState.backgroundFadeOut));
      const prevBackgroundValue = eventState.backgroundPrev ?? p.backgroundUrl ?? null;
      const isBgCrossfade = eventState.backgroundTime >= 0 && bgFadeSince < Math.max(eventState.backgroundFadeIn, eventState.backgroundFadeOut) && prevBackgroundValue && prevBackgroundValue !== eventState.background;
      const renderBgLayer = (value: string | null, pulseValue: number) => {
        const key = `${value ?? ''}|${p.backgroundUrl ?? ''}|${track?.id ?? ''}`;
        const rawValue = String(value ?? '').trim();
        const imageUrl = (p.backgroundUrl || '').trim() || (/^https?:\/\//i.test(rawValue) || rawValue.startsWith('/') ? rawValue : '');
        const existingImage = imageUrl ? imagesRef.current.get(`bg:${imageUrl}`) : undefined;
        const loadingImage = !existingImage || (existingImage !== 'error' && !existingImage.complete);
        let cached = bgCacheRef.current.get(key);
        if (!cached && !loadingImage) {
          const off = document.createElement('canvas');
          off.width = STAGE_WIDTH;
          off.height = STAGE_HEIGHT;
          const octx = off.getContext('2d');
          if (octx) {
            drawBackground(octx, track, value, bg.accent, 0, p.backgroundUrl, imagesRef.current);
            cached = off;
            bgCacheRef.current.set(key, off);
            if (bgCacheRef.current.size > 6) {
              const firstKey = bgCacheRef.current.keys().next().value;
              if (firstKey) bgCacheRef.current.delete(firstKey);
            }
          }
        }
        if (cached) {
          ctx.drawImage(cached, 0, 0);
          if (pulseValue > 0.001) {
            ctx.save();
            ctx.globalAlpha = (ctx.globalAlpha || 1) * (0.08 + Math.min(0.3, pulseValue * 0.18));
            ctx.fillStyle = bg.accent;
            ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
            ctx.restore();
          }
        } else {
          drawBackground(ctx, track, value, bg.accent, pulseValue, p.backgroundUrl, imagesRef.current);
        }
      };
      if (isBgCrossfade && bgOutAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = bgOutAlpha;
        renderBgLayer(prevBackgroundValue, eventState.pulse);
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = Math.max(0.001, bgInAlpha);
        renderBgLayer(eventState.background, eventState.pulse);
        ctx.restore();
      } else {
        renderBgLayer(eventState.background, eventState.pulse);
      }
      ctx.restore();
      if (bgEffect.flashAlpha > 0 && bgEffect.flashColor) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.85, bgEffect.flashAlpha);
        ctx.fillStyle = bgEffect.flashColor;
        ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
        ctx.restore();
      }

      // Cuadrícula del editor (configurable).
      if (mode === 'editor' && state.gridEnabled && state.gridSize > 0) {
        ctx.save();
        ctx.strokeStyle = state.dark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
        ctx.lineWidth = 1;
        for (let x = 0; x <= STAGE_WIDTH; x += state.gridSize) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, STAGE_HEIGHT); ctx.stroke();
        }
        for (let y = 0; y <= STAGE_HEIGHT; y += state.gridSize) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(STAGE_WIDTH, y); ctx.stroke();
        }
        ctx.restore();
      }

      if (eventState.character) drawCharacter(ctx, eventState.character);

      // Elementos gráficos ordenados por z-index (de menor a mayor).
      const sortedElements = [...p.elements].sort((a, b) => a.zIndex - b.zIndex);
      const drawSceneElementWithRuntime = (element: EditorElement) => {
        if (element.layerId && layerById.get(element.layerId)?.mask === true) return;
        const runtime = resolveElementRuntime(element, scene, allEvents, time, p.bpm, runtimeStats);
        if (!runtime.resolved.visible || !runtime.group.visible || !runtime.layerVisible) return;
        const opacityMul = runtime.group.opacity * runtime.effect.opacityMul * runtime.layerOpacity;
        if (opacityMul <= 0.001) return;
        const drawOpts = {
          images: imagesRef.current,
          opacityMul,
          scaleMul: runtime.group.scale * runtime.effect.scaleMul,
          rotationAdd: runtime.group.rotation + runtime.effect.rotationAdd,
          xAdd: runtime.group.x + runtime.effect.xAdd,
          yAdd: runtime.group.y + runtime.effect.yAdd,
          filterCss: combineFilters(runtime.group.filterCss, runtime.effect.filterCss, runtime.layerFilter),
          blendMode: runtime.layerBlend ?? null,
        };
        drawSceneElement(ctx, element, runtime.resolved, drawOpts);
        if (runtime.effect.flashAlpha > 0.02 && runtime.effect.flashColor) {
          drawSceneElement(ctx, element, runtime.resolved, {
            ...drawOpts,
            colorOverride: runtime.effect.flashColor,
            opacityMul: opacityMul * Math.min(0.85, runtime.effect.flashAlpha),
          });
        }
      };
      const backElements = sortedElements.filter((element) => !isHudElement(element) && layerOrderOf(element) < chartOrder);
      const frontElements = sortedElements.filter((element) => !isHudElement(element) && layerOrderOf(element) >= chartOrder);
      const maskBack = applySceneMaskClip(ctx, scene, sortedElements, time);
      for (const element of backElements) drawSceneElementWithRuntime(element);
      if (maskBack) ctx.restore();

      // Partículas de eventos activos.
      for (const particle of eventState.particles) {
        const palettes: Record<string, string[]> = {
          aurora: ['#22d3ee', '#a855f7', '#ff33cc', '#6ee7b7'],
          confetti: ['#ff33cc', '#22d3ee', '#facc15', '#22ff88', '#a855f7'],
          ember: ['#fde047', '#fb923c', '#ef4444'],
          frost: ['#ffffff', '#bae6fd', '#38bdf8'],
          galaxy: ['#818cf8', '#c084fc', '#f472b6'],
        };
        drawParticleBurst(ctx, STAGE_WIDTH / 2, 180, particle.progress, palettes[particle.name] ?? palettes.aurora);
      }

      // Pista de juego (4 carriles).
      if (autoRuntime.arrowsVisibility > 0.02) {
      ctx.save();
      ctx.globalAlpha = 0.9;
      roundedRectPath(ctx, PLAYFIELD_LEFT, PLAYFIELD_TOP, PLAYFIELD_WIDTH, PLAYFIELD_BOTTOM - PLAYFIELD_TOP, 22);
      ctx.fillStyle = 'rgba(3,5,14,0.56)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      for (let x = 0; x <= 4; x += 1) {
        const px = PLAYFIELD_LEFT + x * LANE_WIDTH;
        ctx.strokeStyle = x === 0 || x === 4 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.08)';
        ctx.lineWidth = x === 0 || x === 4 ? 2.5 : 1;
        ctx.beginPath();
        ctx.moveTo(px, PLAYFIELD_TOP);
        ctx.lineTo(px, PLAYFIELD_BOTTOM);
        ctx.stroke();
      }

      const hitPulse = 1 + eventState.pulse * 0.07;
      // Receptores en la línea de golpeo.
      for (let lane = 0; lane < 4; lane += 1) {
        const col = columns[lane];
        if (!col || !col.visible || col.opacity <= 0.01) continue;
        const cx = PLAYFIELD_LEFT + lane * LANE_WIDTH + LANE_WIDTH / 2 + col.offsetX;
        const flashAge = (performance.now() - laneFlashRef.current[lane]) / 140;
        const flash = state.isPlaying && flashAge >= 0 && flashAge < 1 ? 1 - flashAge : 0;
        ctx.save();
        ctx.globalAlpha = (0.32 + flash * 0.6) * col.opacity;
        if (col.filterCss) ctx.filter = col.filterCss;
        ctx.translate(cx, HIT_LINE_Y + col.offsetY);
        ctx.scale((hitPulse + flash * 0.08) * col.scale, (hitPulse + flash * 0.08) * col.scale);
        ctx.rotate((LANE_ROTATIONS[lane] * Math.PI) / 180 + (col.rotation * Math.PI) / 180);
        const laneFill = laneColor(lane);
        ctx.fillStyle = laneFill;
        ctx.shadowColor = laneFill;
        ctx.shadowBlur = 12 + flash * 22;
        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.lineTo(26, 14);
        ctx.lineTo(10, 8);
        ctx.lineTo(10, 26);
        ctx.lineTo(-10, 26);
        ctx.lineTo(-10, 8);
        ctx.lineTo(-26, 14);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      const hitLineGrad = ctx.createLinearGradient(PLAYFIELD_LEFT, 0, PLAYFIELD_LEFT + PLAYFIELD_WIDTH, 0);
      hitLineGrad.addColorStop(0, `${laneColor(0)}55`);
      hitLineGrad.addColorStop(0.5, baseSkinVisual.glow || laneColor(0));
      hitLineGrad.addColorStop(1, `${laneColor(3)}55`);
      ctx.save();
      ctx.strokeStyle = hitLineGrad;
      ctx.shadowColor = baseSkinVisual.glow || laneColor(0);
      ctx.shadowBlur = 14;
      ctx.globalAlpha = 0.95 * Math.max(0.1, autoRuntime.arrowsVisibility);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(PLAYFIELD_LEFT + 4, HIT_LINE_Y);
      ctx.lineTo(PLAYFIELD_LEFT + PLAYFIELD_WIDTH - 4, HIT_LINE_Y);
      ctx.stroke();
      ctx.restore();
      ctx.globalAlpha = 1;

      // Flechas: holds, minas y notas.
      const skinOverride = eventState.skin;
      const drawStartLine = PLAYFIELD_TOP - 80;
      const drawEndLine = PLAYFIELD_BOTTOM + 90;
      for (let i = 0; i < notes.length; i += 1) {
        const note = notes[i];
        const col = columns[note.lane] ?? columns[0];
        if (!col || !col.visible || col.opacity <= 0.01) continue;
        const y = HIT_LINE_Y - (note.time - time) * PIXELS_PER_SECOND * eventState.speed * col.speed + col.offsetY;
        const key = noteKeyAt(i, note);
        const hit = hitSetRef.current.has(key);
        const missed = missedSetRef.current.has(key);
        const noteSkinId = note.skin || skinOverride || state.previewSkin || 'default';
        const noteSkinVisual = getArrowSkinVisual(noteSkinId);
        const notePalette = noteSkinVisual.colors.length > 0 ? noteSkinVisual.colors : lanePalette;
        const noteColor = col.color || notePalette[note.lane % notePalette.length] || laneColor(note.lane);
        if (note.type === 'hold' && note.endTime !== undefined) {
          const tailY = HIT_LINE_Y - (note.endTime - time) * PIXELS_PER_SECOND * eventState.speed * col.speed + col.offsetY;
          if (tailY > drawStartLine && y < drawEndLine) {
            const cx = PLAYFIELD_LEFT + note.lane * LANE_WIDTH + LANE_WIDTH / 2 + col.offsetX;
            ctx.save();
            ctx.globalAlpha = (missed ? 0.25 : hit ? 0.35 : 0.8) * col.opacity;
            if (col.filterCss) ctx.filter = col.filterCss;
            const trailSkin = getArrowSkin(noteSkinId);
            if (trailSkin.hasTrail && trailSkin.drawHoldTrail) {
              trailSkin.drawHoldTrail(ctx, cx - 15, Math.max(PLAYFIELD_TOP, tailY), 30, Math.max(8, Math.min(HIT_LINE_Y + col.offsetY, y) - Math.max(PLAYFIELD_TOP, tailY)), noteColor);
            } else {
              const grad = ctx.createLinearGradient(cx, tailY, cx, y);
              grad.addColorStop(0, `${noteColor}22`);
              grad.addColorStop(0.65, `${noteColor}aa`);
              grad.addColorStop(1, `${noteColor}dd`);
              ctx.fillStyle = grad;
              ctx.fillRect(cx - 15, tailY, 30, Math.max(4, y - tailY));
            }
            ctx.restore();
          }
        }
        if (y < drawStartLine || y > drawEndLine) continue;
        if (hit && !missed) continue;
        const cx = PLAYFIELD_LEFT + note.lane * LANE_WIDTH + LANE_WIDTH / 2 + col.offsetX;
        const stateName: ArrowState = missed ? 'fail' : 'normal';
        if (note.type === 'mine') {
          ctx.save();
          ctx.translate(cx, y);
          ctx.rotate((col.rotation * Math.PI) / 180);
          ctx.scale(col.scale, col.scale);
          ctx.globalAlpha = col.opacity;
          ctx.shadowColor = '#ff2244';
          ctx.shadowBlur = 16;
          ctx.fillStyle = '#ff2244';
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#1b0207';
          ctx.font = '900 20px "Rajdhani", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('✕', 0, 1);
          ctx.restore();
        } else {
          const skin = getArrowSkin(noteSkinId);
          ctx.save();
          ctx.translate(cx, y);
          ctx.rotate((col.rotation * Math.PI) / 180);
          ctx.scale(col.scale, col.scale);
          ctx.globalAlpha = (missed ? 0.35 : time > note.time ? 0.45 : 1) * col.opacity;
          if (col.filterCss) ctx.filter = col.filterCss;
          ctx.shadowColor = noteColor;
          ctx.shadowBlur = 10;
          skin.drawArrow(ctx, 0, 0, 31, note.lane, noteColor, stateName);
          ctx.restore();
        }
        if ((state.selectedNoteKey === key || state.selectedNoteKeys?.has(key)) && mode === 'editor') {
          ctx.save();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 5]);
          ctx.strokeRect(cx - 34, y - 34, 68, 68);
          ctx.restore();
        }
      }
      }

      // Línea de tiempo actual sobre la pista (solo editor).
      if (mode === 'editor') {
        ctx.save();
        ctx.strokeStyle = state.dark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.25)';
        ctx.setLineDash([4, 8]);
        ctx.beginPath();
        ctx.moveTo(PLAYFIELD_LEFT, PLAYFIELD_TOP + 18);
        ctx.lineTo(PLAYFIELD_LEFT + PLAYFIELD_WIDTH, PLAYFIELD_TOP + 18);
        ctx.stroke();
        ctx.restore();
      }

      // Overlay de shader.
      if (eventState.shader) {
        ctx.save();
        if (eventState.shader === 'scanlines' || eventState.shader === 'retro') {
          ctx.globalAlpha = 0.16;
          ctx.fillStyle = '#000000';
          for (let y = 0; y < STAGE_HEIGHT; y += 6) ctx.fillRect(0, y, STAGE_WIDTH, 2);
        } else if (eventState.shader === 'glitch') {
          ctx.globalAlpha = 0.12;
          ctx.fillStyle = '#ff33cc';
          ctx.fillRect(0, 180, STAGE_WIDTH, 12);
          ctx.fillStyle = '#22d3ee';
          ctx.fillRect(0, 430, STAGE_WIDTH, 8);
        } else if (eventState.shader === 'bloom' || eventState.shader === 'neon') {
          const g = ctx.createLinearGradient(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
          g.addColorStop(0, `${bg.accent}18`);
          g.addColorStop(1, 'rgba(255,51,204,0.08)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
        }
        ctx.restore();
      }

      // Tiradores de estela de HOLD en modo editor (arrastrar para alargar/acortar).
      if (mode === 'editor') {
        ctx.save();
        p.notes.forEach((note) => {
          if (note.type !== 'hold' || note.endTime === undefined) return;
          const cx = PLAYFIELD_LEFT + note.lane * LANE_WIDTH + LANE_WIDTH / 2;
          const tailY = HIT_LINE_Y - (note.endTime - time) * PIXELS_PER_SECOND;
          if (tailY < PLAYFIELD_TOP - 30 || tailY > PLAYFIELD_BOTTOM + 30) return;
          const hovered = hoverRef.current && Math.hypot(hoverRef.current.x - cx, hoverRef.current.y - tailY) <= 24;
          ctx.fillStyle = hovered ? '#f472b6' : 'rgba(244,114,182,0.8)';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, tailY, hovered ? 8 : 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (hovered) {
            ctx.fillStyle = 'rgba(3,6,15,0.9)';
            ctx.font = '700 11px "Rajdhani", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`${note.endTime.toFixed(2)}s`, cx, tailY - 12);
          }
        });
        ctx.restore();
      }

      // Selección del espectro / columnas especiales.
      if (mode === 'editor' && (state.selectedColumn !== null || state.selectedSpectrumGroup)) {
        ctx.save();
        if (state.selectedSpectrumGroup) {
          ctx.strokeStyle = '#f472b6';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([8, 6]);
          ctx.strokeRect(PLAYFIELD_LEFT - 10, PLAYFIELD_TOP - 10, PLAYFIELD_WIDTH + 20, PLAYFIELD_BOTTOM - PLAYFIELD_TOP + 20);
          ctx.setLineDash([]);
        }
        if (state.selectedColumn !== null) {
          const cx = PLAYFIELD_LEFT + state.selectedColumn * LANE_WIDTH;
          ctx.fillStyle = 'rgba(34,211,238,0.10)';
          ctx.fillRect(cx, PLAYFIELD_TOP, LANE_WIDTH, PLAYFIELD_BOTTOM - PLAYFIELD_TOP);
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2;
          ctx.strokeRect(cx + 1, PLAYFIELD_TOP, LANE_WIDTH - 2, PLAYFIELD_BOTTOM - PLAYFIELD_TOP);
        }
        ctx.restore();
      }

      // Selección de elementos en modo editor (simple o múltiple) y contenedor de grupo activo.
      if (mode === 'editor') {
        const selectedIds = new Set<string>(state.selectedElementIds ? Array.from(state.selectedElementIds) : []);
        if (state.selectedElementId) selectedIds.add(state.selectedElementId);
        for (const id of selectedIds) {
          const selected = p.elements.find((element) => element.id === id);
          if (!selected) continue;
          const resolved = resolveElementAt(selected, time);
          const box = elementWorldBounds(selected, time);
          ctx.save();
          ctx.translate(box.x, box.y);
          ctx.rotate((box.rotation * Math.PI) / 180);
          const bw = box.width;
          const bh = box.height;
          const isPrimary = id === state.selectedElementId;
          ctx.strokeStyle = !resolved.visible ? '#64748b' : isPrimary ? '#22d3ee' : '#38bdf8';
          ctx.lineWidth = isPrimary ? 2.5 : 1.8;
          ctx.setLineDash([9, 6]);
          ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);
          ctx.setLineDash([]);
          if (isPrimary && !selected.locked) {
            ctx.fillStyle = '#22d3ee';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.2;
            for (const [sxH, syH] of Object.values(HANDLE_POINTS)) {
              const hx = sxH * bw / 2;
              const hy = syH * bh / 2;
              ctx.beginPath();
              ctx.rect(hx - 4, hy - 4, 8, 8);
              ctx.fill();
              ctx.stroke();
            }
            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(0, -bh / 2);
            ctx.lineTo(0, -bh / 2 - 24);
            ctx.stroke();
            ctx.fillStyle = '#22d3ee';
            ctx.beginPath();
            ctx.arc(0, -bh / 2 - 24, 6, 0, Math.PI * 2);
            ctx.fill();
          }
          if (isPrimary && selected.locked) {
            ctx.fillStyle = '#22d3ee';
            ctx.beginPath();
            ctx.arc(-bw / 2, -bh / 2, 5, 0, Math.PI * 2);
            ctx.fill();
          }
          if (selected.locked) {
            ctx.fillStyle = '#fbbf24';
            ctx.font = '700 13px "Rajdhani", sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText('BLOQUEADO', 10, -bh / 2 - 8);
          }
          ctx.restore();
        }
        if (state.enteredGroupId) {
          const groups = state.project.scene?.groups ?? [];
          const chainHas = (element: EditorElement, groupId: string) => {
            let cursor = element.groupId ?? null;
            const guard = new Set<string>();
            while (cursor && !guard.has(cursor)) {
              guard.add(cursor);
              if (cursor === groupId) return true;
              cursor = groups.find((group) => group.id === cursor)?.parentId ?? null;
            }
            return false;
          };
          const children = p.elements.filter((element) => chainHas(element, state.enteredGroupId!));
          if (children.length > 0) {
            let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity;
            for (const child of children) {
              const box = elementWorldBounds(child, time);
              minX = Math.min(minX, box.x - box.width / 2 - 10); maxX = Math.max(maxX, box.x + box.width / 2 + 10);
              minY = Math.min(minY, box.y - box.height / 2 - 10); maxY = Math.max(maxY, box.y + box.height / 2 + 10);
            }
            ctx.save();
            ctx.strokeStyle = 'rgba(251,191,36,0.85)';
            ctx.lineWidth = 1.8;
            ctx.setLineDash([5, 5]);
            ctx.strokeRect(minX, minY, maxX - minX, maxY - minY);
            ctx.setLineDash([]);
            const activeGroup = groups.find((group) => group.id === state.enteredGroupId);
            ctx.fillStyle = 'rgba(251,191,36,0.92)';
            ctx.font = '700 12px "Rajdhani", sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText(`GRUPO: ${(activeGroup?.name ?? 'Grupo').toUpperCase()}`, minX + 4, minY - 6);
            ctx.restore();
          }
        }
      }

      // Fantasma de herramienta (modo editor): indicación visual de dónde se coloca.
      if (mode === 'editor' && activeTool !== 'select' && activeTool !== 'hand' && activeTool !== 'zoom' && hoverRef.current) {
        const hover = hoverRef.current;
        ctx.save();
        ctx.globalAlpha = 0.55;
        if (activeTool === 'tap' || activeTool === 'hold' || activeTool === 'mine') {
          const lane = Math.max(0, Math.min(3, Math.floor((hover.x - PLAYFIELD_LEFT) / LANE_WIDTH)));
          const cx = PLAYFIELD_LEFT + lane * LANE_WIDTH + LANE_WIDTH / 2;
          const cy = Math.max(PLAYFIELD_TOP, Math.min(PLAYFIELD_BOTTOM, hover.y));
          const previewLaneColor = laneColor(lane);
          ctx.strokeStyle = previewLaneColor;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(cx, cy, 28, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = LANE_COLORS[lane];
          ctx.font = '700 13px "Rajdhani", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(activeTool.toUpperCase(), cx, cy - 38);
        } else {
          const def = ELEMENT_KIND_DEFS.find((entry) => entry.kind === activeTool);
          const width = def?.defaultWidth ?? 140;
          const height = def?.defaultHeight ?? 90;
          ctx.strokeStyle = '#22d3ee';
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.strokeRect(hover.x - width / 2, hover.y - height / 2, width, height);
          ctx.fillStyle = '#22d3ee';
          ctx.font = '700 13px "Rajdhani", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(def?.label ?? 'Elemento', hover.x + width / 2 + 8, hover.y);
        }
        ctx.restore();
      }

      const maskFront = applySceneMaskClip(ctx, scene, sortedElements, time);
      for (const element of frontElements) drawSceneElementWithRuntime(element);
      if (maskFront) ctx.restore();

      // Destello de flash.
      if (eventState.flash) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(0.85, eventState.flash.alpha));
        ctx.fillStyle = eventState.flash.color;
        ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
        ctx.restore();
      }
      if (autoRuntime.flashAlpha > 0 && autoRuntime.flashColor) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.85, autoRuntime.flashAlpha);
        ctx.fillStyle = autoRuntime.flashColor;
        ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
        ctx.restore();
      }

      ctx.restore();

      // Elementos de la capa HUD y previsualización del HUD real de gameplay.
      const hudElements = sortedElements.filter(isHudElement);
      const maskHud = applySceneMaskClip(ctx, scene, sortedElements, time);
      for (const element of hudElements) drawSceneElementWithRuntime(element);
      if (maskHud) ctx.restore();
      ctx.save();
      const lasso = lassoRef.current;
      if (lasso && mode === 'editor') {
        ctx.save();
        ctx.strokeStyle = '#22d3ee';
        ctx.fillStyle = 'rgba(34,211,238,0.10)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        if (lasso.mode === 'marquee') {
          const end = lasso.points[lasso.points.length - 1] ?? { x: lasso.startX, y: lasso.startY };
          ctx.rect(lasso.startX, lasso.startY, end.x - lasso.startX, end.y - lasso.startY);
        } else if (lasso.points.length > 0) {
          ctx.moveTo(lasso.points[0].x, lasso.points[0].y);
          for (const pt of lasso.points.slice(1)) ctx.lineTo(pt.x, pt.y);
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    };
    raf = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(raf);
  }, [noteKeyAt]);

  const toLogical = (event: React.PointerEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * STAGE_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * STAGE_HEIGHT,
    };
  };


  const HANDLE_POINTS: Record<string, [number, number]> = {
    nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0],
  };

  const findTransformHandleAt = (point: { x: number; y: number }): string | null => {
    const state = useStateRef.current;
    if (!state.selectedElementId) return null;
    const element = state.project.elements.find((entry) => entry.id === state.selectedElementId);
    if (!element || element.locked) return null;
    const box = elementWorldBounds(element, state.currentTime);
    const angle = (-box.rotation * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const dx = point.x - box.x;
    const dy = point.y - box.y;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    for (const [name, [sx, sy]] of Object.entries(HANDLE_POINTS)) {
      const hx = sx * box.width / 2;
      const hy = sy * box.height / 2;
      if (Math.hypot(lx - hx, ly - hy) <= 10) return name;
    }
    const rotY = -box.height / 2 - 24;
    if (Math.hypot(lx, ly - rotY) <= 11) return 'rotate';
    return null;
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    setCanvasMenu(null);
    const state = useStateRef.current;
    if (allowViewControls && (event.button === 1 || state.tool === 'hand')) {
      event.preventDefault();
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* noop */ }
      panDragRef.current = {
        startX: event.clientX,
        startY: event.clientY,
        origX: viewRef.current.x,
        origY: viewRef.current.y,
      };
      setIsPanning(true);
      return;
    }
    if (allowViewControls && state.tool === 'zoom') {
      event.preventDefault();
      const factor = event.altKey ? 1 / 1.3 : 1.3;
      setZoomAt(viewRef.current.zoom * factor, event.clientX, event.clientY);
      return;
    }
    if (state.centerMode !== 'editor') {
      return;
    }
    const point = toLogical(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    if (state.tool === 'select' && state.selectedElementId) {
      const handle = findTransformHandleAt(point);
      if (handle) {
        const element = state.project.elements.find((entry) => entry.id === state.selectedElementId);
        if (element) {
          const resolved = resolveElementAt(element, state.currentTime);
          const box = elementWorldBounds(element, state.currentTime);
          const local = elementLocalBounds(element, resolved);
          transformDragRef.current = {
            mode: handle === 'rotate' ? 'rotate' : 'resize',
            handle,
            id: element.id,
            origElement: { ...element },
            origResolved: resolved,
            origLocal: local,
            box,
            startX: point.x,
            startY: point.y,
            startAngle: Math.atan2(point.y - box.y, point.x - box.x),
          };
          callbackRef.current.onBeginGesture();
          return;
        }
      }
    }
    const projectState = state.project;
    const groups = projectState.scene?.groups ?? [];
    const chainOf = (element: EditorElement) => {
      const chain: string[] = [];
      let cursor = element.groupId ?? null;
      const guard = new Set<string>();
      while (cursor && !guard.has(cursor)) {
        guard.add(cursor);
        chain.push(cursor);
        cursor = groups.find((group) => group.id === cursor)?.parentId ?? null;
      }
      return chain;
    };
    const isElementLocked = (element: EditorElement) => {
      if (element.locked) return true;
      const scene = projectState.scene;
      if (element.layerId) {
        const layer = scene?.layers.find((entry) => entry.id === element.layerId);
        if (layer?.locked) return true;
      }
      const guard = new Set<string>();
      for (const groupId of chainOf(element)) {
        if (guard.has(groupId)) continue;
        guard.add(groupId);
        const group = groups.find((entry) => entry.id === groupId);
        if (group?.locked) return true;
      }
      return false;
    };
    const containerFor = (element: EditorElement): string | null => {
      const chain = chainOf(element).filter((id) => {
        if (id === 'gameplay_root') return false;
        const group = groups.find((entry) => entry.id === id);
        return !group?.system;
      });
      if (chain.length === 0) return null;
      const entered = state.enteredGroupId;
      if (entered && chain.includes(entered)) {
        const idx = chain.indexOf(entered);
        return idx > 0 ? chain[idx - 1] : null;
      }
      return chain[chain.length - 1];
    };
    const findElementAt = (x: number, y: number, layerFilter?: string | null) => {
      const sorted = [...projectState.elements].sort((a, b) => b.zIndex - a.zIndex);
      for (const element of sorted) {
        if (layerFilter && element.layerId !== layerFilter) continue;
        if (isElementLocked(element)) continue;
        if (element.layerId) {
          const layer = projectState.scene?.layers.find((entry) => entry.id === element.layerId);
          if (layer && layer.visible === false) continue;
        }
        if (elementContainsPoint(element, x, y, state.currentTime)) return element;
      }
      return null;
    };
    if (state.tool === 'pen' || state.tool === 'brush') {
      event.preventDefault();
      brushRef.current = state.tool === 'brush';
      const placed = state.tool === 'pen' ? snapToNearestVectorPoint(point.x, point.y) : point;
      callbackRef.current.onPlaceVectorPoint?.(placed.x, placed.y, state.tool, 'start');
      return;
    }
    if (state.tool === 'wand') {
      event.preventDefault();
      const hit = findElementAt(point.x, point.y);
      if (!hit) return;
      const parseHex = (raw: string): [number, number, number] | null => {
        const value = String(raw || '').trim().replace('#', '');
        if (/^[0-9a-fA-F]{3}$/.test(value)) return [parseInt(value[0] + value[0], 16), parseInt(value[1] + value[1], 16), parseInt(value[2] + value[2], 16)];
        if (/^[0-9a-fA-F]{6}$/.test(value)) return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
        return null;
      };
      const baseColor = parseHex(hit.color);
      const tolerance = Math.max(0, Math.min(100, Number(state.wandTolerance) || 0));
      const matches = new Set<string>([hit.id]);
      if (baseColor) {
        const threshold = (tolerance / 100) * 255 * 1.6;
        for (const candidate of projectState.elements) {
          if (isElementLocked(candidate) || !candidate.visible) continue;
          const parsed = parseHex(candidate.color);
          if (!parsed) continue;
          const distance = Math.max(Math.abs(parsed[0] - baseColor[0]), Math.abs(parsed[1] - baseColor[1]), Math.abs(parsed[2] - baseColor[2]));
          if (distance <= threshold) matches.add(candidate.id);
        }
      }
      if (matches.size > 1 && callbackRef.current.onSelectElements) callbackRef.current.onSelectElements(matches);
      else callbackRef.current.onSelectElement(hit.id, false);
      callbackRef.current.onSelectNote(null);
      return;
    }
    if (state.tool === 'fill') {
      event.preventDefault();
      const hit = findElementAt(point.x, point.y, state.activeLayerId || null);
      if (!hit) return;
      const parseHex = (raw: string): [number, number, number] | null => {
        const value = String(raw || '').trim().replace('#', '');
        if (/^[0-9a-fA-F]{3}$/.test(value)) return [parseInt(value[0] + value[0], 16), parseInt(value[1] + value[1], 16), parseInt(value[2] + value[2], 16)];
        if (/^[0-9a-fA-F]{6}$/.test(value)) return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
        return null;
      };
      const baseColor = parseHex(hit.color);
      const tolerance = Math.max(0, Math.min(100, Number(state.fillTolerance) || 0));
      const threshold = (tolerance / 100) * 255 * 1.6;
      const targets = new Set<string>([hit.id]);
      if (baseColor) {
        for (const candidate of projectState.elements) {
          if (candidate.id === hit.id || !candidate.visible || isElementLocked(candidate)) continue;
          if (state.activeLayerId && candidate.layerId !== state.activeLayerId) continue;
          const parsed = parseHex(candidate.color);
          if (!parsed) continue;
          const distance = Math.max(Math.abs(parsed[0] - baseColor[0]), Math.abs(parsed[1] - baseColor[1]), Math.abs(parsed[2] - baseColor[2]));
          if (distance <= threshold) targets.add(candidate.id);
        }
      }
      targets.forEach((id) => callbackRef.current.onUpdateElement(id, { fillEnabled: true, color: state.activeColor || hit.color }));
      return;
    }
    if (state.tool === 'eraser') {
      event.preventDefault();
      eraserRef.current = true;
      if (callbackRef.current.onEraseAt) callbackRef.current.onEraseAt(point.x, point.y);
      else {
        const hit = findElementAt(point.x, point.y);
        if (hit) callbackRef.current.onDeleteElement?.(hit.id);
      }
      return;
    }
    if (state.tool === 'select' || state.tool === 'lasso') {
      const additive = event.shiftKey || event.ctrlKey || event.metaKey;
      if (state.tool === 'select') {
        // 0) Tirador de la estela de un HOLD: arrastrar para alargar/acortar el final.
        if (callbackRef.current.onResizeHold) {
          let bestHold: { index: number; noteTime: number; origEndTime: number; dist: number } | null = null;
          projectState.notes.forEach((note, index) => {
            if (note.type !== 'hold' || note.endTime === undefined) return;
            const cx = PLAYFIELD_LEFT + note.lane * LANE_WIDTH + LANE_WIDTH / 2;
            const tailY = HIT_LINE_Y - (note.endTime - state.currentTime) * PIXELS_PER_SECOND;
            const dist = Math.hypot(point.x - cx, point.y - tailY);
            if (dist <= 24 && (!bestHold || dist < bestHold.dist)) {
              bestHold = { index, noteTime: note.time, origEndTime: note.endTime, dist };
            }
          });
          if (bestHold) {
            const chosen = bestHold as { index: number; noteTime: number; origEndTime: number };
            callbackRef.current.onSelectNote(noteKeyAt(chosen.index, projectState.notes[chosen.index]));
            holdDragRef.current = {
              index: chosen.index,
              noteTime: chosen.noteTime,
              startY: point.y,
              origEndTime: chosen.origEndTime,
            };
            callbackRef.current.onBeginGesture();
            return;
          }
        }
        // 1) Hit-test de elementos (de mayor a menor z-index), saltando capas/grupos bloqueados.
        const sorted = [...projectState.elements].sort((a, b) => b.zIndex - a.zIndex);
        for (const element of sorted) {
          if (isElementLocked(element)) continue;
          const resolved = resolveElementAt(element, state.currentTime);
          if (!resolved.visible || !element.visible) continue;
          if (elementContainsPoint(element, point.x, point.y, state.currentTime)) {
            if (additive) {
              callbackRef.current.onSelectElement(element.id, true);
              callbackRef.current.onSelectNote(null);
              return;
            }
            callbackRef.current.onSelectElement(element.id, false);
            callbackRef.current.onSelectNote(null);
            const containerId = containerFor(element);
            if (containerId) {
              const group = groups.find((entry) => entry.id === containerId);
              if (!group || group.locked) return;
              groupDragRef.current = {
                groupId: containerId,
                startX: point.x,
                startY: point.y,
                origX: group.x,
                origY: group.y,
                moved: false,
              };
              callbackRef.current.onBeginGesture();
              return;
            }
            dragRef.current = {
              id: element.id,
              startX: point.x,
              startY: point.y,
              origX: element.x,
              origY: element.y,
              offsetX: resolved.x - element.x,
              offsetY: resolved.y - element.y,
              moved: false,
            };
            callbackRef.current.onBeginGesture();
            return;
          }
        }
        // 2) Hit-test de notas visibles en la pista.
        const notes = projectState.notes;
        for (let i = 0; i < notes.length; i += 1) {
          const note = notes[i];
          const y = HIT_LINE_Y - (note.time - state.currentTime) * PIXELS_PER_SECOND;
          const cx = PLAYFIELD_LEFT + note.lane * LANE_WIDTH + LANE_WIDTH / 2;
          if (Math.abs(point.x - cx) <= 34 && Math.abs(point.y - y) <= 38) {
            callbackRef.current.onSelectNote(noteKeyAt(i, note), additive);
            if (!additive) callbackRef.current.onSelectElement(null);
            return;
          }
        }
        // 3) Espectro / columnas: clic en una columna del espectro (fuera de notas) selecciona la columna especial.
        if (point.x >= PLAYFIELD_LEFT && point.x <= PLAYFIELD_LEFT + PLAYFIELD_WIDTH && point.y >= PLAYFIELD_TOP && point.y <= PLAYFIELD_BOTTOM) {
          const lane = Math.max(0, Math.min(3, Math.floor((point.x - PLAYFIELD_LEFT) / LANE_WIDTH)));
          if (callbackRef.current.onSelectColumn) {
            callbackRef.current.onSelectColumn(lane);
            callbackRef.current.onSelectNote(null);
            callbackRef.current.onSelectElement(null);
            return;
          }
        }
        if (Math.abs(point.x - (PLAYFIELD_LEFT + PLAYFIELD_WIDTH / 2)) <= 26 && (point.y <= PLAYFIELD_TOP || point.y >= PLAYFIELD_BOTTOM)) {
          callbackRef.current.onSelectSpectrumGroup?.();
          return;
        }
      }
      // 3) Selección múltiple: rectángulo (select) o lazo libre (lasso).
      lassoRef.current = {
        mode: state.tool === 'lasso' ? 'lasso' : 'marquee',
        startX: point.x,
        startY: point.y,
        points: [point],
        additive,
      };
      return;
    }

    if (state.tool === 'tap' || state.tool === 'hold' || state.tool === 'mine') {
      const lane = Math.max(0, Math.min(3, Math.floor((point.x - PLAYFIELD_LEFT) / LANE_WIDTH)));
      const clickedTime = state.currentTime + (HIT_LINE_Y - point.y) / PIXELS_PER_SECOND;
      callbackRef.current.onPlaceNote(state.tool, lane, Math.max(0, clickedTime), true);
      return;
    }
    const placed = snapPointToGrid(point.x, point.y);
    callbackRef.current.onPlaceElement(state.tool as EditorElement['kind'], placed.x, placed.y);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const state = useStateRef.current;
    const pan = panDragRef.current;
    if (pan) {
      updateView({
        zoom: viewRef.current.zoom,
        x: pan.origX + (event.clientX - pan.startX),
        y: pan.origY + (event.clientY - pan.startY),
      });
      return;
    }
    const point = toLogical(event);
    hoverRef.current = point;
    if (eraserRef.current && event.buttons > 0) {
      if (callbackRef.current.onEraseAt) callbackRef.current.onEraseAt(point.x, point.y);
      return;
    }
    if (brushRef.current) {
      callbackRef.current.onPlaceVectorPoint?.(point.x, point.y, 'brush', 'move');
      return;
    }
    const transformDrag = transformDragRef.current;
    if (transformDrag) {
      const { origElement, origLocal, box, origResolved } = transformDrag;
      const rot = box.rotation;
      const rad = (rot * Math.PI) / 180;
      const cosR = Math.cos(rad);
      const sinR = Math.sin(rad);
      const rotateVec = (vx: number, vy: number) => ({ x: vx * cosR - vy * sinR, y: vx * sinR + vy * cosR });
      if (transformDrag.mode === 'rotate') {
        const currentAngle = Math.atan2(point.y - box.y, point.x - box.x);
        const deltaDeg = ((currentAngle - transformDrag.startAngle) * 180) / Math.PI;
        let nextRot = rot + deltaDeg;
        if (event.shiftKey) nextRot = Math.round(nextRot / 15) * 15;
        const localCenter = { x: (origLocal.minX + origLocal.maxX) / 2, y: (origLocal.minY + origLocal.maxY) / 2 };
        const cosN = Math.cos((nextRot * Math.PI) / 180);
        const sinN = Math.sin((nextRot * Math.PI) / 180);
        const cxW = localCenter.x * cosN - localCenter.y * sinN;
        const cyW = localCenter.x * sinN + localCenter.y * cosN;
        callbackRef.current.onUpdateElement(transformDrag.id, {
          rotation: round3(nextRot),
          x: round3(box.x - cxW),
          y: round3(box.y - cyW),
        });
        return;
      }
      const [sx, sy] = HANDLE_POINTS[transformDrag.handle] ?? [0, 0];
      const dx = point.x - transformDrag.startX;
      const dy = point.y - transformDrag.startY;
      const lx = dx * Math.cos(-rad) - dy * Math.sin(-rad);
      const ly = dx * Math.sin(-rad) + dy * Math.cos(-rad);
      const centerResize = event.ctrlKey || event.metaKey;
      let newW = Math.max(4, box.width + sx * lx * (centerResize ? 2 : 1));
      let newH = Math.max(4, box.height + sy * ly * (centerResize ? 2 : 1));
      if (event.shiftKey && sx !== 0 && sy !== 0) {
        const fx = newW / box.width;
        const fy = newH / box.height;
        const factor = Math.abs(fx - 1) >= Math.abs(fy - 1) ? fx : fy;
        newW = Math.max(4, box.width * factor);
        newH = Math.max(4, box.height * factor);
      }
      const fx = newW / box.width;
      const fy = newH / box.height;
      const shiftLocalX = centerResize ? 0 : sx * (newW - box.width) / 2;
      const shiftLocalY = centerResize ? 0 : sy * (newH - box.height) / 2;
      const worldShift = rotateVec(shiftLocalX, shiftLocalY);
      const newBoxCenter = { x: box.x + worldShift.x, y: box.y + worldShift.y };
      const isText = origElement.kind === 'text' || origElement.kind === 'title';
      const nextElementWidth = isText ? origElement.width : Math.max(1, origElement.width * fx);
      const nextElementHeight = isText ? origElement.height : Math.max(1, origElement.height * fy);
      const nextScale = isText ? Math.max(0.05, origElement.scale * fy) : origElement.scale;
      const nextLocal = {
        minX: origLocal.minX * fx,
        maxX: origLocal.maxX * fx,
        minY: origLocal.minY * fy,
        maxY: origLocal.maxY * fy,
      };
      const localCenter = { x: (nextLocal.minX + nextLocal.maxX) / 2, y: (nextLocal.minY + nextLocal.maxY) / 2 };
      const rotCenter = rotateVec(localCenter.x, localCenter.y);
      callbackRef.current.onUpdateElement(transformDrag.id, {
        width: round3(nextElementWidth),
        height: round3(nextElementHeight),
        scale: round3(nextScale),
        x: round3(newBoxCenter.x - rotCenter.x),
        y: round3(newBoxCenter.y - rotCenter.y),
      });
      return;
    }
    const holdDrag = holdDragRef.current;
    if (holdDrag) {
      const deltaTime = (holdDrag.startY - point.y) / PIXELS_PER_SECOND;
      const nextEnd = Math.max(holdDrag.noteTime + 0.05, holdDrag.origEndTime + deltaTime);
      callbackRef.current.onResizeHold?.(holdDrag.index, round3(nextEnd));
      return;
    }
    const groupDrag = groupDragRef.current;
    if (groupDrag) {
      const dx = point.x - groupDrag.startX;
      const dy = point.y - groupDrag.startY;
      if (!groupDrag.moved && Math.abs(dx) + Math.abs(dy) < 2) return;
      groupDrag.moved = true;
      const snapped = snapPointToGrid(groupDrag.origX + dx, groupDrag.origY + dy);
      callbackRef.current.onUpdateGroup?.(groupDrag.groupId, { x: round3(snapped.x), y: round3(snapped.y) });
      return;
    }
    const lasso = lassoRef.current;
    if (lasso) {
      lasso.points.push(point);
      if (lasso.points.length > 240) lasso.points = lasso.points.slice(-240);
      return;
    }
    const drag = dragRef.current;
    if (!drag) return;
    const dx = point.x - drag.startX;
    const dy = point.y - drag.startY;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 2) return;
    drag.moved = true;
    const moving = state.project.elements.find((entry) => entry.id === drag.id);
    const rawX = drag.origX + dx;
    const rawY = drag.origY + dy;
    const snapped = moving ? snapElementDrag(moving, rawX, rawY) : snapPointToGrid(rawX, rawY);
    callbackRef.current.onUpdateElement(drag.id, {
      x: round3(snapped.x - drag.offsetX),
      y: round3(snapped.y - drag.offsetY),
    });
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (eraserRef.current) {
      eraserRef.current = false;
      try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
      return;
    }
    if (brushRef.current) {
      brushRef.current = false;
      const point = hoverRef.current ?? { x: 0, y: 0 };
      callbackRef.current.onPlaceVectorPoint?.(point.x, point.y, 'brush', 'end');
      try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
      return;
    }
    const lasso = lassoRef.current;
    if (lasso) {
      lassoRef.current = null;
      const state = useStateRef.current;
      const points = lasso.points;
      const minX = Math.min(...points.map((pt) => pt.x));
      const maxX = Math.max(...points.map((pt) => pt.x));
      const minY = Math.min(...points.map((pt) => pt.y));
      const maxY = Math.max(...points.map((pt) => pt.y));
      const inPolygon = (x: number, y: number) => {
        if (lasso.mode === 'marquee') return x >= minX && x <= maxX && y >= minY && y <= maxY;
        if (points.length < 3) return false;
        let inside = false;
        for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
          const xi = points[i].x, yi = points[i].y;
          const xj = points[j].x, yj = points[j].y;
          if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / ((yj - yi) || 0.00001) + xi)) inside = !inside;
        }
        return inside;
      };
      const keys = new Set<string>(lasso.additive ? Array.from(state.selectedNoteKeys ?? []) : []);
      state.project.notes.forEach((note, index) => {
        const y = HIT_LINE_Y - (note.time - state.currentTime) * PIXELS_PER_SECOND;
        const cx = PLAYFIELD_LEFT + note.lane * LANE_WIDTH + LANE_WIDTH / 2;
        if (inPolygon(cx, y)) keys.add(noteKeyAt(index, note));
      });
      if (keys.size > 0) {
        callbackRef.current.onSelectNotes?.(keys);
        try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
        return;
      }
      const ids = new Set<string>(lasso.additive ? Array.from(state.selectedElementIds ?? []) : []);
      for (const element of state.project.elements) {
        if (!element.visible || element.locked) continue;
        const resolved = resolveElementAt(element, state.currentTime);
        if (!resolved.visible) continue;
        if (inPolygon(resolved.x, resolved.y)) ids.add(element.id);
      }
      if (ids.size > 0 && callbackRef.current.onSelectElements) {
        callbackRef.current.onSelectElements(ids);
        callbackRef.current.onSelectNote(null);
      } else if (ids.size === 0 && !lasso.additive) {
        callbackRef.current.onSelectElement(null);
        callbackRef.current.onSelectNote(null);
      }
      try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
      return;
    }
    if (transformDragRef.current) {
      transformDragRef.current = null;
      try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
      return;
    }
    if (holdDragRef.current) {
      holdDragRef.current = null;
      try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
      return;
    }
    if (groupDragRef.current) {
      groupDragRef.current = null;
      try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
      return;
    }
    if (panDragRef.current) {
      panDragRef.current = null;
      setIsPanning(false);
      try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
      return;
    }
    if (dragRef.current) {
      dragRef.current = null;
      try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
    }
  };

  const handlePointerLeave = () => {
    hoverRef.current = null;
  };

  const handleContextMenu = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (allowViewControls) event.preventDefault();
    if (centerMode !== 'editor' || (tool !== 'select' && tool !== 'lasso')) return;
    event.preventDefault();
    const state = useStateRef.current;
    const point = toLogical(event);
    let hitKey: string | null = null;
    for (let i = state.project.notes.length - 1; i >= 0; i -= 1) {
      const note = state.project.notes[i];
      const y = HIT_LINE_Y - (note.time - state.currentTime) * PIXELS_PER_SECOND;
      const cx = PLAYFIELD_LEFT + note.lane * LANE_WIDTH + LANE_WIDTH / 2;
      if (Math.abs(point.x - cx) <= 34 && Math.abs(point.y - y) <= 38) {
        hitKey = noteKeyAt(i, note);
        break;
      }
    }
    if (hitKey) {
      const keys = state.selectedNoteKeys;
      if (!keys || !keys.has(hitKey)) callbackRef.current.onSelectNote(hitKey);
    } else {
      const sorted = [...state.project.elements].sort((a, b) => b.zIndex - a.zIndex);
      for (const element of sorted) {
        if (!element.visible || element.locked) continue;
        if (elementContainsPoint(element, point.x, point.y, state.currentTime)) {
          const ids = state.selectedElementIds;
          if (!ids || !ids.has(element.id)) callbackRef.current.onSelectElement(element.id, false);
          break;
        }
      }
    }
    setCanvasMenu({ x: event.clientX, y: event.clientY });
  };

  const handleDoubleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (centerMode !== 'editor') return;
    const state = useStateRef.current;
    if (state.tool !== 'select' && state.tool !== 'lasso') return;
    const point = toLogical(event);
    const projectState = state.project;
    const groups = projectState.scene?.groups ?? [];
    const sorted = [...projectState.elements].sort((a, b) => b.zIndex - a.zIndex);
    const hit = sorted.find((element) => {
      if (!element.visible || element.locked) return false;
      if (element.layerId) {
        const layer = projectState.scene?.layers.find((entry) => entry.id === element.layerId);
        if (layer?.locked || layer?.visible === false) return false;
      }
      let groupCursor = element.groupId ?? null;
      const groupGuard = new Set<string>();
      while (groupCursor && !groupGuard.has(groupCursor)) {
        groupGuard.add(groupCursor);
        const group = groups.find((entry) => entry.id === groupCursor);
        if (group?.locked) return false;
        groupCursor = group?.parentId ?? null;
      }
      return elementContainsPoint(element, point.x, point.y, state.currentTime);
    });
    if (!hit) return;
    const chain: string[] = [];
    let cursor = hit.groupId ?? null;
    const guard = new Set<string>();
    while (cursor && !guard.has(cursor)) {
      guard.add(cursor);
      if (cursor !== 'gameplay_root') {
        const group = groups.find((entry) => entry.id === cursor);
        if (!group?.system) chain.push(cursor);
      }
      cursor = groups.find((group) => group.id === cursor)?.parentId ?? null;
    }
    if (chain.length === 0) {
      callbackRef.current.onSelectElement(hit.id, false);
      return;
    }
    const entered = state.enteredGroupId;
    let nextEntered = chain[chain.length - 1];
    if (entered && chain.includes(entered)) {
      const idx = chain.indexOf(entered);
      nextEntered = idx > 0 ? chain[idx - 1] : chain[0];
    }
    setEnteredGroupId(nextEntered);
    callbackRef.current.onSelectElement(hit.id, false);
    callbackRef.current.onSelectNote(null);
  };

  const cursor = useMemo(() => {
    if (allowViewControls && tool === 'hand') return isPanning ? 'grabbing' : 'grab';
    if (allowViewControls && tool === 'zoom') return 'zoom-in';
    if (centerMode !== 'editor') return 'default';
    return tool === 'select' ? 'move' : 'crosshair';
  }, [allowViewControls, centerMode, isPanning, tool]);

  const previewTrack = tracks.find((item) => item.id === project.trackId);
  const previewDuration = Math.max(1, Number(project.durationSec) || previewTrack?.duration_sec || 180);
  const previewHits = Math.max(0, hitsRef.current);
  const previewMisses = Math.max(0, missesRef.current);
  const previewAccuracy = previewHits + previewMisses > 0 ? Math.round((previewHits / (previewHits + previewMisses)) * 1000) / 10 : 100;
  const previewStats: RuntimeStats = {
    pauses: 0,
    misses: previewMisses,
    hits: previewHits,
    combo: previewHits,
    life: Math.max(0, 100 - previewMisses * 6),
    accuracy: previewAccuracy,
    score: previewHits * 300,
    failStreak: 0,
    hitStreak: previewHits,
    elapsed: currentTime,
  };
  const previewHudRuntime = resolveHudState(project.scene, currentTime, project.events, project.bpm, previewStats);
  const previewHudState = {
    score: previewHits * 300,
    maxCombo: previewHits,
    combo: previewHits,
    kps: 0,
    mistakes: previewMisses,
    accuracy: previewAccuracy,
    progress: Math.min(100, Math.round((currentTime / previewDuration) * 100)),
    notesHit: previewHits,
    totalNotes: project.notes.length,
    life: Math.max(0, 100 - previewMisses * 6),
    timeRemaining: Math.max(0, previewDuration - currentTime),
    trackDuration: previewDuration,
    hits: { perfect: previewHits, great: 0, good: 0, meh: 0, bad: 0, veryBad: 0, miss: previewMisses },
  };
  const previewCover = project.coverUrl || previewTrack?.cover_url || (previewTrack ? trackCoverLocal(previewTrack.id) : '');
  const previewDisc = project.discUrl || previewTrack?.disc_url || (previewTrack ? trackDiscLocal(previewTrack.id) : previewCover);

  return (
    <div
      ref={viewportRef}
      className="relative flex h-full w-full items-center justify-center overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        width={STAGE_WIDTH}
        height={STAGE_HEIGHT}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onDoubleClick={handleDoubleClick}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onContextMenu={handleContextMenu}
        className="block shrink-0 rounded-xl border border-white/10 shadow-2xl"
        style={{
          width: STAGE_WIDTH,
          height: STAGE_HEIGHT,
          maxWidth: 'none',
          maxHeight: 'none',
          transform: `translate(${view.x}px, ${view.y}px) scale(${canvasScale})`,
          transformOrigin: 'center center',
          cursor,
          touchAction: 'none',
          background: '#03040a',
        }}
        aria-label="Lienzo del editor de niveles"
      />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <div
          className="relative shrink-0"
          style={{
            width: STAGE_WIDTH,
            height: STAGE_HEIGHT,
            transform: `translate(${view.x}px, ${view.y}px) scale(${canvasScale})`,
            transformOrigin: 'center center',
          }}
        >
          <GameplayHud
            gameState={previewHudState}
            trackName={previewTrack?.name || project.title || 'Nivel'}
            coverUrl={previewCover}
            discUrl={previewDisc}
            author={<span>{project.artist || previewTrack?.artist || 'CiszukoAntony'}</span>}
            uploader={<span>{project.audioUrl ? (project.artist || 'MuzicMania') : 'MuzicMania'}</span>}
            isPlaying={isPlaying}
            isPaused={!isPlaying}
            panels={project.scene?.hud?.panels}
            selectable={centerMode === 'editor'}
            selectedPanel={selectedHudPanel}
            onSelectPanel={onSelectHudPanel}
            hideMobile
            style={{
              transform: `translate(${previewHudRuntime.x}px, ${previewHudRuntime.y}px) rotate(${previewHudRuntime.rotation}deg) scale(${previewHudRuntime.scale})`,
              opacity: previewHudRuntime.visible ? previewHudRuntime.opacity : 0,
              filter: previewHudRuntime.filterCss || undefined,
              transformOrigin: 'center center',
            }}
          />
        </div>
      </div>
      {centerMode === 'editor' && enteredGroupId && (() => {
        const group = project.scene?.groups.find((entry) => entry.id === enteredGroupId);
        return (
          <div
            className="absolute left-2 top-2 z-30 flex items-center gap-1.5 rounded-xl border border-amber-300/40 bg-black/80 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-amber-200 shadow-lg backdrop-blur"
            onPointerDown={(event) => event.stopPropagation()}
          >
            <span>Grupo: {group?.name ?? 'Grupo'}</span>
            <button
              type="button"
              onClick={() => setEnteredGroupId(null)}
              className="rounded-lg border border-white/15 bg-white/5 px-1.5 py-0.5 text-[6px] uppercase text-white/80 hover:bg-white/15"
            >
              Salir
            </button>
          </div>
        );
      })()}
      {canvasMenu && (() => {
        const state = useStateRef.current;
        const selectedIds = new Set<string>(state.selectedElementIds ? Array.from(state.selectedElementIds) : []);
        if (state.selectedElementId) selectedIds.add(state.selectedElementId);
        const selectedEls = state.project.elements.filter((element) => selectedIds.has(element.id));
        const primary = selectedEls.find((element) => element.id === state.selectedElementId) ?? selectedEls[0] ?? null;
        const applyAll = (patch: Partial<EditorElement> | ((element: EditorElement) => Partial<EditorElement>)) => {
          selectedEls.forEach((element) => {
            const next = typeof patch === 'function' ? patch(element) : patch;
            callbackRef.current.onUpdateElement(element.id, next);
          });
        };
        const rotateBy = (delta: number) => {
          selectedEls.forEach((element) => {
            const resolved = resolveElementAt(element, state.currentTime);
            const box = elementWorldBounds(element, state.currentTime);
            const local = elementLocalBounds(element, resolved);
            const lcx = (local.minX + local.maxX) / 2;
            const lcy = (local.minY + local.maxY) / 2;
            const nextRot = box.rotation + delta;
            const rad = (nextRot * Math.PI) / 180;
            const cx = lcx * Math.cos(rad) - lcy * Math.sin(rad);
            const cy = lcx * Math.sin(rad) + lcy * Math.cos(rad);
            callbackRef.current.onUpdateElement(element.id, { rotation: round3(nextRot), x: round3(box.x - cx), y: round3(box.y - cy) });
          });
        };
        const align = (mode: 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom') => {
          selectedEls.forEach((element) => {
            const box = elementWorldBounds(element, state.currentTime);
            let dx = 0; let dy = 0;
            if (mode === 'left') dx = -(box.x - box.width / 2);
            if (mode === 'hcenter') dx = STAGE_WIDTH / 2 - box.x;
            if (mode === 'right') dx = STAGE_WIDTH - (box.x + box.width / 2);
            if (mode === 'top') dy = -(box.y - box.height / 2);
            if (mode === 'vcenter') dy = STAGE_HEIGHT / 2 - box.y;
            if (mode === 'bottom') dy = STAGE_HEIGHT - (box.y + box.height / 2);
            callbackRef.current.onUpdateElement(element.id, { x: round3(element.x + dx), y: round3(element.y + dy) });
          });
        };
        const moveOrder = (front: boolean) => {
          if (!primary) return;
          const zs = state.project.elements.map((element) => element.zIndex);
          callbackRef.current.onUpdateElement(primary.id, { zIndex: front ? Math.max(...zs, 0) + 10 : Math.min(...zs, 0) - 10 });
        };
        const itemClass = 'flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest text-white/75 hover:bg-white/10 hover:text-white disabled:opacity-35';
        return (
        <div
          className="fixed z-[120] max-h-[85vh] min-w-[210px] overflow-y-auto rounded-xl border border-white/15 bg-slate-950/95 p-1 text-white shadow-2xl backdrop-blur-xl custom-scrollbar"
          style={{ left: Math.min(canvasMenu.x, typeof window !== 'undefined' ? window.innerWidth - 235 : canvasMenu.x), top: Math.min(canvasMenu.y, typeof window !== 'undefined' ? window.innerHeight - 380 : canvasMenu.y) }}
          onPointerDown={(event) => event.stopPropagation()}
          onContextMenu={(event) => event.preventDefault()}
        >
          {selectedEls.length > 0 && (
            <>
              <p className="px-2 py-1 text-[6px] font-black uppercase tracking-widest text-white/35">Transformar {selectedEls.length > 1 ? `(${selectedEls.length})` : ''}</p>
              <div className="grid grid-cols-2 gap-1 px-1 pb-1">
                <button type="button" className={itemClass} onClick={() => { rotateBy(-90); setCanvasMenu(null); }}>⟲ Rotar −90°</button>
                <button type="button" className={itemClass} onClick={() => { rotateBy(90); setCanvasMenu(null); }}>⟳ Rotar +90°</button>
                <button type="button" className={itemClass} onClick={() => { rotateBy(-15); setCanvasMenu(null); }}>Rotar −15°</button>
                <button type="button" className={itemClass} onClick={() => { rotateBy(15); setCanvasMenu(null); }}>Rotar +15°</button>
              </div>
              <p className="px-2 py-1 text-[6px] font-black uppercase tracking-widest text-white/35">Alinear al lienzo</p>
              <div className="grid grid-cols-3 gap-1 px-1 pb-1">
                {([['left', 'Izq'], ['hcenter', 'Centro'], ['right', 'Der'], ['top', 'Arriba'], ['vcenter', 'Medio'], ['bottom', 'Abajo']] as const).map(([mode, label]) => (
                  <button key={mode} type="button" className={`${itemClass} !px-1 !text-[7px]`} onClick={() => { align(mode); setCanvasMenu(null); }}>{label}</button>
                ))}
              </div>
              <div className="my-1 h-px bg-white/10" />
              {primary && callbackRef.current.onDuplicateElement && (
                <button type="button" className={itemClass} onClick={() => { callbackRef.current.onDuplicateElement?.(primary.id); setCanvasMenu(null); }}>Duplicar elemento</button>
              )}
              {primary && (
                <>
                  <button type="button" className={itemClass} onClick={() => { moveOrder(true); setCanvasMenu(null); }}>Traer al frente</button>
                  <button type="button" className={itemClass} onClick={() => { moveOrder(false); setCanvasMenu(null); }}>Enviar al fondo</button>
                  <button type="button" className={itemClass} onClick={() => { callbackRef.current.onUpdateElement(primary.id, { locked: !primary.locked }); setCanvasMenu(null); }}>{primary.locked ? 'Desbloquear' : 'Bloquear'}</button>
                </>
              )}
              <div className="my-1 h-px bg-white/10" />
            </>
          )}
          <button type="button" onClick={() => { onCopySelection?.(); setCanvasMenu(null); }} disabled={!onCopySelection} className={itemClass}>
            Copiar selección
          </button>
          <button type="button" onClick={() => { onPasteSelection?.(); setCanvasMenu(null); }} disabled={!onPasteSelection || !hasItemClipboard} className={itemClass}>
            Pegar en tiempo actual
          </button>
          <button type="button" onClick={() => { onInvertSelection?.(); setCanvasMenu(null); }} disabled={!onInvertSelection} className={itemClass}>
            Invertir (espejo)
          </button>
          <button type="button" onClick={() => { onDeleteSelection?.(); setCanvasMenu(null); }} disabled={!onDeleteSelection} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest text-rose-300 disabled:opacity-35 hover:bg-rose-500/10">
            Eliminar selección
          </button>
        </div>
        );
      })()}
      {allowViewControls && (
        <div
          className="absolute right-2 top-2 z-20 flex items-center gap-1 rounded-xl border border-white/10 bg-black/75 p-1 text-[9px] font-black uppercase tracking-widest text-white/80 shadow-lg backdrop-blur"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            title="Alejar (rueda del ratón)"
            aria-label="Alejar lienzo"
            onClick={() => zoomAtCenter(1 / 1.25)}
            className="grid h-6 w-6 place-items-center rounded-lg border border-white/10 bg-white/5 leading-none hover:bg-white/15"
          >
            −
          </button>
          <button
            type="button"
            title="Restablecer zoom y posición"
            aria-label="Restablecer vista del lienzo"
            onClick={() => updateView({ zoom: 1, x: 0, y: 0 })}
            className="min-w-[46px] rounded-lg px-1.5 py-1 tabular-nums hover:bg-white/10"
          >
            {Math.round(view.zoom * 100)}%
          </button>
          <button
            type="button"
            title="Acercar (rueda del ratón)"
            aria-label="Acercar lienzo"
            onClick={() => zoomAtCenter(1.25)}
            className="grid h-6 w-6 place-items-center rounded-lg border border-white/10 bg-white/5 leading-none hover:bg-white/15"
          >
            +
          </button>
        </div>
      )}
    </div>
  );
}
