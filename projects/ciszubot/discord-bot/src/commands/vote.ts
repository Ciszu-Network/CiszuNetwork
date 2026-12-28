import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { BotCommand } from '../types/command';
import { BOT_COLORS, BOT_FOOTER, LINKS } from '../config/links';
import { langOf, tr } from '../services/i18n';

const command: BotCommand = {
  name: 'vote',
  description: 'Vota por CiszuBot en las listas de bots',
  aliases: ['votar', 'voto', 'votación', 'votacion', 'vote'],
  usage: 'cz!vote',
  category: 'Utilidad',

  slashCommand: new SlashCommandBuilder()
    .setName('vote')
    .setDescription('Vota por CiszuBot en las listas de bots'),

  async execute(message) {
    const L = await langOf(message);
    const embed = new EmbedBuilder()
      .setColor(BOT_COLORS.primary)
      .setTitle(tr(L, '🗳️ Vota por CiszuBot', '🗳️ Vote for CiszuBot'))
      .setDescription(
        tr(
          L,
          'Cada voto ayuda a que el bot sea más visible en las listas y llegue a más servidores. Si compartes servidor con CiszuBot recibirás una recompensa en monedas. ¡Gracias por tu apoyo!',
          'Every vote helps the bot become more visible on the lists and reach more servers. If you share a server with CiszuBot you receive a coin reward. Thanks for your support!',
        ),
      )
      .addFields(
        { name: tr(L, '⭐ Top.gg', '⭐ Top.gg'), value: tr(L, 'Vota cada 12 horas para apoyar el bot.', 'Vote every 12 hours to support the bot.'), inline: false },
        { name: '🖥️ Discord Bot List', value: tr(L, 'Vota y deja una reseña en Discord Bot List.', 'Vote and leave a review on Discord Bot List.'), inline: false },
      )
      .setFooter(BOT_FOOTER(tr(L, `Solicitado por ${message.author.tag}`, `Requested by ${message.author.tag}`), message.client.user?.displayAvatarURL()))
      .setTimestamp();

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(tr(L, 'Votar en Top.gg', 'Vote on Top.gg')).setURL(LINKS.topggBotVote),
      new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(tr(L, 'Votar en DBL', 'Vote on DBL')).setURL(LINKS.discordBotListBot),
    );

    return message.reply({ embeds: [embed], components: [row] });
  },
};

export default command;
