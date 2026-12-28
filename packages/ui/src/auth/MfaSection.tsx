'use client';

/**
 * MfaSection — configuración de la capa 2 del CISZU ID.
 *
 * Se muestra dentro de `AccountSettingsPanel` (Configuración → Seguridad) en
 * las cuatro webs. Todo el estado real vive en el servidor; este componente
 * solo pinta lo que la API confirma y nunca finge que un factor está activo.
 *
 * Factores soportados:
 *   - App autenticadora (TOTP, QR + secreto).
 *   - Passkey (huella/Face ID) y llave USB de seguridad (WebAuthn).
 *   - SMS (cuando el proveedor está configurado).
 *   - Códigos de recuperación de un solo uso.
 *
 * El OTP por email se gestiona arriba, en el bloque existente de `2fa`.
 */

import { useCallback, useEffect, useState } from 'react';
import type { AccountSettingsSupabase } from './AccountSettingsPanel';
import { SmartSaveConfirmModal } from '../smartSave/SmartSave';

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

export interface MfaSectionProps {
  supabase: AccountSettingsSupabase;
  siteName?: string;
  apiBase?: string;
}

const box = 'rounded-2xl border border-border bg-card p-5';
const input =
  'w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition focus:border-neon-blue';
const primary =
  'inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-white transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-50';
const ghost =
  'inline-flex items-center justify-center rounded-xl border border-border px-4 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-muted transition hover:text-ink disabled:opacity-50';

export default function MfaSection({ supabase, siteName = 'CISZU ID', apiBase = '/api/auth/mfa' }: MfaSectionProps) {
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

  const call = useCallback(
    async (path: string, body?: Record<string, unknown>, method: 'GET' | 'POST' = 'POST') => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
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
    [apiBase, supabase],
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

  useEffect(() => {
    void refresh();
  }, [refresh]);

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

  const startTotp = () =>
    run(async () => {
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

  const registerWebauthn = (kind: 'passkey' | 'security-key') =>
    run(async () => {
      const start = await call('/webauthn/register/options', {
        kind,
        label: kind === 'security-key' ? 'Llave USB' : 'Passkey',
      });
      if (!start.success) throw new Error(String(start.error || 'No se pudo iniciar el registro.'));
      const { startRegistration } = await import('@simplewebauthn/browser');
      const response = await startRegistration({
        optionsJSON: start.options as never,
      });
      const done = await call('/webauthn/register/verify', {
        challengeId: start.challengeId,
        response,
      });
      if (!done.success) throw new Error(String(done.error || 'No se pudo verificar la credencial.'));
      setMessage(kind === 'security-key' ? 'Llave USB registrada.' : 'Passkey registrada.');
      await refresh();
    });

  const startSms = (rawPhone: string) =>
    run(async () => {
      const phone = rawPhone.trim();
      if (!phone) return;
      const data = await call('/sms/start', { phone });
      if (!data.success) throw new Error(String(data.error || 'No se pudo enviar el SMS.'));
      setSms({ challengeId: String(data.challengeId), phone: String(data.phone), code: '' });
    });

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

  const disableFactor = (factorId: string) =>
    run(async () => {
      const data = await call('/factor/disable', { factorId, password });
      if (!data.success) throw new Error(String(data.error || 'No se pudo quitar el factor.'));
      setRemoveId(null);
      setPassword('');
      setMessage('Factor eliminado.');
      await refresh();
    });

  const generateRecovery = () =>
    run(async () => {
      const data = await call('/recovery/generate', { password });
      if (!data.success) throw new Error(String(data.error || 'No se pudieron generar los códigos.'));
      setRecoveryCodes(data.codes as string[]);
      setMessage('Códigos de recuperación generados. Se muestran UNA sola vez.');
      await refresh();
    });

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

          {factors.length === 0 && !totp && !sms && !recoveryCodes && (
            <p className="rounded-xl border border-border p-3 text-[11px] text-muted">
              No tienes factores configurados. La cuenta usa solo contraseña.
            </p>
          )}

          {factors.length > 0 && (
            <ul className="space-y-2">
              {factors.map((factor) => (
                <li
                  key={`${factor.type}-${factor.id}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3"
                >
                  <div>
                    <p className="text-xs font-bold text-ink">{factor.label}</p>
                    <p className="text-[10px] uppercase tracking-widest text-muted">
                      {factor.type === 'webauthn' ? 'Passkey / llave de seguridad' : factor.type}
                      {factor.lastUsedAt ? ` · último uso ${new Date(factor.lastUsedAt).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                  {factor.type !== 'email' && (
                    <button type="button" className={ghost} onClick={() => setRemoveId(factor.id)} disabled={busy}>
                      Quitar
                    </button>
                  )}
                </li>
              ))}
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
                  Confirmar
                </button>
                <button type="button" className={ghost} onClick={() => { setRemoveId(null); setPassword(''); }} disabled={busy}>
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {/* TOTP */}
          {!hasTotp && !totp && (
            <button type="button" className={ghost} onClick={startTotp} disabled={busy}>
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
                  Activar
                </button>
                <button type="button" className={ghost} onClick={() => setTotp(null)} disabled={busy}>
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {/* WebAuthn */}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={ghost} onClick={() => registerWebauthn('passkey')} disabled={busy}>
              Añadir passkey (huella / Face ID)
            </button>
            <button type="button" className={ghost} onClick={() => registerWebauthn('security-key')} disabled={busy}>
              Añadir llave USB
            </button>
          </div>
          {webauthn.length > 0 && (
            <p className="text-[10px] text-muted">
              Puedes registrar varias: passkey del móvil, del portátil y una llave USB de respaldo.
            </p>
          )}

          {/* SMS */}
          {!hasSms && !sms && (
            <button type="button" className={ghost} onClick={() => { setSmsPhone(''); setSmsPhoneOpen(true); }} disabled={busy || !status?.smsConfigured}>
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
                  Confirmar
                </button>
                <button type="button" className={ghost} onClick={() => setSms(null)} disabled={busy}>
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {/* Recovery */}
          <div className="space-y-2 rounded-xl border border-border p-3">
            <p className="text-xs font-bold text-ink">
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
                Generar códigos nuevos
              </button>
              {recoveryCodes && (
                <button type="button" className={primary} onClick={downloadCodes}>
                  Descargar .txt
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
