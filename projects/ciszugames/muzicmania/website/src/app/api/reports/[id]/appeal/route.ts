import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminDb, clientIp, isUuid, notifyStaff, userFrom } from '../../../support/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 10 * 60_000, max: 4 });
const schema = z.object({ message: z.string().trim().min(10).max(4000) });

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

  const admin = adminDb();
  const { data: report } = await admin.schema('muzicmania').from('reports').select('*').eq('id', id).maybeSingle();
  if (!report) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  if (String(report.target_id) !== user.userId) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const { data: existing } = await admin
    .schema('muzicmania')
    .from('report_appeals')
    .select('id')
    .eq('report_id', id)
    .eq('user_id', user.userId)
    .maybeSingle();
  if (existing) return NextResponse.json({ error: 'appeal_exists' }, { status: 409 });

  const { error } = await admin.schema('muzicmania').from('report_appeals').insert({
    report_id: id,
    user_id: user.userId,
    message: parsed.data.message,
    status: 'open',
  });
  if (error) return NextResponse.json({ error: 'appeal_create_failed' }, { status: 500 });

  await admin.schema('muzicmania').from('reports').update({ status: 'escalated', updated_at: new Date().toISOString() }).eq('id', id);
  await notifyStaff({
    title: 'Apelacion de denuncia',
    body: `El usuario apelo la denuncia ${id}.`,
    href: '/support?tab=staff',
    metadata: { report_id: id, appeal: true },
  }).catch(() => undefined);

  return NextResponse.json({ ok: true });
}
