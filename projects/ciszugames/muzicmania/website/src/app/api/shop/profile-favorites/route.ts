import { NextRequest, NextResponse } from 'next/server';
import { adminClient } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId');
  if (!userId) return NextResponse.json({ visible: false, items: [] }, { status: 400 });
  const admin = adminClient() as any;
  const [{ data: profile }, { data: privacy }] = await Promise.all([
    admin.schema('muzicmania').from('profiles').select('id,show_favorites_public').eq('id', userId).maybeSingle(),
    admin.schema('public').from('account_privacy').select('visibility').eq('user_id', userId).maybeSingle(),
  ]);
  const visible = Boolean(profile) && profile.show_favorites_public !== false && (privacy?.visibility ?? 'public') === 'public';
  if (!visible) return NextResponse.json({ visible: false, items: [] }, { headers: { 'Cache-Control': 'no-store' } });

  const { data: rows } = await admin.schema('muzicmania').from('item_favorites')
    .select('item_id,created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(40);
  const itemIds = (rows ?? []).map((row: any) => String(row.item_id));
  if (itemIds.length === 0) return NextResponse.json({ visible: true, items: [] }, { headers: { 'Cache-Control': 'no-store' } });
  const { data: items } = await admin.schema('muzicmania').from('shop_items')
    .select('id,slug,name,description,category,rarity,price_points,asset_key,metadata,enabled')
    .in('id', itemIds).eq('enabled', true);
  const map = new Map<string, any>(((items ?? []) as any[]).map((item) => [String(item.id), item]));
  const ordered = itemIds.map((id: string) => map.get(id)).filter(Boolean).map((item: any) => ({
    ...item,
    seasonal: item.metadata?.seasonal === true,
    price_coins: item.metadata?.seasonal === true ? Number(item.metadata?.price_coins ?? 0) : null,
    effective_price_points: Number(item.price_points),
  }));
  return NextResponse.json({ visible: true, items: ordered }, { headers: { 'Cache-Control': 'no-store' } });
}
