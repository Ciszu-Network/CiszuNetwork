import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { BotCommand } from '../types/command';
import { langOf, tr } from '../services/i18n';

const command: BotCommand = {
  name: 'profile',
  description: 'Muestra información detallada del usuario',
  aliases: ['perfil', 'usuario', 'info-usuario', 'userinfo', 'u', 'perfil-usuario'],
  usage: 'cz!profile [@usuario]',
  category: 'Social',

  slashCommand: new SlashCommandBuilder()
    .setName('profile')
    .setDescription('Muestra información detallada del usuario')
    .addUserOption((option) =>
      option.setName('usuario').setDescription('El usuario del que quieres obtener información (opcional)').setRequired(false),
    ),

  async execute(message, args) {
    const L = await langOf(message);
    let targetUserId = message.author.id;
    if (args.length > 0) {
      const mention = message.mentions?.users.first();
      if (mention) targetUserId = mention.id;
    }

    const targetUser = message.client.users?.cache.get(targetUserId) ?? message.author;
    const guild = message.guild;

    const accountCreated = Math.floor(targetUser.createdTimestamp / 1000);
    const embed = new EmbedBuilder()
      .setColor('#8b5cf6')
      .setTitle(tr(L, `👤 Perfil de ${targetUser.username}`, `👤 ${targetUser.username}'s profile`))
      .setDescription(tr(L, 'Información detallada del usuario', 'Detailed user information'))
      .setThumbnail(targetUser.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: tr(L, '📛 Nombre de usuario', '📛 Username'), value: targetUser.username, inline: true },
        { name: '🆔 ID', value: targetUser.id, inline: true },
        { name: tr(L, '📅 Cuenta creada', '📅 Account created'), value: `<t:${accountCreated}:F>\n<t:${accountCreated}:R>`, inline: true },
        { name: tr(L, '🖼️ Avatar', '🖼️ Avatar'), value: tr(L, `[Enlace al avatar](${targetUser.displayAvatarURL({ size: 1024 })})`, `[Avatar link](${targetUser.displayAvatarURL({ size: 1024 })})`), inline: true },
        { name: tr(L, '🤖 Es un bot', '🤖 Is a bot'), value: targetUser.bot ? tr(L, 'Sí', 'Yes') : tr(L, 'No', 'No'), inline: true },
      );

    if (guild) {
      try {
        const member = await guild.members.fetch(targetUserId);
        if (member) {
          const joined = Math.floor((member.joinedTimestamp ?? Date.now()) / 1000);
          const roles = member.roles.cache
            .filter((r) => r.name !== '@everyone')
            .map((r) => r.toString())
            .slice(0, 10);
          embed.addFields(
            { name: tr(L, '🏠 Se unió al servidor', '🏠 Joined the server'), value: `<t:${joined}:F>\n<t:${joined}:R>`, inline: true },
            { name: tr(L, '🎭 Apodo', '🎭 Nickname'), value: member.nickname || tr(L, 'Sin apodo', 'No nickname'), inline: true },
            { name: tr(L, '🏆 Rol más alto', '🏆 Highest role'), value: member.roles.highest.toString(), inline: true },
          );
          if (roles.length > 0) {
            embed.addFields({
              name: tr(L, `🎯 Roles (${member.roles.cache.size - 1})`, `🎯 Roles (${member.roles.cache.size - 1})`),
              value: roles.join(', ') + (member.roles.cache.size > 11 ? '...' : ''),
              inline: false,
            });
          }
          embed.addFields({
            name: tr(L, '📱 Estado', '📱 Status'),
            value: member.presence?.status || tr(L, 'Desconectado', 'Offline'),
            inline: true,
          });
        }
      } catch {
        // usuario no está en el servidor
      }
    }

    embed.setFooter({
      text: tr(L, `CiszuBot • Solicitado por ${message.author.tag}`, `CiszuBot • Requested by ${message.author.tag}`),
      iconURL: message.client.user?.displayAvatarURL(),
    }).setTimestamp();

    return message.reply({ embeds: [embed] });
  },
};

export default command;
