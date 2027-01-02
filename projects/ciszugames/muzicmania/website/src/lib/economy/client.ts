import { supabase } from '@/config/supabase';
import type { EconomySnapshot, PointPackage, ShopCartLine, ShopCurrency, ShopItem, ShopOrder, ShopPreferences, SkinPackage } from './types';
import type { SkinLoadout, SkinPalette, SkinSet } from '@/lib/skinPalettes';

async function apiFetch(input: string, init: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return fetch(input, {
    ...init,
    headers: { ...(init.headers ?? {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
}

export async function fetchEconomy(): Promise<EconomySnapshot> {
  const response = await apiFetch('/api/economy/me', { cache: 'no-store' });
  if (!response.ok) throw new Error('economy_load_failed');
  return response.json();
}

export async function fetchShopItems(): Promise<{ items: ShopItem[] }> {
  const response = await apiFetch('/api/shop/items', { cache: 'no-store' });
  if (!response.ok) throw new Error('shop_load_failed');
  return response.json();
}

export async function fetchPackages(): Promise<{ packages: PointPackage[]; flags: EconomySnapshot['flags'] }> {
  const response = await fetch('/api/shop/packages', { cache: 'no-store' });
  if (!response.ok) throw new Error('packages_load_failed');
  return response.json();
}

export interface PurchaseItemOptions {
  quantity?: number;
  currency?: ShopCurrency;
  source?: 'direct' | 'cart';
}

export interface ShopCheckoutResult {
  ok?: boolean;
  order_id?: string;
  points: number;
  season_balance?: number;
  season_key?: string;
  total_points?: number;
  total_coins?: number;
  item_count?: number;
  unit_count?: number;
  currency?: ShopCurrency | 'MIXED';
  price_points?: number;
  base_price_points?: number;
  discount?: unknown;
  message?: string;
  missing?: number;
  balance?: number;
  required?: number;
}

export async function purchaseItem(itemId: string, idempotencyKey?: string, options: PurchaseItemOptions = {}) {
  const response = await apiFetch('/api/shop/purchase', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      item_id: itemId,
      idempotency_key: idempotencyKey ?? globalThis.crypto.randomUUID(),
      quantity: options.quantity ?? 1,
      currency: options.currency ?? 'BEATZ',
      source: options.source ?? 'direct',
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error ?? 'purchase_failed') as Error & { payload?: ShopCheckoutResult; status?: number };
    error.payload = data;
    error.status = response.status;
    throw error;
  }
  return data as ShopCheckoutResult;
}

export async function checkoutShopCart(items: Array<Pick<ShopCartLine, 'item_id' | 'quantity' | 'currency'>>, idempotencyKey?: string) {
  const response = await apiFetch('/api/shop/cart/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: items.map((line) => ({ item_id: line.item_id, quantity: line.quantity, currency: line.currency })),
      idempotency_key: idempotencyKey ?? globalThis.crypto.randomUUID(),
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error ?? 'checkout_failed') as Error & { payload?: ShopCheckoutResult; status?: number };
    error.payload = data;
    error.status = response.status;
    throw error;
  }
  return data as ShopCheckoutResult;
}

export async function toggleShopInteraction(itemId: string, type: 'favorite' | 'save' | 'wish', enabled?: boolean) {
  const response = await apiFetch('/api/shop/interactions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item_id: itemId, type, ...(typeof enabled === 'boolean' ? { enabled } : {}) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'interaction_failed');
  return data as {
    ok: boolean;
    type: 'favorite' | 'save' | 'wish';
    enabled: boolean;
    counts: { favorite_count: number; save_count: number; wish_count: number };
    owned: boolean;
  };
}

export async function fetchShopInteractions(options: { itemIds?: string[]; packageIds?: string[] } = {}): Promise<{
  favorites: string[];
  saves: string[];
  wishes: string[];
  counts?: Record<string, { favorite_count: number; save_count: number; wish_count: number }>;
  package_favorites?: string[];
  package_saves?: string[];
  package_wishes?: string[];
  package_counts?: Record<string, { favorite_count: number; save_count: number; wish_count: number }>;
}> {
  const validIds = (ids?: string[]) => Array.from(new Set((ids ?? []).filter((id) => /^[0-9a-f-]{36}$/i.test(id))));
  const itemIds = validIds(options.itemIds);
  const packageIds = validIds(options.packageIds);
  const chunk = <T,>(list: T[], size: number): T[][] => {
    if (list.length === 0) return [];
    const chunks: T[][] = [];
    for (let index = 0; index < list.length; index += size) chunks.push(list.slice(index, index + size));
    return chunks;
  };
  const itemChunks = chunk(itemIds, 150);
  const packageChunks = chunk(packageIds, 50);
  const requestCount = Math.max(1, itemChunks.length, packageChunks.length);
  const responses = await Promise.all(Array.from({ length: requestCount }, async (_, index) => {
    const params = new URLSearchParams();
    const itemChunk = itemChunks[index];
    const packageChunk = packageChunks[index];
    if (itemChunk && itemChunk.length > 0) params.set('item_ids', itemChunk.join(','));
    if (packageChunk && packageChunk.length > 0) params.set('package_ids', packageChunk.join(','));
    const suffix = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`/api/shop/interactions${suffix}`, { cache: 'no-store' });
    if (!response.ok) throw new Error('interactions_load_failed');
    return response.json() as Promise<{
      favorites: string[];
      saves: string[];
      wishes: string[];
      counts?: Record<string, { favorite_count: number; save_count: number; wish_count: number }>;
      package_favorites?: string[];
      package_saves?: string[];
      package_wishes?: string[];
      package_counts?: Record<string, { favorite_count: number; save_count: number; wish_count: number }>;
    }>;
  }));
  const first = responses[0];
  if (responses.length === 1) return first;
  const counts: Record<string, { favorite_count: number; save_count: number; wish_count: number }> = {};
  const packageCounts: Record<string, { favorite_count: number; save_count: number; wish_count: number }> = {};
  for (const response of responses) {
    Object.assign(counts, response.counts ?? {});
    Object.assign(packageCounts, response.package_counts ?? {});
  }
  return { ...first, counts, package_counts: packageCounts };
}

export async function fetchShopPreferences(): Promise<ShopPreferences> {
  const response = await apiFetch('/api/shop/preferences', { cache: 'no-store' });
  if (!response.ok) throw new Error('shop_preferences_load_failed');
  const data = await response.json();
  return data.preferences as ShopPreferences;
}

export async function updateShopPreferences(patch: Partial<ShopPreferences>): Promise<ShopPreferences> {
  const response = await apiFetch('/api/shop/preferences', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'shop_preferences_update_failed');
  return data.preferences as ShopPreferences;
}

export async function fetchShopCart(): Promise<{ items: ShopCartLine[]; persist: boolean }> {
  const response = await apiFetch('/api/shop/cart', { cache: 'no-store' });
  if (!response.ok) return { items: [], persist: true };
  return response.json();
}

export async function saveShopCart(items: ShopCartLine[]): Promise<void> {
  await apiFetch('/api/shop/cart', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: items.map((line) => ({ item_id: line.item_id, quantity: line.quantity, currency: line.currency })) }),
  }).catch(() => undefined);
}

