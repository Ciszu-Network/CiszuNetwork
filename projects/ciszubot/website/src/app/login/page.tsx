'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SmartImage } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { oauthErrorMessage } from '@ciszunetwork/utils/oauth-messages';
import { oauthStartUrl } from '@ciszunetwork/utils/site-origin-client';
import { usePageTitle } from '@/lib/usePageTitle';
import { useClientI18n } from '@/hooks/useClientI18n';
import {
  AuthField,
  AuthSecondaryActions,
  AuthBenefitsPanel,
  CiszuIdBrand,
  OAuthProviders,
  useToast,
  useActivityGuard,
  RecaptchaGate,
  RecoveryOneUseNotice,
  TwoFactorGate,
  RememberSessionCheckbox,
  Icon,
  checkAccountDeletionGate,
} from '@ciszu/ui';
import QuickDocks from '@/components/molecules/QuickDocks';
import {
  describeDuration,
  evaluateRecoveryRequest,
  readRequestTimestamps,
  recordRecoveryRequest,
  writeRequestedAt,
  userErrorForEmailFailure,
} from '@ciszunetwork/utils';

const IconMail = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <polyline points="22,6 12,13 2,6" />
  </svg>
);

const IconLock = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);

const IconShield = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    <path d="M9 12l2 2 4-4" />
  </svg>
);

const IconCloud = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z" />
  </svg>
);

const IconGift = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="8" width="18" height="4" rx="1" />
    <path d="M12 8v13" />
    <path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
    <path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5" />
  </svg>
);

const LOGIN_BENEFITS = [
  {
    icon: <span className="w-full h-full text-neon-blue"><IconShield /></span>,
    title: 'Menos anuncios',
    description: 'Al iniciar sesión quitamos los anuncios de footer y reducimos la frecuencia del resto. Tu navegación, más limpia.',
  },
  {
    icon: <span className="w-full h-full text-neon-cyan"><IconCloud /></span>,
    title: 'Tus datos, siempre contigo',
    description: 'Preferencias, configuración y progreso guardados en la nube y sincronizados entre tus dispositivos.',
  },
  {
    icon: <span className="w-full h-full text-neon-pink"><IconGift /></span>,
    title: 'Recompensas y VIP futuro',
    description: 'Los usuarios registrados podrán optar a recompensas y, próximamente, a un rango VIP que quita los anuncios.',
  },
];

const LOGIN_FOOTER = 'Iniciar sesión es gratis. Usamos tus datos para personalizar anuncios y ofrecerte menos publicidad — consulta nuestras políticas en Ciszu Network.';

const LOGIN_BENEFITS_EN = [
  {
    icon: <span className="w-full h-full text-neon-blue"><IconShield /></span>,
    title: 'Fewer ads',
    description: 'Signing in removes footer ads and reduces the frequency of the rest. Cleaner browsing.',
  },
  {
    icon: <span className="w-full h-full text-neon-cyan"><IconCloud /></span>,
    title: 'Your data, always with you',
    description: 'Preferences, settings and progress saved in the cloud and synced across your devices.',
  },
  {
    icon: <span className="w-full h-full text-neon-pink"><IconGift /></span>,
    title: 'Rewards and future VIP',
    description: 'Registered users can opt into rewards and, soon, a VIP tier that removes ads.',
  },
];

const LOGIN_FOOTER_EN = 'Signing in is free. We use your data to personalise ads and show you less advertising — see our policies on Ciszu Network.';

const IconUser = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const CISZU_ISOTYPE = 'projects/ciszu/content/logos/images/outline/isotype/color/ciszu_logo_isotipo_outline_zwhite_ccolor.svg';
const BOT_ISOTYPE = 'projects/ciszubot/content/logos/images/samples/circle/ciszubot_logo_isotipo_color_circle.png';

