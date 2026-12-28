import { checkBotId } from 'botid/server';

/**
 * Comprueba BotID solo cuando la app corre en Vercel (donde existe su API).
 * En Cloudflare Workers/Pages el check no aplica y jam?s debe lanzar 500:
 * la sesi?n autenticada, el rate limit y los c?digos step-up siguen protegiendo.
 */
export async function isBotRequest(): Promise<boolean> {
  if (!process.env.VERCEL && !process.env.VERCEL_OIDC_TOKEN) return false;
  try {
    const verification = await checkBotId();
    return Boolean(verification.isBot);
  } catch {
    return false;
  }
}
