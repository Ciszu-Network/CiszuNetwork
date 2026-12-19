import type { SiteRoutingSite } from './siteRouting';

/**
 * Resuelve en el navegador el origen activo de un sitio consultando el
 * endpoint público `/api/site-routing?site=<sitio>` de la web actual.
 * No usa variables de entorno ni secretos: solo la configuración pública.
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

const CISZUNETWORK_FALLBACK_ORIGIN = 'https://ciszunetwork.ciszuko-antony.workers.dev';

/** URL absoluta del proxy OAuth de Ciszunetwork en el proveedor activo. */
export async function oauthStartUrl(input: {
  site: string;
  provider: 'google' | 'github';
  origin?: string;
  proxySite?: SiteRoutingSite;
}): Promise<string> {
  const proxyOrigin = (await resolveActiveSiteOrigin(input.proxySite ?? 'ciszunetwork')) || CISZUNETWORK_FALLBACK_ORIGIN;
  const origin = input.origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  return `${proxyOrigin.replace(/\/+$/, '')}/api/auth/oauth/${input.provider}/start?site=${encodeURIComponent(input.site)}&origin=${encodeURIComponent(origin)}`;
}
