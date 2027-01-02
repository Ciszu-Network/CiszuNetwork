import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { createRateLimiter } from './rateLimit';
import { SUPPORT_SITES, sendContactSupportEmails, type SupportSiteKey } from './contactSupport';
import { resolveApiGrantRequest } from './apiTokens';

const URL_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://obwzzmbvkrcscqwptlqo.supabase.co';
const ACTIVE_STATUSES = new Set(['pending', 'open', 'in_progress']);
const LIMIT = 3;
const contactLimiter = createRateLimiter({ windowMs: 60_000, max: 6 });
const supportLimiter = createRateLimiter({ windowMs: 60_000, max: 10 });

const contactSchema = z.object({
  kind: z.enum(['contact', 'feedback']).optional().default('contact'),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(4000),
  country: z.string().trim().max(40).optional().default(''),
  device: z.string().trim().max(160).optional().default(''),
  website: z.string().max(0).optional(),
});

const supportSchema = z.object({
  displayName: z.string().trim().max(120).optional().default(''),
  username: z.string().trim().max(80).optional().default(''),
  firstName: z.string().trim().max(80).optional().default(''),
  lastName: z.string().trim().max(80).optional().default(''),
  email: z.string().trim().email().max(254),
  region: z.string().trim().max(40).optional().default('ve'),
  contactType: z.string().trim().max(80).optional().default('Soporte Técnico General'),
  phone: z.string().trim().max(40).optional().default(''),
  device: z.string().trim().max(200).optional().default(''),
  category: z.string().trim().max(80).optional().default('Técnico'),
  subCategory: z.string().trim().max(80).optional().default('Performance'),
  message: z.string().trim().min(10).max(4000),
});

function ipOf(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function formRows(data: Record<string, unknown>): Record<string, string> {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, String(value ?? '')]));
}

async function optionalUser(request: Request, site: SupportSiteKey): Promise<{ id?: string; email?: string; username?: string; displayName?: string } | undefined> {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return undefined;
  let userId: string | undefined;
  let email: string | undefined;
  if (token.startsWith('czak')) {
    const resolved = await resolveApiGrantRequest(request, token, site);
    userId = resolved?.auth.userId;
  } else {
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!anonKey) return undefined;
    const auth = createClient(URL_BASE, anonKey, { auth: { persistSession: false } });
    const { data } = await auth.auth.getUser(token);
    userId = data.user?.id;
    email = data.user?.email ?? undefined;
  }
  if (!userId) return undefined;
  let username: string | undefined;
  let displayName: string | undefined;
  try {
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (serviceKey) {
      const admin = createClient(URL_BASE, serviceKey, { auth: { persistSession: false } });
      const config = SUPPORT_SITES[site];
      const { data } = await admin.schema(config.profileSchema).from('profiles')
        .select('username, display_name').eq('id', userId).maybeSingle();
      username = (data as { username?: string } | null)?.username ?? undefined;
      displayName = (data as { display_name?: string } | null)?.display_name ?? undefined;
    }
  } catch { /* perfil opcional */ }
  return { id: userId, email, username, displayName };
}

async function activeTicketStats(site: SupportSiteKey, userId?: string): Promise<{ activeTickets: number; ticketLimit: number; ticketIndex: number }> {
  const limit = LIMIT;
  if (!userId) return { activeTickets: 0, ticketLimit: limit, ticketIndex: 1 };
  try {
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceKey) return { activeTickets: 0, ticketLimit: limit, ticketIndex: 1 };
    const admin = createClient(URL_BASE, serviceKey, { auth: { persistSession: false } });
    const config = SUPPORT_SITES[site];
    const { data } = await admin.schema(config.schema).from(config.table).select('status').eq('user_id', userId);
    const active = ((data ?? []) as Array<{ status?: string | null }>).filter((row) => ACTIVE_STATUSES.has(String(row.status ?? ''))).length;
    return { activeTickets: active, ticketLimit: limit, ticketIndex: active + 1 };
  } catch {
    return { activeTickets: 0, ticketLimit: limit, ticketIndex: 1 };
  }
}

function readableForm(form: Record<string, string>): Record<string, string> {
  const labels: Record<string, string> = {
    kind: 'Tipo de formulario', name: 'Nombre', email: 'Email', subject: 'Asunto', message: 'Mensaje',
    country: 'País / región', device: 'Dispositivo / navegador', displayName: 'Nombre visible',
    username: 'Usuario', firstName: 'Nombre', lastName: 'Apellido', region: 'País / región',
    contactType: 'Tipo de contacto', phone: 'Teléfono', category: 'Categoría', subCategory: 'Subcategoría',
    website: 'Website',
  };
  return Object.fromEntries(Object.entries(form).map(([key, value]) => [labels[key] ?? key, value]));
}

