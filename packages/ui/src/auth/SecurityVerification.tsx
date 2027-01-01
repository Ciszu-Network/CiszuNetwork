'use client';

/**
 * SecurityVerification — verificación de seguridad escalonada por importancia.
 *
 * Muestra al usuario los factores configurados que corresponden al nivel de
 * importancia de la acción (correo/totp/sms/passkey/recuperación), respetando
 * el rango de niveles por importancia y los límites de reenvío.
 *
 * `useSecurityGate` expone `verify(importance)` (Promise<boolean>) y el modal
 * listo para renderizar. Se usa en la configuración de cuenta común a las 4 webs.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AccountSettingsSupabase } from './AccountSettingsPanel';
import { Icon } from '../Icon';
import { describeWebAuthnError, detectWebAuthnCapabilities } from './webauthnSupport';
import {
  SECURITY_FACTOR_META,
  SECURITY_IMPORTANCE_META,
  allowedSecurityFactors,
  clampSecurityImportance,
  describeSecurityWait,
  filterSecurityCodeInput,
  isValidSecurityCode,
  normalizeSecurityCode,
  securityCodeFormatError,
  type SecurityFactor,
  type SecurityImportance,
} from './securityLevels';

const inputCls =
  'w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition focus:border-neon-blue';
const primaryBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-2 font-header text-[10px] font-black uppercase tracking-widest text-white transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-50';
const ghostBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-xl border border-border px-3 py-2 font-header text-[9px] font-black uppercase tracking-widest text-muted transition hover:text-ink disabled:opacity-50';

interface OtpState {
  active: boolean;
  resendsRemaining: number | null;
  waitUntil: number;
}

const EMPTY_OTP: OtpState = { active: false, resendsRemaining: null, waitUntil: 0 };
const OTP_COOLDOWN_MS = 60_000;
const SMS_MAX_RESENDS = 3;

export interface SecurityVerificationModalProps {
  importance: SecurityImportance;
  available: SecurityFactor[];
  recoveryRemaining?: number;
  supabase: AccountSettingsSupabase;
  siteName?: string;
  apiBase?: string;
  onVerified: () => void;
  onCancel: () => void;
}

export function SecurityVerificationModal({
  importance,
  available,
  recoveryRemaining,
  supabase,
  siteName = 'CISZU ID',
  apiBase = '/api/auth/2fa',
  onVerified,
  onCancel,
}: SecurityVerificationModalProps) {
  const allowed = useMemo(() => allowedSecurityFactors(available, importance), [available, importance]);
  const [method, setMethod] = useState<SecurityFactor>(() => allowed[0] ?? 'email');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [hint, setHint] = useState('');
  const [error, setError] = useState('');
  const [emailOtp, setEmailOtp] = useState<OtpState>(EMPTY_OTP);
  const [smsOtp, setSmsOtp] = useState<OtpState>(EMPTY_OTP);
  const [smsChallengeId, setSmsChallengeId] = useState('');
  const [clock, setClock] = useState(() => Date.now());
  const authBase = apiBase.replace(/\/2fa$/, '');

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (allowed.length > 0 && !allowed.includes(method)) {
      setMethod(allowed[0]);
      setCode('');
      setHint('');
      setError('');
    }
  }, [allowed, method]);

  const headers = useCallback(
    async (json = false): Promise<Record<string, string>> => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error('Sesión no disponible. Vuelve a iniciar sesión.');
      return {
        ...(json ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${token}`,
      };
    },
    [supabase],
  );

  const loadEmailStatus = useCallback(async () => {
    try {
      const h = await headers();
      const res = await fetch(`${authBase}/2fa/status`, { headers: h });
      const payload = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        active?: boolean;
        state?: string;
        resendWaitMs?: number;
        resendsRemaining?: number;
      };
      if (!res.ok || payload.success === false) return;
      const active = payload.active === true && payload.state === 'valid';
      const waitMs = Math.max(0, Number(payload.resendWaitMs ?? 0) || 0);
      setEmailOtp({
        active,
        resendsRemaining:
          typeof payload.resendsRemaining === 'number' ? payload.resendsRemaining : active ? 3 : null,
        waitUntil: active && waitMs > 0 ? Date.now() + waitMs : 0,
      });
    } catch {
      /* se sincroniza al enviar */
    }
  }, [authBase, headers]);

  const selectMethod = (next: SecurityFactor) => {
    if (sending) return;
    setMethod(next);
    setCode('');
    setHint('');
    setError('');
    setSmsOtp(EMPTY_OTP);
    setSmsChallengeId('');
  };

  useEffect(() => {
    if (method === 'email') void loadEmailStatus();
  }, [method, loadEmailStatus]);

  const sendCode = async () => {
    if (sending || (method !== 'email' && method !== 'sms')) return;
    setSending(true);
    setError('');
    setHint('');
    try {
      const h = await headers(true);
      if (method === 'email') {
        const isResend = emailOtp.active;
        const res = await fetch(`${authBase}/2fa/${isResend ? 'resend' : 'generate'}`, { method: 'POST', headers: h });
        const payload = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          error?: string;
          message?: string;
          state?: string;
          waitMs?: number;
          suspendedForMs?: number;
          resendsRemaining?: number;
        };
        if (!res.ok || payload.success === false) {
          const waitMs = Number(payload.waitMs ?? 0) || Number(payload.suspendedForMs ?? 0) || 0;
          if (waitMs > 0) {
            setEmailOtp((prev) => ({
              ...prev,
              active: isResend || payload.state === 'cooldown' ? true : prev.active,
              resendsRemaining:
                typeof payload.resendsRemaining === 'number' ? payload.resendsRemaining : prev.resendsRemaining,
              waitUntil: Date.now() + waitMs,
            }));
          }
          throw new Error(
            payload.message ||
              payload.error ||
              (isResend ? 'No se pudo reenviar el código al correo.' : 'No se pudo enviar el código al correo.'),
          );
        }
        setEmailOtp({
          active: true,
          resendsRemaining: typeof payload.resendsRemaining === 'number' ? payload.resendsRemaining : null,
          waitUntil: Date.now() + OTP_COOLDOWN_MS,
        });
        setHint(
          isResend
            ? `Código reenviado a tu correo (${siteName}). Revisa tu bandeja de entrada.`
            : `Código enviado a tu correo (${siteName}). Formato C-123 434.`,
        );
      } else {
        const isResend = smsOtp.active;
        const res = await fetch(`${authBase}/mfa/sms/challenge`, { method: 'POST', headers: h });
        const payload = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          error?: string;
          challengeId?: string;
          phoneHint?: string;
        };
        if (!res.ok || payload.success === false || !payload.challengeId) {
          throw new Error(payload.error || 'No se pudo enviar el SMS.');
        }
        setSmsChallengeId(payload.challengeId);
        const remaining = isResend ? Math.max(0, (smsOtp.resendsRemaining ?? SMS_MAX_RESENDS) - 1) : SMS_MAX_RESENDS;
        setSmsOtp({ active: true, resendsRemaining: remaining, waitUntil: Date.now() + OTP_COOLDOWN_MS });
        setHint(isResend ? `Código SMS reenviado a ${payload.phoneHint || 'tu teléfono'}.` : `Código enviado a ${payload.phoneHint || 'tu teléfono'}.`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo enviar el código.');
    } finally {
      setSending(false);
    }
  };

  const verifyPasswordlessFactor = async () => {
    setBusy(true);
    setError('');
    setHint('');
    try {
      const caps = await detectWebAuthnCapabilities();
      if (!caps.supported) throw new Error(caps.message || 'Este navegador no soporta passkeys/WebAuthn.');
      const h = await headers(true);
      const optRes = await fetch(`${authBase}/mfa/webauthn/assert/options`, {
        method: 'POST',
        headers: h,
        body: JSON.stringify({ platform_authenticator_available: caps.platformAuthenticatorAvailable }),
      });
      const optPayload = (await optRes.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        challengeId?: string;
        options?: unknown;
      };
      if (!optRes.ok || optPayload.success === false || !optPayload.challengeId) {
        throw new Error(optPayload.error || 'No se pudo iniciar la verificación con passkey.');
      }
      const { startAuthentication } = await import('@simplewebauthn/browser');
      let response: unknown;
      try {
        response = await startAuthentication({ optionsJSON: optPayload.options as never });
      } catch (cause) {
        throw new Error(describeWebAuthnError(cause, caps));
      }
      const doneRes = await fetch(`${authBase}/mfa/webauthn/assert/verify`, {
        method: 'POST',
        headers: h,
        body: JSON.stringify({ challengeId: optPayload.challengeId, response }),
      });
      const done = (await doneRes.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (!doneRes.ok || done.success !== true) throw new Error(done.error || 'La passkey no se pudo verificar.');
      onVerified();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo verificar la passkey.');
    } finally {
      setBusy(false);
    }
  };

  const submitCode = async () => {
    setError('');
    if (!isValidSecurityCode(method, code)) {
      setError(securityCodeFormatError(method));
      return;
    }
    if (method === 'sms' && !smsChallengeId) {
      setError('Solicita primero el código SMS.');
      return;
    }
    setBusy(true);
    try {
      const h = await headers(true);
      let path = '';
      let body: Record<string, unknown> = {};
      if (method === 'email') {
        path = `${authBase}/2fa/verify`;
        body = { code: normalizeSecurityCode('email', code) };
      } else if (method === 'totp') {
        path = `${authBase}/mfa/totp/verify`;
        body = { code: normalizeSecurityCode('totp', code) };
      } else if (method === 'sms') {
        path = `${authBase}/mfa/sms/verify`;
        body = { challengeId: smsChallengeId, code: normalizeSecurityCode('sms', code) };
      } else if (method === 'recovery') {
        path = `${authBase}/mfa/recovery/verify`;
        body = { code: normalizeSecurityCode('recovery', code) };
      }
      const res = await fetch(path, { method: 'POST', headers: h, body: JSON.stringify(body) });
      const payload = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (!res.ok || payload.success !== true) throw new Error(payload.error || 'Código incorrecto o caducado.');
      onVerified();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo verificar el código.');
    } finally {
      setBusy(false);
    }
  };

  const importanceMeta = SECURITY_IMPORTANCE_META[importance];
  const now = clock;
  const emailWaitMs = Math.max(0, emailOtp.waitUntil - now);
  const smsWaitMs = Math.max(0, smsOtp.waitUntil - now);
  const emailNoResends = emailOtp.active && emailOtp.resendsRemaining === 0;
  const smsNoResends = smsOtp.active && smsOtp.resendsRemaining === 0;
  const sendDisabled = sending || (method === 'email' ? emailWaitMs > 0 || emailNoResends : smsWaitMs > 0 || smsNoResends);
  const sendLabel = sending
    ? 'Enviando…'
    : method === 'email'
      ? !emailOtp.active
        ? 'Enviar código al correo'
        : emailWaitMs > 0
          ? `Reenviar en ${describeSecurityWait(emailWaitMs)}`
          : emailNoResends
            ? 'Sin reenvíos disponibles'
            : 'Reenviar código al correo'
      : !smsOtp.active
        ? 'Enviar código SMS'
        : smsWaitMs > 0
          ? `Reenviar en ${describeSecurityWait(smsWaitMs)}`
          : smsNoResends
            ? 'Sin reenvíos disponibles'
            : 'Reenviar código SMS';
  const activeOtp = method === 'email' ? emailOtp : smsOtp;
  const sendIcon = method === 'email' ? (emailOtp.active ? 'refresh' : 'mail') : smsOtp.active ? 'refresh' : 'smartphone';

  return (
    <div
      className="fixed inset-0 z-[320] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Verificación de seguridad"
      onClick={onCancel}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.25em] text-brand-300">
              <Icon name="security" size={12} /> Seguridad · {siteName}
            </p>
            <h3 className="mt-1 flex items-center gap-2 font-header text-lg font-black uppercase tracking-widest text-ink">
              <Icon name="shield" size={18} className="text-neon-blue" /> Verificación requerida
            </h3>
          </div>
          <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${importanceMeta.tone}`}>
            {importanceMeta.short} · {importanceMeta.label}
          </span>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">{importanceMeta.description}</p>

        {allowed.length === 0 ? (
          <p className="mt-4 rounded-xl border border-border bg-surface/50 p-3 text-xs text-muted">
            No tienes factores de seguridad configurados para este nivel.
          </p>
        ) : (
          <>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {allowed.map((factor) => {
                const meta = SECURITY_FACTOR_META[factor];
                const active = method === factor;
                return (
                  <button
                    key={factor}
                    type="button"
                    disabled={sending || busy}
                    onClick={() => selectMethod(factor)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest transition disabled:opacity-50 ${
                      active
                        ? 'border-neon-blue/60 bg-neon-blue/15 text-ink'
                        : 'border-border text-muted hover:text-ink'
                    }`}
                  >
                    <Icon name={meta.icon} size={12} />
                    {meta.short}
                    <span className="rounded-full border border-border/70 bg-black/20 px-1.5 py-0.5 text-[7px] font-black text-muted">
                      N{meta.tier}
                    </span>
                  </button>
                );
              })}
            </div>

            {method !== 'webauthn' && (
              <div className="mt-3">
                {(method === 'email' || method === 'sms') && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" className={ghostBtn} disabled={sendDisabled} onClick={() => void sendCode()}>
                      <Icon name={sendIcon} size={13} /> {sendLabel}
                    </button>
                    {activeOtp.active && activeOtp.resendsRemaining !== null && (
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-widest text-muted">
                        <Icon name="timer" size={11} /> Reenvíos: {activeOtp.resendsRemaining}
                      </span>
                    )}
                  </div>
                )}
                <input
                  className={`${inputCls} mt-2 text-center ${
                    method === 'email' ? 'tracking-[0.18em]' : method === 'recovery' ? 'tracking-[0.2em]' : 'tracking-[0.3em]'
                  }`}
                  value={code}
                  onChange={(event) => setCode(filterSecurityCodeInput(method, event.target.value))}
                  maxLength={method === 'email' ? 12 : method === 'recovery' ? 11 : 6}
                  placeholder={method === 'email' ? 'C-132 722' : method === 'recovery' ? 'XXXXX-XXXXX' : '000000'}
                  inputMode={method === 'email' || method === 'recovery' ? 'text' : 'numeric'}
                  autoComplete="one-time-code"
                  autoCapitalize="characters"
                  spellCheck={false}
                  aria-label="Código de verificación"
                />
                <p className="mt-1 flex items-start gap-1.5 text-[9px] text-muted">
                  <Icon name="info" size={11} className="mt-0.5 shrink-0" />
                  <span>
                    {method === 'email' && 'Escribe el código con o sin prefijo C- (ej. C-132 722 o 132722).'}
                    {method === 'totp' && 'Código actual de tu app autenticadora.'}
                    {method === 'sms' && 'Solicita el SMS y escribe el código recibido.'}
                    {method === 'recovery' &&
                      `Código de recuperación de un solo uso${typeof recoveryRemaining === 'number' ? ` · quedan ${recoveryRemaining}` : ''}.`}
                  </span>
                </p>
              </div>
            )}
            {method === 'webauthn' && (
              <p className="mt-3 flex items-start gap-2 rounded-xl border border-border/70 bg-surface/50 p-3 text-[10px] leading-relaxed text-muted">
                <Icon name="security" size={14} className="mt-0.5 shrink-0 text-neon-blue" />
                <span>Usa tu passkey o llave de seguridad (WebAuthn) para confirmar esta acción. El reto caduca a los 5 minutos.</span>
              </p>
            )}
            {hint && (
              <p className="mt-2 flex items-start gap-1.5 text-[10px] font-bold text-emerald-300">
                <Icon name="check" size={12} className="mt-0.5 shrink-0" />
                <span>{hint}</span>
              </p>
            )}
            {error && (
              <p className="mt-2 flex items-start gap-1.5 text-[10px] font-bold text-rose-300">
                <Icon name="error" size={12} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </p>
            )}
          </>
        )}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button type="button" className={ghostBtn} onClick={onCancel} disabled={busy || sending}>
            <Icon name="close" size={12} /> Cancelar
          </button>
          {allowed.length > 0 && (
            <button
              type="button"
              className={primaryBtn}
              disabled={busy || sending || (method !== 'webauthn' && !code.trim())}
              onClick={() => void (method === 'webauthn' ? verifyPasswordlessFactor() : submitCode())}
            >
              <Icon
                name={method === 'webauthn' ? 'security' : busy ? 'refresh' : 'verified'}
                size={13}
                className={busy ? 'animate-spin' : ''}
              />
              {method === 'webauthn' ? 'Verificar con passkey' : busy ? 'Verificando…' : 'Verificar y continuar'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

interface PendingVerification {
  importance: SecurityImportance;
  available: SecurityFactor[];
  recoveryRemaining: number;
  resolve: (ok: boolean) => void;
}

interface UseSecurityGateOptions {
  supabase: AccountSettingsSupabase;
  siteName?: string;
  apiBase?: string;
}

/**
 * Hook para pedir verificación antes de ejecutar una acción sensible.
 * Devuelve `verify(importance)` (resuelve true si se verificó o si no hay
 * factores configurados) y `modal` (renderizar en el árbol del componente).
 */
export function useSecurityGate({ supabase, siteName, apiBase = '/api/auth/2fa' }: UseSecurityGateOptions) {
  const [pending, setPending] = useState<PendingVerification | null>(null);
  const pendingRef = useRef<PendingVerification | null>(null);
  pendingRef.current = pending;
  const authBase = apiBase.replace(/\/2fa$/, '');

  const verify = useCallback(
    async (importance: number): Promise<boolean> => {
      const level = clampSecurityImportance(importance);
      if (level === 0) return true;
      const available: SecurityFactor[] = [];
      let recoveryRemaining = 0;
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return true;
        const res = await fetch(`${authBase}/mfa/status`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return true;
        const payload = (await res.json().catch(() => ({}))) as {
          available?: unknown;
          factors?: unknown;
          recoveryRemaining?: unknown;
        };
        const raw = Array.isArray(payload.available) ? payload.available.map(String) : [];
        for (const factor of ['email', 'totp', 'sms', 'webauthn'] as const) {
          if (raw.includes(factor)) available.push(factor);
        }
        const hasFactors = raw.length > 0 || (Array.isArray(payload.factors) && payload.factors.length > 0);
        recoveryRemaining = Number(payload.recoveryRemaining ?? 0) || 0;
        if (hasFactors && recoveryRemaining > 0) available.push('recovery');
      } catch {
        return true;
      }
      if (available.length === 0) return true;
      const allowed = allowedSecurityFactors(available, level);
      if (allowed.length === 0) return true;
      const previous = pendingRef.current;
      if (previous) previous.resolve(false);
      return await new Promise<boolean>((resolve) => {
        const entry: PendingVerification = { importance: level, available: allowed, recoveryRemaining, resolve };
        pendingRef.current = entry;
        setPending(entry);
      });
    },
    [apiBase, authBase, supabase],
  );

  const modal = pending ? (
    <SecurityVerificationModal
      importance={pending.importance}
      available={pending.available}
      recoveryRemaining={pending.recoveryRemaining}
      supabase={supabase}
      siteName={siteName}
      apiBase={apiBase}
      onVerified={() => {
        const current = pendingRef.current;
        pendingRef.current = null;
        setPending(null);
        current?.resolve(true);
      }}
      onCancel={() => {
        const current = pendingRef.current;
        pendingRef.current = null;
        setPending(null);
        current?.resolve(false);
      }}
    />
  ) : null;

  return { verify, modal };
}
