'use client';

import React from 'react';

const KEYFRAMES = `
@keyframes ciszu-label-rainbow {
  0% { background-position: 0% 50%; }
  100% { background-position: 200% 50%; }
}
@keyframes ciszu-label-pulse {
  0%, 100% { filter: drop-shadow(0 0 0 currentColor); opacity: .92; }
  50% { filter: drop-shadow(0 0 10px currentColor); opacity: 1; }
}
`;

export interface ProfileNameProps {
  name: string;
  /** `rainbow`, `#RRGGBB` o vacío/desconocido. */
  skin?: string | null;
  /** Anima el degradado o el color; rainbow siempre puede animarse. */
  animated?: boolean;
  className?: string;
  as?: 'span' | 'h1' | 'h2' | 'h3' | 'p';
}

/**
 * Nombre con label skin compartido por perfil, navbar y tarjetas.
 * El degradado rainbow se anima con background-position; un color sólido
 * animado usa un pulso suave. Sin skin conserva el color heredado.
 */
export function ProfileName({
  name,
  skin,
  animated = false,
  className = '',
  as = 'span',
}: ProfileNameProps) {
  const Tag = as as keyof React.JSX.IntrinsicElements;
  const rainbow = skin === 'rainbow';
  const custom = Boolean(skin && /^#[0-9a-fA-F]{6}$/.test(skin));
  const style: React.CSSProperties = rainbow
    ? {
        backgroundImage: 'linear-gradient(90deg,#ff0040,#ff8c00,#ffe600,#22d3ee,#7c3aed,#ff33cc,#ff0040)',
        backgroundSize: '200% auto',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        animation: animated ? 'ciszu-label-rainbow 6s linear infinite' : undefined,
      }
    : custom
      ? {
          color: skin as string,
          animation: animated ? 'ciszu-label-pulse 3s ease-in-out infinite' : undefined,
        }
      : {};

  return (
    <>
      <style>{KEYFRAMES}</style>
      <Tag className={className} style={style}>{name}</Tag>
    </>
  );
}
