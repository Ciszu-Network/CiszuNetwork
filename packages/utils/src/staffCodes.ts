/**
 * Claves de elevación del staff (step-up / `ELEV-…`) y OTP de SMS.
 *
 * Se guardan con PBKDF2-HMAC-SHA512 (100 000 iteraciones, máximo nativo de
 * Cloudflare Workers) + salt aleatorio, nunca con un hash rápido. El formato
 * almacenado es `pbkdf2$sha512$<iteraciones>$<salt base64url>$<hash base64url>`
 * y la comparación es en tiempo constante. Los hashes legacy de 210 000
 * iteraciones se verifican vía fallback a Postgres.
 *
 * Un código es de un solo uso y caduca; aun así la KDF lenta evita que una
 * filtración de `staff_elevations` permita probar códigos a gran velocidad.
 */

import { hashPbkdf2, verifyPbkdf2 } from './pbkdf2';

function normalize(code: string): string {
  return code.trim().toUpperCase();
}

export function hashStaffCode(code: string): string {
  return hashPbkdf2(normalize(code));
}

export async function verifyStaffCode(code: string, stored: string): Promise<boolean> {
  return verifyPbkdf2(normalize(code), stored);
}
