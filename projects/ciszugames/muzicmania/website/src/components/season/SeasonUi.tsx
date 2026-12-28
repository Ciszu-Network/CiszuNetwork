'use client';

import React, { useCallback, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@ciszu/ui';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { redeemSeasonPromo } from '@/lib/seasonClient';
import { requestEconomyRefresh } from '@/lib/economy/useEconomy';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';

export const CURRENCY_GLYPHS: Record<string, string> = {
  bell: '🔔',
  heart: '❤️',
  flower: '🌸',
  egg: '🥚',
  shell: '🐚',
  star: '⭐',
  ticket: '🎟️',
  pencil: '✏️',
  pumpkin: '🎃',
  leaf: '🍂',
  chocolate: '🍫',
};

export function currencyGlyph(icon: string | undefined | null): string {
  return CURRENCY_GLYPHS[String(icon ?? '')] ?? '🪙';
}

export function SeasonCurrencyGlyph({ icon, size = 14 }: { icon?: string | null; size?: number }) {
  const key = String(icon ?? '');
  const common = {
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    'aria-hidden': true,
    className: 'inline-block shrink-0',
  } as const;
  if (key === 'chocolate') {
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
        <rect x="4" y="4" width="16" height="16" rx="2.5" />
        <path d="M4 9.5h16M4 14.5h16M9.5 4v16M14.5 4v16" opacity=".75" />
        <path d="M2.5 6.5c.8-.5 1.7-.5 2.5 0M2.5 12c.8-.5 1.7-.5 2.5 0M2.5 17.5c.8-.5 1.7-.5 2.5 0" opacity=".55" />
      </svg>
    );
  }
  if (key === 'bell') {
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M6.5 17.5h11c-1.2-1.4-1.7-3-1.7-5.4 0-2.5-1.4-4.6-3.8-4.6s-3.8 2.1-3.8 4.6c0 2.4-.5 4-1.7 5.4Z" />
        <path d="M12 4.5v1.8M10 20h4" />
      </svg>
    );
  }
  if (key === 'heart') {
    return (
      <svg {...common} fill="currentColor" stroke="none">
        <path d="M12 20.5s-7.4-4.6-7.4-10A4.4 4.4 0 0 1 12 7.7a4.4 4.4 0 0 1 7.4 2.8c0 5.4-7.4 10-7.4 10Z" />
      </svg>
    );
  }
  if (key === 'flower') {
    return (
      <svg {...common} fill="currentColor" stroke="none">
        <circle cx="12" cy="6.5" r="3" /><circle cx="12" cy="17.5" r="3" />
        <circle cx="6.5" cy="10" r="3" /><circle cx="17.5" cy="10" r="3" />
        <circle cx="7.2" cy="16.2" r="3" /><circle cx="16.8" cy="16.2" r="3" />
        <circle cx="12" cy="12" r="2.6" fill="#fff" fillOpacity=".45" />
      </svg>
    );
  }
  if (key === 'star') {
    return (
      <svg {...common} fill="currentColor" stroke="none">
        <path d="m12 2.8 2.8 5.7 6.2 1-4.5 4.4 1.1 6.2L12 17.1l-5.6 3 1.1-6.2L3 9.5l6.2-1L12 2.8Z" />
      </svg>
    );
  }
  if (key === 'egg') {
    return (
      <svg {...common} fill="currentColor" stroke="none">
        <path d="M12 3.5c3.6 0 6.4 5 6.4 9.2 0 4-2.8 7.3-6.4 7.3s-6.4-3.3-6.4-7.3C5.6 8.5 8.4 3.5 12 3.5Z" />
      </svg>
    );
  }
  if (key === 'shell') {
    return (
      <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 18.5a8 8 0 1 1 16 0H4Z" />
        <path d="M12 10.5v8M8 12.5l2.5 6M16 12.5l-2.5 6M4 18.5h16" />
      </svg>
    );
  }
  if (key === 'ticket') {
    return (
      <svg {...common} fill="currentColor" stroke="none">
        <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5V7Zm11 1v8" opacity=".95" />
      </svg>
    );
  }
  if (key === 'pencil') {
    return (
      <svg {...common} fill="currentColor" stroke="none">
        <path d="m4.5 19.5.8-4.2L16.4 4.2a1.7 1.7 0 0 1 2.4 0l1 1a1.7 1.7 0 0 1 0 2.4L8.7 18.7l-4.2.8Z" />
      </svg>
    );
  }
  if (key === 'pumpkin') {
    return (
      <svg {...common} fill="currentColor" stroke="none">
        <ellipse cx="12" cy="13" rx="8" ry="6.4" />
        <path d="M12 6.6V4" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" />
      </svg>
    );
  }
  if (key === 'leaf') {
    return (
      <svg {...common} fill="currentColor" stroke="none">
        <path d="M4.5 19.5c.5-8 5.5-13.5 15-14.5-.5 9.5-5.5 14.5-14 15.5l-1-1Z" />
      </svg>
    );
  }
  return (
    <svg {...common} fill="none" stroke="currentColor" strokeWidth={1.8}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8v8M8 12h8" strokeLinecap="round" />
    </svg>
  );
}

