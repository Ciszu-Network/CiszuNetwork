'use client';

import React from 'react';
import type { PassReward, PublicSeasonSummary } from '@/lib/seasons';
import { localized } from '@/lib/seasons';
import type { ShopItem } from '@/lib/economy/types';
import { formatMzP } from '@/lib/economy/format';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { CosmeticVisual, COSMETIC_CATEGORY_META } from '@/components/cosmetics/CosmeticVisual';
import { RarityBadge } from '@/components/shop/ShopBits';
import { SeasonCurrencyGlyph } from './SeasonUi';

export type RewardFilter =
  | 'all'
  | 'available'
  | 'unavailable'
  | 'free'
  | 'premium'
  | 'beatz'
  | 'coins'
  | 'arrow_skin'
  | 'particle_skin'
  | 'profile_frame'
  | 'title'
  | 'booster';

export interface ResolvedRewardEntry {
  key: string;
  kind: 'coins' | 'beatz' | 'xp' | 'item';
  label: string;
  amount?: number;
  item?: ShopItem;
  priority: number;
}

export function fallbackSeasonItem(
  slug: string,
  season: PublicSeasonSummary,
  lang: string,
): ShopItem | null {
  const cfg = season.items.find((item) => item.slug === slug);
  if (!cfg) return null;
  return {
    id: cfg.slug,
    slug: cfg.slug,
    name: localized(cfg.name, lang),
    description: localized(cfg.description, lang),
    category: cfg.category,
    rarity: cfg.rarity,
    price_points: cfg.priceBeatz,
    asset_key: cfg.assetKey,
    metadata: {
      seasonal: true,
      season_slug: season.slug,
      season_month: season.month,
      colors: season.colors
        ? [season.colors.primary, season.colors.secondary, season.colors.accent]
        : undefined,
    },
    owned: false,
    permanent_owned: false,
    equippedSlot: null,
    seasonal: true,
    season_month: season.month,
    season_slug: season.slug,
    acquisition: cfg.acquisition,
    pass_level: cfg.passLevel,
    price_coins: cfg.priceCoins,
    base_price_points: cfg.priceBeatz,
    effective_price_points: cfg.priceBeatz,
    list_price_points: cfg.priceBeatz,
    list_price_coins: cfg.priceCoins,
  };
}

export function resolveRewardEntries(
  reward: PassReward | null | undefined,
  season: PublicSeasonSummary,
  shopBySlug: Map<string, ShopItem>,
  lang: string,
): ResolvedRewardEntry[] {
  if (!reward) return [];
  const entries: ResolvedRewardEntry[] = [];
  if (Number(reward.coins ?? 0) > 0) {
    entries.push({
      key: 'coins',
      kind: 'coins',
      amount: Number(reward.coins),
      label: localized(season.currency.name, lang),
      priority: 10,
    });
  }
  if (Number(reward.beatz ?? 0) > 0) {
    entries.push({
      key: 'beatz',
      kind: 'beatz',
      amount: Number(reward.beatz),
      label: 'Beatz',
      priority: 20,
    });
  }
  if (Number(reward.xp ?? 0) > 0) {
    entries.push({
      key: 'xp',
      kind: 'xp',
      amount: Number(reward.xp),
      label: 'XP',
      priority: 25,
    });
  }
  const slugs = [reward.itemSlug, ...(Array.isArray(reward.itemSlugs) ? reward.itemSlugs : [])]
    .filter((slug): slug is string => typeof slug === 'string' && slug.length > 0);
  const seen = new Set<string>();
  for (const slug of slugs) {
    if (seen.has(slug)) continue;
    seen.add(slug);
    const item = shopBySlug.get(slug) ?? fallbackSeasonItem(slug, season, lang);
    if (!item) {
      entries.push({
        key: `item-${slug}`,
        kind: 'item',
        label: slug,
        priority: 45,
      });
      continue;
    }
    const isBooster = item.category === 'booster';
    entries.push({
      key: `item-${item.slug}`,
      kind: 'item',
      label: item.name,
      item,
      priority: isBooster ? 30 : 40,
    });
  }
  return entries.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.kind === 'item' && b.kind === 'item' && a.item && b.item) {
      return Number(a.item.price_points ?? 0) - Number(b.item.price_points ?? 0);
    }
    return a.label.localeCompare(b.label);
  });
}

export function rewardMatchesFilter(
  reward: PassReward | null | undefined,
  filter: RewardFilter,
  season: PublicSeasonSummary,
  shopBySlug: Map<string, ShopItem>,
  lang: string,
): boolean {
  if (!reward) return false;
  if (filter === 'beatz') return Number(reward.beatz ?? 0) > 0;
  if (filter === 'coins') return Number(reward.coins ?? 0) > 0;
  if (filter === 'all' || filter === 'available' || filter === 'unavailable' || filter === 'free' || filter === 'premium') {
    return true;
  }
  return resolveRewardEntries(reward, season, shopBySlug, lang).some((entry) => (
    entry.kind === 'item' && entry.item?.category === filter
  ));
}

