import {
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  Partials,
  REST,
  Routes,
} from 'discord.js';
import type { CommandInteractionOption } from 'discord.js';
import path from 'path';
import 'dotenv/config';
import { config, BOT_TOKEN, GUILD_ID } from './config';
import { logger } from './services/logger';
import { CommandRegistry } from './utils/commandRegistry';
import { incrementCommands, getTotalCommands, setupStatsServer, updateStats } from './services/statsServer';
import { logCommand, updateBotStatus } from './services/supabase';
import { registerListeners, handleButton } from './listeners';
import { handleTicketOpen, handleTicketForm } from './services/tickets';
import { scheduleStatsPosting } from './services/botlists';
import { initErrorTracking, captureError } from './services/sentry';
import { gateCommand } from './utils/commandGate';
import { resolveFeatureForCommand, isPremiumCommand } from './config/features';
import { getFeatureState, isPremiumBeta } from './services/featureFlags';
import { getGuildConfig, isNsfwUnlocked } from './services/configService';
import { langOf, tr } from './services/i18n';
import { runCustomCommand } from './services/customCommands';
import { startAutopostLoop } from './services/autoposts';
import { startNewsLoop } from './services/news';
import { startSocialFeedsLoop } from './services/socialFeeds';
import { startPremiumLifecycleLoop } from './services/premiumLifecycle';
import { trackBotEvent } from './services/telemetry';
import { ensureSiteRoutingFresh, startSiteRoutingRefreshLoop } from './services/siteLinks';

initErrorTracking();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    // Sin este intent Discord NUNCA informa en qué canal de voz está un
    // miembro: `member.voice.channel` queda undefined y `cz!play` respondía
    // "Únete a un canal de voz primero" aunque el usuario estuviera en uno.
    GatewayIntentBits.GuildVoiceStates,
  ],
  // Partials: necesarios para reacciones (starboard) y DMs en mensajes no
  // cacheados — sin esto los eventos de reacción llegan incompletos.
  partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

client.commands = new CommandRegistry();
client.commands.load(path.join(__dirname));
registerListeners(client);

// ─── Ready (una sola vez, con Events.ClientReady) ───
client.once(Events.ClientReady, async (readyClient) => {
  logger.info(`${readyClient.user.tag} está en línea!`);
  logger.info(`El bot está sirviendo a ${readyClient.guilds.cache.size} servidor(es)`);
  startSiteRoutingRefreshLoop();
  readyClient.user.setActivity(config.activity.name, { type: config.activity.type as never });
  void trackBotEvent('bot_ready', { guilds: readyClient.guilds.cache.size, users: readyClient.users.cache.size });

  updateStats(readyClient);
  setInterval(() => updateStats(readyClient), 30000);

  // Heartbeat de estado en Supabase (cada 60s) — lo consume la web oficial
  const sendHeartbeat = async () => {
    try {
      await updateBotStatus({
        online: true,
        guilds: readyClient.guilds.cache.size,
        commandsTotal: getTotalCommands(),
        version: `v${config.version}`,
        lastSeen: new Date(),
      });
    } catch (error) {
      logger.warn('Heartbeat fallido:', error);
    }
  };
  sendHeartbeat();
  setInterval(sendHeartbeat, 60000);

  // Estadísticas a bot lists (top.gg auto + DiscordBotList cada 30 min)
  scheduleStatsPosting(readyClient);

  // Autopublicaciones (anuncios, animales, anime; +18 en canales NSFW)
  startAutopostLoop(readyClient);

  // Noticias verificadas (anime, videojuegos, Steam gratis, tecnología)
  startNewsLoop(readyClient);

  // Redes sociales (RSS/Atom por cuenta y canal)
  startSocialFeedsLoop(readyClient);

  // Premium: expira planes y desactiva activaciones huérfanas cada hora.
  startPremiumLifecycleLoop(readyClient);

  // Registrar comandos de barra — CORREGIDO: applicationCommands con C mayúscula
  // Discord limita a 100 comandos de aplicación globales: se recorta con aviso
  // (el resto sigue disponible por prefijo cz!).
  const allSlash = Array.from(client.commands.commands.values()).filter((cmd) => cmd.slashCommand);
  if (allSlash.length > 100) {
    logger.warn(`Hay ${allSlash.length} comandos con versión slash; Discord solo admite 100. Se registran los primeros 100.`);
  }
  const slashCommands = allSlash
    .slice(0, 100)
    .map((cmd) => cmd.slashCommand!.toJSON());

  const rest = new REST({ version: '10' }).setToken(BOT_TOKEN);
  try {
    logger.info('Refrescando comandos de aplicación (/)...');
    if (GUILD_ID) {
      await rest.put(Routes.applicationGuildCommands(readyClient.user.id, GUILD_ID), { body: slashCommands });
      logger.info(`Comandos (/) registrados en el guild ${GUILD_ID}.`);
    } else {
      const existing = (await rest.get(Routes.applicationCommands(readyClient.user.id))) as Array<{
        id: string;
        type: number;
      }>;
      const entryPoint = existing.filter((cmd) => cmd.type === 4);
      const body = [...entryPoint, ...slashCommands];
      await rest.put(Routes.applicationCommands(readyClient.user.id), { body });
      logger.info('Comandos de aplicación (/) recargados exitosamente.');
    }
  } catch (error) {
    logger.error('Error al registrar comandos de aplicación:', error);
  }
});

