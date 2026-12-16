import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUserId } from '@/lib/auth';
import { adminClient } from '@/app/api/auth/2fa/_lib';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { getCiszubotPremiumState, getCiszubotStatusPayload } from '@/lib/premium/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });
const bodySchema = z.object({ premium_enabled: z.boolean() });

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: 'no_auth' }, { status: 401 });
  return NextResponse.json(await getCiszubotStatusPayload(userId), {
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function POST(req: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: 'no_auth' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const parsed = await parseJsonBody(req, bodySchema);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  }

  const admin = adminClient() as any;
  const state = await getCiszubotPremiumState(userId);
  if (!state.entitlement.hasPremium) {
    return NextResponse.json({ error: 'premium_required', premium: state }, { status: 403 });
  }

  const nowIso = new Date().toISOString();
  const { error: upsertError } = await admin
    .schema('ciszubot')
    .from('premium_accounts')
    .upsert(
      {
        user_id: userId,
        plan: state.entitlement.plan,
        status: 'active',
        premium_enabled: parsed.data.premium_enabled,
        current_period_end: state.paid?.current_period_end ?? null,
        provider: state.paid?.provider ?? 'nowpayments',
        updated_at: nowIso,
      },
      { onConflict: 'user_id' },
    );
  if (upsertError) {
    return NextResponse.json({ error: 'account_update_failed' }, { status: 500 });
  }

  if (!parsed.data.premium_enabled) {
    await admin
      .schema('ciszubot')
      .from('premium_guilds')
      .update({
        status: 'inactive',
        activation_id: null,
        deactivated_at: nowIso,
        cooldown_until: new Date(Date.now() + 7 * 86_400_000).toISOString(),
        updated_at: nowIso,
      })
      .eq('user_id', userId)
      .eq('status', 'active');
  }

  return NextResponse.json(await getCiszubotStatusPayload(userId), {
    headers: { 'Cache-Control': 'no-store' },
  });
}
