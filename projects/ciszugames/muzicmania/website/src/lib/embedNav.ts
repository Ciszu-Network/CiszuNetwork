import {
  isForbiddenEmbedPath,
  isLauncherEmbedBridge,
  isLauncherEmbedded,
  notifyEmbedBlocked,
  postLauncherMessage,
  preserveEmbedUrl,
} from '@ciszu/ui';

/**
 * Navega a una ruta interna resolviendo el modo embedido:
 * - conserva embed=1&launcher=1;
 * - bloquea con el modal de advertencia las rutas prohibidas.
 */
export function navigateInternal(url: string): void {
  if (typeof window === 'undefined') return;
  if (isLauncherEmbedded()) {
    const parsed = new URL(url, window.location.origin);
    if (parsed.origin === window.location.origin && isForbiddenEmbedPath(parsed.pathname)) {
      notifyEmbedBlocked('Esta ruta no está permitida dentro del modo embedido.', { href: parsed.toString() });
      return;
    }
    window.location.assign(String(preserveEmbedUrl(url)));
    return;
  }
  window.location.assign(url);
}

/**
 * Abre una URL externa (checkout, pasarela, OAuth...) fuera del iframe.
 * En el panel embebido muestra el modal de advertencia con opción de abrir
 * fuera; en web normal navega como siempre.
 */
export function openExternalOrCheckout(url: string): void {
  if (typeof window === 'undefined') return;
  if (isLauncherEmbedded()) {
    if (isLauncherEmbedBridge()) {
      notifyEmbedBlocked('Esta acción abre una página externa fuera del panel embebido. Pulsa «Abrir fuera del panel» para continuar.', { href: url });
      return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  window.location.assign(url);
}

/** Abre un enlace en el navegador del sistema cuando estamos en el launcher. */
export function openExternalFromPanel(url: string): boolean {
  if (typeof window === 'undefined') return false;
  if (isLauncherEmbedBridge()) {
    postLauncherMessage('muzic-launcher-open-external', { url });
    return true;
  }
  return false;
}
