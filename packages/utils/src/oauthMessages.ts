/** Mensajes de error del proxy OAuth (Google/GitHub) para las webs. */

const MESSAGES: Record<string, string> = {
  not_registered:
    'Ese correo todavía no está registrado. Inténtalo de nuevo para crear tu cuenta con Google o GitHub.',
  account_failed:
    'No pudimos crear ni encontrar tu cuenta con ese proveedor. Inténtalo de nuevo o regístrate con correo y contraseña.',
  email_not_verified: 'Tu correo de Google no está verificado; verifícalo antes de usarlo para entrar.',
  email_not_available:
    'No pudimos leer un correo verificado de tu cuenta de GitHub. Añade uno en GitHub y vuelve a intentarlo.',
  invalid_state: 'La sesión de acceso caducó. Vuelve a intentarlo.',
  token_exchange_failed: 'No se pudo completar la autenticación con el proveedor. Inténtalo de nuevo.',
  session_failed: 'No se pudo crear la sesión. Inténtalo de nuevo.',
  oauth_not_configured: 'El acceso con ese proveedor aún no está configurado.',
  oauth_failed: 'El acceso con el proveedor falló. Inténtalo de nuevo.',
};

export function oauthErrorMessage(code?: string | null): string {
  if (!code) return 'No se pudo completar el acceso.';
  return MESSAGES[code] || `No se pudo completar el acceso (${code}).`;
}
