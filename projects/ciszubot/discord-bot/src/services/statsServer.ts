import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify';
import fastifyStatic from '@fastify/static';
import fs from 'fs';
import path from 'path';
import type { Server } from 'http';
import type { Client } from 'discord.js';
import { logger } from './logger';
import { StatsModule } from './stats.module';
import { setActiveClient } from './stats.controller';
import { updateStats, incrementCommands, getTotalCommands } from './statsState';

export { updateStats, incrementCommands, getTotalCommands };

let activeClient: Client | null = null;

/**
 * Microservicio HTTP del bot (NestJS + adaptador Fastify).
 * Reemplaza el antiguo `express()` — canaliza statics, `/api/stats`,
 * `/api/update-stats` y los webhooks de votos (top.gg / DiscordBotList).
 * Devuelve el `http.Server` de Fastify para poder gestionarlo (tests).
 */
export async function setupStatsServer(client?: Client): Promise<Server> {
  activeClient = client ?? null;
  setActiveClient(activeClient);

  const adapter = new FastifyAdapter();
  // `rawBody: true` conserva el cuerpo crudo en `req.rawBody` para verificar
  // la firma HMAC de top.gg v1 (x-topgg-signature firma `${t}.${rawBody}`).
  const app = await NestFactory.create<NestFastifyApplication>(StatsModule, adapter, { rawBody: true });
  app.enableShutdownHooks();
  app.enableCors({ origin: false });

  // Layout-agnóstico: raíz del paquete, cwd del panel o dist/ (si se copia).
  const publicCandidates = [
    path.join(__dirname, '..', '..', '..', 'public'),
    path.join(process.cwd(), 'public'),
    path.join(__dirname, '..', '..', 'public'),
  ];
  const publicDir = publicCandidates.find((candidate) => fs.existsSync(candidate));
  if (publicDir) {
    await app.register(fastifyStatic as never, { root: publicDir });
  } else {
    logger.warn('No se encontró la carpeta public/; los statics quedan deshabilitados.');
  }

  const port = Number(process.env.PORT || 5000);
  await app.listen(port, '0.0.0.0');

  const server = app.getHttpServer();
  const httpServer = server as unknown as Server;
  logger.info(`🌐 Servidor web iniciado en http://localhost:${(httpServer.address() as { port: number })?.port ?? port}`);
  return httpServer;
}