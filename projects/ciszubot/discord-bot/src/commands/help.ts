import { ActionRowBuilder, EmbedBuilder, SlashCommandBuilder, StringSelectMenuBuilder } from 'discord.js';
import type { BotCommand } from '../types/command';
import { LINKS, BOT_ASSETS } from '../config/links';
import { resolveFeatureForCommand, isPremiumCommand } from '../config/features';
import { getFeatureState, isPremiumBeta } from '../services/featureFlags';
import { getGuildConfig, isNsfwUnlocked } from '../services/configService';
import { langOf, tr } from '../services/i18n';

const emojiMap: Record<string, string> = {
  ping: '🏓', pong: '🏓', help: '📖', say: '💬', directsay: '💬', confess: '🤫',
  hi: '👋', bye: '👋', profile: '👤', test: '🧪', info: 'ℹ️', stats: '📊',
  server: '🏠', user: '👤', '8ball': '🎱', serverinfo: '🏠',
  bump: '🚀', promo: '🌐', invite: '🤖', vote: '🗳️', donate: '💜', links: '🔗', status: '📊',
};

/** Emoji propio por CATEGORÍA (el menú y los campos del help lo usan). */
const categoryEmoji: Record<string, string> = {
  'Música': '🎵',
  'Diversión': '🎮',
  'Economía': '💰',
  'Información': '📖',
  'Utilidad': '🧰',
  'Moderación': '🛡️',
  'Configuración': '⚙️',
  'Niveles': '📈',
  'Social': '👥',
  'Presentación': '👤',
  'Búsqueda': '🔎',
  'Secreto': '🕵️',
  'General': '📁',
  '+18': '🔞',
};
const catEmoji = (cat: string): string => categoryEmoji[cat] ?? '📁';
const CAT_EN: Record<string, string> = {
  'Música': 'Music', 'Diversión': 'Fun', 'Economía': 'Economy', 'Información': 'Information',
  'Utilidad': 'Utility', 'Moderación': 'Moderation', 'Configuración': 'Configuration', 'Niveles': 'Levels',
  'Social': 'Social', 'Presentación': 'Profile', 'Búsqueda': 'Search', 'Secreto': 'Secret',
  'General': 'General', '+18': '+18',
};
const catName = (cat: string, L: 'es' | 'en') => (L === 'en' ? (CAT_EN[cat] ?? cat) : cat);
const noDesc = (L: 'es' | 'en') => tr(L, 'Sin descripción', 'No description');


