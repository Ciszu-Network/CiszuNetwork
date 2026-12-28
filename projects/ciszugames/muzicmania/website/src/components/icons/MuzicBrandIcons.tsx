'use client';

import type { CSSProperties } from 'react';

interface IconProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
  title?: string;
}

/** Gema de Beatz: nota musical morada con brillos rosas. */
export function BeatzIcon({ size = 24, className, style, title = 'Beatz' }: IconProps) {
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} className={className} style={style} role="img" aria-label={title}>
      <defs>
        <linearGradient id="beatz-body" x1="120" y1="120" x2="400" y2="420" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f0abfc" />
          <stop offset=".42" stopColor="#a855f7" />
          <stop offset="1" stopColor="#5b21b6" />
        </linearGradient>
        <linearGradient id="beatz-edge" x1="150" y1="180" x2="380" y2="380" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f5d0fe" />
          <stop offset="1" stopColor="#c026d3" />
        </linearGradient>
        <linearGradient id="beatz-stem" x1="280" y1="90" x2="330" y2="360" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#e879f9" />
          <stop offset="1" stopColor="#7e22ce" />
        </linearGradient>
        <radialGradient id="beatz-glow" cx="50%" cy="55%" r="50%">
          <stop offset="0" stopColor="#d946ef" stopOpacity=".45" />
          <stop offset=".7" stopColor="#a855f7" stopOpacity=".12" />
          <stop offset="1" stopColor="#a855f7" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="256" cy="280" r="230" fill="url(#beatz-glow)" />
      <g transform="rotate(-14 210 350)">
        <polygon points="210,270 292,326 262,428 158,428 128,326" fill="url(#beatz-body)" stroke="url(#beatz-edge)" strokeWidth="7" strokeLinejoin="round" />
        <polygon points="210,270 250,330 210,380 170,330" fill="#f5d0fe" opacity=".38" />
        <polygon points="250,330 292,326 262,428 210,380" fill="#6b21a8" opacity=".45" />
        <polygon points="170,330 210,380 158,428 128,326" fill="#c084fc" opacity=".35" />
        <polygon points="210,380 262,428 158,428" fill="#f0abfc" opacity=".22" />
        <path d="M158 292 L196 300" stroke="#fdf4ff" strokeWidth="6" strokeLinecap="round" opacity=".75" />
      </g>
      <path d="M282 92 L334 76 L334 344 L282 360 Z" fill="url(#beatz-stem)" stroke="#e9d5ff" strokeWidth="5" strokeLinejoin="round" />
      <path d="M334 78 C410 96 448 170 408 254 C432 178 390 132 334 126 Z" fill="url(#beatz-body)" stroke="#f5d0fe" strokeWidth="5" strokeLinejoin="round" />
      <path d="M334 78 L334 126 C382 132 416 164 408 254 C430 174 398 100 334 78 Z" fill="#c026d3" opacity=".35" />
      <path d="M394 66 L404 96 L434 106 L404 116 L394 146 L384 116 L354 106 L384 96 Z" fill="#ff8ad8" />
      <path d="M104 188 L110 206 L128 212 L110 218 L104 236 L98 218 L80 212 L98 206 Z" fill="#f9a8d4" opacity=".9" />
      <path d="M420 360 L425 374 L439 379 L425 384 L420 398 L415 384 L401 379 L415 374 Z" fill="#fbcfe8" opacity=".8" />
    </svg>
  );
}

/** Tienda de Twangies: escaparate/bolsa de compras (no la gema de Beatz). */
export function TwangiesIcon({ size = 24, className, style, title = 'Twangies' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} style={style} role="img" aria-label={title} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 9.5 4.6 4h14.8L21 9.5" />
      <path d="M4 9.5V20h16V9.5" />
      <path d="M3 9.5c0 1.3 1.05 2.3 2.35 2.3S7.7 10.8 7.7 9.5c0 1.3 1.05 2.3 2.35 2.3s2.35-1 2.35-2.3c0 1.3 1.05 2.3 2.35 2.3s2.35-1 2.35-2.3c0 1.3 1.05 2.3 2.35 2.3S21 10.8 21 9.5" />
      <path d="M9.5 20v-5.5h5V20" />
    </svg>
  );
}

