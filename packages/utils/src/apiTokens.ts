/**
 * API tokens personales de CISZU ID (aislados por website).
 *
 * Formato: `czak<letra>-<serie aleatoria indescifrable>`
 *   czaka = Ciszuko Antony
 *   czakm = MuzicMania
 *   czakc = Ciszu Network
 *   czakb = CiszuBot
 *
 * En base de datos solo se guarda un hash SHA-256 determinista (los tokens son
 * secretos aleatorios de 48 bytes, no contraseñas) para no agotar la CPU del
 * Worker; los hashes PBKDF2 legacy se aceptan y se migran al primer uso. El
 * valor completo se devuelve una única vez al crearlo. Cada token pertenece a
 * un único website y solo puede usarse contra las rutas permitidas para sus scopes.
 */

import { createHash, randomInt } from 'node:crypto';
import { hashPbkdf2Deterministic } from './pbkdf2';

export type ApiTokenWebsite = 'ciszunetwork' | 'ciszukoantony' | 'ciszubot' | 'muzicmania';

export const API_TOKEN_ALL = 'all';

export const API_TOKEN_PREFIXES: Record<ApiTokenWebsite, string> = {
  ciszunetwork: 'czakc',
  ciszukoantony: 'czaka',
  ciszubot: 'czakb',
  muzicmania: 'czakm',
};

export const API_TOKEN_WEBSITES_BY_PREFIX: Record<string, ApiTokenWebsite> = {
  czakc: 'ciszunetwork',
  czaka: 'ciszukoantony',
  czakb: 'ciszubot',
  czakm: 'muzicmania',
};

export const API_TOKEN_SITE_CONFIG: Record<ApiTokenWebsite, { mfaSite: string; label: string }> = {
  ciszunetwork: { mfaSite: 'ciszu', label: 'Ciszu Network' },
  ciszukoantony: { mfaSite: 'ciszukoantony', label: 'Ciszuko Antony' },
  ciszubot: { mfaSite: 'ciszubot', label: 'CiszuBot' },
  muzicmania: { mfaSite: 'muzicmania', label: 'MuzicMania' },
};

/** Traduce el `site` interno usado por MFA/login al website de tokens. */
export function websiteForMfaSite(site: string): ApiTokenWebsite | null {
  const normalized = String(site || '').toLowerCase();
  if (normalized === 'ciszu' || normalized === 'ciszunetwork') return 'ciszunetwork';
  if (normalized === 'ciszukoantony' || normalized === 'antony') return 'ciszukoantony';
  if (normalized === 'ciszubot') return 'ciszubot';
  if (normalized === 'muzicmania') return 'muzicmania';
  return null;
}

export interface ApiScopeDefinition {
  id: string;
  label: string;
  description: string;
  group: string;
  /** Icono del registro curado (@ciszu/ui Icon) para mostrar el permiso en la UI. */
  icon: string;
}

const COMMON_SCOPES: ApiScopeDefinition[] = [
  { id: 'profile:read', label: 'Leer perfil', description: 'Leer preferencias y datos básicos de tu cuenta.', group: 'Cuenta', icon: 'person' },
  { id: 'profile:write', label: 'Editar perfil', description: 'Cambiar preferencias de tu cuenta y privacidad.', group: 'Cuenta', icon: 'edit' },
  { id: 'support:write', label: 'Soporte', description: 'Crear y responder tickets de soporte.', group: 'Soporte', icon: 'support' },
  { id: 'contact:write', label: 'Contacto', description: 'Enviar mensajes desde el formulario de contacto.', group: 'Soporte', icon: 'envelope' },
  { id: 'feedback:write', label: 'Feedback', description: 'Enviar feedback sobre páginas del sitio.', group: 'Soporte', icon: 'comment' },
];

