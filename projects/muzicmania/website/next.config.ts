import type { NextConfig } from 'next';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { withSentryConfig } from '@sentry/nextjs/config';
import { withBotId } from 'botid/next/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: '/index.html', destination: '/', permanent: true },
      { source: '/about.html', destination: '/about', permanent: true },
      { source: '/changelog.html', destination: '/changelog', permanent: true },
      { source: '/contact.html', destination: '/contact', permanent: true },
      { source: '/credits.html', destination: '/credits', permanent: true },
      { source: '/documentation.html', destination: '/documentation', permanent: true },
      { source: '/faq.html', destination: '/faq', permanent: true },
      { source: '/guidelines.html', destination: '/guidelines', permanent: true },
      { source: '/help.html', destination: '/help', permanent: true },
      { source: '/leaderboard.html', destination: '/leaderboard', permanent: true },
      { source: '/license.html', destination: '/license', permanent: true },
      { source: '/play.html', destination: '/play', permanent: true },
      { source: '/policy.html', destination: '/policy', permanent: true },
      { source: '/profile.html', destination: '/profile', permanent: true },
      { source: '/rules.html', destination: '/rules', permanent: true },
      { source: '/stats.html', destination: '/stats', permanent: true },
      { source: '/support.html', destination: '/support', permanent: true },
      { source: '/team.html', destination: '/team', permanent: true },
      { source: '/terms.html', destination: '/terms', permanent: true },
    ];
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'plus.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'obwzzmbvkrcscqwptlqo.supabase.co',
      },
    ],
  },
  experimental: {
    optimizePackageImports: ['framer-motion', 'lucide-react'],
  },
  // Resolver aliases para que funcionen en Vercel build
  // El tsconfig.json ya tiene @/* -> ./src/*, y el base tsconfig ya no tiene @/* conflictivo
  webpack(config: any, { isServer }: { isServer: boolean }) {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@': path.resolve(__dirname, 'src'),
    };
    return config;
  },
};

const sentryConfig = withSentryConfig(nextConfig, {
  org: 'ciszu-network',
  project: 'muzicmania',
  silent: true,
  // Source maps: se suben en build cuando exista SENTRY_AUTH_TOKEN (production).
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
    filesToDeleteAfterUpload: ['.next/static/**/*.map'],
  },
});

// BotID solo aplica en Vercel (su API/challenge no existe en Cloudflare).
export default process.env.VERCEL === '1' ? withBotId(sentryConfig) : sentryConfig;