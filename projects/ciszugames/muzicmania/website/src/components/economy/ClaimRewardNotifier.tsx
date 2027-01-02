'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon, isPlayOverlayTarget, useOverlayPortalTarget, useToast } from '@ciszu/ui';
import { BeatzIcon, IvoryExpIcon } from '@/components/icons/MuzicBrandIcons';
import { CosmeticVisual } from '@/components/cosmetics/CosmeticVisual';
import { SeasonCurrencyGlyph } from '@/components/season/SeasonUi';
import { InventoryItemInfoModal } from '@/components/shop/ShopModals';
import type { ShopItem } from '@/lib/economy/types';
import {
  CLAIM_REWARDS_EVENT,
  type ClaimRewardEventDetail,
} from '@/lib/economy/claimRewards';
import { navigateInternal } from '@/lib/embedNav';

function ListGlyph({ size = 11 }: { size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></svg>;
}
function ArchiveGlyph({ size = 13 }: { size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16v13H4z" /><path d="M8 7V4h8v3" /><path d="M9 12h6" /></svg>;
}
function StoreGlyph({ size = 9 }: { size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9.5 4.6 4h14.8L21 9.5" /><path d="M4 9.5V20h16V9.5" /><path d="M9.5 20v-5.5h5V20" /></svg>;
}

function mergeDetails(current: ClaimRewardEventDetail | null, incoming: ClaimRewardEventDetail): ClaimRewardEventDetail {
  if (!current) return incoming;
  const seen = new Set(current.items.map((item) => `${item.slug ?? item.id ?? item.name}:${item.asset_key ?? ''}`));
  const items = [...current.items];
  for (const item of incoming.items) {
    const key = `${item.slug ?? item.id ?? item.name}:${item.asset_key ?? ''}`;
    if (!seen.has(key)) {
      seen.add(key);
      items.push(item);
    }
  }
  return {
    ...incoming,
    mode: current.mode === 'all' || incoming.mode === 'all' ? 'all' : 'single',
    claims: [...current.claims, ...incoming.claims],
    items,
    totals: {
      beatz: Number(current.totals?.beatz ?? 0) + Number(incoming.totals?.beatz ?? 0),
      xp: Number(current.totals?.xp ?? 0) + Number(incoming.totals?.xp ?? 0),
      coins: Number(current.totals?.coins ?? 0) + Number(incoming.totals?.coins ?? 0),
    },
    coins: incoming.coins ?? current.coins,
  };
}

function payloadToShopItem(item: NonNullable<ClaimRewardEventDetail['items']>[number], index: number): ShopItem {
  return {
    id: String(item.id ?? item.slug ?? `reward-${index}`),
    slug: String(item.slug ?? item.id ?? `reward-${index}`),
    name: item.name,
    description: item.description || 'Artículo desbloqueado en tu cuenta.',
    category: item.category || 'title',
    rarity: item.rarity || 'common',
    price_points: 0,
    asset_key: String(item.asset_key ?? 'default'),
    metadata: item.metadata ?? null,
    owned: true,
    permanent_owned: true,
  } as ShopItem;
}

/**
 * Modal + toast únicos para recompensas de misiones, diaria y pase.
 * Se portaliza al árbol visible del juego (fullscreen/iframe/play root) para
 * que nunca quede fuera de pantalla en modo gameplay.
 */
export default function ClaimRewardNotifier() {
  const { toast } = useToast();
  const portalTarget = useOverlayPortalTarget();
  const [detail, setDetail] = useState<ClaimRewardEventDetail | null>(null);
  const [detailItem, setDetailItem] = useState<ShopItem | null>(null);
  const inPlay = isPlayOverlayTarget(portalTarget);
  const portal = portalTarget ?? (typeof document !== 'undefined' ? document.body : null);

  useEffect(() => {
    const handler = (event: Event) => {
      const incoming = (event as CustomEvent<ClaimRewardEventDetail>).detail;
      if (!incoming || !Array.isArray(incoming.claims) || incoming.claims.length === 0) return;
      if (incoming.toast) toast(incoming.toast, 'success');
      setDetail((current) => mergeDetails(current, incoming));
      try {
        window.dispatchEvent(new Event('muzic:notifications-refresh'));
        window.dispatchEvent(new Event('ciszu:notifications-refresh'));
      } catch { /* sin window */ }
    };
    window.addEventListener(CLAIM_REWARDS_EVENT, handler as EventListener);
    return () => window.removeEventListener(CLAIM_REWARDS_EVENT, handler as EventListener);
  }, [toast]);

  const close = useCallback(() => {
    setDetailItem(null);
    setDetail(null);
  }, []);

  useEffect(() => {
    if (!detail) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || detailItem) return;
      close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detail, detailItem, close]);

  const totals = useMemo(() => {
    if (!detail) return { beatz: 0, xp: 0, coins: 0 };
    const computed = detail.claims.reduce(
      (acc, claim) => ({
        beatz: acc.beatz + Number(claim.beatz ?? 0),
        xp: acc.xp + Number(claim.xp ?? 0),
        coins: acc.coins + Number(claim.coins ?? 0),
      }),
      { beatz: 0, xp: 0, coins: 0 },
    );
    return {
      beatz: Number(detail.totals?.beatz ?? computed.beatz),
      xp: Number(detail.totals?.xp ?? computed.xp),
      coins: Number(detail.totals?.coins ?? computed.coins),
    };
  }, [detail]);

  if (!detail || !portal) return null;
  const isBatch = detail.mode === 'all' || detail.claims.length > 1;
  const coinsInfo = detail.coins ?? { name: 'monedas de temporada', color: '#facc15' };
  const goInventory = () => {
    close();
    if (inPlay) window.dispatchEvent(new Event('muzic-open-inventory'));
    else navigateInternal('/inventory');
  };
  const openShop = (item: ShopItem) => {
    close();
    if (inPlay) window.dispatchEvent(new Event('muzic-open-shop'));
    else navigateInternal(`/shop?item=${encodeURIComponent(item.slug)}`);
  };

  const modal = (
    <div
      className="fixed inset-0 z-[940] flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={detail.title}
      onClick={close}
    >
      <div
        className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border border-cyan-300/20 bg-gradient-to-br from-[#0b1020] via-[#07070d] to-[#170b1f] text-white shadow-[0_35px_120px_-30px_rgba(34,211,238,0.55)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="pointer-events-none absolute inset-0 opacity-50" style={{ background: 'radial-gradient(circle at 10% 0%, rgba(34,211,238,.22), transparent 45%), radial-gradient(circle at 95% 100%, rgba(255,51,204,.2), transparent 50%)' }} />
        <div className="relative flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-yellow-300/40 bg-yellow-300/15 text-yellow-200 shadow-[0_0_25px_-8px_rgba(253,224,71,0.8)]">
              <Icon name="gift" size={20} />
            </span>
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">{isBatch ? 'Recompensas reclamadas' : 'Recompensa reclamada'}</p>
              <h3 className="font-header text-xl font-black uppercase italic tracking-tight sm:text-2xl">{detail.title}</h3>
              {detail.subtitle ? <p className="mt-0.5 text-[9px] font-bold text-white/45">{detail.subtitle}</p> : null}
            </div>
          </div>
          <button type="button" onClick={close} aria-label="Cerrar recompensas" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 transition hover:bg-white/15 hover:text-white">
            <Icon name="close" size={15} />
          </button>
        </div>

        <div className="relative overflow-y-auto p-5 custom-scrollbar sm:p-6">
          <div className="grid gap-2 sm:grid-cols-3">
            {totals.beatz > 0 && (
              <div className="flex items-center gap-2 rounded-2xl border border-fuchsia-300/30 bg-fuchsia-400/10 px-3 py-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/15"><BeatzIcon size={16} /></span>
                <div><p className="text-[7px] font-black uppercase tracking-widest text-fuchsia-200/60">Beatz</p><p className="font-header text-lg font-black leading-none text-fuchsia-100">+{totals.beatz.toLocaleString('es-VE')}</p></div>
              </div>
            )}
            {totals.xp > 0 && (
              <div className="flex items-center gap-2 rounded-2xl border border-cyan-300/30 bg-cyan-400/10 px-3 py-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-xl border border-cyan-300/35 bg-cyan-400/15"><IvoryExpIcon size={16} /></span>
                <div><p className="text-[7px] font-black uppercase tracking-widest text-cyan-200/60">EXP</p><p className="font-header text-lg font-black leading-none text-cyan-100">+{totals.xp.toLocaleString('es-VE')}</p></div>
              </div>
            )}
            {totals.coins > 0 && (
              <div className="flex items-center gap-2 rounded-2xl border px-3 py-2.5" style={{ borderColor: `${coinsInfo.color || '#facc15'}55`, backgroundColor: `${coinsInfo.color || '#facc15'}14` }}>
                <span className="grid h-8 w-8 place-items-center rounded-xl border" style={{ borderColor: `${coinsInfo.color || '#facc15'}55`, backgroundColor: `${coinsInfo.color || '#facc15'}20`, color: coinsInfo.color || '#facc15' }}>
                  <SeasonCurrencyGlyph icon={coinsInfo.icon || 'coin'} size={16} />
                </span>
                <div><p className="text-[7px] font-black uppercase tracking-widest text-white/45">{coinsInfo.name}</p><p className="font-header text-lg font-black leading-none" style={{ color: coinsInfo.color || '#fde68a' }}>+{totals.coins.toLocaleString('es-VE')}</p></div>
              </div>
            )}
          </div>

          {isBatch && (
            <div className="mt-4 space-y-1.5 rounded-2xl border border-white/10 bg-black/30 p-3">
              <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/40"><ListGlyph size={11} /> Detalle de lo reclamado</p>
              <div className="max-h-40 space-y-1 overflow-y-auto custom-scrollbar pr-1">
                {detail.claims.map((claim, index) => (
                  <div key={`${claim.label}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.025] px-2.5 py-1.5">
                    <span className="text-[9px] font-black uppercase tracking-wider text-white/75">{claim.label}</span>
                    <span className="flex flex-wrap items-center gap-1.5 text-[8px] font-black uppercase tracking-wider text-white/45">
                      {Number(claim.beatz ?? 0) > 0 && <span className="inline-flex items-center gap-1 text-fuchsia-200"><BeatzIcon size={10} /> +{Number(claim.beatz).toLocaleString('es-VE')}</span>}
                      {Number(claim.xp ?? 0) > 0 && <span className="inline-flex items-center gap-1 text-cyan-200"><IvoryExpIcon size={10} /> +{Number(claim.xp).toLocaleString('es-VE')}</span>}
                      {Number(claim.coins ?? 0) > 0 && <span style={{ color: coinsInfo.color || '#fde68a' }}>+{Number(claim.coins).toLocaleString('es-VE')} {coinsInfo.name}</span>}
                      {claim.tag && <span className="rounded-full border border-cyan-300/35 bg-cyan-400/10 px-1.5 py-0.5 text-cyan-100">Etiqueta {claim.tag}</span>}
                      {claim.duplicate && <span className="text-amber-200">Duplicado convertido</span>}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {detail.items.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/40"><ArchiveGlyph size={11} /> Artículos obtenidos ({detail.items.length})</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {detail.items.map((item, index) => {
                  const shopItem = payloadToShopItem(item, index);
                  return (
                    <div key={`${shopItem.slug}-${index}`} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/35 p-2.5">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] p-1">
                        <CosmeticVisual item={{ ...shopItem, metadata: shopItem.metadata ?? null }} compact />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-header text-xs font-black uppercase text-white">{item.name}</p>
                        <p className="mt-0.5 line-clamp-2 text-[8px] font-bold leading-relaxed text-white/40">{item.description || 'Artículo guardado en tu inventario.'}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <button type="button" onClick={() => setDetailItem(shopItem)} className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/35 bg-cyan-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-100 hover:bg-cyan-400/20">
                            <Icon name="eye" size={9} /> Detalles
                          </button>
                          {item.slug ? (
                            <button type="button" onClick={() => openShop(shopItem)} className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-300/35 bg-fuchsia-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-fuchsia-100 hover:bg-fuchsia-400/20">
                              <StoreGlyph size={9} /> Tienda
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {detail.items.length === 0 && !isBatch && detail.claims[0]?.detail && (
            <p className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-3 text-[10px] font-bold leading-relaxed text-white/55">{detail.claims[0].detail}</p>
          )}
        </div>

        <div className="relative flex flex-wrap items-center justify-end gap-2 border-t border-white/10 px-5 py-4 sm:px-6">
          <button type="button" onClick={close} className="rounded-xl border border-white/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:border-white/35 hover:text-white">
            Cerrar
          </button>
          {detail.items.length > 0 && (
            <button type="button" onClick={goInventory} className="inline-flex items-center gap-1.5 rounded-xl border border-yellow-300/40 bg-yellow-300/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-yellow-100 transition hover:bg-yellow-300/25">
              <ArchiveGlyph size={13} /> Ir al inventario
            </button>
          )}
        </div>
      </div>
    </div>
  );

  const content = (
    <>
      {createPortal(modal, portal)}
      {detailItem && (
        <InventoryItemInfoModal
          item={detailItem}
          zIndex={960}
          onClose={() => setDetailItem(null)}
          onOpenInShop={(item) => openShop(item)}
        />
      )}
    </>
  );
  return content;
}