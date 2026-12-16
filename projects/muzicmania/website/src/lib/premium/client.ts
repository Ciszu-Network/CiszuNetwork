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
export function usePremiumAccess() {
  const user = useAppStore((state: { user?: { id?: string } | null }) => state.user);
  const premium = useAppStore((state: { premium?: { hasPremium: boolean; plan: string; source: string } | null }) => state.premium);
  const setPremium = useAppStore((state: { setPremium: (value: unknown) => void }) => state.setPremium);

  const refresh = useCallback(async () => {
    if (!user?.id) {
      setPremium(null);
      return;
    }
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
  }, [setPremium, user?.id]);

  useEffect(() => {
    if (!user?.id) {
      setPremium(null);
      return;
    }
    void refresh();
  }, [refresh, setPremium, user?.id]);

  useEffect(() => {
    const handler = () => void refresh();
    window.addEventListener('muzic:premium', handler);
    return () => window.removeEventListener('muzic:premium', handler);
  }, [refresh]);

  return { premium, hasPremium: Boolean(user && premium?.hasPremium), refresh };
}
