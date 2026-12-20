import { describe, expect, it } from 'vitest';
import { hashStaffCode, verifyStaffCode } from '../src/staffCodes';

describe('claves de staff (PBKDF2)', () => {
  it('guarda con PBKDF2 y salt, no con un hash rápido', () => {
    const stored = hashStaffCode('ELEV-ABC123');
    expect(stored.startsWith('pbkdf2$sha512$')).toBe(true);
    expect(stored.split('$')).toHaveLength(5);
    expect(stored).not.toContain('ELEV-ABC123');
  });

  it('verifica el código correcto sin importar mayúsculas ni espacios', async () => {
    const stored = hashStaffCode('ELEV-ABC123');
    expect(await verifyStaffCode(' elev-abc123 ', stored)).toBe(true);
  });

  it('rechaza códigos incorrectos y formatos inválidos', async () => {
    const stored = hashStaffCode('ELEV-ABC123');
    expect(await verifyStaffCode('ELEV-OTRO', stored)).toBe(false);
    expect(await verifyStaffCode('ELEV-ABC123', 'abc123')).toBe(false);
    expect(await verifyStaffCode('ELEV-ABC123', 'scrypt$$')).toBe(false);
  });

  it('usa un salt distinto por cada hash', () => {
    expect(hashStaffCode('ELEV-ABC123')).not.toBe(hashStaffCode('ELEV-ABC123'));
  });
});
