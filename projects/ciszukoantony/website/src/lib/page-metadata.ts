import type { Metadata } from 'next';
import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import { SOCIAL_ENTRIES } from '@/data/socials';

/**
 * Metadata SSR por ruta (Ciszuko Antony portfolio).
 *
 * Las páginas son client components ('use client') y no pueden exportar
 * `export const metadata` (requisito de Next App Router para server
 * components). Este helper lo centraliza: el layout raíz lo invoca con el
 * pathname (inyectado por el middleware en el header x-pathname) y devuelve
 * title/description únicos por ruta para SEO (Screaming Frog, GSC, etc.).
 *
 * El título visible en el navegador lo sigue fijando `usePageTitle()` en cada
 * página; aquí solo se cubre la capa SSR/SEO.
 */

export const SITE_NAME = 'Ciszuko Antony';

const META: Record<string, { title: string; description: string }> = {
  '/': {
    title: `${SITE_NAME} | HOME`,
    description: 'Official portfolio of Ciszuko Antony (Francisco Garcia Antonio M. / y8) — CEO & Founder of Ciszu Network. Innovation, development and technology.',
  },
  '/about': {
    title: `About | ${SITE_NAME}`,
    description: 'Learn about Ciszuko Antony: biography, mission and the story behind Ciszu Network.',
  },
  '/projects': {
    title: `Projects | ${SITE_NAME}`,
    description:
      'Personal projects of Ciszuko Antony: content, music and development.',
  },
  '/portfolio': {
    title: `Portfolio & CV | ${SITE_NAME}`,
    description: 'Portfolio and interactive CV of Ciszuko Antony: projects, experience, education, skills, languages and certifications.',
  },
  '/socials': {
    title: `Socials | ${SITE_NAME}`,
    description: 'Official social networks of Ciszuko Antony: YouTube, Twitch, GitHub, Discord, X, Instagram, TikTok, Facebook, Spotify, LinkedIn, Pinterest and WhatsApp.',
  },
  '/musicboard': {
    title: `Musicboard | ${SITE_NAME}`,
    description:
      'Music by Ciszuko Antony with an integrated player and sidebar: the studio album FL Studio Track Practice 2024 (own work), the Genesis Neon soundtrack for MuzicMania, and the official podcast and playlists, with real links to SoundCloud, YouTube Music, Spotify and the game library.',
  },
  '/commissions': {
    title: `Commissions | ${SITE_NAME}`,
    description: 'Commission Ciszuko Antony: web development, bots, games, visual identity and automation.',
  },
  '/projects/ciszukoantony': {
    title: `Ciszuko Antony | ${SITE_NAME}`,
    description: 'Ciszuko Antony: youtuber, streamer and developer.',
  },
  '/contact': {
    title: `Contact | ${SITE_NAME}`,
    description: 'Contact Ciszuko Antony: collaborations, business and inquiries.',
  },
  '/faq': {
    title: `FAQ | ${SITE_NAME}`,
    description: 'Frequently asked questions about Ciszuko Antony and Ciszu Network.',
  },
  '/team': {
    title: `Team | ${SITE_NAME}`,
    description: 'The team behind Ciszu Network and Ciszuko Antony.',
  },
  '/support': {
    title: `Support | ${SITE_NAME}`,
    description: 'Support and help for Ciszu Network products and services.',
  },
  '/feedback': {
    title: `Feedback | ${SITE_NAME}`,
    description: 'Send your feedback about Ciszuko Antony and the Ciszu Network ecosystem.',
  },
  '/certificates': {
    title: `Certificates | ${SITE_NAME}`,
    description: 'Certificates and recognitions of Ciszuko Antony.',
  },
  '/policies': {
    title: `Policies | ${SITE_NAME}`,
    description: 'Policies and guidelines of Ciszu Network.',
  },
  '/downloads': {
    title: `Downloads | ${SITE_NAME}`,
    description: 'Download and install Ciszuko Antony as a desktop app (PDWA): what it is and installation steps.',
  },
  '/donate': {
    title: `Donate | ${SITE_NAME}`,
    description: 'Support Ciszuko Antony and Ciszu Network: Ko-fi, Patreon, Buy Me a Coffee and crypto.',
  },
  '/help': {
    title: `Help | ${SITE_NAME}`,
    description: 'Help center and guides for Ciszuko Antony and Ciszu Network.',
  },
  '/changelog': {
    title: `Changelog | ${SITE_NAME}`,
    description: 'Change history and updates for Ciszuko Antony and Ciszu Network.',
  },
  '/reviews': {
    title: `Reviews | ${SITE_NAME}`,
    description: 'Community reviews and ratings for Ciszuko Antony and Ciszu Network.',
  },
  '/stats': {
    title: `Stats | ${SITE_NAME}`,
    description: 'Statistics and infrastructure status of the Ciszu Network ecosystem.',
  },
  '/forum': {
    title: `Forum | ${SITE_NAME}`,
    description: 'Community forum of Ciszuko Antony and Ciszu Network.',
  },
  '/documentation': {
    title: `Documentation | ${SITE_NAME}`,
    description: 'Official documentation for Ciszuko Antony and Ciszu Network.',
  },
  '/login': {
    title: `Login | ${SITE_NAME}`,
    description: 'Sign in to your Ciszuko ID account.',
  },
  '/register': {
    title: `Register | ${SITE_NAME}`,
    description: 'Create your Ciszuko ID account.',
  },
};

// Metadata SSR por red real (misma fuente que /socials: src/data/socials.ts).
for (const social of SOCIAL_ENTRIES) {
  META[`/socials/${social.id}`] = {
    title: `${social.name} | ${SITE_NAME}`,
    description: `${social.name} (${social.handle}) — ${social.tagline}. ${social.about}`,
  };
}

const FALLBACK: { title: string; description: string } = {
  title: SITE_NAME,
  description: 'Official portfolio of Ciszuko Antony (Francisco Garcia Antonio M. / y8) — CEO & Founder of Ciszu Network. Innovation, development and technology.',
};

/** Busca metadata por ruta exacta o prefix (/changelog/xxx → /changelog). */
export function metadataForPath(pathname: string): Metadata {
  const canonical = pathname === '/' ? '/' : pathname.replace(/\/+$/, '') || '/';
  const withCanonical = (meta: { title: string; description: string }): Metadata =>
    withPageOpenGraph(
      {
        ...meta,
        alternates: { canonical },
      },
      { site: 'ciszukoantony', siteName: SITE_NAME },
    );
  if (META[pathname]) return withCanonical(META[pathname]);
  const parts = pathname.split('/');
  for (let i = parts.length - 1; i > 0; i--) {
    const prefix = parts.slice(0, i).join('/') || '/';
    if (META[prefix]) return withCanonical(META[prefix]);
  }
  return withCanonical(FALLBACK);
}