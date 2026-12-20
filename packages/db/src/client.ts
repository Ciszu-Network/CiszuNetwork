import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Client, Pool } from 'pg';
import type { PoolClient, QueryResult } from 'pg';
import * as ciszubot from './schemas/ciszubot';
import * as muzicmania from './schemas/muzicmania';
import * as ciszunetwork from './schemas/ciszunetwork';
import * as ciszu from './schemas/ciszu';

export * as ciszubotSchema from './schemas/ciszubot';
export * as muzicmaniaSchema from './schemas/muzicmania';
export * as ciszunetworkSchema from './schemas/ciszunetwork';
export * as ciszuSchema from './schemas/ciszu';
export { createCacheDb } from './cacheAdapter';

export type DB = NodePgDatabase<{
  ciszubot: typeof ciszubot;
  muzicmania: typeof muzicmania;
  ciszunetwork: typeof ciszunetwork;
  ciszu: typeof ciszu;
}>;

let pool: Pool | HyperdrivePool | undefined;
let current: DB | undefined;

const DATABASE_URL_MISSING =
  'DATABASE_URL no está definida. Configúrala en el entorno server (pooler de Supabase).';

/** Workers con binding HYPERDRIVE (Supabase directo vía Hyperdrive, sin CA privada). */
function isCloudflareWorkersRuntime(): boolean {
  return typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';
}

type CloudflareWorkersEnv = { HYPERDRIVE?: { connectionString?: string } };
let cfEnvPromise: Promise<CloudflareWorkersEnv | null> | null = null;

function loadCloudflareEnv(): Promise<CloudflareWorkersEnv | null> {
  if (!cfEnvPromise) {
    // Specifier calculado para que Next/webpack y Vite no intenten resolver el
    // módulo de runtime de Workers durante builds Node/Vercel.
    const specifier = ['cloudflare', 'workers'].join(':');
    cfEnvPromise = import(/* webpackIgnore: true */ /* @vite-ignore */ specifier)
      .then((mod: CloudflareWorkersEnv & { env?: CloudflareWorkersEnv }) => mod.env ?? mod)
      .catch(() => null);
  }
  return cfEnvPromise;
}

/**
 * Cliente compatible con Pool para Workers: el runtime de Cloudflare no puede
 * validar la CA privada de Supabase pooler en `cloudflare:sockets`, mientras
 * Hyperdrive sí conecta al Postgres directo y entrega `connectionString`.
 * Abre un Client por operación (Hyperdrive mantiene el pool al origen).
 */
class HyperdrivePool {
  private connectionStringPromise: Promise<string> | null = null;

  private connectionString(): Promise<string> {
    if (!this.connectionStringPromise) {
      this.connectionStringPromise = (async () => {
        const env = await loadCloudflareEnv();
        const hyperdrive = env?.HYPERDRIVE?.connectionString;
        if (hyperdrive) return hyperdrive;
        const fallback = process.env.DATABASE_URL;
        if (!fallback) throw new Error(DATABASE_URL_MISSING);
        return fallback;
      })().catch((err) => {
        this.connectionStringPromise = null;
        throw err;
      });
    }
    return this.connectionStringPromise;
  }

  async query(textOrConfig: unknown, values?: unknown[]): Promise<QueryResult> {
    const connectionString = await this.connectionString();
    const client = new Client({ connectionString, connectionTimeoutMillis: 10_000 });
    try {
      await client.connect();
      return await client.query(textOrConfig as never, values as never);
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  async connect(): Promise<PoolClient> {
    const connectionString = await this.connectionString();
    const client = new Client({ connectionString, connectionTimeoutMillis: 10_000 });
    await client.connect();
    const handle = {
      query: (textOrConfig: unknown, values?: unknown[]) => client.query(textOrConfig as never, values as never),
      release: () => {
        void client.end().catch(() => undefined);
      },
    };
    return handle as unknown as PoolClient;
  }

  async end(): Promise<void> {
    // Los Client se abren y cierran por operación; no hay pool persistente.
  }
}

/**
 * Cliente Postgres compartido (server-only). Lazy de verdad: la conexión se crea
 * en el PRIMER query, nunca al importar (builds de Next no fallan sin DATABASE_URL).
 * En Workers usa el binding HYPERDRIVE (Postgres directo de Supabase); en Node/Vercel
 * usa `DATABASE_URL` (pooler de Supabase).
 */
function getPool(): Pool | HyperdrivePool {
  if (!pool) {
    if (isCloudflareWorkersRuntime()) {
      pool = new HyperdrivePool();
    } else {
      const connectionString = process.env.DATABASE_URL;
      if (!connectionString) {
        throw new Error(DATABASE_URL_MISSING);
      }
      pool = new Pool({
        connectionString,
        max: 10,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 10_000,
      });
    }
  }
  return pool;
}

function buildDb(): DB {
  if (current) return current;
  current = drizzle(getPool() as unknown as Pool, {
    schema: { ciszubot, muzicmania, ciszunetwork, ciszu },
    logger: false,
    casing: 'snake_case',
  });
  return current;
}

function buildProxy(): DB {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
  return new Proxy({} as unknown as DB, {
    get(_target, prop: string | symbol) {
      const real = buildDb();
      return Reflect.get(real, prop, real);
    },
  });
}

/**
 * Clientes Drizzle compartidos (server-only). Seguros para importar en cualquier
 * entorno: lanzan el error de DATABASE_URL solo si se ejecuta un query sin ella.
 */
export const db: DB = buildProxy();

/** Cierre del pool (para tests/scripts). */
export async function endPool(): Promise<void> {
  await pool?.end();
  pool = undefined;
  current = undefined;
}