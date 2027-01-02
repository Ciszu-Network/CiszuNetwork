'use client';

import React, { useMemo, useState } from 'react';
import { useToast } from '@ciszu/ui';
import { useSeason } from '@/components/season/SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { SeasonCurrencyGlyph, SeasonNewBadge } from '@/components/season/SeasonUi';
import type { ShopCurrency, ShopItem } from '@/lib/economy/types';
import { CosmeticVisual, COSMETIC_CATEGORY_META, COSMETIC_RARITY_META } from '@/components/cosmetics/CosmeticVisual';
import { localized } from '@/lib/seasons';
import { CartIcon, CreatorLine, InfoIcon, InteractionButtons, PriceDisplay, RarityBadge, type InteractionKind } from './ShopBits';
import type { InsufficientNeed } from './ShopModals';

/** Sección de exclusivos de la temporada activa: compra con Beatz o moneda estacional. */
export default function SeasonShopSection({
  items,
  autoCartPay,
  onBuyNow,
  onAddToCart,
  onOpenItem,
  onToggleInteraction,
  onInsufficient,
  balances,
}: {
  items: ShopItem[];
  autoCartPay: boolean;
  onBuyNow: (item: ShopItem, currency: ShopCurrency, quantity: number) => Promise<void> | void;
  onAddToCart: (item: ShopItem, currency: ShopCurrency, quantity: number) => void;
  onOpenItem: (item: ShopItem) => void;
  onToggleInteraction: (item: ShopItem, kind: InteractionKind) => void;
  onInsufficient: (need: InsufficientNeed) => void;
  balances: { points: number | null; coins: number | null };
}) {
  const { data } = useSeason();
  const { t, lang } = useSeasonT();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [category, setCategory] = useState<string>('all');
  const [rarity, setRarity] = useState<string>('all');
  const season = data?.season;
  const balance = Number(data?.viewer?.wallet?.balance ?? 0);

  const categories = useMemo(
    () => Array.from(new Set(items.map((item) => item.category))),
    [items],
  );
  const visible = useMemo(() => items.filter((item) => (
    (category === 'all' || item.category === category) &&
    (rarity === 'all' || item.rarity === rarity)
  )), [category, items, rarity]);

  const buyWithBeatz = async (item: ShopItem) => {
    if (!autoCartPay) {
      onAddToCart(item, 'BEATZ', 1);
      return;
    }
    if (balances.points !== null && Number(item.effective_price_points ?? item.price_points) > balances.points) {
      onInsufficient({ currency: 'BEATZ', missing: Number(item.effective_price_points ?? item.price_points) - balances.points, required: Number(item.effective_price_points ?? item.price_points), balance: balances.points });
      return;
    }
    setBusy(`${item.id}:beatz`);
    try {
      await onBuyNow(item, 'BEATZ', 1);
    } catch {
      toast('No se pudo comprar.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const buyWithCoins = async (item: ShopItem) => {
    if (!autoCartPay) {
      onAddToCart(item, 'COINS', 1);
      return;
    }
    const priceCoins = Number(item.price_coins ?? 0);
    if (balances.coins !== null && priceCoins > balances.coins) {
      onInsufficient({ currency: 'COINS', missing: priceCoins - balances.coins, required: priceCoins, balance: balances.coins });
      return;
    }
    setBusy(`${item.id}:coins`);
    try {
      await onBuyNow(item, 'COINS', 1);
    } catch {
      toast('No se pudo comprar.', 'error');
    } finally {
      setBusy(null);
    }
  };

  if (!season) return null;

  return (
    <div className="space-y-4">
      {/* Indicador de temporada + filtros reales */}
      <div
        className="space-y-2 rounded-2xl border bg-black/35 p-3"
        style={{ borderColor: `${season.colors.primary}44` }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.2em]" style={{ color: season.colors.primary }}>
              {t('shopSeasonBadge')} · {localized(season.name, lang)} {season.year}
              {season.isNew.store ? <SeasonNewBadge /> : null}
            </span>
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-black uppercase tracking-widest"
              style={{ borderColor: `${season.currency.color}55`, backgroundColor: `${season.currency.color}14`, color: season.currency.color }}
            >
              <SeasonCurrencyGlyph icon={season.currency.icon} size={13} /> {balance.toLocaleString()} {localized(season.currency.name, lang)}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategory('all')}
              className={`rounded-lg px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                category === 'all' ? 'text-black' : 'border border-white/10 bg-white/5 text-white/45 hover:text-white'
              }`}
              style={category === 'all' ? { backgroundColor: season.colors.primary } : undefined}
            >
              {t('seasonshop')} ({items.length})
            </button>
            {categories.map((cat) => {
              const meta = COSMETIC_CATEGORY_META[cat] ?? { label: cat, color: '#94a3b8' };
              const count = items.filter((item) => item.category === cat).length;
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                    active ? 'border-white/25 bg-white/10 text-white' : 'border-transparent bg-white/5 text-white/45 hover:text-white'
                  }`}
                  style={active ? { borderColor: `${meta.color}88`, backgroundColor: `${meta.color}1f`, color: meta.color } : undefined}
                >
                  {meta.label} ({count})
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 pt-2">
          <span className="px-1 text-[7px] font-black uppercase tracking-[0.25em] text-white/30">Rareza</span>
          <button
            type="button"
            onClick={() => setRarity('all')}
            className={`rounded-lg border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest transition ${rarity === 'all' ? 'border-white/25 bg-white/10 text-white' : 'border-transparent text-white/40 hover:text-white'}`}
          >
            Todas
          </button>
          {(['common', 'rare', 'epic', 'legendary'] as const).map((key) => {
            const meta = COSMETIC_RARITY_META[key];
            const active = rarity === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setRarity(key)}
                className={`rounded-lg border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest transition ${active ? 'text-white' : 'border-transparent text-white/40 hover:text-white'}`}
                style={active ? { borderColor: `${meta.color}99`, backgroundColor: `${meta.color}24` } : undefined}
              >
                {meta.label} ({items.filter((item) => item.rarity === key).length})
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-[9px] font-bold uppercase tracking-widest text-white/35">
        {t('shopSeasonBadge')} · {t('eventsMenuNote')} · {season.seasonKey}
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visible.map((item) => {
          const coins = Number(item.price_coins ?? 0);
          const categoryMeta = COSMETIC_CATEGORY_META[item.category] ?? { label: item.category, color: '#94a3b8' };
          const acquired = String(item.acquisition ?? '');
          const passLevel = Number(item.pass_level ?? 0);
          const isNew = Boolean(item.is_new || season.isNew.store);
          const canBuy = !item.owned && busy === null;
          return (
            <div
              key={item.id}
              data-shop-item={item.id}
              className="flex flex-col overflow-hidden rounded-2xl border bg-black/40 transition hover:border-white/20"
              style={{ borderColor: `${season.colors.primary}33` }}
            >
              <button type="button" onClick={() => onOpenItem(item)} className="relative h-28 overflow-hidden border-b border-white/5 bg-gradient-to-br from-white/[0.05] via-transparent to-white/[0.02] text-left">
                <div className="absolute inset-0 opacity-60" style={{ background: `radial-gradient(circle at 70% 20%, ${season.colors.primary}33, transparent 55%)` }} />
                <div className="relative h-full p-2">
                  <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} />
                </div>
                <span
                  className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest backdrop-blur-md"
                  style={{ color: categoryMeta.color, borderColor: `${categoryMeta.color}66`, backgroundColor: `${categoryMeta.color}1a` }}
                >
                  {t('tagEvent')} · {localized(season.name, lang)}
                </span>
                <div className="absolute right-2 top-2 flex flex-col items-end gap-1">
                  <RarityBadge rarity={item.rarity} />
                  {isNew && <SeasonNewBadge />}
                </div>
                {item.owned && (
                  <span className="absolute bottom-2 right-2 rounded-full border border-emerald-300/35 bg-black/70 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-300 backdrop-blur-md">
                    En inventario
                  </span>
                )}
              </button>
              <div className="flex flex-1 flex-col p-3">
                <button type="button" onClick={() => onOpenItem(item)} className="text-left font-header text-base font-black leading-tight text-white hover:text-cyan-200">{item.name}</button>
                <p className="mt-1 line-clamp-2 text-[9px] leading-relaxed text-white/40">{item.description}</p>
                <CreatorLine item={item} compact />
                <p className="mt-1.5 text-[7px] font-black uppercase tracking-widest" style={{ color: season.colors.accent }}>
                  {acquired === 'pass_free'
                    ? t('acquisitionPassFree', { level: passLevel })
                    : acquired === 'pass_premium'
                      ? t('acquisitionPassPremium', { level: passLevel })
                      : t('acquisitionEvent')}
                </p>
                <div className="mt-2 space-y-1.5">
                  <PriceDisplay item={item} currency="BEATZ" showDiscountReason={false} />
                  <PriceDisplay item={item} currency="COINS" showDiscountReason={false} />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <InteractionButtons item={item} onToggle={onToggleInteraction} compact />
                  <button type="button" onClick={() => onOpenItem(item)} className="rounded-lg border border-white/10 p-1.5 text-white/40 hover:border-white/25 hover:text-white" title="Ver información" aria-label={`Ver información de ${item.name}`}>
                    <InfoIcon size={13} />
                  </button>
                </div>
                {!item.owned ? (
                  <div className="mt-auto space-y-1.5 pt-3">
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => void buyWithBeatz(item)}
                        className="min-w-0 flex-1 rounded-xl border border-fuchsia-400/25 bg-gradient-to-r from-cyan-400/15 via-fuchsia-500/15 to-amber-300/10 py-2 text-[8px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-300/50 disabled:opacity-40"
                      >
                        {busy === `${item.id}:beatz` ? 'Comprando…' : autoCartPay ? `${t('buyWithBeatz')}` : 'Añadir al carrito'}
                      </button>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onAddToCart(item, 'BEATZ', 1)}
                        className="grid w-8 place-items-center rounded-xl border border-cyan-300/25 bg-cyan-400/10 text-cyan-200 transition hover:bg-cyan-400/20 disabled:opacity-40"
                        title="Añadir al carrito (Beatz)"
                        aria-label={`Añadir ${item.name} al carrito con Beatz`}
                      >
                        <CartIcon size={13} />
                      </button>
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => void buyWithCoins(item)}
                        className="min-w-0 flex-1 rounded-xl py-2 text-[8px] font-black uppercase tracking-widest text-black transition disabled:opacity-40"
                        style={{ backgroundColor: season.currency.color }}
                      >
                        {busy === `${item.id}:coins` ? 'Comprando…' : (
                          <span className="inline-flex items-center justify-center gap-1">
                            <SeasonCurrencyGlyph icon={season.currency.icon} size={11} /> {coins}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onAddToCart(item, 'COINS', 1)}
                        className="grid w-8 place-items-center rounded-xl border border-amber-300/30 bg-amber-400/15 text-amber-100 transition hover:bg-amber-400/25 disabled:opacity-40"
                        title="Añadir al carrito (moneda de temporada)"
                        aria-label={`Añadir ${item.name} al carrito con moneda de temporada`}
                      >
                        <CartIcon size={13} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-auto pt-3 text-center text-[8px] font-black uppercase tracking-widest text-emerald-300">✓ En tu inventario</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {visible.length === 0 && (
        <p className="py-10 text-center text-[10px] font-black uppercase tracking-widest text-white/35">{t('codeNotAvailable')}</p>
      )}
    </div>
  );
}
