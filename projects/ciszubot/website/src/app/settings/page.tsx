'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AccountSettingsPanel, BillingPanel, HobbyGate } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useClientI18n } from '@/hooks/useClientI18n';

/**
 * Configuración de cuenta (CISZU ID) — paridad entre webs.
 * Dual Login: el dashboard de CiszuBot usa Discord; esta configuración requiere
 * CISZU ID. Con ambas sesiones, control total.
 */
export default function SettingsPage() {
  const { dict, lang } = useClientI18n();
  const t = dict.settingsPage;
  const [state, setState] = useState<'loading' | 'guest' | 'authed'>('loading');

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setState(data.session ? 'authed' : 'guest');
      })
      .catch(() => {
        if (active) setState('guest');
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen pt-24 pb-20 px-4 relative overflow-hidden">
      <div className="max-w-2xl mx-auto space-y-6">
        <nav className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest">
          <span className="rounded-full border border-neon-blue/40 bg-neon-blue/10 px-3 py-1.5 text-neon-blue">Cuenta</span>
          <a href="https://ciszunetwork.ciszuko-antony.workers.dev/settings" className="rounded-full border border-border px-3 py-1.5 text-muted transition hover:text-ink">Cuenta CISZU ID</a>
        </nav>
        <p className="text-center text-[10px] font-bold uppercase tracking-widest text-muted">Los datos globales de CISZU ID se gestionan en Ciszu Network.</p>

        <header>
          <h1 className="font-header text-2xl font-black uppercase tracking-widest text-ink">{t.title}</h1>
          <p className="mt-1 text-sm text-muted">
            {t.subtitleA} <span className="text-ink">CiszuBot</span>.{' '}
            <span className="text-amber-400 font-bold">{t.dualLogin}</span> el dashboard usa Discord; esta
            configuración requiere CISZU ID.
          </p>
        </header>

        {state === 'loading' && <p className="text-sm text-muted">{t.checking}</p>}

        {state === 'guest' && (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-400/5 p-6 space-y-3">
            <p className="text-sm font-bold text-ink">{t.needLogin}</p>
            <p className="text-xs text-muted">
              Estás en CiszuBot con Discord (o sin sesión). La configuración de cuenta pertenece a CISZU ID.
              Inicia con tu CISZU ID para gestionarla; con ambas sesiones tendrás control total.
            </p>
            <Link
              href="/login?next=%2Fsettings"
              className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-5 py-2.5 font-header text-xs font-black uppercase tracking-widest text-white"
            >
              {t.loginCta}
            </Link>
          </div>
        )}

        {state === 'authed' && (
          <>
            <AccountSettingsPanel supabase={supabase} site="ciszubot" siteName="CiszuBot" />
            <HobbyGate feature="billing">
              <BillingPanel
                site="ciszubot"
                siteName="CiszuBot"
                lang={lang.startsWith('en') ? 'en' : 'es'}
                premiumHref="/premium"
              />
            </HobbyGate>
          </>
        )}
      </div>
    </div>
  );
}
