import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import {
  TICKET_STATUSES,
  adminDb,
  clientIp,
  getTicket,
  isUuid,
  notifyStaff,
  notifyUser,
  profilesById,
  staffRoleOf,
  ticketRef,
  userFrom,
} from '../../../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const schema = z.object({
  body: z.string().trim().min(1).max(4000),
  internal: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });

  const user = await userFrom(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const rl = limiter.allow(clientIp(req));
  if (!rl.allowed) {
    return NextResponse.json({ error: 'rate_limited', retry_after: Math.ceil(rl.resetInMs / 1000) }, { status: 429 });
  }

  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  }

  const ticket = await getTicket(id);
  if (!ticket) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const owner = String(ticket.user_id) === user.userId;
  const role = owner ? null : await staffRoleOf(user.userId);
  if (!owner && !role) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (ownlyCancelled(ticket, owner)) {
    return NextResponse.json({ error: 'ticket_cancelled' }, { status: 409 });
  }
  if (parsed.data.internal && !role) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const admin = adminDb();
  const profileMap = await profilesById([user.userId]);
  const author = profileMap.get(user.userId);
  const authorName = String(author?.display_name ?? author?.username ?? (role ? `Staff ${role}` : 'Usuario'));
  const { data: message, error } = await admin
    .schema('muzicmania')
    .from('ticket_messages')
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
    return NextResponse.json({ error: 'message_create_failed' }, { status: 500 });
  }

  // El trigger deja las banderas de no leido; la respuesta actualiza UI al vuelo.
  if (!parsed.data.internal) {
    if (role) {
      await notifyUser(String(ticket.user_id), {
        title: `Respuesta en tu ticket ${ticketRef(id)}`,
        body: parsed.data.body.slice(0, 180),
        href: `/support?tab=list&ticket=${id}`,
        metadata: { ticket_id: id, message_id: message.id },
      }).catch(() => undefined);
    } else {
      await notifyStaff({
        title: `Nuevo mensaje en ${ticketRef(id)}`,
        body: `${authorName}: ${parsed.data.body.slice(0, 180)}`,
        href: `/support?tab=staff&ticket=${id}`,
        metadata: { ticket_id: id, message_id: message.id },
      }).catch(() => undefined);
    }
  }

  return NextResponse.json({
    ok: true,
    message: { ...message, author: author ?? null },
  });
}

function ownlyCancelled(ticket: Record<string, any>, owner: boolean): boolean {
  if (!owner) return false;
  return !TICKET_STATUSES.includes(ticket.status) || ticket.status === 'cancelled';
}
