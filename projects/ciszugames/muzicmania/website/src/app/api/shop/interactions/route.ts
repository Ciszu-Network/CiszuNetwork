import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { expireTrials } from '@/lib/economy/trials';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });

const ITEM_TABLE = {
  favorite: 'item_favorites',
  save: 'item_saves',
  wish: 'item_wishes',
} as const;

const PACKAGE_TABLE = {
  favorite: 'skin_package_favorites',
  save: 'skin_package_saves',
  wish: 'skin_package_wishes',
} as const;

type InteractionType = 'favorite' | 'save' | 'wish';
type TargetType = 'item' | 'package';

async function safeRows<T>(query: PromiseLike<{ data?: unknown }>): Promise<T[]> {
  try {
    const result = await query;
    return Array.isArray(result?.data) ? (result.data as T[]) : [];
  } catch {
    return [];
  }
}

function buildCounts(
  favoriteRows: unknown,
  saveRows: unknown,
  wishRows: unknown,
  idColumn: 'item_id' | 'package_id',
): Record<string, { favorite_count: number; save_count: number; wish_count: number }> {
  const counts: Record<string, { favorite_count: number; save_count: number; wish_count: number }> = {};
  const bump = (rows: unknown, key: 'favorite_count' | 'save_count' | 'wish_count') => {
    for (const row of (Array.isArray(rows) ? rows : []) as Array<Record<string, unknown>>) {
      const id = String(row?.[idColumn] ?? '');
      if (!id) continue;
      counts[id] = counts[id] ?? { favorite_count: 0, save_count: 0, wish_count: 0 };
      counts[id][key] += 1;
    }
  };
  bump(favoriteRows, 'favorite_count');
  bump(saveRows, 'save_count');
  bump(wishRows, 'wish_count');
  return counts;
}

