/**
 * Helper SEO compartido para las 4 webs de Ciszu Network.
 *
 * Genera la configuración de metadata con title, description, openGraph,
 * twitter, canonical (alternates), keywords, robots y JSON-LD de forma
 * coherente. Evita la duplicación entre webs y garantiza que Google y los
 * motores (y las IAs que los usan) entiendan cada página.
 *
 * Este paquete no depende de Next (es server-agnostic): devuelve un objeto
 * plano estructuralmente compatible con `Metadata` de Next.js. Las webs lo
 * tipan con `satisfies Metadata` o `as Metadata` al usarlo.
 *
 * Uso (en cada `layout.tsx` o `page.tsx` server component):
 *   import { buildSeoMetadata } from '@ciszunetwork/utils/seo';
 *   import type { Metadata } from 'next';
 *   export const metadata: Metadata = buildSeoMetadata({ ... });
 */

/** Hosts públicos canónicos de las 4 webs (fachada FreeDomain/DNSExit activa). */
export const SITE_CANONICAL_ORIGINS = {
  ciszunetwork: 'https://www.ciszu.run.place',
  ciszukoantony: 'https://antony.ciszu.run.place',
  ciszubot: 'https://bot.ciszu.run.place',
  muzicmania: 'https://muzicmania.ciszu.run.place',
} as const;

export type CanonicalSiteKey = keyof typeof SITE_CANONICAL_ORIGINS;

export function siteCanonicalOrigin(site: CanonicalSiteKey): string {
  return SITE_CANONICAL_ORIGINS[site];
}

export interface SeoImage {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
}

export interface SeoOpenGraph {
  type?: 'website' | 'article' | 'profile';
  title?: string;
  description?: string;
  url?: string;
  siteName?: string;
  images?: SeoImage[];
  locale?: string;
  authors?: string[];
  publishedTime?: string;
}

export interface SeoTwitter {
  card?: string;
  title?: string;
  description?: string;
  images?: string[];
}

export interface SeoRobots {
  index?: boolean;
  follow?: boolean;
  googleBot?: {
    index?: boolean;
    follow?: boolean;
    'max-image-preview'?: 'none' | 'standard' | 'large';
    'max-snippet'?: number;
  };
}

/** Objeto Metadata plano (compatible con Next.js Metadata). */
export interface SeoMetadata {
  title?: string;
  description?: string;
  metadataBase?: URL;
  alternates?: { canonical?: string };
  keywords?: string[];
  robots?: SeoRobots;
  openGraph?: SeoOpenGraph;
  twitter?: SeoTwitter;
}

export interface SeoInput {
  /** Título visible (sin sufijo). */
  title: string;
  /** Descripción (150-160 chars recomendado). */
  description: string;
  /** URL canónica absoluta de la página. */
  url: string;
  /** Nombre del sitio (para OG site_name y JSON-LD). */
  siteName: string;
  /** Imagen OG (URL absoluta). */
  image?: string;
  /** Palabras clave (opcional). */
  keywords?: string[];
  /** Permitir indexar (default true). */
  noIndex?: boolean;
  /** Tipo OG (default 'website'). */
  type?: 'website' | 'article' | 'profile';
  /** Autor / creador (para profile/article). */
  author?: string;
  /** Fecha de publicación (para article). */
  publishedTime?: string;
  /**
   * En el layout raíz se desactiva para que `alternates.canonical` y
   * `openGraph.url` no se hereden como la home en todas las rutas hijas.
   */
  includeCanonical?: boolean;
}

/** JSON-LD de WebSite + Organization (como string) para inyectar en el layout. */
export function buildJsonLd(
  siteName: string,
  url: string,
  description: string,
  logoUrl?: string,
  publisherUrl?: string,
): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: siteName,
        url,
        description,
        inLanguage: 'es',
        publisher: { '@type': 'Organization', name: 'Ciszu Network', url: publisherUrl || SITE_CANONICAL_ORIGINS.ciszunetwork },
      },
      logoUrl
        ? {
            '@type': 'Organization',
            name: siteName,
            url,
            logo: logoUrl,
          }
        : undefined,
    ].filter(Boolean),
  });
}

