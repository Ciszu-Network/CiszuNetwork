'use client';

import React, { useState, useEffect } from 'react';
import { useT } from '@/hooks/useT';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import MainLayout from '@/components/templates/MainLayout';
import { Button, useToast, useActivityGuard, AuthBenefitsPanel, AuthSecondaryActions, CiszuCheckbox, CiszuIdBrand, OAuthProviders as SharedOAuthProviders, setCookieConsent, RecaptchaGate, TwoFactorGate, SupabaseEmailOtpPanel } from '@ciszu/ui';
import CountrySelect from '@/components/atoms/CountrySelect';
import DateSelect from '@/components/atoms/DateSelect';
import { useAppStore } from '@/store/useAppStore';
import { supabase } from '@/config/supabase';
import { useRouter } from 'next/navigation';
import AuthFeedback from '@/components/molecules/AuthFeedback';
import { usePageTitle } from '@/lib/usePageTitle';
import { resolveAssetPath } from '@ciszunetwork/cdn';
import { oauthStartUrl } from '@ciszunetwork/utils/site-origin-client';

// --- Icons Library ---
const I = {
  user: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
  mail: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>,
  lock: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>,
  register: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>,
  calendar: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>,
  globe: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>,
  phone: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>,
  badge: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 15v5s3-1.5 5-5V7a2 2 0 0 0-2-2h-6a2 2 0 0 0-2 2v8c2 3.5 5 5 5 5z"/></svg>,
  eye: <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>,
};

// Beneficios "libro de 2 caras" (punto 5 de la tarea de anuncios).
const REGISTER_BENEFITS = [
  {
    icon: <span className="w-full h-full text-neon-purple"><svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg></span>,
    title: 'Menos anuncios',
    description: 'Al registrarte quitamos los anuncios de footer y reducimos la frecuencia del resto. Más ritmo, menos interrupciones.',
  },
  {
    icon: <span className="w-full h-full text-neon-cyan"><svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z"/></svg></span>,
    title: 'Guarda tu progreso',
    description: 'Scores, partidas y preferencias sincronizados en la nube entre todos tus dispositivos.',
  },
  {
    icon: <span className="w-full h-full text-neon-pink"><svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg></span>,
    title: 'Recompensas y VIP futuro',
    description: 'Acceso a recompensas y, próximamente, a un rango VIP que quita los anuncios por completo.',
  },
  {
    icon: <span className="w-full h-full text-neon-blue"><svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="7.5" cy="15.5" r="4.5"/><path d="M10.7 12.3L21 2"/><path d="M17 6l3 3"/></svg></span>,
    title: 'Un solo CISZU ID',
    description: 'Una cuenta para todas las webs del ecosistema: Ciszu Network, CiszukoAntony, MuzicMania y CiszuBot.',
  },
];

const REGISTER_FOOTER = 'Crear tu cuenta es gratis. Usamos tus datos para personalizar anuncios y darte menos publicidad — consulta nuestras políticas en Ciszu Network.';

