'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import Link from 'next/link';
import { usePageTitle } from '@/lib/usePageTitle';
import { DebugTag, Icon, IconSelect, ProfileAvatar, useDebugMode } from '@ciszu/ui';
import { useT } from '@/hooks/useT';
import { useSeasonT } from '@/lib/seasonI18n';
import { TRACKS_DATA } from '@/data/tracks';
import { albumCover, trackCover } from '@/utils/musicAssets';
import { supabase } from '@/config/supabase';
import { RankedEmblemBadge } from '@/components/ranked/RankedProgressModal';
import { RANKED_FORMATS, formatForMode, divisionMeta } from '@/lib/ranked/rankedSystem';

const LEADERBOARD_TAG_STYLE: Record<string, { cls: string; label: string; icon: string }> = {
  owner: { cls: 'border-fuchsia-300/70 bg-fuchsia-500/25 text-fuchsia-50', label: 'OWNER', icon: 'crown' },
  admin: { cls: 'border-violet-300/70 bg-violet-500/25 text-violet-50', label: 'ADMIN', icon: 'sparkles' },
  mod: { cls: 'border-orange-300/70 bg-orange-500/25 text-orange-50', label: 'MOD', icon: 'shield' },
  staff: { cls: 'border-emerald-300/70 bg-emerald-500/25 text-emerald-50', label: 'STAFF', icon: 'shield' },
  vip: { cls: 'border-amber-300/70 bg-amber-400/25 text-amber-50', label: 'VIP', icon: 'star' },
  premium: { cls: 'border-amber-300/70 bg-amber-400/25 text-amber-50', label: 'PREMIUM', icon: 'sparkles' },
  business: { cls: 'border-sky-300/70 bg-sky-500/25 text-sky-50', label: 'BUSINESS', icon: 'star' },
  verified: { cls: 'border-cyan-300/70 bg-cyan-500/25 text-cyan-50', label: 'VERIFICADO', icon: 'check' },
  bot: { cls: 'border-violet-300/70 bg-violet-500/25 text-violet-50', label: 'BOT', icon: 'robot' },
  anticheat: { cls: 'border-rose-300/70 bg-rose-500/25 text-rose-50', label: 'ANTICHEAT', icon: 'eye' },
  test: { cls: 'border-slate-300/70 bg-slate-400/25 text-slate-50', label: 'TEST', icon: 'terminal' },
};
const LEADERBOARD_TAG_FALLBACK = { cls: 'border-white/40 bg-white/15 text-white', icon: 'medal' };

// --- Local decorative icons (headers only) ---
const I = {
  trophy: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2z"/></svg>,
  search: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>,
  arrowLeft: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><path d="m15 18-6-6 6-6"/></svg>,
  arrowRight: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><path d="m9 18 6-6-6-6"/></svg>,
  sort: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}><path d="M7 15l5 5 5-5"/><path d="M7 9l5-5 5 5"/></svg>,
};

interface LeaderboardEntry {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string;
  highest_score: number;
  max_multiplier: number;
  accuracy: number;
  total_playtime_minutes: number;
  tracks_created: number;
  level: number;
  xp: number;
  wins: number;
  losses: number;
  games_played: number;
  period_games?: number;
  season_xp?: number;
  season_level?: number;
  historical_xp?: number;
  historical_level?: number;
  current_season_key?: string;
  rankKey: string;
  rankName: string;
  tags?: string[];
  badges: Array<{ id: string; name: string; icon: string; level: number; style: string }>;
}

type ScopeType = 'global' | 'album' | 'track';

const ALBUM_OPTIONS = Array.from(new Set(TRACKS_DATA.map((track) => track.album)));

function SortIcon({ name }: { name: string }) {
  return <Icon name={name} size={14} className="text-current" />;
}

