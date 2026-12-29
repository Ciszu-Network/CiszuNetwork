import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { BotCommand } from '../types/command';
import { BOT_COLORS, BOT_FOOTER, LINKS } from '../config/links';
import { config } from '../config/index';
import { langOf, tr } from '../services/i18n';

const command: BotCommand = {
  name: 'status',
  description: 'Muestra el estado en vivo del bot y su web',
  aliases: ['stats', 'estado', 'info', 'botinfo', 'uptime'],
  usage: 'cz!status',
  category: 'Información',

  slashCommand: new SlashCommandBuilder()
    .setName('status')
    .setDescription('Muestra el estado en vivo del bot y su web'),

  async execute(message) {
    const L = await langOf(message);
    const totalServers = message.client.guilds?.cache.size ?? 0;
    const totalUsers = message.client.guilds?.cache.reduce((acc, g) => acc + (g.memberCount ?? 0), 0) ?? 0;
    const uptime = formatUptime(message.client.uptime ?? 0);

    const embed = new EmbedBuilder()
      .setColor(BOT_COLORS.success)
      .setTitle(tr(L, '📊 Estado de CiszuBot', '📊 CiszuBot status'))
      .setDescription(
        tr(
          L,
          `El bot está **en línea** y operativo. Estado en vivo disponible también en la web: ${LINKS.website}`,
          `The bot is **online** and operational. Live status is also available on the website: ${LINKS.website}`,
        ),
      )
      .addFields(
        { name: tr(L, '🟢 Estado', '🟢 Status'), value: 'Online', inline: true },
        { name: tr(L, '🏠 Servidores', '🏠 Servers'), value: String(totalServers), inline: true },
        { name: tr(L, '👥 Usuarios', '👥 Users'), value: String(totalUsers), inline: true },
        { name: tr(L, '⏱️ Uptime', '⏱️ Uptime'), value: uptime, inline: true },
        { name: tr(L, '🏓 Latencia API', '🏓 API latency'), value: `${Math.round(message.client.ws.ping)}ms`, inline: true },
        { name: tr(L, '📦 Versión', '📦 Version'), value: config.version ?? 'v3.0.0', inline: true },
      )
      .setFooter(BOT_FOOTER(tr(L, `Solicitado por ${message.author.tag}`, `Requested by ${message.author.tag}`), message.client.user?.displayAvatarURL()))
      .setTimestamp();

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(tr(L, 'Estado en vivo', 'Live status')).setURL(LINKS.website),
    );

    return message.reply({ embeds: [embed], components: [row] });
  },
};

function formatUptime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export default command;