const InputField = ({ label, name, icon, type = "text", placeholder, maxLength, required = false, isOptional = false, value, error, onChange, onBlur, options }: any) => {
  const [showPassword, setShowPassword] = useState(false);
  const resolvedType = type === 'password' && showPassword ? 'text' : type;
  return (
    <div className="space-y-1 relative">
      <div className="flex items-center justify-between ml-1 mb-2">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 text-neon-pink">{icon}</div>
          <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50">
            {label} {required && <span className="text-red-500">*</span>}
            {isOptional && <span className="text-gray-600 text-[8px] ml-1">(Opcional)</span>}
          </label>
        </div>
        {maxLength && type !== 'select' && (
          <span className={`text-[9px] font-bold ${value.length >= maxLength ? 'text-red-400' : 'text-gray-600'}`}>
            {value.length}/{maxLength}
          </span>
        )}
      </div>
      
      {type === 'select' ? (
        <CountrySelect value={value} onChange={onChange} error={error} />
      ) :
      type === 'date' ? (
        <DateSelect value={value} onChange={onChange} error={error} name={name} />
      ) : (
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
            className={`w-full bg-black/60 border ${error ? 'border-red-500/50' : 'border-white/5'} rounded-2xl px-5 py-4 pr-12 text-white font-header font-bold placeholder:text-gray-700 focus:border-neon-pink/50 transition-all outline-none [color-scheme:dark]`}
          />
          {type === 'password' && (
            <button
              type="button"
              onClick={() => setShowPassword((current: boolean) => !current)}
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              aria-pressed={showPassword}
              title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-white/45 transition-colors hover:bg-white/5 hover:text-white"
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
      )}
      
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

export default function RegisterPage() {
  const t = useT();
  usePageTitle('REGISTER');
  const { begin: beginActivity, end: endActivity } = useActivityGuard();
  const { setHasAcceptedCookies,  user } = useAppStore();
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
      toast(`OAuth de ${provider} disponible próximamente.`, 'warning');
      return;
    }
    try {
      window.location.href = await oauthStartUrl({ site: 'muzicmania', provider: oauthProvider });
    } catch {
      toast(`No se pudo iniciar el acceso con ${provider}. Inténtalo de nuevo.`, 'error');
    }
  };
  // Registro pendiente de verificación C-XXX XXX: guarda el token de la sesión
  // recién creada (la sesión se cierra hasta completar la verificación).
  const [pending, setPending] = useState<{ token: string; email: string; mode?: 'app' | 'supabase' } | null>(null);
  const router = useRouter();
  // Sesión ya activa: no permitir volver a entrar al formulario de auth.
  useEffect(() => {
    let active = true;
    
    supabase.auth.getSession()
      .then(({ data }: { data: { session?: unknown } }) => {
        if (!active || !data.session) return;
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

  useEffect(() => {
    // El registro no inicia sesión: tras verificar el correo se manda al login.
    if (!user) return;
  }, [user]);

  const [form, setForm] = useState({
    username: '',
    displayName: '',
    email: '',
    password: '',
    confirmPassword: '',
    birthDate: '',
    realName: '',
    realLastName: '',
    phone: '',
    nationality: '',
    acceptedTerms: false,
    acceptedMarketing: false,
  });
  // El token de reCAPTCHA es de un solo uso: cada envío fallido reinicia el widget.
  const [captchaResetKey, setCaptchaResetKey] = React.useState(0);
  const [captchaV2, setCaptchaV2] = useState<string | null>(null);
  const v3ExecutorRef = React.useRef<(() => Promise<string | null>) | null>(null);

  // Guard de acciones no recuperables: registro con contenido → no navegar sin aviso.
  useEffect(() => {
    const hasInput = Object.values(form).some((v) => String(v).trim().length > 0);
    if (hasInput) beginActivity('auth-form');
    else endActivity('auth-form');
  }, [form, beginActivity, endActivity]);
  useEffect(() => {
    return () => endActivity('auth-form');
     
  }, []);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [passwordStrength, setPasswordStrength] = useState({ score: 0, text: '', color: 'bg-gray-700' });
  const [showOptional, setShowOptional] = useState(false);

  const sectionVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: 'easeOut' } }
  };

  const validatePassword = (pass: string) => {
    let score = 0;
    if (pass.length > 7) score += 1;
    if (pass.length > 12) score += 1;
    if (/[A-Z]/.test(pass)) score += 1;
    if (/[a-z]/.test(pass)) score += 1;
    if (/[0-9]/.test(pass)) score += 1;
    if (/[^A-Za-z0-9]/.test(pass)) score += 1;

    let text = 'Muy Débil';
    let color = 'bg-red-500';

    if (score >= 5) { text = 'Fuerte'; color = 'bg-neon-cyan'; }
    else if (score >= 3) { text = 'Media'; color = 'bg-yellow-500'; }
    else if (score >= 1) { text = 'Débil'; color = 'bg-red-400'; }
    
    if (pass.length === 0) { text = ''; color = 'bg-gray-700'; score = 0; }

    setPasswordStrength({ score, text, color });
    return score;
  };

  const validateField = (name: string, value: string) => {
    let error = '';
    switch (name) {
      case 'username':
        if (value.includes(' ')) error = 'No se permiten espacios';
        else if (0 < value.length && value.length < 3) error = 'Mínimo 3 caracteres';
        else if (value.length > 20) error = 'Máximo 20 caracteres';
        break;
      case 'displayName':
        if (0 < value.length && value.length < 3) error = 'Mínimo 3 caracteres';
        else if (value.length > 30) error = 'Máximo 30 caracteres';
        break;
      case 'email':
        if (0 < value.length && !/^\S+@\S+\.\S+$/.test(value)) error = 'Formato de email inválido (requiere @)';
        break;
      case 'password':
        if (0 < value.length && value.length < 8) error = 'Mínimo 8 caracteres';
        break;
      case 'confirmPassword':
        if (0 < value.length && value !== form.password) error = 'Las contraseñas no coinciden';
        break;
      case 'birthDate':
        if (value) {
          const birthYear = new Date(value).getFullYear();
          const currentYear = new Date().getFullYear();
          if (currentYear - birthYear < 13) error = 'Debes tener al menos 13 años';
        }
        break;
      case 'acceptedTerms':
        if (!value) error = 'Debes aceptar los términos y condiciones';
        break;
      case 'acceptedMarketing':
        if (!value) error = 'Debes aceptar el tratamiento de datos para comunicaciones';
        break;
      default:
        break;
    }
    setErrors(prev => ({ ...prev, [name]: error }));
    return error;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;
    const val = type === 'checkbox' ? checked : value;
    
    setForm(prev => ({ ...prev, [name]: val }));

    if (type !== 'checkbox') {
      validateField(name, value);
    }
    if (name === 'password') {
      validatePassword(value);
      if (form.confirmPassword) validateField('confirmPassword', form.confirmPassword);
    }
    if (name === 'acceptedTerms' && checked) {
      setCookieConsent('accepted');
      setHasAcceptedCookies(true);
    }
  };


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    // Validar todo
    const newErrors: Record<string, string> = {};
    Object.keys(form).forEach(key => {
      const err = validateField(key, form[key as keyof typeof form] as string);
      if (err) newErrors[key] = err;
    });
    
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setLoading(false);
      return;
    }

    setFeedback({ isVisible: true, type: 'loading', title: 'Registrando', message: 'Verificando disponibilidad de cuenta...' });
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
        body: JSON.stringify({ v2Token: captchaV2, v3Token: v3Token ?? undefined, action: 'register' }),
      });
      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyData.success) {
        throw new Error(verifyData.error || 'Verificación de reCAPTCHA fallida');
      }

      // Verificar username único
      const { data: isAvailable, error: usernameCheckError } = await supabase
        .rpc('check_username_available', { p_username: form.username.trim().toLowerCase() });

      if (!usernameCheckError && isAvailable === false) {
        throw new Error(`El nombre de usuario "@${form.username}" ya está en uso. Elige otro.`);
      }

      setFeedback({ isVisible: true, type: 'loading', title: 'Registrando', message: 'Creando tu cuenta en el sistema MuzicMania...' });

      // Guardia por IP: no se crean cuentas desde orígenes sancionados.
      const guard = (await fetch('/api/auth/register/guard', { method: 'POST' })
        .then((r) => r.json())
        .catch(() => null)) as { blocked?: boolean } | null;
      if (guard?.blocked) {
        throw new Error('No podemos crear cuentas desde esta conexión (origen sancionado). Contacta con soporte.');
      }

      const { data, error } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          emailRedirectTo: `${window.location.origin}/login?verified=1`,
          data: {
            username: form.username.trim().toLowerCase(),
            display_name: form.displayName,
            first_name: form.realName,
            last_name: form.realLastName,
            birth_date: form.birthDate,
            country: form.nationality,
            phone: form.phone
          }
        }
      });

      if (error) {
        if (error.message.includes('already registered') || error.message.includes('User already registered')) {
          throw new Error('Este email ya está registrado. ¿Olvidaste tu contraseña? Ve a Login y usa "Recuperar Clave".');
        }
        if (error.message.includes('invalid')) {
          throw new Error('El formato del email no es válido.');
        }
        throw new Error(error.message);
      }

      // Credenciales por servicio (auth dinámico): esta web + ciszunetwork.
      void fetch('/api/auth/service/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: form.email.trim().toLowerCase(),
          password: form.password,
          username: form.username.trim().toLowerCase(),
          displayName: form.displayName,
        }),
      }).catch(() => undefined);

      if (data.user) {
        // Si el usuario ya existe pero no ha confirmado el email, Supabase devuelve user sin session
        if (!data.session && data.user.identities?.length === 0) {
          // ¿Correo de una cuenta ELIMINADA? Puede re-crearse (con aviso) reemplazando datos.
          const rc = await fetch('/api/auth/account/reclaim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: form.email.trim(),
              password: form.password,
              username: form.username.trim().toLowerCase(),
              display_name: (form.displayName ?? '').trim() || form.username.trim(),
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
          throw new Error('Este email ya está registrado. Intenta iniciar sesión o recuperar tu contraseña.');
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
        setFeedback({ isVisible: false, type: 'success', title: '', message: '' });
        setPending({ token, email: form.email });
      }
    } catch (err: any) {
      setFeedback({ 
        isVisible: true, 
        type: 'error', 
        title: 'Fallo de Registro', 
        message: err.message || 'Error desconocido' 
      });
      setCaptchaResetKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  /** Código verificado: confirma el email, activa el OTP de la web y entra. */
  const handleVerified = async () => {
    if (!pending) return;
    try {
      const res = await fetch('/api/auth/register/complete', {
        method: 'POST',
        headers: { Authorization: `Bearer ${pending.token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.success === false) {
        throw new Error(data.error || 'No pudimos completar el registro.');
      }
      const { error: signInError } = await supabase.auth.signOut();
      if (signInError) throw signInError;
      setPending(null);
      toast('Cuenta verificada. Inicia sesión para continuar.', 'success');
      router.replace('/login?registered=1');
    } catch (err: any) {
      setPending(null);
      setFeedback({ isVisible: true, type: 'error', title: 'Verificación', message: err?.message || 'No pudimos completar el registro.' });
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
    await supabase.auth.signOut().catch(() => {});
    setPending(null);
    toast('Cuenta verificada. Inicia sesión para continuar.', 'success');
    router.replace('/login?registered=1');
  };

  const handleSupabaseResend = async () => {
    if (!pending) return;
    const { error: resendError } = await supabase.auth.resend({ type: 'signup', email: pending.email });
    if (resendError) throw new Error(resendError.message || 'No se pudo reenviar el correo.');
  };

  /** Sin verificación no hay cuenta: se vuelve al formulario con aviso. */
  const handleCancelVerify = () => {
    setPending(null);
    toast('Verificación pendiente: reenvía el formulario para pedir otra clave.', 'error');
  };

  return (
    <MainLayout>
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[1000px] h-[1000px] bg-neon-purple/5 rounded-full blur-[180px] animate-pulse" />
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
              ciszuIsotype={<img src={resolveAssetPath('projects/ciszu/content/logos/images/outline/isotype/color/ciszu_logo_isotipo_outline_zwhite_ccolor.svg')} alt={t.pages.register.brandId} width={36} height={36} />}
              appIsotype={<img src={resolveAssetPath('projects/muzicmania/content/logos/images/not-outline/isotype/color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.svg')} alt="MuzicMania" width={36} height={36} />}
              ciszuHref="https://www.ciszu.run.place"
              appHref="/"
              title={t.pages.register.brandIdUpper}
              subtitle="Crea tu cuenta en MuzicMania con CISZU ID"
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
          <div className="absolute -inset-1 bg-gradient-to-r from-neon-purple to-neon-pink rounded-[3rem] blur opacity-20 transition duration-500" />
          <div className="relative p-6 md:p-10 bg-doc-dark border border-white/10 rounded-[3rem] shadow-2xl space-y-6 backdrop-blur-3xl">
                          {pending && (
                <div className="space-y-4" data-testid="register-verification">
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
                    <p className="text-sm font-black uppercase tracking-widest text-emerald-400">Cuenta creada · revisa tu correo</p>
                    <p className="mt-1.5 text-[11px] font-bold leading-relaxed text-gray-300">
                      Enviamos tu código de verificación a <strong className="text-white">{pending.email}</strong>. Revisa tu bandeja de entrada y la carpeta de spam, e ingrésalo aquí abajo para activar tu cuenta.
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

                      siteName="MuzicMania"

                      force

                      onVerified={handleVerified}

                      onCancel={handleCancelVerify}

                    />

                  )}
                </div>
              )}
              <form onSubmit={handleSubmit} className={pending ? 'hidden' : 'space-y-6'}>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InputField label={t.pages.register.userLabel} name="username" icon={I.user} placeholder="CapaSinNombre" maxLength={20} required value={form.username} error={errors.username} onChange={handleChange} onBlur={() => validateField('username', form.username)} />
                <InputField label={t.pages.register.displayLabel} name="displayName" icon={I.badge} placeholder={t.pages.register.phHeroic} maxLength={30} required value={form.displayName} error={errors.displayName} onChange={handleChange} onBlur={() => validateField('displayName', form.displayName)} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InputField label={t.pages.register.emailLabel} name="email" icon={I.mail} type="email" placeholder={t.pages.register.phEmail} required value={form.email} error={errors.email} onChange={handleChange} onBlur={() => validateField('email', form.email)} />
                <InputField label={t.pages.register.birthLabel} name="birthDate" icon={I.calendar} type="date" required value={form.birthDate} error={errors.birthDate} onChange={handleChange} onBlur={() => validateField('birthDate', form.birthDate)} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-1 relative">
                  <InputField label={t.pages.register.passwordLabel} name="password" icon={I.lock} type="password" placeholder="••••••••" required value={form.password} error={errors.password} onChange={handleChange} onBlur={() => validateField('password', form.password)} />
                  {/* Password Strength Bar */}
                  {form.password.length > 0 && (
                    <div className="mt-2 space-y-1">
                      <div className="flex gap-1 h-1.5 w-full bg-black/50 rounded-full overflow-hidden">
                        {[1, 2, 3, 4, 5].map((level) => (
                          <div key={level} className={`h-full flex-1 transition-all duration-500 ${passwordStrength.score >= level ? passwordStrength.color : 'bg-transparent'}`} />
                        ))}
                      </div>
                      <div className="flex justify-between items-center text-[9px] font-bold uppercase tracking-widest">
                        <span className="text-gray-500">{t.pages.register.securityLabel}</span>
                        <span className={passwordStrength.color.replace('bg-', 'text-')}>{passwordStrength.text}</span>
                      </div>
                    </div>
                  )}
                </div>
                <InputField label={t.pages.register.confirmLabel} name="confirmPassword" icon={I.lock} type="password" placeholder="••••••••" required value={form.confirmPassword} error={errors.confirmPassword} onChange={handleChange} onBlur={() => validateField('confirmPassword', form.confirmPassword)} />
              </div>

              {/* Extras Opcionales Toggle */}
              <div className="pt-2">
                <button type="button" onClick={() => setShowOptional(!showOptional)} className="flex items-center gap-2 text-neon-cyan hover:text-white transition-colors text-xs font-bold uppercase tracking-widest">
                  <div className={`w-3 h-3 transition-transform ${showOptional ? 'rotate-90' : ''}`}>{I.globe}</div>
                  {showOptional ? 'Ocultar Datos Opcionales' : 'Completar Datos Opcionales (Recomendado)'}
                </button>
              </div>

              <AnimatePresence>
                {showOptional && (
                  <motion.div 
                    initial={{ height: 0, opacity: 0 }} 
                    animate={{ height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } }} 
                    exit={{ height: 0, opacity: 0, overflow: 'hidden' }} 
                    style={{ overflow: 'hidden' }}
                  >
                    <div className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-white/10 mt-2">
                      <InputField label={t.pages.register.firstNameLabel} name="realName" icon={I.user} placeholder="John" isOptional value={form.realName} error={errors.realName} onChange={handleChange} onBlur={() => validateField('realName', form.realName)} />
                      <InputField label={t.pages.register.lastNameLabel} name="realLastName" icon={I.user} placeholder="Doe" isOptional value={form.realLastName} error={errors.realLastName} onChange={handleChange} onBlur={() => validateField('realLastName', form.realLastName)} />
                      <InputField label="Nacionalidad" name="nationality" icon={I.globe} type="select" placeholder={t.pages.register.phCountry} isOptional value={form.nationality} error={errors.nationality} onChange={handleChange} onBlur={() => validateField('nationality', form.nationality)} />
                      <InputField label={t.pages.register.phoneLabel} name="phone" icon={I.phone} type="tel" placeholder="+1 234 567 8900" isOptional value={form.phone} error={errors.phone} onChange={handleChange} onBlur={() => validateField('phone', form.phone)} />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="pt-4 space-y-3">
                <CiszuCheckbox
                  site="muzicmania"
                  align="start"
                  name="acceptedTerms"
                  checked={form.acceptedTerms}
                  onChange={handleChange}
                  required
                  className="w-full"
                  labelClassName="text-[11px] text-gray-400 font-bold leading-relaxed"
                  label={
                    <>
                      {t.pages.register.acceptTermsA} <Link href="/terms" className="text-neon-cyan hover:underline">{t.pages.register.termsService}</Link>{t.pages.register.acceptTermsB} <span className="text-white">Cookies</span> {t.pages.register.mandatoryCookies}
                    </>
                  }
                />
                {errors.acceptedTerms && <span className="text-red-500 text-[10px] font-bold ml-8">{errors.acceptedTerms}</span>}

                <CiszuCheckbox
                  site="muzicmania"
                  align="start"
                  name="acceptedMarketing"
                  checked={form.acceptedMarketing}
                  onChange={handleChange}
                  required
                  className="w-full"
                  labelClassName="text-[11px] text-gray-400 font-bold leading-relaxed"
                  label={
                    <>
                      {t.pages.register.acceptCommsA} <Link href="/terms" className="text-neon-cyan hover:underline">MuzicMania</Link> {t.pages.register.acceptCommsB} <strong className="text-neon-pink">{t.pages.register.acceptCommsC}</strong>
                    </>
                  }
                />
                {errors.acceptedMarketing && <span className="text-red-500 text-[10px] font-bold ml-8">{errors.acceptedMarketing}</span>}

                <div className="pt-2 flex flex-col items-center gap-2">
                  <RecaptchaGate
                    enterprise={false}
                    siteKeyV2={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V2_MUZIC || ''}
                    siteKeyV3={process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY_V3_MUZIC || ''}
                    action="register"
                    theme="dark"
                    v3ExecutorRef={v3ExecutorRef}
                    onV2Token={setCaptchaV2}
                    resetKey={captchaResetKey}
                  />
                  {errors.captcha && <span className="text-red-500 text-[10px] font-bold">{errors.captcha}</span>}
                </div>
            </div>

              <div className="pt-4">
                <Button type="submit" variant="neon" fullWidth size="lg" className="!bg-neon-purple !text-white shadow-neon-purple hover:scale-[1.02] active:scale-[0.98] transition-all">
                  {t.pages.register.submitTitle}
                </Button>
              </div>
            </form>

            <SharedOAuthProviders onSelect={handleOAuth} />
            <AuthSecondaryActions
              mode="register"
              loginHref="/login"
              supportHref="/support"
            />
          </div>
          </div>

          {/* Lomo central del libro (solo escritorio) */}
          <div className="relative hidden lg:block self-stretch">
            <div className="absolute inset-y-2 left-0 w-px bg-gradient-to-b from-neon-purple/50 via-white/10 to-neon-pink/50" />
            <div className="absolute inset-y-2 -left-1.5 w-3 rounded-full opacity-50 bg-gradient-to-b from-neon-purple to-neon-pink blur-[1px]" />
          </div>

          {/* Página derecha: beneficios */}
          <AuthBenefitsPanel
            badge="CISZU ID"
            title={t.pages.register.whyCreate}
            items={REGISTER_BENEFITS}
            footerNote={REGISTER_FOOTER}
            accent="#a855f7"
            accentAlt="#f472b6"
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
