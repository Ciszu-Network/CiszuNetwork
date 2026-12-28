'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/store/useAppStore';
import { claimDaily, claimTask } from '@/lib/economy/client';
import { requestEconomyRefresh, useMissionSummary, useStreak } from '@/lib/economy/useEconomy';
import { BeatzIcon, IvoryExpIcon } from '@/components/icons/MuzicBrandIcons';
import { useSeasonT } from '@/lib/seasonI18n';
import { useSeason } from '@/components/season/SeasonProvider';
import { SeasonCurrencyGlyph, SeasonNewBadge } from '@/components/season/SeasonUi';
import { localized } from '@/lib/seasons';

function FlameIcon({ active, frozen, size = 24 }: { active: boolean; frozen: boolean; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill={active ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={
        active
          ? 'text-orange-400 drop-shadow-[0_0_10px_rgba(251,146,60,0.9)] animate-pulse'
          : frozen
            ? 'text-sky-300 drop-shadow-[0_0_8px_rgba(125,211,252,0.7)]'
            : 'text-white/25'
      }
    >
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
  );
}

export function MissionsPanel({
  compact = false,
  onOpenInventory,
  onOpenShop,
  onOpenLogin,
}: {
  compact?: boolean;
  onOpenInventory?: (category?: string) => void;
  onOpenShop?: () => void;
  onOpenLogin?: () => void;
}) {
  const { user } = useAppStore();
  const { tasks, daily, profile, season: seasonSummary, loading, refresh } = useMissionSummary(user?.id ?? null);
  const { t: st, lang } = useSeasonT();
  const { data: seasonCtx } = useSeason();
  const activeSeason = seasonCtx?.season;
  const { streak, act } = useStreak(user?.id ?? null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [goalEditing, setGoalEditing] = useState(false);
  const [goalInput, setGoalInput] = useState('7');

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

  const claimableTasks = tasks.filter((task) => task.complete && !task.claimed);

  const handleAllTasks = useCallback(async () => {
    if (claimableTasks.length === 0) return;
    setBusy('all');
    setError('');
    setNotice('');
    let claimed = 0;
    try {
      for (const task of claimableTasks) {
        try {
          await claimTask(task.key);
          claimed += 1;
        } catch (cause) {
          if (cause instanceof Error && cause.message === 'task_incomplete') continue;
        }
      }
      requestEconomyRefresh();
      await refresh();
      setNotice(claimed > 0 ? `Reclamadas ${claimed} misión(es).` : 'No hay misiones nuevas por reclamar.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron reclamar las misiones.');
    } finally {
      setBusy(null);
    }
  }, [claimableTasks, refresh]);

  const saveGoal = useCallback(async (goalDays: number | null) => {
    setBusy('goal');
    setError('');
    try {
      await act({ action: 'set_goal', goal_days: goalDays });
      setGoalEditing(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar la meta de racha.');
    } finally {
      setBusy(null);
    }
  }, [act]);

  if (!user?.id) {
    return (
      <div className="rounded-2xl border border-white/10 bg-black/40 p-6 text-center">
        <p className="text-[10px] font-black uppercase tracking-widest text-white/45">Inicia sesión para ver tus misiones.</p>
        {onOpenLogin ? (
          <button type="button" onClick={onOpenLogin} className="mt-4 inline-flex rounded-xl bg-gradient-to-r from-neon-cyan to-neon-blue px-4 py-2 text-[9px] font-black uppercase tracking-widest text-black">
            Iniciar sesión
          </button>
        ) : (
          <Link href="/login?next=/missions" className="mt-4 inline-flex rounded-xl bg-gradient-to-r from-neon-cyan to-neon-blue px-4 py-2 text-[9px] font-black uppercase tracking-widest text-black">
            Iniciar sesión
          </Link>
        )}
      </div>
    );
  }

  const streakDays = Number(streak?.current_days ?? 0);
  const streakState = streak?.state ?? 'inactive';
  const streakFrozen = streakState === 'frozen';
  const playedToday = Boolean(streak?.played_today ?? false);
  const streakActive = Boolean(streak?.active_today ?? (streakState === 'active' && streakDays > 0 && playedToday));
  const multiplier = Math.max(1, Number(streak?.multiplier ?? 1));
  const goalDays = streak?.goal_days ?? null;
  const goalProgress = goalDays && goalDays > 0 ? Math.min(100, (streakDays / goalDays) * 100) : 0;
  const boosters = streak?.boosters ?? [];

  return (
    <div className={`space-y-3 ${compact ? '' : 'w-full'}`}>
      {/* RACHA DE JUEGO */}
      <div
        className={`relative overflow-hidden rounded-2xl border p-4 ${
          streakActive
            ? 'border-orange-400/35 bg-gradient-to-br from-orange-500/15 via-black/50 to-fuchsia-500/10 shadow-[0_20px_50px_-30px_rgba(251,146,60,0.8)]'
            : streakFrozen
              ? 'border-sky-400/35 bg-gradient-to-br from-sky-500/15 via-black/50 to-cyan-500/5'
              : 'border-white/10 bg-black/40'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl border ${
              streakActive ? 'border-orange-400/45 bg-orange-500/15' : streakFrozen ? 'border-sky-400/40 bg-sky-500/15' : 'border-white/10 bg-white/5'
            }`}>
              <FlameIcon active={streakActive} frozen={streakFrozen} size={26} />
            </span>
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.3em] text-orange-200/70">Racha de misiones</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <span className="font-header text-2xl font-black italic tracking-tight text-white">{streakDays} día(s)</span>
                {multiplier > 1 && (
                  <span className="rounded-full border border-orange-400/40 bg-orange-500/15 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-orange-200">
                    x{multiplier} en misiones
                  </span>
                )}
                {streak?.double_or_nothing && (
                  <span className="rounded-full border border-fuchsia-400/40 bg-fuchsia-500/15 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-200">
                    Doble o nada x4
                  </span>
                )}
              </div>
              <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-white/40">
                {streakActive
                  ? 'Racha activa hoy: cada misión entrega el doble (o x4 con Doble o Nada).'
                  : streakFrozen
                    ? `Racha congelada${streak?.freeze_until ? ` hasta ${new Date(streak.freeze_until).toLocaleString('es-VE')}` : ''}: juega o usa un Reactivador para recuperarla.`
                    : streakState === 'active' && streakDays > 0
                      ? 'Racha pendiente hoy: juega una partida para encenderla y ganar x2 en misiones.'
                      : 'Juega una partida para activar tu racha y ganar x2 en misiones.'}
              </p>
              <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-white/25">
                Hitos ocultos de racha · al alcanzarlos aparece Doble o Nada · récord: {streak?.longest_days ?? 0} día(s)
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            {!goalEditing ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setGoalInput(String(goalDays ?? Math.max(7, streakDays + 1)));
                    setGoalEditing(true);
                  }}
                  className="rounded-xl border border-orange-300/35 bg-orange-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-orange-200 transition hover:bg-orange-400/20"
                >
                  {goalDays ? 'Editar meta' : 'Meta de racha (opcional)'}
                </button>
                {goalDays && (
                  <button
                    type="button"
                    disabled={busy === 'goal'}
                    onClick={() => void saveGoal(null)}
                    className="rounded-xl border border-white/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/45 transition hover:text-white disabled:opacity-40"
                  >
                    Quitar meta
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="number"
                  min={2}
                  max={100000}
                  value={goalInput}
                  onChange={(event) => setGoalInput(event.target.value)}
                  aria-label="Días de meta de racha"
                  className="w-24 rounded-xl border border-orange-300/35 bg-black/50 px-2.5 py-1.5 text-[11px] font-bold text-white outline-none focus:border-orange-300"
                />
                <button
                  type="button"
                  disabled={busy === 'goal' || Number(goalInput) < 2}
                  onClick={() => void saveGoal(Number(goalInput))}
                  className="rounded-xl bg-orange-400 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-black disabled:opacity-40"
                >
                  Guardar
                </button>
                <button
                  type="button"
                  onClick={() => setGoalEditing(false)}
                  className="rounded-xl border border-white/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/45"
                >
                  Cancelar
                </button>
              </div>
            )}
            {onOpenInventory ? (
              <button
                type="button"
                onClick={() => onOpenInventory('booster')}
                className="text-[8px] font-black uppercase tracking-widest text-orange-200/70 underline decoration-orange-300/30 underline-offset-2 hover:text-orange-100"
              >
                Potenciadores en inventario →
              </button>
            ) : (
              <Link
                href="/inventory?category=booster"
                className="text-[8px] font-black uppercase tracking-widest text-orange-200/70 underline decoration-orange-300/30 underline-offset-2 hover:text-orange-100"
              >
                Potenciadores en inventario →
              </Link>
            )}
          </div>
        </div>

        {goalDays && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-[8px] font-black uppercase tracking-widest text-white/45">
              <span>Meta de racha: {goalDays} días</span>
              <span>{streakDays}/{goalDays} días</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full border border-white/10 bg-black/60">
              <div
                className="h-full rounded-full bg-gradient-to-r from-orange-400 via-amber-300 to-fuchsia-400 shadow-[0_0_16px_rgba(251,146,60,0.55)] transition-all duration-500"
                style={{ width: `${goalProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/5 pt-3">
          <span className="text-[8px] font-black uppercase tracking-widest text-white/35">Potenciadores:</span>
          {boosters.length === 0 ? (
            onOpenShop ? (
              <button type="button" onClick={onOpenShop} className="rounded-full border border-orange-300/25 bg-orange-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-orange-200 hover:bg-orange-400/20">
                Comprar potenciadores en Twangies
              </button>
            ) : (
              <Link href="/shop" className="rounded-full border border-orange-300/25 bg-orange-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-orange-200 hover:bg-orange-400/20">
                Comprar potenciadores en Twangies
              </Link>
            )
          ) : (
            <>
              {boosters.map((booster) => (
                <span
                  key={booster.item_id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/65"
                  title={booster.description}
                >
                  {booster.name} · x{booster.quantity}
                  {booster.auto_use && <span className="text-emerald-300">· AUTO</span>}
                </span>
              ))}
              {onOpenInventory ? (
                <button type="button" onClick={() => onOpenInventory('booster')} className="text-[8px] font-black uppercase tracking-widest text-white/40 underline underline-offset-2 hover:text-white">
                  Gestionar
                </button>
              ) : (
                <Link href="/inventory?category=booster" className="text-[8px] font-black uppercase tracking-widest text-white/40 underline underline-offset-2 hover:text-white">
                  Gestionar
                </Link>
              )}
            </>
          )}
        </div>
      </div>

      {/* RECOMPENSA DIARIA (login) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-yellow-400/20 bg-yellow-400/5 p-4">
        <div>
          <p className="text-[8px] font-black uppercase tracking-widest text-yellow-300">Recompensa diaria de inicio de sesión</p>
          <p className="mt-1 flex items-center gap-2 font-header text-xl font-black text-white">
            <BeatzIcon size={18} /> {daily?.can_claim ? `${daily?.next_points ?? 10} Beatz` : `Racha de login: ${daily?.streak ?? 0} día(s)`}
            <span className="text-white/30">·</span>
            <IvoryExpIcon size={16} /> {daily?.can_claim ? `${daily?.next_xp ?? 5} EXP` : ''}
          </p>
          <p className="text-[9px] uppercase tracking-widest text-white/35">
            {daily?.can_claim ? 'Disponible hoy' : 'Vuelve mañana para continuar la racha de login'}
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

      {/* MISIONES */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[9px] font-black uppercase tracking-[0.25em] text-white/35">Misiones activas</p>
          <button
            type="button"
            disabled={busy !== null || claimableTasks.length === 0}
            onClick={() => void handleAllTasks()}
            className="rounded-lg border border-emerald-300/35 bg-emerald-400/10 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-emerald-200 transition hover:bg-emerald-400/20 disabled:opacity-35"
          >
            {busy === 'all' ? 'Reclamando…' : `Reclamar todas${claimableTasks.length > 0 ? ` (${claimableTasks.length})` : ''}`}
          </button>
        </div>
        {multiplier > 1 && (
          <span className="text-[8px] font-black uppercase tracking-widest text-orange-200">
            Multiplicador actual x{multiplier} aplicado al reclamar
          </span>
        )}
      </div>
      {notice && <p className="text-[10px] font-bold text-emerald-300">{notice}</p>}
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
                {task.seasonal && activeSeason ? (
                  <p className="mt-0.5 text-[7px] font-black uppercase tracking-widest" style={{ color: activeSeason.colors.primary }}>
                    {st('missionsSeasonal')} · {localized(activeSeason.name, lang)} {activeSeason.year}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${
                  task.cadence === 'monthly'
                    ? 'border-fuchsia-400/30 bg-fuchsia-400/10 text-fuchsia-200'
                    : 'border-neon-cyan/20 bg-neon-cyan/10 text-neon-cyan'
                }`}>
                  {task.cadence === 'daily' ? st('daily').toUpperCase() : task.cadence === 'monthly' ? st('monthly').toUpperCase() : st('weekly').toUpperCase()}
                </span>
                {task.is_new ? <SeasonNewBadge /> : null}
              </div>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-neon-cyan to-neon-purple"
                style={{ width: `${Math.min(100, task.target > 0 ? (task.progress / task.target) * 100 : 0)}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="flex flex-wrap items-center gap-1 text-[8px] font-black uppercase tracking-widest text-white/35">
                {task.progress}/{task.target} ·{' '}
                {multiplier > 1 ? (
                  <>
                    <span className="line-through opacity-50">{task.points}</span>
                    <span className="text-orange-300">{task.effective_points ?? task.points * multiplier}</span> Beatz ·{' '}
                    <span className="line-through opacity-50">{task.xp}</span>
                    <span className="text-orange-300">{task.effective_xp ?? task.xp * multiplier}</span> EXP
                  </>
                ) : (
                  <>{task.points} Beatz · {task.xp} EXP</>
                )}
                {(task.effective_coins ?? task.reward_coins ?? 0) > 0 && activeSeason ? (
                  <span className="inline-flex items-center gap-1" style={{ color: activeSeason.currency.color }}>
                    · <SeasonCurrencyGlyph icon={activeSeason.currency.icon} size={11} />
                    {task.effective_coins ?? task.reward_coins} {localized(activeSeason.currency.short, lang)}
                  </span>
                ) : null}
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
      {profile && (
        <p className="text-[8px] font-black uppercase tracking-widest text-white/25">
          {seasonSummary
            ? `${st('currentLevel')} ${seasonSummary.level}/100 · ${seasonSummary.xp} ${st('seasonalXp')}`
            : `Nivel ${profile.level} · ${Number(profile.xp ?? 0).toLocaleString()} Ivoryexps`}
          {profile.historical_level ? ` · ${st('historicalLevelShort')} ${profile.historical_level}` : ''}
        </p>
      )}
    </div>
  );
}

export function MissionsModal({
  open,
  onClose,
  onOpenInventory,
  onOpenShop,
  onOpenLogin,
}: {
  open: boolean;
  onClose: () => void;
  onOpenInventory?: (category?: string) => void;
  onOpenShop?: () => void;
  onOpenLogin?: () => void;
}) {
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
          <MissionsPanel compact onOpenInventory={onOpenInventory} onOpenShop={onOpenShop} onOpenLogin={onOpenLogin} />
        </div>
      </div>
    </div>
  );
}
