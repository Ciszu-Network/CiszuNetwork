'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useT } from '@/hooks/useT';
import { motion, AnimatePresence } from 'framer-motion';
import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import { Button } from '@/components/atoms/Button';
import { supabase } from '@/config/supabase';
import { DebugTag, ProfileAvatar, useDebugMode, useToast, PresenceBadge } from '@ciszu/ui';
import type { PresenceStatus } from '@ciszu/ui';
import Link from 'next/link';
import { usePageTitle } from '@/lib/usePageTitle';
import { TRACKS_DATA } from '@/data/tracks';
import { CHANGELOG_DATA } from '@/data/changelog';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { navigateInternal } from '@/lib/embedNav';

// --- Icons ---
const I = {
  search: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>,
  stats: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>,
  users: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  zap: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>,
  server: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><rect x="2" y="2" width="20" height="8" rx="2" ry="2"/><rect x="2" y="14" width="20" height="8" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>,
  lock: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>,
  copy: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>,
  friend: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="16" y1="11" x2="22" y2="11"/></svg>,
  block: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>,
  report: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>,
  share: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>,
  calendar: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="21" y2="10"/></svg>,
  refresh: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M3 22v-6h6"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/></svg>,
};

type DateRange = { start: string; end: string };

interface StatsProfileRow {
  id: string;
  username?: string | null;
  role?: string | null;
  max_multiplier?: number | string | null;
  total_playtime_minutes?: number | string | null;
  highest_score?: number | string | null;
  high_score?: number | string | null;
  games_played?: number | string | null;
  created_at?: string | null;
  deleted_at?: string | null;
}

interface StatsScoreRow {
  user_id: string;
  created_at: string;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const BOT_USERNAMES = new Set(['ciszubot', 'muzicmania', 'ciszunetwork', 'anticheat', 'muzicmania_anticheat']);
const TEST_USERNAME_RE = /^(localtest|e2emx|prodmx|promo\.admin|e2e)/i;
const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

function toNumber(value: unknown): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  return Number.isFinite(Date.parse(`${value}T00:00:00.000Z`));
}

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseTimestamp(value?: string | null, dateOnly = false): number | null {
  if (!value) return null;
  const raw = dateOnly && value.length === 10 ? `${value}T00:00:00.000Z` : value;
  const stamp = Date.parse(raw);
  return Number.isFinite(stamp) ? stamp : null;
}

