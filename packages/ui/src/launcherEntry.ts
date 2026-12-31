/**
 * Marca de entrada desde el launcher.
 *
 * El launcher abre la web con `?launcher=1`; se guarda en sessionStorage para
 * que las rutas internas (sin query) sigan reconociendo la entrada y puedan
 * desactivar anuncios y mostrar la UI de launcher.
 */
const KEY = 'ciszu_launcher_entry';
const MOBILE_RUNTIME_KEY = 'muzic_mobile_runtime';

/**
 * true cuando la web corre dentro del launcher real (Tauri) o en el webview
 * embebido que inyecta `window.__MUZIC_LAUNCHER__`. Un navegador normal que
 * abra `?launcher=1` solo obtiene `isLauncherEntry()`, no la UI de launcher.
 */
export function isLauncherRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const runtime = window as unknown as {
    __MUZIC_LAUNCHER__?: boolean;
    __MUZIC_MOBILE__?: unknown;
    __TAURI_INTERNALS__?: unknown;
  };
  // La app móvil también usa Tauri por dentro, pero NO debe recibir la UI del
  // launcher de escritorio (modo web/ventana, menú ESC, etc.).
  try {
    if (runtime.__MUZIC_MOBILE__ || window.localStorage.getItem(MOBILE_RUNTIME_KEY)) return false;
  } catch { /* storage no disponible */ }
  if (runtime.__MUZIC_LAUNCHER__ || runtime.__TAURI_INTERNALS__) return true;
  try {
    const parent = window.parent as unknown as { __MUZIC_LAUNCHER__?: boolean };
    return Boolean(parent && parent !== window && parent.__MUZIC_LAUNCHER__);
  } catch {
    return false;
  }
}

/** true si la URL pertenece a MuzicMania (mismo host o dominio de producción). */
export function isInternalMuzicmaniaUrl(url: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.host === window.location.host) return true;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'muzicmania.ciszuko-antony.workers.dev' ||
      host === 'muzicmania.vercel.app' ||
      host === 'muzicmania.ciszu.com' ||
      /^muzicmania\.ciszu\.(run\.place|work\.gd|linkpc\.net)$/.test(host)
    );
  } catch {
    return false;
  }
}

/**
 * Avisa al launcher de un cambio de personalización para que su HUB y su
 * titlebar actualicen label skin y marco sin reiniciar.
 */
export function notifyLauncherProfile(patch: {
  label_skin?: string | null;
  label_skin_animated?: boolean;
  profile_frame?: string | null;
  equipped_title?: string | null;
}): void {
  if (!isLauncherRuntime()) return;
  const params = new URLSearchParams();
  if (patch.label_skin !== undefined) params.set('skin', patch.label_skin ?? '');
  if (patch.label_skin_animated !== undefined) params.set('animated', patch.label_skin_animated ? '1' : '0');
  if (patch.profile_frame !== undefined) params.set('frame', patch.profile_frame ?? 'default');
  if (patch.equipped_title !== undefined) params.set('title', patch.equipped_title ?? '');
  const patchPayload = {
    ...(patch.label_skin !== undefined ? { label_skin: patch.label_skin } : {}),
    ...(patch.label_skin_animated !== undefined ? { label_skin_animated: patch.label_skin_animated } : {}),
    ...(patch.profile_frame !== undefined ? { profile_frame: patch.profile_frame } : {}),
    ...(patch.equipped_title !== undefined ? { equipped_title: patch.equipped_title } : {}),
  };
  // En un iframe (paneles embebidos del hub del launcher) no se navega la
  // ventana superior: se avisa al launcher por postMessage y su hub/titlebar
  // aplican el cambio al instante. En la webview de /play (top-level) se
  // conserva la navegación interceptada por Tauri.
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'muzic-launcher-profile', profile: patchPayload }, '*');
      return;
    }
  } catch { /* sin parent accesible */ }
  const target = `${window.location.origin}/launcher/profile?${params.toString()}`;
  try {
    (window.top || window).location.assign(target);
  } catch {
    window.location.assign(target);
  }
}

export function isLauncherEntry(): boolean {
  if (typeof window === 'undefined') return false;
  // Dentro del launcher real (webview Tauri) siempre es entrada de launcher,
  // aunque la URL haya perdido el parámetro por una navegación interna.
  if (isLauncherRuntime()) {
    try { sessionStorage.setItem(KEY, '1'); } catch { /* sin storage */ }
    return true;
  }
  // App móvil (Tauri Android/iOS): cuenta como entrada de app (sin anuncios),
  // sin activar la UI de launcher de escritorio (modo web/ventana).
  try {
    if (window.localStorage.getItem(MOBILE_RUNTIME_KEY)) return true;
    if ((window as unknown as { __MUZIC_MOBILE__?: unknown }).__MUZIC_MOBILE__) return true;
  } catch { /* storage no disponible */ }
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
