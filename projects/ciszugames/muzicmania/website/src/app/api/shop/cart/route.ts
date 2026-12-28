import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });

async function currentUserId(req: NextRequest) {
  const user = await authenticate(req);
  return user?.userId ?? null;
}

export async function GET(req: NextRequest) {
  const userId = await currentUserId(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const admin = adminClient() as any;
  const [{ data: profile }, { data: cart }] = await Promise.all([
    admin.schema('muzicmania').from('profiles').select('cart_persist').eq('id', userId).maybeSingle(),
    admin.schema('muzicmania').from('shop_carts').select('items,updated_at').eq('user_id', userId).maybeSingle(),
  ]);
  const persist = profile?.cart_persist !== false;
  if (!persist) {
    return NextResponse.json({ items: [], persist: false, updated_at: null }, { headers: { 'Cache-Control': 'no-store' } });
  }
  return NextResponse.json({
    items: Array.isArray(cart?.items) ? cart.items : [],
    persist: true,
    updated_at: cart?.updated_at ?? null,
  }, { headers: { 'Cache-Control': 'no-store' } });
}

const lineSchema = z.object({
  item_id: z.string().uuid(),
  quantity: z.coerce.number().int().min(1).max(999).default(1),
  currency: z.enum(['BEATZ', 'COINS']).default('BEATZ'),
  added_at: z.string().optional(),
});
const putSchema = z.object({
  items: z.array(lineSchema).max(50),
});

export async function PUT(req: NextRequest) {
  const userId = await currentUserId(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, putSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });

  const admin = adminClient() as any;
  const { data: profile } = await admin.schema('muzicmania').from('profiles').select('cart_persist').eq('id', userId).maybeSingle();
  if (profile?.cart_persist === false) {
    return NextResponse.json({ saved: false, persist: false, items: [] }, { headers: { 'Cache-Control': 'no-store' } });
  }
  const items = parsed.data.items.map((line) => ({
    item_id: line.item_id,
    quantity: line.quantity,
    currency: line.currency,
    added_at: line.added_at ?? new Date().toISOString(),
  }));
  const { error } = await admin.schema('muzicmania').from('shop_carts').upsert({
    user_id: userId,
    items,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) return NextResponse.json({ error: 'cart_save_failed' }, { status: 500 });
  return NextResponse.json({ saved: true, persist: true, items }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function DELETE(req: NextRequest) {
  const userId = await currentUserId(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const admin = adminClient() as any;
  await admin.schema('muzicmania').from('shop_carts').delete().eq('user_id', userId);
  return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
