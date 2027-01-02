'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type { ShopCurrency, ShopItem, SkinPackage } from '@/lib/economy/types';
import { packageAsShopItem } from '@/lib/skinPackages';
import { CosmeticVisual, COSMETIC_CATEGORY_META } from '@/components/cosmetics/CosmeticVisual';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { CartIcon, CreatorLine, InteractionButtons, PriceDisplay, RarityBadge, type InteractionKind } from './ShopBits';
import {
  CategoryIcon,
  CheckIcon,
  ClockIcon,
  CurrencyIcon,
  DiscountIcon,
  LimitedTimeTag,
  PlayIcon,
  SeasonCurrencySelector,
  ShopItemActionsMenu,
  ShopModalShell,
  TicketIcon,
  TrialCountdown,
  formatCountdown,
  useNow,
  type SeasonMeta,
} from './ShopUi';
import { useSeasonT } from '@/lib/seasonI18n';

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
  zIndex = 340,
  busy = false,
}: {
  children: React.ReactNode;
  onClose: () => void;
  maxWidth?: string;
  ariaLabel: string;
  zIndex?: number;
  busy?: boolean;
}) {
  return (
    <ShopModalShell onClose={onClose} maxWidth={maxWidth} ariaLabel={ariaLabel} zIndex={zIndex} busy={busy}>
      {children}
    </ShopModalShell>
  );
}

