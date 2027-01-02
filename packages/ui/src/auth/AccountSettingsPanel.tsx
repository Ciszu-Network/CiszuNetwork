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

import { useCallback, useEffect, useMemo, useState } from 'react';
import { isRememberEnabled, setRememberEnabled } from './rememberSession';
import CiszuCheckbox from './CiszuCheckbox';
import { performLogout } from './logout';
import { useSmartSave, SmartSaveDock, SmartSaveConfirmModal, useSmartSaveLeaveGuard } from '../smartSave/SmartSave';
import { useHobbyBlock } from '../hobby/HobbyBlock';
import { Icon } from '../Icon';
import { isLauncherEmbedded, notifyEmbedBlocked, preserveEmbedUrl } from '../launcherEntry';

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

export type AccountSettingsView =
  | 'profile'
  | 'security'
  | 'devices'
  | 'notifications'
  | 'privacy'
  | 'billing'
  | 'info'
  | 'status'
  | 'danger';

export interface AccountSettingsPanelProps {
  supabase: AccountSettingsSupabase;
  site: string;
  siteName?: string;
  apiBase?: string;
  /** Sección visible dentro del dashboard moderno. */
  view?: AccountSettingsView;
  /** MuzicMania edita el nombre visible desde su propio panel de perfil. */
  hideProfileName?: boolean;
  /** Endpoint de exportación de datos (p. ej. MuzicMania). */
  dataRequestEndpoint?: string;
}

type UserInfo = {
  id: string;
  email: string;
  metadata: Record<string, unknown>;
  identities: { provider: string }[];
};

