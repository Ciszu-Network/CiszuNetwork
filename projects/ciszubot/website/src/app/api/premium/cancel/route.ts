import { NextRequest, NextResponse } from 'next/server';
import { getSessionUserId } from '@/lib/auth';
import { adminClient } from '@/app/api/auth/2fa/_lib';
import { createRateLimiter } from '@ciszunetwork/utils';
import { getCiszubotStatusPayload } from '@/lib/premium/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });

export async function POST(req: NextRequest) {
  const discordId = await getSessionUserId();
  if (!discordId) return NextResponse.json({ error: 'no_auth' }, { status: 401 });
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
    .eq('website', 'ciszubot')
    .eq('user_ref', discordId)
    .eq('status', 'active');
  if (error) return NextResponse.json({ error: 'cancel_failed' }, { status: 500 });

  return NextResponse.json(await getCiszubotStatusPayload(discordId), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
