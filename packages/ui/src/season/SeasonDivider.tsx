'use client';

import React from 'react';

export interface SeasonDividerProps {
  season?: { colors?: { primary?: string; secondary?: string; accent?: string } | null } | null;
  decorationsOn?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Línea divisoria animada del header/footer. Con Deco Tempo activo toma los
 * colores de la temporada vigente (p. ej. verde/rojo en Navidad); apagada usa
 * el degradado base de la web.
 */
export function SeasonDivider({ season, decorationsOn = true, className = '', style }: SeasonDividerProps) {
  const colors = season?.colors;
  const active = Boolean(decorationsOn && colors?.primary && colors?.secondary);
  const seasonalStyle: React.CSSProperties | undefined = active
    ? {
        backgroundImage: `linear-gradient(90deg, ${colors!.primary}, ${colors!.secondary}, ${colors!.accent || colors!.primary}, ${colors!.primary})`,
        backgroundSize: '200% auto',
        boxShadow: `0 0 12px ${colors!.primary}66`,
      }
    : undefined;
  return (
    <div
      data-season-divider={active ? 'on' : 'off'}
      className={`pointer-events-none ${className}`}
      style={{ ...style, ...seasonalStyle }}
      aria-hidden="true"
    />
  );
}
