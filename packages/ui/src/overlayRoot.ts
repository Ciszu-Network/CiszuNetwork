'use client';

/**
 * Resolución del contenedor de overlays globales (toasts, modales, advisors,
 * anuncios…).
 *
 * En la web normal el contenedor es `document.body`. En `/play` (modo juego,
 * launcher, app móvil o pantalla completa) el árbol visible puede quedar
 * limitado a `[data-play-root]` (el elemento que pasa a fullscreen). Si un
 * overlay se portaliza a `body` queda fuera del elemento fullscreen y
 * desaparece; por eso, cuando existe `[data-play-root]` o hay un elemento en
 * pantalla completa, los overlays se portalizan dentro de ese árbol.
 */

import { useEffect, useState } from 'react';

const PLAY_ROOT_SELECTOR = '[data-play-root]';

export function resolveOverlayRoot(): Element | null {
  if (typeof document === 'undefined') return null;
  const fullscreen = (document.fullscreenElement as Element | null) ?? null;
  const playRoot = document.querySelector(PLAY_ROOT_SELECTOR);
  if (fullscreen) {
    if (fullscreen === document.documentElement || fullscreen === document.body) {
      return playRoot ?? document.body;
    }
    // Cualquier elemento en fullscreen es el único subárbol pintado: el
    // portal debe colgar de él (en /play es el propio [data-play-root]).
    return fullscreen;
  }
  return playRoot ?? document.body;
}

/** true si el target pertenece al árbol de juego (`[data-play-root]`). */
export function isPlayOverlayTarget(target: Element | null | undefined): boolean {
  if (!target) return false;
  try {
    if (target.matches?.(PLAY_ROOT_SELECTOR)) return true;
    return Boolean(target.closest?.(PLAY_ROOT_SELECTOR));
  } catch {
    return false;
  }
}

type Listener = () => void;
const subscribers = new Set<Listener>();
let pollTimer: number | null = null;
let fsHandler: Listener | null = null;

function notifySubscribers() {
  for (const listener of Array.from(subscribers)) {
    try { listener(); } catch { /* no romper otros suscriptores */ }
  }
}

function startSharedListeners() {
  if (typeof window === 'undefined') return;
  if (!fsHandler) {
    fsHandler = () => notifySubscribers();
    document.addEventListener('fullscreenchange', fsHandler);
    document.addEventListener('webkitfullscreenchange', fsHandler as EventListener);
  }
  if (!pollTimer) {
    // Fallback ligero por si cambia el DOM del árbol de juego sin evento
    // (montaje de /play, navegación, salida de fullscreen en WebViews).
    pollTimer = window.setInterval(notifySubscribers, 300);
  }
}

function stopSharedListeners() {
  if (fsHandler && typeof document !== 'undefined') {
    document.removeEventListener('fullscreenchange', fsHandler);
    document.removeEventListener('webkitfullscreenchange', fsHandler as EventListener);
  }
  fsHandler = null;
  if (pollTimer) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }
}

/** Devuelve el nodo donde portalizar overlays; se actualiza al cambiar fullscreen/play root. */
export function useOverlayPortalTarget(): Element | null {
  const [target, setTarget] = useState<Element | null>(null);

  useEffect(() => {
    const update = () => {
      const next = resolveOverlayRoot();
      setTarget((previous) => (previous === next ? previous : next));
    };
    update();
    subscribers.add(update);
    startSharedListeners();
    return () => {
      subscribers.delete(update);
      if (subscribers.size === 0) stopSharedListeners();
    };
  }, []);

  return target;
}
