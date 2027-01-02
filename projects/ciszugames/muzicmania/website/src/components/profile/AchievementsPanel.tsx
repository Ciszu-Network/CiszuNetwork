'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon, Modal, BookPager, useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { announceClaimRewards, type ClaimRewardClaim } from '@/lib/economy/claimRewards';
import { navigateInternal } from '@/lib/embedNav';

export interface AchievementClaim {
  id: string;
  level: number;
  status: 'pending' | 'claimed';
  rewards: { beatz?: number; tag?: string; itemSlug?: string; itemSlugs?: string[]; rarity?: string };
  created_at?: string | null;
  claimed_at?: string | null;
}

export interface AchievementItem {
  id: string;
  category: string;
  categoryIcon: string;
  name: string;
  description: string;
  icon: string;
  kind: string;
  level: number;
  maxLevel: number | null;
  infinite: boolean;
  progress: number;
  nextThreshold: number | null;
  obtainedAt: string | null;
  title: string;
  levelDescription: string;
  style: string;
  owners: number;
  total: number;
  percent: number;
  rarity: { key: string; label: string };
  levels: Array<Record<string, unknown>>;
  providers: string[];
  rewards: Record<string, unknown>;
  currentReward: { beatz?: number; tag?: string; rarity?: string } | null;
  nextReward: { beatz?: number; tag?: string; rarity?: string } | null;
  pending: number;
  pendingLevels: number[];
  claims: AchievementClaim[];
}

interface BadgesPayload {
  badges?: AchievementItem[];
  favorites?: string[];
  totalPlayers?: number;
  pendingTotal?: number;
  pendingByBadge?: Record<string, number>;
  unlockedTotal?: number;
  totalBadges?: number;
  bot?: boolean;
}

const RARITY_STYLES: Record<string, { label: string; className: string; glow: string; icon: string }> = {
  mythic: { label: 'Mítica', className: 'border-fuchsia-400/60 bg-fuchsia-500/15 text-fuchsia-200', glow: 'shadow-[0_0_30px_-12px_rgba(217,70,239,0.9)]', icon: 'sparkles' },
  legendary: { label: 'Legendaria', className: 'border-amber-300/60 bg-amber-400/15 text-amber-100', glow: 'shadow-[0_0_30px_-12px_rgba(251,191,36,0.9)]', icon: 'crown' },
  epic: { label: 'Épica', className: 'border-violet-400/55 bg-violet-500/15 text-violet-200', glow: 'shadow-[0_0_24px_-14px_rgba(139,92,246,0.9)]', icon: 'sparkles' },
  rare: { label: 'Rara', className: 'border-cyan-400/50 bg-cyan-500/12 text-cyan-200', glow: 'shadow-[0_0_22px_-14px_rgba(34,211,238,0.9)]', icon: 'star' },
  uncommon: { label: 'Poco común', className: 'border-emerald-400/45 bg-emerald-500/10 text-emerald-200', glow: '', icon: 'medal' },
  common: { label: 'Común', className: 'border-white/20 bg-white/5 text-white/60', glow: '', icon: 'medal' },
};

const STYLE_GRADIENTS: Record<string, string> = {
  cyan: 'from-cyan-400/30 to-blue-500/10 text-cyan-300',
  blue: 'from-blue-400/30 to-indigo-500/10 text-blue-300',
  purple: 'from-violet-400/30 to-fuchsia-500/10 text-violet-300',
  pink: 'from-pink-400/30 to-rose-500/10 text-pink-300',
  gold: 'from-amber-400/30 to-orange-500/10 text-amber-300',
  green: 'from-emerald-400/30 to-teal-500/10 text-emerald-300',
  legendary: 'from-fuchsia-400/30 via-amber-400/20 to-cyan-400/20 text-amber-200',
};

const SAFE_ICONS = new Set(['add','archive','bell','bolt','briefcase','calendar','camera','certificates','check','clock','close','comment','copy','crown','dice','download','edit','envelope','eye','faq','favorite','flag','flame','gamepad','gift','globe','group','heart','help','history','home','image','info','key','lightbulb','lock','logout','mail','medal','menu','message','money','monitor','music','palette','pause','people','person','phone','play','rocket','search','security','settings','share','shield','smartphone','sparkles','star','support','target','team','ticket','timer','trophy','update','user','users','verified','warning','wifi']);

function safeIcon(name: string | null | undefined, fallback = 'medal') {
  const value = String(name ?? '').trim();
  return SAFE_ICONS.has(value) ? value : fallback;
}

const CATEGORY_ICON_FALLBACK: Record<string, string> = {
  'Creación': 'rocket',
  'Cuenta': 'user',
  'Exclusivo': 'gift',
  'Juego': 'gamepad',
  'Rango': 'crown',
  'Social': 'people',
  'Temporada': 'trophy',
  'Música': 'music',
  'Staff': 'shield',
  'Colección': 'archive',
};

