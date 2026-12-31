/**
 * Escala de importancia y niveles de verificación de seguridad (CISZU ID).
 *
 * Cada acción sensible de la cuenta recibe un nivel de importancia (0-4):
 *   0 · sin importancia (cambios básicos de perfil, preferencias visuales)
 *   1 · baja (privacidad, sesiones, exportación de datos)
 *   2 · media (contraseña, API tokens, vinculación OAuth)
 *   3 · alta (gestión de métodos MFA y códigos de recuperación)
 *   4 · crítica (zona de peligro / eliminación de cuenta)
 *
 * Los factores configurados tienen un nivel propio:
 *   1 · OTP por correo (C-XXX XXX)
 *   2 · App TOTP / SMS
 *   3 · Passkey / llave de seguridad (WebAuthn)
 *   4 · Código de recuperación (máximo)
 *
 * Para una acción de importancia N se muestran los factores disponibles en el
 * rango [N, min(4, N + 2)]. Si ninguno de los factores configurados cae en ese
 * rango, se usa el factor configurado de mayor nivel como alternativa para no
 * dejar al usuario bloqueado. Sin factores configurados no se pide nada.
 */

export type SecurityImportance = 0 | 1 | 2 | 3 | 4;
export type SecurityFactor = 'email' | 'totp' | 'sms' | 'webauthn' | 'recovery';

export const SECURITY_FACTORS: SecurityFactor[] = ['email', 'totp', 'sms', 'webauthn', 'recovery'];

export const SECURITY_FACTOR_TIER: Record<SecurityFactor, 1 | 2 | 3 | 4> = {
  email: 1,
  totp: 2,
  sms: 2,
  webauthn: 3,
  recovery: 4,
};

export const SECURITY_FACTOR_META: Record<SecurityFactor, { label: string; short: string; icon: string; tier: 1 | 2 | 3 | 4 }> = {
  email: { label: 'OTP por correo', short: 'Correo', icon: 'envelope', tier: 1 },
  totp: { label: 'App TOTP', short: 'App TOTP', icon: 'key', tier: 2 },
  sms: { label: 'Código SMS', short: 'SMS', icon: 'smartphone', tier: 2 },
  webauthn: { label: 'Passkey / llave USB', short: 'Passkey', icon: 'security', tier: 3 },
  recovery: { label: 'Código de recuperación', short: 'Recuperación', icon: 'lock', tier: 4 },
};

export const SECURITY_IMPORTANCE_META: Record<
  SecurityImportance,
  { label: string; short: string; description: string; tone: string }
> = {
  0: {
    label: 'Sin importancia',
    short: 'Nivel 0',
    description: 'Cambios básicos de perfil o preferencias visuales. No requiere verificación.',
    tone: 'border-border text-muted',
  },
  1: {
    label: 'Importancia baja',
    short: 'Nivel 1',
    description: 'Privacidad y sesiones. Si tienes 2FA configurado se pide verificación (factores de nivel 1 a 3).',
    tone: 'border-sky-400/40 bg-sky-400/10 text-sky-200',
  },
  2: {
    label: 'Importancia media',
    short: 'Nivel 2',
    description: 'Contraseña, API tokens y vinculaciones. Verificación reforzada (factores de nivel 2 a 4).',
    tone: 'border-amber-400/40 bg-amber-400/10 text-amber-200',
  },
  3: {
    label: 'Importancia alta',
    short: 'Nivel 3',
    description: 'Gestión de métodos de seguridad. Verificación fuerte (factores de nivel 3 a 4).',
    tone: 'border-orange-400/40 bg-orange-400/10 text-orange-200',
  },
  4: {
    label: 'Importancia crítica',
    short: 'Nivel 4',
    description: 'Zona de peligro. Verificación máxima: código de recuperación (nivel 4) u opción disponible de mayor nivel.',
    tone: 'border-rose-400/40 bg-rose-400/10 text-rose-200',
  },
};

