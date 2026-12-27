'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BillingPanel, HobbyGate, SettingsDashboard } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useClientI18n } from '@/hooks/useClientI18n';

/**
 * Configuración de cuenta (CISZU ID) — dashboard moderno compartido.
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
    <div className="min-h-screen px-4 pb-20 pt-24 relative overflow-hidden sm:px-6">
      {state === 'loading' && (
        <div className="mx-auto max-w-6xl py-10 text-center text-[10px] font-black uppercase tracking-widest text-muted">
          {t.checking}
        </div>
      )}

      {state === 'guest' && (
        <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-6">
          <h1 className="font-header text-2xl font-black uppercase italic tracking-tight text-ink">{t.title}</h1>
          <p className="text-sm font-bold text-ink">{t.needLogin}</p>
          <p className="text-xs leading-relaxed text-muted">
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
        <SettingsDashboard
          supabase={supabase}
          site="ciszubot"
          siteName="CiszuBot"
          title="SETTINGS"
          billingSlot={
            <HobbyGate feature="billing">
              <BillingPanel
                site="ciszubot"
                siteName="CiszuBot"
                lang={lang.startsWith('en') ? 'en' : 'es'}
                premiumHref="/premium"
              />
            </HobbyGate>
          }
        />
      )}
    </div>
  );
}
