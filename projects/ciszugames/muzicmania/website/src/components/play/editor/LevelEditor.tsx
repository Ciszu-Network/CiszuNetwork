'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { TRACKS_DATA } from '@/data/tracks';
import { trackCover, createTrackAudio } from '@/utils/musicAssets';
import { useAppStore } from '@/store/useAppStore';
import type { ChartNote, EditorElement, EditorKeyframe, LevelEvent } from '@/types/level';
import {
  COMPLEXITY_PRESETS,
  ELEMENT_KIND_DEFS,
  EVENT_TYPE_MAP,
  buildDraftDetail,
  buildLevelPayload,
  complexityForDifficulty,
  createElement,
  createEmptyProject,
  createEvent,
  difficultyForComplexity,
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
  type EditorRecording,
} from '@/lib/editor/editorModel';
import { policyCategoryLabel } from '@/lib/contentPolicy';
import EditorCanvas, { type EditorTool } from './EditorCanvas';
import EditorTimeline, { noteKey, type TimelineTab } from './EditorTimeline';
import EditorPanel, { type RightPanelTab } from './EditorPanel';
import { editorTheme } from './editorTheme';
import { probeAudioMetadata } from '@/lib/audioMetadata';
import { getSkinList } from '@/lib/arrowSkins';
import RecordStage, { type RecordPressFeedback } from './RecordStage';
import EditorSpectrogram from './EditorSpectrogram';
import AlbumPanel from '../AlbumPanel';
import type { CommunityAlbumSummary } from '@/lib/communityTypes';