const command: BotCommand = {
  name: 'help',
  description: 'Muestra información del bot y lista de comandos disponibles',
  aliases: ['ayuda', 'comandos', 'botinfo', 'comando', 'commands', 'botayuda', 'botcomandos', 'bothelp', 'h', 'cmds', 'cmd'],
  usage: 'cz!help [comando|categoría]',
  category: 'Información',

  slashCommand: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Muestra información del bot y lista de comandos disponibles')
    .addStringOption((option) =>
      option.setName('comando').setDescription('Nombre del comando para obtener información detallada').setRequired(false),
    ),

  async execute(message, args) {
    const L = await langOf(message);
    const commands = message.client.commands as unknown as {
      commands: Map<string, BotCommand>;
      aliases: Map<string, string>;
    };
    const allCommands = Array.from(commands.commands.values());
    const cfg = message.guild ? await getGuildConfig(message.guild.id) : null;
    const nsfwState = await getFeatureState('nsfw');
    const nsfwAllowed = Boolean(nsfwState.enabled && cfg && isNsfwUnlocked(cfg) && cfg.nsfw_commands_enabled);
    const listedCommands = allCommands.filter((c) => c.category !== '+18' || nsfwAllowed);

    // Comando específico
    if (args.length > 0) {
      const name = args[0].toLowerCase();
      const found = allCommands.find((c) => c.name === name || c.aliases.includes(name));
      const categoryMatch = Array.from(new Set(listedCommands.map((c) => c.category || 'General'))).find(
        (cat) => cat.toLowerCase() === name,
      );
      if (!found && categoryMatch) {
        if (categoryMatch === '+18' && !nsfwAllowed) {
          return message.reply(
            tr(
              L,
              '🔞 La categoría +18 está desactivada. Activa los tres candados en el dashboard → **General** → **+18**.',
              '🔞 The +18 category is disabled. Enable all three locks in the dashboard → **General** → **+18**.',
            ),
          );
        }
        const list = listedCommands.filter((c) => (c.category || 'General') === categoryMatch);
        const lines = list.map((c) => `\`cz!${c.name}\` - ${c.description || noDesc(L)}`);
        const description = lines.join('\n');
        const categoryEmbed = new EmbedBuilder()
          .setColor('#4f46e5')
          .setTitle(`${catEmoji(categoryMatch)} ${catName(categoryMatch, L)}`)
          .setDescription(description.length > 4000 ? `${description.slice(0, 3990)}…` : description)
          .setFooter({
            text: tr(L, `CiszuBot • ${list.length} comandos`, `CiszuBot • ${list.length} commands`),
            iconURL: message.client.user?.displayAvatarURL(),
          })
          .setTimestamp();
        return message.reply({ embeds: [categoryEmbed] });
      }
      if (!found) {
        const errorEmbed = new EmbedBuilder()
          .setColor('#4f46e5')
          .setTitle(tr(L, '❌ Comando no encontrado', '❌ Command not found'))
          .setDescription(tr(L, `No se encontró el comando \`${name}\``, `Command \`${name}\` was not found`))
          .addFields({ name: tr(L, '💡 Sugerencia', '💡 Suggestion'), value: tr(L, 'Usa `cz!help` para ver todos los comandos disponibles', 'Use `cz!help` to see all available commands'), inline: false })
          .setFooter({ text: 'CiszuBot', iconURL: message.client.user?.displayAvatarURL() })
          .setTimestamp();
        return message.reply({ embeds: [errorEmbed] });
      }

      const embed = new EmbedBuilder()
        .setColor('#4f46e5')
        .setTitle(tr(L, `📖 Comando: ${found.name}`, `📖 Command: ${found.name}`))
        .setDescription(found.description || tr(L, 'Sin descripción disponible', 'No description available'))
        .addFields(
          { name: tr(L, '📝 Uso', '📝 Usage'), value: `\`${found.usage || `cz!${found.name}`}\``, inline: true },
          { name: tr(L, '📂 Categoría', '📂 Category'), value: catName(found.category || 'General', L), inline: true },
        );
      if (found.aliases.length > 0) {
        embed.addFields({ name: '🔗 Aliases', value: found.aliases.map((a) => `\`${a}\``).join(', '), inline: false });
      }
      const detailSlug = resolveFeatureForCommand(found);
      const detailState = detailSlug ? await getFeatureState(detailSlug) : null;
      if (detailState && !detailState.enabled) {
        embed.addFields({ name: tr(L, '⛔ Desactivada', '⛔ Disabled'), value: detailState.reason ?? tr(L, 'Sin motivo especificado', 'No reason specified'), inline: false });
      }
      if (found.category === '+18' && !nsfwAllowed) {
        embed.addFields({
          name: tr(L, '🔞 +18 desactivado', '🔞 +18 disabled'),
          value: tr(L, 'Actívalo en el dashboard → **General** → **+18**.', 'Enable it in the dashboard → **General** → **+18**.'),
          inline: false,
        });
      }
      if (isPremiumCommand(found)) {
        const beta = await isPremiumBeta();
        embed.addFields({
          name: '⭐ Premium',
          value: beta ? tr(L, 'Gratis durante la beta', 'Free during beta') : tr(L, 'Requiere Premium del servidor', 'Requires server Premium'),
          inline: false,
        });
      }
      embed.setThumbnail(BOT_ASSETS.isotype);
      embed.setFooter({
        text: tr(L, `CiszuBot • Solicitado por ${message.author.tag}`, `CiszuBot • Requested by ${message.author.tag}`),
        iconURL: message.client.user?.displayAvatarURL(),
      }).setTimestamp();

      return message.reply({ embeds: [embed] });
    }

    // Help general
    const totalServers = message.client.guilds?.cache.size ?? 1;
    const embed = new EmbedBuilder()
      .setColor('#4f46e5')
      .setTitle(tr(L, '🤖 CiszuBot - Ayuda y Comandos', '🤖 CiszuBot - Help & Commands'))
      .setDescription(tr(L, `¡Hola! Soy CiszuBot, el bot todo en uno. Tengo **${listedCommands.length} comandos** disponibles y estoy sirviendo en **${totalServers} servidor(es)**.`, `Hi! I am CiszuBot, the all-in-one bot. I have **${listedCommands.length} commands** available and I am serving **${totalServers} server(s)**.`))
      .setThumbnail(BOT_ASSETS.isotype)
      .setImage(BOT_ASSETS.wordmark)
      .setFooter({
        text: tr(L, `CiszuBot • Solicitado por ${message.author.tag}`, `CiszuBot • Requested by ${message.author.tag}`),
        iconURL: message.client.user?.displayAvatarURL(),
      })
      .setTimestamp();

    const categories: Record<string, string[]> = {};
    for (const cmd of listedCommands) {
      const cat = cmd.category || 'General';
      (categories[cat] ??= []).push(`\`cz!${cmd.name}\` - ${cmd.description || noDesc(L)}`);
    }
    const categoryEntries = Object.entries(categories).sort(([a], [b]) => {
      if (a === '+18') return 1;
      if (b === '+18') return -1;
      return 0;
    });

    // Discord limita cada campo a 1024 caracteres, el embed a 25 campos y el
    // total del embed a 6000 caracteres: con ~100 comandos una categoría puede
    // pasarse y addFields LANZA ("Received one or more errors") tumbando el
    // comando entero. Se trocea por líneas y se corta con aviso si no cabe.
    const MAX_FIELD_VALUE = 1000;
    const MAX_CATEGORY_FIELDS = 22; // deja hueco a los 3 campos informativos
    const MAX_CATEGORY_CHARS = 5100; // margen bajo los 6000 totales del embed
    const chunkLines = (lines: string[]): string[] => {
      const chunks: string[] = [];
      let current = '';
      for (const line of lines) {
        if (current && current.length + 1 + line.length > MAX_FIELD_VALUE) {
          chunks.push(current);
          current = line;
        } else {
          current = current ? `${current}\n${line}` : line;
        }
      }
      if (current) chunks.push(current);
      return chunks;
    };

    let usedFields = 0;
    let usedChars = 0;
    let omittedCommands = 0;
    for (const [cat, list] of categoryEntries) {
      const sample = allCommands.find((c) => (c.category || 'General') === cat);
      const catSlug = sample ? resolveFeatureForCommand(sample) : null;
      const catState = catSlug ? await getFeatureState(catSlug) : null;
      const mark = catState && !catState.enabled ? tr(L, ' · ⛔ desactivada', ' · ⛔ disabled') : '';
      const chunks = chunkLines(list);
      for (const [i, chunk] of chunks.entries()) {
        if (usedFields >= MAX_CATEGORY_FIELDS || usedChars + chunk.length > MAX_CATEGORY_CHARS) {
          omittedCommands += chunk.split('\n').length;
          continue;
        }
        embed.addFields({
          name: `${catEmoji(cat)} ${catName(cat, L)}${mark}${i > 0 ? ' (cont.)' : ''}`,
          value: chunk,
          inline: false,
        });
        usedFields += 1;
        usedChars += chunk.length;
      }
    }
    if (omittedCommands > 0) {
      embed.addFields({
        name: tr(L, '➕ Más comandos', '➕ More commands'),
        value: tr(L, `Hay **${omittedCommands}** comandos más. Usa el menú de abajo o \`cz!help <categoría>\` para verlos, o la lista completa en ${LINKS.website}/commands`, `There are **${omittedCommands}** more commands. Use the menu below or \`cz!help <category>\` to see them, or the full list at ${LINKS.website}/commands`),
        inline: false,
      });
    }

    if (!nsfwAllowed) {
      embed.addFields({
        name: tr(L, '🔞 +18 · ⛔ desactivada', '🔞 +18 · ⛔ disabled'),
        value: tr(L, 'Activa los tres candados en el dashboard → **General** → **+18** para ver estos comandos.', 'Enable all three locks in the dashboard → **General** → **+18** to see these commands.'),
        inline: false,
      });
    }

    embed.addFields(
      {
        name: tr(L, '🔧 Información del Bot', '🔧 Bot Information'),
        value: `• ${tr(L, 'Prefijo', 'Prefix')}: \`cz!\`\n• ${tr(L, 'Comandos', 'Commands')}: ${allCommands.length}\n• ${tr(L, 'Servidores', 'Servers')}: ${totalServers}\n• ${tr(L, 'Idioma', 'Language')}: ${L === 'en' ? 'English' : 'Español'}`,
        inline: true,
      },
      {
        name: tr(L, '🌟 Consejos Rápidos', '🌟 Quick Tips'),
        value: tr(L, '• Usa `cz!help <comando>` para info detallada\n• Puedes mencionarme en lugar del prefijo\n• Los comandos no distinguen mayúsculas', '• Use `cz!help <command>` for detailed info\n• You can mention me instead of the prefix\n• Commands are case-insensitive'),
        inline: true,
      },
      {
        name: tr(L, '🌐 Web oficial', '🌐 Official website'),
        value: tr(L, `Estado en vivo, comandos, votación y soporte: ${LINKS.website}`, `Live status, commands, voting and support: ${LINKS.website}`),
        inline: false,
      },
    );

    // Menú de selección por categorías (máx. 25 opciones del API de Discord)
    const catOptions = Array.from(new Set(listedCommands.map((c) => c.category || 'General')))
      .filter((cat) => cat !== '+18')
      .sort();
    catOptions.push('+18');
    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId('help_select')
      .setPlaceholder(tr(L, 'Selecciona una categoría de comandos', 'Select a command category'))
      .addOptions(
        catOptions.slice(0, 25).map((cat) => ({
          label: catName(cat, L),
          description: cat === '+18' ? tr(L, 'Contenido para adultos (solo canales NSFW)', 'Adult content (NSFW channels only)') : tr(L, `Comandos de la categoría ${catName(cat, L)}`, `Commands in the ${catName(cat, L)} category`),
          value: `cat:${cat}`,
          emoji: catEmoji(cat),
          disabled: cat === '+18' && !nsfwAllowed,
        })),
      );

    const row = new ActionRowBuilder().addComponents(selectMenu);

    return message.reply({ embeds: [embed], components: [row] });
  },
};

export default command;
