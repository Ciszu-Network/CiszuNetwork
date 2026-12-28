'use client';

import React, { useEffect, useState } from 'react';
import { resolveAssetPath } from '@ciszunetwork/cdn';
import { useSeason } from './SeasonProvider';

export type SeasonBrand = 'ciszu' | 'ciszubot' | 'ciszukoantony';
export type SeasonLogoKind = 'isotipo' | 'logotipo';
export type SeasonLogoVariant = 'full' | 'short' | 'simple' | 'circle' | 'plain';

const PATHS: Record<SeasonBrand, Record<string, { base: string; seasonal: (slug: string) => string }>> = {
  ciszu: {
    'isotipo': {
      base: 'projects/ciszu/content/logos/images/outline/isotype/gradient/color/ciszu_logo_isotipo_outline_degradado_zwhite_ccolor.svg',
      seasonal: (slug) => `projects/ciszu/content/logos/images/outline/isotype/season/${slug}/ciszu_logo_isotipo_outline_season_${slug}_color.svg`,
    },
    'logotipo:full': {
      base: 'projects/ciszu/content/logos/images/outline/logotype/gradient/color/ciszu_logotipo_outline_zcolor_cwhite_full.svg',
      seasonal: (slug) => `projects/ciszu/content/logos/images/outline/logotype/season/${slug}/ciszu_logotipo_outline_full_season_${slug}_color.svg`,
    },
    'logotipo:short': {
      base: 'projects/ciszu/content/logos/images/outline/logotype/color/ciszu_logotipo_outline_zcolor_cwhite_short.svg',
      seasonal: (slug) => `projects/ciszu/content/logos/images/outline/logotype/season/${slug}/ciszu_logotipo_outline_short_season_${slug}_color.svg`,
    },
    'logotipo:simple': {
      base: 'projects/ciszu/content/logos/images/outline/logotype/monochrome/ciszu_logotipo_outline_zwhite_cwhite_simple.svg',
      seasonal: (slug) => `projects/ciszu/content/logos/images/outline/logotype/season/${slug}/ciszu_logotipo_outline_simple_season_${slug}_color.svg`,
    },
  },
  ciszubot: {
    'isotipo:circle': {
      base: 'projects/ciszubot/content/logos/images/samples/circle/ciszubot_logo_isotipo_color_circle.png',
      seasonal: (slug) => `projects/ciszubot/content/logos/images/samples/circle/season/${slug}/ciszubot_logo_isotipo_circle_season_${slug}_color.png`,
    },
    'isotipo:plain': {
      base: 'projects/ciszubot/content/logos/images/not-outline/isotype/color/ciszubot_logo_isotipo_color.png',
      seasonal: (slug) => `projects/ciszubot/content/logos/images/not-outline/isotype/season/${slug}/ciszubot_logo_isotipo_season_${slug}_color.png`,
    },
    'logotipo:full': {
      base: 'projects/ciszubot/content/logos/images/outline/logotype/color/ciszubot_logotipo_outline_color.svg',
      seasonal: (slug) => `projects/ciszubot/content/logos/images/outline/logotype/season/${slug}/ciszubot_logotipo_outline_season_${slug}_color.svg`,
    },
  },
  ciszukoantony: {
    'isotipo': {
      base: 'projects/ciszukoantony/content/logos/images/outline/isotype/gradient/color/ciszuko_logo_isotipo_outline_degradado_zwhite_ccolor.png',
      seasonal: (slug) => `projects/ciszukoantony/content/logos/images/outline/isotype/season/${slug}/ciszuko_logo_isotipo_outline_season_${slug}_color.png`,
    },
    'logotipo:full': {
      base: 'projects/ciszukoantony/content/logos/images/outline/logotype/gradient/color/ciszuko_logotipo_outline_degradado_color_full.png',
      seasonal: (slug) => `projects/ciszukoantony/content/logos/images/outline/logotype/season/${slug}/ciszuko_logotipo_outline_full_season_${slug}_color.png`,
    },
  },
};

function keyFor(kind: SeasonLogoKind, variant?: SeasonLogoVariant) {
  if (kind === 'isotipo') {
    if (variant === 'circle' || variant === 'plain') return `isotipo:${variant}`;
    return 'isotipo';
  }
  if (variant === 'short' || variant === 'simple') return `logotipo:${variant}`;
  return 'logotipo:full';
}

export function seasonLogoPath(brand: SeasonBrand, kind: SeasonLogoKind, slug: string | null, variant?: SeasonLogoVariant) {
  const entry = PATHS[brand][keyFor(kind, variant)] ?? Object.values(PATHS[brand])[0];
  return slug ? entry.seasonal(slug) : entry.base;
}

export function baseSeasonLogoPath(brand: SeasonBrand, kind: SeasonLogoKind, variant?: SeasonLogoVariant) {
  const entry = PATHS[brand][keyFor(kind, variant)] ?? Object.values(PATHS[brand])[0];
  return entry.base;
}

/**
 * Isotipo o logotipo de marca que cambia por temporada cuando Deco Tempo está
 * activo. Acepta las mismas props HTML que un <img>.
 */
export function SeasonLogo({
  brand,
  kind,
  variant,
  alt,
  className,
  width,
  height,
  priority,
  slug,
  ...rest
}: {
  brand: SeasonBrand;
  kind: SeasonLogoKind;
  variant?: SeasonLogoVariant;
  alt: string;
  className?: string;
  width?: number;
  height?: number;
  priority?: boolean;
  slug?: string | null;
} & Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt' | 'className' | 'width' | 'height'>) {
  const { season, decorationsOn } = useSeason();
  const activeSlug = slug ?? (decorationsOn && season ? season.slug : null);
  const wanted = resolveAssetPath(seasonLogoPath(brand, kind, activeSlug, variant));
  const fallback = resolveAssetPath(baseSeasonLogoPath(brand, kind, variant));
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  useEffect(() => setFailedSrc(null), [wanted]);
  const src = failedSrc === wanted ? fallback : wanted;
  // Los logos base de Ciszu/Antony son blancos: en tema claro se filtran a
  // tinta oscura. Con logo estacional (color) no se aplica el filtro.
  const whiteFilter = !activeSlug && (brand === 'ciszu' || brand === 'ciszukoantony') ? 'true' : undefined;
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      width={width}
      height={height}
      loading={priority ? 'eager' : undefined}
      decoding="async"
      onError={() => setFailedSrc(wanted)}
      data-logo-white={whiteFilter}
      {...rest}
    />
  );
}
