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

export interface ShopItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: 'arrow_skin' | 'particle_skin' | 'character_skin' | 'profile_banner' | 'profile_frame' | 'title' | 'bundle' | 'booster';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  price_points: number;
  asset_key: string;
  metadata?: Record<string, unknown> | null;
  owned: boolean;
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
  base_price_points?: number;
  effective_price_points?: number;
  discount?: EconomyDiscountInfo | null;
}

export interface EconomySnapshot {
  wallet: { points: number; lifetime_earned: number; lifetime_spent: number };
  inventory: unknown[];
  packages: PointPackage[];
  ledger: unknown[];
  flags: { crypto: boolean; card: boolean; paypal: boolean };
  adult: { birthDate: string | null; isAdult: boolean; emailVerified: boolean; termsVersion: string | null; termsAccepted: boolean };
}
