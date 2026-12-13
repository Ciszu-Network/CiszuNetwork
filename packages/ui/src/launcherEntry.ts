/**
 * Marca de entrada desde el launcher.
 *
 * El launcher abre la web con `?launcher=1`; se guarda en sessionStorage para
 * que las rutas internas (sin query) sigan reconociendo la entrada y puedan
 * desactivar anuncios y mostrar la UI de launcher.
 */
const KEY = 'ciszu_launcher_entry';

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
