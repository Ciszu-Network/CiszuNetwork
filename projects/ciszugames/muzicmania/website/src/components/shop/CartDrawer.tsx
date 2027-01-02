'use client';

import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ShopCartLine, ShopCurrency, ShopItem, ShopPreferences, SkinPackage } from '@/lib/economy/types';
import { CosmeticVisual, COSMETIC_CATEGORY_META } from '@/components/cosmetics/CosmeticVisual';
import { CartIcon, CreatorLine, PriceDisplay, RarityBadge } from './ShopBits';
import {
  CategoryIcon,
  CheckIcon,
  CurrencyIcon,
  RarityIcon,
  SearchIcon,
  ShopGroupDropdown,
  ShopMultiFilterDropdown,
  ShopSortDropdown,
  type GroupByMode,
  type SeasonMeta,
  shopPortalRoot,
} from './ShopUi';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';

export interface CartEntry {
  line: ShopCartLine;
  item: ShopItem;
  /** Presente cuando la línea del carrito es un paquete de skins (tabla skin_packages). */
  package?: SkinPackage;
}

function lineKey(line: Pick<ShopCartLine, 'item_id' | 'currency'>) {
  return `${line.item_id}:${line.currency}`;
}

function StarIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2Z" />
    </svg>
  );
}
function TrashIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
    </svg>
  );
}
function EyeIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}
function CloseIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}
function MinusIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden="true">
      <path d="M5 12h14" />
    </svg>
  );
}
function PlusIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
function ListCheckIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9" />
    </svg>
  );
}
function SaveIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" />
    </svg>
  );
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (next: boolean) => void; label: string; hint: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
      <div className="min-w-0">
        <p className="text-[8px] font-black uppercase tracking-widest text-white/70">{label}</p>
        <p className="mt-0.5 text-[7px] leading-relaxed text-white/35">{hint}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 rounded-full border transition ${checked ? 'border-emerald-300/50 bg-emerald-400/40' : 'border-white/15 bg-white/10'}`}
      >
        <span className={`absolute top-0.5 h-3.5 w-3.5 rounded-full bg-white shadow transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </button>
    </div>
  );
}

