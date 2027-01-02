'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useToast } from '@ciszu/ui';
import { useSeason } from '@/components/season/SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { localized } from '@/lib/seasons';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { fileReport, followUser } from '@/lib/economy/client';
import ShareModal, { type ShareTarget } from '@/components/share/ShareModal';
import type { ShopCreator, ShopCurrency, ShopItem } from '@/lib/economy/types';

// ─────────────────────────────────────────────────────────────────────────────
// Iconos propios de Twangies (categorías, rarezas, tipos y monedas)
// ─────────────────────────────────────────────────────────────────────────────
type IconProps = { size?: number; className?: string; title?: string };

function SvgBase({ size = 16, className, title, children, viewBox = '0 0 24 24' }: IconProps & { children: ReactNode; viewBox?: string }) {
  return (
    <svg
      viewBox={viewBox}
      width={size}
      height={size}
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {children}
    </svg>
  );
}

export function CategoryIcon({ category, size = 16, className, title }: IconProps & { category: string }) {
  if (category === 'arrow_skin') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Arrow skins'}>
        <path d="M12 2.8 18.8 10H15v11H9V10H5.2L12 2.8Z" />
        <path d="M9 14.5h6M9 17.5h6" opacity=".55" />
      </SvgBase>
    );
  }
  if (category === 'particle_skin') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Partículas'}>
        <path d="M11 2.5 13 8l5.5 2L13 12l-2 5.5L9 12l-5.5-2L9 8l2-5.5Z" />
        <path d="m18.5 14.5.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1Z" />
        <circle cx="5.5" cy="18.5" r="1.2" />
      </SvgBase>
    );
  }
  if (category === 'character_skin') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Personajes'}>
        <circle cx="12" cy="7.5" r="3.8" />
        <path d="M4.5 21c.5-4.3 3.5-6.8 7.5-6.8s7 2.5 7.5 6.8" />
        <path d="M8.8 20.5v-3M15.2 20.5v-3" opacity=".55" />
      </SvgBase>
    );
  }
  if (category === 'profile_frame') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Marcos'}>
        <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 1.5v2M12 20.5v2M1.5 12h2M20.5 12h2" />
      </SvgBase>
    );
  }
  if (category === 'profile_banner') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Banners'}>
        <rect x="2.8" y="5" width="18.4" height="14" rx="3" />
        <path d="m3.5 15.5 4.7-4 3.8 3 3.7-5.2 4.8 6" />
        <circle cx="8.3" cy="9" r="1.2" />
      </SvgBase>
    );
  }
  if (category === 'title') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Títulos'}>
        <path d="M4 6.5h16M12 6.5V20M7.5 20h9" />
        <path d="M6.2 3.5h11.6" opacity=".55" />
      </SvgBase>
    );
  }
  if (category === 'bundle') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Bundles'}>
        <path d="m12 2.8 8 4.4v9.6l-8 4.4-8-4.4V7.2l8-4.4Z" />
        <path d="M4.2 7.4 12 11.8l7.8-4.4M12 11.8v9.4" />
      </SvgBase>
    );
  }
  if (category === 'booster') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Potenciadores'}>
        <path d="M13.2 2.2 4.6 13.4h5.6L9.8 21.8l8.8-11.4h-5.6l.2-8.2Z" />
      </SvgBase>
    );
  }
  return (
    <SvgBase size={size} className={className} title={title}>
      <rect x="3" y="8" width="18" height="13" rx="2.5" />
      <path d="M12 8v13M3 12h18M12 8c-2.2 0-4-1.2-4-2.8S9.6 2 12 4.6C14.4 2 16 3.6 16 5.2S14.2 8 12 8Z" />
    </SvgBase>
  );
}

export function RarityIcon({ rarity, size = 14, className, title }: IconProps & { rarity: string }) {
  if (rarity === 'rare') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Raro'}>
        <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9 2.9-6Z" />
      </SvgBase>
    );
  }
  if (rarity === 'epic') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Épico'}>
        <path d="m12 2.4 3 6.6 6.6 3-6.6 3-3 6.6-3-6.6-6.6-3 6.6-3 3-6.6Z" />
        <circle cx="12" cy="12" r="2.1" />
      </SvgBase>
    );
  }
  if (rarity === 'legendary') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Legendario'}>
        <path d="m3 7 4.4 3.4L12 4l4.6 6.4L21 7l-1.8 11.2H4.8L3 7Z" />
        <path d="M6.2 15.2h11.6" opacity=".6" />
      </SvgBase>
    );
  }
  return (
    <SvgBase size={size} className={className} title={title ?? 'Común'}>
      <path d="m12 3 8.5 9L12 21l-8.5-9L12 3Z" />
      <circle cx="12" cy="12" r="2.4" />
    </SvgBase>
  );
}

export function BoosterTypeIcon({ type, size = 16, className, title }: IconProps & { type: string }) {
  if (type === 'xp_booster') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'x2 EXP'}>
        <path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2Z" />
      </SvgBase>
    );
  }
  if (type === 'protector') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Protector de racha'}>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
        <path d="M12 8v6M9 11h6" />
      </SvgBase>
    );
  }
  if (type === 'reactivator') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Reactivador de racha'}>
        <path d="M20 11a8 8 0 1 0-2.3 6.1" />
        <path d="M20 4v7h-7" />
        <path d="M12 9v3l2 1.5" />
      </SvgBase>
    );
  }
  if (type === 'wish_ticket') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Ticket Deseado'}>
        <path d="M3 8.5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.2a2.3 2.3 0 0 0 0 4.6v1.2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.2a2.3 2.3 0 0 0 0-4.6V8.5Z" />
        <path d="m12 8 1.2 2.5 2.8.4-2 2 .5 2.8-2.5-1.3-2.5 1.3.5-2.8-2-2 2.8-.4L12 8Z" />
      </SvgBase>
    );
  }
  if (type === 'trial_ticket') {
    return (
      <SvgBase size={size} className={className} title={title ?? 'Ticket de Prueba'}>
        <path d="M3 8.5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.2a2.3 2.3 0 0 0 0 4.6v1.2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.2a2.3 2.3 0 0 0 0-4.6V8.5Z" />
        <circle cx="12" cy="12" r="3.2" />
        <path d="M12 10.3V12l1.2.8" />
      </SvgBase>
    );
  }
  return (
    <SvgBase size={size} className={className} title={title ?? 'Potenciador'}>
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4.1 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5Z" />
    </SvgBase>
  );
}

