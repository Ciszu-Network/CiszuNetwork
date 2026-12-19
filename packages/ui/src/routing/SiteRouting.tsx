'use client';

import { useEffect, useState } from 'react';
import type { ResolvedSiteRoute, SiteRoutingConfig } from '@ciszunetwork/utils/site-routing';

export interface SiteRoutingResponse extends SiteRoutingConfig {
  resolved: ResolvedSiteRoute;
}

let cache: { at: number; data: SiteRoutingResponse } | null = null;
let inflight: Promise<SiteRoutingResponse | null> | null = null;
const CACHE_MS = 60_000;

function loadRouting(): Promise<SiteRoutingResponse | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (cache && Date.now() - cache.at < CACHE_MS) return Promise.resolve(cache.data);
  if (inflight) return inflight;
  inflight = fetch('/api/site-routing', { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const value = (data && typeof data === 'object' ? data : null) as SiteRoutingResponse | null;
      if (value) cache = { at: Date.now(), data: value };
      return value;
    })
    .catch(() => null)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Hook cliente para conocer la URL activa del sitio y construir enlaces. */
export function useSiteRouting() {
  const [data, setData] = useState<SiteRoutingResponse | null>(cache?.data ?? null);

  useEffect(() => {
    let alive = true;
    void loadRouting().then((value) => {
      if (alive) setData(value);
    });
    return () => {
      alive = false;
    };
  }, []);

  const activeUrl = data?.resolved?.activeUrl ?? null;
  return {
    ready: data !== null,
    config: data,
    resolved: data?.resolved ?? null,
    activeUrl,
    activeProvider: data?.resolved?.activeProvider ?? null,
    /** Devuelve una URL absoluta al proveedor activo, o la ruta relativa si no hay dato. */
    href: (path = '/') => {
      if (!activeUrl) return path;
      try {
        return new URL(path, activeUrl).toString();
      } catch {
        return path;
      }
    },
  };
}
