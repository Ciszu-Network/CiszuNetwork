/**
 * Estado del bot compartido entre el servidor (page.tsx) y el cliente
 * (HomeContent). Solo contiene tipos y funciones puras: la lectura remota
 * vive en cada lado (fetch SSR con revalidate en `page.tsx`, polling en vivo
 * en `useLiveBotStatus`).
 */

/** ID público de la aplicación de Discord (mismo del INVITE_URL). */
export const BOT_ID = '1395532235872141312';

/** Fila de `ciszubot.bot_status` (PostgREST, snake_case). */
export interface BotStatus {
  online: boolean;
  last_seen: string | null;
  started_at: string | null;
  version: string | null;
  guilds: number;
  commands_total: number;
  prefix: string;
  mode?: 'auto' | 'manual';
  reason?: BotOfflineReason | null;
  reason_source?: string | null;
  reason_updated_at?: string | null;
  reason_updated_by?: string | null;
}

/** Razones de offline soportadas por el sistema de estados. */
export type BotOfflineReason = 'maintenance' | 'crash' | 'indefinite' | 'unknown' | 'devcon';

export const BOT_OFFLINE_REASONS: BotOfflineReason[] = [
  'maintenance',
  'crash',
  'indefinite',
  'unknown',
  'devcon',
];

/** Columnas de la fila que consumen web y polling (mantener en sync). */
export const BOT_STATUS_SELECT =
  'online,last_seen,started_at,version,guilds,commands_total,prefix,mode,reason,reason_source,reason_updated_at,reason_updated_by';

/** Estado resuelto (modo auto derivado del heartbeat / modo manual tal cual). */
export interface ResolvedBotStatus {
  online: boolean;
  mode: 'auto' | 'manual';
  reason: BotOfflineReason | null;
  since: string | null;
}

/** Uptime legible a partir de `started_at` (h/m/s). */
export function formatUptime(startedAt: string | null, now: number): string {
  if (!startedAt) return '—';
  const diff = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${diff}s`;
}

/**
 * Diferencia entre el reloj del servidor (cabecera HTTP Date) y el del cliente.
 * Evita falsos positivos cuando el reloj local está desfasado.
 */
let clockOffsetMs = 0;

export function setServerClockOffset(serverDateHeader: string | null | undefined): void {
  if (!serverDateHeader) return;
  const serverNow = Date.parse(serverDateHeader);
  if (!Number.isFinite(serverNow)) return;
  const skew = serverNow - Date.now();
  // Ignorar desfases irrelevantes (< 5 s) y valores absurdos.
  if (Math.abs(skew) > 5_000 && Math.abs(skew) < 24 * 60 * 60 * 1000) clockOffsetMs = skew;
}

export function getClockOffsetMs(): number {
  return clockOffsetMs;
}

/** Margen de frescura del heartbeat (el bot late cada 60s; 5 min tolera cortes). */
export const HEARTBEAT_TTL_MS = 5 * 60 * 1000;

/**
 * El bot envía heartbeat cada 60s: si la última señal tiene más de 5 minutos,
 * se considera desconectado aunque la columna `online` siga en true.
 */
export function isHeartbeatFresh(lastSeen: string | null, now: number): boolean {
  if (!lastSeen) return false;
  const ts = Date.parse(lastSeen);
  return Number.isFinite(ts) && now + clockOffsetMs - ts < HEARTBEAT_TTL_MS;
}

/** ¿El bot está operativo ahora mismo? */
export function isBotOnline(status: BotStatus | null, now: number): boolean {
  if (!status) return false;
  return Boolean(status.online) && isHeartbeatFresh(status.last_seen, now);
}

/**
 * Resuelve el estado efectivo:
 *  · modo 'manual' → online/reason son la verdad fijada por staff/devcon.
 *  · modo 'auto'   → se deriva del heartbeat real (last_seen < 3 min);
 *    si está caído sin motivo conocido, la razón es 'unknown'.
 */
export function resolveBotStatus(status: BotStatus | null, now: number): ResolvedBotStatus {
  if (!status) return { online: false, mode: 'auto', reason: null, since: null };
  const mode: 'auto' | 'manual' = status.mode === 'manual' ? 'manual' : 'auto';
  if (mode === 'manual') {
    // En manual también exigimos heartbeat fresco: "online" forzado no debe
    // ocultar una caída real (crash/suspensión del hosting). El offline manual
    // (online=false) se respeta tal cual.
    const online = Boolean(status.online) && isHeartbeatFresh(status.last_seen, now);
    return {
      online,
      mode,
      reason: online ? null : (status.reason ?? 'unknown'),
      since: status.reason_updated_at ?? status.last_seen,
    };
  }
  const online = Boolean(status.online) && isHeartbeatFresh(status.last_seen, now);
  // Sin VPS 24/7: si el bot cae en modo automático, la razón por defecto es
  // mantenimiento (decisión de producto del 10 oct 2026).
  return { online, mode, reason: online ? null : 'maintenance', since: status.last_seen };
}