function monthKeyFromStamp(stamp: number): string {
  const date = new Date(stamp);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function buildMonthBuckets(start: string, end: string): Array<{ key: string; label: string }> {
  if (!isValidIsoDate(start) || !isValidIsoDate(end)) return [];
  const startDate = new Date(`${start}T00:00:00.000Z`);
  const endDate = new Date(`${end}T23:59:59.999Z`);
  if (!Number.isFinite(startDate.getTime()) || !Number.isFinite(endDate.getTime()) || startDate > endDate) return [];
  const buckets: Array<{ key: string; label: string }> = [];
  const cursor = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1));
  const limit = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), 1));
  const multiYear = startDate.getUTCFullYear() !== endDate.getUTCFullYear();
  while (cursor <= limit && buckets.length < 60) {
    const key = `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = multiYear
      ? `${MONTH_NAMES[cursor.getUTCMonth()]} ${String(cursor.getUTCFullYear()).slice(2)}`
      : MONTH_NAMES[cursor.getUTCMonth()];
    buckets.push({ key, label });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return buckets;
}

function isPublicProfileRow(row: StatsProfileRow): boolean {
  if (row.deleted_at) return false;
  const username = String(row.username ?? '').trim();
  if (!username) return false;
  const lower = username.toLowerCase();
  if (BOT_USERNAMES.has(lower)) return false;
  if (TEST_USERNAME_RE.test(username)) return false;
  if (String(row.role ?? '').toLowerCase() === 'bot') return false;
  return true;
}

function profileMaxScore(profile: Record<string, any> | null | undefined): number {
  if (!profile) return 0;
  return Math.max(toNumber(profile.highest_score), toNumber(profile.high_score));
}

function formatMultiplier(value: unknown): string {
  const safe = toNumber(value);
  const normalized = safe > 0 ? safe : 1;
  return `x${Number.isInteger(normalized) ? normalized : normalized.toFixed(1)}`;
}

function formatHours(minutes: unknown): string {
  const totalMinutes = Math.max(0, toNumber(minutes));
  const hours = totalMinutes / 60;
  const rounded = hours >= 100 ? Math.round(hours) : Math.round(hours * 10) / 10;
  return `${rounded.toLocaleString('es-VE')}h`;
}

async function fetchAllProfiles(): Promise<StatsProfileRow[]> {
  const pageSize = 1000;
  const rows: StatsProfileRow[] = [];
  for (let from = 0; from < 5000; from += pageSize) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, role, max_multiplier, total_playtime_minutes, highest_score, high_score, games_played, created_at, deleted_at')
      .is('deleted_at', null)
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);
    if (error || !Array.isArray(data)) break;
    rows.push(...(data as unknown as StatsProfileRow[]));
    if (data.length < pageSize) break;
  }
  return rows;
}

async function fetchScoresInRange(startIso: string | null, endIso: string | null): Promise<StatsScoreRow[]> {
  const pageSize = 1000;
  const rows: StatsScoreRow[] = [];
  for (let from = 0; from < 10000; from += pageSize) {
    let query = supabase
      .from('scores')
      .select('user_id, created_at')
      .order('id', { ascending: true })
      .range(from, from + pageSize - 1);
    if (startIso) query = query.gte('created_at', startIso);
    if (endIso) query = query.lte('created_at', endIso);
    const { data, error } = await query;
    if (error || !Array.isArray(data)) break;
    rows.push(...(data as unknown as StatsScoreRow[]));
    if (data.length < pageSize) break;
  }
  return rows;
}

export default function StatsPage() {
  const t = useT();
  const debug = useDebugMode();
  usePageTitle('STATS');
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [selectedRank, setSelectedRank] = useState<number | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [presenceMap, setPresenceMap] = useState<Record<string, { status: PresenceStatus; device: 'desktop' | 'mobile' | 'tablet' | 'other'; client: 'web' | 'launcher' }>>({});
  const [statusFilter, setStatusFilter] = useState<PresenceStatus[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [session, setSession] = useState<any>(null);
  const [ownProfile, setOwnProfile] = useState<any>(null);
  const [ownRank, setOwnRank] = useState<number | null>(null);
  const [dateRange, setDateRange] = useState<DateRange>({ start: '', end: '' });
  const [rangeReady, setRangeReady] = useState(false);
  const [activeTab, setActiveTab] = useState('global');
  const [activeMetric, setActiveMetric] = useState('Usuarios');
  const [serverHealth, setServerHealth] = useState<any[]>([]);
  const [rangeScores, setRangeScores] = useState<StatsScoreRow[]>([]);
  const [publicProfiles, setPublicProfiles] = useState<StatsProfileRow[]>([]);
  const [globalCounts, setGlobalCounts] = useState({
    users: 0,
    tracks: TRACKS_DATA.length,
    scores: 0,
    changes: CHANGELOG_DATA.length,
    activePlayers: 0,
    todaySongs: 0,
    records: 0,
    maxMultiplier: 1,
    avgMultiplier: 1,
    totalPlaytimeMinutes: 0,
  });
  const statsRequestRef = useRef(0);

  const displayCounts = useMemo(() => ({
    ...globalCounts,
    users: debug.simulatedNumber(globalCounts.users, 1),
    tracks: debug.simulatedNumber(globalCounts.tracks, 2),
    scores: debug.simulatedNumber(globalCounts.scores, 3),
    changes: debug.simulatedNumber(globalCounts.changes, 4),
    activePlayers: debug.simulatedNumber(globalCounts.activePlayers, 5),
    todaySongs: debug.simulatedNumber(globalCounts.todaySongs, 6),
    records: debug.simulatedNumber(globalCounts.records, 7),
  }), [globalCounts, debug]);

  // Rango por defecto real: últimos 30 días. Se calcula al montar para no
  // provocar diferencias de hidratación entre servidor y cliente.
  useEffect(() => {
    const end = new Date();
    const start = new Date(end.getTime() - 29 * 24 * 60 * 60 * 1000);
    setDateRange({ start: isoDay(start), end: isoDay(end) });
    setRangeReady(true);
  }, []);

  const fetchGlobalCounts = useCallback(async (range: DateRange) => {
    const requestId = ++statsRequestRef.current;
    const startIso = isValidIsoDate(range.start) ? `${range.start}T00:00:00.000Z` : null;
    const endIso = isValidIsoDate(range.end) ? `${range.end}T23:59:59.999Z` : null;
    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
    const todayEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString();

    const [profiles, scores, todayRes] = await Promise.all([
      fetchAllProfiles().catch(() => [] as StatsProfileRow[]),
      fetchScoresInRange(startIso, endIso).catch(() => [] as StatsScoreRow[]),
      supabase
        .from('scores')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', todayStart)
        .lt('created_at', todayEnd),
    ]);
    if (requestId !== statsRequestRef.current) return;

    const publicRows = profiles.filter(isPublicProfileRow);
    const publicIds = new Set(publicRows.map((row) => String(row.id)));
    const activeIds = new Set<string>();
    for (const score of scores) {
      const uid = String(score.user_id ?? '');
      if (!uid) continue;
      if (publicIds.size > 0 && !publicIds.has(uid)) continue;
      activeIds.add(uid);
    }

    const multipliers = publicRows
      .map((row) => toNumber(row.max_multiplier))
      .filter((value) => value > 0);
    const maxMultiplier = multipliers.reduce((max, value) => Math.max(max, value), 1);
    const playedMultipliers = publicRows
      .filter((row) => toNumber(row.games_played) > 0 && toNumber(row.max_multiplier) > 0)
      .map((row) => toNumber(row.max_multiplier));
    const avgBase = playedMultipliers.length > 0 ? playedMultipliers : multipliers;
    const avgMultiplier = avgBase.length > 0
      ? avgBase.reduce((sum, value) => sum + value, 0) / avgBase.length
      : 1;
    const totalPlaytimeMinutes = publicRows.reduce(
      (sum, row) => sum + Math.max(0, toNumber(row.total_playtime_minutes)),
      0,
    );
    const records = publicRows.filter((row) => profileMaxScore(row) > 0).length;

    setPublicProfiles(publicRows);
    setRangeScores(scores);
    setGlobalCounts({
      users: publicRows.length,
      tracks: TRACKS_DATA.length,
      scores: scores.length,
      changes: CHANGELOG_DATA.length,
      activePlayers: activeIds.size,
      todaySongs: Number(todayRes?.count ?? 0),
      records,
      maxMultiplier,
      avgMultiplier,
      totalPlaytimeMinutes,
    });
  }, []);

  const fetchServerHealth = useCallback(async () => {
    const { data } = await supabase
      .from('server_health')
      .select('id,region,status,load_percent,latency_ms,updated_at')
      .order('updated_at', { ascending: false })
      .limit(12);
    setServerHealth(Array.isArray(data) ? data : []);
  }, []);

  useEffect(() => {
    if (!rangeReady) return;
    void fetchGlobalCounts(dateRange);
  }, [dateRange, rangeReady, fetchGlobalCounts]);

  useEffect(() => {
    void fetchServerHealth();
  }, [fetchServerHealth]);

  // Sesión real del visitante para la pestaña "Mis Estadísticas".
  useEffect(() => {
    let alive = true;
    void supabase.auth.getSession()
      .then((result: { data?: { session?: any } | null }) => {
        if (alive) setSession(result?.data?.session ?? null);
      })
      .catch(() => undefined);
    const { data: listener } = supabase.auth.onAuthStateChange((_event: unknown, nextSession: any) => {
      if (alive) setSession(nextSession ?? null);
    });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const userId = session?.user?.id;
    if (!userId) {
      setOwnProfile(null);
      setOwnRank(null);
      return;
    }
    let alive = true;
    setOwnProfile(null);
    setOwnRank(null);
    void supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, level, xp, highest_score, high_score, games_played, accuracy, max_multiplier, total_playtime_minutes')
      .eq('id', userId)
      .maybeSingle()
      .then((result: { data?: any } | null) => {
        if (alive) setOwnProfile(result?.data ?? null);
      })
      .catch(() => {
        if (alive) setOwnProfile(null);
      });
    fetch(`/api/profile/global-rank?userId=${encodeURIComponent(userId)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: unknown) => {
        if (!alive) return;
        const rank = Number((payload as { rank?: unknown } | null)?.rank);
        setOwnRank(Number.isFinite(rank) && rank > 0 ? rank : null);
      })
      .catch(() => {
        if (alive) setOwnRank(null);
      });
    return () => {
      alive = false;
    };
  }, [session?.user?.id]);

  const chartData = useMemo(() => {
    const buckets = buildMonthBuckets(dateRange.start, dateRange.end);
    if (buckets.length === 0) return [];
    const startMs = Date.parse(`${dateRange.start}T00:00:00.000Z`);
    const endMs = Date.parse(`${dateRange.end}T23:59:59.999Z`);
    const counts = new Map<string, number>(buckets.map((bucket) => [bucket.key, 0]));
    const addStamp = (stamp: number | null) => {
      if (stamp === null || stamp < startMs || stamp > endMs) return;
      const key = monthKeyFromStamp(stamp);
      if (!counts.has(key)) return;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    };

    if (activeMetric === 'Usuarios') {
      for (const profile of publicProfiles) addStamp(parseTimestamp(profile.created_at));
    } else if (activeMetric === 'Tracks') {
      for (const track of TRACKS_DATA) addStamp(parseTimestamp(track.release_date, true));
    } else if (activeMetric === 'Registros') {
      for (const entry of CHANGELOG_DATA) addStamp(parseTimestamp(entry.date, true));
    } else {
      for (const score of rangeScores) addStamp(parseTimestamp(score.created_at));
    }

    return buckets.map((bucket) => ({ label: bucket.label, value: counts.get(bucket.key) ?? 0 }));
  }, [activeMetric, dateRange, publicProfiles, rangeScores]);

  // Posición global real del usuario seleccionado en el buscador.
  useEffect(() => {
    const userId = selectedUser?.id;
    if (!userId) {
      setSelectedRank(null);
      return;
    }
    let alive = true;
    setSelectedRank(null);
    fetch(`/api/profile/global-rank?userId=${encodeURIComponent(userId)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: unknown) => {
        if (!alive) return;
        const rank = Number((payload as { rank?: unknown } | null)?.rank);
        setSelectedRank(Number.isFinite(rank) && rank > 0 ? rank : null);
      })
      .catch(() => {
        if (alive) setSelectedRank(null);
      });
    return () => {
      alive = false;
    };
  }, [selectedUser?.id]);

  useEffect(() => {
    if (!selectedUser?.id) { setBlocked(false); return; }
    let alive = true;
    void (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;
        const response = await fetch(`/api/relations/block?targetId=${encodeURIComponent(selectedUser.id)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok || !alive) return;
        const payload = await response.json().catch(() => ({}));
        if (alive) setBlocked(Boolean(payload.blocked));
      } catch {
        /* silencio: el bloqueo no debe romper stats */
      }
    })();
    return () => { alive = false; };
  }, [selectedUser?.id]);

  const handleSearch = async () => {
    const cleanSearch = search.replace(/\s/g, '').replace('@', '');
    if (!cleanSearch) return;
    
    setIsSearching(true);
    const { data } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, level, xp, high_score, highest_score, games_played, accuracy, max_multiplier, total_playtime_minutes, role, email_verified')
      .ilike('username', `%${cleanSearch}%`)
      .limit(5);
    
    setSearchResults(data || []);
    const ids = (data ?? []).map((row: { id: string }) => row.id);
    if (ids.length > 0) {
      const response = await fetch(`/api/presence?users=${ids.map(encodeURIComponent).join(',')}&website=muzicmania`, { cache: 'no-store' });
      const presence = (await response.json().catch(() => ({}))) as { presences?: Record<string, { status: PresenceStatus; device: 'desktop' | 'mobile' | 'tablet' | 'other'; client: 'web' | 'launcher' }> };
      setPresenceMap(presence.presences ?? {});
    }
    setIsSearching(false);
  };

  const resetSearch = () => {
    setSearch('');
    setSearchResults([]);
    setSelectedUser(null);
    setStatusFilter([]);
  };

  const filteredSearchResults = useMemo(
    () => searchResults.filter((user) => statusFilter.length === 0 || statusFilter.includes(presenceMap[user.id]?.status ?? 'offline')),
    [searchResults, statusFilter, presenceMap],
  );

  const sectionVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6 } }
  };

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto px-6 pt-12 pb-32 space-y-20">
        
        {/* --- HEADER --- */}
        <motion.header id="hero" initial="hidden" animate="visible" variants={sectionVariants} className="relative space-y-8 pt-12">
          <div className="flex flex-col items-center gap-1 text-center">
             <div className="flex items-center gap-6 group">
                <div className="w-12 h-12 text-neon-green flex items-center justify-center">
                   {I.stats}
                </div>
                <h1 className="text-5xl md:text-8xl font-header font-black uppercase tracking-tighter leading-none transition-all group-hover:tracking-normal bg-gradient-to-r from-neon-blue via-neon-green to-neon-blue bg-clip-text text-transparent [-webkit-text-stroke:1px_black]">
                  {t.pages.stats.statsTitle}
                </h1>
             </div>
             <p className="text-neon-blue font-black tracking-[0.5em] uppercase text-[10px] md:text-xs">
               {t.pages.stats.regionalSync}
             </p>
             {debug.features.simulatedAnalytics && <DebugTag label="SIMULADO" />}
          </div>
        </motion.header>

           {/* SEARCH BAR - GREEN & BLUE STYLE */}
           <div className="relative max-w-2xl mx-auto group">
              <div className="absolute -inset-1 bg-gradient-to-r from-neon-blue via-neon-green to-neon-blue rounded-[3rem] blur-xl opacity-10 group-hover:opacity-30 transition-opacity" />
              <div className="relative flex items-center bg-black/60 backdrop-blur-2xl border-2 border-neon-blue/20 rounded-[2.5rem] p-2 pl-8 pr-4 shadow-2xl group-focus-within:border-neon-green/50 transition-all">
                 <span className="text-2xl font-header font-black text-neon-green mr-1">@</span>
                 <input 
                    value={search}
                    onChange={(e) => setSearch(e.target.value.replace(/\s/g, ''))}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    placeholder="USERNAME_SIN_ESPACIOS" 
                    className="flex-1 bg-transparent border-none outline-none text-white font-header font-bold text-xl tracking-widest placeholder:text-white/5"
                 />
                 <button onClick={handleSearch} className="w-12 h-12 bg-neon-blue/20 text-neon-blue rounded-full flex items-center justify-center hover:bg-neon-green hover:text-black transition-all active:scale-90">
                    {I.search}
                 </button>
              </div>

              {/* SEARCH RESULTS DROPDOWN */}
              <AnimatePresence>
                 {searchResults.length > 0 && (
                   <motion.div 
                     initial={{ opacity: 0, y: 10 }}
                     animate={{ opacity: 1, y: 0 }}
                     exit={{ opacity: 0, y: 10 }}
                     className="absolute top-full left-0 w-full mt-4 bg-doc-dark border-2 border-neon-blue/30 rounded-[2.5rem] overflow-hidden z-50 shadow-2xl backdrop-blur-3xl"
                   >
                      <div className="p-4 border-b border-white/5 flex flex-wrap justify-between items-center gap-2 px-8">
                         <span className="text-[10px] font-black text-neon-green uppercase tracking-widest">{t.pages.stats.networkMatches}</span>
                         <div className="flex flex-wrap items-center gap-1">
                           {([
                             { id: 'active' as PresenceStatus, label: 'Activo' },
                             { id: 'dnd' as PresenceStatus, label: 'No molestar' },
                             { id: 'offline' as PresenceStatus, label: 'Desconectado' },
                           ]).map((option) => (
                             <button
                               key={option.id}
                               type="button"
                               onClick={() => setStatusFilter((prev) => prev.includes(option.id) ? prev.filter((value) => value !== option.id) : [...prev, option.id])}
                               className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition-all ${statusFilter.includes(option.id) ? 'border-neon-blue/50 bg-neon-blue/15 text-neon-blue' : 'border-white/10 bg-white/5 text-white/35'}`}
                             >
                               {option.label}
                             </button>
                           ))}
                           {statusFilter.length > 0 && (
                             <button type="button" onClick={() => setStatusFilter([])} className="rounded-lg border border-white/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/35 hover:text-white">
                               Todos
                             </button>
                           )}
                         </div>
                         <button onClick={resetSearch} className="text-white/20 hover:text-neon-red transition-colors">{I.refresh}</button>
                      </div>
                      {filteredSearchResults.map((user) => (
                        <button 
                          key={user.id} 
                          onClick={() => { setSelectedUser(user); setSearchResults([]); }}
                          className="w-full flex items-center gap-6 p-6 hover:bg-neon-blue/10 border-b border-white/5 last:border-0 transition-all text-left group"
                        >
                           <div className="relative w-12 h-12 shrink-0">
                              <div className="w-12 h-12 rounded-full border-2 border-neon-blue p-1">
                                 {user.avatar_url ? <ProfileAvatar src={user.avatar_url} alt={`Avatar de ${user.display_name}`} width={48} height={48} className="w-full h-full rounded-full object-cover text-neon-cyan" /> : <div className="w-full h-full rounded-full bg-white/5" />}
                              </div>
                              <PresenceBadge
                                status={presenceMap[user.id]?.status ?? 'offline'}
                                device={presenceMap[user.id]?.device}
                                client={presenceMap[user.id]?.client}
                                size={14}
                                className="absolute bottom-0 right-0"
                              />
                           </div>
                           <div className="flex-1">
                              <h4 className="text-lg font-header font-black text-white group-hover:text-neon-green transition-colors italic">{user.display_name}</h4>
                              <p className="text-[9px] text-neon-blue font-black tracking-widest">@{user.username}</p>
                           </div>
                           <div className="px-4 py-2 bg-black/40 rounded-xl border border-white/5 group-hover:border-neon-green/30 transition-all">
                              <span className="text-[10px] font-black text-white italic uppercase">{t.pages.stats.viewStats}</span>
                           </div>
                        </button>
                      ))}
                   </motion.div>
                 )}
                 {search && searchResults.length === 0 && !isSearching && selectedUser === null && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute top-full left-0 w-full mt-4 text-center p-8 bg-black/60 rounded-[2.5rem] border border-neon-red/20">
                       <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] mb-4">{t.pages.stats.noCitizens}</p>
                       <button onClick={resetSearch} className="px-6 py-3 bg-neon-blue/10 border border-neon-blue/30 rounded-xl text-[9px] font-black text-neon-blue hover:bg-neon-blue hover:text-black transition-all">{t.pages.stats.resetSearch}</button>
                    </motion.div>
                 )}
              </AnimatePresence>
            </div>

        {/* --- TABS --- */}
        <div className="flex justify-center gap-4">
{[
              { id: 'global', label: 'Global', icon: I.stats, color: 'green' },
              { id: 'server', label: 'Servidor', icon: I.server, color: 'blue' },
              { id: 'user', label: 'Mis Estadísticas', icon: I.lock, color: 'blue' }
            ].map((tab) => (
             <button 
               key={tab.id}
               onClick={() => setActiveTab(tab.id)}
               className={`flex items-center gap-4 px-10 py-4 rounded-2xl font-header font-black uppercase tracking-[0.2em] transition-all border-2 ${activeTab === tab.id ? `bg-neon-${tab.color} text-black border-neon-${tab.color} shadow-neon-${tab.color}/30` : 'bg-black border-white/5 text-white/30 hover:border-white/20'}`}
             >
               <div className="w-5 h-5">{tab.icon}</div>
               {tab.label}
             </button>
           ))}
        </div>

        {/* --- MAIN CONTENT AREA --- */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
           
           {/* LEFT PANEL: FILTERS & GLOBAL STATS */}
           <div className="lg:col-span-8 space-y-12">
              
              <AnimatePresence mode="wait">
                 {activeTab === 'global' && (
                   <motion.div key="global" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="space-y-12">
                      
                      {/* DATE & METRIC SELECTORS */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                         <div className="bg-doc-dark border border-white/10 p-8 rounded-[3rem] flex items-center justify-between">
                            <div className="flex items-center gap-4">
                               <div className="w-10 h-10 text-neon-green drop-shadow-neon-green">{I.calendar}</div>
                               <span className="font-header font-black uppercase tracking-widest text-lg italic">Fecha</span>
                            </div>
                            <div className="flex items-center gap-3 bg-black/60 p-2 rounded-2xl border border-white/5">
                               <input type="date" value={dateRange.start} onChange={(e) => setDateRange({...dateRange, start: e.target.value})} className="bg-transparent text-white font-bold uppercase text-[9px] outline-none" />
                               <div className="w-2 h-px bg-white/20" />
                               <input type="date" value={dateRange.end} onChange={(e) => setDateRange({...dateRange, end: e.target.value})} className="bg-transparent text-white font-bold uppercase text-[9px] outline-none" />
                            </div>
                         </div>

                         <div className="bg-doc-dark border border-white/10 p-8 rounded-[3rem] flex flex-col sm:flex-row items-center justify-between gap-6">
                            <div className="flex items-center gap-4">
                               <div className="w-10 h-10 text-neon-blue drop-shadow-neon-blue">{I.zap}</div>
                               <span className="font-header font-black uppercase tracking-widest text-lg italic">{t.pages.stats.masterFilter}</span>
                            </div>
                            <div className="flex flex-wrap gap-3 justify-center">
                               {['Usuarios', 'Tracks', 'Puntajes', 'Registros'].map(m => (
                                 <button 
                                   key={m} 
                                   onClick={() => setActiveMetric(m)} 
                                   className={`px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg ${activeMetric === m ? 'bg-neon-green text-black shadow-neon-green/20 scale-105' : 'bg-black text-white/40 border border-white/5 hover:border-neon-blue/40'}`}
                                 >
                                   {m}
                                 </button>
                               ))}
                            </div>
                         </div>
                      </div>

                       {/* MAIN CHART */}
                       <div className="bg-doc-dark border-2 border-white/5 p-12 rounded-[4rem] relative overflow-hidden group shadow-2xl">
                          <div className="absolute top-0 right-0 w-80 h-80 bg-neon-green/5 rounded-full blur-[100px]" />
                          <div className="relative z-10 space-y-10">
                             <h2 className="text-4xl font-header font-black text-white italic uppercase tracking-tighter">{t.pages.stats.transmissionAnalysis}</h2>
                             
                             <div className="h-80 w-full bg-black/40 rounded-[3rem] border border-white/5 p-6">
                                <ResponsiveContainer width="100%" height="100%">
                                  <BarChart data={chartData}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                    <XAxis dataKey="label" stroke="rgba(255,255,255,0.3)" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }} />
                                    <YAxis stroke="rgba(255,255,255,0.3)" tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }} />
                                    <Tooltip 
                                      contentStyle={{ backgroundColor: '#0a0a0a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px' }}
                                      itemStyle={{ color: '#00ffa3' }}
                                      labelStyle={{ color: 'rgba(255,255,255,0.7)' }}
                                    />
                                    <Bar dataKey="value" fill="url(#colorBar)" radius={[8, 8, 0, 0]} />
                                    <defs>
                                      <linearGradient id="colorBar" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#00d4ff" stopOpacity={0.8}/>
                                        <stop offset="95%" stopColor="#00ffa3" stopOpacity={0.4}/>
                                      </linearGradient>
                                    </defs>
                                  </BarChart>
                                </ResponsiveContainer>
                             </div>
                          </div>
                       </div>

                      {/* STATS GRID - GREEN/BLUE */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                         {([
                           { label: 'Jugadores Activos', value: displayCounts.activePlayers.toString(), color: 'green' },
                           { label: 'Canciones Hoy', value: displayCounts.todaySongs.toString(), color: 'blue' },
                           { label: 'Cambios Log', value: displayCounts.changes.toString(), color: 'green' },
                           { label: 'Multiplicador', value: formatMultiplier(displayCounts.maxMultiplier), color: 'blue', hint: `Promedio real: ${formatMultiplier(displayCounts.avgMultiplier)}` },
                           { label: 'Cuentas Totales', value: displayCounts.users.toString(), color: 'green' },
                           { label: 'Récords Máximos', value: displayCounts.records.toString(), color: 'blue' },
                           { label: 'Tiempo Total', value: formatHours(displayCounts.totalPlaytimeMinutes), color: 'green' },
                           { label: 'Tracks en Red', value: displayCounts.tracks.toString(), color: 'blue' },
                         ] as Array<{ label: string; value: string; color: string; hint?: string }>).map((m, i) => (
                           <div key={i} title={m.hint} className={`bg-doc-dark border border-white/5 p-6 rounded-3xl text-center space-y-2 hover:border-neon-${m.color}/40 transition-all shadow-xl`}>
                              <p className="text-[8px] font-black text-gray-600 uppercase tracking-widest">{m.label}</p>
                              <h4 className={`text-2xl font-header font-black text-neon-${m.color}`}>{m.value}</h4>
                           </div>
                         ))}
                      </div>
                   </motion.div>
                 )}

                 {activeTab === 'server' && (
                    <motion.div key="server" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-12">
                       <div className="flex flex-col items-center gap-4 text-center">
                          <h2 className="text-4xl font-header font-black text-white uppercase italic tracking-tighter">{t.pages.stats.regionalNode}</h2>
                          <p className="text-neon-green font-black uppercase text-[10px] tracking-[0.5em] opacity-40">{t.pages.stats.singleInstance}</p>
                       </div>
                       
                       <div className="flex flex-col items-center justify-center gap-4">
                          {serverHealth.length === 0 && (
                            <p className="rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-8 text-center text-sm text-white/40">
                              Sin datos reales de nodos. No se muestran métricas simuladas.
                            </p>
                          )}
                          {serverHealth.map((srv, i) => {
                            const status = String(srv.status ?? '').toLowerCase();
                            const online = status === 'online';
                            const load = Math.min(100, Math.max(0, toNumber(srv.load_percent)));
                            const latency = srv.latency_ms == null ? null : toNumber(srv.latency_ms);
                            return (
                            <div key={srv.id ?? i} className="max-w-xl w-full bg-doc-dark border-4 border-neon-blue/20 p-12 rounded-[4rem] space-y-10 relative overflow-hidden group">
                               <div className={`absolute top-0 right-0 w-3 h-full ${online ? 'bg-neon-green animate-pulse shadow-[0_0_20px_rgba(0,255,0,0.3)]' : 'bg-neon-red/60'}`} />
                               <div className="flex justify-between items-start">
                                  <div className="space-y-1">
                                     <h3 className="text-4xl font-header font-black text-white uppercase italic">{srv.region}</h3>
                                     <p className="text-[10px] text-white/20 font-black tracking-widest">ID: {srv.id}</p>
                                  </div>
                                  <Badge status={srv.status} />
                               </div>
                               <div className="space-y-4">
                                  <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                                     <span className="text-white/40">Carga del nodo</span>
                                     <span className={online ? 'text-neon-green font-black' : 'text-neon-red font-black'}>{load}%</span>
                                  </div>
                                  <div className="h-4 bg-black rounded-full overflow-hidden border border-white/5 p-1">
                                     <motion.div initial={{ width: 0 }} animate={{ width: `${load}%` }} className="h-full bg-gradient-to-r from-neon-blue to-neon-green rounded-full shadow-neon-blue" />
                                  </div>
                                </div>
                               <div className="grid grid-cols-2 gap-6 pt-6 border-t border-white/5">
                                  <div className="space-y-1">
                                     <p className="text-[8px] text-gray-600 font-black uppercase tracking-widest">{t.pages.stats.netLatency}</p>
                                     <p className="text-3xl font-header font-black text-neon-green">{latency === null ? '---' : `${latency}ms`}</p>
                                  </div>
                                  <div className="space-y-1">
                                     <p className="text-[8px] text-gray-600 font-black uppercase tracking-widest">{t.pages.stats.supabaseSync}</p>
                                     <p className={`text-3xl font-header font-black ${online ? 'text-white' : 'text-neon-red'}`}>{status ? (online ? 'ACTIVA' : status.toUpperCase()) : '---'}</p>
                                  </div>
                               </div>
                            </div>
                            );
                          })}
                       </div>
                    </motion.div>
                 )}

                 {activeTab === 'user' && !session && (
                    <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="py-40 text-center space-y-10 bg-black/40 border-2 border-neon-green/20 rounded-[4rem] backdrop-blur-xl">
                       <div className="w-24 h-24 bg-neon-green/10 border-2 border-neon-green rounded-full flex items-center justify-center mx-auto text-neon-green animate-pulse">
                          <div className="w-12 h-12">{I.lock}</div>
                       </div>
                       <h3 className="text-4xl font-header font-black text-white uppercase italic tracking-tighter">{t.pages.stats.syncRequired}</h3>
                       <Link href="/login" className="inline-block">
                          <Button className="!bg-neon-blue !text-black !rounded-2xl px-12 h-16 font-header font-black uppercase tracking-widest italic">{t.pages.stats.loginBtn}</Button>
                       </Link>
                    </motion.div>
                 )}

                 {activeTab === 'user' && session && (
                    <motion.div key="user-stats" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
                       <div className="bg-doc-dark border border-white/10 p-8 rounded-[3rem] space-y-6">
                          <div className="flex items-center gap-4">
                             <div className="w-10 h-10 text-neon-green">{I.users}</div>
                             <div>
                                <h2 className="font-header font-black uppercase tracking-widest text-lg italic">Mis Estadísticas</h2>
                                <p className="text-[10px] font-black uppercase tracking-widest text-white/40">Datos reales de tu cuenta</p>
                             </div>
                          </div>
                          {ownProfile ? (
                             <>
                                <div className="flex items-center gap-4 rounded-2xl border border-white/5 bg-black/40 p-4">
                                   <div className="relative w-16 h-16 shrink-0 rounded-full border-2 border-neon-green p-1">
                                      {ownProfile.avatar_url ? (
                                         <ProfileAvatar src={ownProfile.avatar_url} alt={`Avatar de ${ownProfile.display_name ?? ownProfile.username ?? 'jugador'}`} width={64} height={64} className="w-full h-full rounded-full object-cover text-neon-cyan" />
                                      ) : (
                                         <div className="w-full h-full rounded-full bg-white/5 flex items-center justify-center text-neon-green font-header font-black text-2xl italic">
                                            {String(ownProfile.display_name ?? ownProfile.username ?? '?').charAt(0).toUpperCase()}
                                         </div>
                                      )}
                                   </div>
                                   <div className="min-w-0">
                                      <h3 className="truncate text-xl font-header font-black text-white italic tracking-tighter">{ownProfile.display_name ?? ownProfile.username}</h3>
                                      <p className="text-neon-blue font-black text-[10px] tracking-[0.4em]">@{ownProfile.username}</p>
                                   </div>
                                </div>
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                   <StatBox label={t.pages.stats.attrMaxScore} value={profileMaxScore(ownProfile).toLocaleString('es-VE')} color="green" />
                                   <StatBox label="Partidas" value={Number(ownProfile.games_played ?? 0).toLocaleString('es-VE')} color="blue" />
                                   <StatBox label="Precisión" value={`${toNumber(ownProfile.accuracy).toFixed(1)}%`} color="green" />
                                   <StatBox label="Rango" value={`#${ownRank ?? '---'}`} color="blue" />
                                   <StatBox label={t.pages.stats.attrMult} value={formatMultiplier(ownProfile.max_multiplier)} color="green" />
                                   <StatBox label="Tiempo" value={formatHours(ownProfile.total_playtime_minutes)} color="blue" />
                                </div>
                                {ownProfile.username && (
                                   <Link href={`/profile/@${encodeURIComponent(String(ownProfile.username))}`} className="inline-flex items-center gap-2 rounded-2xl border border-neon-blue/30 bg-neon-blue/10 px-6 py-3 text-[10px] font-black uppercase tracking-widest text-neon-blue transition hover:bg-neon-blue hover:text-black">
                                      Ver mi perfil
                                   </Link>
                                )}
                             </>
                          ) : (
                             <p className="rounded-2xl border border-white/10 bg-white/[0.02] px-6 py-8 text-center text-sm text-white/40">
                                Cargando estadísticas de tu cuenta…
                             </p>
                          )}
                       </div>
                    </motion.div>
                 )}
              </AnimatePresence>

           </div>

           {/* RIGHT PANEL: USER DETAIL */}
           <div className="lg:col-span-4">
              <AnimatePresence mode="wait">
                 {selectedUser ? (
                    <motion.div key="selected" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-doc-dark border-4 border-neon-green/30 rounded-[4rem] p-10 space-y-10 sticky top-12 shadow-[0_0_80px_rgba(0,255,0,0.1)]">
                       <div className="text-center space-y-6">
                          <div className="relative w-32 h-32 mx-auto">
                             <div className="absolute inset-0 bg-neon-green rounded-full blur-2xl opacity-20" />
                             <div className="relative w-full h-full rounded-full border-4 border-neon-green p-1 bg-black">
                                {selectedUser.avatar_url ? (
                                   <ProfileAvatar src={selectedUser.avatar_url} alt={`Avatar de ${selectedUser.display_name}`} width={120} height={120} className="w-full h-full rounded-full object-cover text-neon-cyan" />
                                ) : (
                                   <div className="w-full h-full rounded-full bg-white/5 flex items-center justify-center text-neon-green font-header font-black text-5xl italic">
                                      {selectedUser.display_name.charAt(0)}
                                   </div>
                                )}
                             </div>
                          </div>
                          <div className="space-y-1">
                             <h3 className="text-3xl font-header font-black text-white italic tracking-tighter">{selectedUser.display_name}</h3>
                             <p className="text-neon-blue font-black text-[10px] tracking-[0.4em]">@{selectedUser.username}</p>
                          </div>
                       </div>

                       <div className="grid grid-cols-2 gap-4">
                          <StatBox label={t.pages.stats.attrMaxScore} value={profileMaxScore(selectedUser) > 0 ? profileMaxScore(selectedUser).toLocaleString('es-VE') : '---'} color="green" />
                          <StatBox label="Rango" value={`#${selectedRank ?? '---'}`} color="blue" />
                          <StatBox label={t.pages.stats.attrMult} value={formatMultiplier(selectedUser.max_multiplier)} color="green" />
                          <StatBox label="Tiempo" value={formatHours(selectedUser.total_playtime_minutes)} color="blue" />
                       </div>

                       <div className="space-y-3 pt-6 border-t border-white/5">
                          <div className="grid grid-cols-2 gap-3">
                             <ActionButton icon={I.friend} label="AMIGO" color="blue" onClick={() => { navigateInternal('/social'); }} />
                             <ActionButton icon={I.block} label={blocked ? 'DESBLOQUEAR' : 'BLOQUEAR'} color="red" onClick={() => { void (async () => {
                               const { data } = await supabase.auth.getSession();
                               const token = data.session?.access_token;
                               if (!token) { toast('Inicia sesion para bloquear usuarios.', 'error'); return; }
                               const response = await fetch('/api/relations/block', {
                                 method: blocked ? 'DELETE' : 'POST',
                                 headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                                 body: JSON.stringify({ targetId: selectedUser.id }),
                               });
                               if (!response.ok) { toast('No se pudo actualizar el bloqueo.', 'error'); return; }
                               setBlocked((value) => !value);
                               toast(blocked ? 'Usuario desbloqueado.' : 'Usuario bloqueado.', 'success');
                             })(); }} />
                             <ActionButton icon={I.report} label="DENUNCIAR" color="red" onClick={() => { navigateInternal(`/support?report=${encodeURIComponent(selectedUser.username)}&kind=profile`); }} />
                             <ActionButton icon={I.share} label="COMPARTIR" color="blue" onClick={() => {
                               const url = `${window.location.origin}/profile/@${encodeURIComponent(selectedUser.username)}`;
                               void navigator.clipboard.writeText(url).then(
                                 () => toast('Enlace del perfil copiado.', 'success'),
                                 () => toast('No se pudo copiar el enlace.', 'error'),
                               );
                             }} />
                          </div>
                          <div className="grid grid-cols-1 gap-4 pt-4">
                             <button onClick={() => navigator.clipboard.writeText(selectedUser.id)} className="w-full h-16 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-between px-8 text-white/40 hover:text-white hover:bg-white/10 transition-all text-[11px] font-black uppercase tracking-widest group">
                                <span className="opacity-50">{t.pages.stats.uuidLabel}</span>
                                <div className="flex items-center gap-3">
                                   <span className="text-white font-mono">{selectedUser.id.slice(0,8)}...</span>
                                   <div className="w-5 h-5 group-hover:scale-110 transition-transform">{I.copy}</div>
                                </div>
                             </button>
                             <button onClick={() => navigator.clipboard.writeText(selectedUser.username)} className="w-full h-16 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-between px-8 text-white/40 hover:text-white hover:bg-white/10 transition-all text-[11px] font-black tracking-widest group">
                                <span className="opacity-50">{t.pages.stats.usernameLabel}</span>
                                <div className="flex items-center gap-3">
                                   <span className="text-white font-mono">{selectedUser.username}</span>
                                   <div className="w-5 h-5 group-hover:scale-110 transition-transform">{I.copy}</div>
                                </div>
                             </button>
                          </div>
                       </div>
                    </motion.div>
                 ) : (
                    <div className="bg-black/20 border-2 border-dashed border-white/5 rounded-[4rem] p-16 text-center space-y-6 opacity-30 sticky top-12">
                       <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto text-white/20">
                          {I.users}
                       </div>
                       <p className="text-[10px] font-black uppercase tracking-[0.4em] max-w-[12rem] mx-auto">{t.pages.stats.selectCitizen}</p>
                    </div>
                 )}
              </AnimatePresence>
           </div>
        </div>

        <QuickDocks />
      </div>
    </MainLayout>
  );
}

