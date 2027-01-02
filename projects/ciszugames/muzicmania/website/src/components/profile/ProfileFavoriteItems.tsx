'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BookPager, Icon } from '@ciszu/ui';
import { CosmeticVisual } from '@/components/cosmetics/CosmeticVisual';
import { RarityBadge } from '@/components/shop/ShopBits';
import { CategoryIcon, RarityIcon, ShopItemActionsMenu, ShopMultiFilterDropdown, ShopSortDropdown } from '@/components/shop/ShopUi';
import { InventoryItemInfoModal } from '@/components/shop/ShopModals';
import type { ShopItem } from '@/lib/economy/types';
import { navigateInternal } from '@/lib/embedNav';

const CATEGORY_LABELS: Record<string, string> = {
  arrow_skin: 'Flecha',
  tail_skin: 'Estela',
  particle_skin: 'Partículas',
  character_skin: 'Personaje',
  profile_banner: 'Banner',
  profile_frame: 'Marco',
  title: 'Título',
  bundle: 'Paquete',
  booster: 'Potenciador',
};

const RARITY_COLORS: Record<string, string> = {
  common: '#94a3b8',
  rare: '#22d3ee',
  epic: '#a78bfa',
  legendary: '#fbbf24',
};

export default function ProfileFavoriteItems({ items: sourceItems }: { items: Array<Record<string, any>> }) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string[]>([]);
  const [rarityFilter, setRarityFilter] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState('category');
  const [page, setPage] = useState(1);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [infoItem, setInfoItem] = useState<ShopItem | null>(null);
  const items = useMemo(() => sourceItems.slice(0, 20) as ShopItem[], [sourceItems]);
  const categories = useMemo(() => Array.from(new Set(items.map((item) => item.category))), [items]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (categoryFilter.length > 0 && !categoryFilter.includes(item.category)) return false;
      if (rarityFilter.length > 0 && !rarityFilter.includes(item.rarity)) return false;
      if (!needle) return true;
      return [item.name, item.description, item.slug, item.category, CATEGORY_LABELS[item.category] ?? '', item.publisher?.name ?? '', item.author?.name ?? ''].join(' ').toLowerCase().includes(needle);
    });
    const order = ['profile_frame', 'title', 'profile_banner', 'arrow_skin', 'tail_skin', 'particle_skin', 'booster', 'bundle'];
    return [...list].sort((a, b) => {
      if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (sortBy === 'name-desc') return b.name.localeCompare(a.name);
      if (sortBy === 'rarity-desc' || sortBy === 'rarity-asc') {
        const weights = ['common', 'rare', 'epic', 'legendary'];
        const diff = weights.indexOf(a.rarity) - weights.indexOf(b.rarity);
        return sortBy === 'rarity-desc' ? -diff || a.name.localeCompare(b.name) : diff || a.name.localeCompare(b.name);
      }
      if (sortBy === 'price-desc') return Number(b.price_points ?? 0) - Number(a.price_points ?? 0);
      if (sortBy === 'price-asc') return Number(a.price_points ?? 0) - Number(b.price_points ?? 0);
      return order.indexOf(a.category) - order.indexOf(b.category) || a.name.localeCompare(b.name);
    });
  }, [categoryFilter, items, query, rarityFilter, sortBy]);

  useEffect(() => { setPage(1); }, [query, categoryFilter, rarityFilter, sortBy, view]);
  const pageSize = view === 'grid' ? 8 : 6;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.max(1, Math.min(pageCount, page));
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const hasFilters = Boolean(query.trim()) || categoryFilter.length > 0 || rarityFilter.length > 0 || sortBy !== 'category';

  if (items.length === 0) return null;

  return (
    <section className="space-y-4 rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-rose-300">Twangies · Perfil público</p>
          <h2 className="mt-1 flex items-center gap-2 font-header text-2xl font-black uppercase italic tracking-tighter text-white">
            <Icon name="heart" size={22} className="text-rose-300" /> Artículos favoritos
          </h2>
          <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-white/35">Hasta 20 favoritos · vista de libro con búsqueda, filtros y orden</p>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/45">{items.length}/20 favoritos</span>
          <button type="button" onClick={() => setView('grid')} aria-label="Vista cuadrícula" className={`grid h-8 w-8 place-items-center rounded-lg border ${view === 'grid' ? 'border-cyan-300/50 bg-cyan-400/15 text-cyan-100' : 'border-white/10 bg-black/25 text-white/40'}`}>
            <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
          </button>
          <button type="button" onClick={() => setView('list')} aria-label="Vista lista" className={`grid h-8 w-8 place-items-center rounded-lg border ${view === 'list' ? 'border-cyan-300/50 bg-cyan-400/15 text-cyan-100' : 'border-white/10 bg-black/25 text-white/40'}`}>
            <Icon name="menu" size={13} />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-[180px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2">
          <Icon name="search" size={13} className="text-white/35" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar favorito…" className="min-w-0 flex-1 bg-transparent text-[11px] text-white outline-none placeholder:text-white/25" />
        </label>
        <ShopMultiFilterDropdown
          label="Categoría"
          allLabel="Todas"
          value={categoryFilter}
          onChange={setCategoryFilter}
          triggerClassName="inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 text-[9px] font-black uppercase tracking-widest text-white/65 hover:border-white/25 hover:text-white"
          options={categories.map((category) => ({
            id: category,
            label: CATEGORY_LABELS[category] ?? category,
            color: '#22d3ee',
            icon: <CategoryIcon category={category} size={12} />,
          }))}
        />
        <ShopMultiFilterDropdown
          label="Rareza"
          allLabel="Todas"
          value={rarityFilter}
          onChange={setRarityFilter}
          triggerClassName="inline-flex h-9 items-center gap-2 rounded-xl border border-white/10 bg-black/40 px-3 text-[9px] font-black uppercase tracking-widest text-white/65 hover:border-white/25 hover:text-white"
          options={Object.entries(RARITY_COLORS).map(([id, color]) => ({
            id,
            label: id === 'legendary' ? 'Legendaria' : id === 'epic' ? 'Épica' : id === 'rare' ? 'Rara' : 'Común',
            color,
            icon: <RarityIcon rarity={id} size={12} />,
          }))}
        />
        <ShopSortDropdown
          value={sortBy}
          onChange={setSortBy}
          label="Ordenar favoritos"
          options={[
            { id: 'category', label: 'Categoría' },
            { id: 'name-asc', label: 'Nombre A → Z' },
            { id: 'name-desc', label: 'Nombre Z → A' },
            { id: 'rarity-desc', label: 'Rareza (mayor primero)' },
            { id: 'rarity-asc', label: 'Rareza (menor primero)' },
            { id: 'price-desc', label: 'Valor (mayor primero)' },
            { id: 'price-asc', label: 'Valor (menor primero)' },
          ]}
        />
        {hasFilters && (
          <button type="button" onClick={() => { setQuery(''); setCategoryFilter([]); setRarityFilter([]); setSortBy('category'); }} className="inline-flex h-9 items-center gap-1 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 text-[8px] font-black uppercase tracking-widest text-rose-200 hover:bg-rose-400/20">
            <Icon name="close" size={11} /> Limpiar
          </button>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-[10px] font-black uppercase tracking-widest text-white/35">Ningún favorito coincide con los filtros.</p>
      ) : view === 'grid' ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {visible.map((item) => (
            <article key={item.id} className="group relative overflow-hidden rounded-2xl border border-white/10 bg-black/35 transition hover:border-rose-300/40 hover:shadow-[0_0_25px_-12px_rgba(244,63,94,0.8)]">
              <Link href={`/shop?item=${encodeURIComponent(item.slug)}`} className="block">
                <div className="relative h-28 overflow-hidden border-b border-white/5 bg-gradient-to-br from-white/[0.05] to-fuchsia-500/10 p-2">
                  <CosmeticVisual item={{ id: item.id, slug: item.slug, name: item.name, category: item.category, asset_key: item.asset_key, metadata: item.metadata ?? null }} compact />
                  <span className="absolute right-2 top-2"><RarityBadge rarity={item.rarity} /></span>
                </div>
                <div className="p-3">
                  <p className="truncate font-header text-sm font-black uppercase text-white group-hover:text-rose-200">{item.name}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-[7px] font-black uppercase tracking-widest text-white/35">
                    <CategoryIcon category={item.category} size={10} /> {CATEGORY_LABELS[item.category] ?? item.category}
                  </p>
                </div>
              </Link>
              <div className="flex items-center justify-between gap-1 border-t border-white/5 px-3 py-2">
                <button type="button" onClick={() => navigateInternal(`/shop?item=${encodeURIComponent(item.slug)}`)} className="text-[7px] font-black uppercase tracking-widest text-rose-200">Ver en tienda →</button>
                <ShopItemActionsMenu item={item} onInfo={() => setInfoItem(item)} />
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="divide-y divide-white/5 overflow-hidden rounded-2xl border border-white/10 bg-black/30">
          {visible.map((item) => (
            <div key={item.id} className="flex items-center gap-3 p-2.5 transition hover:bg-white/[0.03]">
              <div className="h-14 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] p-1">
                <CosmeticVisual item={{ id: item.id, slug: item.slug, name: item.name, category: item.category, asset_key: item.asset_key, metadata: item.metadata ?? null }} compact />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-header text-[12px] font-black uppercase text-white">{item.name}</p>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[7px] font-black uppercase tracking-widest text-white/35">
                  <CategoryIcon category={item.category} size={10} /> {CATEGORY_LABELS[item.category] ?? item.category}
                  <RarityBadge rarity={item.rarity} />
                </p>
              </div>
              <Link href={`/shop?item=${encodeURIComponent(item.slug)}`} className="shrink-0 rounded-lg border border-rose-300/30 bg-rose-400/10 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-rose-100 hover:bg-rose-400/20">Tienda</Link>
              <ShopItemActionsMenu item={item} onInfo={() => setInfoItem(item)} />
            </div>
          ))}
        </div>
      )}

      <BookPager page={safePage} pageCount={pageCount} onChange={setPage} label="Paginación de artículos favoritos" compact />
      <p className="text-center text-[7px] font-black uppercase tracking-widest text-white/25">{filtered.length} de {items.length} favoritos · límite público 20</p>

      {infoItem && (
        <InventoryItemInfoModal
          item={{ ...infoItem, owned: false, permanent_owned: false }}
          onClose={() => setInfoItem(null)}
          onOpenInShop={(item) => { setInfoItem(null); navigateInternal(`/shop?item=${encodeURIComponent(item.slug)}`); }}
        />
      )}
    </section>
  );
}
