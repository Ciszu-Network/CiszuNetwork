/** Constantes y firma del proxy OAuth de Google (callback propio). */

export const GOOGLE_OAUTH_CALLBACK = 'https://ciszunetwork.vercel.app/api/auth/oauth/google/callback';

export const OAUTH_ALLOWED_ORIGINS = new Set([
  'https://ciszunetwork.vercel.app',
  'https://muzicmania.vercel.app',
  'https://ciszubot.vercel.app',
  'https://ciszukoantony.vercel.app',
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:3002',
  'http://localhost:3003',
]);

export function oauthSecret(): string {
  return (
    process.env.OAUTH_PROXY_SECRET ||
    process.env.STAFF_ELEVATION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'ciszu-oauth-fallback'
  );
}
