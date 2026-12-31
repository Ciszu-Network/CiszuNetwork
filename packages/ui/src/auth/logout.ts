/**
 * Logout determinista compartido por las webs.
 *
 * - Marca la salida como intencional para que RedirectGuard/ActivityGuard no
 *   muestren avisos de salida.
 * - Revoca la elevación staff (step-up) y el estado de login a medias.
 * - Recarga la página para que ningún panel flotante/sesión quede visible.
 *
 * `closeStaffOnly` se usa en "Salir de staff": revoca la elevación sin cerrar
 * la sesión de CISZU ID.
 */

import { markIntentionalExit } from './intentionalExit';
import { markVoluntaryReload } from '../appReload';
import { isLauncherEmbedBridge, isLauncherEmbedded, postLauncherMessage, preserveEmbedUrl } from '../launcherEntry';

export interface LogoutClient {
  auth: {
    signOut: () => Promise<unknown>;
  };
}

export interface LogoutOptions {
  /** Solo revoca la elevación staff, sin cerrar la sesión de Supabase. */
  closeStaffOnly?: boolean;
  /** Ruta a la que volver tras la recarga (por defecto "/"). */
  reloadTo?: string;
}

export async function performLogout(
  supabase: LogoutClient | null,
  options: LogoutOptions = {},
): Promise<void> {
  markIntentionalExit();
  markVoluntaryReload();

  try {
    for (const key of Object.keys(window.sessionStorage)) {
      if (key.startsWith('ciszu-staff-elevation:')) {
        window.sessionStorage.removeItem(key);
      }
    }
    window.sessionStorage.removeItem('ciszu-auth-pending');
  } catch {
    /* sessionStorage no disponible */
  }

  if (!options.closeStaffOnly && supabase) {
    try {
      await supabase.auth.signOut();
    } catch {
      /* la recarga limpia igualmente el estado local */
    }
  } else if (!options.closeStaffOnly) {
    // Sin cliente Supabase (dock compartido): borra los tokens locales para
    // que la recarga quede realmente deslogueada.
    try {
      for (const storage of [window.localStorage, window.sessionStorage]) {
        for (const key of Object.keys(storage)) {
          if (key.startsWith('sb-') && key.includes('auth-token')) {
            storage.removeItem(key);
          }
        }
      }
    } catch {
      /* almacenamiento no disponible */
    }
  }

  try {
    window.dispatchEvent(new Event('ciszu:logout'));
  } catch {
    /* sin window */
  }

  if (!options.closeStaffOnly && isLauncherEmbedBridge()) {
    postLauncherMessage('muzic-launcher-logout');
    return;
  }
  const target = options.reloadTo ?? '/';
  window.location.replace(isLauncherEmbedded() ? preserveEmbedUrl(target) : target);
}
