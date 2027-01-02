import { ChannelType, type Client, type Guild, type VoiceChannel } from 'discord.js';
import { getGuildConfig } from './configService';

/**
 * Canales contador (stats del servidor).
 *
 * Cada entrada de `cfg.counters` guarda:
 *   { type, channel_id, template? }
 * donde `template` es el nombre del canal con la variable `{counter}` (el bot
 * la sustituye por el número real). Las entradas antiguas sin `template` se
 * migran al vuelo sustituyendo el último número del nombre actual.
 */

export const COUNTER_TYPES = ['members', 'online', 'bots', 'humans', 'channels', 'roles'] as const;
export type CounterType = (typeof COUNTER_TYPES)[number];

export const COUNTER_EMOJI: Record<CounterType, string> = {
  members: '👥',
  online: '🟢',
  bots: '🤖',
  humans: '🧑',
  channels: '📺',
  roles: '🎭',
};

export const COUNTER_LABELS: Record<CounterType, { es: string; en: string }> = {
  members: { es: 'Miembros', en: 'Members' },
  online: { es: 'En línea', en: 'Online' },
  bots: { es: 'Bots', en: 'Bots' },
  humans: { es: 'Humanos', en: 'Humans' },
  channels: { es: 'Canales', en: 'Channels' },
  roles: { es: 'Roles', en: 'Roles' },
};

export function isCounterType(value: string): value is CounterType {
  return (COUNTER_TYPES as readonly string[]).includes(value);
}

/** Plantilla por defecto para un contador nuevo. */
export function defaultCounterTemplate(type: CounterType, lang: string): string {
  return `${COUNTER_EMOJI[type]} ${lang === 'en' ? COUNTER_LABELS[type].en : COUNTER_LABELS[type].es}: {counter}`;
}

/** Sustituye `{counter}` (y el antiguo `{n}`) por el valor numérico. */
export function renderCounterName(template: string | null | undefined, value: number): string {
  const raw = (template ?? '').trim();
  const withPlaceholder = raw.includes('{counter}') || raw.includes('{n}') ? raw : `${raw || 'counter'} {counter}`.trim();
  const rendered = withPlaceholder
    .replaceAll('{counter}', String(value))
    .replaceAll('{n}', String(value))
    .trim();
  return (rendered || String(value)).slice(0, 100);
}

/** Si una entrada antigua no tiene plantilla, reutiliza el nombre actual. */
export function deriveCounterTemplate(channelName: string): string {
  const name = channelName.trim() || 'counter';
  if (/\d+/.test(name)) return name.replace(/\d+/, '{counter}').slice(0, 100);
  return `${name} {counter}`.slice(0, 100);
}

export function normalizeCounterTemplate(template: string | null | undefined, type: CounterType, lang: string): string {
  const value = (template ?? '').trim();
  if (!value) return defaultCounterTemplate(type, lang);
  if (value.includes('{counter}') || value.includes('{n}')) return value.replaceAll('{n}', '{counter}').slice(0, 100);
  return `${value} {counter}`.slice(0, 100);
}

export async function getGuildCounts(guild: Guild): Promise<Record<CounterType, number>> {
  await guild.members.fetch().catch(() => undefined);
  const bots = guild.members.cache.filter((member) => member.user.bot).size;
  const humans = Math.max(0, guild.memberCount - bots);
  const online = guild.members.cache.filter((member) => member.presence?.status !== 'offline').size;
  return {
    members: guild.memberCount,
    bots,
    humans,
    online,
    channels: guild.channels.cache.size,
    roles: guild.roles.cache.size,
  };
}

/** Renombra todos los canales contador de un servidor con los valores reales. */
export async function syncGuildCounters(guild: Guild): Promise<number> {
  const cfg = await getGuildConfig(guild.id);
  if (!cfg.counters || cfg.counters.length === 0) return 0;
  const counts = await getGuildCounts(guild);
  let changed = 0;
  let permissionError: unknown = null;
  for (const counter of cfg.counters) {
    if (!isCounterType(counter.type)) continue;
    let channel = guild.channels.cache.get(counter.channel_id) as
      | { name: string; setName: (name: string) => Promise<unknown> }
      | undefined;
    if (!channel) {
      const fetched = await guild.channels.fetch(counter.channel_id).catch(() => null);
      channel = fetched
        ? (fetched as unknown as { name: string; setName: (name: string) => Promise<unknown> })
        : undefined;
    }
    if (!channel) continue;
    const template = counter.template?.trim() || deriveCounterTemplate(channel.name);
    const name = renderCounterName(template, counts[counter.type]);
    if (channel.name !== name) {
      try {
        await channel.setName(name);
        changed += 1;
      } catch (error) {
        const code = (error as { code?: number } | null)?.code;
        if (code === 50013 || (error instanceof Error && /missing permissions/i.test(error.message))) {
          permissionError ??= error;
        }
        /* sin permiso o rate limit: se reintenta en el siguiente ciclo */
      }
    }
  }
  if (permissionError) throw permissionError;
  return changed;
}

export async function syncAllCounters(client: Client): Promise<void> {
  for (const guild of client.guilds.cache.values()) {
    await syncGuildCounters(guild).catch(() => undefined);
  }
}

/** Crea un canal de voz contador con el nombre ya calculado. */
export async function createCounterChannel(
  guild: Guild,
  type: CounterType,
  template: string,
): Promise<VoiceChannel> {
  const counts = await getGuildCounts(guild);
  const name = renderCounterName(template, counts[type]);
  const channel = await guild.channels.create({
    name,
    type: ChannelType.GuildVoice,
  });
  return channel as VoiceChannel;
}
