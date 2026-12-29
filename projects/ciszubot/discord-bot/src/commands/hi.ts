import { EmbedBuilder, SlashCommandBuilder } from 'discord.js';
import type { BotCommand } from '../types/command';
import { langOf, tr } from '../services/i18n';

const mensajesSaludoEs = [
  '¡Qué alegría verte por aquí!', '¡Bienvenido de nuevo!', '¡Espero que tengas un gran día!',
  '¡Qué gusto saludarte!', '¡Qué tal todo?', '¡Me alegra mucho verte!',
  '¡Qué bueno que estás aquí!', '¡Qué onda!', '¡Qué tal tu día!',
  '¡Qué gusto tenerte por aquí!', '¡Qué placer verte!', '¡Qué bueno que llegaste!',
  '¡Qué alegría tenerte aquí!', '¡Qué tal tu estado de ánimo!', '¡Qué gusto encontrarte!',
  '¡Qué bien que estás aquí!', '¡Qué contento estoy de verte!', '¡Qué tal tu semana!',
  '¡Qué alegría que hayas venido!', '¡Qué bueno que te apareciste!',
];

const mensajesSaludoEn = [
  'So glad to see you here!', 'Welcome back!', 'Hope you are having a great day!',
  'Great to greet you!', 'How is everything going?', 'Really happy to see you!',
  'Good to have you here!', 'What is up?', 'How is your day going?',
  'Nice to have you around!', 'A pleasure to see you!', 'Glad you made it!',
  'Great to have you here!', 'How are you feeling today?', 'Nice to run into you!',
  'Good that you are here!', 'Happy to see you!', 'How has your week been?',
  'So glad you came by!', 'Good to see you show up!',
];

const command: BotCommand = {
  name: 'hi',
  description: 'Saluda al usuario con un mensaje amigable',
  aliases: ['hola', 'saludar', 'saludo', 'hello', 'hey', 'hihi', 'h'],
  usage: 'cz!hi [@usuario]',
  category: 'Social',

  slashCommand: new SlashCommandBuilder()
    .setName('hi')
    .setDescription('Saluda al usuario con un mensaje amigable')
    .addUserOption((option) =>
      option.setName('usuario').setDescription('El usuario al que quieres saludar (opcional)').setRequired(false),
    ),

  async execute(message, args) {
    const L = await langOf(message);
    let targetId = message.author.id;
    if (args.length > 0) {
      const mention = message.mentions?.users.first();
      if (mention) targetId = mention.id;
    }

    const list = L === 'en' ? mensajesSaludoEn : mensajesSaludoEs;
    const greeting = list[Math.floor(Math.random() * list.length)];
    const color = Math.floor(Math.random() * 16777215);
    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(tr(L, '👋 ¡Hola!', '👋 Hello!'))
      .setDescription(tr(L, `¡Hola <@${targetId}>! ${greeting}`, `Hi <@${targetId}>! ${greeting}`))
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
