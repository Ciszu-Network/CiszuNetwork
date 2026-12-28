import { Body, Controller, Get, Headers, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import type { FastifyRequest, FastifyReply } from 'fastify';
import type { Client } from 'discord.js';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { createRateLimiter } from '@ciszunetwork/utils';
import { logger } from './logger';
import { botStats } from './statsState';
import { addMoney } from './economy';
import { bumpCounter } from './cacheService';

/**
 * Microservicio HTTP del bot (NestJS + adaptador Fastify).
 * - GET  /api/stats         estado en vivo
 * - POST /api/update-stats  actualización manual de campos (STATS_UPDATE_SECRET)
 * - POST /api/votes         webhook de votos de top.gg
 * - POST /api/votes/dbl     webhook de votos de DiscordBotList
 */

const TOP_GG_TOKEN = () => process.env.TOP_GG_TOKEN;
const TOP_GG_WEBHOOK_SECRET = () => process.env.TOP_GG_WEBHOOK_SECRET;
const DBL_SECRET = () => process.env.DBL_WEBHOOK_SECRET || process.env.DISCORDBOTLIST_TOKEN;
const STATS_UPDATE_SECRET = () => process.env.STATS_UPDATE_SECRET;

// Guardia anti-DoS: los webhooks ya van autenticados (token v0 o firma v1),
// así que el límite es alto y nunca descarta votos legítimos de top.gg.
const voteLimiter = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 600 });

let activeClient: Client | null = null;

export function setActiveClient(client: Client | null): void {
  activeClient = client;
}

function clientIp(req: FastifyRequest): string {
  const fwd = req.headers['x-forwarded-for'];
  return (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0]?.trim() || req.ip || 'unknown';
}

/** Verifica la firma HMAC v1 de top.gg: `x-topgg-signature: t=<ts>,v1=<hex>`. */
function verifyTopGgSignature(req: FastifyRequest): boolean {
  const header = req.headers['x-topgg-signature'];
  const secret = TOP_GG_WEBHOOK_SECRET();
  if (!header || Array.isArray(header) || !secret) return false;
  const parts = Object.fromEntries(
    header.split(',').map((part) => {
      const index = part.indexOf('=');
      return [part.slice(0, index).trim(), part.slice(index + 1).trim()];
    }),
  );
  if (!parts.t || !parts.v1) return false;
  const raw = (req as unknown as { rawBody?: Buffer }).rawBody;
  const payload = raw ? raw.toString('utf8') : JSON.stringify(req.body ?? {});
  const expected = createHmac('sha256', secret).update(`${parts.t}.${payload}`).digest('hex');
  try {
    return timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(parts.v1, 'utf8'));
  } catch {
    return false;
  }
}

/** Busca un guild donde el votante sea miembro para acreditar la recompensa. */
async function rewardGuildFor(userId: string): Promise<string | null> {
  if (!activeClient) return null;
  const preferred = process.env.TOPGG_REWARD_GUILD_ID;
  if (preferred) {
    const guild = activeClient.guilds.cache.get(preferred);
    if (guild) return guild.id;
  }
  for (const guild of activeClient.guilds.cache.values()) {
    if (guild.members.cache.has(userId)) return guild.id;
    const member = await guild.members.fetch(userId).catch(() => null);
    if (member) return guild.id;
  }
  return null;
}

@Controller('api')
export class StatsController {
  @Get('stats')
  getStats(): typeof botStats {
    return botStats;
  }

  @Post('update-stats')
  updateStats(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: Record<string, unknown>,
  ): { success: boolean } {
    const secret = STATS_UPDATE_SECRET();
    if (!secret || authorization !== `Bearer ${secret}`) {
      throw new UnauthorizedException();
    }
    for (const [key, value] of Object.entries(body)) {
      if (Object.prototype.hasOwnProperty.call(botStats, key)) {
        (botStats as unknown as Record<string, unknown>)[key] = value;
      }
    }
    return { success: true };
  }

  @Post('votes')
  async handleTopGgVote(@Req() req: FastifyRequest, @Res() res: FastifyReply): Promise<FastifyReply> {
    const signed = Boolean(req.headers['x-topgg-signature']);
    if (signed) {
      if (!verifyTopGgSignature(req)) return res.status(401).send('Unauthorized');
    } else {
      const topGgToken = TOP_GG_TOKEN();
      if (!topGgToken) return res.status(503).send('not_configured');
      const auth = String(req.headers.authorization ?? '');
      if (auth !== topGgToken && auth !== `Bearer ${topGgToken}`) return res.status(401).send('Unauthorized');
    }
    const rl = voteLimiter.allow(`topgg:${clientIp(req)}`);
    if (!rl.allowed) {
      return res.status(429).send({ error: 'rate_limited', retryAfterMs: rl.resetInMs });
    }
    const vote = req.body as { user?: string; type?: string };
    void bumpCounter('topgg_votes').catch(() => undefined);
    if (vote?.user) {
      const userId = vote.user;
      const guildId = await rewardGuildFor(userId);
      if (guildId) {
        await addMoney(userId, guildId, 500, 'topgg_vote', 'Voto en top.gg');
        logger.info(`🎉 Voto recibido de ${userId} en top.gg — recompensa otorgada`);
      } else {
        logger.info(`🎉 Voto recibido de ${userId} en top.gg — sin guild compartido, sin recompensa`);
      }
    }
    return res.status(200).send('OK');
  }

  @Post('votes/dbl')
  async handleDblVote(
    @Req() req: FastifyRequest,
    @Res() res: FastifyReply,
    @Headers('authorization') authorization?: string
  ): Promise<FastifyReply> {
    if (!DBL_SECRET() || authorization !== DBL_SECRET()) {
      return res.status(DBL_SECRET() ? 401 : 503).send(DBL_SECRET() ? 'Unauthorized' : 'not_configured');
    }
    const rl = voteLimiter.allow(`dbl:${clientIp(req)}`);
    if (!rl.allowed) {
      return res.status(429).send({ error: 'rate_limited', retryAfterMs: rl.resetInMs });
    }
    const vote = req.body as { id?: string; username?: string; avatar?: string };
    void bumpCounter('dbl_votes').catch(() => undefined);
    if (vote?.id) {
      const userId = vote.id;
      const guildId = await rewardGuildFor(userId);
      if (guildId) {
        await addMoney(userId, guildId, 500, 'dbl_vote', `Voto en DiscordBotList de ${vote.username ?? userId}`);
        logger.info(`🎉 Voto recibido de ${vote.username ?? userId} en DiscordBotList — recompensa otorgada`);
      } else {
        logger.info(`🎉 Voto recibido de ${vote.username ?? userId} en DiscordBotList — sin guild compartido`);
      }
    }
    return res.status(200).send('OK');
  }
}