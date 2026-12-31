import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { expireTrials } from '@/lib/economy/trials';
import { resolveAgendaContext } from '@/lib/agendaServer';
import type { ShopCreator, ShopItem } from '@/lib/economy/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });

const OFFICIAL_MUZICMANIA: ShopCreator = {
  id: null,
  name: 'MuzicMania',
  username: 'muzicmania',
  avatar_url: null,
  verified: true,
};

interface ComponentRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  price_points: number;
  asset_key: string;
  metadata: Record<string, unknown> | null;
  enabled: boolean;
  publisher_user_id?: string | null;
  publisher_name?: string | null;
  publisher_verified?: boolean | null;
  author_user_id?: string | null;
  author_name?: string | null;
  author_verified?: boolean | null;
}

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
    shop_items?: ComponentRow | null;
  }>;
}

interface ProfileRow {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  email_verified: boolean | null;
  role: string | null;
}

type CreatorRole = 'publisher' | 'author';

function rowsOf<T>(result: { data?: unknown } | undefined | null): T[] {
  return Array.isArray(result?.data) ? (result!.data as T[]) : [];
}

function countByKey(rows: unknown, key: 'item_id' | 'package_id'): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of (Array.isArray(rows) ? rows : []) as Array<Record<string, unknown>>) {
    const id = String(row?.[key] ?? '');
    if (!id) continue;
    map.set(id, (map.get(id) ?? 0) + 1);
  }
  return map;
}

function idSet(rows: unknown, key: 'item_id' | 'package_id'): Set<string> {
  return new Set(((Array.isArray(rows) ? rows : []) as Array<Record<string, unknown>>).map((row) => String(row?.[key] ?? '')).filter(Boolean));
}

function buildCreator(
  item: Pick<ComponentRow, 'publisher_user_id' | 'publisher_name' | 'publisher_verified' | 'author_user_id' | 'author_name' | 'author_verified'>,
  role: CreatorRole,
  profiles: Map<string, ProfileRow>,
  official: ProfileRow | null,
): ShopCreator {
  const id = role === 'publisher' ? item.publisher_user_id : item.author_user_id;
  const explicitName = role === 'publisher' ? item.publisher_name : item.author_name;
  const verifiedFlag = role === 'publisher' ? item.publisher_verified : item.author_verified;
  const profile = (id ? profiles.get(id) : null) ?? (explicitName === 'MuzicMania' || !id ? official : null);
  const name = explicitName?.trim() || profile?.display_name || profile?.username || 'MuzicMania';
  const username = profile?.username ?? (name.toLowerCase() === 'muzicmania' ? 'muzicmania' : null);
  const roleKey = String(profile?.role ?? '').toLowerCase();
  const verified = Boolean(verifiedFlag || profile?.email_verified || ['owner', 'admin', 'staff'].includes(roleKey) || username === 'muzicmania');
  return {
    id: profile?.id ?? id ?? null,
    name,
    username,
    avatar_url: profile?.avatar_url ?? null,
    verified,
  };
}

function hasExplicitCreator(
  item: Pick<ComponentRow, 'publisher_user_id' | 'publisher_name' | 'publisher_verified' | 'author_user_id' | 'author_name' | 'author_verified'> | null | undefined,
  role: CreatorRole,
): boolean {
  if (!item) return false;
  const id = role === 'publisher' ? item.publisher_user_id : item.author_user_id;
  const name = role === 'publisher' ? item.publisher_name : item.author_name;
  const verified = role === 'publisher' ? item.publisher_verified : item.author_verified;
  return Boolean(id || name?.trim() || verified);
}

