/**
 * Construcción de la política Content-Security-Policy (CSP) compartida
 * del ecosistema Ciszu Network. Edge-safe, sin dependencias.
 *
 * Orígenes comunes de las 4 webs:
 * - 'self' (Next.js + assets locales)
 * - challenges.cloudflare.com        (Turnstile: script + iframe)
 * - static.cloudflareinsights.com    (beacon Cloudflare Web Analytics)
 * - us.i.posthog.com / us-assets.i.posthog.com (PostHog analítica)
 * - obwzzmbvkrcscqwptlqo.supabase.co (CDN de assets + PostgREST/auth)
 * - www.googletagmanager.com         (GTM + gtag.js de Google Analytics 4)
 * - pagead2.googlesyndication.com    (adsbygoogle.js de AdSense)
 * - ciszunetwork.vercel.app          (API central de impresiones ADS)
 *
 * Por app se añade lo extra (p.ej. cdn.discordapp.com en ciszubot para los
 * avatares del dashboard, wss:// para realtime de muzicmania).
 */
import { getSiteAllowedOrigins } from './siteRouting';

export interface CspOptions {
  /** Fuentes extra de script (dominios por app). */
  scriptSrc?: string[];
  /** Fuentes extra para imágenes. */
  imgSrc?: string[];
  /** Fuentes extra para connect (fetch/XHR/WS). */
  connectSrc?: string[];
  /** Fuentes extra de fuentes. */
  fontSrc?: string[];
  /** Fuentes extra de estilos (CSS remoto, p.ej. rsms.me/inter.css del editor Puck). */
  styleSrc?: string[];
  /** Fuentes extra para iframes (frame-src). */
  frameSrc?: string[];
  /** Fuentes extra para workers (worker-src). */
  workerSrc?: string[];
  /**
   * Modo desarrollo forzado (por defecto: NODE_ENV !== 'production').
   * En dev se añade 'unsafe-eval' (lo necesita el cliente de Next.js dev) y
   * el origen local del CDN (http://localhost:8788).
   */
  dev?: boolean;
}

const SUPABASE_ORIGIN = 'https://obwzzmbvkrcscqwptlqo.supabase.co';

// Google (GoogleScripts de @ciszu/ui, en las 4 webs): GTM y gtag.js se sirven
// desde googletagmanager.com; adsbygoogle.js de AdSense desde pagead2.
const GOOGLE_TAG_MANAGER_ORIGIN = 'https://www.googletagmanager.com';
const GOOGLE_DOUBLECLICK_ORIGIN = 'https://googleads.g.doubleclick.net';
// Google Ads conversion tracking (viewthroughconversion): el script de
// conversión se sirve desde googleads.g.doubleclick.net (script-src) y el
// beacon de recolección "ccm/s/collect" desde ad.doubleclick.net (connect-src).
// Sin ellos, el CSP bloquea la medición de compras (avisos en Tag Assistant).
const GOOGLE_AD_DOUBLECLICK_ORIGIN = 'https://ad.doubleclick.net';
const GOOGLE_AD_SERVICES_ORIGIN = 'https://www.googleadservices.com';
// Requeridos por la guia oficial de GTM+CSP:
const GOOGLE_TAGMANAGER_UI_ORIGIN = 'https://tagmanager.google.com';
const GOOGLE_FONTS_ORIGIN = 'https://fonts.googleapis.com';
const GOOGLE_FONTS_STATIC_ORIGIN = 'https://fonts.gstatic.com';
const GOOGLE_G_DOUBLECLICK_WILDCARD = 'https://*.g.doubleclick.net';
const GOOGLE_COM_WILDCARD = 'https://*.google.com';
const GOOGLE_SSL_STATIC_ORIGIN = 'https://ssl.gstatic.com';
const GOOGLE_AD_EXTRA_ORIGIN = 'https://ade.googlesyndication.com';
const GOOGLE_AD_EXTRA_ORIGIN_2 = 'https://adservice.google.com';
const GOOGLE_ADSENSE_ORIGIN = 'https://pagead2.googlesyndication.com';
// Orígenes adicionales que sirven los anuncios de AdSense (auto ads):
//   ep1/ep2.adtrafficquality.google  → verificación de tráfico de anuncios
//   tpc.googlesyndication.com        → iframes/creatividades
//   partner.googleadservices.com     → SDK de socios
//   www.gstatic.com                  → recursos estáticos de Google
// Sin ellos, las impresiones fallan con errores de CSP (400/500 en consola).
const GOOGLE_ADTRAFFIC_ORIGIN = 'https://ep1.adtrafficquality.google';
const GOOGLE_ADTRAFFIC_ORIGIN_2 = 'https://ep2.adtrafficquality.google';
const GOOGLE_AD_CREATIVE_ORIGIN = 'https://tpc.googlesyndication.com';
const GOOGLE_AD_PARTNER_ORIGIN = 'https://partner.googleadservices.com';
const GOOGLE_STATIC_ORIGIN = 'https://www.gstatic.com';
const GOOGLE_ADSENSE_WILDCARD = 'https://*.googlesyndication.com';
// GA4 (gtag.js) envía la colecta de eventos a stats.g.doubleclick.net además de
// www.google-analytics.com. Sin este origen en connect-src/img-src la petición
// se bloquea y GA4 pierde mediciones (error de CSP en consola, no visible en
// las otras rutas porque sólo se dispara al enviar el beacon).
const GOOGLE_ANALYTICS_STATS_ORIGIN = 'https://stats.g.doubleclick.net';

