'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getActiveSeasonCore, type ActiveSeasonCore } from './seasonData';

interface SeasonContextValue {
  season: ActiveSeasonCore | null;
  decorationsOn: boolean;
  setDecorationsOn: (enabled: boolean) => void;
}

const SeasonCtx = createContext<SeasonContextValue | null>(null);

function storageKey(site: string) {
  return `ciszu_season_decorations:${site}`;
}

/**
 * Temporadas ligeras para webs sin juego (Ciszu Network, Ciszuko Antony y
 * CiszuBot): la temporada se deriva del mes UTC y la preferencia Deco Tempo
 * vive en localStorage por web para que también funcione sin iniciar sesión.
 */
export function SeasonProvider({ site, children }: { site: string; children: React.ReactNode }) {
  const [season, setSeason] = useState<ActiveSeasonCore | null>(null);
  const [decorationsOn, setDecorationsState] = useState(true);

  useEffect(() => {
    setSeason(getActiveSeasonCore(new Date()));
    try {
      const raw = window.localStorage.getItem(storageKey(site));
      setDecorationsState(raw !== '0');
    } catch {
      setDecorationsState(true);
    }
  }, [site]);

  useEffect(() => {
    const onStorage = (event: Event) => {
      const detail = (event as CustomEvent<{ site?: string; enabled?: boolean }>).detail;
      if (detail?.site && detail.site !== site) return;
      if (typeof detail?.enabled === 'boolean') {
        setDecorationsState(detail.enabled);
        return;
      }
      try {
        setDecorationsState(window.localStorage.getItem(storageKey(site)) !== '0');
      } catch {
        /* storage no disponible */
      }
    };
    window.addEventListener('ciszu-season-decorations', onStorage);
    return () => window.removeEventListener('ciszu-season-decorations', onStorage);
  }, [site]);

  const setDecorationsOn = useCallback((enabled: boolean) => {
    setDecorationsState(enabled);
    try {
      window.localStorage.setItem(storageKey(site), enabled ? '1' : '0');
    } catch {
      /* storage no disponible */
    }
    try {
      window.dispatchEvent(new CustomEvent('ciszu-season-decorations', { detail: { site, enabled } }));
    } catch {
      /* sin window */
    }
  }, [site]);

  const value = useMemo<SeasonContextValue>(
    () => ({ season, decorationsOn, setDecorationsOn }),
    [decorationsOn, season, setDecorationsOn],
  );

  return <SeasonCtx.Provider value={value}>{children}</SeasonCtx.Provider>;
}

export function useSeason(): SeasonContextValue {
  const ctx = useContext(SeasonCtx);
  if (!ctx) {
    throw new Error('useSeason debe usarse dentro de <SeasonProvider>');
  }
  return ctx;
}
