'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Icon, useToast } from '@ciszu/ui';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { applyPassRewardOverrides, buildPassRewards, formatCountdown, formatSeasonRange, localized, type PassReward, type SeasonConfig } from '@/lib/seasons';
import { claimAllSeasonPassRewards, claimSeasonPassReward } from '@/lib/seasonClient';
import { requestEconomyRefresh, useWalletBalance } from '@/lib/economy/useEconomy';
import { announceClaimRewards, toGrantedItemPayload, type ClaimRewardClaim } from '@/lib/economy/claimRewards';
import { claimShopTrial, equipItem, fetchShopItems, toggleShopInteraction } from '@/lib/economy/client';
import type { ShopItem } from '@/lib/economy/types';
import { ItemDetailModal } from '@/components/shop/ShopModals';
import TrialPreviewModal from '@/components/shop/TrialPreviewModal';
import { BoosterTypeIcon, CategoryIcon, shopPortalRoot, useSeasonMeta } from '@/components/shop/ShopUi';
import { useAppStore } from '@/store/useAppStore';
import { PromoCodeCard, SeasonCurrencyGlyph, SeasonNewBadge, SeasonProgressBar } from './SeasonUi';
import { BeatzIcon, TwangiesIcon } from '@/components/icons/MuzicBrandIcons';
import {
  RewardBreakdown,
  fallbackSeasonItem,
  resolveRewardEntries,
  rewardMatchesFilter,
  type RewardFilter,
} from './SeasonRewardParts';
import { navigateInternal } from '@/lib/embedNav';

type ClaimTier = 'free' | 'premium';

const PREMIUM_GRADIENT = 'linear-gradient(145deg, rgba(251,191,36,0.34), rgba(217,70,239,0.26) 48%, rgba(88,28,135,0.52))';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isPreviewable(category: string | null | undefined): boolean {
  if (!category) return false;
  return !['booster', 'bundle'].includes(category);
}

