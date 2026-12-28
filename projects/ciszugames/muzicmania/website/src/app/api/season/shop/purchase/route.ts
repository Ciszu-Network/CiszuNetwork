import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../../auth/2fa/_lib';
import { buildSeasonContext } from '@/lib/seasonServer';
import { executeShopCheckout } from '@/lib/economy/shopCheckout';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 40 });
const schema = z.object({
  item_id: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(999).optional(),
  idempotency_key: z.string().trim().min(8).max(100).optional(),
});

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });

  const admin = adminClient() as any;
  const key = parsed.data.idempotency_key || `season-shop:${user.userId}:${randomUUID()}`;
  const result = await executeShopCheckout({
    admin,
    user: { userId: user.userId, email: user.email ?? null },
    lines: [{ item_id: parsed.data.item_id, quantity: parsed.data.quantity ?? 1, currency: 'COINS' }],
    source: 'direct',
    idempotencyKey: key,
  });
  if (result.status !== 200) return NextResponse.json(result.body, { status: result.status });
  const context = await buildSeasonContext(user.userId);
  const body = result.body as { order_id?: string; season_balance?: number; season_key?: string };
  return NextResponse.json({
    ok: true,
    result: {
      item_id: parsed.data.item_id,
      season_balance: body.season_balance,
      season_key: body.season_key,
      order_id: body.order_id,
    },
    context,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
