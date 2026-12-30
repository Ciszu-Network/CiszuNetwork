'use client';

import type { CSSProperties } from 'react';
import { resolveAssetPath } from '@ciszunetwork/cdn';
import { motion } from 'framer-motion';
import type { StageTheme } from '@/lib/stageThemes';
import { useAppStore } from '@/store/useAppStore';
import { useSeason } from '@/components/season/SeasonProvider';
import SeasonLogotype from '@/components/brand/SeasonLogotype';

const ISOTYPE_SVG = resolveAssetPath('projects/muzicmania/content/logos/images/not-outline/isotype/color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.svg');
const LOGOTYPE_SVG = resolveAssetPath('projects/muzicmania/content/logos/images/not-outline/logotype/gradient/color/muzicmania_logotipo_degradado_color.svg');

function gradientMaskStyle(theme: StageTheme, variant: 'isotipo' | 'logotipo', opacity = 1): CSSProperties {
  const url = variant === 'isotipo' ? ISOTYPE_SVG : LOGOTYPE_SVG;
  return {
    display: 'inline-block',
    aspectRatio: variant === 'isotipo' ? '1 / 1' : '5 / 1',
    // El isotipo nunca se usa en degradado: color sólido del tema. El logotipo
    // mantiene el degradado direccional propio de cada stage.
    backgroundImage: variant === 'isotipo'
      ? (theme.logo.stops[0] ?? '#a855f7')
      : `linear-gradient(${theme.logo.angle}deg, ${theme.logo.stops.join(', ')})`,
    WebkitMaskImage: `url("${url}")`,
    maskImage: `url("${url}")`,
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskSize: 'contain',
    maskSize: 'contain',
    WebkitMaskPosition: 'center',
    maskPosition: 'center',
    opacity,
    filter: `drop-shadow(0 0 18px ${theme.background.accent}55)`,
    flexShrink: 0,
  };
}

