/**
 * Marca de entrada desde el launcher.
 *
 * El launcher abre la web con `?launcher=1`; se guarda en sessionStorage para
 * que las rutas internas (sin query) sigan reconociendo la entrada y puedan
 * desactivar anuncios y mostrar la UI de launcher.
 */
const KEY = 'ciszu_launcher_entry';
const MOBILE_RUNTIME_KEY = 'muzic_mobile_runtime';
export const EMBED_SESSION_KEY = 'muzic_embed_active';
export const EMBED_LAUNCHER_SESSION_KEY = 'muzic_embed_launcher';

/**
 * true si la página corre dentro de un iframe embebido (paneles del launcher
 * o visores de /play/mobile). Se apoya en la query `embed=1` y en la marca
 * persistente de sessionStorage que escribe el bootstrap de embed.
 */
export function isLauncherEmbedded(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.parent === window) return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('embed') === '1') return true;
    if (sessionStorage.getItem(EMBED_SESSION_KEY) === '1') return true;
    const runtime = window as unknown as { __MUZIC_LAUNCHER_EMBED__?: unknown; __MUZIC_EMBED__?: boolean };
    return Boolean(runtime.__MUZIC_LAUNCHER_EMBED__ || runtime.__MUZIC_EMBED__);
  } catch {
    return false;
  }
}

/** true si el embed pertenece al puente del launcher (con sesión/acciones). */
export function isLauncherEmbedBridge(): boolean {
  if (!isLauncherEmbedded()) return false;
  try {
    const runtime = window as unknown as { __MUZIC_LAUNCHER_EMBED__?: unknown };
    if (runtime.__MUZIC_LAUNCHER_EMBED__) return true;
    return sessionStorage.getItem(EMBED_LAUNCHER_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

/** Añade `embed=1` (y `launcher=1` si aplica) a una URL interna. */
export function preserveEmbedUrl(input: string | URL): string {
  if (typeof window === 'undefined') return String(input);
  try {
    const url = input instanceof URL ? new URL(input.toString()) : new URL(input, window.location.origin);
    if (url.origin !== window.location.origin) return input instanceof URL ? url.toString() : input;
    if (!isLauncherEmbedded()) return input instanceof URL ? url.toString() : input;
    if (url.searchParams.get('embed') !== '1') url.searchParams.set('embed', '1');
    let launcher = false;
    try {
      launcher = sessionStorage.getItem(EMBED_LAUNCHER_SESSION_KEY) === '1'
        || new URLSearchParams(window.location.search).get('launcher') === '1';
    } catch { /* storage no disponible */ }
    if (launcher && url.searchParams.get('launcher') !== '1') url.searchParams.set('launcher', '1');
    return input instanceof URL ? url.toString() : `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return input instanceof URL ? input.toString() : input;
  }
}

export function postLauncherMessage(type: string, payload: Record<string, unknown> = {}): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.parent === window) return false;
    window.parent.postMessage({ type, ...payload }, '*');
    return true;
  } catch {
    return false;
  }
}

export function notifyEmbedBlocked(message?: string, detail: Record<string, unknown> = {}): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent('muzic-embed-blocked', { detail: { message, ...detail } }));
  } catch { /* sin window */ }
}

/** Rutas que nunca deben cargarse dentro del iframe del launcher. */
export function isForbiddenEmbedPath(pathname: string): boolean {
  const path = (pathname || '/').split('?')[0].toLowerCase();
  if (!path || path === '/') return false;
  if (path === '/play' || path.startsWith('/play/')) return true;
  if (path === '/login' || path.startsWith('/login/')) return true;
  if (path === '/register' || path.startsWith('/register/')) return true;
  if (path === '/reset-password' || path.startsWith('/reset-password/')) return true;
  if (path === '/launcher-auth' || path === '/launcher/redirect' || path.startsWith('/launcher/')) return true;
  if (path === '/mobile-bootstrap' || path.startsWith('/mobile-bootstrap/')) return true;
  if (path === '/edit' || path.startsWith('/edit/')) return true;
  if (path.startsWith('/plasmic')) return true;
  if (path.startsWith('/api/download/')) return true;
  return false;
}

/**
 * true cuando la web corre dentro del launcher real (Tauri) o en el webview
 * embebido que inyecta `window.__MUZIC_LAUNCHER__`. Un navegador normal que
 * abra `?launcher=1` solo obtiene `isLauncherEntry()`, no la UI de launcher.
 */
export function isLauncherRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const runtime = window as unknown as {
    __MUZIC_LAUNCHER__?: boolean;
    __MUZIC_LAUNCHER_EMBED__?: unknown;
    __MUZIC_MOBILE__?: unknown;
    __TAURI_INTERNALS__?: unknown;
  };
  // La app móvil también usa Tauri por dentro, pero NO debe recibir la UI del
  // launcher de escritorio (modo web/ventana, menú ESC, etc.).
  try {
    if (runtime.__MUZIC_MOBILE__ || window.localStorage.getItem(MOBILE_RUNTIME_KEY)) return false;
  } catch { /* storage no disponible */ }
  if (runtime.__MUZIC_LAUNCHER__ || runtime.__MUZIC_LAUNCHER_EMBED__ || runtime.__TAURI_INTERNALS__) return true;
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
