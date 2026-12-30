import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { expireTrials } from '@/lib/economy/trials';
import { getSeasonForDate } from '@/lib/seasons';
import type { ShopItem } from '@/lib/economy/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });

interface PackageRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  price_points: number;
  asset_key: string;
  metadata: Record<string, unknown> | null;
  enabled: boolean;
  sort_order: number;
  skin_package_items?: Array<{
    role: string;
    shop_items?: Record<string, unknown> | null;
  }>;
}

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const admin = adminClient() as any;
  if (user) await expireTrials(admin, user.userId);

  const { data: packages, error } = await admin
    .schema('muzicmania')
    .from('skin_packages')
    .select('id,slug,name,description,rarity,price_points,asset_key,metadata,enabled,sort_order,skin_package_items(role,shop_items(id,slug,name,description,category,rarity,price_points,asset_key,metadata,enabled))')
    .eq('enabled', true)
    .order('sort_order');
  if (error) return NextResponse.json({ error: 'skin_packages_load_failed' }, { status: 500 });

  const owned = new Map<string, { quantity: number; equippedSlot: string | null; acquiredVia: string; trialExpiresAt: string | null }>();
  if (user) {
    const componentIds = Array.from(new Set(((packages ?? []) as PackageRow[]).flatMap((pkg) => (pkg.skin_package_items ?? []).map((entry) => String(entry.shop_items?.id ?? ''))).filter(Boolean)));
    if (componentIds.length > 0) {
      const { data: invRows } = await admin
        .schema('muzicmania')
        .from('user_inventory')
        .select('item_id,quantity,equipped_slot,acquired_via,trial_expires_at')
        .eq('user_id', user.userId)
        .in('item_id', componentIds);
      for (const row of (invRows ?? []) as Array<Record<string, any>>) {
        owned.set(String(row.item_id), {
          quantity: Number(row.quantity ?? 0),
          equippedSlot: row.equipped_slot ? String(row.equipped_slot) : null,
          acquiredVia: String(row.acquired_via ?? ''),
          trialExpiresAt: row.trial_expires_at ? String(row.trial_expires_at) : null,
        });
      }
    }
  }

  const nowMs = Date.now();
  const season = getSeasonForDate(new Date());
  const rows = ((packages ?? []) as PackageRow[]).map((pkg) => {
    const meta = (pkg.metadata ?? {}) as Record<string, unknown>;
    const seasonal = meta.seasonal === true;
    const components: Array<ShopItem & Record<string, any>> = (pkg.skin_package_items ?? [])
      .map((entry) => entry.shop_items)
      .filter((item): item is Record<string, any> => Boolean(item && item.enabled !== false))
      .map((item): ShopItem & Record<string, any> => {
        const inv = owned.get(String(item.id));
        const isTrial = inv?.acquiredVia === 'limited_trial' && inv.trialExpiresAt && Date.parse(inv.trialExpiresAt) > nowMs;
        const permanent = Boolean(inv && inv.quantity > 0 && inv.acquiredVia !== 'limited_trial');
        return {
          ...item,
          owned: permanent || Boolean(isTrial),
          permanent_owned: permanent,
          is_trial: Boolean(isTrial),
          trial_expires_at: isTrial ? inv?.trialExpiresAt ?? null : null,
          quantity: inv?.quantity ?? 0,
          equippedSlot: inv?.equippedSlot ?? null,
        } as ShopItem & Record<string, any>;
      });
    const arrow = components.find((component) => component.category === 'arrow_skin');
    const tail = components.find((component) => component.category === 'tail_skin');
    return {
      id: String(pkg.id),
      slug: String(pkg.slug),
      name: String(pkg.name),
      description: String(pkg.description ?? ''),
      rarity: pkg.rarity,
      price_points: Number(pkg.price_points ?? 0),
      asset_key: String(pkg.asset_key ?? ''),
      metadata: meta,
      enabled: Boolean(pkg.enabled),
      sort_order: Number(pkg.sort_order ?? 0),
      seasonal,
      season_month: seasonal ? Number(meta.season_month ?? 0) : null,
      season_slug: seasonal ? String(meta.season_slug ?? '') : null,
      season_current: !seasonal || Number(meta.season_month ?? 0) === season.month,
      components,
      owned_arrow: Boolean(arrow?.permanent_owned),
      owned_tail: Boolean(tail?.permanent_owned),
      owned: Boolean(arrow?.permanent_owned && tail?.permanent_owned),
    };
  });

  return NextResponse.json({ packages: rows }, { headers: { 'Cache-Control': user ? 'private, no-store' : 'public, max-age=30' } });
}
