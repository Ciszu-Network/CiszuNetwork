'use client';

import React from 'react';

/**
 * Icono visible para "Álbum no declarado": evita imágenes rotas/alt vacíos
 * en selectores de álbumes y tarjetas de niveles sin álbum.
 */
export function SadFaceIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9.25" />
      <line x1="8.5" y1="9.5" x2="8.6" y2="9.5" />
      <line x1="15.5" y1="9.5" x2="15.6" y2="9.5" />
      <path d="M8.2 16.2c1.1-1.6 2.4-2.4 3.8-2.4s2.7.8 3.8 2.4" />
    </svg>
  );
}

export default SadFaceIcon;
