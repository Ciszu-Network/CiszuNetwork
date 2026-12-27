/**
 * Ciszu Facade — Cloudflare Pages advanced mode (_worker.js).
 *
 * Fachada gratuita multi-dominio para las 4 webs de Ciszu Network:
 * - Mapea los 3 dominios FreeDomain/DNSExit (run.place, work.gd, linkpc.net)
 *   y sus subdominios (antony, bot, muzicmania) a cada website.
 * - Lee la configuracion publica de routing en Supabase
 *   (site_routes, site_route_providers, site_route_facade_urls).
 * - Si el proveedor activo no es `facade`, redirige 308 a la URL activa.
 * - Si `facade` es el activo (o se usa `?__route_direct=1`), hace de reverse
 *   proxy hacia el mejor backend no-fachada (cf / pages / vercel / domain)
 *   enviando `x-ciszu-facade-proxy: 1` para que el middleware del backend no
 *   vuelva a redirigir a la fachada.
 * - Entre las 3 URLs de fachada elige la mejor: sana y de menor latencia.
 *
 * Variables de entorno requeridas (Pages secrets):
 *   SUPABASE_URL, SUPABASE_ANON_KEY
 */

const DOMAINS = ['ciszu.run.place', 'ciszu.work.gd', 'ciszu.linkpc.net'];
const SUBDOMAIN_SITES = {
  antony: 'ciszukoantony',
  bot: 'ciszubot',
  muzicmania: 'muzicmania',
};
const PROVIDERS = ['domain', 'facade', 'cf', 'pages', 'vercel', 'netlify'];
const DEFAULT_PRIORITY = ['domain', 'facade', 'cf', 'vercel', 'netlify'];
const CACHE_MS = 60_000;
const FACADE_PROXY_HEADER = 'x-ciszu-facade-proxy';
const DIRECT_COOKIE = 'site_routing_direct';
// Inyectado por scripts/deploy-facade.mjs para invalidar la caché de páginas
// en cada despliegue de la fachada (mismo build que sus assets espejados).
const FACADE_BUILD = '__FACADE_BUILD_ID__';

// Guardia temprana (mismo criterio que packages/utils/src/edgeGuard.ts):
// evita que escaneos y crawlers abusivos consuman una invocación del backend.
const BLOCKED_BOT_UA =
  /(ahrefsbot|semrushbot|mj12bot|dotbot|bytespider|petalbot|ccbot|amazonbot|applebot-extended|meta-externalagent|claudebot|cohere-ai|imagesiftbot|dataforseobot|barkrowler|blexbot|seznambot|serpstatbot|linkpadbot|megaindex|exabot|sogou)/i;
const SCANNER_PATH =
  /(?:^|\/)(?:\.env(?:\.|$)|\.git(?:\/|$)|\.aws(?:\/|$)|\.ssh(?:\/|$)|\.htaccess|wp-admin|wp-login|wp-content|wp-includes|xmlrpc\.php|phpmyadmin|phpinfo|admin\.php|config\.json|docker-compose|web\.config|vendor\/|cgi-bin\/|actuator|server-status|\.DS_Store)|\/[^?#]*\.(?:php|asp|aspx|jsp|cgi|sql|bak|old|swp)(?:$|\?)|\/\.\.(?:\/|$)|\/%2e%2e|%00/i;

const configCache = new Map();

function isBlockedPath(pathname) {
  return SCANNER_PATH.test(pathname || '/') || pathname.includes('..') || pathname.includes('\0');
}

function normalizeHost(value) {
  return String(value || '').trim().toLowerCase().replace(/\.$/, '');
}

function resolveSiteFromHost(rawHost) {
  const host = normalizeHost(rawHost);
  // URL del proyecto Pages: sirve como acceso de respaldo y redirige al
  // proveedor activo de CiszuNetwork en lugar de devolver "host no configurado".
  if (host === 'ciszu-facade.pages.dev' || host.endsWith('.ciszu-facade.pages.dev')) {
    return { site: 'ciszunetwork', domain: 'ciszu-facade.pages.dev' };
  }
  for (const domain of DOMAINS) {
    if (host === domain || host === `www.${domain}` || host === `network.${domain}`) {
      return { site: 'ciszunetwork', domain };
    }
    for (const [label, site] of Object.entries(SUBDOMAIN_SITES)) {
      if (host === `${label}.${domain}`) {
        return { site, domain };
      }
    }
  }
  return null;
}

function parsePriority(value) {
  let raw = value;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = raw.split(',');
    }
  }
  if (!Array.isArray(raw)) return [...DEFAULT_PRIORITY];
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const key = String(item).trim().toLowerCase();
    if (!PROVIDERS.includes(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out.length ? out : [...DEFAULT_PRIORITY];
}

function pickBestFacade(facades) {
  const candidates = (Array.isArray(facades) ? facades : []).filter(
    (f) => f && f.enabled && f.url && f.healthy !== false,
  );
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const ha = a.healthy === true ? 0 : 1;
    const hb = b.healthy === true ? 0 : 1;
    if (ha !== hb) return ha - hb;
    // Prioridad primero => host activo estable entre health checks (la
    // latencia es ruido y hacía cambiar cookies/sesiones de host).
    const pa = Number.isFinite(Number(a.priority)) ? Number(a.priority) : 100;
    const pb = Number.isFinite(Number(b.priority)) ? Number(b.priority) : 100;
    if (pa !== pb) return pa - pb;
    const la = Number.isFinite(Number(a.latency_ms)) ? Number(a.latency_ms) : Number.POSITIVE_INFINITY;
    const lb = Number.isFinite(Number(b.latency_ms)) ? Number(b.latency_ms) : Number.POSITIVE_INFINITY;
    if (la !== lb) return la - lb;
    return String(a.url).localeCompare(String(b.url));
  });
  return candidates[0] ?? null;
}

