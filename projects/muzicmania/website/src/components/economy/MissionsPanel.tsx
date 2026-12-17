'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/store/useAppStore';
import { claimDaily, claimTask } from '@/lib/economy/client';
import { requestEconomyRefresh, useMissionSummary } from '@/lib/economy/useEconomy';
import { BeatzIcon, IvoryExpIcon } from '@/components/icons/MuzicBrandIcons';
import { formatMzP } from '@/lib/economy/format';

export function MissionsPanel({ compact = false }: { compact?: boolean }) {
  const { user } = useAppStore();
  const { tasks, daily, loading, refresh } = useMissionSummary(user?.id ?? null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
  }, [user?.id]);

  const handleDaily = useCallback(async () => {
    setBusy('daily');
    setError('');
    try {
      await claimDaily();
      requestEconomyRefresh();
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo reclamar la recompensa.');
    } finally {
      setBusy(null);
    }
  }, [refresh]);

  const handleTask = useCallback(async (key: string) => {
    setBusy(key);
    setError('');
    try {
      await claimTask(key);
      requestEconomyRefresh();
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error && cause.message === 'task_incomplete' ? 'La tarea aún no está completa.' : 'No se pudo reclamar la tarea.');
    } finally {
      setBusy(null);
    }
  }, [refresh]);

  if (!user?.id) {
    return (
      <div className="rounded-2xl border border-white/10 bg-black/40 p-6 text-center">
        <p className="text-[10px] font-black uppercase tracking-widest text-white/45">Inicia sesión para ver tus misiones.</p>
        <Link href="/login?next=/missions" className="mt-4 inline-flex rounded-xl bg-gradient-to-r from-neon-cyan to-neon-blue px-4 py-2 text-[9px] font-black uppercase tracking-widest text-black">
          Iniciar sesión
        </Link>
      </div>
    );
  }

  return (
    <div className={`space-y-3 ${compact ? '' : 'w-full'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-yellow-400/20 bg-yellow-400/5 p-4">
        <div>
          <p className="text-[8px] font-black uppercase tracking-widest text-yellow-300">Recompensa diaria</p>
          <p className="mt-1 flex items-center gap-2 font-header text-xl font-black text-white">
            <BeatzIcon size={18} /> {daily?.can_claim ? `${daily?.next_points ?? 10} Beatz` : `Racha de ${daily?.streak ?? 0} día(s)`}
            <span className="text-white/30">·</span>
            <IvoryExpIcon size={16} /> {daily?.can_claim ? `${daily?.next_xp ?? 5} EXP` : ''}
          </p>
          <p className="text-[9px] uppercase tracking-widest text-white/35">
            {daily?.can_claim ? 'Disponible hoy' : 'Vuelve mañana para continuar la racha'}
          </p>
        </div>
        <button
          type="button"
          disabled={!daily?.can_claim || busy !== null}
          onClick={() => void handleDaily()}
          className="rounded-xl bg-yellow-400 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-black disabled:opacity-40"
        >
          {busy === 'daily' ? 'Reclamando…' : daily?.can_claim ? 'Reclamar' : 'Reclamado'}
        </button>
      </div>
      {error && <p className="text-[10px] font-bold text-red-300">{error}</p>}
      <div className={`grid gap-2 ${compact ? 'sm:grid-cols-1' : 'sm:grid-cols-2'}`}>
        {loading && tasks.length === 0 && (
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/35">Cargando misiones…</p>
        )}
        {tasks.map((task) => (
          <div key={task.key} className="rounded-2xl border border-white/10 bg-black/40 p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-header text-sm font-black text-white">{task.title}</p>
                <p className="mt-0.5 text-[9px] text-white/35">{task.description}</p>
              </div>
              <span className="shrink-0 rounded-full border border-neon-cyan/20 bg-neon-cyan/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-neon-cyan">
                {task.cadence === 'daily' ? 'DIARIA' : 'SEMANAL'}
              </span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-neon-cyan to-neon-purple"
                style={{ width: `${Math.min(100, task.target > 0 ? (task.progress / task.target) * 100 : 0)}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-[8px] font-black uppercase tracking-widest text-white/35">
                {task.progress}/{task.target} · {task.points} Beatz · {task.xp} EXP
              </p>
              <button
                type="button"
                disabled={!task.complete || task.claimed || busy !== null}
                onClick={() => void handleTask(task.key)}
                className="rounded-lg border border-emerald-300/25 bg-emerald-300/5 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-emerald-300 disabled:opacity-40"
              >
                {task.claimed ? 'Reclamada' : task.complete ? 'Reclamar' : 'Pendiente'}
              </button>
            </div>
          </div>
        ))}
        {!loading && tasks.length === 0 && (
          <p className="text-[10px] font-bold uppercase tracking-widest text-white/35">No hay misiones activas.</p>
        )}
      </div>
    </div>
  );
}

export function MissionsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[220] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Misiones"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-[#07070d] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
          <div>
            <p className="text-[8px] font-black uppercase tracking-[0.3em] text-neon-cyan">Centro de misiones</p>
            <h3 className="font-header text-xl font-black uppercase italic tracking-tight text-white">Misiones</h3>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/missions"
              onClick={onClose}
              className="rounded-xl border border-neon-cyan/35 bg-neon-cyan/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black"
            >
              Página completa
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar misiones"
              className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 transition hover:text-white"
            >
              <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
        <div className="overflow-y-auto p-5 custom-scrollbar">
          <MissionsPanel compact />
        </div>
      </div>
    </div>
  );
}
