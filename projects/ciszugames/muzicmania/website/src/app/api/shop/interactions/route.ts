import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { expireTrials } from '@/lib/economy/trials';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });

const TABLE = {
  favorite: 'item_favorites',
  save: 'item_saves',
  wish: 'item_wishes',
} as const;

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  const admin = adminClient() as any;
  if (user) await expireTrials(admin, user.userId);
  const [fav, sav, wis, allFav, allSav, allWis] = await Promise.all([
    user ? admin.schema('muzicmania').from('item_favorites').select('item_id').eq('user_id', user.userId) : Promise.resolve({ data: [] }),
    user ? admin.schema('muzicmania').from('item_saves').select('item_id').eq('user_id', user.userId) : Promise.resolve({ data: [] }),
    user ? admin.schema('muzicmania').from('item_wishes').select('item_id').eq('user_id', user.userId) : Promise.resolve({ data: [] }),
    admin.schema('muzicmania').from('item_favorites').select('item_id').limit(5000),
    admin.schema('muzicmania').from('item_saves').select('item_id').limit(5000),
    admin.schema('muzicmania').from('item_wishes').select('item_id').limit(5000),
  ]);
  const counts: Record<string, { favorite_count: number; save_count: number; wish_count: number }> = {};
  const bump = (rows: unknown, key: 'favorite_count' | 'save_count' | 'wish_count') => {
    for (const row of (Array.isArray(rows) ? rows : []) as Array<{ item_id?: string }>) {
      const id = String(row.item_id ?? '');
      if (!id) continue;
      counts[id] = counts[id] ?? { favorite_count: 0, save_count: 0, wish_count: 0 };
      counts[id][key] += 1;
    }
  };
  bump(allFav?.data, 'favorite_count');
  bump(allSav?.data, 'save_count');
  bump(allWis?.data, 'wish_count');
  return NextResponse.json({
    favorites: (fav?.data ?? []).map((row: any) => String(row.item_id)),
    saves: (sav?.data ?? []).map((row: any) => String(row.item_id)),
    wishes: (wis?.data ?? []).map((row: any) => String(row.item_id)),
    counts,
  }, { headers: { 'Cache-Control': 'no-store' } });
}

const postSchema = z.object({
  item_id: z.string().uuid(),
  type: z.enum(['favorite', 'save', 'wish']),
  enabled: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, postSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });

  const admin = adminClient() as any;
  await expireTrials(admin, user.userId);
  const { data: item } = await admin.schema('muzicmania').from('shop_items')
    .select('id').eq('id', parsed.data.item_id).eq('enabled', true).maybeSingle();
  if (!item) return NextResponse.json({ error: 'item_not_found' }, { status: 404 });

  const { data: inventory } = await admin.schema('muzicmania').from('user_inventory')
    .select('quantity').eq('user_id', user.userId).eq('item_id', item.id).maybeSingle();
  const owned = Number(inventory?.quantity ?? 0) > 0;
  const table = TABLE[parsed.data.type];
  const { data: existing } = await admin.schema('muzicmania').from(table)
    .select('item_id').eq('user_id', user.userId).eq('item_id', item.id).maybeSingle();
  const currently = Boolean(existing);
  const desired = typeof parsed.data.enabled === 'boolean' ? parsed.data.enabled : !currently;

  if (desired && parsed.data.type === 'favorite' && !owned) {
    return NextResponse.json({ error: 'favorite_requires_ownership', message: 'Solo puedes marcar como favorito un artículo que ya posees.' }, { status: 403 });
  }
  if (!desired && parsed.data.type === 'favorite' && currently && !owned) {
    return NextResponse.json({
      error: 'favorite_locked_until_owned',
      message: 'Este favorito se conserva hasta que vuelvas a poseer el artículo. No puedes quitarlo por ahora.',
    }, { status: 403 });
  }
  if (desired && parsed.data.type === 'wish' && owned) {
    return NextResponse.json({ error: 'wish_requires_not_owned', message: 'Este artículo ya está en tu inventario.' }, { status: 409 });
  }
  if (desired && parsed.data.type === 'favorite' && currently) {
    // los favoritos de un artículo ya poseído se conservan
  }

  if (desired) {
    const { error } = await admin.schema('muzicmania').from(table)
      .upsert({ user_id: user.userId, item_id: item.id }, { onConflict: 'user_id,item_id', ignoreDuplicates: true });
    if (error) return NextResponse.json({ error: 'interaction_failed' }, { status: 500 });
  } else {
    const { error } = await admin.schema('muzicmania').from(table)
      .delete().eq('user_id', user.userId).eq('item_id', item.id);
    if (error) return NextResponse.json({ error: 'interaction_failed' }, { status: 500 });
  }

  const [favCount, saveCount, wishCount] = await Promise.all([
    admin.schema('muzicmania').from('item_favorites').select('*', { count: 'exact', head: true }).eq('item_id', item.id),
    admin.schema('muzicmania').from('item_saves').select('*', { count: 'exact', head: true }).eq('item_id', item.id),
    admin.schema('muzicmania').from('item_wishes').select('*', { count: 'exact', head: true }).eq('item_id', item.id),
  ]);

  return NextResponse.json({
    ok: true,
    type: parsed.data.type,
    enabled: desired,
    owned,
    counts: {
      favorite_count: Number(favCount?.count ?? 0),
      save_count: Number(saveCount?.count ?? 0),
      wish_count: Number(wishCount?.count ?? 0),
    },
  }, { headers: { 'Cache-Control': 'no-store' } });
}
