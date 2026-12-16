import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { getMuzicStatusPayload } from '@/lib/premium/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const admin = adminClient() as any;
  const nowIso = new Date().toISOString();
  const { error } = await admin
    .schema('pagos')
    .from('premium_subscriptions')
    .update({
      status: 'canceled',
      canceled_at: nowIso,
      current_period_end: nowIso,
      updated_at: nowIso,
    })
    .eq('website', 'muzicmania')
    .eq('user_ref', user.userId)
    .eq('status', 'active');
  if (error) return NextResponse.json({ error: 'cancel_failed' }, { status: 500 });

  return NextResponse.json(await getMuzicStatusPayload(user.userId), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
