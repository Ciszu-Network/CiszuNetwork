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
    try {
      const start = await call('/webauthn/assert/options');
      if (!start.success) throw new Error(String(start.error || 'No se pudo iniciar la passkey.'));
      const { startAuthentication } = await import('@simplewebauthn/browser');
      const response = await startAuthentication({ optionsJSON: start.options as never });
      const done = await call('/webauthn/assert/verify', {
        challengeId: start.challengeId,
        response,
      });
      if (!done.success) throw new Error(String(done.error || 'La passkey no se pudo verificar.'));
      onVerified();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.name === 'NotAllowedError'
            ? 'Cancelaste la passkey o el dispositivo no la reconoció.'
            : e.message
          : 'No se pudo usar la passkey.',
      );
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
          {available.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => choose(type)}
              className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:border-neon-blue/60"
            >
              <span className="text-lg">{methodIcon[type]}</span>
              <span className="text-xs font-bold text-white">{factorLabel(type)}</span>
            </button>
          ))}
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
            {busy ? 'Esperando a tu passkey…' : 'Confirma con huella, Face ID o tu llave USB.'}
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
