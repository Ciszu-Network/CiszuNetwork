'use client';

import React from 'react';
import Link from 'next/link';
import { Icon } from '@ciszu/ui';
import type { ShopCreator, ShopCurrency, ShopItem } from '@/lib/economy/types';
import { formatMzP } from '@/lib/economy/format';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import {
  ClockIcon,
  CurrencyIcon,
  DiscountIcon,
  LimitedIcon,
  PenIcon,
  PublisherIcon,
  RarityIcon,
  type SeasonMeta,
} from './ShopUi';

const RARITY_STYLES: Record<string, { label: string; gradient: string; glow: string; text: string; color: string }> = {
  common: {
    label: 'Común',
    gradient: 'linear-gradient(135deg, #94a3b8 0%, #64748b 55%, #334155 100%)',
    glow: 'rgba(148,163,184,0.55)',
    text: '#f8fafc',
    color: '#94a3b8',
  },
  rare: {
    label: 'Raro',
    gradient: 'linear-gradient(135deg, #38bdf8 0%, #2563eb 55%, #1e3a8a 100%)',
    glow: 'rgba(56,189,248,0.85)',
    text: '#eff6ff',
    color: '#38bdf8',
  },
  epic: {
    label: 'Épico',
    gradient: 'linear-gradient(135deg, #f0abfc 0%, #a855f7 45%, #6d28d9 75%, #ec4899 100%)',
    glow: 'rgba(192,132,252,0.9)',
    text: '#faf5ff',
    color: '#c084fc',
  },
  legendary: {
    label: 'Legendario',
    gradient: 'linear-gradient(135deg, #fef08a 0%, #f59e0b 42%, #f43f5e 78%, #a855f7 100%)',
    glow: 'rgba(251,191,36,0.95)',
    text: '#fffbeb',
    color: '#fbbf24',
  },
};

export function RarityBadge({ rarity, size = 'sm' }: { rarity: string; size?: 'sm' | 'md' }) {
  const meta = RARITY_STYLES[rarity] ?? RARITY_STYLES.common;
  return (
    <span
      className={`relative inline-flex shrink-0 items-center gap-1 overflow-hidden rounded-lg border border-white/35 font-black uppercase tracking-[0.18em] backdrop-blur-md ${
        size === 'md' ? 'px-3 py-1.5 text-[10px]' : 'px-2 py-1 text-[8px]'
      }`}
      style={{
        color: meta.text,
        backgroundImage: meta.gradient,
        boxShadow: `0 0 18px ${meta.glow}, inset 0 1px 0 rgba(255,255,255,0.45), inset 0 -10px 18px rgba(0,0,0,0.28)`,
        textShadow: '0 1px 6px rgba(0,0,0,0.55)',
      }}
      title={`Rareza ${meta.label}`}
    >
      <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_20%,rgba(255,255,255,0.45)_45%,transparent_65%)] opacity-70" />
      <span className="relative flex items-center leading-none drop-shadow-[0_0_4px_rgba(255,255,255,0.8)]">
        <RarityIcon rarity={rarity} size={size === 'md' ? 13 : 11} />
      </span>
      <span className="relative">{meta.label}</span>
    </span>
  );
}

function VerifiedMark({ size = 10 }: { size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center text-sky-300/80" title="Creador verificado">
      <Icon name="verified" size={size} className="text-sky-300/80" />
    </span>
  );
}

function creatorHref(creator: ShopCreator | null | undefined): string {
  if (!creator) return '/team';
  if (creator.username) return `/profile/@${encodeURIComponent(creator.username)}`;
  if (creator.id) return `/profile/${encodeURIComponent(creator.id)}`;
  return '/team';
}

/** Publicador y autor con estilo discreto: icono antes de la etiqueta. */
export function CreatorLine({ item, compact = false, centered = false }: { item: ShopItem; compact?: boolean; centered?: boolean }) {
  const safePublisher = item.publisher ?? { id: null, name: 'MuzicMania', username: 'muzicmania', avatar_url: null, verified: true };
  const safeAuthor = item.author ?? { id: null, name: 'MuzicMania', username: 'muzicmania', avatar_url: null, verified: true };
  return (
    <div className={`mt-2 flex flex-wrap items-center gap-x-3 gap-y-0.5 ${centered ? 'justify-center' : ''} ${compact ? 'text-[7px]' : 'text-[8px]'}`}>
      <span className="inline-flex min-w-0 items-center gap-1 text-white/35">
        <PublisherIcon size={compact ? 9 : 10} />
        <span className="uppercase tracking-widest">Publicado por</span>
        <Link
          href={creatorHref(safePublisher)}
          prefetch={false}
          className="inline-flex max-w-[140px] items-center gap-1 truncate font-bold text-white/60 transition hover:text-white hover:underline"
          title={`Ver perfil de ${safePublisher.name}`}
        >
          <span className="truncate">{safePublisher.name}</span>
          {safePublisher.verified && <VerifiedMark size={compact ? 9 : 10} />}
        </Link>
      </span>
      <span className="inline-flex min-w-0 items-center gap-1 text-white/35">
        <PenIcon size={compact ? 9 : 10} />
        <span className="uppercase tracking-widest">Autor</span>
        <Link
          href={creatorHref(safeAuthor)}
          prefetch={false}
          className="inline-flex max-w-[140px] items-center gap-1 truncate font-bold text-white/60 transition hover:text-white hover:underline"
          title={`Ver perfil de ${safeAuthor.name}`}
        >
          <span className="truncate">{safeAuthor.name}</span>
          {safeAuthor.verified && <VerifiedMark size={compact ? 9 : 10} />}
        </Link>
      </span>
    </div>
  );
}

