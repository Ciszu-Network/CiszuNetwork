import { Buffer } from 'node:buffer';
import { createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { createAuthTicket } from '@ciszunetwork/utils/auth-tickets';
import { ensureAccountLinks } from '@ciszunetwork/utils/account-links';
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
  username?: string | null;
  avatar_url?: string | null;
  display_name?: string | null;
  country?: string | null;
  phone?: string | null;
}

/** Columnas reales de `profiles` por schema: solo MuzicMania tiene `phone`. */
const PROFILE_HAS_PHONE = new Set(['muzicmania']);
const OAUTH_PROFILE_ORDER = ['ciszunetwork', 'muzicmania', 'ciszubot', 'ciszukoantony'];
const UUID_FALLBACK = 'user_';

function profileSelect(schema: string): string {
  return [
    'id',
    'email',
    'username',
    'avatar_url',
    'display_name',
    'country',
    ...(PROFILE_HAS_PHONE.has(schema) ? ['phone'] : []),
  ].join(', ');
}

async function profileByEmail(schema: string, email: string): Promise<RegisteredProfile | null> {
  const admin = adminClient() as any;
  const { data, error } = await admin
    .schema(schema)
    .from('profiles')
    .select(profileSelect(schema))
    .ilike('email', email)
    .maybeSingle();
  if (error) return null;
  return (data as RegisteredProfile | null) ?? null;
}

function fallbackUsername(profile: RegisteredProfile, email: string): string {
  const raw = String(profile.username || email.split('@')[0] || 'user')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 24);
  return raw.length >= 3 ? raw : `${UUID_FALLBACK}${profile.id.slice(0, 8)}`;
}

/**
 * Asegura que la cuenta global CISZU ID tenga perfil en la web donde inicia
 * sesión. Si el perfil solo existe en otro schema (cuenta creada antes del
 * trigger global o en una migración parcial), se crea el perfil mínimo aquí.
 */
async function ensureSiteProfile(
  targetSchema: string,
  source: RegisteredProfile,
  email: string,
): Promise<RegisteredProfile | null> {
  const admin = adminClient() as any;
  const username = fallbackUsername(source, email);
  const row: Record<string, unknown> = {
    id: source.id,
    username,
    display_name: source.display_name || source.username || email.split('@')[0] || username,
    email: source.email || email,
    avatar_url: source.avatar_url ?? null,
    country: source.country ?? null,
  };
  if (PROFILE_HAS_PHONE.has(targetSchema) && source.phone) row.phone = source.phone;

  const first = await admin.schema(targetSchema).from('profiles').insert(row);
  if (!first.error) return { ...source, ...row } as RegisteredProfile;

  // Colisión de username en la web de destino: sufijo estable por user id.
  const retryRow = { ...row, username: `${username.slice(0, 20)}_${source.id.slice(0, 6)}` };
  const retry = await admin.schema(targetSchema).from('profiles').insert(retryRow);
  if (!retry.error) return { ...source, ...retryRow } as RegisteredProfile;
  return null;
}

/**
 * Busca la cuenta global CISZU ID por correo. Primero en la web de origen y,
 * si falta el perfil local, recurre a los demás schemas y lo asegura en la web
 * de origen.
 */
export async function findRegisteredProfile(
  site: string,
  email: string,
): Promise<RegisteredProfile | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const origin = OAUTH_SITE_SCHEMA[site] ?? 'ciszunetwork';
  const order = [origin, ...OAUTH_PROFILE_ORDER].filter(
    (schema, index, list) => list.indexOf(schema) === index,
  );
  for (const schema of order) {
    const found = await profileByEmail(schema, normalized);
    if (!found) continue;
    if (schema === origin) return found;
    const ensured = await ensureSiteProfile(origin, found, normalized);
    return ensured ?? found;
  }
  return null;
}

async function usernameTaken(admin: any, username: string): Promise<boolean> {
  for (const schema of OAUTH_PROFILE_ORDER) {
    const { data, error } = await admin
      .schema(schema)
      .from('profiles')
      .select('id')
      .ilike('username', username)
      .limit(1);
    if (!error && Array.isArray(data) && data.length > 0) return true;
  }
  return false;
}