export async function clearShopCart(): Promise<void> {
  await apiFetch('/api/shop/cart', { method: 'DELETE' }).catch(() => undefined);
}

export interface ShopOrdersQuery {
  source?: string;
  currency?: string;
  q?: string;
  from?: string;
  to?: string;
  sort?: string;
}

export async function fetchShopOrders(query: ShopOrdersQuery = {}): Promise<{ orders: ShopOrder[] }> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value);
  }
  const suffix = params.toString() ? `?${params.toString()}` : '';
  const response = await apiFetch(`/api/shop/orders${suffix}`, { cache: 'no-store' });
  if (!response.ok) throw new Error('shop_orders_load_failed');
  return response.json();
}

export interface EquipItemResult {
  ok: boolean;
  category?: string;
  asset_key?: string;
  name?: string;
  profile_frame?: string | null;
  equipped_title?: string | null;
  label_skin?: string | null;
  label_skin_animated?: boolean;
  metadata?: Record<string, unknown> | null;
}

export async function equipItem(itemId: string): Promise<EquipItemResult> {
  const response = await apiFetch('/api/shop/equip', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item_id: itemId }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'equip_failed');
  return data as EquipItemResult;
}

/** Quita el cosmético equipado de una categoría (vuelve al predeterminado gratuito). */
export async function unequipItem(category: string): Promise<EquipItemResult> {
  const response = await apiFetch('/api/shop/equip', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'unequip_failed');
  return data as EquipItemResult;
}