function PassModalShell({
  children,
  onClose,
  label,
  maxWidth = 'max-w-4xl',
  zIndex = 330,
}: {
  children: React.ReactNode;
  onClose: () => void;
  label: string;
  maxWidth?: string;
  zIndex?: number;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      className="fixed inset-0 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-4"
      style={{ zIndex }}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      onClick={onClose}
    >
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-[2rem] border border-white/10 bg-[#080812] p-4 shadow-[0_0_80px_-20px_rgba(168,85,247,0.6)] sm:p-6 ${maxWidth}`}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    shopPortalRoot(),
  );
}

function FilterGlyph({ filter, season }: { filter: RewardFilter; season: NonNullable<ReturnType<typeof useSeason>['data']>['season'] }) {
  if (filter === 'available') return <Icon name="check" size={11} />;
  if (filter === 'unavailable') return <Icon name="lock" size={11} />;
  if (filter === 'free') return <Icon name="star" size={11} />;
  if (filter === 'premium') return <Icon name="sparkles" size={11} />;
  if (filter === 'beatz') return <BeatzIcon size={11} />;
  if (filter === 'coins') return <SeasonCurrencyGlyph icon={season.currency.icon} size={11} />;
  if (filter === 'arrow_skin' || filter === 'particle_skin' || filter === 'profile_frame' || filter === 'title') {
    return <CategoryIcon category={filter} size={11} />;
  }
  if (filter === 'booster') return <BoosterTypeIcon type="xp_booster" size={11} />;
  return (
    <svg viewBox="0 0 24 24" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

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
  const appUser = useAppStore((state: { user?: { id?: string } | null }) => state.user);
  const seasonMeta = useSeasonMeta();
  const { points: walletPoints } = useWalletBalance(appUser?.id ?? null);
  const [busy, setBusy] = useState<string | null>(null);
  const [filter, setFilter] = useState<RewardFilter>('all');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);
  const [levelOpen, setLevelOpen] = useState<number | null>(null);
  const [rewardOpen, setRewardOpen] = useState<{ level: number; tier: ClaimTier } | null>(null);
  const [itemDetail, setItemDetail] = useState<ShopItem | null>(null);
  const [previewItem, setPreviewItem] = useState<ShopItem | null>(null);
  const [itemInteractionBusy, setItemInteractionBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [scrollInfo, setScrollInfo] = useState({ canPrev: false, canNext: false });

  const loadShop = useCallback(async (): Promise<ShopItem[]> => {
    try {
      const catalog = await fetchShopItems();
      const list = Array.isArray(catalog.items) ? catalog.items : [];
      setShopItems(list);
      return list;
    } catch {
      return [];
    }
  }, []);

  useEffect(() => {
    void loadShop();
  }, [loadShop]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const season = data?.season;
  const viewer = data?.viewer;
  const passStartMs = season?.passStartMs ?? season?.startMs ?? now;
  const passEndMs = season?.passEndMs ?? season?.endMs ?? now;
  const rewards = useMemo(() => (season ? applyPassRewardOverrides(buildPassRewards(season as unknown as SeasonConfig), data?.passRewardOverrides) : []), [season, data?.passRewardOverrides]);
  const currentLevel = Math.min(100, Math.max(0, viewer?.progress.level ?? 0));
  const claimSet = useMemo(
    () => new Set((viewer?.passClaims ?? []).map((claim) => `${claim.tier}:${claim.level}`)),
    [viewer?.passClaims],
  );
  const isPremium = Boolean(viewer?.premium);
  const shopBySlug = useMemo(() => new Map(shopItems.map((item) => [item.slug, item])), [shopItems]);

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
    const onWheel = (event: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const before = el.scrollLeft;
      el.scrollLeft = before + event.deltaY;
      if (el.scrollLeft !== before) event.preventDefault();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('scroll', updateScroll);
      el.removeEventListener('wheel', onWheel);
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
    else if (typeof window !== 'undefined') navigateInternal('/premium');
  };

  const pendingFor = useCallback((tier: ClaimTier) => rewards.filter((row) => {
    if (row.level > currentLevel) return false;
    const reward = tier === 'free' ? row.free : row.premium;
    return Boolean(reward) && !claimSet.has(`${tier}:${row.level}`);
  }).length, [rewards, currentLevel, claimSet]);

  const pendingFree = pendingFor('free');
  const pendingPremium = pendingFor('premium');

  const itemForSlug = useCallback((slug: string): ShopItem | null => {
    const fromShop = shopBySlug.get(slug);
    if (fromShop) return fromShop;
    return season ? fallbackSeasonItem(slug, season, lang) : null;
  }, [shopBySlug, season, lang]);

  if (loading && !season) {
    return <p className="py-20 text-center text-[10px] font-black uppercase tracking-widest text-white/40">{t('loading')}</p>;
  }
  if (!season) {
    return <p className="py-20 text-center text-[10px] font-black uppercase tracking-widest text-white/40">{t('codeNotAvailable')}</p>;
  }

  const rewardState = (reward: PassReward | null, tier: ClaimTier, level: number) => {
    const claimed = claimSet.has(`${tier}:${level}`);
    const unlocked = Boolean(viewer) && currentLevel >= level;
    const premiumLocked = tier === 'premium' && !isPremium;
    const lockedByLevel = !viewer || !unlocked;
    return {
      claimed,
      premiumLocked,
      lockedByLevel,
      available: Boolean(reward) && !claimed && !premiumLocked && !lockedByLevel,
    };
  };

  const visibleRows = rewards.filter((row) => {
    if (filter === 'all') return true;
    if (filter === 'free') return Boolean(row.free);
    if (filter === 'premium') return Boolean(row.premium);
    if (filter === 'available') {
      const freeClaimed = claimSet.has(`free:${row.level}`);
      const premiumClaimed = claimSet.has(`premium:${row.level}`);
      return row.level <= currentLevel && Boolean(
        (row.free && !freeClaimed) || (isPremium && row.premium && !premiumClaimed),
      );
    }
    if (filter === 'unavailable') {
      const lockedByLevel = !viewer || row.level > currentLevel;
      return lockedByLevel || (Boolean(row.premium) && !isPremium);
    }
    return Boolean(
      rewardMatchesFilter(row.free, filter, season, shopBySlug, lang)
      || rewardMatchesFilter(row.premium, filter, season, shopBySlug, lang),
    );
  });

  const showFree = filter !== 'premium';
  const showPremium = filter !== 'free';

  const claimRewardFromPayload = (label: string, reward: Record<string, unknown>, duplicate = false): ClaimRewardClaim => ({
    label,
    beatz: Math.max(0, Number(reward.beatz ?? 0)),
    xp: Math.max(0, Number(reward.xp ?? 0)),
    coins: Math.max(0, Number(reward.coins ?? 0)),
    duplicate,
  });

  const claimTiers = async (tiers: ClaimTier[]) => {
    if (!viewer) {
      toast(t('signInPrompt'), 'error');
      return;
    }
    const requested = tiers.filter((tier) => {
      if (tier === 'premium' && !isPremium) return false;
      return tier === 'free' ? pendingFree > 0 : pendingPremium > 0;
    });
    if (requested.length === 0) {
      if (tiers.includes('premium') && !isPremium) setInviteOpen(true);
      else toast(t('claimAllNothing'), 'info');
      return;
    }
    const busyKey = tiers.length === 1 ? tiers[0] : 'all';
    setBusy(busyKey);
    try {
      let totalClaimed = 0;
      let latestContext: Awaited<ReturnType<typeof claimAllSeasonPassRewards>>['context'] | undefined;
      const granted: Array<Record<string, unknown>> = [];
      const claims: ClaimRewardClaim[] = [];
      for (const tier of requested) {
        const response = await claimAllSeasonPassRewards({ season_key: season.seasonKey, tier });
        totalClaimed += response.claimed;
        if (response.context) latestContext = response.context;
        if (Array.isArray(response.granted_items)) granted.push(...response.granted_items);
        if (Array.isArray(response.claimed_rewards)) {
          for (const entry of response.claimed_rewards) {
            const reward = (entry.reward ?? {}) as Record<string, unknown>;
            const label = String(entry.label ?? `${tier === 'free' ? t('free') : t('premium')} · ${t('level')} ${entry.level ?? ''}`);
            claims.push(claimRewardFromPayload(label, reward, Boolean(entry.duplicate_item)));
          }
        }
      }
      if (latestContext) setData(latestContext);
      else await refresh();
      requestEconomyRefresh();
      await loadShop();
      if (totalClaimed > 0) {
        const items = granted.map(toGrantedItemPayload).filter((item): item is NonNullable<typeof item> => Boolean(item));
        const toastText = lang.startsWith('es')
          ? (totalClaimed === 1 ? 'Reclamada 1 recompensa del pase.' : `Reclamadas ${totalClaimed} recompensas del pase.`)
          : (totalClaimed === 1 ? 'Claimed 1 pass reward.' : `Claimed ${totalClaimed} pass rewards.`);
        announceClaimRewards({
          mode: 'all',
          source: 'pass',
          title: lang.startsWith('es') ? 'Recompensas del pase reclamadas' : 'Season pass rewards claimed',
          subtitle: localized(season.passTitle, lang),
          toast: toastText,
          claims: claims.length > 0 ? claims : [{ label: toastText }],
          items,
          totals: claims.reduce((acc, claim) => ({
            beatz: acc.beatz + Number(claim.beatz ?? 0),
            xp: acc.xp + Number(claim.xp ?? 0),
            coins: acc.coins + Number(claim.coins ?? 0),
          }), { beatz: 0, xp: 0, coins: 0 }),
          coins: { name: localized(season.currency.name, lang), color: season.currency.color, icon: season.currency.icon },
        });
      } else {
        toast(t('claimAllNothing'), 'info');
      }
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

  const claimSingle = async (level: number, tier: ClaimTier) => {
    if (!viewer) {
      toast(t('signInPrompt'), 'error');
      return;
    }
    if (tier === 'premium' && !isPremium) {
      setInviteOpen(true);
      return;
    }
    setBusy(`single:${tier}:${level}`);
    try {
      const response = await claimSeasonPassReward({ season_key: season.seasonKey, tier, level });
      if (response.context) setData(response.context);
      else await refresh();
      const result = (response.result ?? {}) as Record<string, unknown>;
      const summaryRaw = (response.reward_summary ?? {}) as Record<string, unknown>;
      const rewardPayload = (summaryRaw.reward ?? {}) as Record<string, unknown>;
      const granted = Array.isArray(response.granted_items) ? response.granted_items : [];
      const items = granted.map(toGrantedItemPayload).filter((item): item is NonNullable<typeof item> => Boolean(item));
      const duplicate = Boolean(summaryRaw.duplicate_item ?? result.duplicate_item);
      const row = rewards.find((entry) => entry.level === level);
      const reward = tier === 'free' ? row?.free : row?.premium;
      const entries = resolveRewardEntries(reward, season, shopBySlug, lang);
      const summaryLabel = entries
        .filter((entry) => entry.kind !== 'item')
        .map((entry) => `+${Number(entry.amount ?? 0).toLocaleString('es-VE')} ${entry.label}`)
        .join(' · ');
      const label = String(summaryRaw.label ?? `${tier === 'free' ? t('free') : t('premium')} · ${t('level')} ${level}`);
      const claim = claimRewardFromPayload(label, rewardPayload, duplicate);
      const toastText = duplicate
        ? t('rewardDuplicateToast', { currency: localized(season.currency.name, lang) })
        : (lang.startsWith('es') ? `Recompensa reclamada · ${label}${summaryLabel ? ` (${summaryLabel})` : ''}` : `Reward claimed · ${label}${summaryLabel ? ` (${summaryLabel})` : ''}`);
      announceClaimRewards({
        mode: 'single',
        source: 'pass',
        title: lang.startsWith('es') ? 'Recompensa del pase reclamada' : 'Season pass reward claimed',
        subtitle: `${localized(season.passTitle, lang)} · ${label}`,
        toast: toastText,
        claims: [{ ...claim, detail: duplicate ? `Artículo duplicado convertido en ${localized(season.currency.name, lang)}.` : undefined }],
        items: duplicate ? [] : items,
        totals: { beatz: claim.beatz, xp: claim.xp, coins: claim.coins },
        coins: { name: localized(season.currency.name, lang), color: season.currency.color, icon: season.currency.icon },
      });
      requestEconomyRefresh();
      await loadShop();
    } catch (cause) {
      const code = (cause as Error & { code?: string })?.code ?? (cause instanceof Error ? cause.message : 'claim_failed');
      if (code === 'premium_required') setInviteOpen(true);
      else if (code === 'already_claimed') toast(t('claimed'), 'info');
      else if (code === 'pass_level_locked') toast(t('locked'), 'error');
      else if (code === 'season_expired') toast(t('promoExpired'), 'error');
      else toast(t('codeNotAvailable'), 'error');
      await refresh();
    } finally {
      setBusy(null);
    }
  };

  const handleEquip = async (item: ShopItem) => {
    if (!UUID_RE.test(item.id)) {
      toast(t('openTwangies'), 'info');
      return;
    }
    setBusy(`equip:${item.id}`);
    try {
      await equipItem(item.id);
      toast(`${item.name} ✓`, 'success');
      const list = await loadShop();
      const next = list.find((row) => row.slug === item.slug);
      if (next) setItemDetail(next);
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      toast(
        code === 'not_owned' ? 'No posees ese objeto.'
          : code === 'not_equippable' ? 'Ese objeto no se puede equipar.'
            : 'No se pudo equipar.',
        'error',
      );
    } finally {
      setBusy(null);
    }
  };

  const handleToggleInteraction = async (item: ShopItem, kind: 'favorite' | 'save' | 'wish') => {
    if (!UUID_RE.test(item.id) || itemInteractionBusy) return;
    setItemInteractionBusy(true);
    try {
      const result = await toggleShopInteraction(item.id, kind);
      const patch: Partial<ShopItem> = {
        favorite_count: result.counts.favorite_count,
        save_count: result.counts.save_count,
        wish_count: result.counts.wish_count,
        ...(kind === 'favorite' ? { is_favorite: result.enabled } : {}),
        ...(kind === 'save' ? { is_saved: result.enabled } : {}),
        ...(kind === 'wish' ? { is_wished: result.enabled } : {}),
      };
      setItemDetail((current) => (current && current.id === item.id ? { ...current, ...patch } : current));
      await loadShop();
    } catch {
      toast('No se pudo guardar la interacción.', 'error');
    } finally {
      setItemInteractionBusy(false);
    }
  };

  const handlePreviewClaim = async (item: ShopItem, tickets: number) => {
    setBusy(`trial:${item.id}`);
    try {
      const result = await claimShopTrial(item.id, Math.max(1, tickets));
      toast(`Prueba de ${item.name} activa: +${Number(result.hours_added ?? 0)} h.`, 'success');
      requestEconomyRefresh();
      const list = await loadShop();
      const next = list.find((row) => row.slug === item.slug);
      if (next) setPreviewItem(next);
    } catch (cause) {
      const code = (cause as Error & { code?: string }).code ?? '';
      toast(
        code === 'no_trial_tickets' ? 'No tienes tickets de prueba disponibles para este artículo.'
          : code === 'already_owned' ? 'Ya posees este artículo.'
            : 'No se pudo iniciar la prueba.',
        'error',
      );
    } finally {
      setBusy(null);
    }
  };

  const renderRewardStatus = (reward: PassReward | null, tier: ClaimTier, level: number) => {
    if (!reward) return null;
    const state = rewardState(reward, tier, level);
    if (state.claimed) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/35 bg-emerald-400/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-emerald-200">
          <Icon name="check" size={9} /> {t('claimed')}
        </span>
      );
    }
    if (state.premiumLocked) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-amber-100">
          <Icon name="lock" size={9} /> {t('premiumOnly')}
        </span>
      );
    }
    if (state.lockedByLevel) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/30 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-white/45">
          <Icon name="lock" size={9} /> {t('locked')}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/35 bg-cyan-400/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-cyan-100">
        <span className="text-[8px] leading-none">✦</span> {t('available')}
      </span>
    );
  };

  const renderCompactRewardCard = (reward: PassReward | null, tier: ClaimTier, level: number) => {
    const state = reward ? rewardState(reward, tier, level) : null;
    if (!reward) {
      return (
        <div className="flex min-h-[64px] flex-1 items-center justify-center rounded-xl border border-dashed border-white/5 text-[8px] font-black uppercase tracking-widest text-white/15">
          —
        </div>
      );
    }
    const isPremiumTier = tier === 'premium';
    const dimmed = state?.claimed ? '' : state?.lockedByLevel ? 'opacity-45' : state?.premiumLocked ? 'opacity-70' : '';
    const cardStyle: React.CSSProperties = isPremiumTier
      ? {
          borderColor: state?.claimed ? 'rgba(52,211,153,0.55)' : state?.premiumLocked ? 'rgba(251,191,36,0.42)' : 'rgba(251,191,36,0.68)',
          backgroundImage: PREMIUM_GRADIENT,
          color: '#ffffff',
          boxShadow: state?.claimed ? '0 0 22px -14px rgba(52,211,153,0.8)' : '0 0 24px -12px rgba(251,191,36,0.55)',
        }
      : {
          borderColor: state?.claimed ? 'rgba(52,211,153,0.45)' : state?.available ? 'rgba(34,211,238,0.42)' : 'rgba(255,255,255,0.08)',
          backgroundColor: 'rgba(0,0,0,0.4)',
        };
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => setRewardOpen({ level, tier })}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setRewardOpen({ level, tier });
          }
        }}
        title={`${localized(reward.label, lang)} · ${t('rewardDetails')}`}
        className={`group relative flex w-full flex-1 cursor-pointer flex-col gap-1.5 overflow-hidden rounded-xl border p-2.5 text-left transition hover:brightness-110 ${dimmed} ${state?.claimed ? 'ring-1 ring-emerald-400/25' : ''}`}
        style={cardStyle}
      >
        {isPremiumTier && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-4 -top-4 h-16 w-16 rounded-full opacity-40 blur-xl"
            style={{ background: state?.premiumLocked ? 'rgba(251,191,36,0.65)' : 'rgba(217,70,239,0.65)' }}
          />
        )}
        <span className="relative flex min-h-4 items-center justify-end">{renderRewardStatus(reward, tier, level)}</span>
        <span className="relative block">
          <RewardBreakdown reward={reward} season={season} shopBySlug={shopBySlug} lang={lang} compact />
        </span>
      </div>
    );
  };

  const formatDivided = (count: number) => (count === 1 ? `1 ${t('level')}` : `${count} ${t('levels')}`);
  const pendingTotal = pendingFree + (isPremium ? pendingPremium : 0);
  const claimAllDisabled = busy !== null || !viewer || pendingTotal === 0;
  const claimLabel = `${t('claimAll')}${pendingTotal > 0 ? ` (${pendingTotal})` : ''}`;
  const filters: Array<{ id: RewardFilter; label: string }> = [
    { id: 'all', label: `${t('roadmap')} (100)` },
    { id: 'available', label: t('available') },
    { id: 'unavailable', label: t('unavailable') },
    { id: 'free', label: t('freeTrack') },
    { id: 'premium', label: t('premiumTrack') },
    { id: 'beatz', label: t('beatzRewards') },
    { id: 'coins', label: t('coinsRewards') },
    { id: 'arrow_skin', label: t('arrowSkins') },
    { id: 'particle_skin', label: t('particleSkins') },
    { id: 'profile_frame', label: t('frames') },
    { id: 'title', label: t('titles') },
    { id: 'booster', label: t('boosters') },
  ];

  const levelRow = levelOpen !== null ? rewards.find((row) => row.level === levelOpen) ?? null : null;
  const rewardRow = rewardOpen ? rewards.find((row) => row.level === rewardOpen.level) ?? null : null;
  const rewardFocus = rewardOpen && rewardRow
    ? (rewardOpen.tier === 'free' ? rewardRow.free : rewardRow.premium)
    : null;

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
              {formatSeasonRange({ startMs: passStartMs, endMs: passEndMs }, lang)} · {t('localTime')}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/45">{t('seasonEndsIn')}</p>
            <p className="mt-1 font-header text-xl font-black tabular-nums italic text-white">{formatCountdown(passEndMs - now, lang)}</p>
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
              {t('seasonalXp')}: {viewer?.progress.xp ?? 0} · {viewer?.progress.currentXp ?? 0}/50 {t('xp')}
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
              {isPremium ? t('premiumActivated') : t('free')}
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-white/45">
              {t('free')}: {viewer.passClaims.filter((c) => c.tier === 'free').length}/50
            </span>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-white/45">
              {t('premium')}: {viewer.passClaims.filter((c) => c.tier === 'premium').length}/100
            </span>
            {!isPremium && (
              <button type="button" onClick={requestPremium} className="rounded-full border border-amber-300/35 bg-amber-300/10 px-2.5 py-1 text-amber-200 transition hover:bg-amber-300/20">
                {t('activatePremium')} →
              </button>
            )}
          </div>
        )}
      </section>

      {/* Reclamar todo + botones de ruta */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/40 p-3">
        <div className="min-w-[200px] flex-1">
          <p className="text-[9px] font-black uppercase tracking-[0.25em]" style={{ color: season.colors.primary }}>{t('claimAll')}</p>
          <div className="mt-1.5 flex flex-wrap gap-2 text-[8px] font-black uppercase tracking-widest">
            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-2.5 py-1 text-cyan-200">
              {t('free')}: {pendingFree} {t('rewardAvailableShort').toLowerCase()}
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
              {t('premium')}: {isPremium ? `${pendingPremium} ${t('rewardAvailableShort').toLowerCase()}` : t('premiumExclusiveShort')}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => void claimTiers(['free'])}
            disabled={busy !== null || !viewer || pendingFree === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-300/45 bg-cyan-400/15 px-3.5 py-3 text-[8px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/25 disabled:cursor-default disabled:opacity-40"
          >
            <Icon name="star" size={12} />
            {busy === 'free' ? '…' : `${t('claimFreeOnly')}${pendingFree > 0 ? ` (${pendingFree})` : ''}`}
          </button>
          <button
            type="button"
            onClick={() => {
              if (!isPremium) setInviteOpen(true);
              else void claimTiers(['premium']);
            }}
            disabled={busy !== null || !viewer || (isPremium && pendingPremium === 0)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300/50 bg-amber-400/15 px-3.5 py-3 text-[8px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-400/25 disabled:cursor-default disabled:opacity-40"
          >
            {!isPremium ? <Icon name="lock" size={12} /> : <Icon name="sparkles" size={12} />}
            {busy === 'premium' ? '…' : `${t('claimPremiumOnly')}${isPremium && pendingPremium > 0 ? ` (${pendingPremium})` : ''}`}
          </button>
          <button
            type="button"
            onClick={() => void claimTiers(isPremium ? ['free', 'premium'] : ['free'])}
            disabled={claimAllDisabled}
            className="inline-flex min-w-[180px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-300 via-yellow-300 to-fuchsia-400 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-black shadow-[0_0_30px_-12px_rgba(251,191,36,0.9)] transition hover:brightness-110 disabled:cursor-default disabled:opacity-40"
          >
            {!viewer || pendingTotal === 0 ? <Icon name="lock" size={13} /> : <Icon name="check" size={13} />}
            {busy === 'all' ? '…' : claimLabel}
          </button>
        </div>
      </section>

      {/* Filtros + navegación horizontal */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {filters.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                filter === id ? 'text-black' : 'border border-white/10 bg-white/5 text-white/45 hover:text-white'
              }`}
              style={filter === id ? { backgroundColor: season.colors.primary } : undefined}
            >
              <span className="inline-flex shrink-0 items-center"><FilterGlyph filter={id} season={season} /></span>
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => scrollToLevel(currentLevel > 0 ? currentLevel : 1)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <Icon name="target" size={12} /> {t('goToCurrentLevel')}
          </button>
        </div>
      </div>

      {/* Pista horizontal de recompensas con leyenda lateral Free/Premium */}
      <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-black/35">
        <div className="flex items-stretch">
          <aside className="flex w-[92px] shrink-0 flex-col border-r border-white/10 bg-black/80 p-2 sm:w-[108px]">
            <div className="flex flex-1 flex-col gap-2">
              <div className="flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl border border-cyan-300/30 bg-cyan-400/[0.07] px-1.5 py-3 text-center">
                <span className="grid h-7 w-7 place-items-center rounded-lg border border-cyan-300/40 bg-cyan-400/15 text-cyan-200">
                  <Icon name="star" size={14} />
                </span>
                <span className="font-header text-[11px] font-black uppercase tracking-widest text-cyan-200">FREE</span>
                <span className="text-[6px] font-bold uppercase tracking-wider text-cyan-100/45">{t('freeEveryTwo')}</span>
              </div>
              <div className="flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl border border-amber-300/35 bg-amber-400/[0.08] px-1.5 py-3 text-center">
                <span className="grid h-7 w-7 place-items-center rounded-lg border border-amber-300/40 bg-amber-400/15 text-amber-200">
                  <Icon name="sparkles" size={14} />
                </span>
                <span className="font-header text-[11px] font-black uppercase tracking-widest text-amber-200">PREMIUM</span>
                <span className="text-[6px] font-bold uppercase tracking-wider text-amber-100/45">{t('premiumEveryLevel')}</span>
              </div>
            </div>
            <div className="mt-2">
              {isPremium ? (
                <div className="flex flex-col items-center gap-1 rounded-xl border border-emerald-300/40 bg-emerald-400/10 px-2 py-2 text-center text-[7px] font-black uppercase tracking-widest text-emerald-200">
                  <Icon name="check" size={13} />
                  {t('premiumActivated')}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={requestPremium}
                  className="flex w-full flex-col items-center gap-1 rounded-xl border border-amber-300/40 bg-amber-300/10 px-2 py-2 text-center text-[7px] font-black uppercase tracking-widest text-amber-200 transition hover:bg-amber-300/20"
                >
                  <Icon name="lock" size={13} />
                  {t('activatePremium')}
                </button>
              )}
            </div>
          </aside>
          <div className="relative min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-2 text-[8px] font-black uppercase tracking-widest text-white/35">
              <span>{t('rewards')} · {formatDivided(visibleRows.length)}</span>
              <span>{viewer ? `${t('currentShort')}: LV ${currentLevel}` : t('signInPrompt')}</span>
            </div>
            <button
              type="button"
              onClick={() => scrollByPage(-1)}
              disabled={!scrollInfo.canPrev}
              aria-label={t('navigatePrev')}
              title={t('navigatePrev')}
              className="absolute left-1 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-black/80 text-white shadow-lg backdrop-blur transition hover:bg-white/15 disabled:opacity-20"
            >
              <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
            </button>
            <button
              type="button"
              onClick={() => scrollByPage(1)}
              disabled={!scrollInfo.canNext}
              aria-label={t('navigateNext')}
              title={t('navigateNext')}
              className="absolute right-1 top-1/2 z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-black/80 text-white shadow-lg backdrop-blur transition hover:bg-white/15 disabled:opacity-20"
            >
              <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
            </button>
            <div
              ref={scrollRef}
              className="pass-horizontal-scroll flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-10 py-4"
              style={{ scrollbarWidth: 'thin', overscrollBehaviorX: 'contain' }}
            >
              {visibleRows.map((row) => {
                const reached = Boolean(viewer) && currentLevel >= row.level;
                const isCurrent = Boolean(viewer) && row.level === currentLevel;
                return (
                  <article
                    key={row.level}
                    data-pass-level={row.level}
                    className={`relative flex w-[236px] shrink-0 snap-center flex-col gap-2 rounded-2xl border p-2 transition ${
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
                    <button
                      type="button"
                      onClick={() => setLevelOpen(row.level)}
                      className="relative flex items-center justify-center rounded-xl px-1 py-1.5 text-center transition hover:bg-white/5"
                      title={t('levelDetails', { level: row.level })}
                    >
                      {!reached && viewer && (
                        <span className="absolute left-1 text-white/30"><Icon name="lock" size={10} /></span>
                      )}
                      <span
                        className="font-header text-[11px] font-black uppercase tracking-widest"
                        style={{ color: reached ? season.colors.primary : 'rgba(255,255,255,0.48)' }}
                      >
                        {t('levelLabel', { level: row.level })}
                      </span>
                      {isCurrent && (
                        <span className="absolute right-0 rounded-full px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-black" style={{ backgroundColor: season.colors.primary }}>
                          {t('currentShort')}
                        </span>
                      )}
                    </button>
                    {showFree ? renderCompactRewardCard(row.free, 'free', row.level) : null}
                    {showPremium ? renderCompactRewardCard(row.premium, 'premium', row.level) : null}
                  </article>
                );
              })}
              {visibleRows.length === 0 && (
                <p className="w-full py-12 text-center text-[10px] font-black uppercase tracking-widest text-white/35">{t('rewardNoItems')}</p>
              )}
            </div>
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

      {/* Modal de nivel: ambas recompensas grandes */}
      {levelOpen !== null && levelRow && (
        <PassModalShell onClose={() => setLevelOpen(null)} label={t('levelDetails', { level: levelRow.level })} maxWidth="max-w-4xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.3em]" style={{ color: season.colors.primary }}>{t('seasonPass')}</p>
              <h3 className="mt-1 font-header text-2xl font-black uppercase italic leading-none text-white">{t('levelRewardTitle', { level: levelRow.level })}</h3>
              <p className="mt-1.5 text-[10px] font-bold text-white/45">
                {currentLevel >= levelRow.level
                  ? `${t('currentShort')}: LV ${currentLevel}`
                  : t('rewardLockedLevelDesc', { level: levelRow.level })}
              </p>
            </div>
            <button type="button" onClick={() => setLevelOpen(null)} aria-label={t('closeModal')} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 hover:text-white">✕</button>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/30 p-3">
            <p className="text-[10px] font-bold text-white/55">
              {isPremium ? t('premiumActivated') : t('rewardPremiumRequiredDesc')}
            </p>
            {!isPremium && (
              <button type="button" onClick={requestPremium} className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/45 bg-amber-300/15 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-amber-100 hover:bg-amber-300/25">
                <Icon name="sparkles" size={12} /> {t('activatePremium')}
              </button>
            )}
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {(['free', 'premium'] as ClaimTier[]).map((tier) => {
              const reward = tier === 'free' ? levelRow.free : levelRow.premium;
              const state = reward ? rewardState(reward, tier, levelRow.level) : null;
              const isPremiumTier = tier === 'premium';
              const cardStyle: React.CSSProperties = isPremiumTier
                ? {
                    borderColor: state?.claimed ? 'rgba(52,211,153,0.55)' : state?.premiumLocked ? 'rgba(251,191,36,0.42)' : 'rgba(251,191,36,0.68)',
                    backgroundImage: PREMIUM_GRADIENT,
                    boxShadow: state?.claimed ? '0 0 22px -14px rgba(52,211,153,0.8)' : '0 0 24px -12px rgba(251,191,36,0.55)',
                  }
                : {
                    borderColor: state?.claimed ? 'rgba(52,211,153,0.45)' : state?.available ? 'rgba(34,211,238,0.42)' : 'rgba(255,255,255,0.08)',
                    backgroundColor: 'rgba(0,0,0,0.4)',
                  };
              return (
                <div
                  key={tier}
                  role={reward ? 'button' : undefined}
                  tabIndex={reward ? 0 : undefined}
                  onClick={() => {
                    if (!reward) return;
                    setRewardOpen({ level: levelRow.level, tier });
                  }}
                  onKeyDown={(event) => {
                    if (!reward) return;
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setRewardOpen({ level: levelRow.level, tier });
                    }
                  }}
                  className={`flex min-h-[220px] flex-col rounded-2xl border p-4 text-left transition ${!reward ? 'opacity-40' : 'cursor-pointer hover:brightness-110'}`}
                  style={cardStyle}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className={`inline-flex items-center gap-2 font-header text-sm font-black uppercase italic tracking-widest ${isPremiumTier ? 'text-amber-100' : 'text-cyan-100'}`}>
                      {isPremiumTier ? <Icon name="sparkles" size={14} /> : <Icon name="star" size={14} />}
                      {isPremiumTier ? t('premium') : t('free')}
                    </span>
                    {renderRewardStatus(reward, tier, levelRow.level)}
                  </span>
                  <span className="mt-3 flex flex-1 flex-col justify-center">
                    {reward ? (
                      <RewardBreakdown reward={reward} season={season} shopBySlug={shopBySlug} lang={lang} />
                    ) : (
                      <span className="text-center text-[10px] font-bold uppercase tracking-widest text-white/35">{t('codeNotAvailable')}</span>
                    )}
                  </span>
                  {reward && (
                    <span className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/70">
                      {t('rewardDetails')} →
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </PassModalShell>
      )}

      {/* Modal de recompensa exacta */}
      {rewardOpen && rewardRow && rewardFocus && (() => {
        const tier = rewardOpen.tier;
        const tierLabel = tier === 'free' ? t('free') : t('premium');
        const state = rewardState(rewardFocus, tier, rewardRow.level);
        const entries = resolveRewardEntries(rewardFocus, season, shopBySlug, lang);
        const itemEntries = entries.filter((entry) => entry.item);
        const mainItem = itemEntries[0]?.item ?? null;
        const isClaiming = busy === `single:${tier}:${rewardRow.level}`;
        return (
          <PassModalShell onClose={() => setRewardOpen(null)} label={t('rewardForLevel', { level: rewardRow.level, tier: tierLabel })} maxWidth="max-w-3xl">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[8px] font-black uppercase tracking-[0.3em]" style={{ color: season.colors.primary }}>
                  {t('rewardForLevel', { level: rewardRow.level, tier: tierLabel })}
                </p>
                <h3 className="mt-1 truncate font-header text-2xl font-black uppercase italic leading-none text-white">{localized(rewardFocus.label, lang)}</h3>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {renderRewardStatus(rewardFocus, tier, rewardRow.level)}
                  <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/45">
                    {tierLabel}
                  </span>
                </div>
              </div>
              <button type="button" onClick={() => setRewardOpen(null)} aria-label={t('closeModal')} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 hover:text-white">✕</button>
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-[1.45fr_1fr]">
              <div className="rounded-2xl border border-white/10 bg-black/35 p-3 sm:p-4">
                <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/35">{t('rewardsIncluded')}</p>
                <div className="mt-3">
                  <RewardBreakdown
                    reward={rewardFocus}
                    season={season}
                    shopBySlug={shopBySlug}
                    lang={lang}
                    onOpenItem={(item) => setItemDetail(item)}
                  />
                </div>
              </div>
              <aside className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
                {state.premiumLocked && !isPremium && (
                  <div className="rounded-xl border border-amber-300/35 bg-amber-400/10 p-3">
                    <p className="text-[9px] font-black uppercase tracking-widest text-amber-200">{t('premiumOnly')}</p>
                    <p className="mt-1 text-[10px] leading-relaxed text-amber-100/75">{t('rewardPremiumRequiredDesc')}</p>
                    <button type="button" onClick={requestPremium} className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-300 to-fuchsia-400 px-3 py-2.5 text-[8px] font-black uppercase tracking-widest text-black transition hover:brightness-110">
                      <Icon name="sparkles" size={12} /> {t('activatePremium')}
                    </button>
                  </div>
                )}
                {state.lockedByLevel && (
                  <div className="rounded-xl border border-white/10 bg-black/30 p-3 text-[10px] font-bold text-white/50">
                    <Icon name="lock" size={12} className="mb-1 text-white/45" />
                    {t('rewardLockedLevelDesc', { level: rewardRow.level })}
                  </div>
                )}
                {state.claimed && (
                  <div className="rounded-xl border border-emerald-300/35 bg-emerald-400/10 p-3 text-[10px] font-bold text-emerald-200">
                    <Icon name="check" size={13} className="mb-1" />
                    {t('rewardClaimedDesc')}
                  </div>
                )}
                {state.available && viewer && (
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void claimSingle(rewardRow.level, tier)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-300 via-yellow-300 to-fuchsia-400 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-black shadow-[0_0_26px_-12px_rgba(251,191,36,0.9)] transition hover:brightness-110 disabled:opacity-45"
                  >
                    {isClaiming ? '…' : <Icon name="check" size={13} />}
                    {isClaiming ? '…' : t('claimThisReward')}
                  </button>
                )}
                {!viewer && (
                  <p className="rounded-xl border border-amber-300/25 bg-amber-300/10 p-3 text-[10px] font-bold text-amber-100">{t('signInPrompt')}</p>
                )}
                {mainItem && (
                  <div className="space-y-2 rounded-xl border border-white/10 bg-black/25 p-3">
                    <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/35">{t('viewItemDetails')}</p>
                    <p className="text-xs font-black text-white">{mainItem.name}</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setItemDetail(mainItem)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20"
                      >
                        <Icon name="eye" size={12} /> {t('rewardDetails')}
                      </button>
                      <Link
                        href={`/shop?item=${encodeURIComponent(mainItem.slug)}`}
                        onClick={() => setRewardOpen(null)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20"
                      >
                        <TwangiesIcon size={12} /> {t('openTwangies')}
                      </Link>
                    </div>
                    {isPreviewable(mainItem.category) && (
                      <button
                        type="button"
                        onClick={() => setPreviewItem(mainItem)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/70 transition hover:border-cyan-300/40 hover:text-cyan-100"
                      >
                        <Icon name="play" size={11} /> {t('rewardTryPreview')}
                      </button>
                    )}
                  </div>
                )}
                {!mainItem && (
                  <Link
                    href="/shop"
                    onClick={() => setRewardOpen(null)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-3 py-2.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20"
                  >
                    <TwangiesIcon size={12} /> {t('openTwangies')}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setRewardOpen(null)}
                  className="w-full rounded-xl border border-white/15 px-4 py-2 text-[8px] font-black uppercase tracking-widest text-white/55 transition hover:text-white"
                >
                  {t('closeModal')}
                </button>
              </aside>
            </div>
          </PassModalShell>
        );
      })()}

      {/* Detalle de artículo (mismo modal de la tienda) */}
      {itemDetail && (() => {
        const live = itemForSlug(itemDetail.slug) ?? itemDetail;
        return (
          <ItemDetailModal
            item={live}
            balances={{ points: walletPoints ?? null, coins: Number(viewer?.wallet?.balance ?? 0) }}
            coinName={localized(season.currency.name, lang)}
            season={seasonMeta}
            autoCartPay
            busy={busy !== null}
            interactionBusy={itemInteractionBusy}
            onClose={() => setItemDetail(null)}
            onBuy={(item) => {
              setItemDetail(null);
              navigateInternal(`/shop?item=${encodeURIComponent(item.slug)}`);
            }}
            onAddToCart={(item) => {
              setItemDetail(null);
              navigateInternal(`/shop?item=${encodeURIComponent(item.slug)}`);
            }}
            onEquip={(item) => void handleEquip(item)}
            onTrial={(item) => setPreviewItem(itemForSlug(item.slug) ?? item)}
            onToggleInteraction={(item, kind) => void handleToggleInteraction(item, kind)}
          />
        );
      })()}

      {/* Vista previa / prueba limitada */}
      {previewItem && (
        <TrialPreviewModal
          item={itemForSlug(previewItem.slug) ?? previewItem}
          season={seasonMeta}
          tickets={Number((itemForSlug(previewItem.slug) ?? previewItem).trial_tickets ?? 0)}
          hours={Number((itemForSlug(previewItem.slug) ?? previewItem).trial_hours ?? 12)}
          trialExpiresAt={(itemForSlug(previewItem.slug) ?? previewItem).is_trial
            ? (itemForSlug(previewItem.slug) ?? previewItem).trial_expires_at ?? null
            : null}
          busy={busy?.startsWith('trial:') ?? false}
          interactionBusy={itemInteractionBusy}
          onClaim={(tickets) => void handlePreviewClaim(itemForSlug(previewItem.slug) ?? previewItem, tickets)}
          onToggleInteraction={(item, kind) => void handleToggleInteraction(item, kind)}
          onOpenInfo={() => {
            setItemDetail(itemForSlug(previewItem.slug) ?? previewItem);
            setPreviewItem(null);
          }}
          onClose={() => setPreviewItem(null)}
        />
      )}

      {/* Invitación a comprar Premium */}
      {inviteOpen && (
        <div
          className="fixed inset-0 z-[420] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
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