export function CurrencyIcon({
  currency,
  season,
  size = 16,
  className,
}: {
  currency: ShopCurrency;
  season?: SeasonMeta | null;
  size?: number;
  className?: string;
}) {
  if (currency === 'BEATZ') return <BeatzIcon size={size} className={className} />;
  const icon = season?.currency.icon ?? 'coin';
  const c1 = season?.currency.color ?? '#f59e0b';
  const c2 = season?.currency.color2 ?? '#ef4444';
  const gradId = `coin-${icon}-${c1.replace('#', '')}-${c2.replace('#', '')}`;
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} className={className} role="img" aria-label={season?.currencyName ?? 'Moneda de temporada'}>
      <defs>
        <linearGradient id={gradId} x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={c1} />
          <stop offset="1" stopColor={c2} />
        </linearGradient>
      </defs>
      <circle cx="16" cy="16" r="13.5" fill={`url(#${gradId})`} stroke="#fff" strokeOpacity=".55" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="10" fill="#000" fillOpacity=".16" stroke="#fff" strokeOpacity=".25" strokeWidth="1" />
      {icon === 'chocolate' ? (
        <g stroke="#fff" strokeWidth="1.6" strokeLinejoin="round">
          <rect x="9.5" y="10" width="13" height="12" rx="2" fill="none" />
          <path d="M9.5 14h13M9.5 18h13M14.5 10v12M19.5 10v12" opacity=".8" />
        </g>
      ) : icon === 'heart' ? (
        <path d="M16 21.2s-5.6-3.5-5.6-7.4a3.2 3.2 0 0 1 5.6-2.1 3.2 3.2 0 0 1 5.6 2.1c0 3.9-5.6 7.4-5.6 7.4Z" fill="#fff" fillOpacity=".9" />
      ) : icon === 'bell' ? (
        <path d="M10.5 19.2h11c-1.2-1.4-1.7-3-1.7-5.4 0-2.2-1.6-4-3.8-4s-3.8 1.8-3.8 4c0 2.4-.5 4-1.7 5.4ZM16 7v1.6M14 21.5h4" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" fill="none" />
      ) : icon === 'flower' ? (
        <g fill="#fff" fillOpacity=".9">
          <circle cx="16" cy="10.5" r="2.6" /><circle cx="16" cy="19.5" r="2.6" />
          <circle cx="11.8" cy="14" r="2.6" /><circle cx="20.2" cy="14" r="2.6" />
          <circle cx="12.3" cy="18.6" r="2.6" /><circle cx="19.7" cy="18.6" r="2.6" />
          <circle cx="16" cy="15" r="2.2" fill="#fff" />
        </g>
      ) : icon === 'star' ? (
        <path d="m16 8.5 2.1 4.4 4.8.7-3.5 3.4.8 4.8-4.2-2.2-4.2 2.2.8-4.8-3.5-3.4 4.8-.7L16 8.5Z" fill="#fff" fillOpacity=".92" />
      ) : icon === 'ticket' ? (
        <path d="M9 11h14v3a2 2 0 0 0 0 4v3H9v-3a2 2 0 0 0 0-4v-3Z" fill="#fff" fillOpacity=".9" />
      ) : icon === 'pumpkin' ? (
        <g fill="#fff" fillOpacity=".9">
          <ellipse cx="16" cy="16" rx="6.5" ry="5.5" />
          <path d="M16 10.5V8" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      ) : icon === 'leaf' ? (
        <path d="M10 20c.5-6 4.5-9.5 11-10-.5 6.5-4 10.5-10 11l-1-1Z" fill="#fff" fillOpacity=".9" />
      ) : icon === 'shell' ? (
        <path d="M9.5 20a6.5 6.5 0 1 1 13 0H9.5ZM16 13.5V20M12.5 15l2 5M19.5 15l-2 5" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      ) : icon === 'egg' ? (
        <path d="M16 8.5c3 0 5.2 4 5.2 7.2 0 3-2.3 5-5.2 5s-5.2-2-5.2-5c0-3.2 2.2-7.2 5.2-7.2Z" fill="#fff" fillOpacity=".92" />
      ) : icon === 'pencil' ? (
        <path d="m10.5 20.5.8-4 7.4-7.4 3.2 3.2-7.4 7.4-4 .8Z" fill="#fff" fillOpacity=".92" />
      ) : (
        <path d="M16 9.5v9M11.5 12.5h9" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

export { SvgBase as ShopSvgIcon };

export function SearchIcon({ size = 14 }: IconProps) {
  return <SvgBase size={size}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></SvgBase>;
}
export function CheckIcon({ size = 12, className }: IconProps) {
  return <SvgBase size={size} className={className}><path d="M20 6 9 17l-5-5" /></SvgBase>;
}
export function ClockIcon({ size = 13, className }: IconProps) {
  return <SvgBase size={size} className={className}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 1.8" /></SvgBase>;
}
export function DiscountIcon({ size = 12, className }: IconProps) {
  return (
    <SvgBase size={size} className={className}>
      <path d="M20.5 13.5 12 22l-9.5-9.5V3.5H12l8.5 10Z" />
      <circle cx="7.8" cy="7.8" r="1.4" fill="currentColor" stroke="none" />
      <path d="m9.5 15.5 5-5M10 11.2h.01M14 15.2h.01" />
    </SvgBase>
  );
}
export function LimitedIcon({ size = 12, className }: IconProps) {
  return (
    <SvgBase size={size} className={className}>
      <path d="M12 2.8 4.8 6v5.2c0 4.6 3 8.3 7.2 10 4.2-1.7 7.2-5.4 7.2-10V6L12 2.8Z" />
      <path d="M12 8v4l2.5 1.5" />
    </SvgBase>
  );
}
export function DotsIcon({ size = 16, className }: IconProps) {
  return (
    <SvgBase size={size} className={className}>
      <circle cx="12" cy="5" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="12" cy="19" r="1.6" fill="currentColor" stroke="none" />
    </SvgBase>
  );
}
export function ChevronLeftIcon({ size = 14 }: IconProps) {
  return <SvgBase size={size}><path d="m15 18-6-6 6-6" /></SvgBase>;
}
export function ChevronRightIcon({ size = 14 }: IconProps) {
  return <SvgBase size={size}><path d="m9 18 6-6-6-6" /></SvgBase>;
}
export function SortIcon({ size = 13 }: IconProps) {
  return <SvgBase size={size}><path d="M4 6h16M7 12h10M10 18h4" /></SvgBase>;
}
export function FilterIcon({ size = 13, className }: IconProps) {
  return <SvgBase size={size} className={className}><path d="M3 5h18l-7 8v6l-4-2v-4L3 5Z" /></SvgBase>;
}
export function FollowIcon({ size = 13 }: IconProps) {
  return <SvgBase size={size}><circle cx="10" cy="8" r="3.5" /><path d="M3.5 20c.5-4 3-6 6.5-6 1.2 0 2.3.2 3.2.7M18 9v6M15 12h6" /></SvgBase>;
}
export function UserIcon({ size = 13 }: IconProps) {
  return <SvgBase size={size}><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20c.5-4 3.2-6 7.5-6s7 2 7.5 6" /></SvgBase>;
}
export function PublisherIcon({ size = 13 }: IconProps) {
  return <SvgBase size={size}><path d="M4 21V8l8-5 8 5v13" /><path d="M9 21v-7h6v7" /></SvgBase>;
}
export function PenIcon({ size = 13 }: IconProps) {
  return <SvgBase size={size}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></SvgBase>;
}
export function FlagIcon({ size = 13 }: IconProps) {
  return <SvgBase size={size}><path d="M5 21V4M5 4h12l-2.5 4L17 12H5" /></SvgBase>;
}
export function InfoCircleIcon({ size = 13 }: IconProps) {
  return <SvgBase size={size}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 7.5h.01" /></SvgBase>;
}
export function ShareIcon({ size = 13 }: IconProps) {
  return (
    <SvgBase size={size}>
      <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
    </SvgBase>
  );
}

export function CopyIcon({ size = 13 }: IconProps) {
  return (
    <SvgBase size={size}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </SvgBase>
  );
}
export function PlayIcon({ size = 13 }: IconProps) {
  return <SvgBase size={size}><path d="m8 5 11 7-11 7V5Z" fill="currentColor" stroke="none" /></SvgBase>;
}
export function TicketIcon({ size = 14 }: IconProps) {
  return (
    <SvgBase size={size}>
      <path d="M3 8.5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1.2a2.3 2.3 0 0 0 0 4.6v1.2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1.2a2.3 2.3 0 0 0 0-4.6V8.5Z" />
      <path d="M9 9v6M15 9v6" opacity=".5" />
    </SvgBase>
  );
}
export function EyeIcon({ size = 13 }: IconProps) {
  return <SvgBase size={size}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></SvgBase>;
}
export function ShieldIcon({ size = 13 }: IconProps) {
  return <SvgBase size={size}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /></SvgBase>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Temporada / moneda
// ─────────────────────────────────────────────────────────────────────────────
export interface SeasonMeta {
  name: string;
  year: number;
  seasonKey: string;
  endAt: string;
  colors: { primary: string; secondary: string; accent: string; background: string; gradient: string; text: string };
  currency: {
    key: string;
    icon: string;
    color: string;
    color2: string;
    gradient: string;
    name: string;
    short: string;
  };
  currencyName: string;
  currencyShort: string;
  isNewStore: boolean;
}

export function useSeasonMeta(): SeasonMeta | null {
  const { data } = useSeason();
  const { lang } = useSeasonT();
  return useMemo(() => {
    const season = data?.season;
    if (!season) return null;
    return {
      name: localized(season.name, lang),
      year: season.year,
      seasonKey: season.seasonKey,
      endAt: season.endAt,
      colors: season.colors,
      currency: {
        key: season.currency.key,
        icon: season.currency.icon,
        color: season.currency.color,
        color2: season.currency.color2 ?? season.currency.color,
        gradient: season.currency.gradient,
        name: localized(season.currency.name, lang),
        short: localized(season.currency.short, lang),
      },
      currencyName: localized(season.currency.name, lang),
      currencyShort: localized(season.currency.short, lang),
      isNewStore: Boolean(season.isNew?.store),
    };
  }, [data?.season, lang]);
}

export function seasonCoinGradient(season: SeasonMeta | null | undefined): string {
  if (!season) return 'linear-gradient(135deg, #f59e0b, #ef4444)';
  return `linear-gradient(135deg, ${season.currency.color}, ${season.currency.color2})`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Fechas / contadores
// ─────────────────────────────────────────────────────────────────────────────
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export function formatCountdown(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '00:00';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return days > 0 ? `${days}d ${hh}:${mm}:${ss}` : `${hh}:${mm}:${ss}`;
}

export function formatRemainingShort(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0m';
  const totalMinutes = Math.ceil(ms / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function LimitedTimeTag({
  until,
  label = 'Tiempo limitado',
  className = '',
}: {
  until?: string | null;
  label?: string;
  className?: string;
}) {
  const now = useNow(1000);
  if (!until) return null;
  const target = Date.parse(until);
  if (!Number.isFinite(target)) return null;
  const remaining = target - now;
  const expired = remaining <= 0;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest ${
        expired
          ? 'border-white/15 bg-white/5 text-white/40'
          : 'border-rose-300/55 bg-gradient-to-r from-rose-500/30 via-orange-500/20 to-amber-400/25 text-rose-50 shadow-[0_0_18px_-4px_rgba(244,63,94,0.8)]'
      } ${className}`}
      title={until}
    >
      <LimitedIcon size={11} />
      <span>{expired ? 'Tiempo finalizado' : label}</span>
      <span className="inline-flex items-center gap-1 rounded-full bg-black/40 px-1.5 py-0.5 font-mono tabular-nums text-[8px] normal-case tracking-normal text-white">
        <ClockIcon size={10} /> {formatCountdown(remaining)}
      </span>
    </span>
  );
}

export function TrialCountdown({ expiresAt, className = '', onExpire }: { expiresAt?: string | null; className?: string; onExpire?: () => void }) {
  const now = useNow(1000);
  const expiredRef = useRef(false);
  useEffect(() => {
    expiredRef.current = false;
  }, [expiresAt]);
  const remaining = expiresAt ? Date.parse(expiresAt) - now : Number.POSITIVE_INFINITY;
  useEffect(() => {
    if (expiresAt && remaining <= 0 && !expiredRef.current) {
      expiredRef.current = true;
      onExpire?.();
    }
  }, [expiresAt, remaining, onExpire]);
  if (!expiresAt) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[8px] font-black uppercase tracking-widest ${
        remaining <= 0 ? 'border-rose-400/40 bg-rose-500/15 text-rose-200' : 'border-cyan-300/45 bg-cyan-400/15 text-cyan-100'
      } ${className}`}
    >
      <ClockIcon size={10} />
      Prueba limitada
      <span className="font-mono tabular-nums normal-case tracking-normal">{formatCountdown(remaining)}</span>
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Portales de la tienda: dentro de [data-play-root] para seguir visibles en
// pantalla completa / modo juego (los portales al body quedan fuera del
// elemento fullscreen y desaparecen).
// ─────────────────────────────────────────────────────────────────────────────
export function shopPortalRoot(): Element {
  const doc = globalThis.document;
  if (!doc?.body) return null as unknown as Element;
  const fullscreen = doc.fullscreenElement as Element | null;
  if (fullscreen && fullscreen !== doc.documentElement && fullscreen !== doc.body) {
    // En /play el elemento fullscreen es [data-play-root] (o un hijo suyo).
    // Cualquier portal debe colgar del árbol fullscreen para seguir visible.
    return fullscreen;
  }
  const playRoot = doc.querySelector('[data-play-root]');
  return playRoot ?? doc.body;
}

// ─────────────────────────────────────────────────────────────────────────────
// Modal base (portal fixed, independiente de la página)
// ─────────────────────────────────────────────────────────────────────────────
export function ShopModalShell({
  children,
  onClose,
  maxWidth = 'max-w-lg',
  ariaLabel,
  zIndex = 340,
  busy = false,
}: {
  children: ReactNode;
  onClose: () => void;
  maxWidth?: string;
  ariaLabel: string;
  zIndex?: number;
  busy?: boolean;
}) {
  const safeClose = () => { if (!busy) onClose(); };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      className="fixed inset-0 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-4"
      style={{ zIndex }}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      aria-busy={busy || undefined}
      onClick={safeClose}
    >
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-3xl border border-white/10 bg-[#080812] p-5 shadow-[0_0_80px_-20px_rgba(168,85,247,0.6)] sm:p-6 ${maxWidth}`}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    shopPortalRoot(),
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Dropdowns con portal fixed (filtros, orden, secciones)
// ─────────────────────────────────────────────────────────────────────────────
function usePortalAnchor(open: boolean, anchorRef: React.RefObject<HTMLElement | null>, onClose: () => void) {
  const [rect, setRect] = useState<{ left: number; top: number; width: number; bottom: number } | null>(null);
  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      setRect(null);
      return;
    }
    const update = () => {
      const el = anchorRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      setRect({ left: r.left, top: r.top, width: r.width, bottom: r.bottom });
    };
    update();
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (anchorRef.current?.contains(target)) return;
      if ((target as Element | null)?.closest?.('[data-shop-portal-panel]')) return;
      onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onClose);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onClose);
    };
  }, [open, anchorRef, onClose]);
  const [viewportW, setViewportW] = useState(0);
  const [viewportH, setViewportH] = useState(0);
  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      setViewportW(window.innerWidth);
      setViewportH(window.innerHeight);
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [open]);
  if (!rect || typeof document === 'undefined') return null;
  const panelWidth = Math.min(Math.max(240, rect.width), Math.max(240, Math.min(340, viewportW - 16)));
  const left = Math.max(8, Math.min(rect.left, viewportW - panelWidth - 8));
  const openUp = viewportH - rect.bottom < 260 && rect.top > 260;
  const style: React.CSSProperties = openUp
    ? { position: 'fixed', left, bottom: Math.max(8, viewportH - rect.top + 6), width: panelWidth, zIndex: 360 }
    : { position: 'fixed', left, top: Math.min(viewportH - 120, rect.bottom + 6), width: panelWidth, zIndex: 360 };
  return { style };
}

export function ShopMultiFilterDropdown({
  label,
  options,
  value,
  onChange,
  allLabel,
  triggerClassName,
}: {
  label: string;
  options: Array<{ id: string; label: string; color?: string; icon?: ReactNode }>;
  value: string[];
  onChange: (next: string[]) => void;
  allLabel: string;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const portal = usePortalAnchor(open, anchorRef, close);
  const activeLabel = value.length === 0 ? allLabel : `${value.length} seleccionado(s)`;
  return (
    <div ref={anchorRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={triggerClassName ?? 'inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-black/45 px-3 text-[10px] font-black uppercase tracking-widest text-white/70 transition hover:border-white/25 hover:text-white'}
      >
        <FilterIcon size={12} className="text-white/40" />
        <span className="text-white/35">{label}:</span>
        {activeLabel}
        <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2.5} className={`transition-transform ${open ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {portal && createPortal(
        <div
          data-shop-portal-panel
          role="listbox"
          aria-label={label}
          className="max-h-[60vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#0a0a14] p-2 shadow-2xl"
          style={portal.style}
        >
          <button
            type="button"
            onClick={() => onChange([])}
            className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[10px] font-bold uppercase tracking-wider transition ${value.length === 0 ? 'bg-white/10 text-white' : 'text-white/45 hover:bg-white/5 hover:text-white'}`}
          >
            <span className="grid h-4 w-4 place-items-center rounded border border-emerald-300/60 bg-emerald-400/20 text-emerald-300">
              {value.length === 0 && <CheckIcon size={10} />}
            </span>
            <span className="truncate">{allLabel}</span>
          </button>
          {options.map((option) => {
            const active = value.includes(option.id);
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onChange(active ? value.filter((item) => item !== option.id) : [...value, option.id])}
                className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[10px] font-bold uppercase tracking-wider transition ${active ? 'bg-white/10 text-white' : 'text-white/45 hover:bg-white/5 hover:text-white'}`}
              >
                <span
                  className="grid h-4 w-4 shrink-0 place-items-center rounded border"
                  style={active ? { borderColor: option.color ?? '#22d3ee', backgroundColor: option.color ?? '#22d3ee' } : { borderColor: 'rgba(255,255,255,0.25)' }}
                >
                  {active && <CheckIcon size={10} className="text-white" />}
                </span>
                {option.icon ? (
                  <span className="shrink-0" style={{ color: option.color ?? '#e2e8f0' }}>{option.icon}</span>
                ) : option.color ? (
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: option.color }} />
                ) : null}
                <span className="truncate">{option.label}</span>
              </button>
            );
          })}
        </div>,
        shopPortalRoot(),
      )}
    </div>
  );
}

function SortOptionIcon({ kind }: { kind?: string }) {
  const common = { viewBox: '0 0 24 24', width: 12, height: 12, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  if (!kind || kind === 'category' || kind === 'group') return <svg {...common}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>;
  if (kind.startsWith('name')) return <svg {...common}><path d="M4 7V4h4M4 4l4 4M14 4h6M14 12h6M14 20h6M4 14v6h4M4 20l4-6" /></svg>;
  if (kind.startsWith('rarity')) return <svg {...common}><path d="m12 3 2.6 5.4 5.9.8-4.3 4.2 1 5.9L12 16.5 6.8 19.3l1-5.9L3.5 9.2l5.9-.8L12 3Z" /></svg>;
  if (kind.includes('price')) return <svg {...common}><path d="M12 3v18M17 7.5c0-1.4-2.2-2.5-5-2.5s-5 1.1-5 2.5S9.2 10 12 10s5 1.1 5 2.5S14.8 15 12 15s-5-1.1-5-2.5" /></svg>;
  if (kind.includes('added') || kind.includes('acquired')) return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>;
  return <svg {...common}><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z" /></svg>;
}

export function ShopSortDropdown({
  value,
  onChange,
  options: customOptions,
  label = 'Ordenar',
  triggerClassName,
}: {
  value: string;
  onChange: (next: string) => void;
  options?: Array<{ id: string; label: string; icon?: string; color?: string }>;
  label?: string;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const portal = usePortalAnchor(open, anchorRef, close);
  const options = customOptions ?? [
    { id: 'category', label: 'Categoría y orden', icon: 'category' },
    { id: 'name-asc', label: 'Nombre A → Z', icon: 'name-asc' },
    { id: 'name-desc', label: 'Nombre Z → A', icon: 'name-desc' },
    { id: 'rarity-desc', label: 'Rareza (mayor primero)', icon: 'rarity-desc' },
    { id: 'rarity-asc', label: 'Rareza (menor primero)', icon: 'rarity-asc' },
    { id: 'price-desc', label: 'Valor (mayor primero)', icon: 'price-desc' },
    { id: 'price-asc', label: 'Valor (menor primero)', icon: 'price-asc' },
    { id: 'acquired-desc', label: 'Más recientes', icon: 'acquired-desc' },
  ];
  const active = options.find((option) => option.id === value) ?? options[0];
  return (
    <div ref={anchorRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={triggerClassName ?? 'inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-black/45 px-3 text-[10px] font-black uppercase tracking-widest text-white/70 transition hover:border-white/25 hover:text-white'}
      >
        <SortIcon size={13} />
        <span style={{ color: active.color }}><SortOptionIcon kind={active.icon ?? active.id} /></span>
        {active.label}
        <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2.5} className={`transition-transform ${open ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {portal && createPortal(
        <div data-shop-portal-panel className="rounded-2xl border border-white/10 bg-[#0a0a14] p-2 shadow-2xl" style={portal.style}>
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                onChange(option.id);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[10px] font-bold uppercase tracking-wider transition ${value === option.id ? 'bg-white/10 text-white' : 'text-white/45 hover:bg-white/5 hover:text-white'}`}
            >
              <span style={{ color: option.color ?? '#94a3b8' }}><SortOptionIcon kind={option.icon ?? option.id} /></span>
              <span className="flex-1 truncate">{option.label}</span>
              {value === option.id && <CheckIcon size={11} className="text-emerald-300" />}
            </button>
          ))}
        </div>,
        shopPortalRoot(),
      )}
    </div>
  );
}

export type GroupByMode = 'all' | 'type' | 'rarity';

export function ShopOptionSelect<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  triggerClassName,
}: {
  value: T;
  options: Array<{ value: T; label: string; hint?: string; icon?: ReactNode }>;
  onChange: (next: T) => void;
  ariaLabel: string;
  triggerClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const portal = usePortalAnchor(open, anchorRef, close);
  const selected = options.find((option) => option.value === value) ?? options[0];
  return (
    <div ref={anchorRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        title={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        className={triggerClassName ?? 'inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-black/40 px-2.5 text-[9px] font-black uppercase tracking-widest text-white/80 transition hover:border-white/25'}
      >
        {selected?.icon}
        <span>{selected?.label}</span>
        <svg viewBox="0 0 24 24" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={2.5} className={`text-white/45 transition-transform ${open ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {portal && createPortal(
        <div data-shop-portal-panel role="listbox" aria-label={ariaLabel} className="max-h-[60vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#0a0a14] p-1.5 shadow-2xl" style={portal.style}>
          {options.map((option) => {
            const active = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-[9px] font-black uppercase tracking-widest transition ${active ? 'bg-white/10 text-white' : 'text-white/50 hover:bg-white/5 hover:text-white'}`}
              >
                <span className="inline-flex min-w-0 items-center gap-2">
                  {option.icon}
                  <span className="truncate">{option.label}</span>
                  {option.hint && <span className="truncate text-[7px] font-bold tracking-normal normal-case text-white/30">{option.hint}</span>}
                </span>
                {active && <CheckIcon size={11} className="shrink-0 text-emerald-300" />}
              </button>
            );
          })}
        </div>,
        shopPortalRoot(),
      )}
    </div>
  );
}

export function ShopGroupDropdown({ value, onChange, triggerClassName }: { value: GroupByMode; onChange: (next: GroupByMode) => void; triggerClassName?: string }) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const portal = usePortalAnchor(open, anchorRef, close);
  const options: Array<{ id: GroupByMode; label: string; icon: ReactNode }> = [
    { id: 'all', label: 'Todo', icon: <EyeIcon size={12} /> },
    { id: 'type', label: 'Por tipo', icon: <CategoryIcon category="bundle" size={12} /> },
    { id: 'rarity', label: 'Por rareza', icon: <RarityIcon rarity="legendary" size={12} /> },
  ];
  const active = options.find((option) => option.id === value) ?? options[0];
  return (
    <div ref={anchorRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Secciones"
        onClick={() => setOpen((prev) => !prev)}
        className={triggerClassName ?? 'inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-black/45 px-3 text-[10px] font-black uppercase tracking-widest text-white/70 transition hover:border-white/25 hover:text-white'}
      >
        <span className="text-white/35">Secciones:</span>
        <span className="inline-flex items-center gap-1.5">{active.icon}{active.label}</span>
        <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2.5} className={`transition-transform ${open ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {portal && createPortal(
        <div data-shop-portal-panel role="listbox" aria-label="Secciones" className="rounded-2xl border border-white/10 bg-[#0a0a14] p-2 shadow-2xl" style={portal.style}>
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                onChange(option.id);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-[10px] font-bold uppercase tracking-wider transition ${value === option.id ? 'bg-white/10 text-white' : 'text-white/45 hover:bg-white/5 hover:text-white'}`}
            >
              <span className="inline-flex items-center gap-2">{option.icon}{option.label}</span>
              {value === option.id && <CheckIcon size={11} className="text-emerald-300" />}
            </button>
          ))}
        </div>,
        shopPortalRoot(),
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Paginación: puntos numéricos, prev/next, inicio/fin y bloques de 20
// ─────────────────────────────────────────────────────────────────────────────
export function Pagination({
  page,
  pageCount,
  onChange,
  compact = false,
  label = 'Paginación',
}: {
  page: number;
  pageCount: number;
  onChange: (next: number) => void;
  compact?: boolean;
  label?: string;
}) {
  if (pageCount <= 1) return null;
  const safePage = Math.max(1, Math.min(pageCount, Math.trunc(page) || 1));
  const BLOCK = 20;
  const blockStart = Math.floor((safePage - 1) / BLOCK) * BLOCK + 1;
  const blockEnd = Math.min(pageCount, blockStart + BLOCK - 1);
  const pages = Array.from({ length: blockEnd - blockStart + 1 }, (_, index) => blockStart + index);
  const blocks: number[] = [];
  for (let start = 1; start <= pageCount; start += BLOCK) blocks.push(start);
  const dotSize = compact ? 'h-6 min-w-6 px-1.5 text-[8px]' : 'h-8 min-w-8 px-2 text-[9px]';
  const arrow = compact ? 'h-6 w-6' : 'h-8 w-8';
  return (
    <nav aria-label={label} className={`flex flex-wrap items-center justify-center gap-1.5 ${compact ? 'mt-3' : 'mt-4'}`}>
      <button
        type="button"
        onClick={() => onChange(1)}
        disabled={safePage <= 1}
        className={`grid ${arrow} place-items-center rounded-full border border-white/10 bg-white/5 text-white/60 transition hover:border-white/25 hover:text-white disabled:opacity-25`}
        title="Primera página"
        aria-label="Primera página"
      >
        «
      </button>
      <button
        type="button"
        onClick={() => onChange(safePage - 1)}
        disabled={safePage <= 1}
        className={`grid ${arrow} place-items-center rounded-full border border-white/10 bg-white/5 text-white/60 transition hover:border-white/25 hover:text-white disabled:opacity-25`}
        title="Página anterior"
        aria-label="Página anterior"
      >
        <ChevronLeftIcon size={compact ? 12 : 14} />
      </button>
      {pageCount > BLOCK && blocks.map((start) => {
        const activeBlock = safePage >= start && safePage < start + BLOCK;
        return (
          <button
            key={`block-${start}`}
            type="button"
            onClick={() => onChange(start)}
            className={`grid h-7 min-w-9 place-items-center rounded-full border px-1.5 text-[8px] font-black transition ${
              activeBlock
                ? 'border-cyan-300/60 bg-cyan-400/20 text-cyan-100'
                : 'border-white/10 bg-black/40 text-white/45 hover:border-white/25 hover:text-white'
            }`}
            title={`Páginas ${start}-${Math.min(pageCount, start + BLOCK - 1)}`}
          >
            {start}
          </button>
        );
      })}
      {pages.map((item) => (
        <button
          key={item}
          type="button"
          aria-current={item === safePage ? 'page' : undefined}
          onClick={() => onChange(item)}
          className={`grid ${dotSize} place-items-center rounded-full border font-black tabular-nums transition ${
            item === safePage
              ? 'border-fuchsia-300/70 bg-gradient-to-r from-cyan-400/30 via-fuchsia-500/30 to-amber-300/25 text-white shadow-[0_0_16px_-4px_rgba(217,70,239,0.8)]'
              : 'border-white/10 bg-black/35 text-white/45 hover:border-white/25 hover:text-white'
          }`}
          aria-label={`Página ${item}`}
        >
          {item}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onChange(safePage + 1)}
        disabled={safePage >= pageCount}
        className={`grid ${arrow} place-items-center rounded-full border border-white/10 bg-white/5 text-white/60 transition hover:border-white/25 hover:text-white disabled:opacity-25`}
        title="Página siguiente"
        aria-label="Página siguiente"
      >
        <ChevronRightIcon size={compact ? 12 : 14} />
      </button>
      <button
        type="button"
        onClick={() => onChange(pageCount)}
        disabled={safePage >= pageCount}
        className={`grid ${arrow} place-items-center rounded-full border border-white/10 bg-white/5 text-white/60 transition hover:border-white/25 hover:text-white disabled:opacity-25`}
        title="Última página"
        aria-label="Última página"
      >
        »
      </button>
    </nav>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Selector de moneda para artículos de temporada
// ─────────────────────────────────────────────────────────────────────────────
export function SeasonCurrencySelector({
  item,
  value,
  onChange,
  season,
  compact = false,
}: {
  item: ShopItem;
  value: ShopCurrency;
  onChange: (next: ShopCurrency) => void;
  season: SeasonMeta | null;
  compact?: boolean;
}) {
  const allowCoins = Number(item.price_coins ?? 0) > 0;
  const effective = Math.max(0, Math.round(Number(item.effective_price_points ?? item.price_points)));
  const coins = Number(item.price_coins ?? 0);
  const listPoints = Number(item.list_price_points ?? item.base_price_points ?? item.price_points ?? 0);
  const listCoins = Number(item.list_price_coins ?? 0);
  const options: Array<{ id: ShopCurrency; label: string; price: number; listPrice: number; icon: ReactNode; activeClass: string; style?: React.CSSProperties }> = [
    {
      id: 'BEATZ',
      label: 'Beatz',
      price: effective,
      listPrice: listPoints > effective ? listPoints : 0,
      icon: <BeatzIcon size={compact ? 12 : 14} />,
      activeClass: 'border-emerald-300/60 bg-cyan-400/10 text-white',
    },
  ];
  if (allowCoins) {
    options.unshift({
      id: 'COINS',
      label: season?.currencyName ?? 'Monedas de temporada',
      price: coins,
      listPrice: listCoins > coins ? listCoins : 0,
      icon: <CurrencyIcon currency="COINS" season={season} size={compact ? 12 : 14} />,
      activeClass: 'border-emerald-300/60 text-white',
      style: season
        ? { background: `linear-gradient(135deg, ${season.currency.color}33, ${season.currency.color2}22)`, boxShadow: `0 0 18px -8px ${season.currency.color}` }
        : undefined,
    });
  }
  const selected = allowCoins ? value : 'BEATZ';
  return (
    <div className={`grid gap-1.5 ${options.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`} role="radiogroup" aria-label="Moneda de pago">
      {options.map((option) => {
        const active = selected === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(option.id)}
            className={`relative flex min-w-0 items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left transition ${
              active ? option.activeClass : 'border-white/10 bg-white/[0.03] text-white/45 hover:border-white/25 hover:text-white'
            }`}
            style={active ? option.style : undefined}
          >
            <span className="shrink-0">{option.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[7px] font-black uppercase tracking-widest opacity-70">{option.label}</span>
              <span className="flex flex-wrap items-baseline gap-x-1.5">
                <span className={`font-black tabular-nums ${compact ? 'text-[11px]' : 'text-[13px]'}`}>{option.price.toLocaleString()}</span>
                {option.listPrice > 0 && (
                  <span
                    className={`font-bold tabular-nums text-white/40 line-through decoration-rose-300/80 decoration-[1.5px] ${compact ? 'text-[8px]' : 'text-[10px]'}`}
                    title="Precio original"
                  >
                    {option.listPrice.toLocaleString()}
                  </span>
                )}
              </span>
            </span>
            {active && (
              <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-emerald-400 text-black shadow-[0_0_10px_rgba(52,211,153,0.8)]">
                <CheckIcon size={10} />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Menú 3 puntos: seguir/ver perfiles, denunciar artículo/cuentas e información
// ─────────────────────────────────────────────────────────────────────────────
const REPORT_REASON_OPTIONS: Array<{ id: 'spam' | 'harassment' | 'hate' | 'nudity' | 'impersonation' | 'cheating' | 'scam' | 'copyright' | 'stolen_content' | 'other'; label: string }> = [
  { id: 'spam', label: 'Spam' },
  { id: 'harassment', label: 'Acoso' },
  { id: 'hate', label: 'Odio' },
  { id: 'nudity', label: 'Contenido sexual' },
  { id: 'impersonation', label: 'Suplantación' },
  { id: 'cheating', label: 'Trampas' },
  { id: 'scam', label: 'Estafa' },
  { id: 'copyright', label: 'Copyright' },
  { id: 'stolen_content', label: 'Contenido robado' },
  { id: 'other', label: 'Otro' },
];

export function creatorHref(creator: ShopCreator | null | undefined): string {
  if (!creator) return '/team';
  if (creator.username) return `/profile/@${encodeURIComponent(creator.username)}`;
  if (creator.id) return `/profile/${encodeURIComponent(creator.id)}`;
  return '/team';
}

function ReportModal({
  mode,
  item,
  onClose,
}: {
  mode: 'item' | 'account';
  item: Pick<ShopItem, 'id' | 'slug' | 'name' | 'publisher' | 'author'>;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const creators = useMemo(() => {
    const list: Array<{ role: 'publisher' | 'author'; creator: ShopCreator }> = [];
    if (item.publisher) list.push({ role: 'publisher', creator: item.publisher });
    if (item.author && item.author.id !== item.publisher?.id) list.push({ role: 'author', creator: item.author });
    return list;
  }, [item.author, item.publisher]);
  const [accountIndex, setAccountIndex] = useState(0);
  const [reason, setReason] = useState<typeof REPORT_REASON_OPTIONS[number]['id']>('spam');
  const [explanation, setExplanation] = useState('');
  const [evidence, setEvidence] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const selectedCreator = creators[accountIndex]?.creator;
  const target = mode === 'item'
    ? (item.slug || item.id)
    : (selectedCreator?.id || selectedCreator?.username || '');
  const canSend = Boolean(target) && explanation.trim().length >= 10 && !busy;

  const submit = async () => {
    if (!canSend) return;
    setBusy(true);
    setError('');
    try {
      await fileReport({
        target: String(target),
        target_type: mode === 'item' ? 'other' : 'profile',
        target_ref: mode === 'item' ? `${item.name} (${item.id})` : (selectedCreator?.username ? `@${selectedCreator.username}` : item.name),
        reason,
        explanation: explanation.trim(),
        evidence_url: evidence.trim() || null,
      });
      toast('Denuncia enviada. El equipo de moderación la revisará.', 'success');
      onClose();
    } catch (cause) {
      const code = (cause as Error & { code?: string }).code ?? '';
      const message = code === 'duplicate_report'
        ? 'Ya enviaste esta denuncia hoy.'
        : code === 'report_rate_limited'
          ? 'Alcanzaste el máximo de denuncias por hoy.'
          : code === 'self_report'
            ? 'No puedes denunciarte a ti mismo.'
            : cause instanceof Error && cause.message !== 'report_failed' && cause.message !== 'invalid_body'
              ? cause.message
              : 'No se pudo enviar la denuncia.';
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ShopModalShell onClose={onClose} maxWidth="max-w-md" ariaLabel={mode === 'item' ? `Denunciar ${item.name}` : 'Denunciar cuenta'} zIndex={380}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-rose-300">Moderación</p>
          <h3 className="mt-1 font-header text-xl font-black uppercase italic text-white">
            {mode === 'item' ? 'Denunciar artículo' : 'Denunciar cuenta'}
          </h3>
        </div>
        <button type="button" onClick={onClose} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar">✕</button>
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-white/50">
        {mode === 'item'
          ? `Artículo: ${item.name}. Explica qué problema tiene la publicación (mínimo 10 caracteres).`
          : 'Selecciona la cuenta y explica el motivo de la denuncia (mínimo 10 caracteres).'}
      </p>
      {mode === 'account' && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {creators.length === 0 ? (
            <p className="text-[9px] font-bold uppercase tracking-widest text-white/35">Este artículo no tiene cuentas asociadas.</p>
          ) : creators.map((entry, index) => (
            <button
              key={`${entry.role}-${entry.creator.id ?? entry.creator.username ?? index}`}
              type="button"
              onClick={() => setAccountIndex(index)}
              className={`rounded-xl border px-3 py-2 text-[9px] font-black uppercase tracking-widest transition ${
                accountIndex === index ? 'border-rose-300/55 bg-rose-400/15 text-rose-100' : 'border-white/10 bg-white/5 text-white/50 hover:text-white'
              }`}
            >
              {entry.role === 'publisher' ? 'Publicador' : 'Autor'}: {entry.creator.name}
            </button>
          ))}
        </div>
      )}
      <div className="mt-4 space-y-2">
        <p className="text-[8px] font-black uppercase tracking-widest text-white/35">Motivo</p>
        <div className="flex flex-wrap gap-1.5">
          {REPORT_REASON_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setReason(option.id)}
              className={`rounded-lg border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                reason === option.id ? 'border-rose-300/55 bg-rose-400/20 text-rose-100' : 'border-white/10 bg-white/5 text-white/45 hover:text-white'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <textarea
          value={explanation}
          onChange={(event) => setExplanation(event.target.value.slice(0, 4000))}
          rows={4}
          maxLength={4000}
          placeholder="Describe el problema con detalle…"
          className="w-full resize-none rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] text-white outline-none placeholder:text-white/25 focus:border-rose-300/50"
        />
        <input
          value={evidence}
          onChange={(event) => setEvidence(event.target.value.slice(0, 500))}
          maxLength={500}
          placeholder="URL de evidencia (opcional) — https://…"
          className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[10px] text-white outline-none placeholder:text-white/25 focus:border-rose-300/50"
        />
        <div className="flex items-center justify-between text-[8px] font-bold uppercase tracking-widest text-white/30">
          <span>{explanation.trim().length}/10 mínimo · máx. 4000</span>
          {error && <span className="text-rose-300 normal-case tracking-normal">{error}</span>}
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-xl border border-white/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/60">Cancelar</button>
        <button
          type="button"
          disabled={!canSend}
          onClick={() => void submit()}
          className="rounded-xl border border-rose-300/50 bg-rose-500/25 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-rose-50 transition hover:bg-rose-500/35 disabled:opacity-35"
        >
          {busy ? 'Enviando…' : 'Enviar denuncia'}
        </button>
      </div>
    </ShopModalShell>
  );
}

export function ShopItemActionsMenu({
  item,
  onInfo,
  buttonClassName,
  align = 'center',
}: {
  item: Pick<ShopItem, 'id' | 'slug' | 'name' | 'publisher' | 'author'>;
  onInfo: () => void;
  buttonClassName?: string;
  align?: 'center' | 'right';
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [reportMode, setReportMode] = useState<'item' | 'account' | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  const [followBusy, setFollowBusy] = useState<string | null>(null);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const close = useCallback(() => setOpen(false), []);
  const portal = usePortalAnchor(open, anchorRef, close);

  const follow = async (creator: ShopCreator | null | undefined, label: string) => {
    if (!creator?.id) {
      toast('Este creador no tiene un perfil público para seguir.', 'error');
      return;
    }
    setFollowBusy(creator.id);
    try {
      await followUser(creator.id, true);
      toast(`Ahora sigues a ${label}.`, 'success');
      setOpen(false);
    } catch (cause) {
      const code = (cause as Error & { code?: string }).code ?? '';
      toast(
        code === 'self_follow' ? 'No puedes seguirte a ti mismo.'
          : code === 'bot_account_restricted' ? 'Las cuentas oficiales no admiten seguidores.'
            : code === 'unauthorized' ? 'Inicia sesión para seguir creadores.'
              : 'No se pudo seguir al creador.',
        'error',
      );
    } finally {
      setFollowBusy(null);
    }
  };

  const creators: Array<{ role: 'publisher' | 'author'; label: string; creator: ShopCreator | null | undefined }> = [
    { role: 'publisher', label: 'publicador', creator: item.publisher },
    { role: 'author', label: 'autor', creator: item.author },
  ];
  const rowClass = 'flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[9px] font-bold uppercase tracking-widest text-white/65 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-40';

  return (
    <div ref={anchorRef} className={align === 'center' ? 'flex justify-center' : 'relative'}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Más opciones de ${item.name}`}
        title="Más opciones"
        onClick={() => setOpen((prev) => !prev)}
        className={buttonClassName ?? 'grid h-7 w-7 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-white/45 transition hover:border-white/25 hover:text-white'}
      >
        <DotsIcon size={15} />
      </button>
      {portal && createPortal(
        <div data-shop-portal-panel role="menu" className="max-h-[70vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#0a0a14] p-1.5 shadow-2xl" style={portal.style}>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onInfo();
            }}
            className={rowClass}
          >
            <InfoCircleIcon size={13} /> Información
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void (async () => {
                try {
                  await navigator.clipboard.writeText(String(item.id));
                  toast(`ID copiado: ${item.id}`, 'success');
                } catch {
                  toast(`ID del objeto: ${item.id}`, 'success');
                }
              })();
            }}
            className={rowClass}
          >
            <CopyIcon size={13} /> Copiar ID
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setShareTarget({
                title: `${item.name} · Twangies`,
                text: `Mira este artículo de MuzicMania: ${item.name}.`,
                url: `${window.location.origin}/shop?item=${encodeURIComponent(item.slug)}`,
              });
            }}
            className={rowClass}
          >
            <ShareIcon size={13} /> Compartir artículo
          </button>
          <div className="my-1 h-px bg-white/5" />
          {creators.map(({ role, label, creator }) => (
            <React.Fragment key={role}>
              {creator && (
                <>
                  <p className="px-2.5 pt-1.5 text-[7px] font-black uppercase tracking-[0.25em] text-white/25">
                    {role === 'publisher' ? 'Publicador' : 'Autor'} · {creator.name}
                  </p>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={followBusy !== null || !creator.id}
                    onClick={() => void follow(creator, creator.name)}
                    className={rowClass}
                  >
                    <FollowIcon size={13} /> {followBusy === creator.id ? 'Siguiendo…' : `Seguir ${label}`}
                  </button>
                  <Link
                    href={creatorHref(creator)}
                    prefetch={false}
                    role="menuitem"
                    onClick={() => setOpen(false)}
                    className={rowClass}
                  >
                    <UserIcon size={13} /> Ver perfil del {label}
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      setShareTarget({
                        title: `${creator.name} · MuzicMania`,
                        text: `Mira el perfil de ${label} de ${creator.name} en MuzicMania.`,
                        url: `${window.location.origin}${creatorHref(creator)}`,
                      });
                    }}
                    className={rowClass}
                  >
                    <ShareIcon size={13} /> Compartir perfil del {label}
                  </button>
                </>
              )}
            </React.Fragment>
          ))}
          <div className="my-1 h-px bg-white/5" />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setReportMode('item');
            }}
            className={`${rowClass} text-rose-200/80 hover:text-rose-100`}
          >
            <FlagIcon size={13} /> Denunciar artículo
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setReportMode('account');
            }}
            className={`${rowClass} text-rose-200/80 hover:text-rose-100`}
          >
            <ShieldIcon size={13} /> Denunciar cuentas
          </button>
        </div>,
        shopPortalRoot(),
      )}
      {reportMode && <ReportModal mode={reportMode} item={item} onClose={() => setReportMode(null)} />}
      <ShareModal target={shareTarget} onClose={() => setShareTarget(null)} />
    </div>
  );
}

export function CreatorLineIcons() {
  return null;
}
