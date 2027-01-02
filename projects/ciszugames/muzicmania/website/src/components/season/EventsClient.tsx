'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Icon, useToast } from '@ciszu/ui';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { SEASON_CONFIGS, localized } from '@/lib/seasons';
import {
  AGENDA_SYSTEMS,
  agendaEntryTitle,
  agendaModeLabel,
  agendaSystemLabel,
  type AgendaEntryPublic,
  type AgendaSystem,
} from '@/lib/agenda';
import { updateAgendaPreferences } from '@/lib/seasonClient';
import { SeasonNewBadge } from './SeasonUi';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { SEASON_EVENT_TRACKS, type SeasonEventTrack } from '@/data/seasonEvents';
import { supabase } from '@/config/supabase';

function difficultyLocalized(difficulty: string, lang: string) {
  const es: Record<string, string> = { Easy: 'Fácil', Normal: 'Normal', Hard: 'Difícil', Convert: 'Muy difícil', Expert: 'Experto', Unclassified: 'Sin clasificar' };
  return lang.startsWith('es') ? es[difficulty] ?? difficulty : difficulty;
}

const AGENDA_SYSTEM_ICONS: Record<AgendaSystem, 'calendar' | 'ticket' | 'trophy' | 'sparkles'> = {
  season: 'calendar',
  pass: 'ticket',
  event: 'trophy',
  decoration: 'sparkles',
};

const AGENDA_SYSTEM_ACCENTS: Record<AgendaSystem, string> = {
  season: '#38bdf8',
  pass: '#c084fc',
  event: '#fbbf24',
  decoration: '#f472b6',
};

