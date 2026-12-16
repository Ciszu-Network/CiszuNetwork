import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createNowPaymentsProvider } from '@ciszunetwork/payments';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { readPaymentFlags } from '@/lib/economy/server';
import {
  getMuzicPlan,
  isMuzicBillingCycle,
  isMuzicPlanId,
  muzicFinalPriceCents,
} from '@/lib/premium/plans';
import { getMuzicPremiumState, getMuzicStatusPayload } from '@/lib/premium/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });
const schema = z.object({
  plan_id: z.string().trim().min(1).max(32),
  billing_cycle: z.string().trim().min(1).max(16),
  idempotency_key: z.string().trim().min(16).max(100),
  promo_code: z.string().trim().max(32).optional().nullable(),
});

function logFailure(stage: string, details: Record<string, string>) {
  console.error(`[muzicmania/premium/checkout] ${stage}`, details);
}

function existingOrderResponse(order: { id: string; status: string; checkout_url: string | null }) {
  if (order.status === 'pending' && order.checkout_url) {
    return NextResponse.json({ order_id: order.id, checkout_url: order.checkout_url });
  }
  if (order.status === 'pending') {
    return NextResponse.json({ error: 'invoice_pending', order_id: order.id }, { status: 409 });
  }
  if (order.status === 'fulfilled') {
    return NextResponse.json({ error: 'already_fulfilled', order_id: order.id }, { status: 409 });
  }
  if (order.status === 'review') {
    return NextResponse.json({ error: 'invoice_review', order_id: order.id }, { status: 409 });
  }
  return NextResponse.json({ error: 'invoice_failed', order_id: order.id }, { status: 409 });
}

