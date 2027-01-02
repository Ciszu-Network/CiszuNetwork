'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useDebugMode } from '@ciszu/ui';
import type { ShopCurrency, ShopItem } from '@/lib/economy/types';
import { useSeasonT } from '@/lib/seasonI18n';
import { CosmeticVisual, COSMETIC_CATEGORY_META } from '@/components/cosmetics/CosmeticVisual';
import { localized } from '@/lib/seasons';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { CartIcon, CreatorLine, InteractionButtons, RarityBadge, type InteractionKind } from './ShopBits';
import {
  CategoryIcon,
  CurrencyIcon,
  DiscountIcon,
  LimitedIcon,
  LimitedTimeTag,
  PlayIcon,
  SeasonCurrencySelector,
  ShopItemActionsMenu,
  TrialCountdown,
  formatCountdown,
  seasonCoinGradient,
  useNow,
  type SeasonMeta,
} from './ShopUi';

export function SeasonInfoBanner({ season, balance }: { season: SeasonMeta; balance: number }) {
  const { t, lang } = useSeasonT();
  return (
    <div
      className="relative overflow-hidden rounded-2xl border p-3.5"
      style={{
        borderColor: `${season.colors.primary}55`,
        background: `linear-gradient(120deg, ${season.colors.primary}1f, rgba(0,0,0,0.35) 45%, ${season.colors.secondary}1a)`,
      }}
    >
      <div className="pointer-events-none absolute inset-0 opacity-40" style={{ background: `radial-gradient(circle at 85% 20%, ${season.colors.accent}33, transparent 45%)` }} />
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.18em]"
            style={{ borderColor: `${season.currency.color}66`, background: `linear-gradient(135deg, ${season.currency.color}33, ${season.currency.color2}22)`, color: season.colors.text }}
          >
            <CurrencyIcon currency="COINS" season={season} size={15} />
            {t('shopSeasonBadge')} · {season.name} {season.year}
          </span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-black uppercase tracking-widest"
            style={{ borderColor: `${season.currency.color}55`, backgroundColor: `${season.currency.color}1c`, color: season.currency.color }}
          >
            <CurrencyIcon currency="COINS" season={season} size={13} /> {balance.toLocaleString()} {season.currencyName}
          </span>
        </div>
        <span className="inline-flex items-center gap-2 text-[8px] font-bold uppercase tracking-widest text-white/45">
          <span className="inline-flex items-center gap-1" style={{ color: season.colors.accent }}>
            <CategoryIcon category="bundle" size={12} /> {t('seasonshop')}
          </span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">{localized(season.currency.name, lang)}</span>
        </span>
      </div>
    </div>
  );
}

