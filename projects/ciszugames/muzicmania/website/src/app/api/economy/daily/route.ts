import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });
const claimSchema = z.object({ action: z.literal('claim') });

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const admin = adminClient() as any;
  const { data, error } = await admin.schema('muzicmania').rpc('daily_status', { p_user_id: user.userId });
  if (error) return NextResponse.json({ error: 'daily_status_failed' }, { status: 500 });
  const row = Array.isArray(data) ? data[0] : data;
  return NextResponse.json({ daily: row ?? { can_claim: true, streak: 0 } }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, claimSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });

  const admin = adminClient() as any;
  const { data, error } = await admin.schema('muzicmania').rpc('claim_daily', { p_user_id: user.userId });
  if (error) return NextResponse.json({ error: 'daily_claim_failed' }, { status: 500 });
  const row = (Array.isArray(data) ? data[0] : data) as
    | { points?: number; xp?: number; streak?: number; already?: boolean }
    | null;
  const already = Boolean(row?.already);
  const points = already ? 0 : Math.max(0, Number(row?.points ?? 0));
  const xp = already ? 0 : Math.max(0, Number(row?.xp ?? 0));
  const streak = Math.max(0, Number(row?.streak ?? 0));
  if (!already && (points > 0 || xp > 0)) {
    const streakLabel = `${streak} ${streak === 1 ? 'día' : 'días'}`;
    const title = `Recompensa diaria reclamada · racha de ${streakLabel}`;
    const body = [points > 0 ? `+${points.toLocaleString('es-VE')} Beatz` : '', xp > 0 ? `+${xp.toLocaleString('es-VE')} EXP` : ''].filter(Boolean).join(' · ');
    try {
      await admin.schema('muzicmania').from('notifications').insert({
        user_id: user.userId,
        kind: 'achievement',
        title,
        body,
        href: '/missions',
        metadata: { action: 'daily_reward', streak, beatz: points, xp, day: new Date().toISOString().slice(0, 10) },
      });
    } catch {
      /* la notificación nunca bloquea el reclamo */
    }
    void import('@/lib/mobilePush')
      .then(({ sendMobilePush }) => sendMobilePush(admin, user.userId, {
        title,
        body,
        href: '/missions',
        kind: 'achievement',
      }))
      .catch(() => undefined);
  }
  return NextResponse.json({
    daily: row,
    claim: { points, xp, streak, already },
  });
}
