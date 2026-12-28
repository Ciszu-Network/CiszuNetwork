'use client';

// Envuelve AdsProvider pasándole el userId del usuario autenticado (CISZU ID)
// para que el sistema ADS registre en ads_impressions cuántos anuncios ha
// visto cada usuario registrado (punto 4 del sistema de anuncios).

import { AdsProvider, isLauncherEntry, isLauncherRuntime } from '@ciszu/ui';
import { useAppStore } from '@/store/useAppStore';
import { usePremiumAccess } from '@/lib/premium/client';
import { getLauncherVip } from '@/lib/launcherVip';

export default function AdsWithUser({
  site,
  children,
}: {
  site: string;
  children: React.ReactNode;
}) {
  const user = useAppStore().user;
  const userId = user?.id ?? null;
  const { hasPremium } = usePremiumAccess();
  const premium = Boolean(user && hasPremium) || getLauncherVip();
  return (
    <AdsProvider
      site={site}
      authenticated={!!user}
      premium={premium}
      launcher={isLauncherEntry() || isLauncherRuntime()}
      userId={userId}
    >
      {children}
    </AdsProvider>
  );
}