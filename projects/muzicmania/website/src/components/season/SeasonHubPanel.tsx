'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@ciszu/ui';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { buildPassRewards, formatCountdown, localized, type SeasonConfig } from '@/lib/seasons';
import { PromoCodeCard, SeasonCurrencyGlyph, SeasonNewBadge, SeasonProgressBar } from './SeasonUi';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';

/** Franja de temporada dentro del hub: punto actual, próximos 3 niveles y accesos. */
export default function SeasonHubPanel({
  onPlayEvent,
  onOpenPass,
}: {
  onPlayEvent?: () => void;
  onOpenPass?: (level?: number) => void;
  /** Compatibilidad con layouts anteriores; Noticias vive ahora en la barra superior. */
  onOpenNews?: () => void;
}) {
  const { data, decorationsOn, setDecorationsOn } = useSeason();
  const { t, lang } = useSeasonT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const season = data?.season;
  const viewer = data?.viewer;
  const rewards = useMemo(() => (season ? buildPassRewards(season as unknown as SeasonConfig) : []), [season]);
  if (!season) return null;

  const currentLevel = Math.min(100, Math.max(0, viewer?.progress.level ?? 0));
  const isPremium = Boolean(viewer?.premium);
  const claimSet = new Set((viewer?.passClaims ?? []).map((claim) => `${claim.tier}:${claim.level}`));
  const upcoming = [1, 2, 3]
    .map((offset) => currentLevel + offset)
    .filter((level) => level <= 100)
    .map((level) => rewards.find((row) => row.level === level))
    .filter((row): row is NonNullable<typeof row> => Boolean(row));

  const openPass = (level?: number) => {
    if (onOpenPass) onOpenPass(level);
    else if (typeof window !== 'undefined') {
      window.location.assign(level ? `/season-pass?level=${level}` : '/season-pass');
    }
  };

  const passIcon = (
    <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.5a2.5 2.5 0 0 0 0-5V9z" />
      <path d="M13 7v10" strokeDasharray="2 3" />
    </svg>
  );
  const playIcon = (
    <svg viewBox="0 0 24 24" width={12} height={12} fill="currentColor" aria-hidden="true">
      <polygon points="6 4 20 12 6 20 6 4" />
    </svg>
  );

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
      </div>

      {/* Punto actual + vista interactiva de los siguientes 3 niveles */}
      <div className="mt-2 flex items-center gap-2 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => openPass(currentLevel)}
          title={`${t('hubCurrentLevel')} · LV ${currentLevel}`}
          className="group flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition hover:brightness-110"
          style={{
            borderColor: `${season.colors.primary}77`,
            backgroundColor: `${season.colors.primary}14`,
            boxShadow: `0 0 20px -14px ${season.colors.primary}`,
          }}
        >
          <span className="grid h-7 w-7 place-items-center rounded-lg text-black" style={{ backgroundColor: season.colors.primary }}>
            <svg viewBox="0 0 24 24" width={13} height={13} fill="currentColor" aria-hidden="true"><path d="M12 2 4 7v10l8 5 8-5V7l-8-5Zm0 3.2 4.8 3L12 11.2 7.2 8.2 12 5.2Zm-5 5.4 4 2.5v5.7l-4-2.5v-5.7Zm6 8.2v-5.7l4-2.5v5.7l-4 2.5Z" /></svg>
          </span>
          <span className="min-w-0">
            <span className="block text-[6.5px] font-black uppercase tracking-[0.2em] text-white/45">{t('hubCurrentLevel')}</span>
            <span className="block font-header text-sm font-black leading-none text-white">LV {currentLevel}</span>
          </span>
        </button>

        <div className="h-6 w-px shrink-0 bg-white/10" />

        <div className="flex shrink-0 items-center gap-1.5">
          {upcoming.map((row) => {
            const freeReward = row.free;
            const premiumReward = row.premium;
            const freeClaimed = claimSet.has(`free:${row.level}`);
            const premiumClaimed = claimSet.has(`premium:${row.level}`);
            return (
              <button
                key={row.level}
                type="button"
                onClick={() => openPass(row.level)}
                title={`${t('level')} ${row.level} · ${t('hubSeeAll')}`}
                className="group flex w-[220px] shrink-0 items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-2 py-1.5 text-left transition hover:border-white/25 hover:bg-white/[0.06]"
              >
                <span
                  className="grid h-7 w-8 shrink-0 place-items-center rounded-lg border font-header text-[10px] font-black"
                  style={{ borderColor: `${season.colors.primary}55`, backgroundColor: `${season.colors.primary}12`, color: season.colors.primary }}
                >
                  {row.level}
                </span>
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="flex items-center gap-1 truncate text-[7px] font-black uppercase tracking-wide text-cyan-200">
                    {freeReward ? (
                      <>
                        {freeReward.kind === 'coins' && <SeasonCurrencyGlyph icon={season.currency.icon} size={9} />}
                        <span className="truncate">{localized(freeReward.label, lang)}</span>
                        {typeof freeReward.beatz === 'number' && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 text-fuchsia-200" title="Beatz">
                            <BeatzIcon size={8} />+{freeReward.beatz}
                          </span>
                        )}
                        {freeClaimed && <Icon name="check" size={9} className="shrink-0 text-emerald-300" />}
                      </>
                    ) : (
                      <span className="text-white/25">—</span>
                    )}
                  </span>
                  <span
                    className="flex items-center gap-1 truncate rounded-md border px-1.5 py-0.5 text-[7px] font-black uppercase tracking-wide"
                    style={{
                      borderColor: isPremium ? 'rgba(251,191,36,0.42)' : 'rgba(255,255,255,0.12)',
                      backgroundImage: isPremium
                        ? 'linear-gradient(120deg, rgba(251,191,36,0.26), rgba(217,70,239,0.20))'
                        : undefined,
                      backgroundColor: isPremium ? undefined : 'rgba(255,255,255,0.04)',
                      color: isPremium ? '#fde68a' : 'rgba(255,255,255,0.45)',
                    }}
                  >
                    {!isPremium && <Icon name="lock" size={9} className="shrink-0" />}
                    <span className="truncate">{localized(premiumReward.label, lang)}</span>
                    {typeof premiumReward.beatz === 'number' && (
                      <span className="inline-flex shrink-0 items-center gap-0.5" title="Beatz">
                        <BeatzIcon size={8} />+{premiumReward.beatz}
                      </span>
                    )}
                    {premiumClaimed && isPremium && <Icon name="check" size={9} className="shrink-0 text-emerald-300" />}
                  </span>
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => openPass(currentLevel)}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-[7px] font-black uppercase tracking-widest text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            {t('hubSeeAll')} →
          </button>
          <Link
            href="/season-pass"
            prefetch={false}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2 text-[7px] font-black uppercase tracking-widest text-white/45 transition hover:border-white/20 hover:text-white/80"
          >
            {t('viewFullPass')} ↗
          </Link>
        </div>
      </div>

      {/* Acciones centradas: Play Event · Season Pass · Tema de temporada */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        {onPlayEvent ? (
          <button
            type="button"
            onClick={onPlayEvent}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[7px] font-black uppercase tracking-widest text-black transition hover:brightness-110"
            style={{ backgroundColor: season.colors.primary }}
          >
            {playIcon}
            {t('playEvent')}
          </button>
        ) : null}
        {onOpenPass ? (
          <button
            type="button"
            onClick={() => onOpenPass(currentLevel)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/80 transition hover:bg-white/10 hover:text-white"
          >
            {passIcon}
            {t('hubPassButton')}
          </button>
        ) : null}
        <button
          type="button"
          onClick={() => void setDecorationsOn(!decorationsOn)}
          title={t('decorationsHint')}
          aria-pressed={decorationsOn}
          className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[7px] font-black uppercase tracking-widest transition"
          style={decorationsOn ? {
            backgroundImage: `linear-gradient(135deg, ${season.colors.primary}, ${season.colors.secondary}, ${season.colors.accent})`,
            borderColor: `${season.colors.primary}aa`,
            color: '#050508',
            boxShadow: `0 0 16px -6px ${season.colors.primary}`,
          } : {
            borderColor: 'rgba(255,255,255,0.15)',
            backgroundColor: 'rgba(255,255,255,0.05)',
            color: 'rgba(255,255,255,0.42)',
          }}
        >
          <SeasonCurrencyGlyph icon={season.currency.icon} size={12} />
          {t('seasonalDecorations')}
        </button>
      </div>

      <div className="mt-2 xl:hidden">
        <PromoCodeCard compact />
      </div>
    </div>
  );
}