export function QuantityModal({
  item,
  mode,
  initialCurrency = 'BEATZ',
  balances,
  coinName = 'monedas de temporada',
  season = null,
  busy = false,
  error = '',
  onClose,
  onConfirm,
  onInsufficient,
}: {
  item: ShopItem;
  mode: 'buy' | 'cart';
  initialCurrency?: ShopCurrency;
  balances: { points: number | null; coins: number | null };
  coinName?: string;
  season?: SeasonMeta | null;
  busy?: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: (quantity: number, currency: ShopCurrency) => Promise<boolean | void> | boolean | void;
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
  const resolvedCoinName = season?.currencyName ?? coinName;
  // Bloqueo local del modal: la UI reacciona en el mismo click sin esperar a
  // que el padre propague su estado de compra (evita dobles envíos y confusión).
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const busyNow = busy || submitting;

  useEffect(() => {
    if (!busy) {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  }, [busy]);

  useEffect(() => {
    setQuantity((current) => {
      if (maxAffordable <= 0) return 1;
      return Math.max(1, Math.min(current, maxAffordable));
    });
  }, [currency, maxAffordable]);

  const total = unit * quantity;
  const withoutFunds = maxAffordable <= 0;
  const canConfirm = !withoutFunds && quantity >= 1 && !busyNow;
  const clamp = (value: number) => Math.max(1, Math.min(999, maxAffordable > 0 ? maxAffordable : 1, Math.round(value)));
  const safeOnClose = () => { if (!busyNow) onClose(); };
  const sliderMax = Math.max(1, maxAffordable);
  const sliderPercent = sliderMax > 1 ? ((Math.min(quantity, sliderMax) - 1) / (sliderMax - 1)) * 100 : 100;
  const runConfirm = async () => {
    if (!canConfirm || submitLockRef.current) return;
    submitLockRef.current = true;
    setSubmitting(true);
    try {
      await Promise.resolve(onConfirm(quantity, currency));
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <ModalShell onClose={safeOnClose} ariaLabel={`Comprar ${item.name}`} busy={busyNow}>
      <style>{`
        .shop-qty-range { -webkit-appearance: none; appearance: none; width: 100%; height: 24px; border-radius: 9999px; outline: none; cursor: pointer; background: transparent; }
        .shop-qty-range::-webkit-slider-runnable-track { height: 8px; border-radius: 9999px; background: linear-gradient(90deg, #22d3ee 0%, #a855f7 var(--qty-pct, 0%), rgba(255,255,255,0.12) var(--qty-pct, 0%)); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.08), 0 0 18px -8px rgba(217,70,239,0.65); }
        .shop-qty-range::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 20px; height: 20px; margin-top: -6px; border-radius: 9999px; background: radial-gradient(circle at 35% 30%, #ffffff 0%, #f5d0fe 45%, #d946ef 100%); border: 2px solid rgba(255,255,255,0.95); box-shadow: 0 0 0 4px rgba(217,70,239,0.18), 0 0 18px rgba(217,70,239,0.8); cursor: grab; transition: transform .15s ease; }
        .shop-qty-range::-webkit-slider-thumb:hover { transform: scale(1.12); }
        .shop-qty-range::-moz-range-track { height: 8px; border-radius: 9999px; background: rgba(255,255,255,0.12); }
        .shop-qty-range::-moz-range-progress { height: 8px; border-radius: 9999px; background: linear-gradient(90deg, #22d3ee, #a855f7); }
        .shop-qty-range::-moz-range-thumb { width: 20px; height: 20px; border-radius: 9999px; background: radial-gradient(circle at 35% 30%, #ffffff 0%, #f5d0fe 45%, #d946ef 100%); border: 2px solid #fff; box-shadow: 0 0 0 4px rgba(217,70,239,0.18); cursor: grab; }
        .shop-qty-range:disabled { opacity: .35; cursor: not-allowed; }
      `}</style>
      {busyNow && (
        <div className="mt-4 flex items-center gap-2.5 rounded-2xl border border-cyan-300/35 bg-cyan-400/10 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-cyan-100 shadow-[0_0_25px_-15px_rgba(34,211,238,0.9)]" role="status" aria-live="assertive">
          <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-cyan-100/30 border-t-cyan-100" />
          {mode === 'cart' ? 'Procesando… añadiendo al carrito. No cierres esta ventana.' : 'Procesando compra… No cierres esta ventana.'}
        </div>
      )}

      <div className="mt-4 flex items-start gap-4">
        <div className="h-20 w-24 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-black/50 p-1.5">
          <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} compact />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-300">
              <CategoryIcon category={item.category} size={11} /> Artículo acumulable
            </p>
            <RarityBadge rarity={item.rarity} />
          </div>
          <h3 className="mt-1 text-center font-header text-xl font-black uppercase italic leading-tight text-white sm:text-left">{item.name}</h3>
          <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-white/45">{item.description}</p>
        </div>
        <button type="button" onClick={safeOnClose} disabled={busyNow} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white disabled:opacity-30" aria-label="Cerrar">✕</button>
      </div>

      {allowCoins && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busyNow}
            onClick={() => setCurrency('BEATZ')}
            className={`relative flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[9px] font-black uppercase tracking-widest transition disabled:opacity-40 ${currency === 'BEATZ' ? 'border-emerald-300/60 bg-cyan-400/15 text-cyan-100' : 'border-white/10 bg-white/[0.03] text-white/40'}`}
          >
            <BeatzIcon size={13} /> Pagar con Beatz
            {currency === 'BEATZ' && <CheckIcon size={11} className="text-emerald-300" />}
          </button>
          <button
            type="button"
            disabled={busyNow}
            onClick={() => setCurrency('COINS')}
            className={`relative flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[9px] font-black uppercase tracking-widest transition disabled:opacity-40 ${currency === 'COINS' ? 'border-emerald-300/60 text-white' : 'border-white/10 bg-white/[0.03] text-white/40'}`}
            style={currency === 'COINS' && season ? { background: `linear-gradient(135deg, ${season.currency.color}2b, ${season.currency.color2}1c)` } : undefined}
          >
            {season ? <CurrencyIcon currency="COINS" season={season} size={13} /> : <TicketIcon size={13} />} Pagar con {resolvedCoinName}
            {currency === 'COINS' && <CheckIcon size={11} className="text-emerald-300" />}
          </button>
        </div>
      )}

      <div className="mt-4 rounded-2xl border border-fuchsia-300/15 bg-gradient-to-br from-white/[0.06] via-black/30 to-fuchsia-500/[0.06] p-4 shadow-[0_18px_45px_-32px_rgba(217,70,239,0.9)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[8px] font-black uppercase tracking-[0.22em] text-white/35">Precio por unidad</p>
            <p className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] font-black text-white">
              {currency === 'COINS' ? <CurrencyIcon currency="COINS" season={season} size={13} /> : <BeatzIcon size={13} />}
              {currency === 'COINS' ? `${unit.toLocaleString()} ${resolvedCoinName}` : `${unit.toLocaleString()} Beatz`}
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={() => setQuantity((value) => clamp(value - 1))} disabled={busyNow || withoutFunds || quantity <= 1} className="grid h-11 w-11 place-items-center rounded-2xl border border-fuchsia-300/30 bg-black/40 text-2xl font-black text-fuchsia-100 shadow-inner transition hover:border-fuchsia-200/60 hover:bg-fuchsia-500/15 disabled:opacity-30" aria-label="Restar una unidad">−</button>
            <div className="min-w-[84px] rounded-2xl border border-fuchsia-300/30 bg-black/55 px-3 py-1.5 text-center shadow-inner">
              <input
                type="number"
                min={1}
                max={Math.max(1, maxAffordable)}
                value={withoutFunds ? 0 : quantity}
                onChange={(event) => setQuantity(clamp(Number(event.target.value) || 1))}
                disabled={busyNow || withoutFunds}
                className="w-full bg-transparent text-center font-header text-3xl font-black leading-none text-white outline-none [appearance:textfield] disabled:opacity-40 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                aria-label="Cantidad"
              />
              <span className="mt-0.5 block text-[7px] font-black uppercase tracking-[0.25em] text-white/35">unidades</span>
            </div>
            <button type="button" onClick={() => setQuantity((value) => clamp(value + 1))} disabled={busyNow || withoutFunds || quantity >= maxAffordable} className="grid h-11 w-11 place-items-center rounded-2xl border border-fuchsia-300/30 bg-black/40 text-2xl font-black text-fuchsia-100 shadow-inner transition hover:border-fuchsia-200/60 hover:bg-fuchsia-500/15 disabled:opacity-30" aria-label="Sumar una unidad">+</button>
          </div>
        </div>
        <div className="mt-4">
          <input
            type="range"
            min={1}
            max={sliderMax}
            value={Math.min(quantity, sliderMax)}
            onChange={(event) => setQuantity(clamp(Number(event.target.value)))}
            disabled={busyNow || withoutFunds || maxAffordable <= 1}
            className="shop-qty-range"
            style={{ ['--qty-pct' as string]: `${sliderPercent}%` }}
            aria-label="Deslizador de cantidad"
          />
          <div className="mt-1 flex items-center justify-between text-[8px] font-black uppercase tracking-widest text-white/35">
            <span>1</span>
            <span>Desliza para elegir</span>
            <span>{sliderMax}</span>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
          {[1, 3, 5, 10].filter((value) => value <= maxAffordable).map((value) => (
            <button
              key={value}
              type="button"
              disabled={busyNow || withoutFunds}
              onClick={() => setQuantity(clamp(value))}
              className={`rounded-xl border px-3 py-1.5 text-[8px] font-black transition disabled:opacity-30 ${quantity === value ? 'border-fuchsia-300/60 bg-fuchsia-400/20 text-fuchsia-100 shadow-[0_0_18px_-10px_rgba(217,70,239,0.9)]' : 'border-white/10 bg-white/5 text-white/45 hover:text-white'}`}
            >
              x{value}
            </button>
          ))}
          <button type="button" disabled={busyNow || withoutFunds} onClick={() => setQuantity(Math.max(1, maxAffordable))} className="rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-3 py-1.5 text-[8px] font-black text-fuchsia-200 transition hover:bg-fuchsia-400/20 disabled:opacity-30">Máximo: {maxAffordable}</button>
        </div>
        {withoutFunds && (
          <div className="mt-3 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-[10px] font-bold text-rose-100">
            No tienes saldo suficiente en {currency === 'COINS' ? resolvedCoinName : 'Beatz'} para comprar este artículo.
            {onInsufficient && (
              <button type="button" disabled={busyNow} onClick={() => onInsufficient(currency)} className="ml-2 underline decoration-rose-300/60 hover:text-white">Ver opciones</button>
            )}
          </div>
        )}
        {error && !withoutFunds && (
          <div className="mt-3 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-[10px] font-bold text-rose-100">{error}</div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[8px] font-black uppercase tracking-widest text-white/35">Total · {quantity} × {currency === 'COINS' ? resolvedCoinName : 'Beatz'}</p>
          <p className="inline-flex items-center gap-1.5 font-header text-2xl font-black text-white">
            {currency === 'COINS' ? <CurrencyIcon currency="COINS" season={season} size={18} /> : <BeatzIcon size={18} />}
            {currency === 'COINS' ? `${total.toLocaleString()} ${resolvedCoinName}` : `${total.toLocaleString()} Beatz`}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={busyNow} onClick={safeOnClose} className="rounded-xl border border-white/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:text-white disabled:opacity-35">Cancelar</button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={() => void runConfirm()}
            className="inline-flex min-w-[170px] items-center justify-center gap-2 rounded-xl border border-fuchsia-300/40 bg-gradient-to-r from-cyan-400/25 via-fuchsia-500/25 to-amber-300/20 px-5 py-2.5 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-200 disabled:opacity-40"
          >
            {busyNow ? (
              <><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> {mode === 'cart' ? 'Añadiendo…' : 'Comprando…'}</>
            ) : (
              mode === 'cart' ? `Añadir ${quantity} al carrito` : `Confirmar compra · ${quantity}`
            )}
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
  season = null,
  onClose,
  onBuyPackages,
  onConvert,
}: {
  needs: InsufficientNeed[];
  itemName?: string;
  coinName?: string;
  season?: SeasonMeta | null;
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
              <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white">
                {need.currency === 'COINS' ? <CurrencyIcon currency="COINS" season={season} size={13} /> : <BeatzIcon size={13} />}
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
            <button type="button" onClick={() => onBuyPackages('BEATZ')} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-300/40 bg-cyan-400/15 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/25">
              <BeatzIcon size={13} /> Comprar Beatz
            </button>
          )}
          {hasCoins && (
            <>
              <button type="button" onClick={() => onBuyPackages('COINS')} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300/40 bg-amber-400/15 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-400/25">
                <CurrencyIcon currency="COINS" season={season} size={13} /> Comprar {coinName}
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

function ItemModalInfoPanel({ item }: { item: ShopItem }) {
  return (
    <div className="mt-3 rounded-2xl border border-white/10 bg-black/40 p-3 text-[9px] leading-relaxed text-white/45">
      <p className="font-black uppercase tracking-[0.25em] text-white/35">Información ampliada</p>
      <dl className="mt-2 grid gap-1 sm:grid-cols-2">
        <div><dt className="inline text-white/30">ID: </dt><dd className="inline font-mono text-white/60">{item.id}</dd></div>
        <div><dt className="inline text-white/30">Slug: </dt><dd className="inline font-mono text-white/60">{item.slug}</dd></div>
        <div><dt className="inline text-white/30">Categoría: </dt><dd className="inline text-white/60">{COSMETIC_CATEGORY_META[item.category]?.label ?? item.category}</dd></div>
        <div><dt className="inline text-white/30">Rareza: </dt><dd className="inline text-white/60">{item.rarity}</dd></div>
      </dl>
    </div>
  );
}

export function ItemDetailModal({
  item,
  balances,
  coinName = 'monedas de temporada',
  season = null,
  autoCartPay = true,
  busy = false,
  interactionBusy = false,
  onClose,
  onBuy,
  onAddToCart,
  onEquip,
  onTrial,
  onToggleInteraction,
}: {
  item: ShopItem;
  balances: { points: number | null; coins: number | null };
  coinName?: string;
  season?: SeasonMeta | null;
  autoCartPay?: boolean;
  busy?: boolean;
  interactionBusy?: boolean;
  onClose: () => void;
  onBuy: (item: ShopItem, currency: ShopCurrency) => Promise<unknown> | void;
  onAddToCart: (item: ShopItem, currency: ShopCurrency) => void;
  onEquip: (item: ShopItem) => void;
  onTrial: (item: ShopItem) => void;
  onToggleInteraction: (item: ShopItem, kind: InteractionKind) => void;
}) {
  const { t } = useSeasonT();
  const now = useNow(1000);
  const allowCoins = Number(item.price_coins ?? 0) > 0;
  const [selectedCurrency, setSelectedCurrency] = useState<ShopCurrency>(allowCoins && item.seasonal ? 'COINS' : 'BEATZ');
  const [showExtendedInfo, setShowExtendedInfo] = useState(false);
  useEffect(() => {
    setSelectedCurrency(allowCoins && item.seasonal ? 'COINS' : 'BEATZ');
  }, [allowCoins, item.id, item.seasonal]);
  const permanentOwned = Boolean(item.permanent_owned ?? (item.owned && !item.is_trial));
  const trialActive = Boolean(item.is_trial && item.trial_expires_at && Date.parse(item.trial_expires_at) > now);
  const equippable = item.category !== 'booster' && item.category !== 'bundle';
  const previewable = !['booster', 'bundle'].includes(item.category);
  const categoryMeta = COSMETIC_CATEGORY_META[item.category] ?? { label: item.category, color: '#94a3b8' };
  const currency = allowCoins ? selectedCurrency : 'BEATZ';
  const resolvedCoinName = season?.currencyName ?? coinName;
  const unit = currency === 'COINS'
    ? Number(item.price_coins ?? 0)
    : Math.max(0, Math.round(Number(item.effective_price_points ?? item.price_points)));
  const listUnit = currency === 'COINS'
    ? Number(item.list_price_coins ?? 0)
    : Number(item.list_price_points ?? (item.base_price_points ?? item.price_points));
  const hasDiscount = listUnit > unit;
  const discountPercent = hasDiscount && listUnit > 0 ? Math.max(1, Math.round(((listUnit - unit) / listUnit) * 100)) : 0;
  const acquired = String(item.acquisition ?? '');
  const passLevel = Number(item.pass_level ?? 0);
  const limitedUntil = item.seasonal ? (item.limited_until ?? season?.endAt ?? null) : item.limited_until ?? null;
  const trialRemaining = trialActive && item.trial_expires_at ? Date.parse(item.trial_expires_at) - now : 0;

  const [actionPending, setActionPending] = useState(false);
  const actionLockRef = useRef(false);
  const busyNow = busy || actionPending;
  const safeClose = () => { if (!busyNow) onClose(); };
  const runPurchaseAction = async () => {
    if (busyNow || actionLockRef.current) return;
    actionLockRef.current = true;
    setActionPending(true);
    try {
      if (autoCartPay) await Promise.resolve(onBuy(item, currency));
      else onAddToCart(item, currency);
    } finally {
      actionLockRef.current = false;
      setActionPending(false);
    }
  };
  return (
    <ModalShell onClose={safeClose} maxWidth="max-w-2xl" ariaLabel={`Información de ${item.name}`} busy={busyNow}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-300">Información del artículo</p>
          <h3 className="mt-1 font-header text-2xl font-black uppercase italic leading-none text-white">{item.name}</h3>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button type="button" onClick={safeClose} disabled={busyNow} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white disabled:opacity-30" aria-label="Cerrar">✕</button>
        </div>
      </div>
      {busyNow && (
        <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-cyan-300/35 bg-cyan-400/10 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-cyan-100" role="status" aria-live="assertive">
          <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-cyan-100/30 border-t-cyan-100" />
          Procesando compra… No cierres esta ventana.
        </div>
      )}
      <div className="mt-4 grid gap-5 sm:grid-cols-[220px_1fr]">
        <div className="relative h-52 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.06] via-black/40 to-fuchsia-500/10 p-4">
          <div className="absolute inset-0 opacity-60" style={{ background: `radial-gradient(circle at 70% 20%, ${categoryMeta.color}33, transparent 55%)` }} />
          <div className="relative h-full">
            <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} />
          </div>
          <span
            className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest backdrop-blur-md"
            style={{ color: categoryMeta.color, borderColor: `${categoryMeta.color}66`, backgroundColor: `${categoryMeta.color}1a` }}
          >
            <CategoryIcon category={item.category} size={10} /> {categoryMeta.label}
          </span>
          <span className="absolute right-2 top-2"><RarityBadge rarity={item.rarity} /></span>
          {trialActive && (
            <span className="absolute bottom-2 left-2 right-2 flex justify-center">
              <TrialCountdown expiresAt={item.trial_expires_at} />
            </span>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <RarityBadge rarity={item.rarity} size="md" />
            {item.is_stackable && <span className="rounded-full border border-cyan-300/40 bg-cyan-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-cyan-200">Acumulable</span>}
            {permanentOwned && <span className="rounded-full border border-emerald-300/40 bg-emerald-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-200">En inventario{item.quantity && item.quantity > 1 ? ` x${item.quantity}` : ''}</span>}
            {item.equippedSlot && (
              <span className="inline-flex items-center gap-1 rounded-full border border-yellow-300/35 bg-yellow-300/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-yellow-200">
                <CheckIcon size={10} /> Equipado
              </span>
            )}
          </div>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-white/55">{item.description}</p>
          {item.seasonal && (
            <p className="mt-1.5 flex items-center justify-center gap-1.5 text-center text-[8px] font-black uppercase tracking-widest" style={{ color: season?.colors.accent ?? '#fbbf24' }}>
              <TicketIcon size={11} />
              {acquired === 'pass_free'
                ? t('acquisitionPassFree', { level: passLevel })
                : acquired === 'pass_premium'
                  ? t('acquisitionPassPremium', { level: passLevel })
                  : t('acquisitionEvent')}
            </p>
          )}
          <CreatorLine item={item} centered />
          {showExtendedInfo && <ItemModalInfoPanel item={item} />}
          {trialActive && item.trial_expires_at && (
            <p className="mt-2 text-center text-[8px] font-black uppercase tracking-widest text-cyan-200">
              Objeto de prueba limitada · quedan {formatCountdown(trialRemaining)}
            </p>
          )}

          <div className="mt-4">
            {item.seasonal && season ? (
              <SeasonCurrencySelector item={item} value={currency} onChange={setSelectedCurrency} season={season} />
            ) : (
              <PriceDisplay item={item} currency="BEATZ" size="md" season={season} coinName={resolvedCoinName} />
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
            <InteractionButtons item={item} onToggle={onToggleInteraction} disabled={interactionBusy || busyNow} centered />
            <ShopItemActionsMenu item={item} onInfo={() => setShowExtendedInfo((value) => !value)} />
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <p className="inline-flex flex-wrap items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-white/35">
          <BeatzIcon size={12} /> Saldo: {(balances.points ?? 0).toLocaleString()} Beatz
          {allowCoins ? <>· {season ? <CurrencyIcon currency="COINS" season={season} size={12} /> : null} {(balances.coins ?? 0).toLocaleString()} {resolvedCoinName}</> : null}
        </p>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:items-end">
          <div className="flex flex-wrap justify-center gap-2 sm:justify-end">
            {permanentOwned && equippable ? (
              <button
                type="button"
                disabled={busyNow || Boolean(item.equippedSlot)}
                onClick={() => { onEquip(item); }}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-cyan-300/40 disabled:opacity-50"
              >
                {item.equippedSlot ? 'Equipado' : 'Equipar'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busyNow}
                  onClick={() => void runPurchaseAction()}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-[9px] font-black uppercase tracking-widest transition disabled:opacity-40"
                  style={currency === 'COINS' && season
                    ? { background: `linear-gradient(135deg, ${season.currency.color}, ${season.currency.color2})`, borderColor: `${season.currency.color}aa`, color: '#0b0b12' }
                    : { borderColor: 'rgba(217,70,239,0.4)', background: 'linear-gradient(90deg, rgba(34,211,238,0.2), rgba(217,70,239,0.2), rgba(251,191,36,0.15))', color: '#fff' }}
                >
                  {busyNow ? (
                    <><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> Comprando…</>
                  ) : (
                    <>
                  {currency === 'COINS' ? <CurrencyIcon currency="COINS" season={season} size={13} /> : <BeatzIcon size={13} />}
                  {autoCartPay
                    ? (currency === 'COINS' ? `${t('buyWithCoins', { currency: resolvedCoinName })}` : t('buyWithBeatz'))
                    : 'Añadir al carrito'}
                    </>
                  )}
                </button>
                {autoCartPay && (
                  <button
                    type="button"
                    disabled={busyNow}
                    onClick={() => onAddToCart(item, currency)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20 disabled:opacity-40"
                    title="Añadir al carrito"
                  >
                    <CartIcon size={14} /> Carrito
                  </button>
                )}
              </>
            )}
          </div>
          {trialActive && equippable && !permanentOwned && (
            <button
              type="button"
              disabled={busyNow || Boolean(item.equippedSlot)}
              onClick={() => { onEquip(item); }}
              className="w-full rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20 disabled:opacity-45 sm:w-auto"
            >
              {item.equippedSlot ? 'Equipado en prueba' : 'Equipar en prueba'}
            </button>
          )}
          {previewable && (
            <button
              type="button"
              disabled={busyNow}
              onClick={() => onTrial(item)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:border-cyan-200/60 hover:bg-cyan-400/20 disabled:opacity-40 sm:w-auto"
            >
              <PlayIcon size={12} /> {Number(item.trial_tickets ?? 0) > 0
                ? `Probar · ${Number(item.trial_tickets)} ticket(s) · ${Number(item.trial_hours ?? 12)} h`
                : 'Probar · vista previa'}
            </button>
          )}
        </div>
      </div>

      {(hasDiscount || limitedUntil) && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-white/10 bg-black/35 px-3 py-2">
          {hasDiscount && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-300/45 bg-amber-400/20 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-amber-100">
              <DiscountIcon size={11} /> -{discountPercent}% REBAJA
              <span className="line-through decoration-rose-300/80 opacity-60">{listUnit.toLocaleString()}</span>
            </span>
          )}
          {limitedUntil && <LimitedTimeTag until={limitedUntil} />}
        </div>
      )}
    </ModalShell>
  );
}

export function ListsModal({
  kind,
  items,
  packages = [],
  season = null,
  wishTicketId = null,
  wishTicketCount = 0,
  busy = false,
  onClose,
  onOpenItem,
  onOpenPackage,
  onRemove,
  onRemovePackage,
  onSelectWishTicket,
  onUseWishTicket,
}: {
  kind: InteractionKind;
  items: ShopItem[];
  packages?: SkinPackage[];
  season?: SeasonMeta | null;
  wishTicketId?: string | null;
  wishTicketCount?: number;
  busy?: boolean;
  onClose: () => void;
  onOpenItem: (item: ShopItem) => void;
  onOpenPackage?: (pkg: SkinPackage) => void;
  onRemove: (item: ShopItem, kind: InteractionKind) => void;
  onRemovePackage?: (pkg: SkinPackage, kind: InteractionKind) => void;
  onSelectWishTicket?: (item: ShopItem | null) => void;
  onUseWishTicket?: () => void;
}) {
  const title = kind === 'favorite' ? 'Favoritos' : kind === 'save' ? 'Guardados' : 'Deseados';
  const eyebrow = kind === 'favorite' ? 'Tus favoritos' : kind === 'save' ? 'Para después' : 'Tu lista de deseados';
  const empty = kind === 'favorite'
    ? 'Aún no tienes favoritos. Marca como favorito un artículo o paquete que ya poseas.'
    : kind === 'save'
      ? 'No tienes artículos guardados. Pulsa el marcador en cualquier artículo o paquete para guardarlo.'
      : 'No tienes deseados. Marca con la estrella los artículos o paquetes que quieras conseguir.';
  const selectedWish = kind === 'wish' ? items.find((item) => item.id === wishTicketId) ?? null : null;
  const totalCount = items.length + packages.length;
  return (
    <ModalShell onClose={onClose} maxWidth="max-w-3xl" ariaLabel={title}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-300">{eyebrow}</p>
          <h3 className="mt-1 font-header text-2xl font-black uppercase italic text-white">{title} ({totalCount})</h3>
        </div>
        <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar">✕</button>
      </div>
      {kind === 'wish' && (
        <div className="mt-4 rounded-2xl border border-fuchsia-400/25 bg-gradient-to-r from-fuchsia-500/10 via-purple-500/10 to-cyan-400/10 p-3.5">
          <p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.2em] text-fuchsia-200">
            <TicketIcon size={14} /> Ticket Deseado · 24 h de prueba limitada
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-white/50">
            Elige un deseo como objetivo y usa tu Ticket Deseado para probarlo 24 horas. Si no eliges ninguno, se usará uno aleatorio de tu lista.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-white/15 bg-black/35 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/55">
              Tickets Deseados: {wishTicketCount}
            </span>
            <span className="rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-200">
              {selectedWish ? `Objetivo: ${selectedWish.name}` : 'Objetivo: aleatorio'}
            </span>
            {selectedWish && onSelectWishTicket && (
              <button type="button" onClick={() => onSelectWishTicket(null)} className="text-[8px] font-black uppercase tracking-widest text-white/45 underline decoration-white/20 underline-offset-2 hover:text-white">
                Quitar selección
              </button>
            )}
            {onUseWishTicket && (
              <button
                type="button"
                disabled={busy || wishTicketCount <= 0 || items.length === 0}
                onClick={onUseWishTicket}
                className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-300/45 bg-fuchsia-500/20 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-50 transition hover:bg-fuchsia-500/30 disabled:opacity-35"
              >
                <TicketIcon size={12} /> {busy ? 'Usando…' : selectedWish ? 'Usar con objetivo' : 'Usar Ticket Deseado'}
              </button>
            )}
          </div>
        </div>
      )}
      {totalCount === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-white/10 p-8 text-center text-[10px] font-bold uppercase tracking-widest text-white/35">{empty}</p>
      ) : (
        <>
          {items.length > 0 && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {items.map((item) => {
                const selectedForTicket = kind === 'wish' && wishTicketId === item.id;
                return (
                  <div key={item.id} className={`flex gap-3 rounded-2xl border p-3 transition ${selectedForTicket ? 'border-emerald-300/55 bg-emerald-400/[0.08] shadow-[0_0_24px_-14px_rgba(52,211,153,0.8)]' : 'border-white/10 bg-white/[0.03]'}`}>
                    <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/40 p-1">
                      <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} compact />
                      <span className="absolute left-1 top-1 text-white/60"><CategoryIcon category={item.category} size={9} /></span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-center font-header text-sm font-black uppercase text-white">{item.name}</p>
                        <RarityBadge rarity={item.rarity} />
                      </div>
                      <PriceDisplay item={item} size="sm" season={season} showDiscountReason={false} />
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => onOpenItem(item)} className="rounded-lg border border-cyan-300/35 bg-cyan-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-cyan-100 hover:bg-cyan-400/20">
                          Ver en tienda
                        </button>
                        {kind === 'wish' && onSelectWishTicket && (
                          <button
                            type="button"
                            onClick={() => onSelectWishTicket(selectedForTicket ? null : item)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest transition ${
                              selectedForTicket
                                ? 'border-emerald-300/60 bg-emerald-400/20 text-emerald-100'
                                : 'border-white/10 text-white/50 hover:border-emerald-300/35 hover:text-emerald-200'
                            }`}
                          >
                            {selectedForTicket && <CheckIcon size={10} />} {selectedForTicket ? 'Elegido' : 'Elegir para Ticket'}
                          </button>
                        )}
                        <button type="button" onClick={() => onRemove(item, kind)} className="rounded-lg border border-white/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/45 hover:border-rose-300/35 hover:text-rose-200">
                          Quitar
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {packages.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-[8px] font-black uppercase tracking-[0.25em] text-cyan-300">Paquetes de skins</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {packages.map((pkg) => {
                  const packageItem = packageAsShopItem(pkg);
                  const components = [
                    pkg.components.find((component) => component.category === 'arrow_skin'),
                    pkg.components.find((component) => component.category === 'tail_skin'),
                  ].filter((component): component is ShopItem => Boolean(component));
                  return (
                    <div key={pkg.id} className="flex gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                      <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/40 p-1">
                        <div className="grid h-full grid-cols-2 gap-0.5">
                          {(components.length > 0 ? components : pkg.components.slice(0, 2)).map((component) => (
                            <div key={component.id} className="relative overflow-hidden rounded-lg bg-black/30">
                              <CosmeticVisual item={{ ...component, metadata: component.metadata ?? null }} compact />
                            </div>
                          ))}
                        </div>
                        <span className="absolute left-1 top-1 text-cyan-200/80"><CategoryIcon category="bundle" size={9} /></span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-center font-header text-sm font-black uppercase text-white">{pkg.name}</p>
                          <RarityBadge rarity={pkg.rarity} />
                        </div>
                        <PriceDisplay item={packageItem} size="sm" season={season} showDiscountReason={false} />
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {onOpenPackage && (
                            <button type="button" onClick={() => onOpenPackage(pkg)} className="rounded-lg border border-cyan-300/35 bg-cyan-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-cyan-100 hover:bg-cyan-400/20">
                              Ver en tienda
                            </button>
                          )}
                          {onRemovePackage && (
                            <button type="button" onClick={() => onRemovePackage(pkg, kind)} className="rounded-lg border border-white/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/45 hover:border-rose-300/35 hover:text-rose-200">
                              Quitar
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </ModalShell>
  );
}

export function InventoryItemInfoModal({
  item,
  onClose,
  onOpenInShop,
  zIndex,
}: {
  item: ShopItem;
  onClose: () => void;
  onOpenInShop?: (item: ShopItem) => void;
  zIndex?: number;
}) {
  const now = useNow(1000);
  const categoryMeta = COSMETIC_CATEGORY_META[item.category] ?? { label: item.category, color: '#94a3b8' };
  const trialActive = Boolean(item.is_trial && item.trial_expires_at && Date.parse(item.trial_expires_at) > now);
  return (
    <ModalShell onClose={onClose} maxWidth="max-w-xl" ariaLabel={`Información de ${item.name}`} zIndex={zIndex}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-yellow-300">Información del objeto</p>
          <h3 className="mt-1 font-header text-2xl font-black uppercase italic text-white">{item.name}</h3>
        </div>
        <button type="button" onClick={onClose} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar">✕</button>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-[180px_1fr]">
        <div className="relative h-40 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] via-black/40 to-fuchsia-500/10 p-3">
          <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} compact />
          <span
            className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest backdrop-blur-md"
            style={{ color: categoryMeta.color, borderColor: `${categoryMeta.color}66`, backgroundColor: `${categoryMeta.color}1a` }}
          >
            <CategoryIcon category={item.category} size={10} /> {categoryMeta.label}
          </span>
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <RarityBadge rarity={item.rarity} />
            {trialActive && <TrialCountdown expiresAt={item.trial_expires_at} />}
            {item.quantity && item.quantity > 1 ? (
              <span className="rounded-full border border-cyan-300/35 bg-cyan-400/10 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-cyan-200">x{item.quantity}</span>
            ) : null}
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-white/55">{item.description}</p>
          <CreatorLine item={item} compact />
          <div className="mt-2"><PriceDisplay item={item} size="sm" showDiscountReason={false} /></div>
          {onOpenInShop && /^[0-9a-f-]{36}$/i.test(item.id) && (
            <button
              type="button"
              onClick={() => onOpenInShop(item)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20"
            >
              <PlayIcon size={11} /> Ver en Twangies
            </button>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

export { ItemModalInfoPanel };
