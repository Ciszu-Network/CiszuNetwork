import {
  consumeDiscountUsage,
  quoteDiscountTarget,
  resolveDiscountCandidates,
} from '@ciszunetwork/utils/discounts-server';
import type { DiscountQuote } from '@ciszunetwork/utils/discounts';
import { resolveAgendaContext } from '@/lib/agendaServer';
import type { ShopCurrency } from '@/lib/economy/types';

type AgendaSeason = Awaited<ReturnType<typeof resolveAgendaContext>>['season'];
let shopSeasonCache: { at: number; value: AgendaSeason } | null = null;

/** Temporada resuelta y cacheada brevemente para acelerar compras. */
export async function resolveShopSeason(now = Date.now()): Promise<AgendaSeason> {
  if (shopSeasonCache && now - shopSeasonCache.at < 60_000) return shopSeasonCache.value;
  const context = await resolveAgendaContext(new Date(now), null);
  shopSeasonCache = { at: now, value: context.season };
  return context.season;
}

export interface CheckoutInputLine {
  item_id: string;
  quantity: number;
  currency: ShopCurrency;
}

export interface CheckoutResult {
  status: number;
  body: Record<string, unknown>;
}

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
}

function errorBody(error: string, extra: Record<string, unknown> = {}) {
  return { error, ...extra };
}

function mapRpcError(message: string): CheckoutResult {
  const raw = String(message || '');
  if (raw.includes('insufficient_points')) return { status: 409, body: errorBody('insufficient_points') };
  if (raw.includes('insufficient_season_coins')) return { status: 409, body: errorBody('insufficient_coins') };
  if (raw.includes('already_owned')) return { status: 409, body: errorBody('already_owned', { message: 'Ya posees este artículo.' }) };
  if (raw.includes('item_not_found')) return { status: 404, body: errorBody('item_not_found') };
  if (raw.includes('item_not_available')) return { status: 409, body: errorBody('item_not_available') };
  if (raw.includes('feature_locked_beta')) return { status: 403, body: errorBody('feature_locked_beta', { message: 'Los personajes están bloqueados durante la beta.' }) };
  if (raw.includes('invalid_quantity')) return { status: 400, body: errorBody('invalid_quantity') };
  if (raw.includes('coins_not_allowed')) return { status: 400, body: errorBody('coins_not_allowed') };
  if (raw.includes('invalid_price')) return { status: 400, body: errorBody('invalid_price') };
  if (raw.includes('empty_cart')) return { status: 400, body: errorBody('empty_cart') };
  return { status: 500, body: errorBody('internal_error', { message: raw.slice(0, 200) }) };
}

