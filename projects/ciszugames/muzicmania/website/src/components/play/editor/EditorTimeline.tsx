'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChartNote, EditorElement, EditorKeyframe, LevelEvent } from '@/types/level';
import type { EditorProjectState } from '@/lib/editor/editorModel';
import {
  COMPLEXITY_PRESETS,
  EASING_OPTIONS,
  EVENT_GROUPS,
  EVENT_TYPE_DEFS,
  EVENT_TYPE_MAP,
  LANE_COLORS,
  LANE_GLYPHS,
  NOTE_TRIGGER_MAP,
  formatTime,
  formatTimePrecise,
  snapTime,
} from '@/lib/editor/editorModel';
import type { EditorTool } from './EditorCanvas';
import type { EditorTheme } from './editorTheme';
import type { EditorSpectrumType } from '@/lib/editor/editorPrefs';
import EditorSpectrogram from './EditorSpectrogram';
import { EditorIcon } from './EditorIcons';
import { EVENT_GROUP_ICON, EVENT_ICON, SPECTRUM_ICON } from './EditorIcons';
import { SelectMenu, Slider, type SelectOption } from './EditorUi';
import { getArrowSkinVisual } from '@/lib/arrowSkins';

export type TimelineTab = 'arrows' | 'events' | 'keyframes';

interface EditorTimelineProps {
  project: EditorProjectState;
  duration: number;
  currentTime: number;
  isPlaying: boolean;
  activeTab: TimelineTab;
  tool: EditorTool;
  pxPerSecond: number;
  selectedNoteKey: string | null;
  selectedEventId: string | null;
  selectedElement: EditorElement | null;
  selectedKeyframeIndex: number | null;
  selectedNoteKeys?: Set<string>;
  selectedEventIds?: Set<string>;
  selectedKeyframeIndices?: Set<number>;
  theme: EditorTheme;
  onTabChange: (tab: TimelineTab) => void;
  onTimeChange: (time: number) => void;
  onSelectNote: (key: string | null, additive?: boolean) => void;
  onSelectNotes?: (keys: Set<string>) => void;
  onAddNote: (type: 'tap' | 'hold' | 'mine', lane: number, time: number) => void;
  onMoveNote: (index: number, time: number, lane: number) => void;
  onMoveNotes?: (moves: Array<{ index: number; time: number; lane: number }>, coalesceKey: string) => void;
  onUpdateNote: (index: number, patch: Partial<ChartNote>, coalesceKey?: string) => void;
  onDeleteNote: (index: number) => void;
  onSelectEvent: (id: string | null, additive?: boolean) => void;
  onSelectEvents?: (ids: Set<string>) => void;
  onAddEvent: (type: LevelEvent['type'], time: number) => void;
  onUpdateEvent: (id: string, patch: Partial<LevelEvent>, coalesceKey?: string) => void;
  onDeleteEvent: (id: string) => void;
  onSelectKeyframe: (index: number | null, additive?: boolean) => void;
  onAddKeyframe: () => void;
  onCopySelection?: () => void;
  onPasteSelection?: () => void;
  onDeleteSelection?: () => void;
  onAdjustHolds?: (delta: number) => void;
  onInvertSelection?: () => void;
  hasItemClipboard?: boolean;
  onUpdateKeyframe: (index: number, patch: Partial<EditorKeyframe>, coalesceKey?: string) => void;
  onDeleteKeyframe: (index: number) => void;
  onBeginGesture: () => void;
  onZoomChange: (px: number) => void;
  audioUrl?: string | null;
  showSpectrum?: boolean;
  spectrumType?: EditorSpectrumType;
  onToggleSpectrum?: () => void;
  onSpectrumTypeChange?: (type: EditorSpectrumType) => void;
  onCloseSpectrum?: () => void;
  previewSkin?: string;
}

export const noteKey = (note: Pick<ChartNote, 'time' | 'lane'>) => `${note.time.toFixed(3)}:${note.lane}`;

const RULER_HEIGHT = 28;
const LANE_ROW_HEIGHT = 32;
const EVENT_ROW_HEIGHT = 30;
const KEYFRAME_ROW_HEIGHT = 26;
const LEFT_PAD = 18;
const RIGHT_PAD = 48;

