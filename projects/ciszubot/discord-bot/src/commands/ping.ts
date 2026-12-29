import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { BotCommand } from '../types/command';
import { langOf, tr } from '../services/i18n';

const command: BotCommand = {
  name: 'ping',
  description: 'Muestra el ping del bot con "pong"',
  aliases: ['latencia', 'ms', 'pingpong', 'p'],
  usage: 'cz!ping',
  category: 'Utilidad',

  slashCommand: new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Muestra el ping del bot con "pong"'),

  async execute(message, args) {
    const L = await langOf(message);
    const sent = await message.reply(tr(L, '🏓 Calculando ping...', '🏓 Calculating ping...'));
    const messageLatency = (sent as { createdTimestamp?: number }).createdTimestamp
      ? (sent as { createdTimestamp: number }).createdTimestamp - message.createdTimestamp
      : 0;
    const apiLatency = Math.round(message.client.ws.ping);

    const embed = new EmbedBuilder()
      .setColor('#4f46e5')
      .setTitle('🏓 Pong!')
      .setDescription(tr(L, 'Aquí tienes la información de latencia del bot.', 'Here is the bot latency information.'))
      .addFields(
        { name: tr(L, '📨 Latencia de Mensaje', '📨 Message latency'), value: `${messageLatency}ms`, inline: true },
        { name: tr(L, '🌐 Latencia de API', '🌐 API latency'), value: `${apiLatency}ms`, inline: true },
        { name: tr(L, '📊 Estado', '📊 Status'), value: getStatusEmoji(messageLatency, apiLatency, L), inline: true },
      )
      .setFooter({
        text: tr(L, `CiszuBot • Solicitado por ${message.author.tag}`, `CiszuBot • Requested by ${message.author.tag}`),
        iconURL: message.client.user?.displayAvatarURL(),
      })
      .setTimestamp();

    if (typeof sent === 'object' && sent !== null && 'edit' in sent) {
      await (sent as { edit: (c: unknown) => Promise<unknown> }).edit({ content: null, embeds: [embed] });
    } else {
      await message.reply({ embeds: [embed] });
    }
  },
};

function getStatusEmoji(messageLatency: number, apiLatency: number, lang: string): string {
  const avg = (messageLatency + apiLatency) / 2;
  if (avg < 100) return tr(lang, '🟢 Excelente', '🟢 Excellent');
  if (avg < 200) return tr(lang, '🟡 Bueno', '🟡 Good');
  if (avg < 300) return tr(lang, '🟠 Regular', '🟠 Fair');
  return tr(lang, '🔴 Malo', '🔴 Poor');
}

export default command;