function localizedFestivity(raw: string | null | undefined, lang: string): string | null {
  if (!raw || !raw.trim()) return null;
  const normalized = raw.trim().toLowerCase()
    .replace(/^event_/, '')
    .replace(/^decoration_/, '')
    .replace(/_\d{4}$/, '')
    .replace(/[\s-]+/g, '_');
  const config = SEASON_CONFIGS.find((item) => (
    item.slug === normalized
    || item.id === normalized
    || item.name.en.toLowerCase().replace(/[^a-z0-9]+/g, '_') === normalized
  ));
  if (config) return localized(config.name, lang);
  return raw
    .replace(/^[a-z]+_/i, '')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function EventCover({
  track,
  className = '',
  size = 'h-16 w-16',
}: {
  track: SeasonEventTrack;
  className?: string;
  size?: string;
}) {
  const [failed, setFailed] = useState(false);
  const cover = track.coverPath || track.cover_url || '';
  return (
    <span className={`relative block ${size} shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-black ${className}`}>
      {cover && !failed ? (
        <img src={cover} alt={`Portada de ${track.name}`} className="h-full w-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <span className="grid h-full w-full place-items-center text-white/30">
          <Icon name="music" size={22} />
        </span>
      )}
    </span>
  );
}

interface EventsClientProps {
  /** Inicia un evento de temporada dentro de la app sin navegar a otra página. */
  onPlayEvent?: (eventKey: string) => void;
  /** Inicia un nivel/track asociado a un evento especial (o cae al evento de temporada). */
  onPlayLevel?: (trackId: string, fallbackEventKey?: string) => void;
}

export default function EventsClient({ onPlayEvent, onPlayLevel }: EventsClientProps = {}) {
  const { data, loading, refresh } = useSeason();
  const { t, lang } = useSeasonT();
  const { toast } = useToast();
  const es = lang.startsWith('es');
  const [stats, setStats] = useState<Record<string, { plays: number; likes: number }>>({});
  const [liked, setLiked] = useState<string[]>([]);
  const [likeBusy, setLikeBusy] = useState<string | null>(null);
  const [agendaBusy, setAgendaBusy] = useState<string | null>(null);
  const [agendaQuery, setAgendaQuery] = useState('');
  const [agendaSystem, setAgendaSystem] = useState<'all' | AgendaSystem>('all');
  const [agendaSource, setAgendaSource] = useState<'all' | 'auto' | 'manual'>('all');
  const [agendaSort, setAgendaSort] = useState<'soon' | 'recent' | 'alpha' | 'priority'>('soon');

  const loadStats = useCallback(async () => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      const response = await fetch('/api/tracks/stats', {
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const json = (await response.json().catch(() => ({}))) as {
        stats?: Record<string, { plays: number; likes: number }>;
        liked?: string[];
      };
      if (json.stats) {
        const normalized: Record<string, { plays: number; likes: number }> = {};
        for (const [id, stat] of Object.entries(json.stats)) {
          normalized[id] = { plays: Number(stat.plays) || 0, likes: Number(stat.likes) || 0 };
        }
        setStats(normalized);
      }
      setLiked(Array.isArray(json.liked) ? json.liked : []);
    } catch {
      /* contadores vacíos si la API no responde */
    }
  }, []);

  useEffect(() => {
    void loadStats();
    const { data: subscription } = supabase.auth.onAuthStateChange(() => { void loadStats(); });
    return () => subscription.subscription.unsubscribe();
  }, [loadStats]);

  const season = data?.season;
  const viewer = data?.viewer;

  const tracks = useMemo(
    () => [...SEASON_EVENT_TRACKS].sort((a, b) => {
      const activeKey = season?.eventKey;
      if (activeKey) {
        const aActive = a.eventKey === activeKey || a.month === season?.month;
        const bActive = b.eventKey === activeKey || b.month === season?.month;
        if (aActive !== bActive) return aActive ? -1 : 1;
      }
      return a.month - b.month;
    }),
    [season?.eventKey, season?.month],
  );

  const currentTrack = useMemo(
    () => tracks.find((track) => track.eventKey === season?.eventKey || track.month === season?.month) ?? tracks[0] ?? null,
    [tracks, season?.eventKey, season?.month],
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => {
    if (!selectedId && currentTrack) setSelectedId(currentTrack.id);
  }, [currentTrack, selectedId]);
  const selectedTrack = tracks.find((track) => track.id === selectedId) ?? currentTrack ?? tracks[0] ?? null;

  const completedKeys = useMemo(
    () => new Set((viewer?.eventCompletions ?? []).map((row) => row.event_key)),
    [viewer?.eventCompletions],
  );
  const isTrackCompleted = useCallback(
    (track: SeasonEventTrack) => {
      if (completedKeys.has(track.eventKey)) return true;
      const prefix = `event_${track.seasonSlug}_`;
      for (const key of completedKeys) {
        if (key.startsWith(prefix)) return true;
      }
      return false;
    },
    [completedKeys],
  );

  const toggleAgendaEntry = async (entryId: string, currentlyDisabled: boolean) => {
    if (!viewer) {
      toast(es ? 'Inicia sesión para guardar tus preferencias de agenda.' : 'Sign in to save your agenda preferences.', 'error');
      return;
    }
    setAgendaBusy(entryId);
    try {
      const current = data?.agenda?.preferences?.disabled_ids ?? [];
      const next = currentlyDisabled
        ? current.filter((id) => id !== entryId)
        : Array.from(new Set([...current, entryId]));
      await updateAgendaPreferences({ ...(data?.agenda?.preferences ?? {}), disabled_ids: next });
      await refresh();
    } catch {
      toast(es ? 'No se pudo guardar la preferencia de agenda.' : 'Could not save agenda preference.', 'error');
    } finally {
      setAgendaBusy(null);
    }
  };

  const formatAgendaDate = (value: string | null | undefined): string => {
    if (!value) return es ? 'Indefinido' : 'Indefinite';
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '—';
    return date.toLocaleString(es ? 'es-VE' : 'en-US', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      timeZone: 'UTC',
    }) + ' UTC';
  };

  const handleLike = async (trackId: string) => {
    let token: string | undefined;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      token = sessionData.session?.access_token;
    } catch {
      token = undefined;
    }
    if (!token) {
      toast(es ? 'Inicia sesión para dar me gusta.' : 'Sign in to like tracks.', 'error');
      return;
    }
    setLikeBusy(trackId);
    try {
      const desired = !liked.includes(trackId);
      const response = await fetch('/api/tracks/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ track_id: trackId, liked: desired }),
      });
      const json = (await response.json().catch(() => ({}))) as { liked?: boolean; likes?: number; plays?: number; error?: string };
      if (!response.ok) {
        toast(es ? 'No se pudo guardar el like.' : 'Could not save like.', 'error');
        return;
      }
      setLiked((current) => (json.liked ? [...new Set([...current, trackId])] : current.filter((id) => id !== trackId)));
      if (typeof json.likes === 'number') {
        setStats((current) => ({
          ...current,
          [trackId]: {
            plays: typeof json.plays === 'number' ? json.plays : current[trackId]?.plays ?? 0,
            likes: json.likes as number,
          },
        }));
      }
    } finally {
      setLikeBusy(null);
    }
  };

  const agendaEntries = useMemo<Array<AgendaEntryPublic & { active: boolean; disabled: boolean }>>(() => {
    const agenda = data?.agenda;
    if (!agenda) return [];
    const needle = agendaQuery.trim().toLowerCase();
    const list: Array<AgendaEntryPublic & { active: boolean; disabled: boolean }> = [];
    for (const system of AGENDA_SYSTEMS) {
      if (agendaSystem !== 'all' && agendaSystem !== system) continue;
      for (const entry of agenda.available[system] ?? []) {
        if (agendaSource !== 'all' && entry.source !== agendaSource) continue;
        const searchable = [
          entry.title,
          entry.titleEs,
          entry.description,
          entry.descriptionEs,
          entry.key,
          entry.festivity ?? '',
          localizedFestivity(entry.festivity, lang) ?? '',
          agendaSystemLabel(entry.system, lang),
          agendaSystemLabel(entry.system, lang === 'es' ? 'en' : 'es'),
        ].join(' ').toLowerCase();
        if (needle && !searchable.includes(needle)) continue;
        list.push({ ...entry, active: entry.active ?? true, disabled: Boolean(entry.disabled) });
      }
    }
    const startOf = (entry: AgendaEntryPublic) => {
      const ms = entry.startsAt ? Date.parse(entry.startsAt) : NaN;
      return Number.isFinite(ms) ? ms : Number.POSITIVE_INFINITY;
    };
    return list.sort((a, b) => {
      if (agendaSort === 'alpha') return agendaEntryTitle(a, lang).localeCompare(agendaEntryTitle(b, lang));
      if (agendaSort === 'priority') {
        if (b.priority !== a.priority) return b.priority - a.priority;
        return startOf(a) - startOf(b);
      }
      if (agendaSort === 'recent') {
        const aEnd = a.endsAt ? Date.parse(a.endsAt) : 0;
        const bEnd = b.endsAt ? Date.parse(b.endsAt) : 0;
        return bEnd - aEnd;
      }
      if (a.active !== b.active) return a.active ? -1 : 1;
      return startOf(a) - startOf(b);
    });
  }, [agendaQuery, agendaSort, agendaSource, agendaSystem, data?.agenda, lang]);

  const upcomingEntries = useMemo<AgendaEntryPublic[]>(() => {
    const agenda = data?.agenda;
    if (!agenda) return [];
    const needle = agendaQuery.trim().toLowerCase();
    const list = agenda.upcoming.filter((entry) => {
      if (agendaSystem !== 'all' && entry.system !== agendaSystem) return false;
      if (agendaSource !== 'all' && entry.source !== agendaSource) return false;
      if (!needle) return true;
      return [
        entry.title, entry.titleEs, entry.description, entry.descriptionEs, entry.key,
        entry.festivity ?? '', localizedFestivity(entry.festivity, lang) ?? '',
        agendaSystemLabel(entry.system, lang),
      ].join(' ').toLowerCase().includes(needle);
    });
    const startOf = (entry: AgendaEntryPublic) => {
      const ms = entry.startsAt ? Date.parse(entry.startsAt) : NaN;
      return Number.isFinite(ms) ? ms : Number.POSITIVE_INFINITY;
    };
    return list.sort((a, b) => {
      if (agendaSort === 'alpha') return agendaEntryTitle(a, lang).localeCompare(agendaEntryTitle(b, lang));
      if (agendaSort === 'recent') {
        const aEnd = a.endsAt ? Date.parse(a.endsAt) : 0;
        const bEnd = b.endsAt ? Date.parse(b.endsAt) : 0;
        return bEnd - aEnd;
      }
      if (agendaSort === 'priority') {
        if (b.priority !== a.priority) return b.priority - a.priority;
        return startOf(a) - startOf(b);
      }
      if (a.active !== b.active) return a.active ? -1 : 1;
      return startOf(a) - startOf(b);
    });
  }, [agendaQuery, agendaSort, agendaSource, agendaSystem, data?.agenda, lang]);

  if (loading && !data) {
    return <p className="py-20 text-center text-[10px] font-black uppercase tracking-widest text-white/40">{t('loading')}</p>;
  }
  if (!season || !selectedTrack) return null;

  const selectedConfig = SEASON_CONFIGS.find((config) => config.slug === selectedTrack.seasonSlug) ?? null;
  const selectedIsCurrent = selectedTrack.eventKey === season.eventKey || selectedTrack.month === season.month;
  const selectedCompleted = isTrackCompleted(selectedTrack);
  const selectedPlayable = selectedIsCurrent || selectedCompleted;
  const selectedColors = selectedConfig?.colors ?? season.colors;
  const selectedEventTitle = selectedIsCurrent
    ? localized(season.eventTitle, lang)
    : selectedConfig
      ? localized({ en: `Event ${selectedConfig.name.en} ${season.year}`, es: `Evento ${selectedConfig.name.es} ${season.year}` }, lang)
      : selectedTrack.name;
  const selectedSongTitle = selectedConfig ? localized(selectedConfig.song.title, lang) : selectedTrack.name;
  const selectedTagline = selectedConfig ? localized(selectedConfig.tagline, lang) : '';
  const selectedDescription = selectedConfig ? localized(selectedConfig.song.description, lang) : selectedTrack.description;
  const selectedRewards = selectedIsCurrent ? season.eventRewards : selectedConfig?.eventRewards;
  const selectedStats = stats[selectedTrack.id] ?? { plays: 0, likes: 0 };
  const selectedLiked = liked.includes(selectedTrack.id);
  const availableCount = (data?.agenda?.available.event?.length ?? 0) + (data?.agenda?.available.decoration?.length ?? 0)
    + (data?.agenda?.available.season?.length ?? 0) + (data?.agenda?.available.pass?.length ?? 0);

  const renderPlayEventButton = (eventKey: string, className: string, style?: React.CSSProperties) => {
    const content = <><Icon name="play" size={12} /> {es ? 'Jugar evento' : 'Play event'}</>;
    if (onPlayEvent) {
      return (
        <button type="button" onClick={() => onPlayEvent(eventKey)} className={className} style={style}>
          {content}
        </button>
      );
    }
    return (
      <Link href={`/play?event=${encodeURIComponent(eventKey)}`} className={className} style={style}>
        {content}
      </Link>
    );
  };

  return (
    <div className="space-y-6">
      <header className="relative overflow-hidden rounded-[2rem] border bg-black/50 p-5 sm:p-7" style={{ borderColor: `${season.colors.primary}55` }}>
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{ background: `radial-gradient(circle at 10% 0%, ${season.colors.primary}44, transparent 45%), radial-gradient(circle at 90% 90%, ${season.colors.secondary}33, transparent 50%)` }}
        />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.35em]" style={{ color: season.colors.primary }}>
              <Icon name="trophy" size={13} /> {t('seasons')} · {es ? 'Álbum oficial de eventos' : 'Official events album'}
            </p>
            <h1 className="mt-2 font-header text-4xl font-black uppercase italic tracking-tight text-white sm:text-5xl">
              {es ? 'Eventos de temporada' : 'Seasonal events'}
            </h1>
            <p className="mt-1 max-w-2xl text-[10px] font-bold uppercase tracking-widest text-white/45">
              {es
                ? '12 eventos, uno por cada mes del año. El evento activo es el de la temporada actual; los completados quedan disponibles para volver a jugarlos.'
                : '12 events, one for every month of the year. The active event is the current season; completed events stay available to replay.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-300/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-amber-200">
              <BeatzIcon size={12} /> +{season.eventRewards.beatz}
            </span>
            <Link href="/season-pass" className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/80 transition hover:bg-white/10 hover:text-white">
              <Icon name="ticket" size={12} /> {t('openSeasonPass')}
            </Link>
          </div>
        </div>
      </header>

      {/* 1. EVENTO DISPONIBLE / DESTACADO */}
      <section
        className="overflow-hidden rounded-[2rem] border bg-black/50"
        style={{ borderColor: `${selectedColors.primary}55` }}
        data-event-featured="1"
      >
        <div
          className="relative p-5 sm:p-6"
          style={{
            background: `radial-gradient(circle at 0% 0%, ${selectedColors.primary}26, transparent 50%), radial-gradient(circle at 100% 100%, ${selectedColors.secondary}20, transparent 55%)`,
          }}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.3em]" style={{ color: selectedColors.primary }}>
                <Icon name="play" size={11} /> {es ? 'Evento disponible' : 'Featured event'}
              </p>
              <h2 className="mt-1 font-header text-2xl font-black uppercase italic tracking-tight text-white sm:text-3xl">
                {selectedEventTitle}
              </h2>
            </div>
            {selectedIsCurrent && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-[7px] font-black uppercase tracking-widest text-emerald-200">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" /> {es ? 'Temporada actual' : 'Current season'}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-start gap-5">
            <div className="relative">
              <EventCover track={selectedTrack} size="h-32 w-32 sm:h-40 sm:w-40" />
              {selectedTrack.bannerPath && (
                <img
                  src={selectedTrack.bannerPath}
                  alt=""
                  className="pointer-events-none absolute -bottom-2 -right-2 hidden h-12 w-24 rounded-lg border border-white/15 object-cover shadow-xl sm:block"
                  onError={(event) => { event.currentTarget.style.display = 'none'; }}
                />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border px-2.5 py-0.5 text-[7px] font-black uppercase tracking-widest" style={{ color: selectedColors.primary, borderColor: `${selectedColors.primary}55`, backgroundColor: `${selectedColors.primary}14` }}>
                  {es ? 'Evento' : 'Event'} · {selectedEventTitle}
                </span>
                {selectedIsCurrent && <SeasonNewBadge />}
                {selectedCompleted && !selectedIsCurrent && (
                  <span className="rounded-full border border-neon-cyan/35 bg-neon-cyan/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-neon-cyan">
                    {t('completed')}
                  </span>
                )}
                {!selectedPlayable && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/45">
                    <Icon name="lock" size={8} /> {es ? 'Se desbloquea en su temporada' : 'Unlocks in its season'}
                  </span>
                )}
              </div>
              <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-white/55">
                {selectedSongTitle} · {selectedTrack.artist} · {selectedTrack.duration} · {selectedTrack.bpm} BPM · {difficultyLocalized(selectedTrack.difficulty, lang)}
              </p>
              {selectedTagline && <p className="mt-2 text-xs font-bold italic text-white/55">“{selectedTagline}”</p>}
              <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-white/65">{selectedDescription || selectedTrack.description}</p>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-white/60">
                {selectedRewards && Number(selectedRewards.xp ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-black/35 px-2 py-1"><Icon name="star" size={10} className="text-amber-300" /> +{Number(selectedRewards.xp)} XP</span>
                )}
                {selectedRewards && Number(selectedRewards.beatz ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-black/35 px-2 py-1"><BeatzIcon size={11} /> +{Number(selectedRewards.beatz)} Beatz</span>
                )}
                {selectedRewards && Number(selectedRewards.coins ?? 0) > 0 && selectedConfig && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-black/35 px-2 py-1"><Icon name="money" size={10} /> +{Number(selectedRewards.coins)} {localized(selectedConfig.currency.short, lang)}</span>
                )}
                {selectedConfig && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-black/35 px-2 py-1"><Icon name="calendar" size={10} /> {es ? 'Mes' : 'Month'} {String(selectedTrack.month).padStart(2, '0')}</span>
                )}
              </div>
            </div>

            <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-col sm:items-stretch">
              <span className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black text-white/70" title={es ? 'Reproducciones' : 'Plays'}>
                <Icon name="play" size={11} className="text-neon-cyan" /> {selectedStats.plays.toLocaleString()}
              </span>
              <button
                type="button"
                onClick={() => void handleLike(selectedTrack.id)}
                disabled={likeBusy === selectedTrack.id}
                aria-label={es ? `Me gusta ${selectedTrack.name}` : `Like ${selectedTrack.name}`}
                className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border px-3 text-[10px] font-mono font-bold transition disabled:opacity-40 ${
                  selectedLiked
                    ? 'border-neon-pink/45 bg-neon-pink/10 text-neon-pink'
                    : 'border-white/10 bg-white/5 text-white/50 hover:border-white/25 hover:text-white'
                }`}
              >
                <Icon name="heart" size={13} /> {selectedStats.likes.toLocaleString()}
              </button>
              {selectedPlayable ? (
                renderPlayEventButton(
                  selectedTrack.eventKey,
                  'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-[9px] font-black uppercase tracking-widest text-black transition hover:brightness-110',
                  { backgroundColor: selectedColors.primary },
                )
              ) : (
                <span className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 text-center text-[8px] font-black uppercase tracking-widest text-white/40">
                  <Icon name="lock" size={11} /> {es ? 'Completa su temporada' : 'Complete its season'}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. EVENTOS DISPONIBLES */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="inline-flex items-center gap-2 font-header text-lg font-black uppercase italic tracking-tight text-white">
              <Icon name="calendar" size={18} className="text-neon-cyan" />
              {es ? 'Eventos disponibles' : 'Available events'}
            </h2>
            <p className="text-[8px] font-black uppercase tracking-widest text-white/40">
              {es
                ? `${tracks.length} eventos en el año · selecciona uno para ver su portada, canción y detalles`
                : `${tracks.length} events this year · select one to see its cover, song and details`}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/45">
            <Icon name="sparkles" size={11} /> {completedKeys.size} {es ? 'completados' : 'completed'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {tracks.map((track) => {
            const config = SEASON_CONFIGS.find((item) => item.slug === track.seasonSlug);
            const colors = config?.colors ?? season.colors;
            const isCurrent = track.eventKey === season.eventKey || track.month === season.month;
            const completed = isTrackCompleted(track);
            const selected = selectedTrack.id === track.id;
            const eventName = config ? localized(config.name, lang) : track.name;
            const songName = config ? localized(config.song.title, lang) : track.name;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => setSelectedId(track.id)}
                aria-pressed={selected}
                className={`group overflow-hidden rounded-2xl border text-left transition ${
                  selected
                    ? 'border-white/40 bg-white/[0.08] shadow-[0_0_35px_-16px_rgba(103,232,249,0.75)]'
                    : 'border-white/10 bg-black/40 hover:border-white/25 hover:bg-white/[0.04]'
                }`}
                style={selected ? { borderColor: `${colors.primary}99` } : undefined}
              >
                <div className="relative">
                  <EventCover track={track} size="h-24 w-full" className="!rounded-none !border-0" />
                  <span className="absolute left-2 top-2 rounded-full border border-white/15 bg-black/75 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/80 backdrop-blur-sm">
                    {String(track.month).padStart(2, '0')} · {es ? 'Mes' : 'Month'}
                  </span>
                  {isCurrent && (
                    <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2 py-0.5 text-[6px] font-black uppercase tracking-widest text-emerald-200 backdrop-blur-sm">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" /> {es ? 'ACTUAL' : 'LIVE'}
                    </span>
                  )}
                  {!isCurrent && completed && (
                    <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-neon-cyan/40 bg-neon-cyan/20 px-2 py-0.5 text-[6px] font-black uppercase tracking-widest text-neon-cyan backdrop-blur-sm">
                      <Icon name="check" size={7} /> {es ? 'COMPLETADO' : 'DONE'}
                    </span>
                  )}
                  {!isCurrent && !completed && (
                    <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/70 px-2 py-0.5 text-[6px] font-black uppercase tracking-widest text-white/50 backdrop-blur-sm">
                      <Icon name="lock" size={7} /> {es ? 'BLOQUEADO' : 'LOCKED'}
                    </span>
                  )}
                </div>
                <div className="p-2.5">
                  <p className="truncate font-header text-[11px] font-black uppercase italic text-white" style={{ color: selected ? colors.primary : undefined }}>{eventName}</p>
                  <p className="mt-0.5 truncate text-[8px] font-bold uppercase tracking-widest text-white/40">{songName}</p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-[7px] font-black uppercase tracking-widest text-white/30">
                    <Icon name="timer" size={8} /> {track.bpm} BPM · {difficultyLocalized(track.difficulty, lang)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. AGENDA */}
      {data?.agenda && (
        <section className="space-y-4 rounded-[2rem] border border-white/10 bg-black/35 p-4 sm:p-5" data-agenda-panel="1">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="inline-flex items-center gap-2 font-header text-lg font-black uppercase italic tracking-tight text-white">
                <Icon name="calendar" size={18} className="text-neon-cyan" />
                {es ? 'Agenda MuzicMania' : 'MuzicMania agenda'}
              </h2>
              <p className="text-[8px] font-black uppercase tracking-widest text-white/40">
                {es
                  ? 'Sistemas independientes: temporada, pase, eventos y decoraciones con ventanas exactas (UTC, segundos)'
                  : 'Independent systems: season, pass, events and decorations with exact windows (UTC, seconds)'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/45">
              <Icon name="clock" size={11} /> {availableCount} {es ? 'activos' : 'active'} · {data.agenda.upcoming.length} {es ? 'próximos' : 'upcoming'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/40 p-3">
            <label className="relative min-w-[200px] flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35"><Icon name="search" size={13} /></span>
              <input
                value={agendaQuery}
                onChange={(event) => setAgendaQuery(event.target.value)}
                placeholder={es ? 'Buscar en la agenda: evento, temporada, festividad…' : 'Search agenda: event, season, festivity…'}
                className="h-9 w-full rounded-xl border border-white/10 bg-black/50 pl-9 pr-3 text-[10px] font-bold text-white outline-none placeholder:text-white/25 focus:border-cyan-300/60"
              />
            </label>
            <select
              value={agendaSystem}
              onChange={(event) => setAgendaSystem(event.target.value as 'all' | AgendaSystem)}
              className="h-9 rounded-xl border border-white/10 bg-black/60 px-2.5 text-[8px] font-black uppercase tracking-widest text-white/70 outline-none focus:border-cyan-300/60"
              aria-label={es ? 'Filtrar sistema de agenda' : 'Filter agenda system'}
            >
              <option value="all">{es ? 'Todos los sistemas' : 'All systems'}</option>
              {AGENDA_SYSTEMS.map((system) => <option key={system} value={system}>{agendaSystemLabel(system, lang)}</option>)}
            </select>
            <select
              value={agendaSource}
              onChange={(event) => setAgendaSource(event.target.value as 'all' | 'auto' | 'manual')}
              className="h-9 rounded-xl border border-white/10 bg-black/60 px-2.5 text-[8px] font-black uppercase tracking-widest text-white/70 outline-none focus:border-cyan-300/60"
              aria-label={es ? 'Filtrar origen de agenda' : 'Filter agenda source'}
            >
              <option value="all">{es ? 'Todo origen' : 'All sources'}</option>
              <option value="auto">{es ? 'Automático' : 'Automatic'}</option>
              <option value="manual">{es ? 'Manual' : 'Manual'}</option>
            </select>
            <select
              value={agendaSort}
              onChange={(event) => setAgendaSort(event.target.value as typeof agendaSort)}
              className="h-9 rounded-xl border border-white/10 bg-black/60 px-2.5 text-[8px] font-black uppercase tracking-widest text-white/70 outline-none focus:border-cyan-300/60"
              aria-label={es ? 'Ordenar agenda' : 'Sort agenda'}
            >
              <option value="soon">{es ? 'Próximos' : 'Soonest'}</option>
              <option value="recent">{es ? 'Recientes' : 'Latest'}</option>
              <option value="alpha">{es ? 'A-Z' : 'A-Z'}</option>
              <option value="priority">{es ? 'Prioridad' : 'Priority'}</option>
            </select>
            {(agendaQuery || agendaSystem !== 'all' || agendaSource !== 'all' || agendaSort !== 'soon') && (
              <button
                type="button"
                onClick={() => { setAgendaQuery(''); setAgendaSystem('all'); setAgendaSource('all'); setAgendaSort('soon'); }}
                className="h-9 rounded-xl border border-white/10 bg-white/5 px-3 text-[8px] font-black uppercase tracking-widest text-white/50 transition hover:text-white"
              >
                {es ? 'Limpiar' : 'Clear'}
              </button>
            )}
          </div>

          {agendaEntries.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-[9px] font-black uppercase tracking-widest text-white/35">
              {es ? 'No hay entradas activas con esos filtros.' : 'No active entries match those filters.'}
            </p>
          ) : (
            <div className="grid gap-2 md:grid-cols-2">
              {agendaEntries.map((entry) => {
                const title = agendaEntryTitle(entry, lang);
                const cover = typeof entry.payload.cover_url === 'string' ? entry.payload.cover_url : null;
                const disabled = Boolean(entry.disabled);
                const accent = AGENDA_SYSTEM_ACCENTS[entry.system] ?? season.colors.primary;
                const festivityLabel = localizedFestivity(entry.festivity, lang);
                return (
                  <article
                    key={entry.id}
                    className={`group relative flex items-start gap-3 overflow-hidden rounded-2xl border p-3.5 transition ${
                      disabled ? 'border-white/5 bg-black/20 opacity-60' : 'border-white/10 bg-gradient-to-br from-white/[0.05] via-black/40 to-black/30 hover:border-white/20'
                    }`}
                  >
                    <span className="pointer-events-none absolute inset-y-0 left-0 w-1" style={{ backgroundColor: accent }} />
                    {cover ? (
                      <img src={cover} alt={title} className="h-14 w-14 shrink-0 rounded-xl border border-white/10 object-cover" />
                    ) : (
                      <span
                        className="grid h-14 w-14 shrink-0 place-items-center rounded-xl border"
                        style={{ borderColor: `${accent}55`, backgroundColor: `${accent}18`, color: accent }}
                      >
                        <Icon name={AGENDA_SYSTEM_ICONS[entry.system] ?? 'calendar'} size={22} />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest" style={{ borderColor: `${accent}55`, color: accent, backgroundColor: `${accent}12` }}>
                          <Icon name={AGENDA_SYSTEM_ICONS[entry.system] ?? 'calendar'} size={9} />
                          {agendaSystemLabel(entry.system, lang)}
                        </span>
                        <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/50">
                          {entry.source === 'auto' ? (es ? 'Automático' : 'Automatic') : (es ? 'Manual' : 'Manual')}
                        </span>
                        <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/45">
                          {agendaModeLabel(entry.mode, lang)}
                        </span>
                        {entry.exclusive && (
                          <span className="rounded-full border border-amber-300/35 bg-amber-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-amber-200">
                            {es ? 'Exclusivo' : 'Exclusive'}
                          </span>
                        )}
                        {festivityLabel && (
                          <span className="rounded-full border border-fuchsia-300/30 bg-gradient-to-r from-fuchsia-400/15 to-cyan-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-fuchsia-100">
                            {festivityLabel}
                          </span>
                        )}
                        {entry.active && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-200">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" /> {es ? 'Activo' : 'Active'}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 truncate text-[12px] font-black uppercase tracking-wide text-white">{title}</p>
                      {entry.descriptionEs || entry.description ? (
                        <p className="mt-0.5 line-clamp-1 text-[9px] font-bold text-white/40">{localized({ en: entry.description || entry.descriptionEs, es: entry.descriptionEs || entry.description }, lang)}</p>
                      ) : null}
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[8px] font-bold uppercase tracking-widest text-white/40">
                        <span className="inline-flex items-center gap-1">
                          <Icon name="calendar" size={10} className="text-cyan-300/70" /> {formatAgendaDate(entry.startsAt)}
                        </span>
                        <span className="text-white/20">→</span>
                        <span className="inline-flex items-center gap-1">
                          <Icon name="clock" size={10} className="text-fuchsia-300/70" /> {formatAgendaDate(entry.endsAt)}
                        </span>
                      </div>
                      {entry.system === 'event' && entry.active && !disabled && (
                        <div className="mt-2">
                          {onPlayEvent || onPlayLevel ? (
                            <button
                              type="button"
                              onClick={() => {
                                if (onPlayLevel && entry.payload?.track_id && typeof entry.payload.track_id === 'string') onPlayLevel(entry.payload.track_id, entry.key);
                                else onPlayEvent?.(entry.key);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/35 bg-cyan-400/10 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20"
                            >
                              <Icon name="play" size={10} /> {es ? 'Jugar evento' : 'Play event'}
                            </button>
                          ) : (
                            <Link
                              href={`/play?event=${encodeURIComponent(entry.key)}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/35 bg-cyan-400/10 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20"
                            >
                              <Icon name="play" size={10} /> {es ? 'Jugar evento' : 'Play event'}
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                    {viewer && (
                      <button
                        type="button"
                        disabled={agendaBusy === entry.id}
                        onClick={() => void toggleAgendaEntry(entry.id, disabled)}
                        className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest transition disabled:opacity-40 ${
                          disabled
                            ? 'border-emerald-300/35 bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/20'
                            : 'border-white/10 bg-white/5 text-white/50 hover:text-white'
                        }`}
                      >
                        {agendaBusy === entry.id ? '…' : disabled ? (es ? 'Activar' : 'Enable') : (es ? 'Ocultar' : 'Hide')}
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {data.agenda.upcoming.length > 0 && (
            <details className="rounded-2xl border border-white/10 bg-black/30 p-3" open>
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-[9px] font-black uppercase tracking-[0.25em] text-neon-cyan">
                <span>{es ? 'Calendario futuro y activo' : 'Future & active calendar'}</span>
                <span className="text-[8px] tracking-widest text-white/35">{upcomingEntries.length} {es ? 'entradas' : 'entries'}</span>
              </summary>
              {upcomingEntries.length === 0 ? (
                <p className="mt-3 rounded-xl border border-dashed border-white/10 p-4 text-center text-[8px] font-black uppercase tracking-widest text-white/30">
                  {es ? 'Sin entradas futuras con esos filtros.' : 'No upcoming entries match those filters.'}
                </p>
              ) : (
                <div className="mt-2 max-h-80 space-y-1.5 overflow-y-auto pr-1 custom-scrollbar">
                  {upcomingEntries.map((entry) => {
                    const title = agendaEntryTitle(entry, lang);
                    const accent = AGENDA_SYSTEM_ACCENTS[entry.system] ?? season.colors.primary;
                    const festivityLabel = localizedFestivity(entry.festivity, lang);
                    return (
                      <div
                        key={`${entry.id}-${entry.startsAt ?? ''}`}
                        className={`flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2.5 text-[8px] transition ${
                          entry.active ? 'border-white/15 bg-white/[0.05]' : 'border-white/5 bg-black/20 hover:border-white/10'
                        }`}
                      >
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border" style={{ borderColor: `${accent}44`, backgroundColor: `${accent}14`, color: accent }}>
                          <Icon name={AGENDA_SYSTEM_ICONS[entry.system] ?? 'calendar'} size={13} />
                        </span>
                        <span className="rounded-md border px-1.5 py-0.5 font-black uppercase tracking-widest" style={{ borderColor: `${accent}55`, color: accent }}>
                          {agendaSystemLabel(entry.system, lang)}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-bold uppercase tracking-wide text-white/80">{title}</span>
                        {festivityLabel && (
                          <span className="rounded-full border border-fuchsia-300/25 bg-fuchsia-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-fuchsia-100">
                            {festivityLabel}
                          </span>
                        )}
                        {entry.active && (
                          <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-200">
                            {es ? 'Activo' : 'Active'}
                          </span>
                        )}
                        <span className="rounded border border-white/10 px-1.5 py-0.5 uppercase tracking-widest text-white/35">
                          {entry.source === 'auto' ? 'AUTO' : 'MANUAL'} · {agendaModeLabel(entry.mode, lang)}
                        </span>
                        <span className="ml-auto inline-flex items-center gap-1 font-mono text-[7px] text-white/35">
                          <Icon name="clock" size={9} /> {formatAgendaDate(entry.startsAt)} → {formatAgendaDate(entry.endsAt)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </details>
          )}
        </section>
      )}

      {/* 4. EVENTOS ESPECIALES */}
      {(data?.eventOverrides?.length ?? 0) > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 font-header text-lg font-black uppercase italic tracking-tight text-white">
              <Icon name="sparkles" size={17} className="text-orange-300" />
              {es ? 'Eventos especiales' : 'Special events'}
            </h2>
            <span className="text-[8px] font-black uppercase tracking-widest text-white/35">
              {data?.eventOverrides?.length} {es ? 'evento(s)' : 'event(s)'}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(data?.eventOverrides ?? []).map((event) => {
              const rewards = (event.rewards ?? {}) as { xp?: number; beatz?: number; coins?: number };
              const playSpecial = () => {
                if (onPlayLevel && event.track_id) onPlayLevel(String(event.track_id), season.eventKey);
                else if (onPlayEvent) onPlayEvent(season.eventKey);
              };
              return (
                <article key={event.id} className="overflow-hidden rounded-2xl border border-orange-400/25 bg-black/45">
                  {event.banner_url && (
                    <img
                      src={event.banner_url}
                      alt=""
                      className="h-28 w-full object-cover"
                      onError={(input) => { input.currentTarget.style.display = 'none'; }}
                    />
                  )}
                  <div className="space-y-2 p-4">
                    <span className="inline-flex items-center gap-1 rounded-full border border-orange-400/35 bg-orange-500/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-orange-200">
                      <Icon name="sparkles" size={8} /> {es ? 'Evento especial' : 'Special event'}
                    </span>
                    <h3 className="font-header text-base font-black uppercase italic text-white">{event.title}</h3>
                    <p className="text-[10px] font-bold leading-relaxed text-white/50">{event.description}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-white/55">
                      {Number(rewards.xp ?? 0) > 0 && <span>+{Number(rewards.xp)} XP</span>}
                      {Number(rewards.beatz ?? 0) > 0 && <span>+{Number(rewards.beatz)} Beatz</span>}
                      {Number(rewards.coins ?? 0) > 0 && <span>+{Number(rewards.coins)} {season.currency.name[es ? 'es' : 'en']}</span>}
                    </div>
                    {onPlayEvent || onPlayLevel ? (
                      <button
                        type="button"
                        onClick={playSpecial}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-orange-400/35 bg-orange-500/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-orange-200 transition hover:bg-orange-500/20"
                      >
                        <Icon name="play" size={11} /> {es ? 'Jugar evento' : 'Play event'}
                      </button>
                    ) : (
                      <Link
                        href={event.track_id ? `/play?level=${encodeURIComponent(event.track_id)}` : `/play?event=${encodeURIComponent(season.eventKey)}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-orange-400/35 bg-orange-500/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-orange-200 transition hover:bg-orange-500/20"
                      >
                        <Icon name="play" size={11} /> {es ? 'Jugar evento' : 'Play event'}
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
