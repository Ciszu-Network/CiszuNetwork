'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useToast, PromoRedeemCard } from '@ciszu/ui';
import { equipItem } from '@/lib/economy/client';

interface InventoryItem {
  item_id: string;
  equipped_slot: string | null;
  acquired_via: string;
  acquired_at: string;
  item: {
    id: string;
    slug: string;
    name: string;
    description: string;
    category: string;
    rarity: string;
    price_points: number;
    asset_key: string;
  };
}

const CATEGORY_LABEL: Record<string, string> = {
  arrow_skin: 'Arrow skin',
  particle_skin: 'Particula',
  profile_banner: 'Banner',
  title: 'Titulo',
  bundle: 'Bundle',
};

const RARITY_STYLE: Record<string, string> = {
  common: 'border-white/10 text-white/50',
  rare: 'border-neon-blue/30 text-neon-blue',
  epic: 'border-neon-purple/30 text-neon-purple',
  legendary: 'border-amber-300/40 text-amber-300',
};

export default function InventorySection({
  userId,
  isOwnProfile,
  onEquipArrow,
  showPromo = false,
  embedded = false,
}: {
  userId: string;
  isOwnProfile: boolean;
  onEquipArrow?: (assetKey: string) => void;
  showPromo?: boolean;
  embedded?: boolean;
}) {
  const { toast } = useToast();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/inventory/${userId}`, { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error('No se pudo cargar el inventario.');
      setItems(Array.isArray(data.inventory) ? data.inventory : []);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo cargar el inventario.', 'error');
    } finally {
      setLoading(false);
    }
  }, [userId, toast]);

  useEffect(() => { void load(); }, [load]);

  const equip = async (entry: InventoryItem) => {
    setBusy(entry.item_id);
    try {
      await equipItem(entry.item_id);
      if (entry.item.category === 'arrow_skin') {
        try { window.localStorage.setItem('muzic_arrow_skin', entry.item.asset_key); } catch {}
        window.dispatchEvent(new CustomEvent('muzic-arrow-skin', { detail: entry.item.asset_key }));
        onEquipArrow?.(entry.item.asset_key);
      }
      toast(`${entry.item.name} equipado.`, 'success');
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo equipar.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const totalValue = items.reduce((sum, entry) => sum + Number(entry.item.price_points ?? 0), 0);

  return (
    <section className={embedded ? 'space-y-5' : 'space-y-5 rounded-[2.5rem] border border-white/10 bg-white/5 p-6 md:p-8'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-header text-2xl font-black uppercase italic tracking-tighter text-yellow-300">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2}><path d="M4 7h16v13H4z"/><path d="M8 7V4h8v3"/><path d="M9 12h6"/></svg>
            Inventario
          </h2>
          <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-gray-500">El mismo inventario del juego y Twangies.</p>
        </div>
        <div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-widest text-white/50">
          <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1.5">{items.length} objetos</span>
          <span className="rounded-full border border-yellow-300/20 bg-yellow-300/10 px-3 py-1.5 text-yellow-200">{totalValue.toLocaleString()} Beatz</span>
        </div>
      </div>

      {isOwnProfile && showPromo && <PromoRedeemCard website="muzicmania" showHistory={false} />}

      {loading ? (
        <div className="flex min-h-[160px] items-center justify-center"><span className="h-8 w-8 animate-spin rounded-full border-4 border-yellow-300/20 border-t-yellow-300" /></div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 py-12 text-center">
          <p className="text-[10px] font-black uppercase tracking-widest text-white/50">Sin objetos todavia</p>
          <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-gray-600">Compra en Twangies o gana recompensas para llenar el inventario.</p>
          {isOwnProfile && <Link href="/shop" className="mt-4 inline-block rounded-xl bg-yellow-300/15 px-5 py-2 text-[9px] font-black uppercase tracking-widest text-yellow-200">Ir a Twangies</Link>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((entry) => {
            const equipped = Boolean(entry.equipped_slot);
            return (
              <article key={entry.item_id} className={`flex flex-col gap-3 rounded-2xl border bg-black/30 p-4 ${equipped ? 'border-yellow-300/40 shadow-[0_0_30px_-15px_rgba(253,224,71,0.6)]' : RARITY_STYLE[entry.item.rarity] ?? RARITY_STYLE.common}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[8px] font-black uppercase tracking-widest text-gray-500">{CATEGORY_LABEL[entry.item.category] ?? entry.item.category}</p>
                    <h3 className="mt-1 text-sm font-black uppercase italic tracking-tight text-white">{entry.item.name}</h3>
                  </div>
                  <span className={`rounded-lg border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${RARITY_STYLE[entry.item.rarity] ?? RARITY_STYLE.common}`}>{entry.item.rarity}</span>
                </div>
                <p className="line-clamp-2 text-[9px] font-medium text-white/45">{entry.item.description}</p>
                <div className="mt-auto flex items-center justify-between gap-2">
                  <span className="text-[9px] font-black uppercase tracking-widest text-yellow-200/70">{entry.item.price_points.toLocaleString()} Beatz</span>
                  {equipped ? (
                    <span className="rounded-lg bg-yellow-300/15 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-yellow-200">Equipado</span>
                  ) : isOwnProfile ? (
                    <button type="button" disabled={busy === entry.item_id} onClick={() => void equip(entry)} className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/70 hover:border-yellow-300/40 hover:text-yellow-200 disabled:opacity-40">
                      {busy === entry.item_id ? 'Equipando...' : 'Equipar'}
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
