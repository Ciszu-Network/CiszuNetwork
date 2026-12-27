'use client';

import React, { useMemo, useState } from 'react';
import { useToast } from '@ciszu/ui';
import { useSeason } from '@/components/season/SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { SeasonCurrencyGlyph, SeasonNewBadge } from '@/components/season/SeasonUi';
import { purchaseItem } from '@/lib/economy/client';
import { purchaseSeasonalItem } from '@/lib/seasonClient';
import { dispatchWalletUpdate, requestEconomyRefresh } from '@/lib/economy/useEconomy';
import type { ShopItem } from '@/lib/economy/types';
import { CosmeticVisual, COSMETIC_CATEGORY_META, COSMETIC_RARITY_META } from '@/components/cosmetics/CosmeticVisual';
import { formatMzP } from '@/lib/economy/format';
import { localized } from '@/lib/seasons';

/** Sección de exclusivos de la temporada activa: compra con Beatz o moneda estacional. */
export default function SeasonShopSection({
  items,
  onPurchased,
}: {
  items: ShopItem[];
  onPurchased: () => Promise<void> | void;
}) {
  const { data, setData, refresh } = useSeason();
  const { t, lang } = useSeasonT();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [category, setCategory] = useState<string>('all');
  const season = data?.season;
  const balance = Number(data?.viewer?.wallet?.balance ?? 0);

  const categories = useMemo(
    () => Array.from(new Set(items.map((item) => item.category))),
    [items],
  );
  const visible = category === 'all' ? items : items.filter((item) => item.category === category);

  const buyWithBeatz = async (item: ShopItem) => {
    setBusy(`${item.id}:beatz`);
    try {
      const result = await purchaseItem(item.id);
      dispatchWalletUpdate(result.points);
      requestEconomyRefresh();
      toast(`${item.name} ✓`, 'success');
      await onPurchased();
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : 'purchase_failed';
      toast(code === 'insufficient_points' ? 'Beatz insuficientes' : code === 'already_owned' ? 'Ya posees este objeto' : 'No se pudo comprar.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const buyWithCoins = async (item: ShopItem) => {
    setBusy(`${item.id}:coins`);
    try {
      const response = await purchaseSeasonalItem(item.id);
      if (response.context) setData(response.context);
      else await refresh();
      requestEconomyRefresh();
      toast(`${item.name} ✓`, 'success');
      await onPurchased();
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : 'purchase_failed';
      const message = code === 'insufficient_season_coins'
        ? `${localized(season?.currency.name ?? { en: 'coins', es: 'monedas' }, lang)} insuficientes`
        : code === 'already_owned'
          ? 'Ya posees este objeto'
          : 'No se pudo comprar.';
      toast(message, 'error');
    } finally {
      setBusy(null);
    }
  };

  if (!season) return null;

  return (
    <div className="space-y-4">
      {/* Indicador de temporada + filtro */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-black/35 p-3"
        style={{ borderColor: `${season.colors.primary}44` }}
      >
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
      <p className="text-[9px] font-bold uppercase tracking-widest text-white/35">
        {t('shopSeasonBadge')} · {t('eventsMenuNote')} · {season.seasonKey}
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visible.map((item) => {
          const points = item.effective_price_points ?? item.price_points;
          const coins = Number(item.price_coins ?? 0);
          const categoryMeta = COSMETIC_CATEGORY_META[item.category] ?? { label: item.category, color: '#94a3b8' };
          const rarityMeta = COSMETIC_RARITY_META[item.rarity] ?? COSMETIC_RARITY_META.common;
          const acquired = String(item.acquisition ?? '');
          const passLevel = Number(item.pass_level ?? 0);
          const isNew = Boolean(item.is_new || season.isNew.store);
          const canCoins = !item.owned && balance >= coins && busy === null;
          const canBeatz = !item.owned && busy === null;
          return (
            <div
              key={item.id}
              className="flex flex-col overflow-hidden rounded-2xl border bg-black/40 transition hover:border-white/20"
              style={{ borderColor: `${season.colors.primary}33` }}
            >
              <div className="relative h-28 overflow-hidden border-b border-white/5 bg-gradient-to-br from-white/[0.05] via-transparent to-white/[0.02]">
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
                  <span
                    className="rounded-md border px-1.5 py-0.5 text-[7px] font-black uppercase tracking-widest backdrop-blur-md"
                    style={{ color: rarityMeta.color, borderColor: `${rarityMeta.color}55`, backgroundColor: `${rarityMeta.color}1a` }}
                  >
                    {rarityMeta.label}
                  </span>
                  {isNew && <SeasonNewBadge />}
                </div>
                {item.owned && (
                  <span className="absolute bottom-2 right-2 rounded-full border border-emerald-300/35 bg-black/70 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-300 backdrop-blur-md">
                    En inventario
                  </span>
                )}
              </div>
              <div className="flex flex-1 flex-col p-3">
                <p className="font-header text-base font-black leading-tight text-white">{item.name}</p>
                <p className="mt-1 line-clamp-2 text-[9px] leading-relaxed text-white/40">{item.description}</p>
                <p className="mt-1.5 text-[7px] font-black uppercase tracking-widest" style={{ color: season.colors.accent }}>
                  {acquired === 'pass_free'
                    ? t('acquisitionPassFree', { level: passLevel })
                    : acquired === 'pass_premium'
                      ? t('acquisitionPassPremium', { level: passLevel })
                      : t('acquisitionEvent')}
                </p>
                {!item.owned ? (
                  <div className="mt-auto space-y-1.5 pt-3">
                    <button
                      type="button"
                      disabled={!canBeatz}
                      onClick={() => void buyWithBeatz(item)}
                      className="w-full rounded-xl border border-fuchsia-400/25 bg-gradient-to-r from-cyan-400/15 via-fuchsia-500/15 to-amber-300/10 py-2 text-[8px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-300/50 disabled:opacity-40"
                    >
                      {busy === `${item.id}:beatz` ? '…' : `${t('buyWithBeatz')} · ${formatMzP(points)}`}
                    </button>
                    <button
                      type="button"
                      disabled={!canCoins}
                      onClick={() => void buyWithCoins(item)}
                      className="w-full rounded-xl py-2 text-[8px] font-black uppercase tracking-widest text-black transition disabled:opacity-40"
                      style={{ backgroundColor: season.currency.color }}
                    >
                      {busy === `${item.id}:coins` ? '…' : (
                        <span className="inline-flex items-center justify-center gap-1">
                          <SeasonCurrencyGlyph icon={season.currency.icon} size={11} /> {coins} · {localized(season.currency.short, lang)}
                        </span>
                      )}
                    </button>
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