export function RewardBreakdown({
  reward,
  season,
  shopBySlug,
  lang,
  compact = false,
  onOpenItem,
}: {
  reward: PassReward | null | undefined;
  season: PublicSeasonSummary;
  shopBySlug: Map<string, ShopItem>;
  lang: string;
  compact?: boolean;
  onOpenItem?: (item: ShopItem) => void;
}) {
  const entries = resolveRewardEntries(reward, season, shopBySlug, lang);
  if (entries.length === 0) return null;
  const textSize = compact ? 'text-[8px]' : 'text-[11px]';
  const amountSize = compact ? 'text-[9px]' : 'text-sm';
  const listSpace = compact ? 'space-y-1' : 'space-y-2';
  return (
    <ul className={listSpace}>
      {entries.map((entry) => {
        if (entry.kind === 'coins') {
          return (
            <li key={entry.key} className="flex items-center gap-1.5">
              <span
                className={`grid ${compact ? 'h-5 w-5 rounded-md' : 'h-8 w-8 rounded-xl'} shrink-0 place-items-center border`}
                style={{
                  borderColor: `${season.currency.color}55`,
                  backgroundColor: `${season.currency.color}18`,
                  color: season.currency.color,
                }}
              >
                <SeasonCurrencyGlyph icon={season.currency.icon} size={compact ? 11 : 16} />
              </span>
              <span className={`min-w-0 truncate font-black uppercase tracking-wide ${textSize}`} style={{ color: season.currency.color }}>
                <span className={`font-header ${amountSize}`}>+{Number(entry.amount ?? 0).toLocaleString()}</span>{' '}
                {entry.label}
              </span>
            </li>
          );
        }
        if (entry.kind === 'beatz') {
          return (
            <li key={entry.key} className="flex items-center gap-1.5">
              <span className={`grid ${compact ? 'h-5 w-5 rounded-md' : 'h-8 w-8 rounded-xl'} shrink-0 place-items-center border border-fuchsia-300/35 bg-fuchsia-400/15 text-fuchsia-200`}>
                <BeatzIcon size={compact ? 10 : 15} />
              </span>
              <span className={`font-black uppercase tracking-wide text-fuchsia-100 ${textSize}`}>
                <span className={`font-header ${amountSize}`}>+{Number(entry.amount ?? 0).toLocaleString()}</span> {entry.label}
              </span>
            </li>
          );
        }
        if (entry.kind === 'xp') {
          return (
            <li key={entry.key} className="flex items-center gap-1.5">
              <span className={`grid ${compact ? 'h-5 w-5 rounded-md' : 'h-8 w-8 rounded-xl'} shrink-0 place-items-center border border-cyan-300/35 bg-cyan-400/10 text-cyan-200 text-[9px] font-black`}>
                XP
              </span>
              <span className={`font-black uppercase tracking-wide text-cyan-100 ${textSize}`}>
                <span className={`font-header ${amountSize}`}>+{Number(entry.amount ?? 0).toLocaleString()}</span> XP
              </span>
            </li>
          );
        }
        const item = entry.item;
        if (!item) {
          return (
            <li key={entry.key} className={`font-black uppercase tracking-wide text-white/65 ${textSize}`}>
              {entry.label}
            </li>
          );
        }
        const categoryMeta = COSMETIC_CATEGORY_META[item.category] ?? { label: item.category, color: '#94a3b8' };
        const content = (
          <>
            <span
              className={`${compact ? 'h-8 w-8 rounded-lg p-1' : 'h-14 w-14 rounded-xl p-1.5'} relative shrink-0 overflow-hidden border border-white/10 bg-black/40`}
            >
              <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} compact />
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block truncate font-header font-black uppercase leading-tight text-white ${compact ? 'text-[9px]' : 'text-sm'}`}>
                {item.name}
              </span>
              <span className="mt-0.5 flex flex-wrap items-center gap-1">
                <RarityBadge rarity={item.rarity} size="sm" />
                <span className={`rounded-full border px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest ${compact ? 'hidden sm:inline-flex' : 'inline-flex'}`} style={{ color: categoryMeta.color, borderColor: `${categoryMeta.color}55`, backgroundColor: `${categoryMeta.color}14` }}>
                  {categoryMeta.label}
                </span>
                {item.owned && (
                  <span className="inline-flex items-center gap-0.5 rounded-full border border-emerald-300/40 bg-emerald-400/15 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-emerald-200">
                    En inventario
                  </span>
                )}
              </span>
              {!compact && (
                <span className="mt-1.5 block text-[10px] leading-relaxed text-white/45">{item.description}</span>
              )}
              {!compact && Number(item.price_points ?? 0) > 0 && (
                <span className="mt-1.5 block text-[8px] font-bold uppercase tracking-widest text-white/35">
                  Valor en tienda: {formatMzP(Number(item.price_points))}
                </span>
              )}
            </span>
            {onOpenItem && (
              <span className="shrink-0 self-center rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/55">
                Ver →
              </span>
            )}
          </>
        );
        if (onOpenItem) {
          return (
            <li key={entry.key}>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onOpenItem(item);
                }}
                className={`flex w-full items-center gap-2 rounded-xl border border-white/10 bg-black/25 p-1.5 text-left transition hover:border-cyan-300/35 hover:bg-cyan-400/[0.06] ${compact ? '' : 'p-2.5'}`}
              >
                {content}
              </button>
            </li>
          );
        }
        return (
          <li key={entry.key} className={`flex items-center gap-2 rounded-xl border border-white/10 bg-black/25 p-1.5 ${compact ? '' : 'p-2.5'}`}>
            {content}
          </li>
        );
      })}
    </ul>
  );
}
