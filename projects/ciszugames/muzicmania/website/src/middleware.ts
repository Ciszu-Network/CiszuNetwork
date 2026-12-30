import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { createIast } from '@ciszunetwork/utils/iast';
import { buildCsp } from '@ciszunetwork/utils/csp';
import { buildSiteStatusScreen, type SiteStatusKey } from '@ciszunetwork/utils/site-status';
import { edgeGuard } from '@ciszunetwork/utils/edge-guard';
import { buildHobbyBlockedResponse, createHobbyLoader, hobbyFeatureForPath, isHobbyFeatureBlocked } from '@ciszunetwork/utils/site-hobby';
import { createRoutingLoader, routingRedirectTarget } from '@ciszunetwork/utils/site-routing';
import { cookieEqualsToken } from '@/lib/edit-auth';

const iast = createIast('muzicmania');

// ── Kill switch (site_controls): mantenimiento total + paginas bloqueadas ──
// Si la web esta en mantenimiento, TODA pagina responde 503 con una pantalla
// propia; ademas se pueden bloquear rutas individuales (site_blocked_paths).
// Las banderas viven en Supabase (lectura publica) y se cachean 60s en el edge
// para no consultar en cada request. Las rutas /api/* quedan libres para no
// romper integraciones. Ante cualquier fallo: fail-open (la web sigue).
const SITE = 'muzicmania';
const getHobby = createHobbyLoader(SITE);
const getRouting = createRoutingLoader(SITE);

type SiteControl = {
  maintenance: boolean;
  title: string;
  message: string;
  reason: string;
  until: string | null;
};
type BlockedPath = {
  path: string;
  match: 'exact' | 'prefix';
  title: string;
  message: string;
  reason: string;
  until: string | null;
};
type Screens = { control: SiteControl | null; blocked: BlockedPath[] };
let screensCache: { at: number; value: Screens } | null = null;

async function getScreens(): Promise<Screens> {
  if (screensCache && Date.now() - screensCache.at < 300_000) return screensCache.value;
  const empty: Screens = { control: null, blocked: [] };
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return empty;
    const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Accept-Profile': 'public' };
    const [controlRes, blockedRes] = await Promise.all([
      fetch(`${url}/rest/v1/site_controls?website=eq.${SITE}&select=maintenance,title,message,reason,until`, {
        headers,
        cache: 'no-store',
      }),
      fetch(`${url}/rest/v1/site_blocked_paths?website=eq.${SITE}&select=path,match,title,message,reason,until`, {
        headers,
        cache: 'no-store',
      }),
    ]);
    const controlRows = (await controlRes.json().catch(() => [])) as Array<Record<string, unknown>>;
    const blockedRows = (await blockedRes.json().catch(() => [])) as Array<Record<string, unknown>>;
    const row = controlRes.ok && Array.isArray(controlRows) ? controlRows[0] : null;
    const control: SiteControl | null = row
      ? {
          maintenance: row.maintenance === true,
          title: typeof row.title === 'string' ? row.title : '',
          message: typeof row.message === 'string' ? row.message : '',
          reason: typeof row.reason === 'string' ? row.reason : '',
          until: typeof row.until === 'string' ? row.until : null,
        }
      : null;
    const blocked: BlockedPath[] =
      blockedRes.ok && Array.isArray(blockedRows)
        ? blockedRows
            .filter((r) => typeof r.path === 'string')
            .map((r) => ({
              path: r.path as string,
              match: r.match === 'prefix' ? 'prefix' : 'exact',
              title: typeof r.title === 'string' ? r.title : '',
              message: typeof r.message === 'string' ? r.message : '',
              reason: typeof r.reason === 'string' ? r.reason : '',
              until: typeof r.until === 'string' ? r.until : null,
            }))
        : [];
    const value: Screens = { control, blocked };
    screensCache = { at: Date.now(), value };
    return value;
  } catch {
    return empty;
  }
}

/** Normaliza una ruta para comparar (sin barra final; siempre con / inicial). */
function normPath(p: string): string {
  const t = (p || '/').replace(/\/+$/, '');
  return t.startsWith('/') ? t || '/' : '/' + t;
}

/** Primera ruta bloqueada vigente que coincide con el pathname (null si no). */
function matchBlocked(blocked: BlockedPath[], pathname: string): BlockedPath | null {
  const here = normPath(pathname);
  for (const b of blocked) {
    if (b.until && Date.parse(b.until) <= Date.now()) continue;
    const p = normPath(b.path);
    if (p === '/') continue;
    if (b.match === 'prefix' ? here === p || here.startsWith(p + '/') : here === p) return b;
  }
  return null;
}

