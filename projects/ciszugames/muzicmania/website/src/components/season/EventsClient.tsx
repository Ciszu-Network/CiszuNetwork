'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { localized } from '@/lib/seasons';
import { SeasonNewBadge } from './SeasonUi';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { SEASON_EVENT_TRACKS } from '@/data/seasonEvents';
import { supabase } from '@/config/supabase';
import { useToast } from '@ciszu/ui';

function difficultyLocalized(difficulty: string, lang: string) {
  const es: Record<string, string> = { Easy: 'Fácil', Normal: 'Normal', Hard: 'Difícil', Expert: 'Experto' };
  return lang.startsWith('es') ? es[difficulty] ?? difficulty : difficulty;
}

/**
 * Página de Events: muestra los tracks de los niveles de evento de temporada
 * como la lista de un álbum oficial (portada, play, like y reproducciones).
 */
export default function EventsClient() {
  const { data, loading } = useSeason();
  const { t, lang } = useSeasonT();
  const { toast } = useToast();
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

  const handleLike = async (trackId: string) => {
    let token: string | undefined;
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      token = sessionData.session?.access_token;
    } catch {
      token = undefined;
    }
    if (!token) {
      toast(lang.startsWith('es') ? 'Inicia sesión para dar me gusta.' : 'Sign in to like tracks.', 'error');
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
        toast(lang.startsWith('es') ? 'No se pudo guardar el like.' : 'Could not save like.', 'error');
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

  const season = data?.season;
  const viewer = data?.viewer;
  const completedKeys = useMemo(
    () => new Set((viewer?.eventCompletions ?? []).map((row) => row.event_key)),
    [viewer?.eventCompletions],
  );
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

  if (loading && !data) {
    return <p className="py-20 text-center text-[10px] font-black uppercase tracking-widest text-white/40">{t('loading')}</p>;
  }
  if (!season) return null;

  return (
    <div className="space-y-6">
      <header className="relative overflow-hidden rounded-[2rem] border bg-black/50 p-5 sm:p-7" style={{ borderColor: `${season.colors.primary}55` }}>
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{ background: `radial-gradient(circle at 10% 0%, ${season.colors.primary}44, transparent 45%), radial-gradient(circle at 90% 90%, ${season.colors.secondary}33, transparent 50%)` }}
        />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.35em]" style={{ color: season.colors.primary }}>
              {t('seasons')} · {lang.startsWith('es') ? 'Álbum oficial de eventos' : 'Official events album'}
            </p>
            <h1 className="mt-2 font-header text-4xl font-black uppercase italic tracking-tight text-white sm:text-5xl">
              {localized(season.eventTitle, lang)}
            </h1>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/45">
              {localized(season.song.title, lang)} · {difficultyLocalized(season.song.difficulty, lang)} · {season.song.bpm} BPM
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-300/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-amber-200">
              <BeatzIcon size={12} /> +{season.eventRewards.beatz}
            </span>
            <Link href="/season-pass" className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/80 transition hover:bg-white/10 hover:text-white">
              {t('openSeasonPass')}
            </Link>
          </div>
        </div>
      </header>

      {(data?.eventOverrides?.length ?? 0) > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-header text-lg font-black uppercase italic tracking-tight text-white">
              {lang.startsWith('es') ? 'Eventos especiales' : 'Special events'}
            </h2>
            <span className="text-[8px] font-black uppercase tracking-widest text-white/35">
              {data?.eventOverrides?.length} {lang.startsWith('es') ? 'evento(s)' : 'event(s)'}
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(data?.eventOverrides ?? []).map((event) => {
              const rewards = (event.rewards ?? {}) as { xp?: number; beatz?: number; coins?: number };
              return (
                <article key={event.id} className="overflow-hidden rounded-2xl border border-orange-400/25 bg-black/45">
                  {event.banner_url && (
                    <img src={event.banner_url} alt="" className="h-28 w-full object-cover" />
                  )}
                  <div className="space-y-2 p-4">
                    <span className="inline-flex rounded-full border border-orange-400/35 bg-orange-500/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-orange-200">
                      {lang.startsWith('es') ? 'Evento especial' : 'Special event'}
                    </span>
                    <h3 className="font-header text-base font-black uppercase italic text-white">{event.title}</h3>
                    <p className="text-[10px] font-bold leading-relaxed text-white/50">{event.description}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-white/55">
                      {Number(rewards.xp ?? 0) > 0 && <span>+{Number(rewards.xp)} XP</span>}
                      {Number(rewards.beatz ?? 0) > 0 && <span>+{Number(rewards.beatz)} Beatz</span>}
                      {Number(rewards.coins ?? 0) > 0 && <span>+{Number(rewards.coins)} {season.currency.name[lang.startsWith('es') ? 'es' : 'en']}</span>}
                    </div>
                    <Link
                      href={event.track_id ? `/play?level=${encodeURIComponent(event.track_id)}` : `/play?event=${encodeURIComponent(season.eventKey)}`}
                      className="inline-flex rounded-xl border border-orange-400/35 bg-orange-500/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-orange-200 transition hover:bg-orange-500/20"
                    >
                      {lang.startsWith('es') ? 'Jugar evento' : 'Play event'} →
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-black/40">
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-5 py-3">
          <div>
            <p className="font-header text-lg font-black uppercase italic tracking-tight text-white">
              {lang.startsWith('es') ? 'Tracks del álbum' : 'Album tracks'}
            </p>
            <p className="text-[8px] font-black uppercase tracking-widest text-white/40">
              {tracks.length} tracks · {lang.startsWith('es') ? 'escucha, da like y juega cada nivel' : 'listen, like and play each level'}
            </p>
          </div>
          <Link href="/library" className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/65 transition hover:bg-white/10 hover:text-white">
            {t('availableInLibrary')}
          </Link>
        </div>
        <div className="divide-y divide-white/5">
          {tracks.map((track) => {
            const isCurrent = track.eventKey === season.eventKey || track.month === season.month;
            const completed = completedKeys.has(track.eventKey);
            const playable = viewer ? (isCurrent || completed) : isCurrent;
            const cover = track.coverPath || track.cover_url || '';
            const trackStats = stats[track.id] ?? { plays: 0, likes: 0 };
            const isLiked = liked.includes(track.id);
            return (
              <div
                key={track.id}
                className={`group flex flex-wrap items-center gap-4 p-4 transition sm:flex-nowrap ${isCurrent ? 'bg-white/[0.04]' : 'hover:bg-white/[0.03]'}`}
              >
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-black">
                  {cover ? <img src={cover} alt={`Portada de ${track.name}`} className={`h-full w-full object-cover ${playable ? '' : 'opacity-40 grayscale'}`} /> : null}
                  {isCurrent && (
                    <span className="absolute left-1 top-1 h-2 w-2 animate-pulse rounded-full" style={{ backgroundColor: season.colors.primary }} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/45">
                      {localized(season.name, lang)} · {String(track.month).padStart(2, '0')}
                    </span>
                    {isCurrent ? <SeasonNewBadge /> : null}
                    {completed ? (
                      <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-300">
                        {t('completed')}
                      </span>
                    ) : null}
                  </div>
                  <h3 className="mt-1 truncate font-header text-base font-black uppercase italic tracking-tight text-white">{track.name}</h3>
                  <p className="truncate text-[8px] font-bold uppercase tracking-widest text-white/40">
                    {track.artist} · {track.album} · {track.duration} · {track.bpm} BPM · {difficultyLocalized(track.difficulty, lang)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="inline-flex min-w-[52px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-[9px] font-black text-white/70" title={lang.startsWith('es') ? 'Reproducciones' : 'Plays'}>
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-neon-blue" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3" /></svg>
                    {trackStats.plays.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleLike(track.id)}
                    disabled={likeBusy === track.id}
                    aria-label={lang.startsWith('es') ? `Me gusta ${track.name}` : `Like ${track.name}`}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-[10px] font-mono font-bold transition disabled:opacity-40 ${
                      isLiked
                        ? 'border-neon-pink/45 bg-neon-pink/10 text-neon-pink'
                        : 'border-white/10 bg-white/5 text-white/50 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill={isLiked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2}><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></svg>
                    {trackStats.likes.toLocaleString()}
                  </button>
                  {playable ? (
                    <Link
                      href={`/play?event=${encodeURIComponent(track.eventKey)}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-[8px] font-black uppercase tracking-widest text-black transition hover:brightness-110"
                      style={{ backgroundColor: season.colors.primary }}
                    >
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3" /></svg>
                      {lang.startsWith('es') ? 'Jugar' : 'Play'}
                    </Link>
                  ) : (
                    <span className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 text-[8px] font-black uppercase tracking-widest text-white/35">
                      {t('locked')}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