export interface XpBoosterStatus {
  active: boolean;
  multiplier: number;
  until: string | null;
  remainingMs: number;
}

export async function fetchXpBoosterStatus(): Promise<XpBoosterStatus> {
  const response = await apiFetch('/api/economy/booster', { cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'xp_booster_load_failed');
  return data as XpBoosterStatus;
}

export async function activateXpBooster(slug: string, itemId?: string): Promise<{ ok: boolean; status?: XpBoosterStatus; booster?: { name?: string; added_minutes?: number }; kind?: string; item_id?: string; item_name?: string; item_slug?: string; expires_at?: string; hours_added?: number }> {
  const response = await apiFetch('/api/economy/booster', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug, ...(itemId ? { item_id: itemId } : {}) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error ?? 'xp_booster_failed') as Error & { payload?: Record<string, unknown> };
    error.payload = data;
    throw error;
  }
  return data;
}

export interface ShopTrialResult {
  ok: boolean;
  item_id?: string;
  item_name?: string;
  expires_at?: string;
  hours_added?: number;
  tickets_left?: number;
  free_claimed?: boolean;
  free_used?: boolean;
  tickets_used?: number;
  tickets_added?: number;
  tickets_total?: number;
  booster_quantity_left?: number;
}

export async function claimShopTrial(itemId: string, tickets = 1): Promise<ShopTrialResult> {
  const response = await apiFetch('/api/shop/trial', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item_id: itemId, action: 'claim', tickets }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message ?? data.error ?? 'trial_failed') as Error & { code?: string; payload?: Record<string, unknown> };
    error.code = data.error ?? 'trial_failed';
    error.payload = data;
    throw error;
  }
  return data as ShopTrialResult;
}


export async function followUser(userId: string, follow = true) {
  const response = await apiFetch('/api/follow', {
    method: follow ? 'POST' : 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error ?? 'follow_failed') as Error & { code?: string };
    error.code = data.error ?? 'follow_failed';
    throw error;
  }
  return data as { following: boolean };
}

export async function fileReport(input: {
  target: string;
  target_type?: 'user' | 'profile' | 'ticket' | 'review' | 'message' | 'score' | 'level' | 'album' | 'artist' | 'publisher' | 'other';
  target_ref?: string | null;
  reason: 'spam' | 'harassment' | 'hate' | 'nudity' | 'impersonation' | 'cheating' | 'scam' | 'copyright' | 'stolen_content' | 'other';
  explanation: string;
  evidence_url?: string | null;
}) {
  const response = await apiFetch('/api/reports', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message ?? data.error ?? 'report_failed') as Error & { code?: string; payload?: Record<string, unknown> };
    error.code = data.error ?? 'report_failed';
    error.payload = data;
    throw error;
  }
  return data as { ok: boolean };
}

export async function createInvoice(packageId: string, idempotencyKey?: string, creatorCode?: string, currency = 'USD') {
  const key = idempotencyKey ?? globalThis.crypto.randomUUID();
  const response = await apiFetch('/api/payments/invoice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      package_id: packageId,
      idempotency_key: key,
      currency,
      ...(creatorCode ? { creator_code: creatorCode } : {}),
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'invoice_failed');
  return data as { order_id: string; checkout_url: string };
}

export async function fetchOrder(id: string) {
  const response = await apiFetch(`/api/payments/order/${id}`, { cache: 'no-store' });
  if (!response.ok) throw new Error('order_load_failed');
  return response.json();
}

export async function giftPoints(recipientUsername: string, amount: number, message = '') {
  const response = await apiFetch('/api/economy/gift', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipient_username: recipientUsername, amount, message }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'gift_failed');
  return data;
}

export async function giftItem(itemId: string, recipientUsername: string, message = '') {
  const response = await apiFetch('/api/economy/gift', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ recipient_username: recipientUsername, item_id: itemId, message }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'gift_failed');
  return data;
}

