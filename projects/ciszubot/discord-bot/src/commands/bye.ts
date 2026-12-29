import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { BotCommand } from '../types/command';
import { langOf, tr } from '../services/i18n';

const mensajesDespedidaEs = [
  '¡Que tengas un buen día!', '¡Nos vemos pronto!', '¡Cuídate mucho!', '¡Fue un placer verte!',
  '¡Que todo te vaya bien!', '¡Que tengas suerte!', '¡Espero verte de nuevo pronto!',
  '¡Que tengas un excelente día!', '¡Gracias por tu visita!', '¡Que la fuerza te acompañe!',
  '¡Que tengas un día maravilloso!', '¡Fue genial verte!', '¡Que todo te salga bien!',
  '¡Que tengas un gran día!', '¡Espero que nos veamos pronto!', '¡Que tengas una semana excelente!',
  '¡Gracias por tu tiempo!', '¡Que el universo te sonría!', '¡Que todo te vaya de maravilla!',
];

const saludosDespedidaEs = ['¡Adiós', '¡Chao', '¡Hasta luego', '¡Hasta la próxima'];

const mensajesDespedidaEn = [
  'Have a great day!', 'See you soon!', 'Take care!', 'It was a pleasure to see you!',
  'Hope everything goes well!', 'Good luck!', 'Hope to see you again soon!',
  'Have an excellent day!', 'Thanks for stopping by!', 'May the force be with you!',
  'Have a wonderful day!', 'It was great to see you!', 'Hope all goes well!',
  'Have a lovely day!', 'Hope we meet again soon!', 'Have a great week!',
  'Thanks for your time!', 'May the universe smile on you!', 'Hope everything goes wonderfully!',
];

const saludosDespedidaEn = ['Goodbye', 'Bye', 'See you later', 'Until next time'];

const command: BotCommand = {
  name: 'bye',
  description: 'Se despide del usuario con un mensaje amigable',
  aliases: ['adios', 'despedir', 'despedida', 'chao', 'hasta-luego', 'byebye', 'b'],
  usage: 'cz!bye [@usuario]',
  category: 'Social',

  slashCommand: new SlashCommandBuilder()
    .setName('bye')
    .setDescription('Se despide del usuario con un mensaje amigable')
    .addUserOption((option) =>
      option.setName('usuario').setDescription('El usuario al que quieres despedir (opcional)').setRequired(false),
    ),

  async execute(message, args) {
    const L = await langOf(message);
    let targetId = message.author.id;
    if (args.length > 0) {
      const mention = message.mentions?.users.first();
      if (mention) targetId = mention.id;
    }

    const saludos = L === 'en' ? saludosDespedidaEn : saludosDespedidaEs;
    const mensajes = L === 'en' ? mensajesDespedidaEn : mensajesDespedidaEs;
    const saludo = saludos[Math.floor(Math.random() * saludos.length)];
    const final = mensajes[Math.floor(Math.random() * mensajes.length)];
    const color = Math.floor(Math.random() * 16777215);

    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(tr(L, '👋 ¡Adiós!', '👋 Goodbye!'))
      .setDescription(tr(L, `${saludo} <@${targetId}>! ${final}`, `${saludo} <@${targetId}>! ${final}`))
      .setThumbnail(message.client.user?.displayAvatarURL() ?? null)
      .setFooter({
        text: tr(L, `CiszuBot • Solicitado por ${message.author.tag}`, `CiszuBot • Requested by ${message.author.tag}`),
        iconURL: message.client.user?.displayAvatarURL(),
      })
      .setTimestamp();

    return message.reply({ embeds: [embed] });
  },
};

export default command;