function normalizeCreatorValue(raw: unknown): Partial<ShopCreator> | null {
  if (typeof raw === 'string') {
    const name = raw.trim();
    return name ? { name } : null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = typeof obj.name === 'string'
    ? obj.name.trim()
    : typeof obj.display_name === 'string'
      ? obj.display_name.trim()
      : '';
  const username = typeof obj.username === 'string' ? obj.username.trim() : '';
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : null;
  const avatar = typeof obj.avatar_url === 'string' ? obj.avatar_url : null;
  const verified = typeof obj.verified === 'boolean' ? obj.verified : undefined;
  if (!name && !username && !id) return null;
  return {
    id,
    name: name || username || 'MuzicMania',
    username: username || null,
    avatar_url: avatar,
    verified,
  };
}

function buildMetaCreator(
  meta: Record<string, unknown>,
  role: CreatorRole,
  profiles: Map<string, ProfileRow>,
  official: ProfileRow | null,
): ShopCreator | null {
  const nested = meta.creators && typeof meta.creators === 'object' ? (meta.creators as Record<string, unknown>) : null;
  const direct = normalizeCreatorValue(meta[role] ?? meta[`${role}_creator`] ?? nested?.[role]);
  const flatIdRaw = meta[`${role}_user_id`];
  const flatId = typeof flatIdRaw === 'string' && flatIdRaw.trim() ? flatIdRaw.trim() : null;
  const flatNameRaw = meta[`${role}_name`];
  const flatName = typeof flatNameRaw === 'string' ? flatNameRaw.trim() : '';
  const flatVerified = typeof meta[`${role}_verified`] === 'boolean' ? Boolean(meta[`${role}_verified`]) : undefined;
  if (!direct && !flatId && !flatName) return null;

  const id = direct?.id ?? flatId ?? null;
  const profile = (id ? profiles.get(id) : null) ?? (flatName === 'MuzicMania' ? official : null);
  const name = direct?.name?.trim() || flatName || profile?.display_name || profile?.username || 'MuzicMania';
  const username = direct?.username || profile?.username || (name.toLowerCase() === 'muzicmania' ? 'muzicmania' : null);
  const roleKey = String(profile?.role ?? '').toLowerCase();
  const verified = Boolean(
    direct?.verified
    || flatVerified
    || profile?.email_verified
    || ['owner', 'admin', 'staff'].includes(roleKey)
    || username === 'muzicmania',
  );
  return {
    id: profile?.id ?? id,
    name,
    username,
    avatar_url: direct?.avatar_url ?? profile?.avatar_url ?? null,
    verified,
  };
}

async function safeRows<T>(query: PromiseLike<{ data?: unknown }>): Promise<T[]> {
  try {
    return rowsOf<T>(await query);
  } catch {
    return [];
  }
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
    .select('id,slug,name,description,rarity,price_points,asset_key,metadata,enabled,sort_order,skin_package_items(role,shop_items(id,slug,name,description,category,rarity,price_points,asset_key,metadata,enabled,publisher_user_id,publisher_name,publisher_verified,author_user_id,author_name,author_verified))')
    .eq('enabled', true)
    .order('sort_order');
  if (error) return NextResponse.json({ error: 'skin_packages_load_failed' }, { status: 500 });

  const packageRows = (packages ?? []) as PackageRow[];
  const rawComponents = packageRows.flatMap((pkg) => (pkg.skin_package_items ?? [])
    .map((entry) => entry.shop_items)
    .filter((item): item is ComponentRow => Boolean(item && item.enabled !== false)));
  const componentIds = Array.from(new Set(rawComponents.map((item) => String(item.id)).filter(Boolean)));

  const owned = new Map<string, { quantity: number; equippedSlot: string | null; acquiredVia: string; trialExpiresAt: string | null }>();
  const inventoryPromise = user && componentIds.length > 0
    ? admin
      .schema('muzicmania')
      .from('user_inventory')
      .select('item_id,quantity,equipped_slot,acquired_via,trial_expires_at')
      .eq('user_id', user.userId)
      .in('item_id', componentIds)
    : Promise.resolve({ data: [] });

  const [
    invRes,
    pkgFav, pkgSav, pkgWis,
    minePkgFav, minePkgSav, minePkgWis,
    itemFav, itemSav, itemWis,
    mineItemFav, mineItemSav, mineItemWis,
  ] = await Promise.all([
    inventoryPromise,
    safeRows<{ package_id: string }>(admin.schema('muzicmania').from('skin_package_favorites').select('package_id').limit(5000)),
    safeRows<{ package_id: string }>(admin.schema('muzicmania').from('skin_package_saves').select('package_id').limit(5000)),
    safeRows<{ package_id: string }>(admin.schema('muzicmania').from('skin_package_wishes').select('package_id').limit(5000)),
    user ? safeRows<{ package_id: string }>(admin.schema('muzicmania').from('skin_package_favorites').select('package_id').eq('user_id', user.userId)) : Promise.resolve([]),
    user ? safeRows<{ package_id: string }>(admin.schema('muzicmania').from('skin_package_saves').select('package_id').eq('user_id', user.userId)) : Promise.resolve([]),
    user ? safeRows<{ package_id: string }>(admin.schema('muzicmania').from('skin_package_wishes').select('package_id').eq('user_id', user.userId)) : Promise.resolve([]),
    safeRows<{ item_id: string }>(admin.schema('muzicmania').from('item_favorites').select('item_id').limit(5000)),
    safeRows<{ item_id: string }>(admin.schema('muzicmania').from('item_saves').select('item_id').limit(5000)),
    safeRows<{ item_id: string }>(admin.schema('muzicmania').from('item_wishes').select('item_id').limit(5000)),
    user ? safeRows<{ item_id: string }>(admin.schema('muzicmania').from('item_favorites').select('item_id').eq('user_id', user.userId)) : Promise.resolve([]),
    user ? safeRows<{ item_id: string }>(admin.schema('muzicmania').from('item_saves').select('item_id').eq('user_id', user.userId)) : Promise.resolve([]),
    user ? safeRows<{ item_id: string }>(admin.schema('muzicmania').from('item_wishes').select('item_id').eq('user_id', user.userId)) : Promise.resolve([]),
  ]);

  for (const row of rowsOf<Record<string, any>>(invRes)) {
    owned.set(String(row.item_id), {
      quantity: Number(row.quantity ?? 0),
      equippedSlot: row.equipped_slot ? String(row.equipped_slot) : null,
      acquiredVia: String(row.acquired_via ?? ''),
      trialExpiresAt: row.trial_expires_at ? String(row.trial_expires_at) : null,
    });
  }

  const myPkgFavorites = idSet(minePkgFav, 'package_id');
  const myPkgSaves = idSet(minePkgSav, 'package_id');
  const myPkgWishes = idSet(minePkgWis, 'package_id');
  const pkgFavoriteCounts = countByKey(pkgFav, 'package_id');
  const pkgSaveCounts = countByKey(pkgSav, 'package_id');
  const pkgWishCounts = countByKey(pkgWis, 'package_id');

  const myItemFavorites = idSet(mineItemFav, 'item_id');
  const myItemSaves = idSet(mineItemSav, 'item_id');
  const myItemWishes = idSet(mineItemWis, 'item_id');
  const itemFavoriteCounts = countByKey(itemFav, 'item_id');
  const itemSaveCounts = countByKey(itemSav, 'item_id');
  const itemWishCounts = countByKey(itemWis, 'item_id');

  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const profileIds = new Set<string>();
  for (const item of rawComponents) {
    if (item.publisher_user_id) profileIds.add(String(item.publisher_user_id));
    if (item.author_user_id) profileIds.add(String(item.author_user_id));
  }
  for (const pkg of packageRows) {
    const meta = (pkg.metadata ?? {}) as Record<string, unknown>;
    for (const key of ['publisher_user_id', 'author_user_id']) {
      const value = meta[key];
      if (typeof value === 'string' && uuidPattern.test(value)) profileIds.add(value);
    }
    const nested = meta.creators && typeof meta.creators === 'object' ? (meta.creators as Record<string, unknown>) : null;
    for (const role of ['publisher', 'author'] as const) {
      const direct = normalizeCreatorValue(meta[role] ?? meta[`${role}_creator`] ?? nested?.[role]);
      if (direct?.id && uuidPattern.test(direct.id)) profileIds.add(direct.id);
    }
  }

  const [profilesRes, officialRes] = await Promise.all([
    profileIds.size > 0
      ? admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url,email_verified,role').in('id', Array.from(profileIds))
      : Promise.resolve({ data: [] }),
    admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url,email_verified,role').eq('username', 'muzicmania').maybeSingle(),
  ]);
  const profiles = new Map<string, ProfileRow>(rowsOf<ProfileRow>(profilesRes).map((profile) => [profile.id, profile]));
  const official = (officialRes?.data as ProfileRow | null) ?? null;

  const nowMs = Date.now();
  const season = (await resolveAgendaContext(new Date(), user?.userId ?? null)).season;
  const rows = packageRows.map((pkg) => {
    const meta = (pkg.metadata ?? {}) as Record<string, unknown>;
    const seasonal = meta.seasonal === true;
    const rawPkgComponents = (pkg.skin_package_items ?? [])
      .map((entry) => entry.shop_items)
      .filter((item): item is ComponentRow => Boolean(item && item.enabled !== false));

    const components: Array<ShopItem & Record<string, any>> = rawPkgComponents.map((item) => {
      const inv = owned.get(String(item.id));
      const isTrial = inv?.acquiredVia === 'limited_trial' && inv.trialExpiresAt && Date.parse(inv.trialExpiresAt) > nowMs;
      const permanent = Boolean(inv && inv.quantity > 0 && inv.acquiredVia !== 'limited_trial');
      const basePrice = Number(item.price_points ?? 0);
      return {
        ...item,
        owned: permanent || Boolean(isTrial),
        permanent_owned: permanent,
        is_trial: Boolean(isTrial),
        trial_expires_at: isTrial ? inv?.trialExpiresAt ?? null : null,
        quantity: inv?.quantity ?? 0,
        equippedSlot: inv?.equippedSlot ?? null,
        base_price_points: basePrice,
        effective_price_points: basePrice,
        list_price_points: basePrice,
        fake_promo: false,
        discount: null,
        favorite_count: itemFavoriteCounts.get(String(item.id)) ?? 0,
        save_count: itemSaveCounts.get(String(item.id)) ?? 0,
        wish_count: itemWishCounts.get(String(item.id)) ?? 0,
        is_favorite: myItemFavorites.has(String(item.id)),
        is_saved: myItemSaves.has(String(item.id)),
        is_wished: myItemWishes.has(String(item.id)),
        publisher: buildCreator(item, 'publisher', profiles, official),
        author: buildCreator(item, 'author', profiles, official),
      } as ShopItem & Record<string, any>;
    });

    const arrow = components.find((component) => component.category === 'arrow_skin');
    const tail = components.find((component) => component.category === 'tail_skin');
    const rawArrow = rawPkgComponents.find((component) => component.category === 'arrow_skin') ?? null;
    const rawTail = rawPkgComponents.find((component) => component.category === 'tail_skin') ?? null;

    const resolveCreator = (role: CreatorRole): ShopCreator => {
      const fromMeta = buildMetaCreator(meta, role, profiles, official);
      if (fromMeta) return fromMeta;
      if (rawArrow && hasExplicitCreator(rawArrow, role)) return buildCreator(rawArrow, role, profiles, official);
      if (rawTail && hasExplicitCreator(rawTail, role)) return buildCreator(rawTail, role, profiles, official);
      if (rawArrow) return buildCreator(rawArrow, role, profiles, official);
      if (rawTail) return buildCreator(rawTail, role, profiles, official);
      return OFFICIAL_MUZICMANIA;
    };

    const effectivePrice = Number(pkg.price_points ?? 0);
    const listPrice = components.reduce((sum, component) => sum + Number(component.price_points ?? 0), 0);
    const savings = Math.max(0, listPrice - effectivePrice);
    const discountPercent = listPrice > effectivePrice && listPrice > 0
      ? Math.max(1, Math.round((savings / listPrice) * 100))
      : 0;
    const packageId = String(pkg.id);

    return {
      id: packageId,
      slug: String(pkg.slug),
      name: String(pkg.name),
      description: String(pkg.description ?? ''),
      rarity: pkg.rarity,
      price_points: effectivePrice,
      base_price_points: listPrice,
      effective_price_points: effectivePrice,
      list_price_points: listPrice,
      savings_points: savings,
      discount_percent: discountPercent,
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
      publisher: resolveCreator('publisher'),
      author: resolveCreator('author'),
      favorite_count: pkgFavoriteCounts.get(packageId) ?? 0,
      save_count: pkgSaveCounts.get(packageId) ?? 0,
      wish_count: pkgWishCounts.get(packageId) ?? 0,
      is_favorite: myPkgFavorites.has(packageId),
      is_saved: myPkgSaves.has(packageId),
      is_wished: myPkgWishes.has(packageId),
    };
  });

  return NextResponse.json({ packages: rows }, { headers: { 'Cache-Control': user ? 'private, no-store' : 'public, max-age=30' } });
}
