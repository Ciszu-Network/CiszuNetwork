'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSeasonT } from '@/lib/seasonI18n';
import { localized, SEASON_BY_MONTH, localized as tr } from '@/lib/seasons';
import { SeasonCurrencyGlyph, SeasonNewBadge, SeasonProgressBar } from './SeasonUi';
import { CURRENCY_GLYPHS } from './SeasonUi';
import type { ProfileSeasonStats } from '@/lib/seasonTypes';

export default function ProfileSeasonSection({ userId, isOwnProfile }: { userId: string; isOwnProfile: boolean }) {
  const { t, lang } = useSeasonT();
  const [stats, setStats] = useState<ProfileSeasonStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetch(`/api/season/profile/${encodeURIComponent(userId)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ProfileSeasonStats | null) => {
        if (alive) setStats(data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  if (loading) return <p className="py-6 text-center text-xs font-bold uppercase tracking-widest text-white/35">{t('loading')}</p>;
  if (!stats) return null;
  const { season, progress, historical, wallets, eventCompletions, passRewardsClaimed } = stats;
  const currentWallet = wallets.find((row) => row.season_key === season.seasonKey);
  const historyRows = wallets.filter((row) => row.season_key !== season.seasonKey && Number(row.lifetime_earned) > 0);
  const coinsName = localized(season.currency.name, lang);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-3 font-header text-3xl font-black uppercase italic tracking-tighter text-white">
            <SeasonCurrencyGlyph icon={season.currency.icon} size={28} /> {t('season')} · {localized(season.name, lang)} {season.year}
            {season.isNew.pass ? <SeasonNewBadge /> : null}
          </h2>
          <p className="mt-1 text-xs text-white/45">{localized(season.passTitle, lang)}</p>
        </div>
        <Link href="/season-pass" className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/75 transition hover:bg-white/10 hover:text-white">
          {t('openPass')} →
        </Link>
      </div>

      <div className="grid gap-3 lg:grid-cols-4">
        <div
          className="rounded-2xl border bg-black/40 p-4 lg:col-span-2"
          style={{ borderColor: `${season.colors.primary}44` }}
        >
          <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">{t('currentLevel')}</p>
          <div className="mt-1 flex items-end justify-between gap-3">
            <p className="font-header text-4xl font-black italic text-white">
              {progress.level}<span className="text-lg text-white/30"> / 100</span>
            </p>
            <p className="text-right text-[9px] font-black uppercase tracking-widest text-white/45">
              {t('currentXp')}: {progress.xp} · {progress.currentXp}/50 {t('xp')}
            </p>
          </div>
          <SeasonProgressBar percent={progress.percent} color={season.colors.primary} className="mt-3 h-3" />
          <div className="mt-3 flex flex-wrap gap-2 text-[8px] font-black uppercase tracking-widest text-white/45">
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
              {t('freeTrack')}: {passRewardsClaimed.free}/50
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
              {t('premiumTrack')}: {passRewardsClaimed.premium}/100
            </span>
            <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-emerald-300">
              {t('events')}: {eventCompletions.length}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
          <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">{t('historicalRecord')}</p>
          <p className="mt-1 font-header text-3xl font-black italic text-white">
            {t('historicalLevelShort')} {historical.level}
          </p>
          <p className="text-[9px] font-black uppercase tracking-widest text-white/45">
            {t('historicalXp')}: {historical.xp}
          </p>
          <p className="mt-2 text-[9px] leading-relaxed text-white/35">
            {lang.startsWith('es')
              ? 'El nivel actual se reinicia cada temporada; el récord histórico es tu mejor marca personal.'
              : 'Current level resets every season; the historical record is your personal best.'}
          </p>
        </div>

        <div
          className="rounded-2xl border p-4"
          style={{ borderColor: `${season.currency.color}44`, backgroundColor: `${season.currency.color}10` }}
        >
          <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">{t('currentBalance')}</p>
          <p className="mt-1 flex items-center gap-2 font-header text-3xl font-black" style={{ color: season.currency.color }}>
            <SeasonCurrencyGlyph icon={season.currency.icon} size={24} /> {Number(currentWallet?.balance ?? 0).toLocaleString()}
          </p>
          <p className="text-[8px] font-bold uppercase tracking-widest text-white/40">{coinsName}</p>
          <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-white/30">
            {t('totalEarned')}: {Number(currentWallet?.lifetime_earned ?? 0).toLocaleString()}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
        <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">{t('historicalHoldings')}</p>
        {historyRows.length === 0 ? (
          <p className="mt-2 text-[10px] font-bold text-white/35">{t('noHistory')}</p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            {historyRows.map((row) => {
              const month = Number(row.season_key.slice(5, 7));
              const cfg = SEASON_BY_MONTH.get(month);
              const color = cfg?.currency.color ?? '#94a3b8';
              const icon = cfg?.currency.icon ?? 'bell';
              const name = localized(cfg?.currency.name ?? { en: row.currency_key, es: row.currency_key }, lang);
              return (
                <span
                  key={`${row.season_key}:${row.currency_key}`}
                  className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest"
                  style={{ borderColor: `${color}55`, color, backgroundColor: `${color}10` }}
                  title={`${row.season_key} · ${name}`}
                >
                  <span>{CURRENCY_GLYPHS[icon] ?? '🪙'}</span>
                  {row.season_key} · {name}: {Number(row.lifetime_earned).toLocaleString()}
                  <span className="opacity-60">({lang.startsWith('es') ? 'saldo' : 'balance'} {Number(row.balance).toLocaleString()})</span>
                </span>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
