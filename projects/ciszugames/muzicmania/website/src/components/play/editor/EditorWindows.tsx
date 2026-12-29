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

export const MIN_WINDOW_W = 260;
export const MIN_WINDOW_H = 150;

export function clampRect(rect: WindowRect, bounds: { width: number; height: number }): WindowRect {
  const w = Math.max(MIN_WINDOW_W, Math.min(rect.w, Math.max(MIN_WINDOW_W, bounds.width)));
  const h = Math.max(MIN_WINDOW_H, Math.min(rect.h, Math.max(MIN_WINDOW_H, bounds.height)));
  const x = Math.max(0, Math.min(rect.x, Math.max(0, bounds.width - w)));
  const y = Math.max(0, Math.min(rect.y, Math.max(0, bounds.height - h)));
  return { ...rect, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

export function layoutWindowRects(
  width: number,
  height: number,
  template: EditorLayoutTemplate,
  previousZ?: Partial<Record<EditorWindowId, number>>,
): WindowRects {
  const z = (id: EditorWindowId, fallback: number) => previousZ?.[id] ?? fallback;
  if (width < 980) {
    const compactHeight = Math.max(height, 980);
    return {
      tools: { x: 0, y: 0, w: 68, h: compactHeight, z: z('tools', 4) },
      preview: { x: 76, y: 0, w: Math.max(260, width - 76), h: 360, z: z('preview', 2) },
      timeline: { x: 76, y: 368, w: Math.max(260, width - 76), h: 300, z: z('timeline', 3) },
      inspector: { x: 76, y: 676, w: Math.max(260, width - 76), h: Math.max(220, compactHeight - 676), z: z('inspector', 5) },
    };
  }
  const toolsW = template === 'edicion' ? 76 : 70;
  const inspectorW = template === 'edicion' ? 392 : 340;
  const gap = 8;
  const left = toolsW + gap;
  const contentW = Math.max(360, width - left - inspectorW - gap);
  if (template === 'preview-timeline') {
    const previewH = Math.round(height * 0.58);
    return {
      tools: { x: 0, y: 0, w: toolsW, h: height, z: z('tools', 4) },
      preview: { x: left, y: 0, w: contentW, h: Math.max(220, previewH - gap / 2), z: z('preview', 2) },
      timeline: { x: left, y: previewH + gap / 2, w: contentW, h: Math.max(180, height - previewH - gap / 2), z: z('timeline', 3) },
      inspector: { x: width - inspectorW, y: 0, w: inspectorW, h: height, z: z('inspector', 5) },
    };
  }
  if (template === 'edicion') {
    const previewH = Math.round(height * 0.54);
    return {
      tools: { x: 0, y: 0, w: toolsW, h: height, z: z('tools', 4) },
      preview: { x: left, y: 0, w: contentW, h: Math.max(220, previewH - gap / 2), z: z('preview', 2) },
      timeline: { x: left, y: previewH + gap / 2, w: contentW, h: Math.max(180, height - previewH - gap / 2), z: z('timeline', 3) },
      inspector: { x: width - inspectorW, y: 0, w: inspectorW, h: height, z: z('inspector', 5) },
    };
  }
  const previewH = Math.round(height * 0.54);
  return {
    tools: { x: 0, y: 0, w: toolsW, h: height, z: z('tools', 4) },
    preview: { x: left, y: 0, w: contentW, h: Math.max(220, previewH - gap / 2), z: z('preview', 2) },
    timeline: { x: left, y: previewH + gap / 2, w: contentW, h: Math.max(180, height - previewH - gap / 2), z: z('timeline', 3) },
    inspector: { x: width - inspectorW, y: 0, w: inspectorW, h: height, z: z('inspector', 5) },
  };
}

export function FloatingWindow({
  id,
  title,
  icon,
  rect,
  bounds,
  theme,
  visible,
  onFocus,
  onChange,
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
  onFocus: (id: EditorWindowId) => void;
  onChange: (id: EditorWindowId, rect: WindowRect) => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const dragRef = useRef<{ mode: 'move' | 'resize'; startX: number; startY: number; rect: WindowRect } | null>(null);

  const begin = useCallback((event: React.PointerEvent, mode: 'move' | 'resize') => {
    if (event.button !== 0) return;
    if (mode === 'move' && (event.target as HTMLElement).closest('button, input, textarea, select, a')) return;
    event.preventDefault();
    event.stopPropagation();
    onFocus(id);
    try { (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); } catch { /* noop */ }
    dragRef.current = { mode, startX: event.clientX, startY: event.clientY, rect };
  }, [id, onFocus, rect]);

  const move = useCallback((event: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (drag.mode === 'move') {
      onChange(id, clampRect({ ...drag.rect, x: drag.rect.x + dx, y: drag.rect.y + dy }, bounds));
    } else {
      const maxW = Math.max(MIN_WINDOW_W, bounds.width - drag.rect.x);
      const maxH = Math.max(MIN_WINDOW_H, bounds.height - drag.rect.y);
      onChange(id, {
        ...drag.rect,
        w: Math.round(Math.max(MIN_WINDOW_W, Math.min(maxW, drag.rect.w + dx))),
        h: Math.round(Math.max(MIN_WINDOW_H, Math.min(maxH, drag.rect.h + dy))),
      });
    }
  }, [bounds, id, onChange]);

  const end = useCallback((event: React.PointerEvent) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try { (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId); } catch { /* noop */ }
  }, []);

  if (!visible) return null;

  return (
    <section
      className={`absolute flex flex-col overflow-hidden rounded-2xl border shadow-xl transition-shadow ${theme.border} ${theme.card} ${className}`}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h, zIndex: rect.z }}
      onPointerDown={() => onFocus(id)}
      aria-label={`Ventana ${title}`}
    >
      <header
        className={`flex h-8 shrink-0 cursor-grab select-none items-center gap-1.5 border-b px-2 active:cursor-grabbing ${theme.borderSoft} ${theme.dark ? 'bg-white/[0.03]' : 'bg-slate-100/80'}`}
        onPointerDown={(event) => begin(event, 'move')}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onDoubleClick={() => onChange(id, clampRect({ ...rect, x: 0, y: 0, w: bounds.width, h: bounds.height }, bounds))}
        title="Arrastra para mover · doble clic para maximizar"
      >
        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-white/10 bg-white/[0.04] text-white/55">
          <EditorIcon name="move" size={10} />
        </span>
        <span className={`grid h-5 w-5 shrink-0 place-items-center ${theme.accentText}`}>
          <EditorIcon name={icon} size={12} />
        </span>
        <p className={`min-w-0 flex-1 truncate text-[8px] font-black uppercase tracking-[0.16em] ${theme.muted} ${rect.w < 118 ? 'hidden' : ''}`}>{title}</p>
        {actions && <div className="flex shrink-0 items-center gap-1" onPointerDown={(event) => event.stopPropagation()}>{actions}</div>}
        <span className={`grid h-5 w-4 shrink-0 place-items-center ${theme.faint}`} aria-hidden="true">
          <svg viewBox="0 0 10 14" width="8" height="11" fill="currentColor" opacity="0.5">
            <circle cx="2" cy="2" r="1.1" /><circle cx="2" cy="7" r="1.1" /><circle cx="2" cy="12" r="1.1" />
            <circle cx="7" cy="2" r="1.1" /><circle cx="7" cy="7" r="1.1" /><circle cx="7" cy="12" r="1.1" />
          </svg>
        </span>
      </header>
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {children}
      </div>
      <div
        role="separator"
        aria-label="Redimensionar ventana"
        title="Arrastra para redimensionar"
        className="absolute bottom-0 right-0 z-30 flex h-5 w-5 cursor-nwse-resize items-end justify-end p-1 text-white/35 hover:text-cyan-300"
        onPointerDown={(event) => begin(event, 'resize')}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M11 5 5 11M11 9l-2 2" />
        </svg>
      </div>
    </section>
  );
}
