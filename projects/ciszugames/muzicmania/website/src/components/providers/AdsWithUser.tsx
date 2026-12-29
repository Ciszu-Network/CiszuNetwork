'use client';

// Envuelve AdsProvider pasándole el userId del usuario autenticado (CISZU ID)
// para que el sistema ADS registre en ads_impressions cuántos anuncios ha
// visto cada usuario registrado (punto 4 del sistema de anuncios).
// Además consulta los flags de anuncios (staff / anuncios obligatorios):
// staff y premium no ven anuncios ni indicadores salvo que staff active los
// anuncios obligatorios desde su panel.

import { useEffect, useState } from 'react';
import { AdsProvider, isLauncherEntry, isLauncherRuntime } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store/useAppStore';
import { usePremiumAccess } from '@/lib/premium/client';
import { isPremiumAccount } from '@/lib/premiumStatus';
import { getLauncherVip } from '@/lib/launcherVip';

const STAFF_ROLES = new Set(['owner', 'admin', 'mod', 'moderator', 'modder', 'staff']);

export default function AdsWithUser({
  site,
  children,
}: {
  site: string;
  children: React.ReactNode;
}) {
  const user = useAppStore().user;
  const userId = user?.id ?? null;
  const role = String(user?.role || '').toLowerCase();
  const clientStaff = STAFF_ROLES.has(role);
  const { hasPremium } = usePremiumAccess();
  const premium = Boolean(user && (hasPremium || isPremiumAccount(user))) || getLauncherVip();
  const [flags, setFlags] = useState<{ staff: boolean; mandatoryAds: boolean }>({ staff: false, mandatoryAds: false });

  useEffect(() => {
    if (site !== 'muzicmania') {
      setFlags({ staff: false, mandatoryAds: false });
      return;
    }
    let alive = true;
    const refresh = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        const response = await fetch('/api/ads/flags', {
          cache: 'no-store',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!response.ok) return;
        const payload = (await response.json()) as { staff?: boolean; mandatoryAds?: boolean };
        if (!alive) return;
        setFlags({ staff: Boolean(payload.staff), mandatoryAds: Boolean(payload.mandatoryAds) });
      } catch {
        /* mantiene el estado anterior */
      }
    };
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 60_000);
    const onRefresh = () => { void refresh(); };
    window.addEventListener('ciszu:ads:refresh', onRefresh);
    window.addEventListener('muzic:premium', onRefresh);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener('ciszu:ads:refresh', onRefresh);
      window.removeEventListener('muzic:premium', onRefresh);
    };
  }, [site, userId]);

  return (
    <AdsProvider
      site={site}
      authenticated={!!user}
      premium={premium}
      staff={flags.staff || clientStaff}
      mandatoryAds={flags.mandatoryAds}
      launcher={isLauncherEntry() || isLauncherRuntime()}
      userId={userId}
    >
      {children}
    </AdsProvider>
  );
}
