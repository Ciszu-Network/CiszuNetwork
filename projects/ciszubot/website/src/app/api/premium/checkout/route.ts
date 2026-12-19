import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createNowPaymentsProvider } from '@ciszunetwork/payments';
import { ciszubotPlanPriceCents, convertFromUsd, createRateLimiter, currencyRate, normalizeCurrency, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { resolveActiveSiteOriginServer } from '@ciszunetwork/utils/site-routing';
import { getSessionUserId } from '@/lib/auth';
import { adminClient, authenticate } from '@/app/api/auth/2fa/_lib';
import { getCiszubotPremiumState, getCiszubotStatusPayload } from '@/lib/premium/server';
import {
  consumeDiscountUsage,
  quoteDiscountTarget,
  resolveDiscountCandidates,
} from '@ciszunetwork/utils/discounts-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });
const schema = z.object({
  plan_id: z.enum(['gold', 'diamond', 'platinum', 'lifetime']),
  billing_cycle: z.enum(['monthly', 'annual', 'lifetime']),
  idempotency_key: z.string().trim().min(16).max(100),
  currency: z.string().trim().max(8).optional(),
});

function logFailure(stage: string, details: Record<string, string>) {
  console.error(`[ciszubot/premium/checkout] ${stage}`, details);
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
  const discordId = await getSessionUserId();
  if (!discordId) return NextResponse.json({ error: 'no_auth' }, { status: 401 });

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  }

  const { plan_id: planId, billing_cycle: cycle, idempotency_key: idempotencyKey } = parsed.data;
  if ((planId === 'lifetime') !== (cycle === 'lifetime')) {
    return NextResponse.json({ error: 'invalid_cycle' }, { status: 400 });
  }
  const baseAmountCents = ciszubotPlanPriceCents(planId, cycle);
  if (!baseAmountCents) return NextResponse.json({ error: 'plan_not_found' }, { status: 400 });

  const state = await getCiszubotPremiumState(discordId);
  if (state.entitlement.staffBlocked) {
    return NextResponse.json({ error: 'premium_blocked' }, { status: 403 });
  }
  if (!state.flags.crypto) return NextResponse.json({ error: 'crypto_disabled' }, { status: 403 });

  // Si hay sesión CISZU ID, guardamos el UUID para historial; el entitlement vive en Discord ID.
  let ciszUuid: string | null = null;
  try {
    const user = await authenticate(req);
    if (user) ciszUuid = user.userId;
  } catch {
    ciszUuid = null;
  }

  const admin = adminClient() as any;
  const { data: existing, error: existingError } = await admin
    .schema('pagos')
    .from('premium_orders')
    .select('id,status,checkout_url')
    .eq('website', 'ciszubot')
    .eq('user_ref', discordId)
    .eq('idempotency_key', idempotencyKey)
    .maybeSingle();
  if (existingError) {
    logFailure('order lookup failed', { discordId, message: String(existingError.message ?? '').slice(0, 200) });
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }
  if (existing) return existingOrderResponse(existing);

  const discountUser = { userId: ciszUuid, userRef: discordId, email: null };
  const discountTarget = {
    target_type: 'premium_plan',
    target_id: planId,
    target_slug: planId,
    target_key: `${planId}:${cycle}`,
    identifiers: [planId, `${planId}:${cycle}`],
    amount: baseAmountCents / 100,
    currency: 'USD',
    metadata: { plan_id: planId, billing_cycle: cycle, website: 'ciszubot' },
  };
  const discountCandidates = await resolveDiscountCandidates({ website: 'ciszubot', user: discountUser });
  const discountQuote = quoteDiscountTarget(discountCandidates, discountTarget);
  const amountUsdCents = Math.round(discountQuote.final_amount * 100);
  if (!amountUsdCents || amountUsdCents < 1) {
    return NextResponse.json({ error: 'invalid_amount', message: 'El importe final del descuento es inválido.' }, { status: 400 });
  }
  const chargeCurrency = normalizeCurrency(parsed.data.currency);
  const chargeRate = currencyRate(chargeCurrency);
  const chargeCents =
    chargeCurrency === 'USD'
      ? amountUsdCents
      : Math.max(1, Math.round(convertFromUsd(amountUsdCents / 100, chargeCurrency) * 100));

  const publicUrl =
    process.env.NODE_ENV === 'production'
      ? await resolveActiveSiteOriginServer('ciszubot')
      : process.env.CISZUBOT_PUBLIC_URL || process.env.NEXT_PUBLIC_SITE_URL || '';
  if (!publicUrl) {
    return NextResponse.json(
      { error: 'payments_local_disabled', detail: 'Configura CISZUBOT_PUBLIC_URL con una URL pública.' },
      { status: 503 },
    );
  }

  const orderId = randomUUID();
  const { error: insertError } = await admin
    .schema('pagos')
    .from('premium_orders')
    .insert({
      id: orderId,
      website: 'ciszubot',
      user_ref: discordId,
      user_id: ciszUuid,
      plan_id: planId,
      billing_cycle: cycle,
      amount_cents: chargeCents,
      currency: chargeCurrency,
      provider: 'nowpayments',
      status: 'pending',
      idempotency_key: idempotencyKey,
      metadata: {
        discord_id: discordId,
        base_amount_cents: baseAmountCents,
        usd_amount_cents: amountUsdCents,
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
        .eq('website', 'ciszubot')
        .eq('user_ref', discordId)
        .eq('idempotency_key', idempotencyKey)
        .maybeSingle();
      if (!conflictError && conflicted) return existingOrderResponse(conflicted);
    }
    logFailure('order insert failed', { discordId, message: String(insertError.message ?? '').slice(0, 200) });
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }

  if (discountQuote.applied) {
    const consumed = await consumeDiscountUsage({
      website: 'ciszubot',
      user: discountUser,
      target: discountTarget,
      quote: discountQuote,
      orderId,
      metadata: { plan_id: planId, billing_cycle: cycle, discord_id: discordId },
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
      product: `CiszuBot Premium ${planId} (${cycle})`,
      amountUsd: chargeCents / 100,
      currency: chargeCurrency,
      metadata: {
        ipnCallbackUrl: `${publicUrl}/api/webhooks/nowpayments`,
        website: 'ciszubot',
        plan_id: planId,
        billing_cycle: cycle,
        discord_user_id: discordId,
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
      logFailure('order update failed', { discordId, orderId, message: String(updateError.message ?? '').slice(0, 200) });
      await admin
        .schema('pagos')
        .from('premium_orders')
        .update({ status: 'failed', updated_at: new Date().toISOString() })
        .eq('id', orderId);
      return NextResponse.json({ error: 'invoice_failed' }, { status: 502 });
    }
    return NextResponse.json({ order_id: orderId, checkout_url: invoice.checkoutUrl, premium: await getCiszubotStatusPayload(discordId) });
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
