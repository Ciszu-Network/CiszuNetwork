import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });

const patchSchema = z.object({
  auto_cart_pay: z.boolean().optional(),
  cart_persist: z.boolean().optional(),
  show_favorites_public: z.boolean().optional(),
  show_saved_public: z.boolean().optional(),
  wish_ticket_item_id: z.string().uuid().nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, 'empty_update');

const SELECT = 'auto_cart_pay,cart_persist,show_favorites_public,show_saved_public,wish_ticket_item_id';

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const admin = adminClient() as any;
  const { data, error } = await admin.schema('muzicmania').from('profiles').select(SELECT).eq('id', user.userId).maybeSingle();
  if (error) return NextResponse.json({ error: 'preferences_load_failed' }, { status: 500 });
  return NextResponse.json({
    preferences: {
      auto_cart_pay: data?.auto_cart_pay !== false,
      cart_persist: data?.cart_persist !== false,
      show_favorites_public: data?.show_favorites_public !== false,
      show_saved_public: data?.show_saved_public !== false,
      wish_ticket_item_id: data?.wish_ticket_item_id ?? null,
    },
  }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PATCH(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, patchSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });

  const admin = adminClient() as any;
  const update: Record<string, unknown> = {};
  for (const key of ['auto_cart_pay', 'cart_persist', 'show_favorites_public', 'show_saved_public', 'wish_ticket_item_id'] as const) {
    if (parsed.data[key] !== undefined) update[key] = parsed.data[key];
  }
  const { data, error } = await admin.schema('muzicmania').from('profiles')
    .update(update).eq('id', user.userId).select(SELECT).maybeSingle();
  if (error) return NextResponse.json({ error: 'preferences_update_failed' }, { status: 500 });
  if (parsed.data.cart_persist === false) {
    await admin.schema('muzicmania').from('shop_carts').delete().eq('user_id', user.userId);
  }
  return NextResponse.json({
    preferences: {
      auto_cart_pay: data?.auto_cart_pay !== false,
      cart_persist: data?.cart_persist !== false,
      show_favorites_public: data?.show_favorites_public !== false,
      show_saved_public: data?.show_saved_public !== false,
      wish_ticket_item_id: data?.wish_ticket_item_id ?? null,
    },
  }, { headers: { 'Cache-Control': 'no-store' } });
}
