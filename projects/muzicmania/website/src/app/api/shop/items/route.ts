import { NextRequest, NextResponse } from 'next/server';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { quoteDiscountTarget, resolveDiscountCandidates } from '@ciszunetwork/utils/discounts-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  const admin = adminClient() as any;
  const { data: items, error } = await admin.schema('muzicmania').from('shop_items')
    .select('id,slug,name,description,category,rarity,price_points,asset_key,metadata')
    .eq('enabled', true).order('sort_order');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let owned = new Map<string, { equippedSlot: string | null; quantity: number; autoUse: boolean }>();
  if (user) {
    const { data: inventory } = await admin.schema('muzicmania').from('user_inventory')
      .select('item_id,equipped_slot,quantity,auto_use').eq('user_id', user.userId);
    owned = new Map(
      (inventory ?? []).map((row: any) => [
        row.item_id,
        {
          equippedSlot: row.equipped_slot,
          quantity: Number(row.quantity ?? 1),
          autoUse: Boolean(row.auto_use),
        },
      ]),
    );
  }

  const discountUser = user ? { userId: user.userId, userRef: user.userId, email: user.email ?? null } : null;
  const candidates = await resolveDiscountCandidates({ website: 'muzicmania', user: discountUser });

  return NextResponse.json({
    items: (items ?? []).map((item: any) => {
      const quote = quoteDiscountTarget(candidates, {
        target_type: 'shop_item',
        target_id: item.id,
        target_slug: item.slug,
        identifiers: [item.id, item.slug],
        amount: Number(item.price_points),
        currency: 'BEATZ',
        metadata: { item_id: item.id, item_slug: item.slug, category: item.category, rarity: item.rarity, website: 'muzicmania' },
      });
      return {
        ...item,
        base_price_points: Number(item.price_points),
        effective_price_points: Math.max(0, Math.round(quote.final_amount)),
        discount: quote.applied
          ? {
              id: quote.applied.id,
              code: quote.applied.code,
              percent: quote.applied.percent,
              reason: quote.applied.reason,
              state: quote.applied.state,
              state_label: quote.applied.state_label,
              discount_amount: quote.discount_amount,
            }
          : null,
        owned: owned.has(item.id),
        quantity: owned.get(item.id)?.quantity ?? 0,
        autoUse: owned.get(item.id)?.autoUse ?? false,
        equippedSlot: owned.get(item.id)?.equippedSlot ?? null,
      };
    }),
  }, { headers: { 'Cache-Control': user ? 'private, no-store' : 'public, s-maxage=300, stale-while-revalidate=1800' } });
}