function normalizeConfig(site, routeRow, providerRows, facadeRows) {
  const route = routeRow && typeof routeRow === 'object' ? routeRow : {};
  const mode = ['dynamic', ...PROVIDERS].includes(route.mode) ? route.mode : 'dynamic';
  const priority = parsePriority(route.priority);

  const providers = {};
  for (const provider of PROVIDERS) {
    providers[provider] = { provider, url: '', enabled: false, healthy: null };
  }
  for (const row of Array.isArray(providerRows) ? providerRows : []) {
    if (!row || typeof row !== 'object') continue;
    const provider = String(row.provider || '').toLowerCase();
    if (!PROVIDERS.includes(provider)) continue;
    providers[provider] = {
      provider,
      url: typeof row.url === 'string' ? row.url.replace(/\/+$/, '') : '',
      enabled: row.enabled === true,
      healthy: typeof row.healthy === 'boolean' ? row.healthy : null,
    };
  }

  const facades = [];
  for (const row of Array.isArray(facadeRows) ? facadeRows : []) {
    if (!row || typeof row !== 'object' || typeof row.url !== 'string' || !/^https?:\/\//i.test(row.url)) continue;
    facades.push({
      url: row.url.replace(/\/+$/, ''),
      label: typeof row.label === 'string' ? row.label : '',
      priority: Number.isFinite(Number(row.priority)) ? Number(row.priority) : 100,
      enabled: row.enabled === true,
      healthy: typeof row.healthy === 'boolean' ? row.healthy : null,
      latency_ms: Number.isFinite(Number(row.latency_ms)) ? Number(row.latency_ms) : null,
    });
  }

  return { site, mode, priority, providers, facades };
}

function edgeCache() {
  try {
    return typeof caches !== 'undefined' ? caches.default ?? null : null;
  } catch {
    return null;
  }
}

function publicHtmlCacheKey(request, url) {
  if (request.method !== 'GET') return null;
  if (url.search) return null;
  const path = url.pathname || '/';
  if (path.startsWith('/api/') || path.startsWith('/_next/') || path.startsWith('/_vinext/')) return null;
  if (path.includes('..') || path.includes('\0')) return null;
  const headers = request.headers;
  for (const name of [
    'authorization',
    'rsc',
    'next-router-prefetch',
    'next-router-state-tree',
    'next-action',
    'next-url',
    'purpose',
  ]) {
    if (headers.get(name)) return null;
  }
  const accept = headers.get('accept') || '';
  if (accept && !accept.toLowerCase().includes('text/html') && !accept.includes('*/*')) return null;
  return new Request(new URL(`/__ciszu_facade_cache/page/${FACADE_BUILD}${path}`, url.origin));
}

function htmlCacheTtl(response) {
  if (!response || response.status !== 200) return 0;
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('text/html')) return 0;
  if (response.headers.has('set-cookie')) return 0;
  const cacheControl = response.headers.get('cache-control') || '';
  const lower = cacheControl.toLowerCase();
  if (!lower || lower.includes('no-store') || lower.includes('private')) return 0;
  const sMaxAge = /s-maxage=(\d+)/i.exec(cacheControl);
  const maxAge = /(?:^|[,\s])max-age=(\d+)/i.exec(cacheControl);
  const seconds = Number(sMaxAge ? sMaxAge[1] : maxAge ? maxAge[1] : 0);
  if (!Number.isFinite(seconds) || seconds < 30) return 0;
  // Tope de seguridad: la invalidación fuerte es por FACADE_BUILD en cada deploy.
  return Math.min(seconds, 300);
}

