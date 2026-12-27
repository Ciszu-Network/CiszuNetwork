'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { formatCountdown, formatSeasonRange, localized, seasonItemIsNew, type PublicSeasonSummary } from '@/lib/seasons';
import { PromoCodeCard, SeasonCurrencyGlyph, SeasonNewBadge } from './SeasonUi';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';

function difficultyLocalized(difficulty: string, lang: string) {
  const es: Record<string, string> = { Easy: 'Fácil', Normal: 'Normal', Hard: 'Difícil', Expert: 'Experto' };
  return lang.startsWith('es') ? es[difficulty] ?? difficulty : difficulty;
}

function typeText(t: ReturnType<typeof useSeasonT>['t'], lang: string) {
  return {
    upcoming: lang.startsWith('es') ? 'Próximamente' : 'Coming soon',
    past: lang.startsWith('es') ? 'Evento pasado' : 'Past event',
    locked: t('locked'),
    completed: t('completed'),
    notCompleted: t('notCompleted'),
  };
}

export default function EventsClient() {
  const { data, loading } = useSeason();
  const { t, lang } = useSeasonT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (loading && !data) {
    return <p className="py-20 text-center text-[10px] font-black uppercase tracking-widest text-white/40">{t('loading')}</p>;
  }
  const season = data?.season;
  if (!season) return null;
  const viewer = data?.viewer;
  const completedMap = new Map((viewer?.eventCompletions ?? []).map((row) => [row.event_key, row]));
  const currentCompletion = completedMap.get(season.eventKey);
  const labels = typeText(t, lang);

  return (
    <div className="space-y-8">
      <header className="text-center">
        <p className="text-[10px] font-black uppercase tracking-[0.35em]" style={{ color: season.colors.primary }}>{t('seasons')}</p>
        <h1 className="mt-2 font-header text-4xl font-black uppercase italic tracking-tight text-white sm:text-6xl">{t('events')}</h1>
        <p className="mx-auto mt-3 max-w-2xl text-[11px] font-bold leading-relaxed text-white/50">{t('eventsMenuNote')}</p>
      </header>

      {/* Evento actual */}
      <section
        className="relative overflow-hidden rounded-[2rem] border bg-black/50 p-5 sm:p-8"
        style={{ borderColor: `${season.colors.primary}66` }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{ background: `radial-gradient(circle at 10% 0%, ${season.colors.primary}44, transparent 45%), radial-gradient(circle at 90% 90%, ${season.colors.secondary}33, transparent 50%)` }}
        />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-[9px] font-black uppercase tracking-[0.3em]" style={{ color: season.colors.primary }}>
              {t('currentEvent')}
              {season.isNew.event ? <SeasonNewBadge /> : null}
              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[8px] tracking-widest text-white/60">{season.seasonKey}</span>
            </p>
            <h2 className="mt-2 font-header text-3xl font-black uppercase italic leading-none tracking-tight text-white sm:text-5xl">
              {localized(season.eventTitle, lang)}
            </h2>
            <p className="mt-1 text-sm font-black uppercase tracking-widest text-white/70">{localized(season.song.title, lang)}</p>
            <p className="mt-2 max-w-2xl text-[11px] leading-relaxed text-white/50">{localized(season.song.description, lang)}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-[8px] font-black uppercase tracking-widest text-white/60">
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">{t('singlePlayer')}</span>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">{difficultyLocalized(season.song.difficulty, lang)}</span>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">{season.song.bpm} BPM</span>
              <span className="rounded-full border px-2.5 py-1" style={{ borderColor: `${season.colors.primary}55`, color: season.colors.accent }}>
                {t('seasonEndsIn')}: {formatCountdown(season.endMs - now, lang)}
              </span>
            </div>
            <p className="mt-2 text-[8px] font-black uppercase tracking-widest text-white/35">{formatSeasonRange(season, lang)} · {t('localTime')}</p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                <p className="text-[8px] font-black uppercase tracking-widest text-white/35">{t('eventRewards')}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2 text-[9px] font-black uppercase tracking-widest text-white/75">
                  <span>+{season.eventRewards.xp} XP</span>
                  <span className="inline-flex items-center gap-1">
                    <BeatzIcon size={11} /> +{season.eventRewards.beatz}
                  </span>
                  <span className="inline-flex items-center gap-1" style={{ color: season.currency.color }}>
                    <SeasonCurrencyGlyph icon={season.currency.icon} size={12} /> +{season.eventRewards.coins} {localized(season.currency.name, lang)}
                  </span>
                </p>
                <p className="mt-1 text-[9px] font-bold text-white/45">
                  {t('randomItems')}: {season.eventRewards.randomItems} · {t('firstCompletionOnly')}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                <p className="text-[8px] font-black uppercase tracking-widest text-white/35">{t('event')}</p>
                {currentCompletion ? (
                  <>
                    <p className="mt-1 text-[10px] font-black uppercase tracking-widest text-emerald-300">{t('completed')}</p>
                    <p className="text-[9px] font-bold text-white/45">
                      {Number(currentCompletion.score).toLocaleString()} pts · {Number(currentCompletion.accuracy).toFixed(2)}%
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-[10px] font-black uppercase tracking-widest text-amber-200">{viewer ? t('notCompleted') : t('signInPrompt')}</p>
                )}
                <p className="mt-1 text-[8px] font-bold leading-relaxed text-white/40">{t('eventRules')}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={`/play?event=${encodeURIComponent(season.eventKey)}`}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-black transition hover:scale-105"
                style={{ backgroundColor: season.colors.primary }}
              >
                ▶ {currentCompletion ? t('replayEvent') : t('playEvent')}
              </Link>
              <Link href="/season-pass" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white transition hover:bg-white/10">
                {t('openSeasonPass')}
              </Link>
              <Link href="/library" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/70 transition hover:bg-white/10 hover:text-white">
                {t('availableInLibrary')}
              </Link>
            </div>
          </div>
          <div className="w-full max-w-sm space-y-3">
            <PromoCodeCard compact />
            <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
              <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">{localized(season.currency.name, lang)}</p>
              <p className="mt-1 flex items-center gap-2 font-header text-2xl font-black" style={{ color: season.currency.color }}>
                <SeasonCurrencyGlyph icon={season.currency.icon} size={22} /> {viewer?.wallet?.balance ?? 0}
              </p>
              <p className="text-[8px] font-bold uppercase tracking-widest text-white/35">{t('currentBalance')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Próximos eventos */}
      <section>
        <h2 className="mb-3 font-header text-xl font-black uppercase italic tracking-tight text-white">{t('upcomingEvents')}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.upcoming ?? []).map((item) => (
            <UpcomingCard key={item.seasonKey} season={item} labels={labels} lang={lang} />
          ))}
        </div>
      </section>

      {/* Eventos pasados recientes */}
      <section>
        <h2 className="mb-3 font-header text-xl font-black uppercase italic tracking-tight text-white">{t('pastEvents')}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(data?.recent ?? []).map((item) => {
            const completion = completedMap.get(item.eventKey);
            return (
              <div key={item.seasonKey} className="rounded-2xl border border-white/10 bg-black/35 p-4">
                <p className="flex items-center justify-between gap-2 text-[8px] font-black uppercase tracking-widest text-white/35">
                  <span>{item.seasonKey}</span>
                  <span>{labels.past}</span>
                </p>
                <p className="mt-1.5 font-header text-base font-black uppercase italic text-white">{localized(item.eventTitle, lang)}</p>
                <p className="text-[9px] font-bold text-white/45">{localized(item.song.title, lang)} · {item.song.bpm} BPM</p>
                <p className={`mt-2 text-[8px] font-black uppercase tracking-widest ${completion ? 'text-emerald-300' : 'text-white/30'}`}>
                  {completion ? `${t('completed')} · ${t('availableInLibrary')}` : labels.notCompleted}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function UpcomingCard({
  season,
  labels,
  lang,
}: {
  season: PublicSeasonSummary;
  labels: ReturnType<typeof typeText>;
  lang: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/35 p-4">
      <div
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{ background: `radial-gradient(circle at 85% 10%, ${season.colors.primary}44, transparent 55%)` }}
      />
      <div className="relative">
        <p className="flex items-center justify-between gap-2 text-[8px] font-black uppercase tracking-widest text-white/35">
          <span>{season.name.en} {season.year}</span>
          <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5">{labels.upcoming}</span>
        </p>
        <p className="mt-1.5 font-header text-lg font-black uppercase italic leading-tight text-white">{localized(season.eventTitle, lang)}</p>
        <p className="text-[9px] font-bold text-white/45">{localized(season.song.title, lang)} · {season.song.bpm} BPM</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-white/40">
          <span>{new Date(season.startMs).toISOString().slice(0, 10)} → {new Date(season.endMs).toISOString().slice(0, 10)}</span>
          <span className="inline-flex items-center gap-1" style={{ color: season.currency.color }}>
            <SeasonCurrencyGlyph icon={season.currency.icon} size={11} /> {localized(season.currency.name, lang)}
          </span>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-white/30">
          <svg viewBox="0 0 24 24" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          {labels.locked}
        </p>
      </div>
    </div>
  );
}
