'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import { Icon, useOverlayPortalTarget } from '@ciszu/ui';
import AchievementsPanel from './AchievementsPanel';
import { navigateInternal } from '@/lib/embedNav';

export default function AchievementsModal({
  open,
  onClose,
  userId,
  initialBadgeId = null,
}: {
  open: boolean;
  onClose: () => void;
  userId: string | null;
  initialBadgeId?: string | null;
}) {
  const portalTarget = useOverlayPortalTarget();
  if (!open) return null;
  const target = portalTarget ?? (typeof document !== 'undefined' ? document.body : null);
  if (!target) return null;
  const content = (
    <div
      className="fixed inset-0 z-[965] flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-5"
      style={{ zIndex: 965 }}
      role="dialog"
      aria-modal="true"
      aria-label="Logros"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92dvh] w-full max-w-6xl flex-col overflow-hidden rounded-[2rem] border border-cyan-300/20 bg-[#07070d] shadow-[0_35px_120px_-30px_rgba(34,211,238,0.5)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl border border-amber-300/35 bg-amber-400/15 text-amber-200">
              <Icon name="trophy" size={20} />
            </span>
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">Logros MuzicMania</p>
              <h3 className="font-header text-xl font-black uppercase italic tracking-tight text-white">Logros y recompensas</h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => { onClose(); navigateInternal('/achievements'); }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-300 hover:text-black"
            >
              <Icon name="external" size={11} /> Página completa
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar logros"
              className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 transition hover:text-white"
            >
              <Icon name="close" size={14} />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto p-4 custom-scrollbar sm:p-5">
          {userId ? (
            <AchievementsPanel userId={userId} isOwnProfile embedded initialBadgeId={initialBadgeId} />
          ) : (
            <p className="py-10 text-center text-[10px] font-black uppercase tracking-widest text-white/45">Inicia sesión para ver tus logros.</p>
          )}
        </div>
      </div>
    </div>
  );
  return createPortal(content, target);
}
