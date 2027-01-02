import { ChannelType, Client, EmbedBuilder, PermissionFlagsBits, TextChannel } from 'discord.js';
import { db, sql } from './supabase';
import { logger } from './logger';

/**
 * Cola de acciones del bot (ciszubot.bot_actions): el dashboard y la devcon
 * insertan filas y este poller las ejecuta cada 5s. Es la vía por la que la
 * web puede hacer que el bot envíe mensajes, gestione sorteos y encuestas, y
 * de paso la prueba real de la cadena web → DB → bot → Discord.
 */

interface ActionRow {
  id: number;
  guild_id: string;
  type: string;
  channel_id: string;
  content: string;
  source: string;
}

async function runAction(client: Client, action: ActionRow): Promise<string> {
  const guild = client.guilds.cache.get(action.guild_id);
  if (!guild) return 'error: el bot no está en ese servidor';

  // ─── Canales contador (stats del servidor): crear / editar / sincronizar ───
  if (action.type === 'counter_sync') {
    try {
      const { syncGuildCounters } = await import('./counters');
      const changed = await syncGuildCounters(guild);
      return `ok:${changed}`;
    } catch (error) {
      const code = (error as { code?: number } | null)?.code;
      if (code === 50013 || (error instanceof Error && /missing permissions/i.test(error.message))) {
        return JSON.stringify({
          ok: false,
          code: 'missing_permissions',
          permission: 'ManageChannels',
          message: 'Missing Permissions',
        });
      }
      const message = error instanceof Error ? error.message : String(error);
      return `error: ${message.slice(0, 200)}`;
    }
  }

  if (action.type === 'counter_create' || action.type === 'counter_edit') {
    const fail = (code: string, message: string, permission?: string) =>
      JSON.stringify({ ok: false, code, permission: permission ?? null, message: message.slice(0, 300) });
    try {
      const payload = JSON.parse(action.content || '{}') as Record<string, unknown>;
      const me = guild.members.me ?? (await guild.members.fetchMe().catch(() => null));
      const canManage = Boolean(me?.permissions.has(PermissionFlagsBits.ManageChannels));
      if (!canManage) {
        return fail('missing_permissions', 'Missing Permissions: Manage Channels', 'ManageChannels');
      }
      if (action.type === 'counter_create') {
        const rawName = String(payload.name ?? '').trim();
        const name = (rawName || 'contador').slice(0, 100);
        const channel = await guild.channels.create({
          name,
          type: ChannelType.GuildVoice,
        });
        return JSON.stringify({
          ok: true,
          channelId: channel.id,
          name: channel.name,
          type: channel.type,
          parentId: channel.parentId ?? null,
          position: typeof channel.position === 'number' ? channel.position : 0,
          nsfw: Boolean((channel as { nsfw?: boolean }).nsfw),
        });
      }
      const channelId = String(payload.channel_id ?? action.channel_id ?? '');
      const name = String(payload.name ?? '').trim().slice(0, 100);
      if (!/^\d{17,20}$/.test(channelId) || !name) return fail('invalid_body', 'Canal o nombre inválido');
      const channel = guild.channels.cache.get(channelId) ?? (await guild.channels.fetch(channelId).catch(() => null));
      if (!channel) return fail('channel_not_found', 'Canal no encontrado');
      await channel.setName(name);
      return JSON.stringify({ ok: true, channelId: channel.id, name: channel.name });
    } catch (error) {
      const code = (error as { code?: number } | null)?.code;
      if (code === 50013 || (error instanceof Error && /missing permissions/i.test(error.message))) {
        return fail('missing_permissions', 'Missing Permissions: Manage Channels', 'ManageChannels');
      }
      const message = error instanceof Error ? error.message : String(error);
      return fail('discord_error', message);
    }
  }

  // ─── Acciones del manager de giveaways (payload JSON en content) ───
  if (action.type.startsWith('giveaway_')) {
    try {
      const giveaways = await import('./giveaways');
      const payload = JSON.parse(action.content) as Record<string, unknown>;
      const giveawayId = String(payload.giveaway_id ?? '');

      switch (action.type) {
        case 'giveaway_create': {
          const channelId = String(payload.channel_id ?? '');
          const channel = (guild.channels.cache.get(channelId) ??
            (await guild.channels.fetch(channelId).catch(() => null))) as TextChannel | null;
          if (!channel || !channel.isTextBased()) return 'error: canal no válido';
          const hostId = String(payload.host_id ?? '');
          const hostUser = await client.users.fetch(hostId).catch(() => null);
          const host = hostUser
            ? { id: hostUser.id, tag: hostUser.tag, displayAvatarURL: (o?: { size?: number }) => hostUser.displayAvatarURL(o) }
            : { id: hostId, tag: 'Dashboard', displayAvatarURL: () => '' };
          const res = await giveaways.createGiveaway(guild, channel, {
            prize: String(payload.prize ?? 'Sorteo'),
            winners: Math.max(1, Number(payload.winners) || 1),
            durationMs: Math.max(60_000, (Number(payload.duration_minutes) || 60) * 60_000),
            host,
            requiredRoleIds: Array.isArray(payload.required_role_ids) ? (payload.required_role_ids as string[]) : [],
            grantRoleIds: Array.isArray(payload.grant_role_ids) ? (payload.grant_role_ids as string[]) : [],
            maxParticipants: Math.max(0, Number(payload.max_participants) || 0),
            requiredMessages: Math.max(0, Number(payload.required_messages) || 0),
            bonusRoles: Array.isArray(payload.bonus_roles) ? (payload.bonus_roles as Array<{ role_id: string; multiplier: number }>) : [],
            source: 'dashboard',
          });
          return res.ok
            ? `ok:${res.id}`
            : res.limitReached
              ? `error: límite de ${giveaways.GIVEAWAY_FREE_LIMIT} sorteos activos (#1–#${giveaways.GIVEAWAY_FREE_LIMIT}) en plan free. Libera un cupo o compra premium: ${giveaways.giveawayPremiumUrl()}`
              : 'error: no se pudo crear el sorteo';
        }
        case 'giveaway_pause':
          return (await giveaways.pauseGiveaway(guild, giveawayId)) ? 'ok' : 'error: no se pudo pausar';
        case 'giveaway_resume':
          return (await giveaways.resumeGiveaway(guild, giveawayId)) ? 'ok' : 'error: no se pudo reanudar';
        case 'giveaway_cancel':
          return (await giveaways.cancelGiveaway(guild, giveawayId)) ? 'ok' : 'error: no se pudo cancelar';
        case 'giveaway_reroll': {
          const winner = await giveaways.rerollGiveaway(guild, giveawayId);
          return winner ? `ok:${winner}` : 'error: no hay participantes para relanzar';
        }
        case 'giveaway_remove':
          await giveaways.removeParticipant(giveawayId, String(payload.user_id ?? ''));
          return 'ok';
        case 'giveaway_ban':
          await giveaways.banParticipant(giveawayId, String(payload.user_id ?? ''));
          return 'ok';
        default:
          return 'error: acción desconocida';
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return `error: ${message.slice(0, 200)}`;
    }
  }

  // ─── Encuestas creadas desde el dashboard (payload JSON en content) ───
  if (action.type === 'poll_create') {
    try {
      const payload = JSON.parse(action.content) as Record<string, unknown>;
      const channel = (guild.channels.cache.get(action.channel_id) ??
        (await guild.channels.fetch(action.channel_id).catch(() => null))) as TextChannel | null;
      if (!channel || !channel.isTextBased()) return 'error: canal no válido';
      const authorId = String(payload.author_id ?? '');
      if (!authorId) return 'error: autor no válido';
      const member = await guild.members.fetch(authorId).catch(() => null);
      const user = member?.user ?? (await client.users.fetch(authorId).catch(() => null));
      const author = {
        id: authorId,
        tag: user?.tag ?? 'Dashboard',
        displayAvatarURL: () => user?.displayAvatarURL() ?? '',
      };
      const options = Array.isArray(payload.options) ? payload.options.map((o) => String(o)) : [];
      const minutes = Math.max(0, Number(payload.duration_minutes) || 0);
      const { getGuildConfig } = await import('./configService');
      const polls = await import('./polls');
      const cfg = await getGuildConfig(guild.id);
      const res = await polls.createPoll(
        client,
        channel,
        author,
        String(payload.question ?? ''),
        options,
        Boolean(payload.anonymous),
        minutes > 0 ? minutes * 60_000 : null,
        cfg,
        member ? [...member.roles.cache.keys()] : [],
      );
      return res.ok ? `ok:${res.id}` : `error: ${res.reason ?? 'no se pudo crear la encuesta'}`;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return `error: ${message.slice(0, 200)}`;
    }
  }

  // ─── Encuestas cerradas desde el dashboard ───
  if (action.type === 'poll_close') {
    try {
      const payload = JSON.parse(action.content) as Record<string, unknown>;
      const pollId = Number(payload.poll_id);
      if (!Number.isInteger(pollId) || pollId <= 0) return 'error: encuesta no válida';
      const polls = await import('./polls');
      const res = await polls.closePoll(
        client,
        pollId,
        { id: String(payload.author_id ?? ''), staff: true },
        action.guild_id,
      );
      return res.ok ? `ok:${res.winner ?? ''}` : `error: ${res.reason ?? 'no se pudo cerrar la encuesta'}`;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return `error: ${message.slice(0, 200)}`;
    }
  }

  const channel = (guild.channels.cache.get(action.channel_id) ??
    (await guild.channels.fetch(action.channel_id).catch(() => null))) as TextChannel | null;
  if (!channel || !channel.isTextBased()) return 'error: canal no válido o sin acceso';

  try {
    if (action.type === 'say') {
      const embed = new EmbedBuilder()
        .setColor('#4f46e5')
        .setDescription(action.content.slice(0, 4000))
        .setFooter({ text: `CiszuBot • ${action.source}` })
        .setTimestamp();
      await channel.send({ embeds: [embed] });
    } else {
      await channel.send({ content: action.content.slice(0, 2000) });
    }
    return 'ok';
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return `error: ${message.slice(0, 200)}`;
  }
}

async function tick(client: Client): Promise<void> {
  try {
    const rows = (await db.execute(sql`
      select id, guild_id, type, channel_id, content, source
      from ciszubot.bot_actions
      where processed = false
      order by created_at asc
      limit 10
    `)) as unknown as { rows?: ActionRow[] } | ActionRow[];
    const pending = Array.isArray(rows) ? rows : (rows.rows ?? []);
    for (const action of pending) {
      const result = await runAction(client, action);
      await db.execute(sql`
        update ciszubot.bot_actions
        set processed = true, processed_at = now(), result = ${result}
        where id = ${action.id}
      `);
      logger.info(`Acción ${action.id} (${action.type}, ${action.source}): ${result}`);
    }
  } catch (error) {
    logger.warn('bot_actions poller:', error);
  }
}

/** Arranca el poller de acciones (cada 5 segundos). */
export function scheduleActions(client: Client): void {
  setInterval(() => void tick(client), 5_000);
}
