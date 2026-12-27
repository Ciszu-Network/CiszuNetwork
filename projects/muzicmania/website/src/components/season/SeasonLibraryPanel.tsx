'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { resolveAssetPath } from '@ciszunetwork/cdn';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { getRecentSeasons, getSeasonForDate, isSeasonContentNew, localized, type ActiveSeason } from '@/lib/seasons';
import { SeasonNewBadge } from './SeasonUi';

/**
 * Niveles de evento de temporada dentro de la Librería.
 * El nivel del evento actual aparece desbloqueado en la Librería solo tras
 * completarlo al menos una vez durante su temporada; los eventos pasados
 * permanecen bloqueados salvo que se hayan completado en su momento.
 */
export default function SeasonLibraryPanel() {
  const { data } = useSeason();
  const { t, lang } = useSeasonT();
  const now = useMemo(() => new Date(), []);
  const activeSeason = useMemo(() => getSeasonForDate(now), [now]);
  const seasons = useMemo<ActiveSeason[]>(() => [activeSeason, ...getRecentSeasons(now, 12)], [activeSeason, now]);
  const viewer = data?.viewer;
  const completedKeys = new Set((viewer?.eventCompletions ?? []).map((row) => row.event_key));

  return (
    <div className="p-6 bg-doc-dark border border-white/5 rounded-[2.5rem] shadow-xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.25em]" style={{ color: activeSeason.colors.primary }}>
            {t('seasons')} · {t('tagEvent')}
          </p>
          <h2 className="mt-1 font-header text-2xl font-black uppercase italic tracking-tighter text-white">
            {t('seasonalEvent')} · {localized(activeSeason.eventTitle, lang)}
          </h2>
          <p className="mt-1 max-w-xl text-[9px] font-bold uppercase tracking-widest text-white/40">{t('eventLevelLockedDesc')}</p>
        </div>
        <Link href="/events" className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/70 transition hover:bg-white/10 hover:text-white">
          {t('viewAllEvents')} →
        </Link>
      </div>

      <div className="space-y-2">
        {seasons.map((season) => {
          const isCurrent = season.seasonKey === activeSeason.seasonKey;
          const unlocked = completedKeys.has(season.eventKey);
          const cover = resolveAssetPath(`projects/muzicmania/content/music/albums/seasonal_events/${season.song.trackId}/cover.png`);
          return (
            <div
              key={season.seasonKey}
              className={`flex items-center gap-4 rounded-2xl border p-3 transition ${
                isCurrent ? 'border-white/15 bg-black/45' : 'border-white/5 bg-black/25'
              }`}
              style={isCurrent ? { borderColor: `${season.colors.primary}55` } : undefined}
            >
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black">
                <img src={cover} alt={localized(season.song.title, lang)} className={`h-full w-full object-cover ${unlocked ? '' : 'grayscale opacity-60'}`} />
                {!unlocked && (
                  <span className="absolute inset-0 grid place-items-center bg-black/45 text-white/70">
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
                    style={{ color: season.colors.primary, borderColor: `${season.colors.primary}55`, backgroundColor: `${season.colors.primary}14` }}
                  >
                    {t('tagEvent')} · {localized(season.name, lang)} {season.year}
                  </span>
                  {isCurrent && isSeasonContentNew(activeSeason, 'event') ? <SeasonNewBadge /> : null}
                  <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${unlocked ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' : 'border-white/10 bg-white/5 text-white/40'}`}>
                    {unlocked ? t('completed') : t('eventLevelLocked')}
                  </span>
                </div>
                <h3 className="mt-1 truncate font-header text-base font-black uppercase italic tracking-tight text-white">
                  {localized(season.eventTitle, lang)}
                </h3>
                <p className="truncate text-[8px] font-bold uppercase tracking-widest text-white/40">
                  {localized(season.song.title, lang)} · {season.song.bpm} BPM · {season.song.difficulty}
                </p>
              </div>
              <div className="shrink-0">
                {unlocked ? (
                  <Link
                    href={`/play?event=${encodeURIComponent(season.eventKey)}`}
                    className="inline-flex rounded-xl px-3 py-2 text-[8px] font-black uppercase tracking-widest text-black transition hover:brightness-110"
                    style={{ backgroundColor: season.colors.primary }}
                  >
                    ▶ {isCurrent ? t('replayEvent') : t('playEvent')}
                  </Link>
                ) : isCurrent ? (
                  <Link
                    href="/events"
                    className="inline-flex rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/60 transition hover:bg-white/10 hover:text-white"
                  >
                    {t('goToEvent')} →
                  </Link>
                ) : (
                  <span className="inline-flex rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/25">
                    {t('locked')}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
