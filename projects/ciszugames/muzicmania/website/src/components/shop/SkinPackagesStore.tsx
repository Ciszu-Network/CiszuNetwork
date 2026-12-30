'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@ciszu/ui';
import type { ShopItem, SkinPackage } from '@/lib/economy/types';
import { CosmeticVisual } from '@/components/cosmetics/CosmeticVisual';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { formatMzP } from '@/lib/economy/format';
import { RarityBadge } from './ShopBits';
import { ShopModalShell } from './ShopUi';
import { packageIsVisibleForSeason } from '@/lib/skinPackages';

function componentPrice(item: ShopItem): number {
  return Number(item.effective_price_points ?? item.price_points ?? 0);
}

export default function SkinPackagesStore({
  packages,
  seasonMonth,
  mode,
  query = '',
  busy,
  initialSlug,
  onBuyPackage,
  onBuyMissing,
  onEquipAll,
}: {
  packages: SkinPackage[];
  seasonMonth: number;
  mode: 'cosmetics' | 'seasonal';
  query?: string;
  busy: boolean;
  initialSlug?: string | null;
  onBuyPackage: (pkg: SkinPackage) => Promise<void>;
  onBuyMissing: (item: ShopItem) => Promise<void>;
  onEquipAll: (pkg: SkinPackage) => Promise<void>;
}) {
  const { toast } = useToast();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  React.useEffect(() => {
    if (!initialSlug) return;
    const match = packages.find((pkg) => pkg.slug === initialSlug);
    if (match) setSelectedId(match.id);
  }, [initialSlug, packages]);
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return packages
      .filter((pkg) => packageIsVisibleForSeason(pkg, seasonMonth))
      .filter((pkg) => (mode === 'seasonal' ? Boolean(pkg.seasonal) : !pkg.seasonal))
      .filter((pkg) => {
        if (!needle) return true;
        return [pkg.name, pkg.description, pkg.slug, ...pkg.components.map((c) => `${c.name} ${c.asset_key}`)]
          .join(' ').toLowerCase().includes(needle);
      })
      .sort((a, b) => Number(b.owned) - Number(a.owned) || Number(a.price_points) - Number(b.price_points));
  }, [packages, seasonMonth, mode, query]);

  const selected = selectedId ? packages.find((pkg) => pkg.id === selectedId) ?? null : null;

  const run = async (key: string, task: () => Promise<void>, success: string) => {
    if (actionBusy) return;
    setActionBusy(key);
    try {
      await task();
      toast(success, 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo completar la operación.';
      const friendly = message === 'insufficient_points'
        ? 'No tienes Beatz suficientes. Recarga en la pestaña de monedas.'
        : message === 'already_owned' || message === 'package_partial'
          ? 'Ya posees parte o todo el paquete. Compra solo los artículos faltantes.'
          : message === 'not_supported'
            ? 'Operación no disponible.'
            : message;
      toast(friendly, 'error');
    } finally {
      setActionBusy(null);
    }
  };

  if (visible.length === 0) return null;

  const renderCard = (pkg: SkinPackage) => {
    const arrow = pkg.components.find((component) => component.category === 'arrow_skin');
    const tail = pkg.components.find((component) => component.category === 'tail_skin');
    const sumIndividual = pkg.components.reduce((sum, component) => sum + componentPrice(component), 0);
    const savings = Math.max(0, sumIndividual - pkg.price_points);
    const partial = Boolean(pkg.owned_arrow || pkg.owned_tail) && !pkg.owned;
    return (
      <article
        key={pkg.id}
        data-skin-package={pkg.slug}
        className={`flex flex-col overflow-hidden rounded-2xl border bg-black/40 transition ${
          pkg.owned ? 'border-emerald-300/25' : 'border-white/10 hover:border-cyan-300/40'
        }`}
      >
        <button type="button" onClick={() => setSelectedId(pkg.id)} className="relative h-36 overflow-hidden border-b border-white/5 bg-gradient-to-br from-cyan-400/10 via-transparent to-fuchsia-500/10 text-left">
          <div className="grid h-full grid-cols-2 gap-1 p-2">
            <div className="relative overflow-hidden rounded-xl bg-black/35 p-1">
              {arrow && <CosmeticVisual item={{ ...arrow, metadata: arrow.metadata ?? null }} compact />}
            </div>
            <div className="relative overflow-hidden rounded-xl bg-black/35 p-1">
              {tail && <CosmeticVisual item={{ ...tail, metadata: tail.metadata ?? null }} compact />}
            </div>
          </div>
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border border-cyan-300/35 bg-black/75 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200 backdrop-blur-md">
            Paquete · flecha + estela
          </span>
          <span className="absolute right-2 top-2">
            <RarityBadge rarity={pkg.rarity} />
          </span>
          {pkg.seasonal && (
            <span className="absolute bottom-2 left-2 rounded-full border border-amber-300/35 bg-black/75 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-amber-200">
              Temporada
            </span>
          )}
        </button>
        <div className="flex flex-1 flex-col p-3">
          <button type="button" onClick={() => setSelectedId(pkg.id)} className="text-center">
            <h3 className="font-header text-base font-black leading-tight text-white transition hover:text-cyan-200">{pkg.name}</h3>
          </button>
          <p className="mt-1 line-clamp-2 text-center text-[9px] leading-relaxed text-white/45">{pkg.description}</p>
          <div className="mt-2 text-center">
            {pkg.owned ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/35 bg-emerald-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-200">
                Paquete completo en tu inventario
              </span>
            ) : (
              <div className="flex flex-col items-center gap-0.5">
                <span className="inline-flex items-center gap-1 font-header text-lg font-black text-white">
                  <BeatzIcon size={15} /> {formatMzP(pkg.price_points)}
                </span>
                {savings > 0 && (
                  <span className="text-[8px] font-black uppercase tracking-widest text-emerald-300">
                    Ahorras {formatMzP(savings)} vs. comprar por separado
                  </span>
                )}
                {partial && (
                  <span className="text-[8px] font-black uppercase tracking-widest text-amber-300">
                    Parcial · compra solo lo que falta
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
            {pkg.owned ? (
              <>
                <button
                  type="button"
                  disabled={busy || actionBusy !== null}
                  onClick={() => void run(`equip:${pkg.id}`, () => onEquipAll(pkg), `${pkg.name} equipado en las 4 teclas.`)}
                  className="min-w-0 flex-1 rounded-xl border border-cyan-300/35 bg-cyan-400/15 py-2 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/25 disabled:opacity-40"
                >
                  {actionBusy === `equip:${pkg.id}` ? 'Equipando…' : 'Equipar en las 4 teclas'}
                </button>
                <button type="button" onClick={() => setSelectedId(pkg.id)} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/65 hover:text-white">
                  Detalle
                </button>
              </>
            ) : partial ? (
              <button
                type="button"
                disabled={busy || actionBusy !== null}
                onClick={() => setSelectedId(pkg.id)}
                className="w-full rounded-xl border border-amber-300/35 bg-amber-400/15 py-2 text-[9px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-400/25 disabled:opacity-40"
              >
                Completar artículo faltante
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy || actionBusy !== null}
                  onClick={() => void run(`buy:${pkg.id}`, () => onBuyPackage(pkg), `${pkg.name} comprado: flecha y estela añadidas al inventario.`)}
                  className="min-w-0 flex-1 rounded-xl border border-fuchsia-400/30 bg-gradient-to-r from-cyan-400/15 via-fuchsia-500/15 to-amber-300/10 py-2 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-300/50 disabled:opacity-40"
                >
                  {actionBusy === `buy:${pkg.id}` ? 'Comprando…' : 'Comprar paquete'}
                </button>
                <button type="button" onClick={() => setSelectedId(pkg.id)} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/65 hover:text-white">
                  Detalle
                </button>
              </>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-2 rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.2em] text-cyan-200">
          Paquetes de skins · flecha + estela
          <span className="rounded-full bg-black/35 px-1.5 py-0.5 text-[7px] text-white/60">{visible.length}</span>
        </span>
        <span className="h-px flex-1 bg-gradient-to-r from-white/15 via-white/5 to-transparent" />
      </div>
      <p className="text-[9px] leading-relaxed text-white/40">
        Cada paquete incluye la flecha y su estela individual. Es más barato que comprarlos por separado; si ya posees una parte, el detalle permite comprar solo el artículo que falta.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {visible.map(renderCard)}
      </div>

      {selected && (
        <ShopModalShell onClose={() => setSelectedId(null)} maxWidth="max-w-2xl" ariaLabel={`Detalle de ${selected.name}`} zIndex={340}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">Paquete de skins</p>
              <h3 className="mt-1 font-header text-2xl font-black uppercase italic leading-none text-white">{selected.name}</h3>
            </div>
            <button type="button" onClick={() => setSelectedId(null)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar">✕</button>
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-white/50">{selected.description}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {selected.components.map((component) => {
              const isOwned = Boolean(component.permanent_owned ?? component.owned);
              const role = component.category === 'arrow_skin' ? 'Flecha' : 'Estela';
              return (
                <div key={component.id} className={`rounded-2xl border p-3 ${isOwned ? 'border-emerald-300/30 bg-emerald-400/[0.04]' : 'border-white/10 bg-black/35'}`}>
                  <div className="relative h-36 overflow-hidden rounded-xl border border-white/10 bg-black/40 p-2">
                    <CosmeticVisual item={{ ...component, metadata: component.metadata ?? null }} />
                  </div>
                  <div className="mt-2 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[8px] font-black uppercase tracking-widest text-cyan-300">{role}</p>
                      <p className="truncate font-header text-sm font-black uppercase italic text-white">{component.name}</p>
                      <p className="text-[8px] text-white/40">{component.description}</p>
                    </div>
                    <RarityBadge rarity={component.rarity} />
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-black text-white">
                      <BeatzIcon size={12} /> {formatMzP(componentPrice(component))}
                    </span>
                    {isOwned ? (
                      <span className="rounded-full border border-emerald-300/35 bg-emerald-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-200">
                        Ya lo posees
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy || actionBusy !== null}
                        onClick={() => void run(`missing:${component.id}`, () => onBuyMissing(component), `${component.name} añadido a tu inventario.`)}
                        className="rounded-lg border border-amber-300/35 bg-amber-400/15 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-400/25 disabled:opacity-40"
                      >
                        {actionBusy === `missing:${component.id}` ? 'Comprando…' : 'Comprar este artículo'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 rounded-2xl border border-white/10 bg-black/40 p-3">
            {selected.owned ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[9px] font-bold leading-relaxed text-emerald-200">
                  Paquete completo. Puedes equipar flecha y estela en las 4 teclas o personalizar teclas y paletas en tu inventario.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link href="/profile" className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/70 hover:text-white">
                    Abrir inventario
                  </Link>
                  <button
                    type="button"
                    disabled={busy || actionBusy !== null}
                    onClick={() => void run(`equip:${selected.id}`, () => onEquipAll(selected), `${selected.name} equipado en las 4 teclas.`)}
                    className="rounded-xl border border-cyan-300/45 bg-cyan-400/20 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-cyan-50 transition hover:bg-cyan-400/30 disabled:opacity-40"
                  >
                    {actionBusy === `equip:${selected.id}` ? 'Equipando…' : 'Equipar en las 4 teclas'}
                  </button>
                </div>
              </div>
            ) : selected.owned_arrow || selected.owned_tail ? (
              <p className="text-[9px] font-bold leading-relaxed text-amber-200">
                Paquete parcial: ya posees una parte. Compra arriba únicamente el artículo que te falta; el paquete completo no se vuelve a cobrar.
              </p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="inline-flex items-center gap-1 font-header text-lg font-black text-white">
                    <BeatzIcon size={15} /> {formatMzP(selected.price_points)}
                  </p>
                  <p className="text-[8px] font-black uppercase tracking-widest text-emerald-300">
                    Precio del paquete · más barato que comprar ambos por separado
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy || actionBusy !== null}
                  onClick={() => void run(`buy:${selected.id}`, () => onBuyPackage(selected), `${selected.name} comprado: flecha y estela añadidas al inventario.`)}
                  className="rounded-xl border border-fuchsia-400/35 bg-gradient-to-r from-cyan-400/20 via-fuchsia-500/20 to-amber-300/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-300/60 disabled:opacity-40"
                >
                  {actionBusy === `buy:${selected.id}` ? 'Comprando…' : 'Comprar paquete completo'}
                </button>
              </div>
            )}
          </div>
        </ShopModalShell>
      )}
    </section>
  );
}