interface LevelEditorProps {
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

function fingerprint(project: EditorProjectState): string {
  return JSON.stringify({
    id: project.id,
    title: project.title,
    description: project.description,
    trackId: project.trackId,
    difficulty: project.difficulty,
    bpm: project.bpm,
    chartOffset: project.chartOffset,
    complexity: project.complexity,
    tags: project.tags,
    official: project.official,
    officialSlot: project.officialSlot,
    artist: project.artist,
    albumId: project.albumId,
    audioUrl: project.audioUrl,
    coverUrl: project.coverUrl,
    sourceUrl: project.sourceUrl,
    license: project.license,
    licenseUrl: project.licenseUrl,
    durationSec: project.durationSec,
    notes: project.notes,
    events: project.events,
    elements: project.elements,
    recordings: project.recordings,
  });
}

const TOOL_SHORTCUTS: Array<{ tool: EditorTool; glyph: string; label: string; short: string; hint: string; group: 'transform' | 'arrow' | 'element' }> = [
  { tool: 'select', glyph: '⌖', label: 'Seleccionar / Mover', short: 'Mover', hint: 'V', group: 'transform' },
  { tool: 'tap', glyph: '↗', label: 'Pincel TAP', short: 'TAP', hint: '1', group: 'arrow' },
  { tool: 'hold', glyph: '⇢', label: 'Pincel HOLD', short: 'HOLD', hint: '2', group: 'arrow' },
  { tool: 'mine', glyph: '✕', label: 'Pincel MINE', short: 'MINE', hint: '3', group: 'arrow' },
  ...ELEMENT_KIND_DEFS.map((def) => ({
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
    const data = (await response.json()) as { error?: string; issue?: string; message?: string; issues?: Array<{ field: string; text: string; categories: string[] }> };
    if (data.message && data.message !== data.error) return data.message;
    return data.issue ?? data.error ?? 'Error del servidor';
  } catch {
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

  const [centerMode, setCenterMode] = useState<'preview' | 'editor'>('preview');
  const [tool, setTool] = useState<EditorTool>('select');
  const [timelineTab, setTimelineTab] = useState<TimelineTab>('arrows');
  const [panelTab, setPanelTab] = useState<RightPanelTab>('inspector');
  const [pxPerSecond, setPxPerSecond] = useState(64);
  const [currentTime, setCurrentTime] = useState(0);
  const currentTimeRef = useRef(0);
  currentTimeRef.current = currentTime;
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackKey, setPlaybackKey] = useState(0);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [selectedNoteKey, setSelectedNoteKey] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedKeyframeIndex, setSelectedKeyframeIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [saveMenuOpen, setSaveMenuOpen] = useState(false);
  const [albumsOpen, setAlbumsOpen] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [recordMode, setRecordMode] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordPaused, setRecordPaused] = useState(false);
  const [recordedNotes, setRecordedNotes] = useState<ChartNote[]>([]);
  const recordedNotesRef = useRef<ChartNote[]>([]);
  const recordingStartRef = useRef(0);
  const [recordFrom, setRecordFrom] = useState(0);
  const [recordTo, setRecordTo] = useState(0);
  const [selectedTakeId, setSelectedTakeId] = useState<string | null>(null);
  const [livePresses, setLivePresses] = useState<RecordPressFeedback[]>([]);
  const pressIdRef = useRef(0);
  const [previewSkin, setPreviewSkin] = useState('default');
  const [botPreview, setBotPreview] = useState(true);
  const [showSpectrogram, setShowSpectrogram] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playOriginRef = useRef({ perf: 0, game: 0 });

  const duration = useMemo(
    () => Number(project.durationSec) > 0 ? Number(project.durationSec) : trackDurationOf(project.trackId, TRACKS_DATA),
    [project.trackId, project.durationSec],
  );
  const durationRef = useRef(duration);
  durationRef.current = duration;
  const track = useMemo(() => TRACKS_DATA.find((item) => item.id === project.trackId), [project.trackId]);
  const policy = useMemo(() => projectPolicyScan(project), [project]);
  const preset = COMPLEXITY_PRESETS[project.complexity] ?? COMPLEXITY_PRESETS.normal;
  const selectedElement = useMemo(
    () => project.elements.find((element) => element.id === selectedElementId) ?? null,
    [project.elements, selectedElementId],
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

  const togglePlayback = useCallback(() => {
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
    // El BGM del stage sigue sonando mientras se edita; solo se pausa (con
    // fade real desde useAppStore/play) cuando se reproduce el preview del nivel.
    onPreviewPlaybackChange?.(true);
    playOriginRef.current = { perf: performance.now(), game: start };
    setCurrentTime(start);
    setPlaybackKey((value) => value + 1);
    setIsPlaying(true);
  }, [isPlaying, pausePlayback, onPreviewPlaybackChange]);

  const startPlaybackAt = useCallback((fromTime: number) => {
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
  }, [onPreviewPlaybackChange]);

  useEffect(() => {
    if (!isPlaying) return;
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
  }, [isPlaying, finishPlayback]);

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

  const startRecording = useCallback(() => {
    const from = Math.max(0, Math.min(Math.max(0, durationRef.current - 0.2), Number(recordFrom) || 0));
    recordingStartRef.current = from;
    recordedNotesRef.current = [];
    setRecordedNotes([]);
    setLivePresses([]);
    setSelectedTakeId(null);
    setRecordMode(true);
    setCenterMode('preview');
    if (audioRef.current) {
      try { audioRef.current.currentTime = from; } catch { /* noop */ }
    }
    currentTimeRef.current = from;
    setCurrentTime(from);
    startPlaybackAt(from);
    setIsRecording(true);
    setRecordPaused(false);
    toast('Grabación iniciada: pulsa las flechas al ritmo del audio.', 'success');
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
  }, [applyChange, pausePlayback, recordTo, toast]);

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
  useEffect(() => {
    if (!recordMode || !isRecording || recordPaused) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || isTypingTarget(event.target)) return;
      const lane = ({ ArrowLeft: 0, KeyA: 0, ArrowDown: 1, KeyS: 1, ArrowUp: 2, KeyW: 2, KeyK: 2, ArrowRight: 3, KeyD: 3 } as Record<string, number>)[event.code];
      if (lane === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      const at = Math.max(0, activeRecordTime());
      const note: ChartNote = { time: round3(at), lane, type: 'tap' };
      const next = [...recordedNotesRef.current, note].sort((a, b) => a.time - b.time || a.lane - b.lane);
      recordedNotesRef.current = next;
      setRecordedNotes(next);
      pressIdRef.current += 1;
      const feedback: RecordPressFeedback = { id: pressIdRef.current, lane, at: performance.now() };
      setLivePresses((current) => [...current.filter((press) => performance.now() - press.at < 500).slice(-15), feedback]);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [activeRecordTime, isRecording, recordMode, recordPaused]);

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
    setSelectedNoteKey(null);
    setSelectedEventId(null);
    setSelectedKeyframeIndex(null);
    setCurrentTime(0);
    currentTimeRef.current = 0;
    setPlaybackKey((value) => value + 1);
    setCenterMode('preview');
    setTimelineTab('arrows');
    setPanelTab('inspector');
    setTool('select');
    setSaveMenuOpen(false);
    setRecordMode(false);
    setIsRecording(false);
    setRecordPaused(false);
    setRecordedNotes([]);
    recordedNotesRef.current = [];
    setSelectedTakeId(null);
    setLivePresses([]);
    if (audioRef.current) {
      try { audioRef.current.pause(); audioRef.current.currentTime = 0; } catch { /* noop */ }
    }
  }, [pausePlayback]);

  // ── Selecciones ────────────────────────────────────────────────────────────
  const selectElement = useCallback((id: string | null) => {
    setSelectedElementId(id);
    setSelectedNoteKey(null);
    setSelectedEventId(null);
    setSelectedKeyframeIndex(null);
    if (id) setPanelTab('inspector');
  }, []);

  const selectNote = useCallback((key: string | null) => {
    setSelectedNoteKey(key);
    setSelectedElementId(null);
    setSelectedEventId(null);
    setSelectedKeyframeIndex(null);
    if (key) setPanelTab('inspector');
  }, []);

  const selectEvent = useCallback((id: string | null) => {
    setSelectedEventId(id);
    setSelectedElementId(null);
    setSelectedNoteKey(null);
    setSelectedKeyframeIndex(null);
    if (id) setPanelTab('inspector');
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
    setBusy('upload-audio');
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
      setBusy(null);
    }
  }, [applyChange, pausePlayback, toast]);

  const uploadCover = useCallback(async (file: File) => {
    if (file.size > 3 * 1024 * 1024) {
      toast('La portada supera el límite de 3 MB.', 'error');
      return;
    }
    setBusy('upload-cover');
    try {
      const form = new FormData();
      form.set('file', file);
      form.set('kind', 'cover');
      form.set('purpose', 'level');
      const response = await authedFetch('/api/community/upload?purpose=level', { method: 'POST', body: form });
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json().catch(() => ({}))) as { url?: string };
      if (!data.url) throw new Error('No se recibió la URL de la portada.');
      applyChange({ coverUrl: data.url });
      toast('Portada subida.', 'success');
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo subir la portada.', 'error');
    } finally {
      setBusy(null);
    }
  }, [applyChange, toast]);

  const applyComplexity = useCallback((complexity: EditorProjectState['complexity']) => {
    applyChange({
      complexity,
      difficulty: difficultyForComplexity(complexity),
    });
    toast(`Complejidad ${COMPLEXITY_PRESETS[complexity].label}: snap de ${COMPLEXITY_PRESETS[complexity].snapBeats} pulso(s).`, 'success');
  }, [applyChange, toast]);

