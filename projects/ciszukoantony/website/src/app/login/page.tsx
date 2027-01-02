'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { assetResolver } from '@ciszunetwork/cdn';
import { supabase } from '@/config/supabase';
import { oauthErrorMessage } from '@ciszunetwork/utils/oauth-messages';
import { oauthStartUrl } from '@ciszunetwork/utils/site-origin-client';
import { useAppStore } from '@/store';
import { usePageTitle } from '@/lib/usePageTitle';
import { useDict } from '@/components/providers/I18nProvider';
import {
  AuthBenefitsPanel,
  AuthField,
  AuthSecondaryActions,
  CiszuIdBrand,
  OAuthProviders,
  useToast,
  useActivityGuard,
  RecaptchaGate,
  RecoveryOneUseNotice,
  TwoFactorGate,
  RememberSessionCheckbox,
  checkAccountDeletionGate,
} from '@ciszu/ui';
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

const CISZU_ISOTYPE = assetResolver.resolve('projects/ciszu/content/logos/images/outline/isotype/color/ciszu_logo_isotipo_outline_zwhite_ccolor.svg');
const ANTONY_ISOTYPE = assetResolver.resolve('projects/ciszukoantony/content/logos/images/outline/isotype/color/ciszuko_logo_isotipo_outline_zwhite_ccolor.ai.svg');

