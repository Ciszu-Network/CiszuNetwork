/**
 * Marca de entrada desde el launcher.
 *
 * El launcher abre la web con `?launcher=1`; se guarda en sessionStorage para
 * que las rutas internas (sin query) sigan reconociendo la entrada y puedan
 * desactivar anuncios y mostrar la UI de launcher.
 */
const KEY = 'ciszu_launcher_entry';

/**
 * true cuando la web corre dentro del launcher real (Tauri) o en el webview
 * embebido que inyecta `window.__MUZIC_LAUNCHER__`. Un navegador normal que
 * abra `?launcher=1` solo obtiene `isLauncherEntry()`, no la UI de launcher.
 */
export function isLauncherRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const runtime = window as unknown as {
    __MUZIC_LAUNCHER__?: boolean;
    __TAURI_INTERNALS__?: unknown;
  };
  return Boolean(runtime.__MUZIC_LAUNCHER__ || runtime.__TAURI_INTERNALS__);
}

/** true si la URL pertenece a MuzicMania (mismo host o dominio de producción). */
export function isInternalMuzicmaniaUrl(url: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.host === window.location.host || parsed.hostname === 'muzicmania.vercel.app';
  } catch {
    return false;
  }
}

export function isLauncherEntry(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const query = new URLSearchParams(window.location.search).get('launcher');
    if (query === '1') {
      sessionStorage.setItem(KEY, '1');
      return true;
    }
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