export function PriceDisplay({
  item,
  currency = 'BEATZ',
  size = 'sm',
  showDiscountReason = true,
  season = null,
  coinName,
  showLimitedTag = false,
}: {
  item: ShopItem;
  currency?: ShopCurrency;
  size?: 'sm' | 'md' | 'lg';
  showDiscountReason?: boolean;
  season?: SeasonMeta | null;
  coinName?: string;
  showLimitedTag?: boolean;
}) {
  const isCoins = currency === 'COINS';
  const final = isCoins ? Number(item.price_coins ?? 0) : Number(item.effective_price_points ?? item.price_points);
  const before = isCoins
    ? Number(item.list_price_coins ?? 0)
    : Number(item.list_price_points ?? (item.discount ? (item.base_price_points ?? item.price_points) : final));
  const hasPromo = before > final;
  const realDiscount = Boolean(!isCoins && item.discount && (item.effective_price_points ?? item.price_points) < (item.base_price_points ?? item.price_points));
  const percent = hasPromo && before > 0 ? Math.max(1, Math.round(((before - final) / before) * 100)) : 0;
  const textSize = size === 'lg' ? 'text-2xl' : size === 'md' ? 'text-base' : 'text-[13px]';
  const resolvedCoinName = season?.currencyName ?? coinName ?? 'Monedas de temporada';
  const resolvedCoinShort = season?.currencyShort ?? coinName ?? 'Monedas';
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        {hasPromo && (
          <span className="inline-flex items-center gap-1 line-through decoration-rose-400/90 decoration-2 text-[10px] font-bold text-white/40">
            <DiscountIcon size={10} />
            {isCoins ? `${before.toLocaleString()} ${resolvedCoinShort}` : formatMzP(before)}
          </span>
        )}
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-black ${textSize} ${
            hasPromo
              ? 'border-emerald-300/40 bg-gradient-to-r from-emerald-400/15 via-cyan-400/10 to-fuchsia-400/10 text-emerald-100'
              : isCoins
                ? 'text-white'
                : 'border-fuchsia-400/35 bg-gradient-to-r from-blue-500/15 via-purple-500/15 to-fuchsia-500/15 text-fuchsia-100'
          }`}
          style={isCoins && season
            ? {
                borderColor: `${season.currency.color}66`,
                background: `linear-gradient(135deg, ${season.currency.color}26, ${season.currency.color2}1a)`,
              }
            : undefined}
        >
          {isCoins ? (
            <CurrencyIcon currency="COINS" season={season} size={size === 'lg' ? 18 : size === 'md' ? 14 : 12} />
          ) : (
            <BeatzIcon size={size === 'lg' ? 18 : size === 'md' ? 14 : 12} />
          )}
          {isCoins ? `${final.toLocaleString()} ${resolvedCoinName}` : formatMzP(final)}
        </span>
        {hasPromo && (
          <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[7px] font-black uppercase tracking-widest ${
            realDiscount ? 'border-rose-300/45 bg-rose-400/20 text-rose-100' : 'border-amber-300/45 bg-amber-400/20 text-amber-100'
          }`}>
            <DiscountIcon size={10} />
            {realDiscount ? `-${item.discount?.percent ?? percent}%` : `-${percent}%`}
          </span>
        )}
        {showLimitedTag && item.limited_until && (
          <span className="inline-flex items-center gap-1 rounded-full border border-rose-300/45 bg-rose-500/15 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-rose-100">
            <LimitedIcon size={10} /> Tiempo limitado
            <span className="inline-flex items-center gap-0.5 font-mono normal-case tracking-normal"><ClockIcon size={9} /> {Math.max(0, Math.ceil((Date.parse(item.limited_until) - Date.now()) / 86400000))}d</span>
          </span>
        )}
      </div>
      {showDiscountReason && realDiscount && item.discount && (
        <p className="text-[8px] leading-relaxed text-emerald-300/80">
          {item.discount.state_label ?? item.discount.state}: {item.discount.reason}
        </p>
      )}
    </div>
  );
}

