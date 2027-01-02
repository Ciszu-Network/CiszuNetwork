'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useT } from '@/hooks/useT';
import { motion, AnimatePresence } from 'framer-motion';
import MainLayout from '@/components/templates/MainLayout';
import { checkAccountDeletionGate, Button, useToast, useActivityGuard, AuthBenefitsPanel, AuthSecondaryActions, CiszuIdBrand, OAuthProviders as SharedOAuthProviders, RecaptchaGate, RecoveryOneUseNotice, TwoFactorGate, RememberSessionCheckbox, getRememberPreference, setRememberEnabled, isLauncherEmbedded } from '@ciszu/ui';
import {
  describeDuration,
  evaluateRecoveryRequest,
  readRequestTimestamps,
  recordRecoveryRequest,
  writeRequestedAt,
  userErrorForEmailFailure,
} from '@ciszunetwork/utils';
import { supabase } from '@/config/supabase';
import { oauthErrorMessage } from '@ciszunetwork/utils/oauth-messages';
import { oauthStartUrl } from '@ciszunetwork/utils/site-origin-client';
import { useAppStore } from '@/store/useAppStore';
import { useRouter } from 'next/navigation';
import AuthFeedback from '@/components/molecules/AuthFeedback';
import { usePageTitle } from '@/lib/usePageTitle';
import Image from 'next/image';
import { resolveAssetPath } from '@ciszunetwork/cdn';

// --- Icons Library ---
const I = {
  lock: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>,
  mail: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>,
  login: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>,
  user: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
  shield: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
};

// Beneficios "libro de 2 caras" (punto 5 de la tarea de anuncios).
const LOGIN_BENEFITS = [
  {
    icon: <span className="w-full h-full text-neon-blue"><svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg></span>,
    title: 'Menos anuncios',
    description: 'Al iniciar sesión quitamos los anuncios de footer y reducimos la frecuencia del resto. Más ritmo, menos interrupciones.',
  },
  {
    icon: <span className="w-full h-full text-neon-cyan"><svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z"/></svg></span>,
    title: 'Guarda tu progreso',
    description: 'Scores, partidas y preferencias sincronizados en la nube entre todos tus dispositivos.',
  },
  {
    icon: <span className="w-full h-full text-neon-purple"><svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg></span>,
    title: 'Recompensas y VIP futuro',
    description: 'Los usuarios registrados podrán optar a recompensas y, próximamente, a un rango VIP que quita los anuncios.',
  },
];

const LOGIN_FOOTER = 'Iniciar sesión es gratis. Usamos tus datos para personalizar anuncios y ofrecerte menos publicidad — consulta nuestras políticas en Ciszu Network.';

