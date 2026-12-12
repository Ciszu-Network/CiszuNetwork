const DEBUG_PREMIUM_KEY = 'muzic_debug_premium';

/** Preferencia explícita del debug: true/false, o null si nunca se tocó. */
export function getDebugPremiumPreference(): boolean | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.localStorage.getItem(DEBUG_PREMIUM_KEY);
    return value === '1' ? true : value === '0' ? false : null;
  } catch {
    return null;
  }
}

/** Rango premium simulado desde el panel de staff (solo en este navegador). */
export function isDebugPremium(): boolean {
  return getDebugPremiumPreference() === true;
}

export function setDebugPremium(value: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEBUG_PREMIUM_KEY, value ? '1' : '0');
    window.dispatchEvent(new Event('muzic:premium'));
  } catch {
    /* storage bloqueado */
  }
}

/**
 * Premium real o simulado:
 * - rol vip/premium/owner/admin en el perfil,
 * - override del modo debug de staff.
 *
 * La marca VIP del launcher se usa para el juego (ads/beneficios), no para
 * decidir el rango de la cuenta en la web: así el toggle de debug puede
 * activarlo y desactivarlo sin que el launcher lo vuelva a imponer.
 */
export function isPremiumAccount(user?: { role?: string | null } | null): boolean {
  const debug = getDebugPremiumPreference();
  if (debug !== null) return debug;
  const role = String(user?.role || '').toLowerCase();
  return ['vip', 'premium', 'owner', 'admin'].includes(role);
}
