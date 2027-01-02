'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useToast, useDebugMode } from '@ciszu/ui';
import type { ShopItem, SkinPackage } from '@/lib/economy/types';
import { CosmeticVisual } from '@/components/cosmetics/CosmeticVisual';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { formatMzP } from '@/lib/economy/format';
import { CartIcon, CreatorLine, InteractionButtons, PriceDisplay, RarityBadge, type InteractionKind } from './ShopBits';
import { DiscountIcon, PlayIcon, ShopItemActionsMenu, ShopModalShell } from './ShopUi';
import { packageAsShopItem, packageIsVisibleForSeason } from '@/lib/skinPackages';

function componentPrice(item: ShopItem): number {
  return Number(item.effective_price_points ?? item.price_points ?? 0);
}

function packagePricing(pkg: SkinPackage) {
  const effective = Number(pkg.effective_price_points ?? pkg.price_points ?? 0);
  const computedList = pkg.components.reduce((sum, component) => sum + Number(component.price_points ?? 0), 0);
  const storedList = pkg.list_price_points ?? (pkg.savings_points != null ? effective + Number(pkg.savings_points) : computedList);
  const list = Math.max(effective, Number(storedList ?? effective));
  const savings = Math.max(0, list - effective);
  const storedPercent = Number(pkg.discount_percent ?? 0);
  const percent = list > effective && list > 0
    ? Math.max(1, storedPercent > 0 ? storedPercent : Math.round((savings / list) * 100))
    : 0;
  return { effective, list, savings, percent };
}

