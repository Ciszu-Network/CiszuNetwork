'use client';

import { useEffect, useState, type ReactNode } from 'react';

export type HobbyFeature = 'store' | 'premium' | 'billing' | 'promo' | 'ads' | 'donations' | 'services';

export interface HobbyConfig {
  enabled: boolean;
  features: Record<HobbyFeature, boolean>;
  updated_at?: string | null;
}

const EMPTY: HobbyConfig = {
  enabled: false,
  features: { store: true, premium: true, billing: true, promo: true, ads: true, donations: true, services: true },
  updated_at: null,
};

let cache: { at: number; data: HobbyConfig } | null = null;
let inflight: Promise<HobbyConfig> | null = null;
const CACHE_MS = 60_000;

function normalize(data: unknown): HobbyConfig {
  const raw = (data && typeof data === 'object' ? data : {}) as Partial<HobbyConfig> & { features?: Record<string, unknown> };
  const features = { ...EMPTY.features };
  if (raw.features && typeof raw.features === 'object') {
    for (const key of Object.keys(features) as HobbyFeature[]) {
      if (key in raw.features) features[key] = raw.features[key] !== false;
    }
  }
  return { enabled: raw.enabled === true, features, updated_at: typeof raw.updated_at === 'string' ? raw.updated_at : null };
}

function loadHobby(): Promise<HobbyConfig> {
  if (typeof window === 'undefined') return Promise.resolve(EMPTY);
  if (cache && Date.now() - cache.at < CACHE_MS) return Promise.resolve(cache.data);
  if (inflight) return inflight;
  inflight = fetch('/api/site-hobby', { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : EMPTY))
    .then((data) => {
      const config = normalize(data);
      cache = { at: Date.now(), data: config };
      return config;
    })
    .catch(() => EMPTY)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function useHobbyBlock() {
  const [config, setConfig] = useState<HobbyConfig | null>(null);

  useEffect(() => {
    let alive = true;
    void loadHobby().then((value) => {
      if (alive) setConfig(value);
    });
    return () => {
      alive = false;
    };
  }, []);

  const ready = config !== null;
  const active = Boolean(config?.enabled);
  return {
    ready,
    active,
    config: config ?? EMPTY,
    isBlocked: (feature: HobbyFeature) => Boolean(active && config?.features[feature]),
  };
}

export function HobbyGate({
  feature,
  children,
  fallback = null,
}: {
  feature: HobbyFeature;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const hobby = useHobbyBlock();
  if (!hobby.ready) return <>{fallback}</>;
  return hobby.isBlocked(feature) ? <>{fallback}</> : <>{children}</>;
}
