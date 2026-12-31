'use client';

import { useState } from 'react';
import { dayLabel } from '@/lib/plural';
import { createPortal } from 'react-dom';
import { useOverlayPortalTarget } from '@ciszu/ui';
import { useAppStore } from '@/store/useAppStore';
import { useStreak } from '@/lib/economy/useEconomy';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';

/**
 * Modal global de "Doble o nada": aparece al cruzar un hito oculto de racha o
 * al alcanzar la meta de racha. Aceptar activa x4 en recompensas de misiones;
 * rechazar mantiene x2.
 */
export function StreakDoubleModal({ userId: userIdProp }: { userId?: string | null } = {}) {
  const { user } = useAppStore();
  const userId = userIdProp ?? user?.id ?? null;
  const { streak, act } = useStreak(userId);
  const portalTarget = useOverlayPortalTarget();
  const [busy, setBusy] = useState<'accept' | 'decline' | null>(null);
  const [error, setError] = useState('');

  if (!streak?.pending_double_or_nothing) return null;

  const decide = async (accept: boolean) => {
    setBusy(accept ? 'accept' : 'decline');
    setError('');
    try {
      await act({ action: 'claim_double', accept });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo aplicar el doble o nada.');
    } finally {
      setBusy(null);
    }
  };

  const target = portalTarget ?? (typeof document !== 'undefined' ? document.body : null);
  if (!target) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[950] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
      style={{ zIndex: 950 }}
      role="dialog"
      aria-modal="true"
      aria-label="Doble o nada"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-[2rem] border border-orange-400/40 bg-gradient-to-br from-[#1b0d05] via-[#0b0712] to-[#120a1e] p-6 text-center shadow-[0_0_70px_-20px_rgba(251,146,60,0.75)]">
        <div className="pointer-events-none absolute -left-16 -top-16 h-44 w-44 rounded-full bg-orange-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 -bottom-16 h-44 w-44 rounded-full bg-fuchsia-500/15 blur-3xl" />
        <div className="relative mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-orange-400/50 bg-orange-500/15 text-orange-300 shadow-[0_0_28px_-6px_rgba(251,146,60,0.8)]">
          <svg viewBox="0 0 24 24" width={32} height={32} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
          </svg>
        </div>
        <p className="relative mt-4 text-[9px] font-black uppercase tracking-[0.35em] text-orange-300">Hito de racha alcanzado</p>
        <h3 className="relative mt-1 font-header text-3xl font-black uppercase italic tracking-tight text-white">Doble o nada</h3>
        <p className="relative mt-3 text-[12px] leading-relaxed text-white/60">
          Llevas <strong className="text-orange-300">{dayLabel(streak.current_days)}</strong> de racha. Acepta el reto y
          todas las recompensas de misiones pasan a <strong className="text-orange-300">x4</strong> (Beatz e
          Ivoryexps). Si rechazas, conservas el multiplicador <strong className="text-white/80">x2</strong>.
        </p>
        <div className="relative mt-4 flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/45">
          <BeatzIcon size={15} /> x4 Beatz e Ivoryexps
        </div>
        {error && <p className="relative mt-3 text-[10px] font-bold text-rose-300">{error}</p>}
        <div className="relative mt-5 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void decide(true)}
            className="rounded-2xl bg-gradient-to-r from-orange-500 via-amber-400 to-fuchsia-500 px-4 py-3 font-header text-[11px] font-black uppercase tracking-widest text-black shadow-[0_14px_30px_-14px_rgba(251,146,60,0.9)] transition hover:scale-[1.02] disabled:opacity-50"
          >
            {busy === 'accept' ? 'Activando…' : 'Aceptar x4'}
          </button>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void decide(false)}
            className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 font-header text-[11px] font-black uppercase tracking-widest text-white/65 transition hover:border-white/30 hover:text-white disabled:opacity-50"
          >
            {busy === 'decline' ? 'Guardando…' : 'Quedarme con x2'}
          </button>
        </div>
      </div>
    </div>,
    target,
  );
}

export default StreakDoubleModal;