function PackagePreviewModal({
  pkg,
  onClose,
  onPreviewItem,
}: {
  pkg: SkinPackage;
  onClose: () => void;
  onPreviewItem?: (item: ShopItem) => void;
}) {
  const pricing = packagePricing(pkg);
  const ordered = [
    pkg.components.find((component) => component.category === 'arrow_skin'),
    pkg.components.find((component) => component.category === 'tail_skin'),
  ].filter((component): component is ShopItem => Boolean(component));
  const components = ordered.length > 0 ? ordered : pkg.components;

  return (
    <ShopModalShell onClose={onClose} maxWidth="max-w-4xl" ariaLabel={`Vista previa de ${pkg.name}`} zIndex={360}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">
            <PlayIcon size={11} /> Vista previa del paquete
          </p>
          <h3 className="mt-1 font-header text-2xl font-black uppercase italic leading-none text-white">{pkg.name}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <RarityBadge rarity={pkg.rarity} size="md" />
            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/35 bg-cyan-400/10 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-cyan-200">
              Paquete · flecha + estela
            </span>
            {pkg.seasonal && (
              <span className="rounded-full border border-amber-300/35 bg-amber-400/10 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-amber-200">
                Temporada
              </span>
            )}
          </div>
        </div>
        <button type="button" onClick={onClose} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar">✕</button>
      </div>

      <p className="mt-3 text-[10px] leading-relaxed text-white/50">{pkg.description}</p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {components.map((component) => {
          const role = component.category === 'arrow_skin' ? 'Flecha' : 'Estela';
          return (
            <div key={component.id} className="overflow-hidden rounded-2xl border border-white/10 bg-black/40">
              <div className="relative h-56 overflow-hidden border-b border-white/5 bg-gradient-to-br from-cyan-400/10 via-transparent to-fuchsia-500/10 p-3">
                <CosmeticVisual item={{ ...component, metadata: component.metadata ?? null }} />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-cyan-300/35 bg-black/75 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200 backdrop-blur-md">
                  {role}
                </span>
                <span className="absolute right-3 top-3">
                  <RarityBadge rarity={component.rarity} />
                </span>
              </div>
              <div className="p-3">
                <p className="truncate font-header text-sm font-black uppercase italic text-white">{component.name}</p>
                <p className="mt-1 line-clamp-2 text-[9px] leading-relaxed text-white/45">{component.description}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <PriceDisplay item={component} size="sm" showDiscountReason={false} />
                  {onPreviewItem && (
                    <button
                      type="button"
                      onClick={() => onPreviewItem(component)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300/35 bg-cyan-400/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20"
                    >
                      <PlayIcon size={11} /> Probar {role.toLowerCase()}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/40 p-3">
        <div>
          <PriceDisplay item={packageAsShopItem(pkg)} size="md" showDiscountReason={false} />
          {pricing.savings > 0 && (
            <p className="mt-1 text-[8px] font-black uppercase tracking-widest text-emerald-300">
              Ahorras {formatMzP(pricing.savings)} ({pricing.percent}%) vs. comprar flecha y estela por separado
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-white/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:text-white"
        >
          Cerrar vista previa
        </button>
      </div>
    </ShopModalShell>
  );
}

export default function SkinPackagesStore({
  packages,
  seasonMonth,
  mode,
  query = '',
  busy,
  initialSlug,
  autoCartPay = true,
  interactionBusy = false,
  onBuyPackage,
  onBuyMissing,
  onEquipAll,
  onAddPackageToCart,
  onAddItemToCart,
  onTogglePackageInteraction,
  onToggleItemInteraction,
  onPreviewItem,
}: {
  packages: SkinPackage[];
  seasonMonth: number;
  mode: 'cosmetics' | 'seasonal';
  query?: string;
  busy: boolean;
  initialSlug?: string | null;
  autoCartPay?: boolean;
  interactionBusy?: boolean;
  onBuyPackage: (pkg: SkinPackage) => Promise<void>;
  onBuyMissing: (item: ShopItem) => Promise<void>;
  onEquipAll: (pkg: SkinPackage) => Promise<void>;
  onAddPackageToCart?: (pkg: SkinPackage, openCart?: boolean) => void;
  onAddItemToCart?: (item: ShopItem, openCart?: boolean) => void;
  onTogglePackageInteraction?: (pkg: SkinPackage, kind: InteractionKind) => void | Promise<void>;
  onToggleItemInteraction?: (item: ShopItem, kind: InteractionKind) => void | Promise<void>;
  onPreviewItem?: (item: ShopItem) => void;
}) {
  const { toast } = useToast();
  const debug = useDebugMode();
  const showIds = debug.features.showIds;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewPkgId, setPreviewPkgId] = useState<string | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [infoComponentId, setInfoComponentId] = useState<string | null>(null);
  const handledSlugRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!initialSlug) {
      handledSlugRef.current = null;
      return;
    }
    if (handledSlugRef.current === initialSlug) return;
    const match = packages.find((pkg) => pkg.slug === initialSlug);
    if (match) {
      handledSlugRef.current = initialSlug;
      setSelectedId(match.id);
    }
  }, [initialSlug, packages]);

  React.useEffect(() => {
    setShowInfo(false);
    setInfoComponentId(null);
  }, [selectedId]);

  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const actionLockRef = React.useRef(false);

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
  const previewPkg = previewPkgId ? packages.find((pkg) => pkg.id === previewPkgId) ?? null : null;

  const run = async (key: string, task: () => Promise<void>, success: string) => {
    if (actionBusy || actionLockRef.current) return;
    actionLockRef.current = true;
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
      actionLockRef.current = false;
      setActionBusy(null);
    }
  };

  if (visible.length === 0) return null;

  const renderCard = (pkg: SkinPackage) => {
    const arrow = pkg.components.find((component) => component.category === 'arrow_skin');
    const tail = pkg.components.find((component) => component.category === 'tail_skin');
    const pricing = packagePricing(pkg);
    const packageItem = packageAsShopItem(pkg);
    const partial = Boolean(pkg.owned_arrow || pkg.owned_tail) && !pkg.owned;
    const equipBusy = actionBusy === `equip:${pkg.id}`;
    const buyBusy = actionBusy === `buy:${pkg.id}`;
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
          {pricing.percent > 0 && !pkg.owned && (
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full border border-rose-300/45 bg-black/80 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-rose-100 backdrop-blur-md">
              <DiscountIcon size={9} /> -{pricing.percent}%
            </span>
          )}
        </button>
        <div className="flex flex-1 flex-col p-3">
          <button type="button" onClick={() => setSelectedId(pkg.id)} className="text-center">
            <h3 className="font-header text-base font-black leading-tight text-white transition hover:text-cyan-200">{pkg.name}</h3>
          </button>
          {showIds && <p className="mt-0.5 break-all text-center font-mono text-[7px] text-neon-cyan/60" title="ID del paquete">ID: {pkg.id}</p>}
          <p className="mt-1 line-clamp-2 text-center text-[9px] leading-relaxed text-white/45">{pkg.description}</p>
          <CreatorLine item={packageItem} compact centered />
          <div className="mt-2 text-center">
            {pkg.owned ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/35 bg-emerald-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-200">
                Paquete completo en tu inventario
              </span>
            ) : (
              <div className="flex flex-col items-center gap-0.5">
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {pricing.savings > 0 && (
                    <span className="inline-flex items-center gap-1 text-[9px] font-bold text-white/35 line-through decoration-rose-400/90 decoration-2">
                      <DiscountIcon size={10} /> {formatMzP(pricing.list)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 font-header text-lg font-black text-white">
                    <BeatzIcon size={15} /> {formatMzP(pricing.effective)}
                  </span>
                  {pricing.percent > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-rose-300/45 bg-rose-400/20 px-1.5 py-0.5 text-[7px] font-black uppercase tracking-widest text-rose-100">
                      <DiscountIcon size={9} /> -{pricing.percent}%
                    </span>
                  )}
                </div>
                {pricing.savings > 0 && (
                  <span className="text-[8px] font-black uppercase tracking-widest text-emerald-300">
                    Ahorras {formatMzP(pricing.savings)} vs. comprar por separado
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
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
            <InteractionButtons
              item={packageItem}
              onToggle={(_target, kind) => { void onTogglePackageInteraction?.(pkg, kind); }}
              disabled={busy || interactionBusy}
              compact
              centered
            />
            <ShopItemActionsMenu item={packageItem} onInfo={() => setSelectedId(pkg.id)} />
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
                  {equipBusy ? 'Equipando…' : 'Equipar en las 4 teclas'}
                </button>
                <button type="button" onClick={() => setSelectedId(pkg.id)} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/65 hover:text-white">
                  Detalle
                </button>
              </>
            ) : partial ? (
              <>
                <button
                  type="button"
                  disabled={busy || actionBusy !== null}
                  onClick={() => setSelectedId(pkg.id)}
                  className="min-w-0 flex-1 rounded-xl border border-amber-300/35 bg-amber-400/15 py-2 text-[9px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-400/25 disabled:opacity-40"
                >
                  Completar artículo faltante
                </button>
                <button type="button" onClick={() => setSelectedId(pkg.id)} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/65 hover:text-white">
                  Detalle
                </button>
              </>
            ) : (
              <>
                {autoCartPay ? (
                  <>
                    <button
                      type="button"
                      disabled={busy || actionBusy !== null}
                      onClick={() => void run(`buy:${pkg.id}`, () => onBuyPackage(pkg), `${pkg.name} comprado: flecha y estela añadidas al inventario.`)}
                      className="min-w-0 flex-1 rounded-xl border border-fuchsia-400/30 bg-gradient-to-r from-cyan-400/15 via-fuchsia-500/15 to-amber-300/10 py-2 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-300/50 disabled:opacity-40"
                    >
                      {buyBusy ? 'Comprando…' : 'Comprar paquete'}
                    </button>
                    <button
                      type="button"
                      disabled={busy || actionBusy !== null}
                      onClick={() => onAddPackageToCart?.(pkg, false)}
                      className="grid w-9 place-items-center rounded-xl border border-cyan-300/25 bg-cyan-400/10 text-cyan-200 transition hover:border-cyan-300/50 hover:bg-cyan-400/20 disabled:opacity-40"
                      title="Añadir al carrito"
                      aria-label={`Añadir ${pkg.name} al carrito`}
                    >
                      <CartIcon size={14} />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busy || actionBusy !== null}
                    onClick={() => onAddPackageToCart?.(pkg, true)}
                    className="inline-flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border border-fuchsia-400/30 bg-gradient-to-r from-cyan-400/15 via-fuchsia-500/15 to-amber-300/10 py-2 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-300/50 disabled:opacity-40"
                  >
                    <CartIcon size={13} /> Añadir al carrito
                  </button>
                )}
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

  const renderDetail = (pkg: SkinPackage) => {
    const packageItem = packageAsShopItem(pkg);
    const pricing = packagePricing(pkg);
    const partial = Boolean(pkg.owned_arrow || pkg.owned_tail) && !pkg.owned;
    const buyBusy = actionBusy === `buy:${pkg.id}`;
    const equipBusy = actionBusy === `equip:${pkg.id}`;
    const modalBusy = busy || actionBusy !== null;
    const safeDetailClose = () => { if (!modalBusy) setSelectedId(null); };
    const previewButton = (className = '') => (
      <button
        type="button"
        disabled={modalBusy}
        onClick={() => setPreviewPkgId(pkg.id)}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:border-cyan-200/60 hover:bg-cyan-400/20 disabled:opacity-40 ${className}`}
      >
        <PlayIcon size={12} /> Vista previa
      </button>
    );
    return (
      <ShopModalShell onClose={safeDetailClose} maxWidth="max-w-3xl" ariaLabel={`Detalle de ${pkg.name}`} zIndex={340} busy={modalBusy}>
        <div aria-busy={modalBusy || undefined}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">Paquete de skins · flecha + estela</p>
            <h3 className="mt-1 font-header text-2xl font-black uppercase italic leading-none text-white">{pkg.name}</h3>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <RarityBadge rarity={pkg.rarity} size="md" />
              {pkg.seasonal && (
                <span className="rounded-full border border-amber-300/35 bg-amber-400/10 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-amber-200">
                  Temporada
                </span>
              )}
              {pkg.owned && (
                <span className="rounded-full border border-emerald-300/40 bg-emerald-400/10 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-200">
                  En inventario
                </span>
              )}
            </div>
          </div>
          <button type="button" onClick={safeDetailClose} disabled={modalBusy} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white disabled:opacity-30" aria-label="Cerrar">✕</button>
        </div>
        {modalBusy && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-cyan-300/30 bg-cyan-400/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-cyan-100" role="status" aria-live="polite">
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-cyan-200/30 border-t-cyan-100" /> Procesando…
          </div>
        )}

        <p className="mt-3 text-[10px] leading-relaxed text-white/50">{pkg.description}</p>
        <CreatorLine item={packageItem} />

        <div className="mt-3 rounded-2xl border border-white/10 bg-black/40 p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PriceDisplay item={packageItem} size="lg" showDiscountReason={false} />
            {pricing.savings > 0 ? (
              <div className="text-right">
                <p className="inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest text-emerald-300">
                  <DiscountIcon size={10} /> Rebaja del paquete · {pricing.percent}%
                </p>
                <p className="mt-0.5 text-[8px] font-bold uppercase tracking-widest text-white/40">
                  Ahorras {formatMzP(pricing.savings)} vs. comprar flecha y estela por separado
                </p>
              </div>
            ) : (
              <p className="text-[8px] font-bold uppercase tracking-widest text-white/35">Incluye flecha + estela</p>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 border-t border-white/5 pt-3">
            <InteractionButtons
              item={packageItem}
              onToggle={(_target, kind) => { void onTogglePackageInteraction?.(pkg, kind); }}
              disabled={busy || interactionBusy}
              centered
            />
            <ShopItemActionsMenu item={packageItem} onInfo={() => setShowInfo((value) => !value)} />
          </div>
          {showInfo && (
            <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.02] p-2.5 text-[9px] leading-relaxed text-white/45">
              <p className="font-black uppercase tracking-[0.25em] text-white/35">Información ampliada</p>
              <dl className="mt-2 grid gap-1 sm:grid-cols-2">
                <div><dt className="inline text-white/30">ID: </dt><dd className="inline font-mono text-white/60">{pkg.id}</dd></div>
                <div><dt className="inline text-white/30">Slug: </dt><dd className="inline font-mono text-white/60">{pkg.slug}</dd></div>
                <div><dt className="inline text-white/30">Rareza: </dt><dd className="inline text-white/60">{pkg.rarity}</dd></div>
                <div><dt className="inline text-white/30">Componentes: </dt><dd className="inline text-white/60">{pkg.components.length}</dd></div>
                <div><dt className="inline text-white/30">Precio original: </dt><dd className="inline text-white/60">{formatMzP(pricing.list)}</dd></div>
                <div><dt className="inline text-white/30">Precio efectivo: </dt><dd className="inline text-white/60">{formatMzP(pricing.effective)}</dd></div>
              </dl>
            </div>
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {pkg.components.map((component) => {
            const isOwned = Boolean(component.permanent_owned ?? component.owned);
            const role = component.category === 'arrow_skin' ? 'Flecha' : 'Estela';
            const missingBusy = actionBusy === `missing:${component.id}`;
            const componentInfoOpen = infoComponentId === component.id;
            return (
              <div key={component.id} className={`rounded-2xl border p-3 ${isOwned ? 'border-emerald-300/30 bg-emerald-400/[0.04]' : 'border-white/10 bg-black/35'}`}>
                <div className="relative h-40 overflow-hidden rounded-xl border border-white/10 bg-black/40 p-2">
                  <CosmeticVisual item={{ ...component, metadata: component.metadata ?? null }} />
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border border-cyan-300/35 bg-black/75 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200 backdrop-blur-md">
                    {role}
                  </span>
                  <span className="absolute right-2 top-2">
                    <RarityBadge rarity={component.rarity} />
                  </span>
                </div>
                <div className="mt-2">
                  <p className="font-header text-sm font-black uppercase italic text-white">{component.name}</p>
                  <p className="mt-0.5 line-clamp-2 text-[8px] leading-relaxed text-white/40">{component.description}</p>
                </div>
                <CreatorLine item={component} compact />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <PriceDisplay item={component} size="sm" showDiscountReason={false} />
                  {isOwned ? (
                    <span className="rounded-full border border-emerald-300/35 bg-emerald-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-200">
                      Ya lo posees
                    </span>
                  ) : autoCartPay ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy || actionBusy !== null}
                        onClick={() => void run(`missing:${component.id}`, () => onBuyMissing(component), `${component.name} añadido a tu inventario.`)}
                        className="rounded-lg border border-amber-300/35 bg-amber-400/15 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-400/25 disabled:opacity-40"
                      >
                        {missingBusy ? 'Comprando…' : 'Comprar este artículo'}
                      </button>
                      <button
                        type="button"
                        disabled={busy || actionBusy !== null}
                        onClick={() => { onAddItemToCart?.(component, true); setSelectedId(null); }}
                        className="grid h-8 w-8 place-items-center rounded-lg border border-cyan-300/25 bg-cyan-400/10 text-cyan-200 transition hover:border-cyan-300/50 hover:bg-cyan-400/20 disabled:opacity-40"
                        title="Añadir al carrito"
                        aria-label={`Añadir ${component.name} al carrito`}
                      >
                        <CartIcon size={12} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || actionBusy !== null}
                      onClick={() => { onAddItemToCart?.(component, true); setSelectedId(null); }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300/35 bg-cyan-400/15 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/25 disabled:opacity-40"
                    >
                      <CartIcon size={12} /> Añadir al carrito
                    </button>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-white/5 pt-2">
                  <InteractionButtons
                    item={component}
                    onToggle={(target, kind) => { void onToggleItemInteraction?.(target, kind); }}
                    disabled={busy || interactionBusy}
                    compact
                  />
                  <ShopItemActionsMenu
                    item={component}
                    onInfo={() => setInfoComponentId((current) => (current === component.id ? null : component.id))}
                  />
                  {onPreviewItem && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onPreviewItem(component)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300/25 bg-cyan-400/[0.06] px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-cyan-100/85 transition hover:border-cyan-300/45 hover:bg-cyan-400/10 disabled:opacity-40"
                    >
                      <PlayIcon size={11} /> Vista previa
                    </button>
                  )}
                </div>
                {componentInfoOpen && (
                  <div className="mt-2 rounded-xl border border-white/10 bg-white/[0.02] p-2 text-[8px] leading-relaxed text-white/40">
                    <p><span className="text-white/30">ID:</span> <span className="font-mono text-white/55">{component.id}</span></p>
                    <p><span className="text-white/30">Slug:</span> <span className="font-mono text-white/55">{component.slug}</span></p>
                    <p><span className="text-white/30">Precio individual:</span> {formatMzP(componentPrice(component))}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-4 rounded-2xl border border-white/10 bg-black/40 p-3">
          {pkg.owned ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[9px] font-bold leading-relaxed text-emerald-200">
                Paquete completo. Puedes equipar flecha y estela en las 4 teclas o personalizar teclas y paletas en tu inventario.
              </p>
              <div className="flex flex-wrap gap-2">
                {previewButton()}
                <Link href="/profile" className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/70 hover:text-white">
                  Abrir inventario
                </Link>
                <button
                  type="button"
                  disabled={busy || actionBusy !== null}
                  onClick={() => void run(`equip:${pkg.id}`, () => onEquipAll(pkg), `${pkg.name} equipado en las 4 teclas.`)}
                  className="rounded-xl border border-cyan-300/45 bg-cyan-400/20 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-cyan-50 transition hover:bg-cyan-400/30 disabled:opacity-40"
                >
                  {equipBusy ? 'Equipando…' : 'Equipar en las 4 teclas'}
                </button>
              </div>
            </div>
          ) : partial ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[9px] font-bold leading-relaxed text-amber-200">
                Paquete parcial: ya posees una parte. Compra arriba únicamente el artículo que te falta; el paquete completo no se vuelve a cobrar.
              </p>
              {previewButton()}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <PriceDisplay item={packageItem} size="md" showDiscountReason={false} />
                <p className="mt-1 text-[8px] font-black uppercase tracking-widest text-emerald-300">
                  {pricing.savings > 0
                    ? `Ahorras ${formatMzP(pricing.savings)} vs. comprar ambos por separado`
                    : 'Precio del paquete · incluye flecha y estela'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {previewButton()}
                {autoCartPay ? (
                  <>
                    <button
                      type="button"
                      disabled={busy || actionBusy !== null}
                      onClick={() => void run(`buy:${pkg.id}`, () => onBuyPackage(pkg), `${pkg.name} comprado: flecha y estela añadidas al inventario.`)}
                      className="rounded-xl border border-fuchsia-400/35 bg-gradient-to-r from-cyan-400/20 via-fuchsia-500/20 to-amber-300/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-300/60 disabled:opacity-40"
                    >
                      {buyBusy ? 'Comprando…' : 'Comprar paquete completo'}
                    </button>
                    <button
                      type="button"
                      disabled={busy || actionBusy !== null}
                      onClick={() => { onAddPackageToCart?.(pkg, true); setSelectedId(null); }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20 disabled:opacity-40"
                    >
                      <CartIcon size={13} /> Carrito
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={busy || actionBusy !== null}
                    onClick={() => { onAddPackageToCart?.(pkg, true); setSelectedId(null); }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-400/35 bg-gradient-to-r from-cyan-400/20 via-fuchsia-500/20 to-amber-300/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-300/60 disabled:opacity-40"
                  >
                    <CartIcon size={13} /> Añadir al carrito
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
        </div>
      </ShopModalShell>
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

      {selected && renderDetail(selected)}
      {previewPkg && (
        <PackagePreviewModal
          pkg={previewPkg}
          onClose={() => setPreviewPkgId(null)}
          onPreviewItem={onPreviewItem
            ? (item) => {
                setPreviewPkgId(null);
                onPreviewItem(item);
              }
            : undefined}
        />
      )}
    </section>
  );
}