const MUZIC_SCORES: ApiScopeDefinition[] = [
  { id: 'levels:read', label: 'Leer niveles', description: 'Leer el listado de niveles y tus borradores.', group: 'MuzicMania', icon: 'music' },
  { id: 'levels:write', label: 'Subir y editar niveles', description: 'Crear, editar, publicar y archivar niveles; subir audio y portadas.', group: 'MuzicMania', icon: 'image' },
  { id: 'albums:read', label: 'Leer álbumes', description: 'Consultar álbumes comunitarios y sus integrantes.', group: 'MuzicMania', icon: 'stack' },
  { id: 'albums:write', label: 'Crear y editar álbumes', description: 'Crear álbumes, cambiar su estado, invitar miembros y añadir niveles.', group: 'MuzicMania', icon: 'palette' },
  { id: 'likes:write', label: 'Dar like', description: 'Dar y quitar likes en canciones, niveles y changelog.', group: 'Comunidad', icon: 'heart' },
  { id: 'comments:write', label: 'Comentar', description: 'Comentar en el chat global y el blog de la comunidad.', group: 'Comunidad', icon: 'comment' },
  { id: 'messages:write', label: 'Mensajes', description: 'Enviar mensajes directos, de grupo y de sala.', group: 'Comunidad', icon: 'message' },
  { id: 'follows:write', label: 'Seguir usuarios', description: 'Seguir y dejar de seguir perfiles.', group: 'Comunidad', icon: 'people' },
  { id: 'friends:write', label: 'Amistades', description: 'Enviar, aceptar, rechazar y eliminar solicitudes de amistad.', group: 'Comunidad', icon: 'handshake' },
  { id: 'groups:manage', label: 'Grupos', description: 'Crear y gestionar grupos de chat.', group: 'Comunidad', icon: 'group' },
  { id: 'social:manage', label: 'Ajustes sociales', description: 'Bloqueos, silencios, alias y ajustes de chats sociales.', group: 'Comunidad', icon: 'settings' },
  { id: 'reports:write', label: 'Reportes', description: 'Enviar reportes y apelaciones a moderación.', group: 'Comunidad', icon: 'flag' },
];

const CISZUBOT_SCOPES: ApiScopeDefinition[] = [
  { id: 'dashboard:read', label: 'Leer dashboard', description: 'Consultar servidores, historial y estado del bot.', group: 'CiszuBot', icon: 'monitor' },
  { id: 'dashboard:write', label: 'Editar dashboard', description: 'Cambiar la configuración de tus servidores desde el dashboard.', group: 'CiszuBot', icon: 'settings' },
  { id: 'premium:read', label: 'Leer premium', description: 'Consultar el estado de tu suscripción Premium.', group: 'CiszuBot', icon: 'crown' },
];

export function apiScopeCatalog(website: ApiTokenWebsite): ApiScopeDefinition[] {
  const base = website === 'muzicmania'
    ? [...COMMON_SCOPES, ...MUZIC_SCORES]
    : website === 'ciszubot'
      ? [...COMMON_SCOPES, ...CISZUBOT_SCOPES]
      : [...COMMON_SCOPES];
  return [
    {
      id: API_TOKEN_ALL,
      label: 'Todo',
      description: 'Todas las acciones permitidas de esta web. Nunca incluye jugar, reclamar recompensas ni gestionar tu cuenta o seguridad.',
      group: 'General',
      icon: 'shield',
    },
    ...base,
  ];
}

export function isValidApiScope(website: ApiTokenWebsite, scope: string): boolean {
  return apiScopeCatalog(website).some((def) => def.id === scope);
}

export function normalizeApiScopes(website: ApiTokenWebsite, input: unknown): string[] | null {
  if (!Array.isArray(input)) return null;
  const values = input
    .filter((value): value is string => typeof value === 'string')
    .map((value) => value.trim())
    .filter(Boolean);
  if (values.includes(API_TOKEN_ALL)) return [API_TOKEN_ALL];
  const unique: string[] = [];
  for (const value of values) {
    if (!isValidApiScope(website, value) || value === API_TOKEN_ALL) return null;
    if (!unique.includes(value)) unique.push(value);
  }
  return unique.length ? unique : null;
}

export function tokenSatisfiesScope(scopes: string[], required: string | string[] | null | undefined): boolean {
  if (!required) return false;
  if (scopes.includes(API_TOKEN_ALL)) return true;
  if (Array.isArray(required)) return required.some((scope) => scopes.includes(scope));
  return scopes.includes(required);
}

export interface ParsedApiToken {
  website: ApiTokenWebsite;
  prefix: string;
  body: string;
}

export function parseApiToken(raw: string): ParsedApiToken | null {
  const token = String(raw || '').trim();
  const match = /^(czak[acmb])-([A-Za-z0-9]{24,160})$/.exec(token);
  if (!match) return null;
  const prefix = match[1];
  const website = API_TOKEN_WEBSITES_BY_PREFIX[prefix];
  if (!website) return null;
  return { website, prefix, body: match[2] };
}

/**
 * Hash rápido SHA-256 para tokens de 48 bytes (alta entropía). Evita el coste
 * CPU de PBKDF2 en Workers (límite de CPU ajustado) y permite búsqueda directa.
 */
