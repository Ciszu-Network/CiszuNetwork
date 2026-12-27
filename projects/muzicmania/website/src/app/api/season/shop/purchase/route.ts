import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../../auth/2fa/_lib';
import { getSeasonForDate } from '@/lib/seasons';
import { buildSeasonContext } from '@/lib/seasonServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 40 });
const schema = z.object({
  item_id: z.string().uuid(),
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
  const season = getSeasonForDate(new Date());
  const { data: item } = await admin.schema('muzicmania')
    .from('shop_items')
    .select('id,slug,enabled,metadata')
    .eq('id', parsed.data.item_id)
    .maybeSingle();
  if (!item) return NextResponse.json({ error: 'item_not_found' }, { status: 404 });
  if (!item.enabled) return NextResponse.json({ error: 'item_not_available' }, { status: 409 });
  const meta = (item.metadata ?? {}) as Record<string, unknown>;
  if (meta.seasonal !== true || Number(meta.season_month) !== season.month) {
    return NextResponse.json({ error: 'item_not_available' }, { status: 409 });
  }

  const key = parsed.data.idempotency_key || `season-shop:${user.userId}:${randomUUID()}`;
  const { data, error } = await admin.schema('muzicmania').rpc('purchase_seasonal_item', {
    p_user_id: user.userId,
    p_item_id: item.id,
    p_idempotency_key: key,
  });
  if (error) {
    const message = String(error.message ?? '');
    if (message.includes('insufficient_season_coins')) return NextResponse.json({ error: 'insufficient_season_coins' }, { status: 409 });
    if (message.includes('already_owned')) return NextResponse.json({ error: 'already_owned' }, { status: 409 });
    if (message.includes('item_not_available') || message.includes('item_not_found')) {
      return NextResponse.json({ error: 'item_not_available' }, { status: 409 });
    }
    return NextResponse.json({ error: 'purchase_failed' }, { status: 500 });
  }
  const result = Array.isArray(data) ? data[0] : data;
  const context = await buildSeasonContext(user.userId);
  return NextResponse.json({ ok: true, result, context }, { headers: { 'Cache-Control': 'no-store' } });
}