async function readCachedHtml(cache, cacheKey) {
  if (!cache || !cacheKey) return null;
  try {
    const hit = await cache.match(cacheKey);
    if (hit && hit.ok) {
      const headers = new Headers(hit.headers);
      headers.set('x-ciszu-facade-cache', 'HIT');
      return new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers });
    }
  } catch {
    /* caché compartida no disponible */
  }
  return null;
}

function storeCachedHtml(cache, cacheKey, response, ttl, waitUntil) {
  if (!cache || !cacheKey || ttl <= 0) return;
  try {
    const headers = new Headers(response.headers);
    headers.delete('set-cookie');
    headers.set('Cache-Control', `public, max-age=0, s-maxage=${ttl}, stale-while-revalidate=${ttl}`);
    const copy = new Response(response.clone().body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
    const put = cache.put(cacheKey, copy).catch(() => {});
    if (typeof waitUntil === 'function') waitUntil(put);
    else void put;
  } catch {
    /* almacenamiento best-effort */
  }
}

function routingCacheKey(origin, site) {
  return new Request(new URL(`/__ciszu_facade_cache/routing/${encodeURIComponent(site)}`, origin));
}

async function loadRoutingConfig(env, site, force = false, origin = 'https://ciszu-facade.pages.dev', waitUntil = null) {
  const cached = configCache.get(site);
  if (!force && cached && Date.now() - cached.at < CACHE_MS) return cached.config;

  const cache = edgeCache();
  const cacheKey = cache ? routingCacheKey(origin, site) : null;
  if (!force && cache && cacheKey) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit && hit.ok) {
        const config = await hit.json();
        if (config && typeof config === 'object' && config.site === site) {
          configCache.set(site, { at: Date.now(), config });
          return config;
        }
      }
    } catch {
      /* Cache API no disponible en este hostname: continuar sin caché compartida */
    }
  }

  const supabaseUrl = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/^\uFEFF+/, '').trim().replace(/\/+$/, '');
  const supabaseKey = (env.SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').replace(/^\uFEFF+/, '').trim();
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Faltan SUPABASE_URL / SUPABASE_ANON_KEY en el proyecto Pages');
  }

  const headers = {
    apikey: supabaseKey,
    Authorization: `Bearer ${supabaseKey}`,
    'Accept-Profile': 'public',
  };
  const encoded = encodeURIComponent(site);
  const [routeRes, providersRes, facadesRes] = await Promise.all([
    fetch(
      `${supabaseUrl}/rest/v1/site_routes?website=eq.${encoded}&select=website,mode,priority&limit=1`,
      { headers },
    ),
    fetch(
      `${supabaseUrl}/rest/v1/site_route_providers?website=eq.${encoded}&select=website,provider,url,enabled,healthy&order=provider.asc`,
      { headers },
    ),
    fetch(
      `${supabaseUrl}/rest/v1/site_route_facade_urls?website=eq.${encoded}&select=website,url,label,priority,enabled,healthy,latency_ms&order=priority.asc,url.asc`,
      { headers },
    ),
  ]);
  if (!routeRes.ok || !providersRes.ok) {
    throw new Error(`Supabase routing HTTP ${routeRes.status}/${providersRes.status}`);
  }
  const routeRows = await routeRes.json().catch(() => []);
  const providerRows = await providersRes.json().catch(() => []);
  const facadeRows = facadesRes.ok ? await facadesRes.json().catch(() => []) : [];
  const config = normalizeConfig(
    site,
    Array.isArray(routeRows) ? routeRows[0] : null,
    providerRows,
    facadeRows,
  );
  configCache.set(site, { at: Date.now(), config });
  if (cache && cacheKey) {
    try {
      const stored = new Response(JSON.stringify(config), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=60',
        },
      });
      if (typeof waitUntil === 'function') waitUntil(cache.put(cacheKey, stored));
      else await cache.put(cacheKey, stored);
    } catch {
      /* caché compartida best-effort */
    }
  }
  return config;
}

