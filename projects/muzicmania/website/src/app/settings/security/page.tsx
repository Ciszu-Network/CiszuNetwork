'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import MainLayout from '@/components/templates/MainLayout';
import { Icon } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store';
import { useT } from '@/hooks/useT';
import SettingsHeader from '@/components/layout/SettingsHeader';

const flagFor = (code: string) =>
  code
    .toUpperCase()
    .replace(/./g, (character) => String.fromCodePoint(127397 + character.charCodeAt(0)));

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
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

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

  const locationLabel = [location.city, location.region]
    .filter(Boolean)
    .join(', ') || undefined;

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
            <p className="text-[10px] font-black uppercase tracking-widest text-muted">{t.pages.profileSettings.emailPhoneTitle}</p>
            <div className="mt-3 space-y-3">
              <div className="rounded-xl border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-ink">{user.email || '—'}</p>
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-emerald-300">{t.pages.profileSettings.primaryBadge}</span>
                </div>
                <p className="mt-1 text-[10px] uppercase tracking-widest text-muted">
                  {t.pages.profileSettings.extraEmailsNote}
                </p>
              </div>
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
