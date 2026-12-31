'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { SmartImage } from '@ciszu/ui';
import { oauthStartUrl } from '@ciszunetwork/utils/site-origin-client';
import { supabase } from '@/config/supabase';
import { usePageTitle } from '@/lib/usePageTitle';
import { useClientI18n } from '@/hooks/useClientI18n';
import {
  AuthField,
  AuthSecondaryActions,
  AuthBenefitsPanel,
  CiszuCheckbox,
  CiszuIdBrand,
  OAuthProviders,
  PasswordStrengthBar,
  evaluatePassword,
  passwordMeetsMinimum,
  useToast,
  useActivityGuard,
  RecaptchaGate,
  TwoFactorGate,
  SupabaseEmailOtpPanel,
} from '@ciszu/ui';
import QuickDocks from '@/components/molecules/QuickDocks';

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

const IconKey = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="7.5" cy="15.5" r="4.5" />
    <path d="M10.7 12.3L21 2" />
    <path d="M17 6l3 3" />
  </svg>
);

const REGISTER_BENEFITS = [
  {
    icon: <span className="w-full h-full text-neon-blue"><IconShield /></span>,
    title: 'Menos anuncios',
    description: 'Al registrarte quitamos los anuncios de footer y reducimos la frecuencia del resto. Menos publicidad, mejor experiencia.',
  },
  {
    icon: <span className="w-full h-full text-neon-cyan"><IconCloud /></span>,
    title: 'Guarda tus datos',
    description: 'Tu progreso, preferencias y configuración se guardan en la nube y se sincronizan en todos tus dispositivos.',
  },
  {
    icon: <span className="w-full h-full text-neon-pink"><IconGift /></span>,
    title: 'Recompensas y VIP futuro',
    description: 'Acceso a recompensas y, próximamente, a un rango VIP que quita los anuncios por completo.',
  },
  {
    icon: <span className="w-full h-full text-neon-blue"><IconKey /></span>,
    title: 'Un solo CISZU ID',
    description: 'Una cuenta para todas las webs del ecosistema: Ciszu Network, CiszukoAntony, MuzicMania y CiszuBot.',
  },
];

const REGISTER_FOOTER = 'Crear tu cuenta es gratis. Usamos tus datos para personalizar anuncios y darte menos publicidad — consulta nuestras políticas en Ciszu Network.';

const REGISTER_BENEFITS_EN = [
  {
    icon: <span className="w-full h-full text-neon-blue"><IconShield /></span>,
    title: 'Fewer ads',
    description: 'Registering removes footer ads and reduces the frequency of the rest. Less advertising, better experience.',
  },
  {
    icon: <span className="w-full h-full text-neon-cyan"><IconCloud /></span>,
    title: 'Save your data',
    description: 'Your progress, preferences and settings are stored in the cloud and synced across all your devices.',
  },
  {
    icon: <span className="w-full h-full text-neon-pink"><IconGift /></span>,
    title: 'Rewards and future VIP',
    description: 'Access to rewards and, soon, a VIP tier that removes ads completely.',
  },
  {
    icon: <span className="w-full h-full text-neon-blue"><IconKey /></span>,
    title: 'One CISZU ID',
    description: 'One account for every website in the ecosystem: Ciszu Network, CiszukoAntony, MuzicMania and CiszuBot.',
  },
];

const REGISTER_FOOTER_EN = 'Creating your account is free. We use your data to personalise ads and show you less advertising — see our policies on Ciszu Network.';

const IconUser = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const IconBadge = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
    <line x1="19" y1="8" x2="19" y2="14" />
    <line x1="22" y1="11" x2="16" y2="11" />
  </svg>
);

const CISZU_ISOTYPE = 'projects/ciszu/content/logos/images/outline/isotype/color/ciszu_logo_isotipo_outline_zwhite_ccolor.svg';
const BOT_ISOTYPE = 'projects/ciszubot/content/logos/images/samples/circle/ciszubot_logo_isotipo_color_circle.png';