export function buildSeoMetadata(input: SeoInput): SeoMetadata {
  const {
    title,
    description,
    url,
    siteName,
    image,
    keywords = [],
    noIndex = false,
    type = 'website',
    author,
    publishedTime,
    includeCanonical = true,
  } = input;

  const canonical = url.split('#')[0].split('?')[0];

  return {
    title,
    description,
    metadataBase: new URL(new URL(url).origin),
    ...(includeCanonical ? { alternates: { canonical } } : {}),
    keywords: [...new Set(['ciszu network', 'ciszuko antony', siteName, ...keywords])],
    robots: {
      index: !noIndex,
      follow: true,
      googleBot: { index: !noIndex, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
    },
    openGraph: {
      type,
      title,
      description,
      ...(includeCanonical ? { url: canonical } : {}),
      siteName,
      ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: title }] } : {}),
      ...(author ? { authors: [author] } : {}),
      ...(publishedTime ? { publishedTime } : {}),
      locale: 'es_ES',
    },
    twitter: {
      card: image ? 'summary_large_image' : 'summary',
      title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

type LooseMetadata = {
  title?: unknown;
  description?: unknown;
  alternates?: { canonical?: unknown } & Record<string, unknown>;
  openGraph?: Record<string, unknown>;
};

function metadataText(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    for (const item of value) {
      const text = metadataText(item);
      if (text) return text;
    }
    return undefined;
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if (typeof obj.absolute === 'string') return obj.absolute;
    if ('default' in obj) return metadataText(obj.default);
  }
  return undefined;
}

export interface PageOpenGraphOptions {
  site: CanonicalSiteKey;
  siteName: string;
  /** Imagen OG por defecto (si la metadata no define `openGraph.images`). */
  image?: string;
  type?: SeoOpenGraph['type'];
  locale?: string;
}

/**
 * Completa `openGraph` (url canónica, title, description, siteName, imágenes)
 * en metadata de ruta sin depender de Next. Usa `alternates.canonical` para
 * resolver `og:url` absoluto contra el host canónico del sitio. Si la metadata
 * ya trae `openGraph` (p. ej. imagen propia de servicios), conserva sus campos
 * y solo rellena los ausentes; el `url` siempre se recalcula desde canonical.
 */
export function withPageOpenGraph<T extends object>(metadata: T, opts: PageOpenGraphOptions): T {
  const meta = metadata as LooseMetadata;
  const origin = siteCanonicalOrigin(opts.site);
  const canonical = metadataText(meta.alternates?.canonical);
  const url = canonical
    ? /^https?:\/\//i.test(canonical)
      ? canonical
      : `${origin}${canonical.startsWith('/') ? '' : '/'}${canonical}`
    : `${origin}/`;
  const existing = (
    meta.openGraph && typeof meta.openGraph === 'object' ? meta.openGraph : {}
  ) as Record<string, unknown>;
  const title = metadataText(existing.title) ?? metadataText(meta.title);
  const description = metadataText(existing.description) ?? metadataText(meta.description);
  const image = opts.image ?? `${origin}/pwa/icon-512.png`;
  const existingImages = existing.images;
  const images =
    Array.isArray(existingImages) && existingImages.length > 0
      ? existingImages
      : [{ url: image, width: 1200, height: 630, alt: title ?? opts.siteName }];

  return {
    ...metadata,
    openGraph: {
      type: opts.type ?? 'website',
      locale: opts.locale ?? 'es_ES',
      ...existing,
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      url,
      siteName: existing.siteName ?? opts.siteName,
      images,
    },
  } as T;
}

/** Alias descriptivo de `buildSeoMetadata` para el JSON-LD string. */
export function seoJsonLdString(
  siteName: string,
  url: string,
  description: string,
  logoUrl?: string,
  publisherUrl?: string,
): string {
  return buildJsonLd(siteName, url, description, logoUrl, publisherUrl);
}