async function uniqueOAuthUsername(admin: any, email: string): Promise<string> {
  const local = email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20);
  const stem = local.length >= 3 ? local : `user_${(local || 'ciszu').slice(0, 12)}`;
  let candidate = stem;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (!(await usernameTaken(admin, candidate))) return candidate;
    candidate = `${stem.slice(0, 16)}_${randomBytes(4).toString('hex').slice(0, 6)}`;
  }
  return `${stem.slice(0, 14)}_${Date.now().toString(36).slice(-5)}`;
}

async function profileById(schema: string, id: string): Promise<RegisteredProfile | null> {
  const admin = adminClient() as any;
  const { data, error } = await admin
    .schema(schema)
    .from('profiles')
    .select(profileSelect(schema))
    .eq('id', id)
    .maybeSingle();
  if (error) return null;
  return (data as RegisteredProfile | null) ?? null;
}

/**
 * Resuelve la cuenta OAuth: si el correo ya existe entra en la cuenta global;
 * si no existe, crea la cuenta CISZU ID (auth user confirmado + perfiles por
 * trigger) en cualquier web. El alta sigue el mismo orden de seguridad que el
 * login (ticket + captcha + MFA/staff antes de emitir sesión).
 */
export async function ensureOAuthAccount(input: {
  site: string;
  email: string;
  provider: 'google' | 'github';
  displayName?: string | null;
  avatarUrl?: string | null;
}): Promise<{ profile: RegisteredProfile; created: boolean } | null> {
  const normalized = input.email.trim().toLowerCase();
  if (!normalized.includes('@')) return null;
  const existing = await findRegisteredProfile(input.site, normalized);
  if (existing) return { profile: existing, created: false };

  const admin = adminClient() as any;
  const username = await uniqueOAuthUsername(admin, normalized);
  const displayName =
    String(input.displayName || '').trim().slice(0, 30) ||
    username ||
    normalized.split('@')[0];
  const avatarUrl = input.avatarUrl ? String(input.avatarUrl).trim() : null;
  const { data, error } = await admin.auth.admin.createUser({
    email: normalized,
    email_confirm: true,
    user_metadata: {
      username,
      display_name: displayName,
      ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
    },
    app_metadata: { provider: input.provider, providers: [input.provider] },
  });
  if (error || !data?.user?.id) {
    // Carrera con otro inicio de sesión/registro simultáneo: reutilizar si ya existe.
    const raced = await findRegisteredProfile(input.site, normalized);
    if (raced) return { profile: raced, created: false };
    return null;
  }

  const userId = String(data.user.id);
  const target = OAUTH_SITE_SCHEMA[input.site] ?? 'ciszunetwork';
  let profile = (await profileById(target, userId)) ?? (await findRegisteredProfile(input.site, normalized));
  if (!profile) {
    profile = await ensureSiteProfile(
      target,
      {
        id: userId,
        email: normalized,
        username,
        display_name: displayName,
        avatar_url: avatarUrl,
      },
      normalized,
    );
  }
  if (!profile) return null;
  await ensureAccountLinks(admin, { site: input.site, userId, email: normalized });
  return { profile, created: true };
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
    const hasPhone = PROFILE_HAS_PHONE.has(schema);
    const { data: row, error } = await admin
      .schema(schema)
      .from('profiles')
      .select(`avatar_url, display_name${hasPhone ? ', phone' : ''}`)
      .eq('id', userId)
      .maybeSingle();
    if (error || !row) return;
    const patch: Record<string, string> = {};
    const empty = (value: unknown) => value === null || value === undefined || String(value).trim() === '';
    if (empty(row.avatar_url) && data.avatar_url) patch.avatar_url = data.avatar_url;
    if (empty(row.display_name) && data.display_name) patch.display_name = data.display_name;
    if (hasPhone && empty(row.phone) && data.phone) patch.phone = data.phone;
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
