'use client';

/**
 * MfaGate — selector de la capa 2 cuando la cuenta tiene más de un método.
 *
 * El OTP por email sigue viviendo en `TwoFactorGate` (y en `/api/auth/2fa/*`);
 * este componente cubre TOTP, passkey/llave USB, SMS y códigos de
 * recuperación. Si el único método es email, delega con `onUseEmail`.
 *
 * Nunca muestra un método que el servidor no haya confirmado como activo.
 */

import { useCallback, useEffect, useState } from 'react';
import { factorLabel, type MfaFactorType } from '@ciszunetwork/utils/mfa-core';
import { describeWebAuthnError, detectWebAuthnCapabilities, type WebAuthnCapabilities } from './webauthnSupport';

export interface MfaGateProps {
  accessToken?: string;
  ticket?: string;
  siteName?: string;
  available: MfaFactorType[];
  email?: string;
  apiBase?: string;
  /** Método ya elegido por el usuario (evita mostrar el selector dos veces). */
  initialMethod?: MfaFactorType | 'recovery' | null;
  onVerified: () => void;
  onUseEmail: () => void;
  onCancel?: () => void;
}

const methodIcon: Record<MfaFactorType, string> = {
  webauthn: '🔐',
  totp: '📱',
  email: '✉️',
  sms: '💬',
};

