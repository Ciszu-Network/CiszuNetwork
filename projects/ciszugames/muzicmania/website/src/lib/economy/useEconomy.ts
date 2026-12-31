'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchDaily, fetchEconomy, fetchStreak, fetchTasks, updateStreakAction, type StreakSnapshot } from './client';

export const WALLET_UPDATED_EVENT = 'muzic:wallet-updated';
export const ECONOMY_UPDATED_EVENT = 'muzic:economy-updated';

export interface WalletEventDetail {
  points?: number | null;
  delta?: number | null;
}

export function dispatchWalletUpdate(points?: number | null, delta?: number | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<WalletEventDetail>(WALLET_UPDATED_EVENT, { detail: { points: points ?? null, delta: delta ?? null } }),
  );
}

export function requestEconomyRefresh(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(ECONOMY_UPDATED_EVENT));
}

/** Saldo de Beatz compartido (mismo estado para header, tienda, facturación y play). */
export function useWalletBalance(userId: string | null | undefined, initial: number | null = null) {
  const [points, setPoints] = useState<number | null>(initial);
  const aliveRef = useRef(true);
  const pointsRef = useRef<number | null>(initial);

  const applyPoints = useCallback((next: number | null, broadcast = false) => {
    const previous = pointsRef.current;
    pointsRef.current = next;
    setPoints(next);
    if (broadcast && typeof window !== 'undefined' && typeof next === 'number' && next !== previous) {
      window.dispatchEvent(new CustomEvent<WalletEventDetail>(WALLET_UPDATED_EVENT, { detail: { points: next } }));
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) {
      applyPoints(null);
      return;
    }
    try {
      const snapshot = await fetchEconomy();
      if (aliveRef.current) applyPoints(Number(snapshot.wallet.points ?? 0), true);
    } catch {
      /* conserva el último saldo conocido */
    }
  }, [applyPoints, userId]);

  useEffect(() => {
    aliveRef.current = true;
    if (!userId) {
      applyPoints(null);
      return () => {
        aliveRef.current = false;
      };
    }
    void refresh();
    const onWallet = (event: Event) => {
      const detail = (event as CustomEvent<WalletEventDetail>).detail;
      if (detail && typeof detail.points === 'number' && Number.isFinite(detail.points)) {
        applyPoints(detail.points);
      } else {
        void refresh();
      }
    };
    const onRefresh = () => void refresh();
    let lastFocusRefresh = 0;
    const onFocus = () => {
      const now = Date.now();
      if (now - lastFocusRefresh < 30_000) return;
      lastFocusRefresh = now;
      void refresh();
    };
    window.addEventListener(WALLET_UPDATED_EVENT, onWallet);
    window.addEventListener(ECONOMY_UPDATED_EVENT, onRefresh);
    window.addEventListener('focus', onFocus);
    return () => {
      aliveRef.current = false;
      window.removeEventListener(WALLET_UPDATED_EVENT, onWallet);
      window.removeEventListener(ECONOMY_UPDATED_EVENT, onRefresh);
      window.removeEventListener('focus', onFocus);
    };
  }, [applyPoints, refresh, userId]);

  return { points, setPoints, refresh };
}

export interface EconomyTask {
  key: string;
  title: string;
  description: string;
  cadence: string;
  metric?: string;
  target: number;
  points: number;
  xp: number;
  effective_points?: number;
  effective_xp?: number;
  reward_coins?: number;
  effective_coins?: number;
  reward_item_slug?: string | null;
  seasonal?: boolean;
  is_new?: boolean;
  season_month?: number | null;
  progress: number;
  claimed: boolean;
  complete: boolean;
}

export interface SeasonMissionSummary {
  season_key: string;
  month: number;
  currency_key: string;
  currency_name: { en: string; es: string };
  xp: number;
  level: number;
  current_xp: number;
  percent: number;
}

export interface DailyReward {
  can_claim?: boolean;
  streak?: number;
  next_points?: number;
  next_xp?: number;
}

/** Resumen de misiones (para contadores/badges y panel de misiones). */
export function useMissionSummary(userId: string | null | undefined) {
  const [tasks, setTasks] = useState<EconomyTask[]>([]);
  const [daily, setDaily] = useState<DailyReward | null>(null);
  const [profile, setProfile] = useState<{ xp: number; level: number; historical_xp?: number; historical_level?: number } | null>(null);
  const [season, setSeason] = useState<SeasonMissionSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const aliveRef = useRef(true);

  const refresh = useCallback(async () => {
    if (!userId) {
      setTasks([]);
      setDaily(null);
      setProfile(null);
      setSeason(null);
      return;
    }
    setLoading(true);
    try {
      const [taskData, dailyData] = await Promise.all([
        fetchTasks().catch(() => ({ tasks: [], profile: null })),
        fetchDaily().catch(() => ({ daily: null })),
      ]);
      if (!aliveRef.current) return;
      setTasks(Array.isArray(taskData.tasks) ? taskData.tasks : []);
      setProfile(taskData.profile ?? null);
      setSeason((taskData as { season?: SeasonMissionSummary | null }).season ?? null);
      setDaily(dailyData.daily ?? null);
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    aliveRef.current = true;
    void refresh();
    const onRefresh = () => void refresh();
    let lastFocusRefresh = 0;
    const onFocus = () => {
      const now = Date.now();
      if (now - lastFocusRefresh < 30_000) return;
      lastFocusRefresh = now;
      void refresh();
    };
    window.addEventListener(ECONOMY_UPDATED_EVENT, onRefresh);
    window.addEventListener('focus', onFocus);
    return () => {
      aliveRef.current = false;
      window.removeEventListener(ECONOMY_UPDATED_EVENT, onRefresh);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

  const remaining =
    tasks.filter((task) => !task.claimed && !task.complete).length +
    (daily?.can_claim ? 1 : 0) +
    tasks.filter((task) => !task.claimed && task.complete).length;
  // "misiones restantes" = misiones aún no reclamadas (pendientes o completables)
  const pendingCount = tasks.filter((task) => !task.claimed).length + (daily?.can_claim ? 1 : 0);

  return { tasks, daily, profile, season, loading, remaining, pendingCount, refresh };
}

/** Racha de misiones + acciones (meta, doble o nada, potenciadores). */
export function useStreak(userId: string | null | undefined) {
  const [streak, setStreak] = useState<StreakSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const aliveRef = useRef(true);

  const refresh = useCallback(async () => {
    if (!userId) {
      setStreak(null);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchStreak();
      if (aliveRef.current) setStreak(data.streak ?? null);
    } catch {
      /* conserva el último estado conocido */
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    aliveRef.current = true;
    void refresh();
    const onRefresh = () => void refresh();
    const onWallet = () => void refresh();
    let lastFocusRefresh = 0;
    const onFocus = () => {
      const now = Date.now();
      if (now - lastFocusRefresh < 30_000) return;
      lastFocusRefresh = now;
      void refresh();
    };
    window.addEventListener(ECONOMY_UPDATED_EVENT, onRefresh);
    window.addEventListener(WALLET_UPDATED_EVENT, onWallet);
    window.addEventListener('focus', onFocus);
    return () => {
      aliveRef.current = false;
      window.removeEventListener(ECONOMY_UPDATED_EVENT, onRefresh);
      window.removeEventListener(WALLET_UPDATED_EVENT, onWallet);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

  const act = useCallback(async (body: Record<string, unknown>) => {
    const data = await updateStreakAction(body);
    if (aliveRef.current) setStreak(data.streak ?? null);
    requestEconomyRefresh();
    return data.streak;
  }, []);

  return { streak, loading, refresh, act };
}