export async function executeShopCheckout(opts: {
  admin: any;
  user: { userId: string; email?: string | null };
  lines: CheckoutInputLine[];
  source: 'direct' | 'cart';
  idempotencyKey: string;
  /** Valida stock, propiedad, saldo y descuentos sin consumirlos ni ejecutar la compra. */
  validateOnly?: boolean;
}): Promise<CheckoutResult> {
  const { admin, user, source, idempotencyKey } = opts;
  if (!opts.lines.length) return { status: 400, body: errorBody('empty_cart') };
  if (opts.lines.length > 50) return { status: 400, body: errorBody('too_many_items') };

  // Normaliza y agrupa líneas repetidas del mismo artículo/moneda.
  const grouped = new Map<string, CheckoutInputLine>();
  for (const raw of opts.lines) {
    const quantity = Math.trunc(Number(raw.quantity) || 0);
    if (!raw.item_id || quantity < 1 || quantity > 999) return { status: 400, body: errorBody('invalid_quantity') };
    if (raw.currency !== 'BEATZ' && raw.currency !== 'COINS') return { status: 400, body: errorBody('invalid_currency') };
    const key = `${raw.item_id}:${raw.currency}`;
    const current = grouped.get(key);
    if (current) current.quantity += quantity;
    else grouped.set(key, { item_id: raw.item_id, quantity, currency: raw.currency });
  }
  const lines = Array.from(grouped.values());
  if (lines.some((line) => line.quantity > 999)) return { status: 400, body: errorBody('invalid_quantity') };

  const itemIds = Array.from(new Set(lines.map((line) => line.item_id)));
  const discountUser = { userId: user.userId, userRef: user.userId, email: user.email ?? null };
  const [itemsResult, season, candidates, inventoryResult, walletResult, seasonWalletsResult] = await Promise.all([
    admin.schema('muzicmania').from('shop_items')
      .select('id,slug,name,description,category,rarity,price_points,asset_key,metadata')
      .in('id', itemIds)
      .eq('enabled', true),
    resolveShopSeason(),
    resolveDiscountCandidates({ website: 'muzicmania', user: discountUser }),
    admin.schema('muzicmania').from('user_inventory').select('item_id,quantity,acquired_via,trial_expires_at').eq('user_id', user.userId).in('item_id', itemIds),
    admin.schema('muzicmania').from('wallets').select('points').eq('user_id', user.userId).maybeSingle(),
    admin.schema('muzicmania').from('season_wallets').select('season_key,balance').eq('user_id', user.userId).limit(24),
  ]);
  const { data: itemsData, error: itemsError } = itemsResult;
  if (itemsError) return { status: 500, body: errorBody('internal_error') };
  const items = new Map<string, ShopRow>(((itemsData ?? []) as ShopRow[]).map((item) => [item.id, item]));
  for (const line of lines) {
    if (!items.has(line.item_id)) return { status: 404, body: errorBody('item_not_found') };
  }

  const inventoryRows = inventoryResult?.data;
  const wallet = walletResult?.data;
  const seasonWallet = (Array.isArray(seasonWalletsResult?.data) ? seasonWalletsResult.data : [])
    .find((row: any) => String(row?.season_key ?? '') === season.seasonKey);
  const owned = new Set<string>((inventoryRows ?? []).filter((row: any) => Number(row.quantity ?? 0) > 0 && String(row.acquired_via ?? '') !== 'limited_trial').map((row: any) => String(row.item_id)));
  const walletPoints = Number(wallet?.points ?? 0);
  const seasonCoins = Number(seasonWallet?.balance ?? 0);

  const rpcLines: Array<Record<string, unknown>> = [];
  const quoteMeta: Array<{
    line: CheckoutInputLine;
    item: ShopRow;
    quote: DiscountQuote;
    effectivePoints: number;
    effectiveCoins: number;
  }> = [];
  let totalPoints = 0;
  let totalCoins = 0;

  for (const line of lines) {
    const item = items.get(line.item_id)!;
    const meta = (item.metadata ?? {}) as Record<string, unknown>;
    const stackable = Boolean(meta.stackable) || item.category === 'booster';
    if (item.category === 'character_skin') {
      return { status: 403, body: errorBody('feature_locked_beta', { message: 'Los personajes están bloqueados durante la beta.' }) };
    }
    if (meta.seasonal === true && Number(meta.season_month) !== season.month && String(meta.season_slug ?? '') !== season.slug && String(meta.agenda_key ?? '') !== season.seasonKey) {
      return { status: 409, body: errorBody('item_not_available') };
    }
    if (!stackable) {
      if (line.quantity > 1) return { status: 400, body: errorBody('invalid_quantity') };
      if (owned.has(item.id)) return { status: 409, body: errorBody('already_owned', { message: 'Ya posees este artículo.' }) };
    }

    let effectivePoints = Number(item.price_points);
    let effectiveCoins = 0;
    let discount: Record<string, unknown> | null = null;
    let quote: DiscountQuote;
    if (line.currency === 'BEATZ') {
      quote = quoteDiscountTarget(candidates, {
        target_type: 'shop_item',
        target_id: item.id,
        target_slug: item.slug,
        identifiers: [item.id, item.slug],
        amount: Number(item.price_points),
        currency: 'BEATZ',
        metadata: { item_id: item.id, item_slug: item.slug, category: item.category, rarity: item.rarity, website: 'muzicmania' },
      });
      effectivePoints = Math.max(0, Math.round(quote.final_amount));
      if (quote.applied) {
        discount = {
          id: quote.applied.id,
          code: quote.applied.code,
          percent: quote.applied.percent,
          reason: quote.applied.reason,
          state: quote.applied.state,
          state_label: quote.applied.state_label,
          discount_amount: quote.discount_amount,
        };
      }
      totalPoints += effectivePoints * line.quantity;
    } else {
      if (meta.seasonal !== true) return { status: 400, body: errorBody('coins_not_allowed') };
      const priceCoins = Number(meta.price_coins ?? 0);
      if (!Number.isFinite(priceCoins) || priceCoins <= 0) return { status: 400, body: errorBody('invalid_price') };
      effectiveCoins = Math.round(priceCoins);
      quote = quoteDiscountTarget([], {
        target_type: 'shop_item',
        target_id: item.id,
        target_slug: item.slug,
        identifiers: [item.id, item.slug],
        amount: effectiveCoins,
        currency: 'SEASON_COIN',
        metadata: { item_id: item.id, item_slug: item.slug, website: 'muzicmania' },
      });
      totalCoins += effectiveCoins * line.quantity;
    }

    rpcLines.push({
      item_id: item.id,
      quantity: line.quantity,
      currency: line.currency,
      price_points: effectivePoints,
      price_coins: effectiveCoins,
      discount,
    });
    quoteMeta.push({ line, item, quote, effectivePoints, effectiveCoins });
  }

  if (totalPoints > walletPoints) {
    return {
      status: 409,
      body: errorBody('insufficient_points', {
        currency: 'BEATZ',
        missing: totalPoints - walletPoints,
        missing_points: totalPoints - walletPoints,
        balance: walletPoints,
        balance_points: walletPoints,
        required: totalPoints,
        required_points: totalPoints,
        message: `Te faltan ${totalPoints - walletPoints} Beatz para completar la compra.`,
      }),
    };
  }
  if (totalCoins > seasonCoins) {
    return {
      status: 409,
      body: errorBody('insufficient_coins', {
        currency: 'COINS',
        missing: totalCoins - seasonCoins,
        missing_coins: totalCoins - seasonCoins,
        balance: seasonCoins,
        balance_coins: seasonCoins,
        required: totalCoins,
        required_coins: totalCoins,
        message: `Te faltan ${totalCoins - seasonCoins} monedas de temporada para completar la compra.`,
      }),
    };
  }

  if (opts.validateOnly) {
    return {
      status: 200,
      body: {
        ok: true,
        validate_only: true,
        order_id: null,
        points: walletPoints,
        season_balance: seasonCoins,
        season_key: season.seasonKey,
        wallet_points: walletPoints,
        total_points: totalPoints,
        total_coins: totalCoins,
        item_count: lines.length,
        unit_count: lines.reduce((sum, line) => sum + line.quantity, 0),
        currency: totalPoints > 0 && totalCoins > 0 ? 'MIXED' : totalCoins > 0 ? 'COINS' : 'BEATZ',
        idempotent: false,
        lines: quoteMeta.map((entry) => ({
          item_id: entry.item.id,
          slug: entry.item.slug,
          name: entry.item.name,
          description: entry.item.description,
          category: entry.item.category,
          rarity: entry.item.rarity,
          asset_key: entry.item.asset_key,
          metadata: entry.item.metadata,
          quantity: entry.line.quantity,
          currency: entry.line.currency,
          unit_price_points: entry.effectivePoints,
          unit_price_coins: entry.effectiveCoins,
          base_price_points: Number(entry.item.price_points),
          discount: entry.quote.applied
            ? {
                id: entry.quote.applied.id,
                code: entry.quote.applied.code,
                percent: entry.quote.applied.percent,
                reason: entry.quote.applied.reason,
                state: entry.quote.applied.state,
                discount_amount: entry.quote.discount_amount,
              }
            : null,
        })),
      },
    };
  }

  for (const entry of quoteMeta) {
    if (entry.line.currency !== 'BEATZ' || !entry.quote.applied) continue;
    const target = {
      target_type: 'shop_item',
      target_id: entry.item.id,
      target_slug: entry.item.slug,
      identifiers: [entry.item.id, entry.item.slug],
      amount: Number(entry.item.price_points),
      currency: 'BEATZ',
      metadata: { item_id: entry.item.id, item_slug: entry.item.slug, category: entry.item.category, rarity: entry.item.rarity, website: 'muzicmania' },
    };
    const consumed = await consumeDiscountUsage({
      website: 'muzicmania',
      user: discountUser,
      target,
      quote: entry.quote,
      orderId: null,
      metadata: { item_id: entry.item.id, item_slug: entry.item.slug, idempotency_key: idempotencyKey, source },
    });
    if (!consumed.ok) {
      return { status: 409, body: errorBody(consumed.error, { message: consumed.message }) };
    }
  }

  const { data, error } = await admin.schema('muzicmania').rpc('purchase_shop_order', {
    p_user_id: user.userId,
    p_items: rpcLines,
    p_idempotency_key: idempotencyKey,
    p_source: source,
  });
  if (error) return mapRpcError(String(error.message ?? ''));
  const result = (Array.isArray(data) ? data[0] : data) ?? {};

  return {
    status: 200,
    body: {
      ok: true,
      order_id: result.order_id ?? null,
      points: Number(result.points ?? 0),
      season_balance: Number(result.season_balance ?? 0),
      season_key: result.season_key ?? season.seasonKey,
      total_points: Number(result.total_points ?? totalPoints),
      total_coins: Number(result.total_coins ?? totalCoins),
      item_count: Number(result.item_count ?? lines.length),
      unit_count: lines.reduce((sum, line) => sum + line.quantity, 0),
      currency: result.currency ?? (totalPoints > 0 && totalCoins > 0 ? 'MIXED' : totalCoins > 0 ? 'COINS' : 'BEATZ'),
      created_at: result.created_at ?? new Date().toISOString(),
      idempotent: Boolean(result.idempotent),
      lines: quoteMeta.map((entry) => ({
        item_id: entry.item.id,
        slug: entry.item.slug,
        name: entry.item.name,
        description: entry.item.description,
        category: entry.item.category,
        rarity: entry.item.rarity,
        asset_key: entry.item.asset_key,
        metadata: entry.item.metadata,
        quantity: entry.line.quantity,
        currency: entry.line.currency,
        unit_price_points: entry.effectivePoints,
        unit_price_coins: entry.effectiveCoins,
        base_price_points: Number(entry.item.price_points),
        discount: entry.quote.applied
          ? {
              id: entry.quote.applied.id,
              code: entry.quote.applied.code,
              percent: entry.quote.applied.percent,
              reason: entry.quote.applied.reason,
              state: entry.quote.applied.state,
              discount_amount: entry.quote.discount_amount,
            }
          : null,
      })),
    },
  };
}
