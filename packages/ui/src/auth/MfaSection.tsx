'use client';

/**
 * MfaSection — configuración de la capa 2 del CISZU ID.
 *
 * Se muestra dentro de `AccountSettingsPanel` (Configuración → Seguridad) en
 * las cuatro webs. Todo el estado real vive en el servidor; este componente
 * solo pinta lo que la API confirma y nunca finge que un factor está activo.
 *
 * Factores soportados:
 *   - OTP por correo (código C-XXX XXX, con reenvío limitado y enfriamiento).
 *   - App autenticadora (TOTP, QR + secreto).
 *   - Passkey (huella/Face ID) y llave USB de seguridad (WebAuthn).
 *   - SMS (cuando el proveedor está configurado).
 *   - Códigos de recuperación de un solo uso.
 */

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { AccountSettingsSupabase } from './AccountSettingsPanel';
import { SmartSaveConfirmModal } from '../smartSave/SmartSave';
import { Icon } from '../Icon';
import { describeWebAuthnError, detectWebAuthnCapabilities, type WebAuthnCapabilities } from './webauthnSupport';

interface Factor {
  id: string;
  type: 'email' | 'totp' | 'webauthn' | 'sms';
  kind: string;
  label: string;
  createdAt?: string | null;
  lastUsedAt?: string | null;
}

interface StatusPayload {
  success?: boolean;
  factors?: Factor[];
  recoveryRemaining?: number;
  smsConfigured?: boolean;
  error?: string;
}

interface TotpDraft {
  factorId: string;
  secret: string;
  otpauthUrl: string;
  qrSvg: string;
  code: string;
}

interface SmsDraft {
  challengeId: string;
  phone: string;
  code: string;
}

interface EmailOtpStatus {
  active?: boolean;
  state?: string;
  message?: string;
  expiresAt?: number;
  expiresInMs?: number;
  attemptsRemaining?: number;
  resendsRemaining?: number;
  resendAllowed?: boolean;
  resendWaitMs?: number;
  suspendedUntil?: number | null;
  cooldownMs?: number;
  emailEnabled?: boolean;
  enabled?: boolean;
}

export interface MfaSectionProps {
  supabase: AccountSettingsSupabase;
  siteName?: string;
  apiBase?: string;
  /** Base del 2FA por correo (p. ej. `/api/auth/2fa`). */
  emailOtpApiBase?: string;
  /** Notifica al panel padre cuando cambia el estado del OTP por correo. */
  onEmailOtpChange?: (enabled: boolean) => void;
  /** Verificación escalonada por importancia (compartida con la configuración de cuenta). */
  requestVerification?: (importance: number) => Promise<boolean>;
}

const box = 'rounded-2xl border border-border bg-card p-5';
const input =
  'w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition focus:border-neon-blue';
const primary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-white transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-50';
const ghost =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-muted transition hover:text-ink disabled:opacity-50';

function MethodIcon({ kind, size = 15, className = '' }: { kind: string; size?: number; className?: string }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true as const,
  };
  if (kind === 'email') {
    return (
      <svg {...common}>
        <rect x="3" y="5" width="18" height="14" rx="2.5" />
        <path d="m3.5 7 8.5 6 8.5-6" />
      </svg>
    );
  }
  if (kind === 'totp') {
    return (
      <svg {...common}>
        <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
        <path d="M10 18.5h4" />
        <circle cx="12" cy="10" r="2.5" />
        <path d="M12 10v-1.5" />
      </svg>
    );
  }
  if (kind === 'passkey') {
    return (
      <svg {...common}>
        <path d="M12 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4Z" />
        <path d="M6.5 20c.4-4 2.4-6.5 5.5-6.5s5.1 2.5 5.5 6.5" />
        <circle cx="15.5" cy="13.5" r="1" fill="currentColor" stroke="none" />
        <circle cx="18.5" cy="11.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (kind === 'security-key') {
    return (
      <svg {...common}>
        <circle cx="8" cy="12" r="4" />
        <path d="M12 12h9M17 12v3M20 12v2" />
      </svg>
    );
  }
  if (kind === 'sms') {
    return (
      <svg {...common}>
        <path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.6-4.8A8 8 0 1 1 21 12Z" />
        <path d="M8 10h8M8 13.5h5" />
      </svg>
    );
  }
  if (kind === 'recovery') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="12" cy="12" r="3.2" />
        <path d="m12 3.5 2.2 4.2M20.5 12l-4.2 2.2M12 20.5l-2.2-4.2M3.5 12l4.2-2.2" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M12 3 5 6v5c0 4.4 2.9 7.9 7 10 4.1-2.1 7-5.6 7-10V6l-7-3Z" />
      <path d="M12 9v4M12 16h.01" />
    </svg>
  );
}

