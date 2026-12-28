'use client';

import { useCallback, useEffect } from 'react';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store/useAppStore';

export interface PremiumAccessClientState {
  hasPremium: boolean;
  plan: string;
  source: string;
  trialActive: boolean;
  trialAvailable: boolean;
  paidActive: boolean;
  betaActive: boolean;
}

/**
 * Estado Premium dinámico del usuario autenticado en MuzicMania.
 * Se guarda en useAppStore.premium para compartirlo entre Navbar, Ads, /play, etc.
 */
// Varias instancias del hook (Navbar, Ads, play, perfil) comparten un único fetch
// durante 60 s para no multiplicar invocaciones a /api/premium/status al montar.
const premiumFetchedAt = new Map<string, number>();
const premiumInflight = new Map<string, Promise<void>>();

export function usePremiumAccess() {
  const user = useAppStore((state: { user?: { id?: string } | null }) => state.user);
  const premium = useAppStore((state: { premium?: { hasPremium: boolean; plan: string; source: string } | null }) => state.premium);
  const setPremium = useAppStore((state: { setPremium: (value: unknown) => void }) => state.setPremium);

  const refresh = useCallback(async (force = false) => {
    if (!user?.id) {
      setPremium(null);
      return;
    }
    const userId = user.id;
    const last = premiumFetchedAt.get(userId) ?? 0;
    if (!force && Date.now() - last < 60_000) return;
    const pending = premiumInflight.get(userId);
    if (pending && !force) {
      await pending;
      return;
    }
    const task = (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        const res = await fetch('/api/premium/status', {
          cache: 'no-store',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!res.ok) return;
        const payload = (await res.json()) as {
          entitlement?: {
            hasPremium?: boolean;
            plan?: string;
            source?: string;
            trialActive?: boolean;
            trialAvailable?: boolean;
            paidActive?: boolean;
          };
          betaActive?: boolean;
        };
        const ent = payload.entitlement;
        premiumFetchedAt.set(userId, Date.now());
        setPremium({
          hasPremium: Boolean(ent?.hasPremium),
          plan: ent?.plan ?? 'free',
          source: ent?.source ?? 'free',
          trialActive: Boolean(ent?.trialActive),
          trialAvailable: Boolean(ent?.trialAvailable),
          paidActive: Boolean(ent?.paidActive),
          betaActive: Boolean(payload.betaActive),
        });
      } catch {
        /* mantiene el estado anterior */
      }
    })();
    premiumInflight.set(userId, task);
    try {
      await task;
    } finally {
      premiumInflight.delete(userId);
    }
  }, [setPremium, user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setPremium(null);
      return;
    }
    void refresh();
  }, [refresh, setPremium, user?.id]);

  useEffect(() => {
    const handler = () => void refresh(true);
    window.addEventListener('muzic:premium', handler);
    return () => window.removeEventListener('muzic:premium', handler);
  }, [refresh]);

  return { premium, hasPremium: Boolean(user && premium?.hasPremium), refresh };
}