export function SeasonNewBadge({ className = '' }: { className?: string }) {
  const { t } = useSeasonT();
  return <span className={`season-new-badge ${className}`}>{t('new')}</span>;
}

/** Contador de moneda de temporada junto a Beatz (Navbar / tienda / hub). */
// Último saldo de temporada mostrado (sobrevive al desmontaje del header en /play).
let lastSeasonShown: { key: string; balance: number } | null = null;

export function SeasonCurrencyCounter({ compact = false, className = '', onOpenPass }: { compact?: boolean; className?: string; onOpenPass?: () => void }) {
  const { data } = useSeason();
  const season = data?.season;
  const viewer = data?.viewer;
  const balance = Number(viewer?.wallet?.balance ?? 0);
  const seasonKey = season?.seasonKey ?? '';
  const cached = lastSeasonShown && lastSeasonShown.key === seasonKey ? lastSeasonShown.balance : null;
  const [display, setDisplay] = React.useState(cached ?? balance);
  const [gain, setGain] = React.useState<{ id: number; amount: number } | null>(null);
  const previous = React.useRef(cached ?? balance);
  const initialized = React.useRef(cached !== null);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    if (!season || !viewer) return;
    const to = balance;
    if (!initialized.current) {
      initialized.current = true;
      previous.current = to;
      lastSeasonShown = { key: seasonKey, balance: to };
      setDisplay(to);
      return;
    }
    const from = previous.current;
    previous.current = to;
    lastSeasonShown = { key: seasonKey, balance: to };
    if (to <= from) {
      setDisplay(to);
      if (to < from) setGain(null);
      return;
    }
    const diff = to - from;
    const started = performance.now();
    const duration = Math.min(1100, 280 + diff * 12);
    let current = from;
    setGain({ id: Date.now(), amount: diff });
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / duration);
      const target = from + Math.round(diff * progress);
      current = Math.min(to, Math.max(current, target));
      setDisplay(current);
      if (current < to) frame = requestAnimationFrame(tick);
      else setDisplay(to);
    };
    frame = requestAnimationFrame(tick);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setGain(null), 1500);
    return () => cancelAnimationFrame(frame);
  }, [balance, season, viewer]);

  React.useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  if (!season || !viewer) return null;
  const content = (
    <>
      <span className={`inline-flex shrink-0 items-center justify-center transition-transform duration-300 ${gain ? 'scale-125 drop-shadow-[0_0_10px_currentColor]' : 'scale-100'}`}>
        <SeasonCurrencyGlyph icon={season.currency.icon} size={compact ? 13 : 15} />
      </span>
      <span className="tabular-nums">{display.toLocaleString()}</span>
      {!compact && (
        <span className="hidden xl:inline opacity-70">
          {season.currency.short.en}
        </span>
      )}
      {gain && (
        <span
          key={gain.id}
          className="pointer-events-none absolute -top-6 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap text-[11px] font-black text-emerald-200 drop-shadow-[0_0_8px_rgba(16,185,129,0.9)]"
          style={{ animation: 'seasonCounterPop 1.4s ease-out forwards' }}
        >
          +{gain.amount.toLocaleString()}
        </span>
      )}
      <style>{`
        @keyframes seasonCounterPop {
          0% { opacity: 0; transform: translate(-50%, 8px) scale(0.7); }
          18% { opacity: 1; transform: translate(-50%, -2px) scale(1.15); }
          60% { opacity: 1; transform: translate(-50%, -10px) scale(1); }
          100% { opacity: 0; transform: translate(-50%, -24px) scale(0.9); }
        }
      `}</style>
    </>
  );
  const classes = `group relative inline-flex items-center gap-1.5 rounded-full border ${compact ? 'px-2 py-1' : 'px-2.5 py-1.5'} text-[9px] font-black uppercase tracking-wider transition hover:brightness-125 ${className}`;
  const style = {
    borderColor: `${season.currency.color}66`,
    backgroundColor: `${season.currency.color}1a`,
    color: season.currency.color,
  };
  const title = `${season.currency.name.en} · ${season.currency.name.es}`;
  if (onOpenPass) {
    return (
      <button type="button" onClick={onOpenPass} className={classes} style={style} title={title}>
        {content}
      </button>
    );
  }
  return (
    <Link href="/season-pass" prefetch={false} className={classes} style={style} title={title}>
      {content}
    </Link>
  );
}

