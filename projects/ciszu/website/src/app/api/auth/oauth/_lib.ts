import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { createAuthTicket } from '@ciszunetwork/utils/auth-tickets';
import { isAllowedSiteOrigin } from '@ciszunetwork/utils/site-routing';
import { adminClient } from '../2fa/_lib';

/** Núcleo compartido del OAuth propio (Google y GitHub) del ecosistema. */

/** Origen fijo del proxy OAuth (Worker siempre disponible y registrado en Google/GitHub). */
export const OAUTH_CALLBACK_ORIGIN = (
  process.env.OAUTH_CALLBACK_ORIGIN || 'https://ciszunetwork.ciszuko-antony.workers.dev'
).replace(/\/+$/, '');

export function isAllowedOAuthOrigin(origin: unknown): origin is string {
  return typeof origin === 'string' && isAllowedSiteOrigin(origin);
}

export const OAUTH_SITE_SCHEMA: Record<string, string> = {
  ciszunetwork: 'ciszunetwork',
  muzicmania: 'muzicmania',
  ciszubot: 'ciszubot',
  ciszukoantony: 'ciszukoantony',
};

export const OAUTH_CALLBACKS = {
  google: `${OAUTH_CALLBACK_ORIGIN}/api/auth/oauth/google/callback`,
  github: `${OAUTH_CALLBACK_ORIGIN}/api/auth/oauth/github/callback`,
};

export function oauthSecret(): string {
  return (
    process.env.OAUTH_PROXY_SECRET ||
    process.env.STAFF_ELEVATION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'ciszu-oauth-fallback'
  );
}

export interface OAuthState {
  origin: string;
  site: string;
  provider: string;
  exp: number;
  nonce: string;
}

export function signState(input: { origin: string; site: string; provider: string }): string {
  const payload = Buffer.from(
    JSON.stringify({ ...input, exp: Date.now() + 10 * 60_000, nonce: randomUUID() }),
  ).toString('base64url');
  const signature = createHmac('sha256', oauthSecret()).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

export function parseState(raw: string): OAuthState | null {
  const [payload, signature] = raw.split('.');
  if (!payload || !signature) return null;
  const expected = createHmac('sha256', oauthSecret()).update(payload).digest('base64url');
  const given = Buffer.from(signature);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as OAuthState;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    if (!isAllowedOAuthOrigin(parsed.origin)) return null;
    if (!OAUTH_SITE_SCHEMA[parsed.site]) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function oauthFail(origin: string | null, reason: string) {
  const target = isAllowedOAuthOrigin(origin) ? origin : OAUTH_CALLBACK_ORIGIN;
  return Response.redirect(`${target}/login?oauth_error=${encodeURIComponent(reason)}`, 302);
}

export interface RegisteredProfile {
  id: string;
  email?: string | null;
  avatar_url?: string | null;
  display_name?: string | null;
  country?: string | null;
  phone?: string | null;
}

/**
 * Regla del ecosistema: el OAuth NO crea cuentas. Solo entra si el correo ya
 * está registrado (profile creado en el registro normal de cualquiera de las
 * webs). Devuelve el perfil existente de la web de origen.
 */
export async function findRegisteredProfile(
  site: string,
  email: string,
): Promise<RegisteredProfile | null> {
  const admin = adminClient() as any;
  const schema = OAUTH_SITE_SCHEMA[site] ?? 'ciszunetwork';
  const { data } = await admin
    .schema(schema)
    .from('profiles')
    .select('id, email, avatar_url, display_name, country, phone')
    .ilike('email', email)
    .maybeSingle();
  return (data as RegisteredProfile | null) ?? null;
}

/** Vincula el proveedor al usuario en su web y en el resto (sin sobrescribir). */
export async function linkOAuthIdentity(input: {
  userId: string;
  email: string;
  provider: 'google' | 'github';
  originSite: string;
}): Promise<void> {
  try {
    const admin = adminClient() as any;
    const now = new Date().toISOString();
    await admin
      .schema('internal')
      .from('account_identifiers')
      .upsert(
        {
          user_id: input.userId,
          site: input.originSite,
          kind: input.provider,
          value: input.email,
          value_normalized: input.email,
          verified_at: now,
        },
        { onConflict: 'site,kind,value_normalized' },
      );
    for (const site of Object.keys(OAUTH_SITE_SCHEMA)) {
      await admin
        .schema('internal')
        .from('account_links')
        .upsert(
          {
            auth_user_id: input.userId,
            site,
            site_user_id: input.userId,
            verified_at: now,
            verified_by: `oauth:${input.provider}`,
          },
          { onConflict: 'auth_user_id,site' },
        )
        .catch(() => undefined);
    }
  } catch {
    // El vínculo nunca bloquea el acceso.
  }
}

/**
 * Rellena SOLO campos vacíos del perfil con lo que aporte el OAuth. Lo que el
 * usuario ya configuró no se toca (regla: sumar, nunca reemplazar).
 */
export async function fillEmptyProfileFields(
  site: string,
  userId: string,
  data: { avatar_url?: string | null; display_name?: string | null; phone?: string | null },
): Promise<void> {
  try {
    const admin = adminClient() as any;
    const schema = OAUTH_SITE_SCHEMA[site] ?? 'ciszunetwork';
    const { data: row } = await admin
      .schema(schema)
      .from('profiles')
      .select('avatar_url, display_name, phone')
      .eq('id', userId)
      .maybeSingle();
    if (!row) return;
    const patch: Record<string, string> = {};
    const empty = (value: unknown) => value === null || value === undefined || String(value).trim() === '';
    if (empty(row.avatar_url) && data.avatar_url) patch.avatar_url = data.avatar_url;
    if (empty(row.display_name) && data.display_name) patch.display_name = data.display_name;
    if (empty(row.phone) && data.phone) patch.phone = data.phone;
    if (Object.keys(patch).length > 0) {
      await admin.schema(schema).from('profiles').update(patch).eq('id', userId);
    }
  } catch {
    // Completar campos es best-effort.
  }
}

/**
 * Emite un ticket (no una sesión) para el usuario que vuelve del proveedor.
 * El ticket exige captcha obligatorio y MFA/staff antes de canjearse, así que
 * el OAuth tampoco crea sesión antes de completar la seguridad.
 */
export async function createOAuthTicket(input: {
  userId: string;
  site: string;
  email: string;
  provider: 'google' | 'github';
}): Promise<string | null> {
  return createAuthTicket({
    userId: input.userId,
    site: input.site,
    email: input.email,
    provider: input.provider,
    requiresCaptcha: true,
  });
}

export function oauthSuccessRedirect(origin: string, provider: string, ticket: string) {
  return Response.redirect(
    `${origin}/login?oauth_ticket=${encodeURIComponent(ticket)}&oauth_provider=${provider}`,
    302,
  );
}