export async function processContact(request: Request, site: SupportSiteKey): Promise<Response> {
  if (!contactLimiter.allow(ipOf(request)).allowed) return json({ error: 'rate_limited' }, 429);
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: 'invalid_body' }, 400);
  }
  const parsed = contactSchema.safeParse(raw);
  if (!parsed.success) return json({ error: 'invalid_body', issue: parsed.error.issues[0]?.message }, 400);
  if (parsed.data.website) return json({ ok: true });

  const user = await optionalUser(request, site);
  const stats = await activeTicketStats(site, user?.id);
  const source = parsed.data.kind === 'feedback' ? 'feedback' : 'contact';
  const reference = `${source === 'feedback' ? 'FEEDBACK' : 'CONTACTO'}-${Date.now().toString(36).toUpperCase()}`;
  const result = await sendContactSupportEmails({
    site,
    source,
    name: parsed.data.name,
    email: parsed.data.email,
    subject: parsed.data.subject,
    message: parsed.data.message,
    form: readableForm(formRows(parsed.data)),
    ticketId: reference,
    user,
    ...stats,
  });
  const delivered = result.internal || result.receipt || result.smailorInbox;
  if (!delivered) {
    return json({ ok: false, error: 'email_delivery_failed', email_sent: false, receipt_sent: false, smailor_inbox_sent: false }, 502);
  }
  return json({ ok: true, source, reference, email_sent: result.internal, receipt_sent: result.receipt, smailor_inbox_sent: result.smailorInbox });
}

export async function processFeedback(request: Request, site: SupportSiteKey): Promise<Response> {
  try {
    const body = await request.clone().json() as Record<string, unknown>;
    const nextRequest = new Request(request.url, {
      method: request.method,
      headers: request.headers,
      body: JSON.stringify({ ...body, kind: 'feedback' }),
    });
    return processContact(nextRequest, site);
  } catch {
    return processContact(request, site);
  }
}

export async function processSupport(request: Request, site: SupportSiteKey): Promise<Response> {
  if (!supportLimiter.allow(ipOf(request)).allowed) return json({ error: 'rate_limited' }, 429);
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!token || !anonKey || !serviceKey) return json({ error: 'no_auth' }, 401);

  const auth = createClient(URL_BASE, anonKey, { auth: { persistSession: false } });
  const { data: authData, error: authError } = await auth.auth.getUser(token);
  if (authError || !authData.user) return json({ error: 'no_auth' }, 401);

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return json({ error: 'invalid_body' }, 400);
  }
  const parsed = supportSchema.safeParse(raw);
  if (!parsed.success) return json({ error: 'invalid_body', issue: parsed.error.issues[0]?.message }, 400);

  const config = SUPPORT_SITES[site];
  const admin = createClient(URL_BASE, serviceKey, { auth: { persistSession: false } });
  const table = admin.schema(config.schema).from(config.table);

  const existing = await table.select('status').eq('user_id', authData.user.id);
  if (existing.error) return json({ error: 'db_error' }, 500);
  const active = (existing.data ?? []).filter((row: { status?: string | null }) => ACTIVE_STATUSES.has(String(row.status ?? '')));
  if (active.length >= LIMIT) return json({ error: 'ticket_limit', limit: LIMIT }, 409);

  let profile: { username?: string; display_name?: string } | null = null;
  try {
    const profileRes = await admin
      .schema(config.profileSchema)
      .from('profiles')
      .select('username, display_name')
      .eq('id', authData.user.id)
      .maybeSingle();
    profile = (profileRes.data as { username?: string; display_name?: string } | null) ?? null;
  } catch {
    profile = null;
  }

  const now = new Date().toISOString();
  const subject = `${parsed.data.contactType} · ${parsed.data.category}/${parsed.data.subCategory}`.slice(0, 160);
  const inserted = await table
    .insert({
      user_id: authData.user.id,
      display_name: parsed.data.displayName || profile?.display_name || '',
      username: parsed.data.username || profile?.username || '',
      first_name: parsed.data.firstName,
      last_name: parsed.data.lastName,
      email: parsed.data.email,
      region: parsed.data.region,
      contact_type: parsed.data.contactType,
      phone: parsed.data.phone,
      device: parsed.data.device,
      category: parsed.data.category,
      sub_category: parsed.data.subCategory,
      message: parsed.data.message,
      subject,
      status: 'pending',
      priority: 'normal',
      updated_at: now,
      last_message_at: now,
      user_unread: false,
      staff_unread: true,
    })
    .select('id, created_at')
    .single();

  if (inserted.error || !inserted.data) return json({ error: 'db_error' }, 500);

  const id = String(inserted.data.id);
  // El hilo conversacional arranca con el mensaje del formulario en todas las
  // webs; el listado y el chat leen de la misma tabla de mensajes.
  try {
    await admin
      .schema(config.schema)
      .from(config.messageTable)
      .insert({
        ticket_id: id,
        author_id: authData.user.id,
        author_role: 'user',
        author_name: parsed.data.displayName || profile?.display_name || parsed.data.username || 'Usuario',
        body: parsed.data.message,
        is_internal: false,
      });
  } catch {
    /* el ticket ya está creado; el mensaje inicial es best-effort */
  }
  const ticketId = `${config.prefix}-${id.slice(0, 8).toUpperCase()}`;
  const result = await sendContactSupportEmails({
    site,
    source: 'support',
    name: parsed.data.displayName || profile?.display_name || parsed.data.username || 'Usuario',
    email: parsed.data.email,
    subject: `${parsed.data.contactType} · ${parsed.data.category}/${parsed.data.subCategory}`,
    message: parsed.data.message,
    form: readableForm(formRows(parsed.data)),
    ticketId,
    user: {
      id: authData.user.id,
      email: authData.user.email ?? undefined,
      username: profile?.username,
      displayName: profile?.display_name,
    },
    activeTickets: active.length,
    ticketLimit: LIMIT,
    ticketIndex: active.length + 1,
  });

  return json({ ok: true, id: ticketId, ticket_id: id, email_sent: result.internal, receipt_sent: result.receipt, smailor_inbox_sent: result.smailorInbox });
}
