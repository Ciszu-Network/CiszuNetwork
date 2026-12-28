'use client';

import React from 'react';
import { getProfileTitle } from './ProfileTitle';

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
  /** Skin de título (estilo del nombre). Si existe, tiene prioridad sobre `skin`. */
  title?: string | null;
  /** Anima el degradado o el color; rainbow siempre puede animarse. */
  animated?: boolean;
  className?: string;
  as?: 'span' | 'h1' | 'h2' | 'h3' | 'p';
}

/**
 * Nombre con label skin o título (estilo de nombre) compartido por perfil,
 * navbar, tarjetas, tienda e inventario. El título es una skin del nombre,
 * no una insignia aparte: aquí se aplica directamente al nombre del usuario.
 */
export function ProfileName({
  name,
  skin,
  title,
  animated = false,
  className = '',
  as = 'span',
}: ProfileNameProps) {
  const Tag = as as keyof React.JSX.IntrinsicElements;
  const titleDef = getProfileTitle(title ?? null);
  let style: React.CSSProperties = {};
  if (titleDef) {
    const [c1, c2 = c1, c3 = c1] = titleDef.colors;
    const animatedStyle = animated || Boolean(titleDef.animated);
    if (titleDef.style === 'solid') {
      style = {
        color: c1,
        textShadow: `0 0 10px ${c2}55`,
        animation: animatedStyle ? 'ciszu-label-pulse 3s ease-in-out infinite' : undefined,
      };
    } else if (titleDef.style === 'rainbow') {
      style = {
        backgroundImage: 'linear-gradient(90deg,#ff0040,#ff8c00,#ffe600,#22d3ee,#7c3aed,#ff33cc,#ff0040)',
        backgroundSize: '200% auto',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        filter: 'drop-shadow(0 0 8px rgba(255,255,255,0.25))',
        animation: animatedStyle ? 'ciszu-label-rainbow 6s linear infinite' : undefined,
      };
    } else if (titleDef.style === 'outline') {
      style = {
        color: c1,
        textShadow: `0 0 10px ${c2}66`,
        WebkitTextStroke: `0.6px ${c2}aa`,
        animation: animatedStyle ? 'ciszu-label-pulse 3s ease-in-out infinite' : undefined,
      };
    } else if (titleDef.style === 'neon') {
      style = {
        color: '#ffffff',
        textShadow: `0 0 6px ${c1}, 0 0 14px ${c2}, 0 0 26px ${c1}88`,
        animation: animated ? 'ciszu-label-pulse 2.4s ease-in-out infinite' : undefined,
      };
    } else if (titleDef.style === 'gold') {
      style = {
        backgroundImage: `linear-gradient(110deg, ${c1}, ${c2}, ${c3}, ${c1})`,
        backgroundSize: '200% auto',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        filter: `drop-shadow(0 0 8px ${c2}88)`,
        animation: animatedStyle ? 'ciszu-label-rainbow 5s linear infinite' : undefined,
      };
    } else {
      style = {
        backgroundImage: `linear-gradient(110deg, ${c1}, ${c2}, ${c3}, ${c1})`,
        backgroundSize: '200% auto',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        filter: `drop-shadow(0 0 6px ${c2}66)`,
        animation: animatedStyle ? 'ciszu-label-rainbow 6s linear infinite' : undefined,
      };
    }
  } else {
    const rainbow = skin === 'rainbow';
    const custom = Boolean(skin && /^#[0-9a-fA-F]{6}$/.test(skin));
    style = rainbow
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
  }

  return (
    <>
      <style>{KEYFRAMES}</style>
      <Tag className={className} style={style}>{name}</Tag>
    </>
  );
}
