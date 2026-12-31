'use client';

import { preserveEmbedUrl } from '../launcherEntry';

/**
 * TwoFactorGate — verificación de la capa 2 al iniciar sesión.
 *
 * Flujo:
 *   1. Si el acceso viene de OAuth, la PRIMERA etapa es siempre reCAPTCHA.
 *   2. Después se consulta `/api/auth/mfa/status` y se muestra el OTP por
 *      email (predeterminado) o el selector de métodos disponibles.
 *   3. La sesión NO existe hasta terminar: el ticket se canjea en
 *      `/api/auth/session/complete` (password y OAuth).
 *
 * Es autónomo: los 4 logins solo tienen que montarlo con el `ticket` que
 * devuelve `service/login` o el proxy OAuth.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import AuthCodePanel, { type AuthCodePanelState } from './AuthCodePanel';
import MfaGate from './MfaGate';
import RecaptchaGate from './RecaptchaGate';
import RememberSessionCheckbox from './RememberSessionCheckbox';
import type { MfaFactorType } from '@ciszunetwork/utils/mfa-core';

export interface TwoFactorGateProps {
  /** Sesión ya creada (flujo legado). */
  accessToken?: string;
  /** Ticket previo al MFA (flujo actual de password y OAuth). */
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
  /** Acceso por OAuth: reCAPTCHA obligatorio como primera etapa. */
  oauth?: boolean;
  /** Site key v2 de esta web (modo clásico). */
  captchaSiteKeyV2?: string;
  /** Site key v3 de esta web (modo clásico). */
  captchaSiteKeyV3?: string;
  /** Identificador de la web para "recordar sesión" (por defecto, el host). */
  site?: string;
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
  reason?: string;
  detail?: string;
  httpStatus?: number;
  available?: string[];
  recoveryRemaining?: number;
  smsConfigured?: boolean;
}

type Stage = 'captcha' | 'loading' | 'email' | 'method' | 'staff' | 'blocked';

function detectSite(): string {
  if (typeof window === 'undefined') return 'ciszu';
  const host = window.location.hostname;
  if (host.includes('muzicmania')) return 'muzicmania';
  if (host.includes('ciszubot')) return 'ciszubot';
  if (host.includes('antony')) return 'ciszukoantony';
  return 'ciszunetwork';
}

const VALID_TYPES: MfaFactorType[] = ['email', 'totp', 'webauthn', 'sms'];

function deliveryMessage(data: StatusPayload): string {
  if (data.reason === 'rate-limit') {
    return 'El proveedor de correo alcanzó su límite de envío. Espera unos minutos y vuelve a pedir la clave.';
  }
  if (data.reason === 'auth') {
    return 'El servidor no pudo autenticarse con el proveedor de correo. Avisa a soporte.';
  }
  return data.error || 'No pudimos enviar la clave por correo. Inténtalo de nuevo.';
}