const Badge = ({ status }: { status: string }) => (
  <div className={`px-6 py-2 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-3 border ${status === 'online' ? 'bg-neon-green/10 text-neon-green border-neon-green/20' : 'bg-neon-red/10 text-neon-red border-neon-red/20'}`}>
    <div className={`w-2 h-2 rounded-full bg-current ${status === 'online' ? 'animate-pulse shadow-neon-green' : ''}`} />
    {status}
  </div>
);

const StatBox = ({ label, value, color }: { label: string, value: string, color: string }) => (
  <div className="bg-black/40 border border-white/5 p-5 rounded-2xl space-y-1 group hover:border-neon-blue/30 transition-all">
     <p className="text-[8px] font-black text-gray-600 uppercase tracking-widest">{label}</p>
     <p className={`text-xl font-header font-black italic text-neon-${color}`}>{value}</p>
  </div>
);

const ActionButton = ({ icon, label, color, onClick }: { icon: any, label: string, color: string, onClick?: () => void }) => (
  <button type="button" onClick={onClick} className={`flex items-center justify-center gap-3 px-4 py-3 bg-black border border-white/5 rounded-xl hover:border-neon-${color}/50 hover:bg-neon-${color}/5 transition-all group`}>
     <div className={`w-4 h-4 text-neon-${color} group-hover:scale-110 transition-transform`}>{icon}</div>
     <span className="text-[9px] font-black uppercase tracking-widest text-white/60 group-hover:text-white">{label}</span>
  </button>
);