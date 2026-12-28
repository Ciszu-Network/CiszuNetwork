import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createNowPaymentsProvider } from '@ciszunetwork/payments';
import { createRateLimiter, parseJsonBody, firstZodMessage, convertFromUsd, currencyRate, normalizeCurrency } from '@ciszunetwork/utils';
import { resolveActiveSiteOriginServer } from '@ciszunetwork/utils/site-routing';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { readPaymentFlags } from '@/lib/economy/server';
import {
  getMuzicPlan,
  isMuzicBillingCycle,
  isMuzicPlanId,
  muzicBasePriceCents,
} from '@/lib/premium/plans';
import { getMuzicPremiumState, getMuzicStatusPayload } from '@/lib/premium/server';
import {
  consumeDiscountUsage,
  quoteDiscountTarget,
  resolveDiscountCandidates,
} from '@ciszunetwork/utils/discounts-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });
const schema = z.object({
  plan_id: z.string().trim().min(1).max(32),
  billing_cycle: z.string().trim().min(1).max(16),
  idempotency_key: z.string().trim().min(16).max(100),
  promo_code: z.string().trim().max(32).optional().nullable(),
  currency: z.string().trim().max(8).optional().nullable(),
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

  const baseAmountCents = muzicBasePriceCents(planId, cycle);
  if (!baseAmountCents || baseAmountCents < 1) {
    return NextResponse.json({ error: 'plan_not_found' }, { status: 400 });
  }

  const publicUrl =
    process.env.NODE_ENV === 'production'
      ? await resolveActiveSiteOriginServer('muzicmania')
      : process.env.MUZICMANIA_PUBLIC_URL || process.env.NEXT_PUBLIC_SITE_URL || '';
  if (!publicUrl) {
    return NextResponse.json(
      { error: 'payments_local_disabled', detail: 'Configura MUZICMANIA_PUBLIC_URL con una URL pública.' },
      { status: 503 },
    );
  }

  const discountUser = { userId: user.userId, userRef: user.userId, email: user.email ?? null };
  const discountTarget = {
    target_type: 'premium_plan',
    target_id: planId,
    target_slug: planId,
    target_key: `${planId}:${cycle}`,
    identifiers: [planId, `${planId}:${cycle}`],
    amount: baseAmountCents / 100,
    currency: 'USD',
    metadata: { plan_id: planId, billing_cycle: cycle, plan_name: plan.name, website: 'muzicmania' },
  };
  const discountCandidates = await resolveDiscountCandidates({ website: 'muzicmania', user: discountUser });
  const discountQuote = quoteDiscountTarget(discountCandidates, discountTarget);
  let amountCents = Math.round(discountQuote.final_amount * 100);
  if (promoPercent > 0) {
    const safeLegacyPromo = Math.max(0, Math.min(90, promoPercent));
    amountCents = Math.round(amountCents * (1 - safeLegacyPromo / 100));
  }
  if (!amountCents || amountCents < 1) {
    return NextResponse.json({ error: 'invalid_amount', message: 'El importe final del descuento es inválido.' }, { status: 400 });
  }
  const chargeCurrency = normalizeCurrency(parsed.data.currency);
  const chargeRate = currencyRate(chargeCurrency);
  const chargeCents = chargeCurrency === 'USD' ? amountCents : Math.max(1, Math.round(convertFromUsd(amountCents / 100, chargeCurrency) * 100));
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
      amount_cents: chargeCents,
      currency: chargeCurrency,
      provider: 'nowpayments',
      status: 'pending',
      idempotency_key: idempotencyKey,
      promo_code: promoCode,
      metadata: {
        email: user.email || null,
        promo_percent: promoPercent,
        base_amount_cents: baseAmountCents,
        usd_amount_cents: amountCents,
        charge_currency: chargeCurrency,
        exchange_rate: chargeRate,
        discount: discountQuote.applied
          ? {
              id: discountQuote.applied.id,
              code: discountQuote.applied.code,
              percent: discountQuote.applied.percent,
              state: discountQuote.applied.state,
              reason: discountQuote.applied.reason,
            }
          : null,
      },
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

  if (discountQuote.applied) {
    const consumed = await consumeDiscountUsage({
      website: 'muzicmania',
      user: discountUser,
      target: discountTarget,
      quote: discountQuote,
      orderId,
      metadata: { plan_id: planId, billing_cycle: cycle, promo_code: promoCode },
    });
    if (!consumed.ok) {
      await admin
        .schema('pagos')
        .from('premium_orders')
        .update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('id', orderId);
      return NextResponse.json({ error: consumed.error, message: consumed.message }, { status: 409 });
    }
  }

  try {
    const provider = createNowPaymentsProvider();
    const invoice = await provider.createInvoice({
      id: orderId,
      product: `MuzicMania Premium ${plan.name} (${cycle})`,
      amountUsd: chargeCents / 100,
      currency: chargeCurrency,
      customerEmail: user.email || undefined,
      metadata: {
        ipnCallbackUrl: `${publicUrl}/api/webhooks/nowpayments`,
        website: 'muzicmania',
        plan_id: planId,
        billing_cycle: cycle,
        promo_code: promoCode,
        display_currency: chargeCurrency,
        discount_code: discountQuote.applied?.code ?? null,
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