// ─── Interacciones (slash + botones + selects) ───
client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.isChatInputCommand()) {
    const command = client.commands.get(interaction.commandName);
    if (!command) {
      await interaction.reply({
        content: `Comando "${interaction.commandName}" no encontrado.`,
        ephemeral: true,
      });
      return;
    }

    try {
      const args: string[] = [];
      const userOptions: Array<{ id: string; tag?: string; username?: string; displayAvatarURL?: (opts?: { size?: number }) => string }> = [];
      const roleOptions: Array<{ id: string }> = [];
      const channelOptions: Array<{ id: string; type: number; send?: (content: unknown) => Promise<unknown> }> = [];
      const collectOption = (opt: CommandInteractionOption) => {
        if (opt.type === 1 || opt.type === 2) {
          args.push(opt.name);
          for (const child of opt.options ?? []) collectOption(child);
          return;
        }
        if (opt.type === 3) args.push(opt.value as string);
        else if (opt.type === 6) {
          const user = opt.user ?? interaction.options.getUser(opt.name);
          args.push(`<@${opt.value}>`);
          userOptions.push(user as never);
        } else if (opt.type === 8) {
          args.push(`<@&${opt.value}>`);
          roleOptions.push({ id: String(opt.value) });
        } else if (opt.type === 7) {
          const channel = (opt.channel ?? interaction.options.getChannel(opt.name)) as never as {
            id: string;
            type: number;
            send?: (c: unknown) => Promise<unknown>;
          };
          args.push(`<#${opt.value}>`);
          channelOptions.push({ id: String(opt.value), type: channel?.type ?? 0, send: channel?.send });
        } else if (opt.value !== undefined) args.push(String(opt.value));
      };
      for (const opt of interaction.options.data) collectOption(opt);

      // Enviar "pensando" para evitar el timeout de 3 segundos
      await interaction.deferReply({ ephemeral: false });

      const simulatedMessage = {
        client: interaction.client,
        author: interaction.user,
        guild: interaction.guild,
        channel: interaction.channel as never,
        createdTimestamp: Date.now(),
        member: interaction.member,
        mentions: {
          users: { first: () => userOptions[0] },
          roles: { first: () => roleOptions[0] },
          channels: {
            first: () => channelOptions[0],
            find: (predicate: (c: { id: string; type: number }) => boolean) => channelOptions.find(predicate),
          },
        },
        reply: async (content: unknown) => {
          if (interaction.replied || interaction.deferred) {
            return interaction.followUp(content as never);
          }
          return interaction.reply(content as never);
        },
        edit: async (content: unknown) => interaction.editReply(content as never),
        delete: async () => undefined,
      };

      const allowed = await gateCommand({
        command,
        guildId: interaction.guildId ?? null,
        tag: interaction.user.tag,
        iconURL: interaction.user.displayAvatarURL(),
        channelNsfw: (interaction.channel as { nsfw?: boolean } | null)?.nsfw === true,
        send: (content) => interaction.followUp(content as never),
      });
      if (!allowed) return;

      await ensureSiteRoutingFresh().catch(() => undefined);
      await command.execute(simulatedMessage as never, args, interaction.commandName);
      void trackBotEvent('command_used', { command: interaction.commandName, guild_id: interaction.guildId || null, channel_type: interaction.channel?.type || null, prefix: false });
      incrementCommands();
      logCommand(
        interaction.guildId ?? 'DM',
        interaction.user.id,
        interaction.commandName,
        args,
      );
    } catch (error) {
      logger.error(`Error en slash '/${interaction.commandName}':`, error);
      captureError(error, { context: 'slash_command', command: interaction.commandName, user: interaction.user.id });
      const L_inter = await langOf({ guild: interaction.guildId ? { id: interaction.guildId } : null });
      const content = tr(L_inter, '❌ Hubo un error al ejecutar este comando.', '❌ There was an error executing this command.');
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp({ content, ephemeral: true }).catch(() => undefined);
      } else {
        await interaction.reply({ content, ephemeral: true }).catch(() => undefined);
      }
    }
  }

  // Botones y menús de selección (fix: antes no se respondían → timeouts)
  if (interaction.isStringSelectMenu() && interaction.customId === 'help_select') {
    await interaction.deferUpdate().catch(() => undefined);
    const selected = interaction.values[0];
    const L = await langOf({ guild: interaction.guildId ? { id: interaction.guildId } : null });

    // Categoría seleccionada → listar comandos de esa categoría
    if (selected.startsWith('cat:')) {
      const cat = selected.slice(4);
      const cmds = Array.from(client.commands.commands.values()).filter((c) => (c.category || 'General') === cat);
      if (cmds.length === 0) {
        await interaction.followUp({ content: tr(L, '❌ ¡Categoría no encontrada!', '❌ Category not found!'), ephemeral: true }).catch(() => undefined);
        return;
      }
      const sample = cmds[0];
      const catSlug = sample ? resolveFeatureForCommand(sample) : null;
      const catState = catSlug ? await getFeatureState(catSlug) : null;
      const catCfg = interaction.guildId ? await getGuildConfig(interaction.guildId) : null;
      const catNsfwBlocked =
        cat === '+18' &&
        (!catState?.enabled || !catCfg || !isNsfwUnlocked(catCfg) || !catCfg.nsfw_commands_enabled);
      if (catNsfwBlocked) {
        await interaction
          .followUp({
            content:
              tr(L, '🔞 Los comandos +18 están desactivados en este servidor. Actívalos en el dashboard → **General** → **+18**.', '🔞 +18 commands are disabled in this server. Enable them in the dashboard → **General** → **+18**.'),
            ephemeral: true,
          })
          .catch(() => undefined);
        return;
      }
      const catDisabled = Boolean(catState && !catState.enabled);
      const catEmbed = new EmbedBuilder()
        .setColor(config.colors.primary as `#${string}`)
        .setTitle(`${cat === '+18' ? '🔞' : '📁'} ${cat} — ${cmds.length} ${tr(L, 'comandos', 'commands')}${catDisabled ? tr(L, ' · ⛔ desactivada', ' · ⛔ disabled') : ''}`)
        .setDescription(cmds.map((c) => `\`${config.prefix}${c.name}\` - ${c.description || tr(L, 'Sin descripción', 'No description')}`).join('\n').slice(0, 4096))
        .setFooter({ text: tr(L, `CiszuBot • Solicitado por ${interaction.user.tag}`, `CiszuBot • Requested by ${interaction.user.tag}`), iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      await interaction.followUp({ embeds: [catEmbed], ephemeral: true }).catch(() => undefined);
      return;
    }

    const command = client.commands.get(selected);
    if (!command) {
      await interaction.followUp({ content: tr(L, '❌ ¡Comando no encontrado!', '❌ Command not found!'), ephemeral: true }).catch(() => undefined);
      return;
    }
    const embed = new EmbedBuilder()
      .setColor(config.colors.primary as `#${string}`)
      .setTitle(tr(L, `📖 Comando: ${command.name}`, `📖 Command: ${command.name}`))
      .setDescription(command.description || tr(L, 'Sin descripción disponible', 'No description available'))
      .addFields(
        { name: tr(L, '📝 Uso', '📝 Usage'), value: `\`${command.usage || `${config.prefix}${command.name}`}\``, inline: true },
        { name: tr(L, '📂 Categoría', '📂 Category'), value: command.category || 'General', inline: true },
      );
    if (command.aliases.length > 0) {
      embed.addFields({ name: '🔗 Aliases', value: command.aliases.map((a) => `\`${a}\``).join(', '), inline: false });
    }
    const detailSlug = resolveFeatureForCommand(command);
    const detailState = detailSlug ? await getFeatureState(detailSlug) : null;
    if (detailState && !detailState.enabled) {
      embed.addFields({ name: tr(L, '⛔ Desactivada', '⛔ Disabled'), value: detailState.reason ?? tr(L, 'Sin motivo especificado', 'No reason specified'), inline: false });
    }
    if (command.category === '+18') {
      const detailCfg = interaction.guildId ? await getGuildConfig(interaction.guildId) : null;
      const detailNsfwBlocked =
        !detailState?.enabled || !detailCfg || !isNsfwUnlocked(detailCfg) || !detailCfg.nsfw_commands_enabled;
      if (detailNsfwBlocked) {
        embed.addFields({
          name: tr(L, '🔞 +18 desactivado', '🔞 +18 disabled'),
          value: tr(L, 'Actívalo en el dashboard → **General** → **+18**.', 'Enable it in the dashboard → **General** → **+18**.'),
          inline: false,
        });
      }
    }
    if (isPremiumCommand(command)) {
      const beta = await isPremiumBeta();
      embed.addFields({
        name: '⭐ Premium',
        value: beta ? tr(L, 'Gratis durante la beta', 'Free during beta') : tr(L, 'Requiere Premium del servidor', 'Requires server Premium'),
        inline: false,
      });
    }
    embed.setFooter({
      text: tr(L, `CiszuBot • Solicitado por ${interaction.user.tag}`, `CiszuBot • Requested by ${interaction.user.tag}`),
      iconURL: interaction.user.displayAvatarURL(),
    }).setTimestamp();

    await interaction.followUp({ embeds: [embed], ephemeral: true }).catch(() => undefined);
  }

  // Tickets por categorías: selector del panel + formularios (modales).
  if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_open') {
    await interaction.deferUpdate().catch(() => undefined);
    await handleTicketOpen(interaction).catch((error) => logger.error('handleTicketOpen:', error));
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('ticket_form:')) {
    await handleTicketForm(interaction).catch((error) => logger.error('handleTicketForm:', error));
  }

  if (interaction.isButton()) {
    await interaction.deferUpdate().catch(() => undefined);
    await handleButton(interaction, client).catch((error) => logger.error('handleButton:', error));
  }
});

