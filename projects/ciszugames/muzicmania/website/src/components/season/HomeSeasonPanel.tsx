'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { formatCountdown, formatSeasonRange, localized } from '@/lib/seasons';
import { PromoCodeCard, SeasonCurrencyGlyph, SeasonNewBadge } from './SeasonUi';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';

/** Panel de la home: evento de temporada actual, pase y promo code. */
export default function HomeSeasonPanel() {
  const { data } = useSeason();
  const { t, lang } = useSeasonT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const season = data?.season;
  if (!season) return null;
  const viewer = data?.viewer;
  const eventStartMs = season.eventStartMs ?? season.startMs;
  const eventEndMs = season.eventEndMs ?? season.endMs;
  const remaining = eventEndMs - now;

  return (
    <section className="relative container mx-auto px-4 pt-10 pb-2">
      <div
        className="relative overflow-hidden rounded-[2rem] border bg-black/55 p-5 sm:p-8 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)]"
        style={{ borderColor: `${season.colors.primary}55` }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{ background: `radial-gradient(circle at 12% 10%, ${season.colors.primary}44, transparent 42%), radial-gradient(circle at 88% 80%, ${season.colors.secondary}33, transparent 46%)` }}
        />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 text-[9px] font-black uppercase tracking-[0.3em]" style={{ color: season.colors.primary }}>
              {t('indexEventTitle')}
              {season.isNew.event ? <SeasonNewBadge /> : null}
              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[8px] tracking-widest text-white/60">
                {season.name.en} {season.year}
              </span>
            </p>
            <h2 className="mt-2 font-header text-2xl font-black uppercase italic leading-none tracking-tight text-white sm:text-4xl">
              {localized(season.eventTitle, lang)}
            </h2>
            <p className="mt-2 max-w-2xl text-[10px] font-bold leading-relaxed text-white/50 sm:text-xs">
              {localized(season.song.description, lang)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-white/60">
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">{localized(season.song.title, lang)}</span>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">{season.song.bpm} BPM</span>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">{nameDifficulty(season.song.difficulty)}</span>
              <span className="rounded-full border px-2.5 py-1" style={{ borderColor: `${season.colors.primary}55`, color: season.colors.accent }}>
                {t('seasonEndsIn')}: {formatCountdown(remaining, lang)}
              </span>
              <span className="hidden sm:inline text-white/30">{formatSeasonRange({ startMs: eventStartMs, endMs: eventEndMs }, lang)}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={`/play?event=${encodeURIComponent(season.eventKey)}`}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-black transition hover:scale-105"
                style={{ backgroundColor: season.colors.primary }}
              >
                ▶ {t('playEvent')}
              </Link>
              <Link
                href="/season-pass"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white transition hover:bg-white/10"
              >
                {t('openSeasonPass')} · LV {viewer?.progress.level ?? 0}/100
              </Link>
              <Link
                href="/events"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                {t('viewAllEvents')}
              </Link>
            </div>
          </div>
          <div className="w-full max-w-sm space-y-3">
            <PromoCodeCard compact />
            <div className="flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-2.5 py-1 text-white/65">
                {t('seasonalEvent')}: +{season.eventRewards.xp} XP ·{' '}
                <span className="inline-flex items-center gap-1">
                  <BeatzIcon size={11} /> +{season.eventRewards.beatz}
                </span>
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1"
                style={{ borderColor: `${season.currency.color}55`, color: season.currency.color, backgroundColor: `${season.currency.color}14` }}
              >
                <SeasonCurrencyGlyph icon={season.currency.icon} size={12} /> +{season.eventRewards.coins} {localized(season.currency.name, lang)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function nameDifficulty(difficulty: string) {
  const es: Record<string, string> = { Easy: 'Fácil', Normal: 'Normal', Hard: 'Difícil', Convert: 'Muy difícil', Expert: 'Experto', Unclassified: 'Sin clasificar' };
  return es[difficulty] ?? difficulty;
}
