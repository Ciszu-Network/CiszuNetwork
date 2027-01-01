'use client';

/**
 * Detección y corrección automática de WebAuthn/passkeys en el navegador.
 *
 * Windows Hello / Touch ID son autenticadores de plataforma locales del SO;
 * en Linux (Opera GX/Flatpak, etc.) puede no existir uno. Aquí detectamos:
 *   - contexto seguro (HTTPS/localhost) y soporte WebAuthn del navegador;
 *   - disponibilidad de autenticador de plataforma;
 *   - el attachment recomendado (platform vs cross-platform: teléfono/QR/llave USB).
 *
 * Los componentes usan estos datos para no forzar `platform` cuando no existe
 * y para mostrar errores claros en vez de fallos genéricos.
 */

export interface WebAuthnCapabilities {
  supported: boolean;
  secureContext: boolean;
  platformAuthenticatorAvailable: boolean;
  /** Attachment que debe preferirse en este dispositivo. */
  attachment: 'platform' | 'cross-platform';
  reason?: 'insecure_context' | 'unsupported_browser' | 'no_platform_authenticator';
  message?: string;
}

interface PublicKeyCredentialStatic {
  isUserVerifyingPlatformAuthenticatorAvailable?: () => Promise<boolean>;
}

export async function detectWebAuthnCapabilities(): Promise<WebAuthnCapabilities> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      supported: false,
      secureContext: false,
      platformAuthenticatorAvailable: false,
      attachment: 'cross-platform',
      reason: 'unsupported_browser',
      message: 'WebAuthn solo está disponible en el navegador.',
    };
  }

  const secureContext = window.isSecureContext !== false;
  const pk = (window as unknown as { PublicKeyCredential?: PublicKeyCredentialStatic }).PublicKeyCredential;
  const credentials = navigator.credentials as
    | { create?: unknown; get?: unknown }
    | undefined;
  const supported =
    secureContext &&
    typeof pk !== 'undefined' &&
    typeof credentials?.create === 'function' &&
    typeof credentials?.get === 'function';

  let platformAuthenticatorAvailable = false;
  if (supported && typeof pk?.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
    try {
      platformAuthenticatorAvailable = await pk.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      platformAuthenticatorAvailable = false;
    }
  }

  if (!secureContext) {
    return {
      supported: false,
      secureContext: false,
      platformAuthenticatorAvailable: false,
      attachment: 'cross-platform',
      reason: 'insecure_context',
      message: 'Las passkeys requieren una conexión segura (HTTPS o localhost).',
    };
  }

  if (!supported) {
    return {
      supported: false,
      secureContext: true,
      platformAuthenticatorAvailable: false,
      attachment: 'cross-platform',
      reason: 'unsupported_browser',
      message:
        'Este navegador o dispositivo no soporta passkeys/WebAuthn. Prueba con una llave USB, TOTP o código por correo.',
    };
  }

  return {
    supported: true,
    secureContext: true,
    platformAuthenticatorAvailable,
    attachment: platformAuthenticatorAvailable ? 'platform' : 'cross-platform',
    reason: platformAuthenticatorAvailable ? undefined : 'no_platform_authenticator',
    message: platformAuthenticatorAvailable
      ? undefined
      : 'Sin autenticador de plataforma en este dispositivo; se usará teléfono/QR o llave USB.',
  };
}

/** Traduce errores de WebAuthn a mensajes accionables para el usuario. */
export function describeWebAuthnError(cause: unknown, caps?: WebAuthnCapabilities | null): string {
  const name = cause instanceof Error ? cause.name : '';
  if (name === 'NotAllowedError') {
    if (caps && !caps.platformAuthenticatorAvailable) {
      return 'No se completó la passkey: este dispositivo no tiene autenticador de plataforma y no se eligió teléfono/llave USB (o se canceló). Si la passkey está en Windows Hello, no se transfiere a Linux: regístrala de nuevo aquí o usa otro método.';
    }
    return 'Cancelaste la passkey o este dispositivo/navegador no tiene un autenticador compatible.';
  }
  if (name === 'NotSupportedError') {
    return 'Este navegador o dispositivo no soporta passkeys. Prueba con una llave USB, TOTP o código por correo.';
  }
  if (name === 'SecurityError') {
    return 'El dominio actual no coincide con la passkey. Abre la web en el mismo dominio donde la registraste.';
  }
  if (name === 'InvalidStateError') {
    return 'Esta passkey ya está registrada en este dispositivo.';
  }
  if (name === 'AbortError') {
    return 'La solicitud de passkey fue cancelada. Inténtalo de nuevo.';
  }
  return cause instanceof Error && cause.message
    ? cause.message
    : 'No se pudo completar la operación con passkey.';
}