export async function POST(req: NextRequest) {
  const flags = readPaymentFlags();
  if (!flags.crypto) return NextResponse.json({ error: 'crypto_disabled' }, { status: 403 });

  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  }

  const planId = parsed.data.plan_id.trim().toLowerCase();
  const cycle = parsed.data.billing_cycle.trim().toLowerCase();
  if (!isMuzicPlanId(planId)) return NextResponse.json({ error: 'plan_not_found' }, { status: 400 });
  if (!isMuzicBillingCycle(cycle)) return NextResponse.json({ error: 'invalid_cycle' }, { status: 400 });
  const plan = getMuzicPlan(planId);
  if (!plan) return NextResponse.json({ error: 'plan_not_found' }, { status: 400 });

  const state = await getMuzicPremiumState(user.userId);
  if (state.entitlement.staffBlocked) {
    return NextResponse.json({ error: 'premium_blocked' }, { status: 403 });
  }

  const admin = adminClient() as any;
  const idempotencyKey = parsed.data.idempotency_key;
  const { data: existing, error: existingError } = await admin
    .schema('pagos')
    .from('premium_orders')
    .select('id,status,checkout_url')
    .eq('website', 'muzicmania')
    .eq('user_ref', user.userId)
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle();
  if (existingError) {
    logFailure('order lookup failed', { userId: user.userId, message: String(existingError.message ?? '').slice(0, 200) });
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }
  if (existing) return existingOrderResponse(existing);

  let promoCode: string | null = null;
  let promoPercent = 0;
  const requestedPromo = (parsed.data.promo_code ?? '').trim().toUpperCase();
  if (requestedPromo) {
    const { data: promo, error: promoError } = await admin
      .schema('muzicmania')
      .from('premium_promos')
      .select('plan,discount_percent,max_uses,used_count,expires_at,active')
      .eq('code', requestedPromo)
      .maybeSingle();
    if (promoError) {
      logFailure('promo lookup failed', { userId: user.userId, message: String(promoError.message ?? '').slice(0, 200) });
      return NextResponse.json({ error: 'internal_error' }, { status: 500 });
    }
    if (!promo || !promo.active) return NextResponse.json({ error: 'promo_invalid' }, { status: 400 });
    if (promo.expires_at && Date.parse(promo.expires_at) <= Date.now()) {
      return NextResponse.json({ error: 'promo_expired' }, { status: 400 });
    }
    if (Number(promo.used_count) >= Number(promo.max_uses)) {
      return NextResponse.json({ error: 'promo_exhausted' }, { status: 400 });
    }
    if (String(promo.plan) !== planId) {
      return NextResponse.json({ error: 'promo_wrong_plan' }, { status: 400 });
    }
    promoCode = requestedPromo;
    promoPercent = Number(promo.discount_percent) || 0;
  }

  const amountCents = muzicFinalPriceCents(planId, cycle, promoPercent);
  if (!amountCents || amountCents < 1) {
    return NextResponse.json({ error: 'plan_not_found' }, { status: 400 });
  }

  const publicUrl =
    process.env.MUZICMANIA_PUBLIC_URL ||
    (process.env.NODE_ENV === 'production' ? 'https://muzicmania.vercel.app' : '');
  if (!publicUrl) {
    return NextResponse.json(
      { error: 'payments_local_disabled', detail: 'Configura MUZICMANIA_PUBLIC_URL con una URL pública.' },
      { status: 503 },
    );
  }

  const orderId = randomUUID();
  const { error: insertError } = await admin
    .schema('pagos')
    .from('premium_orders')
    .insert({
      id: orderId,
      website: 'muzicmania',
      user_ref: user.userId,
      user_id: user.userId,
      plan_id: planId,
      billing_cycle: cycle,
      amount_cents: amountCents,
      currency: 'USD',
      provider: 'nowpayments',
      status: 'pending',
      idempotency_key: idempotencyKey,
      promo_code: promoCode,
      metadata: { email: user.email || null, promo_percent: promoPercent },
    });
  if (insertError) {
    if (insertError.code === '23505') {
      const { data: conflicted, error: conflictError } = await admin
        .schema('pagos')
        .from('premium_orders')
        .select('id,status,checkout_url')
        .eq('website', 'muzicmania')
        .eq('user_ref', user.userId)
        .eq('idempotency_key', idempotencyKey)
        .maybeSingle();
      if (!conflictError && conflicted) return existingOrderResponse(conflicted);
    }
    logFailure('order insert failed', { userId: user.userId, message: String(insertError.message ?? '').slice(0, 200) });
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }

  try {
    const provider = createNowPaymentsProvider();
    const invoice = await provider.createInvoice({
      id: orderId,
      product: `MuzicMania Premium ${plan.name} (${cycle})`,
      amountUsd: amountCents / 100,
      currency: 'USD',
      customerEmail: user.email || undefined,
      metadata: {
        ipnCallbackUrl: `${publicUrl}/api/webhooks/nowpayments`,
        website: 'muzicmania',
        plan_id: planId,
        billing_cycle: cycle,
        promo_code: promoCode,
      },
      successUrl: `${publicUrl}/premium?payment=success&order=${orderId}`,
      cancelUrl: `${publicUrl}/premium?payment=cancel&order=${orderId}`,
    });
    if (!invoice.checkoutUrl) throw new Error('checkout_url_missing');

    const { error: updateError } = await admin
      .schema('pagos')
      .from('premium_orders')
      .update({
        provider: invoice.provider,
        provider_order_id: invoice.providerOrderId ?? null,
        checkout_url: invoice.checkoutUrl,
        updated_at: new Date().toISOString(),
      })
      .eq('id', orderId);
    if (updateError) {
      logFailure('order update failed', { userId: user.userId, orderId, message: String(updateError.message ?? '').slice(0, 200) });
      await admin
        .schema('pagos')
        .from('premium_orders')
        .update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('id', orderId);
      return NextResponse.json({ error: 'invoice_failed' }, { status: 502 });
    }
    return NextResponse.json({
      order_id: orderId,
      checkout_url: invoice.checkoutUrl,
      premium: await getMuzicStatusPayload(user.userId),
    });
  } catch (error) {
    logFailure('provider invoice failed', { orderId, message: String((error as Error)?.message ?? '').slice(0, 200) });
    await admin
      .schema('pagos')
      .from('premium_orders')
      .update({ status: 'failed', updated_at: new Date().toISOString() })
      .eq('id', orderId);
    const message = error instanceof Error && error.name === 'PaymentNotConfiguredError'
      ? 'payment_not_configured'
      : 'invoice_failed';
    return NextResponse.json({ error: message }, { status: message === 'payment_not_configured' ? 503 : 502 });
  }
}
