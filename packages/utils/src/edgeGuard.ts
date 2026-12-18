/**
 * Guardia temprana para middleware (edge-safe, sin dependencias).
 *
 * Devuelve una respuesta mínima para:
 * - crawlers SEO/IA agresivos que ignoran robots.txt (ahorra invocaciones y CPU);
 * - escaneos típicos de exploits (.env, .git, wp-admin, phpMyAdmin, etc.);
 * - rutas con path traversal o bytes nulos.
 *
 * Se ejecuta antes del kill switch, IAST y Next.js para que estas peticiones no
 * lleguen a renderizar páginas ni a invocar route handlers.
 */
const BLOCKED_BOT_UA =
  /(ahrefsbot|semrushbot|mj12bot|dotbot|bytespider|petalbot|ccbot|amazonbot|applebot-extended|meta-externalagent|claudebot|cohere-ai|imagesiftbot|dataforseobot|barkrowler|blexbot|seznambot|serpstatbot|linkpadbot|megaindex|exabot|sogou)/i;

const SCANNER_PATH =
  /(?:^|\/)(?:\.env(?:\.|$)|\.git(?:\/|$)|\.aws(?:\/|$)|\.ssh(?:\/|$)|\.htaccess|wp-admin|wp-login|wp-content|wp-includes|xmlrpc\.php|phpmyadmin|phpinfo|admin\.php|config\.json|docker-compose|web\.config|vendor\/|cgi-bin\/|actuator|server-status|\.DS_Store)|\/[^?#]*\.(?:php|asp|aspx|jsp|cgi|sql|bak|old|swp)(?:$|\?)|\/\.\.(?:\/|$)|\/%2e%2e|%00/i;

// Endpoints que siempre exigen Bearer de sesión (cliente Supabase). Un bot o
// visitante anónimo que los golpee no debe invocar la función ni consultar DB.
const AUTH_REQUIRED_API =
  /^\/api\/(?:debug\/(?:status|whitelist)|notifications(?:\/|$)|economy(?:\/|$)|social(?:\/|$)|groups(?:\/|$)|chat(?:\/|$)|profile\/(?:avatar|banner|settings)(?:\/|$)|account\/(?:presence|devices|emails|identities|ip)(?:\/|$))/;

// Endpoints de depuración que no existen en producción.
const DEV_DEBUG_API = /^\/api\/(?:ads|advisor|changelogs|disclaimers)\/debug(?:\/|$)/;

export function edgeGuard(request: Request, pathname: string): Response | null {
  const path = pathname || '/';
  if (SCANNER_PATH.test(path) || path.includes('..') || path.includes('\0')) {
    return new Response(null, {
      status: 404,
      headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' },
    });
  }

  if (process.env.NODE_ENV === 'production' && DEV_DEBUG_API.test(path)) {
    return new Response(JSON.stringify({ error: 'not_found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  if (AUTH_REQUIRED_API.test(path) && !request.headers.get('authorization')) {
    return new Response(JSON.stringify({ error: 'unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const ua = request.headers.get('user-agent') || '';
  if (ua && BLOCKED_BOT_UA.test(ua)) {
    return new Response('Forbidden', {
      status: 403,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'public, s-maxage=3600',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  return null;
}
