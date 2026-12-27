'use client';

/**
 * AntiCopyGuard — refuerzo global del sistema anti-copy (4 webs).
 *
 * El CSS global ya aplica `user-select: none` al body. Este guard añade la capa
 * de comportamiento: bloquea menú contextual, copiar/cortar selección fuera de
 * campos editables, arrastre de imágenes/enlaces, guardar página, ver código
 * fuente y atajos de DevTools. Los inputs, textareas, selects, contenteditable
 * y cualquier nodo con `data-copyable="true"` siguen funcionando normalmente;
 * los botones CopyWithButton usan la Clipboard API y no se ven afectados.
 */

import { useEffect } from 'react';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(
    target.closest(
      'input, textarea, select, option, [contenteditable="true"], [contenteditable=""], [data-copyable="true"], [data-allow-copy="true"]',
    ),
  );
}

function swallow(event: Event) {
  event.preventDefault();
  event.stopPropagation();
}

export default function AntiCopyGuard({ blockDevTools = true }: { blockDevTools?: boolean }) {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const onContextMenu = (event: MouseEvent) => {
      if (!isEditableTarget(event.target)) swallow(event);
    };
    const onClipboard = (event: ClipboardEvent) => {
      const active = document.activeElement;
      if (!isEditableTarget(event.target) && !isEditableTarget(active)) swallow(event);
    };
    const onSelectStart = (event: Event) => {
      if (!isEditableTarget(event.target)) swallow(event);
    };
    const onDragStart = (event: DragEvent) => {
      if (!isEditableTarget(event.target)) swallow(event);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) return;
      const key = event.key.toLowerCase();
      const ctrl = event.ctrlKey || event.metaKey;
      if (event.key === 'F12') {
        swallow(event);
        return;
      }
      if (ctrl && ['u', 's', 'p'].includes(key)) {
        swallow(event);
        return;
      }
      if (blockDevTools && ctrl && event.shiftKey && ['i', 'j', 'c'].includes(key)) {
        swallow(event);
        return;
      }
      if (ctrl && key === 'c') {
        const selection = typeof window !== 'undefined' ? window.getSelection?.()?.toString() ?? '' : '';
        if (!selection) {
          // Sin texto seleccionado (gracias a user-select:none) no hay nada que copiar.
          swallow(event);
        }
      }
    };

    document.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('copy', onClipboard, true);
    document.addEventListener('cut', onClipboard, true);
    document.addEventListener('selectstart', onSelectStart, true);
    document.addEventListener('dragstart', onDragStart, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('contextmenu', onContextMenu, true);
      document.removeEventListener('copy', onClipboard, true);
      document.removeEventListener('cut', onClipboard, true);
      document.removeEventListener('selectstart', onSelectStart, true);
      document.removeEventListener('dragstart', onDragStart, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [blockDevTools]);

  return null;
}
