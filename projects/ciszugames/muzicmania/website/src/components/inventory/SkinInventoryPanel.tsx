'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { CosmeticVisual } from '@/components/cosmetics/CosmeticVisual';
import type { ShopItem, SkinPackage } from '@/lib/economy/types';
import {
  DEFAULT_TAIL_ASSET,
  paletteById,
  tintTargetColor,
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

function PanelIcon({ name, size = 12, className = '' }: { name: 'palette' | 'edit' | 'sparkles' | 'chevron' | 'check' | 'plus'; size?: number; className?: string }) {
  const common = {
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  };
  if (name === 'palette') {
    return (
      <svg {...common}>
        <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.5 1.5-1.5 0-.4-.15-.75-.4-1.02-.25-.27-.4-.62-.4-1.02 0-.93.62-1.5 1.5-1.5H17c3.31 0 6-2.69 6-6 0-5.5-4.5-10-11-10Z" />
        <circle cx="7.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
        <circle cx="10.5" cy="6.8" r="1" fill="currentColor" stroke="none" />
        <circle cx="15" cy="7.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (name === 'edit') {
    return (
      <svg {...common}>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />
      </svg>
    );
  }
  if (name === 'sparkles') {
    return (
      <svg {...common}>
        <path d="M12 2l1.5 4.5L18 8l-4.5 1.5L12 14l-1.5-4.5L6 8l4.5-1.5L12 2Z" />
        <path d="M18 14l1 2.5L21.5 18l-2.5 1L18 21.5l-1-2.5L14.5 18l2.5-1.5L18 14Z" />
      </svg>
    );
  }
  if (name === 'chevron') {
    return (
      <svg {...common}>
        <path d="m6 9 6 6 6-6" />
      </svg>
    );
  }
  if (name === 'check') {
    return (
      <svg {...common}>
        <path d="m5 12 4.5 4.5L19 7" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function PaletteSwatches({ palette, size = 14 }: { palette: SkinPalette; size?: number }) {
  const colors = palette.tints.slice(0, 4).map((tint) => tintTargetColor(tint));
  if (colors.length === 0) {
    return <span className="block rounded-full border border-dashed border-white/20" style={{ width: size, height: size }} />;
  }
  return (
    <span className="flex -space-x-1">
      {colors.map((color, index) => (
        <i
          key={index}
          className="block rounded-full border border-black/50"
          style={{ width: size, height: size, background: color }}
        />
      ))}
    </span>
  );
}

function PaletteSelect({
  value,
  palettes,
  disabled,
  onChange,
}: {
  value: string;
  palettes: SkinPalette[];
  disabled?: boolean;
  onChange: (paletteId: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const current = paletteById(palettes, value);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  return (
    <div ref={rootRef} className="relative min-w-0 flex-1">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((state) => !state)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex h-8 w-full min-w-0 items-center gap-2 rounded-lg border px-2.5 text-left text-[9px] font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${
          open
            ? 'border-cyan-300/60 bg-cyan-400/10 text-white shadow-[0_0_18px_-10px_rgba(34,211,238,0.9)]'
            : 'border-white/10 bg-black/50 text-white hover:border-white/25'
        }`}
      >
        <PanelIcon name="palette" size={12} className="shrink-0 text-fuchsia-300" />
        {current ? <PaletteSwatches palette={current} size={13} /> : <span className="h-3 w-3 shrink-0 rounded-full border border-dashed border-white/25" />}
        <span className={`min-w-0 flex-1 truncate text-[9px] font-bold ${current ? 'text-white' : 'text-white/55'}`}>
          {current ? current.name : 'Original (sin paleta)'}
        </span>
        <PanelIcon name="chevron" size={11} className={`shrink-0 text-white/40 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && !disabled && (
        <div
          role="listbox"
          className="absolute left-0 top-full z-[70] mt-1.5 max-h-60 w-full min-w-[200px] overflow-y-auto rounded-xl border border-white/15 bg-[#0a0d18] p-1 shadow-[0_24px_60px_-18px_rgba(0,0,0,0.95)]"
        >
          <button
            type="button"
            role="option"
            aria-selected={!value}
            onClick={() => { onChange(null); setOpen(false); }}
            className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[9px] font-bold transition ${
              !value ? 'bg-cyan-400/15 text-cyan-100' : 'text-white/60 hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-dashed border-white/25" />
            <span className="min-w-0 flex-1 truncate">Original (sin paleta)</span>
            {!value && <PanelIcon name="check" size={11} />}
          </button>
          {palettes.map((palette) => {
            const active = palette.id === value;
            return (
              <button
                key={palette.id}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => { onChange(palette.id); setOpen(false); }}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[9px] font-bold transition ${
                  active ? 'bg-cyan-400/15 text-cyan-100' : 'text-white/60 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <PaletteSwatches palette={palette} size={13} />
                <span className="min-w-0 flex-1 truncate">{palette.name}</span>
                <span className="shrink-0 rounded-full bg-black/40 px-1.5 py-0.5 text-[7px] text-white/40">{palette.tints.length}</span>
                {active && <PanelIcon name="check" size={11} />}
              </button>
            );
          })}
          {palettes.length === 0 && (
            <p className="px-2.5 py-2 text-[8px] font-bold uppercase tracking-widest text-white/30">
              Aún no hay paletas creadas · usa «Editar colores / paletas»
            </p>
          )}
        </div>
      )}
    </div>
  );
}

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
  onOpenStudio: (kind: 'arrow' | 'tail' | 'particle', assetKey: string) => void;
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

  const particleItems = useMemo(() => {
    const needle = (query ?? '').trim().toLowerCase();
    const byAsset = new Map<string, SkinInventoryItem>();
    for (const entry of entries) {
      if (entry.item.category !== 'particle_skin') continue;
      if (!entry.synthetic) {
        if (entry.trial_expires_at && Date.parse(entry.trial_expires_at) <= Date.now()) continue;
        if (Number(entry.quantity ?? 1) <= 0) continue;
      }
      if (!byAsset.has(entry.item.asset_key)) byAsset.set(entry.item.asset_key, entry);
    }
    return Array.from(byAsset.values())
      .filter((entry) => {
        if (!needle) return true;
        return [entry.item.name, entry.item.description, entry.item.slug, entry.item.asset_key]
          .join(' ').toLowerCase().includes(needle);
      })
      .sort((a, b) => {
        const defaultDelta = Number(b.item.asset_key === 'default') - Number(a.item.asset_key === 'default');
        return defaultDelta || a.item.name.localeCompare(b.item.name);
      });
  }, [entries, query]);

  if (visiblePackages.length === 0 && particleItems.length === 0) return null;

  const patchLane = (slot: 'arrow' | 'tail' | 'particle', assetKey: string, lane: number, toggleOff = true) => {
    const next: SkinLoadout = {
      lanes: loadout.lanes.map((entry, index) => {
        if (index !== lane) return entry;
        if (slot === 'particle') {
          const current = entry.particle ?? '';
          if (toggleOff && current === assetKey) return { ...entry, particle: '', particlePaletteId: null };
          return { ...entry, particle: assetKey };
        }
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

  const setPaletteForAsset = (slot: 'arrow' | 'tail' | 'particle', assetKey: string, paletteId: string | null) => {
    const key = slot === 'arrow' ? 'arrowPaletteId' : slot === 'tail' ? 'tailPaletteId' : 'particlePaletteId';
    const next: SkinLoadout = {
      lanes: loadout.lanes.map((entry) => {
        const matches = slot === 'particle' ? (entry.particle ?? '') === assetKey : entry[slot] === assetKey;
        return matches ? { ...entry, [key]: paletteId } : entry;
      }) as SkinLoadout['lanes'],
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
            <div className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="inline-flex shrink-0 items-center gap-1 text-[8px] font-black uppercase tracking-widest text-white/40">
                <PanelIcon name="palette" size={11} className="text-fuchsia-300/80" /> Paleta
              </span>
              <PaletteSelect
                value={paletteId}
                palettes={palettes}
                disabled={activeLanes.length === 0}
                onChange={(nextId) => setPaletteForAsset(role, assetKey, nextId)}
              />
            </div>
            <button
              type="button"
              onClick={() => onOpenStudio(role, assetKey)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-fuchsia-300/30 bg-fuchsia-400/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20"
            >
              <PanelIcon name="edit" size={11} /> Editar colores / paletas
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

  const renderParticle = (entry: SkinInventoryItem) => {
    const assetKey = entry.item.asset_key;
    const activeLanes = loadout.lanes
      .map((lane, index) => ((lane.particle ?? '') === assetKey ? index : -1))
      .filter((index) => index >= 0);
    const paletteId = activeLanes.map((index) => loadout.lanes[index].particlePaletteId).find(Boolean) ?? '';
    const palette = paletteById(palettes, paletteId);
    return (
      <article
        key={`particle-${assetKey}`}
        data-particle-skin={assetKey}
        className="rounded-2xl border border-white/10 bg-black/35 p-3 transition hover:border-fuchsia-300/25"
      >
        <div className="flex items-center gap-2.5">
          <div className="relative h-16 w-20 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-black/45 p-1">
            <CosmeticVisual item={entry.item} compact palette={palette} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[10px] font-black uppercase tracking-wider text-white">{entry.item.name}</p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-[8px] font-bold uppercase tracking-widest text-fuchsia-300/80">
              <PanelIcon name="sparkles" size={10} /> Partículas · Splash por tecla
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {LANE_LABELS.map((label, lane) => {
                const active = (loadout.lanes[lane].particle ?? '') === assetKey;
                return (
                  <button
                    key={lane}
                    type="button"
                    onClick={() => patchLane('particle', assetKey, lane)}
                    className={`h-6 min-w-7 rounded-lg border px-1.5 text-[10px] font-black leading-none transition ${
                      active
                        ? 'border-fuchsia-300/60 bg-fuchsia-400/20 text-fuchsia-50'
                        : 'border-white/10 bg-white/[0.03] text-white/45 hover:border-fuchsia-300/35 hover:text-fuchsia-100'
                    }`}
                    title={`${active ? 'Quitar de' : 'Asignar a'} tecla ${label}${active ? ' (vuelve a la partícula global)' : ''}`}
                  >
                    {label}
                  </button>
                );
              })}
              <span className="ml-1 text-[7px] font-bold uppercase tracking-widest text-white/25">
                sin asignar = partícula global
              </span>
            </div>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-white/5 pt-2">
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="inline-flex shrink-0 items-center gap-1 text-[8px] font-black uppercase tracking-widest text-white/40">
              <PanelIcon name="palette" size={11} className="text-fuchsia-300/80" /> Paleta
            </span>
            <PaletteSelect
              value={paletteId}
              palettes={palettes}
              disabled={activeLanes.length === 0}
              onChange={(nextId) => setPaletteForAsset('particle', assetKey, nextId)}
            />
          </div>
          <button
            type="button"
            onClick={() => onOpenStudio('particle', assetKey)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-fuchsia-300/30 bg-fuchsia-400/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20"
          >
            <PanelIcon name="edit" size={11} /> Editar colores / paletas
          </button>
          {activeLanes.length === 0 && (
            <span className="text-[7px] font-bold uppercase tracking-widest text-white/30">Asigna a una tecla para usar paleta</span>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {visiblePackages.length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="inline-flex items-center gap-1.5 font-header text-xs font-black uppercase tracking-[0.22em] text-cyan-300">
              <PanelIcon name="sparkles" size={13} /> Paquetes de flechas y estelas
            </h3>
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
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="inline-flex items-center gap-1.5 font-header text-xs font-black uppercase tracking-[0.22em] text-fuchsia-300">
            <PanelIcon name="sparkles" size={13} /> Partículas (splash)
          </h3>
          <span className="rounded-full border border-white/10 bg-black/30 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/40">
            {particleItems.length} skin(s) · partículas y paleta por tecla
          </span>
        </div>
        <p className="text-[8px] leading-relaxed text-white/35">
          Elige una skin de partículas para cada flecha/tecla y aplica una paleta para teñir el estallido. Si una tecla no tiene partícula asignada, usa la partícula equipada globalmente.
        </p>
        {particleItems.length > 0 ? (
          <div className="grid gap-3 xl:grid-cols-2">
            {particleItems.map(renderParticle)}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-white/10 p-5 text-center text-[9px] font-black uppercase tracking-widest text-white/30">
            No tienes skins de partículas que coincidan con la búsqueda.
          </p>
        )}
      </section>
    </div>
  );
}
