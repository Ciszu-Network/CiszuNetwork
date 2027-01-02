import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminDb, clientIp, isUuid } from '../../support/_lib';
import { isBotAccount } from '@/lib/botAccounts';
import { expireTrials } from '@/lib/economy/trials';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });

export async function GET(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  if (!isUuid(userId)) return NextResponse.json({ error: 'invalid_user' }, { status: 400 });
  if (!limiter.allow(clientIp(req)).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const admin = adminDb();
  await expireTrials(admin, userId);
  if (await isBotAccount(admin, userId)) {
    return NextResponse.json({ inventory: [], bot: true }, { headers: { 'Cache-Control': 'private, no-store' } });
  }
  const { data: inventory, error } = await admin
    .schema('muzicmania')
    .from('user_inventory')
    .select('item_id,acquired_via,equipped_slot,acquired_at,quantity,auto_use,trial_expires_at')
    .eq('user_id', userId)
    .order('acquired_at', { ascending: false });

  if (error) return NextResponse.json({ error: 'inventory_load_failed' }, { status: 500 });
  const rows = (inventory ?? []) as Array<Record<string, any>>;
  const itemIds = rows.map((row) => String(row.item_id));
  let items: Array<Record<string, any>> = [];
  if (itemIds.length > 0) {
    const { data } = await admin
      .schema('muzicmania')
      .from('shop_items')
      .select('id,slug,name,description,category,rarity,price_points,asset_key,metadata,enabled')
      .in('id', itemIds);
    items = (data ?? []) as Array<Record<string, any>>;
  }
  const itemMap = new Map(items.map((item) => [String(item.id), item]));
  const { data: profileCosmetics } = await admin
    .schema('muzicmania')
    .from('profiles')
    .select('profile_frame,equipped_title,label_skin,label_skin_animated,skin_palettes,skin_loadout,skin_sets')
    .eq('id', userId)
    .maybeSingle();

  return NextResponse.json({
    inventory: rows
      .map((row) => ({ ...row, quantity: Number(row.quantity ?? 1), auto_use: Boolean(row.auto_use), item: itemMap.get(String(row.item_id)) ?? null }))
      .filter((row) => row.item && row.item.category !== 'character_skin' && (row.item.category !== 'booster' || row.quantity > 0)),
    profile: profileCosmetics ?? null,
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
