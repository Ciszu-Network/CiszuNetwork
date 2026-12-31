import { NextRequest, NextResponse } from 'next/server';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { quoteDiscountTarget, resolveDiscountCandidates } from '@ciszunetwork/utils/discounts-server';
import { resolveAgendaContext } from '@/lib/agendaServer';
import { isCreatedRecently, SEASON_NEW_WINDOWS } from '@/lib/seasons';
import { fakeListPrice } from '@/lib/economy/pricing';
import type { ShopCreator } from '@/lib/economy/types';
import { expireTrials, trialMeta } from '@/lib/economy/trials';
import { grantDailyTrialForUser } from '@/lib/economy/dailyTrials';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface ShopRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  rarity: string;
  price_points: number;
  asset_key: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
  publisher_user_id: string | null;
  publisher_name: string | null;
  publisher_verified: boolean | null;
  author_user_id: string | null;
  author_name: string | null;
  author_verified: boolean | null;
}

interface ProfileRow {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  email_verified: boolean | null;
  role: string | null;
}

function countByItem(rows: Array<{ item_id?: string | null }> | null | undefined): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows ?? []) {
    if (!row?.item_id) continue;
    map.set(row.item_id, (map.get(row.item_id) ?? 0) + 1);
  }
  return map;
}

function buildCreator(
  item: ShopRow,
  role: 'publisher' | 'author',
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

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  const admin = adminClient() as any;
  if (user) await grantDailyTrialForUser(admin, user.userId);
  const { data: items, error } = await admin.schema('muzicmania').from('shop_items')
    .select('id,slug,name,description,category,rarity,price_points,asset_key,metadata,created_at,publisher_user_id,publisher_name,publisher_verified,author_user_id,author_name,author_verified')
    .eq('enabled', true).order('sort_order');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let owned = new Map<string, { equippedSlot: string | null; quantity: number; autoUse: boolean; acquiredVia: string; trialExpiresAt: string | null }>();
  let trialTickets = new Map<string, { quantity: number; freeClaimed: boolean; dailyQuantity: number; dailyDay: string | null; dailyUsed: boolean }>();
  const todayUtc = new Date().toISOString().slice(0, 10);
  if (user) {
    await expireTrials(admin, user.userId);
    const [{ data: inventory }, { data: tickets }] = await Promise.all([
      admin.schema('muzicmania').from('user_inventory')
        .select('item_id,equipped_slot,quantity,auto_use,acquired_via,trial_expires_at').eq('user_id', user.userId),
      admin.schema('muzicmania').from('shop_item_trial_tickets')
        .select('item_id,quantity,free_claimed,daily_quantity,daily_day,daily_used').eq('user_id', user.userId),
    ]);
    owned = new Map(
      (inventory ?? []).map((row: any) => [
        row.item_id,
        {
          equippedSlot: row.equipped_slot,
          quantity: Number(row.quantity ?? 1),
          autoUse: Boolean(row.auto_use),
          acquiredVia: String(row.acquired_via ?? ''),
          trialExpiresAt: row.trial_expires_at ? String(row.trial_expires_at) : null,
        },
      ]),
    );
    trialTickets = new Map(
      (tickets ?? []).map((row: any) => [String(row.item_id), {
        quantity: Number(row.quantity ?? 0),
        freeClaimed: Boolean(row.free_claimed),
        dailyQuantity: Number(row.daily_quantity ?? 0),
        dailyDay: row.daily_day ? String(row.daily_day).slice(0, 10) : null,
        dailyUsed: Boolean(row.daily_used),
      }]),
    );
  }

  const [favRes, saveRes, wishRes, mineFavRes, mineSaveRes, mineWishRes] = await Promise.all([
    admin.schema('muzicmania').from('item_favorites').select('item_id'),
    admin.schema('muzicmania').from('item_saves').select('item_id'),
    admin.schema('muzicmania').from('item_wishes').select('item_id'),
    user ? admin.schema('muzicmania').from('item_favorites').select('item_id').eq('user_id', user.userId) : Promise.resolve({ data: [] }),
    user ? admin.schema('muzicmania').from('item_saves').select('item_id').eq('user_id', user.userId) : Promise.resolve({ data: [] }),
    user ? admin.schema('muzicmania').from('item_wishes').select('item_id').eq('user_id', user.userId) : Promise.resolve({ data: [] }),
  ]);
  const favoriteCounts = countByItem(favRes?.data);
  const saveCounts = countByItem(saveRes?.data);
  const wishCounts = countByItem(wishRes?.data);
  const myFavorites = new Set<string>((mineFavRes?.data ?? []).map((row: any) => String(row.item_id)));
  const mySaves = new Set<string>((mineSaveRes?.data ?? []).map((row: any) => String(row.item_id)));
  const myWishes = new Set<string>((mineWishRes?.data ?? []).map((row: any) => String(row.item_id)));

  const rows = (items ?? []) as ShopRow[];
  const profileIds = Array.from(new Set(
    rows.flatMap((item) => [item.publisher_user_id, item.author_user_id]).filter((id): id is string => Boolean(id)),
  ));
  const [profilesRes, officialRes] = await Promise.all([
    profileIds.length ? admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url,email_verified,role').in('id', profileIds) : Promise.resolve({ data: [] }),
    admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url,email_verified,role').eq('username', 'muzicmania').maybeSingle(),
  ]);
  const profiles = new Map<string, ProfileRow>(((profilesRes?.data ?? []) as ProfileRow[]).map((profile) => [profile.id, profile]));
  const official = (officialRes?.data as ProfileRow | null) ?? null;

  const discountUser = user ? { userId: user.userId, userRef: user.userId, email: user.email ?? null } : null;
  const candidates = await resolveDiscountCandidates({ website: 'muzicmania', user: discountUser });

  const season = (await resolveAgendaContext(new Date(), null)).season;
  const nowMs = Date.now();
  const visibleItems = rows.filter((item) => {
    // Personajes bloqueados durante la beta (ni tienda ni inventario).
    if (item.category === 'character_skin') return false;
    // Flechas y estelas se venden juntas como paquetes (tabla skin_packages);
    // sus componentes individuales solo se compran desde el detalle del pack.
    if (item.category === 'arrow_skin' || item.category === 'tail_skin') return false;
    const meta = (item.metadata ?? {}) as Record<string, unknown>;
    // Los cosméticos ganados (staff/racha) no se venden en la tienda.
    if (meta.hidden_from_shop === true || meta.earned === true || meta.grant) return false;
    if (meta.seasonal === true) {
      return Number(meta.season_month) === season.month
        || String(meta.season_slug ?? '') === season.slug
        || String(meta.agenda_key ?? '') === season.seasonKey;
    }
    return true;
  });

  return NextResponse.json({
    season: {
      key: season.seasonKey,
      month: season.month,
      currencyKey: season.currency.key,
      currencyName: season.currency.name,
      icon: season.currency.icon,
      color: season.currency.color,
      path: `/shop?season=${season.slug}`,
    },
    items: visibleItems.map((item) => {
      const quote = quoteDiscountTarget(candidates, {
        target_type: 'shop_item',
        target_id: item.id,
        target_slug: item.slug,
        identifiers: [item.id, item.slug],
        amount: Number(item.price_points),
        currency: 'BEATZ',
        metadata: { item_id: item.id, item_slug: item.slug, category: item.category, rarity: item.rarity, website: 'muzicmania' },
      });
      const meta = (item.metadata ?? {}) as Record<string, unknown>;
      const seasonal = meta.seasonal === true;
      const trial = trialMeta(meta);
      const invRow = owned.get(item.id);
      const trialActive = Boolean(invRow && invRow.acquiredVia === 'limited_trial' && invRow.trialExpiresAt && Date.parse(invRow.trialExpiresAt) > nowMs);
      const permanentOwned = Boolean(invRow && invRow.acquiredVia !== 'limited_trial' && invRow.quantity > 0);
      const ticket = trialTickets.get(item.id);
      const dailyAvailable = ticket && ticket.dailyDay === todayUtc && !ticket.dailyUsed
        ? Math.max(0, Math.min(1, ticket.dailyQuantity))
        : 0;
      const totalTrialTickets = (ticket?.quantity ?? 0) + dailyAvailable;
      const priceCoins = seasonal ? Number(meta.price_coins ?? 0) : null;
      const basePoints = Number(item.price_points);
      const effectivePoints = Math.max(0, Math.round(quote.final_amount));
      const hasRealDiscount = Boolean(quote.applied && effectivePoints < basePoints);
      const fakePromoPoints = !hasRealDiscount && basePoints > 0;
      return {
        ...item,
        seasonal,
        season_month: seasonal ? Number(meta.season_month ?? 0) : null,
        season_slug: seasonal ? String(meta.season_slug ?? '') : null,
        price_coins: priceCoins,
        acquisition: seasonal ? String(meta.acquisition ?? 'pass_premium') : null,
        pass_level: seasonal ? Number(meta.pass_level ?? 0) : null,
        is_stackable: Boolean(meta.stackable) || item.category === 'booster',
        is_new: seasonal
          ? season.month === Number(meta.season_month) && (season.startMs > nowMs ? false : (nowMs - Math.max(season.startMs, Date.UTC(2026, 11, 26)) <= SEASON_NEW_WINDOWS.storeItemDays * 86_400_000)) || isCreatedRecently(item.created_at, SEASON_NEW_WINDOWS.storeItemDays, nowMs)
          : isCreatedRecently(item.created_at, SEASON_NEW_WINDOWS.storeItemDays, nowMs),
        base_price_points: basePoints,
        effective_price_points: effectivePoints,
        list_price_points: hasRealDiscount ? basePoints : (fakePromoPoints ? fakeListPrice(basePoints) : basePoints),
        fake_promo: fakePromoPoints,
        list_price_coins: priceCoins && priceCoins > 0 ? fakeListPrice(priceCoins) : null,
        fake_promo_coins: Boolean(priceCoins && priceCoins > 0),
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
        owned: permanentOwned || trialActive,
        permanent_owned: permanentOwned,
        is_trial: trialActive,
        trial_expires_at: trialActive ? invRow?.trialExpiresAt ?? null : null,
        trial_enabled: trial.trialEnabled,
        trial_hours: trial.trialHours,
        trial_free: false,
        trial_tickets: totalTrialTickets,
        trial_daily: dailyAvailable > 0,
        trial_free_available: false,
        limited_until: seasonal ? season.endAt : (typeof meta.limited_until === 'string' ? meta.limited_until : null),
        quantity: invRow?.quantity ?? 0,
        autoUse: invRow?.autoUse ?? false,
        equippedSlot: invRow?.equippedSlot ?? null,
        favorite_count: favoriteCounts.get(item.id) ?? 0,
        save_count: saveCounts.get(item.id) ?? 0,
        wish_count: wishCounts.get(item.id) ?? 0,
        is_favorite: myFavorites.has(item.id),
        is_saved: mySaves.has(item.id),
        is_wished: myWishes.has(item.id),
        publisher: buildCreator(item, 'publisher', profiles, official),
        author: buildCreator(item, 'author', profiles, official),
      };
    }),
  }, { headers: { 'Cache-Control': user ? 'private, no-store' : 'public, s-maxage=300, stale-while-revalidate=1800' } });
}
