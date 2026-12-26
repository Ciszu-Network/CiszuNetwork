/**
 * Site routing multi-PaaS (Workers / Pages / Vercel / Netlify / fachada / dominio).
 *
 * La configuración vive en Supabase:
 * - public.site_routes: modo y prioridad por web
 * - public.site_route_providers: URL, enabled y health por proveedor
 * - public.site_route_history: auditoría (solo service_role)
 *
 * Edge-safe: sin APIs de Node. Los endpoints son públicos de solo lectura.
 */
export type SiteRoutingSite = 'ciszunetwork' | 'ciszubot' | 'ciszukoantony' | 'muzicmania';
export type RoutingProvider = 'domain' | 'facade' | 'cf' | 'pages' | 'vercel' | 'netlify';
export type RoutingMode = 'dynamic' | RoutingProvider;

export const ROUTING_SITES: SiteRoutingSite[] = ['ciszunetwork', 'ciszukoantony', 'ciszubot', 'muzicmania'];
export const ROUTING_PROVIDERS: RoutingProvider[] = ['domain', 'facade', 'cf', 'pages', 'vercel', 'netlify'];
export const ROUTING_PRIORITY_DEFAULT: RoutingProvider[] = ['domain', 'facade', 'cf', 'vercel', 'netlify'];
export const ROUTING_MODES: RoutingMode[] = ['dynamic', ...ROUTING_PROVIDERS];

export const ROUTING_PROVIDER_META: Record<RoutingProvider, { label: string; description: string }> = {
  domain: {
    label: 'Dominio propio',
    description: 'URL canónica en ciszu.com (ej. ciszu.com, antony.ciszu.com).',
  },
  facade: {
    label: 'Fachada FreeDomain/DNSExit',
    description: 'URL estable gratuita (ej. ciszu.run.place) que se usará como fachada.',
  },
  cf: {
    label: 'Cloudflare Workers (workers.dev)',
    description: 'URL directa del Worker en *.ciszuko-antony.workers.dev.',
  },
  pages: {
    label: 'Cloudflare Pages (pages.dev)',
    description: 'URL directa de un proyecto Pages (opcional; deshabilitado por defecto).',
  },
  vercel: {
    label: 'Vercel (vercel.app)',
    description: 'URL heredada de Vercel; solo se usa si está habilitada y sana.',
  },
  netlify: {
    label: 'Netlify (netlify.app)',
    description: 'PaaS registrado por debajo de Vercel; deshabilitado hasta desplegar el sitio.',
  },
};

export interface RouteProviderState {
  provider: RoutingProvider;
  url: string;
  enabled: boolean;
  healthy: boolean | null;
  http_status: number | null;
  last_error: string | null;
  checked_at: string | null;
  updated_at: string | null;
}

export interface FacadeUrlState {
  url: string;
  label: string;
  priority: number;
  enabled: boolean;
  healthy: boolean | null;
  http_status: number | null;
  latency_ms: number | null;
  last_error: string | null;
  checked_at: string | null;
  updated_at: string | null;
}

export interface SiteRoutingConfig {
  website: SiteRoutingSite;
  mode: RoutingMode;
  priority: RoutingProvider[];
  providers: Record<RoutingProvider, RouteProviderState>;
  /** Pool de fachadas FreeDomain/DNSExit (subdinamico: elige la mejor sana). */
  facades: FacadeUrlState[];
  updated_at: string | null;
}

export interface ResolvedSiteRoute {
  website: SiteRoutingSite;
  mode: RoutingMode;
  activeProvider: RoutingProvider | null;
  activeUrl: string | null;
  source: 'manual' | 'dynamic' | 'none';
  priority: RoutingProvider[];
  healthy: boolean | null;
  checked_at: string | null;
  reason: string;
}

/** Candidato ordenado para reintentos de red (activo primero, respaldos sanos después). */
export interface SiteRouteCandidate {
  provider: RoutingProvider;
  url: string;
  healthy: boolean | null;
}

