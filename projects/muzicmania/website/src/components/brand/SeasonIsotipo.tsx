'use client';

import React from 'react';
import Image from 'next/image';
import { resolveAssetPath } from '@ciszunetwork/cdn';
import { useSeason } from '@/components/season/SeasonProvider';

const BASE_ISOTIPO = resolveAssetPath('projects/muzicmania/content/logos/images/not-outline/isotype/color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.svg');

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
  const activeSlug = slug ?? (decorationsOn ? data?.season?.slug : null);
  const src = activeSlug ? seasonalIsotipoSrc(activeSlug) : BASE_ISOTIPO;
  if (fill) {
    return <Image src={src} alt={alt} fill priority={priority} className={className} />;
  }
  return <Image src={src} alt={alt} width={width} height={height} priority={priority} className={className} />;
}
