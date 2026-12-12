import { getLauncherVip } from './launcherVip';

const DEBUG_PREMIUM_KEY = 'muzic_debug_premium';

/** Rango premium simulado desde el panel de staff (solo en este navegador). */
export function isDebugPremium(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DEBUG_PREMIUM_KEY) === '1';
  } catch {
    return false;
  }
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
 * - marca VIP firmada por el launcher,
 * - override del modo debug de staff.
 */
export function isPremiumAccount(user?: { role?: string | null } | null): boolean {
  const role = String(user?.role || '').toLowerCase();
  return ['vip', 'premium', 'owner', 'admin'].includes(role) || getLauncherVip() || isDebugPremium();
}