export default function LoginPage() {
  usePageTitle('LOGIN');
  const dict = useDict();
  const user = useAppStore((s) => s.user);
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
          setLocalError('Esta cuenta fue eliminada y ya no está disponible.');
          return;
        }
        const params = new URLSearchParams(window.location.search);
        const next = params.get('next') || '';
        const target = next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login') && !next.startsWith('/register') ? next : '/';
        router.replace(target);
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [router]);

  const { begin: beginActivity, end: endActivity } = useActivityGuard();
  const [form, setForm] = useState({ email: '', password: '' });
  const [forgot, setForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');

  // Guard de acciones no recuperables: login con contenido → no navegar sin aviso.
  React.useEffect(() => {
    const hasInput = form.email.trim().length > 0 || form.password.length > 0;
    if (hasInput) beginActivity('auth-form');
    else endActivity('auth-form');
  }, [form, beginActivity, endActivity]);
  React.useEffect(() => {
    return () => endActivity('auth-form');
     
  }, []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  // El token de v2 es de un solo uso: cada envío fallido reinicia el widget.
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [captchaV2, setCaptchaV2] = useState<string | null>(null);
  const v3ExecutorRef = React.useRef<(() => Promise<string | null>) | null>(null);
  // Sesión a medio autenticar: la contraseña ya es válida pero falta la clave 2FA.
  const [twoFactor, setTwoFactor] = useState<{ token: string; email: string; mode?: 'password' | 'oauth' } | null>(null);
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
      window.location.href = await oauthStartUrl({ site: 'ciszukoantony', provider: oauthProvider });
      return;
    }
    toast(`OAuth de ${provider} disponible en futura versión beta`, 'warning');
  };

  // Vuelta del proxy OAuth y del enlace de verificación de correo.
  React.useEffect(() => {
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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setErrors(prev => ({ ...prev, [e.target.name]: '' }));
    setLocalError(null);
  };

  React.useEffect(() => {
    // Ya no se redirige automáticamente: la seguridad se completa en el login.
    if (!user) return;
  }, [user]);

  const validate = () => {
    const next: Record<string, string> = {};
    if (!form.email.trim()) next.email = 'Este campo es obligatorio';
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = 'Formato de email inválido (requiere @)';
    if (!form.password) next.password = 'La contraseña es obligatoria';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!validate()) return;
    setLoading(true);
    try {
      // Token de reCAPTCHA fresco (caduca en 2 minutos): se pide justo antes
      // de enviar. En Enterprise el executor es el que genera el token.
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

      const loginRes = await fetch('/api/auth/service/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: form.email.trim(), password: form.password }),
        });
        const loginData = (await loginRes.json().catch(() => ({}))) as { ticket?: string; error?: string };
        if (!loginRes.ok || !loginData.ticket) {
          if (loginData.error === 'rate_limited') throw new Error('Demasiados intentos seguidos. Espera un minuto.');
          throw new Error('Credenciales inválidas. Verifica tu usuario/email y contraseña.');
        }
        // Sin sesión todavía: el gate verificará MFA/staff y el ticket se
        // canjea por la sesión solo al final.
        setTwoFactor({ token: loginData.ticket, email: form.email.trim(), mode: 'password' });
    } catch (err: any) {
      console.error('[LOGIN ERROR]:', err);
      setLocalError(err.message || 'Error desconocido al iniciar sesión');
      setCaptchaResetKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!forgotEmail.trim() || !/^\S+@\S+\.\S+$/.test(forgotEmail.trim())) {
      setErrors(prev => ({ ...prev, email: 'Introduce un email válido' }));
      return;
    }
    // Hay que esperar 12 horas si se piden demasiados enlaces seguidos.
    const policy = evaluateRecoveryRequest({ timestamps: readRequestTimestamps() });
    if (!policy.allowed) {
      setLocalError(`Demasiadas peticiones de enlace. Vuelve a intentarlo en ${describeDuration(policy.waitMs)}.`);
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      // Se registra la petición y su hora: permite aplicar las 12 h y calcular
      // después en /reset-password el instante exacto en que el enlace caducó.
      recordRecoveryRequest();
      writeRequestedAt();
      setSent(true);
    } catch (err: any) {
      console.error('[FORGOT ERROR]:', err);
      const raw = err.message || 'No se pudo enviar el enlace';
      setLocalError(userErrorForEmailFailure(raw) ?? raw);
    } finally {
      setLoading(false);
    }
  };

  /** Acepta la recuperación (no podrá eliminar en 30 días) y entra. */
  const acceptRecovery = async () => {
    if (!recovery) return;
    setLocalError(null);
    try {
      const res = await fetch('/api/auth/account/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${recovery.token}` },
        body: JSON.stringify({ accept: true }),
      });
      const payload = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (!res.ok || payload.success !== true) throw new Error(payload.error || 'No pudimos recuperar la cuenta.');
      setRecovery(null);
      router.replace('/');
    } catch (err: any) {
      setLocalError(err?.message || 'No pudimos recuperar la cuenta.');
      setRecovery(null);
      void supabase.auth.signOut();
    }
  };

  /** Rechaza la recuperación: no se otorga y se cierra la sesión. */
  const rejectRecovery = async () => {
    setRecovery(null);
    await supabase.auth.signOut().catch(() => {});
    setLocalError('No recuperaste la cuenta. Vuelve a iniciar sesión si cambias de opinión (dentro de los 15 días).');
  };

  // {dict.auth.accountDeleted}: se bloquea hasta confirmar (o rechazar) la recuperación.
  if (recovery) {
    return (
      <div className="min-h-screen pt-28 pb-20 px-4 relative overflow-hidden">
        <div className="max-w-md mx-auto relative">
          <div className="p-6 md:p-8 bg-surface border border-red-500/30 rounded-[2rem] shadow-2xl backdrop-blur-3xl text-center space-y-4">
            <p className="font-header text-lg font-black uppercase tracking-wide text-red-400">{dict.auth.accountDeleted}</p>
            <p className="text-sm text-muted leading-relaxed">
              Esta cuenta está en suspensión de eliminación. Puedes recuperarla ahora: al recuperarla
              aceptas que <strong className="text-ink">{dict.auth.deleteWarning}</strong>.
              Si rechazas, no se te otorga la recuperación y se cierra la sesión.
            </p>
            {localError && <p className="text-red-400 text-[11px] font-bold">{localError}</p>}
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={acceptRecovery}
                className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-white"
              >
                {dict.auth.recoverMyAccount}
              </button>
              <button
                type="button"
                onClick={rejectRecovery}
                className="inline-flex items-center justify-center rounded-xl border border-border px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-muted hover:text-ink"
              >
                {dict.auth.noSignOut}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Pantalla de verificación en dos pasos: sustituye al formulario de acceso.
  if (twoFactor) {
    return (
      <div className="min-h-screen pt-28 pb-20 px-4 relative overflow-hidden">
        <div className="max-w-md mx-auto relative">
          <div className="p-6 md:p-8 bg-doc-dark border border-white/10 rounded-3xl shadow-2xl backdrop-blur-3xl">
            <TwoFactorGate
              ticket={twoFactor.token}
              email={twoFactor.email}
              siteName="Ciszuko Antony"
              oauth={twoFactor.mode === 'oauth'}
              captchaSiteKeyV2={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V2_CISZUKOANTONY || ''}
              captchaSiteKeyV3={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V3_CISZUKOANTONY || ''}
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
                  setLocalError('Esta cuenta fue eliminada y ya no está disponible.');
                  return;
                }
                router.push('/'); }}
              onCancel={() => {
                try { window.localStorage.removeItem('ciszu-auth-pending'); } catch {}
                setTwoFactor(null);
                void supabase.auth.signOut();
                setLocalError('Verificación cancelada. Vuelve a iniciar sesión cuando tengas la clave.');
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-28 pb-20 px-4 relative overflow-hidden">
      <div className="mb-10">
        <CiszuIdBrand
          ciszuIsotype={
            <Image src={CISZU_ISOTYPE} alt={dict.auth.brandId} width={40} height={40} className="w-9 h-9" />
          }
          appIsotype={
            <Image src={ANTONY_ISOTYPE} alt={dict.auth.appName} width={40} height={40} className="w-9 h-9" />
          }
          ciszuHref="https://www.ciszu.run.place"
          appHref="/"
          title={dict.auth.brandIdUpper}
          subtitle={dict.auth.loginSubtitleFull}
        />
      </div>
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-6 lg:gap-10 items-start">
        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink rounded-3xl blur opacity-20 transition duration-500 group-hover:opacity-40" />
          <div className="relative p-7 md:p-8 bg-doc-dark border border-white/10 rounded-3xl shadow-2xl space-y-6 backdrop-blur-3xl">
            {authNotice && (
              <div
                role="status"
                className={`flex items-start gap-3 rounded-2xl border p-4 text-[11px] font-bold leading-relaxed ${authNotice.type === 'error' ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}`}
              >
                <span className="flex-1">{authNotice.text}</span>
                <button type="button" onClick={() => setAuthNotice(null)} aria-label="Cerrar aviso" className="shrink-0 text-white/50 hover:text-white">✕</button>
              </div>
            )}
            {forgot ? (
              <form onSubmit={handleForgotSubmit} className="space-y-5">
                <div className="text-center space-y-2">
                  <h3 className="text-white font-black uppercase tracking-widest text-sm">{dict.auth.resetTitle}</h3>
                  <p className="text-gray-400 text-[10px] font-bold">{dict.auth.resetSubtitle}</p>
                </div>
                <AuthField
                  label={dict.auth.emailLabel}
                  name="email"
                  icon={<span className="w-full h-full text-neon-blue"><IconMail /></span>}
                  type="email"
                  placeholder={dict.auth.emailPlaceholder}
                  required
                  autoComplete="email"
                  value={forgotEmail}
                  onChange={(e) => { setForgotEmail(e.target.value); setErrors(prev => ({ ...prev, email: '' })); }}
                  error={errors.email}
                  requirements={[dict.auth.reqFormat, dict.auth.reqRegistered]}
                />
                <RecoveryOneUseNotice />
                {localError && <p className="text-red-400 text-[11px] font-bold">{localError}</p>}
                {sent ? (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
                    <p className="text-emerald-400 text-xs font-bold">{dict.auth.linkSent}</p>
                    <p className="text-gray-400 text-[10px] font-bold mt-1">{dict.auth.linkSentBody}</p>
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink text-white font-header font-black uppercase tracking-widest text-sm shadow-[0_0_20px_rgba(61,106,223,0.35)] transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {loading ? 'ENVIANDO…' : 'ENVIAR ENLACE'}
                  </button>
                )}
                <button type="button" onClick={() => { setForgot(false); setSent(false); setLocalError(null); }}
                  className="w-full text-[10px] text-gray-500 font-bold uppercase tracking-widest hover:text-white transition-all cursor-pointer">
                  {dict.auth.backToLogin}
                </button>
              </form>
            ) : (
              <>
                <form onSubmit={handleSubmit} className="space-y-5">
                  <AuthField
                    label="Email"
                    name="email"
                    icon={<span className="w-full h-full text-neon-blue"><IconMail /></span>}
                    type="email"
                    placeholder={dict.auth.emailPlaceholder}
                    required
                    autoComplete="email"
                    value={form.email}
                    onChange={handleChange}
                    error={errors.email}
                    requirements={['Formato de email válido (p. ej. nombre@dominio.com)']}
                  />
                  <AuthField
                    label={dict.auth.passwordLabel}
                    name="password"
                    icon={<span className="w-full h-full text-neon-blue"><IconLock /></span>}
                    type="password"
                    placeholder="••••••••"
                    required
                    autoComplete="current-password"
                    value={form.password}
                    onChange={handleChange}
                    error={errors.password}
                    requirements={[dict.auth.reqMin8, dict.auth.reqUpper, dict.auth.reqLower, dict.auth.reqNumber]}
                  />

                  <RememberSessionCheckbox site="ciszukoantony" />

                  {localError && <p className="text-red-400 text-[11px] font-bold">{localError}</p>}

                  <RecaptchaGate
                    enterprise={false}
                    siteKeyV2={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V2_CISZUKOANTONY || ''}
                    siteKeyV3={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V3_CISZUKOANTONY || ''}
                    action="login"
                    v3ExecutorRef={v3ExecutorRef}
                    onV2Token={setCaptchaV2}
                    resetKey={captchaResetKey}
                  />

                  <motion.button
                    type="submit"
                    disabled={loading}
                    whileTap={{ scale: 0.97 }}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink text-white font-header font-black uppercase tracking-widest text-sm shadow-[0_0_20px_rgba(61,106,223,0.35)] hover:shadow-[0_0_30px_rgba(255,51,204,0.4)] transition-all disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {loading ? 'VERIFICANDO…' : 'INICIAR SESIÓN'}
                  </motion.button>
                </form>

                <OAuthProviders
                  onSelect={handleOAuth}
                />

                <AuthSecondaryActions
                  mode="login"
                  onForgotPassword={() => setForgot(true)}
                  registerHref="/register"
                  supportHref="/support"
                />
              </>
            )}
          </div>
        </div>

        {/* Lomo central del libro (solo escritorio) */}
        <div className="relative hidden lg:block self-stretch">
          <div className="absolute inset-y-2 left-0 w-px bg-gradient-to-b from-neon-blue/50 via-white/10 to-neon-pink/50" />
          <div className="absolute inset-y-2 -left-1.5 w-3 rounded-full opacity-50 bg-gradient-to-b from-neon-blue to-neon-pink blur-[1px]" />
        </div>

        {/* Página derecha: beneficios */}
        <AuthBenefitsPanel
          badge="CISZU ID"
          title={dict.auth.whyLogin}
          items={LOGIN_BENEFITS}
          footerNote={LOGIN_FOOTER}
          accent="#3b6ee2"
          accentAlt="#ff33cc"
        />
      </motion.div>
    </div>
  );
}