import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { BotCommand } from '../types/command';
import { BOT_COLORS, BOT_FOOTER, LINKS } from '../config/links';
import { langOf, tr } from '../services/i18n';

const command: BotCommand = {
  name: 'invite',
  description: 'Obtén el enlace de invitación del bot',
  aliases: ['invitar', 'añadir', 'add', 'agregar', 'invitacion'],
  usage: 'cz!invite',
  category: 'Utilidad',

  slashCommand: new SlashCommandBuilder()
    .setName('invite')
    .setDescription('Obtén el enlace de invitación del bot'),

  async execute(message) {
    const L = await langOf(message);
    const embed = new EmbedBuilder()
      .setColor(BOT_COLORS.success)
      .setTitle(tr(L, '🤖 Invita a CiszuBot', '🤖 Invite CiszuBot'))
      .setDescription(
        tr(L, '¡Añade a CiszuBot a tu servidor! Solo tienes que pulsar el botón y elegir el servidor al que quieras invitarlo.', 'Add CiszuBot to your server! Just press the button and choose the server you want to invite it to.'),
      )
      .addFields(
        { name: tr(L, '📋 Permisos', '📋 Permissions'), value: tr(L, 'El bot se instala con permisos de administrador para funcionar correctamente en todos los módulos.', 'The bot installs with administrator permissions so every module works correctly.'), inline: false },
        { name: tr(L, '🔗 O enlaza manualmente', '🔗 Or use the direct link'), value: LINKS.invite, inline: false },
      )
      .setFooter(BOT_FOOTER(tr(L, `Solicitado por ${message.author.tag}`, `Requested by ${message.author.tag}`), message.client.user?.displayAvatarURL()))
      .setTimestamp();

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(tr(L, 'Invitar al bot', 'Invite bot')).setURL(LINKS.invite),
    );

    return message.reply({ embeds: [embed], components: [row] });
  },
};

export default command;