const ROUTING_SEED_URLS: Record<SiteRoutingSite, Record<RoutingProvider, string>> = {
  ciszunetwork: {
    domain: 'https://ciszu.com',
    facade: 'https://www.ciszu.run.place',
    cf: 'https://ciszunetwork.ciszuko-antony.workers.dev',
    pages: 'https://ciszunetwork.pages.dev',
    vercel: 'https://ciszunetwork.vercel.app',
    netlify: 'https://ciszunetwork.netlify.app',
  },
  ciszukoantony: {
    domain: 'https://antony.ciszu.com',
    facade: 'https://antony.ciszu.run.place',
    cf: 'https://ciszukoantony.ciszuko-antony.workers.dev',
    pages: 'https://ciszukoantony.pages.dev',
    vercel: 'https://ciszukoantony.vercel.app',
    netlify: 'https://ciszukoantony.netlify.app',
  },
  ciszubot: {
    domain: 'https://bot.ciszu.com',
    facade: 'https://bot.ciszu.run.place',
    cf: 'https://ciszubot.ciszuko-antony.workers.dev',
    pages: 'https://ciszubot.pages.dev',
    vercel: 'https://ciszubot.vercel.app',
    netlify: 'https://ciszubot.netlify.app',
  },
  muzicmania: {
    domain: 'https://muzicmania.ciszu.com',
    facade: 'https://muzicmania.ciszu.run.place',
    cf: 'https://muzicmania.ciszuko-antony.workers.dev',
    pages: 'https://muzicmania.pages.dev',
    vercel: 'https://muzicmania.vercel.app',
    netlify: 'https://muzicmania.netlify.app',
  },
};

const ROUTING_SEED_ENABLED: Record<RoutingProvider, boolean> = {
  domain: false,
  facade: false,
  cf: true,
  pages: false,
  vercel: true,
  netlify: false,
};

const ROUTING_SEED_HEALTHY: Partial<Record<RoutingProvider, boolean | null>> = {
  vercel: false,
};

/** Hosts alias del dominio propio que deben redirigir al host canonico. */
const ROUTING_HOST_ALIASES: Partial<Record<SiteRoutingSite, string[]>> = {
  ciszunetwork: ['network.ciszu.com', 'www.ciszu.com'],
};

/** Origenes raiz/alias adicionales que pueden aparecer en el navegador. */
const ROUTING_EXTRA_ORIGINS: Partial<Record<SiteRoutingSite, string[]>> = {
  ciszunetwork: [
    'https://www.ciszu.com',
    'https://network.ciszu.com',
    'https://ciszu.run.place',
    'https://www.ciszu.run.place',
    'https://network.ciszu.run.place',
    'https://ciszu.work.gd',
    'https://www.ciszu.work.gd',
    'https://network.ciszu.work.gd',
    'https://ciszu.linkpc.net',
    'https://www.ciszu.linkpc.net',
    'https://network.ciszu.linkpc.net',
  ],
};

const LOCAL_DEV_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  'http://localhost:3003',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:3001',
  'http://127.0.0.1:3002',
  'http://127.0.0.1:3003',
];

const ROUTING_FACADE_SEEDS: Record<SiteRoutingSite, Array<{ label: string; priority: number; url: string }>> = {
  ciszunetwork: [
    { label: 'run.place', priority: 10, url: 'https://www.ciszu.run.place' },
    { label: 'work.gd', priority: 20, url: 'https://www.ciszu.work.gd' },
    { label: 'linkpc.net', priority: 30, url: 'https://www.ciszu.linkpc.net' },
  ],
  ciszukoantony: [
    { label: 'run.place', priority: 10, url: 'https://antony.ciszu.run.place' },
    { label: 'work.gd', priority: 20, url: 'https://antony.ciszu.work.gd' },
    { label: 'linkpc.net', priority: 30, url: 'https://antony.ciszu.linkpc.net' },
  ],
  ciszubot: [
    { label: 'run.place', priority: 10, url: 'https://bot.ciszu.run.place' },
    { label: 'work.gd', priority: 20, url: 'https://bot.ciszu.work.gd' },
    { label: 'linkpc.net', priority: 30, url: 'https://bot.ciszu.linkpc.net' },
  ],
  muzicmania: [
    { label: 'run.place', priority: 10, url: 'https://muzicmania.ciszu.run.place' },
    { label: 'work.gd', priority: 20, url: 'https://muzicmania.ciszu.work.gd' },
    { label: 'linkpc.net', priority: 30, url: 'https://muzicmania.ciszu.linkpc.net' },
  ],
};

/** Quita '/' finales en O(n) sin regex (evita ReDoS con entrada no confiable). */
function stripTrailingSlashes(value: string): string {
  let end = value.length;
  while (end > 0 && value.charCodeAt(end - 1) === 47) end--;
  return end === value.length ? value : value.slice(0, end);
}