// API central de impresiones ADS: Ads.tsx de @ciszu/ui registra cada impresión
// en el host activo de Ciszunetwork desde CUALQUIERA de las 4 webs (fetch
// cross-site). Se permiten todos los orígenes del sitio (Worker, fachadas,
// Vercel y dominio propio) para que el routing dinámico no quede bloqueado.
const ADS_API_ORIGINS = getSiteAllowedOrigins('ciszunetwork');

// CDN local del ecosistema (scripts/serve-cdn.js) solo en desarrollo.
const LOCAL_CDN_ORIGINS = ['http://localhost:8788', 'http://127.0.0.1:8788'];

/**
 * Caché por configuración: el CSP de cada web es estático durante todo el
 * ciclo de vida de la instancia (edge isolate o proceso Node). La clave es un
 * JSON estable de las opciones + el modo dev resuelto, así que en el
 * middleware basta con llamar a `buildCsp(opts)` una vez a nivel de módulo.
 */
const cspCache = new Map<string, string>();
/** Cota de seguridad: si un consumidor genera claves efímeras, no crecer sin límite. */
const CSP_CACHE_MAX = 64;

function cspCacheKey(opts: CspOptions, dev: boolean): string {
  // El orden de cada array se conserva (la política resultante depende de él).
  return JSON.stringify([
    dev,
    opts.scriptSrc,
    opts.imgSrc,
    opts.connectSrc,
    opts.fontSrc,
    opts.styleSrc,
    opts.frameSrc,
    opts.workerSrc,
  ]);
}

export function buildCsp(opts: CspOptions = {}): string {
  const dev = opts.dev ?? process.env.NODE_ENV !== 'production';
  const key = cspCacheKey(opts, dev);
  const cached = cspCache.get(key);
  if (cached !== undefined) return cached;

  const csp = buildCspUncached(opts, dev);
  if (cspCache.size >= CSP_CACHE_MAX) cspCache.clear();
  cspCache.set(key, csp);
  return csp;
}