export function clampSecurityImportance(value: number): SecurityImportance {
  const rounded = Math.round(Number(value) || 0);
  if (rounded <= 0) return 0;
  if (rounded >= 4) return 4;
  return rounded as SecurityImportance;
}

/**
 * Factores permitidos para una acción según su importancia y los factores
 * configurados por el usuario. Ordenados de menor a mayor nivel.
 */
export function allowedSecurityFactors(available: SecurityFactor[], importance: number): SecurityFactor[] {
  const level = clampSecurityImportance(importance);
  if (level === 0) return [];
  const unique = SECURITY_FACTORS.filter((factor) => available.includes(factor));
  if (unique.length === 0) return [];

  const min = level;
  const max = Math.min(4, level + 2);
  const inRange = unique.filter((factor) => {
    const tier = SECURITY_FACTOR_TIER[factor];
    return tier >= min && tier <= max;
  });
  const sortRecoveryLast = (list: SecurityFactor[]) =>
    [...list].sort((a, b) => {
      if (a === 'recovery' && b !== 'recovery') return 1;
      if (b === 'recovery' && a !== 'recovery') return -1;
      return SECURITY_FACTOR_TIER[b] - SECURITY_FACTOR_TIER[a];
    });
  if (inRange.length > 0) {
    // Nivel 3 sin passkey: no forzar el código de recuperación si el usuario
    // tiene otros factores configurados; se ofrecen como alternativa.
    if (level < 4 && inRange.every((factor) => factor === 'recovery')) {
      const others = unique.filter((factor) => factor !== 'recovery');
      if (others.length > 0) return [...sortRecoveryLast(others), 'recovery'];
    }
    return inRange.sort((a, b) => SECURITY_FACTOR_TIER[a] - SECURITY_FACTOR_TIER[b]);
  }
  // Sin factores dentro del rango: usar los configurados, priorizando los de
  // mayor nivel y dejando los códigos de recuperación como última opción.
  return sortRecoveryLast(unique);
}

export function describeSecurityWait(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function filterSecurityCodeInput(factor: string, raw: string): string {
  const upper = raw.toUpperCase();
  if (factor === 'email') return upper.replace(/[^A-Z0-9 -]/g, '').slice(0, 12);
  if (factor === 'recovery') return upper.replace(/[^A-Z0-9-]/g, '').slice(0, 11);
  if (factor === 'totp' || factor === 'sms') return raw.replace(/\D/g, '').slice(0, 6);
  return raw;
}

export function normalizeSecurityCode(factor: string, value: string): string {
  const raw = String(value || '').trim().toUpperCase();
  if (factor === 'email') {
    const compact = raw.replace(/[^A-Z0-9]/g, '');
    const digits = compact.startsWith('C') ? compact.slice(1) : compact;
    if (/^\d{6}$/.test(digits)) return `C-${digits.slice(0, 3)} ${digits.slice(3)}`;
    return raw;
  }
  if (factor === 'totp' || factor === 'sms') return raw.replace(/\D/g, '');
  if (factor === 'recovery') return raw.replace(/[^A-Z0-9]/g, '');
  return raw;
}

export function isValidSecurityCode(factor: string, value: string): boolean {
  const code = normalizeSecurityCode(factor, value);
  if (factor === 'email') return /^C-\d{3} \d{3}$/.test(code);
  if (factor === 'totp' || factor === 'sms') return /^\d{6}$/.test(code);
  if (factor === 'recovery') return /^[A-Z0-9]{10}$/.test(code);
  return Boolean(code);
}

export function securityCodeFormatError(factor: string): string {
  if (factor === 'email') return 'Escribe el código con el prefijo C- (ej. C-132 722 o C-132722).';
  if (factor === 'recovery') return 'El código de recuperación debe tener 10 caracteres.';
  return 'El código debe tener 6 dígitos.';
}
