'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { assetResolver } from '@ciszunetwork/cdn';
import { supabase } from '@/config/supabase';
import { oauthErrorMessage } from '@ciszunetwork/utils/oauth-messages';
import { oauthStartUrl } from '@ciszunetwork/utils/site-origin-client';
import { useAppStore } from '@/store';
import { syncPreferencesToProfile, loadPreferences } from '@/lib/preferences';
import { usePageTitle } from '@/lib/usePageTitle';
import { useDict } from '@/lib/useDict';
import { fillTemplate } from '@/lib/i18n';
import {
  AuthBenefitsPanel,
  AuthField,
  AuthSecondaryActions,
  CiszuIdBrand,
  OAuthProviders,
  SmartImage,
  useToast,
  useActivityGuard,
  RecaptchaGate,
  RecoveryOneUseNotice,
  TwoFactorGate,
  RememberSessionCheckbox,
  checkAccountDeletionGate,
} from '@ciszu/ui';
import { Button } from '@/components/ui/AppButton';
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

const IconSparkles = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
  </svg>
);


const CISZU_ISOTYPE = assetResolver.resolve('projects/ciszu/content/logos/images/outline/isotype/gradient/color/ciszu_logo_isotipo_outline_degradado_zwhite_ccolor.svg');

export default function LoginPage() {
  usePageTitle('LOGIN');
  const t = useDict();
  const { setUser } = useAppStore();
  const { toast } = useToast();
  const LOGIN_BENEFITS = [
    {
      icon: <span className="w-full h-full text-brand-light"><IconShield /></span>,
      title: t.loginPage.benefits.lessAds.title,
      description: t.loginPage.benefits.lessAds.desc,
    },
    {
      icon: <span className="w-full h-full text-neon-cyan"><IconCloud /></span>,
      title: t.loginPage.benefits.cloud.title,
      description: t.loginPage.benefits.cloud.desc,
    },
    {
      icon: <span className="w-full h-full text-neon-pink"><IconGift /></span>,
      title: t.loginPage.benefits.rewards.title,
      description: t.loginPage.benefits.rewards.desc,
    },
  ];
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

  const [form, setForm] = useState({ email: '', password: '' });
  const [forgot, setForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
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
      window.location.href = await oauthStartUrl({ site: 'ciszunetwork', provider: oauthProvider });
      return;
    }
    toast(`${provider} estará disponible en la beta soon. Usa CISZU ID por ahora.`, 'warning');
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

  // Guard de acciones no recuperables: si hay contenido en el formulario de
  // login y el usuario intenta navegar, se avisa (ActivityGuard rojo).
  const { begin: beginActivity, end: endActivity } = useActivityGuard();
  useEffect(() => {
    const hasInput = form.email.trim().length > 0 || form.password.length > 0;
    if (hasInput) beginActivity('auth-form');
    else endActivity('auth-form');
  }, [form.email, form.password, beginActivity, endActivity]);
  useEffect(() => {
    return () => endActivity('auth-form');
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setErrors(prev => ({ ...prev, [e.target.name]: '' }));
    setLocalError(null);
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!form.email.trim()) next.email = t.loginPage.errors.required;
    else if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = t.loginPage.errors.invalidEmail;
    if (!form.password) next.password = t.loginPage.errors.passwordRequired;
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
        throw new Error(t.loginPage.errors.captchaRequired);
      }
      const verifyRes = await fetch('/api/verify-recaptcha', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ v2Token: captchaV2, v3Token: v3Token ?? undefined, action: 'login' }),
      });
      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyData.success) {
        throw new Error(verifyData.error || t.loginPage.errors.captchaFailed);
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
      setLocalError(err.message || t.loginPage.errors.unknown);
      setCaptchaResetKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!forgotEmail.trim() || !/^\S+@\S+\.\S+$/.test(forgotEmail.trim())) {
      setErrors(prev => ({ ...prev, email: t.loginPage.errors.forgotInvalidEmail }));
      return;
    }
    // Hay que esperar 12 horas si se piden demasiados enlaces seguidos.
    const policy = evaluateRecoveryRequest({ timestamps: readRequestTimestamps() });
    if (!policy.allowed) {
      setLocalError(fillTemplate(t.loginPage.errors.recoveryTooMany, { wait: describeDuration(policy.waitMs) }));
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
      const raw = err.message || t.loginPage.errors.forgotSendFailed;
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
      if (!res.ok || payload.success !== true) throw new Error(payload.error || t.loginPage.errors.recoveryFailed);
      setRecovery(null);
      router.replace('/');
    } catch (err: any) {
      setLocalError(err?.message || t.loginPage.errors.recoveryFailed);
      setRecovery(null);
      void supabase.auth.signOut();
    }
  };

  /** Rechaza la recuperación: no se otorga y se cierra la sesión. */
  const rejectRecovery = async () => {
    setRecovery(null);
    await supabase.auth.signOut().catch(() => {});
    setLocalError(t.loginPage.errors.recoveryRejected);
  };

  // Cuenta eliminada: se bloquea hasta confirmar (o rechazar) la recuperación.
  if (recovery) {
    return (
      <div className="min-h-screen pt-24 pb-20 px-4 relative overflow-hidden">
        <div className="max-w-md mx-auto relative">
          <div className="p-6 md:p-8 bg-surface border border-red-500/30 rounded-[2rem] shadow-2xl backdrop-blur-3xl text-center space-y-4">
            <p className="font-header text-lg font-black uppercase tracking-wide text-red-400">{t.loginPage.recovery.title}</p>
            <p className="text-sm text-muted leading-relaxed">
              {t.loginPage.recovery.body1}<strong className="text-ink">{t.loginPage.recovery.strong}</strong>{t.loginPage.recovery.body2}
            </p>
            {localError && <p className="text-red-400 text-[11px] font-bold">{localError}</p>}
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={acceptRecovery}
                className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-white"
              >
                {t.loginPage.recovery.accept}
              </button>
              <button
                type="button"
                onClick={rejectRecovery}
                className="inline-flex items-center justify-center rounded-xl border border-border px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-muted hover:text-ink"
              >
                {t.loginPage.recovery.reject}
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
      <div className="min-h-screen pt-24 pb-20 relative overflow-hidden">
        <div className="max-w-md mx-auto px-4 relative">
          <div className="p-6 md:p-8 bg-surface border border-border rounded-[2rem] shadow-2xl backdrop-blur-3xl">
            <TwoFactorGate
              ticket={twoFactor.token}
              email={twoFactor.email}
              siteName="Ciszu Network"
              oauth={twoFactor.mode === 'oauth'}
              captchaSiteKeyV2={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V2_CISZU || ''}
              captchaSiteKeyV3={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V3_CISZU || ''}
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
                setLocalError(t.loginPage.twoFactor.cancelled);
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-20 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none -z-10 overflow-hidden">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[700px] h-[700px] bg-brand/15 rounded-full blur-[160px] animate-pulse" />
      </div>

      <div className="max-w-5xl mx-auto px-4">
        <div className="mb-10">
          <CiszuIdBrand
            solo
            soloSize="w-24 h-24"
            ciszuIsotype={
              <SmartImage src={CISZU_ISOTYPE} alt={t.brandTerms.ciszuIdBrand} width={72} height={72} className="w-full h-full" />
            }
            appIsotype={
              <SmartImage src={CISZU_ISOTYPE} alt={t.brandTerms.ciszuNetwork} width={72} height={72} className="w-full h-full" />
            }
            ciszuHref="https://www.ciszu.run.place"
            appHref="/"
            title={t.brandTerms.ciszuId}
            subtitle={t.loginPage.brand.subtitle}
          />
        </div>

        {/* Libro de 2 caras: formulario (izquierda) + lomo (centro) + beneficios (derecha) */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-6 lg:gap-10 items-start">
          <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-brand-light to-neon-pink rounded-[2.5rem] blur opacity-20 transition duration-500" />
            <div className="relative bg-[#070710]/95 border border-white/10 rounded-[2.5rem] p-8 md:p-10 space-y-6 backdrop-blur-2xl shadow-2xl">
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
                    <h3 className="text-white font-black uppercase tracking-widest text-sm">{t.loginPage.forgot.title}</h3>
                    <p className="text-gray-400 text-[10px] font-bold">{t.loginPage.forgot.description}</p>
                  </div>
                  <AuthField
                    label={t.loginPage.forgot.emailLabel}
                    name="email"
                    icon={<span className="w-full h-full text-brand-light"><IconMail /></span>}
                    type="email"
                    placeholder={t.loginPage.emailPlaceholder}
                    required
                    autoComplete="email"
                    value={forgotEmail}
                    onChange={(e) => { setForgotEmail(e.target.value); setErrors(prev => ({ ...prev, email: '' })); }}
                    error={errors.email}
                    requirements={[t.loginPage.forgot.emailReq1, t.loginPage.forgot.emailReq2]}
                  />
                  <RecoveryOneUseNotice />
                  {localError && <p className="text-red-400 text-[11px] font-bold">{localError}</p>}
                  {sent ? (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
                      <p className="text-emerald-400 text-xs font-bold">{t.loginPage.forgot.sentTitle}</p>
                      <p className="text-gray-400 text-[10px] font-bold mt-1">{t.loginPage.forgot.sentDesc}</p>
                    </div>
                  ) : (
                    <Button
                      type="submit"
                      variant="primary"
                      size="lg"
                      isDisabled={loading}
                      className="w-full font-header font-black uppercase tracking-widest text-sm"
                    >
                      {loading ? t.loginPage.forgot.submitting : t.loginPage.forgot.submit}
                    </Button>
                  )}
                  <Button type="button" variant="secondary" size="sm" onPress={() => { setForgot(false); setSent(false); setLocalError(null); }} className="w-full text-[10px] font-bold uppercase tracking-widest">
                    {t.loginPage.forgot.back}
                  </Button>
                </form>
              ) : (
                <>
                  <form onSubmit={handleSubmit} className="space-y-5">
                    <AuthField
                      label={t.loginPage.form.emailLabel}
                      name="email"
                      icon={<span className="w-full h-full text-brand-light"><IconMail /></span>}
                      type="email"
                      placeholder={t.loginPage.emailPlaceholder}
                      required
                      autoComplete="email"
                      value={form.email}
                      onChange={handleChange}
                      error={errors.email}
                      requirements={[t.loginPage.form.emailReq]}
                    />
                    <AuthField
                      label={t.loginPage.form.passwordLabel}
                      name="password"
                      icon={<span className="w-full h-full text-brand-light"><IconLock /></span>}
                      type="password"
                      placeholder={t.loginPage.form.passwordPlaceholder}
                      required
                      autoComplete="current-password"
                      value={form.password}
                      onChange={handleChange}
                      error={errors.password}
                      requirements={[t.loginPage.form.pwReq1, t.loginPage.form.pwReq2, t.loginPage.form.pwReq3, t.loginPage.form.pwReq4]}
                    />

                    <RememberSessionCheckbox site="ciszunetwork" />

                    {localError && <p className="text-red-400 text-[11px] font-bold">{localError}</p>}

                    <RecaptchaGate
                      enterprise={false}
                    siteKeyV2={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V2_CISZU || ''}
                    siteKeyV3={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V3_CISZU || ''}
                      action="login"
                      v3ExecutorRef={v3ExecutorRef}
                      onV2Token={setCaptchaV2}
                      resetKey={captchaResetKey}
                    />
                    {errors.captcha && <p className="text-red-400 text-[11px] font-bold text-center">{errors.captcha}</p>}

                     <Button
                       type="submit"
                       variant="primary"
                       size="lg"
                       isDisabled={loading}
                       className="w-full font-header font-black uppercase tracking-widest text-sm"
                     >
                       {loading ? t.loginPage.form.submitting : t.loginPage.form.submit}
                     </Button>
                  </form>

                  <OAuthProviders
                    onSelect={handleOAuth}
                  />

                  <AuthSecondaryActions
                    mode="login"
                    onForgotPassword={() => setForgot(true)}
                    registerHref="/register"
                    supportHref="/support"
                    linkClass="text-gray-300 hover:text-white transition-colors underline decoration-white/20 underline-offset-8"
                  />
                </>
              )}
            </div>
          </div>

          {/* Lomo central del libro (solo escritorio) */}
          <div className="relative hidden lg:block self-stretch">
            <div className="absolute inset-y-2 left-0 w-px bg-gradient-to-b from-brand-light/50 via-white/10 to-neon-pink/50" />
            <div className="absolute inset-y-2 -left-1.5 w-3 rounded-full opacity-50 bg-gradient-to-b from-brand-light to-neon-pink blur-[1px]" />
          </div>

          {/* Página derecha: beneficios */}
          <AuthBenefitsPanel
            badge="CISZU ID"
            title={t.loginPage.benefitsTitle}
            items={LOGIN_BENEFITS}
            footerNote={t.loginPage.footerNote}
            accent="#3a6bf0"
            accentAlt="#f472b6"
          />
        </div>
      </div>
    </div>
  );
}