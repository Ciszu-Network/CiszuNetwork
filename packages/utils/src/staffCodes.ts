/**
 * Claves de elevación del staff (step-up / `ELEV-…`) y OTP de SMS.
 *
 * Se guardan con PBKDF2-HMAC-SHA512 (210 000 iteraciones) + salt aleatorio,
 * nunca con un hash rápido. El formato almacenado es
 * `pbkdf2$sha512$<iteraciones>$<salt base64url>$<hash base64url>` y la
 * comparación es en tiempo constante.
 *
 * Un código es de un solo uso y caduca; aun así la KDF lenta evita que una
 * filtración de `staff_elevations` permita probar códigos a gran velocidad.
 */

import { pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';

const ITERATIONS = 210_000;
const DIGEST = 'sha512';
const KEY_LEN = 32;

function normalize(code: string): string {
  return code.trim().toUpperCase();
}

export function hashStaffCode(code: string): string {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(normalize(code), salt, ITERATIONS, KEY_LEN, DIGEST);
  return `pbkdf2$${DIGEST}$${ITERATIONS}$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

export function verifyStaffCode(code: string, stored: string): boolean {
  const [scheme, digest, iterationsPart, saltPart, hashPart] = stored.split('$');
  if (scheme !== 'pbkdf2' || digest !== DIGEST || !iterationsPart || !saltPart || !hashPart) return false;
  const iterations = Number(iterationsPart);
  if (!Number.isInteger(iterations) || iterations < 100_000) return false;
  try {
    const expected = Buffer.from(hashPart, 'base64url');
    if (expected.length !== KEY_LEN) return false;
    const actual = pbkdf2Sync(normalize(code), Buffer.from(saltPart, 'base64url'), iterations, expected.length, DIGEST);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
