'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  isForbiddenEmbedPath,
  isLauncherEmbedBridge,
  isLauncherEmbedded,
  postLauncherMessage,
  preserveEmbedUrl,
} from '@ciszu/ui';

interface BlockedInfo {
  title?: string;
  message?: string;
  detail?: string;
  href?: string;
  pathname?: string;
  kind?: 'route' | 'action';
}

function forbiddenReason(pathname: string): string {
  const path = (pathname || '').toLowerCase();
  if (path === '/play' || path.startsWith('/play/')) {
    return 'El juego (/play) no puede abrirse dentro de un panel del launcher. Vuelve al HUB y pulsa «Jugar online».';
  }
  if (path.startsWith('/login') || path.startsWith('/register') || path.startsWith('/reset-password')) {
    return 'El inicio de sesión, el registro y la recuperación se gestionan desde el HUB del launcher, no dentro de un panel embebido.';
  }
  if (path.startsWith('/edit') || path.startsWith('/plasmic')) {
    return 'El editor visual no está permitido dentro del modo embedido.';
  }
  if (path.startsWith('/api/download/')) {
    return 'Las descargas se abren fuera del panel embebido.';
  }
  return 'Esta acción o ruta no está permitida dentro del modo embedido.';
}

/**
 * Guardián del modo embedido del launcher.
 *
 * - Impide cargar rutas prohibidas dentro del iframe (Play, login, registro,
 *   editor, launcher/redirect, descargas...) y muestra el modal de advertencia.
 * - Corrige <a> crudos para conservar embed=1&launcher=1.
 * - Abre enlaces externos en el navegador del sistema vía el launcher.
 * - Escucha `muzic-embed-blocked` para avisos de acciones prohibidas (OAuth,
 *   checkout, etc.) sin navegar fuera del panel.
 */