// ─── Mensajes con prefijo ───
client.on('messageCreate', async (message) => {
  if (message.author.bot) return;

  let prefixUsed: string | null = null;
  let isMention = false;
  if (message.content.startsWith(config.prefix)) {
    prefixUsed = config.prefix;
  } else if (
    message.mentions.users.has(client.user!.id) &&
    message.content.includes(`<@${client.user!.id}>`) &&
    !message.reference
  ) {
    prefixUsed = `<@${client.user!.id}>`;
    isMention = true;
  }

  if (prefixUsed) {
    const args = message.content.slice(prefixUsed.length).trim().split(/ +/g);
    const commandName = args.shift()?.toLowerCase() ?? '';

    if (!commandName) {
      if (isMention) {
        const Lm = await langOf(message);
        const saludosEs = [
          '¡Hola! ¿En qué puedo ayudarte?',
          '¿Qué pasa? ¿Necesitas algo?',
          '¡Hey! ¿Cómo estás?',
          '¿Qué onda? ¿Todo bien?',
          '¡Saludos! ¿En qué puedo servirte?',
          '¿Qué tal tu día? ¿Necesitas ayuda con algo?',
          '¡Hola de nuevo! ¿Qué puedo hacer por ti?',
          '¿Qué tal? ¿Estás buscando algún comando?',
          '¡Hey! ¿Te puedo ayudar en algo?',
          '¿Qué pasa? ¿Todo bien por aquí?',
        ];
        const saludosEn = [
          'Hi! How can I help you?',
          'What is up? Need anything?',
          'Hey! How are you?',
          'What is going on? All good?',
          'Greetings! How can I serve you?',
          'How is your day going? Need help with something?',
          'Hello again! What can I do for you?',
          'What is up? Looking for a command?',
          'Hey! Can I help you with anything?',
          'What is up? Everything okay here?',
        ];
        const saludos = Lm === 'en' ? saludosEn : saludosEs;
        const color = Math.floor(Math.random() * 16777215);
        const embed = new EmbedBuilder()
          .setColor(color)
          .setTitle(tr(Lm, '👋 ¡Hola!', '👋 Hello!'))
          .setDescription(saludos[Math.floor(Math.random() * saludos.length)])
          .setFooter({
            text: tr(Lm, `CiszuBot • Solicitado por ${message.author.tag}`, `CiszuBot • Requested by ${message.author.tag}`),
            iconURL: message.client.user?.displayAvatarURL(),
          })
          .setTimestamp();
        await message.reply({ embeds: [embed] });
      }
      return;
    }

    const command = client.commands.get(commandName);
    if (!command) {
      // Comandos personalizados del servidor (cz!<trigger>) antes de "no encontrado".
      if (message.guild) {
        const handled = await runCustomCommand(
          message.guild.id,
          commandName.toLowerCase(),
          {
            userId: message.author.id,
            username: message.author.username,
            guildName: message.guild.name,
            memberCount: message.guild.memberCount,
          },
          (content: string) => message.reply(content as never),
        ).catch(() => false);
        if (handled) return;
      }
      logger.warn(`Comando desconocido: ${commandName} por ${message.author.tag}`);
      const Lu = await langOf(message);
      const embed = new EmbedBuilder()
        .setColor('#FF0000')
        .setTitle(tr(Lu, '❌ Comando no encontrado', '❌ Command not found'))
        .setDescription(tr(Lu, `El comando "${commandName}" no está registrado.`, `The command "${commandName}" is not registered.`))
        .setFooter({
          text: tr(Lu, `Solicitado por ${message.author.tag}`, `Requested by ${message.author.tag}`),
          iconURL: message.author.displayAvatarURL(),
        });
      await message.reply({ embeds: [embed] });
      return;
    }

    try {
      logger.info(`Comando '${commandName}' ejecutado por ${message.author.tag} en ${message.guild?.name || 'DM'}`);
      void trackBotEvent('command_used', { command: commandName, guild_id: message.guild?.id || null, channel_type: message.channel.type, prefix: true });
      const allowed = await gateCommand({
        command,
        guildId: message.guild?.id ?? null,
        tag: message.author.tag,
        iconURL: message.author.displayAvatarURL(),
        channelNsfw: (message.channel as { nsfw?: boolean } | null)?.nsfw === true,
        send: (content) => message.reply(content as never),
      });
      if (!allowed) return;
      await ensureSiteRoutingFresh().catch(() => undefined);
      await command.execute(message as never, args, commandName);
      incrementCommands();
      logCommand(message.guild?.id ?? 'DM', message.author.id, commandName, args);
    } catch (error) {
      logger.error(`Error al ejecutar '${commandName}':`, error);
      captureError(error, { context: 'prefix_command', command: commandName, user: message.author.id });
      const Le = await langOf(message);
      await message.reply(tr(Le, '❌ Ocurrió un error al ejecutar este comando.', '❌ An error occurred while executing this command.')).catch(() => undefined);
    }
  }
});

