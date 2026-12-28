'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import type { Track } from '@/data/tracks';
import { SEASON_EVENT_TRACKS } from '@/data/seasonEvents';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { getSeasonForDate, isSeasonContentNew, localized, type ActiveSeason } from '@/lib/seasons';
import { SeasonNewBadge } from './SeasonUi';

/**
 * Tracks de los niveles de evento de temporada dentro de la Librería.
 * Se muestran como la lista de tracks de un álbum oficial: portada, play,
 * likes y reproducciones. No es una lista de "eventos" con botón replay.
 */
export default function SeasonLibraryPanel({
  onSelectTrack,
  selectedTrackId,
  likedTracks,
  stats,
  onLike,
}: {
  onSelectTrack: (track: Track, autoPlay?: boolean) => void;
  selectedTrackId?: string | null;
  likedTracks: string[];
  stats: Record<string, { plays: number; likes: number }>;
  onLike: (trackId: string) => void;
}) {
  const { data } = useSeason();
  const { t, lang } = useSeasonT();
  const now = useMemo(() => new Date(), []);
  const activeSeason = useMemo(() => getSeasonForDate(now), [now]);
  const viewer = data?.viewer;
  const completedKeys = new Set((viewer?.eventCompletions ?? []).map((row) => row.event_key));

  const eventTracks = useMemo<Track[]>(() => SEASON_EVENT_TRACKS.map((track) => ({
    ...track,
    cover_url: track.coverPath,
    url: track.audioOgg,
  })), []);

  return (
    <div className="p-8 bg-doc-dark border border-white/5 rounded-[3rem] shadow-xl relative overflow-hidden">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.25em]" style={{ color: activeSeason.colors.primary }}>
            {t('seasons')} · {t('tagEvent')}
          </p>
          <h2 className="mt-1 font-header text-2xl font-black uppercase italic tracking-tighter text-white">
            {t('seasonalEvent')} · {localized(activeSeason.eventTitle, lang)}
          </h2>
          <p className="mt-1 max-w-xl text-[9px] font-bold uppercase tracking-widest text-white/40">
            {t('eventLevelLockedDesc')}
          </p>
        </div>
        <Link href="/events" className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/70 transition hover:bg-white/10 hover:text-white">
          {t('viewAllEvents')} →
        </Link>
      </div>

      <div className="space-y-3">
        {eventTracks.map((track) => {
          const raw = track as Track & { eventKey?: string; month?: number; seasonSlug?: string };
          const eventKey = raw.eventKey ?? '';
          const isCurrent = eventKey === activeSeason.eventKey;
          const unlocked = completedKeys.has(eventKey);
          const eventSeason = activeSeason.month === raw.month
            ? activeSeason
            : { ...activeSeason, month: raw.month ?? activeSeason.month, name: { en: `Month ${raw.month}`, es: `Mes ${raw.month}` } } as ActiveSeason;
          const plays = stats[track.id]?.plays ?? 0;
          const likes = stats[track.id]?.likes ?? 0;
          const selected = selectedTrackId === track.id;
          return (
            <div
              key={track.id}
              role="button"
              tabIndex={unlocked ? 0 : -1}
              aria-disabled={!unlocked}
              onClick={() => { if (unlocked) onSelectTrack(track, true); }}
              onKeyDown={(event: React.KeyboardEvent<HTMLDivElement>) => {
                if (!unlocked) return;
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelectTrack(track, true);
                }
              }}
              className={`group/track flex items-center gap-5 rounded-3xl border p-5 transition-all ${
                !unlocked
                  ? 'cursor-not-allowed border-white/5 bg-black/25 opacity-60'
                  : selected
                    ? 'cursor-pointer border-white/25 bg-white/10'
                    : 'cursor-pointer border-white/5 bg-black/40 hover:border-white/20'
              }`}
              style={selected && isCurrent ? { borderColor: `${activeSeason.colors.primary}99` } : undefined}
            >
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-black">
                {track.cover_url ? (
                  <img src={track.cover_url} alt={`Portada de ${track.name}`} className={`h-full w-full object-cover ${unlocked ? '' : 'grayscale'}`} />
                ) : null}
                {!unlocked && (
                  <span className="absolute inset-0 grid place-items-center bg-black/50 text-white/75">
                    <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2}>
                      <rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest"
                    style={{ color: activeSeason.colors.primary, borderColor: `${activeSeason.colors.primary}55`, backgroundColor: `${activeSeason.colors.primary}14` }}
                  >
                    {t('tagEvent')} · {track.album}
                  </span>
                  {isCurrent && isSeasonContentNew(activeSeason, 'event') ? <SeasonNewBadge /> : null}
                  <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${unlocked ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' : 'border-white/10 bg-white/5 text-white/40'}`}>
                    {unlocked ? t('completed') : t('eventLevelLocked')}
                  </span>
                </div>
                <h3 className="mt-1 flex items-center gap-2 truncate font-header text-base font-black uppercase italic tracking-tight text-white">
                  <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-neon-cyan" fill="none" stroke="currentColor" strokeWidth={2}><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
                  {track.name}
                </h3>
                <p className="truncate text-[8px] font-bold uppercase tracking-widest text-white/40">
                  {track.artist} · {track.bpm} BPM · {track.difficulty} · {track.duration}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="inline-flex items-center gap-1 text-[8px] font-black text-white/70">
                  <svg viewBox="0 0 24 24" className="h-3 w-3 text-neon-blue" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3" /></svg>
                  {plays.toLocaleString()}
                </span>
                <button
                  type="button"
                  disabled={!unlocked}
                  onClick={(event) => { event.stopPropagation(); if (unlocked) onLike(track.id); }}
                  className={`flex h-10 items-center gap-2 rounded-xl border-2 px-3 transition-all disabled:opacity-40 ${
                    likedTracks.includes(track.id)
                      ? 'border-neon-pink/40 bg-neon-pink/10 text-neon-pink'
                      : 'border-white/5 text-white/40 hover:border-white/20 hover:text-white'
                  }`}
                  aria-label={`Me gusta ${track.name}`}
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill={likedTracks.includes(track.id) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2}><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></svg>
                  <span className="text-[10px] font-mono font-bold">{likes}</span>
                </button>
                {unlocked ? (
                  <span className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-[8px] font-black uppercase tracking-widest text-white/75">
                    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3" /></svg>
                    {lang.startsWith('es') ? 'Reproducir' : 'Play'}
                  </span>
                ) : (
                  <Link
                    href="/events"
                    onClick={(event: React.MouseEvent) => event.stopPropagation()}
                    className="inline-flex h-10 items-center rounded-xl border border-white/10 bg-white/5 px-3 text-[8px] font-black uppercase tracking-widest text-white/45 transition hover:text-white"
                  >
                    {t('goToEvent')} →
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
