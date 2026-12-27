import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { createRateLimiter } from './rateLimit';
import { SUPPORT_SITES, type SupportSiteKey } from './contactSupport';
import { resolveApiTokenRequest } from './apiTokens';

const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://obwzzmbvkrcscqwptlqo.supabase.co';
const ACTIVE_STATUSES = new Set(['pending', 'open', 'in_progress']);
const STAFF_ROLES = new Set(['owner', 'admin', 'mod', 'moderator', 'staff', 'ceo', 'supervisor', 'manager', 'bot']);
const TICKET_STATUSES = ['pending', 'open', 'in_progress', 'closed', 'cancelled'] as const;
const TICKET_PRIORITIES = ['low', 'normal', 'high', 'critical'] as const;

const listLimiter = createRateLimiter({ windowMs: 60_000, max: 90 });
const writeLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });

const messageSchema = z.object({
  body: z.string().trim().min(1).max(4000),
  internal: z.boolean().optional().default(false),
});

const patchSchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  assigned_to: z.string().uuid().nullable().optional(),
  subject: z.string().trim().min(4).max(160).optional(),
});

interface AuthedUser {
  userId: string;
  email: string;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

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

async function userFrom(request: Request, site: SupportSiteKey): Promise<AuthedUser | null> {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  if (token.startsWith('czak')) {
    const resolved = await resolveApiTokenRequest(request, token, site);
    return resolved ? { userId: resolved.auth.userId, email: '' } : null;
  }
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!anonKey) return null;
  const auth = createClient(URL_BASE, anonKey, { auth: { persistSession: false } });
  const { data } = await auth.auth.getUser(token);
  if (!data.user) return null;
  return { userId: data.user.id, email: data.user.email ?? '' };
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function ticketRef(site: SupportSiteKey, id: string): string {
  return `${SUPPORT_SITES[site].prefix}-${String(id).replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

async function staffRoleOf(site: SupportSiteKey, userId: string): Promise<string | null> {
  const admin = adminClient();
  if (!admin) return null;
  const { data } = await admin
    .schema('public')
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .eq('website', site)
    .limit(1);
  const role = String((data as Array<{ role?: string }> | null)?.[0]?.role ?? '').toLowerCase();
  return STAFF_ROLES.has(role) ? role : null;
}

async function profilesById(site: SupportSiteKey, ids: Array<string | null | undefined>) {
  const unique = Array.from(new Set(ids.filter((id): id is string => Boolean(id))));
  if (unique.length === 0) return new Map<string, Record<string, any>>();
  const admin = adminClient();
  if (!admin) return new Map<string, Record<string, any>>();
  try {
    const { data } = await admin
      .schema(SUPPORT_SITES[site].profileSchema)
      .from('profiles')
      .select('id,username,display_name,avatar_url')
      .in('id', unique);
    return new Map(((data ?? []) as Array<Record<string, any>>).map((row) => [String(row.id), row]));
  } catch {
    return new Map<string, Record<string, any>>();
  }
}

async function ticketRow(site: SupportSiteKey, id: string) {
  const admin = adminClient();
  if (!admin) throw new Error('no_admin');
  const config = SUPPORT_SITES[site];
  const { data, error } = await admin
    .schema(config.schema)
    .from(config.table)
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as Record<string, any> | null;
}

async function ticketAccess(request: Request, site: SupportSiteKey, id: string) {
  const user = await userFrom(request, site);
  if (!user) return { error: json({ error: 'unauthorized' }, 401) } as const;
  const ticket = await ticketRow(site, id);
  if (!ticket) return { error: json({ error: 'not_found' }, 404) } as const;
  const owner = String(ticket.user_id) === user.userId;
  const role = owner ? null : await staffRoleOf(site, user.userId);
  if (!owner && !role) return { error: json({ error: 'forbidden' }, 403) } as const;
  return { user, ticket, owner, role } as const;
}

export async function listSupportTickets(request: Request, site: SupportSiteKey): Promise<Response> {
  const user = await userFrom(request, site);
  if (!user) return json({ error: 'unauthorized' }, 401);
  if (!listLimiter.allow(ipOf(request)).allowed) return json({ error: 'rate_limited' }, 429);

  const url = new URL(request.url);
  const scope = url.searchParams.get('scope') ?? 'mine';
  const status = url.searchParams.get('status') ?? '';
  const query = (url.searchParams.get('q') ?? '').trim().slice(0, 80);
  const role = scope === 'staff' ? await staffRoleOf(site, user.userId) : null;
  if (scope === 'staff' && !role) return json({ error: 'forbidden' }, 403);

  const admin = adminClient();
  if (!admin) return json({ error: 'db_error' }, 500);
  const config = SUPPORT_SITES[site];

  let dbQuery = admin
    .schema(config.schema)
    .from(config.table)
    .select('*')
    .order('last_message_at', { ascending: false })
    .limit(100);
  if (scope !== 'staff') dbQuery = dbQuery.eq('user_id', user.userId);
  if (status) dbQuery = dbQuery.eq('status', status);
  if (query) {
    const safe = query.replace(/[%_(),]/g, ' ').replace(/[\\"]/g, '');
    dbQuery = dbQuery.or(`username.ilike.%${safe}%,display_name.ilike.%${safe}%,subject.ilike.%${safe}%,contact_type.ilike.%${safe}%`);
  }

  const { data: tickets, error } = await dbQuery;
  if (error) {
    console.error('[support/tickets] list failed', error.message);
    return json({ error: 'tickets_load_failed' }, 500);
  }

  const rows = (tickets ?? []) as Array<Record<string, any>>;
  const ids = rows.map((row) => String(row.id));
  const messageMap = new Map<string, Array<Record<string, any>>>();
  if (ids.length > 0) {
    const { data: messages } = await admin
      .schema(config.schema)
      .from(config.messageTable)
      .select('id,ticket_id,author_id,author_role,author_name,body,is_internal,created_at')
      .in('ticket_id', ids)
      .order('created_at', { ascending: true })
      .limit(2000);
    for (const message of (messages ?? []) as Array<Record<string, any>>) {
      const key = String(message.ticket_id);
      const bucket = messageMap.get(key) ?? [];
      bucket.push(message);
      messageMap.set(key, bucket);
    }
  }

  const profileMap = await profilesById(site, rows.map((row) => row.user_id));
  const payload = rows.map((row) => {
    const all = messageMap.get(String(row.id)) ?? [];
    const visible = scope === 'staff' ? all : all.filter((message) => message.is_internal !== true);
    const last = visible[visible.length - 1] ?? null;
    const ownKey = scope === 'staff' ? 'staff' : 'user';
    let lastOwn = -1;
    visible.forEach((message, index) => {
      if (message.author_role === ownKey) lastOwn = index;
    });
    const unreadCount = visible
      .slice(lastOwn + 1)
      .filter((message) => message.author_role !== ownKey && message.is_internal !== true)
      .length;
    return {
      id: String(row.id),
      ref: ticketRef(site, String(row.id)),
      subject: row.subject,
      username: row.username,
      display_name: row.display_name,
      email: row.email,
      region: row.region,
      contact_type: row.contact_type,
      category: row.category,
      sub_category: row.sub_category,
      message: row.message,
      status: row.status,
      priority: row.priority,
      assigned_to: row.assigned_to,
      user_unread: row.user_unread,
      staff_unread: row.staff_unread,
      user_unread_count: scope === 'staff' ? 0 : unreadCount,
      staff_unread_count: scope === 'staff' ? unreadCount : 0,
      created_at: row.created_at,
      updated_at: row.updated_at,
      last_message_at: row.last_message_at,
      message_count: visible.length,
      last_message: last,
      reporter: profileMap.get(String(row.user_id)) ?? null,
    };
  });

  return json({ tickets: payload, staff: Boolean(role) });
}

export async function getSupportTicket(request: Request, site: SupportSiteKey, id: string): Promise<Response> {
  if (!isUuid(id)) return json({ error: 'invalid_id' }, 400);
  if (!listLimiter.allow(ipOf(request)).allowed) return json({ error: 'rate_limited' }, 429);
  const access = await ticketAccess(request, site, id);
  if ('error' in access) return access.error as Response;
  const { ticket, owner, role } = access;
  const admin = adminClient();
  if (!admin) return json({ error: 'db_error' }, 500);
  const config = SUPPORT_SITES[site];

  let query = admin
    .schema(config.schema)
    .from(config.messageTable)
    .select('id,ticket_id,author_id,author_role,author_name,body,is_internal,created_at')
    .eq('ticket_id', id)
    .order('created_at', { ascending: true })
    .limit(500);
  if (!role) query = query.eq('is_internal', false);

  const { data: messages, error } = await query;
  if (error) return json({ error: 'messages_load_failed' }, 500);

  if (owner) {
    await admin.schema(config.schema).from(config.table).update({ user_unread: false }).eq('id', id);
  } else {
    await admin.schema(config.schema).from(config.table).update({ staff_unread: false }).eq('id', id);
  }

  const profileMap = await profilesById(site, [
    ticket.user_id,
    ...((messages ?? []) as Array<Record<string, any>>).map((message) => message.author_id),
  ]);

  return json({
    ticket: {
      ...ticket,
      ref: ticketRef(site, String(ticket.id)),
      reporter: profileMap.get(String(ticket.user_id)) ?? null,
    },
    messages: (messages ?? []).map((message: Record<string, any>) => ({
      ...message,
      author: profileMap.get(String(message.author_id)) ?? null,
    })),
    staff: Boolean(role),
    role,
  });
}

export async function sendSupportMessage(request: Request, site: SupportSiteKey, id: string): Promise<Response> {
  if (!isUuid(id)) return json({ error: 'invalid_id' }, 400);
  const user = await userFrom(request, site);
  if (!user) return json({ error: 'unauthorized' }, 401);
  const rl = writeLimiter.allow(ipOf(request));
  if (!rl.allowed) return json({ error: 'rate_limited', retry_after: Math.ceil(rl.resetInMs / 1000) }, 429);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: 'invalid_body' }, 400);
  }
  const parsed = messageSchema.safeParse(raw);
  if (!parsed.success) return json({ error: 'invalid_body' }, 400);

  const ticket = await ticketRow(site, id);
  if (!ticket) return json({ error: 'not_found' }, 404);
  const owner = String(ticket.user_id) === user.userId;
  const role = owner ? null : await staffRoleOf(site, user.userId);
  if (!owner && !role) return json({ error: 'forbidden' }, 403);
  if (owner && ['closed', 'cancelled'].includes(String(ticket.status))) {
    return json({ error: 'ticket_closed' }, 409);
  }
  if (parsed.data.internal && !role) return json({ error: 'forbidden' }, 403);

  const admin = adminClient();
  if (!admin) return json({ error: 'db_error' }, 500);
  const config = SUPPORT_SITES[site];
  const profileMap = await profilesById(site, [user.userId]);
  const author = profileMap.get(user.userId);
  const authorName = String(author?.display_name ?? author?.username ?? (role ? `Staff ${role}` : 'Usuario'));

  const { data: message, error } = await admin
    .schema(config.schema)
    .from(config.messageTable)
    .insert({
      ticket_id: id,
      author_id: user.userId,
      author_role: role ? 'staff' : 'user',
      author_name: authorName,
      body: parsed.data.body,
      is_internal: parsed.data.internal,
    })
    .select('id,ticket_id,author_id,author_role,author_name,body,is_internal,created_at')
    .single();

  if (error || !message) {
    console.error('[support/tickets/messages] insert failed', error?.message ?? 'no row');
    return json({ error: 'message_create_failed' }, 500);
  }

  return json({ ok: true, message: { ...message, author: author ?? null } });
}

export async function updateSupportTicket(request: Request, site: SupportSiteKey, id: string): Promise<Response> {
  if (!isUuid(id)) return json({ error: 'invalid_id' }, 400);
  if (!writeLimiter.allow(ipOf(request)).allowed) return json({ error: 'rate_limited' }, 429);
  const access = await ticketAccess(request, site, id);
  if ('error' in access) return access.error as Response;
  const { ticket, owner, role } = access;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: 'invalid_body' }, 400);
  }
  const parsed = patchSchema.safeParse(raw);
  if (!parsed.success) return json({ error: 'invalid_body' }, 400);
  const patch = parsed.data;
  if (!role && !(owner && patch.status && ['closed', 'cancelled'].includes(patch.status) && Object.keys(patch).length === 1)) {
    return json({ error: 'forbidden' }, 403);
  }

  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.status) {
    update.status = patch.status;
    update.closed_at = ['closed', 'cancelled'].includes(patch.status) ? new Date().toISOString() : null;
  }
  if (patch.priority) update.priority = patch.priority;
  if (patch.assigned_to !== undefined) update.assigned_to = patch.assigned_to;
  if (patch.subject) update.subject = patch.subject;

  const admin = adminClient();
  if (!admin) return json({ error: 'db_error' }, 500);
  const { error } = await admin.schema(SUPPORT_SITES[site].schema).from(SUPPORT_SITES[site].table).update(update).eq('id', id);
  if (error) return json({ error: 'ticket_update_failed' }, 500);
  return json({ ok: true, ticket: { ...ticket, ...update } });
}

export async function deleteSupportTicket(request: Request, site: SupportSiteKey, id: string): Promise<Response> {
  if (!isUuid(id)) return json({ error: 'invalid_id' }, 400);
  if (!writeLimiter.allow(ipOf(request)).allowed) return json({ error: 'rate_limited' }, 429);
  const access = await ticketAccess(request, site, id);
  if ('error' in access) return access.error as Response;
  const admin = adminClient();
  if (!admin) return json({ error: 'db_error' }, 500);
  const { error } = await admin.schema(SUPPORT_SITES[site].schema).from(SUPPORT_SITES[site].table).delete().eq('id', id);
  if (error) return json({ error: 'ticket_delete_failed' }, 500);
  return json({ ok: true });
}

export { ACTIVE_STATUSES, TICKET_PRIORITIES, TICKET_STATUSES };
