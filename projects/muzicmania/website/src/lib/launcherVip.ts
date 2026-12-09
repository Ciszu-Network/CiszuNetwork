/**
 * Marca de VIP del launcher para el juego.
 *
 * El launcher pasa `?vip=1` en la URL del juego solo cuando la sesión online
 * es staff o VIP (nunca en invitado local/offline). El juego la guarda en
 * sessionStorage para que AdsProvider y la UI la lean sin prop-drilling.
 */
const KEY = 'muzicmania_launcher_vip';

export function setLauncherVip(value: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (value) sessionStorage.setItem(KEY, '1');
    else sessionStorage.removeItem(KEY);
  } catch {
    // sessionStorage bloqueado: sin efecto.
  }
}

export function getLauncherVip(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}