function Section({ title, description, children, id }: { title: string; description?: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-2xl border border-border bg-card/80 p-5 shadow-[0_20px_60px_-40px_rgba(0,0,0,0.9)] backdrop-blur-sm sm:p-6">
      <h3 className="font-header text-base font-black uppercase italic tracking-tight text-ink">{title}</h3>
      {description && <p className="mt-1 text-xs text-muted leading-relaxed">{description}</p>}
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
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
import PasswordStrengthBar from './PasswordStrengthBar';
import { passwordMeetsMinimum } from './passwordPolicy';
import { useSecurityGate } from './SecurityVerification';
import ApiTokensSection from './ApiTokensSection';
import { PresenceControl } from '../PresenceControl';
import { CURRENCY_CODES, getStoredCurrency, setStoredCurrency, type CurrencyCode } from '@ciszunetwork/utils/currency';
import { PromoCodeCard } from '../promo/PromoCodeCard';

interface AccountDraft {
  displayName: string;
  emailNotif: boolean;
  otpReminder: boolean;
  sponsorship: boolean;
  accountAlerts: boolean;
  siteNotifs: boolean;
  newsletter: boolean;
  smsEnabled: boolean;
  streakReminders: boolean;
  phone: string;
  currency: CurrencyCode;
  visibility: 'public' | 'friends' | 'private';
  remember: boolean;
}

export function AccountSettingsSections({
  supabase,
  site,
  siteName = 'Ciszu Network',
  apiBase = '/api/auth/2fa',
  view = 'profile',
  hideProfileName = false,
  dataRequestEndpoint,
}: AccountSettingsPanelProps) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'logout-all' | 'delete-account' | null>(null);
  const requestLeave = useSmartSaveLeaveGuard();
  const hobby = useHobbyBlock();
  const promoBlocked = hobby.ready && hobby.isBlocked('promo');
  const security = useSecurityGate({ supabase, siteName, apiBase });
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
  const [smsEnabled, setSmsEnabled] = useState(false);
  const [streakReminders, setStreakReminders] = useState(true);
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
  const [delUserConfirm, setDelUserConfirm] = useState('');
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
  const [dataBusy, setDataBusy] = useState(false);
  const [dataMsg, setDataMsg] = useState('');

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
      const emailEnabled = typeof status.emailEnabled === 'boolean' ? status.emailEnabled : status.enabled;
      if (typeof emailEnabled === 'boolean') setOtpEnabled(emailEnabled);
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
                streak_reminders_enabled?: boolean;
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
              setStreakReminders(p.streak_reminders_enabled !== false);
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
        if (!cancelled) setRemember(isRememberEnabled(site));
      } catch {
        /* sesión no disponible */
      } finally {
        if (!cancelled) {
          setLoading(false);
          setSettingsLoaded(true);
        }
      }
      if (!cancelled) {
        void loadStatus();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase, site, loadStatus]);

  const savePassword = async () => {
    setPwMsg(null);
    if (!passwordMeetsMinimum(newPw)) {
      setPwMsg('La nueva contraseña debe alcanzar el nivel Medio (mínimo 3 de 5 criterios de seguridad).');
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
    // Importancia 3: cambio de contraseña (factores de nivel 3 a 4).
    if (!(await security.verify(3))) {
      setPwMsg('Verificación de seguridad cancelada.');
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

  /** Vincula un proveedor (Google/GitHub/Microsoft) a la cuenta actual. */
  const linkProvider = async (provider: 'google' | 'azure' | 'github') => {
    setLinkBusy(provider);
    setLinkMsg(null);
    if (isLauncherEmbedded()) {
      setLinkBusy(null);
      notifyEmbedBlocked('La vinculación de cuentas con proveedores externos no se puede completar dentro del panel embebido. Abre MuzicMania en el navegador para hacerlo.');
      setLinkMsg('El modo embedido te prohíbe hacer esto.');
      return;
    }
    // Importancia 2: vincular un proveedor OAuth externo.
    if (!(await security.verify(2))) {
      setLinkBusy(null);
      setLinkMsg('Verificación de seguridad cancelada.');
      return;
    }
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
        granted_items?: Array<Record<string, unknown>>;
      };
      if (!res.ok || result.success !== true || !result.token) {
        setElevMsg(result.error ?? 'No pudimos verificar el código.');
        return;
      }
      window.sessionStorage.setItem(`ciszu-staff-elevation:${site}`, result.token);
      setElevatedUntil(Date.parse(result.expiresAt ?? '') || Date.now() + 45 * 60 * 1000);
      setElevCode('');
      setElevMsg('Sesión step-up activa.');
      if (Array.isArray(result.granted_items) && result.granted_items.length > 0 && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('muzic:items-granted', { detail: { items: result.granted_items } }));
      }
    } catch {
      setElevMsg('No pudimos verificar el código.');
    }
  };

  const logout = async () => {
    await performLogout(supabase);
  };

  const logoutAll = async () => {
    setMsg(null);
    // Importancia 1: cerrar todas las sesiones del ecosistema.
    if (!(await security.verify(1))) return;
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    if (error) setMsg(error.message);
    else await performLogout(supabase);
  };

  const validateDeletion = () => {
    setDelMsg(null);
    const username = delUser.trim();
    if (!delPw || !username || delPhrase.trim().toUpperCase() !== 'ELIMINAR') {
      setDelMsg('Completa contraseña, tu usuario exacto y escribe ELIMINAR.');
      return false;
    }
    if (!delUserConfirm.trim() || delUserConfirm.trim().toLowerCase() !== username.toLowerCase()) {
      setDelMsg('Repite tu nombre de usuario exacto: no coincide.');
      return false;
    }
    return true;
  };

  /** Danger Zone: solicita la eliminación (15 días de suspensión, datos guardados). */
  const requestDeletion = async () => {
    if (!validateDeletion()) return;
    // Importancia 4: eliminación de cuenta (máximo nivel de verificación).
    if (!(await security.verify(4))) {
      setDelMsg('Verificación de seguridad cancelada.');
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
        body: JSON.stringify({ password: delPw, username: delUser.trim(), username_confirm: delUserConfirm.trim(), phrase: delPhrase }),
      });
      const result = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (!res.ok || result.success !== true) {
        setDelMsg(result.error ?? 'No pudimos procesar la eliminación.');
        return;
      }
      await supabase.auth.signOut().catch(() => {});
      window.location.href = preserveEmbedUrl('/');
    } catch (error) {
      setDelMsg(error instanceof Error ? error.message : 'No pudimos procesar la eliminación.');
    } finally {
      setDelBusy(false);
    }
  };

  const initialDraft = useMemo<AccountDraft>(
    () => ({
      displayName,
      emailNotif,
      otpReminder,
      sponsorship,
      accountAlerts,
      siteNotifs,
      newsletter,
      smsEnabled,
      streakReminders,
      phone,
      currency: currencyPref,
      visibility,
      remember,
    }),
    [accountAlerts, currencyPref, displayName, emailNotif, newsletter, otpReminder, phone, remember, siteNotifs, smsEnabled, sponsorship, streakReminders, visibility],
  );

  const smartSave = useSmartSave<AccountDraft>({
    initial: initialDraft,
    resetToken: `${user?.id ?? ''}:${settingsLoaded ? '1' : '0'}:${view}`,
    storageKey: `ciszu-account-save:${site}`,
    autoSaveDefault: view !== 'privacy' && view !== 'security',
    guardLabel: `Configuración de cuenta · ${siteName}`,
    save: async (draft, baseline) => {
      const cleanName = draft.displayName.trim();
      const nameChanged = draft.displayName !== baseline.displayName;
      const showName = !hideProfileName;
      if (showName && nameChanged && cleanName.length < 2) {
        throw new Error('El nombre display debe tener al menos 2 caracteres.');
      }
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error('Sesión no disponible. Vuelve a iniciar sesión.');
      const metaPatch: Record<string, unknown> = {};
      if (showName && nameChanged) metaPatch.display_name = cleanName;
      if (draft.phone.trim() !== baseline.phone.trim()) metaPatch.phone = draft.phone.trim();
      if (draft.emailNotif !== baseline.emailNotif) metaPatch.email_notifications = draft.emailNotif;
      if (draft.otpReminder !== baseline.otpReminder) metaPatch.otp_reminder = draft.otpReminder;
      if (Object.keys(metaPatch).length > 0) {
        const { error: authError } = await supabase.auth.updateUser({ data: metaPatch });
        if (authError) throw new Error(authError.message);
      }
      const prefsChanged =
        draft.sponsorship !== baseline.sponsorship ||
        draft.accountAlerts !== baseline.accountAlerts ||
        draft.siteNotifs !== baseline.siteNotifs ||
        draft.newsletter !== baseline.newsletter ||
        draft.smsEnabled !== baseline.smsEnabled ||
        draft.streakReminders !== baseline.streakReminders ||
        draft.currency !== baseline.currency;
      if (prefsChanged) {
        const prefsBase = apiBase.replace(/\/2fa$/, '');
        const prefsRes = await fetch(`${prefsBase}/account/preferences`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            sponsorship_enabled: draft.sponsorship,
            account_alerts_enabled: draft.accountAlerts,
            site_notifications_enabled: draft.siteNotifs,
            newsletter_enabled: draft.newsletter,
            sms_enabled: draft.smsEnabled,
            streak_reminders_enabled: draft.streakReminders,
            currency: draft.currency,
          }),
        });
        if (!prefsRes.ok) {
          const body = (await prefsRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || 'No se pudieron guardar las preferencias.');
        }
      }
      if (draft.visibility !== baseline.visibility) {
        // Importancia 1: visibilidad/privacidad del perfil.
        if (!(await security.verify(1))) {
          throw new Error('Verificación de seguridad cancelada. No se guardó la privacidad.');
        }
        const accountBase = apiBase.replace(/\/2fa$/, '/account');
        const privacyRes = await fetch(`${accountBase}/privacy`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ visibility: draft.visibility }),
        });
        if (!privacyRes.ok) {
          const body = (await privacyRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || 'No se pudo guardar la privacidad.');
        }
      }
      if (draft.remember !== baseline.remember) {
        setRememberEnabled(site, draft.remember);
        setMsg(draft.remember ? 'Sesión recordada en este dispositivo.' : 'La sesión ya no se recordará en este dispositivo.');
      }
      if (draft.currency !== baseline.currency) setStoredCurrency(draft.currency);
    },
    onSaved: async (draft) => {
      setDisplayName(draft.displayName.trim());
      setPhone(draft.phone.trim());
      setEmailNotif(draft.emailNotif);
      setOtpReminder(draft.otpReminder);
      setSponsorship(draft.sponsorship);
      setAccountAlerts(draft.accountAlerts);
      setSiteNotifs(draft.siteNotifs);
      setNewsletter(draft.newsletter);
      setSmsEnabled(draft.smsEnabled);
      setStreakReminders(draft.streakReminders);
      setCurrencyPref(draft.currency);
      setVisibility(draft.visibility);
      setRemember(draft.remember);
      setProfileMsg('Cambios guardados.');
      setNotifMsg('Cambios guardados.');
      setVisibilityMsg('Cambios guardados.');
      if (user) setUser({ ...user, metadata: { ...user.metadata, display_name: draft.displayName.trim(), phone: draft.phone.trim() } });
    },
  });

  const requestMyData = async () => {
    if (!dataRequestEndpoint || dataBusy) return;
    // Importancia 1: exportación de datos personales.
    if (!(await security.verify(1))) {
      setDataMsg('Verificación de seguridad cancelada.');
      return;
    }
    setDataBusy(true);
    setDataMsg('');
    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;
      if (!token) throw new Error('Inicia sesión para solicitar tus datos.');
      const res = await fetch(dataRequestEndpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(
          body.error === 'data_request_cooldown'
            ? 'Ya solicitaste tus datos en las últimas 24 h. Inténtalo más tarde.'
            : 'No se pudo generar el archivo.',
        );
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${siteName.toLowerCase().replace(/\s+/g, '-')}-datos-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setDataMsg('Archivo generado y descargado.');
    } catch (error) {
      setDataMsg(error instanceof Error ? error.message : 'No se pudo generar el archivo.');
    } finally {
      setDataBusy(false);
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

      {view === 'profile' && (
        <>
      {!hideProfileName && (
        <Section id="account-profile" title="Perfil" description="Cómo se muestra tu nombre dentro de la web. Usa la barra de guardado inteligente para confirmar los cambios.">
          <Field label="Nombre display">
            <input className={inputCls} value={smartSave.value.displayName} onChange={(e) => smartSave.update({ displayName: e.target.value })} maxLength={40} />
          </Field>
          <p className="text-[10px] font-bold text-muted">Los cambios de esta sección se confirman con el guardado inteligente.</p>
        </Section>
      )}

      <Section id="account-smart" title="Guardado inteligente" description="Autoguardado con barra de seguimiento, historial y acciones. Si desactivas el autoguardado, los cambios quedan pendientes hasta pulsar Guardar cambios.">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface/60 p-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-neon-blue/35 bg-neon-blue/10 text-neon-blue">
              <Icon name="history" size={17} />
            </span>
            <div>
              <p className="text-xs font-bold text-ink">Autoguardado de configuración</p>
              <p className="text-[10px] text-muted">Se guarda automáticamente tras un pequeño retraso y avisa al cambiar de sección.</p>
            </div>
          </div>
          <CiszuCheckbox
            site={site}
            className="rounded-full border border-border px-3 py-1.5"
            checked={smartSave.autoSave}
            onChange={(event) => smartSave.setAutoSave(event.target.checked)}
            label={smartSave.autoSave ? 'Activado' : 'Desactivado'}
            labelClassName="text-[10px] font-black uppercase tracking-widest text-ink"
          />
        </div>
        <div className="flex flex-wrap gap-2 text-[10px] font-bold text-muted">
          <span className="rounded-full border border-border px-2.5 py-1">Guardados en sesión: {smartSave.savesSession}</span>
          <span className="rounded-full border border-border px-2.5 py-1">Guardados totales: {smartSave.savesTotal}</span>
          <span className="rounded-full border border-border px-2.5 py-1">Historial: {smartSave.history.length} paso(s)</span>
          {smartSave.lastSavedAt && <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-emerald-300">Último guardado: {new Date(smartSave.lastSavedAt).toLocaleTimeString()}</span>}
        </div>
      </Section>

      <Section id="account-appearance" title="Apariencia y estado" description="Activo, no molestar o desconectado; se muestra junto a tu avatar en toda la web.">
        <PresenceControl getToken={getPresenceToken} website={site} />
      </Section>
        </>
      )}

      {view === 'security' && (
        <>
      <Section id="account-security" title="Seguridad" description="Cambia la contraseña de esta web. Los métodos de verificación en dos pasos (OTP por correo, TOTP, passkeys, llave USB o SMS) se gestionan abajo en MFA. Las acciones sensibles piden verificación según su nivel de importancia (0 = sin verificación; 1 a 4 = factores configurados desde OTP hasta códigos de recuperación).">
        <Field
          label={
            <span className="flex items-center gap-1.5">
              <Icon name="lock" size={12} className="text-neon-blue" /> Cambiar contraseña · Contraseña actual
            </span>
          }
        >
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <Icon name="lock" size={14} />
            </span>
            <input
              type="password"
              className={`${inputCls} pl-9`}
              placeholder="Escribe tu contraseña actual"
              value={curPw}
              onChange={(e) => setCurPw(e.target.value)}
              autoComplete="current-password"
            />
          </div>
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Field
              label={
                <span className="flex items-center gap-1.5">
                  <Icon name="key" size={12} className="text-neon-blue" /> Nueva contraseña
                </span>
              }
            >
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                  <Icon name="key" size={14} />
                </span>
                <input
                  type="password"
                  className={`${inputCls} pl-9`}
                  placeholder="Crea una contraseña segura"
                  value={newPw}
                  onChange={(e) => setNewPw(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
            </Field>
            <PasswordStrengthBar password={newPw} />
          </div>
          <Field
            label={
              <span className="flex items-center gap-1.5">
                <Icon name="verified" size={12} className="text-neon-blue" /> Repetir nueva contraseña
              </span>
            }
          >
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
                <Icon name="verified" size={14} />
              </span>
              <input
                type="password"
                className={`${inputCls} pl-9`}
                placeholder="Repite la nueva contraseña"
                value={newPw2}
                onChange={(e) => setNewPw2(e.target.value)}
                autoComplete="new-password"
              />
            </div>
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={`${btnPrimary} gap-2`} onClick={savePassword}>
            <Icon name="security" size={14} /> Cambiar contraseña
          </button>
          {pwMsg && <span className="text-[11px] font-bold text-muted">{pwMsg}</span>}
        </div>

      </Section>

      <MfaSection
        supabase={supabase}
        siteName={siteName}
        emailOtpApiBase={apiBase}
        onEmailOtpChange={setOtpEnabled}
        requestVerification={security.verify}
      />

      <Section id="account-api-tokens" title="API tokens" description="Crea tokens personales para usar las APIs de esta web con alcance limitado. Siempre requieren 2FA al crearse.">
        <ApiTokensSection supabase={supabase} site={site} siteName={siteName} />
      </Section>
        </>
      )}

      {view === 'devices' && (
        <>
      <Section id="account-session" title="Sesión" description={`Las sesiones expiran por seguridad; puedes mantenerla recordada en este dispositivo. Los cambios se confirman con la barra de guardado inteligente.`}>
        <CiszuCheckbox
          site={site}
          checked={smartSave.value.remember}
          onChange={(e) => smartSave.update({ remember: e.target.checked })}
          label="Recordar sesión en este dispositivo"
          labelClassName="text-xs font-bold text-ink"
        />
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            className={btnGhost}
            onClick={() =>
              requestLeave(() => { void logout(); }, {
                title: 'Cambios sin guardar antes de cerrar sesión',
                description: 'Tienes cambios pendientes en la configuración. Si cierras sesión ahora se perderán.',
              })
            }
          >
            Cerrar sesión
          </button>
          <button
            type="button"
            className={btnGhost}
            onClick={() =>
              requestLeave(() => setConfirmAction('logout-all'), {
                title: 'Cambios sin guardar antes de cerrar sesión',
                description: 'Tienes cambios pendientes en la configuración. Si cierras todas las sesiones ahora se perderán.',
              })
            }
          >
            Cerrar TODAS las sesiones
          </button>
        </div>
      </Section>
        </>
      )}

      {view === 'billing' && (
        <>
      <Section
        id="account-currency"
        title="Moneda"
        description="Moneda preferida para mostrar precios y procesar compras (conversión fija del ecosistema). Se guarda en tu cuenta y se aplica en todas las webs."
      >
        <div className="flex flex-wrap items-center gap-2">
          {CURRENCY_CODES.map((code) => (
            <button
              key={code}
              type="button"
              disabled={smartSave.status === 'saving'}
              onClick={() => smartSave.update({ currency: code })}
              className={smartSave.value.currency === code ? btnPrimary : btnGhost}
            >
              {code}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-muted">
          Moneda actual: <strong className="text-ink">{smartSave.value.currency}</strong>. Los importes se convierten con tasas de referencia actualizadas (17 dic 2026) y
          el checkout cobra en esta moneda.
        </p>
      </Section>
      {!promoBlocked && (
        <Section
          id="account-promo"
          title="Códigos PROMO"
          description="Canjea aquí códigos PROMO (un solo uso por cuenta) y consulta tus recompensas activas. Los códigos CC (Creator Content) son distintos de los PROMO: solo se canjean en la tienda de MuzicMania y se renuevan cada 24 horas."
        >
          <PromoCodeCard website={site} getToken={getPresenceToken} showHistory={false} />
        </Section>
      )}
        </>
      )}

      {view === 'notifications' && (
        <>
      <Section id="account-notifs" title="Notificaciones" description="Correos del ecosistema. Los patrocinios son anuncios propios de Ciszu Network (nunca de terceros) que puedes activar o desactivar cuando quieras.">
        <CiszuCheckbox
          site={site}
          checked={smartSave.value.sponsorship}
          onChange={(e) => smartSave.update({ sponsorship: e.target.checked })}
          label="Patrocinios y anuncios del ecosistema"
          labelClassName="text-xs font-bold text-ink"
        />
        <CiszuCheckbox
          site={site}
          checked={smartSave.value.accountAlerts}
          onChange={(e) => smartSave.update({ accountAlerts: e.target.checked })}
          label="Avisos de seguridad de la cuenta"
          labelClassName="text-xs font-bold text-ink"
        />
        <CiszuCheckbox
          site={site}
          checked={smartSave.value.siteNotifs}
          onChange={(e) => smartSave.update({ siteNotifs: e.target.checked })}
          label={`Notificaciones de ${siteName}`}
          labelClassName="text-xs font-bold text-ink"
        />
        <CiszuCheckbox
          site={site}
          align="start"
          checked={smartSave.value.streakReminders}
          onChange={(e) => smartSave.update({ streakReminders: e.target.checked })}
          label="Recordatorio de racha a punto de perderse"
          description="Avisa cuando estás a tiempo de jugar para no perder tu racha de misiones."
          labelClassName="text-xs font-bold text-ink"
        />
        <CiszuCheckbox
          site={site}
          checked={smartSave.value.newsletter}
          onChange={(e) => smartSave.update({ newsletter: e.target.checked })}
          label="Novedades y boletín del ecosistema"
          labelClassName="text-xs font-bold text-ink"
        />
        <CiszuCheckbox
          site={site}
          checked={smartSave.value.emailNotif}
          onChange={(e) => smartSave.update({ emailNotif: e.target.checked })}
          label="Recibir emails de la cuenta"
          labelClassName="text-xs font-bold text-ink"
        />
        <CiszuCheckbox
          site={site}
          checked={smartSave.value.otpReminder}
          onChange={(e) => smartSave.update({ otpReminder: e.target.checked })}
          label="Recordatorio de verificación OTP"
          labelClassName="text-xs font-bold text-ink"
        />
        <div className="space-y-2 rounded-xl border border-border p-3">
          <p className="text-xs font-bold text-ink">Avisos por teléfono (SMS)</p>
          <p className="text-[11px] text-muted">Guardamos tu número en la cuenta; el envío usa el proveedor SMS configurado del ecosistema (el plan gratuito actual es limitado).</p>
          <input
            type="tel"
            value={smartSave.value.phone}
            onChange={(e) => smartSave.update({ phone: e.target.value })}
            placeholder="+58 412 000 0000"
            className="w-full rounded-xl border border-border bg-transparent px-3 py-2 text-xs text-ink outline-none"
          />
          <CiszuCheckbox
            site={site}
            checked={smartSave.value.smsEnabled}
            onChange={(e) => smartSave.update({ smsEnabled: e.target.checked })}
            label="Recibir avisos por SMS en este número"
            labelClassName="text-xs font-bold text-ink"
          />
        </div>
        {notifMsg && <p className="text-[11px] font-bold text-muted">{notifMsg}</p>}
      </Section>
        </>
      )}

      {view === 'info' && (
        <>
      <Section title="Información de la cuenta" description="Datos básicos de tu cuenta en esta web.">
        <div className="grid gap-1.5 text-xs text-muted">
          <p>ID de cuenta: <span className="font-bold text-ink">{user.id}</span></p>
          <p>Correo: <span className="font-bold text-ink">{user.email}</span></p>
          <p>Web: <span className="font-bold text-ink">{siteName} ({site})</span></p>
        </div>
      </Section>

      {dataRequestEndpoint && (
        <Section title="Mis datos" description="Descarga un archivo JSON con tu perfil, puntuaciones, amigos, mensajes y ajustes. Límite: una solicitud cada 24 horas.">
          <button type="button" onClick={() => void requestMyData()} disabled={dataBusy} className={btnGhost}>
            <Icon name="download" size={14} /> {dataBusy ? 'Generando…' : 'Solicitar mis datos'}
          </button>
          {dataMsg && <p className="text-[11px] font-bold text-neon-cyan">{dataMsg}</p>}
        </Section>
      )}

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

      <TelemetryPreference site={site} />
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
remember: ${smartSave.value.remember ? 'on' : 'off'}
build: ${typeof window !== 'undefined' ? window.location.host : ''}`}
          </pre>
        )}

        {myRole && ['owner', 'admin', 'mod', 'bot'].includes(myRole) && (
          <CiszuCheckbox
            site={site}
            className="pt-2"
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
            label={`Vista de staff en perfiles (${staffView ? 'activada' : 'desactivada'})`}
            labelClassName="text-xs font-bold text-ink"
          />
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
        </>
      )}

      {view === 'status' && (
        <Section title="Estado de la cuenta" description="Roadmap de configuración, strikes y sanciones activas (con apelación).">
          <AccountStatusPanel supabase={supabase} apiBase={apiBase} site={site} />
        </Section>
      )}

      {view === 'privacy' && (
        <>
      <Section
        id="account-privacy"
        title="Privacidad del perfil"
        description="Público: todo visible. Amigos: los datos detallados (records, historial, logros, amistades y comentarios) solo los ven tus amigos (cuando exista el sistema de amistades) — por ahora solo tú. Privado: solo tú. El nombre, la foto y la bio siguen visibles en todos los niveles. Se aplica especialmente en el perfil público de muzicmania."
      >
        <div className="flex flex-wrap gap-2">
          {(['public', 'friends', 'private'] as const).map((level) => (
            <button
              key={level}
              type="button"
              disabled={smartSave.status === 'saving'}
              onClick={() => smartSave.update({ visibility: level })}
              className={smartSave.value.visibility === level ? btnPrimary : btnGhost}
            >
              {level === 'public' ? 'Público' : level === 'friends' ? 'Amigos' : 'Privado'}
            </button>
          ))}
        </div>
      </Section>
        </>
      )}

      {view === 'danger' && (
        <>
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
              <input className={inputCls} value={delUser} onChange={(e) => setDelUser(e.target.value)} autoComplete="off" />
            </Field>
            <Field label="Repite tu nombre de usuario exacto">
              <input className={inputCls} value={delUserConfirm} onChange={(e) => setDelUserConfirm(e.target.value)} autoComplete="off" />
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
                onClick={() => {
                  if (validateDeletion()) setConfirmAction('delete-account');
                }}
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
        </>
      )}
      <div className="h-24" aria-hidden />
      <SmartSaveDock
        state={smartSave}
        label={`${
          view === 'profile' ? 'Perfil'
            : view === 'notifications' ? 'Notificaciones'
              : view === 'privacy' ? 'Privacidad'
                : view === 'devices' ? 'Dispositivos y sesión'
                  : view === 'billing' ? 'Moneda y facturación'
                    : view === 'security' ? 'Seguridad'
                      : view === 'info' ? 'Información de la cuenta'
                        : view === 'status' ? 'Estado de la cuenta'
                          : 'Zona de peligro'
        } · ${siteName}`}
      />
      {security.modal}
      <SmartSaveConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction === 'logout-all'
            ? 'Cerrar todas las sesiones'
            : 'Eliminar tu cuenta CISZU ID'
        }
        description={
          confirmAction === 'logout-all'
            ? 'Se cerrará tu sesión en todos los dispositivos y webs del ecosistema. Tendrás que volver a iniciar sesión.'
            : 'Tu cuenta entrará en suspensión de 15 días (desindexada y anonimizada públicamente; tus datos se conservan). Podrás recuperarla iniciando sesión dentro de ese plazo.'
        }
        confirmLabel={
          confirmAction === 'logout-all'
            ? 'Cerrar todas'
            : 'Eliminar cuenta'
        }
        danger
        busy={confirmAction === 'delete-account' ? delBusy : false}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          const action = confirmAction;
          setConfirmAction(null);
          if (action === 'logout-all') void logoutAll();
          else if (action === 'delete-account') void requestDeletion();
        }}
      />
    </div>
  );
}

export default AccountSettingsSections;

