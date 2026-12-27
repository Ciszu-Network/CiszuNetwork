'use client';

import React, { useEffect, useMemo } from 'react';
import { useSeason } from './SeasonProvider';

const SYMBOL_SEEDS = [
  { left: 4, delay: 0, dur: 15, size: 20 },
  { left: 11, delay: 4, dur: 19, size: 14 },
  { left: 18, delay: 8, dur: 14, size: 18 },
  { left: 26, delay: 2, dur: 21, size: 12 },
  { left: 33, delay: 11, dur: 17, size: 22 },
  { left: 41, delay: 6, dur: 16, size: 15 },
  { left: 49, delay: 13, dur: 20, size: 19 },
  { left: 57, delay: 1, dur: 15, size: 13 },
  { left: 64, delay: 9, dur: 18, size: 21 },
  { left: 71, delay: 5, dur: 14, size: 16 },
  { left: 78, delay: 12, dur: 22, size: 14 },
  { left: 85, delay: 3, dur: 17, size: 20 },
  { left: 92, delay: 7, dur: 19, size: 15 },
  { left: 97, delay: 10, dur: 16, size: 12 },
];

/** Capa global de decoración estacional: símbolos animados sobre toda la web. */
export function SeasonDecorations() {
  const { data, decorationsOn } = useSeason();
  const season = data?.season;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('season-decor-on', Boolean(decorationsOn && season));
    if (season) {
      root.dataset.seasonKind = season.decorations.kind;
      root.dataset.seasonSlug = season.slug;
      root.style.setProperty('--season-primary', season.colors.primary);
      root.style.setProperty('--season-secondary', season.colors.secondary);
      root.style.setProperty('--season-accent', season.colors.accent);
    } else {
      delete root.dataset.seasonKind;
      delete root.dataset.seasonSlug;
    }
    return () => {
      root.classList.remove('season-decor-on');
      delete root.dataset.seasonKind;
      delete root.dataset.seasonSlug;
    };
  }, [decorationsOn, season]);

  const symbols = useMemo(() => {
    if (!season) return [];
    const pool = season.decorations.symbols;
    return SYMBOL_SEEDS.map((seed, index) => ({
      ...seed,
      symbol: index % 3 === 0 ? season.decorations.symbols[0] : pool[index % pool.length],
      color: index % 2 === 0 ? season.colors.primary : season.colors.accent,
    }));
  }, [season]);

  if (!season || !decorationsOn) return null;

  return (
    <div className={`season-decor-layer season-decor-${season.decorations.kind}`} aria-hidden="true">
      {symbols.map((item, index) => (
        <span
          key={index}
          className={`season-decor-symbol season-decor-${season.decorations.kind}`}
          style={{
            left: `${item.left}%`,
            fontSize: `${item.size}px`,
            animationDelay: `-${item.delay}s`,
            animationDuration: `${item.dur}s`,
            color: item.color,
            textShadow: `0 0 14px ${item.color}66`,
          }}
        >
          {item.symbol}
        </span>
      ))}
    </div>
  );
}

/**
 * Accesorio estacional para los logos (gorro de Papá Noel, murciélagos,
 * corazones...). No sustituye el logo: se superpone en una esquina.
 */
export function SeasonLogoAccessory({ className = '', size = 20 }: { className?: string; size?: number }) {
  const { data, decorationsOn } = useSeason();
  const season = data?.season;
  if (!season || !decorationsOn) return null;
  const accessory = season.decorations.logoAccessory;
  const glyphs: Record<string, string> = {
    santa_hat: '🎅',
    hearts: '💗',
    flower: '🌸',
    bunny_ears: '🐰',
    blossom: '🌷',
    sun: '☀️',
    seashell: '🐚',
    confetti: '🎉',
    pencil: '✏️',
    bat: '🦇',
    leaf: '🍁',
    snowflake: '❄️',
  };
  return (
    <span className={`season-logo-accessory season-logo-accessory-${accessory} ${className}`} style={{ fontSize: `${size}px` }} title={season.decorations.logoAccessoryLabel.en} aria-hidden="true">
      <span className="season-logo-accessory-main">{glyphs[accessory] ?? '✦'}</span>
      {accessory === 'bat' ? <span className="season-logo-accessory-extra">🦇</span> : null}
      {accessory === 'bunny_ears' ? <span className="season-logo-accessory-extra">🥚</span> : null}
      {accessory === 'santa_hat' ? <span className="season-logo-accessory-extra">❄️</span> : null}
    </span>
  );
}