function buildCspUncached(opts: CspOptions, dev: boolean): string {
  const local = dev ? LOCAL_CDN_ORIGINS : [];
  // Lista compartida de script-src. Se emite TAMBIÉN como `script-src-elem`
  // porque la auditoría de seguridad de GTM / Google Ads exige la directiva
  // literal (no le vale el fallback del navegador a script-src) para los
  // recursos de etiqueta (googleads.g.doubleclick.net, googletagmanager...).
  // Al definir script-src-elem, script-src deja de aplicar a <script> por
  // elemento: por eso se espeja la lista completa.
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(dev ? ["'unsafe-eval'"] : []),
    'https://challenges.cloudflare.com',
    'https://static.cloudflareinsights.com',
    'https://us.i.posthog.com',
    'https://us-assets.i.posthog.com',
    'https://va.vercel-scripts.com',
    'https://www.google.com',
    GOOGLE_STATIC_ORIGIN,
    GOOGLE_TAG_MANAGER_ORIGIN,
    GOOGLE_TAGMANAGER_UI_ORIGIN,
    GOOGLE_DOUBLECLICK_ORIGIN,
    GOOGLE_AD_SERVICES_ORIGIN,
    GOOGLE_ADSENSE_ORIGIN,
    GOOGLE_ADTRAFFIC_ORIGIN,
    GOOGLE_ADTRAFFIC_ORIGIN_2,
    GOOGLE_AD_CREATIVE_ORIGIN,
    GOOGLE_AD_PARTNER_ORIGIN,
    ...(opts.scriptSrc ?? []),
  ];
  const directives: Array<[string, string[]]> = [
    // default-src 'self': todo lo no listado cae a self.
    ['default-src', ["'self'"]],
    // 'unsafe-inline' en script: Next.js App Router inyecta bootstrap inline
    // (self.__next_f.push) sin nonce; los dominios externos siguen acotados.
    // 'unsafe-eval' SOLO en desarrollo: el cliente de Next.js dev lo exige.
    ['script-src', scriptSrc],
    ['script-src-elem', scriptSrc],
    // Estilos inline de la v3 PDWA y utilidades CSS en línea del ecosistema.
    // styleSrc extra: hoja de estilos remota del editor Puck (inter.css de rsms.me).
    ['style-src', ["'self'", "'unsafe-inline'", GOOGLE_TAGMANAGER_UI_ORIGIN, GOOGLE_FONTS_ORIGIN, ...(opts.styleSrc ?? [])]],
    // img-src: AdSense también carga el píxel de verificación de tráfico
    // (ep1/ep2.adtrafficquality.google/pagead/sodar...) como IMAGEN; sin esos
    // orígenes el navegador lo bloquea y ensucia la consola con errores CSP.
    // Además el Google tag envía el píxel "td" (vinculación con Ads/remarketing)
    // desde www.googletagmanager.com: sin él, la auditoría de seguridad de GTM
    // avisa "recursos de etiquetas bloqueados" (img-src).
    ['img-src', ["'self'", 'data:', 'blob:', SUPABASE_ORIGIN, GOOGLE_ADSENSE_ORIGIN, GOOGLE_ADSENSE_WILDCARD, GOOGLE_DOUBLECLICK_ORIGIN, GOOGLE_AD_DOUBLECLICK_ORIGIN, GOOGLE_ADTRAFFIC_ORIGIN, GOOGLE_ADTRAFFIC_ORIGIN_2, GOOGLE_AD_CREATIVE_ORIGIN, GOOGLE_STATIC_ORIGIN, GOOGLE_TAG_MANAGER_ORIGIN, 'https://www.google-analytics.com', 'https://analytics.google.com', GOOGLE_ANALYTICS_STATS_ORIGIN, GOOGLE_G_DOUBLECLICK_WILDCARD, GOOGLE_COM_WILDCARD, GOOGLE_SSL_STATIC_ORIGIN, GOOGLE_AD_SERVICES_ORIGIN, GOOGLE_AD_EXTRA_ORIGIN, GOOGLE_AD_EXTRA_ORIGIN_2, ...local, ...(opts.imgSrc ?? [])]],
    ['media-src', ["'self'", SUPABASE_ORIGIN, ...local]],
    ['font-src', ["'self'", 'data:', GOOGLE_FONTS_STATIC_ORIGIN, ...local, ...(opts.fontSrc ?? [])]],
    // connect-src: API de impresiones ADS + GTM; GA4 (gtag) envía la colecta de
    // eventos por beacon a www.google-analytics.com, *.google-analytics.com
    // (region1/2) y analytics.google.com. El noscript de GTM abre un iframe de
    // ns.html en googletagmanager.com (frame-src más abajo).
    ['connect-src', ["'self'", SUPABASE_ORIGIN, 'https://us.i.posthog.com', 'https://us-assets.i.posthog.com', 'https://static.cloudflareinsights.com', 'https://cloudflareinsights.com', 'https://challenges.cloudflare.com', 'https://va.vercel-scripts.com', 'https://www.google.com', 'https://*.ingest.us.sentry.io', GOOGLE_TAG_MANAGER_ORIGIN, GOOGLE_ADSENSE_ORIGIN, GOOGLE_ADSENSE_WILDCARD, ...ADS_API_ORIGINS, 'https://www.google-analytics.com', 'https://*.google-analytics.com', 'https://analytics.google.com', GOOGLE_DOUBLECLICK_ORIGIN, GOOGLE_AD_DOUBLECLICK_ORIGIN, GOOGLE_AD_SERVICES_ORIGIN, GOOGLE_ADTRAFFIC_ORIGIN, GOOGLE_ADTRAFFIC_ORIGIN_2, GOOGLE_ANALYTICS_STATS_ORIGIN, GOOGLE_G_DOUBLECLICK_WILDCARD, GOOGLE_COM_WILDCARD, ...local, ...(opts.connectSrc ?? [])]],
    // frame-src: AdSense abre iframes de verificación de tráfico en
    // ep1/ep2.adtrafficquality.google (antes solo estaban en script/connect-src,
    // así que el marco se bloqueaba con "Framing ... violates frame-src").
    // Incluye `local` (solo dev): las previsualizaciones de PDF (p.ej. los CV
    // del portfolio) se sirven desde el CDN local (localhost:8788) durante el
    // desarrollo; sin este origen el iframe quedaba bloqueado y no se veía.
    ['frame-src', ["'self'", 'https://challenges.cloudflare.com', GOOGLE_TAG_MANAGER_ORIGIN, GOOGLE_DOUBLECLICK_ORIGIN, GOOGLE_ADSENSE_ORIGIN, GOOGLE_AD_CREATIVE_ORIGIN, GOOGLE_ADTRAFFIC_ORIGIN, GOOGLE_ADTRAFFIC_ORIGIN_2, 'https://www.google.com', 'https://recaptcha.google.com', ...local, ...(opts.frameSrc ?? [])]],
    // worker-src explícito: PostHog recording crea workers desde blob: URLs;
    // sin esta directiva cae a script-src y se bloquea (paridad en las 4 webs).
    ['worker-src', ["'self'", 'blob:', ...(opts.workerSrc ?? [])]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    // El puente OAuth del launcher entrega la sesión al listener local por
    // POST (evita ponerla en la URL). form-action debe permitir loopback.
    ['form-action', ["'self'", 'http://127.0.0.1:*', 'http://localhost:*']],
  ];

  return directives.map(([name, srcs]) => `${name} ${srcs.join(' ')}`).join('; ');
}
