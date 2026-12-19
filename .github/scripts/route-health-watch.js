/**
 * Route health watch (GitHub Actions): comprueba en vivo los proveedores
 * multi-PaaS (domain/facade/cf/pages/vercel) y el pool de fachadas, y actualiza
 * public.site_route_providers / public.site_route_facade_urls para que el modo
 * `dynamic` conmute automaticamente. No necesita el monorepo local: usa la
 * Management API de Supabase con SUPABASE_ACCESS_TOKEN.
 *
 * Uso:
 *   node .github/scripts/route-health-watch.js [website] [--all=true]
 *        [--history=true|false] [--actor=system]
 *
 * Sin `website` comprueba las 4 webs. `--history=true` registra ademas cada
 * comprobacion en public.site_route_history (el workflow usa --history=false).
 */
const REF = 'obwzzmbvkrcscqwptlqo';
const API = 'https://api.supabase.com/v1';
const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
if (!TOKEN) {
  console.error('SUPABASE_ACCESS_TOKEN not found');
  process.exit(1);
}

const WEBSITES = ['ciszunetwork', 'ciszubot', 'ciszukoantony', 'muzicmania'];
const ROUTE_PROVIDER_KEYS = ['domain', 'facade', 'cf', 'pages', 'vercel'];
const ROUTE_DEFAULT_PRIORITY = ['domain', 'facade', 'cf', 'vercel'];
const q = (value) => String(value).replace(/'/g, "''");

async function sql(query) {
  const res = await fetch(`${API}/projects/${REF}/database/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  if (!res.ok && res.status !== 201) throw new Error(`HTTP ${res.status}: ${text.slice(0, 500)}`);
  try {
    return JSON.parse(text);
  } catch {
    return [];
  }
}

function parseFlags(args) {
  const flags = {};
  for (const a of args) {
    const m = /^--([a-zA-Z-]+)=(.*)$/.exec(a);
    if (m) flags[m[1]] = m[2];
  }
  return flags;
}

function parseBoolFlag(value, fallback) {
  if (value === undefined) return fallback;
  const s = String(value).trim().toLowerCase();
  if (['true', '1', 'on', 'yes', 'si', 'sí'].includes(s)) return true;
  if (['false', '0', 'off', 'no'].includes(s)) return false;
  throw new Error('Valor booleano invalido: usa true/false.');
}

function parsePgArray(value) {
  if (Array.isArray(value)) return value.map((x) => String(x).trim()).filter(Boolean);
  if (typeof value !== 'string') return [];
  const s = value.trim();
  if (!s) return [];
  if (s.startsWith('[')) {
    try {
      const parsed = JSON.parse(s);
      return Array.isArray(parsed) ? parsed.map((x) => String(x).trim()).filter(Boolean) : [];
    } catch {
      /* continuar */
    }
  }
  return s.replace(/^\{|\}$/g, '').split(',').map((x) => x.trim().replace(/^"|"$/g, '')).filter(Boolean);
}

function normalizeRoutePriority(value) {
  const raw = parsePgArray(value);
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const key = item.toLowerCase();
    if (!ROUTE_PROVIDER_KEYS.includes(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out.length ? out : [...ROUTE_DEFAULT_PRIORITY];
}

/** Mejor URL de fachada: sanas primero, menor latencia, prioridad y URL. */
function pickBestFacadeRow(facades) {
  const candidates = (Array.isArray(facades) ? facades : []).filter((f) => f && f.enabled && f.url && f.healthy !== false);
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const ha = a.healthy === true ? 0 : 1;
    const hb = b.healthy === true ? 0 : 1;
    if (ha !== hb) return ha - hb;
    if (Number(a.priority) !== Number(b.priority)) return Number(a.priority) - Number(b.priority);
    const la = Number.isFinite(Number(a.latency_ms)) ? Number(a.latency_ms) : Number.POSITIVE_INFINITY;
    const lb = Number.isFinite(Number(b.latency_ms)) ? Number(b.latency_ms) : Number.POSITIVE_INFINITY;
    if (la !== lb) return la - lb;
    return String(a.url).localeCompare(String(b.url));
  });
  return candidates[0] ?? null;
}

function resolveRouteRow(route, providers, facades = []) {
  const byProvider = Object.fromEntries(providers.map((p) => [p.provider, p]));
  const priority = normalizeRoutePriority(route.priority);
  const bestFacade = pickBestFacadeRow(facades);
  const facadeState = (() => {
    const p = byProvider.facade;
    if (!p || !p.enabled || !p.url) return null;
    if (Array.isArray(facades) && facades.length > 0) {
      if (!bestFacade) return null;
      if (p.healthy === false && bestFacade.healthy !== true) return null;
      return { url: bestFacade.url, healthy: bestFacade.healthy, checked_at: bestFacade.checked_at };
    }
    if (p.healthy === false) return null;
    return { url: p.url, healthy: p.healthy, checked_at: p.checked_at };
  })();
  const pickFacade = (source) => ({
    activeProvider: 'facade',
    activeUrl: facadeState.url,
    source,
    healthy: facadeState.healthy,
    checked_at: facadeState.checked_at,
  });
  if (route.mode !== 'dynamic') {
    const p = byProvider[route.mode];
    if (p && p.enabled && p.url) {
      if (route.mode === 'facade') {
        if (facadeState) return pickFacade('manual');
      } else if (p.healthy !== false) {
        return {
          activeProvider: route.mode,
          activeUrl: p.url,
          source: 'manual',
          healthy: p.healthy,
          checked_at: p.checked_at,
        };
      }
    }
  }
  for (const provider of priority) {
    const p = byProvider[provider];
    if (!p || !p.enabled || !p.url) continue;
    if (provider === 'facade') {
      if (facadeState) return pickFacade('dynamic');
      continue;
    }
    if (p.healthy === false) continue;
    return {
      activeProvider: provider,
      activeUrl: p.url,
      source: 'dynamic',
      healthy: p.healthy,
      checked_at: p.checked_at,
    };
  }
  return { activeProvider: null, activeUrl: null, source: 'none', healthy: null, checked_at: null };
}

async function probeProviderUrl(url) {
  const headers = { 'user-agent': 'CiszuRouteHealth/1.0 (+https://ciszu.com)' };
  const run = async (method) => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    const started = Date.now();
    try {
      const res = await fetch(url, { method, redirect: 'manual', signal: ctrl.signal, headers });
      return { status: res.status, error: null, latency_ms: Date.now() - started };
    } catch (err) {
      return { status: null, error: String(err && err.message ? err.message : err).slice(0, 200), latency_ms: null };
    } finally {
      clearTimeout(timer);
    }
  };
  let out = await run('HEAD');
  if (out.status === 405 || out.status === 501) out = await run('GET');
  if (out.status !== null) {
    const healthy = out.status >= 200 && out.status < 400;
    return { healthy, status: out.status, error: healthy ? null : `HTTP ${out.status}`, latency_ms: out.latency_ms };
  }
  return { healthy: false, status: null, error: out.error || 'network_error', latency_ms: null };
}

async function getRouteRows(site) {
  const where = site ? `where website = '${q(site)}'` : '';
  const routes = await sql(`select website, mode, priority, updated_by, updated_at from public.site_routes ${where} order by website;`);
  const providers = await sql(
    `select website, provider, url, enabled, healthy, http_status, last_error, checked_at, updated_by, updated_at from public.site_route_providers ${site ? `where website = '${q(site)}'` : ''} order by website, provider;`,
  );
  const facades = await sql(
    `select website, url, label, priority, enabled, healthy, http_status, latency_ms, last_error, checked_at, updated_at from public.site_route_facade_urls ${site ? `where website = '${q(site)}'` : ''} order by website, priority, url;`,
  );
  return {
    routes: Array.isArray(routes) ? routes : [],
    providers: Array.isArray(providers) ? providers : [],
    facades: Array.isArray(facades) ? facades : [],
  };
}

async function checkSite(siteKey, actor, includeDisabled, recordHistory) {
  const { providers, facades } = await getRouteRows(siteKey);
  const siteProviders = providers.filter((p) => p.website === siteKey);
  const siteFacades = facades.filter((f) => f.website === siteKey);
  const providerList = siteProviders.filter((p) => {
    if (!includeDisabled && !p.enabled) return false;
    if (p.provider === 'facade' && siteFacades.length > 0) return false;
    return true;
  });
  const facadeList = siteFacades.filter((f) => includeDisabled || f.enabled);
  if (providerList.length === 0 && facadeList.length === 0) {
    console.log(`${siteKey}: sin proveedores ${includeDisabled ? '' : 'habilitados '}para comprobar.`);
    return;
  }

  const providerResults = await Promise.all(
    providerList.map(async (row) => ({ row, result: await probeProviderUrl(row.url) })),
  );
  for (const { row, result } of providerResults) {
    const errSql = result.error ? `'${q(result.error)}'` : 'null';
    const statusSql = result.status === null ? 'null' : String(result.status);
    await sql(
      `update public.site_route_providers set healthy = ${result.healthy ? 'true' : 'false'}, http_status = ${statusSql}, last_error = ${errSql}, checked_at = now(), updated_at = now() where website = '${q(siteKey)}' and provider = '${q(row.provider)}';`,
    );
    if (recordHistory) {
      await sql(
        `insert into public.site_route_history (website, action, provider, actor, detail) values ('${q(siteKey)}', 'check', '${q(row.provider)}', '${q(actor)}', '${q(JSON.stringify({ url: row.url, enabled: row.enabled, healthy: result.healthy, status: result.status, error: result.error, latency_ms: result.latency_ms }))}'::jsonb);`,
      );
    }
    console.log(`${String(siteKey).padEnd(14)} ${String(row.provider).padEnd(7)} ${result.healthy ? 'OK  ' : 'DOWN'}${result.status ? ' http=' + result.status : ''}${result.latency_ms !== null && result.latency_ms !== undefined ? ' ' + result.latency_ms + 'ms' : ''}${result.error ? ' ' + result.error : ''}  ${row.url}${row.enabled ? '' : ' [disabled]'}`);
  }

  const facadeResults = await Promise.all(
    facadeList.map(async (row) => ({ row, result: await probeProviderUrl(row.url) })),
  );
  const nowIso = new Date().toISOString();
  for (const { row, result } of facadeResults) {
    const errSql = result.error ? `'${q(result.error)}'` : 'null';
    const statusSql = result.status === null ? 'null' : String(result.status);
    const latencySql = result.latency_ms === null || result.latency_ms === undefined ? 'null' : String(result.latency_ms);
    await sql(
      `update public.site_route_facade_urls set healthy = ${result.healthy ? 'true' : 'false'}, http_status = ${statusSql}, latency_ms = ${latencySql}, last_error = ${errSql}, checked_at = now(), updated_at = now() where website = '${q(siteKey)}' and url = '${q(row.url)}';`,
    );
    if (recordHistory) {
      await sql(
        `insert into public.site_route_history (website, action, provider, actor, detail) values ('${q(siteKey)}', 'check_facade', 'facade', '${q(actor)}', '${q(JSON.stringify({ url: row.url, label: row.label, enabled: row.enabled, healthy: result.healthy, status: result.status, latency_ms: result.latency_ms, error: result.error }))}'::jsonb);`,
      );
    }
    row.healthy = result.healthy;
    row.http_status = result.status;
    row.latency_ms = result.latency_ms;
    row.last_error = result.error;
    row.checked_at = nowIso;
    console.log(`${String(siteKey).padEnd(14)} facade[${String(row.label || '-').padEnd(10)}] ${result.healthy ? 'OK  ' : 'DOWN'}${result.status ? ' http=' + result.status : ''}${result.latency_ms !== null && result.latency_ms !== undefined ? ' ' + result.latency_ms + 'ms' : ''}${result.error ? ' ' + result.error : ''}  ${row.url}${row.enabled ? '' : ' [disabled]'}`);
  }

  // Deriva el estado del proveedor logico `facade` a partir del pool.
  if (siteFacades.length > 0) {
    const enabledPool = siteFacades.filter((f) => f.enabled);
    if (enabledPool.length > 0) {
      const anyOk = enabledPool.some((f) => f.healthy === true);
      const allDown = enabledPool.every((f) => f.healthy === false);
      const best = pickBestFacadeRow(enabledPool);
      const healthSql = anyOk ? 'true' : allDown ? 'false' : 'null';
      const bestStatus = best && best.http_status !== null && best.http_status !== undefined ? String(best.http_status) : 'null';
      const firstErr = enabledPool.find((f) => f.last_error)?.last_error;
      const errSql = anyOk ? 'null' : firstErr ? `'${q(firstErr)}'` : 'null';
      await sql(
        `update public.site_route_providers set healthy = ${healthSql}, http_status = ${bestStatus}, last_error = ${errSql}, checked_at = now(), updated_at = now() where website = '${q(siteKey)}' and provider = 'facade';`,
      );
    }
  }

  const after = await getRouteRows(siteKey);
  if (after.routes[0]) {
    const resolved = resolveRouteRow(
      after.routes[0],
      after.providers.filter((p) => p.website === siteKey),
      after.facades.filter((f) => f.website === siteKey),
    );
    console.log(`  -> activo ahora: ${resolved.activeProvider ? `${resolved.activeProvider} ${resolved.activeUrl}` : 'NINGUNO'}`);
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const site = argv[0] && !argv[0].startsWith('--') ? argv[0] : '';
  const flags = parseFlags(site ? argv.slice(1) : argv);
  if (site && !WEBSITES.includes(site)) throw new Error('Website invalido. Usa: ' + WEBSITES.join(' | '));
  const actor = String(flags.actor || 'system');
  const includeDisabled = parseBoolFlag(flags.all, false);
  const recordHistory = parseBoolFlag(flags.history, true);
  const sitesToCheck = site ? [site] : WEBSITES;
  for (const siteKey of sitesToCheck) {
    await checkSite(siteKey, actor, includeDisabled, recordHistory);
  }
}

main().catch((err) => {
  console.error('[route-health-watch]', err && err.message ? err.message : String(err));
  process.exit(1);
});
