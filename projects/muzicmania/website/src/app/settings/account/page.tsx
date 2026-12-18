'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AccountSettingsPanel, BillingPanel, HobbyGate, Icon } from '@ciszu/ui';
import { useT } from '@/hooks/useT';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store';
import { fetchEconomy } from '@/lib/economy/client';
import SettingsHeader from '@/components/layout/SettingsHeader';

/**
 * {t.pages.misc.settingsTitle} (CISZU ID) — paridad entre webs.
 * El panel compartido cubre perfil (nombre display), seguridad (contraseña +
 * OTP C-XXX XXX), sesión (recordar/cerrar), notificaciones y debug.
 */
export default function SettingsPage() {
  const t = useT();
  const lang = useAppStore((state: { lang: string }) => state.lang);
  const [points, setPoints] = useState<number | null>(null);
  const [showPoints, setShowPoints] = useState(false);
  const [dataBusy, setDataBusy] = useState(false);
  const [dataMsg, setDataMsg] = useState('');
  const [authToken, setAuthToken] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchEconomy()
      .then((snapshot) => {
        if (alive) setPoints(snapshot.wallet.points);
      })
      .catch(() => undefined);
    supabase.auth
      .getSession()
      .then((result: { data: { session?: { access_token?: string | null } | null } }) => {
        if (alive) setAuthToken(result.data.session?.access_token ?? null);
      })
      .catch(() => undefined);
    const { data: authSub } = supabase.auth.onAuthStateChange((_event: unknown, session: { access_token?: string | null } | null) => {
      setAuthToken(session?.access_token ?? null);
    });
    return () => {
      alive = false;
      authSub.subscription.unsubscribe();
    };
  }, []);

  const requestData = async () => {
    setDataBusy(true);
    setDataMsg('');
    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;
      if (!token) throw new Error(t.pages.profileSettings.toastDataNeedLogin);
      const res = await fetch('/api/account/data-request', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(
          body.error === 'data_request_cooldown'
            ? t.pages.profileSettings.toastDataCooldown
            : body.error || t.pages.profileSettings.toastDataFailed,
        );
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ciszu-muzicmania-data-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setDataMsg(t.pages.profileSettings.toastDataDone);
    } catch (error) {
      setDataMsg(error instanceof Error ? error.message : t.pages.profileSettings.toastDataFailed);
    } finally {
      setDataBusy(false);
    }
  };
  return (
    <div className="min-h-screen pt-24 pb-20 px-4 relative overflow-hidden">
      <SettingsHeader />
      <div className="max-w-2xl mx-auto space-y-6">
        <nav className="flex flex-wrap gap-2 text-[10px] font-black uppercase tracking-widest">
          <a href="/settings" className="rounded-full border border-border px-3 py-1.5 text-muted hover:text-ink">{t.pages.profileSettings.navSummary}</a>
          <a href="/settings/profile" className="rounded-full border border-border px-3 py-1.5 text-muted hover:text-ink">{t.pages.profileSettings.navProfile}</a>
          <a href="/settings/security" className="rounded-full border border-border px-3 py-1.5 text-muted hover:text-ink">{t.pages.profileSettings.navSecurity}</a>
          <a href="/settings/status" className="rounded-full border border-border px-3 py-1.5 text-muted hover:text-ink">{t.pages.profileSettings.navStatus}</a>
          <span className="rounded-full border border-neon-blue/40 bg-neon-blue/10 px-3 py-1.5 text-neon-blue">{t.pages.profileSettings.navAccount}</span>
        </nav>
        <header>
          <h1 className="font-header text-2xl font-black uppercase tracking-widest text-ink">{t.pages.misc.settingsTitle}</h1>
          <p className="mt-1 text-sm text-muted">
            {t.pages.misc.settingsSubtitleA} <span className="text-ink">MuzicMania</span>.
          </p>
        </header>
        <section className="rounded-2xl border border-yellow-400/30 bg-yellow-400/5 p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-yellow-300">{t.pages.profileSettings.pointsMzp}</p>
              <p className="mt-1 font-header text-3xl font-black text-ink">
                {points === null ? '—' : showPoints ? points.toLocaleString() : '••••••'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPoints((value) => !value)}
              className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-[9px] font-black uppercase tracking-widest text-muted hover:text-ink"
            >
              <Icon name={showPoints ? 'eye-off' : 'eye'} size={14} />
              {showPoints ? t.pages.profileSettings.hideBtn : t.pages.profileSettings.showBtn}
            </button>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/play" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-yellow-400 to-amber-500 px-4 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-black">
              <Icon name="plus" size={14} /> {t.pages.profileSettings.buyMore}
            </Link>
            <a href="#billing" className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-muted hover:text-ink">
              {t.pages.profileSettings.viewBilling}
            </a>
          </div>
        </section>
        <section className="rounded-2xl border border-border bg-card p-5">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted">{t.pages.profileSettings.myData}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {t.pages.profileSettings.myDataDesc}
          </p>
          <button
            type="button"
            onClick={() => void requestData()}
            disabled={dataBusy}
            className="mt-3 inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-muted hover:text-ink disabled:opacity-50"
          >
            <Icon name="download" size={14} />
            {dataBusy ? t.pages.profileSettings.generating : t.pages.profileSettings.requestMyData}
          </button>
          {dataMsg && <p className="mt-2 text-[11px] font-bold text-neon-cyan">{dataMsg}</p>}
        </section>
        <AccountSettingsPanel supabase={supabase} site="muzicmania" siteName="MuzicMania" />
        <HobbyGate feature="billing">
          <div id="billing">
            <BillingPanel
              site="muzicmania"
              siteName="MuzicMania"
              premiumHref="/premium"
              accountApi="/api/premium/status"
              bearerToken={authToken}
              allowAccountToggle={false}
              showRemaining={false}
              lang={lang.startsWith('en') ? 'en' : 'es'}
            />
          </div>
        </HobbyGate>
      </div>
    </div>
  );
}