const PROVIDERS: Array<{ id: string; label: string; short: string; className: string; icon: 'play' | 'apple' }> = [
  { id: 'google_play', label: 'Google Play Games', short: 'Google Play Games', className: 'border-emerald-300/35 bg-emerald-400/10 text-emerald-200', icon: 'play' },
  { id: 'app_store', label: 'App Store', short: 'App Store', className: 'border-sky-300/35 bg-sky-400/10 text-sky-200', icon: 'apple' },
];

function ProviderBadge({ provider, compact = false }: { provider: string; compact?: boolean }) {
  const meta = PROVIDERS.find((entry) => entry.id === provider);
  if (!meta) return null;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border font-black uppercase tracking-widest ${meta.className} ${compact ? 'px-1.5 py-0.5 text-[6px]' : 'px-2 py-1 text-[7px]'}`}>
      {meta.icon === 'play' ? (
        <svg viewBox="0 0 24 24" width={compact ? 8 : 10} height={compact ? 8 : 10} fill="currentColor" aria-hidden="true"><path d="M4 3.5v17c0 .8.9 1.3 1.6.9l13.2-8.5c.6-.4.6-1.3 0-1.7L5.6 2.6C4.9 2.2 4 2.7 4 3.5Z" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" width={compact ? 9 : 11} height={compact ? 9 : 11} fill="currentColor" aria-hidden="true"><path d="M16.5 12.5c0-2.4 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-1-3.4-1-1.7 0-3.4 1-4.3 2.5-1.8 3.2-.5 8 1.3 10.6.9 1.3 1.9 2.7 3.3 2.6 1.3-.1 1.8-.8 3.4-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-3 1.5-3.1-.1 0-2.9-1.1-3.1-4.2ZM14 4.9c.7-.9 1.2-2.1 1.1-3.3-1 .1-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.2 1.1.1 2.3-.6 3-1.5Z" /></svg>
      )}
      {compact ? meta.short : meta.label}
    </span>
  );
}

function IconGlyph({ name, size = 13 }: { name: string; size?: number }) {
  return <Icon name={safeIcon(name)} size={size} />;
}

function DropFilter({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string; icon?: string; color?: string }>;
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const active = options.find((option) => option.value === value) ?? options[0];
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((next) => !next)}
        className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-[9px] font-black uppercase tracking-widest transition ${open ? 'border-cyan-300/60 bg-cyan-400/10 text-cyan-100' : 'border-white/10 bg-black/40 text-white/60 hover:border-white/25 hover:text-white'}`}
      >
        {active?.icon && <span style={{ color: active.color }}><IconGlyph name={active.icon} size={13} /></span>}
        <span className="text-white/35">{label}:</span>
        <span>{active?.label ?? value}</span>
        <svg viewBox="0 0 24 24" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`transition ${open ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-1.5 w-56 overflow-hidden rounded-2xl border border-white/15 bg-[#080b14]/98 p-1.5 shadow-2xl backdrop-blur-xl">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => { onChange(option.value); setOpen(false); }}
              className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[9px] font-black uppercase tracking-widest transition ${option.value === value ? 'bg-cyan-400/15 text-cyan-100' : 'text-white/55 hover:bg-white/5 hover:text-white'}`}
            >
              {option.icon && <span style={{ color: option.color }}><IconGlyph name={option.icon} size={13} /></span>}
              <span className="flex-1 truncate">{option.label}</span>
              {option.value === value && <Icon name="check" size={12} className="text-cyan-300" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

async function authedFetch(input: string, init: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return fetch(input, {
    ...init,
    cache: 'no-store',
    headers: {
      ...(init.headers ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

function BadgeEmblem({ badge, size = 'md', pending = 0 }: { badge: AchievementItem; size?: 'sm' | 'md' | 'lg'; pending?: number }) {
  const dims = size === 'sm' ? 'h-11 w-11' : size === 'lg' ? 'h-20 w-20' : 'h-14 w-14';
  const iconSize = size === 'sm' ? 17 : size === 'lg' ? 30 : 22;
  return (
    <span className={`relative flex ${dims} shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-gradient-to-br ${STYLE_GRADIENTS[badge.style] ?? STYLE_GRADIENTS.cyan}`}>
      <Icon name={safeIcon(badge.icon)} size={iconSize} />
      {badge.level > 0 && (
        <span className="absolute -right-1.5 -top-1.5 grid min-h-5 min-w-5 place-items-center rounded-full border border-black bg-black px-1 text-[8px] font-black text-white">
          {badge.level}
        </span>
      )}
      {pending > 0 && (
        <span className="absolute -bottom-1.5 -left-1.5 grid min-h-5 min-w-5 place-items-center rounded-full border-2 border-[#080b14] bg-red-600 px-1 text-[8px] font-black leading-none text-white shadow-[0_0_10px_rgba(220,38,38,0.9)]" title={`${pending} recompensa(s) por reclamar`}>
          {pending > 99 ? '99+' : pending}
        </span>
      )}
    </span>
  );
}

export default function AchievementsPanel({
  userId,
  isOwnProfile = false,
  compact = false,
  embedded = false,
  initialBadgeId = null,
  onSummaryChange,
}: {
  userId: string;
  isOwnProfile?: boolean;
  compact?: boolean;
  embedded?: boolean;
  initialBadgeId?: string | null;
  onSummaryChange?: (summary: { pendingTotal: number; unlockedTotal: number; totalBadges: number; pendingByBadge: Record<string, number> }) => void;
}) {
  const { toast } = useToast();
  const [payload, setPayload] = useState<BadgesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [rarity, setRarity] = useState('all');
  const [provider, setProvider] = useState('all');
  const [sort, setSort] = useState<'completion' | 'rarity' | 'level' | 'newest' | 'oldest' | 'name'>('completion');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(initialBadgeId);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [savingFavorite, setSavingFavorite] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [claimingAll, setClaimingAll] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const response = await authedFetch(`/api/badges/${encodeURIComponent(userId)}`);
      if (!response.ok) throw new Error('badges_load_failed');
      const data = (await response.json()) as BadgesPayload;
      setPayload(data);
      setFavorites(Array.isArray(data.favorites) ? data.favorites : []);
      const badges = Array.isArray(data.badges) ? data.badges : [];
      if (initialBadgeId) {
        const found = badges.find((badge) => badge.id === initialBadgeId);
        if (found) setSelectedId(found.id);
      }
      onSummaryChange?.({
        pendingTotal: Number(data.pendingTotal ?? 0),
        unlockedTotal: Number(data.unlockedTotal ?? 0),
        totalBadges: Number(data.totalBadges ?? badges.length),
        pendingByBadge: data.pendingByBadge ?? {},
      });
    } catch {
      if (!silent) toast('No se pudieron cargar los logros.', 'error');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [initialBadgeId, onSummaryChange, toast, userId]);

  useEffect(() => {
    void load();
    const onRefresh = () => { void load(true); };
    window.addEventListener('muzic:achievements-refresh', onRefresh);
    window.addEventListener('muzic:notifications-refresh', onRefresh);
    return () => {
      window.removeEventListener('muzic:achievements-refresh', onRefresh);
      window.removeEventListener('muzic:notifications-refresh', onRefresh);
    };
  }, [load]);

  const badges = useMemo(() => (Array.isArray(payload?.badges) ? payload.badges : []), [payload]);
  const categories = useMemo(() => Array.from(new Set(badges.map((badge) => badge.category))), [badges]);
  const selected = selectedId ? badges.find((badge) => badge.id === selectedId) ?? null : null;
  const pageSize = compact ? 6 : 12;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = badges.filter((badge) => {
      if (needle) {
        const haystack = [badge.name, badge.title, badge.description, badge.category, badge.rarity.label, ...(badge.providers ?? [])].join(' ').toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      if (category !== 'all' && badge.category !== category) return false;
      if (rarity !== 'all' && badge.rarity.key !== rarity) return false;
      if (provider !== 'all' && !badge.providers.includes(provider)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sort === 'rarity') return a.percent - b.percent || b.level - a.level;
      if (sort === 'level') return b.level - a.level || a.percent - b.percent;
      if (sort === 'newest') return Date.parse(b.obtainedAt ?? '') - Date.parse(a.obtainedAt ?? '');
      if (sort === 'oldest') return Date.parse(a.obtainedAt ?? '') - Date.parse(b.obtainedAt ?? '');
      if (sort === 'name') return a.name.localeCompare(b.name);
      const aDone = a.level > 0 && (a.maxLevel === null || a.level < a.maxLevel) ? 1 : a.level > 0 ? 0 : 2;
      const bDone = b.level > 0 && (b.maxLevel === null || b.level < b.maxLevel) ? 1 : b.level > 0 ? 0 : 2;
      if (aDone !== bDone) return aDone - bDone;
      if (a.pending > 0 && b.pending === 0) return -1;
      if (b.pending > 0 && a.pending === 0) return 1;
      const aProgress = a.maxLevel ? a.level / Math.max(1, a.maxLevel) : Math.min(1, a.progress / Math.max(1, a.nextThreshold ?? a.progress ?? 1));
      const bProgress = b.maxLevel ? b.level / Math.max(1, b.maxLevel) : Math.min(1, b.progress / Math.max(1, b.nextThreshold ?? b.progress ?? 1));
      return aDone === 1 ? aProgress - bProgress : bProgress - aProgress || a.percent - b.percent;
    });
  }, [badges, category, provider, query, rarity, sort]);

  useEffect(() => { setPage(1); }, [query, category, rarity, provider, sort]);
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize));
  const safePage = Math.max(1, Math.min(pageCount, page));
  const pageItems = visible.slice((safePage - 1) * pageSize, safePage * pageSize);
  const groupedByCategory = !query.trim() && category === 'all' && rarity === 'all' && provider === 'all';

  const pendingTotal = Number(payload?.pendingTotal ?? 0);
  const unlockedTotal = Number(payload?.unlockedTotal ?? badges.filter((badge) => badge.level > 0).length);
  const totalBadges = Number(payload?.totalBadges ?? badges.length);
  const favoritesList = favorites.map((id) => badges.find((badge) => badge.id === id)).filter((badge): badge is AchievementItem => Boolean(badge));

  const toggleFavorite = async (badge: AchievementItem) => {
    if (!isOwnProfile || savingFavorite || badge.level <= 0) return;
    const active = favorites.includes(badge.id);
    if (!active && favorites.length >= 3) {
      toast('Solo puedes destacar 3 logros favoritos en tu perfil.', 'error');
      return;
    }
    const next = active ? favorites.filter((id) => id !== badge.id) : [...favorites, badge.id];
    setSavingFavorite(true);
    try {
      const response = await authedFetch(`/api/badges/${encodeURIComponent(userId)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ badge_ids: next }),
      });
      if (!response.ok) throw new Error('save_failed');
      const body = (await response.json().catch(() => ({}))) as { badge_ids?: string[] };
      setFavorites(Array.isArray(body.badge_ids) ? body.badge_ids : next);
      toast(active ? 'Logro quitado de favoritos.' : 'Logro destacado en tu perfil.', 'success');
    } catch {
      toast('No se pudo actualizar el favorito.', 'error');
    } finally {
      setSavingFavorite(false);
    }
  };

  const announceClaims = useCallback((claims: Array<Record<string, unknown>>, all = false) => {
    const mapped: ClaimRewardClaim[] = claims.map((claim) => ({
      label: `${String(claim.badge_name ?? claim.badge_id ?? 'Logro')} · Nivel ${Number(claim.level ?? 1)}`,
      beatz: Number(claim.beatz ?? 0),
      tag: typeof claim.tag === 'string' && claim.tag ? claim.tag : null,
      detail: [
        Number(claim.beatz ?? 0) > 0 ? `+${Number(claim.beatz).toLocaleString('es-VE')} Beatz` : '',
        typeof claim.tag === 'string' && claim.tag ? `Etiqueta ${claim.tag}` : '',
      ].filter(Boolean).join(' · ') || 'Recompensa de logro',
    }));
    if (mapped.length === 0) return;
    const totals = {
      beatz: mapped.reduce((sum, claim) => sum + Number(claim.beatz ?? 0), 0),
      xp: 0,
      coins: 0,
    };
    const tags = mapped.map((claim) => claim.tag).filter(Boolean);
    const toastText = `+${totals.beatz.toLocaleString('es-VE')} Beatz${tags.length ? ` · Etiqueta ${tags.join(', ')}` : ''}`;
    announceClaimRewards({
      mode: all || mapped.length > 1 ? 'all' : 'single',
      source: 'achievement',
      title: all ? 'Recompensas de logros reclamadas' : 'Recompensa de logro obtenida',
      subtitle: mapped.length === 1 ? mapped[0].label : `${mapped.length} recompensas`,
      toast: toastText,
      claims: mapped,
      items: [],
      totals,
    });
  }, []);

  const claimOne = async (badge: AchievementItem, claim: AchievementClaim) => {
    if (!isOwnProfile || claimingId || claim.status !== 'pending') return;
    setClaimingId(claim.id);
    try {
      const response = await authedFetch(`/api/badges/${encodeURIComponent(userId)}/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claim_id: claim.id }),
      });
      const body = (await response.json().catch(() => ({}))) as { claim?: Record<string, unknown>; error?: string };
      if (!response.ok || !body.claim) throw new Error(body.error || 'claim_failed');
      announceClaims([{ ...body.claim, badge_id: badge.id, badge_name: body.claim.badge_name ?? badge.name }]);
      try {
        window.dispatchEvent(new Event('muzic:notifications-refresh'));
        window.dispatchEvent(new Event('ciszu:notifications-refresh'));
        window.dispatchEvent(new Event('muzic:economy-refresh'));
      } catch { /* noop */ }
      await load(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'claim_failed';
      toast(message === 'already_claimed' ? 'Esa recompensa ya fue reclamada.' : 'No se pudo reclamar la recompensa.', 'error');
    } finally {
      setClaimingId(null);
    }
  };

  const claimAll = async () => {
    if (!isOwnProfile || claimingAll || pendingTotal <= 0) return;
    setClaimingAll(true);
    try {
      const response = await authedFetch(`/api/badges/${encodeURIComponent(userId)}/claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      const body = (await response.json().catch(() => ({}))) as { result?: { claims?: Array<Record<string, unknown>> } | Array<Record<string, unknown>> };
      const claims = Array.isArray(body.result) ? body.result : (Array.isArray(body.result?.claims) ? body.result.claims : []);
      if (!response.ok) throw new Error('claim_failed');
      announceClaims(claims, true);
      try {
        window.dispatchEvent(new Event('muzic:notifications-refresh'));
        window.dispatchEvent(new Event('ciszu:notifications-refresh'));
        window.dispatchEvent(new Event('muzic:economy-refresh'));
      } catch { /* noop */ }
      await load(true);
    } catch {
      toast('No se pudieron reclamar las recompensas.', 'error');
    } finally {
      setClaimingAll(false);
    }
  };

  const categoryOptions = useMemo(() => [
    { value: 'all', label: 'Todas', icon: 'medal', color: '#22d3ee' },
    ...categories.map((entry) => ({
      value: entry,
      label: entry,
      icon: badges.find((badge) => badge.category === entry)?.categoryIcon || CATEGORY_ICON_FALLBACK[entry] || 'medal',
      color: '#a78bfa',
    })),
  ], [badges, categories]);

  const rarityOptions = [
    { value: 'all', label: 'Todas', icon: 'sparkles', color: '#22d3ee' },
    ...Object.entries(RARITY_STYLES).map(([key, meta]) => ({ value: key, label: meta.label, icon: meta.icon, color: key === 'legendary' ? '#fbbf24' : key === 'mythic' ? '#e879f9' : key === 'epic' ? '#a78bfa' : key === 'rare' ? '#22d3ee' : key === 'uncommon' ? '#34d399' : '#94a3b8' })),
  ];

  const sortOptions = [
    { value: 'completion', label: 'Completados primero', icon: 'check', color: '#34d399' },
    { value: 'rarity', label: 'Rareza', icon: 'sparkles', color: '#e879f9' },
    { value: 'level', label: 'Nivel', icon: 'bolt', color: '#fbbf24' },
    { value: 'newest', label: 'Más recientes', icon: 'clock', color: '#22d3ee' },
    { value: 'oldest', label: 'Más antiguos', icon: 'history', color: '#94a3b8' },
    { value: 'name', label: 'Nombre A-Z', icon: 'sort', color: '#a78bfa' },
  ];

  const providerOptions = [
    { value: 'all', label: 'Todos', icon: 'globe', color: '#22d3ee' },
    { value: 'google_play', label: 'Google Play Games', icon: 'play', color: '#34d399' },
    { value: 'app_store', label: 'App Store', icon: 'smartphone', color: '#38bdf8' },
  ];

  if (loading) {
    return (
      <div className="flex min-h-[160px] items-center justify-center rounded-2xl border border-white/10 bg-white/[0.02]">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-cyan-300/20 border-t-cyan-300" />
      </div>
    );
  }

  if (payload?.bot) {
    return <p className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center text-[10px] font-black uppercase tracking-widest text-white/40">Las cuentas bot no tienen logros.</p>;
  }

  return (
    <section className={embedded ? 'space-y-4' : `space-y-5 ${compact ? '' : 'rounded-[2.5rem] border border-white/10 bg-white/[0.03] p-5 md:p-7'}`}>
      {compact && (
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[7px] font-black uppercase tracking-[0.3em] text-cyan-300">Sistema de logros</p>
            <h2 className="mt-0.5 flex items-center gap-2 font-header text-xl font-black uppercase italic tracking-tight text-white">
              <Icon name="trophy" size={18} className="text-amber-300" /> Logros
              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[8px] font-black text-white/50">{unlockedTotal}/{totalBadges}</span>
            </h2>
          </div>
          {isOwnProfile && pendingTotal > 0 && (
            <button
              type="button"
              disabled={claimingAll}
              onClick={() => void claimAll()}
              className="inline-flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-500/15 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-red-100 transition hover:bg-red-500/25 disabled:opacity-50"
            >
              <span className="grid min-h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[7px] text-white">{pendingTotal}</span>
              {claimingAll ? 'Reclamando…' : 'Reclamar todo'}
            </button>
          )}
        </div>
      )}
      {!compact && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">Sistema de logros y recompensas</p>
            <h2 className="mt-1 flex items-center gap-2 font-header text-3xl font-black uppercase italic tracking-tighter text-white">
              <Icon name="trophy" size={28} className="text-amber-300" /> Logros
            </h2>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/40">
              Logros progresivos e infinitos · sincronizados con Google Play Games y App Store · reclama sus recompensas
            </p>
          </div>
          {isOwnProfile && pendingTotal > 0 && (
            <button
              type="button"
              disabled={claimingAll}
              onClick={() => void claimAll()}
              className="inline-flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-red-100 transition hover:bg-red-500/25 disabled:opacity-50"
            >
              <span className="grid min-h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[8px] text-white">{pendingTotal}</span>
              {claimingAll ? 'Reclamando…' : 'Reclamar todo'}
            </button>
          )}
        </div>
      )}

      {!compact && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: 'Logros totales', value: totalBadges, icon: 'medal', color: '#22d3ee' },
            { label: 'Desbloqueados', value: unlockedTotal, icon: 'check', color: '#34d399' },
            { label: 'Por reclamar', value: pendingTotal, icon: 'bell', color: '#f87171' },
            { label: 'Favoritos', value: favoritesList.length, icon: 'star', color: '#fbbf24' },
          ].map((stat) => (
            <div key={stat.label} className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-black/30 p-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl border" style={{ color: stat.color, borderColor: `${stat.color}55`, backgroundColor: `${stat.color}14` }}>
                <IconGlyph name={stat.icon} size={15} />
              </span>
              <div>
                <p className="text-[7px] font-black uppercase tracking-widest text-white/40">{stat.label}</p>
                <p className="font-header text-xl font-black leading-none text-white">{stat.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {isOwnProfile && favoritesList.length > 0 && (
        <div className="rounded-2xl border border-amber-300/20 bg-amber-400/[0.04] p-3">
          <p className="mb-2 flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-amber-200">
            <Icon name="star" size={11} /> Favoritos de colección en tu perfil
          </p>
          <div className="grid gap-2 sm:grid-cols-3">
            {[0, 1, 2].map((index) => {
              const badge = favoritesList[index];
              const rarityMeta = badge ? RARITY_STYLES[badge.rarity.key] ?? RARITY_STYLES.common : null;
              return (
                <div key={index} className={`flex min-h-16 items-center gap-2.5 rounded-xl border p-2.5 ${badge ? rarityMeta?.className : 'border-dashed border-white/10 bg-black/20'}`}>
                  {badge ? <BadgeEmblem badge={badge} size="sm" /> : <span className="grid h-10 w-10 place-items-center rounded-xl border border-dashed border-white/15 text-white/20"><Icon name="star" size={16} /></span>}
                  <div className="min-w-0">
                    <p className="truncate font-header text-[11px] font-black uppercase text-white">{badge?.title ?? 'Ranura libre'}</p>
                    <p className="truncate text-[7px] font-black uppercase tracking-widest opacity-70">{badge ? `${badge.rarity.label} · ${badge.owners}/${badge.total}` : 'Destaca un logro desde su detalle'}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex min-w-[190px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
          <Icon name="search" size={13} className="text-white/35" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar logro, categoría o rareza…"
            className="min-w-0 flex-1 bg-transparent text-[11px] text-white outline-none placeholder:text-white/25"
          />
        </label>
        <DropFilter label="Categoría" value={category} options={categoryOptions} onChange={setCategory} />
        <DropFilter label="Rareza" value={rarity} options={rarityOptions} onChange={setRarity} />
        <DropFilter label="Proveedor" value={provider} options={providerOptions} onChange={setProvider} />
        <DropFilter label="Orden" value={sort} options={sortOptions} onChange={(value) => setSort(value as typeof sort)} />
      </div>

      {visible.length === 0 ? (
        <p className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-[10px] font-black uppercase tracking-widest text-white/40">
          {badges.length === 0 ? 'No hay logros disponibles.' : 'Ningún logro coincide con los filtros.'}
        </p>
      ) : (() => {
          const renderBadgeCard = (badge: AchievementItem) => {
            const rarityMeta = RARITY_STYLES[badge.rarity.key] ?? RARITY_STYLES.common;
            const active = favorites.includes(badge.id);
            const percent = badge.nextThreshold && badge.nextThreshold > 0
              ? Math.min(100, (badge.progress / badge.nextThreshold) * 100)
              : badge.level > 0 ? 100 : 0;
            return (
              <article
                key={badge.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedId(badge.id)}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setSelectedId(badge.id); }}
                className={`group relative rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 ${rarityMeta.className} ${rarityMeta.glow} ${badge.level > 0 ? '' : 'opacity-75 saturate-50'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <BadgeEmblem badge={badge} pending={isOwnProfile ? badge.pending : 0} />
                  <div className="flex items-center gap-1.5">
                    {isOwnProfile && badge.level > 0 && (
                      <button
                        type="button"
                        onClick={(event) => { event.stopPropagation(); void toggleFavorite(badge); }}
                        disabled={savingFavorite}
                        aria-pressed={active}
                        title={active ? 'Quitar de favoritos del perfil' : 'Destacar en favoritos del perfil'}
                        className={`grid h-7 w-7 place-items-center rounded-full border transition ${active ? 'border-amber-300/60 bg-amber-400/25 text-amber-100' : 'border-white/15 bg-black/20 text-white/40 hover:text-white'}`}
                      >
                        <Icon name="star" size={12} />
                      </button>
                    )}
                    {isOwnProfile && badge.pending > 0 && (
                      <span className="grid min-h-6 min-w-6 place-items-center rounded-full border border-red-300/40 bg-red-600 px-1.5 text-[9px] font-black text-white shadow-[0_0_12px_rgba(220,38,38,0.7)]">
                        {badge.pending}
                      </span>
                    )}
                  </div>
                </div>
                <p className="mt-3 line-clamp-2 font-header text-[13px] font-black uppercase leading-tight tracking-tight text-white">{badge.title}</p>
                <p className="mt-1 text-[8px] font-black uppercase tracking-widest opacity-70">
                  {rarityMeta.label} · Nivel {badge.level}{badge.infinite ? ' / ∞' : ` / ${badge.maxLevel ?? 1}`} · {badge.percent.toFixed(1)}%
                </p>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-black/35">
                  <div className="h-full rounded-full bg-current" style={{ width: `${percent}%` }} />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[7px] font-black uppercase tracking-widest opacity-65">
                  <span>{badge.progress}{badge.nextThreshold !== null ? ` / ${badge.nextThreshold}` : badge.infinite ? ' · ∞' : ' · Máximo'}</span>
                  {badge.nextReward && <span className="inline-flex items-center gap-1"><BeatzIcon size={9} /> +{Number(badge.nextReward.beatz ?? 0).toLocaleString('es-VE')}</span>}
                </div>
                {badge.providers.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {badge.providers.map((entry) => <ProviderBadge key={entry} provider={entry} compact />)}
                  </div>
                )}
              </article>
            );
          };
          const gridClass = `grid gap-3 ${compact ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'}`;
          if (!groupedByCategory) return <div className={gridClass}>{pageItems.map(renderBadgeCard)}</div>;
          const order = Array.from(new Set(badges.map((badge) => badge.category)));
          const groups = order
            .map((entry) => [entry, pageItems.filter((badge) => badge.category === entry)] as const)
            .filter(([, items]) => items.length > 0);
          return (
            <div className="space-y-5">
              {groups.map(([entry, items]) => {
                const iconName = badges.find((badge) => badge.category === entry)?.categoryIcon || CATEGORY_ICON_FALLBACK[entry] || 'medal';
                return (
                  <section key={entry} className="space-y-2.5">
                    <header className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.22em] text-white/65">
                      <span className="grid h-6 w-6 place-items-center rounded-lg border border-white/10 bg-white/5 text-cyan-300"><IconGlyph name={iconName} size={12} /></span>
                      <span>{entry}</span>
                      <span className="text-white/25">({items.length})</span>
                      <span className="ml-auto h-px flex-1 bg-gradient-to-r from-white/15 to-transparent" />
                    </header>
                    <div className={gridClass}>{items.map(renderBadgeCard)}</div>
                  </section>
                );
              })}
            </div>
          );
        })()}

      <BookPager page={safePage} pageCount={pageCount} onChange={setPage} label="Paginación de logros" compact={compact} />

      <Modal open={selected !== null} onOpenChange={(open) => { if (!open) setSelectedId(null); }} title={selected?.title ?? 'Detalle del logro'} zIndex={980}>
        {selected && (() => {
          const rarityMeta = RARITY_STYLES[selected.rarity.key] ?? RARITY_STYLES.common;
          const active = favorites.includes(selected.id);
          const pendingClaims = selected.claims.filter((claim) => claim.status === 'pending');
          const percent = selected.nextThreshold && selected.nextThreshold > 0
            ? Math.min(100, (selected.progress / selected.nextThreshold) * 100)
            : selected.level > 0 ? 100 : 0;
          return (
            <div className="space-y-4">
              <div className="flex items-start gap-4">
                <BadgeEmblem badge={selected} size="lg" pending={selected.pending} />
                <div className="min-w-0 flex-1">
                  <p className="font-header text-xl font-black uppercase leading-tight text-white">{selected.title}</p>
                  <p className="mt-1 text-[10px] font-bold leading-relaxed text-white/50">{selected.levelDescription || selected.description}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${rarityMeta.className}`}>
                      <IconGlyph name={rarityMeta.icon} size={10} /> {rarityMeta.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/60">
                      <IconGlyph name={selected.categoryIcon || CATEGORY_ICON_FALLBACK[selected.category] || 'medal'} size={10} /> {selected.category}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200">
                      Nivel {selected.level}{selected.infinite ? ' / ∞' : ` / ${selected.maxLevel ?? 1}`}
                    </span>
                    {selected.providers.map((entry) => <ProviderBadge key={entry} provider={entry} compact />)}
                  </div>
                </div>
              </div>

              {!isOwnProfile && (
                <div className={`rounded-2xl border p-3 text-center text-[9px] font-black uppercase tracking-[0.22em] ${selected.level > 0 ? 'border-amber-300/40 bg-amber-400/10 text-amber-100' : 'border-white/10 bg-white/[0.03] text-white/45'}`}>
                  {selected.level > 0 ? 'TIENES ESTE LOGRO' : 'LOGRO BLOQUEADO'}
                </div>
              )}
              <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[8px] font-black uppercase tracking-widest text-white/45">
                  <span>Progreso: {selected.progress}{selected.nextThreshold !== null ? ` / ${selected.nextThreshold}` : selected.infinite ? ' · sin límite' : ''}</span>
                  <span>{selected.owners} de {selected.total} jugadores · {selected.percent.toFixed(2)}%</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-fuchsia-400 to-amber-300" style={{ width: `${percent}%` }} />
                </div>
              </div>

              {isOwnProfile && (
              <>
              <div className="flex flex-wrap gap-1.5">
                {isOwnProfile && selected.level > 0 && (
                  <button
                    type="button"
                    onClick={() => void toggleFavorite(selected)}
                    disabled={savingFavorite}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-50 ${active ? 'border-amber-300/50 bg-amber-400/20 text-amber-100' : 'border-white/15 bg-white/5 text-white/60 hover:text-white'}`}
                  >
                    <Icon name="star" size={12} /> {active ? 'En favoritos del perfil' : 'Destacar en perfil'}
                  </button>
                )}
                <button type="button" onClick={() => navigateInternal('/shop')} className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-300/30 bg-fuchsia-400/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 hover:bg-fuchsia-400/20">
                  <Icon name="money" size={12} /> Tienda
                </button>
                <button type="button" onClick={() => navigateInternal('/inventory')} className="inline-flex items-center gap-1.5 rounded-xl border border-yellow-300/30 bg-yellow-300/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-yellow-100 hover:bg-yellow-300/20">
                  <Icon name="archive" size={12} /> Inventario
                </button>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/30 p-3">
                <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/40">
                  <Icon name="gift" size={12} /> Recompensas por nivel
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {pendingClaims.length > 0 ? pendingClaims.map((claim) => (
                    <div key={claim.id} className="flex items-center gap-2.5 rounded-xl border border-red-300/25 bg-red-500/[0.06] p-2.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-red-300/30 bg-red-500/15 text-red-200">
                        <Icon name="gift" size={15} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[8px] font-black uppercase tracking-widest text-red-200">Nivel {claim.level} · lista para reclamar</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[8px] font-black text-white/65">
                          {Number(claim.rewards?.beatz ?? 0) > 0 && <span className="inline-flex items-center gap-1 text-fuchsia-200"><BeatzIcon size={10} /> +{Number(claim.rewards?.beatz ?? 0).toLocaleString('es-VE')} Beatz</span>}
                          {claim.rewards?.tag && <span className="rounded-full border border-cyan-300/35 bg-cyan-400/10 px-1.5 py-0.5 text-cyan-100">Etiqueta {claim.rewards.tag}</span>}
                        </div>
                      </div>
                      {isOwnProfile && (
                        <button
                          type="button"
                          disabled={claimingId === claim.id}
                          onClick={() => void claimOne(selected, claim)}
                          className="shrink-0 rounded-lg border border-red-300/40 bg-red-500/20 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-red-50 hover:bg-red-500/30 disabled:opacity-50"
                        >
                          {claimingId === claim.id ? '…' : 'Reclamar'}
                        </button>
                      )}
                    </div>
                  )) : (
                    <>
                      {selected.currentReward && (
                        <div className="rounded-xl border border-emerald-300/20 bg-emerald-400/[0.05] p-2.5">
                          <p className="text-[7px] font-black uppercase tracking-widest text-emerald-200">Recompensa del nivel {selected.level}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[9px] font-black text-white/70">
                            {Number(selected.currentReward.beatz ?? 0) > 0 && <span className="inline-flex items-center gap-1 text-fuchsia-200"><BeatzIcon size={11} /> +{Number(selected.currentReward.beatz ?? 0).toLocaleString('es-VE')} Beatz</span>}
                            {selected.currentReward.tag && <span className="rounded-full border border-cyan-300/35 bg-cyan-400/10 px-1.5 py-0.5 text-cyan-100">Etiqueta {selected.currentReward.tag}</span>}
                          </div>
                        </div>
                      )}
                      {selected.nextReward && (
                        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                          <p className="text-[7px] font-black uppercase tracking-widest text-white/40">Próxima recompensa · nivel {selected.level + 1}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[9px] font-black text-white/60">
                            {Number(selected.nextReward.beatz ?? 0) > 0 && <span className="inline-flex items-center gap-1 text-fuchsia-200/80"><BeatzIcon size={11} /> +{Number(selected.nextReward.beatz ?? 0).toLocaleString('es-VE')} Beatz</span>}
                            {selected.nextReward.tag && <span className="rounded-full border border-cyan-300/30 bg-cyan-400/10 px-1.5 py-0.5 text-cyan-100/80">Etiqueta {selected.nextReward.tag}</span>}
                          </div>
                        </div>
                      )}
                      {!selected.currentReward && !selected.nextReward && (
                        <p className="text-[9px] font-bold text-white/40">Sin más recompensas disponibles para este logro.</p>
                      )}
                    </>
                  )}
                </div>
                {selected.infinite && (
                  <p className="mt-2 text-[8px] font-bold uppercase tracking-widest text-white/30">Logro infinito: las recompensas aumentan exponencialmente en cada nivel.</p>
                )}
              </div>
              </>
              )}
            </div>
          );
        })()}
      </Modal>
    </section>
  );
}