export default function CartDrawer({
  open,
  onClose,
  entries,
  prefs,
  totals,
  coinName,
  season = null,
  selectedForWish,
  onToggleSelect,
  onSelectAll,
  onAddWishes,
  onAddSaves,
  onRemoveSelected,
  onTogglePref,
  onQuantity,
  onRemove,
  onCurrencyChange,
  onViewItem,
  onViewPackage,
  onCheckout,
  busy,
  inline = false,
}: {
  open: boolean;
  onClose: () => void;
  entries: CartEntry[];
  prefs: ShopPreferences;
  totals: { points: number; coins: number; count: number; units: number };
  coinName: string;
  season?: SeasonMeta | null;
  selectedForWish: Set<string>;
  onToggleSelect: (entry: CartEntry) => void;
  onSelectAll: () => void;
  onAddWishes: () => void;
  onAddSaves?: () => void;
  onRemoveSelected: () => void;
  onTogglePref: (key: 'auto_cart_pay' | 'cart_persist', value: boolean) => void;
  onQuantity: (entry: CartEntry, quantity: number) => void;
  onRemove: (entry: CartEntry) => void;
  onCurrencyChange: (entry: CartEntry, currency: ShopCurrency) => void;
  onViewItem: (item: ShopItem) => void;
  onViewPackage?: (pkg: SkinPackage) => void;
  onCheckout: () => void;
  busy: boolean;
  /** Renderiza el carrito embebido en una página (sin overlay ni drawer). */
  inline?: boolean;
}) {
  const [sort, setSort] = useState<'added' | 'name-asc' | 'name-desc' | 'price-asc' | 'price-desc' | 'rarity-desc' | 'rarity-asc'>('added');
  const [categoryFilter, setCategoryFilter] = useState<string[]>([]);
  const [rarityFilter, setRarityFilter] = useState<string[]>([]);
  const [groupBy, setGroupBy] = useState<GroupByMode>('all');
  const [query, setQuery] = useState('');
  const compactTrigger = 'inline-flex h-8 max-w-full items-center gap-1.5 rounded-lg border border-white/10 bg-black/45 px-2 text-[7px] font-black uppercase tracking-wider text-white/70 transition hover:border-fuchsia-300/35 hover:text-white';

  const categories = useMemo(() => Array.from(new Set(entries.map((entry) => entry.item.category))), [entries]);
  const categoryOptions = useMemo(
    () => categories.map((category) => {
      const meta = COSMETIC_CATEGORY_META[category] ?? { label: category, color: '#94a3b8' };
      return { id: category, label: meta.label, color: meta.color, icon: <CategoryIcon category={category} size={13} /> };
    }),
    [categories],
  );
  const rarityOptions = useMemo(() => [
    { id: 'common', label: 'Común', color: '#94a3b8', icon: <RarityIcon rarity="common" size={13} /> },
    { id: 'rare', label: 'Raro', color: '#38bdf8', icon: <RarityIcon rarity="rare" size={13} /> },
    { id: 'epic', label: 'Épico', color: '#c084fc', icon: <RarityIcon rarity="epic" size={13} /> },
    { id: 'legendary', label: 'Legendario', color: '#fbbf24', icon: <RarityIcon rarity="legendary" size={13} /> },
  ], []);
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = entries.filter((entry) => {
      if (categoryFilter.length > 0 && !categoryFilter.includes(entry.item.category)) return false;
      if (rarityFilter.length > 0 && !rarityFilter.includes(entry.item.rarity)) return false;
      if (!needle) return true;
      return [entry.item.name, entry.item.description, entry.item.slug, entry.item.category, entry.package?.name ?? ''].join(' ').toLowerCase().includes(needle);
    });
    const price = (entry: CartEntry) => entry.line.currency === 'COINS'
      ? Number(entry.item.price_coins ?? 0)
      : Number(entry.item.effective_price_points ?? entry.item.price_points);
    const rarityWeight: Record<string, number> = { common: 1, rare: 2, epic: 3, legendary: 4 };
    return [...list].sort((a, b) => {
      if (sort === 'name-asc') return a.item.name.localeCompare(b.item.name);
      if (sort === 'name-desc') return b.item.name.localeCompare(a.item.name);
      if (sort === 'price-asc') return price(a) - price(b);
      if (sort === 'price-desc') return price(b) - price(a);
      if (sort === 'rarity-desc') return (rarityWeight[b.item.rarity] ?? 0) - (rarityWeight[a.item.rarity] ?? 0) || a.item.name.localeCompare(b.item.name);
      if (sort === 'rarity-asc') return (rarityWeight[a.item.rarity] ?? 0) - (rarityWeight[b.item.rarity] ?? 0) || a.item.name.localeCompare(b.item.name);
      return String(a.line.added_at ?? '').localeCompare(String(b.line.added_at ?? ''));
    });
  }, [categoryFilter, entries, query, rarityFilter, sort]);

  const groupSections = useMemo(() => {
    if (groupBy === 'all') return [{ key: 'all', label: 'Todos los artículos', color: '#22d3ee', icon: null as React.ReactNode, entries: filtered }];
    const map = new Map<string, CartEntry[]>();
    for (const entry of filtered) {
      const key = groupBy === 'rarity' ? entry.item.rarity : entry.item.category;
      const bucket = map.get(key) ?? [];
      bucket.push(entry);
      map.set(key, bucket);
    }
    const rarityOrder = ['legendary', 'epic', 'rare', 'common'];
    const categoryOrder = ['profile_frame', 'title', 'profile_banner', 'arrow_skin', 'tail_skin', 'particle_skin', 'bundle', 'booster'];
    const keys = Array.from(map.keys()).sort((a, b) => {
      const order = groupBy === 'rarity' ? rarityOrder : categoryOrder;
      return order.indexOf(a) - order.indexOf(b) || a.localeCompare(b);
    });
    return keys.map((key) => {
      if (groupBy === 'rarity') {
        const meta = rarityOptions.find((option) => option.id === key);
        return { key: `rarity-${key}`, label: meta?.label ?? key, color: meta?.color ?? '#94a3b8', icon: <RarityIcon rarity={key} size={13} />, entries: map.get(key) ?? [] };
      }
      const meta = COSMETIC_CATEGORY_META[key] ?? { label: key, color: '#94a3b8' };
      return { key: `category-${key}`, label: meta.label, color: meta.color, icon: <CategoryIcon category={key} size={13} />, entries: map.get(key) ?? [] };
    });
  }, [filtered, groupBy, rarityOptions]);
  const visible = filtered;
  const hasActiveFilters = Boolean(query.trim()) || categoryFilter.length > 0 || rarityFilter.length > 0 || sort !== 'added' || groupBy !== 'all';
  const clearFilters = () => { setQuery(''); setCategoryFilter([]); setRarityFilter([]); setSort('added'); setGroupBy('all'); };

  const eligibleWish = entries.filter((entry) => entry.item.is_stackable || !(entry.item.permanent_owned ?? (entry.item.owned && !entry.item.is_trial)));
  const selectedCount = eligibleWish.filter((entry) => selectedForWish.has(lineKey(entry.line))).length;
  const allSelected = eligibleWish.length > 0 && selectedCount === eligibleWish.length;

  if (!open && !inline) return null;

  const panel = (
      <div
        className={inline
          ? 'mx-auto flex w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#070711] shadow-[0_20px_80px_-40px_rgba(217,70,239,0.7)]'
          : 'flex h-full w-full max-w-[540px] flex-col border-l border-white/10 bg-[#070711] shadow-[-20px_0_80px_-30px_rgba(217,70,239,0.7)]'}
        onClick={inline ? undefined : (event) => event.stopPropagation()}
        aria-busy={busy || undefined}
      >
        <style>{`
          .cart-qty-range { -webkit-appearance: none; appearance: none; width: 100%; height: 22px; border-radius: 9999px; outline: none; cursor: pointer; background: transparent; }
          .cart-qty-range::-webkit-slider-runnable-track { height: 7px; border-radius: 9999px; background: linear-gradient(90deg, #22d3ee 0%, #a855f7 var(--qty-pct, 50%), rgba(255,255,255,0.12) var(--qty-pct, 50%)); box-shadow: inset 0 0 0 1px rgba(255,255,255,0.08), 0 0 18px -8px rgba(217,70,239,0.7); }
          .cart-qty-range::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 18px; height: 18px; margin-top: -5.5px; border-radius: 9999px; background: radial-gradient(circle at 35% 30%, #fff 0%, #f5d0fe 45%, #d946ef 100%); border: 2px solid rgba(255,255,255,0.95); box-shadow: 0 0 0 4px rgba(217,70,239,0.18), 0 0 16px rgba(217,70,239,0.8); cursor: grab; }
          .cart-qty-range::-moz-range-track { height: 7px; border-radius: 9999px; background: rgba(255,255,255,0.12); }
          .cart-qty-range::-moz-range-progress { height: 7px; border-radius: 9999px; background: linear-gradient(90deg, #22d3ee, #a855f7); }
          .cart-qty-range::-moz-range-thumb { width: 18px; height: 18px; border-radius: 9999px; background: #d946ef; border: 2px solid #fff; box-shadow: 0 0 12px rgba(217,70,239,0.75); }
          .cart-check { appearance: none; -webkit-appearance: none; width: 18px; height: 18px; border-radius: 6px; border: 1.5px solid rgba(255,255,255,0.25); background: rgba(0,0,0,0.45); cursor: pointer; position: relative; transition: all .15s ease; }
          .cart-check:checked { border-color: #f0abfc; background: linear-gradient(135deg, #22d3ee, #a855f7 55%, #ec4899); box-shadow: 0 0 14px rgba(217,70,239,0.55); }
          .cart-check:checked::after { content: ''; position: absolute; inset: 0; margin: auto; width: 8px; height: 5px; border-left: 2px solid #fff; border-bottom: 2px solid #fff; transform: rotate(-45deg) translate(1px, -1px); }
          .cart-check:disabled { opacity: .3; cursor: not-allowed; }
        `}</style>
        <div className="flex items-start justify-between gap-2 border-b border-white/10 px-3 py-2.5">
          <div className="min-w-0">
            <h2 className="font-header text-xl font-black uppercase italic leading-none text-white">Carrito ({totals.count})</h2>
            <p className="mt-0.5 text-[7px] font-black uppercase tracking-widest text-white/35">{totals.units} unidades · Twangies</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            {([
              { key: 'auto_cart_pay' as const, label: 'AutoCartPay', icon: '⚡', hint: 'Al comprar paga al instante.' },
              { key: 'cart_persist' as const, label: 'Memoria', icon: '💾', hint: 'Conserva el carrito al recargar.' },
            ]).map((toggle) => {
              const checked = prefs[toggle.key];
              return (
                <button
                  key={toggle.key}
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  title={toggle.hint}
                  onClick={() => onTogglePref(toggle.key, !checked)}
                  className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-1.5 text-[7px] font-black uppercase tracking-wider transition ${checked ? 'border-emerald-300/45 bg-emerald-400/15 text-emerald-100' : 'border-white/10 bg-white/[0.03] text-white/45'}`}
                >
                  <span aria-hidden="true">{toggle.icon}</span>
                  <span>{toggle.label}</span>
                  <span className={`relative h-3.5 w-6 rounded-full border transition ${checked ? 'border-emerald-300/60 bg-emerald-400/50' : 'border-white/15 bg-white/10'}`}>
                    <span className={`absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-white shadow transition-all ${checked ? 'left-[11px]' : 'left-0.5'}`} />
                  </span>
                </button>
              );
            })}
            {!inline && (
              <button type="button" disabled={busy} onClick={onClose} className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white disabled:opacity-30" aria-label="Cerrar carrito"><CloseIcon size={12} /></button>
            )}
          </div>
        </div>

        <div className="space-y-1.5 border-b border-white/10 px-3 py-2">
          <label className="flex h-8 items-center gap-2 rounded-lg border border-fuchsia-300/15 bg-black/50 px-2.5 transition focus-within:border-fuchsia-300/50">
            <SearchIcon size={12} className="text-white/35" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar en el carrito…"
              className="min-w-0 flex-1 bg-transparent text-[9px] font-bold text-white outline-none placeholder:text-white/25"
            />
          </label>
          <div className="flex flex-wrap items-center gap-1">
            <ShopMultiFilterDropdown
              label="Cat."
              allLabel={`Todas (${entries.length})`}
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={categoryOptions}
              triggerClassName={compactTrigger}
            />
            <ShopMultiFilterDropdown
              label="Rar."
              allLabel="Todas"
              value={rarityFilter}
              onChange={setRarityFilter}
              options={rarityOptions}
              triggerClassName={compactTrigger}
            />
            <ShopSortDropdown
              value={sort}
              onChange={(value) => setSort(value as typeof sort)}
              label="Ordenar carrito"
              triggerClassName={compactTrigger}
              options={[
                { id: 'added', label: 'Añadido', icon: 'added', color: '#22d3ee' },
                { id: 'name-asc', label: 'A → Z', icon: 'name-asc', color: '#a78bfa' },
                { id: 'name-desc', label: 'Z → A', icon: 'name-desc', color: '#c4b5fd' },
                { id: 'price-asc', label: 'Precio ↑', icon: 'price-asc', color: '#34d399' },
                { id: 'price-desc', label: 'Precio ↓', icon: 'price-desc', color: '#fbbf24' },
                { id: 'rarity-desc', label: 'Rareza ↓', icon: 'rarity', color: '#f472b6' },
                { id: 'rarity-asc', label: 'Rareza ↑', icon: 'rarity', color: '#94a3b8' },
              ]}
            />
            <ShopGroupDropdown value={groupBy} onChange={setGroupBy} triggerClassName={compactTrigger} />
            {hasActiveFilters && (
              <button type="button" onClick={clearFilters} className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-400/30 bg-rose-400/10 px-2 text-[7px] font-black uppercase tracking-wider text-rose-200 transition hover:bg-rose-400/20">
                <CloseIcon size={9} /> Limpiar
              </button>
            )}
          </div>
          {hasActiveFilters && (
            <p className="text-[6px] font-black uppercase tracking-widest text-white/30">Mostrando {filtered.length} de {entries.length} artículos</p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          {entries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center">
              <p className="text-[10px] font-black uppercase tracking-widest text-white/40">Tu carrito está vacío</p>
              <p className="mt-1 text-[9px] font-bold text-white/25">Añade artículos desde la tienda para comprarlos juntos.</p>
            </div>
          ) : visible.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-[9px] font-black uppercase tracking-widest text-white/35">No hay artículos en esa sección.</p>
          ) : (
            <div className="space-y-4">
              {groupSections.map((section) => (
                <section key={section.key} className="space-y-2.5">
                  {section.key !== 'all' && (
                    <header className="flex items-center gap-2 px-1 text-[8px] font-black uppercase tracking-[0.25em]" style={{ color: section.color }}>
                      {section.icon}
                      <span>{section.label}</span>
                      <span className="text-white/25">({section.entries.length})</span>
                      <span className="ml-auto h-px flex-1 bg-gradient-to-r from-white/15 to-transparent" />
                    </header>
                  )}
                  {section.entries.map((entry) => {
                    const { line, item, package: pkg } = entry;
                    const key = lineKey(line);
                    const canCoins = Number(item.price_coins ?? 0) > 0;
                    const selectable = item.is_stackable || !(item.permanent_owned ?? (item.owned && !item.is_trial));
                    const checked = selectedForWish.has(key);
                    const sliderMax = Math.min(999, Math.max(10, line.quantity + 10, line.quantity * 2));
                    const sliderPercent = sliderMax > 1 ? ((Math.min(line.quantity, sliderMax) - 1) / (sliderMax - 1)) * 100 : 100;
                    const categoryMeta = COSMETIC_CATEGORY_META[item.category] ?? { label: item.category, color: '#94a3b8' };
                    const packageComponents = pkg
                      ? [
                          pkg.components.find((component) => component.category === 'arrow_skin'),
                          pkg.components.find((component) => component.category === 'tail_skin'),
                        ].filter((component): component is ShopItem => Boolean(component))
                      : [];
                    return (
                      <div key={key} data-cart-line={key} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 transition hover:border-fuchsia-300/25">
                        <div className="flex gap-3">
                          <label className={`mt-1 flex cursor-pointer items-center ${selectable ? '' : 'cursor-not-allowed opacity-30'}`} title={selectable ? 'Seleccionar para guardar, desear o eliminar' : 'Ya posees este artículo'}>
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={!selectable}
                              onChange={() => onToggleSelect(entry)}
                              className="cart-check"
                              aria-label={`Seleccionar ${item.name} para acciones del carrito`}
                            />
                          </label>
                          <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/40 p-1">
                            {pkg ? (
                              <div className="grid h-full grid-cols-2 gap-0.5">
                                {(packageComponents.length > 0 ? packageComponents : pkg.components.slice(0, 2)).map((component) => (
                                  <div key={component.id} className="relative overflow-hidden rounded-lg bg-black/30">
                                    <CosmeticVisual item={{ ...component, metadata: component.metadata ?? null }} compact />
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} compact />
                            )}
                            <span
                              className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded-full border px-1 py-0.5 text-[6px] font-black uppercase tracking-widest backdrop-blur-md"
                              style={{ color: categoryMeta.color, borderColor: `${categoryMeta.color}66`, backgroundColor: `${categoryMeta.color}1a` }}
                            >
                              <CategoryIcon category={item.category} size={8} />
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <p className="truncate text-center font-header text-sm font-black uppercase leading-tight text-white">{item.name}</p>
                              <RarityBadge rarity={item.rarity} />
                            </div>
                            <div className="mt-1.5">
                              <PriceDisplay item={item} currency={line.currency} size="sm" showDiscountReason={false} season={season} coinName={coinName} />
                            </div>
                            <CreatorLine item={item} compact />
                          </div>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-white/5 pt-2">
                          {item.is_stackable ? (
                            <div className="w-full rounded-2xl border border-fuchsia-300/20 bg-gradient-to-br from-fuchsia-500/[0.08] via-black/30 to-cyan-400/[0.06] p-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.2em] text-fuchsia-200">
                                  <ListCheckIcon size={10} /> Unidades
                                </span>
                                <div className="inline-flex items-center overflow-hidden rounded-xl border border-fuchsia-300/30 bg-black/50 shadow-[0_0_18px_-10px_rgba(217,70,239,0.8)]">
                                  <button type="button" disabled={busy || line.quantity <= 1} onClick={() => onQuantity(entry, line.quantity - 1)} className="grid h-8 w-8 place-items-center text-white hover:bg-white/10 disabled:opacity-30" aria-label={`Restar ${item.name}`}><MinusIcon size={11} /></button>
                                  <input
                                    type="number"
                                    min={1}
                                    max={999}
                                    value={line.quantity}
                                    disabled={busy}
                                    onChange={(event) => onQuantity(entry, Math.max(1, Math.min(999, Number(event.target.value) || 1)))}
                                    className="h-8 w-12 border-x border-white/10 bg-transparent text-center text-[11px] font-black text-white outline-none [appearance:textfield] disabled:opacity-40 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                    aria-label={`Cantidad de ${item.name}`}
                                  />
                                  <button type="button" disabled={busy || line.quantity >= 999} onClick={() => onQuantity(entry, line.quantity + 1)} className="grid h-8 w-8 place-items-center text-white hover:bg-white/10 disabled:opacity-30" aria-label={`Sumar ${item.name}`}><PlusIcon size={11} /></button>
                                </div>
                              </div>
                              <input
                                type="range"
                                min={1}
                                max={sliderMax}
                                value={Math.min(line.quantity, sliderMax)}
                                disabled={busy}
                                onChange={(event) => onQuantity(entry, Number(event.target.value) || 1)}
                                className="cart-qty-range mt-1.5 w-full disabled:opacity-30"
                                style={{ ['--qty-pct' as string]: `${sliderPercent}%` }}
                                aria-label={`Deslizador de cantidad de ${item.name}`}
                              />
                              <div className="flex items-center justify-between text-[7px] font-black uppercase tracking-widest text-white/30">
                                <span>1</span>
                                <span>Desliza para ajustar</span>
                                <span>{sliderMax}</span>
                              </div>
                            </div>
                          ) : (
                            <span className="rounded-lg border border-white/10 bg-white/[0.02] px-2 py-1 text-[8px] font-black uppercase tracking-widest text-white/40">{pkg ? 'Paquete' : 'Artículo único'}</span>
                          )}
                          {canCoins && (
                            <div className="flex overflow-hidden rounded-xl border border-white/10 bg-black/30">
                              <button type="button" disabled={busy} onClick={() => onCurrencyChange(entry, 'BEATZ')} className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest disabled:opacity-40 ${line.currency === 'BEATZ' ? 'bg-cyan-400/20 text-cyan-100' : 'text-white/35'}`}>
                                {line.currency === 'BEATZ' && <CheckIcon size={9} />} <BeatzIcon size={10} /> Beatz
                              </button>
                              <button type="button" disabled={busy} onClick={() => onCurrencyChange(entry, 'COINS')} className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest disabled:opacity-40 ${line.currency === 'COINS' ? 'bg-amber-400/20 text-amber-100' : 'text-white/35'}`} style={line.currency === 'COINS' && season ? { background: `linear-gradient(135deg, ${season.currency.color}33, ${season.currency.color2}22)` } : undefined}>
                                {line.currency === 'COINS' && <CheckIcon size={9} />} <CurrencyIcon currency="COINS" season={season} size={10} /> {season?.currencyShort ?? coinName}
                              </button>
                            </div>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              if (pkg && onViewPackage) onViewPackage(pkg);
                              else onViewItem(item);
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/50 hover:border-cyan-300/35 hover:text-cyan-200 disabled:opacity-40"
                          >
                            <EyeIcon size={10} /> Ver en tienda
                          </button>
                          <button type="button" disabled={busy} onClick={() => onRemove(entry)} className="ml-auto inline-flex items-center gap-1 rounded-xl border border-rose-400/20 bg-rose-500/[0.06] px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-rose-300/80 hover:bg-rose-500/15 disabled:opacity-40" aria-label={`Quitar ${item.name}`}>
                            <TrashIcon size={10} /> Quitar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </section>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2 border-t border-white/10 bg-black/40 px-3 py-2">
          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto rounded-xl border border-fuchsia-400/20 bg-fuchsia-500/[0.06] px-2 py-1.5 custom-scrollbar">
            <label className="inline-flex shrink-0 items-center gap-1 text-[7px] font-black uppercase tracking-wider text-white/55" title="Seleccionar todos">
              <input
                type="checkbox"
                checked={allSelected}
                disabled={eligibleWish.length === 0}
                onChange={onSelectAll}
                className="cart-check"
                style={{ width: 16, height: 16 }}
              />
              <ListCheckIcon size={10} /> Todos
            </label>
            <div className="ml-auto flex shrink-0 items-center gap-1">
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={onAddWishes}
                title="Añadir seleccionados a deseados"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-fuchsia-300/35 bg-fuchsia-400/15 px-2 py-1 text-[7px] font-black uppercase tracking-wider text-fuchsia-100 transition hover:bg-fuchsia-400/25 disabled:opacity-35"
              >
                <StarIcon size={10} /> Deseados ({selectedCount})
              </button>
              <button
                type="button"
                disabled={selectedCount === 0 || !onAddSaves}
                onClick={onAddSaves}
                title="Guardar seleccionados"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-300/35 bg-amber-400/15 px-2 py-1 text-[7px] font-black uppercase tracking-wider text-amber-100 transition hover:bg-amber-400/25 disabled:opacity-35"
              >
                <SaveIcon size={10} /> Guardar ({selectedCount})
              </button>
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={onRemoveSelected}
                title="Eliminar seleccionados"
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2 py-1 text-[7px] font-black uppercase tracking-wider text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-35"
              >
                <TrashIcon size={10} /> Eliminar ({selectedCount})
              </button>
            </div>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[7px] font-black uppercase tracking-widest text-white/35">Total</p>
              {totals.points > 0 && <p className="inline-flex items-center gap-1.5 font-header text-lg font-black leading-none text-white"><BeatzIcon size={14} /> {totals.points.toLocaleString()} Beatz</p>}
              {totals.coins > 0 && (
                <p className="inline-flex items-center gap-1.5 font-header text-xs font-black leading-none text-amber-200">
                  <CurrencyIcon currency="COINS" season={season} size={12} /> {totals.coins.toLocaleString()} {coinName}
                </p>
              )}
              {totals.points === 0 && totals.coins === 0 && <p className="font-header text-lg font-black text-white/40">0</p>}
            </div>
            <button
              type="button"
              disabled={busy || entries.length === 0}
              onClick={onCheckout}
              className="inline-flex items-center gap-2 rounded-xl border border-fuchsia-300/40 bg-gradient-to-r from-cyan-400/25 via-fuchsia-500/25 to-amber-300/20 px-4 py-2.5 text-[8px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-200 disabled:opacity-40"
            >
              <CartIcon size={12} /> {busy ? (
                <><span className="h-3 w-3 animate-spin rounded-full border-2 border-white/30 border-t-white" /> Procesando…</>
              ) : 'Confirmar compra'}
            </button>
          </div>
          <p className="text-[6px] leading-relaxed text-white/25">Los artículos no acumulables solo pueden añadirse una vez.</p>
        </div>
      </div>
  );

  if (inline) {
    return <section aria-label="Carrito de compras">{panel}</section>;
  }

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div className="fixed inset-0 z-[330] flex justify-end bg-black/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Carrito de compras" onClick={() => { if (!busy) onClose(); }}>
      {panel}
    </div>,
    shopPortalRoot(),
  );
}
