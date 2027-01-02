import type { GrantedItemPayload } from './itemGrantEvents';

export interface ClaimRewardClaim {
  label: string;
  beatz?: number;
  xp?: number;
  coins?: number;
  tag?: string | null;
  items?: GrantedItemPayload[];
  duplicate?: boolean;
  detail?: string;
}

export interface ClaimRewardEventDetail {
  mode: 'single' | 'all';
  source: 'mission' | 'daily' | 'pass' | 'level' | 'achievement';
  title: string;
  subtitle?: string;
  toast: string;
  claims: ClaimRewardClaim[];
  items: GrantedItemPayload[];
  totals?: {
    beatz?: number;
    xp?: number;
    coins?: number;
  };
  coins?: {
    name: string;
    color?: string;
    icon?: string;
  };
}

export const CLAIM_REWARDS_EVENT = 'muzic:claim-rewards';

/** Anuncia una o varias recompensas reclamadas: 1 toast, modal resumen y refresco de campana. */
export function announceClaimRewards(detail: ClaimRewardEventDetail): void {
  if (typeof window === 'undefined') return;
  if (!detail || !detail.claims?.length) return;
  try {
    window.dispatchEvent(new CustomEvent<ClaimRewardEventDetail>(CLAIM_REWARDS_EVENT, { detail }));
  } catch {
    /* sin window */
  }
}

export function toGrantedItemPayload(raw: unknown): GrantedItemPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.name !== 'string' || !item.name.trim()) return null;
  return {
    id: typeof item.id === 'string' ? item.id : undefined,
    slug: typeof item.slug === 'string' ? item.slug : undefined,
    name: item.name,
    description: typeof item.description === 'string' ? item.description : undefined,
    category: typeof item.category === 'string' ? item.category : undefined,
    rarity: typeof item.rarity === 'string' ? item.rarity : undefined,
    asset_key: typeof item.asset_key === 'string' ? item.asset_key : undefined,
    metadata: item.metadata && typeof item.metadata === 'object' ? (item.metadata as Record<string, unknown>) : null,
    quantity: typeof item.quantity === 'number' ? item.quantity : undefined,
  };
}

export function sumClaimTotals(claims: ClaimRewardClaim[]) {
  return claims.reduce(
    (acc, claim) => ({
      beatz: acc.beatz + Number(claim.beatz ?? 0),
      xp: acc.xp + Number(claim.xp ?? 0),
      coins: acc.coins + Number(claim.coins ?? 0),
    }),
    { beatz: 0, xp: 0, coins: 0 },
  );
}
