'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { nextRankForLevel, rankForLevel } from '@/lib/ranks';
import { IvoryExpIcon } from '@/components/icons/MuzicBrandIcons';

export interface ExpModalProps {
  open: boolean;
  onClose: () => void;
  name?: string | null;
  username?: string | null;
  level?: number | null;
  xp?: number | null;
}

/** Modal centrado reutilizable de EXP/rango del usuario. */
export function ExpModal({ open, onClose, name, username, level, xp }: ExpModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open || typeof document === 'undefined') return null;
  const safeLevel = Math.max(1, Number(level ?? 1));
  const safeXp = Math.max(0, Number(xp ?? 0));
  const currentRank = rankForLevel(safeLevel);
  const nextRank = nextRankForLevel(safeLevel);
  const progress = nextRank
    ? Math.min(100, Math.max(0, (safeXp % 100)))
    : 100;
  const remaining = nextRank ? Math.max(0, 100 - (safeXp % 100)) : 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[350] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Experiencia y rango"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-[2rem] border border-yellow-300/30 bg-gradient-to-br from-[#0c0c18] via-black to-[#140a1e] p-6 shadow-[0_0_60px_-20px_rgba(250,204,21,0.55)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="pointer-events-none absolute -left-16 -top-16 h-40 w-40 rounded-full bg-yellow-400/15 blur-3xl" />
        <div className="relative flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-yellow-300/40 bg-yellow-400/15">
              <IvoryExpIcon size={30} />
            </span>
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.3em] text-yellow-300">Experiencia</p>
              <h3 className="font-header text-xl font-black uppercase italic tracking-tight text-white">
                {currentRank.name} · Nivel {safeLevel}
              </h3>
              {(name || username) && (
                <p className="text-[10px] font-bold text-white/45">
                  {name || username}{username ? ` · @${username}` : ''}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-white/50 transition hover:text-white"
          >
            <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="relative mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
            <p className="text-[8px] font-black uppercase tracking-widest text-white/35">Ivoryexps</p>
            <p className="mt-1 font-header text-2xl font-black text-yellow-200 tabular-nums">{safeXp.toLocaleString()}</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
            <p className="text-[8px] font-black uppercase tracking-widest text-white/35">Rango</p>
            <p className={`mt-1 font-header text-xl font-black ${currentRank.color}`}>{currentRank.name}</p>
          </div>
        </div>

        <div className="relative mt-5 space-y-2">
          <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-white/45">
            <span>Nivel {safeLevel}</span>
            <span>{nextRank ? `Siguiente: ${nextRank.name} (Nv. ${nextRank.minLevel})` : 'Rango máximo'}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full border border-white/10 bg-black/60">
            <div
              className="h-full rounded-full bg-gradient-to-r from-yellow-300 via-amber-400 to-fuchsia-400 shadow-[0_0_16px_rgba(250,204,21,0.5)] transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-[10px] font-bold text-white/45">
            {nextRank
              ? `${progress.toFixed(0)}% del tramo actual · faltan ${remaining} Ivoryexps para el siguiente nivel/rango.`
              : 'Has alcanzado el rango máximo del ecosistema.'}
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default ExpModal;