/** Logotipo MuzicMania con gradiente y dirección propios de cada stage. */
export function GradientLogo({
  theme,
  variant = 'logotipo',
  className = '',
  style,
  opacity = 1,
  priority = false,
}: {
  theme: StageTheme;
  variant?: 'isotipo' | 'logotipo';
  className?: string;
  style?: CSSProperties;
  opacity?: number;
  priority?: boolean;
}) {
  const { data, decorationsOn } = useSeason();
  const seasonalSlug = variant === 'logotipo' && decorationsOn ? data?.season?.slug : null;
  if (seasonalSlug) {
    return (
      <SeasonLogotype
        alt=""
        width={600}
        height={120}
        slug={seasonalSlug}
        priority={priority}
        className={`${className} h-auto object-contain`}
        style={{ ...style, opacity }}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={className}
      style={{ ...gradientMaskStyle(theme, variant, opacity), ...style }}
    />
  );
}

function patternStyle(theme: StageTheme): CSSProperties | null {
  const { background: bg } = theme;
  const accentA = bg.grid;
  switch (bg.pattern) {
    case 'sunrays':
      return {
        backgroundImage: `repeating-conic-gradient(from -12deg at 50% 108%, ${accentA} 0deg 3deg, transparent 3deg 12deg)`,
        opacity: 0.55,
        maskImage: 'linear-gradient(to top, #000 0%, transparent 72%)',
        WebkitMaskImage: 'linear-gradient(to top, #000 0%, transparent 72%)',
      };
    case 'grid':
      return {
        backgroundImage: `linear-gradient(${accentA} 1px, transparent 1px), linear-gradient(90deg, ${accentA} 1px, transparent 1px)`,
        backgroundSize: '54px 54px',
        maskImage: 'linear-gradient(to bottom, transparent, #000 15%, #000 85%, transparent)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 15%, #000 85%, transparent)',
        opacity: 0.7,
      };
    case 'diagonal':
      return {
        backgroundImage: `repeating-linear-gradient(115deg, ${accentA} 0 2px, transparent 2px 26px), repeating-linear-gradient(25deg, ${accentA} 0 1px, transparent 1px 38px)`,
        opacity: 0.45,
      };
    case 'blueprint':
      return {
        backgroundImage: `linear-gradient(${accentA} 1px, transparent 1px), linear-gradient(90deg, ${accentA} 1px, transparent 1px), radial-gradient(circle at 20% 30%, ${bg.orb1}, transparent 45%)`,
        backgroundSize: '28px 28px, 28px 28px, 100% 100%',
        opacity: 0.65,
      };
    case 'bokeh':
      return {
        backgroundImage: `radial-gradient(circle at 18% 24%, ${bg.orb2} 0 4%, transparent 4.5%), radial-gradient(circle at 78% 18%, ${bg.orb1} 0 3%, transparent 3.5%), radial-gradient(circle at 62% 74%, ${bg.orb3} 0 6%, transparent 6.5%), radial-gradient(circle at 28% 78%, ${bg.orb2} 0 2.5%, transparent 3%)`,
        backgroundSize: '420px 420px, 520px 520px, 600px 600px, 380px 380px',
        opacity: 0.8,
      };
    case 'starfall':
      return {
        backgroundImage: `radial-gradient(circle at 12% 18%, #fff 0 1px, transparent 1.5px), radial-gradient(circle at 34% 62%, ${bg.accent} 0 1.5px, transparent 2px), radial-gradient(circle at 58% 26%, #fff 0 1px, transparent 1.5px), radial-gradient(circle at 76% 72%, ${bg.accent} 0 2px, transparent 2.5px), radial-gradient(circle at 88% 34%, #fff 0 1px, transparent 1.5px), repeating-linear-gradient(160deg, transparent 0 44px, ${bg.grid} 44px 46px)`,
        backgroundSize: '220px 220px, 260px 260px, 300px 300px, 340px 340px, 240px 240px, 100% 100%',
        opacity: 0.75,
      };
    case 'moon':
      return {
        backgroundImage: `radial-gradient(circle at 76% 20%, ${bg.accent}33 0 7%, transparent 7.5%), radial-gradient(circle at 76% 20%, ${bg.accent}22 0 12%, transparent 12.5%), radial-gradient(circle at 22% 80%, ${bg.orb3} 0 3%, transparent 3.5%), radial-gradient(circle at 48% 42%, #fff 0 1px, transparent 1.5px)`,
        backgroundSize: '100% 100%, 100% 100%, 100% 100%, 260px 260px',
        opacity: 0.75,
      };
    case 'glass':
      return {
        backgroundImage: `radial-gradient(circle at 50% 46%, transparent 0 18%, ${bg.grid} 18.2% 18.5%, transparent 18.7% 28%, ${bg.grid} 28.2% 28.5%, transparent 28.7% 40%, ${bg.grid} 40.2% 40.5%, transparent 40.7%)`,
        opacity: 0.65,
      };
    case 'lantern':
      return {
        backgroundImage: `linear-gradient(${bg.grid} 1px, transparent 1px), radial-gradient(circle at 50% 26%, ${bg.orb1} 0 12%, transparent 38%)`,
        backgroundSize: '46px 46px, 100% 100%',
        opacity: 0.66,
      };
    case 'victory':
      return {
        backgroundImage: `repeating-conic-gradient(from 20deg at 50% 100%, ${bg.grid} 0deg 4deg, transparent 4deg 16deg), radial-gradient(circle at 50% 8%, ${bg.orb1} 0 14%, transparent 42%)`,
        opacity: 0.62,
      };
    case 'glitch':
      return {
        backgroundImage: `repeating-linear-gradient(0deg, ${bg.grid} 0 1px, transparent 1px 14px), repeating-linear-gradient(90deg, transparent 0 86px, ${bg.grid} 86px 88px)`,
        opacity: 0.65,
      };
    case 'aurora':
    default:
      return {
        backgroundImage: `radial-gradient(ellipse 70% 45% at 18% 24%, ${bg.orb1}, transparent 68%), radial-gradient(ellipse 60% 50% at 82% 72%, ${bg.orb2}, transparent 70%), linear-gradient(${bg.grid} 1px, transparent 1px), linear-gradient(90deg, ${bg.grid} 1px, transparent 1px)`,
        backgroundSize: '100% 100%, 100% 100%, 62px 62px, 62px 62px',
        opacity: 0.78,
      };
  }
}

/**
 * Fondo animado del stage: degradado con dirección única, patrón, orbes y
 * marcas de agua del logotipo coloreadas con el gradiente del tema.
 */
export function StageBackdrop({
  theme,
  disableAnimations = false,
  disableGradients = false,
  subtle = false,
}: {
  theme: StageTheme;
  disableAnimations?: boolean;
  disableGradients?: boolean;
  subtle?: boolean;
}) {
  const darkMode = useAppStore((state: { darkMode?: boolean }) => state.darkMode !== false);
  const effectiveTheme: StageTheme = darkMode ? theme : {
    ...theme,
    logo: { angle: 115, stops: ['#0e7490', '#5b21b6', '#be185d'] },
    background: {
      ...theme.background,
      angle: 135,
      from: '#f7fbff',
      via: '#eef3ff',
      to: '#f5edff',
      orb1: 'rgba(0,180,220,0.18)',
      orb2: 'rgba(124,58,237,0.16)',
      orb3: 'rgba(255,79,216,0.12)',
      grid: 'rgba(35,63,146,0.10)',
    },
  };
  const { background: bg, logo } = effectiveTheme;
  const pattern = patternStyle(effectiveTheme);
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <div
        className="absolute inset-0 transition-[background] duration-700"
        style={{ background: disableGradients ? bg.from : `linear-gradient(${bg.angle}deg, ${bg.from} 0%, ${bg.via} 48%, ${bg.to} 100%)` }}
      />
      {pattern && !disableGradients && <div className="absolute inset-0" style={pattern} />}

      {/* Orbes de luz del stage */}
      <motion.div
        className="absolute -left-36 -top-36 h-[520px] w-[520px] rounded-full blur-[110px]"
        style={{ background: `radial-gradient(circle, ${bg.orb1}, transparent 70%)` }}
        animate={disableAnimations ? undefined : { x: [0, 55, -35, 0], y: [0, -35, 45, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -bottom-40 -right-40 h-[520px] w-[520px] rounded-full blur-[110px]"
        style={{ background: `radial-gradient(circle, ${bg.orb2}, transparent 70%)` }}
        animate={disableAnimations ? undefined : { x: [0, -50, 40, 0], y: [0, 40, -45, 0] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute left-1/2 top-1/3 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[150px]"
        style={{ background: `radial-gradient(circle, ${bg.orb3}, transparent 70%)` }}
        animate={disableAnimations ? undefined : { scale: [1, 1.25, 0.92, 1], opacity: [0.2, 0.5, 0.18, 0.2] }}
        transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Marcas de agua con gradiente y dirección del tema */}
      {!subtle && (
        <>
          <div className="absolute left-[-5%] top-[6%] opacity-[0.09] sm:opacity-[0.11]">
            <GradientLogo theme={effectiveTheme} variant="isotipo" style={{ width: 'min(36vw, 430px)' }} />
          </div>
          <div className="absolute bottom-[8%] right-[-4%] opacity-[0.1] sm:opacity-[0.13]">
            <GradientLogo theme={effectiveTheme} variant="logotipo" style={{ width: 'min(56vw, 680px)' }} />
          </div>
          <div className={`absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t ${darkMode ? 'from-black/70 via-black/25' : 'from-white/80 via-white/35'} to-transparent`} />
          <div className={`absolute inset-y-0 left-0 w-24 bg-gradient-to-r ${darkMode ? 'from-black/35' : 'from-white/50'} to-transparent`} />
          <div className={`absolute inset-y-0 right-0 w-24 bg-gradient-to-l ${darkMode ? 'from-black/35' : 'from-white/50'} to-transparent`} />
          {/* dirección del gradiente del logo como acento geométrico */}
          <div
            className="absolute inset-0 opacity-[0.13]"
            style={{ background: `linear-gradient(${logo.angle + bg.angle}deg, transparent 35%, ${logo.stops[0]} 50%, ${logo.stops[2]} 58%, transparent 72%)` }}
          />
        </>
      )}
    </div>
  );
}

/** Marca compacta del stage (logotipo con gradiente propio) para cabeceras. */
export function StageBrand({
  theme,
  className = '',
  align = 'right',
}: {
  theme: StageTheme;
  className?: string;
  align?: 'left' | 'right' | 'center';
}) {
  return (
    <div
      className={`pointer-events-none flex flex-col gap-1 ${align === 'right' ? 'items-end' : align === 'center' ? 'items-center' : 'items-start'} ${className}`}
    >
      <GradientLogo theme={theme} variant="logotipo" style={{ width: 'min(40vw, 170px)' }} />
      <span
        className="rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-[0.28em]"
        style={{ borderColor: `${theme.background.accent}66`, color: theme.background.accent, background: `${theme.background.accent}12` }}
      >
        {theme.label}
      </span>
    </div>
  );
}
