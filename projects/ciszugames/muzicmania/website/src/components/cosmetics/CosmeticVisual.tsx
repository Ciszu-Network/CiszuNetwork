'use client';

import React, { useId } from 'react';
import { ProfileFrame, ProfileName, getProfileTitle } from '@ciszu/ui';
import { getArrowSkinVisual } from '@/lib/arrowSkins';
import { getTailSkinVisual } from '@/lib/tailSkins';
import { resolvePaletteColor, tailAssetId, type SkinPalette } from '@/lib/skinPalettes';
import { getParticleSkinVisual } from '@/lib/particleSkins';
import { useAppStore } from '@/store/useAppStore';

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
  tail_skin: { label: 'Estelas', color: '#2dd4bf' },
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
  'tail_skin',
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
  tail_skin: ['#22d3ee', '#a855f7', '#ff33cc'],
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

function arrowPath(shape: string): string {
  if (shape === 'wing') return 'M0 -14 L12 -1 L8 1 L4 0 L4 13 L-4 13 L-4 0 L-8 1 L-12 -1 Z';
  if (shape === 'diamond') return 'M0 -14 L8 -2 L3 14 L0 9 L-3 14 L-8 -2 Z';
  if (shape === 'shard') return 'M0 -14 L7 -3 L4 0 L6 13 L2 9 L0 13 L-2 9 L-6 13 L-4 0 L-7 -3 Z';
  if (shape === 'rounded') return 'M0 -14 Q11 -3 9 4 Q8 8 4 6 L4 13 Q0 15 -4 13 L-4 6 Q-8 8 -9 4 Q-11 -3 0 -14 Z';
  if (shape === 'star') {
    const points: string[] = [];
    for (let i = 0; i < 16; i += 1) {
      const angle = (Math.PI / 8) * i - Math.PI / 2;
      const radius = i % 2 === 0 ? 14 : 9;
      const x = (Math.cos(angle) * radius).toFixed(2);
      const y = (Math.sin(angle) * radius + 1).toFixed(2);
      points.push(`${i === 0 ? 'M' : 'L'}${x} ${y}`);
    }
    return `${points.join(' ')} Z`;
  }
  return 'M0 -13 L12 6 L4.5 6 L4.5 14 L-4.5 14 L-4.5 6 L-12 6 Z';
}

