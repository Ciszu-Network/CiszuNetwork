'use client';

import { AccountSettingsPanel } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useDict } from '@/components/providers/I18nProvider';

/**
 * Configuración de cuenta (CISZU ID) — paridad entre webs.
 * El panel compartido cubre perfil (nombre display), seguridad (contraseña +
 * OTP C-XXX XXX), sesión (recordar/cerrar), notificaciones y debug.
 */
export default function SettingsPage() {
  const dict = useDict();
  return (
    <div className="min-h-screen pt-24 pb-20 px-4 relative overflow-hidden">
      <div className="max-w-2xl mx-auto space-y-6">
        <nav className="flex flex-wrap items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest">
          <span className="rounded-full border border-neon-blue/40 bg-neon-blue/10 px-3 py-1.5 text-neon-blue">Cuenta</span>
          <a href="https://ciszunetwork.ciszuko-antony.workers.dev/settings" className="rounded-full border border-border px-3 py-1.5 text-muted transition hover:text-ink">Cuenta CISZU ID</a>
        </nav>
        <p className="text-center text-[10px] font-bold uppercase tracking-widest text-muted">Los datos globales de CISZU ID se gestionan en Ciszu Network.</p>

        <header>
          <h1 className="font-header text-2xl font-black uppercase tracking-widest text-ink">{dict.settingsPage.title}</h1>
          <p className="mt-1 text-sm text-muted">
            {dict.settingsPage.subtitleA} <span className="text-ink">{"Ciszuko Antony"}</span>.
          </p>
        </header>
        <AccountSettingsPanel supabase={supabase} site="ciszukoantony" siteName="Ciszuko Antony" />
      </div>
    </div>
  );
}
