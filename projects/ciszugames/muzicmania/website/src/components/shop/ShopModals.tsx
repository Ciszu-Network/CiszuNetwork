'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import type { ShopCurrency, ShopItem } from '@/lib/economy/types';
import { CosmeticVisual } from '@/components/cosmetics/CosmeticVisual';
import { CreatorLine, InteractionButtons, PriceDisplay, RarityBadge, type InteractionKind } from './ShopBits';

export interface InsufficientNeed {
  currency: ShopCurrency;
  missing: number;
  required: number;
  balance: number;
}

function ModalShell({
  children,
  onClose,
  maxWidth = 'max-w-lg',
  ariaLabel,
}: {
  children: React.ReactNode;
  onClose: () => void;
  maxWidth?: string;
  ariaLabel: string;
}) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-[230] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label={ariaLabel} onClick={onClose}>
      <div className={`max-h-[92vh] w-full overflow-y-auto rounded-3xl border border-white/10 bg-[#080812] p-5 shadow-[0_0_80px_-20px_rgba(168,85,247,0.6)] sm:p-6 ${maxWidth}`} onClick={(event) => event.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function QuantityModal({
  item,
  mode,
  initialCurrency = 'BEATZ',
  balances,
  coinName = 'monedas de temporada',
  onClose,
  onConfirm,
  onInsufficient,
}: {
  item: ShopItem;
  mode: 'buy' | 'cart';
  initialCurrency?: ShopCurrency;
  balances: { points: number | null; coins: number | null };
  coinName?: string;
  onClose: () => void;
  onConfirm: (quantity: number, currency: ShopCurrency) => void;
  onInsufficient?: (currency: ShopCurrency) => void;
}) {
  const allowCoins = Number(item.price_coins ?? 0) > 0;
  const [currency, setCurrency] = useState<ShopCurrency>(allowCoins ? initialCurrency : 'BEATZ');
  const unit = currency === 'COINS'
    ? Number(item.price_coins ?? 0)
    : Number(item.effective_price_points ?? item.price_points);
  const balance = currency === 'COINS' ? balances.coins : balances.points;
  const maxAffordable = unit > 0
    ? (balance === null ? 999 : Math.max(0, Math.min(999, Math.floor(balance / unit))))
    : 0;
  const [quantity, setQuantity] = useState(() => Math.max(1, Math.min(1, maxAffordable || 1)));

  useEffect(() => {
    setQuantity((current) => {
      if (maxAffordable <= 0) return 1;
      return Math.max(1, Math.min(current, maxAffordable));
    });
  }, [currency, maxAffordable]);

  const total = unit * quantity;
  const withoutFunds = maxAffordable <= 0;
  const canConfirm = !withoutFunds && quantity >= 1;
  const clamp = (value: number) => Math.max(1, Math.min(999, maxAffordable > 0 ? maxAffordable : 1, Math.round(value)));

  return (
    <ModalShell onClose={onClose} ariaLabel={`Comprar ${item.name}`}>
      <div className="flex items-start gap-4">
        <div className="h-20 w-24 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-black/50 p-1.5">
          <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} compact />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-300">Artículo acumulable</p>
          <h3 className="mt-1 font-header text-xl font-black uppercase italic leading-tight text-white">{item.name}</h3>
          <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-white/45">{item.description}</p>
        </div>
        <button type="button" onClick={onClose} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar">✕</button>
      </div>

      {allowCoins && (
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setCurrency('BEATZ')}
            className={`flex-1 rounded-xl border px-3 py-2 text-[9px] font-black uppercase tracking-widest transition ${currency === 'BEATZ' ? 'border-cyan-300/60 bg-cyan-400/15 text-cyan-100' : 'border-white/10 bg-white/[0.03] text-white/40'}`}
          >
            Pagar con Beatz
          </button>
          <button
            type="button"
            onClick={() => setCurrency('COINS')}
            className={`flex-1 rounded-xl border px-3 py-2 text-[9px] font-black uppercase tracking-widest transition ${currency === 'COINS' ? 'border-amber-300/60 bg-amber-400/15 text-amber-100' : 'border-white/10 bg-white/[0.03] text-white/40'}`}
          >
            Pagar con {coinName}
          </button>
        </div>
      )}

      <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-white/55">
          <span>Precio por unidad</span>
          <span className="font-black text-white">{currency === 'COINS' ? `${unit.toLocaleString()} ${coinName}` : `${unit.toLocaleString()} Beatz`}</span>
        </div>
        <div className="mt-3 flex items-center justify-center gap-3">
          <button type="button" onClick={() => setQuantity((value) => clamp(value - 1))} disabled={withoutFunds || quantity <= 1} className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-white/5 text-xl font-black text-white transition hover:bg-white/10 disabled:opacity-30" aria-label="Restar una unidad">−</button>
          <input
            type="number"
            min={1}
            max={Math.max(1, maxAffordable)}
            value={withoutFunds ? 0 : quantity}
            onChange={(event) => setQuantity(clamp(Number(event.target.value) || 1))}
            disabled={withoutFunds}
            className="w-24 rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-center font-header text-2xl font-black text-white outline-none disabled:opacity-40"
            aria-label="Cantidad"
          />
          <button type="button" onClick={() => setQuantity((value) => clamp(value + 1))} disabled={withoutFunds || quantity >= maxAffordable} className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-white/5 text-xl font-black text-white transition hover:bg-white/10 disabled:opacity-30" aria-label="Sumar una unidad">+</button>
        </div>
        <input
          type="range"
          min={1}
          max={Math.max(1, maxAffordable)}
          value={quantity}
          onChange={(event) => setQuantity(clamp(Number(event.target.value)))}
          disabled={withoutFunds}
          className="mt-4 w-full accent-fuchsia-400 disabled:opacity-30"
          aria-label="Deslizador de cantidad"
        />
        <div className="mt-1 flex items-center justify-between text-[8px] font-black uppercase tracking-widest text-white/35">
          <span>1</span>
          <button type="button" disabled={withoutFunds} onClick={() => setQuantity(Math.max(1, maxAffordable))} className="text-fuchsia-300 hover:text-fuchsia-200 disabled:opacity-30">Máximo: {maxAffordable}</button>
        </div>
        {withoutFunds && (
          <div className="mt-3 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-[10px] font-bold text-rose-100">
            No tienes saldo suficiente en {currency === 'COINS' ? coinName : 'Beatz'} para comprar este artículo.
            {onInsufficient && (
              <button type="button" onClick={() => onInsufficient(currency)} className="ml-2 underline decoration-rose-300/60 hover:text-white">Ver opciones</button>
            )}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[8px] font-black uppercase tracking-widest text-white/35">Total</p>
          <p className="font-header text-2xl font-black text-white">{currency === 'COINS' ? `${total.toLocaleString()} ${coinName}` : `${total.toLocaleString()} Beatz`}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border border-white/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:text-white">Cancelar</button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={() => canConfirm && onConfirm(quantity, currency)}
            className="rounded-xl border border-fuchsia-300/40 bg-gradient-to-r from-cyan-400/25 via-fuchsia-500/25 to-amber-300/20 px-5 py-2.5 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-200 disabled:opacity-40"
          >
            {mode === 'cart' ? 'Añadir al carrito' : 'Confirmar compra'}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function InsufficientModal({
  needs,
  itemName,
  coinName = 'monedas de temporada',
  onClose,
  onBuyPackages,
  onConvert,
}: {
  needs: InsufficientNeed[];
  itemName?: string;
  coinName?: string;
  onClose: () => void;
  onBuyPackages: (currency: ShopCurrency) => void;
  onConvert: () => void;
}) {
  const hasBeatz = needs.some((need) => need.currency === 'BEATZ');
  const hasCoins = needs.some((need) => need.currency === 'COINS');
  return (
    <ModalShell onClose={onClose} ariaLabel="Saldo insuficiente">
      <div className="text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-rose-400/30 bg-rose-500/10 text-3xl">💸</div>
        <p className="mt-3 text-[9px] font-black uppercase tracking-[0.35em] text-rose-300">Saldo insuficiente</p>
        <h3 className="mt-1 font-header text-2xl font-black uppercase italic text-white">
          {itemName ? `Te falta saldo para ${itemName}` : 'Te falta saldo para completar la compra'}
        </h3>
        <div className="mt-4 space-y-2 text-left">
          {needs.map((need) => (
            <div key={need.currency} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <p className="text-[11px] font-bold text-white">
                Te faltan <span className="font-black text-rose-300">{need.missing.toLocaleString()} {need.currency === 'COINS' ? coinName : 'Beatz'}</span>
              </p>
              <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-white/35">
                Tienes {need.balance.toLocaleString()} · necesitas {need.required.toLocaleString()}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-2xl border border-fuchsia-400/25 bg-gradient-to-r from-fuchsia-500/10 via-purple-500/10 to-cyan-400/10 p-3 text-[10px] leading-relaxed text-white/65">
          No te bloqueamos la compra: puedes recargar o mejorar tu cuenta y volver a intentarlo cuando quieras.
          <span className="block font-black text-fuchsia-200">Hazte Premium o compra un paquete para seguir jugando sin límites.</span>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {hasBeatz && (
            <button type="button" onClick={() => onBuyPackages('BEATZ')} className="rounded-xl border border-cyan-300/40 bg-cyan-400/15 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/25">
              Comprar Beatz
            </button>
          )}
          {hasCoins && (
            <>
              <button type="button" onClick={() => onBuyPackages('COINS')} className="rounded-xl border border-amber-300/40 bg-amber-400/15 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-400/25">
                Comprar {coinName}
              </button>
              <button type="button" onClick={onConvert} className="rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20">
                Convertir Beatz
              </button>
            </>
          )}
          <Link href="/premium" className="inline-flex items-center justify-center rounded-xl border border-yellow-300/40 bg-gradient-to-r from-amber-400/20 via-yellow-300/15 to-fuchsia-400/15 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-yellow-100 transition hover:border-yellow-200">
            Obtén Premium
          </Link>
          <button type="button" onClick={onClose} className="rounded-xl border border-white/15 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-white/55 transition hover:text-white sm:col-span-2">
            Volver a la tienda
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function ConfirmModal({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancelar',
  danger = false,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <ModalShell onClose={onClose} maxWidth="max-w-md" ariaLabel={title}>
      <h3 className="font-header text-lg font-black uppercase italic text-white">{title}</h3>
      <p className="mt-2 text-[11px] leading-relaxed text-white/55">{description}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-xl border border-white/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/60">{cancelLabel}</button>
        <button
          type="button"
          onClick={onConfirm}
          className={`rounded-xl border px-4 py-2 text-[9px] font-black uppercase tracking-widest ${danger ? 'border-rose-400/50 bg-rose-500/20 text-rose-100' : 'border-fuchsia-300/40 bg-fuchsia-500/20 text-fuchsia-100'}`}
        >
          {confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
}

export function ItemDetailModal({
  item,
  balances,
  coinName = 'monedas de temporada',
  busy = false,
  onClose,
  onBuy,
  onAddToCart,
  onEquip,
  onToggleInteraction,
}: {
  item: ShopItem;
  balances: { points: number | null; coins: number | null };
  coinName?: string;
  busy?: boolean;
  onClose: () => void;
  onBuy: (item: ShopItem, currency: ShopCurrency) => void;
  onAddToCart: (item: ShopItem, currency: ShopCurrency) => void;
  onEquip: (item: ShopItem) => void;
  onToggleInteraction: (item: ShopItem, kind: InteractionKind) => void;
}) {
  const canCoins = Number(item.price_coins ?? 0) > 0;
  return (
    <ModalShell onClose={onClose} maxWidth="max-w-2xl" ariaLabel={`Información de ${item.name}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-300">Información del artículo</p>
          <h3 className="mt-1 font-header text-2xl font-black uppercase italic leading-none text-white">{item.name}</h3>
        </div>
        <button type="button" onClick={onClose} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar">✕</button>
      </div>
      <div className="mt-4 grid gap-5 sm:grid-cols-[220px_1fr]">
        <div className="relative h-48 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.06] via-black/40 to-fuchsia-500/10 p-4">
          <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <RarityBadge rarity={item.rarity} size="md" />
            {item.is_stackable && <span className="rounded-full border border-cyan-300/40 bg-cyan-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-cyan-200">Acumulable</span>}
            {item.owned && <span className="rounded-full border border-emerald-300/40 bg-emerald-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-200">En inventario{item.quantity && item.quantity > 1 ? ` x${item.quantity}` : ''}</span>}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-white/55">{item.description}</p>
          <CreatorLine item={item} />
          <div className="mt-4 space-y-2">
            <PriceDisplay item={item} currency="BEATZ" size="md" />
            {canCoins && (
              <PriceDisplay item={item} currency="COINS" size="sm" />
            )}
          </div>
          <div className="mt-4">
            <InteractionButtons item={item} onToggle={onToggleInteraction} disabled={busy} />
          </div>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <p className="text-[9px] font-bold uppercase tracking-widest text-white/35">
          Saldo: {(balances.points ?? 0).toLocaleString()} Beatz{canCoins ? ` · ${(balances.coins ?? 0).toLocaleString()} ${coinName}` : ''}
        </p>
        <div className="flex flex-wrap gap-2">
          {item.owned && item.category !== 'booster' ? (
            <button type="button" disabled={busy || Boolean(item.equippedSlot)} onClick={() => onEquip(item)} className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-cyan-300/40 disabled:opacity-50">
              {item.equippedSlot ? 'Equipado' : 'Equipar'}
            </button>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={() => onAddToCart(item, 'BEATZ')} className="rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20">
                Añadir al carrito
              </button>
              <button type="button" disabled={busy} onClick={() => onBuy(item, 'BEATZ')} className="rounded-xl border border-fuchsia-300/40 bg-gradient-to-r from-cyan-400/20 via-fuchsia-500/20 to-amber-300/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-200">
                Comprar con Beatz
              </button>
              {canCoins && (
                <button type="button" disabled={busy} onClick={() => onBuy(item, 'COINS')} className="rounded-xl border border-amber-300/40 bg-amber-400/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-400/25">
                  Comprar con monedas
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

export function ListsModal({
  kind,
  items,
  onClose,
  onOpenItem,
  onRemove,
}: {
  kind: InteractionKind;
  items: ShopItem[];
  onClose: () => void;
  onOpenItem: (item: ShopItem) => void;
  onRemove: (item: ShopItem, kind: InteractionKind) => void;
}) {
  const title = kind === 'favorite' ? 'Favoritos' : kind === 'save' ? 'Guardados' : 'Deseados';
  const empty = kind === 'favorite'
    ? 'Aún no tienes favoritos. Marca como favorito un artículo que ya poseas.'
    : kind === 'save'
      ? 'No tienes artículos guardados. Pulsa el marcador en cualquier artículo para guardarlo.'
      : 'No tienes deseados. Marca con la estrella los artículos que quieras conseguir.';
  return (
    <ModalShell onClose={onClose} maxWidth="max-w-3xl" ariaLabel={title}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-300">Tu colección</p>
          <h3 className="mt-1 font-header text-2xl font-black uppercase italic text-white">{title} ({items.length})</h3>
        </div>
        <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar">✕</button>
      </div>
      {items.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-white/10 p-8 text-center text-[10px] font-bold uppercase tracking-widest text-white/35">{empty}</p>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <div key={item.id} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/40 p-1">
                <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} compact />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate font-header text-sm font-black uppercase text-white">{item.name}</p>
                  <RarityBadge rarity={item.rarity} />
                </div>
                <PriceDisplay item={item} size="sm" showDiscountReason={false} />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => onOpenItem(item)} className="rounded-lg border border-cyan-300/35 bg-cyan-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-cyan-100 hover:bg-cyan-400/20">
                    Ver en tienda
                  </button>
                  <button type="button" onClick={() => onRemove(item, kind)} className="rounded-lg border border-white/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/45 hover:border-rose-300/35 hover:text-rose-200">
                    Quitar
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </ModalShell>
  );
}
