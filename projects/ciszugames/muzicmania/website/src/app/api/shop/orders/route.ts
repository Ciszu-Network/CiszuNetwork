import { NextRequest, NextResponse } from 'next/server';
import { adminClient, authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const admin = adminClient() as any;
  const params = req.nextUrl.searchParams;
  const source = params.get('source');
  const currency = params.get('currency');
  const q = (params.get('q') ?? '').trim().toLowerCase();
  const from = params.get('from');
  const to = params.get('to');
  const sort = params.get('sort') ?? 'date_desc';

  let query = admin.schema('muzicmania').from('shop_orders')
    .select('id,source,currency,status,item_count,total_points,total_coins,created_at')
    .eq('user_id', user.userId)
    .order('created_at', { ascending: sort === 'date_asc' })
    .limit(200);
  if (source === 'direct' || source === 'cart') query = query.eq('source', source);
  if (currency === 'BEATZ' || currency === 'COINS' || currency === 'MIXED') query = query.eq('currency', currency);
  if (from) query = query.gte('created_at', from);
  if (to) query = query.lte('created_at', to);
  const { data: orders, error } = await query;
  if (error) return NextResponse.json({ error: 'shop_orders_load_failed' }, { status: 500 });

  const ids = (orders ?? []).map((order: any) => String(order.id));
  const { data: itemRows } = ids.length
    ? await admin.schema('muzicmania').from('shop_order_items')
        .select('id,order_id,item_id,item_slug,item_name,category,rarity,asset_key,quantity,currency,unit_price_points,unit_price_coins,line_total_points,line_total_coins,list_price_points,discount,created_at')
        .in('order_id', ids)
        .order('id', { ascending: true })
    : { data: [] };
  const byOrder = new Map<string, any[]>();
  for (const row of itemRows ?? []) {
    const list = byOrder.get(String(row.order_id)) ?? [];
    list.push(row);
    byOrder.set(String(row.order_id), list);
  }
  let result = (orders ?? []).map((order: any) => ({
    ...order,
    total_points: Number(order.total_points ?? 0),
    total_coins: Number(order.total_coins ?? 0),
    item_count: Number(order.item_count ?? 0),
    items: byOrder.get(String(order.id)) ?? [],
  }));
  if (q) {
    result = result.filter((order: any) =>
      order.items.some((item: any) =>
        String(item.item_name ?? '').toLowerCase().includes(q) ||
        String(item.item_slug ?? '').toLowerCase().includes(q) ||
        String(item.category ?? '').toLowerCase().includes(q) ||
        String(item.rarity ?? '').toLowerCase().includes(q),
      ),
    );
  }
  if (sort === 'total_asc') result.sort((a: any, b: any) => (a.total_points + a.total_coins) - (b.total_points + b.total_coins));
  if (sort === 'total_desc') result.sort((a: any, b: any) => (b.total_points + b.total_coins) - (a.total_points + a.total_coins));
  return NextResponse.json({ orders: result }, { headers: { 'Cache-Control': 'no-store' } });
}
