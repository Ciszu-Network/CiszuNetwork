/**
 * Salidas intencionales (logout / salir de staff).
 *
 * Los guards de navegación (RedirectGuard/ActivityGuard) muestran avisos propios
 * cuando el usuario intenta abandonar una pantalla. Un logout o una salida de
 * staff son acciones explícitas: no deben disparar esos avisos.
 *
 * La marca vive en sessionStorage con TTL corto porque debe sobrevivir a la
 * recarga que hace el logout y consumirse al arrancar la página siguiente.
 */

const KEY = 'ciszu_intentional_exit';
const TTL_MS = 15_000;

export function markIntentionalExit(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* sessionStorage no disponible */
  }
}

export function isIntentionalExit(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return false;
    const at = Number(raw);
    if (!Number.isFinite(at) || Date.now() - at > TTL_MS) {
      window.sessionStorage.removeItem(KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function clearIntentionalExit(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* sessionStorage no disponible */
  }
}