export default function EmbedModeGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const [embedded, setEmbedded] = useState(false);
  const [blocked, setBlocked] = useState<BlockedInfo | null>(null);

  useEffect(() => {
    setEmbedded(isLauncherEmbedded());
  }, [pathname]);

  useEffect(() => {
    const onBlocked = (event: Event) => {
      const detail = (event as CustomEvent<BlockedInfo>).detail || {};
      setBlocked({
        kind: 'action',
        title: detail.title || 'Modo embedido',
        message: detail.message,
        detail: detail.detail,
        href: detail.href,
      });
    };
    window.addEventListener('muzic-embed-blocked', onBlocked as EventListener);
    return () => window.removeEventListener('muzic-embed-blocked', onBlocked as EventListener);
  }, []);

  const openExternal = useCallback((url: string) => {
    if (isLauncherEmbedBridge()) {
      postLauncherMessage('muzic-launcher-open-external', { url });
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  }, []);

  useEffect(() => {
    if (!isLauncherEmbedded()) return;
    const cleanUrl = (anchor: HTMLAnchorElement): URL | null => {
      try {
        return new URL(anchor.getAttribute('href') || anchor.href, window.location.href);
      } catch {
        return null;
      }
    };
    const captureClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const hrefAttr = (anchor.getAttribute('href') || '').trim();
      if (!hrefAttr || hrefAttr.startsWith('#')) return;
      const url = cleanUrl(anchor);
      if (!url) return;
      // Lista permitida de esquemas: cualquier otro (javascript:, data:,
      // vbscript:, blob:…) se bloquea para evitar navegación/ejecución insegura.
      const protocol = url.protocol.toLowerCase();
      if (protocol !== 'http:' && protocol !== 'https:' && protocol !== 'mailto:' && protocol !== 'tel:') {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const isExternal = url.origin !== window.location.origin;
      if (isExternal) {
        event.preventDefault();
        event.stopPropagation();
        setBlocked({
          kind: 'action',
          href: url.toString(),
          title: 'Modo embedido',
          message: 'Este enlace lleva fuera del panel embebido. Ábrelo en el navegador del sistema para continuar.',
        });
        return;
      }
      if (isForbiddenEmbedPath(url.pathname)) {
        event.preventDefault();
        event.stopPropagation();
        setBlocked({
          kind: 'route',
          pathname: url.pathname,
          href: url.toString(),
          title: 'Modo embedido',
          message: forbiddenReason(url.pathname),
        });
      }
    };
    const bubbleClick = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      const anchor = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.hasAttribute('download')) return;
      if (anchor.target && anchor.target !== '_self') return;
      const url = cleanUrl(anchor);
      if (!url || url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;
      const missingEmbed = url.searchParams.get('embed') !== '1'
        || (isLauncherEmbedBridge() && url.searchParams.get('launcher') !== '1');
      if (!missingEmbed) return;
      event.preventDefault();
      const next = preserveEmbedUrl(url);
      window.location.assign(typeof next === 'string' ? next : url.toString());
    };
    document.addEventListener('click', captureClick, true);
    document.addEventListener('click', bubbleClick, false);
    // Intercepta window.open: en embed los enlaces internos se abren en el
    // mismo panel (conservando embed) y los externos pasan por el modal.
    const originalOpen = window.open;
    const patchedOpen: typeof window.open = function patchedOpen(url?: string | URL, target?: string, features?: string) {
      if (isLauncherEmbedded() && url) {
        try {
          const parsed = new URL(String(url), window.location.href);
          const protocol = parsed.protocol.toLowerCase();
          if (protocol !== 'http:' && protocol !== 'https:' && protocol !== 'mailto:' && protocol !== 'tel:') {
            return null;
          }
          if (parsed.origin === window.location.origin) {
            if (isForbiddenEmbedPath(parsed.pathname)) {
              setBlocked({
                kind: 'route',
                pathname: parsed.pathname,
                href: parsed.toString(),
                title: 'Modo embedido',
                message: forbiddenReason(parsed.pathname),
              });
            } else {
              window.location.assign(String(preserveEmbedUrl(parsed)));
            }
            return null;
          }
          if (isLauncherEmbedBridge()) {
            setBlocked({
              kind: 'action',
              href: parsed.toString(),
              title: 'Modo embedido',
              message: 'Este enlace lleva fuera del panel embebido. Ábrelo en el navegador del sistema para continuar.',
            });
            return null;
          }
        } catch { /* URL inválida: se delega al window.open original */ }
      }
      return originalOpen.call(window, url as string | URL | undefined, target, features);
    };
    try { window.open = patchedOpen; } catch { /* noop */ }
    return () => {
      document.removeEventListener('click', captureClick, true);
      document.removeEventListener('click', bubbleClick, false);
      try { if (window.open === patchedOpen) window.open = originalOpen; } catch { /* noop */ }
    };
  }, [openExternal, embedded, pathname]);

  const forbiddenRoute = embedded && isForbiddenEmbedPath(pathname);

  if (forbiddenRoute) {
    const isPlay = pathname.toLowerCase().startsWith('/play');
    return (
      <div className="fixed inset-0 z-[3000] flex items-center justify-center bg-[#05050a] p-5 text-white">
        <div className="w-full max-w-md rounded-3xl border border-amber-300/30 bg-gradient-to-br from-[#141018] via-[#080b12] to-[#120a18] p-6 shadow-[0_30px_100px_-30px_rgba(251,191,36,0.45)]">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-amber-300/40 bg-amber-400/10 text-amber-300">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 9v4M12 17h.01" />
              <path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
            </svg>
          </div>
          <p className="mt-4 text-center text-[9px] font-black uppercase tracking-[0.3em] text-amber-300">Modo embedido</p>
          <h2 className="mt-1 text-center font-header text-2xl font-black uppercase italic tracking-tight">El modo embedido te prohíbe hacer esto</h2>
          <p className="mt-3 text-center text-[11px] font-bold leading-relaxed text-white/55">{forbiddenReason(pathname)}</p>
          <div className="mt-5 flex flex-col gap-2">
            {isPlay && isLauncherEmbedBridge() && (
              <button
                type="button"
                onClick={() => { setBlocked(null); postLauncherMessage('muzic-launcher-open-play'); }}
                className="rounded-xl border border-cyan-300/40 bg-cyan-400/15 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/25"
              >
                Abrir juego desde el HUB
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setBlocked(null);
                if (window.history.length > 1) router.back();
                else router.replace('/');
              }}
              className="rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white/75 transition hover:bg-white/10"
            >
              Volver al panel
            </button>
            {isLauncherEmbedBridge() && (
              <button
                type="button"
                onClick={() => postLauncherMessage('muzic-launcher-close')}
                className="rounded-xl border border-white/10 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white/45 transition hover:text-white"
              >
                Cerrar panel
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {children}
      {blocked && (
        <div
          className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/85 p-5 text-white backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Modo embedido"
          onClick={() => setBlocked(null)}
        >
          <div className="w-full max-w-md rounded-3xl border border-amber-300/30 bg-gradient-to-br from-[#141018] via-[#080b12] to-[#120a18] p-6 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-amber-300/40 bg-amber-400/10 text-amber-300">
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 9v4M12 17h.01" />
                <path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
              </svg>
            </div>
            <p className="mt-4 text-center text-[9px] font-black uppercase tracking-[0.3em] text-amber-300">Modo embedido</p>
            <h2 className="mt-1 text-center font-header text-2xl font-black uppercase italic tracking-tight">El modo embedido te prohíbe hacer esto</h2>
            {(blocked.message || blocked.detail) && (
              <p className="mt-3 text-center text-[11px] font-bold leading-relaxed text-white/55">{blocked.message || blocked.detail}</p>
            )}
            <div className="mt-5 flex flex-col gap-2">
              {blocked.href && blocked.kind === 'action' && (
                <button
                  type="button"
                  onClick={() => { const href = blocked.href as string; setBlocked(null); openExternal(href); }}
                  className="rounded-xl border border-cyan-300/40 bg-cyan-400/15 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/25"
                >
                  Abrir fuera del panel
                </button>
              )}
              <button
                type="button"
                onClick={() => setBlocked(null)}
                className="rounded-xl border border-white/20 bg-white/5 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-white/75 transition hover:bg-white/10"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
