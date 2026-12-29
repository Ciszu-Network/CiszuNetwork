import { EmbedBuilder, SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import type { BotCommand } from '../types/command';
import { getGuildConfig, updateGuildConfig } from '../services/configService';
import { langOf, tr } from '../services/i18n';
import {
  COUNTER_EMOJI,
  COUNTER_LABELS,
  COUNTER_TYPES,
  createCounterChannel,
  isCounterType,
  normalizeCounterTemplate,
  syncGuildCounters,
  type CounterType,
} from '../services/counters';

const LANG_ALIASES: Record<string, 'es' | 'en'> = {
  es: 'es',
  'es-latam': 'es',
  'es-es': 'es',
  español: 'es',
  espanol: 'es',
  spanish: 'es',
  en: 'en',
  'en-us': 'en',
  'en-uk': 'en',
  inglés: 'en',
  ingles: 'en',
  english: 'en',
};

const langLabel = (lang: 'es' | 'en', target: 'es' | 'en') =>
  lang === 'es' ? (target === 'es' ? 'español' : 'inglés') : target === 'es' ? 'Spanish' : 'English';

const setPrefix = (): BotCommand => ({
  name: 'setprefix',
  description: 'Cambia el prefijo del bot en este servidor',
  aliases: ['prefix', 'prefijo'],
  usage: 'cz!setprefix <prefijo>',
  category: 'Configuración',
  permissions: [PermissionFlagsBits.ManageGuild],
  slashCommand: new SlashCommandBuilder()
    .setName('setprefix')
    .setDescription('Cambia el prefijo del bot')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((o) => o.setName('prefijo').setDescription('Nuevo prefijo').setRequired(true)),
  async execute(message, args) {
    const L = await langOf(message);
    if (!message.guild) return;
    if (message.member && !message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      await message.reply(tr(L, '❌ Necesitas permiso de **Gestionar Servidor**.', '❌ You need the **Manage Server** permission.'));
      return;
    }
    const prefix = (args[0] ?? '').trim();
    if (!prefix || prefix.length > 3) {
      await message.reply(tr(L, '❌ El prefijo debe tener 1-3 caracteres.', '❌ The prefix must be 1-3 characters long.'));
      return;
    }
    await updateGuildConfig(message.guild.id, { prefix });
    const embed = new EmbedBuilder()
      .setColor('#00d4ff')
      .setTitle(tr(L, '✅ Prefijo actualizado', '✅ Prefix updated'))
      .setDescription(tr(L, `El nuevo prefijo es **${prefix}**.`, `The new prefix is **${prefix}**.`))
      .setFooter({ text: `CiszuBot • ${message.author.tag}`, iconURL: message.author.displayAvatarURL() })
      .setTimestamp();
    await message.reply({ embeds: [embed] });
  },
});

const setLang = (): BotCommand => ({
  name: 'setlang',
  description: 'Cambia el idioma del bot en este servidor (es/en)',
  aliases: ['idioma', 'language', 'lang'],
  usage: 'cz!setlang <es|en>',
  category: 'Configuración',
  permissions: [PermissionFlagsBits.ManageGuild],
  slashCommand: new SlashCommandBuilder()
    .setName('setlang')
    .setDescription('Cambia el idioma del bot (es/en)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((o) =>
      o
        .setName('idioma')
        .setDescription('Idioma')
        .addChoices({ name: 'Español', value: 'es' }, { name: 'English', value: 'en' })
        .setRequired(true)
    ),
  async execute(message, args) {
    const L = await langOf(message);
    if (!message.guild) return;
    if (message.member && !message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      await message.reply(tr(L, '❌ Necesitas permiso de **Gestionar Servidor**.', '❌ You need the **Manage Server** permission.'));
      return;
    }
    const raw = (args[0] ?? '').toLowerCase();
    const lang = LANG_ALIASES[raw];
    if (!lang) {
      await message.reply(tr(L, '❌ Uso: `cz!setlang <es|en>`', '❌ Usage: `cz!setlang <es|en>`'));
      return;
    }
    await updateGuildConfig(message.guild.id, { lang });
    // La respuesta usa ya el idioma nuevo: el cambio se refleja al instante.
    await message.reply(
      tr(
        lang,
        `✅ Idioma del bot actualizado a **${langLabel(lang, 'es')}**.`,
        `✅ Bot language updated to **${langLabel(lang, 'en')}**.`,
      ),
    );
  },
});

const setupWelcome = (): BotCommand => ({
  name: 'setupwelcome',
  description: 'Configura el canal y mensaje de bienvenidas',
  aliases: ['welcome', 'bienvenidas'],
  usage: 'cz!setupwelcome <#canal> [mensaje]  |  variables: {user} {guild} {members}',
  category: 'Configuración',
  permissions: [PermissionFlagsBits.ManageGuild],
  slashCommand: new SlashCommandBuilder()
    .setName('setupwelcome')
    .setDescription('Configura el canal de bienvenidas')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption((o) => o.setName('canal').setDescription('Canal de bienvenidas').setRequired(true))
    .addStringOption((o) => o.setName('mensaje').setDescription('Mensaje (variables: {user} {guild} {members})').setRequired(false)),
  async execute(message, args) {
    const L = await langOf(message);
    if (!message.guild) return;
    if (message.member && !message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      await message.reply(tr(L, '❌ Necesitas permiso de **Gestionar Servidor**.', '❌ You need the **Manage Server** permission.'));
      return;
    }
    const channel = (message.mentions?.channels?.first() ?? message.guild.channels.cache.get(args[0] ?? '')) as never as { id: string } | undefined;
    if (!channel) {
      await message.reply(tr(L, '❌ Menciona un canal: `cz!setupwelcome #canal [mensaje]`', '❌ Mention a channel: `cz!setupwelcome #channel [message]`'));
      return;
    }
    const raw = args.filter((arg) => !/^<#\d+>$/.test(arg) && arg !== args[0]);
    const msg = raw.join(' ').trim() || tr(L, 'Bienvenido/a {user} a {guild}!', 'Welcome {user} to {guild}!');
    await updateGuildConfig(message.guild.id, { welcome_channel_id: channel.id, welcome_message: msg });
    await message.reply(tr(L, `✅ Bienvenidas activadas en <#${channel.id}> con el mensaje:\n> ${msg}`, `✅ Welcome enabled in <#${channel.id}> with the message:\n> ${msg}`));
  },
});

const setupGoodbye = (): BotCommand => ({
  name: 'setupgoodbye',
  description: 'Configura el canal y mensaje de despedidas',
  aliases: ['goodbye', 'despedidas'],
  usage: 'cz!setupgoodbye <#canal> [mensaje]',
  category: 'Configuración',
  permissions: [PermissionFlagsBits.ManageGuild],
  slashCommand: new SlashCommandBuilder()
    .setName('setupgoodbye')
    .setDescription('Configura el canal de despedidas')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption((o) => o.setName('canal').setDescription('Canal de despedidas').setRequired(true))
    .addStringOption((o) => o.setName('mensaje').setDescription('Mensaje').setRequired(false)),
  async execute(message, args) {
    const L = await langOf(message);
    if (!message.guild) return;
    if (message.member && !message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      await message.reply(tr(L, '❌ Necesitas permiso de **Gestionar Servidor**.', '❌ You need the **Manage Server** permission.'));
      return;
    }
    const channel = (message.mentions?.channels?.first() ?? message.guild.channels.cache.get(args[0] ?? '')) as never as { id: string } | undefined;
    if (!channel) {
      await message.reply(tr(L, '❌ Menciona un canal: `cz!setupgoodbye #canal [mensaje]`', '❌ Mention a channel: `cz!setupgoodbye #channel [message]`'));
      return;
    }
    const raw = args.filter((arg) => !/^<#\d+>$/.test(arg) && arg !== args[0]);
    const msg = raw.join(' ').trim() || tr(L, 'Adiós {user}, que te vaya bien!', 'Goodbye {user}, take care!');
    await updateGuildConfig(message.guild.id, { goodbye_channel_id: channel.id, goodbye_message: msg });
    await message.reply(tr(L, `✅ Despedidas activadas en <#${channel.id}> con el mensaje:\n> ${msg}`, `✅ Goodbye enabled in <#${channel.id}> with the message:\n> ${msg}`));
  },
});

const setupAutorole = (): BotCommand => ({
  name: 'setupautorole',
  description: 'Asigna roles automáticos a nuevos miembros',
  aliases: ['autorole'],
  usage: 'cz!setupautorole <@rol|off>',
  category: 'Configuración',
  permissions: [PermissionFlagsBits.ManageGuild],
  slashCommand: new SlashCommandBuilder()
    .setName('setupautorole')
    .setDescription('Asigna roles automáticos a nuevos miembros')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addRoleOption((o) => o.setName('rol').setDescription('Rol a asignar').setRequired(true)),
  async execute(message, args) {
    const L = await langOf(message);
    if (!message.guild) return;
    if (message.member && !message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      await message.reply(tr(L, '❌ Necesitas permiso de **Gestionar Servidor**.', '❌ You need the **Manage Server** permission.'));
      return;
    }
    if (args[0]?.toLowerCase() === 'off') {
      await updateGuildConfig(message.guild.id, { autorole_ids: [] });
      await message.reply(tr(L, '✅ Autorol desactivado.', '✅ Autorole disabled.'));
      return;
    }
    const role = message.mentions?.roles?.first() ?? message.guild.roles.cache.get(args[0] ?? '');
    if (!role) {
      await message.reply(tr(L, '❌ Menciona un rol: `cz!setupautorole <@rol|off>`', '❌ Mention a role: `cz!setupautorole <@role|off>`'));
      return;
    }
    const cfg = await updateGuildConfig(message.guild.id, { autorole_ids: [role.id] });
    const list = cfg.autorole_ids.map((id) => message.guild?.roles.cache.get(id)?.name ?? id).join(', ') || '—';
    await message.reply(tr(L, `✅ Autorol configurado. Roles actuales: **${list}**`, `✅ Autorole configured. Current roles: **${list}**`));
  },
});

const setupCounters = (): BotCommand => ({
  name: 'setupcounters',
  description: 'Crea o selecciona un canal contador (members, online, bots, humans, channels, roles)',
  aliases: ['contadores', 'counters'],
  usage: 'cz!setupcounters <members|online|bots|humans|channels|roles> [#canal] [nombre con {counter}]  |  off para limpiar',
  category: 'Configuración',
  permissions: [PermissionFlagsBits.ManageGuild],
  slashCommand: new SlashCommandBuilder()
    .setName('setupcounters')
    .setDescription('Crea o configura un canal contador')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((o) =>
      o
        .setName('tipo')
        .setDescription('Tipo de contador')
        .addChoices(
          ...COUNTER_TYPES.map((type) => ({
            name: `${COUNTER_EMOJI[type]} ${COUNTER_LABELS[type].es} / ${COUNTER_LABELS[type].en}`,
            value: type,
          })),
        )
        .setRequired(true)
    )
    .addChannelOption((o) => o.setName('canal').setDescription('Canal de voz existente (opcional)').setRequired(false))
    .addStringOption((o) => o.setName('nombre').setDescription('Plantilla del nombre con {counter}').setRequired(false)),
  async execute(message, args) {
    const L = await langOf(message);
    if (!message.guild) return;
    if (message.member && !message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      await message.reply(tr(L, '❌ Necesitas permiso de **Gestionar Servidor**.', '❌ You need the **Manage Server** permission.'));
      return;
    }
    const guild = message.guild;
    const first = (args[0] ?? '').toLowerCase();
    if (first === 'off') {
      await updateGuildConfig(guild.id, { counters: [] });
      await message.reply(tr(L, '✅ Contadores desactivados.', '✅ Counters disabled.'));
      return;
    }
    const typeIndex = args.findIndex((arg) => isCounterType(arg.toLowerCase()));
    const type = typeIndex >= 0 ? (args[typeIndex].toLowerCase() as CounterType) : null;
    if (!type) {
      await message.reply(
        tr(
          L,
          `❌ Uso: \`cz!setupcounters <${COUNTER_TYPES.join('|')}> [#canal] [nombre con {counter}]\``,
          `❌ Usage: \`cz!setupcounters <${COUNTER_TYPES.join('|')}> [#channel] [name with {counter}]\``,
        ),
      );
      return;
    }
    const mentioned = message.mentions?.channels?.first();
    const channelToken = args.find((arg) => /^<#\d+>$/.test(arg) || /^\d{17,20}$/.test(arg));
    const channelId = mentioned?.id ?? channelToken?.replace(/^<#|>$/g, '');
    const templateParts = args.filter((arg, index) => index !== typeIndex && arg !== channelToken);
    const rawTemplate = templateParts.join(' ').replace(/^['"]|['"]$/g, '').trim();
    const template = normalizeCounterTemplate(rawTemplate, type, L);
    const current = await getGuildConfig(guild.id);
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
    const counters = [
      ...current.counters.filter((counter) => counter.type !== type),
      { type, channel_id: channel.id, template },
    ];
    await updateGuildConfig(guild.id, { counters });
    await syncGuildCounters(guild);
    await message.reply(
      tr(
        L,
        `✅ Contador ${COUNTER_EMOJI[type]} **${COUNTER_LABELS[type].es}** en <#${channel.id}>.\nPlantilla: \`${template}\` → se actualiza automáticamente.`,
        `✅ Counter ${COUNTER_EMOJI[type]} **${COUNTER_LABELS[type].en}** in <#${channel.id}>.\nTemplate: \`${template}\` → updates automatically.`,
      ),
    );
  },
});

export default [setPrefix, setLang, setupWelcome, setupGoodbye, setupAutorole, setupCounters];
