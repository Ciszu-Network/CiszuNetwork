'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Icon, useToast } from '@ciszu/ui';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { buildPassRewards, formatCountdown, formatSeasonRange, localized, type PassReward, type SeasonConfig } from '@/lib/seasons';
import { claimAllSeasonPassRewards } from '@/lib/seasonClient';
import { requestEconomyRefresh } from '@/lib/economy/useEconomy';
import { PromoCodeCard, SeasonCurrencyGlyph, SeasonNewBadge, SeasonProgressBar } from './SeasonUi';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';

type RewardFilter = 'all' | 'available' | 'free' | 'premium';
type ClaimTier = 'free' | 'premium';

const PREMIUM_GRADIENT = 'linear-gradient(145deg, rgba(251,191,36,0.34), rgba(217,70,239,0.26) 48%, rgba(88,28,135,0.52))';

export default function SeasonPassClient({
  onOpenPremium,
  onOpenEvents,
  onPlayEvent,
  focusLevel = null,
}: {
  onOpenPremium?: () => void;
  onOpenEvents?: () => void;
  onPlayEvent?: () => void;
  /** Nivel al que desplazar la pista horizontal (desde el hub o enlaces). */
  focusLevel?: number | null;
} = {}) {
  const { data, setData, refresh, loading, decorationsOn, setDecorationsOn } = useSeason();
  const { t, lang } = useSeasonT();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState<RewardFilter>('all');
  const [claimTier, setClaimTier] = useState<ClaimTier>('free');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollInfo, setScrollInfo] = useState({ canPrev: false, canNext: false });

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const season = data?.season;
  const viewer = data?.viewer;
  const rewards = useMemo(() => (season ? buildPassRewards(season as unknown as SeasonConfig) : []), [season]);
  const currentLevel = Math.min(100, Math.max(0, viewer?.progress.level ?? 0));

  const updateScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) {
      setScrollInfo({ canPrev: false, canNext: false });
      return;
    }
    setScrollInfo({
      canPrev: el.scrollLeft > 4,
      canNext: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    updateScroll();
    el.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll);
    return () => {
      el.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, [updateScroll, season, loading]);

  // Desplaza la pista horizontal al nivel recibido desde el hub (o al nivel actual).
  useEffect(() => {
    if (!season || loading) return;
    const timer = window.setTimeout(() => {
      const el = scrollRef.current;
      if (!el) return;
      const target = Math.min(100, Math.max(1, focusLevel ?? (currentLevel > 0 ? currentLevel : 1)));
      const node = el.querySelector<HTMLElement>(`[data-pass-level="${target}"]`);
      if (node) {
        const left = node.offsetLeft - Math.max(0, (el.clientWidth - node.clientWidth) / 2);
        el.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
      }
      updateScroll();
    }, 90);
    return () => window.clearTimeout(timer);
  }, [focusLevel, currentLevel, filter, season?.seasonKey, loading, updateScroll]);

  const scrollByPage = (direction: -1 | 1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(260, el.clientWidth * 0.72), behavior: 'smooth' });
  };

  const scrollToLevel = (level: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const target = Math.min(100, Math.max(1, level));
    const node = el.querySelector<HTMLElement>(`[data-pass-level="${target}"]`);
    if (node) {
      const left = node.offsetLeft - Math.max(0, (el.clientWidth - node.clientWidth) / 2);
      el.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    }
  };

  const requestPremium = () => {
    setInviteOpen(false);
    if (onOpenPremium) onOpenPremium();
    else if (typeof window !== 'undefined') window.location.assign('/premium');
  };

  if (loading && !season) {
    return <p className="py-20 text-center text-[10px] font-black uppercase tracking-widest text-white/40">{t('loading')}</p>;
  }
  if (!season) {
    return <p className="py-20 text-center text-[10px] font-black uppercase tracking-widest text-white/40">{t('codeNotAvailable')}</p>;
  }

  const claimSet = new Set((viewer?.passClaims ?? []).map((claim) => `${claim.tier}:${claim.level}`));
  const isPremium = Boolean(viewer?.premium);

  const pendingFor = (tier: ClaimTier) => rewards.filter((row) => {
    if (row.level > currentLevel) return false;
    const reward = tier === 'free' ? row.free : row.premium;
    return Boolean(reward) && !claimSet.has(`${tier}:${row.level}`);
  }).length;
  const pendingFree = pendingFor('free');
  const pendingPremium = pendingFor('premium');

  const visibleRows = rewards.filter((row) => {
    if (filter === 'available') {
      const freeClaimable = Boolean(row.free) && !claimSet.has(`free:${row.level}`);
      const premiumClaimable = Boolean(row.premium) && !claimSet.has(`premium:${row.level}`);
      return row.level <= currentLevel && (freeClaimable || premiumClaimable);
    }
    return true;
  });

  const claimAll = async (tier: ClaimTier) => {
    if (!viewer) {
      toast(t('signInPrompt'), 'error');
      return;
    }
    if (tier === 'premium' && !isPremium) {
      setInviteOpen(true);
      return;
    }
    setBusy('all');
    try {
      const response = await claimAllSeasonPassRewards({ season_key: season.seasonKey, tier });
      if (response.context) setData(response.context);
      else await refresh();
      requestEconomyRefresh();
      if (response.claimed > 0) toast(t('claimAllDone', { count: response.claimed }), 'success');
      else toast(t('claimAllNothing'), 'info');
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : 'claim_failed';
      if (code === 'premium_required') {
        setInviteOpen(true);
      } else {
        const message = code === 'season_expired'
          ? t('promoExpired')
          : code === 'pass_level_locked'
            ? t('locked')
            : t('codeNotAvailable');
        toast(message, 'error');
      }
      await refresh();
    } finally {
      setBusy(null);
    }
  };

  const renderRewardCard = (reward: PassReward | null, tier: ClaimTier, level: number) => {
    if (!reward) {
      return (
        <div className="flex min-h-[78px] items-center justify-center rounded-xl border border-dashed border-white/5 text-[8px] font-black uppercase tracking-widest text-white/15">
          —
        </div>
      );
    }
    const key = `${tier}:${level}`;
    const claimed = claimSet.has(key);
    const unlocked = Boolean(viewer) && currentLevel >= level;
    const premiumLocked = tier === 'premium' && !isPremium;
    const lockedByLevel = !viewer || !unlocked;
    const dimmed = claimed ? '' : lockedByLevel ? 'opacity-45' : premiumLocked ? 'opacity-70' : '';
    const isPremiumTier = tier === 'premium';
    const statusLabel = claimed
      ? t('claimed')
      : premiumLocked
        ? t('premiumOnly')
        : lockedByLevel
          ? t('lockedAtLevel', { level })
          : t('available');
    const label = localized(reward.label, lang);
    const statusIcon = claimed
      ? <Icon name="check" size={13} />
      : (lockedByLevel || premiumLocked)
        ? <Icon name="lock" size={13} />
        : <span className="text-[13px] leading-none">✦</span>;

    const premiumStyle: React.CSSProperties = isPremiumTier
      ? {
          borderColor: claimed ? 'rgba(52,211,153,0.55)' : premiumLocked ? 'rgba(251,191,36,0.45)' : 'rgba(251,191,36,0.72)',
          backgroundImage: PREMIUM_GRADIENT,
          color: '#ffffff',
          boxShadow: claimed ? '0 0 22px -14px rgba(52,211,153,0.8)' : '0 0 24px -12px rgba(251,191,36,0.65)',
        }
      : {
          borderColor: claimed ? 'rgba(52,211,153,0.45)' : unlocked ? 'rgba(34,211,238,0.45)' : 'rgba(255,255,255,0.08)',
        };

    const clickable = isPremiumTier && premiumLocked;
    const handlePremiumClick = () => {
      if (clickable) setInviteOpen(true);
    };

    return (
      <div
        role={clickable ? 'button' : undefined}
        tabIndex={clickable ? 0 : undefined}
        onClick={handlePremiumClick}
        onKeyDown={(event) => {
          if (!clickable) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setInviteOpen(true);
          }
        }}
        title={`${label} · ${statusLabel}`}
        className={`relative flex min-h-[78px] flex-col justify-between gap-2 overflow-hidden rounded-xl border p-2.5 transition ${
          isPremiumTier ? '' : 'bg-black/40'
        } ${dimmed} ${clickable ? 'cursor-pointer hover:brightness-110' : ''} ${
          claimed ? 'ring-1 ring-emerald-400/25' : ''
        }`}
        style={premiumStyle}
      >
        {isPremiumTier && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-4 -top-4 h-16 w-16 rounded-full opacity-40 blur-xl"
            style={{ background: premiumLocked ? 'rgba(251,191,36,0.65)' : 'rgba(217,70,239,0.65)' }}
          />
        )}
        <div className="relative flex items-start justify-between gap-1.5">
          <div className="min-w-0">
            <p
              className={`text-[8px] font-black uppercase tracking-widest ${isPremiumTier ? '' : 'text-white/35'}`}
              style={isPremiumTier ? { color: 'rgba(255,255,255,0.62)' } : undefined}
            >
              {tier === 'free' ? t('freeTrack') : t('premiumTrack')}
            </p>
            <p
              className={`mt-0.5 text-[9px] font-black uppercase leading-tight tracking-wide ${isPremiumTier ? '' : 'text-white'}`}
              style={isPremiumTier ? { color: '#ffffff' } : undefined}
            >
              {label}
            </p>
          </div>
          <span
            className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${isPremiumTier ? '' : claimed ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300' : 'border-white/10 bg-white/5'}`}
            style={isPremiumTier ? {
              borderColor: claimed ? 'rgba(52,211,153,0.55)' : 'rgba(255,255,255,0.28)',
              backgroundColor: claimed ? 'rgba(52,211,153,0.18)' : 'rgba(0,0,0,0.22)',
              color: claimed ? '#6ee7b7' : '#fde68a',
            } : undefined}
          >
            {statusIcon}
          </span>
        </div>
        <div className="relative flex items-end justify-between gap-1.5">
          <div
            className={`flex flex-wrap gap-1 text-[7px] font-black uppercase tracking-widest ${isPremiumTier ? '' : 'text-white/45'}`}
            style={isPremiumTier ? { color: 'rgba(255,255,255,0.72)' } : undefined}
          >
            {typeof reward.coins === 'number' && reward.kind === 'item' && (
              <span className="inline-flex items-center gap-1" style={{ color: isPremiumTier ? '#fde68a' : season.currency.color }}>
                <SeasonCurrencyGlyph icon={season.currency.icon} size={10} /> +{reward.coins}
              </span>
            )}
            {typeof reward.beatz === 'number' && (
              <span className="inline-flex items-center gap-1">
                <BeatzIcon size={10} /> +{reward.beatz}
              </span>
            )}
          </div>
          <span
            className={`shrink-0 text-[6.5px] font-black uppercase tracking-widest ${isPremiumTier ? '' : claimed ? 'text-emerald-300' : 'text-white/30'}`}
            style={isPremiumTier ? { color: claimed ? '#6ee7b7' : premiumLocked ? '#fde68a' : 'rgba(255,255,255,0.72)' } : undefined}
          >
            {claimed ? t('claimed') : premiumLocked ? t('premiumShort') : `LV ${level}`}
          </span>
        </div>
      </div>
    );
  };

  const formatDivided = (count: number) => (count === 1 ? `1 ${t('level')}` : `${count} ${t('levels')}`);
  const tierLabel = (tier: ClaimTier) => (tier === 'free' ? t('free') : t('premium'));
  const claimDisabled = busy !== null || !viewer || (claimTier === 'free' ? pendingFree === 0 : (isPremium && pendingPremium === 0));
  const claimLabel = claimTier === 'free'
    ? `${t('claimAll')} · ${t('free')}${pendingFree > 0 ? ` (${pendingFree})` : ''}`
    : !isPremium
      ? t('unlockPremium')
      : `${t('claimAll')} · ${t('premium')}${pendingPremium > 0 ? ` (${pendingPremium})` : ''}`;

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <section
        className="relative overflow-hidden rounded-[2rem] border bg-black/50 p-4 sm:p-5"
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
            <h1 className="mt-1 font-header text-2xl font-black uppercase italic leading-none tracking-tight text-white sm:text-4xl">
              {localized(season.passTitle, lang)}
            </h1>
            <p className="mt-1.5 max-w-2xl text-[10px] font-bold text-white/50">{localized(season.tagline, lang)}</p>
            <p className="mt-2 text-[8px] font-black uppercase tracking-widest text-white/35">
              {formatSeasonRange(season, lang)} · {t('localTime')}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/45">{t('seasonEndsIn')}</p>
            <p className="mt-1 font-header text-xl font-black tabular-nums italic text-white">{formatCountdown(season.endMs - now, lang)}</p>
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
      <section className="rounded-2xl border border-white/10 bg-black/40 p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">{t('currentLevel')}</p>
            <p className="mt-0.5 font-header text-3xl font-black italic text-white">
              {currentLevel}<span className="text-base text-white/30"> / 100</span>
            </p>
            <p className="text-[9px] font-black uppercase tracking-widest text-white/45">
              {t('seasonalXp')}: {viewer?.progress.xp ?? 0} · {viewer?.progress.currentXp ?? 0}/{50} {t('xp')}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 text-right">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5">
              <p className="text-[7px] font-black uppercase tracking-widest text-white/35">{t('historicalLevel')}</p>
              <p className="font-header text-lg font-black leading-tight text-white">{viewer?.historical.level ?? 0}</p>
              <p className="text-[7px] font-bold text-white/30">{viewer?.historical.xp ?? 0} {t('xp')}</p>
            </div>
            <div
              className="rounded-xl border px-3 py-1.5"
              style={{ borderColor: `${season.currency.color}44`, backgroundColor: `${season.currency.color}10` }}
            >
              <p className="text-[7px] font-black uppercase tracking-widest text-white/35">{localized(season.currency.name, lang)}</p>
              <p className="flex items-center justify-end gap-1 font-header text-lg font-black leading-tight" style={{ color: season.currency.color }}>
                <SeasonCurrencyGlyph icon={season.currency.icon} size={15} /> {viewer?.wallet?.balance ?? 0}
              </p>
              <p className="text-[7px] font-bold text-white/30">{t('totalEarned')}: {viewer?.wallet?.lifetime_earned ?? 0}</p>
            </div>
          </div>
        </div>
        <SeasonProgressBar percent={viewer?.progress.percent ?? 0} color={season.colors.primary} className="mt-2.5 h-2.5" />
        {!viewer && (
          <p className="mt-2 rounded-xl border border-amber-300/25 bg-amber-300/10 px-3 py-2 text-[10px] font-bold text-amber-100">
            {t('signInPrompt')} Inicia sesión desde el menú.
          </p>
        )}
        {viewer && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest">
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
              <button type="button" onClick={() => setInviteOpen(true)} className="rounded-full border border-amber-300/35 bg-amber-300/10 px-2.5 py-1 text-amber-200 transition hover:bg-amber-300/20">
                {t('unlockPremium')} →
              </button>
            )}
          </div>
        )}
      </section>

      {/* Reclamar todo (un solo botón) */}
      <section className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/40 p-3">
        <div className="min-w-[200px] flex-1">
          <p className="text-[9px] font-black uppercase tracking-[0.25em]" style={{ color: season.colors.primary }}>{t('claimAll')}</p>
          <div className="mt-1.5 flex flex-wrap gap-2 text-[8px] font-black uppercase tracking-widest">
            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-2.5 py-1 text-cyan-200">
              {t('passTrackFree')}: {pendingFree} {t('rewardAvailableShort').toLowerCase()}
            </span>
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1"
              style={{
                borderColor: 'rgba(251,191,36,0.45)',
                backgroundColor: 'rgba(251,191,36,0.10)',
                color: '#fde68a',
              }}
            >
              {!isPremium && <Icon name="lock" size={11} />}
              {t('passTrackPremium')}: {isPremium ? `${pendingPremium} ${t('rewardAvailableShort').toLowerCase()}` : t('premiumExclusiveShort')}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <div className="flex rounded-xl border border-white/10 bg-white/5 p-1" role="group" aria-label={t('claimAll')}>
            {(['free', 'premium'] as ClaimTier[]).map((tier) => {
              const active = claimTier === tier;
              const premiumLocked = tier === 'premium' && !isPremium;
              return (
                <button
                  key={tier}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setClaimTier(tier);
                    if (premiumLocked) setInviteOpen(true);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                    active
                      ? tier === 'premium'
                        ? 'bg-gradient-to-r from-amber-300 to-fuchsia-400 text-black'
                        : 'bg-cyan-300 text-black'
                      : 'text-white/50 hover:text-white'
                  }`}
                >
                  {premiumLocked && <Icon name="lock" size={11} />}
                  {tierLabel(tier)}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => void claimAll(claimTier)}
            disabled={claimDisabled}
            className={`inline-flex min-w-[180px] items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[9px] font-black uppercase tracking-widest transition disabled:cursor-default disabled:opacity-40 ${
              claimTier === 'premium'
                ? 'bg-gradient-to-r from-amber-300 via-yellow-300 to-fuchsia-400 text-black shadow-[0_0_28px_-12px_rgba(251,191,36,0.9)] hover:brightness-110'
                : 'bg-gradient-to-r from-cyan-300 to-blue-400 text-black shadow-[0_0_28px_-12px_rgba(34,211,238,0.8)] hover:brightness-110'
            }`}
          >
            {claimTier === 'premium' && !isPremium ? <Icon name="lock" size={13} /> : <Icon name="check" size={13} />}
            {busy === 'all' ? '…' : claimLabel}
          </button>
        </div>
      </section>

      {/* Filtros + navegación horizontal */}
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
              className={`rounded-xl px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                filter === id ? 'text-black' : 'border border-white/10 bg-white/5 text-white/45 hover:text-white'
              }`}
              style={filter === id ? { backgroundColor: season.colors.primary } : undefined}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollByPage(-1)}
            disabled={!scrollInfo.canPrev}
            aria-label={t('navigatePrev')}
            title={t('navigatePrev')}
            className="grid h-8 w-8 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/70 transition hover:bg-white/10 hover:text-white disabled:opacity-25"
          >
            <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
          </button>
          <button
            type="button"
            onClick={() => scrollToLevel(currentLevel > 0 ? currentLevel : 1)}
            className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            {t('goToCurrentLevel')}
          </button>
          <button
            type="button"
            onClick={() => scrollByPage(1)}
            disabled={!scrollInfo.canNext}
            aria-label={t('navigateNext')}
            title={t('navigateNext')}
            className="grid h-8 w-8 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/70 transition hover:bg-white/10 hover:text-white disabled:opacity-25"
          >
            <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
          </button>
        </div>
      </div>

      {/* Pista horizontal de recompensas */}
      <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-black/35">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-[0.2em]">
            <span className="inline-flex items-center gap-1.5 text-cyan-300">
              <span className="h-2 w-2 rounded-full bg-cyan-300" /> {t('passTrackFree')} · {t('freeEveryTwo')}
            </span>
            <span className="inline-flex items-center gap-1.5" style={{ color: '#fde68a' }}>
              <span className="h-2 w-2 rounded-full bg-amber-300" /> {t('passTrackPremium')} · {t('premiumEveryLevel')}
            </span>
          </div>
          <span className="text-[8px] font-black uppercase tracking-widest text-white/35">
            {formatDivided(visibleRows.length)}
          </span>
        </div>
        <div className="relative">
          <div
            ref={scrollRef}
            className="pass-horizontal-scroll flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 py-4"
            style={{ scrollbarWidth: 'thin' }}
          >
            {visibleRows.map((row) => {
              const reached = Boolean(viewer) && currentLevel >= row.level;
              const isCurrent = Boolean(viewer) && row.level === currentLevel;
              const showFree = filter !== 'premium';
              const showPremium = filter !== 'free';
              return (
                <div
                  key={row.level}
                  data-pass-level={row.level}
                  className={`relative flex w-[186px] shrink-0 snap-center flex-col gap-2 rounded-2xl border p-2 transition ${
                    isCurrent ? 'ring-1 ring-cyan-300/40' : ''
                  }`}
                  style={isCurrent
                    ? {
                        borderColor: `${season.colors.primary}88`,
                        background: `linear-gradient(180deg, ${season.colors.primary}18, rgba(0,0,0,0.18))`,
                        boxShadow: `0 0 28px -16px ${season.colors.primary}`,
                      }
                    : { borderColor: reached ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.06)' }}
                >
                  <div className="flex items-center justify-between gap-1 px-1">
                    <span
                      className="font-header text-[10px] font-black uppercase tracking-widest"
                      style={{ color: reached ? season.colors.primary : 'rgba(255,255,255,0.45)' }}
                    >
                      {t('level')} {row.level}
                    </span>
                    {isCurrent ? (
                      <span className="rounded-full px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-black" style={{ backgroundColor: season.colors.primary }}>
                        {t('currentShort')}
                      </span>
                    ) : !reached && viewer ? (
                      <span className="text-white/30"><Icon name="lock" size={10} /></span>
                    ) : null}
                  </div>
                  {showFree ? renderRewardCard(row.free, 'free', row.level) : null}
                  {showPremium ? renderRewardCard(row.premium, 'premium', row.level) : null}
                </div>
              );
            })}
            {visibleRows.length === 0 && (
              <p className="w-full py-12 text-center text-[10px] font-black uppercase tracking-widest text-white/35">{t('codeNotAvailable')}</p>
            )}
          </div>
        </div>
      </section>

      {/* Información de temporada y accesos rápidos */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
          <p className="text-[8px] font-black uppercase tracking-[0.25em]" style={{ color: season.colors.primary }}>{t('howPassWorks')}</p>
          <p className="mt-1.5 text-[10px] leading-relaxed text-white/45">{t('passRules')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {onOpenEvents ? (
              <button type="button" onClick={onOpenEvents} className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/75 hover:bg-white/10">
                {t('openEventsMenu')}
              </button>
            ) : (
              <Link href="/events" className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/75 hover:bg-white/10">
                {t('openEventsMenu')}
              </Link>
            )}
            {onPlayEvent ? (
              <button type="button" onClick={onPlayEvent} className="rounded-xl px-3 py-2 text-[8px] font-black uppercase tracking-widest text-black" style={{ backgroundColor: season.colors.primary }}>
                {t('playEvent')}
              </button>
            ) : (
              <Link href={`/play?event=${encodeURIComponent(season.eventKey)}`} className="rounded-xl px-3 py-2 text-[8px] font-black uppercase tracking-widest text-black" style={{ backgroundColor: season.colors.primary }}>
                {t('playEvent')}
              </Link>
            )}
          </div>
        </div>
        <div className="lg:col-span-2">
          <PromoCodeCard compact />
        </div>
      </section>

      {/* Invitación a comprar Premium */}
      {inviteOpen && (
        <div
          className="fixed inset-0 z-[320] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={t('premiumInviteTitle')}
          onClick={() => setInviteOpen(false)}
        >
          <div
            className="relative w-full max-w-md overflow-hidden rounded-[2rem] border p-6 shadow-2xl"
            style={{
              borderColor: 'rgba(251,191,36,0.55)',
              backgroundImage: PREMIUM_GRADIENT,
              backgroundColor: '#0b0618',
              color: '#ffffff',
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amber-300/30 blur-3xl" />
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              aria-label={t('close')}
              className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full border border-white/20 bg-black/25 text-white/80 transition hover:bg-black/40 hover:text-white"
            >
              ✕
            </button>
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/50 bg-amber-300/15 px-3 py-1 text-[8px] font-black uppercase tracking-[0.25em] text-amber-100">
              <Icon name="sparkles" size={12} /> MuzicMania Premium
            </span>
            <h3 className="mt-4 font-header text-2xl font-black uppercase italic leading-tight tracking-tight text-white">
              {t('premiumInviteTitle')}
            </h3>
            <p className="mt-2 text-[11px] font-bold leading-relaxed text-white/80">
              {t('premiumInviteBody')}
            </p>
            <ul className="mt-4 space-y-1.5 text-[10px] font-bold text-white/85">
              <li className="flex items-center gap-2"><Icon name="check" size={12} /> {t('premiumEveryLevel')}</li>
              <li className="flex items-center gap-2"><Icon name="check" size={12} /> {t('premiumTrack')} · {t('claimAll')}</li>
              <li className="flex items-center gap-2"><Icon name="check" size={12} /> MuzicMania Premium</li>
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={requestPremium}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-300 to-fuchsia-400 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-black transition hover:brightness-110"
              >
                {t('premiumInviteCta')} →
              </button>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="rounded-xl border border-white/25 bg-black/20 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-white/80 transition hover:bg-black/35 hover:text-white"
              >
                {t('premiumInviteLater')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
