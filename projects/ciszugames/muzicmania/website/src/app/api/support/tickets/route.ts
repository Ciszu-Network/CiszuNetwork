import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { sendContactSupportEmails } from '@ciszunetwork/utils/contact-support';
import {
  ACTIVE_TICKET_STATUSES,
  adminDb,
  clientIp,
  notifyStaff,
  profilesById,
  requireStaff,
  ticketRef,
  userFrom,
} from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const listLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const createLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 6 });

const createSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  username: z.string().trim().min(2).max(40),
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  email: z.string().trim().email().max(160),
  region: z.string().trim().regex(/^([a-z]{2}|global)$/),
  contactType: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(40).optional().default(''),
  device: z.string().trim().max(120).optional().default(''),
  category: z.string().trim().min(2).max(40),
  subCategory: z.string().trim().min(2).max(60),
  message: z.string().trim().min(20).max(4000),
});

export async function GET(req: NextRequest) {
  const user = await userFrom(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!listLimiter.allow(clientIp(req)).allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const url = new URL(req.url);
  const scope = url.searchParams.get('scope') ?? 'mine';
  const status = url.searchParams.get('status') ?? '';
  const query = (url.searchParams.get('q') ?? '').trim().slice(0, 80);
  const staff = scope === 'staff' ? await requireStaff(req) : null;
  if (scope === 'staff' && !staff) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const admin = adminDb();
  let dbQuery = admin
    .schema('muzicmania')
    .from('tickets')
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
    return NextResponse.json({ error: 'tickets_load_failed' }, { status: 500 });
  }

  const rows = (tickets ?? []) as Array<Record<string, any>>;
  const ids = rows.map((row) => String(row.id));
  const messageMap = new Map<string, Array<Record<string, any>>>();
  if (ids.length > 0) {
    const { data: messages } = await admin
      .schema('muzicmania')
      .from('ticket_messages')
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

  const profileMap = await profilesById(rows.map((row) => row.user_id));

  const payload = rows.map((row) => {
    const all = messageMap.get(String(row.id)) ?? [];
    const visible = scope === 'staff' ? all : all.filter((message) => message.is_internal !== true);
    const last = visible[visible.length - 1] ?? null;
    // Contador real de mensajes pendientes: los que llegaron despues del
    // ultimo mensaje del autor de este lado del hilo.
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
      ref: ticketRef(String(row.id)),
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

  return NextResponse.json({ tickets: payload }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const user = await userFrom(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const rl = createLimiter.allow(clientIp(req));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limited', retry_after: Math.ceil(rl.resetInMs / 1000) },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetInMs / 1000)) } },
    );
  }

  const parsed = await parseJsonBody(req, createSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  }
  const input = parsed.data;

  const admin = adminDb();
  const { count: activeCount } = await admin
    .schema('muzicmania')
    .from('tickets')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.userId)
    .in('status', Array.from(ACTIVE_TICKET_STATUSES));
  if ((activeCount ?? 0) >= 3) {
    return NextResponse.json({ error: 'ticket_limit', message: 'Maximo 3 tickets activos.' }, { status: 409 });
  }

  const subject = `${input.contactType} · ${input.category}/${input.subCategory}`.slice(0, 160);
  const now = new Date().toISOString();
  const { data: ticket, error } = await admin
    .schema('muzicmania')
    .from('tickets')
    .insert({
      user_id: user.userId,
      display_name: input.displayName,
      username: input.username.replace(/^@/, ''),
      first_name: input.firstName,
      last_name: input.lastName,
      email: input.email,
      region: input.region,
      contact_type: input.contactType,
      phone: input.phone || null,
      device: input.device || null,
      category: input.category,
      sub_category: input.subCategory,
      message: input.message,
      subject,
      status: 'pending',
      priority: 'normal',
      updated_at: now,
      last_message_at: now,
      staff_unread: true,
      user_unread: false,
    })
    .select('id')
    .single();

  if (error || !ticket?.id) {
    console.error('[support/tickets] create failed', error?.message ?? 'no id');
    return NextResponse.json({ error: 'ticket_create_failed' }, { status: 500 });
  }

  const { error: messageError } = await admin
    .schema('muzicmania')
    .from('ticket_messages')
    .insert({
      ticket_id: ticket.id,
      author_id: user.userId,
      author_role: 'user',
      author_name: input.displayName,
      body: input.message,
      is_internal: false,
    });
  if (messageError) {
    console.error('[support/tickets] initial message failed', messageError.message);
  }

  await notifyStaff({
    title: `Nuevo ticket ${ticketRef(ticket.id)}`,
    body: `${input.displayName} (@${input.username.replace(/^@/, '')}): ${subject}`,
    href: `/support?tab=staff&ticket=${ticket.id}`,
    metadata: { ticket_id: ticket.id, priority: 'normal' },
  }).catch(() => undefined);

  let emailSent = false;
  try {
    const mail = await sendContactSupportEmails({
      site: 'muzicmania',
      source: 'support',
      name: input.displayName,
      email: input.email,
      subject,
      message: input.message,
      ticketId: ticketRef(ticket.id),
      user: { id: user.userId, email: user.email, username: input.username.replace(/^@/, ''), displayName: input.displayName },
      activeTickets: activeCount ?? 0,
      ticketLimit: 3,
      ticketIndex: (activeCount ?? 0) + 1,
      form: {
        Nombre: input.firstName + ' ' + input.lastName,
        Usuario: '@' + input.username.replace(/^@/, ''),
        Email: input.email,
        'País / región': input.region,
        'Tipo de contacto': input.contactType,
        Categoría: input.category,
        Subcategoría: input.subCategory,
        Teléfono: input.phone || '',
        'Dispositivo / navegador': input.device || '',
        Mensaje: input.message,
      },
    });
    emailSent = mail.internal || mail.receipt || mail.smailorInbox;
  } catch { /* el ticket ya quedó guardado */ }

  return NextResponse.json({ ok: true, id: ticket.id, ref: ticketRef(ticket.id), email_sent: emailSent });
}
