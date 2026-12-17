'use client';

/**
 * AccountSettingsPanel — configuración de CUENTA común a las 4 webs.
 *
 * Se conecta por sí solo (tipado estructural, sin acoplar @supabase):
 *  - Perfil: cambiar el nombre display (user_metadata.display_name).
 *  - Seguridad: cambiar contraseña (con re-autenticación) y OTP por email
 *    (activar con código C-XXX XXX / desactivar) vía /api/auth/2fa.
 *  - Sesión: recordar sesión (persistencia por dispositivo), cerrar sesión y
 *    cerrar TODAS las sesiones (cierre seguro).
 *  - Notificaciones: email y recordatorio de OTP (preferencias en metadata).
 *  - Debug: información de la cuenta y estado (base para permisos de staff).
 *
 * Excluye lo puramente de perfil público (bio, avatar, gustos…), que vive en
 * cada web. La eliminación de cuenta (Danger Zone) es de otra fase.
 */

import { useCallback, useEffect, useState } from 'react';
import { isRememberEnabled, setRememberEnabled } from './rememberSession';
import { performLogout } from './logout';

export interface AccountSettingsSupabase {
  /** Acceso al schema public para roles/estado (opcional; el cliente real lo trae). */
  schema?(name: string): { from(table: string): any } | any;
  auth: {
    getUser(): Promise<{
      data: { user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> | null } | null };
      error: { message: string } | null;
    }>;
    updateUser(attributes: {
      data?: Record<string, unknown>;
      password?: string;
    }): Promise<{ data: unknown; error: { message: string } | null }>;
    signInWithPassword(credentials: {
      email: string;
      password: string;
    }): Promise<{ data: unknown; error: { message: string } | null }>;
    signOut(options?: { scope?: 'global' | 'local' | 'others' }): Promise<{ error: { message: string } | null }>;
    getSession(): Promise<{ data: { session: { access_token: string } | null } }>;
  };
}

export interface AccountSettingsPanelProps {
  supabase: AccountSettingsSupabase;
  site: string;
  siteName?: string;
  apiBase?: string;
}

type UserInfo = {
  id: string;
  email: string;
  metadata: Record<string, unknown>;
  identities: { provider: string }[];
};

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h3 className="font-header text-sm font-black uppercase tracking-widest text-ink">{title}</h3>
      {description && <p className="mt-1 text-xs text-muted leading-relaxed">{description}</p>}
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-left">
      <span className="mb-1 block text-[10px] font-black uppercase tracking-widest text-muted">{label}</span>
      {children}
    </label>
  );
}

const inputCls =
  'w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition focus:border-neon-blue';

const btnPrimary =
  'inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-white transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-50';
const btnGhost =
  'inline-flex items-center justify-center rounded-xl border border-border px-4 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-muted transition hover:text-ink disabled:opacity-50';

import { AccountStatusPanel } from './AccountStatusPanel';
import { VideoVoicePanel } from './VideoVoicePanel';
import { TelemetryPreference } from '../TelemetryTracker';
import MfaSection from './MfaSection';
import { PresenceControl } from '../PresenceControl';
import { CURRENCY_CODES, getStoredCurrency, normalizeCurrency, setStoredCurrency, type CurrencyCode } from '@ciszunetwork/utils';
import { PromoRedeemCard } from '../promo/PromoRedeemCard';

