import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import {
  REPORT_STATUSES,
  adminDb,
  clientIp,
  isUuid,
  notifyStaff,
  notifyUser,
  profilesById,
  requireStaff,
} from '../../support/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 40 });
const patchSchema = z.object({
  status: z.enum(REPORT_STATUSES).optional(),
  priority: z.enum(['low', 'normal', 'high', 'critical']).optional(),
  resolution: z.string().trim().max(4000).optional().nullable(),
  strike: z.boolean().optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  const staff = await requireStaff(req);
  if (!staff) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (!limiter.allow(clientIp(req)).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const parsed = await parseJsonBody(req, patchSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  }
  const input = parsed.data;
  const admin = adminDb();
  const { data: report } = await admin.schema('muzicmania').from('reports').select('*').eq('id', id).maybeSingle();
  if (!report) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.priority) update.priority = input.priority;
  if (input.status) update.status = input.status;
  if (input.resolution !== undefined) update.resolution = input.resolution || null;
  update.reviewed_by = staff.user.userId;

  const { error } = await admin.schema('muzicmania').from('reports').update(update).eq('id', id);
  if (error) return NextResponse.json({ error: 'report_update_failed' }, { status: 500 });

  if (input.strike && report.target_id) {
    const { data: strikes } = await admin
      .schema('anticheat')
      .from('strikes')
      .select('idx')
      .eq('user_id', report.target_id)
      .eq('game', 'muzicmania');
    const nextIdx = ((strikes ?? []) as Array<{ idx?: number }>).reduce((max, row) => Math.max(max, Number(row.idx ?? 0)), 0) + 1;
    const { error: strikeError } = await admin.schema('anticheat').from('strikes').insert({
      user_id: report.target_id,
      game: 'muzicmania',
      idx: nextIdx,
      reason: `Strike manual por denuncia ${id}: ${report.reason}`,
      expires_at: new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString(),
    });
    if (strikeError) console.error('[reports] manual strike failed', strikeError.message);
    else {
      await notifyUser(String(report.target_id), {
        kind: 'security',
        title: 'Strike temporal',
        body: 'Un moderador aplico un strike temporal a tu cuenta. Puedes apelarlo desde Soporte.',
        href: '/support?tab=reports',
        metadata: { report_id: id, strike_idx: nextIdx },
      }).catch(() => undefined);
    }
  }

  if (input.status) {
    const profileMap = await profilesById([report.reporter_id, report.target_id]);
    await notifyUser(String(report.reporter_id), {
      title: 'Denuncia actualizada',
      body: `Tu denuncia cambio a estado: ${input.status}.`,
      href: '/support?tab=reports',
      metadata: { report_id: id, status: input.status },
    }).catch(() => undefined);
    if (report.target_id) {
      await notifyUser(String(report.target_id), {
        kind: 'security',
        title: 'Denuncia resuelta',
        body: `Una denuncia sobre ${profileMap.get(String(report.target_id))?.username ?? 'tu cuenta'} fue marcada como ${input.status}.`,
        href: '/support?tab=reports',
        metadata: { report_id: id, status: input.status },
      }).catch(() => undefined);
    }
  }

  return NextResponse.json({ ok: true });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  const staff = await requireStaff(req);
  if (!staff) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const admin = adminDb();
  const { data: report } = await admin.schema('muzicmania').from('reports').select('*').eq('id', id).maybeSingle();
  if (!report) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  const { data: appeals } = await admin.schema('muzicmania').from('report_appeals').select('*').eq('report_id', id).order('created_at', { ascending: false });
  return NextResponse.json({ report, appeals: appeals ?? [] });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  const staff = await requireStaff(req);
  if (!staff) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  // Reenviar notificacion manual al equipo (util tras una apelacion).
  await notifyStaff({
    title: 'Revision de denuncia solicitada',
    body: `${staff.role} solicito revisar la denuncia ${id}.`,
    href: `/support?tab=staff`,
    metadata: { report_id: id },
  }).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
