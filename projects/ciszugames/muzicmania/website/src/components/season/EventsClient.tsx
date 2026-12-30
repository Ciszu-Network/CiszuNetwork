'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Icon, useToast } from '@ciszu/ui';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { SEASON_CONFIGS, localized } from '@/lib/seasons';
import { SeasonNewBadge } from './SeasonUi';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { SEASON_EVENT_TRACKS, type SeasonEventTrack } from '@/data/seasonEvents';
import { supabase } from '@/config/supabase';

function difficultyLocalized(difficulty: string, lang: string) {
  const es: Record<string, string> = { Easy: 'Fácil', Normal: 'Normal', Hard: 'Difícil', Expert: 'Experto' };
  return lang.startsWith('es') ? es[difficulty] ?? difficulty : difficulty;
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

export default function EventsClient() {
  const { data, loading } = useSeason();
  const { t, lang } = useSeasonT();
  const { toast } = useToast();
  const es = lang.startsWith('es');
  const [stats, setStats] = useState<Record<string, { plays: number; likes: number }>>({});
  const [liked, setLiked] = useState<string[]>([]);
  const [likeBusy, setLikeBusy] = useState<string | null>(null);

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

      {/* Selector evidente de todos los eventos disponibles */}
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

      {/* Stage del evento seleccionado */}
      <section
        className="overflow-hidden rounded-[2rem] border bg-black/50"
        style={{ borderColor: `${selectedColors.primary}55` }}
      >
        <div
          className="relative p-5 sm:p-6"
          style={{
            background: `radial-gradient(circle at 0% 0%, ${selectedColors.primary}26, transparent 50%), radial-gradient(circle at 100% 100%, ${selectedColors.secondary}20, transparent 55%)`,
          }}
        >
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
                {selectedIsCurrent && (
                  <span className="rounded-full border border-emerald-400/35 bg-emerald-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-300">
                    {es ? 'Temporada actual' : 'Current season'}
                  </span>
                )}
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
              <h3 className="mt-2 font-header text-2xl font-black uppercase italic tracking-tight text-white sm:text-3xl">
                {selectedEventTitle}
              </h3>
              <p className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-white/55">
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
                <Link
                  href={`/play?event=${encodeURIComponent(selectedTrack.eventKey)}`}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-[9px] font-black uppercase tracking-widest text-black transition hover:brightness-110"
                  style={{ backgroundColor: selectedColors.primary }}
                >
                  <Icon name="play" size={12} /> {es ? 'Jugar evento' : 'Play event'}
                </Link>
              ) : (
                <span className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 text-center text-[8px] font-black uppercase tracking-widest text-white/40">
                  <Icon name="lock" size={11} /> {es ? 'Completa su temporada' : 'Complete its season'}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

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
                    <Link
                      href={event.track_id ? `/play?level=${encodeURIComponent(event.track_id)}` : `/play?event=${encodeURIComponent(season.eventKey)}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-orange-400/35 bg-orange-500/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-orange-200 transition hover:bg-orange-500/20"
                    >
                      <Icon name="play" size={11} /> {es ? 'Jugar evento' : 'Play event'}
                    </Link>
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
