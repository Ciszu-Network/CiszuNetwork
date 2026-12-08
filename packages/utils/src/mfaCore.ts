/**
 * Núcleo del sistema de autenticación por capas (CISZU ID).
 *
 * Módulo PURO (sin I/O, sin dependencias de Node): lo comparten el servidor,
 * el navegador y los tests. Todo lo que necesita criptografía o red vive en
 * `mfaServer.ts`.
 *
 * Capas:
 *   1. Identidad: username, email o teléfono + contraseña / OAuth.
 *   2. Verificación: email OTP, SMS, TOTP, passkey/WebAuthn o llave USB.
 *   3. Política por sitio: qué factores se ofrecen y cuáles se exigen.
 */

export type MfaFactorType = 'email' | 'totp' | 'webauthn' | 'sms';

export type MfaFactorKind = MfaFactorType | 'security-key';

export interface MfaFactorSummary {
  id: string;
  type: MfaFactorType;
  kind: MfaFactorKind;
  label: string;
  createdAt?: string | null;
  lastUsedAt?: string | null;
}

export interface SiteAuthPolicy {
  site: string;
  factorsEnabled: Record<MfaFactorType, boolean>;
  requiredLevel: 0 | 1 | 2;
  priority: MfaFactorType[];
  recoveryEnabled: boolean;
  rememberDays: number;
}

/** Vigencia del ticket que pasa de la capa 1 a la capa 2. */
export const MFA_TICKET_TTL_MS = 10 * 60 * 1000;

/** Vigencia del código enviado por email o SMS. */
export const MFA_EMAIL_TTL_MS = 10 * 60 * 1000;
export const MFA_SMS_TTL_MS = 5 * 60 * 1000;

/** Intentos permitidos por código antes de invalidarlo. */
export const MFA_MAX_ATTEMPTS = 5;

/** Códigos de recuperación por lote. */
export const RECOVERY_CODE_COUNT = 20;

/** Alfabeto sin caracteres ambiguos (0/O, 1/I/L). */
export const RECOVERY_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** Longitud de cada mitad del código (`XXXXX-XXXXX`). */
export const RECOVERY_CODE_HALF = 5;

export const MFA_TOTP_ISSUER = 'CISZU ID';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

/** ¿El identificador parece un teléfono (dígitos, espacios, +, guiones)? */
export function isPhoneLike(value: string): boolean {
  const trimmed = value.trim();
  if (!/^[+\d][\d\s()-]{5,}$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

/** Normaliza el identificador para búsquedas (minúsculas, sin @ inicial). */
export function normalizeIdentifier(value: string): string {
  return value.trim().replace(/^@/, '').toLowerCase();
}

/** Solo dígitos del teléfono (para comparar sin importar el formato). */
export function normalizePhoneDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/** `XXXXX-XXXXX` a partir de un valor sin formato. */
export function formatRecoveryCode(raw: string): string {
  const clean = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return `${clean.slice(0, RECOVERY_CODE_HALF)}-${clean.slice(RECOVERY_CODE_HALF, RECOVERY_CODE_HALF * 2)}`;
}

/** Valor canónico del código (sin guiones ni espacios, mayúsculas). */
export function normalizeRecoveryCode(value: string): string {
  return value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

export function isValidRecoveryCodeShape(value: string): boolean {
  return normalizeRecoveryCode(value).length === RECOVERY_CODE_HALF * 2;
}

/** Etiqueta legible de un factor. */
export function factorLabel(type: MfaFactorType, kind?: MfaFactorKind): string {
  switch (type) {
    case 'email':
      return 'Código por email';
    case 'sms':
      return 'Código por SMS';
    case 'totp':
      return 'App autenticadora (TOTP)';
    case 'webauthn':
      return kind === 'security-key' ? 'Llave USB de seguridad' : 'Passkey / huella';
    default:
      return type;
  }
}

/** ¿La política del sitio permite este factor? */
export function isFactorEnabled(policy: SiteAuthPolicy, type: MfaFactorType): boolean {
  return policy.factorsEnabled[type] === true;
}

/**
 * Ordena los factores disponibles según la prioridad del sitio.
 * Los tipos desconocidos se descartan; nunca se inventa un factor.
 */
export function orderFactors(
  policy: SiteAuthPolicy,
  available: MfaFactorType[],
): MfaFactorType[] {
  const seen = new Set<MfaFactorType>();
  const ordered: MfaFactorType[] = [];
  for (const type of policy.priority) {
    if (available.includes(type) && isFactorEnabled(policy, type) && !seen.has(type)) {
      seen.add(type);
      ordered.push(type);
    }
  }
  for (const type of available) {
    if (isFactorEnabled(policy, type) && !seen.has(type)) {
      seen.add(type);
      ordered.push(type);
    }
  }
  return ordered;
}

/**
 * ¿Hay que pedir la capa 2?
 *
 * Regla: si la cuenta tiene al menos un factor configurado, se pide SIEMPRE
 * (esa es la promesa del usuario al activarlo). `requiredLevel` solo cambia
 * el mensaje del panel y el recordatorio de enrollment; nunca bloquea a una
 * cuenta sin factores, que entraría en un bucle imposible.
 */
export function requiresSecondFactor(
  _policy: SiteAuthPolicy,
  available: MfaFactorType[],
): boolean {
  return available.length > 0;
}

export const DEFAULT_SITE_POLICY: Omit<SiteAuthPolicy, 'site'> = {
  factorsEnabled: { email: true, totp: true, webauthn: true, sms: false },
  requiredLevel: 0,
  priority: ['webauthn', 'totp', 'email', 'sms'],
  recoveryEnabled: true,
  rememberDays: 30,
};
