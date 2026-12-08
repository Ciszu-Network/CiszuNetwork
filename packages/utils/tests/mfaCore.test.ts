import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SITE_POLICY,
  factorLabel,
  formatRecoveryCode,
  isEmail,
  isFactorEnabled,
  isPhoneLike,
  isValidRecoveryCodeShape,
  normalizeIdentifier,
  normalizePhoneDigits,
  normalizeRecoveryCode,
  orderFactors,
  requiresSecondFactor,
  type SiteAuthPolicy,
} from '../src/mfaCore';

const policy = (overrides: Partial<SiteAuthPolicy> = {}): SiteAuthPolicy => ({
  site: 'muzicmania',
  ...DEFAULT_SITE_POLICY,
  ...overrides,
});

describe('identificadores', () => {
  it('reconoce emails válidos y rechaza inválidos', () => {
    expect(isEmail('ciszuko@example.com')).toBe(true);
    expect(isEmail('@ciszuko')).toBe(false);
    expect(isEmail('ciszuko@localhost')).toBe(false);
  });

  it('reconoce teléfonos con formato internacional', () => {
    expect(isPhoneLike('+58 412-000-0000')).toBe(true);
    expect(isPhoneLike('04120000000')).toBe(true);
    expect(isPhoneLike('hola')).toBe(false);
    expect(isPhoneLike('+1 23')).toBe(false);
  });

  it('normaliza @Usuario a usuario', () => {
    expect(normalizeIdentifier('  @Ciszuko ')).toBe('ciszuko');
    expect(normalizePhoneDigits('+58 (412) 000-0000')).toBe('584120000000');
  });
});

describe('códigos de recuperación', () => {
  it('formatea XXXXX-XXXXX y normaliza sin guiones', () => {
    expect(formatRecoveryCode('ABCDE12345')).toBe('ABCDE-12345');
    expect(normalizeRecoveryCode('abcde-12345')).toBe('ABCDE12345');
    expect(isValidRecoveryCodeShape('ABCDE-12345')).toBe(true);
    expect(isValidRecoveryCodeShape('ABCDE')).toBe(false);
  });
});

describe('política por sitio', () => {
  it('ordena solo los factores habilitados y disponibles', () => {
    const p = policy({ factorsEnabled: { email: true, totp: true, webauthn: true, sms: false } });
    expect(orderFactors(p, ['sms', 'email', 'totp'])).toEqual(['totp', 'email']);
  });

  it('respeta la prioridad configurada', () => {
    const p = policy({ priority: ['email', 'webauthn', 'totp', 'sms'] });
    expect(orderFactors(p, ['totp', 'email', 'webauthn'])).toEqual(['email', 'webauthn', 'totp']);
  });

  it('nunca pide capa 2 sin factores configurados', () => {
    expect(requiresSecondFactor(policy({ requiredLevel: 2 }), [])).toBe(false);
    expect(requiresSecondFactor(policy(), ['totp'])).toBe(true);
  });

  it('comprueba si un factor está habilitado', () => {
    expect(isFactorEnabled(policy(), 'email')).toBe(true);
    expect(isFactorEnabled(policy({ factorsEnabled: { ...DEFAULT_SITE_POLICY.factorsEnabled, sms: false } }), 'sms')).toBe(false);
  });

  it('etiqueta passkey y llave USB de forma distinta', () => {
    expect(factorLabel('webauthn')).toContain('Passkey');
    expect(factorLabel('webauthn', 'security-key')).toContain('USB');
    expect(factorLabel('totp')).toContain('TOTP');
  });
});
