'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { TRACKS_DATA, type Track } from '@/data/tracks';
import { trackCover, createTrackAudio } from '@/utils/musicAssets';
import { useAppStore } from '@/store/useAppStore';
import type { ChartNote, EditorElement, EditorKeyframe, LevelEvent } from '@/types/level';
import {
  CHART_SLOT_COMPLEXITIES,
  COMPLEXITY_LIST,
  COMPLEXITY_PRESETS,
  ELEMENT_KIND_DEFS,
  EVENT_TYPE_MAP,
  buildChartData,
  buildDraftDetail,
  buildLevelPayload,
  complexityForDifficulty,
  createElement,
  createEmptyProject,
  createEvent,
  exportProjectFile,
  formatTimePrecise,
  generateSkeletonNotes,
  parseProjectFile,
  projectFromLevelDetail,
  projectPolicyScan,
  resolveElementAt,
  round3,
  snapTime,
  trackDurationOf,
  type CustomLevelDetail,
  type CustomLevelSummary,
  makeId,
  type EditorProjectState,
  type EditorSpecialSelection,
  type EditorChartVariant,
  type EditorRecording,
} from '@/lib/editor/editorModel';
import { policyCategoryLabel } from '@/lib/contentPolicy';
import { combineElementsBoolean, type VectorBooleanOp } from '@/lib/editor/vectorBoolean';
import { probeAudioMetadata } from '@/lib/audioMetadata';
import {
  DEFAULT_EDITOR_PREFS,
  editorKeyMap,
  keyLabel,
  loadEditorPrefs,
  matchesShortcut,
  resolveEditorKeys,
  saveEditorPrefs,
  shortcutLabel,
  type EditorLayoutTemplate,
  type EditorPrefs,
  type EditorShortcutId,
  type EditorSpectrumType,
  type EditorWindowId,
} from '@/lib/editor/editorPrefs';
import { uploadEditorImage } from '@/lib/editor/imageUpload';
import EditorCanvas, { DEFAULT_CANVAS_VIEW, type CanvasView, type EditorTool } from './EditorCanvas';
import EditorTimeline, { noteKey, type TimelineTab } from './EditorTimeline';
import { preloadEditorSpectrum } from './EditorSpectrogram';
import EditorPanel, { type RightPanelTab } from './EditorPanel';
import { editorTheme } from './editorTheme';
import AlbumPanel from '../AlbumPanel';
import type { CommunityAlbumSummary } from '@/lib/communityTypes';
import { EditorIcon, DIFFICULTY_META, type EditorIconName } from './EditorIcons';
import { getArrowSkin } from '@/lib/arrowSkins';
import { detectLevelDifficulty, validateComplexityStructure } from '@/lib/levels/difficultyDetection';
import { COMPLEXITY_SPEEDS, clampChartSpeed, clampTrackSpeed } from '@/lib/levels/speed';
import { ConfirmModal, EditorModal, NumberInput, SectionTitle, SelectMenu, type SelectOption } from './EditorUi';
import { ProjectsModal, SkinPickerModal, SongLibraryModal } from './EditorModals';
import { announceClaimRewards } from '@/lib/economy/claimRewards';
interface PublishReward { beatz?: number; xp?: number; title?: string; level_id?: string; already?: boolean }
import ImageDesignerModal, { type DesignerAssetKind } from './ImageDesignerModal';
import EditorConfigModal from './EditorConfigModal';
import {
  FloatingWindow,
  clampRect,
  dockZoneForRect,
  dockZoneTargetRect,
  layoutDockedRects,
  layoutWindowRects,
  type WindowDockZone,
  type WindowRect,
  type WindowRects,
} from './EditorWindows';

declare global {
  interface Window {
    __muzicEditorHasUnsaved?: () => boolean;
  }
}

interface LevelEditorProps {
  /** Oculta el editor mientras corre el playtest: pausa audio y atajos sin desmontar el estado. */
  suspended?: boolean;
  userId: string | null;
  canOfficial: boolean;
  initialProject: EditorProjectState;
  ownedLevels: CustomLevelSummary[];
  albums: CommunityAlbumSummary[];
  onRefreshAlbums: () => Promise<void> | void;
  onClose: () => void;
  onLoadProject: (id: string) => Promise<CustomLevelDetail>;
  onReloadProjects: () => Promise<void> | void;
  onSaved: () => Promise<void> | void;
  onPlaytest: (draft: CustomLevelDetail) => void;
  /** Avisa cuando el editor reproduce audio del nivel para pausar/reanudar el BGM del menú. */
  onPreviewPlaybackChange?: (playing: boolean) => void;
}

interface HistoryState {
  past: EditorProjectState[];
  present: EditorProjectState;
  future: EditorProjectState[];
}

type EditorMode = 'preview' | 'editor' | 'record';

function fingerprint(project: EditorProjectState): string {
  return JSON.stringify({
    id: project.id,
    title: project.title,
    description: project.description,
    trackId: project.trackId,
    difficulty: project.difficulty,
    difficultyRating: project.difficultyRating,
    bpm: project.bpm,
    chartOffset: project.chartOffset,
    complexity: project.complexity,
    variants: project.variants,
    chartSpeed: project.chartSpeed,
    trackSpeed: project.trackSpeed,
    speedKeyframes: project.speedKeyframes,
    tags: project.tags,
    official: project.official,
    officialSlot: project.officialSlot,
    artist: project.artist,
    artistUserId: project.artistUserId,
    albumId: project.albumId,
    unlockByOrder: project.unlockByOrder,
    unlockRequirements: project.unlockRequirements,
    unlockByInstruction: project.unlockByInstruction,
    audioUrl: project.audioUrl,
    coverUrl: project.coverUrl,
    discUrl: project.discUrl,
    backgroundUrl: project.backgroundUrl,
    endDelaySec: project.endDelaySec,
    sourceUrl: project.sourceUrl,
    license: project.license,
    licenseUrl: project.licenseUrl,
    durationSec: project.durationSec,
    notes: project.notes,
    events: project.events,
    elements: project.elements,
    scene: project.scene,
    recordings: project.recordings,
  });
}

const TOOL_SHORTCUTS: Array<{ tool: EditorTool; glyph: string; icon?: EditorIconName; label: string; short: string; hint: string; group: 'transform' | 'arrow' | 'element' }> = [
  { tool: 'select', glyph: '⌖', label: 'Seleccionar / Mover', short: 'Seleccionar', hint: 'V', group: 'transform' },
  { tool: 'lasso', glyph: '⌁', icon: 'cursor', label: 'Selección por lazo', short: 'Lazo', hint: '', group: 'transform' },
  { tool: 'zoom', glyph: '⌕', icon: 'zoom', label: 'Lupa (zoom)', short: 'Lupa', hint: 'Z', group: 'transform' },
  { tool: 'hand', glyph: '✥', icon: 'hand', label: 'Mano (arrastrar lienzo)', short: 'Mano', hint: 'H', group: 'transform' },
  { tool: 'tap', glyph: '↗', label: 'Pincel TAP', short: 'TAP', hint: '1', group: 'arrow' },
  { tool: 'hold', glyph: '⇢', label: 'Pincel HOLD', short: 'HOLD', hint: '2', group: 'arrow' },
  { tool: 'mine', glyph: '✕', label: 'Pincel MINE', short: 'MINE', hint: '3', group: 'arrow' },
  { tool: 'shape', glyph: '⬟', icon: 'shapes', label: 'Figuras', short: 'Figuras', hint: '', group: 'element' },
  { tool: 'pen', glyph: '✎', icon: 'pen', label: 'Pluma vectorial', short: 'Pluma', hint: '', group: 'element' },
  { tool: 'brush', glyph: '🖌', icon: 'edit', label: 'Pincel / dibujo libre', short: 'Pincel', hint: '', group: 'element' },
  { tool: 'eraser', glyph: '⌫', icon: 'trash', label: 'Borrador', short: 'Borrador', hint: '', group: 'element' },
  { tool: 'wand', glyph: '✦', icon: 'wand', label: 'Varita mágica', short: 'Varita', hint: '', group: 'element' },
  { tool: 'fill', glyph: '◐', icon: 'palette', label: 'Relleno automático', short: 'Relleno', hint: '', group: 'element' },
  ...ELEMENT_KIND_DEFS.filter((def) => ['text', 'title', 'image'].includes(def.kind)).map((def) => ({
    tool: def.kind as EditorTool,
    glyph: def.glyph,
    label: def.label,
    short: def.label.split(' ')[0],
    hint: '',
    group: 'element' as const,
  })),
];

async function getToken() {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function authedFetch(input: string, init: RequestInit = {}) {
  const token = await getToken();
  let elevation = '';
  try {
    elevation = typeof window !== 'undefined' ? window.sessionStorage.getItem('ciszu-staff-elevation:muzicmania') ?? '' : '';
  } catch { /* storage no disponible */ }
  return fetch(input, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(elevation ? { 'x-staff-elevation': elevation } : {}),
    },
  });
}

async function readError(response: Response) {
  try {
    const data = (await response.json()) as { error?: string; issue?: string; message?: string; detail?: string };
    if (data.message && data.message !== data.error) return data.message;
    if (data.issue) return data.issue;
    if (data.error) {
      const map: Record<string, string> = {
        unauthorized: 'Inicia sesión para continuar.',
        invalid_body: 'Los datos del proyecto no son válidos.',
        invalid_chart: 'El chart tiene un formato inválido.',
        upload_failed: data.detail ? `No se pudo subir el archivo: ${data.detail.slice(0, 140)}` : 'No se pudo subir el archivo al almacenamiento.',
        invalid_file_type: 'Tipo de archivo no permitido.',
        invalid_audio_file: 'El archivo no parece un audio válido.',
        file_too_large: 'El archivo supera el tamaño máximo permitido.',
        storage_unavailable: 'El almacenamiento de archivos no está disponible.',
      };
      return map[data.error] ?? data.error;
    }
    return 'Error del servidor';
  } catch {
    if (response.status === 413) return 'El archivo es demasiado grande para el servidor.';
    return 'Error del servidor';
  }
}

function downloadText(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function slugifyFile(value: string) {
  return value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'melodevyl';
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function probeAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(0);
      return;
    }
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    let done = false;
    const finish = (seconds: number) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      try { audio.pause(); audio.src = ''; } catch { /* noop */ }
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(seconds) && seconds > 0 ? seconds : 0);
    };
    const timer = window.setTimeout(() => finish(0), 6000);
    audio.preload = 'metadata';
    audio.addEventListener('loadedmetadata', () => finish(audio.duration));
    audio.addEventListener('error', () => finish(0));
    audio.src = url;
  });
}