export async function donateToCreator(levelId: string, amount: number, message = '') {
  const response = await apiFetch('/api/economy/donate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ level_id: levelId, amount, message }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'donation_failed');
  return data;
}

export async function fetchCreatorCode() {
  const response = await apiFetch('/api/creators/code', { cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'creator_code_failed');
  return data;
}

export async function declareAdult(birthDate: string, termsVersion: string) {
  const response = await apiFetch('/api/economy/adult', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ birth_date: birthDate, terms_version: termsVersion }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'adult_failed');
  return data as { adult: boolean };
}

export async function fetchDaily() {
  const response = await apiFetch('/api/economy/daily', { cache: 'no-store' });
  if (!response.ok) throw new Error('daily_load_failed');
  return response.json();
}

export async function claimDaily() {
  const response = await apiFetch('/api/economy/daily', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'claim' }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'daily_claim_failed');
  return data;
}

export async function fetchTasks() {
  const response = await apiFetch('/api/economy/tasks', { cache: 'no-store' });
  if (!response.ok) throw new Error('tasks_load_failed');
  return response.json();
}

export async function claimTask(taskKey: string) {
  const response = await apiFetch('/api/economy/tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ task_key: taskKey }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'task_claim_failed');
  return data;
}

export async function fetchStreak() {
  const response = await apiFetch('/api/economy/streak', { cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'streak_load_failed');
  return data as { success?: boolean; streak: StreakSnapshot };
}

export async function updateStreakAction(body: Record<string, unknown>) {
  const response = await apiFetch('/api/economy/streak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message ?? data.error ?? 'streak_action_failed');
  return data as { success?: boolean; streak: StreakSnapshot };
}

export interface StreakBooster {
  item_id: string;
  slug: string;
  name: string;
  description: string;
  type: string;
  quantity: number;
  auto_use: boolean;
  asset_key: string;
  rarity: string;
}

export interface StreakSnapshot {
  current_days: number;
  longest_days: number;
  last_played_date: string | null;
  state: 'inactive' | 'active' | 'frozen';
  frozen_since: string | null;
  freeze_until: string | null;
  goal_days: number | null;
  goal_step: number | null;
  double_or_nothing: boolean;
  pending_double_or_nothing: boolean;
  tier_index: number;
  next_tier_days: number;
  multiplier: number;
  today?: string;
  at_risk?: boolean;
  played_today?: boolean;
  active_today?: boolean;
  boosters?: StreakBooster[];
}
export async function fetchSkinPackages(): Promise<{ packages: SkinPackage[] }> {
  const response = await apiFetch('/api/shop/skin-packages', { cache: 'no-store' });
  if (!response.ok) throw new Error('skin_packages_load_failed');
  return response.json();
}

export async function purchaseSkinPackage(packageId: string, idempotencyKey?: string) {
  const response = await apiFetch('/api/shop/skin-packages/purchase', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      package_id: packageId,
      idempotency_key: idempotencyKey ?? globalThis.crypto.randomUUID(),
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error ?? 'package_purchase_failed') as Error & { payload?: Record<string, unknown>; status?: number };
    error.payload = data;
    error.status = response.status;
    throw error;
  }
  return data as { ok: boolean; points: number; package_id: string; package_slug: string; price_points: number; item_count: number };
}

export interface SkinStyleState {
  palettes: SkinPalette[];
  loadout: SkinLoadout;
  sets: SkinSet[];
  premium?: boolean;
  limits?: {
    palettesPerScope: number;
    sets: number;
    unlimitedPalettes?: boolean;
    unlimitedSets?: boolean;
  };
}

export async function fetchSkinStyle(): Promise<SkinStyleState> {
  const response = await apiFetch('/api/profile/skin-style', { cache: 'no-store' });
  if (!response.ok) throw new Error('skin_style_load_failed');
  return response.json();
}

export async function saveSkinStyle(patch: Partial<SkinStyleState>): Promise<SkinStyleState> {
  const response = await apiFetch('/api/profile/skin-style', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? 'skin_style_save_failed');
  return data as SkinStyleState;
}
