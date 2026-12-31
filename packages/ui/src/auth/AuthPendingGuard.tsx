'use client';

import { preserveEmbedUrl } from '../launcherEntry';

import { useEffect } from 'react';

/**
 * Guard de "login a medias": mientras la marca `ciszu-auth-pending` exista
 * (contraseña validada pero 2FA/staff/OTP sin completar), cualquier navegación
 * fuera de /login se devuelve al login. Evita el acceso prematuro por header o
 * botón atrás mientras el gate de seguridad termina.
 */
export default function AuthPendingGuard() {
  useEffect(() => {
    const check = () => {
      try {
        if (window.localStorage.getItem('ciszu-auth-pending') !== '1') return;
        if (window.location.pathname.startsWith('/login')) return;
        // Si intenta escapar del gate, se cierra la sesión de Supabase: deberá
        // volver a entrar y completar la seguridad.
        window.dispatchEvent(new Event('ciszu-auth-escape'));
        window.location.replace(preserveEmbedUrl('/login?pending=1'));
      } catch {
        // localStorage bloqueado
      }
    };
    check();
    const timer = window.setInterval(check, 1500);
    return () => window.clearInterval(timer);
  }, []);
  return null;
}