function facadeSelection(config) {
  const state = config.providers.facade;
  if (!state?.enabled || !state.url) return null;
  if (config.facades.length > 0) {
    const best = pickBestFacade(config.facades);
    if (!best) return null;
    if (state.healthy === false && best.healthy !== true) return null;
    return { url: best.url, healthy: best.healthy };
  }
  if (state.healthy === false) return null;
  return { url: state.url, healthy: state.healthy };
}

function resolveRoute(config) {
  const priority = config.priority.length ? config.priority : [...DEFAULT_PRIORITY];
  const pick = (provider, source, url) => ({ activeProvider: provider, activeUrl: url, source });

  if (config.mode !== 'dynamic') {
    const state = config.providers[config.mode];
    if (state?.enabled && state.url) {
      if (config.mode === 'facade') {
        const facade = facadeSelection(config);
        if (facade) return pick('facade', 'manual', facade.url);
      } else if (state.healthy !== false) {
        return pick(config.mode, 'manual', state.url);
      }
    }
  }

  for (const provider of priority) {
    const state = config.providers[provider];
    if (!state?.enabled || !state.url) continue;
    if (provider === 'facade') {
      const facade = facadeSelection(config);
      if (facade) return pick('facade', 'dynamic', facade.url);
      continue;
    }
    if (state.healthy === false) continue;
    return pick(provider, 'dynamic', state.url);
  }
  return { activeProvider: null, activeUrl: null, source: 'none' };
}

/** Backends reales no-fachada ordenados para proxy con failover en runtime. */
function resolveBackends(config) {
  const priority = config.priority.length ? config.priority : [...DEFAULT_PRIORITY];
  const order = [
    ...priority,
    ...PROVIDERS.filter((provider) => !priority.includes(provider)),
  ];
  const out = [];
  const seen = new Set();
  for (const provider of order) {
    if (provider === 'facade' || seen.has(provider)) continue;
    seen.add(provider);
    const state = config.providers[provider];
    if (!state?.enabled || !state.url) continue;
    if (state.healthy === false) continue;
    out.push({ provider, url: state.url });
  }
  const cf = config.providers.cf;
  if (cf?.enabled && cf.url && !out.some((item) => item.provider === 'cf')) {
    out.push({ provider: 'cf', url: cf.url });
  }
  return out;
}

function shouldFailover(status) {
  // 402 Vercel pausado, 403/429 límites o bloqueo (incluye cuota diaria de
  // Workers), 407 proxy, 408 timeout y 5xx del backend. El proxy pasa al
  // siguiente proveedor sano sin cambiar la URL pública de la fachada.
  return status === 402 || status === 403 || status === 407 || status === 408 || status === 429 || status >= 500;
}

function hasDirectCookie(request) {
  const cookie = request.headers.get('Cookie') || '';
  return cookie
    .split(';')
    .map((part) => part.trim())
    .some((part) => part === `${DIRECT_COOKIE}=1`);
}