  const generateSkeleton = useCallback(() => {
    const current = projectRef.current;
    if (current.notes.length > 0 && !window.confirm(`Esto reemplazará las ${current.notes.length} flechas actuales por un chart base de complejidad ${COMPLEXITY_PRESETS[current.complexity].label}. ¿Continuar?`)) return;
    const notes = generateSkeletonNotes(current, TRACKS_DATA);
    applyChange({ notes });
    setSelectedNoteKey(null);
    setSelectedEventId(null);
    toast(`Generadas ${notes.length} flechas base (${COMPLEXITY_PRESETS[current.complexity].label}).`, 'success');
  }, [applyChange, toast]);

  const updateElement = useCallback((id: string, patch: Partial<EditorElement>, coalesceKey?: string) => {
    applyChange((current) => ({
      ...current,
      elements: current.elements.map((element) => (element.id === id ? { ...element, ...patch } : element)),
    }), { coalesceKey });
  }, [applyChange]);

  const deleteElement = useCallback((id: string) => {
    applyChange((current) => ({ ...current, elements: current.elements.filter((element) => element.id !== id) }));
    setSelectedElementId((current) => (current === id ? null : current));
    setSelectedKeyframeIndex(null);
  }, [applyChange]);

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

  const addElement = useCallback((kind: EditorElement['kind'], x: number, y: number) => {
    const current = projectRef.current;
    const maxZ = current.elements.reduce((max, element) => Math.max(max, element.zIndex), 0);
    const element = createElement(kind, round3(x), round3(y), maxZ + 10, 0);
    applyChange((state) => ({ ...state, elements: [...state.elements, element] }));
    setSelectedElementId(element.id);
    setSelectedNoteKey(null);
    setSelectedEventId(null);
    setPanelTab('inspector');
  }, [applyChange]);

  const addNote = useCallback((type: 'tap' | 'hold' | 'mine', lane: number, time: number) => {
    const current = projectRef.current;
    const safeLane = Math.max(0, Math.min(3, lane));
    const snapped = snapTime(time, current.bpm, preset.snapBeats);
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
    if (selectedNote) {
      deleteNote(selectedNote.index);
      return;
    }
    if (selectedEvent?.id) {
      deleteEvent(selectedEvent.id);
      return;
    }
    if (selectedElement) {
      if (selectedKeyframeIndex !== null && selectedElement.keyframes[selectedKeyframeIndex]) {
        deleteKeyframe(selectedKeyframeIndex);
      } else {
        deleteElement(selectedElement.id);
      }
    }
  }, [deleteElement, deleteEvent, deleteKeyframe, deleteNote, selectedElement, selectedEvent, selectedKeyframeIndex, selectedNote]);

  // ── Archivo / proyectos ────────────────────────────────────────────────────
  const confirmDiscard = useCallback(() => {
    if (!dirty) return true;
    return window.confirm('Tienes cambios sin guardar. ¿Descartarlos y continuar?');
  }, [dirty]);

  const handleNewProject = useCallback(() => {
    if (!confirmDiscard()) return;
    resetProject(createEmptyProject(track));
    toast('Nuevo proyecto en blanco.', 'success');
  }, [confirmDiscard, resetProject, toast, track]);

