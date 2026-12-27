'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@ciszu/ui';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { buildPassRewards, formatCountdown, formatSeasonRange, localized, type PassReward, type SeasonConfig } from '@/lib/seasons';
import { claimSeasonPassReward } from '@/lib/seasonClient';
import { requestEconomyRefresh } from '@/lib/economy/useEconomy';
import { PromoCodeCard, SeasonCurrencyGlyph, SeasonNewBadge, SeasonProgressBar } from './SeasonUi';

type RewardFilter = 'all' | 'available' | 'free' | 'premium';

export default function SeasonPassClient() {
  const { data, setData, refresh, loading, decorationsOn, setDecorationsOn } = useSeason();
  const { t, lang } = useSeasonT();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState<RewardFilter>('all');
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const season = data?.season;
  const viewer = data?.viewer;
  const rewards = useMemo(() => (season ? buildPassRewards(season as unknown as SeasonConfig) : []), [season]);

  if (loading && !season) {
    return <p className="py-20 text-center text-[10px] font-black uppercase tracking-widest text-white/40">{t('loading')}</p>;
  }
  if (!season) {
    return <p className="py-20 text-center text-[10px] font-black uppercase tracking-widest text-white/40">{t('codeNotAvailable')}</p>;
  }

  const claimSet = new Set((viewer?.passClaims ?? []).map((claim) => `${claim.tier}:${claim.level}`));
  const currentLevel = viewer?.progress.level ?? 0;
  const isPremium = Boolean(viewer?.premium);

  const visibleRows = rewards.filter((row) => {
    if (filter === 'available') {
      return row.level <= currentLevel && (
        (row.free && !claimSet.has(`free:${row.level}`)) ||
        (row.premium && !claimSet.has(`premium:${row.level}`))
      );
    }
    if (filter === 'free') return Boolean(row.free);
    if (filter === 'premium') return Boolean(row.premium);
    return true;
  });

  const claim = async (tier: 'free' | 'premium', level: number) => {
    if (!viewer) {
      toast(t('signInPrompt'), 'error');
      return;
    }
    if (tier === 'premium' && !isPremium) {
      toast(t('premiumOnly'), 'error');
      return;
    }
    const key = `${tier}:${level}`;
    setBusy(key);
    try {
      const response = await claimSeasonPassReward({ season_key: season.seasonKey, tier, level });
      if (response.context) setData(response.context);
      else await refresh();
      requestEconomyRefresh();
      toast(`${t('claimedReward')}: ${t('level')} ${level} · ${tier === 'free' ? t('freeTrack') : t('premiumTrack')}`, 'success');
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : 'claim_failed';
      const message = code === 'premium_required'
        ? t('premiumOnly')
        : code === 'already_claimed'
          ? t('claimed')
          : code === 'pass_level_locked'
            ? t('locked')
            : code === 'season_expired'
              ? t('promoExpired')
              : t('codeNotAvailable');
      toast(message, 'error');
      await refresh();
    } finally {
      setBusy(null);
    }
  };

  const renderReward = (reward: PassReward | null, tier: 'free' | 'premium', level: number) => {
    if (!reward) {
      return (
        <div className="flex min-h-[58px] items-center justify-center rounded-xl border border-dashed border-white/5 text-[8px] font-black uppercase tracking-widest text-white/15">
          —
        </div>
      );
    }
    const key = `${tier}:${level}`;
    const claimed = claimSet.has(key);
    const unlocked = Boolean(viewer) && currentLevel >= level;
    const premiumLocked = tier === 'premium' && Boolean(viewer) && !isPremium;
    const canClaim = Boolean(viewer) && unlocked && !claimed && !premiumLocked;
    const rewardColor = tier === 'free' ? '#22d3ee' : season.colors.primary;
    return (
      <div
        className={`flex min-h-[58px] items-center justify-between gap-2 rounded-xl border p-2.5 transition ${
          claimed ? 'border-emerald-400/25 bg-emerald-400/[0.06]' : unlocked ? 'bg-black/45' : 'bg-black/25'
        }`}
        style={!claimed && unlocked ? { borderColor: `${rewardColor}55` } : { borderColor: 'rgba(255,255,255,0.08)' }}
      >
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5 text-[9px] font-black uppercase tracking-wide text-white">
            {reward.kind === 'coins' && <SeasonCurrencyGlyph icon={season.currency.icon} size={12} />}
            {reward.kind === 'item' ? localized(reward.label, lang) : localized(reward.label, lang)}
            {tier === 'free' && reward.kind === 'item' && season.isNew.pass ? <SeasonNewBadge /> : null}
          </p>
          <div className="mt-1 flex flex-wrap gap-1 text-[7px] font-black uppercase tracking-widest text-white/45">
            {typeof reward.coins === 'number' && reward.kind === 'item' && (
              <span className="inline-flex items-center gap-1" style={{ color: season.currency.color }}>
                <SeasonCurrencyGlyph icon={season.currency.icon} size={10} /> +{reward.coins}
              </span>
            )}
            {typeof reward.beatz === 'number' && reward.kind === 'item' && <span>+{reward.beatz} Beatz</span>}
            {reward.kind === 'coins' && <span className="text-yellow-200/70">Beatz incluidos</span>}
          </div>
        </div>
        {viewer ? (
          claimed ? (
            <span className="shrink-0 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-emerald-300">
              {t('claimed')}
            </span>
          ) : premiumLocked ? (
            <Link href="/premium" className="shrink-0 rounded-lg border border-amber-300/35 bg-amber-300/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-amber-200">
              {t('premiumOnly')}
            </Link>
          ) : (
            <button
              type="button"
              disabled={!canClaim || busy !== null}
              onClick={() => void claim(tier, level)}
              className="shrink-0 rounded-lg px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-black transition disabled:cursor-default disabled:opacity-35"
              style={{ backgroundColor: rewardColor }}
            >
              {busy === key ? '…' : unlocked ? t('claim') : `LV ${level}`}
            </button>
          )
        ) : (
          <span className="shrink-0 text-[7px] font-black uppercase tracking-widest text-white/30">{t('locked')}</span>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <section
        className="relative overflow-hidden rounded-[2rem] border bg-black/50 p-5 sm:p-8"
        style={{ borderColor: `${season.colors.primary}55` }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{ background: `radial-gradient(circle at 8% 0%, ${season.colors.primary}44, transparent 45%), radial-gradient(circle at 95% 100%, ${season.colors.secondary}33, transparent 50%)` }}
        />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex flex-wrap items-center gap-2 text-[9px] font-black uppercase tracking-[0.3em]" style={{ color: season.colors.primary }}>
              {t('seasonPass')}
              {season.isNew.pass ? <SeasonNewBadge /> : null}
            </p>
            <h1 className="mt-2 font-header text-3xl font-black uppercase italic leading-none tracking-tight text-white sm:text-5xl">
              {localized(season.passTitle, lang)}
            </h1>
            <p className="mt-2 max-w-2xl text-[11px] font-bold text-white/50">{localized(season.tagline, lang)}</p>
            <p className="mt-2 text-[8px] font-black uppercase tracking-widest text-white/35">
              {formatSeasonRange(season, lang)} · {t('localTime')}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/45">{t('seasonEndsIn')}</p>
            <p className="mt-1 font-header text-2xl font-black tabular-nums italic text-white">{formatCountdown(season.endMs - now, lang)}</p>
            <div className="mt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => void setDecorationsOn(!decorationsOn)}
                className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                {decorationsOn ? t('seasonalDecorationsOn') : t('seasonalDecorationsOff')}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Progreso + estado */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-black/40 p-5 lg:col-span-2">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">{t('currentLevel')}</p>
              <p className="mt-1 font-header text-4xl font-black italic text-white">
                {currentLevel}<span className="text-lg text-white/30"> / 100</span>
              </p>
              <p className="text-[9px] font-black uppercase tracking-widest text-white/45">
                {t('seasonalXp')}: {viewer?.progress.xp ?? 0} · {viewer?.progress.currentXp ?? 0}/{50} {t('xp')}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-right">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <p className="text-[7px] font-black uppercase tracking-widest text-white/35">{t('historicalLevel')}</p>
                <p className="font-header text-xl font-black text-white">{viewer?.historical.level ?? 0}</p>
                <p className="text-[7px] font-bold text-white/30">{viewer?.historical.xp ?? 0} {t('xp')}</p>
              </div>
              <div
                className="rounded-xl border px-3 py-2"
                style={{ borderColor: `${season.currency.color}44`, backgroundColor: `${season.currency.color}10` }}
              >
                <p className="text-[7px] font-black uppercase tracking-widest text-white/35">{localized(season.currency.name, lang)}</p>
                <p className="flex items-center justify-end gap-1 font-header text-xl font-black" style={{ color: season.currency.color }}>
                  <SeasonCurrencyGlyph icon={season.currency.icon} size={16} /> {viewer?.wallet?.balance ?? 0}
                </p>
                <p className="text-[7px] font-bold text-white/30">{t('totalEarned')}: {viewer?.wallet?.lifetime_earned ?? 0}</p>
              </div>
            </div>
          </div>
          <SeasonProgressBar percent={viewer?.progress.percent ?? 0} color={season.colors.primary} className="mt-4 h-3" />
          {!viewer && (
            <p className="mt-3 rounded-xl border border-amber-300/25 bg-amber-300/10 p-3 text-[10px] font-bold text-amber-100">
              {t('signInPrompt')} <Link href="/login?next=/season-pass" className="underline">Login →</Link>
            </p>
          )}
          {viewer && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest">
              <span className={`rounded-full border px-2.5 py-1 ${isPremium ? 'border-amber-300/40 bg-amber-300/10 text-amber-200' : 'border-white/10 bg-white/5 text-white/45'}`}>
                {isPremium ? t('premiumTrack') : t('freeTrack')} · {isPremium ? 'Premium' : 'Free'}
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-white/45">
                {t('free')}: {viewer.passClaims.filter((c) => c.tier === 'free').length}/50
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-white/45">
                {t('premium')}: {viewer.passClaims.filter((c) => c.tier === 'premium').length}/100
              </span>
              {!isPremium && (
                <Link href="/premium" className="rounded-full border border-amber-300/35 bg-amber-300/10 px-2.5 py-1 text-amber-200 transition hover:bg-amber-300/20">
                  {t('unlockPremium')} →
                </Link>
              )}
            </div>
          )}
        </div>
        <div className="space-y-3">
          <PromoCodeCard compact />
          <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
            <p className="text-[8px] font-black uppercase tracking-[0.25em]" style={{ color: season.colors.primary }}>{t('howPassWorks')}</p>
            <p className="mt-1.5 text-[10px] leading-relaxed text-white/45">{t('passRules')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href="/events" className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/75 hover:bg-white/10">
                {t('openEventsMenu')}
              </Link>
              <Link href={`/play?event=${encodeURIComponent(season.eventKey)}`} className="rounded-xl px-3 py-2 text-[8px] font-black uppercase tracking-widest text-black" style={{ backgroundColor: season.colors.primary }}>
                {t('playEvent')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Filtros */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {([
            ['all', `${t('roadmap')} (100)`],
            ['available', t('available')],
            ['free', t('freeTrack')],
            ['premium', t('premiumTrack')],
          ] as Array<[RewardFilter, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`rounded-xl px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                filter === id ? 'text-black' : 'border border-white/10 bg-white/5 text-white/45 hover:text-white'
              }`}
              style={filter === id ? { backgroundColor: season.colors.primary } : undefined}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="flex items-center gap-2 text-[8px] font-black uppercase tracking-widest text-white/35">
          <span className="h-2 w-2 rounded-full bg-cyan-300" /> {t('freeEveryTwo')}
          <span className="ml-2 h-2 w-2 rounded-full" style={{ backgroundColor: season.colors.primary }} /> {t('premiumEveryLevel')}
        </p>
      </div>

      {/* Pista de recompensas */}
      <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-black/35">
        <div className="grid grid-cols-[minmax(0,1fr)_58px_minmax(0,1fr)] items-center gap-2 border-b border-white/10 bg-white/[0.03] px-3 py-3 text-[8px] font-black uppercase tracking-[0.2em] text-white/45">
          <span className="text-cyan-300">{t('freeTrack')} · {t('freeEveryTwo')}</span>
          <span className="text-center">{t('level')}</span>
          <span className="text-right" style={{ color: season.colors.primary }}>{t('premiumTrack')} · {t('premiumEveryLevel')}</span>
        </div>
        <div className="max-h-none divide-y divide-white/5">
          {visibleRows.map((row) => {
            const reached = currentLevel >= row.level;
            return (
              <div
                key={row.level}
                className={`grid grid-cols-[minmax(0,1fr)_58px_minmax(0,1fr)] items-center gap-2 px-3 py-2 ${reached ? 'bg-white/[0.02]' : ''}`}
              >
                {renderReward(row.free, 'free', row.level)}
                <div className="text-center">
                  <span
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border font-header text-sm font-black ${reached ? 'text-white' : 'text-white/25'}`}
                    style={reached ? { borderColor: `${season.colors.primary}66`, backgroundColor: `${season.colors.primary}1a` } : { borderColor: 'rgba(255,255,255,0.08)', backgroundColor: 'rgba(0,0,0,0.3)' }}
                  >
                    {row.level}
                  </span>
                </div>
                {renderReward(row.premium, 'premium', row.level)}
              </div>
            );
          })}
          {visibleRows.length === 0 && (
            <p className="py-12 text-center text-[10px] font-black uppercase tracking-widest text-white/35">{t('codeNotAvailable')}</p>
          )}
        </div>
      </section>
    </div>
  );
}
