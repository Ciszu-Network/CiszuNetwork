'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '@/store/useAppStore';
import { fetchSeasonContext, updateSeasonDecorations } from '@/lib/seasonClient';
import type { SeasonContextResponse } from '@/lib/seasonTypes';

interface SeasonContextValue {
  data: SeasonContextResponse | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<SeasonContextResponse | null>;
  setData: (data: SeasonContextResponse) => void;
  decorationsOn: boolean;
  setDecorationsOn: (enabled: boolean) => Promise<void>;
}

const SeasonCtx = createContext<SeasonContextValue | null>(null);
const DECORATION_STORAGE_KEY = 'muzic_season_decorations';

function readGuestDecorationPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(DECORATION_STORAGE_KEY) !== '0';
  } catch {
    return true;
  }
}

function writeLocalDecorationPreference(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DECORATION_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    /* storage no disponible */
  }
}

export function SeasonProvider({ children }: { children: React.ReactNode }) {
  const user = useAppStore((state: { user: { id?: string } | null }) => state.user);
  const hydrated = useAppStore((state: { isHydrated: boolean }) => state.isHydrated);
  const [data, setDataState] = useState<SeasonContextResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [guestDecorations, setGuestDecorations] = useState(true);
  const [localOverride, setLocalOverride] = useState<boolean | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    setGuestDecorations(readGuestDecorationPreference());
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ enabled?: boolean }>).detail;
      if (typeof detail?.enabled === 'boolean') setGuestDecorations(detail.enabled);
      else setGuestDecorations(readGuestDecorationPreference());
    };
    window.addEventListener('muzic-season-decorations', handler);
    return () => window.removeEventListener('muzic-season-decorations', handler);
  }, []);

  const refresh = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const next = await fetchSeasonContext();
      if (id === requestId.current) {
        setDataState(next);
        setError(null);
        if (next.viewer) setLocalOverride(null);
      }
      return next;
    } catch (cause) {
      if (id === requestId.current) setError(cause instanceof Error ? cause.message : 'season_load_failed');
      return null;
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    setLoading(true);
    void refresh();
  }, [hydrated, user?.id, refresh]);

  useEffect(() => {
    const handler = () => { void refresh(); };
    window.addEventListener('muzic-economy-refresh', handler);
    window.addEventListener('muzic:season-refresh', handler);
    window.addEventListener('muzic:economy-updated', handler);
    window.addEventListener('muzic:wallet-updated', handler);
    return () => {
      window.removeEventListener('muzic-economy-refresh', handler);
      window.removeEventListener('muzic:season-refresh', handler);
      window.removeEventListener('muzic:economy-updated', handler);
      window.removeEventListener('muzic:wallet-updated', handler);
    };
  }, [refresh]);

  const setData = useCallback((next: SeasonContextResponse) => {
    setDataState(next);
    setError(null);
  }, []);

  const decorationsOn = localOverride ?? (user && data?.viewer ? data.viewer.decorations !== false : guestDecorations);

  const setDecorationsOn = useCallback(async (enabled: boolean) => {
    setLocalOverride(enabled);
    setGuestDecorations(enabled);
    writeLocalDecorationPreference(enabled);
    setDataState((prev) => (prev && prev.viewer ? { ...prev, viewer: { ...prev.viewer, decorations: enabled } } : prev));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('muzic-season-decorations', { detail: { enabled } }));
    }
    if (user?.id) {
      try {
        await updateSeasonDecorations(enabled);
      } catch {
        /* se conserva la preferencia local aunque falle el guardado */
      }
    }
  }, [user?.id]);

  const value = useMemo<SeasonContextValue>(
    () => ({ data, loading, error, refresh, setData, decorationsOn, setDecorationsOn }),
    [data, loading, error, refresh, setData, decorationsOn, setDecorationsOn],
  );

  return <SeasonCtx.Provider value={value}>{children}</SeasonCtx.Provider>;
}

export function useSeason(): SeasonContextValue {
  const ctx = useContext(SeasonCtx);
  if (!ctx) throw new Error('useSeason debe usarse dentro de <SeasonProvider>.');
  return ctx;
}

/** Temporada activa calculada en cliente (fallback si el contexto aún carga). */
export function useActiveSeasonOrDefault() {
  const { data } = useSeason();
  return data?.season ?? null;
}