export default function EditorTimeline({
  project,
  duration,
  currentTime,
  isPlaying,
  activeTab,
  tool,
  pxPerSecond,
  selectedNoteKey,
  selectedEventId,
  selectedElement,
  selectedKeyframeIndex,
  selectedNoteKeys,
  selectedEventIds,
  selectedKeyframeIndices,
  theme,
  onTabChange,
  onTimeChange,
  onSelectNote,
  onSelectNotes,
  onAddNote,
  onMoveNote,
  onMoveNotes,
  onUpdateNote,
  onDeleteNote,
  onSelectEvent,
  onSelectEvents,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
  onSelectKeyframe,
  onAddKeyframe,
  onCopySelection,
  onPasteSelection,
  onDeleteSelection,
  onAdjustHolds,
  onInvertSelection,
  hasItemClipboard = false,
  onUpdateKeyframe,
  onDeleteKeyframe,
  onBeginGesture,
  onZoomChange,
  audioUrl,
  showSpectrum = false,
  spectrumType = 'heat',
  onToggleSpectrum,
  onSpectrumTypeChange,
  onCloseSpectrum,
  previewSkin = 'default',
}: EditorTimelineProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [addEventType, setAddEventType] = useState<LevelEvent['type']>('pulse');
  const [marquee, setMarquee] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; kind: 'note' | 'event' | 'keyframe' } | null>(null);

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    window.addEventListener('pointerdown', close, true);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('pointerdown', close, true);
      window.removeEventListener('scroll', close, true);
    };
  }, [contextMenu]);
  const dragRef = useRef<
    | { kind: 'note'; index: number; startX: number; startY: number; origTime: number; origLane: number }
    | { kind: 'notes'; items: Array<{ index: number; origTime: number; origLane: number }>; startX: number; startY: number; origTime: number; origLane: number; lastMoves?: Array<{ index: number; time: number; lane: number }> }
    | { kind: 'marquee'; startX: number; startY: number; additive: boolean; lastKeys?: Set<string>; lastEventIds?: Set<string>; lastKeyframes?: Set<number> }
    | { kind: 'note-resize'; index: number; edge: 'start' | 'end'; startX: number; origTime: number; origEndTime: number }
    | { kind: 'event'; id: string; startX: number; origTime: number }
    | { kind: 'event-resize'; id: string; edge: 'start' | 'end'; startX: number; origTime: number; origDuration: number }
    | { kind: 'keyframe'; index: number; startX: number; origTime: number }
    | null
  >(null);
  const paintRef = useRef<{ lastCell: string; type: 'tap' | 'hold' | 'mine' } | null>(null);
  const eventClickRef = useRef<{ id: string; moved: boolean } | null>(null);
  const snapBeats = COMPLEXITY_PRESETS[project.complexity]?.snapBeats ?? 0.5;
  const beatSec = 60 / Math.max(40, project.bpm || 120);
  const skinVisual = getArrowSkinVisual(previewSkin || 'default');
  const skinLanePalette = skinVisual.colors.length > 0 ? skinVisual.colors : LANE_COLORS;
  const laneColor = useCallback((lane: number) => skinLanePalette[lane % skinLanePalette.length] ?? LANE_COLORS[lane] ?? '#22d3ee', [skinLanePalette]);
  const contentWidth = Math.max(720, LEFT_PAD + duration * pxPerSecond + RIGHT_PAD);
  const timeToX = useCallback((time: number) => LEFT_PAD + Math.max(0, time) * pxPerSecond, [pxPerSecond]);
  const xToTime = useCallback((clientX: number) => {
    const el = scrollRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    return Math.max(0, (clientX - rect.left + el.scrollLeft - LEFT_PAD) / pxPerSecond);
  }, [pxPerSecond]);

  // Auto-seguir el playhead durante la reproducción.
  useEffect(() => {
    if (!isPlaying) return;
    const el = scrollRef.current;
    if (!el) return;
    const x = timeToX(currentTime);
    if (x > el.scrollLeft + el.clientWidth - 90) {
      el.scrollLeft = Math.max(0, x - el.clientWidth * 0.35);
    } else if (x < el.scrollLeft + 40) {
      el.scrollLeft = Math.max(0, x - 80);
    }
  }, [currentTime, isPlaying, timeToX]);

  const ticks = useMemo(() => {
    const beatPx = beatSec * pxPerSecond;
    const options = [1, 2, 4, 8, 16, 32];
    const everyBeats = options.find((value) => value * beatPx >= 26) ?? 32;
    const totalBeats = Math.min(4000, Math.ceil(duration / beatSec) + 1);
    const list: Array<{ time: number; beat: number; major: boolean; label: string | null }> = [];
    for (let beat = 0; beat <= totalBeats; beat += everyBeats) {
      const time = beat * beatSec;
      if (time > duration + 0.5) break;
      const major = beat % 4 === 0;
      const showLabel = (everyBeats * beatPx * 4 >= 62) ? major : true;
      list.push({
        time,
        beat,
        major,
        label: showLabel ? formatTime(time) : null,
      });
    }
    return list;
  }, [beatSec, duration, pxPerSecond]);

  const beginDrag = (event: React.PointerEvent, payload: NonNullable<typeof dragRef.current>) => {
    event.stopPropagation();
    try { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); } catch { /* noop */ }
    dragRef.current = payload;
    onBeginGesture();
  };

  const contentPoint = (event: { clientX: number; clientY: number }) => {
    const el = scrollRef.current;
    if (!el) return { x: event.clientX, y: event.clientY };
    const rect = el.getBoundingClientRect();
    return { x: event.clientX - rect.left + el.scrollLeft, y: event.clientY - rect.top };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    // Pintar flechas arrastrando sobre la cuadrícula.
    if (paintRef.current) {
      const target = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null;
      const laneAttr = target?.dataset?.lane;
      if (laneAttr !== undefined) {
        const lane = Number(laneAttr);
        const time = snapTime(xToTime(event.clientX), project.bpm, snapBeats);
        const cell = `${time.toFixed(3)}:${lane}`;
        if (cell !== paintRef.current.lastCell) {
          paintRef.current.lastCell = cell;
          onAddNote(paintRef.current.type, lane, time);
        }
      }
      return;
    }
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    if (drag.kind === 'note') {
      const newTime = snapTime(Math.max(0, drag.origTime + dx / pxPerSecond), project.bpm, snapBeats);
      const dy = event.clientY - drag.startY;
      const newLane = Math.max(0, Math.min(3, drag.origLane + Math.round(dy / LANE_ROW_HEIGHT)));
      onMoveNote(drag.index, newTime, newLane);
      onSelectNote(`${newTime.toFixed(3)}:${newLane}`);
    } else if (drag.kind === 'notes') {
      const baseTime = snapTime(Math.max(0, drag.origTime + dx / pxPerSecond), project.bpm, snapBeats);
      const dy = event.clientY - drag.startY;
      const newLane = Math.max(0, Math.min(3, drag.origLane + Math.round(dy / LANE_ROW_HEIGHT)));
      const deltaTime = baseTime - drag.origTime;
      const deltaLane = newLane - drag.origLane;
      const moves = drag.items.map((item) => ({
        index: item.index,
        time: snapTime(Math.max(0, item.origTime + deltaTime), project.bpm, snapBeats),
        lane: Math.max(0, Math.min(3, item.origLane + deltaLane)),
      }));
      drag.lastMoves = moves;
      if (onMoveNotes) onMoveNotes(moves, `drag-notes-${drag.items[0]?.index ?? 0}`);
      else moves.forEach((move) => onMoveNote(move.index, move.time, move.lane));
    } else if (drag.kind === 'marquee') {
      const start = contentPoint(event);
      const x = Math.min(drag.startX, start.x);
      const y = Math.min(drag.startY, start.y);
      const w = Math.abs(start.x - drag.startX);
      const h = Math.abs(start.y - drag.startY);
      setMarquee({ x, y, w, h });
      const x1 = Math.min(drag.startX, start.x);
      const x2 = Math.max(drag.startX, start.x);
      const y1 = Math.min(drag.startY, start.y);
      const y2 = Math.max(drag.startY, start.y);
      if (activeTab === 'arrows') {
        const keys = new Set<string>();
        project.notes.forEach((note) => {
          const row = [3, 1, 2, 0].indexOf(note.lane);
          if (row < 0) return;
          const nx = timeToX(note.time);
          const nw = note.type === 'hold' && note.endTime !== undefined ? Math.max(16, (note.endTime - note.time) * pxPerSecond) : 16;
          const ny = RULER_HEIGHT + row * LANE_ROW_HEIGHT + 4;
          if (nx + nw >= x1 && nx <= x2 && ny + 24 >= y1 && ny <= y2) keys.add(noteKey(note));
        });
        drag.lastKeys = keys;
        onSelectNotes?.(keys);
      } else if (activeTab === 'events') {
        const ids = new Set<string>();
        project.events.forEach((ev) => {
          if (!ev.id) return;
          const group = EVENT_TYPE_MAP[ev.type]?.group ?? 'energia';
          const row = EVENT_GROUPS.findIndex((entry) => entry.id === group);
          if (row < 0) return;
          const ex = timeToX(ev.time);
          const ew = ev.duration && ev.duration > 0 ? Math.max(18, ev.duration * pxPerSecond) : 18;
          const ey = RULER_HEIGHT + row * EVENT_ROW_HEIGHT + 4;
          if (ex + ew >= x1 && ex <= x2 && ey + 22 >= y1 && ey <= y2) ids.add(ev.id);
        });
        drag.lastEventIds = ids;
        onSelectEvents?.(ids);
      } else if (activeTab === 'keyframes' && selectedElement) {
        const indices = new Set<number>();
        selectedElement.keyframes.forEach((frame, index) => {
          const fx = timeToX(frame.time);
          const fyBase = RULER_HEIGHT;
          for (let r = 0; r < keyframeRows.length; r += 1) {
            if (frame[keyframeRows[r].key] === undefined) continue;
            const fy = fyBase + r * KEYFRAME_ROW_HEIGHT + KEYFRAME_ROW_HEIGHT / 2;
            if (fx >= x1 && fx <= x2 && fy >= y1 && fy <= y2) { indices.add(index); break; }
          }
        });
        drag.lastKeyframes = indices;
        onSelectKeyframe(null);
        indices.forEach((idx) => onSelectKeyframe(idx, true));
      }
      return;
    } else if (drag.kind === 'note-resize') {
      const delta = dx / pxPerSecond;
      if (drag.edge === 'end') {
        const snapped = snapTime(drag.origEndTime + delta, project.bpm, snapBeats);
        const newEnd = Math.min(duration, Math.max(drag.origTime + 0.05, snapped));
        onUpdateNote(drag.index, { endTime: Math.round(newEnd * 1000) / 1000 }, `resize-note-${drag.index}-end`);
      } else {
        const snapped = snapTime(Math.max(0, drag.origTime + delta), project.bpm, snapBeats);
        const newStart = Math.min(snapped, Math.max(0, drag.origEndTime - 0.05));
        onUpdateNote(drag.index, { time: Math.round(newStart * 1000) / 1000, endTime: Math.round(drag.origEndTime * 1000) / 1000 }, `resize-note-${drag.index}-start`);
      }
    } else if (drag.kind === 'event') {
      if (eventClickRef.current) eventClickRef.current.moved = true;
      const newTime = snapTime(Math.max(0, drag.origTime + dx / pxPerSecond), project.bpm, Math.min(snapBeats, 0.25));
      onUpdateEvent(drag.id, { time: newTime }, `drag-event-${drag.id}`);
    } else if (drag.kind === 'event-resize') {
      if (eventClickRef.current) eventClickRef.current.moved = true;
      const delta = dx / pxPerSecond;
      const snap = Math.min(snapBeats, 0.25);
      const origEnd = drag.origTime + Math.max(0.05, drag.origDuration);
      if (drag.edge === 'end') {
        const snapped = snapTime(origEnd + delta, project.bpm, snap);
        const end = Math.min(Math.max(duration, origEnd), Math.max(drag.origTime + 0.05, snapped));
        const nextDuration = Math.max(0.05, end - drag.origTime);
        onUpdateEvent(drag.id, { time: Math.round(drag.origTime * 1000) / 1000, duration: Math.round(nextDuration * 1000) / 1000 }, `resize-event-${drag.id}-end`);
      } else {
        const snapped = snapTime(Math.max(0, drag.origTime + delta), project.bpm, snap);
        const newStart = Math.max(0, Math.min(origEnd - 0.05, snapped));
        const nextDuration = Math.max(0.05, origEnd - newStart);
        onUpdateEvent(drag.id, { time: Math.round(newStart * 1000) / 1000, duration: Math.round(nextDuration * 1000) / 1000 }, `resize-event-${drag.id}-start`);
      }
    } else if (drag.kind === 'keyframe') {
      const newTime = snapTime(Math.max(0, drag.origTime + dx / pxPerSecond), project.bpm, snapBeats);
      onUpdateKeyframe(drag.index, { time: newTime }, `drag-kf-${selectedElement?.id ?? 'el'}-${drag.index}`);
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (drag?.kind === 'notes' && drag.lastMoves?.length) {
      if (drag.lastMoves.length > 1) {
        onSelectNotes?.(new Set(drag.lastMoves.map((move) => `${move.time.toFixed(3)}:${move.lane}`)));
      } else if (drag.lastMoves[0]) {
        onSelectNote(`${drag.lastMoves[0].time.toFixed(3)}:${drag.lastMoves[0].lane}`);
      }
    }
    paintRef.current = null;
    dragRef.current = null;
    setMarquee(null);
  };

  const scrubFromEvent = (event: React.PointerEvent<HTMLDivElement>) => {
    const raw = xToTime(event.clientX);
    onTimeChange(snapTime(raw, project.bpm, Math.min(snapBeats, 0.25)));
  };

  const handleRulerPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* noop */ }
    scrubFromEvent(event);
  };

  const handleRulerPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.buttons === 1 && !dragRef.current && !paintRef.current) scrubFromEvent(event);
  };

  const handleLanePointerDown = (event: React.PointerEvent<HTMLDivElement>, lane: number) => {
    if (event.button !== 0) return;
    const rawTime = xToTime(event.clientX);
    const time = snapTime(rawTime, project.bpm, snapBeats);
    if (tool === 'tap' || tool === 'hold' || tool === 'mine') {
      onAddNote(tool, lane, time);
      paintRef.current = { lastCell: `${time.toFixed(3)}:${lane}`, type: tool };
      onTimeChange(time);
      return;
    }
    if (tool === 'select' || tool === 'lasso') {
      const start = contentPoint(event);
      dragRef.current = { kind: 'marquee', startX: start.x, startY: start.y, additive: event.shiftKey || event.ctrlKey || event.metaKey };
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* noop */ }
      setMarquee({ x: start.x, y: start.y, w: 0, h: 0 });
      if (!event.shiftKey && !event.ctrlKey && !event.metaKey && !onSelectNotes) onSelectNote(null);
      return;
    }
    onSelectNote(null);
    onTimeChange(time);
  };

  const handleLanePointerMove = (event: React.PointerEvent<HTMLDivElement>, lane: number) => {
    if (!paintRef.current || event.buttons !== 1) return;
    const time = snapTime(xToTime(event.clientX), project.bpm, snapBeats);
    const cell = `${time.toFixed(3)}:${lane}`;
    if (cell !== paintRef.current.lastCell) {
      paintRef.current.lastCell = cell;
      onAddNote(paintRef.current.type, lane, time);
    }
  };

  const handleEventRowDoubleClick = (event: React.MouseEvent<HTMLDivElement>, group: string) => {
    const time = snapTime(xToTime(event.clientX), project.bpm, Math.min(snapBeats, 0.25));
    const def = EVENT_TYPE_DEFS.find((entry) => entry.group === group) ?? EVENT_TYPE_DEFS[0];
    onAddEvent(def.type, time);
  };

  const selectedEvent = selectedEventId ? project.events.find((event) => event.id === selectedEventId) ?? null : null;
  const keyframeRows: Array<{ key: keyof EditorKeyframe; label: string; color: string }> = [
    { key: 'x', label: 'Posición X', color: '#22d3ee' },
    { key: 'y', label: 'Posición Y', color: '#22d3ee' },
    { key: 'scale', label: 'Escala', color: '#34d399' },
    { key: 'rotation', label: 'Rotación', color: '#facc15' },
    { key: 'opacity', label: 'Opacidad', color: '#a855f7' },
    { key: 'color', label: 'Color', color: '#f472b6' },
  ];

  return (
    <section className={`flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border ${theme.border} ${theme.card} shadow-xl`}>
      {/* Cabecera de controles de timeline */}
      <div className={`flex flex-wrap items-center gap-2 border-b ${theme.borderSoft} px-3 py-2`}>
        <div className="flex items-center gap-1 rounded-xl border border-inherit p-0.5" style={{ borderColor: theme.dark ? 'rgba(255,255,255,0.1)' : '#cbd5e1' }}>
          {([
            { id: 'arrows' as const, label: 'Flechas', count: project.notes.length, icon: 'arrows' as const },
            { id: 'events' as const, label: 'Eventos', count: project.events.length, icon: 'events' as const },
            { id: 'keyframes' as const, label: 'Keyframes', count: selectedElement?.keyframes.length ?? 0, icon: 'keyframe' as const },
          ]).map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => onTabChange(entry.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest transition ${activeTab === entry.id ? theme.activeChip : `border-transparent ${theme.muted} hover:opacity-100`}`}
            >
              <EditorIcon name={entry.icon} size={11} />
              {entry.label} <span className="opacity-60">({entry.count})</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={onCopySelection} disabled={!onCopySelection} title="Copiar selección (Ctrl+C)" className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-35 ${theme.button}`}>
            <EditorIcon name="copy" size={11} /> Copiar
          </button>
          <button type="button" onClick={onPasteSelection} disabled={!onPasteSelection || !hasItemClipboard} title="Pegar en el tiempo actual (Ctrl+V)" className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-35 ${theme.button}`}>
            <EditorIcon name="download" size={11} /> Pegar
          </button>
          <button type="button" onClick={onDeleteSelection} disabled={!onDeleteSelection} title="Eliminar selección (Supr)" className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[8px] font-black uppercase tracking-widest text-rose-300 transition disabled:opacity-35 ${theme.button}`}>
            <EditorIcon name="trash" size={11} /> Eliminar
          </button>
          <button type="button" onClick={onInvertSelection} disabled={!onInvertSelection} title="Invertir carriles de la selección (espejo, holds incluidos)" className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-35 ${theme.button}`}>
            <EditorIcon name="sliders" size={11} /> Invertir
          </button>
          {activeTab === 'arrows' && onAdjustHolds && (
            <>
              <button type="button" onClick={() => onAdjustHolds(-0.25)} title="Acortar holds seleccionados 0.25s" className={`rounded-lg border px-2 py-1 text-[8px] font-black uppercase tracking-widest ${theme.button}`}>Hold −</button>
              <button type="button" onClick={() => onAdjustHolds(0.25)} title="Alargar holds seleccionados 0.25s" className={`rounded-lg border px-2 py-1 text-[8px] font-black uppercase tracking-widest ${theme.button}`}>Hold +</button>
            </>
          )}
        </div>

        <div className={`ml-auto flex items-center gap-1.5 text-[9px] font-bold tabular-nums ${theme.text}`}>
          <span className={`rounded-lg border px-2 py-1 ${theme.cardSoft}`}>{formatTimePrecise(currentTime)}</span>
          <span className={`text-[8px] uppercase tracking-widest ${theme.faint}`}>/ {formatTime(duration)}</span>
        </div>

        {activeTab === 'events' && (
          <div className="flex items-center gap-1">
            <SelectMenu
              value={addEventType}
              options={EVENT_TYPE_DEFS.map((def): SelectOption<LevelEvent['type']> => ({
                value: def.type,
                label: def.label,
                description: def.hint,
                icon: EVENT_ICON[def.type],
                color: def.color,
                badge: def.group,
              }))}
              onChange={(value) => setAddEventType(value)}
              theme={theme}
              compact
              searchable
              className="w-[170px]"
              ariaLabel="Tipo de evento a añadir"
            />
            <button
              type="button"
              onClick={() => onAddEvent(addEventType, currentTime)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}
            >
              <EditorIcon name="plus" size={10} /> Evento
            </button>
          </div>
        )}
        {activeTab === 'keyframes' && selectedElement && (
          <button
            type="button"
            onClick={onAddKeyframe}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest transition ${theme.buttonPrimary}`}
          >
            <EditorIcon name="plus" size={10} /> Keyframe aquí
          </button>
        )}

        <div className="flex items-center gap-1">
          {onToggleSpectrum && (
            <div className={`flex items-center gap-0.5 rounded-xl border p-0.5 ${theme.border}`}>
              <button
                type="button"
                onClick={onToggleSpectrum}
                title="Mostrar/ocultar espectro del audio"
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${
                  showSpectrum ? 'border-fuchsia-400/50 bg-fuchsia-400/15 text-fuchsia-200 border-solid' : `border-transparent ${theme.muted} hover:opacity-100`
                }`}
              >
                <EditorIcon name="spectrum" size={11} /> Espectro
              </button>
              {showSpectrum && onSpectrumTypeChange && (['heat', 'wave', 'bars'] as EditorSpectrumType[]).map((spectrumOption) => (
                <button
                  key={spectrumOption}
                  type="button"
                  onClick={() => onSpectrumTypeChange(spectrumOption)}
                  title={spectrumOption === 'heat' ? 'Espectrograma' : spectrumOption === 'wave' ? 'Onda de volumen' : 'Barras de energía'}
                  className={`grid h-6 w-6 place-items-center rounded-md border transition ${
                    spectrumType === spectrumOption ? theme.activeChip : `border-transparent ${theme.muted} hover:opacity-100`
                  }`}
                >
                  <EditorIcon name={SPECTRUM_ICON[spectrumOption]} size={11} />
                </button>
              ))}
            </div>
          )}
          <button type="button" aria-label="Alejar timeline" onClick={() => onZoomChange(Math.max(12, Math.round(pxPerSecond - 10)))} className={`grid h-7 w-7 place-items-center rounded-lg border text-xs ${theme.button}`}>−</button>
          <Slider
            value={pxPerSecond}
            min={12}
            max={240}
            step={1}
            onChange={onZoomChange}
            theme={theme}
            ariaLabel="Zoom de timeline"
            className="w-20"
          />
          <button type="button" aria-label="Acercar timeline" onClick={() => onZoomChange(Math.min(240, Math.round(pxPerSecond + 10)))} className={`grid h-7 w-7 place-items-center rounded-lg border text-xs ${theme.button}`}>＋</button>
        </div>
      </div>

      {showSpectrum && (
        <div className={`shrink-0 border-b px-3 py-2 ${theme.borderSoft}`}>
          <EditorSpectrogram
            audioUrl={audioUrl}
            trackId={project.trackId}
            currentTime={currentTime}
            duration={duration}
            type={spectrumType}
            compact
            onSeek={onTimeChange}
            onClose={onCloseSpectrum}
          />
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* Columna fija de etiquetas */}
        <div className={`w-[104px] shrink-0 border-r ${theme.borderSoft} ${theme.labelBg}`}>
          <div className={`flex h-[28px] items-center justify-between border-b ${theme.borderSoft} px-2 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            <span>{activeTab === 'arrows' ? 'Carriles' : activeTab === 'events' ? 'Grupos' : 'Propiedades'}</span>
          </div>
          {activeTab === 'arrows' && (
            <>
              {[3, 1, 2, 0].map((lane) => (
                <div key={lane} style={{ height: LANE_ROW_HEIGHT }} className={`flex items-center justify-between border-b ${theme.borderSoft} px-2.5`}>
                  <span className="text-base font-black" style={{ color: laneColor(lane) }}>{LANE_GLYPHS[lane]}</span>
                  <span className={`text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>Carril {lane}</span>
                </div>
              ))}
              <div className={`flex items-center justify-between px-2.5 py-1.5 text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>
                {tool === 'tap' || tool === 'hold' || tool === 'mine' ? (
                  <span className={theme.accentText}>Pincel: {tool.toUpperCase()}</span>
                ) : (
                  <span>Seleccionar</span>
                )}
              </div>
            </>
          )}
          {activeTab === 'events' && EVENT_GROUPS.map((group) => (
            <div key={group.id} style={{ height: EVENT_ROW_HEIGHT }} className={`flex items-center gap-1 border-b ${theme.borderSoft} px-1.5`}>
              <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-white/10" style={{ color: group.color }}>
                <EditorIcon name={EVENT_GROUP_ICON[group.id] ?? 'events'} size={11} />
              </span>
              <span className={`min-w-0 flex-1 truncate text-[7px] font-black uppercase tracking-wider ${theme.muted}`}>{group.label}</span>
              <button
                type="button"
                title={`Añadir evento de ${group.label} en el tiempo actual`}
                onClick={(event) => {
                  event.stopPropagation();
                  const def = EVENT_TYPE_DEFS.find((entry) => entry.group === group.id) ?? EVENT_TYPE_DEFS[0];
                  onAddEvent(def.type, snapTime(currentTime, project.bpm, snapBeats));
                }}
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border ${theme.button}`}
              >
                <EditorIcon name="plus" size={9} />
              </button>
            </div>
          ))}
          {activeTab === 'keyframes' && (
            selectedElement ? (
              <>
                {keyframeRows.map((row) => (
                  <div key={row.key} style={{ height: KEYFRAME_ROW_HEIGHT }} className={`flex items-center gap-1.5 border-b ${theme.borderSoft} px-2.5`}>
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: row.color }} />
                    <span className={`truncate text-[8px] font-bold ${theme.muted}`}>{row.label}</span>
                  </div>
                ))}
              </>
            ) : (
              <div className={`p-3 text-[8px] leading-relaxed ${theme.faint}`}>Selecciona una capa para animar sus propiedades.</div>
            )
          )}
        </div>

        {/* Área scrollable con regla, filas y playhead */}
        <div
          ref={scrollRef}
          className={`relative min-h-0 flex-1 overflow-auto overscroll-contain ${theme.timelineBg} ${theme.scrollbar}`}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <div className="relative" style={{ width: contentWidth, minWidth: '100%' }}>
            {/* Regla temporal */}
            <div
              className={`relative h-[28px] cursor-ew-resize select-none border-b ${theme.borderSoft} ${theme.ruler}`}
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
            >
              {ticks.map((tick) => (
                <div key={tick.beat} className="pointer-events-none absolute inset-y-0" style={{ left: timeToX(tick.time) }}>
                  <span className={`absolute bottom-0 w-px ${theme.dark ? 'bg-white/20' : 'bg-slate-400/70'}`} style={{ height: tick.major ? 12 : 6 }} />
                  {tick.label && (
                    <span className={`absolute top-[5px] pl-1 text-[7px] font-bold tabular-nums ${theme.faint}`}>{tick.label}</span>
                  )}
                </div>
              ))}
            </div>

            {/* Líneas de cuadrícula + filas activas */}
            <div className="relative">
              {/* Líneas verticales de pulso */}
              <div className="pointer-events-none absolute inset-0 z-0">
                {ticks.map((tick) => (
                  <span
                    key={`grid-${tick.beat}`}
                    className="absolute inset-y-0 w-px"
                    style={{ left: timeToX(tick.time), backgroundColor: theme.dark ? (tick.major ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.035)') : (tick.major ? 'rgba(30,41,59,0.12)' : 'rgba(30,41,59,0.06)') }}
                  />
                ))}
              </div>

              {activeTab === 'arrows' && (
                <div className="relative z-10">
                  {[3, 1, 2, 0].map((lane, rowIndex) => (
                    <div
                      key={lane}
                      data-lane={lane}
                      className={`relative border-b ${theme.borderSoft} ${rowIndex % 2 === 0 ? theme.rowA : theme.rowB}`}
                      style={{ height: LANE_ROW_HEIGHT }}
                      onPointerDown={(event) => handleLanePointerDown(event, lane)}
                      onPointerMove={(event) => handleLanePointerMove(event, lane)}
                      onContextMenu={(event) => event.preventDefault()}
                    >
                      {project.notes.map((note, index) => {
                        if (note.lane !== lane) return null;
                        const key = noteKey(note);
                        const selected = key === selectedNoteKey || Boolean(selectedNoteKeys?.has(key));
                        const isHold = note.type === 'hold' && note.endTime !== undefined;
                        const width = isHold ? Math.max(22, (note.endTime! - note.time) * pxPerSecond + 10) : 16;
                        const baseColor = note.type === 'mine' ? '#ff2244' : laneColor(note.lane);
                        const color = baseColor;
                        return (
                          <button
                            key={`${index}-${key}`}
                            type="button"
                            title={`${note.type.toUpperCase()} · carril ${note.lane} · ${note.time.toFixed(2)}s${isHold ? ` → ${note.endTime!.toFixed(2)}s` : ''}${note.hitEvents?.length ? ` · ${note.hitEvents.length} evento(s) al acertar` : ''}${note.missEvents?.length ? ` · ${note.missEvents.length} evento(s) al fallar` : ''}`}
                            onPointerDown={(event) => {
                              event.stopPropagation();
                              const additive = event.shiftKey || event.ctrlKey || event.metaKey;
                              onSelectNote(key, additive);
                              onSelectEvent(null);
                              onTimeChange(note.time);
                              if (event.button !== 0) return;
                              if (tool === 'tap' || tool === 'hold' || tool === 'mine') {
                                onDeleteNote(index);
                                return;
                              }
                              if (additive) return;
                              const activeKeys = selectedNoteKeys && selectedNoteKeys.size > 1 && selectedNoteKeys.has(key)
                                ? selectedNoteKeys
                                : new Set([key]);
                              if (activeKeys.size > 1) {
                                const items = project.notes
                                  .map((entry, idx) => ({ entry, idx }))
                                  .filter(({ entry }) => activeKeys.has(noteKey(entry)))
                                  .map(({ entry, idx }) => ({ index: idx, origTime: entry.time, origLane: entry.lane }));
                                beginDrag(event, { kind: 'notes', items, startX: event.clientX, startY: event.clientY, origTime: note.time, origLane: note.lane });
                              } else {
                                beginDrag(event, { kind: 'note', index, startX: event.clientX, startY: event.clientY, origTime: note.time, origLane: note.lane });
                              }
                            }}
                            onContextMenu={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              if (!selected) onSelectNote(key);
                              onTimeChange(note.time);
                              setContextMenu({ x: event.clientX, y: event.clientY, kind: 'note' });
                            }}
                            className={`group absolute top-1/2 flex h-[24px] -translate-y-1/2 items-center gap-1 overflow-hidden rounded-md border px-1 text-left text-[7px] font-black text-black transition ${selected ? 'z-20 ring-2 ring-white shadow-lg' : 'z-10 hover:brightness-110'}`}
                            style={{
                              left: timeToX(note.time),
                              width,
                              backgroundColor: color,
                              backgroundImage: isHold
                                ? `linear-gradient(90deg, ${color} 0%, ${color}ee 62%, ${color}55 100%)`
                                : undefined,
                              borderColor: selected ? '#ffffff' : `${color}cc`,
                              boxShadow: selected ? `0 0 14px ${color}` : `0 0 8px ${color}55`,
                            }}
                          >
                            {isHold && <span className="pointer-events-none absolute inset-x-1 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-black/25" />}
                            {!isHold && width >= 14 && (
                              <span className="pointer-events-none relative z-10 mx-auto text-[9px] leading-none">
                                {note.type === 'mine' ? '✕' : LANE_GLYPHS[note.lane]}
                              </span>
                            )}
                            {isHold && width >= 44 && (
                              <span className="pointer-events-none relative z-10 truncate text-[6px] uppercase">{note.time.toFixed(1)}s</span>
                            )}
                            {(note.hitEvents?.length ?? 0) > 0 && <span className="pointer-events-none absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-emerald-500 ring-1 ring-black/40" />}
                            {(note.missEvents?.length ?? 0) > 0 && <span className="pointer-events-none absolute bottom-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-rose-600 ring-1 ring-black/40" />}
                            {isHold && (
                              <>
                                <span
                                  role="slider"
                                  aria-label={`Ajustar inicio del hold en ${note.time.toFixed(2)} segundos`}
                                  aria-valuemin={0}
                                  aria-valuemax={Number(note.endTime?.toFixed(2) ?? 0)}
                                  aria-valuenow={Number(note.time.toFixed(2))}
                                  tabIndex={0}
                                  title="Arrastra el borde izquierdo para cambiar el inicio"
                                  onPointerDown={(event) => {
                                    event.preventDefault();
                                    event.stopPropagation();
                                    if (event.button !== 0) return;
                                    onSelectNote(key);
                                    onSelectEvent(null);
                                    onTimeChange(note.time);
                                    beginDrag(event, {
                                      kind: 'note-resize',
                                      index,
                                      edge: 'start',
                                      startX: event.clientX,
                                      origTime: note.time,
                                      origEndTime: note.endTime!,
                                    });
                                  }}
                                  className={`absolute inset-y-0 left-0 z-30 flex w-2.5 cursor-ew-resize items-center justify-center rounded-l-md bg-black/25 transition hover:bg-black/55 ${selected ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'}`}
                                >
                                  <span className="pointer-events-none h-2.5 w-[2px] rounded-full bg-white/85" />
                                </span>
                                <span
                                  role="slider"
                                  aria-label={`Ajustar fin del hold en ${note.endTime!.toFixed(2)} segundos`}
                                  aria-valuemin={Number(note.time.toFixed(2))}
                                  aria-valuemax={Number(duration.toFixed(2))}
                                  aria-valuenow={Number(note.endTime!.toFixed(2))}
                                  tabIndex={0}
                                  title="Arrastra el borde derecho para alargar o acortar el hold"
                                  onPointerDown={(event) => {
                                    event.preventDefault();
                                    event.stopPropagation();
                                    if (event.button !== 0) return;
                                    onSelectNote(key);
                                    onSelectEvent(null);
                                    onTimeChange(note.endTime!);
                                    beginDrag(event, {
                                      kind: 'note-resize',
                                      index,
                                      edge: 'end',
                                      startX: event.clientX,
                                      origTime: note.time,
                                      origEndTime: note.endTime!,
                                    });
                                  }}
                                  className={`absolute inset-y-0 right-0 z-30 flex w-2.5 cursor-ew-resize items-center justify-center rounded-r-md bg-black/25 transition hover:bg-black/55 ${selected ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'}`}
                                >
                                  <span className="pointer-events-none h-2.5 w-[2px] rounded-full bg-white/85" />
                                </span>
                              </>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                  {project.notes.length === 0 && (
                    <div className={`pointer-events-none absolute inset-0 z-20 flex items-center justify-center text-[9px] font-bold uppercase tracking-widest ${theme.faint}`}>
                      Elige TAP / HOLD / MINE y haz clic o arrastra aquí para pintar flechas
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'events' && (
                <div className="relative z-10">
                  {(() => {
                    const automation = project.scene?.automation;
                    if (!automation) return null;
                    const entries = [
                      { key: 'bounce', label: 'Bounce auto', icon: 'bounce' as const, config: automation.bounce, color: '#a855f7' },
                      { key: 'pulse', label: 'Pulse auto', icon: 'pulse' as const, config: automation.pulse, color: '#22d3ee' },
                      { key: 'flash', label: 'Flash auto', icon: 'flash' as const, config: automation.flash, color: '#facc15' },
                      { key: 'autoWait', label: 'Autoespera espectro', icon: 'clock' as const, config: automation.autoWait, color: '#34d399' },
                    ].filter((entry) => entry.config.enabled);
                    if (entries.length === 0) return null;
                    return (
                      <div className="pointer-events-none relative z-30 flex flex-wrap items-center gap-1.5 border-b border-cyan-300/20 bg-cyan-400/[0.06] px-2 py-1" title="Automatizaciones del proyecto: activas y no eliminables desde el timeline">
                        <span className={`inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
                          <EditorIcon name="lock" size={9} /> Auto
                        </span>
                        {entries.map((entry) => (
                          <span
                            key={entry.key}
                            className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[6px] font-black uppercase tracking-widest"
                            style={{ borderColor: `${entry.color}66`, backgroundColor: `${entry.color}22`, color: entry.color }}
                          >
                            <EditorIcon name={entry.icon} size={8} /> {entry.label}
                          </span>
                        ))}
                        <span className={`ml-auto text-[6px] font-bold uppercase tracking-widest ${theme.faint}`}>No eliminables · añade eventos extra con doble clic</span>
                      </div>
                    );
                  })()}
                  {EVENT_GROUPS.map((group, rowIndex) => (
                    <div
                      key={group.id}
                      className={`relative border-b ${theme.borderSoft} ${rowIndex % 2 === 0 ? theme.rowA : theme.rowB}`}
                      style={{ height: EVENT_ROW_HEIGHT }}
                      onPointerDown={(event) => {
                        if (event.button !== 0 || (event.target as Element).closest('button')) return;
                        if (tool !== 'select' && tool !== 'lasso') return;
                        const start = contentPoint(event);
                        dragRef.current = { kind: 'marquee', startX: start.x, startY: start.y, additive: event.shiftKey || event.ctrlKey || event.metaKey };
                        try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* noop */ }
                        setMarquee({ x: start.x, y: start.y, w: 0, h: 0 });
                      }}
                      onDoubleClick={(event) => handleEventRowDoubleClick(event, group.id)}
                      title={`Doble clic para añadir evento de ${group.label}`}
                    >
                      {project.events.filter((event) => (EVENT_TYPE_MAP[event.type]?.group ?? 'energia') === group.id).map((event) => {
                        const def = EVENT_TYPE_MAP[event.type] ?? EVENT_TYPE_DEFS[0];
                        const selected = selectedEventId === event.id || Boolean(event.id && selectedEventIds?.has(event.id));
                        const width = event.duration && event.duration > 0 ? Math.max(18, event.duration * pxPerSecond) : 18;
                        return (
                          <button
                            key={event.id}
                            type="button"
                            title={`${def.label} · ${event.time.toFixed(2)}s · ${String(event.data)}${event.label ? ` · ${event.label}` : ''}`}
                            onPointerDown={(eventPointer) => {
                              eventPointer.stopPropagation();
                              if (!event.id) return;
                              const additive = eventPointer.shiftKey || eventPointer.ctrlKey || eventPointer.metaKey;
                              onSelectEvent(event.id, additive);
                              onSelectNote(null);
                              onTimeChange(event.time);
                              if (eventPointer.button === 0 && !additive) {
                                eventClickRef.current = { id: event.id, moved: false };
                                beginDrag(eventPointer, { kind: 'event', id: event.id, startX: eventPointer.clientX, origTime: event.time });
                              }
                            }}
                            onClick={(eventPointer) => {
                              if (eventPointer.button !== 0 || !event.id) return;
                              if (eventClickRef.current && eventClickRef.current.id === event.id && !eventClickRef.current.moved) {
                                eventClickRef.current = null;
                                eventClickRef.current = null;
                              setContextMenu({ x: eventPointer.clientX, y: eventPointer.clientY, kind: 'event' });
                              }
                            }}
                            onContextMenu={(eventPointer) => {
                              eventPointer.preventDefault();
                              eventPointer.stopPropagation();
                              if (!event.id) return;
                              if (!selected) onSelectEvent(event.id);
                              onTimeChange(event.time);
                              eventClickRef.current = null;
                              setContextMenu({ x: eventPointer.clientX, y: eventPointer.clientY, kind: 'event' });
                            }}
                            className={`group absolute top-1/2 flex h-[22px] -translate-y-1/2 items-center gap-1 overflow-hidden rounded-md border px-1.5 text-[7px] font-black uppercase tracking-wider text-black transition ${selected ? 'z-20 ring-2 ring-white' : 'z-10 hover:brightness-110'}`}
                            style={{
                              left: timeToX(event.time),
                              width,
                              backgroundColor: event.color ?? def.color,
                              borderColor: selected ? '#ffffff' : 'rgba(0,0,0,0.3)',
                              boxShadow: selected ? `0 0 14px ${def.color}` : `0 0 8px ${def.color}44`,
                            }}
                          >
                            <EditorIcon name={EVENT_ICON[event.type] ?? 'events'} size={10} className="pointer-events-none shrink-0" />
                            <span className="pointer-events-none truncate">{width >= 58 ? `${def.label}: ${String(event.data)}` : def.label}</span>
                            {event.duration !== undefined && event.duration > 0 && (
                              <>
                                <span
                                  role="slider"
                                  aria-label={`Ajustar inicio de ${def.label}`}
                                  aria-valuemin={0}
                                  aria-valuemax={Number((event.time + event.duration).toFixed(2))}
                                  aria-valuenow={Number(event.time.toFixed(2))}
                                  tabIndex={0}
                                  title="Arrastra el borde izquierdo para cambiar inicio y duración"
                                  onPointerDown={(eventPointer) => {
                                    eventPointer.preventDefault();
                                    eventPointer.stopPropagation();
                                    if (eventPointer.button !== 0 || !event.id) return;
                                    onSelectEvent(event.id);
                                    onSelectNote(null);
                                    onTimeChange(event.time);
                                    beginDrag(eventPointer, {
                                      kind: 'event-resize',
                                      id: event.id,
                                      edge: 'start',
                                      startX: eventPointer.clientX,
                                      origTime: event.time,
                                      origDuration: event.duration!,
                                    });
                                  }}
                                  className={`absolute inset-y-0 left-0 z-30 flex w-2 cursor-ew-resize items-center justify-center rounded-l-md bg-black/25 transition hover:bg-black/55 ${selected ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'}`}
                                >
                                  <span className="pointer-events-none h-2 w-[2px] rounded-full bg-white/85" />
                                </span>
                                <span
                                  role="slider"
                                  aria-label={`Ajustar duración de ${def.label}`}
                                  aria-valuemin={0}
                                  aria-valuemax={Number(duration.toFixed(2))}
                                  aria-valuenow={Number((event.time + event.duration).toFixed(2))}
                                  tabIndex={0}
                                  title="Arrastra el borde derecho para alargar o acortar la duración"
                                  onPointerDown={(eventPointer) => {
                                    eventPointer.preventDefault();
                                    eventPointer.stopPropagation();
                                    if (eventPointer.button !== 0 || !event.id) return;
                                    onSelectEvent(event.id);
                                    onSelectNote(null);
                                    onTimeChange(event.time);
                                    beginDrag(eventPointer, {
                                      kind: 'event-resize',
                                      id: event.id,
                                      edge: 'end',
                                      startX: eventPointer.clientX,
                                      origTime: event.time,
                                      origDuration: event.duration!,
                                    });
                                  }}
                                  className={`absolute inset-y-0 right-0 z-30 flex w-2 cursor-ew-resize items-center justify-center rounded-r-md bg-black/25 transition hover:bg-black/55 ${selected ? 'opacity-100' : 'opacity-70 group-hover:opacity-100'}`}
                                >
                                  <span className="pointer-events-none h-2 w-[2px] rounded-full bg-white/85" />
                                </span>
                              </>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                  {project.events.length === 0 && (
                    <div className={`pointer-events-none absolute inset-0 z-20 flex items-center justify-center text-[9px] font-bold uppercase tracking-widest ${theme.faint}`}>
                      Añade eventos pulse, bounce, cambio de fondo, personaje o cámara desde la barra superior
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'keyframes' && (
                <div className="relative z-10">
                  {selectedElement ? (
                    keyframeRows.map((row, rowIndex) => (
                      <div
                        key={row.key}
                        className={`relative border-b ${theme.borderSoft} ${rowIndex % 2 === 0 ? theme.rowA : theme.rowB}`}
                        style={{ height: KEYFRAME_ROW_HEIGHT }}
                        onPointerDown={(event) => {
                          if (event.button !== 0 || (event.target as Element).closest('button')) return;
                          if (tool !== 'select' && tool !== 'lasso') return;
                          const start = contentPoint(event);
                          dragRef.current = { kind: 'marquee', startX: start.x, startY: start.y, additive: event.shiftKey || event.ctrlKey || event.metaKey };
                          try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* noop */ }
                          setMarquee({ x: start.x, y: start.y, w: 0, h: 0 });
                        }}
                        onDoubleClick={(event) => {
                          onTimeChange(snapTime(xToTime(event.clientX), project.bpm, snapBeats));
                        }}
                      >
                        {selectedElement.keyframes.map((frame, index) => {
                          if (frame[row.key] === undefined) return null;
                          const selected = selectedKeyframeIndex === index || Boolean(selectedKeyframeIndices?.has(index));
                          return (
                            <button
                              key={`${index}-${row.key}`}
                              type="button"
                              title={`${row.label} = ${String(frame[row.key])} · ${frame.time.toFixed(2)}s · ${frame.easing ?? 'linear'}`}
                              onPointerDown={(event) => {
                                event.stopPropagation();
                                const additive = event.shiftKey || event.ctrlKey || event.metaKey;
                                onSelectKeyframe(index, additive);
                                onTimeChange(frame.time);
                                if (event.button === 0 && !additive) beginDrag(event, { kind: 'keyframe', index, startX: event.clientX, origTime: frame.time });
                              }}
                              onContextMenu={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                if (!selected) onSelectKeyframe(index);
                                onTimeChange(frame.time);
                                setContextMenu({ x: event.clientX, y: event.clientY, kind: 'keyframe' });
                              }}
                              className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] border transition ${selected ? 'z-20 scale-125 ring-2 ring-white' : 'z-10 hover:scale-110'}`}
                              style={{ left: timeToX(frame.time), backgroundColor: row.color, borderColor: selected ? '#ffffff' : 'rgba(0,0,0,0.45)', boxShadow: `0 0 8px ${row.color}88` }}
                            />
                          );
                        })}
                      </div>
                    ))
                  ) : (
                    <div className={`flex h-[180px] items-center justify-center px-4 text-center text-[9px] font-bold uppercase tracking-widest ${theme.faint}`}>
                      Selecciona un elemento gráfico o título para ver y editar sus keyframes
                    </div>
                  )}
                  {selectedElement && selectedElement.keyframes.length === 0 && (
                    <div className={`pointer-events-none absolute inset-0 z-20 flex items-center justify-center text-[9px] font-bold uppercase tracking-widest ${theme.faint}`}>
                      Sin keyframes · pulsa “+ Keyframe aquí” para animar {selectedElement.name}
                    </div>
                  )}
                </div>
              )}

              {marquee && (
                <div
                  className="pointer-events-none absolute z-40 rounded-md border border-cyan-300/80 bg-cyan-400/10 shadow-[0_0_18px_rgba(34,211,238,0.25)]"
                  style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }}
                />
              )}

              {/* Playhead */}
              <div
                className="pointer-events-none absolute bottom-0 top-[-30px] z-30 w-px bg-rose-400"
                style={{ left: timeToX(currentTime), boxShadow: '0 0 10px rgba(251,113,133,0.9)' }}
              >
                <span className="absolute -left-[5px] top-0 h-2.5 w-2.5 rotate-45 rounded-[2px] bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.9)]" />
              </div>
            </div>
          </div>
        </div>

        {/* Inspector rápido contextual de la timeline */}
        <div className={`hidden w-[188px] shrink-0 border-l ${theme.borderSoft} p-2.5 xl:block`}>
          {activeTab === 'arrows' && (
            <div className="space-y-2">
              <p className={`flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.2em] ${theme.faint}`}><EditorIcon name="arrows" size={11} /> Nota seleccionada</p>
              {selectedNoteKey ? (() => {
                const note = project.notes.find((entry) => noteKey(entry) === selectedNoteKey);
                if (!note) return <p className={`text-[9px] ${theme.faint}`}>Selección inválida.</p>;
                const triggers = [...(note.hitEvents ?? []), ...(note.missEvents ?? [])];
                return (
                  <div className="space-y-1.5 text-[9px]">
                    <p className={`font-black uppercase ${theme.text}`}>{note.type.toUpperCase()} · Carril {note.lane}</p>
                    <p className={`tabular-nums ${theme.muted}`}>t = {note.time.toFixed(3)} s</p>
                    {note.endTime !== undefined && <p className={`tabular-nums ${theme.muted}`}>fin = {note.endTime.toFixed(3)} s</p>}
                    <div className={`rounded-lg border p-2 ${theme.cardSoft}`}>
                      <p className={`text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>Eventos de la flecha</p>
                      <p className="mt-1 text-emerald-400">Acierto: {note.hitEvents?.length ?? 0}</p>
                      <p className="text-rose-400">Fallo: {note.missEvents?.length ?? 0}</p>
                      {triggers.length > 0 && (
                        <p className={`mt-1 truncate text-[8px] ${theme.muted}`}>
                          {triggers.map((entry) => NOTE_TRIGGER_MAP[entry.type]?.label ?? entry.type).join(', ')}
                        </p>
                      )}
                    </div>
                    <p className={`text-[8px] leading-relaxed ${theme.faint}`}>Edita sus eventos exactos de acierto/fallo en el Inspector derecho.</p>
                  </div>
                );
              })() : (
                <p className={`text-[9px] leading-relaxed ${theme.faint}`}>Haz clic en una flecha de la timeline o del lienzo para seleccionarla. Arrastra para moverla; usa los bordes de un HOLD para alargarlo o acortarlo; clic derecho elimina.</p>
              )}
            </div>
          )}
          {activeTab === 'events' && (
            <div className="space-y-2">
              <p className={`flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.2em] ${theme.faint}`}><EditorIcon name="events" size={11} /> Evento seleccionado</p>
              {selectedEvent ? (
                <div className="space-y-1.5 text-[9px]">
                  <p className={`flex items-center gap-1.5 font-black uppercase ${theme.text}`}>
                    <EditorIcon name={EVENT_ICON[selectedEvent.type] ?? 'events'} size={12} />
                    {EVENT_TYPE_MAP[selectedEvent.type]?.label ?? selectedEvent.type}
                  </p>
                  <p className={`tabular-nums ${theme.muted}`}>t = {selectedEvent.time.toFixed(3)} s</p>
                  <p className={`${theme.muted}`}>Dato: <span className="font-bold">{String(selectedEvent.data)}</span></p>
                  {selectedEvent.duration !== undefined && <p className={`tabular-nums ${theme.muted}`}>Duración: {selectedEvent.duration}s</p>}
                  {selectedEvent.label && <p className={`truncate ${theme.muted}`}>Etiqueta: {selectedEvent.label}</p>}
                  <p className={`text-[8px] leading-relaxed ${theme.faint}`}>{EVENT_TYPE_MAP[selectedEvent.type]?.hint}</p>
                </div>
              ) : (
                <p className={`text-[9px] leading-relaxed ${theme.faint}`}>Doble clic en una fila de grupo para añadir un evento en ese instante, o usa “+ Evento”. Arrastra para cambiar el tiempo; usa los bordes para ajustar su duración; clic derecho elimina.</p>
              )}
            </div>
          )}
          {activeTab === 'keyframes' && (
            <div className="space-y-2">
              <p className={`flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.2em] ${theme.faint}`}><EditorIcon name="keyframe" size={11} /> Keyframe</p>
              {selectedElement && selectedKeyframeIndex !== null && selectedElement.keyframes[selectedKeyframeIndex] ? (() => {
                const frame = selectedElement.keyframes[selectedKeyframeIndex];
                return (
                  <div className="space-y-1 text-[9px]">
                    <p className={`font-black uppercase ${theme.text}`}>{selectedElement.name}</p>
                    <p className={`tabular-nums ${theme.muted}`}>t = {frame.time.toFixed(3)} s</p>
                    {(['x', 'y', 'scale', 'rotation', 'opacity', 'color'] as const).map((key) => frame[key] !== undefined ? (
                      <p key={key} className={theme.muted}>{key}: <span className="font-bold">{String(frame[key])}</span></p>
                    ) : null)}
                    <p className={theme.muted}>Easing: {EASING_OPTIONS.find((option) => option.id === frame.easing)?.label ?? 'Lineal'}</p>
                    <p className={`text-[8px] leading-relaxed ${theme.faint}`}>Ajusta valores y easing en el Inspector derecho.</p>
                  </div>
                );
              })() : (
                <p className={`text-[9px] leading-relaxed ${theme.faint}`}>
                  {selectedElement ? 'Haz clic en un rombo para editar el keyframe. Arrastra para moverlo en el tiempo; clic derecho elimina.' : 'Selecciona una capa en el lienzo o en la pestaña Capas.'}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      {contextMenu && (
        <div
          className={`fixed z-[120] min-w-[168px] overflow-hidden rounded-xl border p-1 shadow-2xl backdrop-blur-xl ${theme.card}`}
          style={{ left: Math.min(contextMenu.x, typeof window !== 'undefined' ? window.innerWidth - 190 : contextMenu.x), top: Math.min(contextMenu.y, typeof window !== 'undefined' ? window.innerHeight - 230 : contextMenu.y) }}
          onPointerDown={(event) => event.stopPropagation()}
          onContextMenu={(event) => event.preventDefault()}
        >
          <div className={`px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
            {contextMenu.kind === 'note' ? 'Flecha / hold' : contextMenu.kind === 'event' ? 'Evento' : 'Keyframe'}
          </div>
          <button type="button" onClick={() => { onCopySelection?.(); setContextMenu(null); }} disabled={!onCopySelection} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest disabled:opacity-35 ${theme.muted} hover:opacity-100`}>
            <EditorIcon name="copy" size={11} /> Copiar (Ctrl+C)
          </button>
          <button type="button" onClick={() => { onPasteSelection?.(); setContextMenu(null); }} disabled={!onPasteSelection || !hasItemClipboard} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest disabled:opacity-35 ${theme.muted} hover:opacity-100`}>
            <EditorIcon name="download" size={11} /> Pegar (Ctrl+V)
          </button>
          {contextMenu.kind === 'note' && (
            <>
              <button type="button" onClick={() => { onInvertSelection?.(); setContextMenu(null); }} disabled={!onInvertSelection} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest disabled:opacity-35 ${theme.muted} hover:opacity-100`}>
                <EditorIcon name="sliders" size={11} /> Invertir (espejo)
              </button>
              {onAdjustHolds && (
                <>
                  <button type="button" onClick={() => { onAdjustHolds(-0.25); setContextMenu(null); }} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest ${theme.muted} hover:opacity-100`}>
                    <EditorIcon name="minus" size={11} /> Acortar holds
                  </button>
                  <button type="button" onClick={() => { onAdjustHolds(0.25); setContextMenu(null); }} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest ${theme.muted} hover:opacity-100`}>
                    <EditorIcon name="plus" size={11} /> Alargar holds
                  </button>
                </>
              )}
            </>
          )}
          {contextMenu.kind === 'event' && selectedEvent && selectedEvent.id && (
            <>
              <button type="button" onClick={() => { onUpdateEvent(selectedEvent.id!, { time: Math.max(0, snapTime(currentTime, project.bpm, Math.min(snapBeats, 0.25))) }, `event-${selectedEvent.id}-playhead`); setContextMenu(null); }} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest ${theme.muted} hover:opacity-100`}>
                <EditorIcon name="timeline" size={11} /> Mover al playhead
              </button>
              <button type="button" onClick={() => { onUpdateEvent(selectedEvent.id!, { scope: undefined, target: 'all' }, `event-${selectedEvent.id}-scope-clear`); setContextMenu(null); }} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest ${theme.muted} hover:opacity-100`}>
                <EditorIcon name="layers" size={11} /> Alcance: todo el gameplay
              </button>
              {(selectedEvent.type === 'pulse' || selectedEvent.type === 'bounce' || selectedEvent.type === 'flash') && (
                <>
                  <button type="button" onClick={() => { onUpdateEvent(selectedEvent.id!, { scope: { ...(selectedEvent.scope ?? {}), hud: true } }, `event-${selectedEvent.id}-scope-hud`); setContextMenu(null); }} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest ${theme.muted} hover:opacity-100`}>
                    <EditorIcon name="monitor" size={11} /> Incluir HUD / GUI
                  </button>
                  <button type="button" onClick={() => { onUpdateEvent(selectedEvent.id!, { scope: { ...(selectedEvent.scope ?? {}), arrows: true } }, `event-${selectedEvent.id}-scope-arrows`); setContextMenu(null); }} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest ${theme.muted} hover:opacity-100`}>
                    <EditorIcon name="arrows" size={11} /> Incluir flechas
                  </button>
                </>
              )}
              <button type="button" onClick={() => { const list = Array.isArray(selectedEvent.conditions) ? selectedEvent.conditions : []; onUpdateEvent(selectedEvent.id!, { conditions: [...list, { metric: 'misses', operator: '>=', value: 10 }] }, `event-${selectedEvent.id}-cond-add`); setContextMenu(null); }} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest ${theme.muted} hover:opacity-100`}>
                <EditorIcon name="sparkles" size={11} /> Añadir condición de fallos
              </button>
              <button type="button" onClick={() => { onSelectEvent(selectedEvent.id!); onTimeChange(selectedEvent.time); setContextMenu(null); }} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest ${theme.muted} hover:opacity-100`}>
                <EditorIcon name="inspector" size={11} /> Editar en Inspector
              </button>
            </>
          )}
          <button type="button" onClick={() => { onDeleteSelection?.(); setContextMenu(null); }} disabled={!onDeleteSelection} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[8px] font-black uppercase tracking-widest text-rose-300 disabled:opacity-35 hover:bg-rose-500/10">
            <EditorIcon name="trash" size={11} /> Eliminar (Supr)
          </button>
        </div>
      )}
    </section>
  );
}
