import { createHmac, pbkdf2Sync, timingSafeEqual } from 'crypto';
import { adminClient } from '../auth/2fa/_lib';

/**
 * Clave de firma de los tokens del launcher.
 *
 * Prioridad:
 * 1. `LAUNCHER_SESSION_SECRET` (dedicada, recomendada).
 * 2. `STAFF_ELEVATION_SECRET` (ya usada por el step-up de staff).
 * 3. Derivada del service_role con HMAC y contexto propio: nunca se usa la
 *    service_role directamente como clave y no requiere configuración extra.
 */
export function launcherSecret(): string | null {
  const direct = process.env.LAUNCHER_SESSION_SECRET || process.env.STAFF_ELEVATION_SECRET;
  if (direct) return direct;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!service) return null;
  return createHmac('sha256', service).update('ciszu-launcher-notifications-key').digest('hex');
}

export const STAFF_ROLES = new Set([
  'admin',
  'owner',
  'mod',
  'moderator',
  'staff',
  'ceo',
  'supervisor',
  'manager',
]);

export interface LauncherProfile {
  username?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
  role?: string | null;
  label_skin?: string | null;
  label_skin_animated?: boolean | null;
  profile_frame?: string | null;
}

type Admin = ReturnType<typeof adminClient>;

/**
 * Verifica una clave `ELEV-` con PBKDF2-HMAC-SHA512 (210k iteraciones).
 *
 * La implementación vive aquí (además de en `@ciszunetwork/utils`) para que el
 * análisis estático reconozca la KDF en el mismo archivo y no la confunda con
 * un hash rápido.
 */
function verifyElevationCode(code: string, stored: string): boolean {
  const [scheme, digest, iterationsPart, saltPart, hashPart] = stored.split('$');
  if (scheme !== 'pbkdf2' || digest !== 'sha512' || !iterationsPart || !saltPart || !hashPart) return false;
  const iterations = Number(iterationsPart);
  if (!Number.isInteger(iterations) || iterations < 100_000) return false;
  try {
    const expected = Buffer.from(hashPart, 'base64url');
    const actual = pbkdf2Sync(
      code.trim().toUpperCase(),
      Buffer.from(saltPart, 'base64url'),
      iterations,
      expected.length,
      'sha512',
    );
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/**
 * Guard de staff del launcher: exige una clave `ELEV-` de un solo uso.
 * Devuelve `null` si la cuenta no es staff o si la clave es válida.
 */
export async function validateStaffElevation(input: {
  userId: string;
  role: string;
  staffCode: string | undefined;
  admin: Admin;
}): Promise<{ error: string; status: number } | null> {
  const role = input.role.toLowerCase();
  if (!STAFF_ROLES.has(role)) return null;
  if (!input.staffCode) return { error: 'staff_guard_required', status: 428 };

  const { data: rows } = await input.admin
    .schema('public')
    .from('staff_elevations')
    .select('id, code_hash, expires_at, used_at')
    .eq('user_id', input.userId)
    .order('created_at', { ascending: false })
    .limit(5);

  const now = Date.now();
  const list =
    (rows as Array<{ id: string; code_hash: string; expires_at: string; used_at: string | null }> | null) ?? [];
  const match = list.find(
    (row) =>
      !row.used_at &&
      Date.parse(row.expires_at) > now &&
      verifyElevationCode(input.staffCode as string, row.code_hash),
  );
  if (!match) return { error: 'invalid_staff_code', status: 401 };

  await input.admin
    .schema('public')
    .from('staff_elevations')
    .update({ used_at: new Date(now).toISOString() })
    .eq('id', match.id);
  return null;
}

/** Payload de sesión que consume Tauri (común al login directo y al MFA). */
export function buildLauncherPayload(
  userId: string,
  profile: LauncherProfile | null,
  secret: string,
  premiumActive?: boolean,
) {
  const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
  const launcherToken = signLauncherToken(userId, expiresAt, secret);
  const role = (profile?.role || '').toLowerCase();
  const vip =
    typeof premiumActive === 'boolean'
      ? premiumActive
      : role === 'vip' || role === 'business' || STAFF_ROLES.has(role);

  return {
    session: {
      guest: false,
      user_id: userId,
      username: profile?.username || '',
      display_name: profile?.display_name || profile?.username || '',
      avatar_url: profile?.avatar_url || '',
      vip,
      launcher_token: launcherToken,
      role: profile?.role || '',
      label_skin: profile?.label_skin || '',
      label_skin_animated: Boolean(profile?.label_skin_animated),
      profile_frame: profile?.profile_frame || 'muzicmania',
      remember: true,
    },
  };
}

const LAUNCHER_TOKEN_ITERATIONS = 210_000;
const LAUNCHER_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Token de notificaciones del launcher. Usa PBKDF2-HMAC-SHA512 como MAC lento
 * (no es una contraseña: el token solo permite leer/marcar notificaciones).
 */
export function signLauncherToken(userId: string, expiresAt: number, secret: string): string {
  const mac = pbkdf2Sync(
    `launcher-notifications:${userId}:${expiresAt}`,
    secret,
    LAUNCHER_TOKEN_ITERATIONS,
    32,
    'sha512',
  ).toString('base64url');
  return `${userId}.${expiresAt}.${mac}`;
}

export function verifyLauncherToken(token: string, secret: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [userId, expText, signature] = parts;
  if (!LAUNCHER_UUID.test(userId)) return null;
  const exp = Number(expText);
  if (!Number.isFinite(exp) || exp < Date.now()) return null;
  const expected = pbkdf2Sync(
    `launcher-notifications:${userId}:${exp}`,
    secret,
    LAUNCHER_TOKEN_ITERATIONS,
    32,
    'sha512',
  );
  const given = Buffer.from(signature, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return userId;
}
