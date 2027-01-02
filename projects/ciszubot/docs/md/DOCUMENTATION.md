CISZUBOT - DOCUMENTACIÓN OFICIAL
Nombre: DOCUMENTATION
Versión: 2.5.6
Actualización: 2027-01-02
Identificador: DOCUMENTATION_V2.5.6_2027_01_02_ciszubot

---

DOCUMENTACIÓN TÉCNICA / TECHNICAL DOCUMENTATION

[ESPAÑOL]

ARQUITECTURA DEL BOT

El bot está estructurado en módulos TypeScript dentro de projects/ciszubot/discord-bot/src/.
Cada comando exporta metadatos y su ejecutor; los servicios centralizan Supabase, configuración e i18n.

FLUJO DE EJECUCIÓN:
1. index.ts inicializa el cliente de Discord y carga comandos/eventos.
2. Registra slash commands vía REST (máximo 100 activos; el resto queda como prefijo cz!).
3. Procesa mensajes con prefijo cz! y menciones directas.
4. El microservicio HTTP NestJS/Fastify expone endpoints internos y de dashboard.
5. Supabase guarda configuración, economía, niveles, tickets, Automod y preferencias con RLS.
6. Heartbeat cada 60 s en bot_status.

COMANDOS POR CATEGORÍA (179 registrados / 100 slash):
- Configuración: prefix, welcome, goodbye, logs, autoroles, contadores, idioma.
- Información: help, profile, serverinfo, ping, test.
- Utilidad: setlang, tickets, encuestas, sorteos, recordatorios.
- Diversión: say, confess, 8ball, música y minijuegos.
- Economía: work, daily, gamble, slot, coin, drops, robo/transferencias.
- Social: hi/bye, invites, starboard, privatevc, nitro, marry/divorce/partner, alianzas.
- Moderación: Automod, cooldowns, sanciones, notas y auditoría.
- Música: reproducción, cola, playlist y controles.
- Niveles: XP, roles por nivel, ranking y configuración.

ESTRUCTURA DE DIRECTORIOS:
projects/ciszubot/
  discord-bot/
    src/           # Código TypeScript del bot
      commands/    # Comandos por categoría
      events/      # Eventos de Discord
      services/    # Supabase, configuración, i18n, economía
    dist/          # Bundle compilado para Bot-Hosting
  website/         # Landing + dashboard OAuth (Next.js 15, Cloudflare Workers)
  docs/            # Documentación pública (txt, md, docx, pdf)
    documentation/ # Documentación técnica de sistemas

DASHBOARD WEB (CLOUDFLARE WORKERS):
- OAuth de Discord con cookie HMAC.
- /dashboard y /dashboard/[guildId]; API /api/dashboard/[guildId].
- Cola bot_actions para canales contador y acciones del bot.
- Stats con autoguardado, modal reutilizable de permisos y editor Markdown con vista previa.
- Estado del bot con polling de 60 s, refresh en foco/visibilidad/online y tolerancia de 5 min.

SOPORTE E IDIOMAS:
- Tickets reales en la web con hilo privado, referencia, asignación e historial.
- i18n es-Latam, es-ES, en-US, en-UK con cambio inmediato.


---

[ENGLISH]

BOT ARCHITECTURE

The bot is structured into TypeScript modules under projects/ciszubot/discord-bot/src/.
Each command exports metadata and an executor; services centralize Supabase, configuration, and i18n.

EXECUTION FLOW:
1. index.ts initializes the Discord client and loads commands/events.
2. Registers slash commands via REST (max 100 active; the rest remain as cz! prefix).
3. Processes messages with cz! prefix and direct mentions.
4. The NestJS/Fastify HTTP microservice exposes internal and dashboard endpoints.
5. Supabase stores configuration, economy, levels, tickets, Automod, and preferences with RLS.
6. Heartbeat every 60 s to bot_status.

COMMANDS BY CATEGORY (179 registered / 100 slash):
- Configuration: prefix, welcome, goodbye, logs, autoroles, counters, language.
- Information: help, profile, serverinfo, ping, test.
- Utility: setlang, tickets, polls, giveaways, reminders.
- Fun: say, confess, 8ball, music, and minigames.
- Economy: work, daily, gamble, slot, coin, drops, robbery/transfers.
- Social: hi/bye, invites, starboard, privatevc, nitro, marry/divorce/partner, alliances.
- Moderation: Automod, cooldowns, sanctions, notes, and audit logs.
- Music: playback, queue, playlists, and controls.
- Levels: XP, per-level roles, ranking, and configuration.

DIRECTORY STRUCTURE:
projects/ciszubot/
  discord-bot/
    src/           # Bot TypeScript code
      commands/    # Commands by category
      events/      # Discord events
      services/    # Supabase, configuration, i18n, economy
    dist/          # Compiled bundle for Bot-Hosting
  website/         # Landing + OAuth dashboard (Next.js 15, Cloudflare Workers)
  docs/            # Public documentation (txt, md, docx, pdf)
    documentation/ # Technical system documentation

WEB DASHBOARD (CLOUDFLARE WORKERS):
- Discord OAuth with HMAC cookie.
- /dashboard and /dashboard/[guildId]; API /api/dashboard/[guildId].
- bot_actions queue for counter channels and bot actions.
- Auto-saved stats, reusable permissions modal, and Markdown editor with preview.
- Bot status with 60 s polling, refresh on focus/visibility/online, and 5 min tolerance.

SUPPORT AND LANGUAGES:
- Real tickets on the website with private thread, reference, assignment, and history.
- i18n es-Latam, es-ES, en-US, en-UK with instant switching.