function normalizeOrigin(value: string): string | null {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

const SITE_ORIGIN_ALLOWLIST: Set<string> = (() => {
  const set = new Set<string>();
  for (const site of ROUTING_SITES) {
    for (const provider of ROUTING_PROVIDERS) {
      const origin = normalizeOrigin(ROUTING_SEED_URLS[site][provider]);
      if (origin) set.add(origin);
    }
    for (const facade of ROUTING_FACADE_SEEDS[site]) {
      const origin = normalizeOrigin(facade.url);
      if (origin) set.add(origin);
    }
    for (const alias of ROUTING_HOST_ALIASES[site] ?? []) {
      set.add(`https://${alias}`);
    }
    for (const extra of ROUTING_EXTRA_ORIGINS[site] ?? []) {
      const origin = normalizeOrigin(extra);
      if (origin) set.add(origin);
    }
  }
  for (const local of LOCAL_DEV_ORIGINS) set.add(local);
  return set;
})();

/** True si `value` es un origen (esquema+host+puerto) conocido de las webs. */
export function isAllowedSiteOrigin(value: unknown): boolean {
  if (typeof value !== 'string' || !value.trim()) return false;
  const origin = normalizeOrigin(stripTrailingSlashes(value.trim()));
  return origin !== null && SITE_ORIGIN_ALLOWLIST.has(origin);
}

/** Origenes publicos permitidos (incluye localhost de desarrollo). */
export function getAllowedSiteOrigins(): string[] {
  return [...SITE_ORIGIN_ALLOWLIST].sort();
}

/** Origenes https publicos de un sitio concreto (sin localhost). */
export function getSiteAllowedOrigins(site: SiteRoutingSite): string[] {
  const set = new Set<string>();
  const add = (value: string) => {
    try {
      const origin = new URL(value).origin;
      if (origin.startsWith('https://')) set.add(origin);
    } catch {
      /* ignorar */
    }
  };
  for (const provider of ROUTING_PROVIDERS) add(ROUTING_SEED_URLS[site][provider]);
  for (const facade of ROUTING_FACADE_SEEDS[site]) add(facade.url);
  for (const alias of ROUTING_HOST_ALIASES[site] ?? []) add(`https://${alias}`);
  for (const extra of ROUTING_EXTRA_ORIGINS[site] ?? []) add(extra);
  return [...set].sort();
}

/** Origen directo del Worker (siempre disponible como respaldo de URLs). */
export const SITE_WORKER_ORIGINS: Record<SiteRoutingSite, string> = {
  ciszunetwork: 'https://ciszunetwork.ciszuko-antony.workers.dev',
  ciszukoantony: 'https://ciszukoantony.ciszuko-antony.workers.dev',
  ciszubot: 'https://ciszubot.ciszuko-antony.workers.dev',
  muzicmania: 'https://muzicmania.ciszuko-antony.workers.dev',
};

export function siteWorkerOrigin(site: SiteRoutingSite): string {
  return SITE_WORKER_ORIGINS[site];
}

function facadeSeedState(site: SiteRoutingSite): FacadeUrlState[] {
  return ROUTING_FACADE_SEEDS[site].map((seed) => ({
    ...seed,
    enabled: true,
    healthy: null,
    http_status: null,
    latency_ms: null,
    last_error: null,
    checked_at: null,
    updated_at: null,
  }));
}

function providerSeed(site: SiteRoutingSite, provider: RoutingProvider): RouteProviderState {
  return {
    provider,
    url: ROUTING_SEED_URLS[site][provider],
    enabled: ROUTING_SEED_ENABLED[provider],
    healthy: ROUTING_SEED_HEALTHY[provider] ?? null,
    http_status: null,
    last_error: null,
    checked_at: null,
    updated_at: null,
  };
}

export function defaultSiteRouting(site: SiteRoutingSite): SiteRoutingConfig {
  const providers = {} as Record<RoutingProvider, RouteProviderState>;
  for (const p of ROUTING_PROVIDERS) providers[p] = providerSeed(site, p);
  return {
    website: site,
    mode: 'dynamic',
    priority: [...ROUTING_PRIORITY_DEFAULT],
    providers,
    facades: facadeSeedState(site),
    updated_at: null,
  };
}

export function isSiteRoutingSite(value: unknown): value is SiteRoutingSite {
  return typeof value === 'string' && (ROUTING_SITES as string[]).includes(value);
}

export function isRoutingProvider(value: unknown): value is RoutingProvider {
  return typeof value === 'string' && (ROUTING_PROVIDERS as string[]).includes(value);
}

export function isRoutingMode(value: unknown): value is RoutingMode {
  return typeof value === 'string' && (ROUTING_MODES as string[]).includes(value);
}

function parsePriority(value: unknown): RoutingProvider[] {
  let raw: unknown = value;
  if (typeof raw === 'string') {
    const text = raw;
    try {
      raw = JSON.parse(text);
    } catch {
      raw = text.split(',');
    }
  }
  if (!Array.isArray(raw)) return [...ROUTING_PRIORITY_DEFAULT];
  const seen = new Set<RoutingProvider>();
  const out: RoutingProvider[] = [];
  for (const item of raw) {
    const candidate = String(item).trim().toLowerCase() as RoutingProvider;
    if (!isRoutingProvider(candidate) || seen.has(candidate)) continue;
    seen.add(candidate);
    out.push(candidate);
  }
  return out.length ? out : [...ROUTING_PRIORITY_DEFAULT];
}

function asBoolOrNull(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function asStringOrNull(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function asNumberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function normalizeSiteRouting(
  site: SiteRoutingSite,
  routeRow: unknown,
  providerRows: unknown,
  facadeRows?: unknown,
): SiteRoutingConfig {
  const base = defaultSiteRouting(site);
  const route = (routeRow && typeof routeRow === 'object' ? routeRow : {}) as Record<string, unknown>;
  base.mode = isRoutingMode(route.mode) ? route.mode : 'dynamic';
  base.priority = parsePriority(route.priority);
  base.updated_at = asStringOrNull(route.updated_at);

  const rows = Array.isArray(providerRows) ? providerRows : [];
  for (const rawRow of rows) {
    const row = (rawRow && typeof rawRow === 'object' ? rawRow : {}) as Record<string, unknown>;
    const provider = String(row.provider ?? '').toLowerCase() as RoutingProvider;
    if (!isRoutingProvider(provider)) continue;
    const seed = base.providers[provider];
    base.providers[provider] = {
      provider,
      url: asStringOrNull(row.url) ?? seed.url,
      enabled: row.enabled === true,
      healthy: asBoolOrNull(row.healthy),
      http_status: asNumberOrNull(row.http_status),
      last_error: asStringOrNull(row.last_error),
      checked_at: asStringOrNull(row.checked_at),
      updated_at: asStringOrNull(row.updated_at),
    };
  }

  if (facadeRows !== undefined) {
    const list = Array.isArray(facadeRows) ? facadeRows : [];
    const parsed: FacadeUrlState[] = [];
    for (const rawRow of list) {
      const row = (rawRow && typeof rawRow === 'object' ? rawRow : {}) as Record<string, unknown>;
      const url = asStringOrNull(row.url);
      if (!url || !/^https?:\/\//i.test(url)) continue;
      parsed.push({
        url,
        label: asStringOrNull(row.label) ?? '',
        priority: asNumberOrNull(row.priority) ?? 100,
        enabled: row.enabled === true,
        healthy: asBoolOrNull(row.healthy),
        http_status: asNumberOrNull(row.http_status),
        latency_ms: asNumberOrNull(row.latency_ms),
        last_error: asStringOrNull(row.last_error),
        checked_at: asStringOrNull(row.checked_at),
        updated_at: asStringOrNull(row.updated_at),
      });
    }
    base.facades = parsed;
  }
  return base;
}

function sortFacades(facades: FacadeUrlState[]): FacadeUrlState[] {
  return facades
    .filter((f) => f.enabled && f.url && f.healthy !== false)
    .sort((a, b) => {
      const ha = a.healthy === true ? 0 : 1;
      const hb = b.healthy === true ? 0 : 1;
      if (ha !== hb) return ha - hb;
      // Prioridad primero para que el host activo sea estable entre health
      // checks (la latencia es ruido y hacía saltar sesiones/cookies de host).
      if (a.priority !== b.priority) return a.priority - b.priority;
      const la = a.latency_ms ?? Number.POSITIVE_INFINITY;
      const lb = b.latency_ms ?? Number.POSITIVE_INFINITY;
      if (la !== lb) return la - lb;
      return a.url.localeCompare(b.url);
    });
}

export function pickBestFacadeUrl(facades: FacadeUrlState[]): FacadeUrlState | null {
  return sortFacades(facades)[0] ?? null;
}

function normalizeCandidateUrl(value: string): string | null {
  try {
    const parsed = new URL(value);
    return `${parsed.origin}${stripTrailingSlashes(parsed.pathname)}`;
  } catch {
    return null;
  }
}

function facadeUrlFor(config: SiteRoutingConfig): { url: string; healthy: boolean | null; checked_at: string | null } | null {
  const state = config.providers.facade;
  if (!state?.enabled || !state.url) return null;
  if (config.facades.length > 0) {
    const best = pickBestFacadeUrl(config.facades);
    if (!best) return null;
    if (state.healthy === false && best.healthy !== true) return null;
    return { url: best.url, healthy: best.healthy, checked_at: best.checked_at };
  }
  if (state.healthy === false) return null;
  return { url: state.url, healthy: state.healthy, checked_at: state.checked_at };
}

/**
 * Resuelve el proveedor activo:
 * - Modo manual: usa ese proveedor si está habilitado, tiene URL y no está
 *   marcado caído (`healthy !== false`). Si falla el health check o fue
 *   deshabilitado, cae automáticamente a dynamic para no romper la web.
 * - Modo dynamic: primer proveedor habilitado y sano (healthy !== false) según
 *   prioridad. Un proveedor con `healthy = null` (aún sin comprobar) se
 *   considera candidato; `healthy = false` se descarta.
 * - `facade` usa la mejor URL del pool subdinámico; si el pool existe pero no
 *   queda ninguna URL habilitada/sana, no se usa el proveedor lógico.
 */
export function resolveSiteRoute(config: SiteRoutingConfig): ResolvedSiteRoute {
  const priority = config.priority.length ? config.priority : [...ROUTING_PRIORITY_DEFAULT];
  const build = (
    provider: RoutingProvider,
    source: 'manual' | 'dynamic',
    url: string,
    healthy: boolean | null,
    checkedAt: string | null,
    reason: string,
  ): ResolvedSiteRoute => ({
    website: config.website,
    mode: config.mode,
    activeProvider: provider,
    activeUrl: url,
    source,
    priority,
    healthy,
    checked_at: checkedAt,
    reason,
  });

  let manualMiss = false;
  if (config.mode !== 'dynamic') {
    const provider = config.mode;
    const state = config.providers[provider];
    if (state?.enabled && state.url) {
      if (provider === 'facade') {
        const facade = facadeUrlFor(config);
        if (facade) {
          return build(
            'facade',
            'manual',
            facade.url,
            facade.healthy,
            facade.checked_at,
            `modo manual: facade${facade.url !== state.url ? ` (${facade.url})` : ''}`,
          );
        }
        manualMiss = true;
      } else if (state.healthy !== false) {
        return build(provider, 'manual', state.url, state.healthy, state.checked_at, `modo manual: ${provider}`);
      } else {
        manualMiss = true;
      }
    } else {
      manualMiss = true;
    }
  }

  for (const provider of priority) {
    const state = config.providers[provider];
    if (!state?.enabled || !state.url) continue;
    if (provider === 'facade') {
      const facade = facadeUrlFor(config);
      if (!facade) continue;
      return build(
        'facade',
        'dynamic',
        facade.url,
        facade.healthy,
        facade.checked_at,
        `dynamic: facade (${priority.join(' > ')})`,
      );
    }
    if (state.healthy === false) continue;
    return build(
      provider,
      'dynamic',
      state.url,
      state.healthy,
      state.checked_at,
      `dynamic: ${provider} (${priority.join(' > ')})`,
    );
  }

  return {
    website: config.website,
    mode: config.mode,
    activeProvider: null,
    activeUrl: null,
    source: 'none',
    priority,
    healthy: null,
    checked_at: null,
    reason: manualMiss ? 'modo manual no disponible; sin proveedor habilitado y sano' : 'sin proveedor habilitado y sano',
  };
}

/**
 * Lista ordenada de candidatos para reintentos de red: primero el activo
 * resuelto, luego el resto de proveedores habilitados/sanos según prioridad
 * (y el pool de fachadas ordenado) y finalmente el Worker de la web como
 * último recurso si Supabase/routing falla en runtime. Solo incluye
 * proveedores habilitados; los deshabilitados nunca participan.
 */
export function getSiteRouteCandidates(config: SiteRoutingConfig): SiteRouteCandidate[] {
  const out: SiteRouteCandidate[] = [];
  const seen = new Set<string>();
  const push = (provider: RoutingProvider, rawUrl: string | null | undefined, healthy: boolean | null) => {
    if (!rawUrl) return;
    const url = normalizeCandidateUrl(rawUrl);
    if (!url) return;
    let origin = url;
    try {
      origin = new URL(url).origin;
    } catch {
      /* usar url */
    }
    if (seen.has(origin)) return;
    seen.add(origin);
    out.push({ provider, url, healthy });
  };

  const resolved = resolveSiteRoute(config);
  if (resolved.activeProvider && resolved.activeUrl) {
    push(resolved.activeProvider, resolved.activeUrl, resolved.healthy);
  }

  const ordered = [
    ...resolved.priority,
    ...ROUTING_PROVIDERS.filter((provider) => !resolved.priority.includes(provider)),
  ];
  const seenProviders = new Set<RoutingProvider>();
  for (const provider of ordered) {
    if (seenProviders.has(provider)) continue;
    seenProviders.add(provider);
    const state = config.providers[provider];
    if (!state?.enabled || !state.url) continue;
    if (provider === 'facade') {
      if (config.facades.length > 0) {
        for (const facade of sortFacades(config.facades)) {
          push('facade', facade.url, facade.healthy);
        }
      } else if (state.healthy !== false) {
        push('facade', state.url, state.healthy);
      }
      continue;
    }
    if (state.healthy === false) continue;
    push(provider, state.url, state.healthy);
  }

  // El Worker propio es el último respaldo si está habilitado en la config.
  const worker = config.providers.cf;
  if (worker?.enabled && worker.url) push('cf', SITE_WORKER_ORIGINS[config.website] ?? worker.url, worker.healthy);
  return out;
}

function supabaseRestConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url, key };
}

/** Lee la configuración de routing desde Supabase REST (anon; SELECT público). */
export async function fetchSiteRouting(site: SiteRoutingSite): Promise<SiteRoutingConfig> {
  const fallback = defaultSiteRouting(site);
  const cfg = supabaseRestConfig();
  if (!cfg) return fallback;
  try {
    const headers = {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Accept-Profile': 'public',
    };
    const [routeRes, providersRes, facadesRes] = await Promise.all([
      fetch(
        `${cfg.url}/rest/v1/site_routes?website=eq.${encodeURIComponent(site)}&select=website,mode,priority,updated_at&limit=1`,
        { headers, cache: 'no-store' },
      ),
      fetch(
        `${cfg.url}/rest/v1/site_route_providers?website=eq.${encodeURIComponent(site)}&select=website,provider,url,enabled,healthy,http_status,last_error,checked_at,updated_at&order=provider.asc`,
        { headers, cache: 'no-store' },
      ),
      fetch(
        `${cfg.url}/rest/v1/site_route_facade_urls?website=eq.${encodeURIComponent(site)}&select=website,url,label,priority,enabled,healthy,http_status,latency_ms,last_error,checked_at,updated_at&order=priority.asc,url.asc`,
        { headers, cache: 'no-store' },
      ),
    ]);
    if (!routeRes.ok || !providersRes.ok) return fallback;
    const routes = (await routeRes.json().catch(() => [])) as unknown[];
    const providers = (await providersRes.json().catch(() => [])) as unknown[];
    const facadeRows = facadesRes.ok ? ((await facadesRes.json().catch(() => undefined)) as unknown) : undefined;
    const routeRow = Array.isArray(routes) ? routes[0] : null;
    return normalizeSiteRouting(site, routeRow, providers, facadeRows);
  } catch {
    return fallback;
  }
}

/** Cache por isolate del origen activo resuelto (para correos/API/enlaces SSR). */
const activeOriginCache = new Map<SiteRoutingSite, { at: number; value: string }>();

/**
 * Devuelve el origen activo de un sitio según `site_routes` (con cache 60 s),
 * o el Worker como respaldo si Supabase no responde. Uso server-side.
 */
export async function resolveActiveSiteOriginServer(
  site: SiteRoutingSite,
  ttlMs = 60_000,
): Promise<string> {
  const cached = activeOriginCache.get(site);
  if (cached && Date.now() - cached.at < ttlMs) return cached.value;
  let value = SITE_WORKER_ORIGINS[site];
  try {
    const config = await fetchSiteRouting(site);
    const resolved = resolveSiteRoute(config);
    if (resolved.activeUrl) {
      const origin = new URL(resolved.activeUrl).origin;
      if (origin) value = origin;
    }
  } catch {
    /* respaldo Worker */
  }
  activeOriginCache.set(site, { at: Date.now(), value });
  return value;
}

/** URL absoluta al proveedor activo de un sitio (server-side). */
export async function resolveActiveSiteUrl(
  site: SiteRoutingSite,
  pathname = '/',
): Promise<string> {
  const origin = await resolveActiveSiteOriginServer(site);
  try {
    return new URL(pathname, origin).toString();
  } catch {
    return origin;
  }
}

/** Cache por isolate para middleware/SSR (TTL por defecto 60s). */
export function createRoutingLoader(site: SiteRoutingSite, ttlMs = 60_000): () => Promise<SiteRoutingConfig> {
  let cache: { at: number; value: SiteRoutingConfig } | null = null;
  return async () => {
    if (cache && Date.now() - cache.at < ttlMs) return cache.value;
    const value = await fetchSiteRouting(site);
    cache = { at: Date.now(), value };
    return value;
  };
}

/**
 * Devuelve la URL de destino si el host actual es un host conocido de algún
 * proveedor y no coincide con el host activo. No redirige /api/*.
 */
export function routingRedirectTarget(
  config: SiteRoutingConfig,
  currentHost: string,
  pathname: string,
  search = '',
): string | null {
  if (pathname.startsWith('/api/')) return null;
  const host = currentHost.toLowerCase();
  const knownHosts = new Set<string>();
  for (const p of ROUTING_PROVIDERS) {
    const url = config.providers[p]?.url;
    if (!url) continue;
    try {
      knownHosts.add(new URL(url).hostname.toLowerCase());
    } catch {
      /* URL inválida: ignorar */
    }
  }
  for (const f of config.facades) {
    if (!f.url) continue;
    try {
      knownHosts.add(new URL(f.url).hostname.toLowerCase());
    } catch {
      /* URL inválida: ignorar */
    }
  }
  for (const alias of ROUTING_HOST_ALIASES[config.website] ?? []) {
    knownHosts.add(alias);
  }
  if (!knownHosts.has(host)) return null;
  const resolved = resolveSiteRoute(config);
  if (!resolved.activeUrl) return null;
  try {
    const target = new URL(resolved.activeUrl);
    if (target.hostname.toLowerCase() === host) return null;
    target.pathname = pathname || '/';
    target.search = search || '';
    return target.toString();
  } catch {
    return null;
  }
}

/** GET /api/site-routing[?site=<website>] — configuración pública cacheable. */
export function siteRoutingGet(website: string) {
  if (!isSiteRoutingSite(website)) throw new Error(`website inválido: ${website}`);
  return async function GET(request?: Request): Promise<Response> {
    let target: SiteRoutingSite = website;
    if (request) {
      try {
        const requested = new URL(request.url).searchParams.get('site');
        if (isSiteRoutingSite(requested)) target = requested;
      } catch {
        /* request sin URL válida: usar el sitio de la ruta */
      }
    }
    const config = await fetchSiteRouting(target);
    const resolved = resolveSiteRoute(config);
    return new Response(JSON.stringify({ ...config, resolved }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    });
  };
}

/**
 * Resuelve en cliente el origen del proveedor activo de un sitio consultando
 * el endpoint público `/api/site-routing` de la web actual (mismo origen).
 * Devuelve `null` si falla o no hay proveedor activo.
 */
export async function resolveActiveSiteOrigin(
  site: SiteRoutingSite,
  endpoint = '/api/site-routing',
): Promise<string | null> {
  try {
    const res = await fetch(`${endpoint}?site=${encodeURIComponent(site)}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { resolved?: { activeUrl?: string | null } } | null;
    const activeUrl = data?.resolved?.activeUrl;
    if (!activeUrl) return null;
    return new URL(activeUrl).origin;
  } catch {
    return null;
  }
}
