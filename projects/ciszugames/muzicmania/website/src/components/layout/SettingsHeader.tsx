'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@ciszu/ui';

/**
 * Acción de respaldo de las páginas de settings (home).
 * Solo se muestran cuando el header global está desactivado (launcher, iframe
 * embebido, modo juego, focus mode o cualquier vista sin navbar visible).
 */
export default function SettingsHeader() {
  const [headerDisabled, setHeaderDisabled] = useState(false);

  useEffect(() => {
    const check = () => {
      // Los paneles embebidos (launcher hub, visores dentro de play, app) tienen
      // su propio chrome: un botón de casa aquí sacaría al usuario del propósito
      // del panel. Solo se permite el acceso rápido fuera de modo embed.
      if (document.body.dataset.muzicEmbed === '1') {
        setHeaderDisabled(false);
        return;
      }
      const nav = document.querySelector('nav[data-muzic-chrome="navbar"]') as HTMLElement | null;
      const style = nav ? window.getComputedStyle(nav) : null;
      const rect = nav?.getBoundingClientRect();
      const navHidden = !nav || !style || style.display === 'none' || style.visibility === 'hidden' || !rect || rect.width === 0 || rect.height === 0;
      const forcedHidden =
        document.body.dataset.muzicPresentation === 'game' ||
        document.body.classList.contains('focus-mode') ||
        document.body.classList.contains('auth-gate-active');
      setHeaderDisabled(Boolean(navHidden || forcedHidden));
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-muzic-embed', 'data-muzic-presentation'] });
    window.addEventListener('resize', check);
    const timer = window.setInterval(check, 800);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', check);
      window.clearInterval(timer);
    };
  }, []);

  if (!headerDisabled) return null;

  return (
    <div className="fixed right-4 top-4 z-[70] flex items-center gap-2" data-settings-fallback-actions="1">
      <Link
        href="/"
        title="Volver"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-muted transition-all hover:border-neon-blue/60 hover:text-ink"
      >
        <Icon name="home" size={16} />
      </Link>
    </div>
  );
}
