'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon, Modal, isPlayOverlayTarget, useOverlayPortalTarget, useToast } from '@ciszu/ui';
import { CosmeticVisual } from '@/components/cosmetics/CosmeticVisual';
import { ITEMS_GRANTED_EVENT, type GrantedItemPayload } from '@/lib/economy/itemGrantEvents';

/**
 * Escucha las adquisiciones de artículos (compra, pase, evento, staff, racha)
 * y muestra el modal de obtención + toast. La notificación persistente la crea
 * el servidor (API de compra/checkout o RPC correspondiente) en
 * `muzicmania.notifications`; aquí además se avisa a la campana para refrescar.
 */
export default function ItemGrantNotifier() {
  const { toast } = useToast();
  const portalTarget = useOverlayPortalTarget();
  const inPlay = isPlayOverlayTarget(portalTarget);
  const [items, setItems] = useState<GrantedItemPayload[]>([]);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ items?: GrantedItemPayload[] }>).detail;
      const incoming = Array.isArray(detail?.items) ? detail.items : [];
      if (incoming.length === 0) return;
      setItems((current) => {
        const seen = new Set(current.map((item) => `${item.slug ?? item.id ?? item.name}:${item.asset_key ?? ''}`));
        const merged = [...current];
        for (const item of incoming) {
          const key = `${item.slug ?? item.id ?? item.name}:${item.asset_key ?? ''}`;
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(item);
          }
        }
        return merged;
      });
      for (const item of incoming) {
        toast(`¡Obtuviste ${item.name}! Revisa tu inventario.`, 'success');
      }
      try {
        window.dispatchEvent(new Event('muzic:notifications-refresh'));
        window.dispatchEvent(new Event('ciszu:notifications-refresh'));
      } catch { /* sin window */ }
    };
    window.addEventListener(ITEMS_GRANTED_EVENT, handler as EventListener);
    return () => window.removeEventListener(ITEMS_GRANTED_EVENT, handler as EventListener);
  }, [toast]);

  const open = items.length > 0;
  return (
    <Modal
      open={open}
      onOpenChange={(next) => { if (!next) setItems([]); }}
      title={items.length > 1 ? `¡Obtuviste ${items.length} artículos!` : '¡Artículo obtenido!'}
    >
      <div className="space-y-4">
        <p className="text-[11px] leading-relaxed text-white/55">
          Ya está guardado en tu inventario y recibiste una notificación. Puedes equiparlo desde tu perfil o inventario cuando quieras.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {items.map((item, index) => {
            const category = item.category || 'title';
            const metadata = item.metadata ?? {};
            return (
              <div key={`${item.id ?? item.slug ?? item.name}-${index}`} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/35 p-3">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] p-1">
                  <CosmeticVisual
                    item={{
                      id: String(item.id ?? item.slug ?? index),
                      name: item.name,
                      category,
                      asset_key: String(item.asset_key ?? 'default'),
                      metadata,
                    }}
                    compact
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-header text-sm font-black uppercase text-white">{item.name}</p>
                  <p className="mt-0.5 line-clamp-2 text-[9px] font-bold text-white/40">{item.description || 'Artículo desbloqueado.'}</p>
                  <p className="mt-1 text-[7px] font-black uppercase tracking-widest text-emerald-300">En inventario{Number(item.quantity ?? 1) > 1 ? ` · x${item.quantity}` : ''}</p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => setItems([])}
            className="rounded-xl border border-white/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/55 hover:text-white"
          >
            Cerrar
          </button>
          {inPlay ? (
            <button
              type="button"
              onClick={() => {
                setItems([]);
                window.dispatchEvent(new Event('muzic-open-inventory'));
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-yellow-300/35 bg-yellow-300/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-yellow-100 hover:bg-yellow-300/25"
            >
              <Icon name="box-archive" size={12} /> Ir al inventario
            </button>
          ) : (
            <Link
              href="/inventory"
              onClick={() => setItems([])}
              className="inline-flex items-center gap-1.5 rounded-xl border border-yellow-300/35 bg-yellow-300/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-yellow-100 hover:bg-yellow-300/25"
            >
              <Icon name="box-archive" size={12} /> Ir al inventario
            </Link>
          )}
        </div>
      </div>
    </Modal>
  );
}