// ─── Guild events ───
client.on('guildCreate', (guild) => {
  logger.info(`Unido a un nuevo servidor: ${guild.name} (ID: ${guild.id}) — ${guild.memberCount} miembros`);
});

client.on('guildDelete', (guild) => {
  logger.info(`Salió del servidor: ${guild.name} (ID: ${guild.id})`);
});

client.on('error', (error) => logger.error('Error del cliente de Discord:', error));
client.on('warn', (warning) => logger.warn('Advertencia del cliente de Discord:', warning));

if (process.env.NODE_ENV === 'development') {
  client.on('debug', (info) => logger.debug('Debug del cliente de Discord:', info));
}

// ─── Shutdown seguro ───
function gracefulShutdown(signal: string): void {
  logger.info(`Recibido ${signal}, apagando de forma segura...`);
  updateBotStatus({
    online: false,
    guilds: client.guilds.cache.size,
    commandsTotal: getTotalCommands(),
    version: `v${config.version}`,
    lastSeen: new Date(),
  }).catch(() => undefined);
  if (client.readyAt) client.destroy();
  process.exit(0);
}
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('unhandledRejection', (error) => {
  logger.error('Rechazo de promesa no manejado:', error);
  captureError(error);
});
process.on('uncaughtException', (error) => {
  logger.error('Excepción no capturada:', error);
  captureError(error);
  process.exit(1);
});

// ─── Microservicio HTTP NestJS+Fastify (antes Express `statsServer`) ───
void setupStatsServer(client);

client.login(BOT_TOKEN).catch((err) => {
  logger.error('Error al iniciar sesión con el token del bot:', err);
});