function ScopeCoverThumb({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  if (!src || failed) {
    return (
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.04] text-white/35">
        <Icon name="music" size={14} />
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className="h-8 w-8 shrink-0 rounded-lg border border-white/10 bg-white/[0.04] object-cover"
      onError={() => setFailed(true)}
    />
  );
}

export default function LeaderboardPage() {
  const t = useT();
  const { t: st } = useSeasonT();
  const debug = useDebugMode();
  usePageTitle('LEADERBOARD');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('highest_score');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [xpMode, setXpMode] = useState<'current' | 'historical'>('current');
  const [period, setPeriod] = useState('all');
  const [modality, setModality] = useState('all');
  const [rankedSystem, setRankedSystem] = useState<'general' | 'ranked' | 'casual'>('general');
  const [rankedModes, setRankedModes] = useState<string[]>([]);
  const [rankedStyles, setRankedStyles] = useState<string[]>([]);
  const [rankedEntries, setRankedEntries] = useState<Array<Record<string, any>>>([]);
  const [rankedLoading, setRankedLoading] = useState(false);
  const [speedFilter, setSpeedFilter] = useState('all');
  const [scope, setScope] = useState<ScopeType>('global');
  const [scopeValues, setScopeValues] = useState<string[]>([]);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [scopeQuery, setScopeQuery] = useState('');
  const [communityLevels, setCommunityLevels] = useState<Array<{
    id: string;
    title: string;
    artist?: string | null;
    track_id?: string | null;
    cover_url?: string | null;
    album?: { name?: string; cover_url?: string | null } | null;
    official?: boolean;
  }>>([]);
  const [communityAlbums, setCommunityAlbums] = useState<Array<{ id: string; name: string; cover_url?: string | null }>>([]);
  const scopeRef = useRef<HTMLDivElement | null>(null);

  const pageSize = 10;

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch('/api/levels?scope=public', { cache: 'no-store' }).then((res) => (res.ok ? res.json() : { levels: [] })).catch(() => ({ levels: [] })),
      fetch('/api/albums', { cache: 'no-store' }).then((res) => (res.ok ? res.json() : { albums: [] })).catch(() => ({ albums: [] })),
    ]).then(([levelsData, albumsData]) => {
      if (!alive) return;
      setCommunityLevels(Array.isArray(levelsData?.levels) ? levelsData.levels : []);
      setCommunityAlbums(Array.isArray(albumsData?.albums) ? albumsData.albums : []);
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!scopeOpen) setScopeQuery('');
  }, [scopeOpen]);

  useEffect(() => {
    if (!scopeOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (scopeRef.current && !scopeRef.current.contains(event.target as Node)) setScopeOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setScopeOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [scopeOpen]);

  const displayEntries = useMemo(() => {
    if (!debug.features.placeholders) return entries;
    const local = debug.placeholders.map((placeholder) => ({
      id: placeholder.id,
      username: placeholder.username,
      display_name: placeholder.name,
      avatar_url: '',
      highest_score: placeholder.score,
      max_multiplier: 100 + Math.round(placeholder.rating * 20),
      accuracy: Math.min(100, 90 + placeholder.rating),
      total_playtime_minutes: 60 + Math.round(placeholder.balance / 100),
      tracks_created: 0,
      level: 1,
      xp: placeholder.balance || 0,
      season_xp: 0,
      season_level: 0,
      historical_xp: placeholder.balance || 0,
      historical_level: 0,
      wins: 0,
      losses: 0,
      games_played: 0,
      rankKey: 'wood',
      rankName: 'Wood',
      badges: [],
    })) as LeaderboardEntry[];
    return [...local, ...entries];
  }, [debug.features.placeholders, debug.placeholders, entries]);

  const fetchLeaderboard = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        sortBy,
        sortDir,
        search,
        period,
        modality,
        scope,
        speed: speedFilter,
      });
      if (scope !== 'global' && scopeValues.length > 0) {
        params.set('values', scopeValues.join(','));
      }
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      const res = await fetch(`/api/leaderboard?${params.toString()}`, {
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!res.ok) throw new Error(`Leaderboard ${res.status}`);
      const { data, count } = await res.json();
      if (Array.isArray(data)) setEntries(data as LeaderboardEntry[]);
      else setEntries([]);
      setTotalPages(Math.max(1, Math.ceil(Number(count ?? 0) / pageSize)));
    } catch {
      // el endpoint cacheado ya hace fallback a BD; aquí solo mantener estado
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, sortDir, search, period, modality, scope, scopeValues, speedFilter]);

  useEffect(() => {
    void fetchLeaderboard();
  }, [fetchLeaderboard]);

  useEffect(() => {
    if (rankedSystem === 'general') return;
    let alive = true;
    setRankedLoading(true);
    void (async () => {
      try {
        const params = new URLSearchParams({ system: rankedSystem, limit: '50' });
        if (rankedModes.length > 0) params.set('modes', rankedModes.join(','));
        if (rankedStyles.length > 0) params.set('styles', rankedStyles.join(','));
        const response = await fetch(`/api/ranked/leaderboard?${params.toString()}`, { cache: 'no-store' });
        if (!response.ok) throw new Error('ranked_leaderboard');
        const body = await response.json() as { data?: Array<Record<string, any>> };
        if (alive) setRankedEntries(Array.isArray(body.data) ? body.data : []);
      } catch {
        if (alive) setRankedEntries([]);
      } finally {
        if (alive) setRankedLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [rankedSystem, rankedModes, rankedStyles]);

  useEffect(() => {
    if (sortBy === 'season_xp' || sortBy === 'season_level') setXpMode('current');
    if (sortBy === 'historical_xp' || sortBy === 'historical_level') setXpMode('historical');
  }, [sortBy]);

  const modalityOptions = [
    { value: 'all', label: t.pages.misc.lbAll, icon: <SortIcon name="globe" /> },
    { value: 'easy', label: t.pages.misc.lbModalityEasy, icon: <SortIcon name="star" /> },
    { value: 'normal', label: t.pages.misc.lbModalityNormal, icon: <SortIcon name="target" /> },
    { value: 'hard', label: t.pages.misc.lbModalityHard, icon: <SortIcon name="flame" /> },
    { value: 'expert', label: t.pages.misc.lbModalityExpert, icon: <SortIcon name="trophy" /> },
    { value: 'unclassified', label: 'Sin clasificar', icon: <SortIcon name="star" /> },
  ];

  const periodOptions = [
    { value: 'all', label: t.pages.misc.lbPeriodAll, icon: <SortIcon name="globe" /> },
    { value: 'daily', label: t.pages.misc.lbPeriodDaily, icon: <SortIcon name="sun" /> },
    { value: 'weekly', label: t.pages.misc.lbPeriodWeekly, icon: <SortIcon name="calendar" /> },
    { value: 'monthly', label: t.pages.misc.lbPeriodMonthly, icon: <SortIcon name="timer" /> },
    { value: 'yearly', label: t.pages.misc.lbPeriodYearly, icon: <SortIcon name="clock" /> },
  ];

  const speedOptions = [
    { value: 'all', label: 'Todas las velocidades', icon: <SortIcon name="zap" /> },
    { value: 'slow', label: 'Velocidad lenta', icon: <SortIcon name="clock" /> },
    { value: 'normal', label: 'Velocidad normal', icon: <SortIcon name="zap" /> },
    { value: 'fast', label: 'Velocidad rápida', icon: <SortIcon name="flame" /> },
  ];

  const sortOptions = [
    { value: 'highest_score', label: t.pages.misc.lbSortScore, icon: <SortIcon name="trophy" /> },
    { value: 'accuracy', label: t.pages.misc.lbSortAccuracy, icon: <SortIcon name="target" /> },
    { value: 'max_multiplier', label: t.pages.misc.lbSortCombo, icon: <SortIcon name="flame" /> },
    { value: 'total_playtime_minutes', label: t.pages.misc.lbSortTime, icon: <SortIcon name="clock" /> },
    { value: 'xp', label: t.pages.misc.lbSortXp, icon: <SortIcon name="star" /> },
    { value: 'season_xp', label: `${st('xp')} · ${st('leaderboardCurrent')}`, icon: <SortIcon name="star" /> },
    { value: 'season_level', label: `${st('level')} · ${st('leaderboardCurrent')}`, icon: <SortIcon name="star" /> },
    { value: 'historical_xp', label: `${st('xp')} · ${st('leaderboardHistorical')}`, icon: <SortIcon name="clock" /> },
    { value: 'historical_level', label: `${st('level')} · ${st('leaderboardHistorical')}`, icon: <SortIcon name="clock" /> },
    { value: 'wins', label: t.pages.misc.lbSortWins, icon: <SortIcon name="check" /> },
    { value: 'losses', label: t.pages.misc.lbSortLosses, icon: <SortIcon name="close" /> },
  ];

  const albumScopeValues = useMemo(() => {
    const names = new Set<string>(ALBUM_OPTIONS);
    for (const album of communityAlbums) if (album.name?.trim()) names.add(album.name.trim());
    for (const level of communityLevels) names.add(level.album?.name?.trim() || 'Álbum no declarado');
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [communityAlbums, communityLevels]);

  const trackScopeValues = useMemo(() => {
    const official = TRACKS_DATA.map((track) => track.id);
    const community = communityLevels.map((level) => `community_${level.id}`);
    return [...official, ...community];
  }, [communityLevels]);

  const scopeOptions = scope === 'album' ? albumScopeValues : trackScopeValues;
  const scopeCoverFor = (value: string): string => {
    if (scope === 'track') {
      if (value.startsWith('community_')) {
        const id = value.slice('community_'.length);
        const level = communityLevels.find((entry) => entry.id === id);
        if (level?.cover_url) return level.cover_url;
        if (level?.album?.cover_url) return level.album.cover_url;
        const baseTrack = level?.track_id ? TRACKS_DATA.find((track) => track.id === level.track_id) : null;
        return baseTrack ? (baseTrack.cover_url || trackCover(baseTrack.id)) : '';
      }
      const track = TRACKS_DATA.find((entry) => entry.id === value);
      return track ? (track.cover_url || trackCover(track.id)) : '';
    }
    if (scope === 'album') {
      const album = communityAlbums.find((entry) => entry.name === value);
      if (album?.cover_url) return album.cover_url;
      if (value === 'Álbum no declarado') return '';
      return albumCover(value);
    }
    return '';
  };
  const scopeTypeOptions: Array<{ id: ScopeType; label: string; icon: string }> = [
    { id: 'global', label: t.pages.misc.lbGlobal, icon: 'globe' },
    { id: 'album', label: t.pages.misc.lbAlbum, icon: 'archive' },
    { id: 'track', label: t.pages.misc.lbTrack, icon: 'music' },
  ];
  const selectedScopeLabel =
    scope === 'global'
      ? t.pages.misc.lbGlobal
      : scope === 'album'
        ? `${t.pages.misc.lbAlbum}${scopeValues.length ? ` (${scopeValues.length})` : ''}`
        : `${t.pages.misc.lbTrack}${scopeValues.length ? ` (${scopeValues.length})` : ''}`;

  const changeScopeType = (next: ScopeType) => {
    setScope(next);
    setScopeValues([]);
    setPage(1);
  };

  const toggleScopeValue = (value: string) => {
    setScopeValues((prev) => (prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]));
    setPage(1);
  };

  const getRankColor = (index: number) => {
    const globalIndex = (page - 1) * pageSize + index;
    if (globalIndex === 0) return 'neon-yellow';
    if (globalIndex === 1) return 'neon-blue';
    if (globalIndex === 2) return 'neon-orange';
    return 'white/40';
  };

  const scopeValueLabel = (value: string) => {
    if (scope === 'album') return value;
    const track = TRACKS_DATA.find((item) => item.id === value);
    if (track) return track.name;
    if (value.startsWith('community_')) {
      const level = communityLevels.find((item) => `community_${item.id}` === value);
      if (level) return `${level.title}${level.artist ? ` · ${level.artist}` : ''} (Comunidad)`;
    }
    return value;
  };

  const scopeNeedle = scopeQuery.trim().toLowerCase();
  const filteredScopeOptions = scopeNeedle
    ? scopeOptions.filter((value) => `${scopeValueLabel(value)} ${value}`.toLowerCase().includes(scopeNeedle))
    : scopeOptions;

  const sectionVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6 } },
  };

  return (
    <MainLayout>
      <div className="max-w-7xl mx-auto px-6 pt-12 pb-32 space-y-20">
        {/* --- HERO --- */}
        <motion.header id="hero" initial="hidden" animate="visible" variants={sectionVariants} className="relative space-y-8 pt-12">
          <div className="flex flex-col items-center gap-1 text-center">
            <div className="flex items-center gap-6 group">
              <div className="w-12 h-12 text-neon-yellow flex items-center justify-center">{I.trophy}</div>
              <h1 className="text-4xl md:text-8xl font-header font-black uppercase tracking-tighter leading-none transition-all group-hover:tracking-normal bg-gradient-to-r from-neon-yellow via-white to-neon-orange bg-clip-text text-transparent [-webkit-text-stroke:1px_black]">
                {t.pages.leaderboard.title}
              </h1>
            </div>
            <p className="text-neon-yellow font-black tracking-[0.5em] uppercase text-[10px] md:text-xs">
              {t.pages.leaderboard.subtitle}
            </p>
          </div>
        </motion.header>

        {/* SEARCH BAR - PREMIUM STYLE */}
        <div className="relative max-w-2xl mx-auto group">
          <div className="absolute -inset-1 bg-gradient-to-r from-neon-yellow via-neon-blue to-neon-orange rounded-[3rem] blur-xl opacity-10 group-hover:opacity-40 transition-opacity duration-500" />
          <div className="relative flex items-center bg-black/80 backdrop-blur-3xl border-2 border-white/10 rounded-[2.5rem] p-2 pl-8 pr-4 shadow-2xl">
            <span className="text-2xl font-header font-black text-neon-yellow mr-1">@</span>
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value.replace(/\s/g, ''));
                setPage(1);
              }}
              placeholder={t.pages.misc.phFindUser}
              aria-label={t.pages.misc.phFindUser}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="flex-1 bg-transparent border-none outline-none text-white font-header font-bold text-xl normal-case tracking-normal placeholder:text-white/20"
            />
            <button
              type="button"
              onClick={() => void fetchLeaderboard()}
              aria-label={t.pages.misc.phFindUser}
              className="w-14 h-14 bg-white/5 text-white/40 rounded-full flex items-center justify-center hover:bg-neon-yellow hover:text-black transition-all"
            >
              <div className="w-6 h-6">{I.search}</div>
            </button>
          </div>
        </div>

        {/* --- FILTER DOCK --- */}
        <motion.section initial="hidden" animate="visible" variants={sectionVariants} className="bg-doc-dark border border-white/10 p-8 rounded-[3.5rem] shadow-2xl backdrop-blur-3xl relative z-30 overflow-visible group">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-neon-yellow via-neon-blue to-neon-orange opacity-30 rounded-t-[3.5rem]" />

          <div className="mb-8 rounded-3xl border border-white/10 bg-black/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-300/80">Clasificación competitiva</p>
                <p className="mt-0.5 text-[9px] font-bold uppercase tracking-widest text-white/40">Ranked y Casual tienen sistemas y filtros propios.</p>
              </div>
              <div className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-black/50 p-1">
                {([
                  ['general', 'General', 'globe'],
                  ['ranked', 'Ranked', 'trophy'],
                  ['casual', 'Casual', 'heart'],
                ] as const).map(([value, label, icon]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => { setRankedSystem(value); setRankedModes([]); setRankedStyles([]); }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[9px] font-black uppercase tracking-widest transition ${
                      rankedSystem === value
                        ? value === 'ranked'
                          ? 'bg-fuchsia-400/20 text-fuchsia-100'
                          : value === 'casual'
                            ? 'bg-emerald-400/15 text-emerald-200'
                            : 'bg-white/10 text-white'
                        : 'text-white/35 hover:text-white'
                    }`}
                  >
                    <Icon name={icon} size={12} /> {label}
                  </button>
                ))}
              </div>
            </div>
            {rankedSystem !== 'general' && (
              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-[8px] font-black uppercase tracking-widest text-white/35">Modos (multiselección)</p>
                  <div className="flex flex-wrap gap-1">
                    {RANKED_FORMATS.map((format) => {
                      const active = rankedModes.includes(format.id);
                      return (
                        <button
                          key={format.id}
                          type="button"
                          onClick={() => setRankedModes((current) => active ? current.filter((item) => item !== format.id) : [...current, format.id])}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[7px] font-black uppercase tracking-widest transition ${active ? 'border-cyan-300/55 bg-cyan-400/15 text-cyan-100' : 'border-white/10 bg-white/[0.02] text-white/40 hover:text-white'}`}
                        >
                          <Icon name={format.icon} size={10} /> {format.label}
                        </button>
                      );
                    })}
                    {rankedModes.length > 0 && (
                      <button type="button" onClick={() => setRankedModes([])} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/35 hover:text-white"><Icon name="close" size={9} /> Todos</button>
                    )}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[8px] font-black uppercase tracking-widest text-white/35">Estilo (multiselección)</p>
                  <div className="flex flex-wrap gap-1">
                    {([
                      ['pvp', 'PVP', 'target', '#22d3ee'],
                      ['team', 'TEAM', 'users', '#a855f7'],
                      ['ffa', 'FFA', 'flame', '#f59e0b'],
                    ] as const).map(([value, label, icon, color]) => {
                      const active = rankedStyles.includes(value);
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setRankedStyles((current) => active ? current.filter((item) => item !== value) : [...current, value])}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest transition ${active ? 'bg-white/10 text-white' : 'border-white/10 bg-white/[0.02] text-white/40 hover:text-white'}`}
                          style={active ? { borderColor: `${color}99`, color } : undefined}
                        >
                          <Icon name={icon} size={10} /> {label}
                        </button>
                      );
                    })}
                    {rankedStyles.length > 0 && (
                      <button type="button" onClick={() => setRankedStyles([])} className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/35 hover:text-white"><Icon name="close" size={9} /> Todos</button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-8">
            <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-5">
                <div className="w-12 h-12 text-neon-yellow drop-shadow-neon-yellow">{I.trophy}</div>
                <div className="space-y-0.5">
                  <span className="font-header font-black uppercase tracking-[0.2em] text-xl italic text-white">{t.pages.misc.lbFilter}</span>
                  <p className="text-[9px] text-white/20 font-black uppercase tracking-widest">{t.pages.misc.lbSync}</p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-end justify-center gap-4">
                {/* FILTRO 1: MODALIDAD */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[8px] font-black uppercase tracking-widest text-white/30">{t.pages.misc.lbModality}</span>
                  <IconSelect
                    value={modality}
                    onChange={(value) => {
                      setModality(value);
                      setPage(1);
                    }}
                    ariaLabel={t.pages.misc.lbModality}
                    options={modalityOptions}
                    searchable
                    searchPlaceholder={t.nav.search}
                  />
                </div>

                {/* FILTRO 2: VELOCIDAD */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[8px] font-black uppercase tracking-widest text-white/30">Velocidad</span>
                  <IconSelect
                    value={speedFilter}
                    onChange={(value) => {
                      setSpeedFilter(value);
                      setPage(1);
                    }}
                    ariaLabel="Filtrar por velocidad"
                    options={speedOptions}
                    searchable
                    searchPlaceholder={t.nav.search}
                  />
                </div>

                {/* FILTRO 3: TIEMPO */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[8px] font-black uppercase tracking-widest text-white/30">{t.pages.misc.lbTime}</span>
                  <IconSelect
                    value={period}
                    onChange={(value) => {
                      setPeriod(value);
                      setPage(1);
                    }}
                    ariaLabel={t.pages.misc.lbTime}
                    options={periodOptions}
                    searchable
                    searchPlaceholder={t.nav.search}
                  />
                </div>

                {/* FILTRO 3: ALCANCE MULTI-SELECT */}
                <div className="flex flex-col gap-1.5 relative" ref={scopeRef}>
                  <span className="text-[8px] font-black uppercase tracking-widest text-white/30">{t.pages.misc.lbScope}</span>
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={scopeOpen}
                    aria-label={t.pages.misc.lbScope}
                    title={t.pages.misc.lbScopeHint}
                    onClick={() => setScopeOpen((prev) => !prev)}
                    className="inline-flex min-h-9 items-center justify-between gap-2 rounded-full border border-white/10 bg-black/40 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-white/80 outline-none transition hover:border-white/25"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon name={scope === 'album' ? 'archive' : scope === 'track' ? 'music' : 'globe'} size={14} />
                      {selectedScopeLabel}
                    </span>
                    <Icon name="arrow-back" size={11} className={`text-white/45 transition-transform ${scopeOpen ? 'rotate-90' : '-rotate-90'}`} />
                  </button>

                  {scopeOpen && (
                    <div className="absolute right-0 top-full z-[100] mt-2 w-80 max-w-[85vw] rounded-2xl border border-white/10 bg-[#0a0a14] p-3 shadow-2xl">
                      <div className="grid grid-cols-3 gap-1.5">
                        {scopeTypeOptions.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            onClick={() => changeScopeType(option.id)}
                            className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[9px] font-black uppercase tracking-widest transition ${
                              scope === option.id
                                ? 'border-neon-cyan bg-neon-cyan/15 text-neon-cyan'
                                : 'border-white/10 text-white/45 hover:border-white/25 hover:text-white'
                            }`}
                          >
                            <Icon name={option.icon} size={12} />
                            {option.label}
                          </button>
                        ))}
                      </div>

                      {scope === 'global' ? (
                        <p className="mt-3 text-center text-[9px] font-bold uppercase tracking-widest text-white/35">{t.pages.misc.lbScopeHint}</p>
                      ) : (
                        <>
                          <div className="relative mt-3">
                            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-white/35">
                              <Icon name="search" size={12} />
                            </span>
                            <input
                              value={scopeQuery}
                              onChange={(event) => setScopeQuery(event.target.value)}
                              placeholder={t.nav.search}
                              aria-label={t.nav.search}
                              className="w-full rounded-xl border border-white/10 bg-black/50 py-1.5 pl-8 pr-2 text-[10px] font-bold text-white outline-none placeholder:text-white/25 focus:border-neon-cyan/60"
                            />
                          </div>
                          <div className="mt-2 max-h-56 space-y-1 overflow-y-auto pr-1">
                            {filteredScopeOptions.map((value) => {
                              const checked = scopeValues.includes(value);
                              return (
                                <button
                                  key={value}
                                  type="button"
                                  onClick={() => toggleScopeValue(value)}
                                  aria-pressed={checked}
                                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-[10px] font-bold uppercase tracking-wide transition ${
                                    checked
                                      ? 'border-neon-cyan/50 bg-neon-cyan/10 text-neon-cyan'
                                      : 'border-white/5 text-white/55 hover:border-white/20 hover:text-white'
                                  }`}
                                >
                                  <span className="flex min-w-0 items-center gap-2">
                                    <ScopeCoverThumb src={scopeCoverFor(value)} alt={scopeValueLabel(value)} />
                                    <span className="truncate">{scopeValueLabel(value)}</span>
                                  </span>
                                  <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${checked ? 'border-neon-cyan bg-neon-cyan text-black' : 'border-white/20'}`}>
                                    {checked && <Icon name="check" size={10} />}
                                  </span>
                                </button>
                              );
                            })}
                            {filteredScopeOptions.length === 0 && (
                              <p className="rounded-lg border border-white/5 px-2.5 py-2 text-[9px] font-bold uppercase tracking-widest text-white/35">
                                {t.pages.misc.lbNoResults}
                              </p>
                            )}
                          </div>
                          {scopeValues.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setScopeValues([]);
                                setPage(1);
                              }}
                              className="mt-2 w-full rounded-lg border border-white/10 px-2 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/45 transition hover:border-neon-pink/40 hover:text-neon-pink"
                            >
                              {t.pages.misc.lbClearScope}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* FILTRO XP/NIVEL ACTUAL VS HISTÓRICO */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[8px] font-black uppercase tracking-widest text-white/30">{st('xpSource')}</span>
                  <div className="flex items-center gap-1 rounded-full border border-white/10 bg-black/40 p-1">
                    {([['current', st('xpCurrent')], ['historical', st('xpHistorical')]] as Array<['current' | 'historical', string]>).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          setXpMode(mode);
                          setSortBy(mode === 'current' ? 'season_xp' : 'historical_xp');
                          setPage(1);
                        }}
                        className={`rounded-full px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                          xpMode === mode ? 'bg-gradient-to-r from-neon-cyan/30 to-neon-purple/30 text-white' : 'text-white/40 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* ORDENAMIENTO (lista desplegable con icono por opción) */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-[8px] font-black uppercase tracking-widest text-white/30">{t.pages.misc.lbSortBy}</span>
                  <div className="flex items-center gap-2">
                    <IconSelect
                      value={sortBy}
                      onChange={(value) => {
                        setSortBy(value);
                        setPage(1);
                      }}
                      ariaLabel={t.pages.misc.lbSortBy}
                      options={sortOptions}
                      searchable
                      searchPlaceholder={t.nav.search}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
                        setPage(1);
                      }}
                      aria-label={sortDir === 'desc' ? t.pages.misc.lbSortDesc : t.pages.misc.lbSortAsc}
                      title={sortDir === 'desc' ? t.pages.misc.lbSortDesc : t.pages.misc.lbSortAsc}
                      className="flex h-9 items-center gap-2 rounded-full border border-white/10 bg-black/40 px-3 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:border-white/25 hover:text-white"
                    >
                      <div className={`w-3.5 h-3.5 transition-transform duration-500 ${sortDir === 'asc' ? 'rotate-180' : ''}`}>{I.sort}</div>
                      {sortDir === 'desc' ? t.pages.misc.lbSortDesc : t.pages.misc.lbSortAsc}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </motion.section>

        {/* --- RANKED / CASUAL GRID --- */}
        {rankedSystem !== 'general' && (
          <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-2">
              <div>
                <p className="text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-300/80">{rankedSystem === 'ranked' ? 'Leaderboard ranked' : 'Leaderboard casual'}</p>
                <h3 className="font-header text-2xl font-black uppercase italic tracking-tight text-white">
                  {rankedSystem === 'ranked' ? 'Ranked por temporada' : 'Casual · Beatz ganados'}
                </h3>
              </div>
              <p className="text-[8px] font-bold uppercase tracking-widest text-white/35">
                {rankedSystem === 'ranked' ? 'Copas, división, tier y winrate por modo/estilo' : 'Victorias y Beatz acumulados en salas casual'}
              </p>
            </div>
            {rankedLoading ? (
              <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="h-20 animate-pulse rounded-[2rem] border border-white/5 bg-doc-dark/40" />)}</div>
            ) : rankedEntries.length === 0 ? (
              <div className="rounded-[2rem] border border-white/5 bg-doc-dark/60 p-10 text-center">
                <Icon name={rankedSystem === 'ranked' ? 'trophy' : 'heart'} size={28} className="mx-auto mb-2 text-white/20" />
                <p className="font-header text-lg font-black uppercase italic text-white/55">
                  {rankedSystem === 'ranked' ? 'Aún no hay jugadores colocados en ranked con estos filtros.' : 'Aún no hay partidas casuales registradas con estos filtros.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {rankedEntries.map((entry, index) => {
                  const format = formatForMode(entry.mode_key);
                  const meta = divisionMeta(entry.division);
                  const isRanked = rankedSystem === 'ranked';
                  const username = entry.username || '';
                  const name = entry.display_name || username || 'Jugador';
                  const winrate = Number(entry.matches ?? 0) > 0 ? Math.round((Number(entry.wins ?? 0) / Number(entry.matches ?? 0)) * 100) : 0;
                  return (
                    <Link
                      key={`${rankedSystem}:${entry.user_id}`}
                      href={username ? `/profile/@${encodeURIComponent(username)}` : `/profile/${entry.user_id}`}
                      className="block"
                    >
                      <div
                        className="flex flex-wrap items-center gap-3 rounded-[2rem] border-2 border-white/5 bg-doc-dark p-4 transition hover:border-white/20 md:flex-nowrap md:p-5"
                        style={index < 3 && isRanked ? { borderColor: `${meta.color}66` } : undefined}
                      >
                        <div className="w-10 shrink-0 text-center font-header text-2xl font-black italic text-white/25 md:text-3xl" style={index < 3 && isRanked ? { color: meta.color } : undefined}>
                          {String(entry.rank ?? index + 1).padStart(2, '0')}
                        </div>
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          {entry.avatar_url ? (
                            <ProfileAvatar src={entry.avatar_url} alt={`Avatar de ${name}`} width={48} height={48} className="h-12 w-12 rounded-2xl border-2 border-white/10 object-cover" />
                          ) : (
                            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border-2 border-white/10 bg-black font-header text-xl font-black text-white/40">{String(name).charAt(0).toUpperCase()}</span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-header text-base font-black uppercase italic tracking-tight text-white md:text-xl">{name}</p>
                            <p className="truncate text-[8px] font-black uppercase tracking-[0.25em] text-white/25">@{username || 'usuario'} · {format.label}</p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {isRanked ? (
                                <RankedEmblemBadge division={entry.division} tier={entry.tier} mode={entry.mode_key} unranked={false} size="sm" />
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-200"><Icon name="heart" size={9} /> Casual</span>
                              )}
                              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/40"><Icon name={format.icon} size={9} className="mr-1 inline" /> {format.style.toUpperCase()}</span>
                            </div>
                          </div>
                        </div>
                        <div className="grid shrink-0 grid-cols-4 gap-2 text-center">
                          <div className="min-w-[4.5rem] rounded-xl border border-white/10 bg-black/30 px-2 py-1.5">
                            <p className="text-[6px] font-black uppercase tracking-widest text-white/30">{isRanked ? 'Copas' : 'Beatz'}</p>
                            <p className="font-header text-lg font-black text-white">{Number(entry.points ?? 0).toLocaleString('es-VE')}</p>
                          </div>
                          <div className="min-w-[4rem] rounded-xl border border-white/10 bg-black/30 px-2 py-1.5">
                            <p className="text-[6px] font-black uppercase tracking-widest text-white/30">Victorias</p>
                            <p className="font-header text-lg font-black text-emerald-300">{Number(entry.wins ?? 0)}</p>
                          </div>
                          <div className="min-w-[4rem] rounded-xl border border-white/10 bg-black/30 px-2 py-1.5">
                            <p className="text-[6px] font-black uppercase tracking-widest text-white/30">Derrotas</p>
                            <p className="font-header text-lg font-black text-rose-300">{Number(entry.losses ?? 0)}</p>
                          </div>
                          <div className="min-w-[4rem] rounded-xl border border-white/10 bg-black/30 px-2 py-1.5">
                            <p className="text-[6px] font-black uppercase tracking-widest text-white/30">Winrate</p>
                            <p className="font-header text-lg font-black text-cyan-200">{winrate}%</p>
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </motion.section>
        )}

        {/* --- LEADERBOARD GRID --- */}
        <motion.section initial="hidden" animate="visible" variants={sectionVariants} className={rankedSystem === 'general' ? 'space-y-6' : 'hidden'}>
          <div className="hidden md:grid grid-cols-12 gap-3 px-8 text-[10px] font-black uppercase tracking-[0.3em] text-white/20 mb-4">
            <div className="col-span-1 text-center">{t.pages.misc.lbRank}</div>
            <div className="col-span-4">{t.pages.misc.lbUser}</div>
            <div className="col-span-2 text-right">{t.pages.misc.lbScore}</div>
            <div className="col-span-1 text-right">{xpMode === 'current' ? st('xpCurrent') : st('xpHistorical')}</div>
            <div className="col-span-1 text-right">{t.pages.misc.lbWins}</div>
            <div className="col-span-1 text-right">{t.pages.misc.lbLosses}</div>
            <div className="col-span-2 text-right">{t.pages.misc.lbAccuracy}</div>
          </div>

          <div className="space-y-4">
            <AnimatePresence mode="popLayout">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-28 bg-doc-dark/40 border border-white/5 rounded-[2.5rem] animate-pulse" />
                ))
              ) : displayEntries.length === 0 ? (
                <div className="rounded-[2.5rem] border border-white/5 bg-doc-dark/60 p-12 text-center">
                  <p className="font-header text-xl font-black uppercase italic tracking-tight text-white/60">{t.pages.misc.lbNoResults}</p>
                </div>
              ) : (
                displayEntries.map((entry, index) => {
                  const isPlaceholder = entry.id.startsWith('ph_');
                  const rankColor = getRankColor(index);
                  const isTop3 = (page - 1) * pageSize + index < 3;
                  const hours = Math.floor(entry.total_playtime_minutes / 60);

                  return (
                    <Link href={isPlaceholder ? '/leaderboard' : `/profile/@${encodeURIComponent(entry.username)}`} key={entry.id}>
                      <motion.div
                        layout
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        transition={{ delay: index * 0.05 }}
                        className={`grid grid-cols-12 gap-3 p-6 md:p-8 items-center bg-doc-dark border-2 transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer group rounded-[2.5rem] ${isTop3 ? `border-${rankColor}/40 shadow-[0_0_50px_rgba(255,255,255,0.05)]` : 'border-white/5 hover:border-white/20'}`}
                      >
                        {/* RANK */}
                        <div className={`col-span-2 md:col-span-1 text-center font-header font-black text-2xl md:text-4xl italic tracking-tighter ${isTop3 ? `text-${rankColor} drop-shadow-${rankColor}` : 'text-white/20'}`}>
                          {((page - 1) * pageSize + index + 1).toString().padStart(2, '0')}
                        </div>

                        {/* USER */}
                        <div className="col-span-10 md:col-span-4 flex items-center gap-4 min-w-0">
                          <div className={`relative w-12 h-12 md:w-16 md:h-16 shrink-0 rounded-2xl p-1 bg-black border-2 transition-all group-hover:rotate-6 ${isTop3 ? `border-${rankColor}` : 'border-white/10'}`}>
                            {entry.avatar_url ? (
                              <ProfileAvatar src={entry.avatar_url} alt={`Avatar de ${entry.display_name}`} width={64} height={64} className="rounded-xl object-cover w-full h-full text-neon-cyan" />
                            ) : (
                              <div className={`w-full h-full rounded-xl flex items-center justify-center font-header font-black text-2xl ${isTop3 ? `text-${rankColor}` : 'text-white/20'}`}>
                                {entry.display_name.charAt(0)}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <h4 className="flex items-center gap-2 truncate text-lg md:text-2xl font-header font-black text-white uppercase italic tracking-tighter group-hover:text-neon-cyan transition-colors">
                              {entry.display_name}
                              {isPlaceholder && <DebugTag />}
                            </h4>
                            <p className="text-[10px] text-white/20 font-black uppercase tracking-[0.3em] truncate">@{entry.username}</p>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {(entry.tags || []).map((tag) => {
                                const normalized = String(tag || '').toLowerCase();
                                const style = LEADERBOARD_TAG_STYLE[normalized] ?? {
                                  ...LEADERBOARD_TAG_FALLBACK,
                                  label: normalized ? normalized.toUpperCase() : 'TAG',
                                };
                                return (
                                  <span
                                    key={tag}
                                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest shadow-sm ${style.cls}`}
                                  >
                                    <Icon name={style.icon} size={10} className="shrink-0" /> {style.label}
                                  </span>
                                );
                              })}
                              <span className="rounded-full border border-white/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/40">{entry.rankName || 'Wood'} · LV {entry.level || 1}</span>
                              <span title={t.pages.misc.lbSortCombo} className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-neon-pink/80">
                                <Icon name="flame" size={10} /> x{entry.max_multiplier}
                              </span>
                              <span title={t.pages.misc.lbSortTime} className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/45">
                                <Icon name="clock" size={10} /> {hours}H
                              </span>
                              {(entry.badges || []).slice(0, 3).map((badge) => (
                                <span key={badge.id} title={`${badge.name} · Nivel ${badge.level}`} className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/45">
                                  <Icon name={badge.icon || 'medal'} size={10} /> {badge.level}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* SCORE */}
                        <div className={`col-span-4 md:col-span-2 text-right font-header font-black text-2xl md:text-3xl italic tracking-tighter ${isTop3 ? `text-${rankColor}` : 'text-white'}`}>
                          {entry.highest_score.toLocaleString()}
                        </div>

                        {/* XP actual o histórico */}
                        <div className="col-span-3 md:col-span-1 text-right font-mono text-neon-purple font-black text-sm md:text-base">
                          {xpMode === 'current'
                            ? Number(entry.season_xp ?? 0).toLocaleString()
                            : Number(entry.historical_xp ?? 0).toLocaleString()}
                          <span className="block text-[7px] font-sans font-black uppercase tracking-widest text-white/35">
                            {st('level')} {xpMode === 'current' ? (entry.season_level ?? 0) : (entry.historical_level ?? 0)}
                          </span>
                        </div>

                        {/* WINS */}
                        <div className="col-span-2 md:col-span-1 text-right font-mono text-emerald-400 font-black text-sm md:text-base">
                          {entry.wins.toLocaleString()}
                        </div>

                        {/* LOSSES */}
                        <div className="col-span-3 md:col-span-1 text-right font-mono text-rose-400 font-black text-sm md:text-base">
                          {entry.losses.toLocaleString()}
                        </div>

                        {/* ACCURACY */}
                        <div className="col-span-12 md:col-span-2 text-right space-y-1.5">
                          <span className={`text-xl md:text-2xl font-header font-black italic tracking-tighter drop-shadow-neon-cyan ${entry.accuracy >= 99 ? 'text-white' : 'text-neon-cyan'}`}>
                            {entry.accuracy.toFixed(1)}%
                          </span>
                          <div className="w-full h-2 bg-black/60 rounded-full overflow-hidden border border-white/5 relative">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(100, Math.max(0, entry.accuracy))}%` }}
                              className="h-full"
                              style={{
                                background: 'linear-gradient(90deg, #ff0000, #ff7f00, #ffff00, #00ff00, #0000ff, #4b0082, #8b00ff)',
                                backgroundSize: '200% 100%',
                              }}
                            />
                          </div>
                        </div>
                      </motion.div>
                    </Link>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </motion.section>

        {/* --- PAGINATION --- */}
        <div className={`${rankedSystem === 'general' ? 'flex' : 'hidden'} justify-center items-center gap-4 md:gap-6 pt-12`}>
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            aria-label="Página anterior"
            className="w-14 h-14 md:w-16 md:h-16 rounded-[2rem] bg-doc-dark border border-white/5 flex items-center justify-center text-white/20 hover:text-white hover:border-white/20 transition-all disabled:opacity-20 disabled:cursor-not-allowed"
          >
            <div className="w-7 h-7 md:w-8 md:h-8">{I.arrowLeft}</div>
          </button>

          <div className="flex gap-2 md:gap-3 bg-doc-dark/50 p-2 md:p-3 rounded-[2.5rem] border border-white/5 backdrop-blur-xl">
            {Array.from({ length: Math.min(5, totalPages) }).map((_, i) => {
              const pNum = i + 1;
              return (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  className={`w-11 h-11 md:w-14 md:h-14 rounded-2xl font-header font-black text-lg md:text-xl transition-all ${page === pNum ? 'bg-white text-black shadow-2xl scale-110' : 'bg-black/40 text-white/20 hover:text-white'}`}
                >
                  {pNum.toString().padStart(2, '0')}
                </button>
              );
            })}
            {totalPages > 5 && <span className="px-4 flex items-center text-white/10 font-black">...</span>}
            {totalPages > 5 && (
              <button
                type="button"
                onClick={() => setPage(totalPages)}
                className={`w-11 h-11 md:w-14 md:h-14 rounded-2xl font-header font-black text-lg md:text-xl transition-all ${page === totalPages ? 'bg-white text-black' : 'bg-black/40 text-white/20'}`}
              >
                {totalPages.toString().padStart(2, '0')}
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            aria-label="Página siguiente"
            className="w-14 h-14 md:w-16 md:h-16 rounded-[2rem] bg-doc-dark border border-white/5 flex items-center justify-center text-white/20 hover:text-white hover:border-white/20 transition-all disabled:opacity-20 disabled:cursor-not-allowed"
          >
            <div className="w-7 h-7 md:w-8 md:h-8">{I.arrowRight}</div>
          </button>
        </div>

        <QuickDocks />
      </div>
    </MainLayout>
  );
}
