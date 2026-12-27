'use client';

import { SettingsDashboard } from '@ciszu/ui';
import { supabase } from '@/config/supabase';

/**
 * Configuración de cuenta (CISZU ID) — dashboard moderno compartido.
 */
export default function SettingsPage() {
  return (
    <div className="min-h-screen px-4 pb-20 pt-24 relative overflow-hidden sm:px-6">
      <SettingsDashboard supabase={supabase} site="ciszukoantony" siteName="Ciszuko Antony" title="SETTINGS" />
    </div>
  );
}
