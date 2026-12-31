import type { PublicSeasonSummary, LocalizedText, SeasonItemConfig, SeasonMissionConfig, SeasonCurrencyConfig } from '@/lib/seasons';
import type { AgendaState } from '@/lib/agenda';

export interface SeasonPassClaimState {
  tier: 'free' | 'premium';
  level: number;
  claimed_at: string;
}

export interface SeasonWalletRow {
  season_key: string;
  currency_key: string;
  balance: number;
  lifetime_earned: number;
  lifetime_spent: number;
  updated_at?: string | null;
}

export interface SeasonEventCompletion {
  season_key: string;
  event_key: string;
  score: number;
  accuracy: number;
  rewards: Record<string, unknown>;
  completed_at: string;
}

export interface SeasonViewerState {
  progress: { xp: number; level: number; currentXp: number; percent: number; isMax: boolean };
  historical: { xp: number; level: number };
  passClaims: SeasonPassClaimState[];
  eventCompleted: boolean;
  eventCompletion: SeasonEventCompletion | null;
  eventCompletions: SeasonEventCompletion[];
  promoRedeemed: boolean;
  wallet: SeasonWalletRow | null;
  wallets: SeasonWalletRow[];
  premium: boolean;
  decorations: boolean;
  legacy: { xp: number; level: number };
  /** Ítems de temporada actuales en inventario (slugs). */
  ownedSeasonItemSlugs?: string[];
  completedEventCount: number;
}

export interface NewsItem {
  id: string;
  title: string;
  description: string;
  banner_url?: string | null;
  changelog_slug?: string | null;
  href?: string | null;
  kind?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
}

export interface SeasonEventOverride {
  id: string;
  season_key: string;
  event_key?: string | null;
  title: string;
  description: string;
  banner_url?: string | null;
  track_id?: string | null;
  rewards?: Record<string, unknown> | null;
  starts_at?: string | null;
  ends_at?: string | null;
}

export interface PassRewardOverride {
  tier: 'free' | 'premium';
  level: number;
  patch: Record<string, unknown>;
}

export interface SeasonContextResponse {
  nowMs: number;
  season: PublicSeasonSummary;
  upcoming: PublicSeasonSummary[];
  recent: PublicSeasonSummary[];
  viewer: SeasonViewerState | null;
  flags: {
    promoCodesEnabled: boolean;
    decorationsDefault: boolean;
  };
  news?: NewsItem[];
  eventOverrides?: SeasonEventOverride[];
  passRewardOverrides?: PassRewardOverride[];
  /** Agenda independiente por sistemas (temporada, pase, evento, decoración). */
  agenda?: AgendaState;
}

export interface ProfileSeasonStats {
  season: PublicSeasonSummary;
  progress: { xp: number; level: number; currentXp: number; percent: number; isMax: boolean };
  historical: { xp: number; level: number };
  wallets: SeasonWalletRow[];
  eventCompletions: SeasonEventCompletion[];
  passRewardsClaimed: { free: number; premium: number };
}

export type { PublicSeasonSummary, LocalizedText, SeasonItemConfig, SeasonMissionConfig, SeasonCurrencyConfig };
