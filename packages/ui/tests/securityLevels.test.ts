import { describe, expect, it } from 'vitest';
import {
  SECURITY_FACTOR_TIER,
  allowedSecurityFactors,
  clampSecurityImportance,
  filterSecurityCodeInput,
  isValidSecurityCode,
  normalizeSecurityCode,
  type SecurityFactor,
} from '../src/auth/securityLevels';

const ALL: SecurityFactor[] = ['email', 'totp', 'sms', 'webauthn', 'recovery'];

describe('securityLevels · importancia y factores', () => {
  it('nivel 0 no pide verificación', () => {
    expect(allowedSecurityFactors(ALL, 0)).toEqual([]);
  });

  it('nivel 1 usa el rango 1..3 cuando hay factores completos', () => {
    expect(allowedSecurityFactors(ALL, 1)).toEqual(['email', 'totp', 'sms', 'webauthn']);
  });

  it('nivel 2 usa el rango 2..4 (incluye recuperación como máximo)', () => {
    expect(allowedSecurityFactors(ALL, 2)).toEqual(['totp', 'sms', 'webauthn', 'recovery']);
  });

  it('nivel 3 usa el rango 3..4', () => {
    expect(allowedSecurityFactors(ALL, 3)).toEqual(['webauthn', 'recovery']);
  });

  it('nivel 4 exige recuperación si está configurada', () => {
    expect(allowedSecurityFactors(ALL, 4)).toEqual(['recovery']);
  });

  it('sin factores en rango cae a los configurados sin forzar recuperación', () => {
    expect(allowedSecurityFactors(['email'], 2)).toEqual(['email']);
    expect(allowedSecurityFactors(['email'], 4)).toEqual(['email']);
    expect(allowedSecurityFactors(['totp', 'recovery'], 3)).toEqual(['totp', 'recovery']);
    expect(allowedSecurityFactors(['totp', 'webauthn'], 4)).toEqual(['webauthn', 'totp']);
  });

  it('sin factores configurados no hay métodos', () => {
    expect(allowedSecurityFactors([], 2)).toEqual([]);
  });

  it('los niveles de factor respetan la escala 1..4', () => {
    expect(SECURITY_FACTOR_TIER).toEqual({ email: 1, totp: 2, sms: 2, webauthn: 3, recovery: 4 });
  });

  it('clampea la importancia al rango 0..4', () => {
    expect(clampSecurityImportance(-3)).toBe(0);
    expect(clampSecurityImportance(2.4)).toBe(2);
    expect(clampSecurityImportance(99)).toBe(4);
  });
});

describe('securityLevels · normalización de códigos OTP', () => {
  it('acepta el OTP de correo con C-, con espacio, con guion o solo dígitos', () => {
    expect(normalizeSecurityCode('email', 'C-132722')).toBe('C-132 722');
    expect(normalizeSecurityCode('email', 'c-132 722')).toBe('C-132 722');
    expect(normalizeSecurityCode('email', '132722')).toBe('C-132 722');
    expect(isValidSecurityCode('email', 'C-132722')).toBe(true);
    expect(isValidSecurityCode('email', '132722')).toBe(true);
    expect(isValidSecurityCode('email', 'C-132')).toBe(false);
  });

  it('filtra la entrada según el método', () => {
    expect(filterSecurityCodeInput('email', 'c-132 722')).toBe('C-132 722');
    expect(filterSecurityCodeInput('totp', '12a34b56')).toBe('123456');
    expect(filterSecurityCodeInput('recovery', 'abcde-fghij')).toBe('ABCDE-FGHIJ');
  });

  it('normaliza TOTP/SMS a 6 dígitos y recovery a 10 alfanuméricos', () => {
    expect(normalizeSecurityCode('totp', '12 34 56')).toBe('123456');
    expect(isValidSecurityCode('sms', '123456')).toBe(true);
    expect(normalizeSecurityCode('recovery', 'ABCDE-FGHIJ')).toBe('ABCDEFGHIJ');
    expect(isValidSecurityCode('recovery', 'ABCDE-FGHIJ')).toBe(true);
  });
});