export default function AccountSettingsPanel({
  supabase,
  site,
  siteName = 'Ciszu Network',
  apiBase = '/api/auth/2fa',
}: AccountSettingsPanelProps) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const getPresenceToken = useCallback(
    async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
    [supabase],
  );

  const [displayName, setDisplayName] = useState('');
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [newPw2, setNewPw2] = useState('');
  const [pwMsg, setPwMsg] = useState<string | null>(null);

  const [otpEnabled, setOtpEnabled] = useState<boolean | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpAskCode, setOtpAskCode] = useState(false);
  const [otpMsg, setOtpMsg] = useState<string | null>(null);

  const [remember, setRemember] = useState(false);
  const [emailNotif, setEmailNotif] = useState(true);
  const [otpReminder, setOtpReminder] = useState(true);
  const [notifMsg, setNotifMsg] = useState<string | null>(null);
  // Preferencias de notificación/patrocinio (ecosistema).
  const [sponsorship, setSponsorship] = useState(false);
  const [accountAlerts, setAccountAlerts] = useState(true);
  const [siteNotifs, setSiteNotifs] = useState(true);
  const [newsletter, setNewsletter] = useState(false);
  const [phone, setPhone] = useState('');
  const [savedPhone, setSavedPhone] = useState('');
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [prefsBusy, setPrefsBusy] = useState(false);
  const [currencyPref, setCurrencyPref] = useState<CurrencyCode>('USD');
  const [debugOpen, setDebugOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [myRole, setMyRole] = useState<string | null>(null);
  const [staffView, setStaffView] = useState(false);
  // Step-up: sesión de elevación temporal (token en sessionStorage, 45 min).
  const [elevCode, setElevCode] = useState('');
  const [elevMsg, setElevMsg] = useState<string | null>(null);
  const [elevatedUntil, setElevatedUntil] = useState<number | null>(null);
  const [delPw, setDelPw] = useState('');
  const [delUser, setDelUser] = useState('');
  const [delPhrase, setDelPhrase] = useState('');
  const [delOpen, setDelOpen] = useState(false);
  const [delBusy, setDelBusy] = useState(false);
  const [delMsg, setDelMsg] = useState<string | null>(null);
  // Privacidad del perfil (aplicada especialmente en muzicmania).
  const [visibility, setVisibility] = useState<'public' | 'friends' | 'private'>('public');
  const [visibilityMsg, setVisibilityMsg] = useState<string | null>(null);
  // Vínculos (Google/Microsoft) de la cuenta global CISZU ID.
  const [linkMsg, setLinkMsg] = useState<string | null>(null);
  const [linkBusy, setLinkBusy] = useState<string | null>(null);
  const [linkedProviders, setLinkedProviders] = useState<string[]>([]);

  const api = useCallback(
    async (path: string, init?: RequestInit) => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const res = await fetch(`${apiBase}${path}`, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(init?.headers ?? {}),
        },
      });
      return (await res.json().catch(() => ({}))) as Record<string, unknown>;
    },
    [supabase, apiBase],
  );

  const loadStatus = useCallback(async () => {
    try {
      const status = await api('/status', { method: 'GET' });
      if (typeof status.enabled === 'boolean') setOtpEnabled(status.enabled);
    } catch {
      /* sin sesión o red */
    }
  }, [api]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await supabase.auth.getUser();
        if (cancelled) return;
        if (data.user) {
          const metadata = (data.user.user_metadata ?? {}) as Record<string, unknown>;
          const rawUser = data.user as { identities?: Array<{ provider?: string }> };
          setUser({
            id: data.user.id,
            email: data.user.email ?? '',
            metadata,
            identities: (rawUser.identities ?? [])
              .map((identity) => ({ provider: String(identity.provider ?? '') }))
              .filter((identity) => identity.provider.length > 0),
          });
          // Vínculos registrados por el proxy OAuth (Google/GitHub).
          try {
            const session = await supabase.auth.getSession();
            const token = session.data.session?.access_token;
            if (token) {
              const linkRes = await fetch('/api/account/identities', {
                headers: { Authorization: `Bearer ${token}` },
              });
              const linkJson = (await linkRes.json().catch(() => ({}))) as { providers?: string[] };
              if (Array.isArray(linkJson.providers)) setLinkedProviders(linkJson.providers.map(String));
            }
          } catch {
            // sin vínculos del proxy
          }
          setDisplayName(typeof metadata.display_name === 'string' ? metadata.display_name : '');
          setPhone(typeof metadata.phone === 'string' ? metadata.phone : '');
          setSavedPhone(typeof metadata.phone === 'string' ? metadata.phone : '');
          setEmailNotif(metadata.email_notifications !== false);
          setOtpReminder(metadata.otp_reminder !== false);
          // Preferencias de notificación/patrocinio del ecosistema (tabla RLS).
          try {
            const prefsBase = apiBase.replace(/\/2fa$/, '');
            const session = await supabase.auth.getSession();
            const prefsRes = await fetch(`${prefsBase}/account/preferences`, {
              method: 'GET',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${session.data.session?.access_token ?? ''}`,
              },
            });
            const prefsJson = (await prefsRes.json().catch(() => ({}))) as {
              preferences?: {
                sponsorship_enabled?: boolean;
                account_alerts_enabled?: boolean;
                site_notifications_enabled?: boolean;
                sms_enabled?: boolean;
                newsletter_enabled?: boolean;
                currency?: string;
              };
            };
            const p = prefsJson.preferences;
            if (p) {
              setSponsorship(p.sponsorship_enabled === true);
              setAccountAlerts(p.account_alerts_enabled !== false);
              setSiteNotifs(p.site_notifications_enabled !== false);
              setSmsEnabled(p.sms_enabled === true);
              setNewsletter(p.newsletter_enabled === true);
              if (p.currency) {
                const stored = setStoredCurrency(p.currency, { silent: true });
                setCurrencyPref(stored);
              }
            }
          } catch {
            /* preferencias no disponibles */
          }
          // Preferencia local de moneda (se sincroniza con la cuenta).
          setCurrencyPref((prev) => getStoredCurrency(prev));
          // Rol global en ESTA web (tag de perfil / paneles por rango).
          try {
            const publicDb = supabase.schema?.('public');
            const res = await publicDb
              .from('user_roles')
              .select('role')
              .eq('user_id', data.user.id)
              .eq('website', site)
              .maybeSingle();
            const role = (res?.data as { role?: string } | null)?.role;
            setMyRole(role ?? null);
            const privacyRes = await publicDb
              .from('account_privacy')
              .select('visibility')
              .eq('user_id', data.user.id)
              .maybeSingle();
            const vis = (privacyRes?.data as { visibility?: string } | null)?.visibility;
            if (vis === 'friends' || vis === 'private' || vis === 'public') setVisibility(vis);
            // Vista de staff persistida por usuario y web (la lee el perfil público).
            setStaffView(
              window.localStorage.getItem(`ciszu-staff-view:${site}:${data.user.id}`) === 'on',
            );
            // Step-up: restaura el estado de la sesión de elevación vigente.
            const elevToken = window.sessionStorage.getItem(`ciszu-staff-elevation:${site}`);
            if (elevToken) {
              const exp = Number(elevToken.split('.')[0]);
              if (Number.isFinite(exp) && exp > Date.now()) setElevatedUntil(exp);
            }
          } catch {
            /* sin rol */
          }
        }
      } catch {
        /* sesión no disponible */
      } finally {
        if (!cancelled) setLoading(false);
      }
      if (!cancelled) {
        setRemember(isRememberEnabled(site));
        void loadStatus();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, site, loadStatus]);

  const saveProfile = async () => {
    setProfileMsg(null);
    const value = displayName.trim();
    if (value.length < 2) {
      setProfileMsg('El nombre debe tener al menos 2 caracteres.');
      return;
    }
    const { error } = await supabase.auth.updateUser({ data: { display_name: value } });
    setProfileMsg(error ? error.message : 'Nombre actualizado.');
  };

  const savePassword = async () => {
    setPwMsg(null);
    if (newPw.length < 8) {
      setPwMsg('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (newPw !== newPw2) {
      setPwMsg('Las contraseñas nuevas no coinciden.');
      return;
    }
    if (newPw === curPw) {
      setPwMsg('La contraseña nueva no puede ser la actual.');
      return;
    }
    if (!user?.email) {
      setPwMsg('No hay email de sesión.');
      return;
    }
    // La contraseña es POR SERVICIO (auth dinámico): se cambia en la API del
    // sitio, nunca la contraseña global de Supabase.
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) {
      setPwMsg('Sesión no disponible. Vuelve a iniciar sesión.');
      return;
    }
    const res = await fetch('/api/auth/service/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ currentPassword: curPw, newPassword: newPw }),
    });
    const body = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
    if (!res.ok || body.success !== true) {
      setPwMsg(
        body.error === 'invalid_password'
          ? 'La contraseña actual no es correcta.'
          : body.error === 'no_service_password'
            ? 'Esta web aún no tiene contraseña propia. Inicia sesión de nuevo para crearla.'
            : 'No se pudo actualizar la contraseña.',
      );
      return;
    }
    setCurPw('');
    setNewPw('');
    setNewPw2('');
    setPwMsg('Contraseña de esta web actualizada. Las demás webs mantienen la suya.');
  };

  const toggleOtpOn = async () => {
    setOtpMsg(null);
    setOtpBusy(true);
    try {
      const gen = await api('/generate', { method: 'POST' });
      if (gen.success === false) {
        setOtpMsg(typeof gen.error === 'string' ? gen.error : 'No pudimos enviar la clave.');
      } else {
        setOtpAskCode(true);
        setOtpMsg(`Te enviamos una clave C-XXX XXX a ${user?.email ?? 'tu email'}.`);
      }
    } finally {
      setOtpBusy(false);
    }
  };

  const confirmOtpOn = async () => {
    setOtpMsg(null);
    setOtpBusy(true);
    try {
      const res = await api('/enable', { method: 'POST', body: JSON.stringify({ code: otpCode }) });
      if (res.success === true) {
        setOtpEnabled(true);
        setOtpAskCode(false);
        setOtpCode('');
        setOtpMsg('OTP activado: los próximos inicios de sesión pedirán la clave.');
      } else {
        setOtpMsg(typeof res.error === 'string' ? res.error : 'La clave no es correcta.');
      }
    } finally {
      setOtpBusy(false);
    }
  };

  const disableOtp = async () => {
    setOtpMsg(null);
    setOtpBusy(true);
    try {
      const res = await api('/disable', { method: 'POST' });
      if (res.success === true) {
        setOtpEnabled(false);
        setOtpMsg('OTP desactivado en esta web.');
      } else {
        setOtpMsg(typeof res.error === 'string' ? res.error : 'No pudimos desactivar el OTP.');
      }
    } finally {
      setOtpBusy(false);
    }
  };

  const saveNotifs = async (patch: { email_notifications?: boolean; otp_reminder?: boolean }) => {
    setNotifMsg(null);
    const { error } = await supabase.auth.updateUser({ data: patch });
    setNotifMsg(error ? error.message : 'Preferencias guardadas.');
  };

  const savePhone = async (value: string) => {
    setNotifMsg(null);
    const { error } = await supabase.auth.updateUser({ data: { phone: value } });
    if (error) {
      setNotifMsg(error.message);
      return;
    }
    setSavedPhone(value);
    setNotifMsg('Teléfono guardado.');
  };

  /** Guarda una preferencia del ecosistema (patrocinios, avisos, notificaciones, boletín, moneda). */
  const savePreference = async (key: string, value: boolean | string) => {
    setPrefsBusy(true);
    setNotifMsg(null);
    try {
      const prefsBase = apiBase.replace(/\/2fa$/, '');
      const session = await supabase.auth.getSession();
      const res = await fetch(`${prefsBase}/account/preferences`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.data.session?.access_token ?? ''}`,
        },
        body: JSON.stringify({ [key]: value }),
      });
      const json = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      setNotifMsg(json.success ? 'Preferencia guardada.' : (json.error ?? 'No se pudo guardar.'));
    } catch {
      setNotifMsg('No se pudo guardar la preferencia.');
    } finally {
      setPrefsBusy(false);
    }
  };

  const saveCurrency = async (next: string) => {
    const currency = normalizeCurrency(next);
    setCurrencyPref(currency);
    setStoredCurrency(currency);
    await savePreference('currency', currency);
  };

  const changeRemember = (value: boolean) => {
    setRememberEnabled(site, value);
    setRemember(value);
    setMsg(value ? 'Sesión recordada en este dispositivo.' : 'La sesión ya no se recordará en este dispositivo.');
  };

  /** Vincula un proveedor (Google/GitHub/Microsoft) a la cuenta actual. */
  const linkProvider = async (provider: 'google' | 'azure' | 'github') => {
    setLinkBusy(provider);
    setLinkMsg(null);
    try {
      const auth = supabase.auth as unknown as {
        linkIdentity?(input: {
          provider: string;
          options?: { redirectTo?: string; skipBrowserRedirect?: boolean };
        }): Promise<{ error: { message: string } | null }>;
        signInWithOAuth?(input: {
          provider: string;
          options?: { redirectTo?: string; skipBrowserRedirect?: boolean };
        }): Promise<{ error: { message: string } | null }>;
      };
      const method = auth.linkIdentity ?? auth.signInWithOAuth;
      if (!method) throw new Error('Este proyecto no tiene OAuth configurado.');
      const { error } = await method.call(auth, {
        provider,
        options: {
          redirectTo: typeof window !== 'undefined' ? window.location.href.split('#')[0] : undefined,
          skipBrowserRedirect: false,
        },
      });
      if (error) throw error;
      setLinkMsg('Redirigiendo al proveedor para vincular la cuenta…');
    } catch (error) {
      setLinkMsg(error instanceof Error ? error.message : 'No se pudo iniciar la vinculación.');
    } finally {
      setLinkBusy(null);
    }
  };

  /** Verifica un código step-up (generado en la devcon) y activa la elevación temporal (duración configurada en consola). */
  const verifyStepUp = async () => {
    setElevMsg(null);
    const code = elevCode.trim();
    if (code.length < 8) {
      setElevMsg('Código inválido.');
      return;
    }
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const res = await fetch('/api/staff/elevate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ code }),
      });
      const result = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        token?: string;
        expiresAt?: string;
        error?: string;
      };
      if (!res.ok || result.success !== true || !result.token) {
        setElevMsg(result.error ?? 'No pudimos verificar el código.');
        return;
      }
      window.sessionStorage.setItem(`ciszu-staff-elevation:${site}`, result.token);
      setElevatedUntil(Date.parse(result.expiresAt ?? '') || Date.now() + 45 * 60 * 1000);
      setElevCode('');
      setElevMsg('Sesión step-up activa.');
    } catch {
      setElevMsg('No pudimos verificar el código.');
    }
  };

  const logout = async () => {
    await performLogout(supabase);
  };

  const logoutAll = async () => {
    setMsg(null);
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    if (error) setMsg(error.message);
    else await performLogout(supabase);
  };

  /** Danger Zone: solicita la eliminación (15 días de suspensión, datos guardados). */
  const requestDeletion = async () => {
    setDelMsg(null);
    if (!delPw || !delUser.trim() || delPhrase.trim().toUpperCase() !== 'ELIMINAR') {
      setDelMsg('Completa contraseña, tu usuario exacto y escribe ELIMINAR.');
      return;
    }
    setDelBusy(true);
    try {
      const accountBase = apiBase.replace(/\/2fa$/, '/account');
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const res = await fetch(`${accountBase}/delete-request`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ password: delPw, username: delUser.trim(), phrase: delPhrase }),
      });
      const result = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (!res.ok || result.success !== true) {
        setDelMsg(result.error ?? 'No pudimos procesar la eliminación.');
        return;
      }
      await supabase.auth.signOut().catch(() => {});
      window.location.href = '/';
    } finally {
      setDelBusy(false);
    }
  };

  /** Guarda la privacidad del perfil (aplicada especialmente en muzicmania). */
  const saveVisibility = async (value: 'public' | 'friends' | 'private') => {
    setVisibility(value);
    setVisibilityMsg(null);
    try {
      const accountBase = apiBase.replace(/\/2fa$/, '/account');
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const res = await fetch(`${accountBase}/privacy`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ visibility: value }),
      });
      const result = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      setVisibilityMsg(
        result.success === true ? 'Privacidad actualizada.' : (result.error ?? 'No pudimos guardarla.'),
      );
    } catch {
      setVisibilityMsg('No pudimos guardar la privacidad.');
    }
  };

  if (loading) {
    return (
      <div className="py-10 text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-neon-blue" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted">
        Inicia sesión para ver la configuración de tu cuenta en {siteName}.
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="account-settings">
      {msg && <p className="text-xs font-bold text-brand-300">{msg}</p>}

      <Section title="Perfil" description="Cómo se muestra tu nombre dentro de la web.">
        <Field label="Nombre display">
          <input className={inputCls} value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={40} />
        </Field>
        <div className="flex items-center gap-3">
          <button type="button" className={btnPrimary} onClick={saveProfile}>
            Guardar
          </button>
          {profileMsg && <span className="text-[11px] font-bold text-muted">{profileMsg}</span>}
        </div>
      </Section>

      <Section title="Apariencia y estado" description="Activo, no molestar o desconectado; se muestra junto a tu avatar en toda la web.">
        <PresenceControl getToken={getPresenceToken} website={site} />
      </Section>

      <Section title="Seguridad" description="Contraseña y verificación en dos pasos por email (C-XXX XXX).">
        <Field label="Contraseña actual">
          <input type="password" className={inputCls} value={curPw} onChange={(e) => setCurPw(e.target.value)} autoComplete="current-password" />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Nueva contraseña">
            <input type="password" className={inputCls} value={newPw} onChange={(e) => setNewPw(e.target.value)} autoComplete="new-password" />
          </Field>
          <Field label="Repetir nueva">
            <input type="password" className={inputCls} value={newPw2} onChange={(e) => setNewPw2(e.target.value)} autoComplete="new-password" />
          </Field>
        </div>
        <div className="flex items-center gap-3">
          <button type="button" className={btnPrimary} onClick={savePassword}>
            Cambiar contraseña
          </button>
          {pwMsg && <span className="text-[11px] font-bold text-muted">{pwMsg}</span>}
        </div>

        <div className="h-px bg-border" />

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-ink">
            OTP por email: {otpEnabled === null ? '…' : otpEnabled ? 'ACTIVADO' : 'desactivado'}
          </span>
          {otpEnabled ? (
            <button type="button" className={btnGhost} onClick={disableOtp} disabled={otpBusy}>
              Desactivar OTP
            </button>
          ) : otpAskCode ? (
            <div className="flex w-full flex-wrap items-center gap-2">
              <input
                className={`${inputCls} max-w-[200px]`}
                placeholder="C-123 434"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
              />
              <button type="button" className={btnPrimary} onClick={confirmOtpOn} disabled={otpBusy}>
                Confirmar código
              </button>
            </div>
          ) : (
            <button type="button" className={btnGhost} onClick={toggleOtpOn} disabled={otpBusy}>
              Activar OTP
            </button>
          )}
        </div>
        {otpMsg && <p className="text-[11px] font-bold text-muted">{otpMsg}</p>}
      </Section>

      <MfaSection supabase={supabase} siteName={siteName} />

      <Section title="Sesión" description={`Las sesiones expiran por seguridad; puedes mantenerla recordada en este dispositivo.`}>
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => changeRemember(e.target.checked)}
            className="h-4 w-4 accent-[#22d3ee]"
          />
          <span className="text-xs font-bold text-ink">Recordar sesión en este dispositivo</span>
        </label>
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" className={btnGhost} onClick={logout}>
            Cerrar sesión
          </button>
          <button type="button" className={btnGhost} onClick={logoutAll}>
            Cerrar TODAS las sesiones
          </button>
        </div>
      </Section>

      <Section
        title="Moneda"
        description="Moneda preferida para mostrar precios y procesar compras (conversión fija del ecosistema). Se guarda en tu cuenta y se aplica en todas las webs."
      >
        <div className="flex flex-wrap items-center gap-2">
          {CURRENCY_CODES.map((code) => (
            <button
              key={code}
              type="button"
              disabled={prefsBusy}
              onClick={() => void saveCurrency(code)}
              className={currencyPref === code ? btnPrimary : btnGhost}
            >
              {code}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-muted">
          Moneda actual: <strong className="text-ink">{currencyPref}</strong>. Los importes se convierten con tasas fijas y
          el checkout cobra en esta moneda.
        </p>
      </Section>

      <Section title="Notificaciones" description="Correos del ecosistema. Los patrocinios son anuncios propios de Ciszu Network (nunca de terceros) que puedes activar o desactivar cuando quieras.">
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={sponsorship}
            onChange={(e) => {
              setSponsorship(e.target.checked);
              void savePreference('sponsorship_enabled', e.target.checked);
            }}
            disabled={prefsBusy}
            className="h-4 w-4 accent-[#ff33cc]"
          />
          <span className="text-xs font-bold text-ink">Patrocinios y anuncios del ecosistema</span>
        </label>
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={accountAlerts}
            onChange={(e) => {
              setAccountAlerts(e.target.checked);
              void savePreference('account_alerts_enabled', e.target.checked);
            }}
            disabled={prefsBusy}
            className="h-4 w-4 accent-[#22d3ee]"
          />
          <span className="text-xs font-bold text-ink">Avisos de seguridad de la cuenta</span>
        </label>
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={siteNotifs}
            onChange={(e) => {
              setSiteNotifs(e.target.checked);
              void savePreference('site_notifications_enabled', e.target.checked);
            }}
            disabled={prefsBusy}
            className="h-4 w-4 accent-[#22d3ee]"
          />
          <span className="text-xs font-bold text-ink">Notificaciones de {siteName}</span>
        </label>
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={newsletter}
            onChange={(e) => {
              setNewsletter(e.target.checked);
              void savePreference('newsletter_enabled', e.target.checked);
            }}
            disabled={prefsBusy}
            className="h-4 w-4 accent-[#22d3ee]"
          />
          <span className="text-xs font-bold text-ink">Novedades y boletín del ecosistema</span>
        </label>
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={emailNotif}
            onChange={(e) => {
              setEmailNotif(e.target.checked);
              void saveNotifs({ email_notifications: e.target.checked });
            }}
            className="h-4 w-4 accent-[#22d3ee]"
          />
          <span className="text-xs font-bold text-ink">Recibir emails de la cuenta</span>
        </label>
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={otpReminder}
            onChange={(e) => {
              setOtpReminder(e.target.checked);
              void saveNotifs({ otp_reminder: e.target.checked });
            }}
            className="h-4 w-4 accent-[#22d3ee]"
          />
          <span className="text-xs font-bold text-ink">Recordatorio de verificación OTP</span>
        </label>
        <div className="space-y-2 rounded-xl border border-border p-3">
          <p className="text-xs font-bold text-ink">Avisos por teléfono (SMS)</p>
          <p className="text-[11px] text-muted">Guardamos tu número en la cuenta; el envío usa el proveedor SMS configurado del ecosistema (el plan gratuito actual es limitado).</p>
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onBlur={(e) => { const v = e.target.value.trim(); if (v !== savedPhone) void savePhone(v); }}
            placeholder="+58 412 000 0000"
            className="w-full rounded-xl border border-border bg-transparent px-3 py-2 text-xs text-ink outline-none"
          />
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={smsEnabled}
              onChange={(e) => {
                setSmsEnabled(e.target.checked);
                void savePreference('sms_enabled', e.target.checked);
              }}
              disabled={prefsBusy}
              className="h-4 w-4 accent-[#22d3ee]"
            />
            <span className="text-xs font-bold text-ink">Recibir avisos por SMS en este número</span>
          </label>
        </div>
        {notifMsg && <p className="text-[11px] font-bold text-muted">{notifMsg}</p>}
      </Section>

      <Section title="Información de la cuenta" description="Datos básicos de tu cuenta en esta web.">
        <div className="grid gap-1.5 text-xs text-muted">
          <p>ID de cuenta: <span className="font-bold text-ink">{user.id}</span></p>
          <p>Correo: <span className="font-bold text-ink">{user.email}</span></p>
          <p>Web: <span className="font-bold text-ink">{siteName} ({site})</span></p>
        </div>
      </Section>

      <Section
        title="Códigos PROMO"
        description="Canjea aquí códigos PROMO (un solo uso por cuenta) y consulta tus recompensas activas. Los códigos CC (Creator Content) son distintos de los PROMO: solo se canjean en la tienda de MuzicMania y se renuevan cada 24 horas."
      >
        <PromoRedeemCard bare website={site} getToken={getPresenceToken} showHistory={false} />
      </Section>

      <Section
        title="Vínculos"
        description="Tu CISZU ID (correo principal) y los proveedores vinculados. Vincular Google o Microsoft no desvincula tu cuenta: el correo principal sigue mandando."
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-ink">{user.email || '—'}</p>
            <p className="text-[10px] uppercase tracking-widest text-muted">Correo principal (CISZU ID)</p>
          </div>
          <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-emerald-300">
            Principal
          </span>
        </div>
        {(
          [
            { provider: 'google', label: 'Google' },
            { provider: 'github', label: 'GitHub' },
            { provider: 'azure', label: 'Microsoft' },
          ] as const
        )
          .filter(({ provider }) => {
            if (provider === 'azure') return process.env.NEXT_PUBLIC_AZURE_OAUTH_ENABLED === 'true';
            if (provider === 'github') return process.env.NEXT_PUBLIC_GITHUB_OAUTH_ENABLED === 'true';
            return true;
          })
          .map(({ provider, label }) => {
          const linked = user.identities.some((identity) => identity.provider === provider) || linkedProviders.includes(provider);
          return (
            <div key={provider} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3">
              <div>
                <p className="text-xs font-bold text-ink">{label}</p>
                <p className="text-[10px] uppercase tracking-widest text-muted">{linked ? 'Vinculado' : 'No vinculado'}</p>
              </div>
              {linked ? (
                <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-emerald-300">
                  Vinculado
                </span>
              ) : (
                <button
                  type="button"
                  disabled={linkBusy === provider}
                  onClick={() => void linkProvider(provider)}
                  className={btnGhost}
                >
                  {linkBusy === provider ? 'Vinculando…' : 'Vincular'}
                </button>
              )}
            </div>
          );
        })}
        {linkMsg && <p className="text-[11px] font-bold text-muted">{linkMsg}</p>}
      </Section>

      <Section title="Novedades" description="Cambios y novedades del ecosistema.">
        <a
          href="/changelog"
          className="inline-flex items-center justify-center rounded-xl border border-border px-4 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-muted transition hover:text-ink"
        >
          Ver el changelog de {siteName}
        </a>
      </Section>

      {site === 'muzicmania' && (
        <Section title="Video y voz" description="Volumen del juego sincronizado con tu cuenta.">
          <VideoVoicePanel supabase={supabase} apiBase={apiBase} />
        </Section>
      )}

      <Section title="Estado de la cuenta" description="Roadmap de configuracion, strikes y sanciones activas (con apelacion).">
        <AccountStatusPanel supabase={supabase} apiBase={apiBase} site={site} />
      </Section>

      <TelemetryPreference />
      <Section title="Debug" description="Información técnica de tu cuenta (útil para soporte).">
        <button type="button" className={btnGhost} onClick={() => setDebugOpen((v) => !v)}>
          {debugOpen ? 'Ocultar' : 'Mostrar'} detalles
        </button>
        {debugOpen && (
          <pre className="overflow-x-auto rounded-xl border border-border bg-surface p-3 text-[11px] leading-relaxed text-muted">
{`userId: ${user.id}
email: ${user.email}
website: ${site} (${siteName})
rol: ${myRole ?? 'usuario'}${myRole && ['owner', 'admin', 'mod', 'bot'].includes(myRole) ? ' [con permisos de staff]' : ''}
otp: ${otpEnabled === null ? 'desconocido' : otpEnabled ? 'activado' : 'desactivado'}
remember: ${remember ? 'on' : 'off'}
build: ${typeof window !== 'undefined' ? window.location.host : ''}`}
          </pre>
        )}

        {myRole && ['owner', 'admin', 'mod', 'bot'].includes(myRole) && (
          <label className="flex items-center gap-3 cursor-pointer pt-2">
            <input
              type="checkbox"
              checked={staffView}
              onChange={(e) => {
                setStaffView(e.target.checked);
                try {
                  window.localStorage.setItem(
                    `ciszu-staff-view:${site}:${user?.id ?? ''}`,
                    e.target.checked ? 'on' : 'off',
                  );
                } catch {
                  /* almacenamiento no disponible */
                }
              }}
              className="h-4 w-4 accent-[#ff33cc]"
            />
            <span className="text-xs font-bold text-ink">
              Vista de staff en perfiles ({staffView ? 'activada' : 'desactivada'})
            </span>
          </label>
        )}
        {myRole && ['owner', 'admin', 'mod', 'bot'].includes(myRole) && (
          <p className="text-[10px] font-bold text-muted">
            Panel de {myRole}: las acciones de moderación quedan marcadas con tu identidad (auditoría).
            Para ejecutarlas necesitas una <strong className="text-ink">sesión step-up</strong>: pide/genera
            una clave en la devcon (GESTIÓN DE USUARIOS → STEP-UP) y verifícala aquí.
          </p>
        )}
        {staffView && myRole && ['owner', 'admin', 'mod', 'bot'].includes(myRole) && elevatedUntil === null && (
          <div className="flex w-full flex-wrap items-center gap-2 pt-1">
            <input
              className={`${inputCls} max-w-[260px]`}
              placeholder="Código step-up (devcon)"
              value={elevCode}
              onChange={(e) => setElevCode(e.target.value)}
            />
            <button type="button" className={btnPrimary} onClick={() => void verifyStepUp()}>
              Verificar
            </button>
          </div>
        )}
        {staffView && elevatedUntil !== null && (
          <p className="text-[10px] font-bold text-emerald-400">
            Sesión step-up activa hasta las {new Date(elevatedUntil).toLocaleTimeString()}.
          </p>
        )}
        {elevMsg && <p className="text-[11px] font-bold text-muted">{elevMsg}</p>}
      </Section>

      <Section
        title="Privacidad del perfil"
        description="Público: todo visible. Amigos: los datos detallados (records, historial, logros, amistades y comentarios) solo los ven tus amigos (cuando exista el sistema de amistades) — por ahora solo tú. Privado: solo tú. El nombre, la foto y la bio siguen visibles en todos los niveles. Se aplica especialmente en el perfil público de muzicmania."
      >
        {visibilityMsg && <p className="text-[11px] font-bold text-muted">{visibilityMsg}</p>}
        <div className="flex flex-wrap gap-2">
          {(['public', 'friends', 'private'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => void saveVisibility(level)}
              className={visibility === level ? btnPrimary : btnGhost}
            >
              {level === 'public' ? 'Público' : level === 'friends' ? 'Amigos' : 'Privado'}
            </button>
          ))}
        </div>
      </Section>

      <Section
        title="Danger Zone"
        description="Eliminar tu cuenta CISZU ID: pasa a suspensión de 15 días (desindexada y anonimizada públicamente; tus datos se conservan). Podrás recuperarla iniciando sesión en ese plazo; al recuperarla no podrás eliminarla de nuevo durante 30 días."
      >
        {delMsg && <p className="text-[11px] font-bold text-red-400">{delMsg}</p>}
        {delOpen ? (
          <div className="space-y-3 text-left">
            <Field label="Contraseña actual">
              <input
                type="password"
                className={inputCls}
                value={delPw}
                onChange={(e) => setDelPw(e.target.value)}
                autoComplete="current-password"
              />
            </Field>
            <Field label="Escribe tu nombre de usuario exacto">
              <input className={inputCls} value={delUser} onChange={(e) => setDelUser(e.target.value)} />
            </Field>
            <Field label="Escribe ELIMINAR para confirmar (advertencia final)">
              <input
                className={inputCls}
                value={delPhrase}
                onChange={(e) => setDelPhrase(e.target.value)}
                placeholder="ELIMINAR"
              />
            </Field>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={delBusy}
                onClick={requestDeletion}
                className="inline-flex items-center justify-center rounded-xl bg-red-500/90 px-4 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-white transition hover:bg-red-500 disabled:opacity-50"
              >
                Eliminar mi cuenta
              </button>
              <button
                type="button"
                className={btnGhost}
                onClick={() => {
                  setDelOpen(false);
                  setDelMsg(null);
                }}
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className={btnGhost} onClick={() => setDelOpen(true)}>
            Eliminar cuenta…
          </button>
        )}
      </Section>
    </div>
  );
}

