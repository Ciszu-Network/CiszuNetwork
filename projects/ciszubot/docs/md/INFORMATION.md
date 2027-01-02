CISZUBOT - DOCUMENTACIÓN OFICIAL
Nombre: INFORMATION
Versión: 2.5.6
Actualización: 2027-01-02
Identificador: INFORMATION_V2.5.6_2027_01_02_ciszubot

---

INFORMACIÓN TÉCNICA / TECHNICAL INFORMATION

[ESPAÑOL]
Ciszubot es un bot de Discord profesional desarrollado en TypeScript/Node.js 24 sobre Discord.js v14, con microservicio HTTP NestJS/Fastify y persistencia en Supabase.

1. ARQUITECTURA
   - Runtime: Node.js 24, Discord.js v14, TypeScript.
   - Servicio HTTP: NestJS + Fastify (reemplaza al antiguo panel Express local).
   - Base de datos: Supabase (PostgreSQL + RLS) con schemas ciszubot e internal.
   - Despliegue: Bot-Hosting 24/7 con bundle Linux preconstruido (dependencia nativa davey gnu); autoPull de GitHub desactivado para no sobrescribir el bundle.
   - Heartbeat: escribe estado y last_seen en bot_status cada 60 s; la web hace polling y tolera 5 min con compensación de reloj.

2. COMANDOS
   - 179 comandos registrados y 100 slash commands activos (límite de Discord API) en 13 categorías.
   - Prefijo cz! con alias en español; slash commands con autocompletado y menús.
   - Categorías: Configuración, Diversión, Economía, Información, Moderación, Música, Niveles, Social, Utilidad, Presentación, Secreto, General y +18.
   - Help dinámico por categoría, selector de comandos y cambio de idioma inmediato.

3. MÓDULOS Y SISTEMAS
   - Economía: work, daily, gamble, slot, coin personalizable, drops con botón Reclamar (límite free/Premium) y ledger.
   - Comunidad: welcome/goodbye con variables, invites y recompensas, starboard, privatevc, nitro, alianzas con sanciones y recompensas, marry/divorce/partner (user_preferences).
   - Moderación: Automod de enlaces, invites, mayúsculas, palabras prohibidas, spam y flood; cooldowns; sanciones y auditoría.
   - Música, niveles con roles por nivel, tickets con categorías/formularios/logs, encuestas, sorteos y contadores.
   - Dashboard: canales contador vía bot_actions (counter_create/counter_edit/counter_sync), autoguardado al crear, modal reutilizable "Requiere permisos" con comprobación real y re-invitación.

4. WEB Y SOPORTE
   - Landing + dashboard OAuth en Cloudflare Workers (bot.ciszu.run.place) con cookie HMAC y callback de Discord.
   - Preview de Markdown con canales, pings, roles y emojis custom; DiscordMarkdownField con barra de herramientas y vista previa completa.
   - Soporte/contacto/feedback con tickets reales, hilo privado, referencia y aviso por correo.
   - Idiomas: es-Latam, es-ES, en-US, en-UK.

5. SEGURIDAD Y CUENTAS
   - CISZU ID 2027: MFA (email OTP, SMS, TOTP, passkeys), códigos de recuperación, API tokens, sesiones/dispositivos y eliminación con recuperación de 15 días.
   - Testing accounts reales restringidas a esta web.
   - RLS obligatorio, rate limiting en POST, CSP/IAST, secretos fuera del repositorio.


---

[ENGLISH]
Ciszubot is a professional Discord bot built with TypeScript/Node.js 24 on Discord.js v14, with a NestJS/Fastify HTTP microservice and Supabase persistence.

1. ARCHITECTURE
   - Runtime: Node.js 24, Discord.js v14, TypeScript.
   - HTTP service: NestJS + Fastify (replaces the old local Express panel).
   - Database: Supabase (PostgreSQL + RLS) with ciszubot and internal schemas.
   - Deployment: Bot-Hosting 24/7 with a prebuilt Linux bundle (davey gnu native dependency); GitHub autoPull disabled to avoid overwriting the bundle.
   - Heartbeat: writes status and last_seen to bot_status every 60 s; the website polls and tolerates 5 min with clock compensation.

2. COMMANDS
   - 179 registered commands and 100 active slash commands (Discord API limit) across 13 categories.
   - cz! prefix with Spanish aliases; slash commands with autocomplete and menus.
   - Categories: Configuration, Fun, Economy, Information, Moderation, Music, Levels, Social, Utility, Presentation, Secret, General, and +18.
   - Dynamic per-category help, command selector, and instant language switching.

3. MODULES AND SYSTEMS
   - Economy: work, daily, gamble, slot, custom coin, drops with Claim button (free/Premium limits), and ledger.
   - Community: welcome/goodbye with variables, invites and rewards, starboard, privatevc, nitro, alliances with sanctions/rewards, marry/divorce/partner (user_preferences).
   - Moderation: Automod for links, invites, caps, banned words, spam, flood; cooldowns; sanctions and audit logs.
   - Music, levels with per-level roles, tickets with categories/forms/logs, polls, giveaways, and counters.
   - Dashboard: counter channels via bot_actions (counter_create/counter_edit/counter_sync), auto-save on create, reusable "Requires permissions" modal with real permission checks and re-invite.

4. WEBSITE AND SUPPORT
   - Landing + OAuth dashboard on Cloudflare Workers (bot.ciszu.run.place) with HMAC cookie and Discord callback.
   - Markdown preview supporting channels, pings, roles, and custom emojis; DiscordMarkdownField with toolbar and full preview.
   - Support/contact/feedback with real tickets, private thread, reference, and email notice.
   - Languages: es-Latam, es-ES, en-US, en-UK.

5. SECURITY AND ACCOUNTS
   - CISZU ID 2027: MFA (email OTP, SMS, TOTP, passkeys), recovery codes, API tokens, sessions/devices, and 15-day deletion recovery.
   - Real testing accounts restricted to this website.
   - Mandatory RLS, rate limiting on POST, CSP/IAST, secrets outside the repository.