  const handleClose = useCallback(() => {
    if (!confirmDiscard()) return;
    pausePlayback();
    onClose();
  }, [confirmDiscard, onClose, pausePlayback]);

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
    if (id === projectRef.current.id) return;
    if (!confirmDiscard()) return;
    setBusy('load');
    try {
      const detail = await onLoadProject(id);
      loadDetail(detail);
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo cargar el proyecto.', 'error');
    } finally {
      setBusy(null);
    }
  }, [confirmDiscard, handleNewProject, loadDetail, onLoadProject, toast]);

  const handleImportFile = useCallback((file: File) => {
    if (file.size > 3_000_000) {
      toast('El archivo es demasiado grande (máximo 3 MB).', 'error');
      return;
    }
    if (!confirmDiscard()) return;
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
  }, [confirmDiscard, resetProject, toast]);

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) handleImportFile(file);
    event.target.value = '';
  };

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

  const saveToCloud = useCallback(async (options: { publish?: boolean; asCopy?: boolean; closeAfter?: boolean } = {}) => {
    if (!userId) {
      toast('Inicia sesión para guardar en la nube. Puedes descargar el archivo a tu PC.', 'error');
      return;
    }
    if (busy) return;
    setSaveMenuOpen(false);
    const currentBase = projectRef.current;
    const baseForSave: EditorProjectState = options.asCopy
      ? { ...currentBase, id: null, status: 'draft', archived: false, official: false, officialSlot: null, publishedAt: null }
      : currentBase;
    if (!baseForSave.title.trim()) {
      toast('Ponle un título a tu nivel antes de guardar.', 'error');
      setPanelTab('inspector');
      return;
    }
    if (!baseForSave.trackId && !baseForSave.audioUrl) {
      toast('Selecciona una canción base o sube un audio propio.', 'error');
      return;
    }
    if (baseForSave.audioUrl) {
      if (!baseForSave.artist.trim()) {
        setPanelTab('project');
        toast('Indica el autor real de la canción antes de guardar.', 'error');
        return;
      }
      if (!baseForSave.license.trim()) {
        setPanelTab('project');
        toast('Indica la licencia del audio (CC0, CC BY, obra propia…).', 'error');
        return;
      }
    }
    const scan = projectPolicyScan(baseForSave);
    if (!scan.ok) {
      setPanelTab('project');
      toast(`Filtro de contenido: ${scan.categories.map(policyCategoryLabel).join(', ')}. Edita el texto marcado antes de guardar.`, 'error');
      return;
    }
    const publishRequested = Boolean(options.publish);
    if (publishRequested && baseForSave.notes.length === 0) {
      toast('Añade al menos una flecha antes de publicar.', 'error');
      return;
    }
    const targetPublished = publishRequested || baseForSave.status === 'published' || baseForSave.official;
    if (targetPublished && baseForSave.notes.length === 0) {
      toast('Un nivel publicado necesita al menos una flecha.', 'error');
      return;
    }
    setBusy(options.publish ? 'publish' : options.asCopy ? 'copy' : 'save');
    try {
      const payload = buildLevelPayload({ ...baseForSave, official: baseForSave.official && canOfficial }, targetPublished);
      const payloadBase = { ...payload } as Record<string, unknown>;
      // POST no acepta status en el esquema; PATCH sí.
      const id = baseForSave.id;
      let savedRow: Record<string, unknown> | null = null;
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
          const publishData = (await publishResponse.json().catch(() => ({}))) as { level?: Record<string, unknown> };
          savedRow = publishData.level ?? null;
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
        if (options.asCopy) {
          setCurrentTime((value) => value);
        }
        toast(options.asCopy ? 'Copia guardada como proyecto nuevo en la nube.' : targetPublished ? 'Nivel publicado.' : 'Borrador guardado.', 'success');
        if (targetPublished) window.dispatchEvent(new CustomEvent('muzic-level-published', { detail: { id: newId, title: baseForSave.title } }));
      } else {
        const response = await authedFetch(`/api/levels/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payloadBase, status: targetPublished ? 'published' : 'draft' }),
        });
        if (!response.ok) throw new Error(await readError(response));
        const data = (await response.json().catch(() => ({}))) as { level?: Record<string, unknown> };
        savedRow = data.level ?? null;
        const now = new Date().toISOString();
        const savedProject: EditorProjectState = {
          ...baseForSave,
          status: targetPublished ? 'published' : 'draft',
          updatedAt: String(savedRow?.updated_at ?? now),
          publishedAt: targetPublished ? String(savedRow?.published_at ?? baseForSave.publishedAt ?? now) : baseForSave.publishedAt,
        };
        setHistory((prev) => ({ ...prev, present: savedProject, future: [] }));
        setSavedFingerprint(fingerprint(savedProject));
        toast(options.publish ? 'Nivel publicado.' : 'Cambios guardados.', 'success');
        if (targetPublished) window.dispatchEvent(new CustomEvent('muzic-level-published', { detail: { id, title: baseForSave.title } }));
      }
      await onSaved();
      await onReloadProjects();
      if (options.closeAfter) onClose();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'No se pudo guardar el nivel.';
      toast(message, 'error');
      if (/filtro de contenido|content_blocked/i.test(message)) setPanelTab('project');
    } finally {
      setBusy(null);
    }
  }, [busy, canOfficial, onClose, onReloadProjects, onSaved, toast, userId]);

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
      setPanelTab('inspector');
      toast('Ponle un título a tu nivel antes de probarlo.', 'error');
      return;
    }
    if (!current.notes.length) {
      toast('Añade al menos una flecha antes de probar en el juego.', 'error');
      return;
    }
    if (dirty) {
      await saveToCloud({ publish: false });
    }
    const detail = buildDraftDetail(projectRef.current, TRACKS_DATA, userId);
    pausePlayback();
    onPlaytest(detail);
  }, [dirty, onPlaytest, pausePlayback, saveToCloud, toast, userId]);

  // Aviso al cerrar pestaña con cambios sin guardar.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  // Atajos de teclado (solo cuando no se está escribiendo en un campo).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTypingTarget(event.target)) return;
      const mod = event.ctrlKey || event.metaKey;
      if (mod && event.code === 'KeyS') {
        event.preventDefault();
        void saveToCloud({ publish: false });
        return;
      }
      if (mod && event.code === 'KeyZ') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && event.code === 'KeyY') {
        event.preventDefault();
        redo();
        return;
      }
      if (mod && event.code === 'KeyO') {
        event.preventDefault();
        fileInputRef.current?.click();
        return;
      }
      if (mod) return;
      if (event.code === 'Space') {
        event.preventDefault();
        togglePlayback();
        return;
      }
      if (event.code === 'Delete' || event.code === 'Backspace') {
        event.preventDefault();
        deleteSelection();
        return;
      }
      if (event.code === 'Escape') {
        setSaveMenuOpen(false);
        return;
      }
      if (event.code === 'KeyV') {
        setTool('select');
        return;
      }
      if (event.code === 'Digit1') { setTool('tap'); setCenterMode('editor'); return; }
      if (event.code === 'Digit2') { setTool('hold'); setCenterMode('editor'); return; }
      if (event.code === 'Digit3') { setTool('mine'); setCenterMode('editor'); return; }
      if (event.code === 'KeyK') {
        addKeyframe();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [addKeyframe, deleteSelection, redo, saveToCloud, togglePlayback, undo]);

  const stepTime = useCallback((direction: 1 | -1) => {
    const step = (60 / Math.max(40, projectRef.current.bpm)) * preset.snapBeats;
    seekTo(currentTimeRef.current + direction * Math.max(step, 0.05));
  }, [preset.snapBeats, seekTo]);

  const handleScrubTime = useCallback((time: number) => {
    seekTo(time);
  }, [seekTo]);

  const chooseTool = useCallback((nextTool: EditorTool) => {
    setTool(nextTool);
    if (nextTool !== 'select') setCenterMode('editor');
    if (nextTool === 'mine') setTimelineTab('arrows');
  }, []);

  const activeToolLabel = useMemo(() => TOOL_SHORTCUTS.find((entry) => entry.tool === tool)?.label ?? tool, [tool]);
  const projectOptions = useMemo(() => {
    const map = new Map(ownedLevels.map((level) => [level.id, level.title]));
    if (project.id && !map.has(project.id)) map.set(project.id, project.title || 'Proyecto actual');
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [ownedLevels, project.id, project.title]);

  const statusLabel = project.id ? (project.status === 'published' ? 'Publicado' : 'Borrador') : 'Nuevo sin guardar';

  return (
    <div
      className={`space-y-2.5 rounded-[1.75rem] border p-2.5 md:p-3 ${theme.shell} ${theme.border}`}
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

      {/* Barra de archivo / proyecto */}
      <div className={`flex flex-wrap items-center gap-1.5 rounded-2xl border p-2 ${theme.card}`}>
        <button
          type="button"
          onClick={handleClose}
          title="Volver a la biblioteca de Melodevyls"
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}
        >
          <span aria-hidden="true">←</span> Salir
        </button>
        <div className="mx-1 hidden h-7 w-px bg-current opacity-15 sm:block" />
        <div className="min-w-[150px] max-w-[260px] flex-1">
          <div className="flex items-center gap-1.5">
            <p className={`truncate text-[11px] font-black ${theme.text}`}>{project.title || 'Sin título'}</p>
            <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest ${project.status === 'published' ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-500' : theme.chip}`}>
              {statusLabel}
            </span>
            {dirty ? (
              <span className="shrink-0 text-[7px] font-black uppercase tracking-widest text-amber-500" title="Cambios sin guardar">● Sin guardar</span>
            ) : (
              <span className="shrink-0 text-[7px] font-black uppercase tracking-widest text-emerald-500" title="Sin cambios pendientes">✓ Guardado</span>
            )}
          </div>
          <p className={`truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>
            {project.audioUrl ? (project.artist || 'Sin autor declarado') : 'MuzicMania'} · {project.audioUrl ? 'Audio propio' : track?.name ?? 'Canción'} · {project.bpm} BPM · {preset.label} · {project.notes.length} flechas
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button type="button" title="Nuevo proyecto en blanco" onClick={handleNewProject} className={`rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}>
            ＋ Nuevo
          </button>
          <button type="button" title="Abrir archivo exacto (.json / .melodevyl)" onClick={() => fileInputRef.current?.click()} className={`rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}>
            📂 Abrir archivo
          </button>
          <label className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-[8px] font-black uppercase tracking-widest ${theme.cardSoft}`}>
            <span className={theme.faint}>Proyectos</span>
            <select
              aria-label="Cargar proyecto del usuario"
              value={project.id ?? ''}
              disabled={busy !== null || !userId}
              onChange={(event) => void handleOpenProjectById(event.target.value)}
              className={`max-w-[150px] rounded-lg border px-1.5 py-1 text-[8px] font-bold outline-none ${theme.input}`}
            >
              <option value="">＋ Nuevo / sin guardar</option>
              {projectOptions.map((option) => (
                <option key={option.id} value={option.id}>{option.title}</option>
              ))}
            </select>
          </label>
          <button type="button" title="Guardar en la nube (Ctrl+S)" disabled={busy !== null} onClick={() => void saveToCloud({ publish: false })} className={`rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${theme.button}`}>
            {busy === 'save' ? 'Guardando…' : '💾 Guardar'}
          </button>
          <div className="relative">
            <button type="button" title="Guardar como…" disabled={busy !== null} onClick={() => setSaveMenuOpen((value) => !value)} className={`rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${theme.button}`}>
              Guardar como… ▾
            </button>
            {saveMenuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setSaveMenuOpen(false)} aria-hidden="true" />
                <div className={`absolute left-0 top-full z-50 mt-1.5 w-64 overflow-hidden rounded-xl border p-1 shadow-2xl ${theme.card}`}>
                  <button type="button" onClick={() => void saveToCloud({ publish: false, asCopy: true })} className={`block w-full rounded-lg px-2.5 py-2 text-left text-[9px] font-bold transition ${theme.cardHover} ${theme.text}`}>
                    <span className="block">Guardar copia en la nube</span>
                    <span className={`block text-[7px] font-normal ${theme.faint}`}>Crea un proyecto nuevo sin tocar el actual</span>
                  </button>
                  <button type="button" onClick={() => exportToPc('project')} className={`block w-full rounded-lg px-2.5 py-2 text-left text-[9px] font-bold transition ${theme.cardHover} ${theme.text}`}>
                    <span className="block">Guardar en mi PC (.melodevyl.json)</span>
                    <span className={`block text-[7px] font-normal ${theme.faint}`}>Proyecto completo con capas, keyframes y eventos</span>
                  </button>
                  <button type="button" onClick={() => exportToPc('chart')} className={`block w-full rounded-lg px-2.5 py-2 text-left text-[9px] font-bold transition ${theme.cardHover} ${theme.text}`}>
                    <span className="block">Exportar chart (.chart.json)</span>
                    <span className={`block text-[7px] font-normal ${theme.faint}`}>Formato de intercambio / respaldo</span>
                  </button>
                </div>
              </>
            )}
          </div>
          <button type="button" title="Deshacer (Ctrl+Z)" disabled={history.past.length === 0} onClick={undo} className={`grid h-8 w-8 place-items-center rounded-xl border text-[11px] transition disabled:opacity-30 ${theme.button}`}>↶</button>
          <button type="button" title="Rehacer (Ctrl+Y)" disabled={history.future.length === 0} onClick={redo} className={`grid h-8 w-8 place-items-center rounded-xl border text-[11px] transition disabled:opacity-30 ${theme.button}`}>↷</button>
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPanelTab('project')}
            title="Abrir filtro de contenido en el panel Proyecto"
            className={`rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${policy.ok ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-500' : 'border-rose-400/40 bg-rose-500/15 text-rose-500'}`}
          >
            {policy.ok ? '✓ Contenido SFW' : `⚠ ${policy.issues.length} alerta(s)`}
          </button>
          <button type="button" disabled={busy !== null || (!track && !project.audioUrl)} title="Probar el nivel jugable con el chart actual" onClick={handlePlaytestSaveDraft} className={`rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${theme.button}`}>
            🎮 Probar en juego
          </button>
          <button
            type="button"
            disabled={busy !== null || !userId}
            title={userId ? 'Publicar nivel' : 'Inicia sesión para publicar'}
            onClick={() => void saveToCloud({ publish: true })}
            className={`rounded-xl border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${theme.buttonPrimary}`}
          >
            {busy === 'publish' ? 'Publicando…' : 'Publicar'}
          </button>
          {!userId && (
            <Link href="/login?redirect=/play" className={`rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest ${theme.button}`}>
              Iniciar sesión
            </Link>
          )}
        </div>
      </div>

      {/* Barra de reproducción / vista */}
      <div className={`flex flex-wrap items-center gap-2 rounded-2xl border px-3 py-2 ${theme.card}`}>
        <div className={`flex overflow-hidden rounded-xl border ${theme.border}`}>
          <button
            type="button"
            onClick={() => setCenterMode('preview')}
            title="Modo preview: observa el escenario y las flechas"
            className={`px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${centerMode === 'preview' ? theme.activeChip : `${theme.muted} hover:opacity-100`}`}
          >
            👁 Preview
          </button>
          <button
            type="button"
            onClick={() => setCenterMode('editor')}
            title="Modo editor: edita capas, eventos y flechas en el lienzo"
            className={`border-l px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.border} ${centerMode === 'editor' ? theme.activeChip : `${theme.muted} hover:opacity-100`}`}
          >
            ✎ Editor
          </button>
          <button
            type="button"
            onClick={() => { setRecordMode((value) => !value); if (!recordMode) { setCenterMode('preview'); } else if (isRecording) stopRecording(true); }}
            title="Modo grabación (record): pulsa flechas al ritmo del audio"
            className={`border-l px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.border} ${recordMode ? 'bg-rose-500/20 text-rose-300' : `${theme.muted} hover:opacity-100`}`}
          >
            ● REC
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button type="button" title="Volver al inicio (Inicio)" onClick={() => seekTo(0)} className={`grid h-8 w-8 place-items-center rounded-xl border text-[11px] ${theme.button}`}>⏮</button>
          <button type="button" title="Retroceder un paso" onClick={() => stepTime(-1)} className={`grid h-8 w-8 place-items-center rounded-xl border text-[11px] ${theme.button}`}>◀</button>
          <button
            type="button"
            title="Reproducir / Pausar (Espacio)"
            onClick={togglePlayback}
            className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-3 text-[8px] font-black uppercase tracking-widest transition ${theme.buttonPrimary}`}
          >
            {isPlaying ? '⏸ Pausa' : '▶ Play'}
          </button>
          <button type="button" title="Avanzar un paso" onClick={() => stepTime(1)} className={`grid h-8 w-8 place-items-center rounded-xl border text-[11px] ${theme.button}`}>▶</button>
          <button type="button" title="Detener y volver al inicio" onClick={() => { pausePlayback(); seekTo(0); }} className={`grid h-8 w-8 place-items-center rounded-xl border text-[11px] ${theme.button}`}>⏹</button>
        </div>

        <div className={`rounded-xl border px-2.5 py-1 text-[10px] font-black tabular-nums ${theme.cardSoft} ${theme.text}`}>
          {formatTimePrecise(currentTime)} <span className={`text-[7px] font-bold ${theme.faint}`}>/ {formatTimePrecise(duration)}</span>
        </div>
        <span className={`hidden items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest sm:inline-flex ${theme.chip}`} style={{ color: preset.color }}>
          {preset.short} · snap {preset.snapBeats} pulso(s)
        </span>
        <label className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.cardSoft}`}>
          <span className={theme.faint}>Flechas preview</span>
          <select value={previewSkin} onChange={(event) => setPreviewSkin(event.target.value)} className={`rounded border px-1 py-0.5 text-[7px] font-bold outline-none ${theme.input}`}>
            <option value="default">Clásica (por defecto)</option>
            {getSkinList().map((skin) => <option key={skin.id} value={skin.id}>{skin.name}</option>)}
          </select>
        </label>
        <button type="button" onClick={() => setBotPreview((value) => !value)} title="Bot de preview con 100% de precisión" className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${botPreview ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-300' : theme.button}`}>
          Bot preview {botPreview ? 'ON' : 'OFF'}
        </button>
        <button type="button" onClick={() => setShowSpectrogram((value) => !value)} title="Espectrograma del audio real" className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${showSpectrogram ? 'border-fuchsia-400/50 bg-fuchsia-400/15 text-fuchsia-200' : theme.button}`}>
          📊 Espectro
        </button>
        <span className={`text-[8px] font-bold uppercase tracking-widest ${theme.faint}`}>
          {centerMode === 'editor' ? `Herramienta: ${activeToolLabel}` : 'Preview del escenario · pulsa Play para ver caer las flechas'}
        </span>
        {centerMode === 'preview' && (
          <button type="button" onClick={() => setCenterMode('editor')} className={`ml-auto rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}>
            Pasar al editor ✎
          </button>
        )}
      </div>

      {recordMode && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-rose-400/30 bg-rose-500/[0.07] px-3 py-2">
          <span className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-rose-300">
            <span className={`h-2 w-2 rounded-full ${isRecording ? (recordPaused ? 'bg-amber-300' : 'animate-pulse bg-rose-500') : 'bg-rose-400/50'}`} />
            Modo record
          </span>
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Desde
            <input type="number" min={0} max={Math.max(0, duration)} step={0.5} value={recordFrom} onChange={(event) => setRecordFrom(Math.max(0, Number(event.target.value) || 0))} className={`w-16 rounded-lg border px-1.5 py-1 text-[8px] font-bold outline-none ${theme.input}`} />
            s
          </label>
          <label className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            Hasta
            <input type="number" min={0} max={Math.max(0, duration)} step={0.5} value={recordTo} onChange={(event) => setRecordTo(Math.max(0, Number(event.target.value) || 0))} className={`w-16 rounded-lg border px-1.5 py-1 text-[8px] font-bold outline-none ${theme.input}`} />
            s <span className="opacity-60">(0 = final)</span>
          </label>
          {!isRecording ? (
            <button type="button" onClick={startRecording} className="rounded-lg border border-rose-400/50 bg-rose-500/20 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-rose-200 transition hover:bg-rose-500/30">
              ● Grabar
            </button>
          ) : (
            <>
              {recordPaused ? (
                <button type="button" onClick={resumeRecording} className="rounded-lg border border-emerald-400/50 bg-emerald-400/15 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-emerald-200">
                  ▶ Reanudar
                </button>
              ) : (
                <button type="button" onClick={pauseRecording} className="rounded-lg border border-amber-400/50 bg-amber-400/15 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-amber-200">
                  ⏸ Pausar
                </button>
              )}
              <button type="button" onClick={() => stopRecording(false)} className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white">
                ⏹ Detener y guardar
              </button>
              <button type="button" onClick={() => stopRecording(true)} className="rounded-lg border border-rose-400/40 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-rose-300">
                ✕ Descartar toma
              </button>
            </>
          )}
          <span className={`text-[8px] font-bold uppercase tracking-widest ${theme.faint}`}>{isRecording ? recordedNotes.length : recordedNotes.length} flecha(s) en toma · teclas ← ↓ ↑ →</span>
          {project.recordings.length > 0 && (
            <>
              <select
                aria-label="Tomas guardadas del proyecto"
                value={selectedTakeId ?? ''}
                onChange={(event) => setSelectedTakeId(event.target.value || null)}
                className={`max-w-[220px] rounded-lg border px-2 py-1 text-[8px] font-bold outline-none ${theme.input}`}
              >
                <option value="">Tomas guardadas ({project.recordings.length})…</option>
                {project.recordings.map((take) => (
                  <option key={take.id} value={take.id}>{take.label} · {take.notes.length} flechas</option>
                ))}
              </select>
              {selectedTakeId && (() => {
                const take = project.recordings.find((item) => item.id === selectedTakeId);
                if (!take) return null;
                return (
                  <button type="button" onClick={() => applyTakeToChart(take)} className={`rounded-lg border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest ${theme.buttonPrimary}`}>
                    ✓ Aplicar toma al chart
                  </button>
                );
              })()}
              {selectedTakeId && (
                <button type="button" onClick={() => deleteTake(selectedTakeId)} className={`rounded-lg border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>
                  Eliminar toma
                </button>
              )}
            </>
          )}
        </div>
      )}

      {!policy.ok && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-[9px] font-bold text-rose-400">
          <span className="font-black uppercase tracking-widest">Filtro NSFW/gore:</span>
          <span>{policy.issues.map((issue) => `${issue.field} (${issue.categories.map(policyCategoryLabel).join(', ')})`).join(' · ')}</span>
          <button type="button" onClick={() => setPanelTab('project')} className="ml-auto rounded-lg border border-rose-400/40 px-2 py-1 text-[8px] font-black uppercase tracking-widest">Revisar</button>
        </div>
      )}

      {/* Espacio de trabajo: herramientas + lienzo + panel derecho */}
      <div className="grid gap-2.5 xl:grid-cols-[68px_minmax(0,1fr)_336px]">
        <aside className={`flex flex-row flex-wrap gap-1 rounded-2xl border p-1.5 xl:flex-col xl:flex-nowrap xl:overflow-y-auto ${theme.border} ${theme.card} ${theme.scrollbar}`}>
          {(['transform', 'arrow', 'element'] as const).map((group) => (
            <React.Fragment key={group}>
              {group === 'arrow' && <div className={`my-1 h-px w-full ${theme.dark ? 'bg-white/10' : 'bg-slate-200'}`} />}
              {group === 'element' && <div className={`my-1 h-px w-full ${theme.dark ? 'bg-white/10' : 'bg-slate-200'}`} />}
              {TOOL_SHORTCUTS.filter((entry) => entry.group === group).map((entry) => {
                const active = tool === entry.tool;
                return (
                  <button
                    key={entry.tool}
                    type="button"
                    title={`${entry.label}${entry.hint ? ` (${entry.hint})` : ''}`}
                    onClick={() => chooseTool(entry.tool)}
                    className={`flex w-[46px] shrink-0 flex-col items-center gap-0.5 rounded-xl border px-1 py-1.5 transition xl:w-full ${active ? theme.activeChip : `border-transparent ${theme.muted} ${theme.cardHover}`}`}
                  >
                    <span className="text-[15px] leading-none" aria-hidden="true">{entry.glyph}</span>
                    <span className="max-w-full truncate text-[6px] font-black uppercase tracking-wider">{entry.short}</span>
                  </button>
                );
              })}
            </React.Fragment>
          ))}
        </aside>

        <div className={`relative flex min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border p-2 ${theme.border} ${theme.card}`}>
          <div className="flex w-full flex-wrap items-center justify-between gap-2 px-1">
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
                <p className={`truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>{project.artist || track?.artist || '—'} · {project.audioUrl ? 'Audio propio' : track?.name ?? 'Canción'} · offset {project.chartOffset >= 0 ? '+' : ''}{project.chartOffset}s</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${centerMode === 'preview' ? theme.activeChip : theme.chip}`}>
                {centerMode === 'preview' ? 'Centro: Preview' : 'Centro: Editor'}
              </span>
              <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${theme.chip}`}>
                {project.elements.length} capas · {project.events.length} eventos
              </span>
            </div>
          </div>

          <div className="relative flex w-full flex-1 items-center justify-center">
            {recordMode ? (
              (() => {
                const selectedTake = selectedTakeId ? project.recordings.find((take) => take.id === selectedTakeId) : null;
                const stageNotes = isRecording
                  ? recordedNotes
                  : selectedTake
                    ? selectedTake.notes
                    : project.notes;
                return (
                  <RecordStage
                    notes={stageNotes}
                    currentTime={currentTime}
                    previewSkin={previewSkin}
                    recording={isRecording}
                    paused={recordPaused}
                    presses={livePresses}
                  />
                );
              })()
            ) : (
              <EditorCanvas
                project={project}
                tracks={TRACKS_DATA}
                currentTime={currentTime}
                isPlaying={isPlaying}
                playbackKey={playbackKey}
                centerMode={centerMode}
                tool={tool}
                selectedElementId={selectedElementId}
                selectedNoteKey={selectedNoteKey}
                dark={darkMode}
                previewSkin={previewSkin}
                botMode={centerMode === 'preview' && botPreview}
                onSelectElement={selectElement}
                onSelectNote={selectNote}
                onBeginGesture={beginGesture}
                onUpdateElement={(id, patch) => updateElement(id, patch, `canvas-drag-${id}`)}
                onPlaceElement={addElement}
                onPlaceNote={addNote}
              />
            )}
            {centerMode === 'preview' && (
              <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
                <div className={`pointer-events-auto flex items-center gap-2 rounded-full border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest shadow-xl backdrop-blur-md ${theme.card}`}>
                  <span className={theme.muted}>Modo preview</span>
                  <button type="button" onClick={() => setCenterMode('editor')} className={`rounded-full border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest transition ${theme.buttonPrimary}`}>
                    Editar nivel ✎
                  </button>
                </div>
              </div>
            )}
            {dropActive && (
              <div className="pointer-events-none absolute inset-2 z-30 flex items-center justify-center rounded-2xl border-2 border-dashed border-cyan-400 bg-cyan-400/10 text-[11px] font-black uppercase tracking-widest text-cyan-300">
                Suelta tu archivo .melodevyl.json para abrirlo
              </div>
            )}
          </div>

          <div className={`flex w-full flex-wrap items-center justify-between gap-2 border-t px-1 pt-2 text-[8px] font-bold uppercase tracking-widest ${theme.borderSoft} ${theme.faint}`}>
            <span>
              {selectedElement
                ? `Capa seleccionada: ${selectedElement.name} · z ${selectedElement.zIndex} · ${selectedElement.keyframes.length} keyframes`
                : selectedNote
                  ? `Flecha seleccionada: ${selectedNote.note.type.toUpperCase()} · carril ${selectedNote.note.lane} · ${selectedNote.note.time.toFixed(2)}s`
                  : selectedEvent
                    ? `Evento seleccionado: ${EVENT_TYPE_MAP[selectedEvent.type]?.label ?? selectedEvent.type} · ${selectedEvent.time.toFixed(2)}s`
                    : 'Sin selección · elige una herramienta o haz clic sobre un elemento'}
            </span>
            <span>{project.chartOffset !== 0 ? `Offset ${project.chartOffset}s` : 'Offset 0s'} · {project.bpm} BPM</span>
          </div>
        </div>

        <EditorPanel
          project={project}
          tracks={TRACKS_DATA}
          duration={duration}
          currentTime={currentTime}
          selectedElement={selectedElement}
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
          onUploadAudio={uploadAudio}
          onUploadCover={uploadCover}
          onRefreshAlbums={onRefreshAlbums}
          onManageAlbums={() => setAlbumsOpen(true)}
          onTabChange={setPanelTab}
          onUpdateProject={updateProject}
          onGenerateSkeleton={generateSkeleton}
          onApplyComplexity={applyComplexity}
          onUpdateElement={updateElement}
          onDeleteElement={deleteElement}
          onDuplicateElement={duplicateElement}
          onMoveLayer={moveLayer}
          onSelectElement={selectElement}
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
        />
      </div>

      {showSpectrogram && (
        <EditorSpectrogram
          audioUrl={project.audioUrl}
          trackId={project.trackId}
          currentTime={currentTime}
          duration={duration}
          onSeek={seekTo}
          onClose={() => setShowSpectrogram(false)}
        />
      )}

      {/* Timeline profesional */}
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
        onSelectKeyframe={(index) => {
          setSelectedKeyframeIndex(index);
          if (index !== null) setTimelineTab('keyframes');
        }}
        onAddKeyframe={addKeyframe}
        onUpdateKeyframe={updateKeyframe}
        onDeleteKeyframe={deleteKeyframe}
        onBeginGesture={beginGesture}
        onZoomChange={setPxPerSecond}
      />

      {albumsOpen && (
        <div className="fixed inset-0 z-[230] flex items-center justify-center bg-black/75 p-3 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Gestionar álbumes" onClick={() => setAlbumsOpen(false)}>
          <div className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-white/10 bg-card p-4 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-[9px] font-black uppercase tracking-widest text-white/50">Álbumes comunitarios</p>
              <button type="button" onClick={() => setAlbumsOpen(false)} className="rounded-xl border border-white/15 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/60">Cerrar</button>
            </div>
            <AlbumPanel userId={userId} albums={albums} loading={false} onRefresh={async () => { await onRefreshAlbums(); }} />
          </div>
        </div>
      )}
    </div>
  );
}
