'use client';

/**
 * TwoFactorGate — verificación de la capa 2 al iniciar sesión.
 *
 * POR QUÉ: no existía NINGUNA pantalla que pidiera el código. Las rutas
 * `/api/auth/2fa/*` estaban escritas pero nadie las llamaba, así que en la
 * práctica el 2FA no se podía completar.
 *
 * Ahora este gate es el punto único de la capa 2 en las 4 webs:
 *   1. Consulta `/api/auth/mfa/status`.
 *   2. Si la cuenta tiene TOTP, passkey/llave USB o SMS, muestra el selector
 *      (`MfaGate`) y solo deja continuar tras verificar.
 *   3. Si el único método es el OTP por email (o no hay ninguno), usa el flujo
 *      existente de `/api/auth/2fa/*`, con reenvíos y cuenta atrás.
 *
 * Es autónomo: los 4 logins solo tienen que montarlo con el `accessToken`.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AuthCodePanel, { type AuthCodePanelState } from './AuthCodePanel';
import MfaGate from './MfaGate';
import type { MfaFactorType } from '@ciszunetwork/utils/mfa-core';

export interface TwoFactorGateProps {
  /** Token de la sesión recién creada (Bearer). */
  accessToken?: string;
  ticket?: string;
  /** Email del usuario, para el texto de la pantalla. */
  email?: string;
  /** Nombre de la web ("CiszuBot"). */
  siteName?: string;
  /** Se llama cuando el código es correcto (o el 2FA no está activo). */
  onVerified: (tokenHash?: string) => void;
  /** Se llama si el usuario quiere cancelar. */
  onCancel?: () => void;
  /** Ruta base de la API del 2FA por email. */
  apiBase?: string;
  /**
   * Exige la verificación aunque el 2FA esté DESACTIVADO en la web (registro:
   * el código C-XXX XXX se pide siempre antes de crear la cuenta).
   */
  force?: boolean;
}

interface StatusPayload {
  success?: boolean;
  enabled?: boolean;
  active?: boolean;
  state?: AuthCodePanelState;
  message?: string;
  expiresInMs?: number;
  resendsRemaining?: number;
  resendAllowed?: boolean;
  resendWaitMs?: number;
  error?: string;
}

const VALID_TYPES: MfaFactorType[] = ['email', 'totp', 'webauthn', 'sms'];

