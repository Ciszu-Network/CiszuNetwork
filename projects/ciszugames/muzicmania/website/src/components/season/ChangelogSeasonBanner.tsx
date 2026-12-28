'use client';

import React from 'react';
import Link from 'next/link';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { formatSeasonRange, localized } from '@/lib/seasons';
import { PromoCodeCard, SeasonCurrencyGlyph, SeasonNewBadge } from './SeasonUi';

/** Aviso de temporada y promocode automático en el blog/changelog. */
export default function ChangelogSeasonBanner() {
  const { data } = useSeason();
  const { t, lang } = useSeasonT();
  const season = data?.season;
  if (!season) return null;
  return (
    <section
      className="relative overflow-hidden rounded-[2rem] border bg-black/45 p-5 sm:p-6"
      style={{ borderColor: `${season.colors.primary}55` }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{ background: `radial-gradient(circle at 10% 0%, ${season.colors.primary}44, transparent 48%), radial-gradient(circle at 95% 100%, ${season.colors.secondary}33, transparent 48%)` }}
      />
      <div className="relative flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-[0.3em]" style={{ color: season.colors.primary }}>
            {t('newSeason')} · {season.seasonKey}
            {season.isNew.pass ? <SeasonNewBadge /> : null}
          </p>
          <h2 className="mt-1.5 font-header text-2xl font-black uppercase italic tracking-tight text-white">
            {localized(season.passTitle, lang)}
          </h2>
          <p className="mt-1 max-w-xl text-[10px] leading-relaxed text-white/50">{localized(season.tagline, lang)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-white/50">
            <span>{formatSeasonRange(season, lang)} (UTC)</span>
            <span className="inline-flex items-center gap-1" style={{ color: season.currency.color }}>
              <SeasonCurrencyGlyph icon={season.currency.icon} size={12} /> {localized(season.currency.name, lang)}
            </span>
            <span>{localized(season.eventTitle, lang)}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/season-pass" className="rounded-xl px-3 py-2 text-[8px] font-black uppercase tracking-widest text-black transition hover:brightness-110" style={{ backgroundColor: season.colors.primary }}>
              {t('openSeasonPass')}
            </Link>
            <Link href="/events" className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/75 transition hover:bg-white/10 hover:text-white">
              {t('openEventsMenu')}
            </Link>
          </div>
        </div>
        <div className="w-full max-w-sm">
          <PromoCodeCard compact />
        </div>
      </div>
    </section>
  );
}
