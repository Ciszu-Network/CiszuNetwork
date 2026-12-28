'use client';

import { useEffect } from 'react';

/**
 * Marca el documento cuando la ruta se abre dentro de un visor embebido
 * (`?embed=1`). El CSS global oculta navbar/footer para que el iframe muestre
 * solo el contenido de la página.
 */
export default function ChromeMode() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const embed = params.get('embed') === '1';
    document.body.dataset.muzicEmbed = embed ? '1' : '0';
    return () => {
      delete document.body.dataset.muzicEmbed;
    };
  }, []);

  return null;
}