export default function TwoFactorGate({
  accessToken = '',
  ticket,
  email,
  siteName = 'Ciszu Network',
  onVerified,
  onCancel,
  apiBase = '/api/auth/2fa',
  force = false,
}: TwoFactorGateProps) {
  const [code, setCode] = useState('');
  const [state, setState] = useState<AuthCodePanelState>('valid');
  const [stateMessage, setStateMessage] = useState<string | undefined>();
  const [msLeft, setMsLeft] = useState<number | null>(null);
  const [resendAllowed, setResendAllowed] = useState(false);
  const [resendWaitMs, setResendWaitMs] = useState(0);
  const [resendsRemaining, setResendsRemaining] = useState<number | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mfaMethods, setMfaMethods] = useState<MfaFactorType[] | null>(null);
  const [staffRequired, setStaffRequired] = useState(false);
  const [staffCode, setStaffCode] = useState('');
  const [staffBusy, setStaffBusy] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [staffRole, setStaffRole] = useState('staff');

  const verifiedRef = useRef(false);
  const authHeaders: Record<string, string> = useMemo(() => {
    const headers: Record<string, string> = {};
    if (ticket) headers['x-auth-ticket'] = ticket;
    else headers.Authorization = `Bearer ${accessToken}`;
    return headers;
  }, [ticket, accessToken]);
  const mfaBase = apiBase.replace(/\/2fa\/?$/, '/mfa');
  const siteKey = siteName.toLowerCase().includes('muzic')
    ? 'muzicmania'
    : siteName.toLowerCase().includes('bot')
      ? 'ciszubot'
      : siteName.toLowerCase().includes('antony')
        ? 'ciszukoantony'
        : 'ciszu';

  /**
   * Antes de dejar entrar: si la cuenta es staff, exige la credencial ELEV-
   * (step-up). El token se guarda en sessionStorage con la misma clave que usan
   * las acciones de staff; si sigue vigente, no se vuelve a pedir.
   */
  const finish = useCallback(async () => {
    try {
      // La elevación es por inicio de sesión: se descarta cualquier token
      // viejo y se vuelve a pedir la clave ELEV- a las cuentas staff.
      try {
        window.sessionStorage.removeItem(`ciszu-staff-elevation:${siteKey}`);
        window.sessionStorage.removeItem(`ciszu-staff-elevation:${siteKey}:expires`);
      } catch {
        // sessionStorage bloqueado
      }
      const res = await fetch('/api/auth/staff/status', {
        headers: authHeaders,
      });
      const data = (await res.json().catch(() => null)) as { staff?: boolean; role?: string } | null;
      if (data?.staff) {
        setStaffRole(data.role || 'staff');
        setStaffRequired(true);
        return;
      }
    } catch {
      // Si el endpoint falla, no se bloquea el acceso.
    }
    if (ticket) {
      const complete = await fetch('/api/auth/session/complete', { method: 'POST', headers: authHeaders });
      const data = (await complete.json().catch(() => ({}))) as { tokenHash?: string; error?: string };
      if (complete.status === 403 && data.error === 'staff_pending') {
        setStaffRequired(true);
        return;
      }
      if (!complete.ok || !data.tokenHash) {
        setError('No se pudo completar la sesión.');
        return;
      }
      onVerified(data.tokenHash);
      return;
    }
    onVerified();
  }, [accessToken, authHeaders, onVerified, siteKey, ticket]);

  const submitStaff = useCallback(async () => {
    setStaffBusy(true);
    setStaffError(null);
    try {
      const res = await fetch('/api/staff/elevate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({ code: staffCode }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        token?: string;
        expiresAt?: string;
        error?: string;
      };
      if (!data.success || !data.token) {
        setStaffError(data.error || 'La credencial no es válida o caducó.');
        return;
      }
      window.sessionStorage.setItem(`ciszu-staff-elevation:${siteKey}`, data.token);
      window.sessionStorage.setItem(
        `ciszu-staff-elevation:${siteKey}:expires`,
        String(data.expiresAt ? Date.parse(data.expiresAt) : Date.now() + 45 * 60 * 1000),
      );
      if (ticket) {
        void finish();
        return;
      }
      onVerified();
    } catch {
      setStaffError('No pudimos validar la credencial.');
    } finally {
      setStaffBusy(false);
    }
  }, [accessToken, onVerified, siteKey, staffCode]);

  const call = useCallback(
    async (path: string, init?: RequestInit): Promise<StatusPayload> => {
      const res = await fetch(`${apiBase}${path}`, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
          ...(init?.headers ?? {}),
        },
      });
      return (await res.json().catch(() => ({}))) as StatusPayload;
    },
    [accessToken, apiBase],
  );

  const applyStatus = useCallback((data: StatusPayload) => {
    if (typeof data.state === 'string') setState(data.state);
    if (data.message) setStateMessage(data.message);
    if (data.error) setStateMessage(data.error);
    setMsLeft(typeof data.expiresInMs === 'number' ? data.expiresInMs : null);
    setResendAllowed(data.resendAllowed === true);
    setResendWaitMs(typeof data.resendWaitMs === 'number' ? data.resendWaitMs : 0);
    if (typeof data.resendsRemaining === 'number') setResendsRemaining(data.resendsRemaining);
  }, []);

  /** Flujo del OTP por email (el que ya existía). */
  const loadEmailFlow = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const status = await call('/status');
      if (!status.enabled && !force) {
        verifiedRef.current = true;
        void finish();
        return;
      }
      if (status.active) {
        applyStatus(status);
      } else {
        const requested = await call('/generate', { method: 'POST' });
        if (requested.success === false) {
          setError(requested.error ?? 'No pudimos enviar la clave.');
          applyStatus(requested);
        } else {
          applyStatus({ ...requested, state: 'valid', message: undefined });
        }
      }
    } catch {
      setError('No pudimos comprobar la verificación en dos pasos.');
    } finally {
      setLoading(false);
    }
  }, [call, applyStatus, finish, force]);

  // 1) ¿Hay métodos distintos del email? Entonces manda el selector MFA.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${mfaBase}/status`, {
          headers: authHeaders,
        });
        const data = (await res.json().catch(() => null)) as { available?: unknown } | null;
        const available = Array.isArray(data?.available)
          ? (data.available as string[]).filter((t): t is MfaFactorType =>
              VALID_TYPES.includes(t as MfaFactorType),
            )
          : [];
        const extra = available.filter((t) => t !== 'email');
        if (!cancelled && extra.length > 0) {
          setMfaMethods(available);
          setLoading(false);
          return;
        }
      } catch {
        // Si la consulta falla, seguimos con el flujo email: nunca se bloquea
        // el acceso por un fallo del endpoint nuevo.
      }
      if (!cancelled) await loadEmailFlow();
    })();
    return () => {
      cancelled = true;
    };
  }, [accessToken, mfaBase, loadEmailFlow]);

  const handleVerify = useCallback(
    async (value: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await call('/verify', { method: 'POST', body: JSON.stringify({ code: value }) });
        if (res.success) {
          if (ticket) {
            await fetch('/api/auth/session/mfa-ok', { method: 'POST', headers: authHeaders }).catch(() => undefined);
          }
          verifiedRef.current = true;
          void finish();
          return;
        }
        setError(res.error ?? 'La clave no es correcta.');
        applyStatus(res);
      } catch {
        setError('No pudimos verificar la clave.');
      } finally {
        setLoading(false);
      }
    },
    [call, finish, applyStatus],
  );

  const handleResend = useCallback(async () => {
    setError(null);
    try {
      const res = await call('/resend', { method: 'POST' });
      if (res.success === false) {
        setError(res.error ?? 'No pudimos reenviar la clave.');
      }
      applyStatus({ ...res, message: res.error });
      setCode('');
    } catch {
      setError('No pudimos reenviar la clave.');
    }
  }, [call, applyStatus]);

  if (mfaMethods) {
    return (
      <MfaGate
        accessToken={accessToken}
        siteName={siteName}
        email={email}
        available={mfaMethods}
        apiBase={mfaBase}
        onVerified={finish}
        onUseEmail={() => {
          setMfaMethods(null);
          void loadEmailFlow();
        }}
        onCancel={onCancel}
      />
    );
  }

  if (staffRequired) {
    return (
      <div className="space-y-4 text-center" data-testid="staff-key-gate">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-neon-blue/40 bg-neon-blue/10 text-neon-blue">
          <span className="font-header text-lg font-black">S</span>
        </div>
        <p className="font-header text-sm font-black uppercase tracking-widest text-white">
          Credencial staff
        </p>
        <p className="text-[11px] leading-relaxed text-gray-400">
          La cuenta tiene rango <span className="font-bold text-neon-blue">{staffRole}</span>. Introduce la
          clave ELEV- de un solo uso para completar el step-up.
        </p>
        <input
          type="password"
          value={staffCode}
          onChange={(event) => setStaffCode(event.target.value)}
          placeholder="ELEV-..."
          autoComplete="off"
          className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-center text-sm tracking-widest text-white outline-none focus:border-neon-blue"
        />
        {staffError && <p className="text-[11px] font-bold text-red-400">{staffError}</p>}
        <button
          type="button"
          onClick={() => void submitStaff()}
          disabled={staffBusy || staffCode.trim().length < 6}
          className="w-full rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-white disabled:opacity-50"
        >
          {staffBusy ? 'Validando…' : 'Validar credencial'}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="w-full text-[10px] font-bold uppercase tracking-widest text-gray-500 hover:text-gray-300"
          >
            Cerrar sesión
          </button>
        )}
        <p className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
          ¿Perdiste la credencial?{' '}
          <a href="/support" className="text-neon-blue hover:underline">
            Contacta soporte
          </a>
        </p>
      </div>
    );
  }

  if (loading && state === 'valid' && !error && msLeft === null) {
    return (
      <div className="py-8 text-center space-y-3" data-testid="two-factor-loading">
        <div className="w-10 h-10 mx-auto border-2 border-white/20 border-t-neon-blue rounded-full animate-spin" />
        <p className="text-gray-400 text-[11px] font-bold">Comprobando la verificación en dos pasos…</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <AuthCodePanel
        email={email}
        siteName={siteName}
        value={code}
        onValueChange={setCode}
        onSubmit={handleVerify}
        state={state}
        stateMessage={stateMessage}
        msLeft={msLeft}
        loading={loading}
        error={error}
        onResend={handleResend}
        resendAllowed={resendAllowed}
        resendWaitMs={resendWaitMs}
        resendsRemaining={resendsRemaining}
        onCancel={onCancel}
      />
      <p className="text-center text-[10px] font-bold uppercase tracking-widest text-gray-500">
        ¿Perdiste el acceso?{' '}
        <a href="/support" className="text-neon-blue hover:underline">
          Contacta soporte
        </a>{' '}
        o prueba otro método.
      </p>
    </div>
  );
}