function screenResponse(
  title: string,
  message: string,
  reason: string,
  until: string | null,
  fallback: string,
): Response {
  const html = buildSiteStatusScreen({
    site: SITE as SiteStatusKey,
    title,
    message,
    reason,
    until,
    fallback,
  });
  return new Response(html, {
    status: 503,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'retry-after': '300' },
  });
}

function maintenanceResponse(control: SiteControl): Response {
  return screenResponse(
    control.title || 'Sitio en mantenimiento',
    control.message,
    control.reason,
    control.until,
    'Estamos realizando una intervencion. Volvemos pronto.',
  );
}

function unavailableResponse(blocked: BlockedPath): Response {
  return screenResponse(
    blocked.title || 'Esta pagina no esta disponible',
    blocked.message,
    blocked.reason,
    blocked.until,
    'Esta pagina no esta disponible por ahora. Intenta mas tarde.',
  );
}

/**
 * CSP precomputada a nivel de módulo (una vez por instancia edge): la política
 * depende solo de NODE_ENV y de los orígenes de esta web, no del request.
 * `buildCsp` además memoiza por configuración (packages/utils/src/csp.ts), así
 * que ninguna ruta la reconstruye por request.
 */
const CSP = buildCsp({
  imgSrc: [
    // URLs https arbitrarias: el editor de niveles permite portadas/fondos/capas
    // por URL y las miniaturas de usuario pueden vivir en hosts externos.
    'https:',
    'https://cdn.discordapp.com',
    'https://www.google.com',
    'https://www.google.co.ve',
    'https://www.google-analytics.com',
    'https://analytics.google.com',
    'https://pagead2.googlesyndication.com',
    'https://nowpayments.io',
    'https://ko-fi.com',
    'https://storage.ko-fi.com',
    'https://www.trustpilot.com',
    'https://widget.trustpilot.com',
    'https://images.trustpilot.com',
  ],
  connectSrc: [
    'wss://obwzzmbvkrcscqwptlqo.supabase.co',
    'https://stats.g.doubleclick.net',
    'https://widget.trustpilot.com',
    'https://images.trustpilot.com',
    'https://storage.ko-fi.com',
  ],
  styleSrc: ['https://rsms.me', 'https://storage.ko-fi.com', 'https://ko-fi.com'],
  fontSrc: ['https://rsms.me'],
  scriptSrc: ['https://widget.trustpilot.com', 'https://www.trustpilot.com', 'https://storage.ko-fi.com'],
  frameSrc: [
    'https://nowpayments.io',
    'https://ko-fi.com',
    'https://www.trustpilot.com',
    'https://widget.trustpilot.com',
  ],
});

/** Cabeceras internas retiradas en Fase 4 (STATIC_MIGRATION_PLAN §2.4/§4.5):
 *  el layout raíz ya no lee `x-is-edit` ni `x-pathname` (eso hacía dinámica
 *  toda la web). El editor se resuelve en cliente (`usePathname()`) y la
 *  metadata por ruta vive en el `layout.tsx` de cada segmento. */

