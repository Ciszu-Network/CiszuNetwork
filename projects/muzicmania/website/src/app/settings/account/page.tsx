'use client';

import { AccountSettingsPanel, BillingPanel } from '@ciszu/ui';
import { useT } from '@/hooks/useT';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store';

/**
 * {t.pages.misc.settingsTitle} (CISZU ID) — paridad entre webs.
 * El panel compartido cubre perfil (nombre display), seguridad (contraseña +
 * OTP C-XXX XXX), sesión (recordar/cerrar), notificaciones y debug.
 */
export default function SettingsPage() {
  const t = useT();
  const lang = useAppStore((state: { lang: string }) => state.lang);
  return (
    <div className="min-h-screen pt-24 pb-20 px-4 relative overflow-hidden">
      <div className="max-w-2xl mx-auto space-y-6">
        <nav className="flex flex-wrap gap-2 text-[10px] font-black uppercase tracking-widest">
          <a href="/settings" className="rounded-full border border-border px-3 py-1.5 text-muted hover:text-ink">Resumen</a>
          <a href="/settings/profile" className="rounded-full border border-border px-3 py-1.5 text-muted hover:text-ink">Perfil</a>
          <span className="rounded-full border border-neon-blue/40 bg-neon-blue/10 px-3 py-1.5 text-neon-blue">Cuenta</span>
        </nav>
        <header>
          <h1 className="font-header text-2xl font-black uppercase tracking-widest text-ink">{t.pages.misc.settingsTitle}</h1>
          <p className="mt-1 text-sm text-muted">
            {t.pages.misc.settingsSubtitleA} <span className="text-ink">MuzicMania</span>.
          </p>
        </header>
        <AccountSettingsPanel supabase={supabase} site="muzicmania" siteName="MuzicMania" />
        <div id="billing">
          <BillingPanel
            site="muzicmania"
            siteName="MuzicMania"
            premiumHref="/premium"
            planName="Free"
            accountApi={null}
            showRemaining={false}
            lang={lang.startsWith('en') ? 'en' : 'es'}
          />
        </div>
      </div>
    </div>
  );
}
