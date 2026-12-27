'use client';

import React, { useId } from 'react';
import { ProfileFrame, ProfileTitle, getProfileTitle } from '@ciszu/ui';

export interface CosmeticLike {
  id: string;
  slug?: string;
  name: string;
  category: string;
  asset_key: string;
  metadata?: Record<string, unknown> | null;
}

export const COSMETIC_CATEGORY_META: Record<string, { label: string; color: string }> = {
  arrow_skin: { label: 'Arrow Skins', color: '#22d3ee' },
  particle_skin: { label: 'Partículas', color: '#a855f7' },
  character_skin: { label: 'Personajes', color: '#f472b6' },
  profile_frame: { label: 'Marcos', color: '#38bdf8' },
  profile_banner: { label: 'Banners', color: '#60a5fa' },
  title: { label: 'Títulos', color: '#facc15' },
  bundle: { label: 'Bundles', color: '#34d399' },
  booster: { label: 'Potenciadores', color: '#fb923c' },
};

export const COSMETIC_CATEGORY_ORDER = [
  'arrow_skin',
  'particle_skin',
  'profile_frame',
  'title',
  'character_skin',
  'profile_banner',
  'bundle',
  'booster',
] as const;

export const COSMETIC_RARITY_META: Record<string, { label: string; weight: number; color: string }> = {
  common: { label: 'Común', weight: 1, color: '#94a3b8' },
  rare: { label: 'Raro', weight: 2, color: '#38bdf8' },
  epic: { label: 'Épico', weight: 3, color: '#c084fc' },
  legendary: { label: 'Legendario', weight: 4, color: '#fbbf24' },
};

const FALLBACK_COLORS: Record<string, string[]> = {
  arrow_skin: ['#22d3ee', '#a855f7', '#ff33cc'],
  particle_skin: ['#a855f7', '#22d3ee', '#ff33cc'],
  character_skin: ['#ff33cc', '#22d3ee'],
  profile_frame: ['#38bdf8', '#a855f7', '#f472b6'],
  profile_banner: ['#60a5fa', '#a855f7'],
  title: ['#facc15', '#f97316'],
  bundle: ['#34d399', '#22d3ee'],
  booster: ['#fb923c', '#f43f5e'],
};

export function cosmeticColors(item: Pick<CosmeticLike, 'category' | 'metadata'>): string[] {
  const metaColors = Array.isArray(item.metadata?.colors)
    ? (item.metadata?.colors as unknown[]).filter((color): color is string => typeof color === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(color))
    : [];
  if (metaColors.length > 0) return metaColors;
  return FALLBACK_COLORS[item.category] ?? FALLBACK_COLORS.bundle;
}

export function boosterTypeOf(item: Pick<CosmeticLike, 'asset_key' | 'metadata'>): string {
  const raw = String(item.metadata?.booster_type ?? '').toLowerCase();
  if (raw) return raw;
  if (item.asset_key === 'streak_protector') return 'protector';
  if (item.asset_key === 'streak_reactivator') return 'reactivator';
  if (item.asset_key.startsWith('xp_booster')) return 'xp_booster';
  return 'booster';
}

export function isXpBooster(item: Pick<CosmeticLike, 'asset_key' | 'metadata'>): boolean {
  return boosterTypeOf(item) === 'xp_booster';
}

