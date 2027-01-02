'use client';

import React, { useCallback, useRef } from 'react';
import type { EditorTheme } from './editorTheme';
import type { EditorLayoutTemplate, EditorWindowId } from '@/lib/editor/editorPrefs';
import { EditorIcon, type EditorIconName } from './EditorIcons';

export interface WindowRect {
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
}

export type WindowRects = Record<EditorWindowId, WindowRect>;
export type WindowDockZone = 'left' | 'right' | 'top' | 'bottom';
export type WindowRole = EditorWindowId;

export const MIN_WINDOW_W = 260;
export const MIN_WINDOW_H = 150;

export function clampRect(rect: WindowRect, bounds: { width: number; height: number }): WindowRect {
  const w = Math.max(MIN_WINDOW_W, Math.min(rect.w, Math.max(MIN_WINDOW_W, bounds.width)));
  const h = Math.max(MIN_WINDOW_H, Math.min(rect.h, Math.max(MIN_WINDOW_H, bounds.height)));
  const x = Math.max(0, Math.min(rect.x, Math.max(0, bounds.width - w)));
  const y = Math.max(0, Math.min(rect.y, Math.max(0, bounds.height - h)));
  return { ...rect, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

export function dockZoneTargetRect(zone: WindowDockZone, bounds: { width: number; height: number }): WindowRect {
  const W = Math.max(320, bounds.width);
  const H = Math.max(360, bounds.height);
  if (zone === 'left') return { x: 0, y: Math.round(H * 0.16), w: Math.round(W * 0.18), h: Math.round(H * 0.68), z: 1 };
  if (zone === 'right') return { x: Math.round(W * 0.82), y: Math.round(H * 0.16), w: Math.round(W * 0.18), h: Math.round(H * 0.68), z: 1 };
  if (zone === 'top') return { x: Math.round(W * 0.26), y: 0, w: Math.round(W * 0.48), h: Math.round(H * 0.18), z: 1 };
  return { x: Math.round(W * 0.26), y: Math.round(H * 0.82), w: Math.round(W * 0.48), h: Math.round(H * 0.18), z: 1 };
}

export function dockZoneForRect(rect: WindowRect, bounds: { width: number; height: number }): WindowDockZone | null {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const W = Math.max(320, bounds.width);
  const H = Math.max(360, bounds.height);
  if (cx <= W * 0.2) return 'left';
  if (cx >= W * 0.8) return 'right';
  if (cy <= H * 0.2) return 'top';
  if (cy >= H * 0.8) return 'bottom';
  return null;
}

export interface DockedLayoutOptions {
  visible?: Record<EditorWindowId, boolean>;
  floating?: Partial<Record<EditorWindowId, boolean>>;
  roles?: Record<EditorWindowId, WindowRole>;
}

/**
 * Calcula el mosaico de ventanas encajadas. Las ventanas flotantes no
 * participan: su hueco se reparte entre las encajadas restantes.
 */
export function layoutDockedRects(
  width: number,
  height: number,
  template: EditorLayoutTemplate,
  options: DockedLayoutOptions = {},
): Partial<Record<EditorWindowId, WindowRect>> {
  const visible = options.visible ?? { preview: true, timeline: true, inspector: true, tools: true };
  const floating = options.floating ?? {};
  const roles = options.roles ?? { preview: 'preview', timeline: 'timeline', inspector: 'inspector', tools: 'tools' };
  const docked = (['preview', 'timeline', 'inspector', 'tools'] as EditorWindowId[]).filter((id) => visible[id] && !floating[id]);
  const byRole = new Map<WindowRole, EditorWindowId>();
  for (const id of docked) byRole.set(roles[id] ?? id, id);
  const result: Partial<Record<EditorWindowId, WindowRect>> = {};
  if (width < 980) {
    const compactHeight = Math.max(height, 980);
    const toolsId = byRole.get('tools');
    const previewId = byRole.get('preview');
    const timelineId = byRole.get('timeline');
    const inspectorId = byRole.get('inspector');
    if (toolsId) result[toolsId] = { x: 0, y: 0, w: 68, h: compactHeight, z: 4 };
    const left = toolsId ? 76 : 0;
    const innerWidth = Math.max(260, width - left);
    if (previewId && timelineId && inspectorId) {
      result[previewId] = { x: left, y: 0, w: innerWidth, h: 340, z: 2 };
      result[timelineId] = { x: left, y: 348, w: innerWidth, h: 300, z: 3 };
      result[inspectorId] = { x: left, y: 656, w: innerWidth, h: Math.max(220, compactHeight - 656), z: 5 };
    } else if (previewId && timelineId) {
      const topH = Math.round(compactHeight * 0.5);
      result[previewId] = { x: left, y: 0, w: innerWidth, h: topH, z: 2 };
      result[timelineId] = { x: left, y: topH + 8, w: innerWidth, h: Math.max(200, compactHeight - topH - 8), z: 3 };
    } else {
      const present = [previewId, timelineId, inspectorId].filter((id): id is EditorWindowId => Boolean(id));
      present.forEach((id, index) => {
        const h = Math.max(180, Math.floor(compactHeight / present.length) - 4);
        result[id] = { x: left, y: index * (h + 8), w: innerWidth, h, z: 2 + index };
      });
    }
    return result;
  }
  const gap = 8;
  const toolsId = byRole.get('tools');
  const inspectorId = byRole.get('inspector');
  const previewId = byRole.get('preview');
  const timelineId = byRole.get('timeline');
  const toolsW = template === 'edicion' ? 76 : 70;
  const inspectorW = template === 'edicion' ? 392 : 340;
  const left = toolsId ? toolsW + gap : 0;
  const rightW = inspectorId ? inspectorW + gap : 0;
  const contentW = Math.max(360, width - left - rightW);
  if (toolsId) result[toolsId] = { x: 0, y: 0, w: toolsW, h: height, z: 4 };
  if (inspectorId) result[inspectorId] = { x: width - inspectorW, y: 0, w: inspectorW, h: height, z: 5 };
  const ratio = template === 'preview-timeline' ? 0.58 : 0.54;
  if (previewId && timelineId) {
    const previewH = Math.round(height * ratio);
    result[previewId] = { x: left, y: 0, w: contentW, h: Math.max(220, previewH - gap / 2), z: 2 };
    result[timelineId] = { x: left, y: previewH + gap / 2, w: contentW, h: Math.max(180, height - previewH - gap / 2), z: 3 };
  } else if (previewId) {
    result[previewId] = { x: left, y: 0, w: contentW, h: height, z: 2 };
  } else if (timelineId) {
    result[timelineId] = { x: left, y: 0, w: contentW, h: height, z: 3 };
  }
  return result;
}

/** Compatibilidad: layout clásico con las cuatro ventanas encajadas. */
export function layoutWindowRects(
  width: number,
  height: number,
  template: EditorLayoutTemplate,
  previousZ?: Partial<Record<EditorWindowId, number>>,
): WindowRects {
  const base = layoutDockedRects(width, height, template) as Record<EditorWindowId, WindowRect>;
  const z = (id: EditorWindowId, fallback: number) => previousZ?.[id] ?? fallback;
  return {
    tools: { ...base.tools, z: z('tools', base.tools.z) },
    preview: { ...base.preview, z: z('preview', base.preview.z) },
    timeline: { ...base.timeline, z: z('timeline', base.timeline.z) },
    inspector: { ...base.inspector, z: z('inspector', base.inspector.z) },
  };
}

type ResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

const RESIZE_HANDLES: Array<{ dir: ResizeDir; className: string }> = [
  { dir: 'n', className: 'left-3 right-3 top-0 h-1.5 cursor-ns-resize' },
  { dir: 's', className: 'left-3 right-3 bottom-0 h-1.5 cursor-ns-resize' },
  { dir: 'w', className: 'top-3 bottom-3 left-0 w-1.5 cursor-ew-resize' },
  { dir: 'e', className: 'top-3 bottom-3 right-0 w-1.5 cursor-ew-resize' },
  { dir: 'nw', className: 'left-0 top-0 h-4 w-4 cursor-nwse-resize' },
  { dir: 'ne', className: 'right-0 top-0 h-4 w-4 cursor-nesw-resize' },
  { dir: 'sw', className: 'left-0 bottom-0 h-4 w-4 cursor-nesw-resize' },
  { dir: 'se', className: 'right-0 bottom-0 h-5 w-5 cursor-nwse-resize' },
];

export function FloatingWindow({
  id,
  title,
  icon,
  rect,
  bounds,
  theme,
  visible,
  floating = false,
  onFocus,
  onChange,
  onToggleFloating,
  onDock,
  onDragStateChange,
  actions,
  children,
  className = '',
}: {
  id: EditorWindowId;
  title: string;
  icon: EditorIconName | string;
  rect: WindowRect;
  bounds: { width: number; height: number };
  theme: EditorTheme;
  visible: boolean;
  floating?: boolean;
  onFocus: (id: EditorWindowId) => void;
  onChange: (id: EditorWindowId, rect: WindowRect) => void;
  onToggleFloating?: () => void;
  onDock?: (zone: WindowDockZone) => void;
  onDragStateChange?: (dragging: boolean) => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const dragRef = useRef<{
    mode: 'move' | 'resize';
    dir?: ResizeDir;
    startX: number;
    startY: number;
    rect: WindowRect;
    moved: boolean;
  } | null>(null);
  const rectRef = useRef(rect);
  rectRef.current = rect;

  const begin = useCallback((event: React.PointerEvent, mode: 'move' | 'resize', dir?: ResizeDir) => {
    if (event.button !== 0) return;
    if (mode === 'move') {
      if (!floating) return;
      if ((event.target as HTMLElement).closest('button, input, textarea, select, a')) return;
    }
    event.preventDefault();
    event.stopPropagation();
    onFocus(id);
    if (mode === 'resize' && !floating) onToggleFloating?.();
    try { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); } catch { /* noop */ }
    dragRef.current = { mode, dir, startX: event.clientX, startY: event.clientY, rect: rectRef.current, moved: false };
    if (mode === 'move') onDragStateChange?.(true);
  }, [floating, id, onDragStateChange, onFocus, onToggleFloating]);

  const move = useCallback((event: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 3) return;
    drag.moved = true;
    if (drag.mode === 'move') {
      onChange(id, clampRect({ ...drag.rect, x: drag.rect.x + dx, y: drag.rect.y + dy }, bounds));
      return;
    }
    const dir = drag.dir ?? 'se';
    const rect = drag.rect;
    const right = rect.x + rect.w;
    const bottom = rect.y + rect.h;
    let x = rect.x;
    let y = rect.y;
    let w = rect.w;
    let h = rect.h;
    if (dir.includes('w')) {
      x = Math.max(0, Math.min(right - MIN_WINDOW_W, rect.x + dx));
      w = right - x;
    }
    if (dir.includes('e')) {
      w = Math.max(MIN_WINDOW_W, Math.min(bounds.width - rect.x, rect.w + dx));
    }
    if (dir.includes('n')) {
      y = Math.max(0, Math.min(bottom - MIN_WINDOW_H, rect.y + dy));
      h = bottom - y;
    }
    if (dir.includes('s')) {
      h = Math.max(MIN_WINDOW_H, Math.min(bounds.height - rect.y, rect.h + dy));
    }
    onChange(id, clampRect({ ...rect, x, y, w, h }, bounds));
  }, [bounds, id, onChange]);

  const end = useCallback((event: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    if (drag.mode === 'move') {
      onDragStateChange?.(false);
      if (drag.moved && onDock && floating) {
        const zone = dockZoneForRect(rectRef.current, bounds);
        if (zone) onDock(zone);
      }
    } else if (!floating) {
      // El padre marcará flotante al cambiar el tamaño.
    }
    try { (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId); } catch { /* noop */ }
  }, [bounds, floating, onDock, onDragStateChange]);

  if (!visible) return null;

  return (
    <section
      className={`absolute flex flex-col overflow-hidden rounded-2xl border shadow-xl transition-shadow ${floating ? 'ring-1 ring-cyan-300/30' : ''} ${theme.border} ${theme.card} ${className}`}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex: rect.z }}
      onPointerDown={() => onFocus(id)}
      aria-label={`Ventana ${title}`}
      data-window-id={id}
      data-window-floating={floating ? '1' : '0'}
    >
      <header
        className={`flex h-8 shrink-0 select-none items-center gap-1.5 border-b px-2 ${floating ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'} ${theme.borderSoft} ${theme.dark ? 'bg-white/[0.03]' : 'bg-slate-100/80'}`}
        onPointerDown={(event) => begin(event, 'move')}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onDoubleClick={() => onToggleFloating?.()}
        title={floating ? 'Arrastra para mover · suelta en una zona de acople para encajar · doble clic para encajar' : 'Ventana encajada · doble clic para desencajar (modo flotante)'}
      >
        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-white/10 bg-white/[0.04] text-white/55">
          <EditorIcon name={floating ? 'move' : 'layout'} size={10} />
        </span>
        <span className={`grid h-5 w-5 shrink-0 place-items-center ${theme.accentText}`}>
          <EditorIcon name={icon} size={12} />
        </span>
        <p className={`min-w-0 flex-1 truncate text-[8px] font-black uppercase tracking-[0.16em] ${theme.muted} ${rect.w < 118 ? 'hidden' : ''}`}>{title}</p>
        {actions && <div className="flex shrink-0 items-center gap-1" onPointerDown={(event) => event.stopPropagation()}>{actions}</div>}
        <button
          type="button"
          title={floating ? 'Encajar ventana en la plantilla' : 'Desencajar ventana (modo flotante)'}
          aria-label={floating ? 'Encajar ventana' : 'Desencajar ventana'}
          onClick={(event) => { event.stopPropagation(); onToggleFloating?.(); }}
          onPointerDown={(event) => event.stopPropagation()}
          className={`grid h-5 w-5 shrink-0 place-items-center rounded border text-[7px] ${floating ? 'border-cyan-300/50 bg-cyan-400/15 text-cyan-200' : theme.button}`}
        >
          <EditorIcon name={floating ? 'lock' : 'maximize'} size={9} />
        </button>
      </header>
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {children}
      </div>
      {RESIZE_HANDLES.map((handle) => (
        <div
          key={handle.dir}
          role="separator"
          aria-label={`Redimensionar ventana ${handle.dir}`}
          title="Arrastra para redimensionar"
          className={`absolute z-30 ${handle.className}`}
          onPointerDown={(event) => begin(event, 'resize', handle.dir)}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        >
          {handle.dir === 'se' && (
            <span className="pointer-events-none absolute bottom-1 right-1 text-white/35">
              <svg viewBox="0 0 12 12" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M11 5 5 11M11 9l-2 2" /></svg>
            </span>
          )}
        </div>
      ))}
    </section>
  );
}
