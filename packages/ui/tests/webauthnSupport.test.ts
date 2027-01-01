import { afterEach, describe, expect, it, vi } from 'vitest';
import { describeWebAuthnError, detectWebAuthnCapabilities } from '../src/auth/webauthnSupport';

describe('webauthnSupport · detección por dispositivo', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sin navegador devuelve no soportado', async () => {
    const caps = await detectWebAuthnCapabilities();
    expect(caps.supported).toBe(false);
  });

  it('detecta plataforma disponible y recomienda platform', async () => {
    vi.stubGlobal('window', { isSecureContext: true, PublicKeyCredential: { isUserVerifyingPlatformAuthenticatorAvailable: async () => true } });
    vi.stubGlobal('navigator', { credentials: { create: () => undefined, get: () => undefined } });
    const caps = await detectWebAuthnCapabilities();
    expect(caps.supported).toBe(true);
    expect(caps.platformAuthenticatorAvailable).toBe(true);
    expect(caps.attachment).toBe('platform');
  });

  it('sin autenticador de plataforma (Linux/Opera GX) recomienda cross-platform', async () => {
    vi.stubGlobal('window', { isSecureContext: true, PublicKeyCredential: { isUserVerifyingPlatformAuthenticatorAvailable: async () => false } });
    vi.stubGlobal('navigator', { credentials: { create: () => undefined, get: () => undefined } });
    const caps = await detectWebAuthnCapabilities();
    expect(caps.supported).toBe(true);
    expect(caps.platformAuthenticatorAvailable).toBe(false);
    expect(caps.attachment).toBe('cross-platform');
    expect(caps.reason).toBe('no_platform_authenticator');
  });

  it('traduce NotAllowedError con contexto de Linux', () => {
    const error = new Error('not allowed');
    error.name = 'NotAllowedError';
    const msg = describeWebAuthnError(error, {
      supported: true,
      secureContext: true,
      platformAuthenticatorAvailable: false,
      attachment: 'cross-platform',
    });
    expect(msg).toContain('Windows Hello');
    expect(msg).toContain('Linux');
  });
});