type InteractionKind = 'favorite' | 'save' | 'wish';

function InteractionIcon({ kind, filled }: { kind: InteractionKind; filled: boolean }) {
  if (kind === 'favorite') {
    return (
      <svg viewBox="0 0 24 24" width={13} height={13} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z" />
      </svg>
    );
  }
  if (kind === 'save') {
    return (
      <svg viewBox="0 0 24 24" width={13} height={13} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={13} height={13} fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2Z" /><circle cx="19" cy="18" r="1.4" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function InteractionButtons({
  item,
  onToggle,
  disabled = false,
  compact = false,
  kinds,
  centered = false,
  busyKinds,
}: {
  item: ShopItem;
  onToggle: (item: ShopItem, kind: InteractionKind) => void;
  disabled?: boolean;
  compact?: boolean;
  kinds?: InteractionKind[];
  centered?: boolean;
  /** Kinds ocupados en este item; bloquea solo esos botones, no todos. */
  busyKinds?: InteractionKind[];
}) {
  const favoriteActive = Boolean(item.is_favorite);
  const favoriteOwned = Boolean(item.owned);
  const favoriteLocked = !favoriteOwned && favoriteActive;
  const buttons: Array<{
    kind: InteractionKind;
    active: boolean;
    count: number;
    title: string;
    disabled: boolean;
    activeClass: string;
  }> = [
    {
      kind: 'favorite',
      active: favoriteActive,
      count: Number(item.favorite_count ?? 0),
      title: favoriteLocked
        ? 'Favorito conservado: vuelve a poseer el artículo para poder quitarlo'
        : favoriteOwned
          ? 'Favorito (artículo en tu inventario)'
          : 'Los favoritos requieren tener el artículo en tu inventario',
      disabled: !favoriteOwned,
      activeClass: 'border-rose-400/60 bg-rose-500/25 text-rose-100 shadow-[0_0_14px_rgba(244,63,94,0.35)]',
    },
    {
      kind: 'save',
      active: Boolean(item.is_saved),
      count: Number(item.save_count ?? 0),
      title: 'Guardar para después',
      disabled: false,
      activeClass: 'border-amber-300/60 bg-amber-400/20 text-amber-100 shadow-[0_0_14px_rgba(251,191,36,0.3)]',
    },
    {
      kind: 'wish',
      active: Boolean(item.is_wished),
      count: Number(item.wish_count ?? 0),
      title: item.permanent_owned ? 'Ya tienes este artículo; los deseados se quitan al obtenerlo' : 'Marcar como deseado',
      disabled: Boolean(item.permanent_owned ?? (item.owned && !item.is_trial)),
      activeClass: 'border-fuchsia-300/60 bg-fuchsia-500/25 text-fuchsia-100 shadow-[0_0_14px_rgba(217,70,239,0.35)]',
    },
  ];
  const visibleButtons = kinds ? buttons.filter((button) => kinds.includes(button.kind)) : buttons;
  return (
    <div className={`flex items-center gap-1.5 ${centered ? 'justify-center' : ''}`}>
      {visibleButtons.map((button) => {
        const kindBusy = Boolean(busyKinds?.includes(button.kind));
        const isDisabled = disabled || button.disabled || kindBusy;
        return (
          <button
            key={button.kind}
            type="button"
            title={kindBusy ? 'Guardando…' : button.title}
            aria-label={button.title}
            aria-pressed={button.active}
            aria-busy={kindBusy || undefined}
            disabled={isDisabled}
            onClick={(event) => {
              event.stopPropagation();
              onToggle(item, button.kind);
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[8px] font-black transition ${
              button.active ? button.activeClass : 'border-white/10 bg-white/[0.03] text-white/45 hover:border-white/25 hover:text-white'
            } ${
              isDisabled
                ? `cursor-not-allowed ${button.active ? 'opacity-70' : 'opacity-35'}`
                : ''
            } ${kindBusy ? 'animate-pulse' : ''}`}
          >
            <InteractionIcon kind={button.kind} filled={button.active} />
            <span>{button.count}</span>
          </button>
        );
      })}
    </div>
  );
}

export function CartIcon({ size = 16 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" />
      <path d="M2.5 3.5h2.8l2.2 11.2h10.6l1.9-8.2H6.2" />
    </svg>
  );
}

export function InfoIcon({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.5h.01" />
    </svg>
  );
}

export { RARITY_STYLES };
export type { InteractionKind };
