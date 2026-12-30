'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { CosmeticVisual } from '@/components/cosmetics/CosmeticVisual';
import type { ShopItem, SkinPackage } from '@/lib/economy/types';
import {
  DEFAULT_TAIL_ASSET,
  paletteById,
  type LaneSkinConfig,
  type SkinLoadout,
  type SkinPalette,
} from '@/lib/skinPalettes';
import { FREE_ARROW_SKINS } from '@/lib/arrowSkins';
import { FREE_TAIL_SKINS } from '@/lib/tailSkins';

export interface SkinInventoryItem {
  item_id: string;
  quantity?: number;
  acquired_via?: string;
  trial_expires_at?: string | null;
  synthetic?: boolean;
  item: {
    id: string;
    slug: string;
    name: string;
    description: string;
    category: string;
    rarity: string;
    price_points: number;
    asset_key: string;
    metadata?: Record<string, unknown> | null;
  };
}

const LANE_LABELS = ['←', '↓', '↑', '→'];

function componentAsShopItem(pkg: SkinPackage, component: ShopItem): ShopItem {
  return {
    ...component,
    metadata: {
      ...(component.metadata ?? {}),
      package_slug: pkg.slug,
      package_colors: pkg.metadata?.colors,
    },
  };
}

export default function SkinInventoryPanel({
  entries,
  packages,
  palettes,
  loadout,
  query,
  onChangeLoadout,
  onOpenStudio,
}: {
  entries: SkinInventoryItem[];
  packages: SkinPackage[];
  palettes: SkinPalette[];
  loadout: SkinLoadout;
  query?: string;
  onChangeLoadout: (next: SkinLoadout) => void;
  onOpenStudio: (kind: 'arrow' | 'tail', assetKey: string) => void;
}) {
  const ownedArrow = useMemo(() => {
    const set = new Set<string>(Array.from(FREE_ARROW_SKINS));
    for (const entry of entries) {
      if (entry.synthetic) continue;
      if (entry.trial_expires_at && Date.parse(entry.trial_expires_at) <= Date.now()) continue;
      if (Number(entry.quantity ?? 1) <= 0) continue;
      if (entry.item.category === 'arrow_skin') set.add(entry.item.asset_key);
    }
    return set;
  }, [entries]);
  const ownedTail = useMemo(() => {
    const set = new Set<string>(Array.from(FREE_TAIL_SKINS));
    for (const entry of entries) {
      if (entry.synthetic) continue;
      if (entry.trial_expires_at && Date.parse(entry.trial_expires_at) <= Date.now()) continue;
      if (Number(entry.quantity ?? 1) <= 0) continue;
      if (entry.item.category === 'tail_skin') set.add(entry.item.asset_key);
    }
    return set;
  }, [entries]);

  const visiblePackages = useMemo(() => {
    const needle = (query ?? '').trim().toLowerCase();
    return packages
      .filter((pkg) => {
        const hasAny = pkg.free || pkg.components.some((component) => (
          component.category === 'arrow_skin' ? ownedArrow.has(component.asset_key) : ownedTail.has(component.asset_key)
        ));
        if (!hasAny) return false;
        if (!needle) return true;
        return [pkg.name, pkg.description, pkg.slug, ...pkg.components.map((c) => `${c.name} ${c.asset_key}`)]
          .join(' ').toLowerCase().includes(needle);
      })
      .sort((a, b) => Number(b.owned) - Number(a.owned) || a.name.localeCompare(b.name));
  }, [packages, ownedArrow, ownedTail, query]);

  if (visiblePackages.length === 0) return null;

  const patchLane = (slot: 'arrow' | 'tail', assetKey: string, lane: number, toggleOff = true) => {
    const next: SkinLoadout = {
      lanes: loadout.lanes.map((entry, index) => {
        if (index !== lane) return entry;
        const current = entry[slot];
        if (toggleOff && current === assetKey) {
          return slot === 'arrow'
            ? { ...entry, arrow: 'default', arrowPaletteId: null }
            : { ...entry, tail: DEFAULT_TAIL_ASSET, tailPaletteId: null };
        }
        return { ...entry, [slot]: assetKey } as LaneSkinConfig;
      }) as SkinLoadout['lanes'],
    };
    onChangeLoadout(next);
  };

  const setPaletteForAsset = (slot: 'arrow' | 'tail', assetKey: string, paletteId: string | null) => {
    const key = slot === 'arrow' ? 'arrowPaletteId' : 'tailPaletteId';
    const next: SkinLoadout = {
      lanes: loadout.lanes.map((entry) => (
        entry[slot] === assetKey ? { ...entry, [key]: paletteId } : entry
      )) as SkinLoadout['lanes'],
    };
    onChangeLoadout(next);
  };

  const renderComponent = (pkg: SkinPackage, component: ShopItem, role: 'arrow' | 'tail') => {
    const assetKey = component.asset_key;
    const owned = role === 'arrow' ? ownedArrow.has(assetKey) : ownedTail.has(assetKey);
    const activeLanes = loadout.lanes
      .map((lane, index) => (lane[role] === assetKey ? index : -1))
      .filter((index) => index >= 0);
    const paletteId = activeLanes.map((index) => (role === 'arrow' ? loadout.lanes[index].arrowPaletteId : loadout.lanes[index].tailPaletteId)).find(Boolean) ?? '';
    const palette = paletteById(palettes, paletteId);
    const previewItem = componentAsShopItem(pkg, component);
    return (
      <div key={`${pkg.id}-${role}`} className={`rounded-xl border p-2.5 ${owned ? 'border-white/10 bg-black/35' : 'border-dashed border-white/10 bg-black/20'}`}>
        <div className="flex items-center gap-2.5">
          <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-black/45 p-1">
            <CosmeticVisual item={previewItem} compact palette={palette} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[10px] font-black uppercase tracking-wider text-white">{component.name}</p>
            <p className="mt-0.5 text-[8px] font-bold uppercase tracking-widest text-white/35">
              {role === 'arrow' ? 'Flecha · Arrow skin' : 'Estela · Tail skin'}
            </p>
            {owned ? (
              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                {LANE_LABELS.map((label, lane) => {
                  const active = loadout.lanes[lane][role] === assetKey;
                  return (
                    <button
                      key={lane}
                      type="button"
                      onClick={() => patchLane(role, assetKey, lane)}
                      className={`h-6 min-w-7 rounded-lg border px-1.5 text-[10px] font-black leading-none transition ${
                        active
                          ? 'border-cyan-300/60 bg-cyan-400/20 text-cyan-50'
                          : 'border-white/10 bg-white/[0.03] text-white/45 hover:border-cyan-300/35 hover:text-cyan-100'
                      }`}
                      title={`${active ? 'Quitar de' : 'Asignar a'} tecla ${label}`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-amber-300/80">
                No posees este artículo · cómpralo individualmente en el pack de Twangies
              </p>
            )}
          </div>
        </div>
        {owned && (
          <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-white/5 pt-2">
            <label className="flex min-w-0 flex-1 items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-white/40">
              Paleta
              <select
                value={paletteId}
                disabled={activeLanes.length === 0}
                onChange={(event) => setPaletteForAsset(role, assetKey, event.target.value || null)}
                className="h-7 min-w-0 flex-1 rounded-lg border border-white/10 bg-black/50 px-2 text-[9px] font-bold text-white outline-none disabled:opacity-40"
              >
                <option value="">Original (sin paleta)</option>
                {palettes.map((entry) => (
                  <option key={entry.id} value={entry.id}>{entry.name}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => onOpenStudio(role, assetKey)}
              className="rounded-lg border border-fuchsia-300/30 bg-fuchsia-400/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20"
            >
              Editar colores / paletas
            </button>
            {activeLanes.length === 0 && (
              <span className="text-[7px] font-bold uppercase tracking-widest text-white/30">Asigna a una tecla para usar paleta</span>
            )}
          </div>
        )}
        {!owned && (
          <Link href={`/shop?item=${encodeURIComponent(pkg.slug)}`} className="mt-2 inline-flex rounded-lg border border-cyan-300/30 bg-cyan-400/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-cyan-100 hover:bg-cyan-400/20">
            Ver artículo en el pack
          </Link>
        )}
      </div>
    );
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-header text-xs font-black uppercase tracking-[0.22em] text-cyan-300">Paquetes de flechas y estelas</h3>
        <span className="rounded-full border border-white/10 bg-black/30 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/40">
          {visiblePackages.length} paquete(s) · 1 flecha y 1 estela por tecla
        </span>
        <Link href="/shop" className="ml-auto rounded-lg border border-fuchsia-300/30 bg-fuchsia-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 hover:bg-fuchsia-400/20">
          Abrir Twangies
        </Link>
      </div>
      <div className="grid gap-3 xl:grid-cols-2">
        {visiblePackages.map((pkg) => {
          const arrow = pkg.components.find((component) => component.category === 'arrow_skin');
          const tail = pkg.components.find((component) => component.category === 'tail_skin');
          const firstPalette = paletteById(palettes, loadout.lanes.map((lane) => lane.arrowPaletteId).find(Boolean) ?? null);
          return (
            <article key={pkg.id} className="rounded-2xl border border-white/10 bg-black/35 p-3">
              <div className="mb-2.5 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-header text-sm font-black uppercase italic tracking-tight text-white">{pkg.name}</p>
                  <p className="mt-0.5 text-[8px] font-bold uppercase tracking-widest text-white/35">
                    {pkg.owned ? 'Paquete completo en tu inventario' : 'Paquete parcial · puedes comprar lo que falta'}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${pkg.owned ? 'border-emerald-300/35 bg-emerald-400/10 text-emerald-200' : 'border-amber-300/35 bg-amber-400/10 text-amber-200'}`}>
                  {pkg.owned ? 'Completo' : 'Incompleto'}
                </span>
              </div>
              <div className="grid gap-2">
                {arrow && renderComponent(pkg, arrow, 'arrow')}
                {tail && renderComponent(pkg, tail, 'tail')}
              </div>
              {arrow && firstPalette && (
                <p className="mt-2 text-[8px] leading-relaxed text-white/30">
                  Las paletas se guardan por usuario (máx. 4) y se pueden reutilizar en cualquier flecha o estela.
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
