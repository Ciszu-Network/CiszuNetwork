/**
 * Hobby block: kill switch de funciones comerciales por web.
 *
 * Complementa a `site_controls` (mantenimiento/bloqueo de páginas) permitiendo
 * bloquear por web tienda, premium, facturación, promos, publicidad y
 * donaciones sin borrar código ni datos. El middleware lo aplica server-side
 * (páginas -> 403 HTML, APIs -> 403 JSON) y el cliente lo usa para ocultar UI.
 *
 * Edge-safe: sin APIs de Node. La configuración vive en
 * `public.site_hobby_blocks` (lectura pública anon, escritura service_role).
 */
import { buildSiteStatusScreen, type SiteStatusKey } from './siteStatus';

export type HobbyFeature = 'store' | 'premium' | 'billing' | 'promo' | 'ads' | 'donations' | 'services';

export const HOBBY_FEATURE_KEYS: HobbyFeature[] = ['store', 'premium', 'billing', 'promo', 'ads', 'donations', 'services'];

export const HOBBY_FEATURE_LABELS: Record<HobbyFeature, string> = {
  store: 'Tienda',
  premium: 'Premium',
  billing: 'Facturación y pagos',
  promo: 'Códigos PROMO/CC y descuentos',
  ads: 'Publicidad',
  donations: 'Donaciones',
  services: 'Servicios y comisiones',
};

export interface HobbyConfig {
  enabled: boolean;
  features: Record<HobbyFeature, boolean>;
  updated_at?: string | null;
}

export const DEFAULT_HOBBY_CONFIG: HobbyConfig = {
  enabled: false,
  features: { store: true, premium: true, billing: true, promo: true, ads: true, donations: true, services: true },
  updated_at: null,
};

const WEBSITES = new Set(['ciszunetwork', 'ciszubot', 'ciszukoantony', 'muzicmania']);

export function normalizeHobbyConfig(row: unknown): HobbyConfig {
  const r = (row && typeof row === 'object' ? row : {}) as {
    enabled?: unknown;
    features?: Record<string, unknown> | null;
    updated_at?: string | null;
  };
  const raw = r.features && typeof r.features === 'object' ? r.features : {};
  const features = {} as Record<HobbyFeature, boolean>;
  for (const key of HOBBY_FEATURE_KEYS) {
    // Si la clave no existe en el JSON, por defecto se considera bloqueada.
    features[key] = raw[key] === undefined ? true : raw[key] !== false;
  }
  return {
    enabled: r.enabled === true,
    features,
    updated_at: typeof r.updated_at === 'string' ? r.updated_at : null,
  };
}

export function isHobbyFeatureBlocked(config: HobbyConfig | null | undefined, feature: HobbyFeature): boolean {
  return Boolean(config?.enabled && config.features?.[feature]);
}

/**
 * Mapea una ruta a la feature comercial que la controla.
 * Devuelve null si la ruta no pertenece a ninguna feature bloqueable.
 */
export function hobbyFeatureForPath(pathname: string): HobbyFeature | null {
  const p = pathname || '/';
  const is = (prefix: string) => p === prefix || p.startsWith(prefix + '/');
  if (p.startsWith('/api/')) {
    if (is('/api/shop') || is('/api/creators') || is('/api/economy/gift')) return 'store';
    if (is('/api/premium') || is('/api/staff/premium') || /^\/api\/dashboard\/[^/]+\/premium(?:\/|$)/.test(p)) return 'premium';
    if (is('/api/payments') || is('/api/billing') || is('/api/economy/withdraw')) return 'billing';
    if (is('/api/promo') || is('/api/discounts')) return 'promo';
    if (is('/api/ads')) return 'ads';
    if (is('/api/economy/donate') || is('/api/donations')) return 'donations';
    return null;
  }
  if (is('/shop')) return 'store';
  if (is('/premium') || /^\/dashboard\/[^/]+\/premium(?:\/|$)/.test(p)) return 'premium';
  if (is('/profile/billing') || is('/settings/billing') || is('/billing')) return 'billing';
  if (is('/donate') || is('/donaciones')) return 'donations';
  if (is('/services') || is('/commissions')) return 'services';
  return null;
}

export function buildHobbyBlockedResponse(
  site: SiteStatusKey,
  feature: HobbyFeature,
  kind: 'page' | 'api',
): Response {
  const label = HOBBY_FEATURE_LABELS[feature];
  if (kind === 'api') {
    return new Response(
      JSON.stringify({
        error: 'hobby_blocked',
        feature,
        message: `La función ${label} está deshabilitada mientras este sitio opera en modo Hobby.`,
      }),
      {
        status: 403,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      },
    );
  }
  const html = buildSiteStatusScreen({
    site,
    title: 'Función no disponible en modo Hobby',
    message: `La sección ${label} está desactivada temporalmente porque este proyecto opera en modo Hobby sin funciones comerciales. El resto del sitio sigue disponible.`,
    reason: `Hobby block · ${label}`,
    until: null,
    fallback: 'Esta función está desactivada en el modo Hobby.',
  });
  return new Response(html, {
    status: 403,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

/** Lee la configuración desde Supabase REST (anon key; tabla con SELECT público). */
export async function fetchHobbyConfig(site: string): Promise<HobbyConfig> {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return { ...DEFAULT_HOBBY_CONFIG };
    const res = await fetch(
      `${url}/rest/v1/site_hobby_blocks?website=eq.${encodeURIComponent(site)}&select=enabled,features,updated_at&limit=1`,
      {
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          'Accept-Profile': 'public',
        },
        cache: 'no-store',
      },
    );
    if (!res.ok) return { ...DEFAULT_HOBBY_CONFIG };
    const rows = (await res.json().catch(() => [])) as unknown[];
    const row = Array.isArray(rows) ? rows[0] : null;
    return row ? normalizeHobbyConfig(row) : { ...DEFAULT_HOBBY_CONFIG };
  } catch {
    return { ...DEFAULT_HOBBY_CONFIG };
  }
}

/** Cache por isolate para el middleware (TTL por defecto 60s). */
export function createHobbyLoader(site: string, ttlMs = 60_000): () => Promise<HobbyConfig> {
  let cache: { at: number; value: HobbyConfig } | null = null;
  return async () => {
    if (cache && Date.now() - cache.at < ttlMs) return cache.value;
    const value = await fetchHobbyConfig(site);
    cache = { at: Date.now(), value };
    return value;
  };
}

/** GET /api/site-hobby — configuración pública cacheable (una por web). */
export function siteHobbyGet(website: string) {
  if (!WEBSITES.has(website)) throw new Error(`website inválido: ${website}`);
  return async function GET(): Promise<Response> {
    const config = await fetchHobbyConfig(website);
    return new Response(JSON.stringify(config), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
      },
    });
  };
}
