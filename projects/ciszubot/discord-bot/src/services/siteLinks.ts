/**
 * URLs dinámicas de las webs del ecosistema para el bot.
 *
 * Consulta la configuración pública del routing multi-PaaS
 * (`/api/site-routing?site=<web>`) en los Workers (siempre disponibles como
 * bootstrap) y respeta modo manual/dynamic, proveedores habilitados/deshabilitados
 * y salud. Mantiene una lista ordenada de candidatos para reintentar si el host
 * activo falla (p. ej. Vercel 402 -> Cloudflare/fachada).
 */

export type SiteKey = 'ciszubot' | 'ciszunetwork' | 'ciszukoantony' | 'muzicmania';

const SITE_KEYS: SiteKey[] = ['ciszubot', 'ciszunetwork', 'ciszukoantony', 'muzicmania'];

const WORKER_ORIGINS: Record<SiteKey, string> = {
  ciszubot: 'https://ciszubot.ciszuko-antony.workers.dev',
  ciszunetwork: 'https://ciszunetwork.ciszuko-antony.workers.dev',
  ciszukoantony: 'https://ciszukoantony.ciszuko-antony.workers.dev',
  muzicmania: 'https://muzicmania.ciszuko-antony.workers.dev',
};

const PROVIDERS = ['domain', 'facade', 'cf', 'pages', 'vercel', 'netlify'] as const;
const DEFAULT_PRIORITY = ['domain', 'facade', 'cf', 'vercel', 'netlify'];

interface ProviderState {
  provider?: string;
  url?: string;
  enabled?: boolean;
  healthy?: boolean | null;
}

interface FacadeState {
  url?: string;
  priority?: number;
  enabled?: boolean;
  healthy?: boolean | null;
  latency_ms?: number | null;
  latencyMs?: number | null;
}

interface RoutingResponse {
  mode?: string;
  priority?: string[];
  providers?: Record<string, ProviderState | undefined>;
  facades?: FacadeState[];
  resolved?: {
    activeProvider?: string | null;
    activeUrl?: string | null;
  };
}

interface SiteState {
  origin: string;
  candidates: string[];
  updatedAt: number;
  provider: string | null;
  mode: string;
}

const states = Object.fromEntries(
  SITE_KEYS.map((site) => [
    site,
    {
      origin: WORKER_ORIGINS[site],
      candidates: [WORKER_ORIGINS[site]],
      updatedAt: 0,
      provider: null,
      mode: 'dynamic',
    } satisfies SiteState,
  ]),
) as Record<SiteKey, SiteState>;

const DEFAULT_TTL_MS = 20_000;
const LOOP_MS = 60_000;
const FETCH_TIMEOUT_MS = 3500;
let lastAttemptAt = 0;
let inflight: Promise<void> | null = null;
let loopStarted = false;