export default function MfaGate({
  accessToken = '',
  ticket,
  siteName = 'CISZU ID',
  available,
  email,
  apiBase = '/api/auth/mfa',
  initialMethod = null,
  onVerified,
  onUseEmail,
  onCancel,
}: MfaGateProps) {
  const [method, setMethod] = useState<MfaFactorType | 'recovery' | null>(initialMethod);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sms, setSms] = useState<{ challengeId: string; hint: string } | null>(null);
  const [webAuthnCaps, setWebAuthnCaps] = useState<WebAuthnCapabilities | null>(null);
  const authHeaders: Record<string, string> = ticket
    ? { 'x-auth-ticket': ticket }
    : { Authorization: `Bearer ${accessToken}` };

  const call = useCallback(
    async (path: string, body?: Record<string, unknown>) => {
      const res = await fetch(`${apiBase}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      return (await res.json().catch(() => ({}))) as Record<string, unknown>;
    },
    [accessToken, apiBase],
  );

  useEffect(() => {
    if (available.length === 1 && available[0] === 'email') onUseEmail();
  }, [available, onUseEmail]);

  useEffect(() => {
    let cancelled = false;
    void detectWebAuthnCapabilities().then((caps) => {
      if (!cancelled) setWebAuthnCaps(caps);
    });
    return () => { cancelled = true; };
  }, []);

  const startSms = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await call('/sms/challenge');
      if (!data.success) throw new Error(String(data.error || 'No se pudo enviar el SMS.'));
      setSms({ challengeId: String(data.challengeId), hint: String(data.phoneHint || '') });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo enviar el SMS.');
    } finally {
      setBusy(false);
    }
  }, [call]);

  const choose = (next: MfaFactorType | 'recovery') => {
    setError(null);
    setCode('');
    setMethod(next);
    if (next === 'email') {
      onUseEmail();
      return;
    }
    if (next === 'sms') void startSms();
    if (next === 'webauthn') void usePasskey();
  };

  const verifyCode = async (path: string, payload: Record<string, unknown> = {}) => {
    setBusy(true);
    setError(null);
    try {
      const data = await call(path, { code, ...payload });
      if (!data.success) throw new Error(String(data.error || 'Código incorrecto.'));
      onVerified();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo verificar.');
    } finally {
      setBusy(false);
    }
  };

  const usePasskey = async () => {
    setBusy(true);
    setError(null);
    const caps = await detectWebAuthnCapabilities();
    setWebAuthnCaps(caps);
    try {
      if (!caps.supported) throw new Error(caps.message || 'Este navegador no soporta passkeys/WebAuthn.');
      const start = await call('/webauthn/assert/options', {
        platform_available: caps.platformAuthenticatorAvailable,
      });
      if (!start.success) throw new Error(String(start.error || 'No se pudo iniciar la passkey.'));
      const { startAuthentication } = await import('@simplewebauthn/browser');
      let response: unknown;
      try {
        response = await startAuthentication({ optionsJSON: start.options as never });
      } catch (cause) {
        throw new Error(describeWebAuthnError(cause, caps));
      }
      const done = await call('/webauthn/assert/verify', {
        challengeId: start.challengeId,
        response,
      });
      if (!done.success) throw new Error(String(done.error || 'La passkey no se pudo verificar.'));
      onVerified();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo usar la passkey.');
    } finally {
      setBusy(false);
    }
  };

  // El usuario ya eligió un método en el selector del gate: arrancarlo directo.
  useEffect(() => {
    if (initialMethod === 'sms') void startSms();
    if (initialMethod === 'webauthn') void usePasskey();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMethod]);

  return (
    <div className="space-y-4" data-testid="mfa-gate">
      <div className="text-center">
        <p className="font-header text-sm font-black uppercase tracking-widest text-white">
          Verificación en dos pasos
        </p>
        <p className="mt-1 text-[11px] text-gray-400">
          {email ? `Cuenta ${email}. ` : ''}Elige cómo confirmar que eres tú en {siteName}.
        </p>
      </div>

      {!method && (
        <div className="space-y-2">
          {available.map((type) => {
            const unsupported = type === 'webauthn' && webAuthnCaps !== null && !webAuthnCaps.supported;
            return (
              <button
                key={type}
                type="button"
                disabled={unsupported}
                title={unsupported ? (webAuthnCaps?.message || 'Este navegador no soporta passkeys/WebAuthn.') : undefined}
                onClick={() => choose(type)}
                className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:border-neon-blue/60 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="text-lg">{methodIcon[type]}</span>
                <span className="text-xs font-bold text-white">
                  {factorLabel(type)}
                  {unsupported ? ' (no disponible en este navegador)' : ''}
                </span>
              </button>
            );
          })}
          {webAuthnCaps && !webAuthnCaps.supported && available.includes('webauthn') && (
            <p className="rounded-xl border border-amber-400/30 bg-amber-400/5 px-3 py-2 text-[10px] font-bold text-amber-200">
              {webAuthnCaps.message || 'Este navegador no soporta passkeys/WebAuthn.'}
            </p>
          )}
          {webAuthnCaps?.supported && !webAuthnCaps.platformAuthenticatorAvailable && available.includes('webauthn') && (
            <p className="rounded-xl border border-sky-400/25 bg-sky-400/5 px-3 py-2 text-[10px] text-sky-200">
              Sin autenticador de plataforma en este dispositivo: se intentará con passkey de teléfono/QR o llave USB. Si tu passkey está en Windows Hello, no se transfiere a Linux; usa otro método o regístrala aquí.
            </p>
          )}
          <button
            type="button"
            onClick={() => choose('recovery')}
            className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:border-neon-blue/60"
          >
            <span className="text-lg">🧩</span>
            <span className="text-xs font-bold text-white">Código de recuperación</span>
          </button>
          <p className="pt-1 text-center text-[10px] font-bold uppercase tracking-widest text-gray-500">
            ¿Perdiste un método? Usa el correo o{' '}
            <a href="/support" className="text-neon-blue hover:underline">
              contacta soporte
            </a>
          </p>
        </div>
      )}

      {method && method !== 'email' && method !== 'webauthn' && (
        <div className="space-y-3">
          {method === 'sms' && (
            <p className="text-[11px] text-gray-400">
              {sms ? `Código enviado a ${sms.hint}.` : 'Enviando el código…'}
            </p>
          )}
          <input
            className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-center text-sm tracking-[0.4em] text-white outline-none focus:border-neon-blue"
            inputMode="numeric"
            maxLength={method === 'recovery' ? 11 : 6}
            placeholder={method === 'recovery' ? 'XXXXX-XXXXX' : '000000'}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <button
            type="button"
            disabled={busy || code.replace(/\D/g, '').length < (method === 'recovery' ? 10 : 6)}
            onClick={() =>
              verifyCode(
                method === 'totp'
                  ? '/totp/verify'
                  : method === 'sms'
                    ? '/sms/verify'
                    : '/recovery/verify',
                method === 'sms' ? { challengeId: sms?.challengeId } : {},
              )
            }
            className="w-full rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-white disabled:opacity-50"
          >
            {busy ? 'Verificando…' : 'Verificar'}
          </button>
          <button
            type="button"
            className="w-full text-[10px] font-bold uppercase tracking-widest text-gray-500 hover:text-gray-300"
            onClick={() => {
              setMethod(null);
              setCode('');
              setSms(null);
            }}
          >
            Elegir otro método
          </button>
        </div>
      )}

      {method === 'webauthn' && (
        <div className="space-y-3">
          <p className="text-[11px] text-gray-400">
            {busy
              ? 'Esperando a tu passkey…'
              : webAuthnCaps && !webAuthnCaps.platformAuthenticatorAvailable
                ? 'Confirma con el teléfono/QR o una llave USB (este dispositivo no tiene autenticador de plataforma).'
                : 'Confirma con huella, Face ID, teléfono/QR o tu llave USB.'}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void usePasskey()}
            className="w-full rounded-xl border border-white/10 px-4 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-white disabled:opacity-50"
          >
            Reintentar
          </button>
          <button
            type="button"
            className="w-full text-[10px] font-bold uppercase tracking-widest text-gray-500 hover:text-gray-300"
            onClick={() => setMethod(null)}
          >
            Elegir otro método
          </button>
        </div>
      )}

      {error && <p className="text-[11px] font-bold text-red-400">{error}</p>}

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="w-full text-[10px] font-bold uppercase tracking-widest text-gray-500 hover:text-gray-300"
        >
          Cancelar
        </button>
      )}
    </div>
  );
}