export function PromoCodeCard({ compact = false }: { compact?: boolean }) {
  const { data, refresh } = useSeason();
  const { t } = useSeasonT();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [redeemedLocal, setRedeemedLocal] = useState(false);
  const season = data?.season;
  const viewer = data?.viewer;

  const copy = useCallback(async () => {
    if (!season) return;
    try {
      await navigator.clipboard.writeText(season.promoCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard bloqueado */
    }
  }, [season]);

  if (!season) return null;
  const disabled = data?.flags.promoCodesEnabled === false;
  const redeemed = Boolean(viewer?.promoRedeemed || redeemedLocal);

  const redeem = async () => {
    if (!viewer) {
      toast(t('signInPrompt'), 'error');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await redeemSeasonPromo(season.promoCode);
      setRedeemedLocal(true);
      requestEconomyRefresh();
      await refresh();
      toast(t('claimedReward'), 'success');
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : 'promo_failed';
      const key = code === 'promo_expired' ? 'promoExpired' : code === 'promo_already_used' ? 'promoUsed' : code === 'promo_disabled' ? 'promoDisabled' : null;
      const message = key ? t(key as Parameters<typeof t>[0]) : t('codeNotAvailable');
      setError(message);
      toast(message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border bg-black/45 ${compact ? 'p-3' : 'p-4'}`}
      style={{ borderColor: `${season.colors.primary}55` }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.25em]" style={{ color: season.colors.primary }}>
            {t('promoTitle')}
          </p>
          <p className="mt-1 font-header text-xl font-black italic tracking-tight text-white">
            <span style={{ color: season.colors.accent }}>{season.promoCode}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => void copy()}
            className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            {copied ? t('copied') : t('copyCode')}
          </button>
          <button
            type="button"
            onClick={() => void redeem()}
            disabled={busy || redeemed || disabled}
            className="rounded-xl px-3 py-2 text-[8px] font-black uppercase tracking-widest text-black transition disabled:opacity-50"
            style={{ backgroundColor: season.colors.primary }}
          >
            {busy ? '…' : redeemed ? t('promoUsed') : disabled ? t('promoDisabled') : t('redeemPromo')}
          </button>
        </div>
      </div>
      {!compact && (
        <p className="mt-2 text-[9px] font-bold text-white/45">{t('promoBody')}</p>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5 text-[8px] font-black uppercase tracking-widest text-white/70">
        <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5">+{season.promoRewards.xp} XP</span>
        <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5">
          <BeatzIcon size={11} /> +{season.promoRewards.beatz}
        </span>
        <span
          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5"
          style={{ borderColor: `${season.currency.color}55`, color: season.currency.color }}
        >
          <SeasonCurrencyGlyph icon={season.currency.icon} size={11} /> +{season.promoRewards.coins}
        </span>
      </div>
      {error && <p className="mt-2 text-[9px] font-bold text-red-300">{error}</p>}
    </div>
  );
}

export function SeasonProgressBar({ percent, color, className = '' }: { percent: number; color?: string; className?: string }) {
  return (
    <div className={`h-2 overflow-hidden rounded-full border border-white/10 bg-black/60 ${className}`}>
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{
          width: `${Math.max(0, Math.min(100, percent))}%`,
          background: color ? `linear-gradient(90deg, ${color}, #ffffff88)` : 'linear-gradient(90deg, #22d3ee, #a855f7)',
          boxShadow: color ? `0 0 14px ${color}88` : undefined,
        }}
      />
    </div>
  );
}