export default function RegisterPage() {
  usePageTitle('REGISTER');
  const { dict, lang } = useClientI18n();
  const isEn = lang.startsWith('en');
  const t = dict.registerPage;
  const router = useRouter();
  const { begin: beginActivity, end: endActivity } = useActivityGuard();

  // Sesiones duales e independientes (Discord por cookie HMAC; CISZU ID por Supabase).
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

  // Si ya existen ambas sesiones (CISZU ID + Discord), no permitir relogin aquí.
  useEffect(() => {
    if (!bothConnected) return;
    router.replace('/dashboard');
  }, [bothConnected, router]);
  const [form, setForm] = useState({
    username: '',
    display_name: '',
    email: '',
    password: '',
    confirm_password: '',
  });

  // Guard de acciones no recuperables: registro con contenido → no navegar sin aviso.
  useEffect(() => {
    const hasInput = Object.values(form).some((v) => String(v).trim().length > 0);
    if (hasInput) beginActivity('auth-form');
    else endActivity('auth-form');
  }, [form, beginActivity, endActivity]);
  useEffect(() => {
    return () => endActivity('auth-form');
  }, [endActivity]);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  // El token de v2 es de un solo uso: cada envío fallido reinicia el widget.
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [captchaV2, setCaptchaV2] = useState<string | null>(null);
  const v3ExecutorRef = useRef<(() => Promise<string | null>) | null>(null);
  // Registro pendiente de verificación C-XXX XXX: guarda el token de la sesión
  // recién creada (la sesión se cierra hasta completar la verificación).
  const [pending, setPending] = useState<{ token: string; email: string; mode?: 'app' | 'supabase' } | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedMarketing, setAcceptedMarketing] = useState(false);
  const { toast } = useToast();

  const handleOAuth = async (provider: string) => {
    endActivity('auth-form');
    const normalized = provider.toLowerCase();
    const oauthProvider = normalized.includes('google')
      ? 'google'
      : normalized.includes('github')
        ? 'github'
        : null;
    if (!oauthProvider) {
      toast(`OAuth de ${provider} disponible próximamente. Usa Discord o CISZU ID por ahora.`, 'warning');
      return;
    }
    try {
      window.location.href = await oauthStartUrl({ site: 'ciszubot', provider: oauthProvider });
    } catch {
      toast(`No se pudo iniciar el acceso con ${provider}. Inténtalo de nuevo.`, 'error');
    }
  };

  // Solo redirige al dashboard si HAY sesión de Discord (el dashboard la exige);
  // con solo CISZU ID se muestra el panel de sesión en vez del formulario.
  useEffect(() => {
    if (discordConnected && !pending) router.replace('/dashboard');
  }, [discordConnected, pending, router]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: '' }));
    if (error) setError(null);
    if (name === 'password' && form.confirm_password) {
      setErrors((prev) => ({ ...prev, confirm_password: form.confirm_password !== value ? 'Las contraseñas no coinciden' : '' }));
    }
  };

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (form.username.trim().length < 3 || form.username.trim().length > 20) next.username = 'El usuario debe tener entre 3 y 20 caracteres.';
    else if (/\s/.test(form.username)) next.username = 'El usuario no puede contener espacios.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Introduce un email válido.';
    if (form.password.length < 8) next.password = 'La contraseña debe tener al menos 8 caracteres.';
    else if (!passwordMeetsMinimum(form.password)) next.password = 'La contraseña no alcanza el nivel mínimo (Media).';
    if (form.password !== form.confirm_password) next.confirm_password = 'Las contraseñas no coinciden.';
    if (!acceptedTerms) next.terms = 'Debes aceptar los términos y condiciones.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setError(null);
    setInfo('Creando tu cuenta...');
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
        body: JSON.stringify({ v2Token: captchaV2, v3Token: v3Token ?? undefined, action: 'register' }),
      });
      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyData.success) {
        throw new Error(verifyData.error || 'Verificación de reCAPTCHA fallida');
      }

      // Guardia por IP: no se crean cuentas desde orígenes sancionados.
      const guard = (await fetch('/api/auth/register/guard', { method: 'POST' })
        .then((r) => r.json())
        .catch(() => null)) as { blocked?: boolean } | null;
      if (guard?.blocked) {
        throw new Error('No podemos crear cuentas desde esta conexión (origen sancionado). Contacta con soporte.');
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          emailRedirectTo: `${window.location.origin}/login?verified=1`,
          data: {
            username: form.username.trim().toLowerCase(),
            display_name: form.display_name.trim() || form.username.trim(),
          },
        },
      });

      // Credenciales por servicio (auth dinámico): esta web + ciszunetwork.
      void fetch('/api/auth/service/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email.trim().toLowerCase(),
          password: form.password,
          username: form.username.trim().toLowerCase(),
          displayName: form.display_name.trim() || form.username.trim(),
        }),
      }).catch(() => undefined);

      if (signUpError) {
        if (signUpError.message.toLowerCase().includes('already registered')) {
          // ¿Correo de una cuenta ELIMINADA? Puede re-crearse (con aviso) reemplazando datos.
          const rc = await fetch('/api/auth/account/reclaim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: form.email.trim(),
              password: form.password,
              username: form.username.trim().toLowerCase(),
              display_name: form.display_name.trim() || form.username.trim(),
            }),
          });
          const rd = (await rc.json().catch(() => ({}))) as { success?: boolean; state?: string };
          if (rd.state === 'reclaimed') {
            const { data: s } = await supabase.auth.signInWithPassword({
              email: form.email.trim(),
              password: form.password,
            });
            const token = s.session?.access_token;
            if (!token) throw new Error('Este correo perteneció a una cuenta eliminada: verifica tu correo para entrar.');
            const gen = await fetch('/api/auth/2fa/generate', {
              method: 'POST',
              headers: { Authorization: `Bearer ${token}` },
            });
            const genData = await gen.json().catch(() => ({}));
            if (!gen.ok || genData.success === false) {
              throw new Error(genData.error || 'No pudimos enviar la clave de verificación.');
            }
            toast('Este correo perteneció a una cuenta eliminada y fue reutilizado. Verifica el código.', 'success');
            await supabase.auth.signOut().catch(() => {});
            setPending({ token, email: form.email.trim() });
            return;
          }
          if (rd.state === 'pending') {
            throw new Error('Este correo tiene una cuenta en suspensión de eliminación: inicia sesión para recuperarla.');
          }
          if (rd.state === 'banned') {
            throw new Error('Este correo está vinculado a una cuenta sancionada.');
          }
          throw new Error('Este email ya está registrado. Inicia sesión o usa "Recuperar clave".');
        }
        throw signUpError;
      }

      const token = data.session?.access_token;
      if (!token) {
        setPending({ token: '', email: form.email.trim(), mode: 'supabase' });
        return;
      }

      // Código C-XXX XXX al email (servicio 2FA compartido: límites, 3 h, reenvíos).
      const startRes = await fetch('/api/auth/2fa/generate', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const startData = await startRes.json().catch(() => ({}));
      if (!startRes.ok || startData.success === false) {
        throw new Error(startData.error || 'No pudimos enviar la clave de verificación.');
      }

      // La sesión se cierra hasta verificar: sin verificación la cuenta queda
      // sin confirmar y no podrá iniciar sesión (no existe de forma utilizable).
      await supabase.auth.signOut().catch(() => {});
      setInfo(null);
      setPending({ token, email: form.email });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la cuenta. Intenta de nuevo.');
      setInfo(null);
      setCaptchaResetKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  /** Código verificado: confirma el email, activa el OTP de la web y entra. */
  const handleVerified = async () => {
    if (!pending) return;
    setError(null);
    try {
      const res = await fetch('/api/auth/register/complete', {
        method: 'POST',
        headers: { Authorization: `Bearer ${pending.token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data.error || 'No pudimos completar el registro.');
      }
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: pending.email,
        password: form.password,
      });
      if (signInError) throw signInError;
      setPending(null);
      toast('Cuenta verificada. ¡Bienvenido a CiszuBot!', 'success');
      router.replace('/');
    } catch (err) {
      setPending(null);
      setError(err instanceof Error ? err.message : 'No pudimos completar el registro.');
    }
  };

  /** Código OTP de Supabase Auth (correo de confirmación): verifica y completa. */
  const handleSupabaseVerify = async (code: string) => {
    if (!pending) return;
    const email = pending.email;
    const { data: verified, error: verifyError } = await supabase.auth.verifyOtp({ email, token: code, type: 'signup' });
    if (verifyError) throw new Error(verifyError.message || 'El código OTP no es válido o caducó. Pide uno nuevo.');
    const session = verified?.session;
    if (!session?.access_token) throw new Error('No pudimos confirmar la sesión. Solicita un nuevo código.');
    const res = await fetch('/api/auth/register/complete', {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.success === false) {
      await supabase.auth.signOut().catch(() => {});
      throw new Error(data.error || 'No pudimos completar el registro.');
    }
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password: form.password,
    });
    if (signInError) throw signInError;
    setPending(null);
    toast('Cuenta verificada. ¡Bienvenido a CiszuBot!', 'success');
    router.replace('/');
  };

  const handleSupabaseResend = async () => {
    if (!pending) return;
    const { error: resendError } = await supabase.auth.resend({ type: 'signup', email: pending.email });
    if (resendError) throw new Error(resendError.message || 'No se pudo reenviar el correo.');
  };

  /** Sin verificación no hay cuenta: se vuelve al formulario con aviso. */
  const handleCancelVerify = () => {
    setPending(null);
    setInfo('Verificación pendiente: vuelve a enviar el formulario para pedir otra clave.');
  };

  return (
    <div className="bg-bg min-h-[calc(100vh-60px)] relative overflow-hidden pb-24">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[900px] h-[900px] rounded-full bg-neon-purple/10 blur-[160px] pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-[600px] h-[600px] rounded-full bg-[#5865F2]/10 blur-[140px] pointer-events-none" />

      <div className="pt-14 mb-10 px-4">
        <CiszuIdBrand
          ciszuIsotype={<SmartImage src={CISZU_ISOTYPE} alt={t.brandId} width={40} height={40} className="w-9 h-9" />}
          appIsotype={<SmartImage src={BOT_ISOTYPE} alt="CiszuBot" width={40} height={40} className="w-9 h-9 rounded-full" />}
          ciszuHref="https://www.ciszu.run.place"
          appHref="/"
          title={t.brandIdUpper}
          subtitle={isEn ? 'Create your CiszuBot account with CISZU ID' : 'Crea tu cuenta en CiszuBot con CISZU ID'}
        />
      </div>

      <div className="max-w-6xl mx-auto px-4 relative grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-6 lg:gap-10 items-start">
        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-neon-purple to-[#5865F2] rounded-[2rem] blur opacity-20 transition duration-500" />
          <div className="relative p-6 md:p-8 bg-surface border border-border rounded-[2rem] shadow-2xl space-y-6 backdrop-blur-3xl">
            {/* Paneles de sesión duales (estado real de cada una) */}
            <div className="mb-1 grid gap-2 sm:grid-cols-2">
              <div
                className={`rounded-xl border px-3 py-2.5 text-[11px] font-bold ${discordConnected ? 'border-[#5865F2]/40 bg-[#5865F2]/10 text-[#8ea1ff]' : 'border-amber-400/30 bg-amber-400/10 text-amber-400'}`}
              >
                <span className="block text-[9px] font-black uppercase tracking-widest opacity-70">
                  {dict.loginPage.discordPanelTitle}
                </span>
                {discordConnected
                  ? dict.loginPage.discordConnectedChip.replace('{name}', discord?.name ?? 'Discord')
                  : dict.loginPage.discordPanelDesc}
              </div>
              <div
                className={`rounded-xl border px-3 py-2.5 text-[11px] font-bold ${ciszuConnected ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-400' : 'border-amber-400/30 bg-amber-400/10 text-amber-400'}`}
              >
                <span className="block text-[9px] font-black uppercase tracking-widest opacity-70">
                  {dict.loginPage.ciszuPanelTitle}
                </span>
                {ciszuConnected
                  ? `${dict.loginPage.ciszuConnectedAs} ${ciszuEmail}`
                  : dict.loginPage.ciszuPanelDesc}
              </div>
            </div>
            {bothConnected && (
              <div className="rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-center text-[11px] font-black uppercase tracking-widest text-emerald-400">
                {dict.loginPage.controlTotal}
              </div>
            )}

            {ciszuConnected ? (
              <div className="space-y-3">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
                  <p className="text-emerald-400 text-xs font-bold">
                    {dict.loginPage.ciszuConnectedAs} {ciszuEmail}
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
                <button
                  type="button"
                  onClick={() => void supabase.auth.signOut()}
                  className="flex w-full items-center justify-center rounded-xl border border-red-500/30 px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-red-400"
                >
                  {dict.dashboardPage.signOutCiszu}
                </button>
              </div>
            ) : (
            <>
            <OAuthProviders
              showDiscord
              renderDiscord={() => (
                discordConnected ? (
                  <div className="w-full rounded-xl border border-[#5865F2]/40 bg-[#5865F2]/10 px-4 py-3 text-center text-xs font-bold text-[#8ea1ff]">
                    {dict.loginPage.discordConnectedChip.replace('{name}', discord?.name ?? 'Discord')}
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
                  {t.discordSignup}
                </a>
                )
                )
              }
              onSelect={handleOAuth}
            />

            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="text-[9px] font-black uppercase tracking-widest text-faint">{t.orCreate}</span>
              <span className="h-px flex-1 bg-border" />
            </div>

                          {pending && (
                <div className="space-y-4" data-testid="register-verification">
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
                    <p className="text-sm font-black uppercase tracking-widest text-emerald-400">{isEn ? 'Account created · check your email' : 'Cuenta creada · revisa tu correo'}</p>
                    <p className="mt-1.5 text-[11px] font-bold leading-relaxed text-gray-300">
                      {isEn ? 'We sent your verification code to ' : 'Enviamos tu código de verificación a '}<strong className="text-white">{pending.email}</strong>{isEn ? '. Check your inbox and spam folder, then enter it below to activate your account.' : '. Revisa tu bandeja de entrada y la carpeta de spam, e ingrésalo aquí abajo para activar tu cuenta.'}
                    </p>
                  </div>
                  {pending.mode === 'supabase' ? (

                    <SupabaseEmailOtpPanel

                      email={pending.email}

                      onVerify={handleSupabaseVerify}

                      onResend={handleSupabaseResend}

                      onCancel={handleCancelVerify}

                    />

                  ) : (

                    <TwoFactorGate

                      accessToken={pending.token}

                      email={pending.email}

                      siteName="CiszuBot"

                      force

                      onVerified={handleVerified}

                      onCancel={handleCancelVerify}

                    />

                  )}
                </div>
              )}
              <form onSubmit={handleSubmit} className={pending ? 'hidden' : 'space-y-5'}>
              <AuthField
                label={isEn ? 'Username' : 'Usuario'}
                name="username"
                icon={<span className="w-full h-full text-neon-purple"><IconUser /></span>}
                type="text"
                placeholder={t.phAccountName}
                autoComplete="username"
                required
                maxLength={20}
                value={form.username}
                onChange={handleChange}
                error={errors.username}
                requirements={isEn ? ['At least 3 characters', 'At most 20 characters', 'No spaces'] : ['Mínimo 3 caracteres', 'Máximo 20 caracteres', 'Sin espacios']}
              />
              <AuthField
                label={t.displayNameLabel}
                name="display_name"
                icon={<span className="w-full h-full text-neon-purple"><IconBadge /></span>}
                type="text"
                placeholder={t.phHowOthersSee}
                isOptional
                value={form.display_name}
                onChange={handleChange}
              />
              <AuthField
                label={isEn ? 'Email' : 'Email'}
                name="email"
                icon={<span className="w-full h-full text-neon-purple"><IconMail /></span>}
                type="email"
                placeholder={t.phEmail}
                autoComplete="email"
                required
                value={form.email}
                onChange={handleChange}
                error={errors.email}
                requirements={isEn ? ['Valid email format (e.g. name@domain.com)'] : ['Formato de email válido (p. ej. nombre@dominio.com)']}
              />
              <AuthField
                label={t.passwordLabel}
                name="password"
                icon={<span className="w-full h-full text-neon-purple"><IconLock /></span>}
                type="password"
                placeholder={t.phPassword}
                autoComplete="new-password"
                required
                allowPaste={false}
                value={form.password}
                onChange={handleChange}
                error={errors.password}
                requirements={isEn ? ['At least 8 characters', 'At least 12 characters', 'At least 1 uppercase letter', 'At least 1 lowercase letter', 'At least 1 number and 1 symbol'] : ['Mínimo 8 caracteres', 'Mínimo 12 caracteres', 'Al menos 1 mayúscula', 'Al menos 1 minúscula', 'Al menos 1 número y 1 símbolo']}
              />
              <PasswordStrengthBar password={form.password} />
              <AuthField
                label={t.confirmPasswordLabel}
                name="confirm_password"
                icon={<span className="w-full h-full text-neon-purple"><IconLock /></span>}
                type="password"
                placeholder="••••••••"
                autoComplete="new-password"
                required
                allowPaste={false}
                value={form.confirm_password}
                onChange={handleChange}
                error={errors.confirm_password}
              />

              {error && <p className="text-red-400 text-[11px] font-bold px-1">{error}</p>}
              {info && <p className="text-emerald-400 text-[11px] font-bold px-1">{info}</p>}

              <CiszuCheckbox
                site="ciszubot"
                align="start"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="w-full"
                labelClassName="text-[11px] text-gray-400 font-bold leading-relaxed"
                label={
                  <>
                    {t.acceptTermsA} <a href="/terms" className="text-neon-blue hover:underline">{t.termsService}</a> {t.andThe} <a href="/privacy" className="text-neon-blue hover:underline">{t.privacyPolicy}</a>.
                  </>
                }
              />
              {errors.terms && <p className="text-red-400 text-[11px] font-bold px-1">{errors.terms}</p>}

              <CiszuCheckbox
                site="ciszubot"
                align="start"
                checked={acceptedMarketing}
                onChange={(e) => setAcceptedMarketing(e.target.checked)}
                className="w-full"
                labelClassName="text-[11px] text-gray-400 font-bold leading-relaxed"
                label={
                  <>
                    {t.acceptCommsA} <a href="/terms" className="text-neon-blue hover:underline">CiszuBot</a> {t.acceptCommsB} <strong className="text-neon-pink">{t.acceptCommsC}</strong>
                  </>
                }
              />
              {errors.marketing && <p className="text-red-400 text-[11px] font-bold px-1">{errors.marketing}</p>}

              <RecaptchaGate
                enterprise={false}
                siteKeyV2={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V2_CISZUBOT || ''}
                siteKeyV3={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V3_CISZUBOT || ''}
                action="register"
                onV2Token={setCaptchaV2}
                v3ExecutorRef={v3ExecutorRef}
                resetKey={captchaResetKey}
              />

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-xl btn-primary font-header font-black uppercase tracking-widest text-xs disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
              >
                {loading ? (isEn ? 'Creating account...' : 'Creando cuenta...') : (isEn ? 'Create account' : 'Crear cuenta')}
              </button>

              <p className="text-[10px] text-faint font-bold leading-relaxed px-1">
                {isEn ? 'By signing up you accept the ' : 'Al registrarte aceptas los '}
                <a href="/terms" className="text-neon-blue hover:underline">{t.termsService}</a>{isEn ? ' and the ' : ' y la '}
                <a href="/privacy" className="text-neon-blue hover:underline">{t.privacyPolicy}</a>.
              </p>
            </form>

            <OAuthProviders onSelect={handleOAuth} />

            <AuthSecondaryActions
              mode="register"
              loginHref="/login"
               supportHref="/support"
              linkClass="text-neon-blue hover:text-white transition-colors underline decoration-neon-blue/30 underline-offset-8"
            />
            </>
            )}
          </div>
        </div>

        {/* Lomo central del libro (solo escritorio) */}
        <div className="relative hidden lg:block self-stretch">
          <div className="absolute inset-y-2 left-0 w-px bg-gradient-to-b from-neon-pink/50 via-white/10 to-[#5865F2]/50" />
          <div className="absolute inset-y-2 -left-1.5 w-3 rounded-full opacity-50 bg-gradient-to-b from-neon-pink to-[#5865F2] blur-[1px]" />
        </div>

        {/* Página derecha: beneficios */}
        <AuthBenefitsPanel
          badge="CISZU ID"
          title={t.whyCreate}
          items={isEn ? REGISTER_BENEFITS_EN : REGISTER_BENEFITS}
          footerNote={isEn ? REGISTER_FOOTER_EN : REGISTER_FOOTER}
          accent="#ff33cc"
          accentAlt="#38bdf8"
        />
      </div>

      <QuickDocks />
    </div>
  );
}