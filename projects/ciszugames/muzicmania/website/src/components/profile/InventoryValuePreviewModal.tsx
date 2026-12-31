'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import type { ShopItem } from '@/lib/economy/types';
import { formatMzP } from '@/lib/economy/format';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { CosmeticVisual, COSMETIC_CATEGORY_META } from '@/components/cosmetics/CosmeticVisual';
import { InteractionButtons, RarityBadge, type InteractionKind } from '@/components/shop/ShopBits';
import { CategoryIcon, CheckIcon, CurrencyIcon, ShopModalShell, type SeasonMeta } from '@/components/shop/ShopUi';

export type InventoryValueTab = 'BEATZ' | 'COINS';

export interface InventoryValueRow {
  key: string;
  item: ShopItem;
  quantity: number;
  beatsUnit: number;
  beatsValue: number;
  coinsUnit: number;
  coinsValue: number;
  seasonal: boolean;
  equipped: boolean;
}

export function InventoryValuePreviewModal({
  open,
  tab,
  onTabChange,
  rows,
  seasonMeta,
  seasonBalance,
  previewName,
  canInteract,
  interactionBusy = false,
  isInteractionBusy,
  onClose,
  onToggleInteraction,
  onInfo,
}: {
  open: boolean;
  tab: InventoryValueTab;
  onTabChange: (tab: InventoryValueTab) => void;
  rows: InventoryValueRow[];
  seasonMeta: SeasonMeta | null;
  seasonBalance: number | null;
  previewName?: string | null;
  canInteract: boolean;
  interactionBusy?: boolean;
  isInteractionBusy?: (itemId: string, kind: InteractionKind) => boolean;
  onClose: () => void;
  onToggleInteraction: (item: ShopItem, kind: InteractionKind) => void;
  onInfo: (item: ShopItem) => void;
}) {
  const coinName = seasonMeta?.currencyName ?? 'moneda de temporada';
  const coinShort = seasonMeta?.currencyShort ?? 'monedas';
  const coinColor = seasonMeta?.currency.color ?? '#f59e0b';
  const coinColor2 = seasonMeta?.currency.color2 ?? '#ef4444';

  const beatsRows = useMemo(
    () => [...rows].sort((a, b) => b.beatsValue - a.beatsValue || a.item.name.localeCompare(b.item.name)),
    [rows],
  );
  const coinRows = useMemo(
    () => rows
      .filter((row) => row.seasonal || row.coinsValue > 0)
      .sort((a, b) => b.coinsValue - a.coinsValue || Number(b.seasonal) - Number(a.seasonal) || a.item.name.localeCompare(b.item.name)),
    [rows],
  );
  const beatsTotal = useMemo(() => rows.reduce((sum, row) => sum + row.beatsValue, 0), [rows]);
  const coinsTotal = useMemo(() => coinRows.reduce((sum, row) => sum + row.coinsValue, 0), [coinRows]);

  if (!open) return null;

  const visibleRows = tab === 'BEATZ' ? beatsRows : coinRows;
  const emptyTitle = tab === 'BEATZ'
    ? 'Todavía no hay objetos con valor en Beatz'
    : seasonMeta
      ? `Sin objetos con valor en ${coinName}`
      : 'Sin objetos de temporada';
  const emptyDescription = tab === 'BEATZ'
    ? 'Los objetos comprados o ganados aparecerán aquí con su valor actual.'
    : seasonMeta
      ? 'Los objetos de temporada comprados o ganados aparecerán aquí con su valor en moneda.'
      : 'No hay una temporada activa ahora mismo. Cuando haya una, verás aquí tus objetos de temporada.';

  return (
    <ShopModalShell onClose={onClose} maxWidth="max-w-3xl" ariaLabel="Valor del inventario" zIndex={980}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-yellow-300">Inventario · Valor actual</p>
          <h3 className="mt-1 font-header text-2xl font-black uppercase italic leading-none text-white">Valor del inventario</h3>
          <p className="mt-1.5 text-[9px] font-bold uppercase tracking-widest text-white/35">
            Desglose de tus objetos, su valor actual y acciones rápidas.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white"
          aria-label="Cerrar"
        >
          ✕
        </button>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2" role="tablist" aria-label="Moneda del inventario">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'BEATZ'}
          onClick={() => onTabChange('BEATZ')}
          className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left transition ${
            tab === 'BEATZ'
              ? 'border-yellow-300/50 bg-yellow-300/15 text-yellow-100'
              : 'border-white/10 bg-white/[0.02] text-white/45 hover:border-white/25 hover:text-white'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest">
            <BeatzIcon size={13} /> Beatz
          </span>
          <span className="text-[9px] font-black tabular-nums">{beatsTotal.toLocaleString('es-VE')}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'COINS'}
          onClick={() => onTabChange('COINS')}
          className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left transition ${
            tab === 'COINS'
              ? 'text-white'
              : 'border-white/10 bg-white/[0.02] text-white/45 hover:border-white/25 hover:text-white'
          }`}
          style={tab === 'COINS'
            ? {
                borderColor: `${coinColor}88`,
                background: `linear-gradient(135deg, ${coinColor}2b, ${coinColor2}1c)`,
              }
            : undefined}
        >
          <span className="inline-flex min-w-0 items-center gap-1.5 text-[9px] font-black uppercase tracking-widest">
            <CurrencyIcon currency="COINS" season={seasonMeta} size={13} />
            <span className="truncate">{seasonMeta?.currencyName ?? 'Temporada'}</span>
          </span>
          <span className="shrink-0 text-[9px] font-black tabular-nums">{coinsTotal.toLocaleString('es-VE')}</span>
        </button>
      </div>

      {tab === 'BEATZ' ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-yellow-300/25 bg-gradient-to-r from-yellow-300/10 via-amber-400/5 to-transparent p-4">
          <div className="min-w-0">
            <p className="text-[8px] font-black uppercase tracking-[0.25em] text-yellow-300/80">Valor total del inventario</p>
            <p className="mt-1 inline-flex items-center gap-1.5 font-header text-2xl font-black italic text-yellow-100">
              <BeatzIcon size={20} /> {formatMzP(beatsTotal)}
            </p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-white/35">
              Precio actual de cada objeto × cantidad · no es tu saldo disponible.
            </p>
          </div>
          <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/50">
            {beatsRows.length} objeto(s)
          </span>
        </div>
      ) : (
        <div
          className="mt-3 rounded-2xl border p-4"
          style={{
            borderColor: `${coinColor}44`,
            background: `linear-gradient(135deg, ${coinColor}1f, ${coinColor2}12)`,
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[8px] font-black uppercase tracking-[0.25em]" style={{ color: coinColor }}>
                Valor en {coinName}
              </p>
              <p className="mt-1 inline-flex flex-wrap items-center gap-1.5 font-header text-2xl font-black italic text-white">
                <CurrencyIcon currency="COINS" season={seasonMeta} size={20} />
                {coinsTotal.toLocaleString('es-VE')}
                <span className="font-header text-sm not-italic text-white/55">{coinShort}</span>
              </p>
              <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-white/35">
                Precio en moneda de temporada × cantidad · no es tu saldo disponible.
              </p>
            </div>
            <div className="text-right">
              {seasonBalance !== null && (
                <>
                  <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/35">Saldo actual</p>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-black tabular-nums text-white">
                    <CurrencyIcon currency="COINS" season={seasonMeta} size={14} /> {seasonBalance.toLocaleString('es-VE')}
                  </p>
                </>
              )}
              <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-white/30">
                {coinRows.length} objeto(s)
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="mt-3 space-y-2.5">
        {visibleRows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center">
            <p className="text-[10px] font-black uppercase tracking-widest text-white/50">{emptyTitle}</p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-white/30">{emptyDescription}</p>
            {tab === 'COINS' && seasonMeta && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/30 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/55">
                <CurrencyIcon currency="COINS" season={seasonMeta} size={12} /> Saldo actual: {seasonBalance === null ? '—' : seasonBalance.toLocaleString('es-VE')} {coinShort}
              </p>
            )}
            {tab === 'BEATZ' && (
              <Link
                href="/shop"
                className="mt-3 inline-flex rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20"
              >
                Explorar Twangies
              </Link>
            )}
          </div>
        ) : (
          visibleRows.map((row) => {
            const categoryMeta = COSMETIC_CATEGORY_META[row.item.category] ?? { label: row.item.category, color: '#94a3b8' };
            const unit = tab === 'BEATZ' ? row.beatsUnit : row.coinsUnit;
            const value = tab === 'BEATZ' ? row.beatsValue : row.coinsValue;
            return (
              <article key={row.key} className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3 sm:flex-row">
                <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-white/[0.06] via-black/40 to-fuchsia-500/10 p-1.5 sm:w-28">
                  <CosmeticVisual item={{ ...row.item, metadata: row.item.metadata ?? null }} compact previewName={previewName} />
                  <span
                    className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[7px] font-black uppercase tracking-widest backdrop-blur-md"
                    style={{ color: categoryMeta.color, borderColor: `${categoryMeta.color}66`, backgroundColor: `${categoryMeta.color}1a` }}
                  >
                    <CategoryIcon category={row.item.category} size={9} /> {categoryMeta.label}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="truncate font-header text-sm font-black uppercase italic leading-tight text-white">{row.item.name}</h4>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <RarityBadge rarity={row.item.rarity} />
                        {row.quantity > 1 && (
                          <span className="rounded-full border border-cyan-300/35 bg-cyan-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200">
                            x{row.quantity}
                          </span>
                        )}
                        {row.equipped && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-yellow-300/35 bg-yellow-300/15 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-yellow-200">
                            <CheckIcon size={9} /> Equipado
                          </span>
                        )}
                        {row.seasonal && (
                          <span
                            className="rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest"
                            style={{ color: coinColor, borderColor: `${coinColor}55`, backgroundColor: `${coinColor}18` }}
                          >
                            Temporada
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      {tab === 'BEATZ' ? (
                        row.beatsValue > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-yellow-300/30 bg-yellow-300/10 px-2.5 py-1 text-[10px] font-black tabular-nums text-yellow-100">
                            <BeatzIcon size={12} /> {row.beatsValue.toLocaleString('es-VE')} Beatz
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/35">
                            Sin valor en Beatz
                          </span>
                        )
                      ) : row.coinsValue > 0 ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-black tabular-nums text-white"
                          style={{ borderColor: `${coinColor}55`, backgroundColor: `${coinColor}1f` }}
                        >
                          <CurrencyIcon currency="COINS" season={seasonMeta} size={12} /> {row.coinsValue.toLocaleString('es-VE')} {coinShort}
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/35">
                          Sin valor en {coinName}
                        </span>
                      )}
                      {row.quantity > 1 && unit > 0 && (
                        <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-white/35">
                          {unit.toLocaleString('es-VE')} × {row.quantity}
                        </p>
                      )}
                      {tab === 'BEATZ' && row.coinsValue > 0 && (
                        <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-white/30">
                          También {row.coinsValue.toLocaleString('es-VE')} {coinShort}
                        </p>
                      )}
                      {tab === 'COINS' && row.beatsValue > 0 && (
                        <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-white/30">
                          También {row.beatsValue.toLocaleString('es-VE')} Beatz
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[9px] leading-relaxed text-white/45">
                    {row.item.description || 'Objeto del inventario de MuzicMania.'}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInfo(row.item)}
                      className="rounded-lg border border-cyan-300/35 bg-cyan-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20"
                    >
                      Detalles
                    </button>
                    <Link
                      href={`/shop?item=${encodeURIComponent(row.item.slug)}`}
                      prefetch={false}
                      className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/65 transition hover:border-fuchsia-300/40 hover:text-fuchsia-200"
                    >
                      Ver en tienda
                    </Link>
                    {canInteract && (
                      <InteractionButtons
                        item={row.item}
                        kinds={['favorite', 'save']}
                        compact
                        disabled={interactionBusy}
                        busyKinds={(['favorite', 'save'] as InteractionKind[]).filter((kind) => isInteractionBusy?.(row.item.id, kind))}
                        onToggle={onToggleInteraction}
                      />
                    )}
                    {value > 0 && row.seasonal && tab === 'BEATZ' && (
                      <button
                        type="button"
                        onClick={() => onTabChange('COINS')}
                        className="rounded-lg border border-white/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/45 transition hover:border-white/25 hover:text-white"
                      >
                        Ver en temporada
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </ShopModalShell>
  );
}
