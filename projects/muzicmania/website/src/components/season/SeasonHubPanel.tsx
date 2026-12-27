'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { buildPassRewards, formatCountdown, localized, type SeasonConfig } from '@/lib/seasons';
import { PromoCodeCard, SeasonCurrencyGlyph, SeasonNewBadge, SeasonProgressBar } from './SeasonUi';

/** Franja de temporada dentro del hub: preview del pase, evento, promo y accesos. */
export default function SeasonHubPanel({ onOpenNews }: { onOpenNews: () => void }) {
  const { data, decorationsOn, setDecorationsOn } = useSeason();
  const { t, lang } = useSeasonT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const season = data?.season;
  if (!season) return null;
  const viewer = data?.viewer;
  const currentLevel = viewer?.progress.level ?? 0;
  const rewards = buildPassRewards(season as unknown as SeasonConfig);
  const nextFree = rewards.find((row) => row.level > currentLevel && row.free);
  const nextPremium = rewards.find((row) => row.level > currentLevel && row.premium);
  const nextReward = nextFree?.free ?? nextPremium?.premium ?? null;

  return (
    <div
      data-season-hub-strip="1"
      className="relative shrink-0 border-b border-white/5 bg-black/45 px-4 py-2.5 backdrop-blur-xl"
      style={{ boxShadow: `inset 0 -1px 0 ${season.colors.primary}22` }}
    >
      <div className="flex flex-wrap items-center gap-2 md:gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border text-sm"
            style={{ borderColor: `${season.colors.primary}55`, backgroundColor: `${season.colors.primary}14` }}
          >
            <SeasonCurrencyGlyph icon={season.currency.icon} size={16} />
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.2em]" style={{ color: season.colors.primary }}>
              {localized(season.passTitle, lang)}
              {season.isNew.pass ? <SeasonNewBadge /> : null}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <SeasonProgressBar percent={viewer?.progress.percent ?? 0} color={season.colors.primary} className="w-28" />
              <span className="text-[8px] font-black uppercase tracking-widest text-white/55">
                LV {currentLevel}/100 · {viewer?.progress.xp ?? 0} {t('xp')}
              </span>
              {viewer?.historical.level ? (
                <span className="hidden xl:inline text-[7px] font-black uppercase tracking-widest text-white/30">
                  {t('historicalLevelShort')} {viewer.historical.level}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="hidden lg:flex min-w-0 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-1.5">
          <span className="text-[7px] font-black uppercase tracking-widest text-white/35">{t('nextReward')}</span>
          <span className="truncate text-[8px] font-black uppercase tracking-wide text-white/75">
            {nextReward ? localized(nextReward.label, lang) : t('maxLevel')}
          </span>
        </div>

        <div className="h-6 w-px bg-white/10 hidden md:block" />

        <div className="flex min-w-0 items-center gap-2">
          <p className="truncate text-[8px] font-black uppercase tracking-widest text-white/65">
            🏆 {localized(season.eventTitle, lang)}
          </p>
          <span className="hidden sm:inline text-[7px] font-black uppercase tracking-widest text-white/35">
            ⏳ {formatCountdown(season.endMs - now, lang)}
          </span>
          {viewer?.eventCompleted ? (
            <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-1.5 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-300">{t('completed')}</span>
          ) : season.isNew.event ? (
            <SeasonNewBadge />
          ) : null}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <Link
            href={`/play?event=${encodeURIComponent(season.eventKey)}`}
            className="rounded-lg px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-black transition hover:brightness-110"
            style={{ backgroundColor: season.colors.primary }}
          >
            {t('playEvent')}
          </Link>
          <Link
            href="/season-pass"
            className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            {t('hubPassButton')}
          </Link>
          <Link
            href="/events"
            className="hidden sm:inline-flex rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            {t('events')}
          </Link>
          <button
            type="button"
            onClick={onOpenNews}
            className="rounded-lg border border-orange-400/30 bg-orange-500/10 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-orange-200 transition hover:bg-orange-500/20"
          >
            {t('news')}
          </button>
          <button
            type="button"
            onClick={() => void setDecorationsOn(!decorationsOn)}
            title={t('decorationsHint')}
            className={`rounded-lg border px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest transition ${
              decorationsOn
                ? 'border-emerald-400/35 bg-emerald-400/10 text-emerald-200'
                : 'border-white/15 bg-white/5 text-white/40'
            }`}
          >
            {decorationsOn ? '🎨 ON' : '🎨 OFF'}
          </button>
        </div>
      </div>
      <div className="mt-2 xl:hidden">
        <PromoCodeCard compact />
      </div>
    </div>
  );
}
