import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { executeShopCheckout } from '@/lib/economy/shopCheckout';
import { createPurchaseNotification } from '../_lib/purchaseNotifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const schema = z.object({
  item_id: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(999).optional(),
  currency: z.enum(['BEATZ', 'COINS']).optional(),
  source: z.enum(['direct', 'cart']).optional(),
  idempotency_key: z.string().trim().min(8).max(160).optional(),
});

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });

  const admin = adminClient() as any;
  const result = await executeShopCheckout({
    admin,
    user: { userId: user.userId, email: user.email ?? null },
    lines: [{
      item_id: parsed.data.item_id,
      quantity: parsed.data.quantity ?? 1,
      currency: parsed.data.currency ?? 'BEATZ',
    }],
    source: parsed.data.source ?? 'direct',
    idempotencyKey: parsed.data.idempotency_key || `shop:${user.userId}:${parsed.data.item_id}:${globalThis.crypto.randomUUID()}`,
  });
  if (result.status !== 200) {
    const body = result.body as { error?: string };
    if (body.error === 'internal_error') {
      console.error('[shop/purchase] failed', { userId: user.userId, message: String((result.body as { message?: string }).message ?? '').slice(0, 200) });
    }
    return NextResponse.json(result.body, { status: result.status });
  }
  const body = result.body as {
    order_id?: string | null;
    idempotent?: boolean;
    lines?: Array<{
      item_id?: string;
      slug?: string;
      name?: string;
      category?: string;
      quantity?: number;
      unit_price_points?: number;
      base_price_points?: number;
      discount?: unknown;
    }>;
  };
  const notificationCreated = await createPurchaseNotification({
    admin,
    userId: user.userId,
    orderId: body.order_id ?? null,
    lines: body.lines ?? [],
    source: parsed.data.source ?? 'direct',
    idempotent: Boolean(body.idempotent),
  });
  const line = body.lines?.[0];
  return NextResponse.json({
    ...result.body,
    price_points: line?.unit_price_points,
    base_price_points: line?.base_price_points,
    discount: line?.discount ?? null,
    notification_created: notificationCreated,
  });
}
