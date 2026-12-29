'use client';

/**
 * AfterGameAd — anuncio intrusivo de fin de partida.
 * Se muestra centrado dentro del juego (incluso en fullscreen, launcher y
 * móvil) sin salir del modo play. Premium/staff no ven anuncios salvo que
 * staff active los anuncios obligatorios.
 */
import { useEffect, useRef } from 'react';
import { useAds } from '@ciszu/ui';

export default function AfterGameAd() {
  const { trigger, adsSuppressed } = useAds();
  const shownRef = useRef(false);

  useEffect(() => {
    if (adsSuppressed) return;
    shownRef.current = false;
    const attempts = window.setInterval(() => {
      if (shownRef.current) {
        window.clearInterval(attempts);
        return;
      }
      const ad = trigger('intrusive', 'game_end');
      if (ad) {
        shownRef.current = true;
        window.clearInterval(attempts);
      }
    }, 250);
    const stop = window.setTimeout(() => window.clearInterval(attempts), 8000);
    return () => { window.clearInterval(attempts); window.clearTimeout(stop); };
  }, [trigger, adsSuppressed]);

  return null;
}
