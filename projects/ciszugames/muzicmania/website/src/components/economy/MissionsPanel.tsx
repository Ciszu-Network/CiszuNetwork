'use client';

import { useCallback, useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import Link from 'next/link';
import { useToast } from '@ciszu/ui';
import { useAppStore } from '@/store/useAppStore';
import { claimDaily, claimTask } from '@/lib/economy/client';
import { requestEconomyRefresh, useMissionSummary, useStreak, type EconomyTask } from '@/lib/economy/useEconomy';
import { announceClaimRewards, toGrantedItemPayload, type ClaimRewardClaim } from '@/lib/economy/claimRewards';
import { BeatzIcon, IvoryExpIcon } from '@/components/icons/MuzicBrandIcons';
import { useSeasonT } from '@/lib/seasonI18n';
import { useSeason } from '@/components/season/SeasonProvider';
import { SeasonCurrencyGlyph } from '@/components/season/SeasonUi';
import { localized } from '@/lib/seasons';
import { dayLabel, pluralizeCount, rewardCountLabel } from '@/lib/plural';

type SvgProps = { size?: number; className?: string };
function Glyph({ children, size = 14, className = '', viewBox = '0 0 24 24' }: SvgProps & { children: ReactNode; viewBox?: string }) {
  return (
    <svg viewBox={viewBox} width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`}>
      {children}
    </svg>
  );
}
const FlameGlyph = ({ active, frozen, size = 24 }: { active: boolean; frozen: boolean; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={active ? 'text-orange-400 drop-shadow-[0_0_10px_rgba(251,146,60,0.9)] animate-pulse' : frozen ? 'text-sky-300 drop-shadow-[0_0_8px_rgba(125,211,252,0.7)]' : 'text-white/25'}>
    <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
  </svg>
);
const SearchGlyph = ({ size = 14 }: SvgProps) => <Glyph size={size}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Glyph>;
const FilterGlyph = ({ size = 14 }: SvgProps) => <Glyph size={size}><path d="M3 5h18l-7 8v6l-4-2v-4L3 5Z" /></Glyph>;
const SortGlyph = ({ size = 14 }: SvgProps) => <Glyph size={size}><path d="M4 6h16M7 12h10M10 18h4" /></Glyph>;
const ArrowDownGlyph = ({ size = 13 }: SvgProps) => <Glyph size={size}><path d="M12 4v16M6 14l6 6 6-6" /></Glyph>;
const ArrowUpGlyph = ({ size = 13 }: SvgProps) => <Glyph size={size}><path d="M12 20V4M6 10l6-6 6 6" /></Glyph>;
const CalendarGlyph = ({ size = 14 }: SvgProps) => <Glyph size={size}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></Glyph>;
const ClockGlyph = ({ size = 14 }: SvgProps) => <Glyph size={size}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 1.8" /></Glyph>;
const SunGlyph = ({ size = 14 }: SvgProps) => <Glyph size={size}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></Glyph>;
const CalendarWeekGlyph = ({ size = 14 }: SvgProps) => <Glyph size={size}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18M8 14h8M8 17h5" /></Glyph>;
const CalendarMonthGlyph = ({ size = 14 }: SvgProps) => <Glyph size={size}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /><circle cx="8" cy="14" r=".8" fill="currentColor" /><circle cx="12" cy="14" r=".8" fill="currentColor" /><circle cx="16" cy="14" r=".8" fill="currentColor" /><circle cx="8" cy="17.5" r=".8" fill="currentColor" /><circle cx="12" cy="17.5" r=".8" fill="currentColor" /></Glyph>;
const LeafGlyph = ({ size = 13 }: SvgProps) => <Glyph size={size}><path d="M20 4c-8 0-15 3.5-15 11 0 2 .7 3.6 1.8 4.8C9 17 12.5 14 17 12c-3.5 3-6.4 5.7-8.5 9.2" /><path d="M5 20c1-5 4.5-9 10-12" /></Glyph>;
const SparkleGlyph = ({ size = 11 }: SvgProps) => <Glyph size={size}><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" /></Glyph>;
const TargetGlyph = ({ size = 14 }: SvgProps) => <Glyph size={size}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></Glyph>;
const EditGlyph = ({ size = 13 }: SvgProps) => <Glyph size={size}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></Glyph>;
const TrashGlyph = ({ size = 13 }: SvgProps) => <Glyph size={size}><path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" /></Glyph>;
const GiftGlyph = ({ size = 13 }: SvgProps) => <Glyph size={size}><rect x="3" y="8" width="18" height="13" rx="2" /><path d="M12 8v13M3 12h18M12 8H8.5A2.5 2.5 0 1 1 11 5.5L12 8ZM12 8h3.5A2.5 2.5 0 1 0 13 5.5L12 8Z" /></Glyph>;
const CheckGlyph = ({ size = 13 }: SvgProps) => <Glyph size={size}><path d="m4.5 12.5 5 5 10-11" /></Glyph>;
const LockGlyph = ({ size = 13 }: SvgProps) => <Glyph size={size}><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></Glyph>;
const CloseGlyph = ({ size = 12 }: SvgProps) => <Glyph size={size}><path d="M6 6l12 12M18 6 6 18" /></Glyph>;
const StoreGlyph = ({ size = 13 }: SvgProps) => <Glyph size={size}><path d="M3 9.5 4.6 4h14.8L21 9.5" /><path d="M4 9.5V20h16V9.5" /><path d="M9.5 20v-5.5h5V20" /></Glyph>;
const ArchiveGlyph = ({ size = 13 }: SvgProps) => <Glyph size={size}><path d="M4 7h16v13H4z" /><path d="M8 7V4h8v3M9 12h6" /></Glyph>;
const NoteGlyph = ({ size = 15 }: SvgProps) => <Glyph size={size}><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></Glyph>;
const UsersGlyph = ({ size = 15 }: SvgProps) => <Glyph size={size}><circle cx="9" cy="8" r="3.2" /><path d="M2.8 20c.4-3.8 2.8-6 6.2-6s5.8 2.2 6.2 6" /><circle cx="17" cy="9" r="2.4" /><path d="M16.5 14.3c2.7.2 4.4 2.1 4.7 5.2" /></Glyph>;
const TrophyGlyph = ({ size = 15 }: SvgProps) => <Glyph size={size}><path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" /><path d="M8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M8 20h8M10 17h4" /></Glyph>;
const TicketGlyph = ({ size = 15 }: SvgProps) => <Glyph size={size}><path d="M3 8.5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.2a2.3 2.3 0 0 0 0 4.6v1.2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.2a2.3 2.3 0 0 0 0-4.6V8.5Z" /><path d="M9 9v6M15 9v6" opacity=".5" /></Glyph>;
const StarGlyph = ({ size = 15 }: SvgProps) => <Glyph size={size}><path d="m12 3 2.8 5.8 6.4.9-4.6 4.5 1.1 6.3L12 17.5 6.3 20.5l1.1-6.3L2.8 9.7l6.4-.9L12 3Z" /></Glyph>;
const ListGlyph = ({ size = 13 }: SvgProps) => <Glyph size={size}><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></Glyph>;
const LayersGlyph = ({ size = 13 }: SvgProps) => <Glyph size={size}><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></Glyph>;
const BoxGlyph = ({ size = 13 }: SvgProps) => <Glyph size={size}><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="M4 7.5 12 12l8-4.5M12 12v9" /></Glyph>;

export function dayPlural(count: number): string {
  return dayLabel(count);
}

type MissionAccent = { main: string; second: string; soft: string; glow: string; label: string };
const MISSION_ACCENTS: MissionAccent[] = [
  { main: '#22d3ee', second: '#3b82f6', soft: 'rgba(34,211,238,.13)', glow: 'rgba(34,211,238,.35)', label: 'Cian' },
  { main: '#ff33cc', second: '#a855f7', soft: 'rgba(255,51,204,.12)', glow: 'rgba(255,51,204,.32)', label: 'Rosa' },
  { main: '#f59e0b', second: '#fb923c', soft: 'rgba(245,158,11,.12)', glow: 'rgba(245,158,11,.32)', label: 'Ámbar' },
  { main: '#22c55e', second: '#14b8a6', soft: 'rgba(34,197,94,.12)', glow: 'rgba(34,197,94,.32)', label: 'Esmeralda' },
  { main: '#a855f7', second: '#6366f1', soft: 'rgba(168,85,247,.12)', glow: 'rgba(168,85,247,.32)', label: 'Violeta' },
  { main: '#f43f5e', second: '#fb7185', soft: 'rgba(244,63,94,.12)', glow: 'rgba(244,63,94,.32)', label: 'Carmesí' },
  { main: '#84cc16', second: '#eab308', soft: 'rgba(132,204,22,.12)', glow: 'rgba(132,204,22,.32)', label: 'Lima' },
  { main: '#38bdf8', second: '#818cf8', soft: 'rgba(56,189,248,.12)', glow: 'rgba(56,189,248,.32)', label: 'Cielo' },
  { main: '#fb923c', second: '#f43f5e', soft: 'rgba(251,146,60,.12)', glow: 'rgba(251,146,60,.32)', label: 'Naranja' },
];
function hashKey(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) hash = ((hash << 5) - hash + value.charCodeAt(i)) | 0;
  return Math.abs(hash);
}
function accentForTask(task: EconomyTask): MissionAccent {
  return MISSION_ACCENTS[hashKey(task.key) % MISSION_ACCENTS.length];
}

function MissionGlyph({ task, size = 16 }: { task: EconomyTask; size?: number }) {
  const key = String(task.key || '').toLowerCase();
  const metric = String(task.metric || '').toLowerCase();
  if (metric === 'multiplayer' || key.includes('multiplayer')) return <UsersGlyph size={size} />;
  if (metric === 'complete_event' || key.includes('event')) return <TrophyGlyph size={size} />;
  if (metric === 'claim_pass_reward' || key.includes('pass')) return <TicketGlyph size={size} />;
  if (metric === 'login' || key.includes('login')) return <CalendarGlyph size={size} />;
  if (metric === 'play_song' || key.includes('play')) {
    if (task.cadence === 'weekly') return <CalendarWeekGlyph size={size} />;
    if (task.cadence === 'monthly') return <FlameGlyph active={false} frozen={false} size={size} />;
    return <NoteGlyph size={size} />;
  }
  if (key.includes('score') || metric.includes('score')) return <StarGlyph size={size} />;
  if (key.includes('streak') || metric.includes('streak')) return <FlameGlyph active={false} frozen={false} size={size} />;
  if (task.cadence === 'weekly') return <CalendarWeekGlyph size={size} />;
  if (task.cadence === 'monthly') return <CalendarMonthGlyph size={size} />;
  return <TargetGlyph size={size} />;
}

const CADENCE_META: Record<string, { label: string; color: string; icon: ReactNode }> = {
  daily: { label: 'Diaria', color: '#38bdf8', icon: <SunGlyph size={11} /> },
  weekly: { label: 'Semanal', color: '#a855f7', icon: <CalendarWeekGlyph size={11} /> },
  monthly: { label: 'Mensual', color: '#f59e0b', icon: <CalendarMonthGlyph size={11} /> },
};
const CADENCE_ORDER = ['daily', 'weekly', 'monthly'] as const;
const SECTION_META: Record<string, { label: string; color: string; icon: ReactNode; subtitle: string }> = {
  daily: { label: 'Misiones diarias', color: '#38bdf8', icon: <SunGlyph size={14} />, subtitle: 'Se renuevan cada día' },
  weekly: { label: 'Misiones semanales', color: '#a855f7', icon: <CalendarWeekGlyph size={14} />, subtitle: 'Se renuevan cada semana' },
  monthly: { label: 'Misiones mensuales', color: '#f59e0b', icon: <CalendarMonthGlyph size={14} />, subtitle: 'Grandes metas del mes' },
  seasonal: { label: 'Temporada actual', color: '#22c55e', icon: <LeafGlyph size={14} />, subtitle: 'Misiones del pase y evento actuales' },
  general: { label: 'Misiones generales', color: '#94a3b8', icon: <TargetGlyph size={14} />, subtitle: 'Disponibles todo el tiempo' },
  all: { label: 'Misiones', color: '#22d3ee', icon: <TargetGlyph size={14} />, subtitle: '' },
};

function BookPagination({ page, pageCount, onChange, label = 'Paginación de misiones' }: { page: number; pageCount: number; onChange: (next: number) => void; label?: string }) {
  if (pageCount <= 1) return null;
  const safePage = Math.max(1, Math.min(pageCount, Math.trunc(page) || 1));
  const items: Array<number | 'ellipsis'> = [];
  if (pageCount <= 7) {
    for (let i = 1; i <= pageCount; i += 1) items.push(i);
  } else {
    items.push(1);
    const start = Math.max(2, safePage - 1);
    const end = Math.min(pageCount - 1, safePage + 1);
    if (start > 2) items.push('ellipsis');
    for (let i = start; i <= end; i += 1) items.push(i);
    if (end < pageCount - 1) items.push('ellipsis');
    items.push(pageCount);
  }
  const btn = 'grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-black/35 text-white/55 transition hover:border-cyan-300/45 hover:text-white disabled:opacity-25 disabled:hover:border-white/10 disabled:hover:text-white/55';
  return (
    <nav aria-label={label} className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
      <button type="button" onClick={() => onChange(1)} disabled={safePage <= 1} className={btn} title="Primera página" aria-label="Primera página">
        <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="m11 17-5-5 5-5M18 17l-5-5 5-5" /></svg>
      </button>
      <button type="button" onClick={() => onChange(safePage - 1)} disabled={safePage <= 1} className={btn} title="Página anterior" aria-label="Página anterior">
        <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
      </button>
      {items.map((item, index) => item === 'ellipsis' ? (
        <span key={`dots-${index}`} className="grid h-8 min-w-6 place-items-center text-[11px] font-black tracking-widest text-white/25">…</span>
      ) : (
        <button
          key={item}
          type="button"
          onClick={() => onChange(item)}
          aria-current={item === safePage ? 'page' : undefined}
          aria-label={`Página ${item}`}
          className={`grid h-8 min-w-8 place-items-center rounded-full border px-1.5 text-[9px] font-black tabular-nums transition ${
            item === safePage
              ? 'border-cyan-300/70 bg-gradient-to-r from-cyan-400/30 via-fuchsia-500/30 to-amber-300/25 text-white shadow-[0_0_16px_-5px_rgba(34,211,238,0.85)]'
              : 'border-white/10 bg-black/35 text-white/45 hover:border-white/25 hover:text-white'
          }`}
        >
          {item}
        </button>
      ))}
      <button type="button" onClick={() => onChange(safePage + 1)} disabled={safePage >= pageCount} className={btn} title="Página siguiente" aria-label="Página siguiente">
        <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
      </button>
      <button type="button" onClick={() => onChange(pageCount)} disabled={safePage >= pageCount} className={btn} title="Última página" aria-label="Última página">
        <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="m13 17 5-5-5-5M6 17l5-5-5-5" /></svg>
      </button>
    </nav>
  );
}

export function MissionsPanel({
  compact = false,
  onOpenInventory,
  onOpenShop,
  onOpenLogin,
  onOpenEvents,
}: {
  compact?: boolean;
  onOpenInventory?: (category?: string) => void;
  onOpenShop?: () => void;
  onOpenLogin?: () => void;
  onOpenEvents?: () => void;
}) {
  const { user } = useAppStore();
  const { toast } = useToast();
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
  const [query, setQuery] = useState('');
  const [tagFilter, setTagFilter] = useState<string[]>([]);
  const [rewardFilter, setRewardFilter] = useState<string[]>([]);
  const [progressFilter, setProgressFilter] = useState<string[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortField, setSortField] = useState<'default' | 'reward' | 'progress' | 'title'>('default');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [groupMode, setGroupMode] = useState<'cadence' | 'season' | 'none'>('cadence');
  const [pages, setPages] = useState<Record<string, number>>({});

  useEffect(() => {
    setError('');
  }, [user?.id]);

  useEffect(() => {
    setPages({});
  }, [query, tagFilter, rewardFilter, progressFilter, sortField, sortOrder, groupMode, tasks.length]);

  const claimToastParts = (claim: ClaimRewardClaim) => {
    const parts: string[] = [];
    if (Number(claim.beatz ?? 0) > 0) parts.push(`+${Number(claim.beatz).toLocaleString('es-VE')} Beatz`);
    if (Number(claim.xp ?? 0) > 0) parts.push(`+${Number(claim.xp).toLocaleString('es-VE')} EXP`);
    if (Number(claim.coins ?? 0) > 0) parts.push(`+${Number(claim.coins).toLocaleString('es-VE')} ${activeSeason ? localized(activeSeason.currency.short, lang) : 'monedas'}`);
    return parts.join(' · ');
  };

  const handleDaily = useCallback(async () => {
    setBusy('daily');
    setError('');
    try {
      const response = await claimDaily() as {
        daily?: { points?: number; xp?: number; streak?: number; already?: boolean };
        claim?: { points?: number; xp?: number; streak?: number; already?: boolean };
      };
      const claim = response.claim ?? response.daily ?? {};
      if (claim.already) {
        toast('La recompensa diaria ya fue reclamada hoy.', 'info');
      } else {
        const beatz = Number(claim.points ?? 0);
        const xp = Number(claim.xp ?? 0);
        const streakDays = Number(claim.streak ?? 0);
        const parts = [beatz > 0 ? `+${beatz} Beatz` : '', xp > 0 ? `+${xp} EXP` : ''].filter(Boolean).join(' · ');
        announceClaimRewards({
          mode: 'single',
          source: 'daily',
          title: 'Recompensa diaria reclamada',
          subtitle: `Racha de login: ${dayLabel(streakDays)}`,
          toast: `Recompensa diaria · ${parts || 'reclamada'} · racha de ${dayLabel(streakDays)}`,
          claims: [{ label: 'Recompensa diaria de inicio de sesión', beatz, xp }],
          items: [],
          totals: { beatz, xp, coins: 0 },
        });
      }
      requestEconomyRefresh();
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo reclamar la recompensa.');
    } finally {
      setBusy(null);
    }
  }, [refresh, toast]);

  const handleTask = useCallback(async (key: string) => {
    setBusy(key);
    setError('');
    try {
      const response = await claimTask(key) as {
        task?: { points?: number; xp?: number; coins?: number; already?: boolean };
        already?: boolean;
        granted_item?: Record<string, unknown> | null;
        claim?: {
          title: string;
          cadence: string;
          points: number;
          xp: number;
          coins: number;
          currency_name?: string;
          currency_color?: string;
          currency_icon?: string;
        } | null;
      };
      if (response.already || response.task?.already || !response.claim) {
        toast('Esta misión ya fue reclamada.', 'info');
      } else {
        const claim = response.claim;
        const item = toGrantedItemPayload(response.granted_item);
        const summary: ClaimRewardClaim = {
          label: `Misión · ${claim.title}`,
          beatz: Number(claim.points ?? 0),
          xp: Number(claim.xp ?? 0),
          coins: Number(claim.coins ?? 0),
          items: item ? [item] : [],
        };
        const extra = claimToastParts(summary);
        announceClaimRewards({
          mode: 'single',
          source: 'mission',
          title: 'Misión reclamada',
          subtitle: claim.title,
          toast: `Misión reclamada · ${claim.title}${extra ? ` · ${extra}` : item ? ` · ${item.name}` : ''}`,
          claims: [summary],
          items: item ? [item] : [],
          totals: { beatz: summary.beatz, xp: summary.xp, coins: summary.coins },
          coins: activeSeason ? { name: localized(activeSeason.currency.name, lang), color: activeSeason.currency.color, icon: activeSeason.currency.icon } : undefined,
        });
      }
      requestEconomyRefresh();
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error && cause.message === 'task_incomplete' ? 'La tarea aún no está completa.' : 'No se pudo reclamar la tarea.');
    } finally {
      setBusy(null);
    }
  }, [refresh, toast, activeSeason, lang]);

  const claimableTasks = tasks.filter((task) => task.complete && !task.claimed);

  const handleAllTasks = useCallback(async () => {
    if (claimableTasks.length === 0) return;
    setBusy('all');
    setError('');
    setNotice('');
    let claimed = 0;
    const claims: ClaimRewardClaim[] = [];
    const items: NonNullable<ReturnType<typeof toGrantedItemPayload>>[] = [];
    try {
      for (const task of claimableTasks) {
        try {
          const response = await claimTask(task.key) as {
            already?: boolean;
            granted_item?: Record<string, unknown> | null;
            claim?: { title: string; points: number; xp: number; coins: number } | null;
          };
          if (response.already || !response.claim) continue;
          claimed += 1;
          const item = toGrantedItemPayload(response.granted_item);
          if (item) items.push(item);
          claims.push({
            label: `Misión · ${response.claim.title}`,
            beatz: Number(response.claim.points ?? 0),
            xp: Number(response.claim.xp ?? 0),
            coins: Number(response.claim.coins ?? 0),
            items: item ? [item] : [],
          });
        } catch (cause) {
          if (cause instanceof Error && cause.message === 'task_incomplete') continue;
        }
      }
      requestEconomyRefresh();
      await refresh();
      const totalText = claimed > 0
        ? `${rewardCountLabel(claimed)} reclamada${claimed === 1 ? '' : 's'}`
        : 'No hay misiones nuevas por reclamar.';
      if (claimed > 0) {
        setNotice(`${pluralizeCount(claimed, 'misión', 'misiones')} reclamada${claimed === 1 ? '' : 's'}.`);
        announceClaimRewards({
          mode: 'all',
          source: 'mission',
          title: claimed === 1 ? 'Misión reclamada' : 'Misiones reclamadas',
          subtitle: `${pluralizeCount(claimed, 'misión', 'misiones')} completada${claimed === 1 ? '' : 's'}`,
          toast: claimed === 1 ? 'Reclamada 1 misión.' : `Reclamadas ${claimed} misiones.`,
          claims,
          items,
          totals: claims.reduce((acc, claim) => ({
            beatz: acc.beatz + Number(claim.beatz ?? 0),
            xp: acc.xp + Number(claim.xp ?? 0),
            coins: acc.coins + Number(claim.coins ?? 0),
          }), { beatz: 0, xp: 0, coins: 0 }),
          coins: activeSeason ? { name: localized(activeSeason.currency.name, lang), color: activeSeason.currency.color, icon: activeSeason.currency.icon } : undefined,
        });
      } else {
        setNotice(totalText);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron reclamar las misiones.');
    } finally {
      setBusy(null);
    }
  }, [claimableTasks, refresh, activeSeason, lang]);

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

  const activeFilterCount = tagFilter.length + rewardFilter.length + progressFilter.length;
  const hasActiveFilters = Boolean(query.trim()) || activeFilterCount > 0;

  const filteredTasks = useMemo(() => {
    const term = query.trim().toLowerCase();
    const result = tasks.filter((task) => {
      if (term) {
        const haystack = `${task.title} ${task.description} ${task.key} ${task.metric ?? ''} ${task.cadence} ${task.reward_item_slug ?? ''}`.toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      if (tagFilter.length > 0) {
        const matchTag = tagFilter.some((tag) => (
          tag === 'daily' || tag === 'weekly' || tag === 'monthly'
            ? task.cadence === tag
            : tag === 'seasonal'
              ? Boolean(task.seasonal)
              : tag === 'new'
                ? Boolean(task.is_new)
                : false
        ));
        if (!matchTag) return false;
      }
      if (rewardFilter.length > 0) {
        const matchReward = rewardFilter.some((reward) => (
          reward === 'beatz' ? Number(task.effective_points ?? task.points) > 0
            : reward === 'xp' ? Number(task.effective_xp ?? task.xp) > 0
              : reward === 'coins' ? Number(task.effective_coins ?? task.reward_coins ?? 0) > 0
                : reward === 'item' ? Boolean(task.reward_item_slug)
                  : false
        ));
        if (!matchReward) return false;
      }
      if (progressFilter.length > 0) {
        const matchProgress = progressFilter.some((state) => (
          state === 'claimable' ? task.complete && !task.claimed
            : state === 'pending' ? !task.complete && !task.claimed
              : state === 'claimed' ? task.claimed
                : state === 'complete' ? task.complete
                  : false
        ));
        if (!matchProgress) return false;
      }
      return true;
    });
    if (sortField === 'default') return result;
    const direction = sortOrder === 'asc' ? 1 : -1;
    const valueFor = (task: EconomyTask): number | string => {
      if (sortField === 'reward') return Number(task.effective_points ?? task.points ?? 0) + Number(task.effective_xp ?? task.xp ?? 0);
      if (sortField === 'progress') return task.target > 0 ? task.progress / task.target : 0;
      return task.title;
    };
    return [...result].sort((a, b) => {
      const aVal = valueFor(a);
      const bVal = valueFor(b);
      if (typeof aVal === 'string' && typeof bVal === 'string') return aVal.localeCompare(bVal, 'es') * direction;
      return ((Number(aVal) - Number(bVal)) || a.title.localeCompare(b.title, 'es')) * direction;
    });
  }, [tasks, query, tagFilter, rewardFilter, progressFilter, sortField, sortOrder]);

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
  const seasonalTagLabel = activeSeason ? `Temporada · ${localized(activeSeason.name, lang)} ${activeSeason.year}` : st('missionsSeasonal');

  const renderSeasonTag = (task: EconomyTask) => {
    if (!task.seasonal || !activeSeason) return null;
    const className = 'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest transition hover:brightness-110';
    const style = { borderColor: `${activeSeason.colors.primary}50`, backgroundColor: `${activeSeason.colors.primary}16`, color: activeSeason.colors.primary };
    const content = <><LeafGlyph size={10} /> {seasonalTagLabel}</>;
    if (onOpenEvents) {
      return <button type="button" onClick={onOpenEvents} title="Ir al evento de temporada" className={className} style={style}>{content}</button>;
    }
    return <Link href="/events" title="Ir al evento de temporada" className={className} style={style}>{content}</Link>;
  };

  const renderTaskCard = (task: EconomyTask) => {
    const accent = accentForTask(task);
    const cadence = CADENCE_META[task.cadence] ?? CADENCE_META.daily;
    const progressPct = Math.min(100, task.target > 0 ? (task.progress / task.target) * 100 : 0);
    const itemReward = Boolean(task.reward_item_slug);
    const coins = Number(task.effective_coins ?? task.reward_coins ?? 0);
    const effectivePoints = Number(task.effective_points ?? task.points);
    const effectiveXp = Number(task.effective_xp ?? task.xp);
    const isClaiming = busy === task.key;
    return (
      <article
        key={task.key}
        data-mission-card={task.cadence}
        className="group relative overflow-hidden rounded-2xl border p-3.5 transition duration-200 hover:-translate-y-0.5"
        style={{
          borderColor: `${accent.main}42`,
          background: `linear-gradient(135deg, ${accent.main}18 0%, rgba(0,0,0,.42) 42%, ${accent.second}12 100%)`,
          boxShadow: `0 18px 45px -32px ${accent.glow}`,
        }}
      >
        <span className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full opacity-30 blur-2xl" style={{ background: accent.main }} />
        <div className="relative flex items-start gap-3">
          <span
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border shadow-inner"
            style={{ borderColor: `${accent.main}55`, backgroundColor: `${accent.main}20`, color: accent.main }}
          >
            <MissionGlyph task={task} size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-header text-[15px] font-black uppercase leading-tight tracking-tight text-white">{task.title}</h3>
                <p className="mt-0.5 text-[9px] leading-relaxed text-white/45">{task.description}</p>
              </div>
              <div className="flex shrink-0 flex-wrap justify-end gap-1">
                <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest" style={{ borderColor: `${cadence.color}45`, backgroundColor: `${cadence.color}16`, color: cadence.color }}>
                  {cadence.icon} {cadence.label}
                </span>
                {task.is_new ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/45 bg-emerald-400/15 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-200">
                    <SparkleGlyph size={10} /> {st('new').toUpperCase()}
                  </span>
                ) : null}
                {renderSeasonTag(task)}
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <div className="h-2 flex-1 overflow-hidden rounded-full border border-white/5 bg-black/50">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${progressPct}%`, background: `linear-gradient(90deg, ${accent.main}, ${accent.second})`, boxShadow: `0 0 12px ${accent.glow}` }}
                />
              </div>
              <span className="inline-flex items-center gap-1 whitespace-nowrap text-[8px] font-black uppercase tracking-widest text-white/45">
                <TargetGlyph size={10} /> {task.progress}/{task.target} · {Math.round(progressPct)}%
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {effectivePoints > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-300/30 bg-fuchsia-400/10 px-2 py-1 text-[8px] font-black uppercase tracking-wider text-fuchsia-100">
                    <BeatzIcon size={12} />
                    {multiplier > 1 && <span className="text-white/35 line-through">{Number(task.points).toLocaleString('es-VE')}</span>}
                    +{effectivePoints.toLocaleString('es-VE')} Beatz
                  </span>
                )}
                {effectiveXp > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/30 bg-cyan-400/10 px-2 py-1 text-[8px] font-black uppercase tracking-wider text-cyan-100">
                    <IvoryExpIcon size={12} />
                    {multiplier > 1 && <span className="text-white/35 line-through">{Number(task.xp).toLocaleString('es-VE')}</span>}
                    +{effectiveXp.toLocaleString('es-VE')} EXP
                  </span>
                )}
                {coins > 0 && activeSeason && (
                  <span className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[8px] font-black uppercase tracking-wider" style={{ borderColor: `${activeSeason.currency.color}45`, backgroundColor: `${activeSeason.currency.color}16`, color: activeSeason.currency.color }}>
                    <SeasonCurrencyGlyph icon={activeSeason.currency.icon} size={12} /> +{coins.toLocaleString('es-VE')} {localized(activeSeason.currency.short, lang)}
                  </span>
                )}
                {itemReward && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/35 bg-emerald-400/10 px-2 py-1 text-[8px] font-black uppercase tracking-wider text-emerald-200">
                    <BoxGlyph size={12} /> Artículo
                  </span>
                )}
              </div>
              <button
                type="button"
                disabled={!task.complete || task.claimed || busy !== null}
                onClick={() => void handleTask(task.key)}
                className={`inline-flex min-w-[108px] items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                  task.claimed
                    ? 'border-emerald-300/30 bg-emerald-400/10 text-emerald-200 opacity-80'
                    : task.complete
                      ? 'border-transparent text-black shadow-[0_0_22px_-8px_rgba(52,211,153,0.9)] hover:brightness-110'
                      : 'border-white/10 bg-white/5 text-white/35 opacity-70'
                }`}
                style={task.complete && !task.claimed ? { background: `linear-gradient(135deg, ${accent.main}, ${accent.second})` } : undefined}
              >
                {task.claimed ? <CheckGlyph size={12} /> : task.complete ? (isClaiming ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-black/30 border-t-black" /> : <GiftGlyph size={12} />) : <LockGlyph size={12} />}
                {task.claimed ? 'Reclamada' : task.complete ? (isClaiming ? 'Reclamando…' : 'Reclamar') : 'Pendiente'}
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  const renderPaginatedGroup = (groupId: string, label: string, meta: { color: string; icon: ReactNode; subtitle?: string } | null, list: EconomyTask[], compactPager = false) => {
    const pageSize = 6;
    const pageCount = Math.max(1, Math.ceil(list.length / pageSize));
    const current = Math.max(1, Math.min(pageCount, pages[groupId] ?? 1));
    const slice = list.slice((current - 1) * pageSize, current * pageSize);
    return (
      <section key={groupId} data-mission-group={groupId} className="space-y-3">
        {meta && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.2em]" style={{ borderColor: `${meta.color}50`, backgroundColor: `${meta.color}14`, color: meta.color }}>
                {meta.icon}
                {label}
                <span className="rounded-full border border-white/10 bg-black/35 px-2 py-0.5 text-[7px] tracking-wider text-white/55">{list.length}</span>
              </span>
              {meta.subtitle ? <span className="hidden text-[8px] font-bold uppercase tracking-widest text-white/25 sm:inline">{meta.subtitle}</span> : null}
              <span className="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent" />
            </div>
            {pageCount > 1 && <span className="text-[8px] font-black uppercase tracking-widest text-white/30">Página {current} de {pageCount}</span>}
          </div>
        )}
        <div className={`grid gap-2.5 ${compact ? 'sm:grid-cols-1' : 'sm:grid-cols-2'}`}>
          {slice.map(renderTaskCard)}
        </div>
        <BookPagination page={current} pageCount={pageCount} onChange={(next) => setPages((previous) => ({ ...previous, [groupId]: next }))} label={`Paginación de ${label}`} />
      </section>
    );
  };

  const renderResults = () => {
    if (loading && tasks.length === 0) {
      return <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-[10px] font-bold uppercase tracking-widest text-white/35">Cargando misiones…</p>;
    }
    if (tasks.length === 0) {
      return <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-[10px] font-black uppercase tracking-widest text-white/35">No hay misiones activas.</p>;
    }
    if (filteredTasks.length === 0) {
      return (
        <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center">
          <p className="text-[10px] font-black uppercase tracking-widest text-white/45">No hay misiones que coincidan con los filtros.</p>
          <button type="button" onClick={() => { setQuery(''); setTagFilter([]); setRewardFilter([]); setProgressFilter([]); }} className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-cyan-100 hover:bg-cyan-400/20">
            <CloseGlyph size={11} /> Limpiar filtros
          </button>
        </div>
      );
    }
    if (hasActiveFilters) {
      const meta = { color: '#22d3ee', icon: <FilterGlyph size={14} />, subtitle: `${pluralizeCount(filteredTasks.length, 'resultado', 'resultados')}` };
      return (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-xl border border-cyan-300/40 bg-cyan-400/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.2em] text-cyan-200">
                <FilterGlyph size={13} /> Resultados filtrados
                <span className="rounded-full border border-white/10 bg-black/35 px-2 py-0.5 text-[7px] tracking-wider text-white/55">{filteredTasks.length}</span>
              </span>
              <span className="text-[8px] font-bold uppercase tracking-widest text-white/30">{pluralizeCount(filteredTasks.length, 'misión', 'misiones')}</span>
            </div>
            <button type="button" onClick={() => { setQuery(''); setTagFilter([]); setRewardFilter([]); setProgressFilter([]); }} className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/45 transition hover:text-white">
              <CloseGlyph size={10} /> Limpiar
            </button>
          </div>
          {renderPaginatedGroup('filtered', 'Resultados', null, filteredTasks)}
        </div>
      );
    }
    if (groupMode === 'season') {
      const seasonal = filteredTasks.filter((task) => task.seasonal);
      const general = filteredTasks.filter((task) => !task.seasonal);
      return (
        <div className="space-y-6">
          {seasonal.length > 0 && renderPaginatedGroup('seasonal', SECTION_META.seasonal.label, SECTION_META.seasonal, seasonal, compact)}
          {general.length > 0 && renderPaginatedGroup('general', SECTION_META.general.label, SECTION_META.general, general, compact)}
        </div>
      );
    }
    if (groupMode === 'cadence') {
      const groups = CADENCE_ORDER.map((cadence) => ({
        cadence,
        items: filteredTasks.filter((task) => task.cadence === cadence),
        meta: SECTION_META[cadence],
      })).filter((group) => group.items.length > 0);
      return (
        <div className="space-y-6">
          {groups.map((group) => renderPaginatedGroup(group.cadence, group.meta.label, group.meta, group.items, compact))}
        </div>
      );
    }
    return renderPaginatedGroup('all', 'Misiones', null, filteredTasks, compact);
  };

  const toggleFilter = (setter: Dispatch<SetStateAction<string[]>>, value: string) => {
    setter((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]));
  };

  const filterChip = (active: boolean, color = '#22d3ee') => `inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
    active ? 'text-white shadow-sm' : 'border-white/10 bg-black/30 text-white/45 hover:border-white/25 hover:text-white'
  }`;

  const filterGroupOptions: Array<{
    title: string;
    icon: ReactNode;
    color: string;
    options: Array<{ id: string; label: string; icon?: ReactNode }>;
    values: string[];
    setter: Dispatch<SetStateAction<string[]>>;
  }> = [
    {
      title: 'Etiquetas',
      icon: <LeafGlyph size={12} />,
      color: '#22c55e',
      values: tagFilter,
      setter: setTagFilter,
      options: [
        { id: 'daily', label: 'Diaria', icon: <SunGlyph size={11} /> },
        { id: 'weekly', label: 'Semanal', icon: <CalendarWeekGlyph size={11} /> },
        { id: 'monthly', label: 'Mensual', icon: <CalendarMonthGlyph size={11} /> },
        { id: 'seasonal', label: 'Temporada', icon: <LeafGlyph size={11} /> },
        { id: 'new', label: 'Nueva', icon: <SparkleGlyph size={11} /> },
      ],
    },
    {
      title: 'Recompensas',
      icon: <GiftGlyph size={12} />,
      color: '#ff33cc',
      values: rewardFilter,
      setter: setRewardFilter,
      options: [
        { id: 'beatz', label: 'Beatz', icon: <BeatzIcon size={11} /> },
        { id: 'xp', label: 'EXP', icon: <IvoryExpIcon size={11} /> },
        { id: 'coins', label: 'Moneda de temporada', icon: activeSeason ? <SeasonCurrencyGlyph icon={activeSeason.currency.icon} size={11} /> : <StarGlyph size={11} /> },
        { id: 'item', label: 'Artículo', icon: <BoxGlyph size={11} /> },
      ],
    },
    {
      title: 'Progreso',
      icon: <TargetGlyph size={12} />,
      color: '#f59e0b',
      values: progressFilter,
      setter: setProgressFilter,
      options: [
        { id: 'claimable', label: 'Lista para reclamar', icon: <GiftGlyph size={11} /> },
        { id: 'pending', label: 'En curso', icon: <ClockGlyph size={11} /> },
        { id: 'complete', label: 'Completada', icon: <CheckGlyph size={11} /> },
        { id: 'claimed', label: 'Reclamada', icon: <CheckGlyph size={11} /> },
      ],
    },
  ];

  return (
    <div className={`space-y-4 ${compact ? '' : 'w-full'}`}>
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
              <FlameGlyph active={streakActive} frozen={streakFrozen} size={26} />
            </span>
            <div>
              <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.3em] text-orange-200/70"><FlameGlyph active={false} frozen={false} size={11} /> Racha de misiones</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 font-header text-2xl font-black italic tracking-tight text-white">
                  <CalendarGlyph size={19} className="text-orange-300" /> {dayLabel(streakDays)}
                </span>
                {multiplier > 1 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-orange-400/40 bg-orange-500/15 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-orange-200">
                    <TargetGlyph size={10} /> x{multiplier} en misiones
                  </span>
                )}
                {streak?.double_or_nothing && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-400/40 bg-fuchsia-500/15 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-200">
                    <SparkleGlyph size={10} /> Doble o nada x4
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
              <p className="mt-1 flex flex-wrap items-center gap-1 text-[8px] font-bold uppercase tracking-widest text-white/25">
                <SparkleGlyph size={10} /> Hitos ocultos de racha · al alcanzarlos aparece Doble o Nada · récord: {dayLabel(streak?.longest_days ?? 0)}
              </p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            {!goalEditing ? (
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setGoalInput(String(goalDays ?? Math.max(7, streakDays + 1)));
                    setGoalEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-orange-300/35 bg-orange-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-orange-200 transition hover:bg-orange-400/20"
                >
                  {goalDays ? <EditGlyph size={12} /> : <TargetGlyph size={12} />}
                  {goalDays ? 'Editar meta' : 'Meta de racha'}
                </button>
                {goalDays && (
                  <button
                    type="button"
                    disabled={busy === 'goal'}
                    onClick={() => void saveGoal(null)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/45 transition hover:text-white disabled:opacity-40"
                  >
                    <TrashGlyph size={12} /> Quitar meta
                  </button>
                )}
                {boosters.length > 0 ? (
                  onOpenInventory ? (
                    <button type="button" onClick={() => onOpenInventory('booster')} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-amber-200 transition hover:bg-amber-400/20">
                      <ArchiveGlyph size={12} /> Potenciadores en inventario
                    </button>
                  ) : (
                    <Link href="/inventory?category=booster" className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-amber-200 transition hover:bg-amber-400/20">
                      <ArchiveGlyph size={12} /> Potenciadores en inventario
                    </Link>
                  )
                ) : onOpenShop ? (
                  <button type="button" onClick={onOpenShop} className="inline-flex items-center gap-1.5 rounded-xl border border-orange-300/35 bg-orange-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-orange-200 transition hover:bg-orange-400/20">
                    <StoreGlyph size={12} /> Comprar en Twangies
                  </button>
                ) : (
                  <Link href="/shop" className="inline-flex items-center gap-1.5 rounded-xl border border-orange-300/35 bg-orange-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-orange-200 transition hover:bg-orange-400/20">
                    <StoreGlyph size={12} /> Comprar en Twangies
                  </Link>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <label className="relative">
                  <CalendarGlyph size={12} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-orange-300/70" />
                  <input
                    type="number"
                    min={2}
                    max={100000}
                    value={goalInput}
                    onChange={(event) => setGoalInput(event.target.value)}
                    aria-label="Días de meta de racha"
                    className="w-24 rounded-xl border border-orange-300/35 bg-black/50 py-1.5 pl-8 pr-2 text-[11px] font-bold text-white outline-none focus:border-orange-300"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy === 'goal' || Number(goalInput) < 2}
                  onClick={() => void saveGoal(Number(goalInput))}
                  className="inline-flex items-center gap-1 rounded-xl bg-orange-400 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-black disabled:opacity-40"
                >
                  <CheckGlyph size={11} /> Guardar
                </button>
                <button
                  type="button"
                  onClick={() => setGoalEditing(false)}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/45"
                >
                  <CloseGlyph size={10} /> Cancelar
                </button>
              </div>
            )}
          </div>
        </div>

        {goalDays && (
          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[8px] font-black uppercase tracking-widest text-white/45">
              <span className="inline-flex items-center gap-1.5"><TargetGlyph size={11} className="text-orange-300" /> Meta de racha: {dayLabel(goalDays)}</span>
              <span className="inline-flex items-center gap-1.5"><CalendarGlyph size={11} className="text-fuchsia-300" /> {streakDays}/{goalDays} {goalDays === 1 ? 'día' : 'días'} · {Math.round(goalProgress)}%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full border border-white/10 bg-black/60">
              <div
                className="h-full rounded-full bg-gradient-to-r from-orange-400 via-amber-300 to-fuchsia-400 shadow-[0_0_16px_rgba(251,146,60,0.55)] transition-all duration-500"
                style={{ width: `${goalProgress}%` }}
              />
            </div>
          </div>
        )}

        {boosters.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/5 pt-3">
            <span className="inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest text-white/35"><BoxGlyph size={11} /> Potenciadores:</span>
            {boosters.map((booster) => (
              <span key={booster.item_id} className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/65" title={booster.description}>
                {booster.name} · x{booster.quantity}
                {booster.auto_use && <span className="text-emerald-300">· AUTO</span>}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* RECOMPENSA DIARIA */}
      <div className="relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-yellow-400/25 bg-gradient-to-r from-yellow-400/10 via-black/40 to-orange-500/5 p-4">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-yellow-300/40 bg-yellow-300/15 text-yellow-200"><GiftGlyph size={19} /></span>
          <div>
            <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-yellow-300"><CalendarGlyph size={11} /> Recompensa diaria de inicio de sesión</p>
            <p className="mt-1 flex flex-wrap items-center gap-2 font-header text-xl font-black text-white">
              {daily?.can_claim ? (
                <>
                  <span className="inline-flex items-center gap-1.5 text-fuchsia-100"><BeatzIcon size={18} /> {daily?.next_points ?? 10} Beatz</span>
                  <span className="text-white/25">·</span>
                  <span className="inline-flex items-center gap-1.5 text-cyan-100"><IvoryExpIcon size={16} /> {daily?.next_xp ?? 5} EXP</span>
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5"><CalendarGlyph size={18} className="text-yellow-300" /> Racha de login: {dayLabel(daily?.streak ?? 0)}</span>
              )}
            </p>
            <p className="text-[9px] uppercase tracking-widest text-white/35">
              {daily?.can_claim ? 'Disponible hoy' : 'Vuelve mañana para continuar la racha de login'}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={!daily?.can_claim || busy !== null}
          onClick={() => void handleDaily()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-yellow-300 to-amber-400 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-black shadow-[0_0_22px_-10px_rgba(253,224,71,0.9)] transition hover:brightness-110 disabled:opacity-40 disabled:shadow-none"
        >
          {busy === 'daily' ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-black/30 border-t-black" /> : daily?.can_claim ? <GiftGlyph size={13} /> : <CheckGlyph size={13} />}
          {busy === 'daily' ? 'Reclamando…' : daily?.can_claim ? 'Reclamar' : 'Reclamado'}
        </button>
      </div>
      {error && <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2 text-[10px] font-bold text-red-300">{error}</p>}

      {/* CABECERA MISIONES + BUSCADOR + FILTROS */}
      <div className="space-y-3 rounded-2xl border border-white/10 bg-black/30 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.25em] text-white/45"><TargetGlyph size={13} className="text-cyan-300" /> Misiones activas</p>
            <button
              type="button"
              disabled={busy !== null || claimableTasks.length === 0}
              onClick={() => void handleAllTasks()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300/35 bg-emerald-400/10 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-emerald-200 transition hover:bg-emerald-400/20 disabled:opacity-35"
            >
              {busy === 'all' ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-emerald-200/30 border-t-emerald-200" /> : claimableTasks.length > 0 ? <GiftGlyph size={11} /> : <CheckGlyph size={11} />}
              {busy === 'all' ? 'Reclamando…' : `Reclamar todo${claimableTasks.length > 0 ? ` (${claimableTasks.length})` : ''}`}
            </button>
          </div>
          {multiplier > 1 && (
            <span className="inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest text-orange-200"><TargetGlyph size={11} /> Multiplicador actual x{multiplier} aplicado al reclamar</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35"><SearchGlyph size={14} /></span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar misiones, recompensas o etiquetas…"
              aria-label="Buscar misiones"
              className="h-9 w-full rounded-xl border border-white/10 bg-black/45 pl-9 pr-8 text-[10px] font-bold text-white outline-none placeholder:text-white/25 focus:border-cyan-300/60"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Limpiar búsqueda" className="absolute right-2 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-white/35 hover:bg-white/10 hover:text-white">
                <CloseGlyph size={11} />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
            className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-[8px] font-black uppercase tracking-widest transition ${filtersOpen || activeFilterCount > 0 ? 'border-cyan-300/50 bg-cyan-400/15 text-cyan-100' : 'border-white/10 bg-black/40 text-white/55 hover:border-white/25 hover:text-white'}`}
          >
            <FilterGlyph size={13} /> Filtros
            {activeFilterCount > 0 && <span className="rounded-full bg-cyan-300 px-1.5 py-0.5 text-[7px] text-black">{activeFilterCount}</span>}
          </button>
          <div className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/10 bg-black/40 px-1.5">
            <SortGlyph size={12} className="text-white/40" />
            <button type="button" onClick={() => setSortOrder((order) => (order === 'desc' ? 'asc' : 'desc'))} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[8px] font-black uppercase tracking-widest text-white/60 hover:bg-white/5 hover:text-white" title="Cambiar orden">
              {sortOrder === 'desc' ? <ArrowDownGlyph size={11} /> : <ArrowUpGlyph size={11} />} {sortOrder === 'desc' ? 'Descendente' : 'Ascendente'}
            </button>
          </div>
          <div className="inline-flex h-9 items-center gap-1 rounded-xl border border-white/10 bg-black/40 px-1.5" role="group" aria-label="Agrupación">
            <LayersGlyph size={12} className="text-white/40" />
            {([
              { id: 'cadence' as const, label: 'Frecuencia' },
              { id: 'season' as const, label: 'Temporada' },
              { id: 'none' as const, label: 'Lista' },
            ]).map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setGroupMode(mode.id)}
                aria-pressed={groupMode === mode.id}
                className={`rounded-lg px-2 py-1 text-[8px] font-black uppercase tracking-widest transition ${groupMode === mode.id ? 'bg-white/15 text-white' : 'text-white/40 hover:text-white'}`}
              >
                {mode.label}
              </button>
            ))}
          </div>
        </div>

        {filtersOpen && (
          <div className="space-y-3 rounded-2xl border border-white/10 bg-black/35 p-3">
            {filterGroupOptions.map((group) => (
              <div key={group.title}>
                <p className="mb-1.5 flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em]" style={{ color: group.color }}>{group.icon} {group.title}</p>
                <div className="flex flex-wrap gap-1.5">
                  {group.options.map((option) => {
                    const active = group.values.includes(option.id);
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleFilter(group.setter, option.id)}
                        className={filterChip(active, group.color)}
                        style={active ? { borderColor: `${group.color}70`, backgroundColor: `${group.color}22`, color: '#fff' } : undefined}
                      >
                        {option.icon ? <span style={{ color: active ? group.color : undefined }}>{option.icon}</span> : null}
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="grid gap-2 border-t border-white/5 pt-3 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-cyan-200"><SortGlyph size={12} /> Ordenar por</p>
                <div className="flex flex-wrap gap-1.5">
                  {([
                    { id: 'default' as const, label: 'Recomendado', icon: <SparkleGlyph size={11} /> },
                    { id: 'reward' as const, label: 'Recompensa', icon: <BeatzIcon size={11} /> },
                    { id: 'progress' as const, label: 'Progreso', icon: <TargetGlyph size={11} /> },
                    { id: 'title' as const, label: 'Título', icon: <ListGlyph size={11} /> },
                  ]).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={sortField === option.id}
                      onClick={() => setSortField(option.id)}
                      className={filterChip(sortField === option.id, '#22d3ee')}
                      style={sortField === option.id ? { borderColor: 'rgba(34,211,238,.55)', backgroundColor: 'rgba(34,211,238,.16)', color: '#fff' } : undefined}
                    >
                      {option.icon} {option.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-fuchsia-200"><LayersGlyph size={12} /> Agrupar por</p>
                <div className="flex flex-wrap gap-1.5">
                  {([
                    { id: 'cadence' as const, label: 'Frecuencia (diaria/semanal/mensual)', icon: <CalendarGlyph size={11} /> },
                    { id: 'season' as const, label: 'Temporada actual / generales', icon: <LeafGlyph size={11} /> },
                    { id: 'none' as const, label: 'Sin agrupar', icon: <ListGlyph size={11} /> },
                  ]).map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={groupMode === option.id}
                      onClick={() => setGroupMode(option.id)}
                      className={filterChip(groupMode === option.id, '#ff33cc')}
                      style={groupMode === option.id ? { borderColor: 'rgba(255,51,204,.55)', backgroundColor: 'rgba(255,51,204,.16)', color: '#fff' } : undefined}
                    >
                      {option.icon} {option.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {activeFilterCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 pt-2.5">
                <span className="text-[7px] font-black uppercase tracking-widest text-white/30">Filtros activos:</span>
                {tagFilter.map((value) => (
                  <button key={`tag-${value}`} type="button" onClick={() => toggleFilter(setTagFilter, value)} className="inline-flex items-center gap-1 rounded-full border border-emerald-300/35 bg-emerald-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-200 hover:bg-emerald-400/20">{value === 'new' ? 'Nueva' : value === 'seasonal' ? 'Temporada' : value} <CloseGlyph size={9} /></button>
                ))}
                {rewardFilter.map((value) => (
                  <button key={`reward-${value}`} type="button" onClick={() => toggleFilter(setRewardFilter, value)} className="inline-flex items-center gap-1 rounded-full border border-fuchsia-300/35 bg-fuchsia-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-fuchsia-200 hover:bg-fuchsia-400/20">{value} <CloseGlyph size={9} /></button>
                ))}
                {progressFilter.map((value) => (
                  <button key={`progress-${value}`} type="button" onClick={() => toggleFilter(setProgressFilter, value)} className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-amber-200 hover:bg-amber-400/20">{value === 'claimable' ? 'Lista' : value === 'claimed' ? 'Reclamada' : value === 'complete' ? 'Completada' : 'En curso'} <CloseGlyph size={9} /></button>
                ))}
                <button type="button" onClick={() => { setTagFilter([]); setRewardFilter([]); setProgressFilter([]); }} className="ml-auto text-[7px] font-black uppercase tracking-widest text-white/35 underline underline-offset-2 hover:text-white">Quitar todos</button>
              </div>
            )}
          </div>
        )}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200"><SearchGlyph size={10} /> {pluralizeCount(filteredTasks.length, 'coincidencia', 'coincidencias')}</span>
            {query.trim() && <span className="rounded-full border border-white/10 bg-black/35 px-2 py-0.5 text-[7px] font-bold text-white/45">“{query.trim()}”</span>}
          </div>
        )}
      </div>
      {notice && <p className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-3 py-2 text-[10px] font-bold text-emerald-300">{notice}</p>}
      {renderResults()}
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
  onOpenEvents,
}: {
  open: boolean;
  onClose: () => void;
  onOpenInventory?: (category?: string) => void;
  onOpenShop?: () => void;
  onOpenLogin?: () => void;
  onOpenEvents?: () => void;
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
        className="relative flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-[#07070d] shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-cyan-300/35 bg-cyan-400/10 text-cyan-200 shadow-[0_0_24px_-10px_rgba(34,211,238,0.8)]">
              <TargetGlyph size={20} />
            </span>
            <div>
              <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.3em] text-neon-cyan"><TrophyGlyph size={11} /> Centro de misiones</p>
              <h3 className="flex items-center gap-2 font-header text-xl font-black uppercase italic tracking-tight text-white"><GiftGlyph size={18} className="text-yellow-300" /> Misiones</h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar misiones"
              className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 transition hover:text-white"
            >
              <CloseGlyph size={14} />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto p-5 custom-scrollbar">
          <MissionsPanel compact onOpenInventory={onOpenInventory} onOpenShop={onOpenShop} onOpenLogin={onOpenLogin} onOpenEvents={onOpenEvents} />
        </div>
      </div>
    </div>
  );
}
