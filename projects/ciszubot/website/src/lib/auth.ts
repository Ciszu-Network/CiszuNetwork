import 'server-only';
import { Buffer } from 'node:buffer';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { db, ciszubotSchema, eq } from '@ciszunetwork/db';
import { isAllowedSiteOrigin } from '@ciszunetwork/utils/site-routing';

export { db, ciszubotSchema };

export const DISCORD_CLIENT_ID = process.env.DISCORD_CLIENT_ID ?? '1395532235872141312';
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET ?? '';
const SESSION_SECRET = process.env.SESSION_SECRET ?? (process.env.NODE_ENV !== 'production' ? randomBytes(32).toString('hex') : '');
const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === 'production' ? 'https://bot.ciszu.run.place' : 'http://localhost:3002')
).replace(/\/+$/, '');

/**
 * Origen público real de la petición (fachada, Worker o local). La fachada
 * reenvía el host original en `x-forwarded-host`; solo se confía en ese host
 * si la petición llega con `x-ciszu-facade-proxy: 1` y el origen resultante
 * pertenece a la allowlist del ecosistema.
 */
export function publicOriginFromRequest(request: Request): string {
  try {
    const url = new URL(request.url);
    const proxy = request.headers.get('x-ciszu-facade-proxy') === '1';
    const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    const host = (proxy && forwardedHost) || request.headers.get('host') || forwardedHost || url.host;
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const local = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
    const proto = local ? 'http' : (forwardedProto === 'http' || forwardedProto === 'https' ? forwardedProto : 'https');
    const origin = new URL(`${proto}://${host}`).origin;
    return isAllowedSiteOrigin(origin) ? origin : SITE_URL;
  } catch {
    return SITE_URL;
  }
}

export function discordRedirectUri(request: Request): string {
  return `${publicOriginFromRequest(request)}/api/auth/discord/callback`;
}

// ─── Auth local de desarrollo (nunca en producción) ───
export const LOCAL_DEV_SESSION_ID = process.env.LOCAL_DEV_SESSION_ID ?? '';
export const LOCAL_DEV_AUTH = process.env.NODE_ENV !== 'production' && process.env.LOCAL_DEV_AUTH === 'true' && LOCAL_DEV_SESSION_ID.length > 0;
export const LOCAL_DEV_USER_ID = process.env.LOCAL_DEV_USER_ID ?? (LOCAL_DEV_SESSION_ID ? `dev-${LOCAL_DEV_SESSION_ID}` : 'local-dev-user');
export const LOCAL_DEV_USER_NAME = process.env.LOCAL_DEV_USER_NAME ?? 'Ciszuko Local';
export const LOCAL_DEV_GUILD_ID = process.env.LOCAL_DEV_GUILD_ID ?? '1215544133142450187';
export const LOCAL_DEV_GUILD_NAME = process.env.LOCAL_DEV_GUILD_NAME ?? 'Ciszugamens';

export const REDIRECT_URI = `${SITE_URL}/api/auth/discord/callback`;
export const OAUTH_AUTHORIZE_URL = 'https://discord.com/oauth2/authorize';
export const OAUTH_TOKEN_URL = 'https://discord.com/api/oauth2/token';
export const API_BASE = 'https://discord.com/api/v10';

const COOKIE_NAME = 'ciszubot_session';
const SESSION_MAX_AGE = 7 * 24 * 60 * 60; // 7 días
const SESSION_TTL_MS = SESSION_MAX_AGE * 1000;

// ─── Sesión (cookie firmada HMAC) ───

export interface SessionData {
  id: string;
  name: string | null;
  avatar: string | null;
  /** Expiración absoluta del token (epoch ms). */
  exp?: number;
}

function sign(payload: string): string {
  if (!SESSION_SECRET) throw new Error('SESSION_SECRET no configurado.');
  return createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
}

export function createSessionToken(userId: string, profile?: { name?: string | null; avatar?: string | null }): string {
  const data: SessionData = {
    id: userId,
    name: profile?.name ?? null,
    avatar: profile?.avatar ?? null,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string): SessionData | null {
  if (!SESSION_SECRET) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = sign(payload);
  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as SessionData;
    if (!parsed?.id) return null;
    if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp) || parsed.exp <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function setSession(userId: string, profile?: { name?: string | null; avatar?: string | null }): Promise<void> {
  const store = await cookies();
  store.set(COOKIE_NAME, createSessionToken(userId, profile), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_MAX_AGE,
    path: '/',
  });
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getSessionData(): Promise<SessionData | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getSessionUserId(): Promise<string | null> {
  const session = await getSessionData();
  return session?.id ?? null;
}

// ─── API de Discord ───

export interface DiscordUser {
  id: string;
  username: string;
  discriminator?: string;
  global_name?: string | null;
  avatar?: string | null;
  email?: string | null;
}

export interface DiscordGuild {
  id: string;
  name: string;
  icon?: string | null;
  owner: boolean;
  permissions: string;
}

export function oauthUrl(state: string, redirectUri: string = REDIRECT_URI): string {
  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'identify email guilds',
    state,
  });
  return `${OAUTH_AUTHORIZE_URL}?${params.toString()}`;
}

export async function exchangeCode(
  code: string,
  redirectUri: string = REDIRECT_URI,
): Promise<{ access_token: string; refresh_token: string; expires_in: number } | null> {
  try {
    const body = new URLSearchParams({
      client_id: DISCORD_CLIENT_ID,
      client_secret: DISCORD_CLIENT_SECRET,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
    });
    const res = await fetch(OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) {
      console.error('[auth] Discord token exchange failed', res.status, (await res.text()).slice(0, 300));
      return null;
    }
    const json = (await res.json()) as { access_token: string; refresh_token: string; expires_in: number };
    return json;
  } catch {
    return null;
  }
}