export default function LoginPage() {
  usePageTitle('LOGIN');
  const router = useRouter();
  // Sesión ya activa: no permitir volver a entrar al formulario de auth.
  useEffect(() => {
    let active = true;
    
    supabase.auth.getSession()
      .then(async ({ data }) => {
        if (!active || !data.session) return;
        const gate = await checkAccountDeletionGate(supabase);
        if (!active) return;
        if (gate.pending && gate.token) {
          setTwoFactor(null);
          setRecovery({ token: gate.token, email: gate.email });
          return;
        }
        if (gate.deleted) {
          await supabase.auth.signOut().catch(() => undefined);
          setError('Esta cuenta fue eliminada y ya no está disponible.');
          return;
        }
        const params = new URLSearchParams(window.location.search);
        const next = params.get('next') || '';
        const target = next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login') && !next.startsWith('/register') ? next : '/dashboard';
        router.replace(target);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [router]);

  const { dict, lang } = useClientI18n();
  const isEn = lang.startsWith('en');
  const t = dict.loginPage;
  const { begin: beginActivity, end: endActivity } = useActivityGuard();
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [forgot, setForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');

  // Guard de acciones no recuperables: login con contenido → no navegar sin aviso.
  useEffect(() => {
    const hasInput = form.identifier.trim().length > 0 || form.password.length > 0;
    if (hasInput) beginActivity('auth-form');
    else endActivity('auth-form');
  }, [form, beginActivity, endActivity]);
  useEffect(() => {
    return () => endActivity('auth-form');
  }, [endActivity]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  // El token de v2 es de un solo uso: cada envío fallido reinicia el widget.
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [captchaV2, setCaptchaV2] = useState<string | null>(null);
  const v3ExecutorRef = useRef<(() => Promise<string | null>) | null>(null);
  // Sesión a medio autenticar: la contraseña ya es válida pero falta la clave 2FA.
  const [twoFactor, setTwoFactor] = useState<{ token: string; email: string; mode?: 'password' | 'oauth' } | null>(null);
  // Destino interno tras completar el login (p. ej. /login?next=/settings).
  const [nextPath, setNextPath] = useState('/dashboard');
  useEffect(() => {
    try {
      const raw = new URLSearchParams(window.location.search).get('next') || '';
      if (raw.startsWith('/') && !raw.startsWith('//')) setNextPath(raw);
    } catch {
      // sin URL
    }
  }, []);
  useEffect(() => {
    try {
      if (twoFactor) {
        window.localStorage.setItem('ciszu-auth-pending', '1');
        document.body.classList.add('auth-gate-active');
      } else {
        document.body.classList.remove('auth-gate-active');
      }
    } catch {
      // sin storage
    }
    return () => {
      try {
        document.body.classList.remove('auth-gate-active');
      } catch {
        // sin storage
      }
    };
  }, [twoFactor]);
  const [oauthProvider, setOauthProvider] = useState('google');
  const [authNotice, setAuthNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  // Cuenta en suspensión de eliminación: se bloquea hasta aceptar (o rechazar y salir).
  const [recovery, setRecovery] = useState<{ token: string; email: string } | null>(null);
  const { toast } = useToast();

  // OAuth: Google y GitHub pasan por el proxy propio (CISZU ID) en el host activo.
  const handleOAuth = async (provider: string) => {
    endActivity('auth-form');
    const normalized = provider.toLowerCase();
    const oauthProvider = normalized.includes('google')
      ? 'google'
      : normalized.includes('github')
        ? 'github'
        : null;
    if (oauthProvider) {
      window.location.href = await oauthStartUrl({ site: 'ciszubot', provider: oauthProvider });
      return;
    }
    toast(`${provider} estará disponible en la beta soon. Usa Discord o CISZU ID por ahora.`, 'warning');
  };

  // Vuelta del proxy OAuth y del enlace de verificación de correo.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const oauthError = params.get('oauth_error');
    if (oauthError) toast(oauthErrorMessage(oauthError), 'error');
    const authErrorCode = params.get('error_code') || params.get('error') || hashParams.get('error_code') || hashParams.get('error');
    if (authErrorCode) {
      const expired = authErrorCode === 'otp_expired' || authErrorCode === 'access_denied';
      const message = expired
        ? 'El enlace de verificación caducó o ya fue utilizado. Si tu cuenta ya está verificada, inicia sesión; si no, solicita un nuevo código en el registro.'
        : (params.get('error_description') || hashParams.get('error_description') || 'No se pudo verificar el correo. Inténtalo de nuevo.');
      toast(message, 'error');
      setAuthNotice({ type: 'error', text: message });
    }
    const registered = params.get('registered') === '1';
    if (registered) {
      const message = 'Cuenta creada y verificada. Revisa tu correo: te enviamos la confirmación de tu cuenta. Ya puedes iniciar sesión.';
      toast(message, 'success');
      setAuthNotice({ type: 'success', text: message });
    }
    const verified = !authErrorCode && (params.get('verified') === '1' || hashParams.get('type') === 'signup');
    if (verified) {
      const message = 'Correo verificado correctamente. Ya puedes iniciar sesión.';
      toast(message, 'success');
      setAuthNotice({ type: 'success', text: message });
      void supabase.auth.signOut().catch(() => {});
    }
    if (authErrorCode || registered || verified || hashParams.has('access_token') || hashParams.has('error')) {
      params.delete('error');
      params.delete('error_code');
      params.delete('error_description');
      params.delete('verified');
      params.delete('registered');
      params.delete('code');
      window.history.replaceState({}, '', `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`);
    }
    const oauthTicket = params.get('oauth_ticket');
    if (!oauthTicket) return;
    setOauthProvider((params.get('oauth_provider') || 'google').toLowerCase());
    params.delete('oauth_ticket');
    params.delete('oauth_provider');
    window.history.replaceState({}, '', `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`);
    // Sin sesión: el ticket se canjea solo después de captcha + MFA + staff.
    setTwoFactor({ token: oauthTicket, email: '', mode: 'oauth' });
  }, []);

  // Sesiones duales e INDEPENDIENTES: cada una se verifica contra su propia
  // fuente (Discord = cookie HMAC vía API; CISZU ID = Supabase). Antes se
  // mostraba "CISZU ID conectado" con solo la sesión de Discord (falso positivo).
  const [discord, setDiscord] = useState<{ name: string | null } | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/session', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j: { session?: { name?: string | null } | null }) => {
        if (!cancelled) setDiscord(j.session ? { name: j.session.name ?? null } : null);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const [ciszuEmail, setCiszuEmail] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (!cancelled) setCiszuEmail(data.session?.user?.email ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setCiszuEmail(session?.user?.email ?? null);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const discordConnected = Boolean(discord);
  const ciszuConnected = Boolean(ciszuEmail);
  const bothConnected = discordConnected && ciszuConnected;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
    if (error) setError(null);
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!form.identifier.trim()) next.identifier = 'Introduce tu email o @usuario';
    if (!form.password) next.password = 'La contraseña es obligatoria';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!validate()) return;
    setLoading(true);
    try {
      // Token de reCAPTCHA fresco (caduca en 2 minutos): se pide justo antes
      // de enviar. v2 (checkbox visible) + v3 (invisible).
      const v3Token = (await v3ExecutorRef.current?.()) ?? null;
      if (!captchaV2) {
        throw new Error('Debes completar el reCAPTCHA');
      }
      const verifyRes = await fetch('/api/verify-recaptcha', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ v2Token: captchaV2, v3Token: v3Token ?? undefined, action: 'login' }),
      });
      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyData.success) {
        throw new Error(verifyData.error || 'Verificación de reCAPTCHA fallida');
      }

      let emailToUse = form.identifier.trim();

      if (emailToUse && !emailToUse.includes('@')) {
        const username = emailToUse.replace(/^@/, '');
        const res = await fetch('/api/auth/resolve-username', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || typeof data.email !== 'string') {
          throw new Error(`El usuario @${username} no fue encontrado.`);
        }
        emailToUse = data.email;
      }

      const loginRes = await fetch('/api/auth/service/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: emailToUse, password: form.password }),
        });
        const loginData = (await loginRes.json().catch(() => ({}))) as { ticket?: string; error?: string };
        if (!loginRes.ok || !loginData.ticket) {
          if (loginData.error === 'rate_limited') throw new Error('Demasiados intentos seguidos. Espera un minuto.');
          throw new Error('Credenciales inválidas. Verifica tu usuario/email y contraseña.');
        }
        // Sin sesión todavía: el gate verificará MFA/staff y el ticket se
        // canjea por la sesión solo al final.
        setTwoFactor({ token: loginData.ticket, email: emailToUse, mode: 'password' });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo iniciar sesión. Intenta de nuevo.'
      );
      setCaptchaResetKey((k) => k + 1);
      setCaptchaV2(null);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!forgotEmail.trim() || !/^\S+@\S+\.\S+$/.test(forgotEmail.trim())) {
      setErrors((prev) => ({ ...prev, email: 'Introduce un email válido' }));
      return;
    }
    // Hay que esperar 12 horas si se piden demasiados enlaces seguidos.
    const policy = evaluateRecoveryRequest({ timestamps: readRequestTimestamps() });
    if (!policy.allowed) {
      setError(`Demasiadas peticiones de enlace. Vuelve a intentarlo en ${describeDuration(policy.waitMs)}.`);
      return;
    }
    setLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) throw resetError;
      // Se registra la petición y su hora: permite aplicar las 12 h y calcular
      // después en /reset-password el instante exacto en que el enlace caducó.
      recordRecoveryRequest();
      writeRequestedAt();
      setSent(true);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'No se pudo enviar el enlace';
      setError(userErrorForEmailFailure(raw) ?? raw);
    } finally {
      setLoading(false);
    }
  };

  /** Acepta la recuperación (no podrá eliminar en 30 días) y entra. */
  const acceptRecovery = async () => {
    if (!recovery) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/account/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${recovery.token}` },
        body: JSON.stringify({ accept: true }),
      });
      const data = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (!res.ok || data.success !== true) throw new Error(data.error || 'No pudimos recuperar la cuenta.');
      setRecovery(null);
      router.replace(nextPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos recuperar la cuenta.');
      setRecovery(null);
      void supabase.auth.signOut();
    } finally {
      setLoading(false);
    }
  };

  /** Rechaza la recuperación: no se otorga y se cierra la sesión. */
  const rejectRecovery = async () => {
    setRecovery(null);
    await supabase.auth.signOut().catch(() => {});
    setError('No recuperaste la cuenta. Vuelve a iniciar sesión si cambias de opinión (dentro de los 15 días).');
  };

  // {t.accountDeleted}: se bloquea hasta confirmar (o rechazar) la recuperación.
  if (recovery) {
    return (
      <div className="bg-bg min-h-[calc(100vh-60px)] relative overflow-hidden pb-24">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[900px] h-[900px] rounded-full bg-red-500/10 blur-[160px] pointer-events-none" />
        <div className="max-w-md mx-auto px-4 pt-24 relative">
          <div className="p-6 md:p-8 bg-surface border border-red-500/30 rounded-[2rem] shadow-2xl backdrop-blur-3xl text-center space-y-4">
            <p className="font-header text-lg font-black uppercase tracking-wide text-red-400">{t.accountDeleted}</p>
            <p className="text-sm text-muted leading-relaxed">
              Esta cuenta está en suspensión de eliminación. Puedes recuperarla ahora: al recuperarla
              aceptas que <strong className="text-ink">{t.deleteWarning}</strong>.
              Si rechazas, no se te otorga la recuperación y se cierra la sesión.
            </p>
            {error && <p className="text-red-400 text-[11px] font-bold">{error}</p>}
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={acceptRecovery}
                disabled={loading}
                className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-white disabled:opacity-50"
              >
                {t.recoverMyAccount}
              </button>
              <button
                type="button"
                onClick={rejectRecovery}
                disabled={loading}
                className="inline-flex items-center justify-center rounded-xl border border-border px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-muted hover:text-ink disabled:opacity-50"
              >
                {t.noSignOut}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Pantalla de verificación en dos pasos: se muestra en lugar del formulario.
  if (twoFactor) {
    return (
      <div className="bg-bg min-h-[calc(100vh-60px)] relative overflow-hidden pb-24">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[900px] h-[900px] rounded-full bg-[#5865F2]/10 blur-[160px] pointer-events-none" />
        <div className="max-w-md mx-auto px-4 pt-24 relative">
          <div className="p-6 md:p-8 bg-surface border border-border rounded-[2rem] shadow-2xl backdrop-blur-3xl">
            <TwoFactorGate
              ticket={twoFactor.token}
              email={twoFactor.email}
              siteName="CiszuBot"
              oauth={twoFactor.mode === 'oauth'}
              captchaSiteKeyV2={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V2_CISZUBOT || ''}
              captchaSiteKeyV3={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V3_CISZUBOT || ''}
              onVerified={async (tokenHash?: string) => {
                if (tokenHash) {
                  try { window.localStorage.setItem('ciszu-auth-pending', '1'); } catch {}
                  const { error: verifyError } = await supabase.auth.verifyOtp({ type: 'magiclink', token_hash: tokenHash });
                  if (verifyError) {
                    try { window.localStorage.removeItem('ciszu-auth-pending'); } catch {}
                    toast(verifyError.message, 'error');
                    setTwoFactor(null);
                    return;
                  }
                }
                try { window.localStorage.removeItem('ciszu-auth-pending'); } catch {}
                const deletionGate = await checkAccountDeletionGate(supabase);
                if (deletionGate.pending && deletionGate.token) {
                  setTwoFactor(null);
                  setRecovery({ token: deletionGate.token, email: deletionGate.email });
                  return;
                }
                if (deletionGate.deleted) {
                  await supabase.auth.signOut().catch(() => undefined);
                  setTwoFactor(null);
                  setError('Esta cuenta fue eliminada y ya no está disponible.');
                  return;
                }
                router.replace(nextPath); }}
              onCancel={() => {
                try { window.localStorage.removeItem('ciszu-auth-pending'); } catch {}
                setTwoFactor(null);
                void supabase.auth.signOut();
                setError('Verificación cancelada. Vuelve a iniciar sesión cuando tengas la clave.');
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-bg min-h-[calc(100vh-60px)] relative overflow-hidden pb-24">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[900px] h-[900px] rounded-full bg-[#5865F2]/10 blur-[160px] pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-[600px] h-[600px] rounded-full bg-neon-blue/10 blur-[140px] pointer-events-none" />

      <div className="pt-14 mb-10 px-4">
        <CiszuIdBrand
          ciszuIsotype={<SmartImage src={CISZU_ISOTYPE} alt={t.brandId} width={40} height={40} className="w-9 h-9" />}
          appIsotype={<SmartImage src={BOT_ISOTYPE} alt="CiszuBot" width={40} height={40} className="w-9 h-9 rounded-full" />}
          ciszuHref="https://www.ciszu.run.place"
          appHref="/"
          title={t.brandIdUpper}
          subtitle={isEn ? 'Sign in to CiszuBot with CISZU ID' : 'Inicia sesión en CiszuBot con CISZU ID'}
        />
      </div>

      <div className="max-w-5xl mx-auto px-4 relative grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-6 lg:gap-10 items-start">
        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-[#5865F2] to-neon-blue rounded-[2rem] blur opacity-20 transition duration-500" />
          <div className="relative p-6 md:p-8 bg-surface border border-border rounded-[2rem] shadow-2xl space-y-6 backdrop-blur-3xl">
            {authNotice && (
              <div
                role="status"
                className={`flex items-start gap-3 rounded-2xl border p-4 text-[11px] font-bold leading-relaxed ${authNotice.type === 'error' ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}`}
              >
                <span className="flex-1">{authNotice.text}</span>
                <button type="button" onClick={() => setAuthNotice(null)} aria-label={isEn ? 'Close notice' : 'Cerrar aviso'} className="shrink-0 text-white/50 hover:text-white">✕</button>
              </div>
            )}
            {/* Paneles de sesión duales (estado real de cada una) */}
            <div className="mb-1 grid gap-2 sm:grid-cols-2">
              <div
                className={`rounded-xl border px-3 py-2.5 text-[11px] font-bold ${discordConnected ? 'border-[#5865F2]/40 bg-[#5865F2]/10 text-[#8ea1ff]' : 'border-amber-400/30 bg-amber-400/10 text-amber-400'}`}
              >
                <span className="block text-[9px] font-black uppercase tracking-widest opacity-70">
                  {t.discordPanelTitle}
                </span>
                {discordConnected
                  ? t.discordConnectedChip.replace('{name}', discord?.name ?? 'Discord')
                  : t.discordPanelDesc}
              </div>
              <div
                className={`rounded-xl border px-3 py-2.5 text-[11px] font-bold ${ciszuConnected ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-400' : 'border-amber-400/30 bg-amber-400/10 text-amber-400'}`}
              >
                <span className="block text-[9px] font-black uppercase tracking-widest opacity-70">
                  {t.ciszuPanelTitle}
                </span>
                {ciszuConnected ? `${t.ciszuConnectedAs} ${ciszuEmail}` : t.ciszuPanelDesc}
              </div>
            </div>
            {bothConnected && (
              <div className="rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-center text-[11px] font-black uppercase tracking-widest text-emerald-400">
                {t.controlTotal}
              </div>
            )}

            {ciszuConnected ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
                  <p className="text-emerald-400 text-xs font-bold">
                    {t.ciszuConnectedAs} {ciszuEmail}
                  </p>
                </div>
                <Link
                  href="/settings"
                  className="flex items-center justify-center rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-white"
                >
                  {dict.dashboardPage.openSettings}
                </Link>
                <Link
                  href="/dashboard"
                  className="flex items-center justify-center rounded-xl border border-border px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-muted hover:text-ink"
                >
                  {dict.dashboardPage.openDashboard}
                </Link>
                {!discordConnected && (
                  <a
                    href="/api/auth/discord"
                    className="flex items-center justify-center gap-2 rounded-xl bg-[#5865F2] px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-white transition hover:bg-[#4752c4] active:scale-95"
                  >
                    <Icon name="discord" size={15} className="[&>g]:fill-current" />
                    {isEn ? 'Connect Discord OAuth' : 'Conectar Discord OAuth'}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => void supabase.auth.signOut()}
                  className="flex w-full items-center justify-center rounded-xl border border-red-500/30 px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-red-400"
                >
                  {dict.dashboardPage.signOutCiszu}
                </button>
              </div>
            ) :
            forgot ? (
              <form onSubmit={handleForgotSubmit} className="space-y-5">
                <div className="text-center space-y-2">
                  <h3 className="text-white font-black uppercase tracking-widest text-sm">{t.recoverIdentity}</h3>
                  <p className="text-gray-400 text-[10px] font-bold">{t.recoverDesc}</p>
                </div>
                <AuthField
                  label={t.emailLabel}
                  name="email"
                  icon={<span className="w-full h-full text-neon-blue"><IconMail /></span>}
                  type="email"
                  placeholder={t.phEmail}
                  required
                  autoComplete="email"
                  value={forgotEmail}
                  onChange={(e) => { setForgotEmail(e.target.value); setErrors((prev) => ({ ...prev, email: '' })); }}
                  error={errors.email}
                  requirements={isEn ? ['Valid email format (e.g. name@domain.com)', 'Must be the registered CISZU ID account'] : ['Formato de email válido (p. ej. nombre@dominio.com)', 'Debe ser la cuenta CISZU ID registrada']}
                />
                <RecoveryOneUseNotice />
                {error && <p className="text-red-400 text-[11px] font-bold">{error}</p>}
                {sent ? (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
                    <p className="text-emerald-400 text-xs font-bold">{t.linkSent}</p>
                    <p className="text-gray-400 text-[10px] font-bold mt-1">{t.linkSentDesc}</p>
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 rounded-xl btn-primary font-header font-black uppercase tracking-widest text-xs disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
                  >
                    {loading ? (isEn ? 'SENDING…' : 'ENVIANDO…') : (isEn ? 'SEND LINK' : 'ENVIAR ENLACE')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { setForgot(false); setSent(false); setError(null); }}
                  className="w-full text-[10px] text-gray-500 font-bold uppercase tracking-widest hover:text-white transition-all cursor-pointer"
                >
                  {t.backToLogin}
                </button>
              </form>
            ) : (
              <>
                <OAuthProviders
                  showDiscord
                  renderDiscord={() => (
                    discordConnected ? (
                      <div className="w-full rounded-xl border border-[#5865F2]/40 bg-[#5865F2]/10 px-4 py-3 text-center text-xs font-bold text-[#8ea1ff]">
                        {t.discordConnectedChip.replace('{name}', discord?.name ?? 'Discord')}
                      </div>
                    ) : (
                    <a
                      href="/api/auth/discord"
                      className="w-full flex items-center justify-center gap-3 py-3.5 rounded-xl bg-[#5865F2] text-white font-header font-bold text-sm hover:bg-[#4752c4] hover:-translate-y-0.5 transition-all shadow-[0_8px_22px_-8px_rgba(88,101,242,0.7)] active:scale-95"
                    >
                      <span className="w-5 h-5">
                        <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor">
                          <path d="M20.317 4.3698a19.7913 19.7913 0 0 0-4.8851-1.5152.0741.0741 0 0 0-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 0 0-.0785-.037 19.7363 19.7363 0 0 0-4.8852 1.515.0699.0699 0 0 0-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 0 0 .0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 0 0 .0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 0 0-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 0 1-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 0 1 .0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 0 1 .0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 0 1-.0066.1276 12.2986 12.2986 0 0 1-1.873.8914.0766.0766 0 0 0-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 0 0 .0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 0 0 .0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 0 0-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189z" />
                        </svg>
                      </span>
                      {t.continueDiscord}
                    </a>
                    )
                    )
                  }
                  onSelect={handleOAuth}
                />

                {process.env.NODE_ENV === 'development' && (
                  <a
                    href="/api/auth/dev-login"
                    className="flex w-full items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 font-header text-xs font-black uppercase tracking-widest text-emerald-400 transition hover:bg-emerald-400/20"
                  >
                    {isEn ? 'Enter local mode (no Discord)' : 'Entrar en modo local (sin Discord)'}
                  </a>
                )}

                <div className="flex items-center gap-3">
                  <span className="h-px flex-1 bg-border" />
                  <span className="text-[9px] font-black uppercase tracking-widest text-faint">{t.orWithCiszuId}</span>
                  <span className="h-px flex-1 bg-border" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  <AuthField
                    label={t.emailOrUser}
                    name="identifier"
                    icon={<span className="w-full h-full text-neon-blue"><IconUser /></span>}
                    type="text"
                    placeholder={t.phEmailOrUser}
                    autoComplete="username"
                    required
                    value={form.identifier}
                    onChange={handleChange}
                    error={errors.identifier}
                    requirements={isEn ? ['Account email or username starting with @', 'The username is automatically resolved to its email'] : ['Email de la cuenta o nombre de usuario precedido de @', 'El usuario se resuelve automáticamente a su email']}
                  />
                  <AuthField
                    label={t.passwordLabel}
                    name="password"
                    icon={<span className="w-full h-full text-neon-blue"><IconLock /></span>}
                    type="password"
                    placeholder="••••••••"
                    autoComplete="current-password"
                    required
                    value={form.password}
                    onChange={handleChange}
                    error={errors.password}
                  />

                  <RememberSessionCheckbox site="ciszubot" />

                  {error && <p className="text-red-400 text-[11px] font-bold px-1">{error}</p>}

                  <RecaptchaGate
                    enterprise={false}
                    siteKeyV2={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V2_CISZUBOT || ''}
                    siteKeyV3={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V3_CISZUBOT || ''}
                    action="login"
                    onV2Token={setCaptchaV2}
                    v3ExecutorRef={v3ExecutorRef}
                    resetKey={captchaResetKey}
                  />

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 rounded-xl btn-primary font-header font-black uppercase tracking-widest text-xs disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
                  >
                    {loading ? (isEn ? 'Processing...' : 'Procesando...') : (isEn ? 'Sign in' : 'Iniciar sesión')}
                  </button>
                </form>

                <OAuthProviders
                  onSelect={handleOAuth}
                />

                <AuthSecondaryActions
                  mode="login"
                  onForgotPassword={() => setForgot(true)}
                  registerHref="/register"
                   supportHref="/support"
                  linkClass="text-neon-blue hover:text-white transition-colors underline decoration-neon-blue/30 underline-offset-8"
                />
              </>
            )}
          </div>
        </div>

        {/* Lomo central del libro (solo escritorio) */}
        <div className="relative hidden lg:block self-stretch">
          <div className="absolute inset-y-2 left-0 w-px bg-gradient-to-b from-[#5865F2]/50 via-white/10 to-neon-blue/50" />
          <div className="absolute inset-y-2 -left-1.5 w-3 rounded-full opacity-50 bg-gradient-to-b from-[#5865F2] to-neon-blue blur-[1px]" />
        </div>

        {/* Página derecha: beneficios */}
        <AuthBenefitsPanel
          badge="CISZU ID"
          title={t.whyLogin}
          items={isEn ? LOGIN_BENEFITS_EN : LOGIN_BENEFITS}
          footerNote={isEn ? LOGIN_FOOTER_EN : LOGIN_FOOTER}
          accent="#38bdf8"
          accentAlt="#ff33cc"
        />
      </div>

      <QuickDocks />
    </div>
  );
}