function ParticlePreview({ colors, shape }: { colors: string[]; shape: string }) {
  const [c1, c2 = c1, c3 = c1, c4 = c2] = colors;
  const dots = [
    { x: 28, y: 28, r: 5, c: c1, shape },
    { x: 56, y: 18, r: 4, c: c2, shape },
    { x: 84, y: 30, r: 6, c: c3, shape },
    { x: 44, y: 50, r: 4.5, c: c2, shape },
    { x: 72, y: 56, r: 5, c: c4, shape },
    { x: 24, y: 58, r: 3.2, c: c3, shape },
    { x: 98, y: 56, r: 3, c: c2, shape },
    { x: 60, y: 36, r: 2.4, c: '#fff', shape: 'spark' },
  ];
  return (
    <svg viewBox="0 0 120 80" className="h-full w-full" aria-hidden="true">
      {dots.map((dot, index) => {
        if (dot.shape === 'star') {
          return (
            <polygon
              key={index}
              points="0,-9 2.6,-2.6 9,0 2.6,2.6 0,9 -2.6,2.6 -9,0 -2.6,-2.6"
              fill={dot.c}
              opacity={0.92 - index * 0.04}
              transform={`translate(${dot.x} ${dot.y}) scale(${dot.r / 5})`}
            />
          );
        }
        if (dot.shape === 'diamond') {
          return (
            <polygon
              key={index}
              points="0,-8 5,0 0,8 -5,0"
              fill={dot.c}
              opacity={0.92 - index * 0.04}
              transform={`translate(${dot.x} ${dot.y}) scale(${dot.r / 4.5})`}
            />
          );
        }
        if (dot.shape === 'confetti') {
          return (
            <rect
              key={index}
              x={dot.x - dot.r}
              y={dot.y - dot.r * 0.45}
              width={dot.r * 2.2}
              height={dot.r * 0.9}
              rx={1}
              fill={dot.c}
              opacity={0.95 - index * 0.04}
              transform={`rotate(${index * 28 - 30} ${dot.x} ${dot.y})`}
            />
          );
        }
        if (dot.shape === 'spark') {
          return (
            <polygon
              key={index}
              points="0,-9 1.8,-1.8 9,0 1.8,1.8 0,9 -1.8,1.8 -9,0 -1.8,-1.8"
              fill={dot.c}
              opacity={0.9}
              transform={`translate(${dot.x} ${dot.y})`}
            />
          );
        }
        return <circle key={index} cx={dot.x} cy={dot.y} r={dot.r} fill={dot.c} opacity={0.9 - index * 0.05} />;
      })}
      <path d="M60 34l5 10 10 5-10 5-5 10-5-10-10-5 10-5 5-10z" fill="none" stroke={c1} strokeWidth="1.4" opacity=".7" />
    </svg>
  );
}

