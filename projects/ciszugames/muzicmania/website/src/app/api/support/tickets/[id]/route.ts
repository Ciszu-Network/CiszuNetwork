import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import {
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  adminDb,
  clientIp,
  getTicket,
  isUuid,
  notifyUser,
  profilesById,
  requireStaff,
  staffRoleOf,
  ticketRef,
  userFrom,
} from '../../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const patchSchema = z.object({
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  assigned_to: z.string().uuid().nullable().optional(),
  subject: z.string().trim().min(4).max(160).optional(),
});

async function ticketAccess(req: NextRequest, id: string) {
  const user = await userFrom(req);
  if (!user) return { error: NextResponse.json({ error: 'unauthorized' }, { status: 401 }) } as const;
  const ticket = await getTicket(id);
  if (!ticket) return { error: NextResponse.json({ error: 'not_found' }, { status: 404 }) } as const;
  const owner = String(ticket.user_id) === user.userId;
  const role = owner ? null : await staffRoleOf(user.userId);
  if (!owner && !role) return { error: NextResponse.json({ error: 'forbidden' }, { status: 403 }) } as const;
  return { user, ticket, owner, role } as const;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  if (!limiter.allow(clientIp(req)).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const access = await ticketAccess(req, id);
  if ('error' in access) return access.error;
  const { ticket, owner, role } = access;

  const admin = adminDb();
  let query = admin
    .schema('muzicmania')
    .from('ticket_messages')
    .select('id,ticket_id,author_id,author_role,author_name,body,is_internal,created_at')
    .eq('ticket_id', id)
    .order('created_at', { ascending: true })
    .limit(500);
  if (!role) query = query.eq('is_internal', false);

  const { data: messages, error } = await query;
  if (error) return NextResponse.json({ error: 'messages_load_failed' }, { status: 500 });

  if (owner) {
    await admin.schema('muzicmania').from('tickets').update({ user_unread: false }).eq('id', id);
  } else {
    await admin.schema('muzicmania').from('tickets').update({ staff_unread: false }).eq('id', id);
  }

  const profileMap = await profilesById([ticket.user_id, ...((messages ?? []) as Array<Record<string, any>>).map((m) => m.author_id)]);
  return NextResponse.json({
    ticket: {
      ...ticket,
      ref: ticketRef(String(ticket.id)),
      reporter: profileMap.get(String(ticket.user_id)) ?? null,
    },
    messages: (messages ?? []).map((message: Record<string, any>) => ({
      ...message,
      author: profileMap.get(String(message.author_id)) ?? null,
    })),
    staff: Boolean(role),
    role,
  }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  if (!limiter.allow(clientIp(req)).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const access = await ticketAccess(req, id);
  if ('error' in access) return access.error;
  const { ticket, owner, role } = access;

  const parsed = await parseJsonBody(req, patchSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  }
  const patch = parsed.data;
  if (!role && !(owner && patch.status && ['closed', 'cancelled'].includes(patch.status) && Object.keys(patch).length === 1)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.status) {
    update.status = patch.status;
    update.closed_at = ['closed', 'cancelled'].includes(patch.status) ? new Date().toISOString() : null;
  }
  if (patch.priority) update.priority = patch.priority;
  if (patch.assigned_to !== undefined) update.assigned_to = patch.assigned_to;
  if (patch.subject) update.subject = patch.subject;

  const admin = adminDb();
  const { error } = await admin.schema('muzicmania').from('tickets').update(update).eq('id', id);
  if (error) return NextResponse.json({ error: 'ticket_update_failed' }, { status: 500 });

  const changed: string[] = [];
  if (patch.status && patch.status !== ticket.status) changed.push(`estado: ${patch.status}`);
  if (patch.priority && patch.priority !== ticket.priority) changed.push(`prioridad: ${patch.priority}`);
  if (changed.length > 0) {
    await notifyUser(String(ticket.user_id), {
      title: `Ticket ${ticketRef(id)} actualizado`,
      body: `El equipo actualizo ${changed.join(' · ')}.`,
      href: `/support?tab=list&ticket=${id}`,
      metadata: { ticket_id: id, status: patch.status ?? ticket.status },
    }).catch(() => undefined);
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  if (!limiter.allow(clientIp(req)).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const access = await ticketAccess(req, id);
  if ('error' in access) return access.error;

  const admin = adminDb();
  const { error } = await admin.schema('muzicmania').from('tickets').delete().eq('id', id);
  if (error) return NextResponse.json({ error: 'ticket_delete_failed' }, { status: 500 });
  return NextResponse.json({ ok: true });
}
