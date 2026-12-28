import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { createRateLimiter } from './rateLimit';
import { presenceBatch, presenceForUser, upsertPresence, type PresenceClient, type PresenceDevice, type PresenceStatus } from './presence';

const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://obwzzmbvkrcscqwptlqo.supabase.co';
const limiter = createRateLimiter({ windowMs: 60_000, max: 120 });

const updateSchema = z.object({
  status: z.enum(['active', 'dnd', 'offline']),
  device: z.enum(['desktop', 'mobile', 'tablet', 'other']),
  client: z.enum(['web', 'launcher', 'mobile']).optional().default('web'),
});

function json(body: unknown, status = 200, cache = 'no-store'): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': cache },
  });
}

/** Presencia pública: cache corto en el CDN para no invocar la función en cada avatar. */
const PUBLIC_PRESENCE_CACHE = 'public, s-maxage=20, stale-while-revalidate=40';

function ipOf(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.headers.get('x-real-ip')
    || 'unknown';
}

function adminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createClient(URL_BASE, key, { auth: { persistSession: false } });
}

async function userFrom(request: Request): Promise<string | null> {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !anonKey) return null;
  const auth = createClient(URL_BASE, anonKey, { auth: { persistSession: false } });
  const { data } = await auth.auth.getUser(token);
  return data.user?.id ?? null;
}

function pickClient<T extends { client: PresenceClient }>(rows: T[], client?: string | null): T {
  if (client === 'mobile') return rows.find((row) => row.client === 'mobile') ?? rows[0];
  if (client === 'launcher') return rows.find((row) => row.client === 'launcher') ?? rows[0];
  return rows.find((row) => row.client === 'web') ?? rows[0];
}

/** Lectura pública: un usuario o varios, con privacidad aplicada. */
export async function readPresence(request: Request): Promise<Response> {
  if (!limiter.allow(ipOf(request)).allowed) return json({ error: 'rate_limited' }, 429);
  const url = new URL(request.url);
  const website = (url.searchParams.get('website') || 'muzicmania').slice(0, 40);
  const client = url.searchParams.get('client');
  const user = url.searchParams.get('user');
  const users = (url.searchParams.get('users') || '').split(',').map((id) => id.trim()).filter(Boolean).slice(0, 50);
  const admin = adminClient();
  if (!admin) return json({ error: 'db_error' }, 500);

  try {
    if (user) {
      const rows = await presenceForUser(admin, user, website);
      const presence = pickClient(rows, client);
      return json({ presence, private: presence.private }, 200, PUBLIC_PRESENCE_CACHE);
    }
    if (users.length > 0) {
      return json({ presences: await presenceBatch(admin, users, website) }, 200, PUBLIC_PRESENCE_CACHE);
    }
    return json({ error: 'user_required' }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'presence_read_failed' }, 500);
  }
}

export async function readAccountPresence(request: Request, site: string): Promise<Response> {
  const userId = await userFrom(request);
  if (!userId) return json({ error: 'unauthorized' }, 401);
  if (!limiter.allow(ipOf(request)).allowed) return json({ error: 'rate_limited' }, 429);
  const url = new URL(request.url);
  const client = url.searchParams.get('client');
  const admin = adminClient();
  if (!admin) return json({ error: 'db_error' }, 500);
  try {
    const rows = await presenceForUser(admin, userId, site);
    const presence = pickClient(rows, client);
    return json({ presence, private: presence.private });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'presence_read_failed' }, 500);
  }
}

export async function updateAccountPresence(request: Request, site: string): Promise<Response> {
  const userId = await userFrom(request);
  if (!userId) return json({ error: 'unauthorized' }, 401);
  if (!limiter.allow(ipOf(request)).allowed) return json({ error: 'rate_limited' }, 429);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: 'invalid_body' }, 400);
  }
  const parsed = updateSchema.safeParse(raw);
  if (!parsed.success) return json({ error: 'invalid_body' }, 400);
  const admin = adminClient();
  if (!admin) return json({ error: 'db_error' }, 500);
  try {
    const presence = await upsertPresence(admin, {
      userId,
      website: site,
      client: parsed.data.client as PresenceClient,
      status: parsed.data.status as PresenceStatus,
      device: parsed.data.device as PresenceDevice,
    });
    return json({ presence, private: presence.private });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'presence_update_failed' }, 500);
  }
}