function idsOf(rows: unknown, idColumn: 'item_id' | 'package_id'): string[] {
  return ((Array.isArray(rows) ? rows : []) as Array<Record<string, unknown>>)
    .map((row) => String(row?.[idColumn] ?? ''))
    .filter(Boolean);
}

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  const admin = adminClient() as any;
  if (user) await expireTrials(admin, user.userId);

  const [
    fav, sav, wis,
    allFav, allSav, allWis,
    pkgFav, pkgSav, pkgWis,
    allPkgFav, allPkgSav, allPkgWis,
  ] = await Promise.all([
    user ? safeRows<{ item_id: string }>(admin.schema('muzicmania').from('item_favorites').select('item_id').eq('user_id', user.userId)) : Promise.resolve([]),
    user ? safeRows<{ item_id: string }>(admin.schema('muzicmania').from('item_saves').select('item_id').eq('user_id', user.userId)) : Promise.resolve([]),
    user ? safeRows<{ item_id: string }>(admin.schema('muzicmania').from('item_wishes').select('item_id').eq('user_id', user.userId)) : Promise.resolve([]),
    safeRows<{ item_id: string }>(admin.schema('muzicmania').from('item_favorites').select('item_id').limit(5000)),
    safeRows<{ item_id: string }>(admin.schema('muzicmania').from('item_saves').select('item_id').limit(5000)),
    safeRows<{ item_id: string }>(admin.schema('muzicmania').from('item_wishes').select('item_id').limit(5000)),
    user ? safeRows<{ package_id: string }>(admin.schema('muzicmania').from('skin_package_favorites').select('package_id').eq('user_id', user.userId)) : Promise.resolve([]),
    user ? safeRows<{ package_id: string }>(admin.schema('muzicmania').from('skin_package_saves').select('package_id').eq('user_id', user.userId)) : Promise.resolve([]),
    user ? safeRows<{ package_id: string }>(admin.schema('muzicmania').from('skin_package_wishes').select('package_id').eq('user_id', user.userId)) : Promise.resolve([]),
    safeRows<{ package_id: string }>(admin.schema('muzicmania').from('skin_package_favorites').select('package_id').limit(5000)),
    safeRows<{ package_id: string }>(admin.schema('muzicmania').from('skin_package_saves').select('package_id').limit(5000)),
    safeRows<{ package_id: string }>(admin.schema('muzicmania').from('skin_package_wishes').select('package_id').limit(5000)),
  ]);

  return NextResponse.json({
    favorites: idsOf(fav, 'item_id'),
    saves: idsOf(sav, 'item_id'),
    wishes: idsOf(wis, 'item_id'),
    counts: buildCounts(allFav, allSav, allWis, 'item_id'),
    package_favorites: idsOf(pkgFav, 'package_id'),
    package_saves: idsOf(pkgSav, 'package_id'),
    package_wishes: idsOf(pkgWis, 'package_id'),
    package_counts: buildCounts(allPkgFav, allPkgSav, allPkgWis, 'package_id'),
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
  const targetId = parsed.data.item_id;
  const type = parsed.data.type as InteractionType;

  let targetType: TargetType | null = null;
  let owned = false;

  const { data: item } = await admin.schema('muzicmania').from('shop_items')
    .select('id').eq('id', targetId).eq('enabled', true).maybeSingle();
  if (item) {
    targetType = 'item';
    const { data: inventory } = await admin.schema('muzicmania').from('user_inventory')
      .select('quantity').eq('user_id', user.userId).eq('item_id', item.id).maybeSingle();
    owned = Number(inventory?.quantity ?? 0) > 0;
  } else {
    const { data: pkg } = await admin.schema('muzicmania').from('skin_packages')
      .select('id').eq('id', targetId).eq('enabled', true).maybeSingle();
    if (!pkg) return NextResponse.json({ error: 'item_not_found' }, { status: 404 });
    targetType = 'package';
    const { data: componentRows } = await admin.schema('muzicmania').from('skin_package_items')
      .select('item_id').eq('package_id', pkg.id);
    const componentIds = ((componentRows ?? []) as Array<{ item_id?: string | null }>)
      .map((row) => String(row.item_id ?? ''))
      .filter(Boolean);
    if (componentIds.length > 0) {
      const { data: invRows } = await admin.schema('muzicmania').from('user_inventory')
        .select('item_id,quantity,acquired_via').eq('user_id', user.userId).in('item_id', componentIds);
      const permanent = new Set(
        ((invRows ?? []) as Array<Record<string, unknown>>)
          .filter((row) => Number(row.quantity ?? 0) > 0 && String(row.acquired_via ?? '') !== 'limited_trial')
          .map((row) => String(row.item_id)),
      );
      owned = componentIds.every((id) => permanent.has(id));
    }
  }

  const isPackage = targetType === 'package';
  const idColumn = isPackage ? 'package_id' : 'item_id';
  const table = isPackage ? PACKAGE_TABLE[type] : ITEM_TABLE[type];
  const onConflict = isPackage ? 'user_id,package_id' : 'user_id,item_id';

  const { data: existing } = await admin.schema('muzicmania').from(table)
    .select(idColumn).eq('user_id', user.userId).eq(idColumn, targetId).maybeSingle();
  const currently = Boolean(existing);
  const desired = typeof parsed.data.enabled === 'boolean' ? parsed.data.enabled : !currently;

  if (desired && type === 'favorite' && !owned) {
    return NextResponse.json({
      error: 'favorite_requires_ownership',
      message: isPackage
        ? 'Solo puedes marcar como favorito un paquete que ya posees completo.'
        : 'Solo puedes marcar como favorito un artículo que ya posees.',
    }, { status: 403 });
  }
  if (!desired && type === 'favorite' && currently && !owned) {
    return NextResponse.json({
      error: 'favorite_locked_until_owned',
      message: isPackage
        ? 'Este favorito se conserva hasta que vuelvas a poseer el paquete completo. No puedes quitarlo por ahora.'
        : 'Este favorito se conserva hasta que vuelvas a poseer el artículo. No puedes quitarlo por ahora.',
    }, { status: 403 });
  }
  if (desired && type === 'wish' && owned) {
    return NextResponse.json({
      error: 'wish_requires_not_owned',
      message: isPackage ? 'Este paquete ya está en tu inventario.' : 'Este artículo ya está en tu inventario.',
    }, { status: 409 });
  }

  if (desired) {
    const { error } = await admin.schema('muzicmania').from(table)
      .upsert({ user_id: user.userId, [idColumn]: targetId }, { onConflict, ignoreDuplicates: true });
    if (error) return NextResponse.json({ error: 'interaction_failed' }, { status: 500 });
  } else {
    const { error } = await admin.schema('muzicmania').from(table)
      .delete().eq('user_id', user.userId).eq(idColumn, targetId);
    if (error) return NextResponse.json({ error: 'interaction_failed' }, { status: 500 });
  }

  const countTables = targetType === 'package' ? PACKAGE_TABLE : ITEM_TABLE;
  const [favCount, saveCount, wishCount] = await Promise.all([
    admin.schema('muzicmania').from(countTables.favorite).select('*', { count: 'exact', head: true }).eq(idColumn, targetId),
    admin.schema('muzicmania').from(countTables.save).select('*', { count: 'exact', head: true }).eq(idColumn, targetId),
    admin.schema('muzicmania').from(countTables.wish).select('*', { count: 'exact', head: true }).eq(idColumn, targetId),
  ]);

  return NextResponse.json({
    ok: true,
    type,
    target_type: targetType,
    enabled: desired,
    owned,
    counts: {
      favorite_count: Number(favCount?.count ?? 0),
      save_count: Number(saveCount?.count ?? 0),
      wish_count: Number(wishCount?.count ?? 0),
    },
  }, { headers: { 'Cache-Control': 'no-store' } });
}
