'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import MainLayout from '@/components/templates/MainLayout';
import { ApiTokensSection, Icon } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store';
import { useT } from '@/hooks/useT';
import SettingsHeader from '@/components/layout/SettingsHeader';

const flagFor = (code: string) =>
  code
    .toUpperCase()
    .replace(/./g, (character) => String.fromCodePoint(127397 + character.charCodeAt(0)));

interface DeviceRow {
  id: string;
  site: string;
  browser: string | null;
  os: string | null;
  device_type: string;
  ip: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  first_seen: string;
  last_seen: string;
}

interface EmailEntry {
  email: string;
  site: string;
  verified: boolean;
  primary: boolean;
  createdAt: string;
}

export default function SecurityPage() {
  const t = useT();
  const user = useAppStore((state: { user: { id: string } | null }) => state.user);
  const [ip, setIp] = useState('');
  const [location, setLocation] = useState<{ country?: string; region?: string; city?: string }>({});
  const [showIp, setShowIp] = useState(false);
  const [phone, setPhone] = useState('');
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneMsg, setPhoneMsg] = useState('');
  const [device, setDevice] = useState({ browser: 'Navegador', os: 'Desconocido', mobile: false });
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [emails, setEmails] = useState<EmailEntry[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [verifyFor, setVerifyFor] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [emailMsg, setEmailMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const apiFetch = async (path: string, init: RequestInit = {}) => {
    const { data: session } = await supabase.auth.getSession();
    const token = session.session?.access_token;
    if (!token) throw new Error(t.pages.profileSettings.toastNoSession);
    const res = await fetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    });
    return res;
  };

  useEffect(() => {
    const ua = navigator.userAgent;
    const browser = /Edg\//.test(ua)
      ? 'Microsoft Edge'
      : /Chrome\//.test(ua)
        ? 'Google Chrome'
        : /Firefox\//.test(ua)
          ? 'Mozilla Firefox'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Navegador';
    const mobile = /Mobi|Android|iPhone|iPad/i.test(ua);
    const os = /Windows/i.test(ua)
      ? 'Windows'
      : /Android/i.test(ua)
        ? 'Android'
        : /iPhone|iPad/i.test(ua)
          ? 'iOS'
          : /Mac OS X/i.test(ua)
            ? 'macOS'
            : /Linux/i.test(ua)
              ? 'Linux'
              : 'Desconocido';
    setDevice({ browser, os, mobile });
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    (async () => {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;
      if (!token) return;
      const res = await fetch('/api/account/ip', { headers: { Authorization: `Bearer ${token}` } });
      const body = (await res.json().catch(() => ({}))) as {
        ip?: string;
        location?: { country?: string; region?: string; city?: string };
      };
      if (alive) {
        setIp(body.ip || '');
        setLocation(body.location || {});
      }
    })().catch(() => undefined);
    // Registra (o refresca) este dispositivo y trae el historial.
    (async () => {
      try {
        await apiFetch('/api/account/devices', { method: 'POST' });
        const res = await apiFetch('/api/account/devices', { method: 'GET' });
        const body = (await res.json().catch(() => ({}))) as { devices?: DeviceRow[] };
        if (alive) setDevices(body.devices ?? []);
      } catch {
        // sin sesión o red: el historial queda vacío
      }
    })();
    // Correos de la cuenta.
    (async () => {
      try {
        const res = await apiFetch('/api/account/emails', { method: 'GET' });
        const body = (await res.json().catch(() => ({}))) as { emails?: EmailEntry[] };
        if (alive) setEmails(body.emails ?? []);
      } catch {
        // sin sesión o red
      }
    })();
    supabase
      .from('profiles')
      .select('phone')
      .eq('id', user.id)
      .maybeSingle()
      .then((result: { data: { phone?: string } | null }) => {
        if (alive) setPhone(result.data?.phone || '');
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [user?.id]);

  const savePhone = async () => {
    if (!user?.id || phoneBusy) return;
    setPhoneBusy(true);
    setPhoneMsg('');
    try {
      const { error } = await supabase.from('profiles').update({ phone: phone.trim() || null }).eq('id', user.id);
      if (error) throw error;
      setPhoneMsg(t.pages.profileSettings.toastPhoneSaved);
    } catch (error) {
      setPhoneMsg(error instanceof Error ? error.message : t.pages.profileSettings.toastSaveFailed);
    } finally {
      setPhoneBusy(false);
    }
  };

  const closeAll = async () => {
    setBusy(true);
    setMessage('');
    try {
      const { error } = await supabase.auth.signOut({ scope: 'global' });
      if (error) throw error;
      setMessage(t.pages.profileSettings.toastAllClosed);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t.pages.profileSettings.toastCloseFailed);
    } finally {
      setBusy(false);
    }
  };

  const addEmail = async (target?: string) => {
    const email = (target ?? newEmail).trim();
    if (!email || emailBusy) return;
    setEmailBusy(true);
    setEmailMsg('');
    try {
      const res = await apiFetch('/api/account/emails', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      const body = (await res.json().catch(() => ({}))) as { success?: boolean; sent?: boolean; error?: string };
      if (res.status === 409 && body.error === 'primary_email') {
        setEmailMsg(t.pages.profileSettings.toastEmailPrimary);
        return;
      }
      if (res.status === 409 && body.error === 'email_in_use') {
        setEmailMsg(t.pages.profileSettings.toastEmailInUse);
        return;
      }
      if (!res.ok || !body.success) {
        setEmailMsg(body.error || t.pages.profileSettings.toastEmailInvalid);
        return;
      }
      setNewEmail('');
      setEmailMsg(body.sent ? t.pages.profileSettings.toastEmailAdded : t.pages.profileSettings.toastEmailSentNoProvider);
      const listRes = await apiFetch('/api/account/emails', { method: 'GET' });
      const listBody = (await listRes.json().catch(() => ({}))) as { emails?: EmailEntry[] };
      setEmails(listBody.emails ?? []);
    } catch (error) {
      setEmailMsg(error instanceof Error ? error.message : t.pages.profileSettings.toastEmailInvalid);
    } finally {
      setEmailBusy(false);
    }
  };

  const verifyEmail = async (email: string) => {
    if (!verifyCode.trim() || verifyBusy) return;
    setVerifyBusy(true);
    setEmailMsg('');
    try {
      const res = await apiFetch('/api/account/emails/verify', {
        method: 'POST',
        body: JSON.stringify({ email, code: verifyCode }),
      });
      const body = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (!res.ok || !body.success) {
        setEmailMsg(body.error === 'invalid_code' ? t.pages.profileSettings.toastCodeInvalid : body.error || t.pages.profileSettings.toastCodeInvalid);
        return;
      }
      setVerifyFor('');
      setVerifyCode('');
      setEmailMsg(t.pages.profileSettings.toastEmailVerified);
      const listRes = await apiFetch('/api/account/emails', { method: 'GET' });
      const listBody = (await listRes.json().catch(() => ({}))) as { emails?: EmailEntry[] };
      setEmails(listBody.emails ?? []);
    } catch (error) {
      setEmailMsg(error instanceof Error ? error.message : t.pages.profileSettings.toastCodeInvalid);
    } finally {
      setVerifyBusy(false);
    }
  };

  const removeEmail = async (email: string) => {
    setEmailMsg('');
    try {
      const res = await apiFetch('/api/account/emails', {
        method: 'DELETE',
        body: JSON.stringify({ email }),
      });
      const body = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (!res.ok || !body.success) {
        setEmailMsg(body.error || t.pages.profileSettings.toastSaveFailed);
        return;
      }
      setEmailMsg(t.pages.profileSettings.toastEmailRemoved);
      const listRes = await apiFetch('/api/account/emails', { method: 'GET' });
      const listBody = (await listRes.json().catch(() => ({}))) as { emails?: EmailEntry[] };
      setEmails(listBody.emails ?? []);
    } catch (error) {
      setEmailMsg(error instanceof Error ? error.message : t.pages.profileSettings.toastSaveFailed);
    }
  };

  const locationLabel = [location.city, location.region].filter(Boolean).join(', ') || undefined;

  const deviceIcon = (deviceType: string) =>
    deviceType === 'mobile' ? 'smartphone' : deviceType === 'tablet' ? 'tablet' : 'monitor';

  const deviceTypeLabel = (deviceType: string) =>
    deviceType === 'mobile'
      ? t.pages.profileSettings.deviceMobile
      : deviceType === 'tablet'
        ? t.pages.profileSettings.deviceTablet
        : t.pages.profileSettings.deviceDesktop;

  const otherDevices = devices.filter(
    (row) => !(row.browser === device.browser && row.os === device.os),
  );

  return (
    <MainLayout>
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-16 relative">
        <SettingsHeader />
        <header>
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-neon-blue">{t.pages.profileSettings.accountEyebrow}</p>
          <h1 className="mt-2 font-header text-3xl font-black uppercase tracking-widest text-ink">{t.pages.profileSettings.securityDevices}</h1>
          <p className="mt-1 text-sm text-muted">{t.pages.profileSettings.securityDevicesDesc}</p>
        </header>

        <nav className="flex flex-wrap gap-2 text-[10px] font-black uppercase tracking-widest">
          <Link href="/settings/account" className="rounded-full border border-border px-3 py-1.5 text-muted hover:text-ink">{t.pages.profileSettings.navAccountMfa}</Link>
          <span className="rounded-full border border-neon-blue/40 bg-neon-blue/10 px-3 py-1.5 text-neon-blue">{t.pages.profileSettings.navDevices}</span>
          <Link href="/settings/status" className="rounded-full border border-border px-3 py-1.5 text-muted hover:text-ink">{t.pages.profileSettings.navStatus}</Link>
        </nav>

        {!user && <p className="text-sm text-muted">{t.pages.profileSettings.loginToManage}</p>}

        {user && (
          <section className="rounded-2xl border border-amber-400/30 bg-amber-400/5 p-4">
            <p className="text-[10px] font-black uppercase tracking-widest text-amber-200">Verificación en dos pasos (2FA)</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-100/75">
              El <strong>correo (OTP)</strong> cuenta como 2FA. Actívalo en Seguridad → Activar OTP y confirma el primer código enviado a tu email; quedará guardado en esta cuenta y habilita la creación de API tokens.
            </p>
            <Link href="/settings/account#account-security" className="mt-2 inline-flex rounded-lg border border-amber-300/40 bg-amber-300/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-amber-100 hover:bg-amber-300/20">
              Configurar 2FA / OTP
            </Link>
          </section>
        )}

        {user && <ApiTokensSection supabase={supabase as never} site="muzicmania" siteName="MuzicMania" />}

        {user && (
          <section className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-start gap-4">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-neon-blue/10 text-neon-blue">
                <Icon name={device.mobile ? 'smartphone' : 'monitor'} size={24} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-header text-sm font-black uppercase tracking-widest text-ink">{t.pages.profileSettings.thisDevice}</p>
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-emerald-300">{t.pages.profileSettings.activeBadge}</span>
                </div>
                <p className="mt-1 text-xs text-muted">{device.browser} · {device.os}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted">
                    IP: {showIp ? (ip || t.pages.profileSettings.ipUnavailable) : '••••••••'}
                  </p>
                  <button type="button" onClick={() => setShowIp((value) => !value)} className="rounded-lg border border-border px-2 py-1 text-[9px] font-black uppercase tracking-widest text-muted hover:text-ink">
                    {showIp ? t.pages.profileSettings.hideBtn : t.pages.profileSettings.showBtn}
                  </button>
                  {showIp && location.country && (
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted">
                      {flagFor(location.country)} {locationLabel || location.country}
                    </p>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void closeAll()}
                disabled={busy}
                className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-red-300 disabled:opacity-50"
              >
                {busy ? t.pages.profileSettings.closing : t.pages.profileSettings.closeAllSessions}
              </button>
              <Link href="/settings/account" className="rounded-xl border border-border px-4 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-muted hover:text-ink">
                {t.pages.profileSettings.changePasswordMfa}
              </Link>
            </div>
            {message && <p className="mt-3 text-[11px] font-bold text-neon-cyan">{message}</p>}
          </section>
        )}

        {user && (
          <section className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-muted">{t.pages.profileSettings.connectedDevices}</p>
              <p className="text-[10px] font-bold text-muted">{t.pages.profileSettings.deviceNote}</p>
            </div>
            <div className="mt-3 space-y-2">
              {otherDevices.length === 0 ? (
                <p className="text-xs text-muted">{t.pages.profileSettings.noOtherDevices}</p>
              ) : (
                otherDevices.map((row) => (
                  <div key={row.id} className="flex items-start gap-3 rounded-xl border border-border p-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/5 text-muted">
                      <Icon name={deviceIcon(row.device_type)} size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-ink">
                        {row.browser || t.pages.profileSettings.deviceDesktop} · {row.os || '—'}{' '}
                        <span className="ml-1 text-muted">({deviceTypeLabel(row.device_type)})</span>
                      </p>
                      <p className="mt-0.5 text-[10px] uppercase tracking-widest text-muted">
                        {t.pages.profileSettings.firstSeen}: {new Date(row.first_seen).toLocaleString()}
                        {' · '}{t.pages.profileSettings.lastSeen}: {new Date(row.last_seen).toLocaleString()}
                      </p>
                      {row.country && (
                        <p className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-muted">
                          {flagFor(row.country)} {[row.city, row.region].filter(Boolean).join(', ') || row.country}
                        </p>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {user && (
          <section className="rounded-2xl border border-border bg-card p-6">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted">{t.pages.profileSettings.emailsTitle}</p>
            <div className="mt-3 space-y-2">
              {emails.map((entry) => (
                <div key={`${entry.site}:${entry.email}`} className="rounded-xl border border-border p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-xs font-bold text-ink">{entry.email}</p>
                    <div className="flex items-center gap-1.5">
                      {entry.primary && (
                        <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-emerald-300">{t.pages.profileSettings.primaryBadge}</span>
                      )}
                      {!entry.primary && (
                        <span className={`rounded-full border px-2 py-0.5 text-[9px] font-black uppercase tracking-widest ${
                          entry.verified
                            ? 'border-sky-400/40 bg-sky-400/10 text-sky-300'
                            : 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                        }`}>
                          {entry.verified ? t.pages.profileSettings.verifiedBadge : t.pages.profileSettings.pendingBadge}
                        </span>
                      )}
                      {!entry.primary && (
                        <button
                          type="button"
                          onClick={() => void removeEmail(entry.email)}
                          className="rounded-lg border border-border px-2 py-1 text-[9px] font-black uppercase tracking-widest text-muted hover:text-red-300"
                        >
                          {t.pages.profileSettings.removeBtn}
                        </button>
                      )}
                    </div>
                  </div>
                  {!entry.primary && !entry.verified && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {verifyFor === entry.email ? (
                        <>
                          <input
                            type="text"
                            value={verifyCode}
                            onChange={(event) => setVerifyCode(event.target.value)}
                            placeholder={t.pages.profileSettings.verifyCodePlaceholder}
                            className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-neon-blue"
                          />
                          <button
                            type="button"
                            onClick={() => void verifyEmail(entry.email)}
                            disabled={verifyBusy || verifyCode.trim().length < 6}
                            className="rounded-lg border border-neon-blue/40 bg-neon-blue/10 px-2.5 py-2 text-[9px] font-black uppercase tracking-widest text-neon-blue disabled:opacity-50"
                          >
                            {verifyBusy ? t.pages.profileSettings.verifyingEmail : t.pages.profileSettings.verifyBtn}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setVerifyFor(entry.email);
                            setVerifyCode('');
                          }}
                          className="rounded-lg border border-border px-2.5 py-2 text-[9px] font-black uppercase tracking-widest text-muted hover:text-ink"
                        >
                          {t.pages.profileSettings.verifyBtn}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void addEmail(entry.email)}
                        className="rounded-lg border border-border px-2.5 py-2 text-[9px] font-black uppercase tracking-widest text-muted hover:text-ink"
                      >
                        {t.pages.profileSettings.resendBtn}
                      </button>
                    </div>
                  )}
                </div>
              ))}
              <div className="flex flex-wrap gap-2 pt-1">
                <input
                  type="email"
                  value={newEmail}
                  onChange={(event) => setNewEmail(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void addEmail();
                  }}
                  placeholder={t.pages.profileSettings.addEmailPlaceholder}
                  className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-neon-blue"
                />
                <button
                  type="button"
                  onClick={() => void addEmail()}
                  disabled={emailBusy || !newEmail.trim()}
                  className="rounded-lg border border-neon-blue/40 bg-neon-blue/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-neon-blue disabled:opacity-50"
                >
                  {t.pages.profileSettings.addBtn}
                </button>
              </div>
              {emailMsg && <p className="text-[11px] font-bold text-neon-cyan">{emailMsg}</p>}
            </div>
            <p className="mt-3 text-[10px] font-bold uppercase tracking-widest text-muted">
              {t.pages.profileSettings.extraEmailsNote}
            </p>
          </section>
        )}

        {user && (
          <section className="rounded-2xl border border-border bg-card p-6">
            <p className="text-[10px] font-black uppercase tracking-widest text-muted">{t.pages.profileSettings.emailPhoneTitle}</p>
            <div className="mt-3 space-y-3">
              <div className="rounded-xl border border-border p-3">
                <label className="text-[9px] font-black uppercase tracking-widest text-muted">
                  {t.pages.profileSettings.phoneLabel}
                  <input
                    type="tel"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="+58 412 000 0000"
                    className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-neon-blue"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void savePhone()}
                  disabled={phoneBusy}
                  className="mt-2 rounded-xl border border-neon-blue/40 bg-neon-blue/10 px-4 py-2 font-header text-[9px] font-black uppercase tracking-widest text-neon-blue disabled:opacity-50"
                >
                  {phoneBusy ? t.pages.profileSettings.saving : t.pages.profileSettings.savePhoneBtn}
                </button>
                {phoneMsg && <p className="mt-2 text-[11px] font-bold text-neon-cyan">{phoneMsg}</p>}
              </div>
            </div>
          </section>
        )}

        <p className="text-[10px] font-bold uppercase tracking-widest text-muted">
          {t.pages.profileSettings.onlyCurrentDevice}
        </p>
      </div>
    </MainLayout>
  );
}
