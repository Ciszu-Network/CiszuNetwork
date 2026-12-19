import type { NextConfig } from 'next';
import { withSentryConfig } from '@sentry/nextjs/config';
import { withBotId } from 'botid/next/config';
import path from 'path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'plus.unsplash.com' },
      {
        protocol: 'https',
        hostname: 'obwzzmbvkrcscqwptlqo.supabase.co',
      },
    ],
  },
  experimental: {
    optimizePackageImports: ['framer-motion', 'lucide-react'],
  },
  // Resolver alias @/ para que funcione en Vercel build
  webpack(config) {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@': path.resolve(__dirname, 'src'),
    };
    return config;
  },
};

const sentryConfig = withSentryConfig(nextConfig, {
  org: 'ciszu-network',
  project: 'ciszukoantony',
  silent: true,
  sourcemaps: {
    disable: !process.env.SENTRY_AUTH_TOKEN,
    filesToDeleteAfterUpload: ['.next/static/**/*.map'],
  },
});

// BotID solo aplica en Vercel (su API/challenge no existe en Cloudflare).
export default process.env.VERCEL === '1' ? withBotId(sentryConfig) : sentryConfig;
