import { describe, expect, it } from 'vitest';
import {
  defaultSiteRouting,
  getSiteRouteCandidates,
  isAllowedSiteOrigin,
  pickBestFacadeUrl,
  resolveSiteRoute,
  routingRedirectTarget,
  type SiteRoutingConfig,
} from '../src/siteRouting';

function config(): SiteRoutingConfig {
  return defaultSiteRouting('ciszubot');
}

function enable(
  cfg: SiteRoutingConfig,
  provider: 'domain' | 'facade' | 'cf' | 'pages' | 'vercel' | 'netlify',
  patch: Partial<SiteRoutingConfig['providers']['cf']> = {},
) {
  cfg.providers[provider] = { ...cfg.providers[provider], enabled: true, ...patch };
}

describe('resolveSiteRoute', () => {
  it('dynamic elige el primer proveedor habilitado y sano según prioridad', () => {
    const cfg = config();
    enable(cfg, 'cf', { url: 'https://ciszubot.ciszuko-antony.workers.dev', healthy: true });
    enable(cfg, 'facade', { url: 'https://bot.ciszu.run.place', healthy: true });
    cfg.facades = [
      {
        url: 'https://bot.ciszu.work.gd',
        label: 'work.gd',
        priority: 20,
        enabled: true,
        healthy: true,
        http_status: 200,
        latency_ms: 120,
        last_error: null,
        checked_at: null,
        updated_at: null,
      },
      {
        url: 'https://bot.ciszu.run.place',
        label: 'run.place',
        priority: 10,
        enabled: true,
        healthy: true,
        http_status: 200,
        latency_ms: 300,
        last_error: null,
        checked_at: null,
        updated_at: null,
      },
    ];
    cfg.providers.vercel = { ...cfg.providers.vercel, enabled: true, healthy: false };
    const resolved = resolveSiteRoute(cfg);
    expect(resolved.activeProvider).toBe('facade');
    expect(resolved.activeUrl).toBe('https://bot.ciszu.run.place');
    expect(resolved.source).toBe('dynamic');
  });

  it('modo manual sano usa el proveedor elegido', () => {
    const cfg = config();
    cfg.mode = 'vercel';
    cfg.providers.vercel = {
      ...cfg.providers.vercel,
      enabled: true,
      healthy: true,
      url: 'https://ciszubot.vercel.app',
    };
    const resolved = resolveSiteRoute(cfg);
    expect(resolved.activeProvider).toBe('vercel');
    expect(resolved.source).toBe('manual');
    expect(resolved.activeUrl).toBe('https://ciszubot.vercel.app');
  });

  it('modo manual con el proveedor caído cae automáticamente a dynamic', () => {
    const cfg = config();
    cfg.mode = 'vercel';
    cfg.providers.vercel = { ...cfg.providers.vercel, enabled: true, healthy: false, url: 'https://ciszubot.vercel.app' };
    enable(cfg, 'cf', { healthy: true });
    const resolved = resolveSiteRoute(cfg);
    expect(resolved.activeProvider).toBe('cf');
    expect(resolved.source).toBe('dynamic');
    expect(resolved.activeUrl).toBe('https://ciszubot.ciszuko-antony.workers.dev');
  });

  it('modo manual deshabilitado cae a dynamic y nunca usa proveedores deshabilitados', () => {
    const cfg = config();
    cfg.mode = 'vercel';
    cfg.providers.vercel = { ...cfg.providers.vercel, enabled: false, healthy: true };
    enable(cfg, 'cf', { healthy: false });
    enable(cfg, 'domain', { healthy: true });
    const resolved = resolveSiteRoute(cfg);
    expect(resolved.activeProvider).toBe('domain');
    expect(resolved.activeUrl).toBe('https://bot.ciszu.com');
  });

  it('facade con pool sin URLs sanas se descarta y pasa a cf', () => {
    const cfg = config();
    enable(cfg, 'facade', { healthy: true });
    cfg.facades = [
      {
        url: 'https://bot.ciszu.work.gd',
        label: 'work.gd',
        priority: 20,
        enabled: true,
        healthy: false,
        http_status: 503,
        latency_ms: null,
        last_error: 'HTTP 503',
        checked_at: null,
        updated_at: null,
      },
    ];
    const resolved = resolveSiteRoute(cfg);
    expect(resolved.activeProvider).toBe('cf');
    expect(resolved.activeUrl).toBe('https://ciszubot.ciszuko-antony.workers.dev');
  });

  it('Netlify queda por debajo de Vercel en la prioridad dynamic', () => {
    const cfg = config();
    cfg.providers.cf = { ...cfg.providers.cf, enabled: false };
    cfg.providers.vercel = { ...cfg.providers.vercel, enabled: true, healthy: true };
    enable(cfg, 'netlify', { healthy: true });
    expect(resolveSiteRoute(cfg).activeProvider).toBe('vercel');

    cfg.providers.vercel = { ...cfg.providers.vercel, healthy: false };
    const resolved = resolveSiteRoute(cfg);
    expect(resolved.activeProvider).toBe('netlify');
    expect(resolved.activeUrl).toBe('https://ciszubot.netlify.app');
    expect(resolved.priority.at(-1)).toBe('netlify');
  });

  it('pickBestFacadeUrl prioriza sanas, luego prioridad (estabilidad), latencia y URL', () => {
    const base = {
      label: 'x',
      enabled: true,
      http_status: 200,
      last_error: null,
      checked_at: null,
      updated_at: null,
    };
    const rows = [
      { ...base, url: 'https://a', priority: 1, healthy: true, latency_ms: 500 },
      { ...base, url: 'https://b', priority: 3, healthy: true, latency_ms: 100 },
      { ...base, url: 'https://c', priority: 2, healthy: true, latency_ms: 100 },
      { ...base, url: 'https://d', priority: 0, healthy: false, latency_ms: 10 },
      { ...base, url: 'https://e', priority: 0, healthy: null, latency_ms: 50, enabled: false },
    ];
    expect(pickBestFacadeUrl(rows)?.url).toBe('https://a');
  });
});

