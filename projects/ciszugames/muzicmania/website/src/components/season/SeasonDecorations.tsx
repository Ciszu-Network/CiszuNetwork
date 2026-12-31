'use client';

import React, { useEffect, useMemo } from 'react';
import { useSeason } from './SeasonProvider';
import { getSeasonConfigForMonth, type SeasonDecorConfig } from '@/lib/seasons';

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

interface DecorationLayer {
  id: string;
  decor: SeasonDecorConfig;
  colors: string[];
}

function mergeDecor(base: SeasonDecorConfig, raw: unknown): SeasonDecorConfig {
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const label = obj.label && typeof obj.label === 'object'
    ? obj.label as SeasonDecorConfig['label']
    : typeof obj.label === 'string'
      ? { en: obj.label, es: obj.label }
      : base.label;
  const description = obj.description && typeof obj.description === 'object'
    ? obj.description as SeasonDecorConfig['description']
    : typeof obj.description === 'string'
      ? { en: obj.description, es: obj.description }
      : base.description;
  const logoLabel = obj.logoAccessoryLabel ?? obj.logo_accessory_label;
  return {
    kind: typeof obj.kind === 'string' && obj.kind.trim() ? obj.kind.trim() as SeasonDecorConfig['kind'] : base.kind,
    symbols: Array.isArray(obj.symbols) && obj.symbols.length > 0 ? obj.symbols.map(String).slice(0, 12) : base.symbols,
    label,
    description,
    logoAccessory: typeof (obj.logoAccessory ?? obj.logo_accessory) === 'string'
      ? String(obj.logoAccessory ?? obj.logo_accessory) as SeasonDecorConfig['logoAccessory']
      : base.logoAccessory,
    logoAccessoryLabel: logoLabel && typeof logoLabel === 'object'
      ? logoLabel as SeasonDecorConfig['logoAccessoryLabel']
      : typeof logoLabel === 'string'
        ? { en: logoLabel, es: logoLabel }
        : base.logoAccessoryLabel,
  };
}

/** Capa global de decoración: una o varias decoraciones activas de la agenda. */
export function SeasonDecorations() {
  const { data, decorationsOn } = useSeason();
  const season = data?.season;
  const nowMs = data?.agenda?.now ? Date.parse(data.agenda.now) : Date.now();

  const layers = useMemo<DecorationLayer[]>(() => {
    if (!season) return [];
    const activeDecorations = data?.agenda?.active.decoration ?? [];
    if (activeDecorations.length === 0) {
      return [{ id: 'season', decor: season.decorations, colors: [season.colors.primary, season.colors.accent] }];
    }
    const baseMonthDecor = getSeasonConfigForMonth(Number.isFinite(nowMs) ? new Date(nowMs).getUTCMonth() + 1 : season.month).decorations;
    return activeDecorations.map((entry) => {
      const payload = entry.payload ?? {};
      const base = entry.source === 'auto' ? baseMonthDecor : season.decorations;
      const rawDecor = (payload.decorations && typeof payload.decorations === 'object') ? payload.decorations : payload;
      const colorsRaw = payload.colors && typeof payload.colors === 'object' ? payload.colors as Record<string, unknown> : null;
      const primary = typeof colorsRaw?.primary === 'string' ? colorsRaw.primary : season.colors.primary;
      const accent = typeof colorsRaw?.accent === 'string' ? colorsRaw.accent : season.colors.accent;
      return {
        id: entry.id,
        decor: mergeDecor(base, rawDecor),
        colors: [primary, accent],
      };
    });
  }, [data?.agenda?.active.decoration, nowMs, season]);

  const primary = layers[0] ?? null;

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('season-decor-on', Boolean(decorationsOn && season));
    if (season && primary) {
      root.dataset.seasonKind = primary.decor.kind;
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
  }, [decorationsOn, primary, season]);

  if (!season || !decorationsOn || layers.length === 0) return null;

  return (
    <>
      {layers.map((layer) => (
        <div key={layer.id} className={`season-decor-layer season-decor-${layer.decor.kind}`} aria-hidden="true">
          {SYMBOL_SEEDS.map((seed, index) => {
            const pool = layer.decor.symbols.length > 0 ? layer.decor.symbols : ['✦'];
            const symbol = index % 3 === 0 ? pool[0] : pool[index % pool.length];
            const color = index % 2 === 0 ? layer.colors[0] : layer.colors[1];
            return (
              <span
                key={`${layer.id}-${index}`}
                className={`season-decor-symbol season-decor-${layer.decor.kind}`}
                style={{
                  left: `${seed.left}%`,
                  fontSize: `${seed.size}px`,
                  animationDelay: `-${seed.delay}s`,
                  animationDuration: `${seed.dur}s`,
                  color,
                  textShadow: `0 0 14px ${color}66`,
                }}
              >
                {symbol}
              </span>
            );
          })}
        </div>
      ))}
    </>
  );
}
