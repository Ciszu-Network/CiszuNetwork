'use client';

import React from 'react';
import { motion } from 'framer-motion';

export interface StageLoadingInfo {
  id: number;
  title: string;
  subtitle?: string;
  accent?: string;
  variant?: 'stage' | 'mode' | 'room' | 'game' | 'results';
}

/**
 * Stage de carga que cubre el hub/juego durante cada cambio de stage
 * (modo, lobby/sala, partida, resultados). Se monta dentro de [data-play-root]
 * para seguir visible en pantalla completa y en el webview del launcher.
 */
export default function StageLoadingOverlay({ info }: { info: StageLoadingInfo }) {
  const accent = info.accent || '#22d3ee';
  const secondary = info.variant === 'game' ? '#ff33cc' : '#a855f7';
  const variantLabel = info.variant === 'game'
    ? 'Iniciando modo juego'
    : info.variant === 'room'
      ? 'Conectando sala'
      : info.variant === 'results'
        ? 'Cerrando stage'
        : info.variant === 'mode'
          ? 'Cambiando de modo'
          : 'Cargando stage';
  return (
    <motion.div
      data-stage-loader="1"
      data-stage-loader-variant={info.variant || 'stage'}
      role="status"
      aria-live="polite"
      aria-label={info.title}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className="absolute inset-0 z-[190] flex items-center justify-center overflow-hidden bg-[#04050c]/96 backdrop-blur-xl"
    >
      <style>{`
        @keyframes stageLoaderSpin { to { transform: rotate(360deg); } }
        @keyframes stageLoaderSpinReverse { to { transform: rotate(-360deg); } }
        @keyframes stageLoaderPulse { 0%,100% { opacity: .55; transform: scale(.96); } 50% { opacity: 1; transform: scale(1.05); } }
        @keyframes stageLoaderSweep { 0% { transform: translateX(-110%); } 100% { transform: translateX(260%); } }
        @keyframes stageLoaderEq { 0%,100% { transform: scaleY(.28); } 50% { transform: scaleY(1); } }
        @keyframes stageLoaderGlow { 0%,100% { opacity: .35; } 50% { opacity: .75; } }
        @media (prefers-reduced-motion: reduce) {
          .stage-loader-spin, .stage-loader-spin-reverse, .stage-loader-pulse, .stage-loader-sweep, .stage-loader-eq { animation: none !important; }
        }
      `}</style>
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: `radial-gradient(circle at 50% 38%, ${accent}2b 0%, transparent 48%), radial-gradient(circle at 70% 75%, ${secondary}22 0%, transparent 46%)` }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage: 'linear-gradient(rgba(255,255,255,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.08) 1px, transparent 1px)',
          backgroundSize: '46px 46px',
          maskImage: 'radial-gradient(circle at 50% 45%, #000 0%, transparent 74%)',
        }}
      />
      <div className="relative z-10 flex w-full max-w-md flex-col items-center px-6 text-center">
        <div className="stage-loader-pulse relative mb-6 flex h-28 w-28 items-center justify-center" style={{ animation: 'stageLoaderPulse 2.4s ease-in-out infinite' }}>
          <span
            className="stage-loader-spin absolute inset-0 rounded-full border-2 border-transparent"
            style={{ borderTopColor: accent, borderRightColor: `${accent}55`, animation: 'stageLoaderSpin 1.15s linear infinite' }}
          />
          <span
            className="stage-loader-spin-reverse absolute inset-3 rounded-full border border-transparent"
            style={{ borderBottomColor: secondary, borderLeftColor: `${secondary}66`, animation: 'stageLoaderSpinReverse 1.7s linear infinite' }}
          />
          <span
            className="absolute inset-[22px] rounded-2xl border border-white/15 bg-black/60 shadow-[0_0_35px_-8px_currentColor] backdrop-blur-md"
            style={{ color: accent }}
          />
          <svg viewBox="0 0 48 48" className="relative z-10 h-11 w-11" aria-hidden="true">
            <defs>
              <linearGradient id="stage-loader-logo" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor={accent} />
                <stop offset="100%" stopColor={secondary} />
              </linearGradient>
            </defs>
            <path d="M10 37V11h7.4l6.6 9.6L30.6 11H38v26h-7.2V22.4L24 32.4 17.2 22.4V37H10Z" fill="url(#stage-loader-logo)" />
          </svg>
        </div>

        <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[8px] font-black uppercase tracking-[0.32em] text-white/50">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: accent, boxShadow: `0 0 10px ${accent}` }} />
          {variantLabel}
        </p>
        <h2 className="mt-3 font-header text-2xl font-black uppercase italic tracking-tight text-white sm:text-3xl">
          {info.title}
        </h2>
        {info.subtitle && (
          <p className="mt-1.5 max-w-sm text-[10px] font-bold uppercase leading-relaxed tracking-[0.18em] text-white/40">
            {info.subtitle}
          </p>
        )}

        <div className="relative mt-6 h-1.5 w-full overflow-hidden rounded-full border border-white/10 bg-white/5">
          <span
            className="stage-loader-sweep absolute inset-y-0 left-0 w-1/2 rounded-full"
            style={{
              background: `linear-gradient(90deg, transparent, ${accent}, ${secondary}, transparent)`,
              animation: 'stageLoaderSweep 1.15s ease-in-out infinite',
            }}
          />
        </div>
        <div className="mt-4 flex items-end gap-1.5" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5, 6].map((bar) => (
            <span
              key={bar}
              className="stage-loader-eq block h-5 w-1 origin-bottom rounded-full"
              style={{
                background: bar % 2 === 0 ? accent : secondary,
                opacity: 0.8,
                animation: `stageLoaderEq ${0.62 + (bar % 3) * 0.16}s ease-in-out ${bar * 0.08}s infinite`,
              }}
            />
          ))}
        </div>

        <p className="mt-4 text-[8px] font-black uppercase tracking-[0.3em] text-white/25">
          MUZICMANIA · {(info.variant || 'stage').toUpperCase()}
        </p>
      </div>
    </motion.div>
  );
}
