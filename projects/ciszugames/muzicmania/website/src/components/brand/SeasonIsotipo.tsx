'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { resolveAssetPath } from '@ciszunetwork/cdn';
import { useSeason } from '@/components/season/SeasonProvider';
import { getSeasonForDate } from '@/lib/seasons';

const BASE_ISOTIPO = resolveAssetPath('projects/muzicmania/content/logos/images/not-outline/isotype/color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.svg');
/** Fallback histórico (si el isotipo nuevo no está disponible en el CDN). */
const FALLBACK_ISOTIPO = resolveAssetPath('projects/muzicmania/content/logos/images/not-outline/isotype/gradient/color/muzicmania_logo_isotipo_notoutline_degradado_color.svg');

export function seasonalIsotipoSrc(slug: string | null | undefined): string {
  if (!slug) return BASE_ISOTIPO;
  return resolveAssetPath(`projects/muzicmania/content/logos/images/not-outline/isotype/season/${slug}/muzicmania_logo_isotipo_notoutline_season_${slug}_color.svg`);
}

/**
 * Isotipo oficial de MuzicMania:
 * - Base sólido (sin degradado) en `content/logos/.../isotype/color/...`.
 * - Con decoraciones de temporada activas usa el isotipo propio de la temporada
 *   en `content/logos/.../isotype/season/<slug>/...` (sin emojis superpuestos).
 */
export default function SeasonIsotipo({
  className = '',
  width = 64,
  height = 64,
  fill = false,
  priority = false,
  alt = 'MuzicMania',
  slug,
}: {
  className?: string;
  width?: number;
  height?: number;
  fill?: boolean;
  priority?: boolean;
  alt?: string;
  /** Forzar una temporada concreta (p. ej. vista previa en Information). */
  slug?: string | null;
}) {
  const { data, decorationsOn } = useSeason();
  // Si el contexto de temporada aún carga, usar la temporada del calendario
  // evita pedir primero el logo base y luego el estacional (doble carga CDN).
  const activeSlug = slug ?? (decorationsOn ? data?.season?.slug ?? getSeasonForDate().slug : null);
  const wantedSrc = activeSlug ? seasonalIsotipoSrc(activeSlug) : BASE_ISOTIPO;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  useEffect(() => {
    setFailedSrc(null);
  }, [wantedSrc]);
  const src = failedSrc === wantedSrc ? FALLBACK_ISOTIPO : wantedSrc;
  if (fill) {
    return <Image src={src} alt={alt} fill priority={priority} className={className} onError={() => setFailedSrc(wantedSrc)} />;
  }
  return <Image src={src} alt={alt} width={width} height={height} priority={priority} className={className} onError={() => setFailedSrc(wantedSrc)} />;
}
