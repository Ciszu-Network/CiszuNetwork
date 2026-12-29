'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { isPlayOverlayTarget, useOverlayPortalTarget } from '@ciszu/ui';
import { useAppStore } from '@/store/useAppStore';
import NotificationBell from '@/components/layout/NotificationBell';

/**
 * En /play el header global puede estar oculto (fullscreen, modo juego,
 * launcher o app móvil). Este host portaliza una campana compacta dentro del
 * árbol visible de play para que las notificaciones sigan siendo accesibles
 * sin duplicar la del header cuando este sí está visible.
 */
export default function PlayOverlayHost() {
  const { user } = useAppStore();
  const userId = user?.id ?? null;
  const portalTarget = useOverlayPortalTarget();
  const inPlay = isPlayOverlayTarget(portalTarget);
  const [headerHidden, setHeaderHidden] = useState(false);

  useEffect(() => {
    const check = () => {
      const nav = document.querySelector('nav[data-muzic-chrome="navbar"]') as HTMLElement | null;
      const style = nav ? window.getComputedStyle(nav) : null;
      const rect = nav?.getBoundingClientRect();
      const fullscreen = document.fullscreenElement;
      const outsideFullscreen = Boolean(fullscreen && (!nav || !fullscreen.contains(nav)));
      const navHidden = !nav || !style || style.display === 'none' || style.visibility === 'hidden' || !rect || rect.width === 0 || rect.height === 0 || outsideFullscreen;
      let forced = false;
      try {
        forced =
          document.body.dataset.muzicPresentation === 'game' ||
          document.body.dataset.muzicEmbed === '1' ||
          document.body.classList.contains('mobile-app-mode') ||
          window.localStorage.getItem('ciszu_header_enabled') === '0';
      } catch {
        forced = document.body.dataset.muzicPresentation === 'game' || document.body.classList.contains('mobile-app-mode');
      }
      setHeaderHidden(Boolean(navHidden || forced));
    };
    check();
    const observer = typeof MutationObserver !== 'undefined'
      ? new MutationObserver(check)
      : null;
    observer?.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-muzic-embed', 'data-muzic-presentation', 'data-muzic-play-phase'] });
    document.addEventListener('fullscreenchange', check);
    window.addEventListener('resize', check);
    const timer = window.setInterval(check, 500);
    return () => {
      observer?.disconnect();
      document.removeEventListener('fullscreenchange', check);
      window.removeEventListener('resize', check);
      window.clearInterval(timer);
    };
  }, []);

  if (!inPlay || !headerHidden || !portalTarget || !userId) return null;

  return createPortal(
    <div className="fixed right-3 top-3 z-[85]" data-play-notification-bell="1">
      <NotificationBell userId={userId} />
    </div>,
    portalTarget,
  );
}
