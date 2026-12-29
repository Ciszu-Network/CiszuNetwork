import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../../auth/2fa/_lib';
import { executeShopCheckout } from '@/lib/economy/shopCheckout';
import { createPurchaseNotification } from '../../_lib/purchaseNotifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });

const schema = z.object({
  items: z.array(z.object({
    item_id: z.string().uuid(),
    quantity: z.coerce.number().int().min(1).max(999).optional(),
    currency: z.enum(['BEATZ', 'COINS']).optional(),
  })).min(1).max(50),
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
    lines: parsed.data.items.map((line) => ({
      item_id: line.item_id,
      quantity: line.quantity ?? 1,
      currency: line.currency ?? 'BEATZ',
    })),
    source: 'cart',
    idempotencyKey: parsed.data.idempotency_key || `cart:${user.userId}:${globalThis.crypto.randomUUID()}`,
  });
  if (result.status === 200) {
    const body = result.body as {
      order_id?: string | null;
      idempotent?: boolean;
      lines?: Array<{
        item_id?: string;
        slug?: string;
        name?: string;
        category?: string;
        quantity?: number;
      }>;
    };
    const notificationCreated = await createPurchaseNotification({
      admin,
      userId: user.userId,
      orderId: body.order_id ?? null,
      lines: body.lines ?? [],
      source: 'cart',
      idempotent: Boolean(body.idempotent),
    });
    return NextResponse.json({ ...body, notification_created: notificationCreated }, { status: 200 });
  }
  return NextResponse.json(result.body, { status: result.status });
}
