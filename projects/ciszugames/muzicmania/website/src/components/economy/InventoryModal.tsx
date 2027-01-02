'use client';

import Link from 'next/link';
import { createPortal } from 'react-dom';
import { Icon, useOverlayPortalTarget } from '@ciszu/ui';
import InventorySection from '@/components/profile/InventorySection';

export function InventoryModal({
  open,
  onClose,
  userId,
  onEquipArrow,
}: {
  open: boolean;
  onClose: () => void;
  userId: string | null;
  onEquipArrow?: (assetKey: string) => void;
}) {
  const portalTarget = useOverlayPortalTarget();
  if (!open) return null;
  const target = portalTarget ?? (typeof document !== 'undefined' ? document.body : null);
  if (!target) return null;
  const content = (
    <div
      className="fixed inset-0 z-[950] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      style={{ zIndex: 950 }}
      {...{ 'data-inventory-modal': '1' }}
      role="dialog"
      aria-modal="true"
      aria-label="Inventario"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-[#07070d] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
          <div>
            <p className="text-[8px] font-black uppercase tracking-[0.3em] text-yellow-300">Inventario centralizado</p>
            <h3 className="font-header text-xl font-black uppercase italic tracking-tight text-white">Inventario</h3>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/inventory"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl border border-yellow-300/35 bg-yellow-400/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-yellow-200 transition hover:bg-yellow-300 hover:text-black"
            >
              <Icon name="external" size={11} /> Página completa
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar inventario"
              className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 transition hover:text-white"
            >
              <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
        <div className="overflow-y-auto p-5 custom-scrollbar">
          {userId ? (
            <InventorySection userId={userId} isOwnProfile editable onEquipArrow={onEquipArrow} embedded />
          ) : (
            <div className="rounded-2xl border border-white/10 bg-black/40 p-6 text-center">
              <p className="text-[10px] font-black uppercase tracking-widest text-white/45">Inicia sesión para ver tu inventario.</p>
              <Link href="/login?next=/inventory" className="mt-4 inline-flex rounded-xl bg-gradient-to-r from-neon-cyan to-neon-blue px-4 py-2 text-[9px] font-black uppercase tracking-widest text-black">
                Iniciar sesión
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
  return createPortal(content, target);
}