export default function LevelEditor({
  suspended = false,
  userId,
  canOfficial,
  initialProject,
  ownedLevels,
  albums,
  onRefreshAlbums,
  onClose,
  onLoadProject,
  onReloadProjects,
  onSaved,
  onPlaytest,
  onPreviewPlaybackChange,
}: LevelEditorProps) {
  const { toast } = useToast();
  const darkMode = useAppStore((state: { darkMode: boolean }) => state.darkMode);
  const theme = useMemo(() => editorTheme(darkMode), [darkMode]);

  const [history, setHistory] = useState<HistoryState>(() => ({ past: [], present: initialProject, future: [] }));
  const project = history.present;
  const projectRef = useRef(project);
  projectRef.current = project;
  const [savedFingerprint, setSavedFingerprint] = useState(() => fingerprint(initialProject));
  const lastCoalesceRef = useRef<{ key: string; at: number } | null>(null);
  const dirty = useMemo(() => fingerprint(project) !== savedFingerprint, [project, savedFingerprint]);

  // Preferencias del editor
  const [prefs, setPrefs] = useState<EditorPrefs>(() => ({ ...DEFAULT_EDITOR_PREFS, altKeys: [...DEFAULT_EDITOR_PREFS.altKeys] as EditorPrefs['altKeys'], windowsVisible: { ...DEFAULT_EDITOR_PREFS.windowsVisible }, shortcuts: { ...DEFAULT_EDITOR_PREFS.shortcuts } }));
  const prefsLoadedRef = useRef(false);
  useEffect(() => {
    if (prefsLoadedRef.current) return;
    prefsLoadedRef.current = true;
    setPrefs(loadEditorPrefs());
  }, []);
  const setEditorPrefs = useCallback((next: EditorPrefs) => {
    setPrefs(next);
    try { saveEditorPrefs(next); } catch { /* noop */ }
  }, []);
  const patchPrefs = useCallback((patch: Partial<EditorPrefs>) => {
    setPrefs((prev) => {
      const next: EditorPrefs = { ...prev, ...patch };
      try { saveEditorPrefs(next); } catch { /* noop */ }
      return next;
    });
  }, []);

  const [editorMode, setEditorMode] = useState<EditorMode>('editor');
  const [tool, setTool] = useState<EditorTool>('select');
  const [canvasView, setCanvasView] = useState<CanvasView>(() => ({ ...DEFAULT_CANVAS_VIEW }));
  const [timelineTab, setTimelineTab] = useState<TimelineTab>('arrows');
  const [panelTab, setPanelTab] = useState<RightPanelTab>('inspector');
  const [pxPerSecond, setPxPerSecond] = useState(64);
  const [currentTime, setCurrentTime] = useState(0);
  const currentTimeRef = useRef(0);
  currentTimeRef.current = currentTime;
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackKey, setPlaybackKey] = useState(0);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [selectedElementIds, setSelectedElementIds] = useState<Set<string>>(() => new Set());
  const [selectedSpecial, setSelectedSpecial] = useState<EditorSpecialSelection | null>(null);
  const [activeLayerId, setActiveLayerId] = useState<string | null>(null);
  const [shapeDefaults, setShapeDefaults] = useState<{ type: EditorElement['kind']; sides: number; color: string; strokeWidth: number; opacity: number; fillEnabled: boolean; strokeEnabled: boolean }>({ type: 'shape', sides: 5, color: '#f472b6', strokeWidth: 3, opacity: 1, fillEnabled: true, strokeEnabled: false });
  const [wandTolerance, setWandTolerance] = useState(12);
  const [fillTolerance, setFillTolerance] = useState(15);
  const [eraseRadius, setEraseRadius] = useState(22);
  const [brushPreset, setBrushPreset] = useState<'fine' | 'medium' | 'thick' | 'neon'>('medium');
  const strokeElementRef = useRef<string | null>(null);
  const [selectedNoteKey, setSelectedNoteKey] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedKeyframeIndex, setSelectedKeyframeIndex] = useState<number | null>(null);
  const [selectedNoteKeys, setSelectedNoteKeys] = useState<Set<string>>(() => new Set());
  const [selectedEventIds, setSelectedEventIds] = useState<Set<string>>(() => new Set());
  const [selectedKeyframeIndices, setSelectedKeyframeIndices] = useState<Set<number>>(() => new Set());
  const [itemClipboard, setItemClipboard] = useState<{ anchor: number; notes: ChartNote[]; events: LevelEvent[]; keyframes: EditorKeyframe[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const busyRef = useRef<string | null>(null);
  const [saveMenuOpen, setSaveMenuOpen] = useState(false);
  const [albumsOpen, setAlbumsOpen] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [songLibraryOpen, setSongLibraryOpen] = useState(false);
  const [skinPickerOpen, setSkinPickerOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [skeletonModalOpen, setSkeletonModalOpen] = useState(false);
  const [skeletonComplexity, setSkeletonComplexity] = useState<EditorProjectState['complexity']>(initialProject.complexity);
  const [chartSlotClipboard, setChartSlotClipboard] = useState<EditorChartVariant | null>(null);
  const [resetSlotOpen, setResetSlotOpen] = useState(false);
  const [designer, setDesigner] = useState<{ open: boolean; kind: DesignerAssetKind }>({ open: false, kind: 'disc' });
  const [unsavedOpen, setUnsavedOpen] = useState(false);
  const pendingActionRef = useRef<(() => void) | null>(null);
  const [autosaveBlocked, setAutosaveBlocked] = useState<string | null>(null);
  const lastAutosaveFailRef = useRef<string>('');

  // Grabación (modo aparte)
  const [isRecording, setIsRecording] = useState(false);
  const [recordPaused, setRecordPaused] = useState(false);
  const [recordedNotes, setRecordedNotes] = useState<ChartNote[]>([]);
  const recordedNotesRef = useRef<ChartNote[]>([]);
  const recordingStartRef = useRef(0);
  const [recordFrom, setRecordFrom] = useState(0);
  const [recordTo, setRecordTo] = useState(0);
  const [selectedTakeId, setSelectedTakeId] = useState<string | null>(null);
  const [livePresses, setLivePresses] = useState<Array<{ id: number; lane: number; at: number }>>([]);
  const pressIdRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playOriginRef = useRef({ perf: 0, game: 0 });

  // Ventanas flotantes
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const [workspaceSize, setWorkspaceSize] = useState({ width: 1180, height: 620 });
  const [windowRects, setWindowRects] = useState<WindowRects>(() => layoutWindowRects(1180, 620, 'completo'));
  const [floatingWindows, setFloatingWindows] = useState<Partial<Record<EditorWindowId, boolean>>>({});
  const [windowRoles, setWindowRoles] = useState<Record<EditorWindowId, EditorWindowId>>({ preview: 'preview', timeline: 'timeline', inspector: 'inspector', tools: 'tools' });
  const [draggingWindowId, setDraggingWindowId] = useState<EditorWindowId | null>(null);
  const layoutDirtyRef = useRef(false);
  const rectsInitializedRef = useRef(false);

  const duration = useMemo(
    () => Number(project.durationSec) > 0 ? Number(project.durationSec) : trackDurationOf(project.trackId, TRACKS_DATA),
    [project.trackId, project.durationSec],
  );
  const durationRef = useRef(duration);
  durationRef.current = duration;
  const track = useMemo(() => TRACKS_DATA.find((item) => item.id === project.trackId), [project.trackId]);
  const policy = useMemo(() => projectPolicyScan(project), [project]);
  const preset = COMPLEXITY_PRESETS[project.complexity] ?? COMPLEXITY_PRESETS.normal;
  useEffect(() => {
    preloadEditorSpectrum(project.audioUrl, project.trackId);
  }, [project.audioUrl, project.trackId]);

  const editorKeys = useMemo(() => resolveEditorKeys(prefs), [prefs]);
  const keyMap = useMemo(() => editorKeyMap(prefs), [prefs]);
  const selectedElement = useMemo(
    () => project.elements.find((element) => element.id === selectedElementId) ?? null,
    [project.elements, selectedElementId],
  );
  const selectedElements = useMemo(
    () => project.elements.filter((element) => selectedElementIds.has(element.id)),
    [project.elements, selectedElementIds],
  );
  const selectedEvent = useMemo(
    () => project.events.find((event) => event.id === selectedEventId) ?? null,
    [project.events, selectedEventId],
  );
  const selectedNote = useMemo(() => {
    if (!selectedNoteKey) return null;
    const index = project.notes.findIndex((note) => noteKey(note) === selectedNoteKey);
    return index >= 0 ? { note: project.notes[index], index } : null;
  }, [project.notes, selectedNoteKey]);

  // ── Audio del editor (mismo fallback CDN → local que el juego) ─────────────
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const audioUrl = project.audioUrl.trim() || undefined;
    const { audio } = createTrackAudio(project.trackId, { preload: 'auto', ...(audioUrl ? { audioUrl } : {}) });
    audio.volume = Math.max(0, Math.min(1, (useAppStore.getState().musicVol ?? 100) / 100 * 0.85));
    audioRef.current = audio;
    return () => {
      audio.pause();
      audio.src = '';
      if (audioRef.current === audio) audioRef.current = null;
    };
  }, [project.trackId, project.audioUrl]);

  const pausePlayback = useCallback(() => {
    setIsPlaying(false);
    try { audioRef.current?.pause(); } catch { /* noop */ }
    onPreviewPlaybackChange?.(false);
  }, [onPreviewPlaybackChange]);

  const finishPlayback = useCallback(() => {
    setIsPlaying(false);
    try { audioRef.current?.pause(); } catch { /* noop */ }
    onPreviewPlaybackChange?.(false);
    setCurrentTime(durationRef.current);
  }, [onPreviewPlaybackChange]);

  useEffect(() => () => { onPreviewPlaybackChange?.(false); }, [onPreviewPlaybackChange]);

  useEffect(() => {
    if (!suspended) return;
    pausePlayback();
  }, [pausePlayback, suspended]);

  const togglePlayback = useCallback(() => {
    if (suspended) return;
    if (isPlaying) {
      pausePlayback();
      return;
    }
    let start = currentTimeRef.current;
    if (start >= durationRef.current - 0.05) start = 0;
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.currentTime = Math.max(0, Math.min(durationRef.current, start));
        audio.volume = Math.max(0, Math.min(1, (useAppStore.getState().musicVol ?? 100) / 100 * 0.85));
        void audio.play().catch(() => undefined);
      } catch {
        /* el reloj interno sigue funcionando */
      }
    }
    onPreviewPlaybackChange?.(true);
    playOriginRef.current = { perf: performance.now(), game: start };
    setCurrentTime(start);
    setPlaybackKey((value) => value + 1);
    setIsPlaying(true);
  }, [isPlaying, pausePlayback, onPreviewPlaybackChange, suspended]);

  const startPlaybackAt = useCallback((fromTime: number) => {
    if (suspended) return;
    const start = Math.max(0, Math.min(Math.max(0, durationRef.current - 0.05), fromTime));
    const audio = audioRef.current;
    if (audio) {
      try {
        audio.currentTime = Math.max(0, Math.min(durationRef.current, start));
        audio.volume = Math.max(0, Math.min(1, (useAppStore.getState().musicVol ?? 100) / 100 * 0.85));
        void audio.play().catch(() => undefined);
      } catch {
        /* el reloj interno sigue funcionando */
      }
    }
    onPreviewPlaybackChange?.(true);
    playOriginRef.current = { perf: performance.now(), game: start };
    currentTimeRef.current = start;
    setCurrentTime(start);
    setPlaybackKey((value) => value + 1);
    setIsPlaying(true);
  }, [onPreviewPlaybackChange, suspended]);

  useEffect(() => {
    if (!isPlaying || suspended) return;
    let raf = 0;
    const tick = () => {
      const audio = audioRef.current;
      let time: number;
      if (audio && !audio.paused && audio.readyState >= 2 && audio.currentTime > 0.001) {
        time = audio.currentTime;
      } else {
        time = playOriginRef.current.game + (performance.now() - playOriginRef.current.perf) / 1000;
      }
      if (time >= durationRef.current - 0.02) {
        finishPlayback();
        return;
      }
      setCurrentTime(Math.max(0, time));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [finishPlayback, isPlaying, suspended]);

  const seekTo = useCallback((time: number) => {
    const clamped = Math.max(0, Math.min(Math.max(0, durationRef.current - 0.01), time));
    if (isPlaying) pausePlayback();
    if (audioRef.current) {
      try { audioRef.current.currentTime = clamped; } catch { /* noop */ }
    }
    setCurrentTime(clamped);
  }, [isPlaying, pausePlayback]);

  const applyChange = useCallback((
    updater: Partial<EditorProjectState> | ((current: EditorProjectState) => EditorProjectState),
    opts: { coalesceKey?: string; history?: boolean } = {},
  ) => {
    setHistory((prev) => {
      const candidate = typeof updater === 'function' ? updater(prev.present) : { ...prev.present, ...updater };
      if (candidate === prev.present) return prev;
      if (opts.history === false) return { ...prev, present: candidate };
      const now = Date.now();
      const coalesce = Boolean(
        opts.coalesceKey
        && lastCoalesceRef.current
        && lastCoalesceRef.current.key === opts.coalesceKey
        && now - lastCoalesceRef.current.at < 900,
      );
      if (coalesce) {
        lastCoalesceRef.current = { key: opts.coalesceKey!, at: now };
        return { ...prev, past: prev.past, present: candidate, future: [] };
      }
      lastCoalesceRef.current = opts.coalesceKey ? { key: opts.coalesceKey, at: now } : null;
      return { past: [...prev.past.slice(-79), prev.present], present: candidate, future: [] };
    });
  }, []);

  // ── Modo grabación (record) ───────────────────────────────────────────────
  const activeRecordTime = useCallback(() => {
    const audio = audioRef.current;
    if (audio && !audio.paused && audio.readyState >= 2 && audio.currentTime > 0.001) return audio.currentTime;
    return currentTimeRef.current;
  }, []);

  // Grabación de holds: al mantener una tecla 0.5 s o más se registra HOLD
  // desde la pulsación hasta el soltado; si se suelta antes, queda como TAP.
  const recordHeldRef = useRef<Map<number, number>>(new Map());
  const appendRecordedNote = useCallback((note: ChartNote) => {
    const next = [...recordedNotesRef.current, note].sort((a, b) => a.time - b.time || a.lane - b.lane);
    recordedNotesRef.current = next;
    setRecordedNotes(next);
  }, []);
  const releaseRecordedLane = useCallback((lane: number, endTime: number) => {
    const startTime = recordHeldRef.current.get(lane);
    if (startTime === undefined) return false;
    recordHeldRef.current.delete(lane);
    const end = Math.max(startTime, endTime);
    const duration = end - startTime;
    const note: ChartNote = duration >= 0.5
      ? { time: round3(startTime), lane, type: 'hold', endTime: round3(end) }
      : { time: round3(startTime), lane, type: 'tap' };
    appendRecordedNote(note);
    return true;
  }, [appendRecordedNote]);
  const flushRecordedHolds = useCallback((endTime?: number) => {
    if (recordHeldRef.current.size === 0) return;
    const at = endTime ?? Math.max(0, activeRecordTime());
    for (const lane of Array.from(recordHeldRef.current.keys())) {
      releaseRecordedLane(lane, at);
    }
  }, [activeRecordTime, releaseRecordedLane]);

  const startRecording = useCallback(() => {
    const from = Math.max(0, Math.min(Math.max(0, durationRef.current - 0.2), Number(recordFrom) || 0));
    recordingStartRef.current = from;
    recordedNotesRef.current = [];
    recordHeldRef.current.clear();
    setRecordedNotes([]);
    setLivePresses([]);
    setSelectedTakeId(null);
    setEditorMode('record');
    if (audioRef.current) {
      try { audioRef.current.currentTime = from; } catch { /* noop */ }
    }
    currentTimeRef.current = from;
    setCurrentTime(from);
    startPlaybackAt(from);
    setIsRecording(true);
    setRecordPaused(false);
    toast('Grabación iniciada: pulsa las flechas al ritmo del audio. Mantén 0.5 s para HOLD.', 'success');
  }, [recordFrom, startPlaybackAt, toast]);

  const pauseRecording = useCallback(() => {
    pausePlayback();
    setRecordPaused(true);
  }, [pausePlayback]);

  const resumeRecording = useCallback(() => {
    startPlaybackAt(currentTimeRef.current);
    setRecordPaused(false);
  }, [startPlaybackAt]);

  const stopRecording = useCallback((discard = false) => {
    const endLimit = Number(recordTo) > 0 ? Math.min(Number(recordTo), durationRef.current) : durationRef.current;
    const end = Math.max(recordingStartRef.current, Math.min(endLimit, currentTimeRef.current));
    if (!discard) flushRecordedHolds(end);
    else recordHeldRef.current.clear();
    const notes = recordedNotesRef.current
      .filter((note) => note.time >= recordingStartRef.current - 0.03 && note.time <= end + 0.15)
      .map((note) => ({ ...note, time: round3(Math.max(0, Math.min(durationRef.current, note.time))) }));
    pausePlayback();
    setIsRecording(false);
    setRecordPaused(false);
    setLivePresses([]);
    if (discard) {
      recordedNotesRef.current = [];
      setRecordedNotes([]);
      toast('Toma descartada.', 'info');
      return;
    }
    if (notes.length === 0) {
      recordedNotesRef.current = [];
      setRecordedNotes([]);
      toast('No se grabó ninguna flecha en esta toma.', 'error');
      return;
    }
    const take: EditorRecording = {
      id: makeId('rec'),
      label: `Toma ${projectRef.current.recordings.length + 1} · ${formatTimePrecise(recordingStartRef.current)}–${formatTimePrecise(end)}`,
      start: round3(recordingStartRef.current),
      end: round3(end),
      createdAt: new Date().toISOString(),
      notes,
    };
    applyChange((state) => ({ ...state, recordings: [...state.recordings, take] }));
    setRecordedNotes(notes);
    recordedNotesRef.current = notes;
    setSelectedTakeId(take.id);
    toast(`Toma guardada con ${notes.length} flechas. Puedes aplicarla ahora o reutilizarla después.`, 'success');
  }, [applyChange, flushRecordedHolds, pausePlayback, recordTo, toast]);

  const applyTakeToChart = useCallback((take: EditorRecording) => {
    applyChange((state) => {
      const outside = state.notes.filter((note) => {
        if (take.end > take.start) return note.time < take.start - 0.001 || note.time > take.end + 0.001;
        return note.time < take.start - 0.001;
      });
      const merged = [...outside, ...take.notes.map((note) => ({ ...note }))].sort((a, b) => a.time - b.time || a.lane - b.lane);
      return { ...state, notes: merged };
    });
    setSelectedNoteKey(null);
    toast(`Toma aplicada: ${take.notes.length} flechas en ${formatTimePrecise(take.start)}–${formatTimePrecise(take.end)}.`, 'success');
  }, [applyChange, toast]);

  const deleteTake = useCallback((takeId: string) => {
    applyChange((state) => ({ ...state, recordings: state.recordings.filter((take) => take.id !== takeId) }));
    setSelectedTakeId((current) => (current === takeId ? null : current));
    toast('Toma eliminada del proyecto.', 'info');
  }, [applyChange, toast]);

  // Captura de flechas durante la grabación (timestamps exactos del audio).
  // Keydown inicia un posible hold; keyup decide TAP (<0.5 s) o HOLD (>=0.5 s).
  useEffect(() => {
    if (suspended || editorMode !== 'record' || !isRecording || recordPaused) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || isTypingTarget(event.target)) return;
      const lane = keyMap[event.code];
      if (lane === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      if (recordHeldRef.current.has(lane)) return;
      const at = Math.max(0, activeRecordTime());
      recordHeldRef.current.set(lane, at);
      pressIdRef.current += 1;
      const feedback = { id: pressIdRef.current, lane, at: performance.now() };
      setLivePresses((current) => [...current.filter((press) => performance.now() - press.at < 500).slice(-15), feedback]);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      const lane = keyMap[event.code];
      if (lane === undefined) return;
      if (!recordHeldRef.current.has(lane)) return;
      event.preventDefault();
      event.stopPropagation();
      releaseRecordedLane(lane, Math.max(0, activeRecordTime()));
    };
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      flushRecordedHolds();
    };
  }, [activeRecordTime, editorMode, flushRecordedHolds, isRecording, keyMap, recordPaused, releaseRecordedLane, suspended]);

  // Auto-detener al alcanzar el final de la sección configurada.
  useEffect(() => {
    if (!isRecording || recordPaused) return;
    const limit = Number(recordTo) > 0 ? Number(recordTo) : durationRef.current;
    if (currentTime >= limit - 0.03) stopRecording(false);
  }, [currentTime, isRecording, recordPaused, recordTo, stopRecording]);

  // ── Historial / undo-redo ──────────────────────────────────────────────────
  const beginGesture = useCallback(() => {
    lastCoalesceRef.current = null;
    setHistory((prev) => ({
      past: [...prev.past.slice(-79), prev.present],
      present: prev.present,
      future: [],
    }));
  }, []);

  const undo = useCallback(() => {
    lastCoalesceRef.current = null;
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return { past: prev.past.slice(0, -1), present: previous, future: [prev.present, ...prev.future].slice(0, 80) };
    });
  }, []);

  const redo = useCallback(() => {
    lastCoalesceRef.current = null;
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const [next, ...rest] = prev.future;
      return { past: [...prev.past.slice(-79), prev.present], present: next, future: rest };
    });
  }, []);

  const resetProject = useCallback((next: EditorProjectState) => {
    pausePlayback();
    setHistory({ past: [], present: next, future: [] });
    setSavedFingerprint(fingerprint(next));
    lastCoalesceRef.current = null;
    setSelectedElementId(null);
    setSelectedElementIds(new Set());
    setSelectedSpecial(null);
    setActiveLayerId(null);
    setSelectedNoteKey(null);
    setSelectedEventId(null);
    setSelectedKeyframeIndex(null);
    setCurrentTime(0);
    currentTimeRef.current = 0;
    setPlaybackKey((value) => value + 1);
    setEditorMode('editor');
    setTimelineTab('arrows');
    setPanelTab('inspector');
    setTool('select');
    setSaveMenuOpen(false);
    setIsRecording(false);
    setRecordPaused(false);
    setRecordedNotes([]);
    recordedNotesRef.current = [];
    setSelectedTakeId(null);
    setLivePresses([]);
    setAutosaveBlocked(null);
    lastAutosaveFailRef.current = '';
    setSkeletonModalOpen(false);
    pendingActionRef.current = null;
    setUnsavedOpen(false);
    if (audioRef.current) {
      try { audioRef.current.pause(); audioRef.current.currentTime = 0; } catch { /* noop */ }
    }
  }, [pausePlayback]);

  // ── Selecciones ────────────────────────────────────────────────────────────
  const selectElement = useCallback((id: string | null, additive = false) => {
    setSelectedElementId(id);
    setSelectedElementIds((prev) => {
      if (!id) return new Set();
      if (!additive) return new Set([id]);
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
    setSelectedSpecial(null);
    setSelectedNoteKey(null);
    setSelectedNoteKeys(new Set());
    setSelectedEventId(null);
    setSelectedEventIds(new Set());
    setSelectedKeyframeIndex(null);
    setSelectedKeyframeIndices(new Set());
    if (id) {
      const element = projectRef.current.elements.find((entry) => entry.id === id);
      if (element) {
        const layerId = element.layerId || (element.system === 'hud' ? 'layer_hud' : null);
        if (layerId) setActiveLayerId(layerId);
      }
      setPanelTab('inspector');
    }
  }, []);

  const selectSpecial = useCallback((selection: EditorSpecialSelection | null) => {
    setSelectedSpecial(selection);
    setSelectedElementId(null);
    setSelectedElementIds(new Set());
    setSelectedNoteKey(null);
    setSelectedNoteKeys(new Set());
    setSelectedEventId(null);
    setSelectedEventIds(new Set());
    setSelectedKeyframeIndex(null);
    setSelectedKeyframeIndices(new Set());
    if (!selection) return;
    if (selection.kind === 'column') setActiveLayerId('layer_chart');
    else if (selection.kind === 'hudPanel') setActiveLayerId('layer_hud');
    else if (selection.kind === 'layer') setActiveLayerId(selection.id);
    else if (selection.kind === 'group') {
      const group = projectRef.current.scene.groups.find((entry) => entry.id === selection.id);
      if (group?.layerId) setActiveLayerId(group.layerId);
    }
  }, []);

  const selectElements = useCallback((ids: Set<string>) => {
    const clean = new Set(Array.from(ids).filter(Boolean));
    setSelectedSpecial(null);
    setSelectedElementIds(clean);
    const first = Array.from(clean)[0] ?? null;
    setSelectedElementId(first);
    setSelectedNoteKey(null);
    setSelectedNoteKeys(new Set());
    setSelectedEventId(null);
    setSelectedEventIds(new Set());
    setSelectedKeyframeIndex(null);
    setSelectedKeyframeIndices(new Set());
    if (first) setPanelTab('inspector');
  }, []);

  const selectNote = useCallback((key: string | null, additive = false) => {
    if (!key) {
      setSelectedNoteKey(null);
      setSelectedNoteKeys(new Set());
      return;
    }
    setSelectedElementId(null);
    setSelectedElementIds(new Set());
    setSelectedSpecial(null);
    setSelectedEventId(null);
    setSelectedEventIds(new Set());
    setSelectedKeyframeIndex(null);
    setSelectedKeyframeIndices(new Set());
    setSelectedNoteKey(key);
    setSelectedNoteKeys((prev) => {
      if (!additive) return new Set([key]);
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      setSelectedNoteKey(next.size ? Array.from(next)[next.size - 1] : null);
      return next;
    });
    setPanelTab('inspector');
  }, []);

  const selectNotes = useCallback((keys: Set<string>) => {
    setSelectedNoteKeys(keys);
    const first = Array.from(keys)[0] ?? null;
    setSelectedNoteKey(first);
    if (first) {
      setSelectedElementId(null);
      setSelectedElementIds(new Set());
      setSelectedEventId(null);
      setSelectedEventIds(new Set());
      setSelectedKeyframeIndex(null);
      setSelectedKeyframeIndices(new Set());
      setPanelTab('inspector');
    }
  }, []);

  const selectEvent = useCallback((id: string | null, additive = false) => {
    if (!id) {
      setSelectedEventId(null);
      setSelectedEventIds(new Set());
      return;
    }
    setSelectedElementId(null);
    setSelectedElementIds(new Set());
    setSelectedNoteKey(null);
    setSelectedNoteKeys(new Set());
    setSelectedKeyframeIndex(null);
    setSelectedKeyframeIndices(new Set());
    setSelectedEventId(id);
    setSelectedEventIds((prev) => {
      if (!additive) return new Set([id]);
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      setSelectedEventId(next.size ? Array.from(next)[next.size - 1] : null);
      return next;
    });
    setPanelTab('inspector');
  }, []);

  const selectEvents = useCallback((ids: Set<string>) => {
    setSelectedEventIds(ids);
    const first = Array.from(ids)[0] ?? null;
    setSelectedEventId(first);
    if (first) {
      setSelectedElementId(null);
      setSelectedElementIds(new Set());
      setSelectedSpecial(null);
      setSelectedNoteKey(null);
      setSelectedNoteKeys(new Set());
      setSelectedKeyframeIndex(null);
      setSelectedKeyframeIndices(new Set());
      setPanelTab('inspector');
    }
  }, []);

  const selectKeyframe = useCallback((index: number | null, additive = false) => {
    if (index === null) {
      setSelectedKeyframeIndex(null);
      setSelectedKeyframeIndices(new Set());
      return;
    }
    setSelectedKeyframeIndex(index);
    setSelectedKeyframeIndices((prev) => {
      if (!additive) return new Set([index]);
      const next = new Set(prev);
      if (next.has(index)) next.delete(index); else next.add(index);
      setSelectedKeyframeIndex(next.size ? Array.from(next)[next.size - 1] : null);
      return next;
    });
  }, []);

  // ── Actualizaciones de proyecto ────────────────────────────────────────────
  const updateProject = useCallback((patch: Partial<EditorProjectState>, coalesceKey?: string) => {
    if (patch.trackId && patch.trackId !== projectRef.current.trackId) {
      pausePlayback();
      setCurrentTime(0);
      currentTimeRef.current = 0;
      setSelectedNoteKey(null);
      setPlaybackKey((value) => value + 1);
    }
    applyChange(patch, { coalesceKey });
  }, [applyChange, pausePlayback]);

  const uploadAudio = useCallback(async (file: File) => {
    if (file.size > 25 * 1024 * 1024) {
      toast('El audio supera el límite de 25 MB.', 'error');
      return;
    }
    if (!userId) {
      toast('Inicia sesión para subir tu propia música.', 'error');
      return;
    }
    setBusy('upload-audio');
    busyRef.current = 'upload-audio';
    try {
      const [durationSec, metadata] = await Promise.all([probeAudioDuration(file), probeAudioMetadata(file)]);
      const form = new FormData();
      form.set('file', file);
      form.set('kind', 'audio');
      form.set('purpose', 'level');
      const response = await authedFetch('/api/community/upload?purpose=level', { method: 'POST', body: form });
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json().catch(() => ({}))) as { url?: string };
      if (!data.url) throw new Error('No se recibió la URL del audio.');
      pausePlayback();
      setCurrentTime(0);
      currentTimeRef.current = 0;
      setPlaybackKey((value) => value + 1);
      const detectedArtist = metadata.artist?.trim() || '';
      applyChange({
        audioUrl: data.url,
        durationSec: durationSec > 0 ? Math.round(durationSec) : projectRef.current.durationSec,
        artist: detectedArtist,
        artistUserId: null,
        artistLocked: Boolean(detectedArtist),
        license: projectRef.current.license || '',
      });
      if (detectedArtist) {
        toast(`Audio subido (${Math.round(durationSec)}s) · Autor detectado: ${detectedArtist} (bloqueado).`, 'success');
      } else {
        toast('Audio subido. No se detectó el autor en el archivo: ingrésalo manualmente.', 'error');
        setPanelTab('project');
      }
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo subir el audio.', 'error');
    } finally {
      busyRef.current = null;
      setBusy(null);
    }
  }, [applyChange, pausePlayback, toast, userId]);

  const uploadCover = useCallback(async (file: File) => {
    if (!userId) {
      toast('Inicia sesión para subir la portada.', 'error');
      return;
    }
    busyRef.current = 'upload-cover';
    setBusy('upload-cover');
    try {
      const result = await uploadEditorImage(file, 'cover');
      applyChange({ coverUrl: result.url });
      toast('Portada subida.', 'success');
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo subir la portada.', 'error');
    } finally {
      busyRef.current = null;
      setBusy(null);
    }
  }, [applyChange, toast, userId]);

  const uploadBackground = useCallback(async (file: File) => {
    if (!userId) {
      toast('Inicia sesión para subir el fondo.', 'error');
      return;
    }
    busyRef.current = 'upload-background';
    setBusy('upload-background');
    try {
      const result = await uploadEditorImage(file, 'background');
      applyChange({ backgroundUrl: result.url });
      toast('Fondo del nivel subido.', 'success');
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo subir el fondo.', 'error');
    } finally {
      busyRef.current = null;
      setBusy(null);
    }
  }, [applyChange, toast, userId]);

  const uploadDisc = useCallback(async (file: File) => {
    if (!userId) {
      toast('Inicia sesión para subir el disco.', 'error');
      return;
    }
    busyRef.current = 'upload-disc';
    setBusy('upload-disc');
    try {
      const result = await uploadEditorImage(file, 'disc');
      applyChange({ discUrl: result.url });
      toast('Disco del nivel subido.', 'success');
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo subir el disco.', 'error');
    } finally {
      busyRef.current = null;
      setBusy(null);
    }
  }, [applyChange, toast, userId]);

  const uploadImageForElement = useCallback(async (file: File): Promise<string> => {
    if (!userId) throw new Error('Inicia sesión para subir imágenes.');
    const result = await uploadEditorImage(file, 'image');
    return result.url;
  }, [userId]);

  const applyComplexity = useCallback((complexity: EditorProjectState['complexity']) => {
    const current = projectRef.current;
    if (current.complexity === complexity) return;
    const currentVariant: EditorChartVariant = {
      notes: current.notes,
      events: current.events,
      elements: current.elements,
      speed: clampChartSpeed(current.chartSpeed, COMPLEXITY_PRESETS[current.complexity]?.speed ?? 1),
      trackSpeed: clampTrackSpeed(current.trackSpeed, 1),
    };
    const nextVariants: Partial<Record<EditorProjectState['complexity'], EditorChartVariant>> = {
      ...(current.variants ?? {}),
      [current.complexity]: currentVariant,
    };
    const target = nextVariants[complexity];
    applyChange({
      complexity,
      variants: nextVariants,
      notes: target?.notes ?? [],
      events: target?.events ?? [],
      elements: target?.elements ?? [],
      chartSpeed: clampChartSpeed(target?.speed, COMPLEXITY_PRESETS[complexity]?.speed ?? 1),
      trackSpeed: clampTrackSpeed(target?.trackSpeed, current.trackSpeed ?? 1),
    });
    setSelectedNoteKey(null);
    setSelectedEventId(null);
    setSelectedKeyframeIndex(null);
    setSelectedElementId(null);
    toast(`Slot ${COMPLEXITY_PRESETS[complexity].label}: ${target?.notes.length ?? 0} flechas (la dificultad general no cambia).`, 'success');
  }, [applyChange, toast]);

  const copyChartSlot = useCallback(() => {
    const current = projectRef.current;
    const snapshot: EditorChartVariant = {
      notes: current.notes.map((note) => ({ ...note, hitEvents: note.hitEvents?.map((e) => ({ ...e })), missEvents: note.missEvents?.map((e) => ({ ...e })) })),
      events: current.events.map((event) => ({ ...event })),
      elements: current.elements.map((element) => ({ ...element, keyframes: element.keyframes.map((frame) => ({ ...frame })) })),
      speed: clampChartSpeed(current.chartSpeed, COMPLEXITY_PRESETS[current.complexity]?.speed ?? 1),
      trackSpeed: clampTrackSpeed(current.trackSpeed, 1),
    };
    setChartSlotClipboard(snapshot);
    toast(`Charteo de ${COMPLEXITY_PRESETS[current.complexity].label} copiado (${snapshot.notes.length} flechas).`, 'success');
  }, [toast]);

  const pasteChartSlot = useCallback(() => {
    if (!chartSlotClipboard) {
      toast('Copia primero el charteo de otro slot.', 'error');
      return;
    }
    const current = projectRef.current;
    const snapshot: EditorChartVariant = {
      notes: chartSlotClipboard.notes.map((note) => ({ ...note, hitEvents: note.hitEvents?.map((e) => ({ ...e })), missEvents: note.missEvents?.map((e) => ({ ...e })) })),
      events: chartSlotClipboard.events.map((event) => ({ ...event })),
      elements: chartSlotClipboard.elements.map((element) => ({ ...element, keyframes: element.keyframes.map((frame) => ({ ...frame })) })),
    };
    applyChange({
      notes: snapshot.notes,
      events: snapshot.events,
      elements: snapshot.elements,
      chartSpeed: COMPLEXITY_PRESETS[current.complexity]?.speed ?? 1,
      trackSpeed: clampTrackSpeed(snapshot.trackSpeed, current.trackSpeed ?? 1),
    });
    setSelectedNoteKey(null);
    setSelectedEventId(null);
    setSelectedKeyframeIndex(null);
    setSelectedElementId(null);
    toast(`Charteo pegado en ${COMPLEXITY_PRESETS[current.complexity].label} (${snapshot.notes.length} flechas).`, 'success');
  }, [applyChange, chartSlotClipboard, toast]);

  const resetChartSlot = useCallback(() => {
    const current = projectRef.current;
    applyChange({ notes: [], events: [], elements: current.elements });
    setSelectedNoteKey(null);
    setSelectedEventId(null);
    setSelectedKeyframeIndex(null);
    setResetSlotOpen(false);
    toast(`Slot ${COMPLEXITY_PRESETS[current.complexity].label} vaciado.`, 'success');
  }, [applyChange, toast]);

  const generateSkeletonWith = useCallback((complexity: EditorProjectState['complexity']) => {
    const current = projectRef.current;
    const notes = generateSkeletonNotes({ ...current, complexity }, TRACKS_DATA);
    applyChange({ notes, complexity });
    setSelectedNoteKey(null);
    setSelectedEventId(null);
    setSkeletonModalOpen(false);
    toast(`Generadas ${notes.length} flechas base (${COMPLEXITY_PRESETS[complexity].label}).`, 'success');
  }, [applyChange, toast]);

  const generateSkeleton = useCallback(() => {
    const current = projectRef.current;
    if (current.notes.length === 0) {
      generateSkeletonWith(current.complexity);
      return;
    }
    setSkeletonComplexity(current.complexity);
    setSkeletonModalOpen(true);
  }, [generateSkeletonWith]);

  const updateElement = useCallback((id: string, patch: Partial<EditorElement>, coalesceKey?: string) => {
    applyChange((current) => ({
      ...current,
      elements: current.elements.map((element) => (element.id === id ? { ...element, ...patch } : element)),
    }), { coalesceKey });
  }, [applyChange]);

  const deleteElement = useCallback((id: string) => {
    applyChange((current) => ({ ...current, elements: current.elements.filter((element) => element.id !== id) }));
    setSelectedElementId((current) => (current === id ? null : current));
    setSelectedElementIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    setSelectedKeyframeIndex(null);
  }, [applyChange]);

  const deleteSelectedElements = useCallback(() => {
    const ids = selectedElementIds.size > 0 ? selectedElementIds : selectedElementId ? new Set([selectedElementId]) : new Set<string>();
    if (ids.size === 0) return;
    applyChange((current) => ({ ...current, elements: current.elements.filter((element) => !ids.has(element.id)) }));
    setSelectedElementId(null);
    setSelectedElementIds(new Set());
    setSelectedKeyframeIndex(null);
  }, [applyChange, selectedElementId, selectedElementIds]);

  const updateGroup = useCallback((id: string, patch: { x?: number; y?: number }) => {
    applyChange((current) => ({
      ...current,
      scene: {
        ...current.scene,
        groups: current.scene.groups.map((group) => (group.id === id ? { ...group, ...patch } : group)),
      },
    }), { coalesceKey: `group-drag-${id}` });
  }, [applyChange]);

  const groupSelection = useCallback(() => {
    const ids = selectedElementIds.size > 0 ? selectedElementIds : selectedElementId ? new Set([selectedElementId]) : new Set<string>();
    if (ids.size === 0) return;
    const current = projectRef.current;
    const chosen = current.elements.filter((element) => ids.has(element.id));
    if (chosen.length === 0) return;
    const groupId = makeId('grp');
    const groupCount = current.scene.groups.filter((group) => !group.system).length + 1;
    const targetLayer = activeLayerId || chosen.find((element) => element.layerId)?.layerId || undefined;
    applyChange((state) => ({
      ...state,
      elements: state.elements.map((element) => (ids.has(element.id) ? { ...element, groupId } : element)),
      scene: {
        ...state.scene,
        groups: [
          ...state.scene.groups,
          {
            id: groupId,
            name: `Grupo ${groupCount}`,
            parentId: 'gameplay_root',
            layerId: targetLayer,
            x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, keyframes: [],
          },
        ],
      },
    }));
    toast(`${chosen.length} elemento(s) agrupados en Grupo ${groupCount}.`, 'success');
  }, [activeLayerId, applyChange, selectedElementId, selectedElementIds, toast]);

  const ungroupSelection = useCallback(() => {
    const ids = selectedElementIds.size > 0 ? selectedElementIds : selectedElementId ? new Set([selectedElementId]) : new Set<string>();
    if (ids.size === 0) return;
    applyChange((state) => ({
      ...state,
      elements: state.elements.map((element) => (ids.has(element.id) ? { ...element, groupId: null } : element)),
    }));
    toast('Elemento(s) desagrupados.', 'success');
  }, [applyChange, selectedElementId, selectedElementIds, toast]);

  const booleanSelection = useCallback((op: VectorBooleanOp) => {
    const ids = selectedElementIds.size > 0 ? selectedElementIds : selectedElementId ? new Set([selectedElementId]) : new Set<string>();
    if (ids.size < 2) {
      toast('Selecciona al menos dos elementos (Shift/Ctrl + clic o lazo) para operar.', 'error');
      return;
    }
    const current = projectRef.current;
    const chosen = current.elements
      .filter((element) => ids.has(element.id))
      .sort((a, b) => b.zIndex - a.zIndex);
    const base = chosen[0];
    const other = chosen[1];
    const merged = combineElementsBoolean(base, other, op, currentTimeRef.current);
    if (!merged) {
      toast('La operación booleana no produjo una figura válida.', 'error');
      return;
    }
    const removeIds = new Set([base.id, other.id]);
    applyChange((state) => ({
      ...state,
      elements: [...state.elements.filter((element) => !removeIds.has(element.id)), { ...merged, zIndex: base.zIndex + 1 }],
    }));
    setSelectedElementId(merged.id);
    setSelectedElementIds(new Set([merged.id]));
    setSelectedKeyframeIndex(null);
    toast(`Operación ${op === 'union' ? 'Unir' : op === 'subtract' ? 'Restar' : 'Intersectar'} aplicada.`, 'success');
  }, [applyChange, selectedElementId, selectedElementIds, toast]);

  const eraseAt = useCallback((x: number, y: number) => {
    const current = projectRef.current;
    const sorted = [...current.elements].sort((a, b) => b.zIndex - a.zIndex);
    for (const candidate of sorted) {
      if (!candidate.visible || candidate.locked) continue;
      const resolved = resolveElementAt(candidate, currentTimeRef.current);
      if (!resolved.visible) continue;
      const halfW = (resolved.width * Math.abs(resolved.scale)) / 2 + 10;
      const halfH = (resolved.height * Math.abs(resolved.scale)) / 2 + 10;
      const inBounds = Math.abs(x - resolved.x) <= halfW && Math.abs(y - resolved.y) <= halfH;
      if (!inBounds) continue;
      const isVector = Boolean(candidate.points && candidate.points.length > 0);
      if (isVector) {
        const scaleX = candidate.width > 0 ? (resolved.width * resolved.scale) / candidate.width : 1;
        const scaleY = candidate.height > 0 ? (resolved.height * resolved.scale) / candidate.height : 1;
        const angle = (-resolved.rotation * Math.PI) / 180;
        const localX = (x - resolved.x) * Math.cos(angle) - (y - resolved.y) * Math.sin(angle);
        const localY = (x - resolved.x) * Math.sin(angle) + (y - resolved.y) * Math.cos(angle);
        const worldPoints = (candidate.points ?? []).map((point) => ({ x: point.x * scaleX, y: point.y * scaleY }));
        const nearIndex = worldPoints.findIndex((point) => Math.hypot(point.x - localX, point.y - localY) <= eraseRadius);
        if (nearIndex >= 0) {
          // Elimina un bloque de puntos cercanos al puntero (radio de borrado).
          const filtered = (candidate.points ?? []).filter((point) => {
            const px = point.x * scaleX;
            const py = point.y * scaleY;
            return Math.hypot(px - localX, py - localY) > eraseRadius;
          });
          if (filtered.length < 2) {
            applyChange((state) => ({ ...state, elements: state.elements.filter((element) => element.id !== candidate.id) }));
            setSelectedElementId((cur) => (cur === candidate.id ? null : cur));
            setSelectedElementIds((prev) => { if (!prev.has(candidate.id)) return prev; const next = new Set(prev); next.delete(candidate.id); return next; });
          } else {
            applyChange((state) => ({
              ...state,
              elements: state.elements.map((element) => (element.id === candidate.id ? { ...element, points: filtered } : element)),
            }), { coalesceKey: `erase-${candidate.id}` });
          }
          return;
        }
      }
      applyChange((state) => ({ ...state, elements: state.elements.filter((element) => element.id !== candidate.id) }));
      setSelectedElementId((cur) => (cur === candidate.id ? null : cur));
      setSelectedElementIds((prev) => { if (!prev.has(candidate.id)) return prev; const next = new Set(prev); next.delete(candidate.id); return next; });
      return;
    }
  }, [applyChange]);

  const explodeText = useCallback((element: EditorElement) => {
    if (element.kind !== 'text' && element.kind !== 'title') return;
    const chars = Array.from(element.text ?? '');
    if (chars.length === 0) return;
    const fontSize = element.fontSize ?? (element.kind === 'title' ? 58 : 34);
    const spacing = Math.max(6, fontSize * 0.72 + (element.letterSpacing ?? 0));
    const total = Math.max(0, chars.length - 1) * spacing;
    const startX = element.x - total / 2;
    const groupId = makeId('grp');
    const maxZ = projectRef.current.elements.reduce((max, entry) => Math.max(max, entry.zIndex), 0);
    const letterElements: EditorElement[] = [];
    chars.forEach((char, index) => {
      if (!char.trim()) return;
      const letter = createElement('text', round3(startX + index * spacing), element.y, maxZ + 10 + index, 0);
      Object.assign(letter, {
        text: char,
        name: `${element.name} · ${char}`,
        fontSize,
        color: element.color,
        fillEnabled: element.fillEnabled !== false,
        strokeEnabled: element.strokeEnabled === true,
        stroke: element.stroke,
        strokeWidth: element.strokeWidth ?? 3,
        fontFamily: element.fontFamily ?? 'Rajdhani',
        fontWeight: element.fontWeight ?? 700,
        fontStyle: element.fontStyle ?? 'normal',
        underline: element.underline,
        letterSpacing: 0,
        rotation: element.rotation,
        scale: element.scale,
        opacity: element.opacity,
        width: fontSize * 0.7,
        height: fontSize * 1.15,
        startTime: element.startTime,
        endTime: element.endTime,
        groupId,
        layerId: element.layerId ?? (activeLayerId && projectRef.current.scene.layers.find((layer) => layer.id === activeLayerId && !layer.system)?.id) ?? null,
        keyframes: [],
      });
      letterElements.push(letter);
    });
    if (letterElements.length === 0) return;
    const current = projectRef.current;
    applyChange((state) => ({
      ...state,
      elements: [...state.elements.filter((entry) => entry.id !== element.id), ...letterElements],
      scene: {
        ...state.scene,
        groups: [
          ...state.scene.groups,
          {
            id: groupId,
            name: `${element.name} · letras`,
            parentId: element.groupId || 'gameplay_root',
            layerId: element.layerId || undefined,
            x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, keyframes: [],
          },
        ],
      },
    }));
    setSelectedElementId(letterElements[0].id);
    setSelectedElementIds(new Set([letterElements[0].id]));
    setSelectedKeyframeIndex(null);
    toast(`Texto convertido en ${letterElements.length} elementos agrupados.`, 'success');
    void current;
  }, [activeLayerId, applyChange, toast]);

  const duplicateElement = useCallback((id: string) => {
    const source = projectRef.current.elements.find((element) => element.id === id);
    if (!source) return;
    const maxZ = projectRef.current.elements.reduce((max, element) => Math.max(max, element.zIndex), 0);
    const clone: EditorElement = {
      ...source,
      id: `el_${Math.random().toString(36).slice(2, 10)}`,
      name: `${source.name} copia`,
      x: source.x + 28,
      y: source.y + 28,
      zIndex: maxZ + 10,
      keyframes: source.keyframes.map((frame) => ({ ...frame })),
    };
    applyChange((current) => ({ ...current, elements: [...current.elements, clone] }));
    setSelectedElementId(clone.id);
    setSelectedElementIds(new Set([clone.id]));
    setSelectedNoteKey(null);
    setSelectedEventId(null);
    setSelectedKeyframeIndex(null);
  }, [applyChange]);

  const moveLayer = useCallback((id: string, direction: 1 | -1) => {
    const current = projectRef.current;
    const sorted = [...current.elements].sort((a, b) => a.zIndex - b.zIndex);
    const index = sorted.findIndex((element) => element.id === id);
    const swapIndex = index + direction;
    if (index < 0 || swapIndex < 0 || swapIndex >= sorted.length) return;
    [sorted[index], sorted[swapIndex]] = [sorted[swapIndex], sorted[index]];
    const elements = sorted.map((element, i) => ({ ...element, zIndex: (i + 1) * 10 }));
    applyChange({ elements });
  }, [applyChange]);

  const ensureUserLayer = useCallback(() => {
    const current = projectRef.current;
    const active = activeLayerId ? current.scene.layers.find((layer) => layer.id === activeLayerId) : null;
    if (active && !active.system) return { layerId: active.id, createLayer: false as const };
    const userLayers = current.scene.layers.filter((layer) => !layer.system);
    const layer = {
      id: makeId('layer'),
      name: `Capa ${userLayers.length + 1}`,
      kind: 'graphics' as const,
      parentId: 'layer_gameplay',
      order: 10 + userLayers.length * 10,
      opacity: 1,
      visible: true,
      vector: false,
      mask: false,
    };
    setActiveLayerId(layer.id);
    return { layerId: layer.id, createLayer: layer };
  }, [activeLayerId]);

  const currentLayerPlacement = useCallback((fallbackGroup: string | null) => {
    const current = projectRef.current;
    const layer = activeLayerId ? current.scene.layers.find((entry) => entry.id === activeLayerId) : null;
    if (!layer) return { layerId: undefined as string | undefined, groupId: fallbackGroup, system: undefined as EditorElement['system'] };
    if (layer.kind === 'hud') return { layerId: layer.id, groupId: 'group_hud', system: 'hud' as const };
    return { layerId: layer.id, groupId: fallbackGroup ?? 'gameplay_root', system: undefined };
  }, [activeLayerId]);

  const addElement = useCallback((kind: EditorElement['kind'], x: number, y: number) => {
    const current = projectRef.current;
    const maxZ = current.elements.reduce((max, element) => Math.max(max, element.zIndex), 0);
    const actualKind = kind === 'shape' ? shapeDefaults.type : kind;
    const element = createElement(actualKind, round3(x), round3(y), maxZ + 10, 0);
    if (kind === 'shape' || actualKind === 'shape' || actualKind === 'polygon' || actualKind === 'star' || actualKind === 'rect' || actualKind === 'circle' || actualKind === 'triangle' || actualKind === 'diamond' || actualKind === 'ring' || actualKind === 'line') {
      if (actualKind === 'shape' || actualKind === 'polygon' || actualKind === 'star') {
        element.sides = Math.max(3, Math.min(64, Math.round(shapeDefaults.sides)));
      }
      element.color = shapeDefaults.color;
      element.strokeWidth = Math.max(0, shapeDefaults.strokeWidth);
      element.opacity = Math.max(0, Math.min(1, shapeDefaults.opacity));
      element.fillEnabled = shapeDefaults.fillEnabled;
      element.strokeEnabled = shapeDefaults.strokeEnabled;
      if (shapeDefaults.strokeEnabled) element.stroke = shapeDefaults.color;
    }
    const placement = ensureUserLayer();
    element.layerId = placement.layerId;
    element.groupId = 'gameplay_root';
    applyChange((state) => ({
      ...state,
      ...(placement.createLayer && !state.scene.layers.some((layer) => layer.id === placement.layerId)
        ? { scene: { ...state.scene, layers: [...state.scene.layers, placement.createLayer] } }
        : {}),
      elements: [...state.elements, element],
    }));
    setSelectedElementId(element.id);
    setSelectedElementIds(new Set([element.id]));
    setSelectedNoteKey(null);
    setSelectedEventId(null);
    setPanelTab('inspector');
  }, [applyChange, ensureUserLayer, shapeDefaults]);

  const placeVectorPoint = useCallback((x: number, y: number, mode: 'pen' | 'brush', phase: 'start' | 'move' | 'end') => {
    const current = projectRef.current;
    if (phase === 'end') {
      strokeElementRef.current = null;
      return;
    }
    const resolveTarget = () => {
      if (mode === 'brush') {
        const id = strokeElementRef.current ?? selectedElementId;
        return id ? current.elements.find((element) => element.id === id) ?? null : null;
      }
      return selectedElementId ? current.elements.find((element) => element.id === selectedElementId) ?? null : null;
    };
    const target = resolveTarget();
    const targetIsVector = Boolean(target && (target.kind === 'path' || target.kind === 'brush' || target.vector || (target.points?.length ?? 0) > 0));
    const canAppend = mode === 'pen' ? targetIsVector : Boolean(strokeElementRef.current && targetIsVector);
    if (!canAppend) {
      if (mode === 'brush' && phase === 'move') return;
      const maxZ = current.elements.reduce((max, element) => Math.max(max, element.zIndex), 0);
      const layer = activeLayerId ? current.scene.layers.find((entry) => entry.id === activeLayerId) : null;
      const raster = layer?.kind === 'raster';
      const created = createElement(mode === 'brush' ? 'brush' : 'path', round3(x), round3(y), maxZ + 10, 0);
      created.points = [{ x: 0, y: 0 }];
      created.width = 200;
      created.height = 160;
      created.color = shapeDefaults.color;
      created.fillEnabled = mode === 'pen' && !raster;
      created.strokeEnabled = true;
      created.stroke = shapeDefaults.color;
      created.strokeWidth = mode === 'brush' ? Math.max(4, shapeDefaults.strokeWidth * 2) : Math.max(1, shapeDefaults.strokeWidth);
      created.opacity = shapeDefaults.opacity;
      created.openPath = mode === 'brush';
      created.vector = !raster;
      created.rasterized = raster;
      const placement = ensureUserLayer();
      created.layerId = placement.layerId;
      created.groupId = 'gameplay_root';
      strokeElementRef.current = mode === 'brush' ? created.id : null;
      applyChange((state) => ({
        ...state,
        ...(placement.createLayer && !state.scene.layers.some((layer) => layer.id === placement.layerId)
          ? { scene: { ...state.scene, layers: [...state.scene.layers, placement.createLayer] } }
          : {}),
        elements: [...state.elements, created],
      }));
      setSelectedElementId(created.id);
      setSelectedElementIds(new Set([created.id]));
      setSelectedNoteKey(null);
      setSelectedEventId(null);
      setPanelTab('inspector');
      return;
    }
    if (!target) return;
    const points = target.points ?? [];
    const nextPoint = { x: round3(x - target.x), y: round3(y - target.y) };
    const last = points[points.length - 1];
    if (last && Math.hypot(last.x - nextPoint.x, last.y - nextPoint.y) < 2) return;
    if (points.length >= 2000) return;
    applyChange((state) => ({
      ...state,
      elements: state.elements.map((element) => (element.id === target.id
        ? { ...element, points: [...(element.points ?? []), nextPoint], vector: element.rasterized ? false : true, kind: mode === 'brush' ? 'brush' : (element.kind === 'brush' ? 'path' : element.kind), openPath: mode === 'brush' ? true : element.openPath }
        : element)),
    }), { coalesceKey: `vector-${target.id}` });
  }, [activeLayerId, applyChange, ensureUserLayer, selectedElementId, shapeDefaults]);

  const addNote = useCallback((type: 'tap' | 'hold' | 'mine', lane: number, time: number, exact = false) => {
    const current = projectRef.current;
    const safeLane = Math.max(0, Math.min(3, lane));
    const snapped = exact
      ? round3(Math.max(0, Math.min(durationRef.current || 3600, time)))
      : snapTime(time, current.bpm, preset.snapBeats);
    const existingIndex = current.notes.findIndex((note) => Math.abs(note.time - snapped) < 0.004 && note.lane === safeLane);
    if (existingIndex >= 0) {
      const existing = current.notes[existingIndex];
      if (existing.type === type) return;
      applyChange((state) => ({
        ...state,
        notes: state.notes.map((note, index) => (index === existingIndex ? { ...note, type, ...(type === 'hold' ? { endTime: round3(Math.min(durationRef.current, snapped + (60 / state.bpm) * 2)) } : { endTime: undefined }) } : note)),
      }));
      return;
    }
    if (current.notes.length >= 5000) {
      toast('Límite de 5000 notas alcanzado.', 'error');
      return;
    }
    const beatSec = 60 / Math.max(40, current.bpm);
    const note: ChartNote = {
      time: snapped,
      lane: safeLane,
      type,
      ...(type === 'hold' ? { endTime: round3(Math.min(durationRef.current, snapped + beatSec * (current.complexity === 'easy' ? 2 : 1))) } : {}),
    };
    applyChange((state) => ({ ...state, notes: [...state.notes, note] }));
    setSelectedNoteKey(noteKey(note));
    setSelectedElementId(null);
    setSelectedEventId(null);
    setSelectedKeyframeIndex(null);
  }, [applyChange, preset.snapBeats, toast]);

  const updateNote = useCallback((index: number, patch: Partial<ChartNote>, coalesceKey?: string) => {
    const current = projectRef.current;
    const oldNote = current.notes[index];
    if (!oldNote) return;
    const nextNote = { ...oldNote, ...patch };
    if (nextNote.type !== 'hold') delete nextNote.endTime;
    if (nextNote.time < 0) nextNote.time = 0;
    if (nextNote.lane < 0) nextNote.lane = 0;
    if (nextNote.lane > 3) nextNote.lane = 3;
    if (selectedNoteKey === noteKey(oldNote)) setSelectedNoteKey(noteKey(nextNote));
    applyChange((state) => ({
      ...state,
      notes: state.notes.map((note, i) => (i === index ? nextNote : note)),
    }), { coalesceKey });
  }, [applyChange, selectedNoteKey]);

  const resizeHold = useCallback((index: number, endTime: number) => {
    const current = projectRef.current;
    const note = current.notes[index];
    if (!note || note.type !== 'hold') return;
    const safeEnd = round3(Math.max(note.time + 0.05, endTime));
    applyChange((state) => ({
      ...state,
      notes: state.notes.map((entry, i) => (i === index ? { ...entry, endTime: safeEnd } : entry)),
    }), { coalesceKey: `hold-resize-${index}` });
  }, [applyChange]);

  const moveNote = useCallback((index: number, time: number, lane: number) => {
    const current = projectRef.current;
    const oldNote = current.notes[index];
    if (!oldNote) return;
    const nextNote: ChartNote = { ...oldNote, time: round3(Math.max(0, time)), lane: Math.max(0, Math.min(3, lane)) };
    applyChange((state) => ({
      ...state,
      notes: state.notes.map((note, i) => (i === index ? nextNote : note)),
    }), { history: false });
  }, [applyChange]);

  const moveNotes = useCallback((moves: Array<{ index: number; time: number; lane: number }>, coalesceKey: string) => {
    if (moves.length === 0) return;
    const byIndex = new Map(moves.map((move) => [move.index, move]));
    applyChange((state) => ({
      ...state,
      notes: state.notes.map((note, i) => {
        const move = byIndex.get(i);
        if (!move) return note;
        return { ...note, time: round3(Math.max(0, move.time)), lane: Math.max(0, Math.min(3, move.lane)) };
      }),
    }), { coalesceKey });
  }, [applyChange]);

  const adjustHolds = useCallback((delta: number) => {
    const current = projectRef.current;
    const keys = selectedNoteKeys.size > 0 ? selectedNoteKeys : selectedNoteKey ? new Set([selectedNoteKey]) : new Set<string>();
    if (keys.size === 0) {
      toast('Selecciona uno o más holds para ajustar su duración.', 'error');
      return;
    }
    let changed = 0;
    applyChange((state) => ({
      ...state,
      notes: state.notes.map((note) => {
        if (note.type !== 'hold' || !keys.has(noteKey(note))) return note;
        changed += 1;
        const end = Math.max(note.time + 0.05, Math.min(durationRef.current || 3600, (note.endTime ?? note.time + 0.3) + delta));
        return { ...note, endTime: round3(end) };
      }),
    }), { coalesceKey: `hold-adjust-${delta}` });
    if (changed > 0) toast(`Duración de ${changed} hold(s) ${delta >= 0 ? '+' : ''}${delta}s.`, 'success');
  }, [applyChange, selectedNoteKey, selectedNoteKeys, toast]);

  const invertSelection = useCallback(() => {
    const current = projectRef.current;
    const noteKeys = selectedNoteKeys.size > 0 ? selectedNoteKeys : selectedNoteKey ? new Set([selectedNoteKey]) : new Set<string>();
    const eventIds = selectedEventIds.size > 0 ? selectedEventIds : selectedEventId ? new Set([selectedEventId]) : new Set<string>();
    if (noteKeys.size === 0 && eventIds.size === 0) {
      toast('Selecciona flechas o eventos para invertir sus carriles.', 'error');
      return;
    }
    let changed = 0;
    applyChange((state) => ({
      ...state,
      notes: state.notes.map((note) => {
        if (!noteKeys.has(noteKey(note))) return note;
        changed += 1;
        return { ...note, lane: 3 - note.lane };
      }),
      events: state.events.map((event) => {
        if (!event.id || !eventIds.has(event.id) || event.lane === undefined) return event;
        changed += 1;
        return { ...event, lane: 3 - event.lane };
      }),
    }), { coalesceKey: 'invert-selection' });
    setSelectedNoteKey(null);
    setSelectedNoteKeys(new Set());
    setSelectedEventId(null);
    setSelectedEventIds(new Set());
    toast(`Invertidos ${changed} elemento(s) (carriles espejo).`, 'success');
  }, [applyChange, selectedEventId, selectedEventIds, selectedNoteKey, selectedNoteKeys, toast]);

  const copySelection = useCallback(() => {
    const current = projectRef.current;
    const noteKeys = selectedNoteKeys.size > 0 ? selectedNoteKeys : selectedNoteKey ? new Set([selectedNoteKey]) : new Set<string>();
    const eventIds = selectedEventIds.size > 0 ? selectedEventIds : selectedEventId ? new Set([selectedEventId]) : new Set<string>();
    const element = current.elements.find((item) => item.id === selectedElementId) ?? null;
    const keyframeIdx = selectedKeyframeIndices.size > 0
      ? selectedKeyframeIndices
      : selectedKeyframeIndex !== null ? new Set([selectedKeyframeIndex]) : new Set<number>();
    const notes = current.notes.filter((note) => noteKeys.has(noteKey(note)));
    const events = current.events.filter((event) => event.id && eventIds.has(event.id));
    const keyframes = element ? element.keyframes.filter((_, index) => keyframeIdx.has(index)) : [];
    if (notes.length === 0 && events.length === 0 && keyframes.length === 0) {
      toast('Selecciona flechas, eventos o keyframes para copiar.', 'error');
      return;
    }
    const anchor = Math.min(
      ...notes.map((note) => note.time),
      ...events.map((event) => event.time),
      ...keyframes.map((frame) => frame.time),
    );
    setItemClipboard({
      anchor: Number.isFinite(anchor) ? anchor : 0,
      notes: notes.map((note) => ({ ...note, hitEvents: note.hitEvents?.map((e) => ({ ...e })), missEvents: note.missEvents?.map((e) => ({ ...e })) })),
      events: events.map((event) => ({ ...event })),
      keyframes: keyframes.map((frame) => ({ ...frame })),
    });
    toast(`Copiado: ${notes.length} flecha(s), ${events.length} evento(s), ${keyframes.length} keyframe(s).`, 'success');
  }, [selectedElementId, selectedEventId, selectedEventIds, selectedKeyframeIndex, selectedKeyframeIndices, selectedNoteKey, selectedNoteKeys, toast]);

  const pasteSelection = useCallback(() => {
    if (!itemClipboard) {
      toast('No hay nada copiado. Usa Copiar o Ctrl+C primero.', 'error');
      return;
    }
    const delta = Math.max(0, currentTimeRef.current) - itemClipboard.anchor;
    const newNotes: ChartNote[] = itemClipboard.notes.map((note) => {
      const time = round3(Math.max(0, note.time + delta));
      return {
        ...note,
        time,
        ...(note.type === 'hold' && note.endTime !== undefined
          ? { endTime: round3(Math.max(time + 0.05, note.endTime + delta)) }
          : {}),
        hitEvents: note.hitEvents?.map((e) => ({ ...e })),
        missEvents: note.missEvents?.map((e) => ({ ...e })),
      };
    });
    const newEvents: LevelEvent[] = itemClipboard.events.map((event) => ({
      ...event,
      id: makeId('ev'),
      time: round3(Math.max(0, event.time + delta)),
    }));
    const current = projectRef.current;
    const notesLimit = Math.max(0, 5000 - current.notes.length);
    const eventsLimit = Math.max(0, 1000 - current.events.length);
    const notesAdd = newNotes.slice(0, notesLimit);
    const eventsAdd = newEvents.slice(0, eventsLimit);
    const keyframesAdd = itemClipboard.keyframes.map((frame) => ({ ...frame, time: round3(Math.max(0, frame.time + delta)) }));
    applyChange((state) => ({
      ...state,
      notes: [...state.notes, ...notesAdd].sort((a, b) => a.time - b.time || a.lane - b.lane),
      events: [...state.events, ...eventsAdd].sort((a, b) => a.time - b.time),
      elements: selectedElementId && keyframesAdd.length > 0
        ? state.elements.map((item) => item.id === selectedElementId
          ? { ...item, keyframes: [...item.keyframes, ...keyframesAdd].sort((a, b) => a.time - b.time).slice(0, 120) }
          : item)
        : state.elements,
    }));
    if (notesAdd.length > 0) {
      const keys = new Set(notesAdd.map((note) => noteKey(note)));
      setSelectedNoteKeys(keys);
      setSelectedNoteKey(noteKey(notesAdd[0]));
      setPanelTab('inspector');
    }
    if (eventsAdd.length > 0) {
      setSelectedEventIds(new Set(eventsAdd.map((event) => event.id ?? '').filter(Boolean)));
      setSelectedEventId(eventsAdd[0]?.id ?? null);
    }
    if (notesLimit === 0 && newNotes.length > 0) toast('Límite de 5000 notas alcanzado.', 'error');
    if (eventsLimit === 0 && newEvents.length > 0) toast('Límite de 1000 eventos alcanzado.', 'error');
    toast(`Pegado en ${formatTimePrecise(Math.max(0, currentTimeRef.current))}: ${notesAdd.length} flecha(s), ${eventsAdd.length} evento(s).`, 'success');
  }, [applyChange, itemClipboard, selectedElementId, toast]);

  const deleteNote = useCallback((index: number) => {
    const current = projectRef.current;
    const note = current.notes[index];
    if (!note) return;
    applyChange((state) => ({ ...state, notes: state.notes.filter((_, i) => i !== index) }));
    if (selectedNoteKey === noteKey(note)) setSelectedNoteKey(null);
  }, [applyChange, selectedNoteKey]);

  const addEvent = useCallback((type: LevelEvent['type'], time: number) => {
    const current = projectRef.current;
    if (current.events.length >= 1000) {
      toast('Límite de 1000 eventos alcanzado.', 'error');
      return;
    }
    const event = createEvent(type, time);
    applyChange((state) => ({ ...state, events: [...state.events, event] }));
    setSelectedEventId(event.id ?? null);
    setSelectedElementId(null);
    setSelectedNoteKey(null);
    setSelectedKeyframeIndex(null);
    setTimelineTab('events');
    setPanelTab('inspector');
  }, [applyChange, toast]);

  const updateEvent = useCallback((id: string, patch: Partial<LevelEvent>, coalesceKey?: string) => {
    if (!id) return;
    applyChange((state) => ({
      ...state,
      events: state.events.map((event) => (event.id === id ? { ...event, ...patch } : event)),
    }), { coalesceKey });
  }, [applyChange]);

  const deleteEvent = useCallback((id: string) => {
    if (!id) return;
    applyChange((state) => ({ ...state, events: state.events.filter((event) => event.id !== id) }));
    setSelectedEventId((current) => (current === id ? null : current));
  }, [applyChange]);

  const addKeyframe = useCallback(() => {
    const element = selectedElement;
    if (!element) {
      toast('Selecciona una capa primero para añadirle un keyframe.', 'error');
      return;
    }
    const time = snapTime(currentTimeRef.current, projectRef.current.bpm, preset.snapBeats);
    const resolved = resolveElementAt(element, time);
    const frame: EditorKeyframe = {
      time,
      x: round3(resolved.x),
      y: round3(resolved.y),
      scale: round3(resolved.scale),
      rotation: round3(resolved.rotation),
      opacity: round3(resolved.opacity),
      color: resolved.color,
      easing: 'linear',
    };
    applyChange((state) => ({
      ...state,
      elements: state.elements.map((item) => {
        if (item.id !== element.id) return item;
        const existing = item.keyframes.findIndex((entry) => Math.abs(entry.time - time) < 0.01);
        const keyframes = existing >= 0
          ? item.keyframes.map((entry, i) => (i === existing ? { ...entry, ...frame } : entry))
          : [...item.keyframes, frame];
        return { ...item, keyframes };
      }),
    }));
    const existingIndex = element.keyframes.findIndex((entry) => Math.abs(entry.time - time) < 0.01);
    setSelectedKeyframeIndex(existingIndex >= 0 ? existingIndex : element.keyframes.length);
    setSelectedNoteKey(null);
    setSelectedEventId(null);
    setTimelineTab('keyframes');
    setPanelTab('inspector');
  }, [applyChange, preset.snapBeats, selectedElement, toast]);

  const updateKeyframe = useCallback((index: number, patch: Partial<EditorKeyframe>, coalesceKey?: string) => {
    const element = selectedElement;
    if (!element) return;
    applyChange((state) => ({
      ...state,
      elements: state.elements.map((item) => item.id === element.id
        ? { ...item, keyframes: item.keyframes.map((frame, i) => (i === index ? { ...frame, ...patch } : frame)) }
        : item),
    }), { coalesceKey });
  }, [applyChange, selectedElement]);

  const deleteKeyframe = useCallback((index: number) => {
    const element = selectedElement;
    if (!element) return;
    applyChange((state) => ({
      ...state,
      elements: state.elements.map((item) => item.id === element.id
        ? { ...item, keyframes: item.keyframes.filter((_, i) => i !== index) }
        : item),
    }));
    setSelectedKeyframeIndex((current) => {
      if (current === null) return null;
      if (current === index) return null;
      return current > index ? current - 1 : current;
    });
  }, [applyChange, selectedElement]);

  const deleteSelection = useCallback(() => {
    const noteKeys = selectedNoteKeys.size > 0 ? selectedNoteKeys : selectedNoteKey ? new Set([selectedNoteKey]) : new Set<string>();
    const eventIds = selectedEventIds.size > 0 ? selectedEventIds : selectedEventId ? new Set([selectedEventId]) : new Set<string>();
    const keyframeIdx = selectedKeyframeIndices.size > 0
      ? selectedKeyframeIndices
      : selectedKeyframeIndex !== null ? new Set([selectedKeyframeIndex]) : new Set<number>();
    if (noteKeys.size > 0 || eventIds.size > 0 || (selectedElement && keyframeIdx.size > 0)) {
      applyChange((state) => ({
        ...state,
        notes: noteKeys.size > 0 ? state.notes.filter((note) => !noteKeys.has(noteKey(note))) : state.notes,
        events: eventIds.size > 0 ? state.events.filter((event) => !event.id || !eventIds.has(event.id)) : state.events,
        elements: selectedElement && keyframeIdx.size > 0
          ? state.elements.map((item) => item.id === selectedElement.id
            ? { ...item, keyframes: item.keyframes.filter((_, index) => !keyframeIdx.has(index)) }
            : item)
          : state.elements,
      }));
      setSelectedNoteKey(null);
      setSelectedNoteKeys(new Set());
      setSelectedEventId(null);
      setSelectedEventIds(new Set());
      setSelectedKeyframeIndex(null);
      setSelectedKeyframeIndices(new Set());
      return;
    }
    if (selectedElementIds.size > 1) {
      deleteSelectedElements();
      return;
    }
    if (selectedElement) {
      deleteElement(selectedElement.id);
    }
  }, [applyChange, deleteElement, deleteSelectedElements, selectedElement, selectedElementId, selectedElementIds, selectedEventId, selectedEventIds, selectedKeyframeIndex, selectedKeyframeIndices, selectedNoteKey, selectedNoteKeys]);

  const autoDetectDifficulty = useCallback(() => {
    const current = projectRef.current;
    const variants: Record<string, { notes: ChartNote[]; events: LevelEvent[]; speed?: number }> = {
      ...(current.variants ?? {}),
      [current.complexity]: {
        notes: current.notes,
        events: current.events,
        speed: clampChartSpeed(current.chartSpeed, COMPLEXITY_PRESETS[current.complexity]?.speed ?? 1),
      },
    };
    const result = detectLevelDifficulty({
      durationSec: current.durationSec || trackDurationOf(current.trackId, TRACKS_DATA),
      bpm: current.bpm,
      variants,
      notes: current.notes,
      events: current.events,
    });
    applyChange({ difficulty: result.difficulty, difficultyRating: result.rating }, { coalesceKey: 'auto-difficulty' });
    setPanelTab('project');
    toast(`Dificultad automática: ${result.difficulty} (${result.rating}★) · ${result.counts.easy}/${result.counts.normal}/${result.counts.hard} flechas.`, 'success');
  }, [applyChange, toast]);

  // ── Guardar en la nube (manual + autoguardado) ─────────────────────────────
  const persistProject = useCallback(async (options: { publish?: boolean; asCopy?: boolean; closeAfter?: boolean; silent?: boolean } = {}): Promise<boolean> => {
    if (!userId) {
      if (!options.silent) toast('Inicia sesión para guardar en la nube. Puedes descargar el archivo a tu PC.', 'error');
      return false;
    }
    if (busyRef.current) return false;
    setSaveMenuOpen(false);
    const currentBase = projectRef.current;
    const currentFp = fingerprint(currentBase);
    const baseForSave: EditorProjectState = options.asCopy
      ? { ...currentBase, id: null, status: 'draft', archived: false, official: false, officialSlot: null, publishedAt: null }
      : currentBase;
    const fail = (message: string, tab?: RightPanelTab) => {
      if (options.silent) {
        setAutosaveBlocked(message);
        lastAutosaveFailRef.current = currentFp;
      } else {
        toast(message, 'error');
        if (tab) setPanelTab(tab);
      }
      return false;
    };
    if (!baseForSave.title.trim()) return fail('Ponle un título a tu nivel antes de guardar.', 'project');
    if (!baseForSave.trackId && !baseForSave.audioUrl) return fail('Selecciona una canción base o sube un audio propio.', 'project');
    if (baseForSave.audioUrl) {
      if (!baseForSave.artist.trim()) return fail('Indica el autor real de la canción antes de guardar.', 'project');
      if (!baseForSave.license.trim()) return fail('Indica la licencia del audio (CC0, CC BY, obra propia…).', 'project');
    }
    const scan = projectPolicyScan(baseForSave);
    if (!scan.ok) return fail(`Filtro de contenido: ${scan.categories.map(policyCategoryLabel).join(', ')}. Edita el texto marcado antes de guardar.`, 'project');
    const publishRequested = Boolean(options.publish);
    const targetPublished = publishRequested || baseForSave.status === 'published' || baseForSave.official;
    if (targetPublished) {
      const publishChart = buildChartData(baseForSave);
      const structure = validateComplexityStructure(publishChart.variants, publishChart.notes);
      if (!structure.ok) return fail(structure.error || 'La estructura de complejidades no es válida para publicar.', 'project');
    }

    const busyLabel = options.silent ? 'autosave' : options.publish ? 'publish' : options.asCopy ? 'copy' : 'save';
    busyRef.current = busyLabel;
    setBusy(busyLabel);
    try {
      const payload = buildLevelPayload({ ...baseForSave, official: baseForSave.official && canOfficial }, targetPublished);
      const payloadBase = { ...payload } as Record<string, unknown>;
      const id = baseForSave.id;
      let savedRow: Record<string, unknown> | null = null;
      let publishedReward: PublishReward | null = null;
      if (!id || options.asCopy) {
        const postBody = { ...payloadBase };
        delete postBody.status;
        const response = await authedFetch('/api/levels', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(postBody),
        });
        if (!response.ok) throw new Error(await readError(response));
        const data = (await response.json()) as { id?: string };
        const newId = data.id;
        if (!newId) throw new Error('No se pudo crear el proyecto.');
        if (targetPublished) {
          const publishResponse = await authedFetch(`/api/levels/${newId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'published' }),
          });
          if (!publishResponse.ok) throw new Error(await readError(publishResponse));
          const publishData = (await publishResponse.json().catch(() => ({}))) as { level?: Record<string, unknown>; reward?: PublishReward | null };
          savedRow = publishData.level ?? null;
          publishedReward = publishData.reward ?? null;
        }
        const now = new Date().toISOString();
        const savedProject: EditorProjectState = {
          ...baseForSave,
          id: newId,
          status: targetPublished ? 'published' : 'draft',
          updatedAt: String(savedRow?.updated_at ?? now),
          publishedAt: targetPublished ? String(savedRow?.published_at ?? now) : null,
        };
        setHistory({ past: [], present: savedProject, future: [] });
        setSavedFingerprint(fingerprint(savedProject));
        if (!options.silent) {
          if (options.asCopy) toast('Copia guardada como proyecto nuevo en la nube.', 'success');
          else if (!targetPublished) toast('Borrador guardado.', 'success');
        }
        if (targetPublished) window.dispatchEvent(new CustomEvent('muzic-level-published', { detail: { id: newId, title: baseForSave.title } }));
      } else {
        const response = await authedFetch(`/api/levels/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payloadBase, status: targetPublished ? 'published' : 'draft' }),
        });
        if (!response.ok) throw new Error(await readError(response));
        const data = (await response.json().catch(() => ({}))) as { level?: Record<string, unknown>; reward?: PublishReward | null };
        savedRow = data.level ?? null;
        publishedReward = data.reward ?? null;
        const now = new Date().toISOString();
        const savedProject: EditorProjectState = {
          ...baseForSave,
          status: targetPublished ? 'published' : 'draft',
          updatedAt: String(savedRow?.updated_at ?? now),
          publishedAt: targetPublished ? String(savedRow?.published_at ?? baseForSave.publishedAt ?? now) : baseForSave.publishedAt,
        };
        setHistory((prev) => ({ ...prev, present: savedProject, future: [] }));
        setSavedFingerprint(fingerprint(savedProject));
        if (!options.silent) {
          if (!targetPublished) toast(options.publish ? 'Nivel publicado.' : 'Cambios guardados.', 'success');
        }
        if (targetPublished) window.dispatchEvent(new CustomEvent('muzic-level-published', { detail: { id, title: baseForSave.title } }));
      }
      if (targetPublished && !options.silent && publishedReward && !publishedReward.already && (Number(publishedReward.beatz ?? 0) > 0 || Number(publishedReward.xp ?? 0) > 0)) {
        const beatz = Number(publishedReward.beatz ?? 0);
        const xp = Number(publishedReward.xp ?? 0);
        const title = String(publishedReward.title ?? baseForSave.title ?? 'Nuevo nivel');
        announceClaimRewards({
          mode: 'single',
          source: 'level',
          title: '¡Nivel publicado!',
          subtitle: title,
          toast: `Nivel publicado · +${beatz} Beatz · +${xp} EXP`,
          claims: [{ label: title, beatz, xp, detail: 'Tu nivel ya está disponible para la comunidad.' }],
          items: [],
          totals: { beatz, xp, coins: 0 },
        });
      } else if (targetPublished && !options.silent) {
        toast('Nivel publicado.', 'success');
      }
      setAutosaveBlocked(null);
      lastAutosaveFailRef.current = '';
      if (!options.silent) {
        try {
          await onSaved();
          await onReloadProjects();
        } catch { /* refrescar biblioteca no debe invalidar el guardado */ }
      }
      if (options.closeAfter) onClose();
      return true;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'No se pudo guardar el nivel.';
      if (options.silent) {
        setAutosaveBlocked(message);
        lastAutosaveFailRef.current = currentFp;
      } else {
        toast(message, 'error');
        if (/filtro de contenido|content_blocked/i.test(message)) setPanelTab('project');
      }
      return false;
    } finally {
      busyRef.current = null;
      setBusy(null);
    }
  }, [canOfficial, onClose, onReloadProjects, onSaved, toast, userId]);

  const saveToCloud = useCallback((options: { publish?: boolean; asCopy?: boolean; closeAfter?: boolean } = {}) => {
    return persistProject(options);
  }, [persistProject]);

  // Autoguardado 1 s después de cada cambio.
  useEffect(() => {
    if (!prefs.autosave || !userId || !dirty || busy) return;
    if (editorMode === 'record' && isRecording) return;
    const currentFp = fingerprint(project);
    if (lastAutosaveFailRef.current === currentFp) return;
    const timer = window.setTimeout(() => {
      if (busyRef.current) return;
      void persistProject({ silent: true });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [busy, dirty, editorMode, isRecording, persistProject, prefs.autosave, project, userId]);

  // Estado de guardado expuesto para la confirmación de salida del playtest (play/page.tsx).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const autosaveActive = Boolean(prefs.autosave);
    const unsaved = dirty && !autosaveActive;
    window.__muzicEditorHasUnsaved = () => dirty && !autosaveActive;
    window.dispatchEvent(new CustomEvent('muzic-editor-state', {
      detail: { unsaved, autosave: autosaveActive },
    }));
    return () => {
      delete window.__muzicEditorHasUnsaved;
    };
  }, [dirty, prefs.autosave]);

  // ── Salida / cambios sin guardar (modales propios, sin confirm del navegador) ──
  const requestLeaveAction = useCallback((action: () => void) => {
    if (!dirty) {
      action();
      return;
    }
    if (prefs.autosave && userId) {
      void (async () => {
        const ok = await persistProject({ silent: true });
        if (ok) {
          action();
          return;
        }
        pendingActionRef.current = action;
        setUnsavedOpen(true);
      })();
      return;
    }
    pendingActionRef.current = action;
    setUnsavedOpen(true);
  }, [dirty, persistProject, prefs.autosave, userId]);

  const handleNewProject = useCallback(() => {
    setProjectsOpen(false);
    requestLeaveAction(() => {
      resetProject(createEmptyProject(track));
      toast('Nuevo proyecto en blanco.', 'success');
    });
  }, [requestLeaveAction, resetProject, toast, track]);

  const handleClose = useCallback(() => {
    if (editorMode === 'record') {
      if (isRecording) stopRecording(false);
      setEditorMode('editor');
      return;
    }
    requestLeaveAction(() => {
      pausePlayback();
      onClose();
    });
  }, [editorMode, isRecording, onClose, pausePlayback, requestLeaveAction, stopRecording]);

  const loadDetail = useCallback((detail: CustomLevelDetail) => {
    if (detail.official && !canOfficial) {
      toast('No tienes permisos para editar niveles oficiales.', 'error');
      return;
    }
    resetProject(projectFromLevelDetail(detail, TRACKS_DATA));
    setCurrentTime(0);
    toast(`Proyecto “${detail.title}” cargado.`, 'success');
  }, [canOfficial, resetProject, toast]);

  const handleOpenProjectById = useCallback(async (id: string) => {
    if (!id) {
      handleNewProject();
      return;
    }
    if (id === projectRef.current.id) {
      setProjectsOpen(false);
      return;
    }
    setProjectsOpen(false);
    requestLeaveAction(() => {
      void (async () => {
        busyRef.current = 'load';
        setBusy('load');
        try {
          const detail = await onLoadProject(id);
          loadDetail(detail);
        } catch (cause) {
          toast(cause instanceof Error ? cause.message : 'No se pudo cargar el proyecto.', 'error');
        } finally {
          busyRef.current = null;
          setBusy(null);
        }
      })();
    });
  }, [handleNewProject, loadDetail, onLoadProject, requestLeaveAction, toast]);

  const handleImportFile = useCallback((file: File) => {
    if (file.size > 3_000_000) {
      toast('El archivo es demasiado grande (máximo 3 MB).', 'error');
      return;
    }
    requestLeaveAction(() => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = parseProjectFile(String(reader.result ?? ''), TRACKS_DATA);
        if (result.error || !result.project) {
          toast(result.error ?? 'No se pudo importar el archivo.', 'error');
          return;
        }
        resetProject(result.project);
        if (result.policy && !result.policy.ok) {
          setPanelTab('project');
          toast(`Archivo importado con ${result.policy.issues.length} alerta(s) de contenido. Revisa el filtro antes de guardar.`, 'error');
        } else {
          toast(`Archivo “${file.name}” importado.`, 'success');
        }
      };
      reader.onerror = () => toast('No se pudo leer el archivo.', 'error');
      reader.readAsText(file);
    });
  }, [requestLeaveAction, resetProject, toast]);

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) handleImportFile(file);
    event.target.value = '';
  };

  const handleUnsavedSaveAndLeave = useCallback(async () => {
    const action = pendingActionRef.current;
    if (!action) { setUnsavedOpen(false); return; }
    const ok = await persistProject({ silent: false });
    if (!ok) return;
    pendingActionRef.current = null;
    setUnsavedOpen(false);
    action();
  }, [persistProject]);

  const handleUnsavedDiscard = useCallback(() => {
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    setUnsavedOpen(false);
    action?.();
  }, []);

  const handleUnsavedCancel = useCallback(() => {
    pendingActionRef.current = null;
    setUnsavedOpen(false);
  }, []);

  const exportToPc = useCallback((kind: 'project' | 'chart' = 'project') => {
    const current = projectRef.current;
    const base = slugifyFile(current.title || track?.name || 'melodevyl');
    if (kind === 'project') {
      downloadText(`${base}.melodevyl.json`, exportProjectFile(current, TRACKS_DATA));
      toast('Proyecto descargado a tu PC (.melodevyl.json).', 'success');
    } else {
      const payload = buildLevelPayload(current, false);
      downloadText(`${base}.chart.json`, JSON.stringify(payload, null, 2));
      toast('Chart descargado a tu PC (.chart.json).', 'success');
    }
    setSaveMenuOpen(false);
  }, [toast, track?.name]);

  const handlePlaytestSaveDraft = useCallback(async () => {
    if (!userId) {
      toast('Inicia sesión para probar el nivel en el juego.', 'error');
      return;
    }
    const current = projectRef.current;
    const scan = projectPolicyScan(current);
    if (!scan.ok) {
      setPanelTab('project');
      toast(`Filtro de contenido: ${scan.categories.map(policyCategoryLabel).join(', ')}. Edita el texto marcado antes de probar en el juego.`, 'error');
      return;
    }
    if (!current.title.trim()) {
      setPanelTab('project');
      toast('Ponle un título a tu nivel antes de probarlo.', 'error');
      return;
    }
    if (!current.notes.length) {
      toast('Añade al menos una flecha antes de probar en el juego.', 'error');
      return;
    }
    if (dirty) {
      const ok = await saveToCloud({ publish: false });
      if (!ok) return;
    }
    const detail = buildDraftDetail(projectRef.current, TRACKS_DATA, userId);
    pausePlayback();
    onPlaytest(detail);
  }, [dirty, onPlaytest, pausePlayback, saveToCloud, toast, userId]);

  // ── Atajos de teclado (configurables) ──────────────────────────────────────
  useEffect(() => {
    if (suspended) return;
    const modalOpen = configOpen || skinPickerOpen || projectsOpen || songLibraryOpen || albumsOpen || skeletonModalOpen || resetSlotOpen || unsavedOpen;
    if (modalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      if (editorMode === 'record') return;
      if (editorMode === 'editor' && selectedElement && !configOpen && !skinPickerOpen && !projectsOpen && !songLibraryOpen && !albumsOpen && !skeletonModalOpen && !resetSlotOpen && !unsavedOpen) {
        const step = event.shiftKey ? 10 : event.ctrlKey || event.metaKey ? 1 : 2;
        let dx = 0; let dy = 0; let rotDelta = 0; let scaleMul = 1;
        if (event.key === 'ArrowLeft') dx = -step;
        else if (event.key === 'ArrowRight') dx = step;
        else if (event.key === 'ArrowUp') dy = -step;
        else if (event.key === 'ArrowDown') dy = step;
        else if (event.key === '[') rotDelta = event.shiftKey ? -15 : -5;
        else if (event.key === ']') rotDelta = event.shiftKey ? 15 : 5;
        else if (event.key === '+' || event.key === '=') scaleMul = 1.05;
        else if (event.key === '-' || event.key === '_') scaleMul = 0.95;
        if (dx !== 0 || dy !== 0) {
          event.preventDefault();
          updateElement(selectedElement.id, { x: round3(selectedElement.x + dx), y: round3(selectedElement.y + dy) }, `nudge-${selectedElement.id}`);
          return;
        }
        if (rotDelta !== 0) {
          event.preventDefault();
          updateElement(selectedElement.id, { rotation: round3(selectedElement.rotation + rotDelta) }, `nudge-rot-${selectedElement.id}`);
          return;
        }
        if (scaleMul !== 1) {
          event.preventDefault();
          updateElement(selectedElement.id, { scale: round3(Math.max(0.05, selectedElement.scale * scaleMul)) }, `nudge-scale-${selectedElement.id}`);
          return;
        }
      }
      const shortcuts = prefs.shortcuts;
      if (matchesShortcut(event, shortcuts.save)) {
        event.preventDefault();
        void persistProject({ publish: false });
        return;
      }
      if (matchesShortcut(event, shortcuts.play)) {
        event.preventDefault();
        togglePlayback();
        return;
      }
      if (editorMode !== 'editor') return;
      if (matchesShortcut(event, shortcuts.undo)) {
        event.preventDefault();
        undo();
        return;
      }
      if (matchesShortcut(event, shortcuts.redo)) {
        event.preventDefault();
        redo();
        return;
      }
      if (matchesShortcut(event, shortcuts.delete)) {
        event.preventDefault();
        deleteSelection();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.code === 'KeyC') {
        event.preventDefault();
        copySelection();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.code === 'KeyV') {
        event.preventDefault();
        pasteSelection();
        return;
      }
      if ((event.ctrlKey || event.metaKey) && !event.altKey && event.code === 'KeyA') {
        event.preventDefault();
        if (timelineTab === 'arrows') {
          selectNotes(new Set(projectRef.current.notes.map((note) => noteKey(note))));
        } else if (timelineTab === 'events') {
          selectEvents(new Set(projectRef.current.events.map((event) => event.id ?? '').filter(Boolean)));
        } else if (selectedElement) {
          setSelectedKeyframeIndices(new Set(selectedElement.keyframes.map((_, index) => index)));
        }
        return;
      }
      if (matchesShortcut(event, shortcuts.select)) { setTool('select'); return; }
      if (matchesShortcut(event, shortcuts.zoom)) { setTool('zoom'); return; }
      if (matchesShortcut(event, shortcuts.hand)) { setTool('hand'); return; }
      if (matchesShortcut(event, shortcuts.tap)) { setTool('tap'); return; }
      if (matchesShortcut(event, shortcuts.hold)) { setTool('hold'); return; }
      if (matchesShortcut(event, shortcuts.mine)) { setTool('mine'); setTimelineTab('arrows'); return; }
      if (matchesShortcut(event, shortcuts.keyframe)) { addKeyframe(); return; }
      if (event.code === 'Escape') {
        setSaveMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    addKeyframe, albumsOpen, configOpen, copySelection, deleteSelection, editorMode, pasteSelection, persistProject, prefs.shortcuts,
    projectsOpen, redo, resetSlotOpen, saveMenuOpen, selectEvents, selectNotes, skeletonModalOpen, skinPickerOpen, songLibraryOpen, selectedElement, suspended, timelineTab, togglePlayback, undo, unsavedOpen,
  ]);

  const stepTime = useCallback((direction: 1 | -1) => {
    const step = (60 / Math.max(40, projectRef.current.bpm)) * preset.snapBeats;
    seekTo(currentTimeRef.current + direction * Math.max(step, 0.05));
  }, [preset.snapBeats, seekTo]);

  const handleScrubTime = useCallback((time: number) => {
    seekTo(time);
  }, [seekTo]);

  const chooseTool = useCallback((nextTool: EditorTool) => {
    setTool(nextTool);
    if (editorMode === 'preview') setEditorMode('editor');
    if (nextTool === 'mine') setTimelineTab('arrows');
  }, [editorMode]);

  // ── Ventanas flotantes: medición, plantillas y autoajuste ──────────────────
  useEffect(() => {
    if (suspended) return;
    const el = workspaceRef.current;
    if (!el || editorMode !== 'editor') return;
    const measure = () => {
      if (el.clientWidth <= 0 || el.clientHeight <= 0) return;
      const w = Math.max(320, el.clientWidth);
      const h = Math.max(360, el.clientHeight);
      setWorkspaceSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [editorMode, suspended]);

  useEffect(() => {
    if (suspended || editorMode !== 'editor') return;
    const width = workspaceSize.width;
    const height = workspaceSize.width < 980 ? Math.max(workspaceSize.height, 980) : workspaceSize.height;
    const template = prefs.template === 'libre' ? 'completo' : prefs.template;
    if (!rectsInitializedRef.current) {
      rectsInitializedRef.current = true;
      setWindowRects(layoutWindowRects(width, height, template));
      return;
    }
    const docked = layoutDockedRects(width, height, template, {
      visible: prefs.windowsVisible,
      floating: floatingWindows,
      roles: windowRoles,
    });
    setWindowRects((prev) => {
      const next = { ...prev };
      for (const id of ['preview', 'timeline', 'inspector', 'tools'] as EditorWindowId[]) {
        if (floatingWindows[id]) {
          next[id] = clampRect(prev[id], { width, height });
        } else if (docked[id]) {
          next[id] = { ...docked[id]!, z: prev[id]?.z ?? docked[id]!.z };
        }
      }
      return next;
    });
  }, [editorMode, prefs.template, prefs.windowsVisible, suspended, workspaceSize.height, workspaceSize.width, floatingWindows, windowRoles]);

  const focusWindow = useCallback((id: EditorWindowId) => {
    setWindowRects((prev) => {
      const maxZ = Math.max(...Object.values(prev).map((rect) => rect.z));
      if (prev[id].z === maxZ) return prev;
      return { ...prev, [id]: { ...prev[id], z: maxZ + 1 } };
    });
  }, []);

  const handleWindowChange = useCallback((id: EditorWindowId, rect: WindowRect) => {
    layoutDirtyRef.current = true;
    setWindowRects((prev) => ({ ...prev, [id]: { ...rect, z: prev[id].z } }));
    setFloatingWindows((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  }, []);

  const toggleFloatingWindow = useCallback((id: EditorWindowId) => {
    setFloatingWindows((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const dockWindow = useCallback((id: EditorWindowId, zone: WindowDockZone) => {
    const targetRole: EditorWindowId = zone === 'left' ? 'tools' : zone === 'right' ? 'inspector' : zone === 'top' ? 'preview' : 'timeline';
    setWindowRoles((prev) => {
      const currentRole = prev[id] ?? id;
      if (currentRole === targetRole) return prev;
      const occupant = (Object.keys(prev) as EditorWindowId[]).find((win) => win !== id && prev[win] === targetRole);
      const next = { ...prev, [id]: targetRole };
      if (occupant) next[occupant] = currentRole;
      return next;
    });
    setFloatingWindows((prev) => ({ ...prev, [id]: false }));
  }, []);

  const applyTemplate = useCallback((template: EditorLayoutTemplate) => {
    layoutDirtyRef.current = false;
    setFloatingWindows({});
    setWindowRoles({ preview: 'preview', timeline: 'timeline', inspector: 'inspector', tools: 'tools' });
    setWindowRects(layoutWindowRects(workspaceSize.width, workspaceSize.width < 980 ? Math.max(workspaceSize.height, 980) : workspaceSize.height, template));
    const visibility = template === 'preview-timeline'
      ? { preview: true, timeline: true, inspector: false, tools: true }
      : { preview: true, timeline: true, inspector: true, tools: true };
    setPrefs((prev) => {
      const next = { ...prev, template, windowsVisible: visibility };
      try { saveEditorPrefs(next); } catch { /* noop */ }
      return next;
    });
  }, [workspaceSize.height, workspaceSize.width]);

  const autoAdjustWindows = useCallback(() => {
    layoutDirtyRef.current = false;
    const template: EditorLayoutTemplate = prefs.template === 'libre' ? 'completo' : prefs.template;
    setFloatingWindows({});
    setWindowRoles({ preview: 'preview', timeline: 'timeline', inspector: 'inspector', tools: 'tools' });
    setWindowRects(layoutWindowRects(workspaceSize.width, workspaceSize.width < 980 ? Math.max(workspaceSize.height, 980) : workspaceSize.height, template));
    toast('Ventanas encajadas y autoajustadas al área de trabajo.', 'success');
  }, [prefs.template, toast, workspaceSize.height, workspaceSize.width]);

  const toggleWindowVisible = useCallback((id: EditorWindowId, value: boolean) => {
    patchPrefs({ windowsVisible: { ...prefs.windowsVisible, [id]: value } });
  }, [patchPrefs, prefs.windowsVisible]);

  // ── Canciones ──────────────────────────────────────────────────────────────
  const selectOfficialTrack = useCallback((nextTrack: Track) => {
    pausePlayback();
    setCurrentTime(0);
    currentTimeRef.current = 0;
    setSelectedNoteKey(null);
    setSelectedNoteKeys(new Set());
    setSelectedEventIds(new Set());
    setSelectedKeyframeIndices(new Set());
    setPlaybackKey((value) => value + 1);
    applyChange({
      trackId: nextTrack.id,
      bpm: nextTrack.bpm,
      difficulty: nextTrack.difficulty,
      complexity: complexityForDifficulty(nextTrack.difficulty),
      durationSec: nextTrack.duration_sec,
      audioUrl: '',
      artist: 'MuzicMania',
      artistUserId: null,
      artistLocked: true,
      chartSpeed: COMPLEXITY_PRESETS[complexityForDifficulty(nextTrack.difficulty)]?.speed ?? 1,
      trackSpeed: 1,
      difficultyRating: nextTrack.difficulty === 'Unclassified' ? 0 : undefined,
    });
    toast(`Canción oficial seleccionada: ${nextTrack.name}.`, 'success');
  }, [applyChange, pausePlayback, toast]);

  const projectOptionsForModal = useMemo<CustomLevelSummary[]>(() => {
    const list = [...ownedLevels];
    if (project.id && !list.some((level) => level.id === project.id)) {
      list.unshift({
        id: project.id,
        user_id: userId ?? '',
        title: project.title || 'Proyecto actual',
        description: project.description,
        track_id: project.trackId,
        difficulty: project.difficulty,
        bpm: project.bpm,
        chart_offset: project.chartOffset,
        status: project.status,
        archived: project.archived,
        plays: 0,
        likes: 0,
        created_at: project.createdAt ?? new Date().toISOString(),
        updated_at: project.updatedAt ?? new Date().toISOString(),
        published_at: project.publishedAt,
        official: project.official,
        official_slot: project.officialSlot,
        artist: project.artist,
        artist_user_id: project.artistUserId,
        album_id: project.albumId,
        audio_url: project.audioUrl || null,
        cover_url: project.coverUrl || null,
        disc_url: project.discUrl || null,
        duration_sec: project.durationSec,
      });
    }
    return list;
  }, [ownedLevels, project, userId]);

  const activeToolLabel = useMemo(() => TOOL_SHORTCUTS.find((entry) => entry.tool === tool)?.label ?? tool, [tool]);
  const shortcutIdByTool: Partial<Record<EditorTool, EditorShortcutId>> = {
    select: 'select', zoom: 'zoom', hand: 'hand', tap: 'tap', hold: 'hold', mine: 'mine',
  };
  const previewSkinName = getArrowSkin(prefs.previewSkin)?.name ?? 'Clásica';
  const statusLabel = project.id ? (project.status === 'published' ? 'Publicado' : 'Borrador') : 'Nuevo sin guardar';
  const resendArtistCertificate = useCallback(async () => {
    if (!project.id) {
      toast('Guarda el nivel primero para emitir el certificado de artista.', 'error');
      return;
    }
    if (!project.artistUserId) {
      toast('Enlaza una cuenta de artista antes de reenviar el certificado.', 'error');
      return;
    }
    try {
      const response = await authedFetch('/api/artist-mentions', {
        method: 'POST',
        body: JSON.stringify({ action: 'resend', level_id: project.id }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; already?: boolean };
      if (!response.ok) throw new Error(body.error || 'No se pudo reenviar el certificado.');
      toast(body.already ? 'El artista ya aceptó este certificado.' : 'Notificación de certificado de artista reenviada.', 'success');
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo reenviar el certificado.', 'error');
    }
  }, [project.artistUserId, project.id, toast]);

  const selectedTake = selectedTakeId ? project.recordings.find((take) => take.id === selectedTakeId) ?? null : null;
  const recordViewProject = useMemo<EditorProjectState>(() => ({
    ...project,
    notes: isRecording ? recordedNotes : selectedTake ? selectedTake.notes : project.notes,
  }), [isRecording, project, recordedNotes, selectedTake]);

  const takeOptions: SelectOption<string>[] = useMemo(() => [
    { value: '', label: `Tomas guardadas (${project.recordings.length})…`, icon: 'record' },
    ...project.recordings.map((take) => ({
      value: take.id,
      label: take.label,
      description: `${take.notes.length} flechas`,
      icon: 'save' as const,
    })),
  ], [project.recordings]);

  const skeletonPreset = COMPLEXITY_PRESETS[skeletonComplexity] ?? COMPLEXITY_PRESETS.normal;
  const EDITOR_SWATCHES = ['#ffffff', '#22d3ee', '#a855f7', '#ff33cc', '#f472b6', '#facc15', '#fb923c', '#34d399', '#ef4444', '#94a3b8'];
  const activeLayerForTools = activeLayerId ? project.scene.layers.find((layer) => layer.id === activeLayerId) ?? null : null;
  const applyBrushPreset = (preset: 'fine' | 'medium' | 'thick' | 'neon') => {
    setBrushPreset(preset);
    const map = { fine: { strokeWidth: 2, opacity: 1 }, medium: { strokeWidth: 6, opacity: 1 }, thick: { strokeWidth: 14, opacity: 0.92 }, neon: { strokeWidth: 10, opacity: 1 } };
    setShapeDefaults((prev) => ({ ...prev, ...map[preset], strokeEnabled: true }));
  };
  const renderSwatches = () => (
    <div className="flex items-center gap-0.5">
      {EDITOR_SWATCHES.map((swatch) => (
        <button
          key={swatch}
          type="button"
          title={swatch}
          aria-label={`Color ${swatch}`}
          onClick={() => setShapeDefaults((prev) => ({ ...prev, color: swatch }))}
          className={`h-3.5 w-3.5 rounded-sm border transition hover:scale-110 ${shapeDefaults.color.toLowerCase() === swatch ? 'border-white ring-1 ring-white/70' : 'border-white/20'}`}
          style={{ backgroundColor: swatch }}
        />
      ))}
    </div>
  );
  const renderToolProperties = () => {
    if (tool === 'shape') {
      return (
        <>
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Figura
            <select value={shapeDefaults.type} onChange={(e) => setShapeDefaults((prev) => ({ ...prev, type: e.target.value as EditorElement['kind'] }))} className={`h-7 rounded-lg border px-1.5 text-[8px] font-bold ${theme.input}`}>
              <option value="shape">Polígono</option>
              <option value="polygon">Polígono irregular</option>
              <option value="star">Estrella</option>
              <option value="rect">Rectángulo</option>
              <option value="circle">Círculo</option>
              <option value="triangle">Triángulo</option>
              <option value="diamond">Rombo</option>
              <option value="ring">Anillo</option>
              <option value="line">Línea</option>
            </select>
          </label>
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Lados
            <input type="number" min={3} max={64} value={shapeDefaults.sides} onChange={(e) => setShapeDefaults((prev) => ({ ...prev, sides: Math.max(3, Math.min(64, Math.round(Number(e.target.value) || 5))) }))} className={`h-7 w-12 rounded-lg border px-1.5 text-[8px] ${theme.input}`} />
          </label>
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Color
            <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(shapeDefaults.color) ? shapeDefaults.color : '#f472b6'} onChange={(e) => setShapeDefaults((prev) => ({ ...prev, color: e.target.value }))} className={`h-7 w-9 rounded-lg border ${theme.input}`} />
          </label>
          {renderSwatches()}
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Grosor
            <input type="number" min={0} max={60} step={0.5} value={shapeDefaults.strokeWidth} onChange={(e) => setShapeDefaults((prev) => ({ ...prev, strokeWidth: Math.max(0, Number(e.target.value) || 0) }))} className={`h-7 w-12 rounded-lg border px-1.5 text-[8px] ${theme.input}`} />
          </label>
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Opacidad
            <input type="number" min={0} max={1} step={0.05} value={shapeDefaults.opacity} onChange={(e) => setShapeDefaults((prev) => ({ ...prev, opacity: Math.max(0, Math.min(1, Number(e.target.value) || 0)) }))} className={`h-7 w-12 rounded-lg border px-1.5 text-[8px] ${theme.input}`} />
          </label>
          <button type="button" onClick={() => setShapeDefaults((prev) => ({ ...prev, fillEnabled: !prev.fillEnabled }))} className={`h-7 rounded-lg border px-2 text-[7px] font-black uppercase tracking-wider ${shapeDefaults.fillEnabled ? theme.activeChip : theme.button}`}>Relleno</button>
          <button type="button" onClick={() => setShapeDefaults((prev) => ({ ...prev, strokeEnabled: !prev.strokeEnabled }))} className={`h-7 rounded-lg border px-2 text-[7px] font-black uppercase tracking-wider ${shapeDefaults.strokeEnabled ? theme.activeChip : theme.button}`}>Contorno</button>
        </>
      );
    }
    if (tool === 'pen' || tool === 'brush') {
      return (
        <>
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Color
            <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(shapeDefaults.color) ? shapeDefaults.color : '#22d3ee'} onChange={(e) => setShapeDefaults((prev) => ({ ...prev, color: e.target.value }))} className={`h-7 w-9 rounded-lg border ${theme.input}`} />
          </label>
          {renderSwatches()}
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Grosor
            <input type="number" min={1} max={60} step={0.5} value={shapeDefaults.strokeWidth} onChange={(e) => setShapeDefaults((prev) => ({ ...prev, strokeWidth: Math.max(1, Number(e.target.value) || 1) }))} className={`h-7 w-12 rounded-lg border px-1.5 text-[8px] ${theme.input}`} />
          </label>
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Opacidad
            <input type="number" min={0} max={1} step={0.05} value={shapeDefaults.opacity} onChange={(e) => setShapeDefaults((prev) => ({ ...prev, opacity: Math.max(0, Math.min(1, Number(e.target.value) || 0)) }))} className={`h-7 w-12 rounded-lg border px-1.5 text-[8px] ${theme.input}`} />
          </label>
          {tool === 'brush' && (
            <div className="flex items-center gap-1">
              <span className={`text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>Pincel</span>
              {(['fine', 'medium', 'thick', 'neon'] as const).map((preset) => (
                <button key={preset} type="button" onClick={() => applyBrushPreset(preset)} className={`h-7 rounded-lg border px-2 text-[7px] font-black uppercase tracking-wider ${brushPreset === preset ? theme.activeChip : theme.button}`}>
                  {preset === 'fine' ? 'Fino' : preset === 'medium' ? 'Medio' : preset === 'thick' ? 'Grueso' : 'Neón'}
                </button>
              ))}
            </div>
          )}
          {tool === 'pen' && (
            <button type="button" onClick={() => setShapeDefaults((prev) => ({ ...prev, fillEnabled: !prev.fillEnabled }))} className={`h-7 rounded-lg border px-2 text-[7px] font-black uppercase tracking-wider ${shapeDefaults.fillEnabled ? theme.activeChip : theme.button}`}>Relleno</button>
          )}
          <span className={`text-[7px] font-bold uppercase tracking-wider ${theme.faint}`}>La pluma se ajusta a nodos vectoriales; el pincel pinta libre</span>
        </>
      );
    }
    if (tool === 'fill') {
      return (
        <>
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Color
            <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(shapeDefaults.color) ? shapeDefaults.color : '#22d3ee'} onChange={(e) => setShapeDefaults((prev) => ({ ...prev, color: e.target.value }))} className={`h-7 w-9 rounded-lg border ${theme.input}`} />
          </label>
          {renderSwatches()}
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Tolerancia
            <input type="number" min={0} max={100} step={1} value={fillTolerance} onChange={(e) => setFillTolerance(Math.max(0, Math.min(100, Number(e.target.value) || 0)))} className={`h-7 w-12 rounded-lg border px-1.5 text-[8px] ${theme.input}`} />
          </label>
          <span className={`text-[7px] font-bold uppercase tracking-wider ${theme.faint}`}>Rellena la capa actual: {activeLayerForTools?.name ?? 'sin capa activa'}</span>
        </>
      );
    }
    if (tool === 'wand') {
      return (
        <>
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Tolerancia
            <input type="range" min={0} max={100} step={1} value={wandTolerance} onChange={(e) => setWandTolerance(Number(e.target.value) || 0)} className="w-28 accent-cyan-400" aria-label="Tolerancia de color de la varita" />
            <span className="w-8 tabular-nums text-[8px]">{wandTolerance}%</span>
          </label>
          <span className={`text-[7px] font-bold uppercase tracking-wider ${theme.faint}`}>Selecciona todos los elementos con color similar</span>
        </>
      );
    }
    if (tool === 'eraser') {
      return (
        <>
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Radio
            <input type="number" min={6} max={90} step={1} value={eraseRadius} onChange={(e) => setEraseRadius(Math.max(6, Math.min(90, Number(e.target.value) || 22)))} className={`h-7 w-14 rounded-lg border px-1.5 text-[8px] ${theme.input}`} />
            px
          </label>
          <span className={`text-[7px] font-bold uppercase tracking-wider ${theme.faint}`}>Clic o arrastra para borrar puntos vectoriales o elementos de la capa activa</span>
        </>
      );
    }
    if (tool === 'select' || tool === 'lasso') {
      return (
        <>
          <button type="button" onClick={() => patchPrefs({ gridEnabled: !prefs.gridEnabled })} className={`h-7 rounded-lg border px-2 text-[7px] font-black uppercase tracking-wider ${prefs.gridEnabled ? theme.activeChip : theme.button}`}>Cuadrícula</button>
          <button type="button" onClick={() => { const next = !(prefs.snapPixel || prefs.snapElement || prefs.snapVector || prefs.snapGrid); patchPrefs({ snapPixel: next, snapElement: next, snapVector: next, snapGrid: next }); }} className={`h-7 rounded-lg border px-2 text-[7px] font-black uppercase tracking-wider ${(prefs.snapPixel || prefs.snapElement || prefs.snapVector || prefs.snapGrid) ? theme.activeChip : theme.button}`}>Imán</button>
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Cuadrícula
            <input type="number" min={4} max={240} value={prefs.gridSize} onChange={(e) => patchPrefs({ gridSize: Math.max(4, Math.min(240, Number(e.target.value) || 40)) })} className={`h-7 w-12 rounded-lg border px-1.5 text-[8px] ${theme.input}`} />
            px
          </label>
          <span className={`text-[7px] font-bold uppercase tracking-wider ${theme.faint}`}>Shift: multiselección · doble clic: entrar al grupo · clic derecho: opciones</span>
        </>
      );
    }
    return (
      <>
        <span className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-wider ${theme.chip}`}>Snap {preset.snapBeats} beats</span>
        <span className={`text-[7px] font-bold uppercase tracking-wider ${theme.faint}`}>Coloca la flecha exactamente donde hagas clic en el carril</span>
      </>
    );
  };
  const playbackBar = (
    <div className={`flex flex-wrap items-center justify-center gap-1.5 border-t px-2 py-1.5 ${theme.borderSoft}`}>
      <div className="flex items-center gap-0.5">
        <button type="button" title="Volver al inicio" onClick={() => seekTo(0)} className={`grid h-7 w-7 place-items-center rounded-xl border ${theme.button}`}><EditorIcon name="skipBack" size={11} /></button>
        <button type="button" title="Retroceder un paso" onClick={() => stepTime(-1)} className={`grid h-7 w-7 place-items-center rounded-xl border ${theme.button}`}><EditorIcon name="chevronRight" size={11} className="rotate-180" /></button>
        <button type="button" title="Reproducir / Pausar" onClick={togglePlayback} className={`inline-flex h-7 items-center gap-1 rounded-xl border px-3 text-[8px] font-black uppercase tracking-widest transition ${theme.buttonPrimary}`}>
          <EditorIcon name={isPlaying ? 'pause' : 'play'} size={11} /> {isPlaying ? 'Pausa' : 'Play'}
        </button>
        <button type="button" title="Avanzar un paso" onClick={() => stepTime(1)} className={`grid h-7 w-7 place-items-center rounded-xl border ${theme.button}`}><EditorIcon name="chevronRight" size={11} /></button>
        <button type="button" title="Detener y volver al inicio" onClick={() => { pausePlayback(); seekTo(0); }} className={`grid h-7 w-7 place-items-center rounded-xl border ${theme.button}`}><EditorIcon name="stop" size={11} /></button>
      </div>
      <div className={`rounded-xl border px-2 py-1 text-[10px] font-black tabular-nums ${theme.cardSoft} ${theme.text}`}>
        {formatTimePrecise(currentTime)} <span className={`text-[7px] font-bold ${theme.faint}`}>/ {formatTimePrecise(duration)}</span>
      </div>
      <span className={`hidden items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest md:inline-flex ${theme.chip}`} style={{ color: preset.color }}>
        <EditorIcon name={DIFFICULTY_META[project.difficulty]?.icon ?? 'difficultyNormal'} size={10} /> {preset.short} · snap {preset.snapBeats}
      </span>
      <button type="button" onClick={() => setSkinPickerOpen(true)} title="Abrir inventario de flechas para la vista previa del editor" className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${theme.chip}`}>
        <EditorIcon name="skin" size={11} /> Flechas preview <span className="opacity-60">· {previewSkinName}</span>
      </button>
      <button type="button" onClick={() => patchPrefs({ botPreview: !prefs.botPreview })} title="Bot de preview: al dar Play presiona las flechas; si está apagado no presiona y falla" className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${prefs.botPreview ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-300' : theme.button}`}>
        <EditorIcon name="gamepad" size={11} /> Bot {prefs.botPreview ? 'ON' : 'OFF'}
      </button>
    </div>
  );

  return (
    <div
      className={`space-y-2 rounded-[1.5rem] border p-2 md:p-2.5 ${theme.shell} ${theme.border}`}
      onDragOver={(event) => { event.preventDefault(); setDropActive(true); }}
      onDragLeave={() => setDropActive(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDropActive(false);
        const file = event.dataTransfer.files?.[0];
        if (file) handleImportFile(file);
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.melodevyl,.chart.json,application/json"
        onChange={handleFileInputChange}
        className="hidden"
        aria-hidden="true"
      />

      {/* ── MODO GRABACIÓN: interfaz normal del lienzo, sin toolbar/inspectores/timeline ── */}
      {editorMode === 'record' ? (
        <div className="space-y-2">
          <div className={`flex flex-wrap items-center gap-2 rounded-2xl border p-2 ${theme.card}`}>
            <button
              type="button"
              onClick={() => {
                if (isRecording) stopRecording(false);
                pausePlayback();
                setEditorMode('editor');
              }}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}
            >
              <EditorIcon name="chevronRight" size={11} className="rotate-180" /> Volver al editor
            </button>
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-rose-400/40 bg-rose-500/15 text-rose-300">
                <EditorIcon name="record" size={14} />
              </span>
              <div className="min-w-0">
                <p className={`truncate text-[10px] font-black uppercase tracking-widest ${theme.text}`}>
                  Modo grabación · {project.title || track?.name || 'Canción'}
                </p>
                <p className={`truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>
                  {isRecording ? (recordPaused ? 'Grabación en pausa' : 'Grabando · pulsa las flechas al ritmo') : 'Listo para grabar una toma'}
                  {' '}· teclas {editorKeys.map((code) => keyLabel(code)).join(' / ')}
                </p>
              </div>
            </div>
            <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${isRecording ? 'border-rose-400/40 bg-rose-500/15 text-rose-300' : theme.chip}`}>
              {recordedNotes.length} flecha(s) en toma
            </span>
          </div>

          <div className={`flex flex-wrap items-center gap-2 rounded-2xl border border-rose-400/25 p-2 ${theme.card}`}>
            <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
              Desde
              <span className="w-[92px]">
                <NumberInput value={recordFrom} min={0} max={Math.max(0, duration)} step={0.5} suffix="s" theme={theme} onChange={(value) => setRecordFrom(Math.max(0, value))} />
              </span>
            </label>
            <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
              Hasta
              <span className="w-[92px]">
                <NumberInput value={recordTo} min={0} max={Math.max(0, duration)} step={0.5} suffix="s" theme={theme} onChange={(value) => setRecordTo(Math.max(0, value))} />
              </span>
              <span className="opacity-60">(0 = final)</span>
            </label>
            {!isRecording ? (
              <button
                type="button"
                onClick={startRecording}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-500/20 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-rose-200 transition hover:bg-rose-500/30"
              >
                <EditorIcon name="record" size={11} /> Grabar
              </button>
            ) : (
              <>
                {recordPaused ? (
                  <button type="button" onClick={resumeRecording} className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-400/15 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-emerald-200">
                    <EditorIcon name="play" size={11} /> Reanudar
                  </button>
                ) : (
                  <button type="button" onClick={pauseRecording} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-400/15 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-amber-200">
                    <EditorIcon name="pause" size={11} /> Pausar
                  </button>
                )}
                <button type="button" onClick={() => stopRecording(false)} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest ${theme.button}`}>
                  <EditorIcon name="stop" size={11} /> Detener y guardar
                </button>
                <button type="button" onClick={() => stopRecording(true)} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>
                  <EditorIcon name="close" size={11} /> Descartar toma
                </button>
              </>
            )}
            {project.recordings.length > 0 && (
              <>
                <div className="w-[220px] max-w-full">
                  <SelectMenu
                    value={selectedTakeId ?? ''}
                    options={takeOptions}
                    onChange={(value) => setSelectedTakeId(value || null)}
                    theme={theme}
                    compact
                    ariaLabel="Tomas guardadas del proyecto"
                  />
                </div>
                {selectedTake && (
                  <>
                    <button type="button" onClick={() => applyTakeToChart(selectedTake)} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest ${theme.buttonPrimary}`}>
                      <EditorIcon name="check" size={11} /> Aplicar toma al chart
                    </button>
                    <button type="button" onClick={() => deleteTake(selectedTake.id)} className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>
                      <EditorIcon name="trash" size={11} /> Eliminar
                    </button>
                  </>
                )}
              </>
            )}
            <span className={`ml-auto text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>
              {formatTimePrecise(currentTime)} / {formatTimePrecise(duration)}
            </span>
          </div>

          <div className={`relative flex min-h-[360px] flex-1 items-center justify-center rounded-2xl border p-2 ${theme.border} ${theme.card}`} style={{ height: 'calc(100vh - 220px)', minHeight: 460 }}>
            <EditorCanvas
              project={recordViewProject}
              tracks={TRACKS_DATA}
              currentTime={currentTime}
              isPlaying={false}
              playbackKey={playbackKey}
              centerMode="preview"
              tool="select"
              selectedElementId={null}
              selectedNoteKey={null}
              dark={darkMode}
              previewSkin={prefs.previewSkin}
              botMode={false}
              keyMap={keyMap}
              onSelectElement={() => undefined}
              onSelectNote={() => undefined}
              onBeginGesture={() => undefined}
              onUpdateElement={() => undefined}
              onPlaceElement={() => undefined}
              onPlaceNote={() => undefined}
            />
            {livePresses.length > 0 && (
              <div className="pointer-events-none absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5">
                {[0, 1, 2, 3].map((lane) => {
                  const active = livePresses.some((press) => press.lane === lane && performance.now() - press.at < 260);
                  return (
                    <span
                      key={lane}
                      className={`grid h-7 w-7 place-items-center rounded-lg border text-[10px] font-black transition ${active ? 'scale-110 border-cyan-300 bg-cyan-400/20 text-cyan-100' : 'border-white/10 bg-black/40 text-white/30'}`}
                    >
                      {['←', '↓', '↑', '→'][lane]}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Barra de archivo / proyecto */}
          <div className={`flex flex-wrap items-center gap-1.5 rounded-2xl border p-1.5 ${theme.card}`}>
            <button
              type="button"
              onClick={handleClose}
              title="Volver a la biblioteca de Melodevyls"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}
            >
              <EditorIcon name="chevronRight" size={11} className="rotate-180" /> Salir
            </button>
            <div className="mx-0.5 hidden h-6 w-px bg-current opacity-15 sm:block" />
            <div className="min-w-[140px] max-w-[250px] flex-1">
              <div className="flex items-center gap-1.5">
                <p className={`truncate text-[11px] font-black ${theme.text}`}>{project.title || 'Sin título'}</p>
                <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest ${project.status === 'published' ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-500' : theme.chip}`}>
                  {statusLabel}
                </span>
                {savingStatusNode(dirty, busy, prefs.autosave, autosaveBlocked)}
              </div>
              <p className={`truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>
                {project.audioUrl ? (project.artist || 'Sin autor declarado') : 'MuzicMania'} · {project.audioUrl ? 'Audio propio' : track?.name ?? 'Canción'} · {project.bpm} BPM · {preset.label} · {project.notes.length} flechas
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <button type="button" title="Nuevo proyecto en blanco" onClick={handleNewProject} className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}>
                <EditorIcon name="plus" size={11} /> Nuevo
              </button>
              <button type="button" title="Abrir archivo exacto (.json / .melodevyl)" onClick={() => fileInputRef.current?.click()} className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}>
                <EditorIcon name="folder" size={11} /> Abrir
              </button>
              <button
                type="button"
                title="Lista de proyectos guardados"
                disabled={busy !== null}
                onClick={() => setProjectsOpen(true)}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${theme.button}`}
              >
                <EditorIcon name="project" size={11} /> Proyectos <EditorIcon name="chevronDown" size={9} />
              </button>
              <button
                type="button"
                title="Guardar en la nube"
                disabled={busy !== null}
                onClick={() => void saveToCloud({ publish: false })}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${theme.button}`}
              >
                <EditorIcon name="save" size={11} /> {busy === 'save' || busy === 'autosave' ? 'Guardando…' : 'Guardar'}
              </button>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.autosave}
                title="Autoguardado: guarda automáticamente 1 segundo después de cada cambio"
                onClick={() => patchPrefs({ autosave: !prefs.autosave })}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${prefs.autosave ? theme.activeChip : theme.chip}`}
              >
                <span className={`relative h-4 w-7 rounded-full border transition ${prefs.autosave ? 'border-cyan-300/60 bg-cyan-400/60' : theme.dark ? 'border-white/15 bg-white/10' : 'border-slate-300 bg-slate-200'}`}>
                  <span className={`absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-white transition-all ${prefs.autosave ? 'left-3.5' : 'left-0.5'}`} />
                </span>
                Auto {prefs.autosave ? 'ON' : 'OFF'}
              </button>
              <div className="relative">
                <button type="button" title="Guardar como…" disabled={busy !== null} onClick={() => setSaveMenuOpen((value) => !value)} className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${theme.button}`}>
                  <EditorIcon name="save" size={11} /> Guardar como <EditorIcon name="chevronDown" size={9} />
                </button>
                {saveMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setSaveMenuOpen(false)} aria-hidden="true" />
                    <div className={`absolute left-0 top-full z-50 mt-1.5 w-64 overflow-hidden rounded-xl border p-1 shadow-2xl ${theme.card}`}>
                      <button type="button" onClick={() => void saveToCloud({ publish: false, asCopy: true })} className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-[9px] font-bold transition ${theme.cardHover} ${theme.text}`}>
                        <EditorIcon name="copy" size={12} className="mt-0.5 shrink-0 opacity-60" />
                        <span>
                          <span className="block">Guardar copia en la nube</span>
                          <span className={`block text-[7px] font-normal ${theme.faint}`}>Crea un proyecto nuevo sin tocar el actual</span>
                        </span>
                      </button>
                      <button type="button" onClick={() => exportToPc('project')} className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-[9px] font-bold transition ${theme.cardHover} ${theme.text}`}>
                        <EditorIcon name="download" size={12} className="mt-0.5 shrink-0 opacity-60" />
                        <span>
                          <span className="block">Guardar en mi PC (.melodevyl.json)</span>
                          <span className={`block text-[7px] font-normal ${theme.faint}`}>Proyecto completo con capas, keyframes y eventos</span>
                        </span>
                      </button>
                      <button type="button" onClick={() => exportToPc('chart')} className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left text-[9px] font-bold transition ${theme.cardHover} ${theme.text}`}>
                        <EditorIcon name="file" size={12} className="mt-0.5 shrink-0 opacity-60" />
                        <span>
                          <span className="block">Exportar chart (.chart.json)</span>
                          <span className={`block text-[7px] font-normal ${theme.faint}`}>Formato de intercambio / respaldo</span>
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </div>
              <button type="button" title="Deshacer" disabled={history.past.length === 0} onClick={undo} className={`grid h-7 w-7 place-items-center rounded-xl border transition disabled:opacity-30 ${theme.button}`}>
                <EditorIcon name="undo" size={12} />
              </button>
              <button type="button" title="Rehacer" disabled={history.future.length === 0} onClick={redo} className={`grid h-7 w-7 place-items-center rounded-xl border transition disabled:opacity-30 ${theme.button}`}>
                <EditorIcon name="redo" size={12} />
              </button>
            </div>

            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPanelTab('project')}
                title="Abrir filtro de contenido en el panel Proyecto"
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${policy.ok ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-500' : 'border-rose-400/40 bg-rose-500/15 text-rose-500'}`}
              >
                <EditorIcon name={policy.ok ? 'check' : 'warning'} size={11} /> {policy.ok ? 'Contenido SFW' : `${policy.issues.length} alerta(s)`}
              </button>
              <button
                type="button"
                disabled={busy !== null || (!track && !project.audioUrl)}
                title="Probar el nivel jugable con el chart actual"
                onClick={handlePlaytestSaveDraft}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${theme.button}`}
              >
                <EditorIcon name="gamepad" size={11} /> Probar
              </button>
              <button
                type="button"
                title="Configuración del editor"
                onClick={() => setConfigOpen(true)}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}
              >
                <EditorIcon name="settings" size={11} /> Config
              </button>
              <button
                type="button"
                disabled={busy !== null || !userId}
                title={userId ? 'Publicar nivel' : 'Inicia sesión para publicar'}
                onClick={() => void saveToCloud({ publish: true })}
                className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${theme.buttonPrimary}`}
              >
                <EditorIcon name="upload" size={11} /> {busy === 'publish' ? 'Publicando…' : 'Publicar'}
              </button>
              {!userId && (
                <Link href="/login?redirect=/play" className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest ${theme.button}`}>
                  <EditorIcon name="lock" size={11} /> Iniciar sesión
                </Link>
              )}
            </div>
          </div>

          {/* Barra contextual de propiedades de la herramienta */}
          <div className={`flex flex-wrap items-center gap-1.5 rounded-2xl border px-2 py-1.5 ${theme.card}`}>
            <div className={`flex overflow-hidden rounded-xl border ${theme.border}`}>
              <button type="button" onClick={() => { setEditorMode('preview'); pausePlayback(); }} title="Modo preview: solo pantalla frontal" className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${editorMode === 'preview' ? theme.activeChip : `${theme.muted} hover:opacity-100`}`}>
                <EditorIcon name="eye" size={11} /> Preview
              </button>
              <button type="button" onClick={() => setEditorMode('editor')} title="Modo editor" className={`inline-flex items-center gap-1 border-l px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.border} ${editorMode === 'editor' ? theme.activeChip : `${theme.muted} hover:opacity-100`}`}>
                <EditorIcon name="edit" size={11} /> Editor
              </button>
            </div>
            <button type="button" onClick={() => { pausePlayback(); setEditorMode('record'); setCurrentTime(0); currentTimeRef.current = 0; setRecordPaused(false); }} title="Modo grabación" className="inline-flex items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-rose-300 transition hover:bg-rose-500/20">
              <EditorIcon name="record" size={11} /> Grabar
            </button>
            <div className="h-5 w-px bg-current opacity-15" />
            {editorMode === 'preview' ? (
              <span className={`text-[8px] font-bold uppercase tracking-widest ${theme.faint}`}>Preview del escenario · el reproductor está debajo del lienzo</span>
            ) : renderToolProperties()}
            {editorMode === 'preview' && (
              <button type="button" onClick={() => setEditorMode('editor')} className={`ml-auto inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}>
                <EditorIcon name="edit" size={11} /> Ir al editor
              </button>
            )}
          </div>

          {!policy.ok && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-1.5 text-[9px] font-bold text-rose-400">
              <EditorIcon name="warning" size={12} />
              <span className="font-black uppercase tracking-widest">Filtro NSFW/gore:</span>
              <span>{policy.issues.map((issue) => `${issue.field} (${issue.categories.map(policyCategoryLabel).join(', ')})`).join(' · ')}</span>
              <button type="button" onClick={() => setPanelTab('project')} className="ml-auto rounded-lg border border-rose-400/40 px-2 py-1 text-[8px] font-black uppercase tracking-widest">Revisar</button>
            </div>
          )}

          {/* ── MODO PREVIEW: solo pantalla frontal ── */}
          {editorMode === 'preview' ? (
            <div
              className={`relative flex items-center justify-center overflow-hidden rounded-2xl border p-2 ${theme.border} ${theme.card}`}
              style={{ height: 'calc(100vh - 190px)', minHeight: 500 }}
            >
              <div className="relative flex h-full w-full flex-col items-center justify-center gap-2">
                <div className="flex w-full shrink-0 flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex min-w-0 items-center gap-2">
                    {(project.coverUrl || track) && (
                      <img
                        src={project.coverUrl || (track ? trackCover(track.id) : '')}
                        alt=""
                        className="h-8 w-8 shrink-0 rounded-lg border border-white/10 object-cover"
                        onError={(event) => { event.currentTarget.style.display = 'none'; }}
                      />
                    )}
                    <div className="min-w-0">
                      <p className={`truncate text-[10px] font-black uppercase tracking-wider ${theme.text}`}>{project.title || track?.name || 'Canción'}</p>
                      <p className={`truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>{project.artist || track?.artist || '—'} · {project.audioUrl ? 'Audio propio' : track?.name ?? 'Canción'}</p>
                    </div>
                  </div>
                  <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${theme.activeChip}`}>
                    <EditorIcon name="eye" size={9} className="mr-1 inline" /> Preview · pantalla frontal
                  </span>
                </div>
                <div className="relative flex min-h-0 w-full flex-1 items-center justify-center">
                  <EditorCanvas
                    project={project}
                    tracks={TRACKS_DATA}
                    currentTime={currentTime}
                    isPlaying={isPlaying}
                    playbackKey={playbackKey}
                    centerMode="preview"
                    tool={tool}
                    selectedElementId={selectedElementId}
                    selectedElementIds={selectedElementIds}
                    selectedNoteKey={selectedNoteKey}
                    selectedNoteKeys={selectedNoteKeys}
                    dark={darkMode}
                    previewSkin={prefs.previewSkin}
                    botMode={prefs.botPreview}
                    keyMap={keyMap}
                    view={canvasView}
                    onViewChange={setCanvasView}
                    allowViewControls
                    onSelectElement={selectElement}
                    onSelectElements={selectElements}
                    onSelectNote={selectNote}
                    onSelectNotes={selectNotes}
                    onBeginGesture={beginGesture}
                    onUpdateElement={(id, patch) => updateElement(id, patch, `canvas-drag-${id}`)}
                    onResizeHold={resizeHold}
                    onDuplicateElement={duplicateElement}
                    onCopySelection={copySelection}
                    onPasteSelection={pasteSelection}
                    onDeleteSelection={deleteSelection}
                    onInvertSelection={invertSelection}
                    hasItemClipboard={Boolean(itemClipboard)}
                    onPlaceElement={addElement}
                    onPlaceNote={addNote}
                    onPlaceVectorPoint={placeVectorPoint}
                    onDeleteElement={deleteElement}
                    onUpdateGroup={updateGroup}
                    onEraseAt={eraseAt}
                    wandTolerance={wandTolerance}
                    activeColor={shapeDefaults.color}
                    activeLayerId={activeLayerId}
                    fillTolerance={fillTolerance}
                    gridEnabled={prefs.gridEnabled}
                    gridSize={prefs.gridSize}
                    snapSettings={{ pixel: prefs.snapPixel, element: prefs.snapElement, vector: prefs.snapVector, grid: prefs.snapGrid, threshold: prefs.alignThreshold }}
                    selectedHudPanel={selectedSpecial?.kind === 'hudPanel' ? selectedSpecial.panel : null}
                    onSelectHudPanel={(panel) => { selectSpecial({ kind: 'hudPanel', panel }); setPanelTab('inspector'); }}
                    selectedColumn={selectedSpecial?.kind === 'column' ? selectedSpecial.lane : null}
                    onSelectColumn={(lane) => { selectSpecial({ kind: 'column', lane }); setPanelTab('inspector'); }}
                    selectedSpectrumGroup={selectedSpecial?.kind === 'group' && selectedSpecial.id === 'group_arrows' || selectedSpecial?.kind === 'layer' && selectedSpecial.id === 'layer_chart'}
                    onSelectSpectrumGroup={() => { selectSpecial({ kind: 'group', id: 'group_arrows' }); setPanelTab('inspector'); }}
                  />
                </div>
              </div>
              {playbackBar}
              {dropActive && (
                <div className="pointer-events-none absolute inset-2 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-cyan-400 bg-cyan-400/10 text-[11px] font-black uppercase tracking-widest text-cyan-300">
                  Suelta tu archivo .melodevyl.json para abrirlo
                </div>
              )}
            </div>
          ) : (
            /* ── MODO EDITOR: ventanas flotantes reubicables y redimensionables ── */
            <div
              ref={workspaceRef}
              className={`custom-scrollbar relative w-full overflow-auto rounded-2xl border ${theme.border}`}
              style={{
                height: 'calc(100vh - 180px)',
                minHeight: 560,
                backgroundImage: project.backgroundUrl
                  ? `linear-gradient(rgba(5,7,15,0.78), rgba(5,7,15,0.88)), url(${JSON.stringify(project.backgroundUrl)})`
                  : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                backgroundColor: theme.dark ? '#05060d' : '#e8edf7',
              }}
            >
              <div
                className="relative"
                style={{
                  width: '100%',
                  height: workspaceSize.width < 980 ? Math.max(workspaceSize.height, 980) : '100%',
                }}
              >
                <FloatingWindow
                  id="tools"
                  floating={Boolean(floatingWindows.tools)}
                  onToggleFloating={() => toggleFloatingWindow('tools')}
                  onDock={(zone) => dockWindow('tools', zone)}
                  onDragStateChange={(dragging) => setDraggingWindowId(dragging ? 'tools' : null)}
                  title="Herramientas"
                  icon="grid"
                  rect={windowRects.tools}
                  bounds={{ width: workspaceSize.width, height: workspaceSize.width < 980 ? Math.max(workspaceSize.height, 980) : workspaceSize.height }}
                  theme={theme}
                  visible={prefs.windowsVisible.tools}
                  onFocus={focusWindow}
                  onChange={handleWindowChange}
                  className="!rounded-2xl"
                >
                  <div className={`custom-scrollbar flex h-full min-w-0 flex-col gap-1 overflow-y-auto overflow-x-hidden p-1.5`}>
                    {(['transform', 'arrow', 'element'] as const).map((group) => (
                      <React.Fragment key={group}>
                        {group !== 'transform' && <div className={`my-0.5 h-px w-full shrink-0 ${theme.dark ? 'bg-white/10' : 'bg-slate-200'}`} />}
                        {TOOL_SHORTCUTS.filter((entry) => entry.group === group).map((entry) => {
                          const active = tool === entry.tool;
                          return (
                            <button
                              key={entry.tool}
                              type="button"
                              title={`${entry.label}${shortcutIdByTool[entry.tool] ? ` (${shortcutLabel(prefs.shortcuts[shortcutIdByTool[entry.tool] as EditorShortcutId])})` : ''}`}
                              onClick={() => chooseTool(entry.tool)}
                              className={`flex w-full shrink-0 flex-col items-center gap-0.5 rounded-xl border px-1 py-1.5 transition ${
                                active ? theme.activeChip : `border-transparent ${theme.muted} ${theme.cardHover}`
                              }`}
                            >
                              {entry.icon
                                ? <EditorIcon name={entry.icon} size={14} />
                                : <span className="text-[14px] leading-none" aria-hidden="true">{entry.glyph}</span>}
                              <span className="max-w-full truncate text-[6px] font-black uppercase tracking-wider">{entry.short}</span>
                            </button>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                </FloatingWindow>

                <FloatingWindow
                  id="preview"
                  floating={Boolean(floatingWindows.preview)}
                  onToggleFloating={() => toggleFloatingWindow('preview')}
                  onDock={(zone) => dockWindow('preview', zone)}
                  onDragStateChange={(dragging) => setDraggingWindowId(dragging ? 'preview' : null)}
                  title="Preview / Lienzo"
                  icon="monitor"
                  rect={windowRects.preview}
                  bounds={{ width: workspaceSize.width, height: workspaceSize.width < 980 ? Math.max(workspaceSize.height, 980) : workspaceSize.height }}
                  theme={theme}
                  visible={prefs.windowsVisible.preview}
                  onFocus={focusWindow}
                  onChange={handleWindowChange}
                  actions={(
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="Cuadrícula (clic para mostrar/ocultar)"
                        onClick={() => patchPrefs({ gridEnabled: !prefs.gridEnabled })}
                        className={`grid h-5 w-5 place-items-center rounded border text-[8px] ${prefs.gridEnabled ? 'border-cyan-300/60 bg-cyan-400/20 text-cyan-100' : theme.button}`}
                      >
                        <EditorIcon name="grid" size={10} />
                      </button>
                      <button
                        type="button"
                        title={`Autoalineamiento ${prefs.snapPixel || prefs.snapElement || prefs.snapVector || prefs.snapGrid ? 'ON' : 'OFF'}`}
                        onClick={() => {
                          const next = !(prefs.snapPixel || prefs.snapElement || prefs.snapVector || prefs.snapGrid);
                          patchPrefs({ snapPixel: next, snapElement: next, snapVector: next, snapGrid: next });
                        }}
                        className={`grid h-5 w-5 place-items-center rounded border text-[8px] ${(prefs.snapPixel || prefs.snapElement || prefs.snapVector || prefs.snapGrid) ? 'border-emerald-300/60 bg-emerald-400/20 text-emerald-100' : theme.button}`}
                      >
                        <EditorIcon name="auto" size={10} />
                      </button>
                      <span className={`rounded-full border px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest ${theme.chip}`}>
                        {project.elements.length} capas · {project.events.length} eventos
                      </span>
                    </div>
                  )}
                >
                  <div className="flex h-full min-h-0 flex-col">
                    <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 px-2 py-1.5">
                      <div className="flex min-w-0 items-center gap-2">
                        {(project.coverUrl || track) && (
                          <img
                            src={project.coverUrl || (track ? trackCover(track.id) : '')}
                            alt=""
                            className="h-7 w-7 shrink-0 rounded-lg border border-white/10 object-cover"
                            onError={(event) => { event.currentTarget.style.display = 'none'; }}
                          />
                        )}
                        <div className="min-w-0">
                          <p className={`truncate text-[9px] font-black uppercase tracking-wider ${theme.text}`}>{project.title || track?.name || 'Canción'}</p>
                          <p className={`truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>
                            {project.artist || track?.artist || '—'} · {project.audioUrl ? 'Audio propio' : track?.name ?? 'Canción'} · offset {project.chartOffset >= 0 ? '+' : ''}{project.chartOffset}s
                          </p>
                        </div>
                      </div>
                      <span className={`rounded-full border px-2 py-0.5 text-[6px] font-black uppercase tracking-widest ${theme.chip}`}>
                        <EditorIcon name="edit" size={8} className="mr-1 inline" /> Editor
                      </span>
                    </div>
                    <div className="relative flex min-h-0 w-full flex-1 items-center justify-center px-2">
                      <EditorCanvas
                        project={project}
                        tracks={TRACKS_DATA}
                        currentTime={currentTime}
                        isPlaying={isPlaying}
                        playbackKey={playbackKey}
                        centerMode="editor"
                        tool={tool}
                        selectedElementId={selectedElementId}
                        selectedElementIds={selectedElementIds}
                        selectedNoteKey={selectedNoteKey}
                        selectedNoteKeys={selectedNoteKeys}
                        dark={darkMode}
                        previewSkin={prefs.previewSkin}
                        botMode={prefs.botPreview}
                        keyMap={keyMap}
                        view={canvasView}
                        onViewChange={setCanvasView}
                        allowViewControls
                        onSelectElement={selectElement}
                        onSelectElements={selectElements}
                        onSelectNote={selectNote}
                        onSelectNotes={selectNotes}
                        onBeginGesture={beginGesture}
                        onUpdateElement={(id, patch) => updateElement(id, patch, `canvas-drag-${id}`)}
                        onResizeHold={resizeHold}
                        onDuplicateElement={duplicateElement}
                        onCopySelection={copySelection}
                    onPasteSelection={pasteSelection}
                    onDeleteSelection={deleteSelection}
                    onInvertSelection={invertSelection}
                    hasItemClipboard={Boolean(itemClipboard)}
                    onPlaceElement={addElement}
                        onPlaceNote={addNote}
                        onPlaceVectorPoint={placeVectorPoint}
                        onDeleteElement={deleteElement}
                        onUpdateGroup={updateGroup}
                        onEraseAt={eraseAt}
                        wandTolerance={wandTolerance}
                        activeColor={shapeDefaults.color}
                        activeLayerId={activeLayerId}
                        fillTolerance={fillTolerance}
                        gridEnabled={prefs.gridEnabled}
                        gridSize={prefs.gridSize}
                        snapSettings={{ pixel: prefs.snapPixel, element: prefs.snapElement, vector: prefs.snapVector, grid: prefs.snapGrid, threshold: prefs.alignThreshold }}
                        selectedHudPanel={selectedSpecial?.kind === 'hudPanel' ? selectedSpecial.panel : null}
                        onSelectHudPanel={(panel) => { selectSpecial({ kind: 'hudPanel', panel }); setPanelTab('inspector'); }}
                        selectedColumn={selectedSpecial?.kind === 'column' ? selectedSpecial.lane : null}
                        onSelectColumn={(lane) => { selectSpecial({ kind: 'column', lane }); setPanelTab('inspector'); }}
                        selectedSpectrumGroup={selectedSpecial?.kind === 'group' && selectedSpecial.id === 'group_arrows' || selectedSpecial?.kind === 'layer' && selectedSpecial.id === 'layer_chart'}
                        onSelectSpectrumGroup={() => { selectSpecial({ kind: 'group', id: 'group_arrows' }); setPanelTab('inspector'); }}
                      />
                    </div>
                    {playbackBar}
                    <div className={`flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-2 py-1.5 text-[7px] font-bold uppercase tracking-widest ${theme.borderSoft} ${theme.faint}`}>
                      <span className="truncate">
                        {selectedElement
                          ? `Capa: ${selectedElement.name} · z ${selectedElement.zIndex} · ${selectedElement.keyframes.length} kf`
                          : selectedNote
                            ? `Flecha: ${selectedNote.note.type.toUpperCase()} · carril ${selectedNote.note.lane} · ${selectedNote.note.time.toFixed(2)}s`
                            : selectedEvent
                              ? `Evento: ${EVENT_TYPE_MAP[selectedEvent.type]?.label ?? selectedEvent.type} · ${selectedEvent.time.toFixed(2)}s`
                              : 'Sin selección · elige herramienta o haz clic en un elemento'}
                      </span>
                      <span className="shrink-0">{project.bpm} BPM · offset {project.chartOffset}s</span>
                    </div>
                  </div>
                </FloatingWindow>

                <FloatingWindow
                  id="inspector"
                  floating={Boolean(floatingWindows.inspector)}
                  onToggleFloating={() => toggleFloatingWindow('inspector')}
                  onDock={(zone) => dockWindow('inspector', zone)}
                  onDragStateChange={(dragging) => setDraggingWindowId(dragging ? 'inspector' : null)}
                  title="Inspector / Proyecto"
                  icon="sliders"
                  rect={windowRects.inspector}
                  bounds={{ width: workspaceSize.width, height: workspaceSize.width < 980 ? Math.max(workspaceSize.height, 980) : workspaceSize.height }}
                  theme={theme}
                  visible={prefs.windowsVisible.inspector}
                  onFocus={focusWindow}
                  onChange={handleWindowChange}
                >
                  <div className="flex h-full min-h-0">
                    <EditorPanel
                      project={project}
                      tracks={TRACKS_DATA}
                      duration={duration}
                      currentTime={currentTime}
                      selectedElement={selectedElement}
                      selectedElements={selectedElements}
                      selectedSpecial={selectedSpecial}
                      activeLayerId={activeLayerId}
                      selectedEvent={selectedEvent}
                      selectedNote={selectedNote}
                      selectedKeyframeIndex={selectedKeyframeIndex}
                      activeTab={panelTab}
                      theme={theme}
                      policy={policy}
                      canOfficial={canOfficial}
                      dirty={dirty}
                      albums={albums}
                      uploadingAudio={busy === 'upload-audio'}
                      uploadingCover={busy === 'upload-cover'}
                      uploadingBackground={busy === 'upload-background'}
                      onUploadAudio={uploadAudio}
                      onUploadCover={uploadCover}
                      onUploadDisc={uploadDisc}
                      onUploadBackground={uploadBackground}
                      uploadingDisc={busy === 'upload-disc'}
                      onGenerateImageAsset={(kind) => setDesigner({ open: true, kind })}
                      onAutoDetectDifficulty={autoDetectDifficulty}
                      onUploadImage={uploadImageForElement}
                      onOpenSongLibrary={() => setSongLibraryOpen(true)}
                      onRefreshAlbums={onRefreshAlbums}
                      onManageAlbums={() => setAlbumsOpen(true)}
                      onResendArtistCertificate={resendArtistCertificate}
                      onTabChange={setPanelTab}
                      onUpdateProject={updateProject}
                      onGenerateSkeleton={generateSkeleton}
                      onApplyComplexity={applyComplexity}
                      onCopyChartSlot={copyChartSlot}
                      onPasteChartSlot={pasteChartSlot}
                      onResetChartSlot={() => setResetSlotOpen(true)}
                      hasChartSlotClipboard={Boolean(chartSlotClipboard)}
                      onUpdateElement={updateElement}
                      onDeleteElement={deleteElement}
                      onDuplicateElement={duplicateElement}
                      onMoveLayer={moveLayer}
                      onSelectElement={selectElement}
                      onSelectSpecial={selectSpecial}
                      onSelectLayer={setActiveLayerId}
                      onGroupSelection={groupSelection}
                      onUngroupSelection={ungroupSelection}
                      onBooleanSelection={booleanSelection}
                      onDeleteSelected={deleteSelectedElements}
                      onSelectEvent={selectEvent}
                      onSelectNote={selectNote}
                      onUpdateNote={updateNote}
                      onDeleteNote={deleteNote}
                      onUpdateEvent={updateEvent}
                      onDeleteEvent={deleteEvent}
                      onSelectKeyframe={setSelectedKeyframeIndex}
                      onAddKeyframe={addKeyframe}
                      onUpdateKeyframe={updateKeyframe}
                      onDeleteKeyframe={deleteKeyframe}
                      onExplodeText={explodeText}
                    />
                  </div>
                </FloatingWindow>

                <FloatingWindow
                  id="timeline"
                  floating={Boolean(floatingWindows.timeline)}
                  onToggleFloating={() => toggleFloatingWindow('timeline')}
                  onDock={(zone) => dockWindow('timeline', zone)}
                  onDragStateChange={(dragging) => setDraggingWindowId(dragging ? 'timeline' : null)}
                  title="Timeline"
                  icon="timeline"
                  rect={windowRects.timeline}
                  bounds={{ width: workspaceSize.width, height: workspaceSize.width < 980 ? Math.max(workspaceSize.height, 980) : workspaceSize.height }}
                  theme={theme}
                  visible={prefs.windowsVisible.timeline}
                  onFocus={focusWindow}
                  onChange={handleWindowChange}
                >
                  <div className="flex h-full min-h-0 flex-col">
                    <EditorTimeline
                      project={project}
                      duration={duration}
                      currentTime={currentTime}
                      isPlaying={isPlaying}
                      activeTab={timelineTab}
                      tool={tool}
                      pxPerSecond={pxPerSecond}
                      selectedNoteKey={selectedNoteKey}
                      selectedEventId={selectedEventId}
                      selectedElement={selectedElement}
                      selectedKeyframeIndex={selectedKeyframeIndex}
                      selectedNoteKeys={selectedNoteKeys}
                      selectedEventIds={selectedEventIds}
                      selectedKeyframeIndices={selectedKeyframeIndices}
                      onSelectNotes={selectNotes}
                      onSelectEvents={selectEvents}
                      onMoveNotes={moveNotes}
                      onCopySelection={copySelection}
                      onPasteSelection={pasteSelection}
                      onDeleteSelection={deleteSelection}
                      onAdjustHolds={adjustHolds}
                      onInvertSelection={invertSelection}
                      hasItemClipboard={Boolean(itemClipboard)}
                      theme={theme}
                      onTabChange={setTimelineTab}
                      onTimeChange={handleScrubTime}
                      onSelectNote={selectNote}
                      onAddNote={addNote}
                      onMoveNote={moveNote}
                      onUpdateNote={updateNote}
                      onDeleteNote={deleteNote}
                      onSelectEvent={selectEvent}
                      onAddEvent={addEvent}
                      onUpdateEvent={updateEvent}
                      onDeleteEvent={deleteEvent}
                      onSelectKeyframe={(index, additive) => {
                        selectKeyframe(index, additive);
                        if (index !== null) setTimelineTab('keyframes');
                      }}
                      onAddKeyframe={addKeyframe}
                      onUpdateKeyframe={updateKeyframe}
                      onDeleteKeyframe={deleteKeyframe}
                      onBeginGesture={beginGesture}
                      onZoomChange={setPxPerSecond}
                      audioUrl={project.audioUrl}
                      showSpectrum={prefs.showSpectrum}
                      spectrumType={prefs.spectrumType}
                      onToggleSpectrum={() => patchPrefs({ showSpectrum: !prefs.showSpectrum })}
                      onSpectrumTypeChange={(type: EditorSpectrumType) => patchPrefs({ spectrumType: type, showSpectrum: true })}
                      onCloseSpectrum={() => patchPrefs({ showSpectrum: false })}
                previewSkin={prefs.previewSkin}
                    />
                  </div>
                </FloatingWindow>

                {draggingWindowId && floatingWindows[draggingWindowId] && (() => {
                  const bounds = { width: workspaceSize.width, height: workspaceSize.width < 980 ? Math.max(workspaceSize.height, 980) : workspaceSize.height };
                  const activeZone = dockZoneForRect(windowRects[draggingWindowId], bounds);
                  return (
                    <div className="pointer-events-none absolute inset-0 z-[160]">
                      {(['left', 'right', 'top', 'bottom'] as const).map((zone) => {
                        const target = dockZoneTargetRect(zone, bounds);
                        const active = activeZone === zone;
                        return (
                          <div
                            key={zone}
                            className={`absolute flex items-center justify-center rounded-2xl border-2 border-dashed text-[9px] font-black uppercase tracking-widest transition ${active ? 'border-cyan-300 bg-cyan-400/20 text-cyan-100 shadow-[0_0_30px_rgba(34,211,238,0.35)]' : 'border-white/25 bg-black/30 text-white/50'}`}
                            style={{ left: target.x, top: target.y, width: target.w, height: target.h }}
                          >
                            {zone === 'left' ? 'Acoplar izquierda' : zone === 'right' ? 'Acoplar derecha' : zone === 'top' ? 'Acoplar arriba' : 'Acoplar abajo'}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

                {/* Si el usuario ocultó todas las ventanas, ofrecer restaurar */}
                {!prefs.windowsVisible.preview && !prefs.windowsVisible.timeline && !prefs.windowsVisible.inspector && !prefs.windowsVisible.tools && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                    <EditorIcon name="window" size={28} className="text-white/35" />
                    <p className="text-[10px] font-black uppercase tracking-widest text-white/60">Todas las ventanas están ocultas.</p>
                    <button
                      type="button"
                      onClick={() => {
                        patchPrefs({ windowsVisible: { preview: true, timeline: true, inspector: true, tools: true } });
                        autoAdjustWindows();
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest ${theme.buttonPrimary}`}
                    >
                      <EditorIcon name="auto" size={12} /> Restaurar plantilla completa
                    </button>
                  </div>
                )}

                {dropActive && (
                  <div className="pointer-events-none absolute inset-2 z-50 flex items-center justify-center rounded-2xl border-2 border-dashed border-cyan-400 bg-cyan-400/10 text-[11px] font-black uppercase tracking-widest text-cyan-300">
                    Suelta tu archivo .melodevyl.json para abrirlo
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Modales ── */}
      <ImageDesignerModal
        open={designer.open}
        kind={designer.kind}
        theme={theme}
        initialTitle={project.title || track?.name || ''}
        initialSubtitle={project.artist || track?.artist || 'MuzicMania'}
        defaultPrimary={track?.hexColor || '#22d3ee'}
        defaultSecondary={track?.hexColor2 || '#a855f7'}
        initialImageUrl={designer.kind === 'background' ? project.backgroundUrl : designer.kind === 'disc' ? (project.discUrl || project.coverUrl) : project.coverUrl}
        onClose={() => setDesigner((prev) => ({ ...prev, open: false }))}
        onApply={async (file) => {
          if (designer.kind === 'disc') await uploadDisc(file);
          else if (designer.kind === 'cover') await uploadCover(file);
          else await uploadBackground(file);
        }}
      />
      <ProjectsModal
        open={projectsOpen}
        onClose={() => setProjectsOpen(false)}
        projects={projectOptionsForModal}
        currentId={project.id}
        currentTitle={project.title}
        busy={busy !== null}
        theme={theme}
        onOpenProject={(id) => void handleOpenProjectById(id)}
        onNewProject={handleNewProject}
      />

      <SongLibraryModal
        open={songLibraryOpen}
        onClose={() => setSongLibraryOpen(false)}
        theme={theme}
        currentTrackId={project.trackId}
        hasOwnAudio={Boolean(project.audioUrl)}
        uploadingAudio={busy === 'upload-audio'}
        onSelectTrack={selectOfficialTrack}
        onUploadAudio={uploadAudio}
      />

      <SkinPickerModal
        open={skinPickerOpen}
        onClose={() => setSkinPickerOpen(false)}
        theme={theme}
        selectedSkin={prefs.previewSkin}
        onSelectSkin={(skinId) => {
          patchPrefs({ previewSkin: skinId });
          toast('Skin de flechas aplicada solo a la vista previa del editor.', 'success');
        }}
      />

      <EditorConfigModal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        theme={theme}
        prefs={prefs}
        onChange={(next) => setEditorPrefs(next)}
        onOpenSkinPicker={() => setSkinPickerOpen(true)}
        onApplyTemplate={applyTemplate}
        onAutoAdjust={autoAdjustWindows}
      />

      {/* Modal de confirmación para generar notas auto (reemplaza window.confirm) */}
      <EditorModal
        open={skeletonModalOpen}
        onClose={() => setSkeletonModalOpen(false)}
        title="Generar notas automáticas"
        eyebrow="Reemplazar chart actual"
        icon="wand"
        theme={theme}
        maxWidth="max-w-lg"
        zIndex={465}
        footer={(
          <>
            <button type="button" onClick={() => setSkeletonModalOpen(false)} className={`rounded-xl border px-3.5 py-2 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}>
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => generateSkeletonWith(skeletonComplexity)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[8px] font-black uppercase tracking-widest transition ${theme.buttonPrimary}`}
            >
              <EditorIcon name="sparkles" size={12} /> Generar y reemplazar {project.notes.length} flechas
            </button>
          </>
        )}
      >
        <div className="space-y-3">
          <p className={`text-[10px] leading-relaxed ${theme.muted}`}>
            Esto reemplazará las <strong>{project.notes.length}</strong> flechas actuales por un chart base de complejidad{' '}
            <strong style={{ color: skeletonPreset.color }}>{skeletonPreset.label}</strong>. Puedes deshacerlo con Ctrl+Z.
          </p>
          <div>
            <SectionTitle icon="sparkles" title="Complejidad para las notas auto" theme={theme} />
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              {CHART_SLOT_COMPLEXITIES.map((item) => {
                const meta = DIFFICULTY_META[item.id === 'easy' ? 'Easy' : item.id === 'normal' ? 'Normal' : 'Hard'];
                const active = skeletonComplexity === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSkeletonComplexity(item.id)}
                    style={active ? { borderColor: `${meta.color}88`, backgroundColor: `${meta.color}1a` } : undefined}
                    className={`rounded-xl border px-2.5 py-2 text-left transition ${active ? '' : theme.chip}`}
                  >
                    <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest" style={{ color: item.color }}>
                      <EditorIcon name={meta.icon} size={13} /> {item.label}
                    </span>
                    <span className={`mt-0.5 block text-[7px] font-bold uppercase tracking-wider ${theme.faint}`}>Snap {item.snapBeats} · cada {item.densityBeats} pulso(s)</span>
                  </button>
                );
              })}
            </div>
            <p className={`mt-2 text-[8px] leading-relaxed ${theme.muted}`}>{skeletonPreset.description}</p>
          </div>
        </div>
      </EditorModal>

      <ConfirmModal
        open={resetSlotOpen}
        title={`Vaciar slot ${COMPLEXITY_PRESETS[project.complexity].label}`}
        eyebrow="Resetear charteo"
        message={(
          <p>
            Se eliminarán las <strong>{project.notes.length}</strong> flechas, <strong>{project.events.length}</strong> eventos y keyframes gráficos del slot{' '}
            <strong>{COMPLEXITY_PRESETS[project.complexity].label}</strong>. Los demás slots de complejidad no se tocan. Puedes deshacerlo con Ctrl+Z.
          </p>
        )}
        cancelLabel="Cancelar"
        confirmLabel="Vaciar slot"
        danger
        onCancel={() => setResetSlotOpen(false)}
        onConfirm={resetChartSlot}
        theme={theme}
      />

      <ConfirmModal
        open={unsavedOpen}
        title="Cambios sin guardar"
        eyebrow="Salir del editor"
        message={(
          <>
            <p>
              Tienes cambios sin guardar en <strong>{project.title || 'este proyecto'}</strong>
              {autosaveBlocked ? ` (el autoguardado no pudo completarse: ${autosaveBlocked})` : ''}.
              ¿Quieres guardarlos antes de salir?
            </p>
            <p className={theme.faint}>Si el autoguardado está activo y el proyecto ya se guardó, no hace falta confirmar.</p>
          </>
        )}
        cancelLabel="Cancelar"
        thirdLabel={userId ? 'Guardar y salir' : undefined}
        confirmLabel="Salir sin guardar"
        danger
        onCancel={handleUnsavedCancel}
        onThird={handleUnsavedSaveAndLeave}
        onConfirm={handleUnsavedDiscard}
        theme={theme}
      />

      {albumsOpen && (
        <EditorModal
          open={albumsOpen}
          onClose={() => setAlbumsOpen(false)}
          title="Álbumes comunitarios"
          eyebrow="Gestión de álbumes"
          icon="folder"
          theme={theme}
          maxWidth="max-w-5xl"
          zIndex={455}
        >
          <AlbumPanel userId={userId} albums={albums} loading={false} onRefresh={async () => { await onRefreshAlbums(); }} />
        </EditorModal>
      )}
    </div>
  );
}

function savingStatusNode(dirty: boolean, busy: string | null, autosave: boolean, blocked: string | null) {
  if (busy === 'autosave') {
    return <span className="shrink-0 text-[7px] font-black uppercase tracking-widest text-cyan-500">↻ Autoguardando…</span>;
  }
  if (!dirty) {
    return <span className="shrink-0 text-[7px] font-black uppercase tracking-widest text-emerald-500" title="Sin cambios pendientes">✓ Guardado</span>;
  }
  if (blocked) {
    return <span className="shrink-0 text-[7px] font-black uppercase tracking-widest text-rose-500" title={blocked}>⚠ Auto pendiente</span>;
  }
  if (autosave) {
    return <span className="shrink-0 text-[7px] font-black uppercase tracking-widest text-amber-500" title="Cambios pendientes; se guardarán automáticamente">● Auto en 1s</span>;
  }
  return <span className="shrink-0 text-[7px] font-black uppercase tracking-widest text-amber-500" title="Cambios sin guardar">● Sin guardar</span>;
}
