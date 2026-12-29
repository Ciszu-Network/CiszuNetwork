import { ChannelType, EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { BotCommand } from '../types/command';
import { langOf, tr } from '../services/i18n';

const verificationLevels: Record<number, { es: string; en: string }> = {
  0: { es: 'Ninguno', en: 'None' }, 1: { es: 'Bajo', en: 'Low' }, 2: { es: 'Medio', en: 'Medium' }, 3: { es: 'Alto', en: 'High' }, 4: { es: 'Muy Alto', en: 'Very High' },
};

const command: BotCommand = {
  name: 'serverinfo',
  description: 'Muestra información detallada del servidor',
  aliases: ['servidor', 'infoserver', 'guild', 'server', 'guildinfo'],
  usage: 'cz!serverinfo',
  category: 'Información',

  slashCommand: new SlashCommandBuilder()
    .setName('serverinfo')
    .setDescription('Muestra información detallada del servidor'),

  async execute(message, args) {
    const L = await langOf(message);
    const guild = message.guild;
    if (!guild) {
      const errorEmbed = new EmbedBuilder()
        .setColor('#8b5cf6')
        .setTitle(tr(L, '❌ Error', '❌ Error'))
        .setDescription(tr(L, 'Este comando solo puede ser usado en un servidor.', 'This command can only be used in a server.'))
        .addFields({ name: tr(L, '📝 Uso correcto', '📝 Correct usage'), value: tr(L, 'Usa este comando dentro de un servidor de Discord.', 'Use this command inside a Discord server.'), inline: false })
        .setFooter({ text: 'CiszuBot', iconURL: message.client.user?.displayAvatarURL() })
        .setTimestamp();
      return message.reply({ embeds: [errorEmbed] });
    }

    const owner = await guild.fetchOwner().catch(() => null);
    const createdAt = Math.floor(guild.createdTimestamp / 1000);

    const channels = guild.channels.cache;
    const textChannels = channels.filter((c) => c.type === ChannelType.GuildText).size;
    const voiceChannels = channels.filter((c) => c.type === ChannelType.GuildVoice).size;
    const categories = channels.filter((c) => c.type === ChannelType.GuildCategory).size;

    const members = guild.members.cache;
    const humans = members.filter((m) => !m.user.bot).size;
    const bots = members.filter((m) => m.user.bot).size;

    const embed = new EmbedBuilder()
      .setColor('#8b5cf6')
      .setTitle(tr(L, '🏠 Información del Servidor', '🏠 Server Information'))
      .setDescription(tr(L, `Información detallada de **${guild.name}**`, `Detailed information about **${guild.name}**`))
      .setThumbnail(guild.iconURL({ size: 256 }))
      .addFields(
        { name: tr(L, '📛 Nombre del servidor', '📛 Server name'), value: guild.name, inline: true },
        { name: tr(L, '🆔 ID del servidor', '🆔 Server ID'), value: guild.id, inline: true },
        { name: tr(L, '👑 Propietario', '👑 Owner'), value: owner?.user.tag ?? tr(L, 'Desconocido', 'Unknown'), inline: true },
        { name: tr(L, '📅 Creado el', '📅 Created on'), value: `<t:${createdAt}:F>\n<t:${createdAt}:R>`, inline: true },
        { name: tr(L, '👥 Miembros', '👥 Members'), value: tr(L, `**Total:** ${guild.memberCount}\n**Humanos:** ${humans}\n**Bots:** ${bots}`, `**Total:** ${guild.memberCount}\n**Humans:** ${humans}\n**Bots:** ${bots}`), inline: true },
        { name: tr(L, '📺 Canales', '📺 Channels'), value: tr(L, `**Total:** ${channels.size}\n**Texto:** ${textChannels}\n**Voz:** ${voiceChannels}\n**Categorías:** ${categories}`, `**Total:** ${channels.size}\n**Text:** ${textChannels}\n**Voice:** ${voiceChannels}\n**Categories:** ${categories}`), inline: true },
        { name: tr(L, '🎭 Roles', '🎭 Roles'), value: guild.roles.cache.size.toString(), inline: true },
        { name: tr(L, '😀 Emojis', '😀 Emojis'), value: guild.emojis.cache.size.toString(), inline: true },
        { name: tr(L, '🔒 Nivel de verificación', '🔒 Verification level'), value: (verificationLevels[guild.verificationLevel]?.[L] ?? tr(L, 'Desconocido', 'Unknown')), inline: true },
      );

    if (guild.premiumTier > 0) {
      embed.addFields({
        name: tr(L, '💎 Boost', '💎 Boost'),
        value: tr(L, `**Nivel:** ${guild.premiumTier}\n**Boosts:** ${guild.premiumSubscriptionCount}`, `**Tier:** ${guild.premiumTier}\n**Boosts:** ${guild.premiumSubscriptionCount}`),
        inline: true,
      });
    }

    embed.setFooter({
      text: tr(L, `CiszuBot • Solicitado por ${message.author.tag}`, `CiszuBot • Requested by ${message.author.tag}`),
      iconURL: message.client.user?.displayAvatarURL(),
    }).setTimestamp();

    return message.reply({ embeds: [embed] });
  },
};

export default command;