export async function refreshAccessToken(refreshToken: string): Promise<{ access_token: string; refresh_token: string; expires_in: number } | null> {
  try {
    const body = new URLSearchParams({
      client_id: DISCORD_CLIENT_ID,
      client_secret: DISCORD_CLIENT_SECRET,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });
    const res = await fetch(OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) return null;
    return (await res.json()) as { access_token: string; refresh_token: string; expires_in: number };
  } catch {
    return null;
  }
}

export async function fetchDiscordUser(accessToken: string): Promise<DiscordUser | null> {
  try {
    const res = await fetch(`${API_BASE}/users/@me`, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) {
      console.error('[auth] Discord user fetch failed', res.status);
      return null;
    }
    return (await res.json()) as DiscordUser;
  } catch {
    return null;
  }
}

/** Devuelve el access_token vigente del usuario (refresca si hace falta) */
export async function getValidUserToken(userId: string): Promise<string | null> {
  if (LOCAL_DEV_AUTH && userId === LOCAL_DEV_USER_ID) return null;
  const discordUsers = ciszubotSchema.discordUsers;
  const rows = await db
    .select({
      accessToken: discordUsers.accessToken,
      refreshToken: discordUsers.refreshToken,
      tokenExpires: discordUsers.tokenExpires,
    })
    .from(discordUsers)
    .where(eq(discordUsers.id, userId))
    .limit(1);

  const data = rows[0];
  if (!data?.accessToken) return null;

  const expires = data.tokenExpires ? new Date(data.tokenExpires).getTime() : 0;
  if (expires > Date.now() + 60_000) return data.accessToken;

  const refreshed = await refreshAccessToken(data.refreshToken ?? '');
  if (!refreshed) return null;
  await db
    .update(discordUsers)
    .set({
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token,
      tokenExpires: new Date(Date.now() + refreshed.expires_in * 1000),
      updatedAt: new Date(),
    })
    .where(eq(discordUsers.id, userId));
  return refreshed.access_token;
}

export async function getGuildsForUser(userId: string): Promise<DiscordGuild[]> {
  if (LOCAL_DEV_AUTH && userId === LOCAL_DEV_USER_ID) {
    return [{ id: LOCAL_DEV_GUILD_ID, name: LOCAL_DEV_GUILD_NAME, icon: null, owner: true, permissions: '8' }];
  }
  const { cacheStore } = await import('./cacheStore');
  return cacheStore.getOrSet(`discord:guilds:${userId}`, 60_000, async () => {
    const token = await getValidUserToken(userId);
    if (!token) return [];
    try {
      const res = await fetch(`${API_BASE}/users/@me/guilds`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      if (!res.ok) return [];
      return (await res.json()) as DiscordGuild[];
    } catch {
      return [];
    }
  });
}

// ADMINISTRATOR (8) | MANAGE_GUILD (32)
const GUILD_ADMIN = BigInt(8) | BigInt(32);

export function isGuildAdmin(guild: DiscordGuild): boolean {
  if (guild.owner) return true;
  try {
    const perms = BigInt(guild.permissions);
    return (perms & GUILD_ADMIN) !== BigInt(0);
  } catch {
    return false;
  }
}

export interface BotGuildInfo {
  id: string;
  name: string;
  icon?: string | null;
}

/**
 * Guilds donde está el bot, con su nombre (GET /users/@me/guilds con token de
 * bot — el endpoint correcto; /applications/@me/guilds NO existe y devolvía
 * 404, lo que marcaba todos los servidores como "se necesita invitar").
 *
 * Devuelve null si NO se pudo verificar (sin token, API caída, red): la UI
 * debe distinguir "no invitado" (false) de "desconocido" (null) y nunca marcar
 * como no-invitado por un fallo de red.
 */
export async function getBotGuilds(): Promise<BotGuildInfo[] | null> {
  if (LOCAL_DEV_AUTH) return [{ id: LOCAL_DEV_GUILD_ID, name: LOCAL_DEV_GUILD_NAME, icon: null }];
  const { cacheStore } = await import('./cacheStore');
  return cacheStore.getOrSet<BotGuildInfo[] | null>('discord:bot-guilds-v2', 60_000, async () => {
    const botToken = process.env.DISCORD_BOT_TOKEN;
    if (!botToken) return null;
    try {
      const res = await fetch(`${API_BASE}/users/@me/guilds`, {
        headers: { Authorization: `Bot ${botToken}` },
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const guilds = (await res.json()) as Array<{ id: string; name?: string; icon?: string | null }>;
      return guilds.map((g) => ({ id: g.id, name: g.name ?? '', icon: g.icon ?? null }));
    } catch {
      return null;
    }
  });
}

/** Set de ids de guilds del bot, o null si no se pudo verificar. */
export async function getBotGuildIds(): Promise<Set<string> | null> {
  const guilds = await getBotGuilds();
  return guilds === null ? null : new Set(guilds.map((g) => g.id));
}

/** Invalida la caché de guilds del bot (tras una invitación, p. ej.). */
export async function invalidateBotGuildsCache(): Promise<void> {
  const { cacheStore } = await import('./cacheStore');
  await cacheStore.del('discord:bot-guilds-v2');
  cacheStore.clearMemory();
}