/** Moneda de Beatz: para paquetes pequeños y recompensas. */
export function BeatCoinIcon({ size = 24, className, style, title = 'Beat Coin' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} style={style} role="img" aria-label={title}>
      <defs>
        <linearGradient id="beat-coin" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset=".45" stopColor="#f59e0b" />
          <stop offset="1" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="beat-coin-inner" x1="16" y1="16" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#a855f7" />
          <stop offset="1" stopColor="#6b21a8" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="28" fill="url(#beat-coin)" stroke="#fef3c7" strokeWidth="3" />
      <circle cx="32" cy="32" r="21" fill="url(#beat-coin-inner)" stroke="#f0abfc" strokeWidth="2" />
      <path d="M37 18v20.5a6 6 0 1 1-3-5.2V23l9-2v11.5a6 6 0 1 1-3-5.2V20Z" fill="#fdf4ff" />
      <circle cx="22" cy="20" r="2" fill="#fef3c7" opacity=".9" />
    </svg>
  );
}

/** Billete de Beatz: para paquetes grandes. */
export function BeatBillIcon({ size = 32, className, style, title = 'Beat Bill' }: IconProps) {
  return (
    <svg viewBox="0 0 72 44" width={size} height={Math.round(size * 44 / 72)} className={className} style={style} role="img" aria-label={title}>
      <defs>
        <linearGradient id="beat-bill" x1="4" y1="4" x2="68" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#7e22ce" />
          <stop offset=".5" stopColor="#a855f7" />
          <stop offset="1" stopColor="#4c1d95" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="68" height="40" rx="7" fill="url(#beat-bill)" stroke="#f0abfc" strokeWidth="2" />
      <rect x="7" y="7" width="58" height="30" rx="4" fill="none" stroke="#f5d0fe" strokeWidth="1" opacity=".55" />
      <circle cx="36" cy="22" r="11" fill="#fdf4ff" opacity=".14" />
      <path d="M41 11v13.5a4.5 4.5 0 1 1-2.6-4.1V15l7-1.6v8.6a4.5 4.5 0 1 1-2.6-4.1V12Z" fill="#fdf4ff" />
      <text x="54" y="36" textAnchor="middle" fill="#f5d0fe" fontSize="6" fontWeight="800" letterSpacing=".6">BEATZ</text>
    </svg>
  );
}

/** Ivoryexps: icosaedro amarillo con EXP en el centro. */
export function IvoryExpIcon({ size = 24, className, style, title = 'Ivoryexps' }: IconProps) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} style={style} role="img" aria-label={title}>
      <defs>
        <linearGradient id="ivory-top" x1="18" y1="6" x2="46" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fef9c3" />
          <stop offset="1" stopColor="#facc15" />
        </linearGradient>
        <linearGradient id="ivory-left" x1="12" y1="20" x2="30" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fde047" />
          <stop offset="1" stopColor="#ca8a04" />
        </linearGradient>
        <linearGradient id="ivory-right" x1="34" y1="20" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fef08a" />
          <stop offset="1" stopColor="#a16207" />
        </linearGradient>
      </defs>
      <polygon points="32,3 55,17 55,45 32,61 9,45 9,17" fill="url(#ivory-top)" stroke="#fefce8" strokeWidth="2" strokeLinejoin="round" />
      <polygon points="9,17 32,27 32,61 9,45" fill="url(#ivory-left)" opacity=".95" />
      <polygon points="55,17 32,27 32,61 55,45" fill="url(#ivory-right)" opacity=".95" />
      <path d="M32 3 55 17 32 27 9 17Z" fill="url(#ivory-top)" />
      <path d="M18 12 24 8" stroke="#fffbe6" strokeWidth="2.5" strokeLinecap="round" opacity=".9" />
      <text x="32" y="42" textAnchor="middle" fill="#713f12" fontSize="12" fontWeight="900" fontFamily="system-ui, sans-serif">EXP</text>
    </svg>
  );
}