export default function TwoFactorGate({
  accessToken = '',
  ticket,
  email,
  siteName = 'Ciszu Network',
  onVerified,
  onCancel,
  apiBase = '/api/auth/2fa',
  force = false,
  oauth = false,
  captchaSiteKeyV2 = '',
  captchaSiteKeyV3 = '',
  site,
}: TwoFactorGateProps) {
  const [stage, setStage] = useState<Stage>(oauth ? 'captcha' : 'loading');
  const [code, setCode] = useState('');
  const [state, setState] = useState<AuthCodePanelState>('valid');
  const [stateMessage, setStateMessage] = useState<string | undefined>();
  const [msLeft, setMsLeft] = useState<number | null>(null);
  const [resendAllowed, setResendAllowed] = useState(false);
  const [resendWaitMs, setResendWaitMs] = useState(0);
  const [resendsRemaining, setResendsRemaining] = useState<number | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [resolvedEmail, setResolvedEmail] = useState(email ?? '');
  const [available, setAvailable] = useState<MfaFactorType[]>([]);
  const [recoveryRemaining, setRecoveryRemaining] = useState(0);
  const [smsConfigured, setSmsConfigured] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<MfaFactorType | 'recovery' | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [staffRequired, setStaffRequired] = useState(false);
  const [staffCode, setStaffCode] = useState('');
  const [staffBusy, setStaffBusy] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [staffRole, setStaffRole] = useState('staff');
  const [captchaV2, setCaptchaV2] = useState<string | null>(null);
  const [captchaBusy, setCaptchaBusy] = useState(false);
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [captchaDone, setCaptchaDone] = useState(!oauth);
  const [blockedMessage, setBlockedMessage] = useState('');

  const captchaExecutor = useRef<(() => Promise<string | null>) | null>(null);
  const bootstrapRef = useRef(false);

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

  useEffect(() => {
    if (email) setResolvedEmail(email);
  }, [email]);

  // Mientras el gate esté montado (login o registro), se ocultan navbar,
  // footer y píldora staff. El flag de "login pendiente" lo gestiona el login.
  useEffect(() => {
    try {
      document.body.classList.add('auth-gate-active');
    } catch {
      // sin DOM
    }
    return () => {
      try {
        document.body.classList.remove('auth-gate-active');
      } catch {
        // sin DOM
      }
    };
  }, []);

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
      const data = (await res.json().catch(() => ({}))) as StatusPayload;
      return { ...data, httpStatus: res.status };
    },
    [authHeaders, apiBase],
  );

  const applyStatus = useCallback((data: StatusPayload) => {
    const allowedStates: AuthCodePanelState[] = ['valid', 'expired', 'used', 'suspended', 'no-code'];
    if (typeof data.state === 'string' && allowedStates.includes(data.state)) setState(data.state);
    if (data.message) setStateMessage(data.message);
    setMsLeft(typeof data.expiresInMs === 'number' ? data.expiresInMs : null);
    setResendAllowed(data.resendAllowed === true);
    setResendWaitMs(typeof data.resendWaitMs === 'number' ? data.resendWaitMs : 0);
    if (typeof data.resendsRemaining === 'number') setResendsRemaining(data.resendsRemaining);
  }, []);

  const block = useCallback((message: string) => {
    setBlockedMessage(message);
    setStage('blocked');
  }, []);

  /**
   * Canjea el ticket por la sesión. La sesión solo se crea aquí, después de
   * captcha + MFA + staff. Sin ticket (flujo legado) delega en `onVerified`.
   */
  const completeSession = useCallback(async () => {
    if (!ticket) {
      onVerified();
      return;
    }

    const complete = await fetch('/api/auth/session/complete', { method: 'POST', headers: authHeaders });
    const data = (await complete.json().catch(() => ({}))) as { tokenHash?: string; error?: string };

    if (complete.status === 403 && data.error === 'staff_pending') {
      setStaffRequired(true);
      setStage('staff');
      return;
    }
    if (complete.status === 403 && data.error === 'mfa_pending') {
      setError('Completa la verificación en dos pasos para continuar.');
      setStage(available.includes('email') ? 'email' : 'method');
      return;
    }
    if (complete.status === 403 && data.error === 'captcha_pending') {
      setCaptchaDone(false);
      setStage('captcha');
      return;
    }
    if (complete.status === 503 && data.error === 'mfa_unavailable') {
      block('La verificación en dos pasos no está disponible ahora mismo. Inténtalo más tarde.');
      return;
    }
    if (complete.status === 401) {
      block('Tu verificación caducó. Vuelve a iniciar sesión para obtener un ticket nuevo.');
      return;
    }
    if (!complete.ok || !data.tokenHash) {
      block('No pudimos completar el acceso. Inténtalo de nuevo.');
      return;
    }
    onVerified(data.tokenHash);
  }, [authHeaders, available, block, onVerified, ticket]);

  /** Comprueba staff y canjea la sesión (camino normal tras el MFA). */
  const finish = useCallback(async () => {
    try {
      window.sessionStorage.removeItem(`ciszu-staff-elevation:${siteKey}`);
      window.sessionStorage.removeItem(`ciszu-staff-elevation:${siteKey}:expires`);
    } catch {
      // sessionStorage bloqueado
    }

    try {
      const res = await fetch('/api/auth/staff/status', { headers: authHeaders });
      const data = (await res.json().catch(() => null)) as { staff?: boolean; role?: string } | null;
      if (res.status === 401 && ticket) {
        block('Tu verificación caducó. Vuelve a iniciar sesión para obtener un ticket nuevo.');
        return;
      }
      if (data?.staff) {
        setStaffRole(data.role || 'staff');
        setStaffRequired(true);
        setStage('staff');
        return;
      }
    } catch {
      // Si el endpoint falla, el paso de staff se exige igualmente en complete.
    }

    await completeSession();
  }, [authHeaders, block, completeSession, siteKey, ticket]);

  /** Marca el MFA en el ticket y canjea la sesión. */
  const completeAfterMfa = useCallback(async () => {
    await finish();
  }, [finish]);

  const loadEmailFlow = useCallback(async () => {
    setStage('loading');
    setLoading(true);
    setError(null);
    setErrorDetail(null);
    try {
      const status = await call('/status');
      if (status.httpStatus === 401) {
        block('Tu verificación caducó. Vuelve a iniciar sesión para obtener un ticket nuevo.');
        return;
      }
      if (status.enabled === false && !force) {
        const hasOther = available.some((method) => method !== 'email');
        if (hasOther) {
          setStage('method');
          return;
        }
        await completeAfterMfa();
        return;
      }
      if (status.active) {
        applyStatus(status);
        setStage('email');
        return;
      }
      const requested = await call('/generate', { method: 'POST' });
      if (requested.httpStatus === 401) {
        block('Tu verificación caducó. Vuelve a iniciar sesión para obtener un ticket nuevo.');
        return;
      }
      if (requested.success === false) {
        setError(deliveryMessage(requested));
        setErrorDetail(requested.detail ?? null);
        applyStatus({ ...requested, state: 'valid', message: undefined, error: undefined });
        setResendAllowed(true);
      } else {
        applyStatus({ ...requested, state: 'valid', message: undefined, error: undefined });
      }
      setStage('email');
    } catch {
      setError('No pudimos comprobar la verificación en dos pasos.');
      setStage('email');
    } finally {
      setLoading(false);
    }
  }, [applyStatus, available, block, call, completeAfterMfa, force]);

  const bootstrap = useCallback(async () => {
    setStage('loading');
    setLoading(true);
    setError(null);
    setErrorDetail(null);
    try {
      if (!resolvedEmail && ticket) {
        const info = await fetch('/api/auth/session/ticket', { headers: authHeaders });
        const data = (await info.json().catch(() => ({}))) as { email?: string };
        if (info.ok && data.email) setResolvedEmail(data.email);
      }

      const res = await fetch(`${mfaBase}/status`, { headers: authHeaders });
      const data = (await res.json().catch(() => ({}))) as {
        available?: unknown;
        recoveryRemaining?: number;
        smsConfigured?: boolean;
        error?: string;
      };
      if (res.status === 401) {
        block('Tu verificación caducó. Vuelve a iniciar sesión para obtener un ticket nuevo.');
        return;
      }
      if (!res.ok) {
        setError(data.error || 'No pudimos comprobar la seguridad de la cuenta. Inténtalo de nuevo.');
        setStage('blocked');
        return;
      }
      const methods = Array.isArray(data.available)
        ? (data.available as string[]).filter((type): type is MfaFactorType =>
            VALID_TYPES.includes(type as MfaFactorType),
          )
        : [];
      setAvailable(methods);
      setRecoveryRemaining(typeof data.recoveryRemaining === 'number' ? data.recoveryRemaining : 0);
      setSmsConfigured(data.smsConfigured === true);

      if (methods.length === 0 && !force) {
        await completeAfterMfa();
        return;
      }
      if (methods.includes('email') || force) {
        await loadEmailFlow();
        return;
      }
      setSelectedMethod(null);
      setStage('method');
    } catch {
      setError('No pudimos comprobar la seguridad de la cuenta.');
      setStage('blocked');
    } finally {
      setLoading(false);
    }
  }, [authHeaders, block, completeAfterMfa, force, loadEmailFlow, mfaBase, resolvedEmail, ticket]);

  // Arranque: primero captcha (OAuth) y después el bootstrap del MFA.
  useEffect(() => {
    if (!captchaDone) return;
    if (bootstrapRef.current) return;
    bootstrapRef.current = true;
    void bootstrap();
  }, [bootstrap, captchaDone]);

  const verifyCaptcha = useCallback(async () => {
    setCaptchaBusy(true);
    setCaptchaError(null);
    try {
      if (!captchaV2) {
        setCaptchaError('Completa el reCAPTCHA para continuar.');
        return;
      }
      const endpoint = ticket ? '/api/auth/session/captcha' : '/api/verify-recaptcha';
      const payload = ticket
        ? { v2Token: captchaV2 }
        : { v2Token: captchaV2, action: 'oauth' };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(ticket ? authHeaders : {}) },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (!res.ok || !data.success) {
        setCaptchaError(data.error || 'La verificación de seguridad falló. Inténtalo de nuevo.');
        setCaptchaResetKey((key) => key + 1);
        setCaptchaV2(null);
        return;
      }
      setCaptchaDone(true);
      setStage('loading');
    } catch {
      setCaptchaError('No pudimos verificar el reCAPTCHA. Revisa tu conexión.');
    } finally {
      setCaptchaBusy(false);
    }
  }, [authHeaders, captchaV2, ticket]);

  const handleVerify = useCallback(
    async (value: string) => {
      setLoading(true);
      setError(null);
      setErrorDetail(null);
      try {
        const res = await call('/verify', { method: 'POST', body: JSON.stringify({ code: value }) });
        if (res.success) {
          await completeAfterMfa();
          return;
        }
        if (res.httpStatus === 401) {
          block('Tu verificación caducó. Vuelve a iniciar sesión para obtener un ticket nuevo.');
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
    [applyStatus, block, call, completeAfterMfa],
  );

  const handleResend = useCallback(async () => {
    setError(null);
    setErrorDetail(null);
    try {
      const res = await call('/resend', { method: 'POST' });
      if (res.httpStatus === 401) {
        block('Tu verificación caducó. Vuelve a iniciar sesión para obtener un ticket nuevo.');
        return;
      }
      if (res.success === false) {
        setError(deliveryMessage(res));
        setErrorDetail(res.detail ?? null);
        setResendAllowed(true);
        applyStatus({ ...res, message: undefined });
        return;
      }
      setCode('');
      const status = await call('/status');
      applyStatus(status);
    } catch {
      setError('No pudimos reenviar la clave.');
    }
  }, [applyStatus, block, call]);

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
        granted_items?: Array<Record<string, unknown>>;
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
      if (Array.isArray(data.granted_items) && data.granted_items.length > 0 && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('muzic:items-granted', { detail: { items: data.granted_items } }));
      }
      if (ticket) {
        await completeSession();
        return;
      }
      onVerified();
    } catch {
      setStaffError('No pudimos validar la credencial.');
    } finally {
      setStaffBusy(false);
    }
  }, [authHeaders, completeSession, onVerified, siteKey, staffCode, ticket]);

  const methodReady = useMemo(
    () => ({
      email: available.includes('email'),
      totp: available.includes('totp'),
      webauthn: available.includes('webauthn'),
      sms: available.includes('sms') && smsConfigured,
      recovery: recoveryRemaining > 0,
    }),
    [available, recoveryRemaining, smsConfigured],
  );

  const chooseMethod = useCallback(
    (method: MfaFactorType | 'recovery') => {
      setPickerOpen(false);
      setError(null);
      setErrorDetail(null);
      if (method === 'email') {
        setSelectedMethod(null);
        if (available.includes('email')) {
          setStage('email');
          if (state === 'no-code' || msLeft === null) void loadEmailFlow();
        }
        return;
      }
      setSelectedMethod(method);
      setStage('method');
    },
    [available, loadEmailFlow, msLeft, state],
  );

  if (stage === 'blocked') {
    return (
      <div className="space-y-4 text-center" data-testid="two-factor-blocked">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-red-500/40 bg-red-500/10 text-red-400">
          <ShieldIcon className="h-6 w-6" />
        </div>
        <p className="font-header text-sm font-black uppercase tracking-widest text-white">
          Verificación no disponible
        </p>
        <p className="text-[11px] leading-relaxed text-gray-400">{blockedMessage}</p>
        <button
          type="button"
          onClick={() => {
            if (onCancel) onCancel();
            else window.location.href = preserveEmbedUrl('/login');
          }}
          className="w-full rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-white"
        >
          Volver a iniciar sesión
        </button>
      </div>
    );
  }

  if (stage === 'captcha') {
    return (
      <div className="space-y-4" data-testid="oauth-captcha-stage">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-500/10 text-emerald-300">
            <ShieldCheckIcon className="h-5 w-5" />
          </div>
          <p className="font-header text-sm font-black uppercase tracking-widest text-white">
            Verificación de seguridad
          </p>
          <p className="text-[11px] leading-relaxed text-gray-400">
            Antes de continuar con tu acceso OAuth, confirma que no eres un bot. Es obligatorio en
            todos los inicios con Google o GitHub.
          </p>
        </div>
        <RecaptchaGate
          enterprise={false}
          siteKeyV2={captchaSiteKeyV2}
          siteKeyV3={captchaSiteKeyV3}
          action="oauth"
          theme="dark"
          onV2Token={setCaptchaV2}
          v3ExecutorRef={captchaExecutor}
          resetKey={captchaResetKey}
        />
        <RememberSessionCheckbox site={site ?? detectSite()} className="justify-center" />
        {captchaError && <p className="text-[11px] font-bold text-red-400 text-center">{captchaError}</p>}
        <button
          type="button"
          onClick={() => void verifyCaptcha()}
          disabled={captchaBusy}
          className="w-full rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-3 font-header text-[11px] font-black uppercase tracking-widest text-white disabled:opacity-50"
        >
          {captchaBusy ? 'Verificando…' : 'Continuar'}
        </button>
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

  if (staffRequired || stage === 'staff') {
    return (
      <div className="space-y-4 text-center" data-testid="staff-key-gate">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-neon-blue/40 bg-neon-blue/10 text-neon-blue">
          <KeyIcon className="h-5 w-5" />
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
        <p className="flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-gray-500">
          <LifebuoyIcon className="h-3.5 w-3.5 text-neon-blue" />
          ¿Perdiste la credencial?{' '}
          <a href="/support" className="text-neon-blue hover:underline">
            Contacta soporte
          </a>
        </p>
      </div>
    );
  }

  if (stage === 'method' && selectedMethod) {
    return (
      <MfaGate
        key={selectedMethod}
        accessToken={accessToken}
        ticket={ticket}
        siteName={siteName}
        email={resolvedEmail || undefined}
        available={available}
        initialMethod={selectedMethod}
        apiBase={mfaBase}
        onVerified={() => void completeAfterMfa()}
        onUseEmail={() => chooseMethod('email')}
        onCancel={onCancel}
      />
    );
  }

  if (stage === 'method') {
    return (
      <div className="space-y-4" data-testid="mfa-method-picker">
        <div className="text-center space-y-2">
          <p className="font-header text-sm font-black uppercase tracking-widest text-white">
            Verificación en dos pasos
          </p>
          <p className="text-[11px] leading-relaxed text-gray-400">
            Elige cómo confirmar que eres tú en {siteName}.
          </p>
        </div>
        <MethodList
          methodReady={methodReady}
          onChoose={chooseMethod}
          emailDefault={available.includes('email')}
        />
        <LostAccess onOtherMethods={() => setPickerOpen(true)} />
      </div>
    );
  }

  if (stage === 'loading' || (loading && state === 'valid' && !error && msLeft === null)) {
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
        email={resolvedEmail || undefined}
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
      {errorDetail && (
        <details className="rounded-xl border border-white/10 bg-black/20 p-2 text-[9px] leading-relaxed text-gray-500">
          <summary className="cursor-pointer font-bold uppercase tracking-widest text-gray-400">
            Detalle técnico
          </summary>
          <p className="mt-1 break-words">{errorDetail}</p>
        </details>
      )}
      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-white transition hover:border-neon-blue/60 hover:bg-white/10"
      >
        <KeyIcon className="h-3.5 w-3.5 text-neon-blue" />
        Probar otro método
      </button>
      <LostAccess onOtherMethods={() => setPickerOpen(true)} />
      {pickerOpen && (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Elegir método de verificación"
          onClick={(event) => {
            if (event.target === event.currentTarget) setPickerOpen(false);
          }}
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#0b0b16] p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-header text-xs font-black uppercase tracking-widest text-white">
                  Métodos de verificación
                </p>
                <p className="mt-1 text-[10px] leading-relaxed text-gray-400">
                  El correo es el método predeterminado. Los métodos no configurados aparecen
                  bloqueados.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] font-bold text-gray-400 hover:text-white"
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>
            <MethodList
              methodReady={methodReady}
              onChoose={chooseMethod}
              emailDefault={available.includes('email')}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function MethodList({
  methodReady,
  onChoose,
  emailDefault,
}: {
  methodReady: { email: boolean; totp: boolean; webauthn: boolean; sms: boolean; recovery: boolean };
  onChoose: (method: MfaFactorType | 'recovery') => void;
  emailDefault: boolean;
}) {
  const items: Array<{
    id: MfaFactorType | 'recovery';
    label: string;
    hint: string;
    enabled: boolean;
    icon: ReactNode;
  }> = [
    {
      id: 'email',
      label: 'Correo electrónico',
      hint: emailDefault ? 'Predeterminado' : 'No configurado',
      enabled: methodReady.email,
      icon: <MailIcon className="h-4 w-4" />,
    },
    {
      id: 'webauthn',
      label: 'Passkey o llave USB',
      hint: methodReady.webauthn ? 'Disponible' : 'No configurado',
      enabled: methodReady.webauthn,
      icon: <FingerprintIcon className="h-4 w-4" />,
    },
    {
      id: 'totp',
      label: 'Aplicación autenticadora',
      hint: methodReady.totp ? 'Disponible' : 'No configurado',
      enabled: methodReady.totp,
      icon: <PhoneIcon className="h-4 w-4" />,
    },
    {
      id: 'sms',
      label: 'SMS',
      hint: methodReady.sms ? 'Disponible' : 'No configurado',
      enabled: methodReady.sms,
      icon: <ChatIcon className="h-4 w-4" />,
    },
    {
      id: 'recovery',
      label: 'Código de recuperación',
      hint: methodReady.recovery ? 'Disponible' : 'Sin códigos activos',
      enabled: methodReady.recovery,
      icon: <LifebuoyIcon className="h-4 w-4" />,
    },
  ];

  return (
    <div className="space-y-2">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          disabled={!item.enabled}
          onClick={() => onChoose(item.id)}
          className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left transition enabled:hover:border-neon-blue/60 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <span className={item.enabled ? 'text-neon-blue' : 'text-gray-600'}>{item.icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-bold text-white">{item.label}</span>
            <span className="block text-[9px] font-bold uppercase tracking-widest text-gray-500">
              {item.hint}
            </span>
          </span>
          {item.enabled ? (
            <ChevronIcon className="h-3.5 w-3.5 text-gray-500" />
          ) : (
            <LockIcon className="h-3.5 w-3.5 text-gray-600" />
          )}
        </button>
      ))}
    </div>
  );
}

function LostAccess({ onOtherMethods }: { onOtherMethods: () => void }) {
  return (
    <div className="space-y-2 text-center">
      <p className="flex items-center justify-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-gray-500">
        <LifebuoyIcon className="h-3.5 w-3.5 text-neon-blue" />
        ¿Perdiste el acceso?
      </p>
      <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-bold uppercase tracking-widest">
        <a href="/support" className="inline-flex items-center gap-1.5 text-neon-blue hover:underline">
          <LifebuoyIcon className="h-3 w-3" />
          Contacta soporte
        </a>
        <span className="text-gray-600">o</span>
        <button
          type="button"
          onClick={onOtherMethods}
          className="inline-flex items-center gap-1.5 text-neon-blue hover:underline"
        >
          <KeyIcon className="h-3 w-3" />
          Prueba otro método
        </button>
      </div>
    </div>
  );
}

function ShieldIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

function ShieldCheckIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function KeyIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <circle cx="7.5" cy="15.5" r="4.5" />
      <path d="m10.5 12.5 8-8" />
      <path d="m16 7 2 2" />
      <path d="m18.5 4.5 2 2" />
    </svg>
  );
}

function LockIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function LifebuoyIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="m5.6 5.6 3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9" />
    </svg>
  );
}

function MailIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}

function PhoneIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <rect x="7" y="2" width="10" height="20" rx="2" />
      <path d="M11 18h2" />
    </svg>
  );
}

function FingerprintIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <path d="M12 11a2 2 0 0 1 2 2c0 3-1 5-1 7" />
      <path d="M8 13a4 4 0 0 1 8 0c0 2-.5 4-.5 6" />
      <path d="M5 12a7 7 0 0 1 14 0c0 2-.4 4-.4 6" />
      <path d="M9 17c0-2 .5-3 .5-4" />
    </svg>
  );
}

function ChatIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <path d="M21 12a8 8 0 0 1-8 8H7l-4 3v-6a8 8 0 1 1 18-5z" />
      <path d="M8 12h.01M12 12h.01M16 12h.01" />
    </svg>
  );
}

function ChevronIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden>
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}
