/**
 * PBKDF2-HMAC-SHA512 con compatibilidad Cloudflare Workers.
 *
 * Cloudflare Workers solo permite hasta 100 000 iteraciones en su PBKDF2
 * nativo; los hashes legacy del ecosistema se generaron con 210 000. Los
 * hashes nuevos usan 100 000 (el máximo nativo en Workers) y los legacy se
 * verifican con la función RPC `internal.verify_pbkdf2_sha512` de Postgres.
 */

import { Buffer } from 'node:buffer';
import { pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';

export const PBKDF2_ITERATIONS = 100_000;
export const PBKDF2_DIGEST = 'sha512';
export const PBKDF2_KEY_LEN = 32;
const PBKDF2_MAX_ITERATIONS = 1_000_000;

export interface ParsedPbkdf2 {
  iterations: number;
  salt: string;
  hash: string;
}

export function parsePbkdf2(stored: string): ParsedPbkdf2 | null {
  const [scheme, digest, iterationsPart, saltPart, hashPart] = String(stored ?? '').split('$');
  if (scheme !== 'pbkdf2' || digest !== PBKDF2_DIGEST || !iterationsPart || !saltPart || !hashPart) {
    return null;
  }
  const iterations = Number(iterationsPart);
  if (
    !Number.isInteger(iterations) ||
    iterations < 100_000 ||
    iterations > PBKDF2_MAX_ITERATIONS
  ) {
    return null;
  }
  return { iterations, salt: saltPart, hash: hashPart };
}

/**
 * Hash determinista con PBKDF2-SHA512 (100k) para secretos de alta entropía
 * que deben poder buscarse por igualdad en base de datos (API tokens, códigos
 * de recuperación). El `purpose` separa dominios para que un mismo valor no
 * produzca el mismo hash en contextos distintos.
 */
export function hashPbkdf2Deterministic(value: string, purpose: string): string {
  const salt = `ciszu:${purpose}:v1`;
  const hash = pbkdf2Sync(value, salt, PBKDF2_ITERATIONS, PBKDF2_KEY_LEN, PBKDF2_DIGEST);
  return `pbkdf2d$${PBKDF2_DIGEST}$${PBKDF2_ITERATIONS}$${hash.toString('base64url')}`;
}

export function hashPbkdf2(value: string): string {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(value, salt, PBKDF2_ITERATIONS, PBKDF2_KEY_LEN, PBKDF2_DIGEST);
  return `pbkdf2$${PBKDF2_DIGEST}$${PBKDF2_ITERATIONS}$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

/** True si un hash válido usa más iteraciones de las que Workers puede verificar localmente. */
export function needsPbkdf2Upgrade(stored: string): boolean {
  const parsed = parsePbkdf2(stored);
  return Boolean(parsed && parsed.iterations > PBKDF2_ITERATIONS);
}

async function verifyViaDatabase(value: string, stored: string): Promise<boolean> {
  const base = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!base || !key) return false;
  try {
    const res = await fetch(`${base}/rest/v1/rpc/verify_pbkdf2_sha512`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Accept-Profile': 'internal',
        'Content-Profile': 'internal',
      },
      body: JSON.stringify({ p_value: value, p_stored: stored }),
    });
    if (!res.ok) return false;
    const result = (await res.json().catch(() => null)) as unknown;
    return result === true;
  } catch {
    return false;
  }
}

/**
 * Verifica un valor contra un hash PBKDF2. En Node (tests/scripts) usa
 * `pbkdf2Sync` directo; en Workers los hashes con >100k iteraciones lanzan
 * NotSupportedError y se delegan a Postgres.
 */
export async function verifyPbkdf2(value: string, stored: string): Promise<boolean> {
  const parsed = parsePbkdf2(stored);
  if (!parsed) return false;
  let expected: Buffer;
  let salt: Buffer;
  try {
    expected = Buffer.from(parsed.hash, 'base64url');
    if (expected.length !== PBKDF2_KEY_LEN) return false;
    salt = Buffer.from(parsed.salt, 'base64url');
  } catch {
    return false;
  }
  try {
    const actual = pbkdf2Sync(value, salt, parsed.iterations, expected.length, PBKDF2_DIGEST);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    // Workers rechaza >100 000 iteraciones con NotSupportedError.
    if (parsed.iterations > PBKDF2_ITERATIONS) {
      return verifyViaDatabase(value, stored);
    }
    return false;
  }
}