export function hashApiToken(raw: string): string {
  const digest = createHash('sha256').update(String(raw)).digest('base64url');
  return `sha256$${digest}`;
}

/** Hash PBKDF2 legacy (versiones anteriores de tokens); solo lectura para migrar. */
export function hashApiTokenLegacy(raw: string): string {
  return hashPbkdf2Deterministic(String(raw), 'api-token');
}

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

export function generateApiToken(website: ApiTokenWebsite): { token: string; prefix: string; tokenPrefix: string; tokenHash: string } {
  const sitePrefix = API_TOKEN_PREFIXES[website];
  let body = '';
  for (let i = 0; i < 48; i += 1) body += ALPHABET[randomInt(0, ALPHABET.length)];
  const token = `${sitePrefix}-${body}`;
  return {
    token,
    prefix: sitePrefix,
    tokenPrefix: `${sitePrefix}-${body.slice(0, 8)}`,
    tokenHash: hashApiToken(token),
  };
}

/**
 * Scope requerido para una petición de API autenticada con token.
 * - `null`: la ruta no está permitida para tokens (cuenta/seguridad, jugar,
 *   reclamar, comprar, staff, etc.).
 * - string: scope obligatorio.
 * - string[]: al menos uno de esos scopes (la ruta puede afinar por acción).
 */
export function apiTokenScopeForRequest(
  website: ApiTokenWebsite,
  method: string,
  pathname: string,
  searchParams?: URLSearchParams,
): string | string[] | null {
  const verb = String(method || 'GET').toUpperCase();
  let path = String(pathname || '');
  while (path.endsWith('/')) path = path.slice(0, -1);
  if (!path) path = '/';

  if (path === '/api/account/api-tokens' || path.startsWith('/api/account/api-tokens/')) return null;

  if (path === '/api/auth/account/preferences' || path === '/api/auth/account/privacy') {
    return verb === 'GET' ? 'profile:read' : 'profile:write';
  }
  if (path === '/api/support/ticket' || path === '/api/support/tickets' || path.startsWith('/api/support/tickets/') || path === '/api/support/appeal') {
    return 'support:write';
  }
  if (path === '/api/contact') return 'contact:write';
  if (path === '/api/page-feedback') return 'feedback:write';

  if (website === 'muzicmania') return muzicmaniaScopeForRequest(verb, path, searchParams);
  if (website === 'ciszubot') {
    if (path.startsWith('/api/dashboard')) return verb === 'GET' ? 'dashboard:read' : 'dashboard:write';
    if (path === '/api/premium/account') return verb === 'GET' ? 'premium:read' : null;
  }
  if (website === 'ciszunetwork' || website === 'ciszukoantony') return null;
  return null;
}

function muzicmaniaScopeForRequest(verb: string, path: string, searchParams?: URLSearchParams): string | string[] | null {
  if (path.startsWith('/api/profile/settings')) return verb === 'GET' ? 'profile:read' : 'profile:write';
  if (path.startsWith('/api/profile/avatar') || path.startsWith('/api/profile/banner')) return 'profile:write';
  if (/^\/api\/levels\/[^/]+\/like$/.test(path)) return 'likes:write';
  if (path === '/api/levels' || path.startsWith('/api/levels/')) {
    return verb === 'GET' ? 'levels:read' : 'levels:write';
  }
  if (path === '/api/albums' || path.startsWith('/api/albums/')) {
    return verb === 'GET' ? 'albums:read' : 'albums:write';
  }
  if (path === '/api/community/upload') {
    const purpose = String(searchParams?.get('purpose') || 'level');
    if (purpose === 'album') return 'albums:write';
    if (purpose === 'level') return 'levels:write';
    return ['levels:write', 'albums:write'];
  }
  if (path === '/api/tracks/like' || path === '/api/changelogs/likes') return 'likes:write';
  if (path === '/api/social/action') return ['follows:write', 'friends:write', 'reports:write', 'social:manage'];
  if (path === '/api/chat') return ['messages:write', 'comments:write'];
  if (path === '/api/follow' || path.startsWith('/api/follow/')) return 'follows:write';
  if (path === '/api/friends' || path.startsWith('/api/friends/')) return 'friends:write';
  if (path === '/api/groups' || path.startsWith('/api/groups/')) return 'groups:manage';
  if (path.startsWith('/api/relations/block')) return 'social:manage';
  if (path === '/api/reports' || path.startsWith('/api/reports/')) return 'reports:write';
  return null;
}

