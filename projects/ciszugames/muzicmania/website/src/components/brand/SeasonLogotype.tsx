'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { resolveAssetPath } from '@ciszunetwork/cdn';
import { useSeason } from '@/components/season/SeasonProvider';
import { getSeasonForDate } from '@/lib/seasons';

const BASE_LOGOTYPE = resolveAssetPath('projects/muzicmania/content/logos/images/not-outline/logotype/gradient/color/muzicmania_logotipo_degradado_color.svg');
/** Fallback histórico (si el logotipo de temporada no está disponible en el CDN). */
const FALLBACK_LOGOTYPE = BASE_LOGOTYPE;

export function seasonalLogotypeSrc(slug: string | null | undefined): string {
  if (!slug) return BASE_LOGOTYPE;
  return resolveAssetPath(`projects/muzicmania/content/logos/images/not-outline/logotype/season/${slug}/muzicmania_logotipo_notoutline_season_${slug}_color.svg`);
}

/**
 * Logotipo oficial de MuzicMania con degradado estacional:
 * - Base degradado en `content/logos/.../logotype/gradient/color/...`.
 * - Con decoraciones de temporada activas usa el logotipo propio de la temporada
 *   en `content/logos/.../logotype/season/<slug>/...`, que cambia color y degradado.
 */
export default function SeasonLogotype({
  className = '',
  width = 320,
  height = 64,
  fill = false,
  priority = false,
  alt = 'MuzicMania',
  slug,
  style,
}: {
  className?: string;
  width?: number;
  height?: number;
  fill?: boolean;
  priority?: boolean;
  alt?: string;
  /** Forzar una temporada concreta (p. ej. vista previa en Information). */
  slug?: string | null;
  style?: React.CSSProperties;
}) {
  const { data, decorationsOn } = useSeason();
  const activeSlug = slug ?? (decorationsOn ? data?.season?.slug ?? getSeasonForDate().slug : null);
  const wantedSrc = activeSlug ? seasonalLogotypeSrc(activeSlug) : BASE_LOGOTYPE;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  useEffect(() => {
    setFailedSrc(null);
  }, [wantedSrc]);
  const src = failedSrc === wantedSrc ? FALLBACK_LOGOTYPE : wantedSrc;
  if (fill) {
    return <Image src={src} alt={alt} fill priority={priority} className={className} style={style} onError={() => setFailedSrc(wantedSrc)} />;
  }
  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      className={className}
      style={style}
      onError={() => setFailedSrc(wantedSrc)}
    />
  );
}