const InputField = ({ label, name, icon, type = "text", placeholder, maxLength, required = false, value, error, onChange, onBlur }: any) => {
  const [showPassword, setShowPassword] = React.useState(false);
  const resolvedType = type === 'password' && showPassword ? 'text' : type;
  return (
    <div className="space-y-1 relative">
      <div className="flex items-center justify-between ml-1 mb-2">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 text-neon-blue">{icon}</div>
          <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
            {label} {required && <span className="text-red-500">*</span>}
          </label>
        </div>
        {maxLength && (
          <span className={`text-[9px] font-bold ${value.length >= maxLength ? 'text-red-400' : 'text-gray-600'}`}>
            {value.length}/{maxLength}
          </span>
        )}
      </div>
      <div className="relative">
        <input 
          type={resolvedType} 
          name={name}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          maxLength={maxLength}
          required={required}
          className={`w-full bg-black/60 border ${error ? 'border-red-500/50' : 'border-white/5'} rounded-2xl px-5 py-4 pr-12 text-white font-header font-bold placeholder:text-gray-700 focus:border-neon-blue/50 transition-all outline-none [color-scheme:dark]`}
        />
        {type === 'password' && (
          <button
            type="button"
            onClick={() => setShowPassword((current: boolean) => !current)}
            aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            aria-pressed={showPassword}
            title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-white/40 transition-colors hover:bg-white/5 hover:text-white"
          >
            {showPassword ? (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        )}
      </div>
      <AnimatePresence>
        {error && (
          <motion.p initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-red-400 text-[10px] font-bold mt-1 ml-2">
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
};

export default function LoginPage() {
  const t = useT();
  usePageTitle('LOGIN');
  const { begin: beginActivity, end: endActivity } = useActivityGuard();
  const [form, setForm] = useState({
    identifier: '',
    password: '',
    confirmPassword: '',
    twoFactor: '',
  });

  // Guard de acciones no recuperables: login con contenido → no navegar sin aviso.
  useEffect(() => {
    const hasInput = form.identifier.trim().length > 0 || form.password.length > 0 || form.twoFactor.trim().length > 0;
    if (hasInput) beginActivity('auth-form');
    else endActivity('auth-form');
  }, [form, beginActivity, endActivity]);
  useEffect(() => {
    return () => endActivity('auth-form');
     
  }, []);

  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [forgotStep2, setForgotStep2] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const { setUser,  user } = useAppStore();
  const { toast } = useToast();
  const router = useRouter();
  // Sesión ya activa: no permitir volver a entrar al formulario de auth.
  useEffect(() => {
    let active = true;
    if (new URLSearchParams(window.location.search).get('launcher') === '1' || window.sessionStorage.getItem('ciszu_launcher') === '1') return;
    supabase.auth.getSession()
      .then(async ({ data }: { data: { session?: unknown } }) => {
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

  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ isVisible: boolean; type: 'success' | 'error' | 'loading' | 'info'; title: string; message: string }>({
    isVisible: false,
    type: 'info',
    title: '',
    message: ''
  });
  // El token de v2 es de un solo uso: cada envío fallido reinicia el widget.
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [captchaV2, setCaptchaV2] = useState<string | null>(null);
  const v3ExecutorRef = React.useRef<(() => Promise<string | null>) | null>(null);
  const [needs2FA, setNeeds2FA] = useState(false);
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

  useEffect(() => {
    // Ya no se redirige automáticamente: tras cualquier login se completa la
    // seguridad (2FA/staff/OTP) en esta misma página antes de navegar.
    if (!user) return;
  }, [user]);

  const sectionVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: 'easeOut' } }
  };

  const validateField = (name: string, value: string) => {
    let error = '';
    switch (name) {
      case 'identifier':
        if (value.length === 0) error = 'Este campo es obligatorio';
        else if (value.includes(' ') && !value.includes('@')) error = 'No se permiten espacios en usuario o email';
        break;
      case 'password':
        if (value.length === 0) error = 'La contraseña es obligatoria';
        break;
      case 'twoFactor':
        if (needs2FA && value.length !== 6) error = 'El código debe tener 6 dígitos';
        break;
      default:
        break;
    }
    setErrors(prev => ({ ...prev, [name]: error }));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    validateField(name, value);
  };

  const handleOAuth = async (provider: string) => {
    // OAuth no es una acción destructiva: no bloquear con beforeunload.
    endActivity('auth-form');
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('launcher') === '1') sessionStorage.setItem('ciszu_launcher', '1');
      const callback = params.get('launcher_callback');
      const state = params.get('launcher_state');
      if (callback && state && /^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(callback)) {
        sessionStorage.setItem('ciszu_launcher_callback', callback);
        sessionStorage.setItem('ciszu_launcher_state', state);
      }
      if (params.get('mobile') === '1') {
        sessionStorage.setItem('ciszu_mobile_login', '1');
        const mobileCallback = params.get('mobile_callback') || '';
        const mobileState = params.get('mobile_state') || '';
        if (/^muzicmania:\/\/oauth\/callback/.test(mobileCallback) && mobileState) {
          sessionStorage.setItem('ciszu_mobile_callback', mobileCallback);
          sessionStorage.setItem('ciszu_mobile_state', mobileState);
        }
      }
    } catch {}
    const normalized = String(provider).toLowerCase();
    // Google y GitHub pasan por el proxy propio (CISZU ID) del host activo.
    if (normalized.includes('google') || normalized.includes('github')) {
      const oauthProvider = normalized.includes('google') ? 'google' : 'github';
      window.location.href = await oauthStartUrl({ site: 'muzicmania', provider: oauthProvider });
      return;
    }
    const providerId = normalized.includes('microsoft')
      ? 'azure'
      : normalized.includes('discord')
        ? 'discord'
        : normalized.includes('apple')
          ? 'apple'
          : 'google';
    const redirectTo = `${window.location.origin}/login${isLauncherLogin() ? '?launcher=1' : ''}${isMobileLogin() ? '&mobile=1' : ''}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: providerId as 'google' | 'apple' | 'azure' | 'discord',
      options: { redirectTo },
    });
    if (error) toast(error.message, 'error');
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

    const urlTicket = params.get('oauth_ticket');
    const ticket = urlTicket;
    const provider = params.get('oauth_provider') || 'google';

    // El ticket vive SOLO en la URL hasta completar el gate; no se persiste en
    // almacenamiento del navegador (CodeQL: clear-text storage of sensitive data).
    if (!ticket) return;
    setOauthProvider((provider || 'google').toLowerCase());
    setTwoFactor({ token: ticket, email: '', mode: 'oauth' });
  }, []);

  // Launcher de escritorio: reutiliza exactamente este login y devuelve la
  // sesión a Tauri mediante una navegación interceptada por el host.
  const isMobileLogin = () => {
    if (typeof window === 'undefined') return false;
    if (new URLSearchParams(window.location.search).get('mobile') === '1') return true;
    try {
      return window.sessionStorage.getItem('ciszu_mobile_login') === '1';
    } catch {
      return false;
    }
  };

  const isLauncherLogin = () => {
    if (typeof window === 'undefined') return false;
    // Un panel embebido del launcher nunca es el login OAuth nativo: eso
    // enviaría a /launcher/redirect o /launcher-auth dentro del iframe.
    if (isLauncherEmbedded()) return false;
    if (new URLSearchParams(window.location.search).get('launcher') === '1') return true;
    if (isMobileLogin()) return true;
    try {
      return window.sessionStorage.getItem('ciszu_launcher') === '1';
    } catch {
      return false;
    }
  };

  // El launcher abre esta página con provider=google/github para que el botón
  // elegido arranque el OAuth sin un segundo clic. El callback/estado viajan
  // en la URL y se guardan para sobrevivir al salto al proveedor.
  const autoOAuthRef = useRef(false);
  const launcherReturnRef = useRef(false);
  useEffect(() => {
    if (typeof window === 'undefined' || autoOAuthRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const launcherRemember = params.get('launcher_remember');
    if (launcherRemember === '0') setRememberEnabled('muzicmania', false);
    if (launcherRemember === '1') setRememberEnabled('muzicmania', true);
    if (params.get('launcher') === '1' || params.get('mobile') === '1') {
      try {
        sessionStorage.setItem('ciszu_launcher', '1');
      } catch {}
      const callback = params.get('launcher_callback');
      const state = params.get('launcher_state');
      if (callback && state && /^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(callback)) {
        try {
          sessionStorage.setItem('ciszu_launcher_callback', callback);
          sessionStorage.setItem('ciszu_launcher_state', state);
        } catch {}
      }
      if (params.get('mobile') === '1') {
        try {
          sessionStorage.setItem('ciszu_mobile_login', '1');
          const mobileCallback = params.get('mobile_callback') || '';
          const mobileState = params.get('mobile_state') || '';
          if (/^muzicmania:\/\/oauth\/callback/.test(mobileCallback) && mobileState) {
            sessionStorage.setItem('ciszu_mobile_callback', mobileCallback);
            sessionStorage.setItem('ciszu_mobile_state', mobileState);
          }
        } catch {}
      }
    }
    const provider = (params.get('provider') || '').toLowerCase();
    if (provider !== 'google' && provider !== 'github' && provider !== 'apple') return;
    if (params.get('oauth_ticket') || params.get('oauth_error')) return;
    autoOAuthRef.current = true;
    params.delete('provider');
    window.history.replaceState(
      {},
      '',
      `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`,
    );
    void handleOAuth(provider);
  }, []);

  const returnToLauncher = async (session: any, user: any, profile: any) => {
    if (!isLauncherLogin() || !session) return false;
    // Token de alcance limitado: solo leer/marcar notificaciones. El launcher
    // nunca recibe el access_token de Supabase.
    let launcherToken = '';
    try {
      const response = await fetch('/api/launcher/session', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (response.ok) {
        const data = await response.json();
        launcherToken = typeof data?.token === 'string' ? data.token : '';
      }
    } catch {
      // Sin token el launcher sigue funcionando con notificaciones locales.
    }
    const payload = {
      guest: false,
      user_id: user?.id || session.user?.id || '',
      username: profile?.username || session.user?.email?.split('@')[0] || 'user',
      display_name: profile?.display_name || session.user?.email || 'MuzicMania',
      avatar_url: profile?.avatar_url || '',
      role: profile?.role || 'user',
      remember: getRememberPreference('muzicmania') !== false,
      launcher_token: launcherToken,
    };
    endActivity('auth-form');
    const callback = (() => {
      try {
        return window.sessionStorage.getItem('ciszu_launcher_callback');
      } catch {
        return null;
      }
    })();
    const launcherState = (() => {
      try {
        return window.sessionStorage.getItem('ciszu_launcher_state');
      } catch {
        return null;
      }
    })();
    try {
      const mobileCallback = window.sessionStorage.getItem('ciszu_mobile_callback');
      const mobileState = window.sessionStorage.getItem('ciszu_mobile_state');
      if (mobileCallback && mobileState && /^muzicmania:\/\/oauth\/callback/.test(mobileCallback)) {
        const target = new URL(mobileCallback);
        target.searchParams.set('session', JSON.stringify(payload));
        target.searchParams.set('state', mobileState);
        const bridge = new URL('/launcher/redirect', window.location.origin);
        bridge.searchParams.set('reason', 'oauth');
        bridge.searchParams.set('target', target.toString());
        window.location.href = bridge.toString();
        return true;
      }
    } catch {}
    if (callback && launcherState && /^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(callback)) {
      const target = new URL(callback);
      target.searchParams.set('session', JSON.stringify(payload));
      target.searchParams.set('state', launcherState);
      // Página intermedia: explica que se vuelve al launcher y evita dejar al
      // usuario en el login si el navegador bloquea la navegación al loopback.
      const bridge = new URL('/launcher/redirect', window.location.origin);
      bridge.searchParams.set('reason', 'oauth');
      bridge.searchParams.set('target', target.toString());
      window.location.href = bridge.toString();
      return true;
    }
    window.location.href = `/launcher-auth?session=${encodeURIComponent(JSON.stringify(payload))}`;
    return true;
  };

  const finishLauncherFromSession = async () => {
    const { data } = await supabase.auth.getSession();
    const session = data.session;
    if (!session) return;
    const { data: profile } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, role, is_admin')
      .eq('id', session.user.id)
      .maybeSingle();
    return returnToLauncher(session, session.user, profile);
  };

  const clearOAuthTicket = () => {
    try {
      window.sessionStorage.removeItem('ciszu_oauth_ticket');
      window.sessionStorage.removeItem('ciszu_oauth_provider');
    } catch {}
    try {
      const params = new URLSearchParams(window.location.search);
      params.delete('oauth_ticket');
      params.delete('oauth_provider');
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`,
      );
    } catch {}
  };

  useEffect(() => {
    if (!isLauncherLogin()) return;
    // La ventana de auth comparte localStorage con el webview del launcher:
    // fuerza tema oscuro y zoom 100% para que no herede una vista ampliada
    // que dejaba la página en blanco o recortada.
    try {
      const raw = JSON.parse(localStorage.getItem('ciszu_preferences') || '{}');
      localStorage.setItem('ciszu_preferences', JSON.stringify({ ...raw, theme: 'dark', zoom: 100 }));
      document.documentElement.classList.remove('light');
      document.documentElement.classList.add('dark');
      document.documentElement.style.zoom = '';
    } catch {}
    document.body.classList.add('launcher-auth');
    const style = document.createElement('style');
    style.textContent =
      'body.launcher-auth a[href="/register"], body.launcher-auth [data-register] { display:none !important; }';
    document.head.appendChild(style);
    return () => {
      document.body.classList.remove('launcher-auth');
      style.remove();
    };
  }, []);

  useEffect(() => {
    if (!isLauncherLogin() || !user) return;
    void finishLauncherFromSession();
  }, [user]);

  // El cliente de Supabase puede detectar la sesión de la URL (magic link /
  // OAuth) después de que el store se hidrate. En modo launcher no esperamos
  // al store: consultamos la sesión directamente y reintentamos unos segundos.
  useEffect(() => {
    if (!isLauncherLogin()) return;
    let cancelled = false;
    const tryReturn = async () => {
      if (cancelled || launcherReturnRef.current) return;
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      launcherReturnRef.current = true;
      await finishLauncherFromSession();
    };
    void tryReturn();
    const interval = window.setInterval(() => void tryReturn(), 1000);
    const stop = window.setTimeout(() => window.clearInterval(interval), 20000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.clearTimeout(stop);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    Object.keys(form).forEach(key => validateField(key, form[key as keyof typeof form] as string));
    
    const hasErrors = Object.values(errors).some(err => err !== '');
    if (hasErrors) return;

    setFeedback({ isVisible: true, type: 'loading', title: 'Verificando', message: 'Iniciando sesión en el sistema...' });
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

      if (!needs2FA) {
        let emailToUse = form.identifier;
        let cleanIdentifier = form.identifier.trim();
        let isUsername = false;

        if (cleanIdentifier.startsWith('@')) {
          cleanIdentifier = cleanIdentifier.substring(1);
          isUsername = true;
        } else if (!cleanIdentifier.includes('@')) {
          isUsername = true;
        }

        if (isUsername) {
          const res = await fetch('/api/auth/resolve-username', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: cleanIdentifier }),
          });
          const data = await res.json();

          if (res.ok && data.email) {
            emailToUse = data.email;
          } else {
            throw new Error(`El usuario @${cleanIdentifier} no fue encontrado.`);
          }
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

      } else {
        // La rama 2FA vive ahora en `twoFactor` (TwoFactorGate), que solo se
        // activa cuando la API confirma que el 2FA está activo en esta web.
        toast('[SISTEMA]: Inicia sesión con tu contraseña para completar la verificación en dos pasos.', 'info');
      }
    } catch (err: any) {
      setFeedback({ 
        isVisible: true, 
        type: 'error', 
        title: 'Fallo de Autenticación', 
        message: err.message || 'Error desconocido al iniciar sesión' 
      });
      setCaptchaResetKey((k) => k + 1);
      setCaptchaV2(null);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    
    // Hay que esperar 12 horas si se piden demasiados enlaces seguidos.
    const policy = evaluateRecoveryRequest({ timestamps: readRequestTimestamps() });
    if (!policy.allowed) {
      setErrors({ email: `Demasiadas peticiones de enlace. Vuelve a intentarlo en ${describeDuration(policy.waitMs)}.` });
      return;
    }

    setLoading(true);

    try {
      // Se envía el enlace y se sigue en la PÁGINA DEDICADA /reset-password.
      // Antes esta pantalla pedía el código y la contraseña nueva aquí mismo,
      // en dos pasos dentro del login, que es justo lo que confundía.
      const { error } = await supabase.auth.resetPasswordForEmail(form.identifier.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;

      // Se registra la petición y su hora: permite aplicar las 12 h y calcular
      // después en /reset-password el instante exacto en que el enlace caducó.
      recordRecoveryRequest();
      writeRequestedAt();

      setFeedback({
        isVisible: true,
        type: 'success',
        title: 'Enlace enviado',
        message: 'Abre el enlace del correo para establecer tu contraseña nueva. Es de un solo uso y caduca en 1 hora.'
      });
    } catch (err: any) {
      setFeedback({
        isVisible: true,
        type: 'error',
        title: 'Error de Recuperación',
        message: userErrorForEmailFailure(err.message || '') ?? (err.message || 'Ocurrió un error inesperado')
      });
    } finally {
      setLoading(false);
    }
  };

  /** Acepta la recuperación (no podrá eliminar en 30 días) y entra. */
  const acceptRecovery = async () => {
    if (!recovery) return;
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
      setRecovery(null);
      void supabase.auth.signOut();
      setFeedback({
        isVisible: true,
        type: 'error',
        title: 'Recuperación',
        message: err?.message || 'No pudimos recuperar la cuenta.',
      });
    }
  };

  /** Rechaza la recuperación: no se otorga y se cierra la sesión. */
  const rejectRecovery = async () => {
    setRecovery(null);
    await supabase.auth.signOut().catch(() => {});
    setFeedback({
      isVisible: true,
      type: 'error',
      title: 'Recuperación',
      message: 'No recuperaste la cuenta. Vuelve a iniciar sesión si cambias de opinión (dentro de los 15 días).',
    });
  };

  // {t.pages.login.accountDeleted}: se bloquea hasta confirmar (o rechazar) la recuperación.
  if (recovery) {
    return (
      <MainLayout>
        <div className="max-w-md mx-auto px-4 pt-16 pb-24 relative">
          <div className="p-6 md:p-8 bg-surface border border-red-500/30 rounded-[2rem] shadow-2xl backdrop-blur-3xl text-center space-y-4">
            <p className="font-header text-lg font-black uppercase tracking-wide text-red-400">{t.pages.login.accountDeleted}</p>
            <p className="text-sm text-muted leading-relaxed">
              Esta cuenta está en suspensión de eliminación. Puedes recuperarla ahora: al recuperarla
              aceptas que <strong className="text-ink">{t.pages.login.deleteWarning}</strong>.
              Si rechazas, no se te otorga la recuperación y se cierra la sesión.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={acceptRecovery}
                className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-white"
              >
                {t.pages.login.recoverMyAccount}
              </button>
              <button
                type="button"
                onClick={rejectRecovery}
                className="inline-flex items-center justify-center rounded-xl border border-border px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-muted hover:text-ink"
              >
                {t.pages.login.noSignOut}
              </button>
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  // Pantalla de verificación en dos pasos: sustituye al formulario de acceso.
  if (twoFactor) {
    return (
      <MainLayout>
        <div className="min-h-[70vh] flex items-center justify-center px-4 py-20">
          <div className="w-full max-w-md p-6 md:p-8 bg-white/5 border border-white/10 rounded-3xl shadow-2xl backdrop-blur-3xl">
            <TwoFactorGate
              ticket={twoFactor.token}
              email={twoFactor.email}
              siteName="MuzicMania"
              oauth={twoFactor.mode === 'oauth'}
              captchaSiteKeyV2={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V2_MUZIC || ''}
              captchaSiteKeyV3={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V3_MUZIC || ''}
              onVerified={async (tokenHash?: string) => {
                if (tokenHash) {
                  try { window.localStorage.setItem('ciszu-auth-pending', '1'); } catch {}
                  const { error: verifyError } = await supabase.auth.verifyOtp({ type: 'magiclink', token_hash: tokenHash });
                  if (verifyError) {
                    try { window.localStorage.removeItem('ciszu-auth-pending'); } catch {}
                    clearOAuthTicket();
                    toast(verifyError.message, 'error');
                    setTwoFactor(null);
                    return;
                  }
                }
                try { window.localStorage.removeItem('ciszu-auth-pending'); } catch {}
                clearOAuthTicket();
                const deletionGate = await checkAccountDeletionGate(supabase);
                if (deletionGate.pending && deletionGate.token) {
                  setTwoFactor(null);
                  setRecovery({ token: deletionGate.token, email: deletionGate.email });
                  return;
                }
                if (deletionGate.deleted) {
                  await supabase.auth.signOut().catch(() => undefined);
                  setTwoFactor(null);
                  return;
                }
                if (isLauncherLogin()) {
                  void finishLauncherFromSession();
                  return;
                }
                router.push('/');
              }}
              onCancel={() => {
                try { window.localStorage.removeItem('ciszu-auth-pending'); } catch {}
                clearOAuthTicket();
                setTwoFactor(null);
                void supabase.auth.signOut();
              }}
            />
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[1000px] h-[1000px] bg-neon-blue/5 rounded-full blur-[180px] animate-pulse" />
      </div>

      <div className="max-w-7xl mx-auto px-6 pt-0 pb-32 space-y-20">
        
        <motion.header 
          initial="hidden" 
          animate="visible" 
          variants={sectionVariants} 
          className="relative space-y-8 pt-12"
        >
          <div className="mb-10">
            <CiszuIdBrand
              ciszuIsotype={<img src={resolveAssetPath('projects/ciszu/content/logos/images/outline/isotype/color/ciszu_logo_isotipo_outline_zwhite_ccolor.svg')} alt={t.pages.login.brandId} width={36} height={36} />}
              appIsotype={<img src={resolveAssetPath('projects/muzicmania/content/logos/images/not-outline/isotype/color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.svg')} alt="MuzicMania" width={36} height={36} />}
              ciszuHref="https://www.ciszu.run.place"
              appHref="/"
              title={t.pages.login.brandIdUpper}
              subtitle="Inicia sesión en MuzicMania con CISZU ID"
            />
          </div>
        </motion.header>

        <motion.section 
          initial="hidden" 
          animate="visible" 
          variants={sectionVariants}
          className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-6 lg:gap-10 items-start"
        >
          <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-neon-blue to-neon-purple rounded-[3rem] blur opacity-20 transition duration-500" />
          <div className="relative p-8 md:p-10 bg-doc-dark border border-white/10 rounded-[3rem] shadow-2xl space-y-6 backdrop-blur-3xl">
            {authNotice && (
              <div
                role="status"
                className={`flex items-start gap-3 rounded-2xl border p-4 text-[11px] font-bold leading-relaxed ${authNotice.type === 'error' ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'}`}
              >
                <span className="flex-1">{authNotice.text}</span>
                <button type="button" onClick={() => setAuthNotice(null)} aria-label="Cerrar aviso" className="shrink-0 text-white/50 hover:text-white">✕</button>
              </div>
            )}
            <form onSubmit={isForgotPassword ? handleForgotPasswordSubmit : handleSubmit} className="space-y-6">
              
              <AnimatePresence mode="popLayout">
                {isForgotPassword ? (
                  <motion.div key="forgot" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6">
                    <div className="text-center space-y-2 mb-4">
                      <div className="w-10 h-10 mx-auto text-neon-blue">{I.lock}</div>
                      <h3 className="text-white font-black uppercase tracking-widest text-sm">{t.pages.login.recoverIdentity}</h3>
                      <p className="text-gray-400 text-[10px] font-bold">{t.pages.login.recoverEmailDesc}</p>
                    </div>
                    {!forgotStep2 ? (
                      <InputField label={t.pages.login.emailLabel} name="identifier" icon={I.mail} placeholder={t.pages.login.phEmail} required value={form.identifier} error={errors.identifier} onChange={handleChange} onBlur={() => validateField('identifier', form.identifier)} />
                    ) : (
                      <>
                        <InputField label={t.pages.login.code6Label} name="twoFactor" icon={I.shield} type="text" placeholder="123456" maxLength={6} required value={form.twoFactor} error={errors.twoFactor} onChange={handleChange} />
                        <InputField label={t.pages.login.newPasswordLabel} name="password" icon={I.lock} type="password" placeholder="••••••••" required value={form.password} error={errors.password} onChange={handleChange} />
                        <InputField label={t.pages.login.repeatPasswordLabel} name="confirmPassword" icon={I.lock} type="password" placeholder="••••••••" required value={form.confirmPassword} error={errors.confirmPassword} onChange={handleChange} />
                      </>
                    )}
                  </motion.div>
                ) :
            !needs2FA ? (
                  <motion.div key="credentials" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6">
                    <InputField label={t.pages.login.userOrEmailLabel} name="identifier" icon={I.user} placeholder={t.pages.login.phUserOrEmail} required value={form.identifier} error={errors.identifier} onChange={handleChange} onBlur={() => validateField('identifier', form.identifier)} />
                    <InputField label={t.pages.login.passwordLabel} name="password" icon={I.lock} type="password" placeholder="••••••••" required value={form.password} error={errors.password} onChange={handleChange} onBlur={() => validateField('password', form.password)} />
                  </motion.div>
                ) : (
                  <motion.div key="2fa" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
                    <div className="text-center space-y-2 mb-4">
                      <div className="w-10 h-10 mx-auto text-neon-cyan">{I.shield}</div>
                      <h3 className="text-white font-black uppercase tracking-widest text-sm">{t.pages.login.twoFactorTitle}</h3>
                      <p className="text-gray-400 text-[10px] font-bold">{t.pages.login.twoFactorDesc}</p>
                    </div>
                    <InputField label={t.pages.login.code2faLabel} name="twoFactor" icon={I.shield} type="text" placeholder="123456" maxLength={6} required value={form.twoFactor} error={errors.twoFactor} onChange={handleChange} onBlur={() => validateField('twoFactor', form.twoFactor)} />
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="pt-2 flex flex-col items-center gap-2">
                <RecaptchaGate
                  enterprise={false}
                    siteKeyV2={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V2_MUZIC || ''}
                    siteKeyV3={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V3_MUZIC || ''}
                  action="login"
                  theme="dark"
                  v3ExecutorRef={v3ExecutorRef}
                  onV2Token={setCaptchaV2}
                  resetKey={captchaResetKey}
                />
                {errors.captcha && <span className="text-red-500 text-[10px] font-bold">{errors.captcha}</span>}
              </div>

              {!isForgotPassword && !needs2FA && (
                <RememberSessionCheckbox site="muzicmania" />
              )}
              <div className="pt-2">
                <Button type="submit" variant="neon" fullWidth size="lg" disabled={loading} className="hover:scale-[1.02] active:scale-[0.98] transition-all">
                  {loading ? 'PROCESANDO...' : isForgotPassword ? (forgotStep2 ? 'RESTABLECER CLAVE' : 'ENVIAR CÓDIGO') : (needs2FA ? 'VERIFICAR Y ACCEDER' : 'INICIALIZAR SESIÓN')}
                </Button>
                {isForgotPassword && (
                  <button type="button" onClick={() => { setIsForgotPassword(false); setForgotStep2(false); }} className="w-full mt-4 text-[10px] text-gray-500 font-bold uppercase tracking-widest hover:text-white transition-all">
                    {t.pages.login.backToLogin}
                  </button>
                )}
              </div>
            </form>

            {!isForgotPassword && (
              <>
                <SharedOAuthProviders onSelect={handleOAuth} />
                <AuthSecondaryActions
                  mode="login"
                  onForgotPassword={() => setIsForgotPassword(true)}
                  registerHref="/register"
                  supportHref="/support"
                />
              </>
            )}
          </div>
          </div>

          {/* Lomo central del libro (solo escritorio) */}
          <div className="relative hidden lg:block self-stretch">
            <div className="absolute inset-y-2 left-0 w-px bg-gradient-to-b from-neon-blue/50 via-white/10 to-neon-purple/50" />
            <div className="absolute inset-y-2 -left-1.5 w-3 rounded-full opacity-50 bg-gradient-to-b from-neon-blue to-neon-purple blur-[1px]" />
          </div>

          {/* Página derecha: beneficios */}
          <AuthBenefitsPanel
            badge="CISZU ID"
            title={t.pages.login.whyLogin}
            items={LOGIN_BENEFITS}
            footerNote={LOGIN_FOOTER}
            accent="#22d3ee"
            accentAlt="#a855f7"
          />
        </motion.section>

      </div>

      <AuthFeedback 
        isVisible={feedback.isVisible}
        type={feedback.type}
        title={feedback.title}
        message={feedback.message}
        onConfirm={() => setFeedback({ ...feedback, isVisible: false })}
      />
    </MainLayout>
  );
}

