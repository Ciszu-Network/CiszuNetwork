import { getBotGuildIds, getGuildsForUser, getSessionUserId } from '@/lib/auth';
import { getCiszubotStatusPayload } from '@/lib/premium/server';
import PremiumClient from './client';

export const dynamic = 'force-dynamic';

/**
 * Página Premium de CiszuBot.
 * Accesible sin sesión: la UI muestra login CTA y estados dinámicos (beta trial
 * automático, plan pagado, free trial pausado/desactivado, sesión ausente).
 */
export default async function PremiumPage() {
  const userId = await getSessionUserId();
  const [payload, guilds, botGuildIds] = await Promise.all([
    getCiszubotStatusPayload(userId),
    userId ? getGuildsForUser(userId) : Promise.resolve([]),
    getBotGuildIds(),
  ]);
  const hasBotInServer = botGuildIds === null ? false : guilds.some((g) => botGuildIds.has(g.id));
  return <PremiumClient initial={payload} discordLoggedIn={Boolean(userId)} hasBotInServer={hasBotInServer} />;
}