/* ------------------------------------------------------------------ */
/* Persistencia REST con service_role (server-only)                    */
/* ------------------------------------------------------------------ */

function supabaseBase(): string {
  return (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
}

function serviceKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || '';
}

export function apiTokenRestReady(): boolean {
  return Boolean(supabaseBase() && serviceKey());
}

export function apiTokenRestHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const key = serviceKey();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'Accept-Profile': 'public',
    'Content-Profile': 'public',
    ...extra,
  };
}

export async function apiTokenRest(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${supabaseBase()}/rest/v1/${path}`, {
    ...init,
    headers: { ...apiTokenRestHeaders(), ...(init.headers || {}) },
    cache: 'no-store',
  });
}

export interface ApiTokenRow {
  id: string;
  user_id: string;
  website: ApiTokenWebsite;
  name: string;
  description: string;
  token_prefix: string;
  scopes: string[];
  expires_at: string | null;
  paused_at: string | null;
  revoked_at: string | null;
  last_used_at: string | null;
  last_used_ip: string | null;
  use_count: number;
  created_mfa_type: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiTokenAuth {
  tokenId: string;
  userId: string;
  website: ApiTokenWebsite;
  scopes: string[];
  name: string;
  prefix: string;
}

function ipFromRequest(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.headers.get('x-real-ip')?.trim()
    || 'unknown';
}

/** Valida un Bearer `czak...` contra la tabla, su website y su estado. */
export async function verifyApiGrant(
  rawToken: string,
  expectedWebsite: ApiTokenWebsite,
  request?: Request,
): Promise<ApiTokenAuth | null> {
  if (!apiTokenRestReady()) return null;
  const parsed = parseApiToken(rawToken);
  if (!parsed || parsed.website !== expectedWebsite) return null;
  const fastHash = hashApiToken(rawToken);
  try {
    const lookup = async (hash: string): Promise<ApiTokenRow | null> => {
      const res = await apiTokenRest(
        `api_tokens?token_hash=eq.${encodeURIComponent(hash)}&website=eq.${encodeURIComponent(expectedWebsite)}&select=id,user_id,website,name,token_prefix,scopes,expires_at,paused_at,revoked_at,use_count&limit=1`,
      );
      if (!res.ok) return null;
      const rows = (await res.json().catch(() => [])) as ApiTokenRow[];
      return rows[0] ?? null;
    };
    let row = await lookup(fastHash);
    if (!row) {
      // Tokens creados antes del cambio usaban PBKDF2; se migran al vuelo.
      const legacyHash = hashApiTokenLegacy(rawToken);
      row = await lookup(legacyHash);
      if (row) {
        void apiTokenRest(`api_tokens?id=eq.${encodeURIComponent(row.id)}`, {
          method: 'PATCH',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ token_hash: fastHash }),
        }).catch(() => undefined);
      }
    }
    if (!row) return null;
    if (row.revoked_at || row.paused_at) return null;
    if (row.expires_at && Date.parse(row.expires_at) <= Date.now()) return null;
    const now = new Date().toISOString();
    const nextCount = Number(row.use_count ?? 0) + 1;
    const patch = await apiTokenRest(`api_tokens?id=eq.${encodeURIComponent(row.id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        last_used_at: now,
        last_used_ip: request ? ipFromRequest(request) : null,
        use_count: nextCount,
      }),
    });
    void patch;
    return {
      tokenId: row.id,
      userId: row.user_id,
      website: row.website,
      scopes: Array.isArray(row.scopes) ? row.scopes : [],
      name: row.name,
      prefix: row.token_prefix,
    };
  } catch {
    return null;
  }
}

export interface ResolvedApiTokenRequest {
  auth: ApiTokenAuth;
  requiredScope: string | string[];
}

/**
 * Resuelve un token de API para una petición concreta: valida website,
 * estado, expiración y que la ruta esté permitida y cubierta por los scopes.
 */
export async function resolveApiGrantRequest(
  request: Request,
  rawToken: string,
  mfaOrWebsiteSite: string,
): Promise<ResolvedApiTokenRequest | null> {
  const website = websiteForMfaSite(mfaOrWebsiteSite);
  if (!website) return null;
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return null;
  }
  const requiredScope = apiTokenScopeForRequest(website, request.method || 'GET', url.pathname, url.searchParams);
  if (!requiredScope) return null;
  const auth = await verifyApiGrant(rawToken, website, request);
  if (!auth) return null;
  if (!tokenSatisfiesScope(auth.scopes, requiredScope)) return null;
  return { auth, requiredScope };
}