function directCookieHeader(rawDirect) {
  if (rawDirect === '1') return `${DIRECT_COOKIE}=1; Path=/; Max-Age=1800; SameSite=Lax`;
  if (rawDirect === '0') return `${DIRECT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  return null;
}

function simpleResponse(status, message) {
  return new Response(message + '\n', {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function upstreamRequest(request, target, body) {
  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('content-length');
  headers.set(FACADE_PROXY_HEADER, '1');
  headers.set('x-forwarded-host', new URL(request.url).host);
  headers.set('x-forwarded-proto', 'https');

  const init = {
    method: request.method,
    headers,
    redirect: 'manual',
  };
  if (body !== undefined) init.body = body;
  return new Request(target.toString(), init);
}

function rewriteLocation(outHeaders, backendOrigin, facadeUrl) {
  const location = outHeaders.get('Location');
  if (!location) return;
  try {
    if (location.startsWith(backendOrigin)) {
      outHeaders.set('Location', facadeUrl.origin + location.slice(backendOrigin.length));
    }
  } catch {
    /* dejar Location tal cual */
  }
}

async function proxyToBackends(request, url, backends, directCookie, body) {
  let lastResponse = null;
  let lastError = '';
  let tried = 0;
  for (const backend of backends) {
    const target = new URL(backend.url);
    target.pathname = url.pathname;
    target.search = url.search;
    tried++;
    let upstream;
    try {
      upstream = await fetch(upstreamRequest(request, target, body));
    } catch (err) {
      lastError = err && err.message ? err.message : String(err);
      continue;
    }

    const outHeaders = new Headers(upstream.headers);
    const backendOrigin = new URL(backend.url).origin;
    rewriteLocation(outHeaders, backendOrigin, url);
    if (directCookie) outHeaders.append('Set-Cookie', directCookie);

    const response = new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: outHeaders,
    });
    if (shouldFailover(upstream.status)) {
      lastResponse = response;
      continue;
    }
    return { response, ok: true, tried, error: '' };
  }

  if (lastResponse) return { response: lastResponse, ok: false, tried, error: lastError };
  return {
    response: simpleResponse(502, `Facade upstream error: ${lastError || 'sin backend'}`),
    ok: false,
    tried,
    error: lastError,
  };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const hostInfo = resolveSiteFromHost(url.hostname);
    if (!hostInfo) {
      return simpleResponse(404, `Ciszu Facade: host no configurado (${url.hostname}).`);
    }
    if (isBlockedPath(url.pathname)) return simpleResponse(404, 'Not Found');
    const ua = request.headers.get('user-agent') || '';
    if (ua && BLOCKED_BOT_UA.test(ua)) return simpleResponse(403, 'Forbidden');

    let config;
    try {
      config = await loadRoutingConfig(env, hostInfo.site, false, url.origin, ctx?.waitUntil ? ctx.waitUntil.bind(ctx) : null);
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      return simpleResponse(503, `Facade routing no disponible: ${msg}`);
    }

    const rawDirect = url.searchParams.get('__route_direct');
    const direct = rawDirect === '1' || hasDirectCookie(request);
    const cookieHeader = directCookieHeader(rawDirect);
    const cleanedSearch = new URLSearchParams(url.searchParams);
    cleanedSearch.delete('__route_direct');
    const qs = cleanedSearch.toString();
    const cleanUrl = new URL(url.toString());
    cleanUrl.search = qs ? `?${qs}` : '';

    const isPageRead = (request.method === 'GET' || request.method === 'HEAD') && !url.pathname.startsWith('/api/');
    const resolved = resolveRoute(config);
    const activeUrl = resolved.activeUrl ? new URL(resolved.activeUrl) : null;
    const host = normalizeHost(url.hostname);

    if (isPageRead && !direct && activeUrl && activeUrl.hostname.toLowerCase() !== host) {
      const redirectTarget = new URL(activeUrl.toString());
      redirectTarget.pathname = url.pathname || '/';
      redirectTarget.search = cleanUrl.search;
      return new Response(null, {
        status: 308,
        headers: {
          Location: redirectTarget.toString(),
          'Cache-Control': 'no-store',
        },
      });
    }

    if (isPageRead && !direct && !activeUrl) {
      return simpleResponse(503, 'Sin proveedor activo configurado para esta web.');
    }

    const method = request.method.toUpperCase();
    const hasBody = method !== 'GET' && method !== 'HEAD';
    const body = hasBody ? await request.arrayBuffer() : undefined;
    const backends = resolveBackends(config);
    if (backends.length === 0) {
      return simpleResponse(503, 'Facade sin backend sano (cf/pages/vercel/netlify/domain).');
    }

    const cache = edgeCache();
    const htmlCacheKey = publicHtmlCacheKey(request, cleanUrl);
    if (htmlCacheKey) {
      const cached = await readCachedHtml(cache, htmlCacheKey);
      if (cached) return cached;
    }

    let attempt = await proxyToBackends(request, cleanUrl, backends, cookieHeader, body);
    if (!attempt.ok && backends.length > 1) {
      // La config cacheada puede estar desactualizada: recarga una vez y
      // reintenta con el backend sano actual (p. ej. Vercel 402 -> Workers).
      try {
        const fresh = await loadRoutingConfig(env, hostInfo.site, true, url.origin, ctx?.waitUntil ? ctx.waitUntil.bind(ctx) : null);
        const freshBackends = resolveBackends(fresh);
        const retry = await proxyToBackends(request, cleanUrl, freshBackends, cookieHeader, body);
        if (retry.ok || freshBackends.length !== backends.length) attempt = retry;
      } catch {
        /* conservar el intento original */
      }
    }
    if (attempt.ok && htmlCacheKey) {
      const ttl = htmlCacheTtl(attempt.response);
      if (ttl > 0) {
        storeCachedHtml(
          cache,
          htmlCacheKey,
          attempt.response,
          ttl,
          ctx?.waitUntil ? ctx.waitUntil.bind(ctx) : null,
        );
      }
    }
    return attempt.response;
  },
};
