import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { getSeasonForDate } from '@/lib/seasons';
import {
  consumeDiscountUsage,
  quoteDiscountTarget,
  resolveDiscountCandidates,
} from '@ciszunetwork/utils/discounts-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const schema = z.object({
  item_id: z.string().uuid(),
  idempotency_key: z.string().trim().min(8).max(160).optional(),
});

function logFailure(stage: string, details: Record<string, string>) {
  console.error(`[shop/purchase] ${stage}`, details);
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });

  const admin = adminClient() as any;
  const { data: item, error: itemError } = await admin
    .schema('muzicmania')
    .from('shop_items')
    .select('id,slug,name,category,rarity,price_points,metadata')
    .eq('id', parsed.data.item_id)
    .eq('enabled', true)
    .maybeSingle();
  if (itemError) {
    logFailure('item lookup failed', { userId: user.userId, message: String(itemError.message ?? '').slice(0, 200) });
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }
  if (!item) return NextResponse.json({ error: 'item_not_found' }, { status: 404 });
  if (item.category === 'character_skin') {
    return NextResponse.json({ error: 'feature_locked_beta', message: 'Los personajes están bloqueados durante la beta.' }, { status: 403 });
  }
  const itemMeta = (item.metadata ?? {}) as Record<string, unknown>;
  if (itemMeta.seasonal === true) {
    const season = getSeasonForDate(new Date());
    if (Number(itemMeta.season_month) !== season.month) {
      return NextResponse.json({ error: 'item_not_available' }, { status: 409 });
    }
  }

  if (item.category !== 'booster') {
    const { data: owned } = await admin
      .schema('muzicmania')
      .from('user_inventory')
      .select('item_id')
      .eq('user_id', user.userId)
      .eq('item_id', item.id)
      .maybeSingle();
    if (owned) return NextResponse.json({ error: 'already_owned' }, { status: 409 });
  }

  const discountUser = { userId: user.userId, userRef: user.userId, email: user.email ?? null };
  const discountTarget = {
    target_type: 'shop_item',
    target_id: item.id,
    target_slug: item.slug,
    identifiers: [item.id, item.slug],
    amount: Number(item.price_points),
    currency: 'BEATZ',
    metadata: {
      item_id: item.id,
      item_slug: item.slug,
      category: item.category,
      rarity: item.rarity,
      website: 'muzicmania',
    },
  };
  const candidates = await resolveDiscountCandidates({ website: 'muzicmania', user: discountUser });
  const quote = quoteDiscountTarget(candidates, discountTarget);
  const finalPoints = Math.max(0, Math.round(quote.final_amount));
  // Los potenciadores son acumulables: cada compra necesita una clave de
  // idempotencia propia para que el ledger no la trate como repetida.
  const purchaseKey =
    parsed.data.idempotency_key ||
    (item.category === 'booster'
      ? `shop:${user.userId}:${item.id}:${globalThis.crypto.randomUUID()}`
      : `shop:${user.userId}:${item.id}`);

  const { data: wallet } = await admin
    .schema('muzicmania')
    .from('wallets')
    .select('points')
    .eq('user_id', user.userId)
    .maybeSingle();
  if (Number(wallet?.points ?? 0) < finalPoints) {
    return NextResponse.json({ error: 'insufficient_points' }, { status: 409 });
  }

  if (quote.applied) {
    const consumed = await consumeDiscountUsage({
      website: 'muzicmania',
      user: discountUser,
      target: discountTarget,
      quote,
      orderId: null,
      metadata: { item_id: item.id, item_slug: item.slug, idempotency_key: purchaseKey },
    });
    if (!consumed.ok) {
      return NextResponse.json({ error: consumed.error, message: consumed.message }, { status: 409 });
    }
  }

  const { data, error } = await admin.schema('muzicmania').rpc('purchase_item', {
    p_user_id: user.userId,
    p_item_id: item.id,
    p_idempotency_key: purchaseKey,
    p_price_points: quote.applied ? finalPoints : null,
  });
  if (error) {
    const message = typeof error.message === 'string' ? error.message : '';
    if (message.includes('insufficient_points')) return NextResponse.json({ error: 'insufficient_points' }, { status: 409 });
    if (message.includes('item_not_found')) return NextResponse.json({ error: 'item_not_found' }, { status: 404 });
    if (message.includes('already_owned')) return NextResponse.json({ error: 'already_owned' }, { status: 409 });
    logFailure('rpc failed', { userId: user.userId, message: message.slice(0, 200) });
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }
  return NextResponse.json({
    points: Number(data ?? 0),
    price_points: finalPoints,
    base_price_points: Number(item.price_points),
    discount: quote.applied
      ? {
          id: quote.applied.id,
          code: quote.applied.code,
          percent: quote.applied.percent,
          reason: quote.applied.reason,
          state: quote.applied.state,
          discount_amount: quote.discount_amount,
        }
      : null,
  });
}