function IconTile({ kind, tone, children }: { kind: string; tone: string; children?: ReactNode }) {
  return (
    <span
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${tone}`}
      data-mfa-icon={kind}
    >
      {children ?? <MethodIcon kind={kind} />}
    </span>
  );
}

function describeWait(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '00:00';
  const total = Math.ceil(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function MfaSection({
  supabase,
  siteName = 'CISZU ID',
  apiBase = '/api/auth/mfa',
  emailOtpApiBase = '/api/auth/2fa',
  onEmailOtpChange,
  requestVerification,
}: MfaSectionProps) {
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [totp, setTotp] = useState<TotpDraft | null>(null);
  const [sms, setSms] = useState<SmsDraft | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [password, setPassword] = useState('');
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [smsPhoneOpen, setSmsPhoneOpen] = useState(false);
  const [smsPhone, setSmsPhone] = useState('');

  // OTP por correo (2FA clásico por email): vive aquí como un método MFA más.
  const [emailEnabled, setEmailEnabled] = useState<boolean | null>(null);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailMsg, setEmailMsg] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailAskCode, setEmailAskCode] = useState(false);
  const [emailCode, setEmailCode] = useState('');
  const [emailConfirmDisable, setEmailConfirmDisable] = useState(false);
  const [emailStatus, setEmailStatus] = useState<EmailOtpStatus | null>(null);
  const [emailWaitUntil, setEmailWaitUntil] = useState(0);
  const [emailExpiresAt, setEmailExpiresAt] = useState(0);
  const [clock, setClock] = useState(() => Date.now());
  const [webAuthnCaps, setWebAuthnCaps] = useState<WebAuthnCapabilities | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void detectWebAuthnCapabilities().then((caps) => {
      if (!cancelled) setWebAuthnCaps(caps);
    });
    return () => { cancelled = true; };
  }, []);

  const getToken = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token;
  }, [supabase]);

  const call = useCallback(
    async (path: string, body?: Record<string, unknown>, method: 'GET' | 'POST' = 'POST') => {
      const token = await getToken();
      if (!token) throw new Error('Sesión no disponible. Vuelve a iniciar sesión.');
      const res = await fetch(`${apiBase}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      return (await res.json().catch(() => ({}))) as Record<string, unknown>;
    },
    [apiBase, getToken],
  );

  const callEmail = useCallback(
    async (path: string, body?: Record<string, unknown>, method: 'GET' | 'POST' = 'POST') => {
      const token = await getToken();
      if (!token) throw new Error('Sesión no disponible. Vuelve a iniciar sesión.');
      const res = await fetch(`${emailOtpApiBase}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      return (await res.json().catch(() => ({}))) as Record<string, unknown> & EmailOtpStatus;
    },
    [emailOtpApiBase, getToken],
  );

  const refresh = useCallback(async () => {
    try {
      const data = await call('/status', undefined, 'GET');
      setStatus(data as StatusPayload);
      if (data.success === false) setError(String(data.error || 'No se pudo leer el estado MFA.'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo leer el estado MFA.');
    } finally {
      setLoading(false);
    }
  }, [call]);

  const refreshEmail = useCallback(async () => {
    try {
      const data = await callEmail('/status', undefined, 'GET');
      setEmailStatus(data);
      const enabled = typeof data.emailEnabled === 'boolean'
        ? data.emailEnabled
        : typeof data.enabled === 'boolean'
          ? data.enabled
          : null;
      if (enabled !== null) setEmailEnabled(enabled);
      const wait = Number(data.resendWaitMs ?? 0);
      setEmailWaitUntil(wait > 0 ? Date.now() + wait : 0);
      const expires = Number(data.expiresAt ?? 0);
      if (Number.isFinite(expires) && expires > 0) setEmailExpiresAt(expires);
      else if (Number(data.expiresInMs ?? 0) > 0) setEmailExpiresAt(Date.now() + Number(data.expiresInMs));
      if (enabled === false && data.active) setEmailAskCode(true);
    } catch {
      /* el estado del OTP se reintenta al pedir código */
    }
  }, [callEmail]);

  useEffect(() => {
    void refresh();
    void refreshEmail();
  }, [refresh, refreshEmail]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error inesperado.');
    } finally {
      setBusy(false);
    }
  };

  const runEmail = async (fn: () => Promise<void>) => {
    setEmailBusy(true);
    setEmailError(null);
    setEmailMsg(null);
    try {
      await fn();
    } catch (e) {
      setEmailError(e instanceof Error ? e.message : 'Error inesperado.');
    } finally {
      setEmailBusy(false);
    }
  };

  const requestEmailOtp = async () => {
    if (requestVerification && !(await requestVerification(3))) return;
    return runEmail(async () => {
      const data = await callEmail('/generate', {});
      if (data.success === false) {
        throw new Error(String(data.error || 'No pudimos enviar el código por correo.'));
      }
      setEmailAskCode(true);
      setEmailCode('');
      setEmailMsg(`Enviamos un código C-XXX XXX a tu correo. Expira en 3 horas.`);
      await refreshEmail();
    });
  };

  const resendEmailOtp = () =>
    runEmail(async () => {
      const data = await callEmail('/resend', {});
      if (data.success === false) {
        await refreshEmail();
        throw new Error(String(data.error || 'No pudimos reenviar el código.'));
      }
      setEmailAskCode(true);
      setEmailMsg('Código reenviado a tu correo. El código anterior ya no es válido.');
      await refreshEmail();
    });

  const confirmEmailOtp = () =>
    runEmail(async () => {
      const data = await callEmail('/enable', { code: emailCode });
      if (data.success !== true) {
        throw new Error(String(data.error || 'El código no es correcto.'));
      }
      setEmailEnabled(true);
      setEmailAskCode(false);
      setEmailCode('');
      setEmailMsg('OTP por correo activado. Los próximos inicios de sesión pedirán el código.');
      onEmailOtpChange?.(true);
      await refreshEmail();
      await refresh();
    });

  const disableEmailOtp = async () => {
    if (requestVerification && !(await requestVerification(3))) return;
    return runEmail(async () => {
      const data = await callEmail('/disable', {});
      if (data.success !== true) {
        throw new Error(String(data.error || 'No pudimos desactivar el OTP por correo.'));
      }
      setEmailEnabled(false);
      setEmailAskCode(false);
      setEmailConfirmDisable(false);
      setEmailMsg('OTP por correo desactivado en esta web.');
      onEmailOtpChange?.(false);
      await refreshEmail();
      await refresh();
    });
  };

  const startTotp = async () => {
    if (requestVerification && !(await requestVerification(3))) return;
    return run(async () => {
      const data = await call('/totp/start', { label: `${siteName} · cuenta` });
      if (!data.success) throw new Error(String(data.error || 'No se pudo crear el TOTP.'));
      setTotp({
        factorId: String(data.factorId),
        secret: String(data.secret),
        otpauthUrl: String(data.otpauthUrl),
        qrSvg: String(data.qrSvg),
        code: '',
      });
    });
  };

  const confirmTotp = () =>
    run(async () => {
      if (!totp) return;
      const data = await call('/totp/confirm', { factorId: totp.factorId, code: totp.code });
      if (!data.success) throw new Error(String(data.error || 'Código TOTP incorrecto.'));
      setTotp(null);
      setMessage('App autenticadora activada.');
      if (Array.isArray(data.recoveryCodes)) {
        setRecoveryCodes(data.recoveryCodes as string[]);
        setMessage('App autenticadora activada. Guarda tus códigos de recuperación.');
      }
      await refresh();
    });

  const registerWebauthn = async (kind: 'passkey' | 'security-key') => {
    if (requestVerification && !(await requestVerification(3))) return;
    return run(async () => {
      const caps = await detectWebAuthnCapabilities();
      setWebAuthnCaps(caps);
      if (!caps.supported) {
        throw new Error(caps.message || 'Este navegador no soporta passkeys/WebAuthn.');
      }
      const start = await call('/webauthn/register/options', {
        kind,
        label: kind === 'security-key' ? 'Llave USB' : 'Passkey',
        platform_available: caps.platformAuthenticatorAvailable,
      });
      if (!start.success) throw new Error(String(start.error || 'No se pudo iniciar el registro.'));
      const { startRegistration } = await import('@simplewebauthn/browser');
      let response: unknown;
      try {
        response = await startRegistration({
          optionsJSON: start.options as never,
        });
      } catch (cause) {
        throw new Error(describeWebAuthnError(cause, caps));
      }
      const done = await call('/webauthn/register/verify', {
        challengeId: start.challengeId,
        response,
      });
      if (!done.success) throw new Error(String(done.error || 'No se pudo verificar la credencial.'));
      setMessage(kind === 'security-key' ? 'Llave USB registrada.' : 'Passkey registrada.');
      await refresh();
    });
  };

  const startSms = async (rawPhone: string) => {
    const phone = rawPhone.trim();
    if (!phone) return;
    if (requestVerification && !(await requestVerification(3))) return;
    return run(async () => {
      const data = await call('/sms/start', { phone });
      if (!data.success) throw new Error(String(data.error || 'No se pudo enviar el SMS.'));
      setSms({ challengeId: String(data.challengeId), phone: String(data.phone), code: '' });
    });
  };

  const confirmSms = () =>
    run(async () => {
      if (!sms) return;
      const data = await call('/sms/confirm', {
        challengeId: sms.challengeId,
        code: sms.code,
        label: 'SMS',
      });
      if (!data.success) throw new Error(String(data.error || 'Código SMS incorrecto.'));
      setSms(null);
      setMessage('Teléfono verificado y SMS activado.');
      await refresh();
    });

  const disableFactor = async (factorId: string) => {
    if (requestVerification && !(await requestVerification(3))) return;
    return run(async () => {
      const data = await call('/factor/disable', { factorId, password });
      if (!data.success) throw new Error(String(data.error || 'No se pudo quitar el factor.'));
      setRemoveId(null);
      setPassword('');
      setMessage('Factor eliminado.');
      await refresh();
    });
  };

  const generateRecovery = async () => {
    if (requestVerification && !(await requestVerification(3))) return;
    return run(async () => {
      const data = await call('/recovery/generate', { password });
      if (!data.success) throw new Error(String(data.error || 'No se pudieron generar los códigos.'));
      setRecoveryCodes(data.codes as string[]);
      setMessage('Códigos de recuperación generados. Se muestran UNA sola vez.');
      await refresh();
    });
  };

  const downloadCodes = () => {
    if (!recoveryCodes) return;
    const header = [
      `${siteName} — CISZU ID`,
      'Códigos de recuperación de un solo uso',
      `Generados: ${new Date().toISOString()}`,
      '',
      'Cada código sirve UNA vez. Guárdalos fuera del correo.',
      '',
    ].join('\n');
    const blob = new Blob([`${header}${recoveryCodes.join('\n')}\n`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ciszuid-recovery-${new Date().toISOString().slice(0, 10)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const factors = status?.factors ?? [];
  const hasTotp = factors.some((f) => f.type === 'totp');
  const hasSms = factors.some((f) => f.type === 'sms');
  const webauthn = factors.filter((f) => f.type === 'webauthn');
  const resendWait = Math.max(0, emailWaitUntil - clock);
  const codeExpiresIn = Math.max(0, emailExpiresAt - clock);
  const resendsRemaining = typeof emailStatus?.resendsRemaining === 'number' ? emailStatus.resendsRemaining : null;
  const resendBlocked =
    emailBusy ||
    resendWait > 0 ||
    emailStatus?.state === 'suspended' ||
    (resendsRemaining !== null && resendsRemaining <= 0);

  return (
    <section className={box} data-testid="mfa-section">
      <h3 className="font-header text-sm font-black uppercase tracking-widest text-ink">
        Autenticación en dos pasos (MFA)
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-muted">
        Capa 1: tu usuario y contraseña. Capa 2: elige cómo demostrar que eres tú. Cada método que
        actives se pedirá al iniciar sesión. Si no activas ninguno, la cuenta sigue funcionando solo
        con la contraseña.
      </p>

      {loading ? (
        <p className="mt-4 text-[11px] font-bold text-muted">Leyendo el estado de seguridad…</p>
      ) : (
        <div className="mt-4 space-y-4">
          {message && <p className="text-[11px] font-bold text-brand-300">{message}</p>}
          {error && <p className="text-[11px] font-bold text-red-400">{error}</p>}

          {/* OTP por correo — un método MFA más */}
          <div
            data-mfa-method="email"
            className="rounded-2xl border border-border bg-surface/40 p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <IconTile kind="email" tone="border-sky-400/35 bg-sky-400/10 text-sky-300" />
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-xs font-bold text-ink">
                    OTP por correo
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[9px] font-black uppercase tracking-widest ${
                        emailEnabled
                          ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                          : 'border-border bg-card text-muted'
                      }`}
                    >
                      {emailEnabled === null ? '…' : emailEnabled ? 'Activado' : 'Desactivado'}
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">
                    Recibirás una clave con formato <span className="font-mono text-ink">C-123 434</span> en tu correo.
                    El código es temporal (3 h), de un solo uso y exclusivo de {siteName}. El reenvío tiene
                    enfriamiento de 60 s y un máximo de 3 reenvíos.
                  </p>
                </div>
              </div>
              {emailEnabled ? (
                <button
                  type="button"
                  className={ghost}
                  onClick={() => setEmailConfirmDisable(true)}
                  disabled={emailBusy}
                >
                  <Icon name="power" size={12} /> Desactivar
                </button>
              ) : (
                !emailAskCode && (
                  <button type="button" className={primary} onClick={() => void requestEmailOtp()} disabled={emailBusy}>
                    <MethodIcon kind="email" size={13} />
                    {emailBusy ? 'Enviando…' : 'Activar OTP'}
                  </button>
                )
              )}
            </div>

            {!emailEnabled && emailAskCode && (
              <div className="mt-3 space-y-2 rounded-xl border border-border bg-card/60 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    className={`${input} max-w-[220px]`}
                    placeholder="C-123 434"
                    value={emailCode}
                    onChange={(event) => setEmailCode(event.target.value.toUpperCase())}
                    autoComplete="one-time-code"
                    aria-label="Código OTP por correo"
                  />
                  <button
                    type="button"
                    className={primary}
                    onClick={() => void confirmEmailOtp()}
                    disabled={emailBusy || !emailCode.trim()}
                  >
                    <MethodIcon kind="email" size={13} /> Confirmar código
                  </button>
                  <button
                    type="button"
                    className={ghost}
                    onClick={() => { setEmailAskCode(false); setEmailCode(''); setEmailMsg(null); setEmailError(null); }}
                    disabled={emailBusy}
                  >
                    <Icon name="close" size={12} /> Cancelar
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className={ghost}
                    onClick={() => void resendEmailOtp()}
                    disabled={resendBlocked}
                  >
                    <MethodIcon kind="email" size={13} />
                    {resendWait > 0
                      ? `Reenviar en ${describeWait(resendWait)}`
                      : resendsRemaining !== null && resendsRemaining <= 0
                        ? 'Sin reenvíos disponibles'
                        : 'Reenviar código'}
                  </button>
                  {resendsRemaining !== null && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      Reenvíos restantes: {resendsRemaining}
                    </span>
                  )}
                  {codeExpiresIn > 0 && emailStatus?.active && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                      Código activo · caduca en {describeWait(codeExpiresIn)}
                    </span>
                  )}
                </div>
                {emailMsg && <p className="text-[11px] font-bold text-brand-300">{emailMsg}</p>}
                {emailError && <p className="text-[11px] font-bold text-red-400">{emailError}</p>}
              </div>
            )}

            {emailEnabled && emailConfirmDisable && (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/5 p-3">
                <p className="text-[11px] font-bold text-ink">
                  ¿Desactivar OTP por correo? Los inicios de sesión en {siteName} ya no pedirán el código.
                </p>
                <button
                  type="button"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-2 font-header text-[11px] font-black uppercase tracking-widest text-red-300 disabled:opacity-50"
                  onClick={() => void disableEmailOtp()}
                  disabled={emailBusy}
                >
                  <Icon name="power" size={12} /> {emailBusy ? 'Desactivando…' : 'Sí, desactivar'}
                </button>
                <button type="button" className={ghost} onClick={() => setEmailConfirmDisable(false)} disabled={emailBusy}>
                  <Icon name="close" size={12} /> Cancelar
                </button>
              </div>
            )}

            {emailEnabled && (emailMsg || emailError) && (
              <div className="mt-2 space-y-1">
                {emailMsg && <p className="text-[11px] font-bold text-brand-300">{emailMsg}</p>}
                {emailError && <p className="text-[11px] font-bold text-red-400">{emailError}</p>}
              </div>
            )}
          </div>

          {factors.length === 0 && !totp && !sms && !recoveryCodes && !emailEnabled && (
            <p className="rounded-xl border border-border p-3 text-[11px] text-muted">
              No tienes factores configurados. La cuenta usa solo contraseña.
            </p>
          )}

          {factors.length > 0 && (
            <ul className="space-y-2">
              {factors.map((factor) => {
                const iconKind = factor.type === 'email'
                  ? 'email'
                  : factor.type === 'totp'
                    ? 'totp'
                    : factor.type === 'sms'
                      ? 'sms'
                      : factor.kind?.includes('security') ? 'security-key' : 'passkey';
                const tone = factor.type === 'totp'
                  ? 'border-fuchsia-400/35 bg-fuchsia-400/10 text-fuchsia-300'
                  : factor.type === 'webauthn'
                    ? 'border-amber-400/35 bg-amber-400/10 text-amber-300'
                    : factor.type === 'sms'
                      ? 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300'
                      : 'border-sky-400/35 bg-sky-400/10 text-sky-300';
                return (
                  <li
                    key={`${factor.type}-${factor.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <IconTile kind={iconKind} tone={tone} />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-ink">{factor.label}</p>
                        <p className="text-[10px] uppercase tracking-widest text-muted">
                          {factor.type === 'webauthn' ? 'Passkey / llave de seguridad' : factor.type === 'totp' ? 'App autenticadora' : factor.type === 'email' ? 'OTP por correo' : factor.type}
                          {factor.lastUsedAt ? ` · último uso ${new Date(factor.lastUsedAt).toLocaleDateString()}` : ''}
                        </p>
                      </div>
                    </div>
                    {factor.type !== 'email' && (
                      <button type="button" className={ghost} onClick={() => setRemoveId(factor.id)} disabled={busy}>
                        <Icon name="delete" size={12} /> Quitar
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {removeId && (
            <div className="space-y-2 rounded-xl border border-red-500/30 p-3">
              <p className="text-[11px] font-bold text-ink">Confirma con tu contraseña para quitar el factor.</p>
              <input
                type="password"
                className={input}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Contraseña actual"
              />
              <div className="flex gap-2">
                <button type="button" className={primary} onClick={() => disableFactor(removeId)} disabled={busy || !password}>
                  <Icon name="check" size={12} /> Confirmar
                </button>
                <button type="button" className={ghost} onClick={() => { setRemoveId(null); setPassword(''); }} disabled={busy}>
                  <Icon name="close" size={12} /> Cancelar
                </button>
              </div>
            </div>
          )}

          {/* TOTP */}
          {!hasTotp && !totp && (
            <button type="button" className={ghost} onClick={startTotp} disabled={busy}>
              <MethodIcon kind="totp" size={14} />
              Añadir app autenticadora (TOTP)
            </button>
          )}
          {totp && (
            <div className="space-y-3 rounded-xl border border-border p-3">
              <p className="text-xs font-bold text-ink">1. Escanea el código con Google Authenticator, Authy o 1Password.</p>
              <img
                src={`data:image/svg+xml;utf8,${encodeURIComponent(totp.qrSvg)}`}
                alt="Código QR para la app autenticadora"
                width={200}
                height={200}
                className="mx-auto rounded-lg bg-white p-2"
              />
              <p className="text-[10px] break-all text-muted">Secreto manual: {totp.secret}</p>
              <input
                className={input}
                inputMode="numeric"
                maxLength={6}
                placeholder="Código de 6 dígitos"
                value={totp.code}
                onChange={(e) => setTotp({ ...totp, code: e.target.value.replace(/\D/g, '').slice(0, 6) })}
              />
              <div className="flex gap-2">
                <button type="button" className={primary} onClick={confirmTotp} disabled={busy || totp.code.length !== 6}>
                  <Icon name="check" size={12} /> Activar
                </button>
                <button type="button" className={ghost} onClick={() => setTotp(null)} disabled={busy}>
                  <Icon name="close" size={12} /> Cancelar
                </button>
              </div>
            </div>
          )}

          {/* WebAuthn */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={ghost}
              onClick={() => registerWebauthn('passkey')}
              disabled={busy || (webAuthnCaps !== null && !webAuthnCaps.supported)}
            >
              <MethodIcon kind="passkey" size={14} />
              {webAuthnCaps !== null && !webAuthnCaps.supported
                ? 'Passkey no disponible en este navegador'
                : webAuthnCaps !== null && !webAuthnCaps.platformAuthenticatorAvailable
                  ? 'Añadir passkey (teléfono o llave USB)'
                  : 'Añadir passkey (huella, Face ID o teléfono)'}
            </button>
            <button
              type="button"
              className={ghost}
              onClick={() => registerWebauthn('security-key')}
              disabled={busy || (webAuthnCaps !== null && !webAuthnCaps.supported)}
            >
              <MethodIcon kind="security-key" size={14} />
              Añadir llave USB
            </button>
          </div>
          {webAuthnCaps && !webAuthnCaps.supported && (
            <p className="flex items-start gap-1.5 text-[10px] font-bold text-amber-300">
              <Icon name="warning" size={12} className="mt-0.5 shrink-0" />
              <span>{webAuthnCaps.message || 'Este navegador no soporta passkeys/WebAuthn.'}</span>
            </p>
          )}
          {webAuthnCaps?.supported && !webAuthnCaps.platformAuthenticatorAvailable && (
            <p className="flex items-start gap-1.5 text-[10px] text-muted">
              <Icon name="info" size={12} className="mt-0.5 shrink-0" />
              <span>Sin autenticador de plataforma en este dispositivo: las passkeys se registrarán para teléfono/QR o llave USB.</span>
            </p>
          )}
          {webauthn.length > 0 && (
            <p className="text-[10px] text-muted">
              Puedes registrar varias: passkey del móvil, del portátil y una llave USB de respaldo. Las passkeys creadas en Windows Hello no se transfieren a Linux: registra una nueva en cada dispositivo.
            </p>
          )}

          {/* SMS */}
          {!hasSms && !sms && (
            <button type="button" className={ghost} onClick={() => { setSmsPhone(''); setSmsPhoneOpen(true); }} disabled={busy || !status?.smsConfigured}>
              <MethodIcon kind="sms" size={14} />
              Verificar teléfono por SMS {status?.smsConfigured ? '' : '(proveedor no configurado)'}
            </button>
          )}
          {sms && (
            <div className="space-y-2 rounded-xl border border-border p-3">
              <p className="text-xs font-bold text-ink">Código enviado a {sms.phone}</p>
              <input
                className={input}
                inputMode="numeric"
                maxLength={6}
                placeholder="Código de 6 dígitos"
                value={sms.code}
                onChange={(e) => setSms({ ...sms, code: e.target.value.replace(/\D/g, '').slice(0, 6) })}
              />
              <div className="flex gap-2">
                <button type="button" className={primary} onClick={confirmSms} disabled={busy || sms.code.length !== 6}>
                  <Icon name="check" size={12} /> Confirmar
                </button>
                <button type="button" className={ghost} onClick={() => setSms(null)} disabled={busy}>
                  <Icon name="close" size={12} /> Cancelar
                </button>
              </div>
            </div>
          )}

          {/* Recovery */}
          <div className="space-y-2 rounded-xl border border-border p-3">
            <p className="flex items-center gap-2 text-xs font-bold text-ink">
              <MethodIcon kind="recovery" size={14} />
              Códigos de recuperación: {status?.recoveryRemaining ?? 0} disponibles
            </p>
            <p className="text-[11px] text-muted">
              Último recurso si pierdes el teléfono o la app. Se generan 20; cada uno sirve una vez.
            </p>
            <input
              type="password"
              className={input}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              placeholder="Contraseña actual para generar"
            />
            <div className="flex flex-wrap gap-2">
              <button type="button" className={ghost} onClick={generateRecovery} disabled={busy || !password}>
                <Icon name="refresh" size={12} /> Generar códigos nuevos
              </button>
              {recoveryCodes && (
                <button type="button" className={primary} onClick={downloadCodes}>
                  <Icon name="download" size={12} /> Descargar .txt
                </button>
              )}
            </div>
            {recoveryCodes && (
              <pre className="max-h-52 overflow-auto rounded-xl bg-surface p-3 text-[11px] leading-relaxed text-ink">
                {recoveryCodes.join('\n')}
              </pre>
            )}
            {recoveryCodes && (
              <p className="text-[10px] font-bold text-red-400">
                Se muestran una sola vez. Guárdalos ahora; la base solo conserva su hash.
              </p>
            )}
          </div>
        </div>
      )}

      <SmartSaveConfirmModal
        open={smsPhoneOpen}
        title="Verificar teléfono por SMS"
        description={`Enviaremos un código de 6 dígitos al número indicado. Formato internacional, por ejemplo +58 412 000 0000. El número se guarda en tu cuenta (${siteName}).`}
        confirmLabel="Enviar código"
        busy={busy}
        confirmDisabled={smsPhone.trim().length < 5}
        onCancel={() => setSmsPhoneOpen(false)}
        onConfirm={() => {
          setSmsPhoneOpen(false);
          void startSms(smsPhone);
        }}
      >
        <input
          className={input}
          type="tel"
          value={smsPhone}
          onChange={(event) => setSmsPhone(event.target.value)}
          placeholder="+58 412 000 0000"
          autoComplete="tel"
          aria-label="Teléfono con formato internacional"
        />
      </SmartSaveConfirmModal>
    </section>
  );
}
