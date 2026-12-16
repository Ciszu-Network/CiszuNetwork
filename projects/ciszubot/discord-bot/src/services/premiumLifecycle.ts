import type { Client } from 'discord.js';
import { db, ciszubotSchema, eq } from './supabase';
import { isPremiumBeta } from './featureFlags';
import { getBotEffectivePremium } from './premiumAccess';
import { logger } from './logger';

const COOLDOWN_MS = 7 * 86_400_000;

/**
 * Expira activaciones premium inválidas cada hora.
 *
 * La suscripción pagada, el free trial beta y los controles de staff se resuelven
 * en vivo (getBotEffectivePremium). Si el usuario tiene premium bloqueado por staff
 * se conservan las activaciones (solo se bloquean comandos) para que al reactivarlo
 * recupere sus servidores sin cooldown. Si se acaba la beta o vence el plan pagado
 * sin trial disponible, las activaciones se desactivan y entra el cooldown de 7 días.
 */
export async function syncPremiumLifecycle(): Promise<void> {
  const guilds = ciszubotSchema.premiumGuilds;
  const configs = ciszubotSchema.guildConfigs;
  const beta = await isPremiumBeta();

  const activeGuilds = await db.select().from(guilds).where(eq(guilds.status, 'active'));
  const byUser = new Map<string, typeof activeGuilds>();
  for (const guild of activeGuilds) {
    if (!guild.userId) {
      await deactivateGuild(guild.guildId);
      continue;
    }
    const list = byUser.get(guild.userId) ?? [];
    list.push(guild);
    byUser.set(guild.userId, list);
  }

  for (const [userId, list] of byUser) {
    const effective = await getBotEffectivePremium(userId, beta);
    if (effective.entitlement.staffBlocked) continue;

    const sorted = [...list].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const limit = effective.entitlement.hasPremium && effective.premiumEnabled ? effective.limit : 0;
    for (let index = 0; index < sorted.length; index += 1) {
      const guild = sorted[index];
      const valid =
        Boolean(guild.activationId) &&
        limit > 0 &&
        index < limit &&
        (!guild.expiresAt || guild.expiresAt.getTime() > Date.now());
      if (valid) continue;
      await deactivateGuild(guild.guildId);
    }
  }

  async function deactivateGuild(guildId: string) {
    await db
      .update(guilds)
      .set({
        status: 'inactive',
        activationId: null,
        deactivatedAt: new Date(),
        cooldownUntil: new Date(Date.now() + COOLDOWN_MS),
        updatedAt: new Date(),
      })
      .where(eq(guilds.guildId, guildId));
    await db
      .update(configs)
      .set({ premiumServerEnabled: false, updatedAt: new Date() })
      .where(eq(configs.guildId, guildId))
      .catch(() => undefined);
  }
}

export function startPremiumLifecycleLoop(_client: Client): void {
  setTimeout(() => {
    void syncPremiumLifecycle().catch((error) => logger.warn('premium lifecycle:', error));
  }, 30_000);
  setInterval(() => {
    void syncPremiumLifecycle().catch((error) => logger.warn('premium lifecycle:', error));
  }, 3_600_000);
}