export default function SeasonItemCard({
  item,
  season,
  autoCartPay,
  busy,
  onOpenInfo,
  onToggleInteraction,
  onBuy,
  onAddToCart,
  onEquip,
  onTrial,
  interactionBusy,
}: {
  item: ShopItem;
  season: SeasonMeta;
  autoCartPay: boolean;
  busy: boolean;
  onOpenInfo: (item: ShopItem) => void;
  onToggleInteraction: (item: ShopItem, kind: InteractionKind) => void;
  onBuy: (item: ShopItem, currency: ShopCurrency) => void;
  onAddToCart: (item: ShopItem, currency: ShopCurrency) => void;
  onEquip: (item: ShopItem) => void;
  onTrial: (item: ShopItem) => void;
  interactionBusy: boolean;
}) {
  const { t } = useSeasonT();
  const debug = useDebugMode();
  const showIds = debug.features.showIds;
  const now = useNow(1000);
  const allowCoins = Number(item.price_coins ?? 0) > 0;
  const [selectedCurrency, setSelectedCurrency] = useState<ShopCurrency>(allowCoins ? 'COINS' : 'BEATZ');
  useEffect(() => {
    if (!allowCoins) setSelectedCurrency('BEATZ');
  }, [allowCoins]);

  const currency = allowCoins ? selectedCurrency : 'BEATZ';
  const permanentOwned = Boolean(item.permanent_owned ?? (item.owned && !item.is_trial));
  const trialActive = Boolean(item.is_trial && item.trial_expires_at && Date.parse(item.trial_expires_at) > now);
  const equipped = Boolean(item.equippedSlot);
  const equippable = item.category !== 'booster' && item.category !== 'bundle';
  const categoryMeta = COSMETIC_CATEGORY_META[item.category] ?? { label: item.category, color: '#94a3b8' };
  const acquired = String(item.acquisition ?? '');
  const passLevel = Number(item.pass_level ?? 0);
  const isNew = Boolean(item.is_new || season.isNewStore);
  const canBuy = !busy;
  const unitCoins = Number(item.price_coins ?? 0);
  const unitPoints = Math.max(0, Math.round(Number(item.effective_price_points ?? item.price_points)));
  const unit = currency === 'COINS' ? unitCoins : unitPoints;
  const listCoins = Number(item.list_price_coins ?? 0);
  const listPoints = Number(item.list_price_points ?? (item.base_price_points ?? item.price_points));
  const hasDiscount = currency === 'COINS' ? listCoins > unitCoins : listPoints > unitPoints;
  const discountPercent = hasDiscount && (currency === 'COINS' ? listCoins : listPoints) > 0
    ? Math.max(1, Math.round((((currency === 'COINS' ? listCoins : listPoints) - unit) / (currency === 'COINS' ? listCoins : listPoints)) * 100))
    : 0;
  const limitedUntil = item.limited_until ?? season.endAt;
  const trialRemaining = trialActive && item.trial_expires_at ? Date.parse(item.trial_expires_at) - now : 0;
  const previewable = !['booster', 'bundle'].includes(item.category);

  const buyLabel = autoCartPay
    ? (currency === 'COINS' ? `${t('buyWithCoins', { currency: season.currencyName })}` : t('buyWithBeatz'))
    : 'Añadir al carrito';

  const buyButtonStyle: React.CSSProperties = currency === 'COINS'
    ? { background: seasonCoinGradient(season), color: '#0b0b12', borderColor: `${season.currency.color}aa` }
    : { background: 'linear-gradient(90deg, rgba(34,211,238,0.22), rgba(217,70,239,0.22), rgba(251,191,36,0.16))', borderColor: 'rgba(217,70,239,0.35)', color: '#fff' };

  return (
    <article
      data-shop-item={item.id}
      className="flex flex-col overflow-hidden rounded-2xl border bg-black/40 transition"
      style={{
        borderColor: `${season.colors.primary}33`,
        boxShadow: trialActive ? `0 0 28px -18px ${season.colors.primary}` : undefined,
      }}
    >
      <button
        type="button"
        onClick={() => onOpenInfo(item)}
        className="relative h-32 overflow-hidden border-b border-white/5 bg-gradient-to-br from-white/[0.05] via-transparent to-white/[0.02] text-left"
      >
        <div className="absolute inset-0 opacity-60" style={{ background: `radial-gradient(circle at 70% 20%, ${season.colors.primary}33, transparent 55%)` }} />
        <div className="relative h-full p-2">
          <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} />
        </div>
        <span
          className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest backdrop-blur-md"
          style={{ color: categoryMeta.color, borderColor: `${categoryMeta.color}66`, backgroundColor: `${categoryMeta.color}1a` }}
        >
          <CategoryIcon category={item.category} size={10} /> {t('tagEvent')} · {season.name}
        </span>
        <div className="absolute right-2 top-2 flex flex-col items-end gap-1">
          <RarityBadge rarity={item.rarity} />
          {isNew && <span className="season-new-badge">{t('new')}</span>}
          {Boolean(item.trial_daily) && (
            <span className="rounded-full border border-cyan-300/55 bg-cyan-400/20 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-100 backdrop-blur-md">
              Ticket de prueba hoy
            </span>
          )}
        </div>
        <div className="absolute bottom-2 left-2 flex flex-wrap items-center gap-1">
          {trialActive && <TrialCountdown expiresAt={item.trial_expires_at} />}
          {permanentOwned && (
            <span className="rounded-full border border-emerald-300/35 bg-black/70 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-300 backdrop-blur-md">
              En inventario
            </span>
          )}
        </div>
      </button>

      <div className="flex flex-1 flex-col p-3">
        <button type="button" onClick={() => onOpenInfo(item)} className="text-center">
          <h3 className="font-header text-base font-black leading-tight text-white transition hover:text-cyan-200">{item.name}</h3>
        </button>
        {showIds && <p className="mt-0.5 break-all text-center font-mono text-[7px] text-neon-cyan/60" title="ID del objeto">ID: {item.id}</p>}
        <p className="mt-1 text-center text-[9px] leading-relaxed text-white/45">{item.description}</p>
        <p className="mt-1.5 flex items-center justify-center gap-1.5 text-center text-[8px] font-black uppercase tracking-widest" style={{ color: season.colors.accent }}>
          <SpanIcon />
          {acquired === 'pass_free'
            ? t('acquisitionPassFree', { level: passLevel })
            : acquired === 'pass_premium'
              ? t('acquisitionPassPremium', { level: passLevel })
              : t('acquisitionEvent')}
        </p>
        <CreatorLine item={item} compact centered />
        {trialActive && item.trial_expires_at && (
          <p className="mt-2 text-center text-[8px] font-black uppercase tracking-widest text-cyan-200">
            Prueba limitada · quedan {formatCountdown(trialRemaining)}
          </p>
        )}

        <div className="mt-2.5">
          <SeasonCurrencySelector item={item} value={currency} onChange={setSelectedCurrency} season={season} compact />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
          <InteractionButtons
            item={item}
            onToggle={onToggleInteraction}
            disabled={interactionBusy || busy}
            compact
            centered
          />
          <ShopItemActionsMenu item={item} onInfo={() => onOpenInfo(item)} />
        </div>

        <div className="mt-auto pt-3">
          {permanentOwned && equippable ? (
            <button
              type="button"
              disabled={busy || equipped}
              onClick={() => onEquip(item)}
              className="w-full rounded-xl border border-white/15 bg-white/5 py-2 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-cyan-300/45 hover:bg-cyan-300/10 disabled:cursor-default disabled:opacity-60"
            >
              {busy ? '…' : equipped ? 'EQUIPADO' : 'EQUIPAR'}
            </button>
          ) : (
            <>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => {
                    if (autoCartPay) onBuy(item, currency);
                    else onAddToCart(item, currency);
                  }}
                  style={buyButtonStyle}
                  className="min-w-0 flex-1 rounded-xl border py-2 text-[9px] font-black uppercase tracking-widest transition hover:brightness-110 disabled:opacity-40"
                >
                  {busy ? (
                    <span className="inline-flex items-center justify-center gap-1.5"><span className="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white" /> Comprando…</span>
                  ) : (
                    <span className="inline-flex items-center justify-center gap-1.5">
                      {currency === 'COINS' ? <CurrencyIcon currency="COINS" season={season} size={12} /> : <BeatzIcon size={12} />}
                      {buyLabel}
                    </span>
                  )}
                </button>
                {autoCartPay && (
                  <button
                    type="button"
                    disabled={!canBuy}
                    onClick={() => onAddToCart(item, currency)}
                    className="grid w-9 place-items-center rounded-xl border border-cyan-300/25 bg-cyan-400/10 text-cyan-200 transition hover:border-cyan-300/50 hover:bg-cyan-400/20 disabled:opacity-40"
                    title="Añadir al carrito"
                    aria-label={`Añadir ${item.name} al carrito`}
                  >
                    <CartIcon size={14} />
                  </button>
                )}
              </div>
              {trialActive && equippable && (
                <button
                  type="button"
                  disabled={busy || equipped}
                  onClick={() => onEquip(item)}
                  className="mt-1.5 w-full rounded-xl border border-cyan-300/35 bg-cyan-400/10 py-1.5 text-[8px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20 disabled:opacity-45"
                >
                  {equipped ? 'EQUIPADO EN PRUEBA' : 'EQUIPAR EN PRUEBA'}
                </button>
              )}
              {previewable && !permanentOwned && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onTrial(item)}
                  className={`mt-1.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${
                    Number(item.trial_tickets ?? 0) > 0
                      ? 'border-cyan-300/45 bg-cyan-400/15 text-cyan-100 hover:bg-cyan-400/25'
                      : 'border-cyan-300/25 bg-cyan-400/[0.06] text-cyan-100/80 hover:border-cyan-300/45 hover:bg-cyan-400/10'
                  }`}
                >
                  <PlayIcon size={11} />
                  {Number(item.trial_tickets ?? 0) > 0
                    ? `Probar · ${Number(item.trial_tickets)} ticket(s) · ${Number(item.trial_hours ?? 12)} h`
                    : 'Probar · vista previa'}
                </button>
              )}
            </>
          )}

          {(hasDiscount || limitedUntil) && (
            <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-black/30 px-2 py-1.5">
              {hasDiscount && (
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-300/45 bg-amber-400/20 px-1.5 py-0.5 text-[7px] font-black uppercase tracking-widest text-amber-100">
                  <DiscountIcon size={10} /> -{discountPercent}% REBAJA
                  <span className="line-through decoration-rose-300/80 opacity-60">
                    {(currency === 'COINS' ? listCoins : listPoints).toLocaleString()}
                  </span>
                </span>
              )}
              {limitedUntil && <LimitedTimeTag until={limitedUntil} />}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function SpanIcon() {
  return <LimitedIcon size={10} />;
}
