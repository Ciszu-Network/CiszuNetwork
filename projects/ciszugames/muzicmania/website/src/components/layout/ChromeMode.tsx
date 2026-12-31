'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { EMBED_LAUNCHER_SESSION_KEY, EMBED_SESSION_KEY, isLauncherEmbedded } from '@ciszu/ui';

/**
 * Marca el documento cuando la ruta se abre dentro de un visor embebido
 * (`?embed=1` o marca persistente de sessionStorage). El CSS global oculta
 * navbar/footer para que el iframe muestre solo el contenido de la página y
 * esto se recalcula en cada navegación interna para que no se pierda el modo.
 */
export default function ChromeMode() {
  const pathname = usePathname();
  useEffect(() => {
    const embedded = isLauncherEmbedded();
    if (embedded) {
      try {
        sessionStorage.setItem(EMBED_SESSION_KEY, '1');
        const params = new URLSearchParams(window.location.search);
        if (params.get('launcher') === '1') sessionStorage.setItem(EMBED_LAUNCHER_SESSION_KEY, '1');
      } catch { /* storage no disponible */ }
    }
    document.body.dataset.muzicEmbed = embedded ? '1' : '0';
    if (embedded) document.documentElement.dataset.muzicEmbed = '1';
    else delete document.documentElement.dataset.muzicEmbed;
  }, [pathname]);

  return null;
}