/**
 * Middleware de Next.js (MuzicMania Security Layer).
 * Capa de seguridad Edge: cabeceras HTTP seguras + IAST + editor Puck protegido.
 *
 * Protección del editor Puck (edit/* y api/puck/*): superficie de escritura de
 * contenido. Solo accesible LOCALMENTE con token; NUNCA expuesto en producción.
 * Sin cookie de sesión válida -> redirect a /edit/login (o 403 si no hay token).
 */
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Guardia temprana: bots agresivos y escaneos de exploits no invocan Next.js.
  const guarded = edgeGuard(request, pathname);
  if (guarded) return guarded;

  // ── Routing multi-PaaS: host de proveedor no activo -> 308 a la URL activa.
  //    ?__route_direct=1 (o cookie site_routing_direct=1, 30 min) permite
  //    probar directamente un host no activo sin redirección.
  const routingDirect = request.nextUrl.searchParams.get('__route_direct');
  const routingProxy = request.headers.get('x-ciszu-facade-proxy') === '1';
  const routingBypass = routingProxy || routingDirect === '1' || request.cookies.get('site_routing_direct')?.value === '1';
  if (!routingBypass && (request.method === 'GET' || request.method === 'HEAD') && !pathname.startsWith('/api/')) {
    const routing = await getRouting();
    const search = new URLSearchParams(request.nextUrl.searchParams);
    search.delete('__route_direct');
    const qs = search.toString();
    const target = routingRedirectTarget(routing, request.nextUrl.hostname, pathname, qs ? `?${qs}` : '');
    if (target) return NextResponse.redirect(target, 308);
  }

  // ── Kill switch: mantenimiento total o pagina bloqueada -> 503 con pantalla.
  //    (Las rutas /api/* se excluyen para no romper integraciones.)
  if (!pathname.startsWith('/api/')) {
    const screens = await getScreens();
    const control = screens.control;
    if (control?.maintenance && (!control.until || Date.parse(control.until) > Date.now())) {
      return maintenanceResponse(control);
    }
    const blocked = matchBlocked(screens.blocked, pathname);
    if (blocked) return unavailableResponse(blocked);
  }

  // ── Hobby block: funciones comerciales desactivadas por web (modo Hobby).
  const hobby = await getHobby();
  if (hobby.enabled) {
    const feature = hobbyFeatureForPath(pathname);
    if (feature && isHobbyFeatureBlocked(hobby, feature)) {
      return buildHobbyBlockedResponse(SITE, feature, pathname.startsWith('/api/') ? 'api' : 'page');
    }
  }

  // ── Protección del editor visual (Puck) ────────────────────────────────────
  const isEditPage = pathname === '/edit' || pathname.startsWith('/edit/');
  const isPuckApi = pathname.startsWith('/api/puck/');
  const isEditLogin = pathname === '/edit/login' || pathname === '/api/edit/login';

  const isEditArea = isEditPage || isPuckApi;

  if (isEditArea) {
    // Sin PUCK_EDIT_TOKEN (producción/Vercel o local sin configurar): el
    // editor NO existe. Todo el área edit/* y api/puck/* — INCLUIDO
    // /edit/login — responde 404 (nunca 403 ni login visible).
    if (!process.env.PUCK_EDIT_TOKEN) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { error: 'Not Found' },
          { status: 404, headers: { 'Cache-Control': 'no-store' } }
        );
      }
      return NextResponse.rewrite(new URL('/not-found', request.url));
    }

    // Con token (solo dev local): login y su API quedan libres para
    // autenticarse; el resto exige cookie de sesión válida.
    if (!isEditLogin) {
      const sessionCookie = request.cookies.get('edit_session')?.value;
      if (!sessionCookie || !(await cookieEqualsToken(sessionCookie))) {
        const loginUrl = new URL('/edit/login', request.url);
        loginUrl.searchParams.set('from', pathname);
        return NextResponse.redirect(loginUrl);
      }
    }
  }

  const response = NextResponse.next();
  if (routingDirect === '1') {
    response.cookies.set('site_routing_direct', '1', { path: '/', maxAge: 1800, sameSite: 'lax' });
  } else if (routingDirect === '0') {
    response.cookies.delete('site_routing_direct');
  }
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  response.headers.set('Content-Security-Policy', CSP);

  // ── Sensor IAST (runtime): detecta payloads maliciosos, solo observa ────────
  const params: Record<string, string> = {};
  request.nextUrl.searchParams.forEach((v, k) => {
    params[k] = v;
  });
  iast.observe(request.method, pathname, params);

  return response;
}

export const config = {
  // Matcher estrechado (Fase 2, STATIC_MIGRATION_PLAN §4.3):
  // - árboles estáticos de public/ (docs/, pwa/, shared/, music/, tech/) y assets
  //   por extensión: no necesitan headers de seguridad ni IAST (los sirve el CDN).
  // - api/ads/{push,clear,debug}: endpoints dev-only (en prod responden vacío).
  // - 149e9513-.../: proxy del challenge de Vercel BotID (rewrite de withBotId);
  //   sus cabeceras las gestiona next.config, no el middleware.
  // El resto (HTML/RSC y API reales) sí pasa por el middleware para conservar
  // cabeceras + IAST.
  matcher: [
    '/((?!_next|149e9513-01fa-4fb0-aad4-566afd725d1b/|static|favicon.ico|sitemap.xml|robots.txt|manifest.webmanifest|sw.js|ads.txt|docs/|pwa/|shared/|music/|tech/|images|icons|audio|logos|fonts|api/ads/(?:push|clear|debug)$|.*\\.(?:svg|png|jpe?g|gif|webp|avif|bmp|ico|woff2?|ttf|otf|eot|mp3|mp4|webm|mov|ogg|oga|opus|wav|flac|pdf|zip|docx?|xlsx?|pptx?|csv|txt|md|xml|json|map|html?)$).*)',
  ],
};
