import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import {
  REPORT_REASONS,
  adminDb,
  clientIp,
  isUuid,
  profilesById,
  requireStaff,
  userFrom,
} from '../support/_lib';
import { applyReportThreshold } from '@/lib/automodServer';
import { isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const listLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const createLimiter = createRateLimiter({ windowMs: 10 * 60_000, max: 6 });

const createSchema = z.object({
  target: z.string().trim().min(2).max(80),
  target_type: z.enum(['user', 'profile', 'ticket', 'review', 'message', 'score', 'level', 'album', 'artist', 'publisher', 'other']).default('user'),
  target_ref: z.string().trim().max(160).optional().nullable(),
  reason: z.enum(REPORT_REASONS),
  explanation: z.string().trim().min(10).max(4000),
  evidence_url: z.string().trim().url().max(500).optional().or(z.literal('')).nullable(),
});

export async function GET(req: NextRequest) {
  const user = await userFrom(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!listLimiter.allow(clientIp(req)).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const url = new URL(req.url);
  const scope = url.searchParams.get('scope') ?? 'mine';
  if (!['mine', 'received', 'staff'].includes(scope)) {
    return NextResponse.json({ error: 'invalid_scope', message: 'Alcance de denuncias inválido.' }, { status: 400 });
  }
  const status = url.searchParams.get('status') ?? '';
  const search = (url.searchParams.get('q') ?? '').trim().slice(0, 80);
  const staff = scope === 'staff' ? await requireStaff(req) : null;
  if (scope === 'staff' && !staff) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const admin = adminDb();
  let query = admin
    .schema('muzicmania')
    .from('reports')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (scope === 'mine') query = query.eq('reporter_id', user.userId);
  else if (scope === 'received') query = query.eq('target_id', user.userId);
  if (status) query = query.eq('status', status);
  if (search) {
    const safe = search.replace(/[%_(),]/g, ' ').replace(/[\\"]/g, '');
    query = query.or(`target_ref.ilike.%${safe}%,reason.ilike.%${safe}%,explanation.ilike.%${safe}%`);
  }

  const { data: reports, error } = await query;
  if (error) return NextResponse.json({ error: 'reports_load_failed' }, { status: 500 });

  const rows = (reports ?? []) as Array<Record<string, any>>;
  const ids = rows.map((row) => String(row.id));
  let appeals: Array<Record<string, any>> = [];
  if (ids.length > 0) {
    const { data } = await admin
      .schema('muzicmania')
      .from('report_appeals')
      .select('*')
      .in('report_id', ids)
      .order('created_at', { ascending: false });
    appeals = (data ?? []) as Array<Record<string, any>>;
  }

  const profileMap = await profilesById([
    ...rows.map((row) => row.reporter_id),
    ...rows.map((row) => row.target_id),
  ]);
  const appealsByReport = new Map<string, Array<Record<string, any>>>();
  for (const appeal of appeals) {
    const key = String(appeal.report_id);
    appealsByReport.set(key, [...(appealsByReport.get(key) ?? []), appeal]);
  }

  return NextResponse.json({
    reports: rows.map((row) => ({
      ...row,
      reporter: profileMap.get(String(row.reporter_id)) ?? null,
      target: row.target_id ? profileMap.get(String(row.target_id)) ?? null : null,
      appeals: appealsByReport.get(String(row.id)) ?? [],
    })),
    staff: Boolean(staff),
  }, { headers: { 'Cache-Control': 'no-store' } });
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

  let targetId: string | null = null;
  const rawTarget = input.target;
  if (isUuid(rawTarget)) targetId = rawTarget;
  let targetRef = input.target_ref ?? null;
  if (!targetId) {
    const username = rawTarget.replace(/^@/, '').trim();
    if (!username) return NextResponse.json({ error: 'target_required' }, { status: 400 });
    const { data: profile } = await admin
      .schema('muzicmania')
      .from('profiles')
      .select('id,username')
      .ilike('username', username)
      .limit(1)
      .maybeSingle();
    if (profile?.id) {
      targetId = String(profile.id);
      targetRef = targetRef ?? `@${profile.username}`;
    } else if (input.target_type === 'user' || input.target_type === 'profile') {
      return NextResponse.json({ error: 'target_not_found' }, { status: 404 });
    } else {
      targetRef = targetRef ?? input.target;
    }
  }
  if (targetId === user.userId) return NextResponse.json({ error: 'self_report' }, { status: 400 });
  if (await isBotAccount(admin, user.userId) || (targetId && await isBotAccount(admin, targetId))) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot oficiales no se pueden denunciar.' }, { status: 403 });
  }

  const { data, error } = await admin.schema('muzicmania').rpc('file_report', {
    p_reporter: user.userId,
    p_target: targetId,
    p_target_type: input.target_type,
    p_target_ref: targetRef,
    p_reason: input.reason,
    p_explanation: input.explanation,
    p_evidence: input.evidence_url || null,
  });

  if (error) {
    const message = typeof error.message === 'string' ? error.message : '';
    if (message.includes('rate_limited')) {
      return NextResponse.json({ error: 'report_rate_limited', message: 'Maximo 10 denuncias por dia.' }, { status: 429 });
    }
    if (message.includes('duplicate_report')) {
      return NextResponse.json({ error: 'duplicate_report', message: 'Ya denunciaste a este usuario por el mismo motivo hoy.' }, { status: 409 });
    }
    if (message.includes('self_report')) {
      return NextResponse.json({ error: 'self_report' }, { status: 400 });
    }
    console.error('[reports] file_report failed', message);
    return NextResponse.json({ error: 'report_create_failed' }, { status: 500 });
  }

  let automod: Awaited<ReturnType<typeof applyReportThreshold>> = null;
  if (targetId && targetId !== user.userId) {
    try {
      automod = await applyReportThreshold(admin, { targetId, reason: input.reason });
    } catch (automodError) {
      console.error('[reports] automod threshold failed', automodError instanceof Error ? automodError.message : String(automodError));
    }
  }
  return NextResponse.json({ ok: true, ...(data ?? {}), automod });
}
