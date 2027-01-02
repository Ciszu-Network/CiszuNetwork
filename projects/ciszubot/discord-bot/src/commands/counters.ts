import { EmbedBuilder, SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import type { BotCommand } from '../types/command';
import { getGuildConfig, updateGuildConfig } from '../services/configService';
import { isStaff, STAFF_ERROR } from '../utils/permissions';
import { langOf, tr } from '../services/i18n';
import {
  COUNTER_EMOJI,
  COUNTER_LABELS,
  COUNTER_TYPES,
  createCounterChannel,
  defaultCounterTemplate,
  isCounterType,
  normalizeCounterTemplate,
  renderCounterName,
  syncGuildCounters,
  type CounterType,
} from '../services/counters';

function parseCounterArgs(args: string[]): { type: CounterType | null; channelToken?: string; template: string } {
  const rest = args.slice(0).filter(Boolean);
  const typeIndex = rest.findIndex((token) => isCounterType(token.toLowerCase()));
  const type = typeIndex >= 0 ? (rest[typeIndex].toLowerCase() as CounterType) : null;
  const withoutType = rest.filter((_, index) => index !== typeIndex);
  const channelToken = withoutType.find((token) => /^<#\d+>$/.test(token) || /^\d{17,20}$/.test(token));
  const templateParts = withoutType.filter((token) => token !== channelToken);
  const template = templateParts.join(' ').replace(/^['"]|['"]$/g, '').trim();
  return { type, channelToken, template };
}

const COUNTER_TYPE_CHOICES = COUNTER_TYPES.map((type) => ({
  name: `${COUNTER_EMOJI[type]} ${COUNTER_LABELS[type].es} / ${COUNTER_LABELS[type].en}`,
  value: type,
}));

const command: BotCommand = {
  name: 'counters',
  description: 'Configura canales contadores con datos reales del servidor',
  aliases: ['contadores', 'stats'],
  usage: 'cz!counters [add <tipo> [#canal] [nombre con {counter}] | remove <tipo> | list]',
  category: 'Configuración',
  slashCommand: new SlashCommandBuilder()
    .setName('counters')
    .setDescription('Configura canales contadores')
    .setDefaultMemberPermissions(0)
    .addSubcommand((s) =>
      s
        .setName('add')
        .setDescription('Añade un contador (crea el canal si no indicas uno)')
        .addStringOption((o) =>
          o
            .setName('tipo')
            .setDescription('Qué contar')
            .setRequired(true)
            .addChoices(...COUNTER_TYPE_CHOICES),
        )
        .addChannelOption((o) => o.setName('canal').setDescription('Canal de voz existente (opcional)').setRequired(false))
        .addStringOption((o) =>
          o.setName('nombre').setDescription('Plantilla del nombre con {counter}; ej: USERS > {counter}').setRequired(false),
        ),
    )
    .addSubcommand((s) =>
      s
        .setName('remove')
        .setDescription('Quita un contador')
        .addStringOption((o) =>
          o
            .setName('tipo')
            .setDescription('Qué contar')
            .setRequired(true)
            .addChoices(...COUNTER_TYPE_CHOICES),
        ),
    )
    .addSubcommand((s) => s.setName('list').setDescription('Lista los contadores')),

  async execute(message, args) {
    const L = await langOf(message);
    if (!message.guild) return;
    const guild = message.guild;
    const guildId = guild.id;
    const cfg = await getGuildConfig(guildId);
    const sub = (args[0] ?? '').toLowerCase();

    const listEmbed = () => {
      const description =
        cfg.counters.length > 0
          ? cfg.counters
              .map((counter) => {
                const type = isCounterType(counter.type) ? counter.type : null;
                const emoji = type ? COUNTER_EMOJI[type] : '•';
                const label = type ? (L === 'en' ? COUNTER_LABELS[type].en : COUNTER_LABELS[type].es) : counter.type;
                const channel = guild.channels.cache.get(counter.channel_id);
                const template = counter.template?.trim() || (channel ? `${channel.name} {counter}` : '');
                return `${emoji} **${label}** → <#${counter.channel_id}>\n   \`${template}\` → ${tr(L, 'vista previa', 'preview')}: **${renderCounterName(template, 0)}**`;
              })
              .join('\n')
          : tr(L, 'Sin contadores configurados.', 'No counters configured.');
      return new EmbedBuilder()
        .setColor('#00d4ff')
        .setTitle(tr(L, '📊 Contadores del servidor', '📊 Server counters'))
        .setDescription(
          `${description}\n\n${tr(L, 'Añade uno: `cz!counters add members #canal USERS > {counter}` o sin canal para crearlo.', 'Add one: `cz!counters add members #channel USERS > {counter}` or omit the channel to create it.')}`,
        )
        .setFooter({ text: tr(L, 'Cada tipo usa un icono distinto', 'Each type uses a distinct icon'), iconURL: message.client.user?.displayAvatarURL() });
    };

    if (!sub || sub === 'list') {
      await message.reply({ embeds: [listEmbed()] });
      return;
    }

    if (!(await isStaff(message))) {
      await message.reply(STAFF_ERROR);
      return;
    }

    if (sub === 'add') {
      const { type, channelToken, template: rawTemplate } = parseCounterArgs(args.slice(1));
      if (!type) {
        await message.reply(
          tr(L, `❌ Uso: \`cz!counters add <${COUNTER_TYPES.join('|')}> [#canal] [nombre con {counter}]\`.`, `❌ Usage: \`cz!counters add <${COUNTER_TYPES.join('|')}> [#channel] [name with {counter}]\`.`),
        );
        return;
      }
      const mentioned = message.mentions?.channels?.first();
      const channelId =
        mentioned?.id ?? channelToken?.replace(/^<#|>$/g, '') ?? undefined;
      const template = normalizeCounterTemplate(rawTemplate, type, L);
      let channel = channelId ? guild.channels.cache.get(channelId) : null;
      if (channelId && !channel) channel = await guild.channels.fetch(channelId).catch(() => null);
      if (!channelId) {
        try {
          channel = await createCounterChannel(guild, type, template);
        } catch {
          await message.reply(
            tr(
              L,
              '❌ No pude crear el canal. Comprueba que el bot tenga permiso **Gestionar canales**.',
              '❌ I could not create the channel. Check that the bot has **Manage Channels** permission.',
            ),
          );
          return;
        }
      }
      if (!channel) {
        await message.reply(tr(L, '❌ No encontré ese canal.', '❌ I could not find that channel.'));
        return;
      }
      const counters = [...cfg.counters.filter((counter) => counter.type !== type), { type, channel_id: channel.id, template }];
      await updateGuildConfig(guildId, { counters });
      await syncGuildCounters(guild);
      const emoji = COUNTER_EMOJI[type];
      await message.reply(
        tr(
          L,
          `✅ Contador ${emoji} **${COUNTER_LABELS[type].es}** → <#${channel.id}>.\nPlantilla: \`${template}\` → se actualiza automáticamente.`,
          `✅ Counter ${emoji} **${COUNTER_LABELS[type].en}** → <#${channel.id}>.\nTemplate: \`${template}\` → updates automatically.`,
        ),
      );
      return;
    }

    if (sub === 'remove') {
      const type = (args[1] ?? '').toLowerCase();
      if (!isCounterType(type)) {
        await message.reply(
          tr(L, `❌ Uso: \`cz!counters remove <${COUNTER_TYPES.join('|')}>\`.`, `❌ Usage: \`cz!counters remove <${COUNTER_TYPES.join('|')}>\`.`),
        );
        return;
      }
      const counters = cfg.counters.filter((counter) => counter.type !== type);
      await updateGuildConfig(guildId, { counters });
      await message.reply(
        tr(L, `✅ Contador **${COUNTER_LABELS[type].es}** eliminado.`, `✅ Counter **${COUNTER_LABELS[type].en}** removed.`),
      );
      return;
    }

    await message.reply(tr(L, '❌ Subcomandos: `add`, `remove`, `list`.', '❌ Subcommands: `add`, `remove`, `list`.'));
  },
};

export default command;
