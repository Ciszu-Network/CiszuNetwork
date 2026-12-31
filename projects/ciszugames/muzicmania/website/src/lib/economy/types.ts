export interface EconomyDiscountInfo {
  id: string;
  code: string;
  percent: number;
  reason: string;
  state: 'global' | 'particular' | string;
  state_label?: string;
  discount_amount?: number;
  discount_amount_cents?: number;
}

export interface PointPackage {
  id: string;
  slug: string;
  name: string;
  points_base: number;
  bonus_points: number;
  price_cents: number;
  currency: string;
  badge: string | null;
  kind?: string;
  base_price_cents?: number;
  effective_price_cents?: number;
  discount?: EconomyDiscountInfo | null;
}

export interface ShopCreator {
  id: string | null;
  name: string;
  username: string | null;
  avatar_url: string | null;
  verified: boolean;
}

export type ShopCurrency = 'BEATZ' | 'COINS';

export interface ShopItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: 'arrow_skin' | 'tail_skin' | 'particle_skin' | 'character_skin' | 'profile_banner' | 'profile_frame' | 'title' | 'bundle' | 'booster';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  price_points: number;
  asset_key: string;
  metadata?: Record<string, unknown> | null;
  owned: boolean;
  permanent_owned?: boolean;
  is_trial?: boolean;
  trial_expires_at?: string | null;
  trial_enabled?: boolean;
  trial_hours?: number;
  trial_free?: boolean;
  trial_tickets?: number;
  trial_free_available?: boolean;
  trial_daily?: boolean;
  limited_until?: string | null;
  quantity?: number;
  autoUse?: boolean;
  equippedSlot: string | null;
  seasonal?: boolean;
  season_month?: number | null;
  season_slug?: string | null;
  price_coins?: number | null;
  acquisition?: string | null;
  pass_level?: number | null;
  is_new?: boolean;
  is_stackable?: boolean;
  base_price_points?: number;
  effective_price_points?: number;
  list_price_points?: number;
  fake_promo?: boolean;
  list_price_coins?: number;
  fake_promo_coins?: boolean;
  discount?: EconomyDiscountInfo | null;
  favorite_count?: number;
  save_count?: number;
  wish_count?: number;
  is_favorite?: boolean;
  is_saved?: boolean;
  is_wished?: boolean;
  publisher?: ShopCreator | null;
  author?: ShopCreator | null;
}

export interface ShopCartLine {
  item_id: string;
  quantity: number;
  currency: ShopCurrency;
  added_at?: string;
}

export interface ShopPreferences {
  auto_cart_pay: boolean;
  cart_persist: boolean;
  show_favorites_public: boolean;
  show_saved_public: boolean;
  wish_ticket_item_id?: string | null;
}

export interface ShopOrderItem {
  id: number;
  order_id: string;
  item_id: string | null;
  item_slug: string;
  item_name: string;
  category: string;
  rarity: string;
  asset_key: string | null;
  quantity: number;
  currency: ShopCurrency;
  unit_price_points: number;
  unit_price_coins: number;
  line_total_points: number;
  line_total_coins: number;
  list_price_points: number;
  discount?: Record<string, unknown> | null;
  created_at: string;
}

export interface ShopOrder {
  id: string;
  user_id?: string;
  source: 'direct' | 'cart';
  currency: ShopCurrency | 'MIXED';
  status: string;
  item_count: number;
  total_points: number;
  total_coins: number;
  created_at: string;
  items: ShopOrderItem[];
}

export interface EconomySnapshot {
  wallet: { points: number; lifetime_earned: number; lifetime_spent: number };
  inventory: unknown[];
  packages: PointPackage[];
  ledger: unknown[];
  flags: { crypto: boolean; card: boolean; paypal: boolean };
  adult: { birthDate: string | null; isAdult: boolean; emailVerified: boolean; termsVersion: string | null; termsAccepted: boolean };
}

export interface SkinPackage {
  id: string;
  slug: string;
  name: string;
  description: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  price_points: number;
  asset_key: string;
  metadata?: Record<string, unknown> | null;
  enabled?: boolean;
  sort_order?: number;
  seasonal?: boolean;
  season_month?: number | null;
  season_slug?: string | null;
  components: ShopItem[];
  owned?: boolean;
  owned_arrow?: boolean;
  owned_tail?: boolean;
  free?: boolean;
  effective_price_points?: number;
  list_price_points?: number;
  savings_points?: number;
  discount_percent?: number;
  publisher?: ShopCreator | null;
  author?: ShopCreator | null;
  favorite_count?: number;
  save_count?: number;
  wish_count?: number;
  is_favorite?: boolean;
  is_saved?: boolean;
  is_wished?: boolean;
}