function safeOrigin(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function normalizePriority(value: unknown): string[] {
  let raw: unknown = value;
  if (typeof value === 'string') {
    try {
      raw = JSON.parse(value);
    } catch {
      raw = value.split(',');
    }
  }
  if (!Array.isArray(raw)) return [...DEFAULT_PRIORITY];
  const out: string[] = [];
  for (const item of raw) {
    const key = String(item || '').trim().toLowerCase();
    if ((PROVIDERS as readonly string[]).includes(key) && !out.includes(key)) out.push(key);
  }
  return out.length ? out : [...DEFAULT_PRIORITY];
}

function healthyOrNull(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function normalizeFacade(row: FacadeState): {
  url: string;
  origin: string;
  priority: number;
  enabled: boolean;
  healthy: boolean | null;
  latency: number;
} | null {
  const origin = safeOrigin(row.url);
  if (!origin) return null;
  const latencyValue = row.latency_ms ?? row.latencyMs;
  return {
    url: origin,
    origin,
    priority: Number.isFinite(Number(row.priority)) ? Number(row.priority) : 100,
    enabled: row.enabled === true,
    healthy: healthyOrNull(row.healthy),
    latency:
      latencyValue !== null && latencyValue !== undefined && Number.isFinite(Number(latencyValue))
        ? Number(latencyValue)
        : Number.POSITIVE_INFINITY,
  };
}

function buildRoutingState(site: SiteKey, data: RoutingResponse): SiteState {
  const providers: Record<string, ProviderState> = {};
  if (data.providers && typeof data.providers === 'object') {
    for (const provider of PROVIDERS) {
      const raw = data.providers[provider];
      if (raw && typeof raw === 'object') providers[provider] = raw;
    }
  }
  const priority = normalizePriority(data.priority);
  const facades = (Array.isArray(data.facades) ? data.facades : [])
    .map(normalizeFacade)
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .sort((a, b) => {
      const ha = a.healthy === true ? 0 : 1;
      const hb = b.healthy === true ? 0 : 1;
      if (ha !== hb) return ha - hb;
      // Prioridad primero para mantener estable el host activo (evita saltos
      // de sesión/cookies por latencia entre health checks).
      if (a.priority !== b.priority) return a.priority - b.priority;
      if (a.latency !== b.latency) return a.latency - b.latency;
      return a.url.localeCompare(b.url);
    });

  const candidates: string[] = [];
  const seen = new Set<string>();
  const push = (origin: string | null) => {
    if (!origin) return;
    if (seen.has(origin)) return;
    seen.add(origin);
    candidates.push(origin);
  };

  push(safeOrigin(data.resolved?.activeUrl));

  const ordered = [...priority, ...PROVIDERS.filter((provider) => !priority.includes(provider))];
  for (const provider of ordered) {
    const state = providers[provider];
    if (!state || state.enabled !== true) continue;
    if (provider === 'facade' && facades.length > 0) {
      if (state.healthy === false && !facades.some((facade) => facade.healthy === true)) continue;
      for (const facade of facades) {
        if (!facade.enabled || facade.healthy === false) continue;
        push(facade.origin);
      }
      continue;
    }
    if (healthyOrNull(state.healthy) === false) continue;
    push(safeOrigin(state.url));
  }

  const cf = providers.cf;
  if (!cf || cf.enabled !== false) {
    push(WORKER_ORIGINS[site]);
  }

  const resolvedOrigin = safeOrigin(data.resolved?.activeUrl) || candidates[0] || WORKER_ORIGINS[site];
  if (!candidates.includes(resolvedOrigin)) candidates.unshift(resolvedOrigin);
  return {
    origin: resolvedOrigin,
    candidates,
    updatedAt: Date.now(),
    provider: typeof data.resolved?.activeProvider === 'string' ? data.resolved.activeProvider : null,
    mode: typeof data.mode === 'string' ? data.mode : 'dynamic',
  };
}

async function fetchRouting(site: SiteKey): Promise<RoutingResponse | null> {
  const endpoints = [WORKER_ORIGINS[site], WORKER_ORIGINS.ciszunetwork];
  for (const origin of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(`${origin}/api/site-routing?site=${encodeURIComponent(site)}`, {
        cache: 'no-store',
        headers: { accept: 'application/json', 'cache-control': 'no-cache' },
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const data = (await res.json().catch(() => null)) as RoutingResponse | null;
      if (data && typeof data === 'object') return data;
    } catch {
      // probar el siguiente endpoint
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

async function fetchAndUpdate(site: SiteKey): Promise<void> {
  const data = await fetchRouting(site);
  if (!data) return;
  try {
    states[site] = buildRoutingState(site, data);
  } catch {
    // mantener último estado válido
  }
}

/** Refresca la configuración de las 4 webs (con deduplicación de llamadas). */
export function refreshSiteRouting(force = false): Promise<void> {
  const now = Date.now();
  if (!force && now - lastAttemptAt < 8_000) return inflight ?? Promise.resolve();
  if (inflight) return inflight;
  lastAttemptAt = now;
  inflight = Promise.allSettled(SITE_KEYS.map((site) => fetchAndUpdate(site)))
    .then(() => undefined)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Garantiza datos recientes antes de construir enlaces de un comando. */
export async function ensureSiteRoutingFresh(ttlMs = DEFAULT_TTL_MS): Promise<void> {
  const now = Date.now();
  if (SITE_KEYS.some((site) => now - states[site].updatedAt > ttlMs)) {
    await refreshSiteRouting(false);
  }
}

/** Arranca el refresco periódico (llamar en ClientReady). */
export function startSiteRoutingRefreshLoop(): void {
  if (loopStarted) return;
  loopStarted = true;
  void refreshSiteRouting(true);
  const timer = setInterval(() => {
    void refreshSiteRouting(true);
  }, LOOP_MS);
  timer.unref?.();
}

export function getSiteOrigin(site: SiteKey): string {
  return states[site]?.origin || WORKER_ORIGINS[site];
}

export function getSiteCandidates(site: SiteKey): string[] {
  const list = states[site]?.candidates;
  return list && list.length > 0 ? list : [WORKER_ORIGINS[site]];
}

export function getSiteHostLabel(site: SiteKey): string {
  try {
    return new URL(getSiteOrigin(site)).host;
  } catch {
    return WORKER_ORIGINS[site].replace(/^https?:\/\//, '');
  }
}

export function getSiteUrl(site: SiteKey, path = ''): string {
  const origin = getSiteOrigin(site).replace(/\/+$/, '');
  if (!path) return origin;
  return `${origin}${path.startsWith('/') ? path : `/${path}`}`;
}

export function getSitePathLabel(site: SiteKey, path = ''): string {
  return `${getSiteHostLabel(site)}${path || ''}`;
}

export function getSiteCandidateUrls(site: SiteKey, path = ''): string[] {
  return getSiteCandidates(site).map((origin) => {
    const clean = origin.replace(/\/+$/, '');
    if (!path) return clean;
    return `${clean}${path.startsWith('/') ? path : `/${path}`}`;
  });
}

export function getSiteRoutingSnapshot(): Record<SiteKey, SiteState> {
  return Object.fromEntries(SITE_KEYS.map((site) => [site, { ...states[site], candidates: [...states[site].candidates] }])) as Record<SiteKey, SiteState>;
}