export function CosmeticVisual({ item, compact = false, previewName, palette }: { item: CosmeticLike; compact?: boolean; previewName?: string | null; palette?: SkinPalette | null }) {
  const gradientId = `cosmetic-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const accountName = useAppStore((state: { user?: { display_name?: string; username?: string } | null }) => state.user?.display_name || state.user?.username || 'Tu Nombre');
  const accountAvatar = useAppStore((state: { user?: { avatar_url?: string | null } | null }) => state.user?.avatar_url ?? null);
  const displayName = (previewName && previewName.trim()) || accountName;
  const { category, asset_key, metadata } = item;
  const baseColors = cosmeticColors(item);
  const [c1, c2 = c1, c3 = c1, c4 = c2] = baseColors;

  if (category === 'arrow_skin') {
    const visual = getArrowSkinVisual(asset_key, palette);
    const [a1, a2 = a1, a3 = a1] = visual.colors.length >= 3 ? visual.colors : baseColors;
    const d = arrowPath(visual.shape);
    return (
      <svg viewBox="0 0 120 80" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={a1} />
            <stop offset="55%" stopColor={a2} />
            <stop offset="100%" stopColor={a3} />
          </linearGradient>
        </defs>
        <circle cx="60" cy="42" r="32" fill={visual.glow} opacity=".14" />
        {[
          { x: 42, y: 22, rotate: -90 },
          { x: 42, y: 60, rotate: 90 },
          { x: 19, y: 42, rotate: 180 },
          { x: 62, y: 42, rotate: 0 },
        ].map((arrow, index) => (
          <g key={index} transform={`translate(${arrow.x} ${arrow.y}) rotate(${arrow.rotate}) scale(.82)`}>
            {visual.doubleOutline && (
              <path d={d} fill="none" stroke={a3} strokeOpacity=".7" strokeWidth="3" transform="scale(1.15)" />
            )}
            <path
              d={d}
              fill={`url(#${gradientId})`}
              stroke={index === 0 ? '#ffffff' : visual.glow}
              strokeOpacity=".65"
              strokeWidth="1.6"
              style={{ filter: `drop-shadow(0 0 5px ${visual.glow})` }}
            />
            {visual.innerGlow && <path d={d} fill="none" stroke={a3} strokeOpacity=".75" strokeWidth="1.2" transform="scale(.55)" />}
          </g>
        ))}
        <circle cx="97" cy="18" r="2.6" fill={a3} opacity=".9" />
        <circle cx="103" cy="35" r="1.6" fill={a1} opacity=".75" />
      </svg>
    );
  }

  if (category === 'tail_skin') {
    const visual = getTailSkinVisual(asset_key, palette);
    const [t1, t2 = t1, t3 = t1] = visual.colors.length >= 3 ? visual.colors : baseColors;
    return (
      <svg viewBox="0 0 120 80" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor={t1} />
            <stop offset="55%" stopColor={t2} stopOpacity=".72" />
            <stop offset="100%" stopColor={t3} stopOpacity=".18" />
          </linearGradient>
        </defs>
        <circle cx="60" cy="40" r="30" fill={visual.glow} opacity=".12" />
        <rect x="42" y="10" width="36" height="60" rx="10" fill={`url(#${gradientId})`} stroke={t3} strokeOpacity=".75" strokeWidth="1.5" />
        <rect x="52" y="18" width="16" height="44" rx="6" fill="none" stroke="#ffffff" strokeOpacity=".35" strokeWidth="1" />
        {visual.pattern === 'stripes' && [26, 38, 50, 62].map((y) => <rect key={y} x="42" y={y} width="36" height="2.4" fill={`#000000`} opacity=".22" />)}
        {visual.pattern === 'crystal' && [24, 42, 58].map((y, i) => <polygon key={y} points={`60,${y - 8} ${68 - i * 2},${y} 60,${y + 8} ${52 + i * 2},${y}`} fill="#ffffff" opacity=".22" />)}
        {visual.pattern === 'stars' && [[50, 22], [68, 36], [56, 54], [72, 62]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={2.4 - i * 0.25} fill="#ffffff" opacity=".75" />)}
        {visual.pattern === 'ribbon' && <path d="M48 14 C62 28 46 42 62 66" fill="none" stroke="#ffffff" strokeOpacity=".4" strokeWidth="2.5" strokeLinecap="round" />}
      </svg>
    );
  }

  if (category === 'particle_skin') {
    const visual = getParticleSkinVisual(asset_key, palette);
    const particleColors = visual.colors.length > 0 ? visual.colors : baseColors.map((color) => resolvePaletteColor(color, palette));
    const shape = String(metadata?.shape ?? visual.shape ?? 'circle');
    return <ParticlePreview colors={particleColors} shape={shape} />;
  }

  if (category === 'profile_frame') {
    const frameId = String(metadata?.frame_id ?? asset_key);
    const size = compact ? 48 : 68;
    return (
      <div className="flex h-full w-full items-center justify-center" aria-hidden="true">
        <ProfileFrame frame={frameId} padding={compact ? 3 : 4}>
          <span
            className="relative flex items-center justify-center overflow-hidden rounded-full font-header font-black text-white"
            style={{
              width: size,
              height: size,
              fontSize: compact ? 18 : 26,
              background: `radial-gradient(circle at 30% 25%, ${c1}55, #05050c 72%)`,
            }}
          >
            {accountAvatar ? (
              <img src={accountAvatar} alt="" className="h-full w-full object-cover" />
            ) : (
              displayName.charAt(0).toUpperCase()
            )}
          </span>
        </ProfileFrame>
      </div>
    );
  }

  if (category === 'bundle') {
    const meta = (metadata ?? {}) as Record<string, unknown>;
    const components = Array.isArray(meta.components) ? meta.components as Array<Record<string, unknown>> : [];
    const componentKey = (kind: string) => {
      const match = components.find((entry) => entry && entry.category === kind && typeof entry.asset_key === 'string');
      return typeof match?.asset_key === 'string' ? match.asset_key : '';
    };
    const arrowKey = componentKey('arrow_skin')
      || (typeof meta.arrow_asset === 'string' ? meta.arrow_asset : '')
      || (typeof meta.arrowAsset === 'string' ? meta.arrowAsset : '')
      || asset_key;
    const tailKey = componentKey('tail_skin')
      || (typeof meta.tail_asset === 'string' ? meta.tail_asset : '')
      || (typeof meta.tailAsset === 'string' ? meta.tailAsset : '')
      || tailAssetId(arrowKey);
    const arrowVisual = getArrowSkinVisual(arrowKey);
    const tailVisual = getTailSkinVisual(tailKey);
    const [a1, a2 = a1, a3 = a1] = arrowVisual.colors.length > 0 ? arrowVisual.colors : baseColors;
    const [t1, t2 = t1, t3 = t1] = tailVisual.colors.length > 0 ? tailVisual.colors : baseColors;
    const d = arrowPath(arrowVisual.shape);
    return (
      <svg viewBox="0 0 120 80" className="h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id={`${gradientId}-arrow`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={a1} /><stop offset="55%" stopColor={a2} /><stop offset="100%" stopColor={a3} />
          </linearGradient>
          <linearGradient id={`${gradientId}-tail`} x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor={t1} /><stop offset="55%" stopColor={t2} stopOpacity=".75" /><stop offset="100%" stopColor={t3} stopOpacity=".2" />
          </linearGradient>
        </defs>
        <rect x="6" y="8" width="48" height="64" rx="12" fill="#ffffff" fillOpacity=".03" stroke="#ffffff" strokeOpacity=".08" />
        <rect x="66" y="8" width="48" height="64" rx="12" fill="#ffffff" fillOpacity=".03" stroke="#ffffff" strokeOpacity=".08" />
        <rect x="82" y="16" width="16" height="48" rx="6" fill={`url(#${gradientId}-tail)`} stroke={t3} strokeOpacity=".7" strokeWidth="1.2" />
        {tailVisual.pattern === 'stripes' && [24, 36, 48, 60].map((y) => <rect key={y} x="82" y={y} width="16" height="1.8" fill="#000" opacity=".25" />)}
        {tailVisual.pattern === 'crystal' && [28, 42, 56].map((y) => <polygon key={y} points={`90,${y - 6} 96,${y} 90,${y + 6} 84,${y}`} fill="#fff" opacity=".25" />)}
        {tailVisual.pattern === 'stars' && [[86, 26], [94, 40], [88, 54]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.8" fill="#fff" opacity=".8" />)}
        <g transform="translate(30 40) scale(1.15)">
          <path d={d} fill={`url(#${gradientId}-arrow)`} stroke={arrowVisual.glow} strokeOpacity=".7" strokeWidth="1.4" />
          {arrowVisual.innerGlow && <path d={d} fill="none" stroke={a3} strokeOpacity=".7" strokeWidth="1" transform="scale(.55)" />}
        </g>
        <circle cx="106" cy="17" r="2" fill={a3} />
        <circle cx="16" cy="63" r="2" fill={t3} />
      </svg>
    );
  }

  if (category === 'title') {
    const candidates = [metadata?.frame_id, asset_key, item.slug, item.id].filter((value): value is string => typeof value === 'string' && value.length > 0);
    const def = candidates.map((value) => getProfileTitle(value)).find(Boolean);
    const titleId = def?.id ?? String(metadata?.frame_id ?? asset_key);
    const animatedPreview = Boolean(metadata?.animated ?? def?.animated ?? true);
    // El título es la skin del nombre: se previsualiza con el nombre real del usuario.
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1 overflow-hidden px-2" aria-hidden="true">
        <ProfileName
          name={displayName}
          title={titleId}
          animated={animatedPreview}
          as="span"
          className="block max-w-full truncate font-header text-lg font-black uppercase italic leading-none tracking-tight"
        />
        {def && (
          <span className="max-w-full truncate text-[6px] font-black uppercase tracking-widest text-white/45">{def.label}</span>
        )}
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
    const isWishTicket = type === 'wish_ticket';
    const isTrialTicket = type === 'trial_ticket';
    const minutes = Number(metadata?.duration_minutes ?? 0);
    const durationLabel = minutes >= 60 ? `${Math.round(minutes / 60)}h` : minutes > 0 ? `${minutes} min` : '';
    if (isWishTicket || isTrialTicket) {
      const ticketGradientId = `${gradientId}-ticket`;
      const ticketColors = isWishTicket ? ['#f0abfc', '#facc15', '#22d3ee', '#f472b6'] : ['#38bdf8', '#a855f7', '#f472b6'];
      return (
        <div className="flex h-full w-full items-center justify-center" aria-hidden="true">
          <div className="relative">
            <svg viewBox="0 0 120 80" className="h-20 w-28 overflow-visible">
              <defs>
                <linearGradient id={ticketGradientId} x1="0" y1="0" x2="1" y2="1">
                  {ticketColors.map((color, index) => (
                    <stop key={color} offset={`${(index / Math.max(1, ticketColors.length - 1)) * 100}%`} stopColor={color} />
                  ))}
                </linearGradient>
              </defs>
              <circle cx="60" cy="40" r="34" fill={`url(#${ticketGradientId})`} opacity=".16" />
              <g transform="rotate(-7 60 40)" style={{ filter: `drop-shadow(0 0 9px ${ticketColors[0]})` }}>
                <path d="M18 24h72a8 8 0 0 1 8 8v5a7 7 0 0 0 0 14v5a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8v-5a7 7 0 0 0 0-14v-5a8 8 0 0 1 8-8Z" fill={`url(#${ticketGradientId})`} stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
                <path d="M36 24v40" stroke="#fff" strokeOpacity=".55" strokeWidth="2" strokeDasharray="4 4" />
                <path d="M10 24v40" stroke="#000" strokeOpacity=".1" strokeWidth="4" />
                {isWishTicket ? (
                  <>
                    <path d="m66 30 4.2 8.6 9.4 1.4-6.8 6.6 1.6 9.4-8.4-4.4-8.4 4.4 1.6-9.4-6.8-6.6 9.4-1.4L66 30Z" fill="#fff" fillOpacity=".95" />
                    <path d="M66 35.5v8M66 49.5h.01" stroke="#a855f7" strokeWidth="2.4" strokeLinecap="round" />
                  </>
                ) : (
                  <>
                    <circle cx="66" cy="40" r="11" fill="none" stroke="#fff" strokeWidth="3" />
                    <path d="M66 34v6l4 2.5" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
                  </>
                )}
              </g>
            </svg>
            <span className="absolute -right-2 -top-2 rounded-full border border-white/40 bg-black/65 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white backdrop-blur-md">
              {isWishTicket ? '24 h' : '+12 h'}
            </span>
          </div>
        </div>
      );
    }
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
