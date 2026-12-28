'use client';

import React, { useCallback, useEffect, useState } from 'react';

interface ViewerState {
  url: string;
  title: string;
}

/**
 * Navegador dentro de la app (overlay WebView/iframe) para páginas internas de
 * MuzicMania abiertas desde el juego móvil, el perfil o los avisos. Evita salir
 * de la app al abrir soporte, tienda, perfil, privacidad, etc.
 */
export default function MobileBrowserHost() {
  const [viewer, setViewer] = useState<ViewerState | null>(null);

  const close = useCallback(() => setViewer(null), []);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const custom = event as CustomEvent<{ url?: string; title?: string }>;
      const raw = String(custom.detail?.url || '').trim();
      if (!raw) return;
      try {
        const parsed = new URL(raw, window.location.origin);
        if (parsed.origin !== window.location.origin) return; // externas: navegador nativo/sistema
        if (parsed.pathname === '/play' || parsed.pathname.startsWith('/play/')) return;
        if (parsed.pathname === '/mobile-bootstrap') return;
        event.preventDefault();
        const cleanPath = `${parsed.pathname}${parsed.search}`;
        const embedUrl = `${cleanPath}${cleanPath.includes('?') ? '&' : '?'}embed=1`;
        setViewer({ url: embedUrl, title: custom.detail?.title || parsed.pathname.replace(/^\//, '') || 'MuzicMania' });
      } catch {
        /* URL inválida */
      }
    };
    window.addEventListener('ciszu:in-app-browser', onOpen as EventListener);
    return () => window.removeEventListener('ciszu:in-app-browser', onOpen as EventListener);
  }, []);

  useEffect(() => {
    if (!viewer) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewer, close]);

  if (!viewer) return null;

  return (
    <div className="fixed inset-0 z-[300] flex flex-col bg-black/95 backdrop-blur-md" role="dialog" aria-modal="true" aria-label={`Navegador MuzicMania · ${viewer.title}`}>
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#07080d] px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          <p className="text-[7px] font-black uppercase tracking-[0.3em] text-cyan-300">Dentro de MuzicMania</p>
          <h3 className="truncate font-header text-xs font-black uppercase italic text-white">{viewer.title}</h3>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => window.open(viewer.url.replace(/([?&])embed=1/, ''), '_blank', 'noopener,noreferrer')}
            className="rounded-lg border border-white/10 px-2.5 py-2 text-[8px] font-black uppercase tracking-widest text-white/50 hover:text-white"
          >
            Abrir fuera
          </button>
          <button
            type="button"
            onClick={close}
            aria-label="Cerrar navegador"
            className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-white/70 hover:bg-white/15 hover:text-white"
          >
            ✕
          </button>
        </div>
      </div>
      <iframe
        src={viewer.url}
        title={viewer.title}
        className="h-full w-full flex-1 border-0 bg-black"
        allow="clipboard-write; fullscreen; autoplay"
      />
    </div>
  );
}