describe('getSiteRouteCandidates', () => {
  it('devuelve activo primero y respaldos sanos habilitados sin duplicados', () => {
    const cfg = config();
    enable(cfg, 'facade', { healthy: true });
    enable(cfg, 'cf', { healthy: true });
    enable(cfg, 'netlify', { healthy: true });
    cfg.providers.vercel = { ...cfg.providers.vercel, enabled: true, healthy: false };
    enable(cfg, 'domain', { enabled: false, healthy: true });
    cfg.facades = [
      {
        url: 'https://bot.ciszu.work.gd',
        label: 'work.gd',
        priority: 20,
        enabled: true,
        healthy: true,
        http_status: 200,
        latency_ms: 90,
        last_error: null,
        checked_at: null,
        updated_at: null,
      },
      {
        url: 'https://bot.ciszu.run.place',
        label: 'run.place',
        priority: 10,
        enabled: true,
        healthy: true,
        http_status: 200,
        latency_ms: 200,
        last_error: null,
        checked_at: null,
        updated_at: null,
      },
    ];
    const urls = getSiteRouteCandidates(cfg).map((candidate) => candidate.url);
    expect(urls[0]).toBe('https://bot.ciszu.run.place');
    expect(urls).toContain('https://bot.ciszu.work.gd');
    expect(urls).toContain('https://ciszubot.ciszuko-antony.workers.dev');
    expect(urls).toContain('https://ciszubot.netlify.app');
    expect(urls.indexOf('https://ciszubot.netlify.app')).toBeGreaterThan(
      urls.indexOf('https://ciszubot.ciszuko-antony.workers.dev'),
    );
    expect(urls).not.toContain('https://ciszubot.vercel.app');
    expect(urls).not.toContain('https://bot.ciszu.com');
    expect(new Set(urls).size).toBe(urls.length);
  });
});

describe('isAllowedSiteOrigin', () => {
  it('acepta orígenes permitidos con barras finales y rechaza hosts ajenos', () => {
    expect(isAllowedSiteOrigin('https://www.ciszu.run.place')).toBe(true);
    expect(isAllowedSiteOrigin('https://www.ciszu.run.place///')).toBe(true);
    expect(isAllowedSiteOrigin('  https://antony.ciszu.run.place/  ')).toBe(true);
    expect(isAllowedSiteOrigin('https://evil.example')).toBe(false);
    expect(isAllowedSiteOrigin('')).toBe(false);
  });

  it('procesa una gran cantidad de barras finales sin retroceso polinómico', () => {
    const origin = 'https://www.ciszu.run.place/' + '/'.repeat(50_000);
    expect(isAllowedSiteOrigin(origin)).toBe(true);
  });
});

describe('routingRedirectTarget', () => {
  it('redirige hosts conocidos inactivos al activo y conserva ruta y query', () => {
    const cfg = config();
    enable(cfg, 'facade', { healthy: true });
    cfg.facades = [
      {
        url: 'https://bot.ciszu.work.gd',
        label: 'work.gd',
        priority: 20,
        enabled: true,
        healthy: true,
        http_status: 200,
        latency_ms: 90,
        last_error: null,
        checked_at: null,
        updated_at: null,
      },
    ];
    expect(routingRedirectTarget(cfg, 'ciszubot.ciszuko-antony.workers.dev', '/dashboard', '?x=1')).toBe(
      'https://bot.ciszu.work.gd/dashboard?x=1',
    );
    expect(routingRedirectTarget(cfg, 'bot.ciszu.work.gd', '/dashboard', '?x=1')).toBeNull();
    expect(routingRedirectTarget(cfg, 'ciszubot.ciszuko-antony.workers.dev', '/api/health', '')).toBeNull();
  });
});