export function CosmeticVisual({ item, compact = false }: { item: CosmeticLike; compact?: boolean }) {
  const gradientId = `cosmetic-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { category, asset_key, metadata } = item;
  const colors = cosmeticColors(item);
  const [c1, c2 = c1, c3 = c1, c4 = c2] = colors;

  if (category === 'arrow_skin') {
    return (
      <svg viewBox="0 0 120 80" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={c1} />
            <stop offset="55%" stopColor={c2} />
            <stop offset="100%" stopColor={c3} />
          </linearGradient>
        </defs>
        <circle cx="60" cy="42" r="30" fill={c1} opacity=".08" />
        {[
          { x: 44, y: 22, rotate: -90 },
          { x: 44, y: 58, rotate: 90 },
          { x: 20, y: 42, rotate: 180 },
          { x: 66, y: 42, rotate: 0 },
        ].map((arrow, index) => (
          <g key={index} transform={`translate(${arrow.x} ${arrow.y}) rotate(${arrow.rotate})`}>
            <path
              d="M0 -13 L12 6 L4.5 6 L4.5 14 L-4.5 14 L-4.5 6 L-12 6 Z"
              fill={`url(#${gradientId})`}
              stroke={index === 0 ? '#ffffff' : c2}
              strokeOpacity=".5"
              strokeWidth="1.2"
              style={{ filter: `drop-shadow(0 0 4px ${c1})` }}
            />
          </g>
        ))}
        <circle cx="94" cy="18" r="2.4" fill={c4} opacity=".85" />
        <circle cx="100" cy="34" r="1.5" fill={c2} opacity=".7" />
      </svg>
    );
  }

  if (category === 'particle_skin') {
    const shape = String(metadata?.shape ?? 'circle');
    return <ParticlePreview colors={colors} shape={shape} />;
  }

  if (category === 'profile_frame') {
    const frameId = String(metadata?.frame_id ?? asset_key);
    return (
      <div className="flex h-full w-full items-center justify-center" aria-hidden="true">
        <ProfileFrame frame={frameId} padding={compact ? 3 : 4}>
          <span
            className="flex items-center justify-center rounded-full font-header font-black text-white"
            style={{
              width: compact ? 48 : 68,
              height: compact ? 48 : 68,
              fontSize: compact ? 18 : 26,
              background: `radial-gradient(circle at 30% 25%, ${c1}55, #05050c 72%)`,
            }}
          >
            ★
          </span>
        </ProfileFrame>
      </div>
    );
  }

  if (category === 'title') {
    const titleId = String(metadata?.frame_id ?? asset_key);
    const known = getProfileTitle(titleId);
    if (known) {
      return (
        <div className="flex h-full w-full items-center justify-center px-2" aria-hidden="true">
          <ProfileTitle title={titleId} size="lg" className="scale-[0.92] whitespace-normal text-center" />
        </div>
      );
    }
    return (
      <div className="flex h-full w-full items-center justify-center px-2" aria-hidden="true">
        <span
          className="max-w-full truncate rounded-full border px-4 py-1.5 font-header text-base font-black uppercase italic tracking-tight"
          style={{ color: c1, borderColor: `${c2}88`, background: `linear-gradient(120deg, ${c1}22, ${c2}12)` }}
        >
          {item.name}
        </span>
      </div>
    );
  }

  if (category === 'character_skin') {
    return (
      <svg viewBox="0 0 120 80" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={c1} />
            <stop offset="100%" stopColor={c2} />
          </linearGradient>
        </defs>
        <circle cx="60" cy="28" r="14" fill={`url(#${gradientId})`} stroke="#fff" strokeOpacity=".35" />
        <path d="M30 74c0-18 13-30 30-30s30 12 30 30" fill={`url(#${gradientId})`} opacity=".85" stroke="#fff" strokeOpacity=".2" />
        <path d="M48 26h24" stroke="#fff" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }

  if (category === 'profile_banner') {
    return (
      <div className="flex h-full w-full items-center justify-center p-3" aria-hidden="true">
        <div className="relative h-full w-full overflow-hidden rounded-lg border border-white/15" style={{ background: `linear-gradient(120deg, ${c1}, ${c2})` }}>
          <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'radial-gradient(circle at 20% 30%, #fff 0, transparent 35%), radial-gradient(circle at 80% 70%, #fff 0, transparent 30%)' }} />
          <span className="absolute left-2 top-2 h-2 w-10 rounded-full bg-white/60" />
          <span className="absolute bottom-2 left-2 h-1.5 w-16 rounded-full bg-black/30" />
        </div>
      </div>
    );
  }

  if (category === 'booster') {
    const type = boosterTypeOf(item);
    const isXp = type === 'xp_booster';
    const isProtector = type === 'protector';
    const minutes = Number(metadata?.duration_minutes ?? 0);
    const durationLabel = minutes >= 60 ? `${Math.round(minutes / 60)}h` : minutes > 0 ? `${minutes} min` : '';
    return (
      <div className="flex h-full w-full items-center justify-center" aria-hidden="true">
        <div className="relative">
          <div
            className="grid h-16 w-16 place-items-center rounded-2xl border"
            style={{ borderColor: `${c1}88`, background: `linear-gradient(145deg, ${c1}33, ${c2}18)`, color: c1, boxShadow: `0 0 28px -10px ${c1}` }}
          >
            {isXp ? (
              <svg viewBox="0 0 24 24" width={32} height={32} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2z" />
              </svg>
            ) : isProtector ? (
              <svg viewBox="0 0 24 24" width={32} height={32} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="M12 8v6M9.5 11h5" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" width={32} height={32} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
                <path d="M12 16v3M10.5 17.5h3" />
              </svg>
            )}
          </div>
          {isXp && (
            <span className="absolute -right-3 -top-2 rounded-full border border-amber-300/70 bg-amber-300 px-1.5 py-0.5 text-[7px] font-black uppercase tracking-wider text-black shadow-lg">
              x2 {durationLabel || 'EXP'}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center" aria-hidden="true">
      <div className="grid h-16 w-16 place-items-center rounded-2xl border border-white/15" style={{ background: `linear-gradient(145deg, ${c1}33, ${c2}18)`, color: c1 }}>
        <svg viewBox="0 0 24 24" width={32} height={32} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="8" width="18" height="13" rx="2" />
          <path d="M12 8v13M3 12h18M12 8c-2.2 0-4-1.2-4-2.8S9.6 2 12 4.6C14.4 2 16 3.6 16 5.2S14.2 8 12 8z" />
        </svg>
      </div>
    </div>
  );
}
