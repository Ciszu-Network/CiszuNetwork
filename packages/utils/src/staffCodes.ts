/**
 * Claves de elevación del staff (step-up / `ELEV-…`).
 *
 * Se guardan con `scrypt` + salt aleatorio, nunca con un hash rápido. El
 * formato almacenado es `scrypt$<salt base64url>$<hash base64url>` y la
 * comparación es en tiempo constante.
 *
 * Un código es de un solo uso y caduca; aun así el hash lento evita que una
 * filtración de `staff_elevations` permita probar códigos a gran velocidad.
 */

import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SCRYPT_N = 131072;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_MAXMEM = 256 * 1024 * 1024;
const KEY_LEN = 32;

function normalize(code: string): string {
  return code.trim().toUpperCase();
}

export function hashStaffCode(code: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(normalize(code), salt, KEY_LEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: SCRYPT_MAXMEM,
  });
  return `scrypt$${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

export function verifyStaffCode(code: string, stored: string): boolean {
  const [scheme, saltPart, hashPart] = stored.split('$');
  if (scheme !== 'scrypt' || !saltPart || !hashPart) return false;
  try {
    const expected = Buffer.from(hashPart, 'base64url');
    if (expected.length !== KEY_LEN) return false;
    const actual = scryptSync(normalize(code), Buffer.from(saltPart, 'base64url'), expected.length, {
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
      maxmem: SCRYPT_MAXMEM,
    });
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
