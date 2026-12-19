import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { BotCommand } from '../types/command';
import { langOf, tr } from '../services/i18n';
import { getSiteUrl } from '../services/siteLinks';

/**
 * CiszuBot no es solo Discord: esta ficha recuerda las otras redes y enlaza
 * a las páginas de estado de Telegram y WhatsApp (invitaciones aún no activas).
 */
const command: BotCommand = {
  name: 'platforms',
  description: 'Muestra las redes donde está o estará CiszuBot',
  aliases: ['redes', 'plataformas', 'telegram', 'whatsapp'],
  usage: 'cz!platforms',
  category: 'Utilidad',
  slashCommand: new SlashCommandBuilder()
    .setName('platforms')
    .setDescription('Redes donde está o estará CiszuBot'),
  async execute(message) {
    const L = await langOf(message);
    const embed = new EmbedBuilder()
      .setColor('#5865F2')
      .setTitle(tr(L, 'CiszuBot en más redes', 'CiszuBot on more networks'))
      .setDescription(
        tr(
          L,
          'Discord es mi canal principal, pero también estoy preparando **Telegram** y **WhatsApp**. Las invitaciones se activarán cuando cada integración esté lista.',
          'Discord is my main channel, but I am also preparing **Telegram** and **WhatsApp**. Invites will open once each integration is ready.',
        ),
      )
      .addFields(
        { name: 'Discord', value: `[Invitarme](${getSiteUrl('ciszubot', '/discord')})`, inline: true },
        { name: 'Telegram', value: `[Ver estado](${getSiteUrl('ciszubot', '/invite/telegram')})`, inline: true },
        { name: 'WhatsApp', value: `[Ver estado](${getSiteUrl('ciszubot', '/invite/whatsapp')})`, inline: true },
      )
      .setFooter({
        text: tr(
          L,
          'CiszuBot · pronto en Telegram y WhatsApp',
          'CiszuBot · coming soon to Telegram and WhatsApp',
        ),
      })
      .setTimestamp();
    await message.reply({ embeds: [embed] });
  },
};

export default command;
