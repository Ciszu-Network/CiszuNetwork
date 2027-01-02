# PROJECT_STATE — Estado de CiszuBot

Versión: 1.1.2
Actualización: 2027-01-02
Identificador: PROJECT_STATE_V1.1.2_2027_01_02_ciszunetwork

> **Definición**: estado actual del proyecto **CiszuBot** (bot de Discord + landing web +
> base de datos Supabase): componente, estado y notas. Documento vivo: se actualiza en cada
> sesión. Solo lo edita Ciszuko Antony.


## Actualización 2027 (2 Ene 2027)

- **Bot v3.20.4 / paquete 3.4.0:** 179 comandos registrados (100 slash activos por el límite de Discord API), 13 categorías y heartbeat cada 60 s. Desplegado 24/7 en Bot-Hosting con bundle Linux reconstruido (binding `davey` gnu, autoPull de GitHub desactivado para no pisar el bundle).
- **Correcciones de producción:** `marry`/`marrysettings` leen y escriben `ciszubot.user_preferences` (fin del error de UUID); `configService` propaga errores de escritura y no deja caché falsa; los cambios de idioma (`setlang`, `help`, `hello`, menús) usan el idioma nuevo al instante; preview de Markdown resuelve canales, pings, roles y emojis custom; `DiscordMarkdownField` mueve emoji/ping/canal junto a código.
- **Dashboard y stats:** creación/edición de canales contador vía `bot_actions` (`counter_create`/`counter_edit`/`counter_sync`), autoguardado al crear canal, modal reutilizable «Requiere permisos» con re-invitación y comprobación real de permisos del bot.
- **Web y soporte:** landing activa en Cloudflare Workers (bot.ciszu.run.place); estado del bot con polling de 60 s, refresh en foco/visibilidad/online y tolerancia de 5 min con compensación de reloj; header sin colisión Invite/Information; soporte/contacto/feedback con tickets reales, email y referencia; ayuda/FAQ/información actualizadas a 2027; documentación en 4 formatos sincronizada a public/docs.
- **Cuenta y seguridad:** integración con CISZU ID 2027 (2FA/passkeys/API tokens, eliminación 15 días con recuperación, testing accounts reales restringidas por web).

## Perfil de marcas y cuentas bot (26 Dic 2026)

- **Logotipo:** set de variantes derivadas de los SVG originales (sin modificar los originales): `color_invertido`, `gradient/color/..._degradado_invertido_color`, `monochrome` zblack/zwhite × cblack/cwhite, `color` zwhite_cpurple/zblack_cblue/zwhite_cblue/zblack_ccyan/zblue_cwhite/zcyan_cblack, en `.ai/.svg/.png/.webp`, más muestras con fondo en `samples/background/logotype/`.
- **Personaje IA:** `ciszubot_logo_isotipo_anticheat_color` y `ciszubot_logo_isotipo_automod_color` (PNG/WebP 1024 + JSON de prompt) con versiones círculo 512×512 en `samples/circle/`; el isotipo original y su círculo no se tocaron.
- **Cuenta oficial:** perfil `@ciszubot` con isotipo original, bio de autopromoción y tags `official`/`bot`; cuenta bot restringida (sin perfil completo, seguidores, denuncias, logros ni interacciones). Anticheat/automod usan las versiones IA del personaje en el schema `ciszubot`.

## Estado actual

| Componente | Estado | Notas |
|---|---|---|
| Website (Next.js) | ✅ Activa en Cloudflare Workers | Landing neon + dashboard OAuth (config por servidor) en bot.ciszu.run.place; Vercel queda como respaldo pausado |
| Bot (Discord.js) | ✅ Activo 24/7 | Runtime v3.20.4 (paquete 3.4.0) — TypeScript, 179 comandos registrados, heartbeat Supabase en Bot-Hosting |
| Comandos | ✅ 179 | 13 categorías; 100 slash activos en Discord; prefijo `cz!` y alias |
| Slash commands JSON | ✅ Listo | `commands.json` (canónico) + `docs/slash-commands.json`/`.md` — regenerables con `scripts/generate-commands.js` |
| Migración 14 | ✅ Aplicada | 13 tablas en `ciszubot` (guild_configs, wallets, transactions, shop_items, inventory, levels, warns, tickets, giveaways, afk, alliances, discord_users, snipes) |
| Economía | ✅ | balance/daily/give/gamble/slot/deposit/withdraw/leaderboard/shop/buy (wallets + transactions) |
| Niveles | ✅ | rank/topxp — XP por mensaje (cooldown 60s), canal de nivel configurable |
| Música | ✅ | play/skip/queue/stop/loop/pause/resume — @discordjs/voice + play-dl (requiere ffmpeg, ya en Dockerfile) |
| Tickets | ✅ | setup tickets, botones ticket_create/ticket_close |
| Bot lists API | ✅ Top.gg aceptado (27 dic 2026) | Bot aprobado y listado en Top.gg (`top.gg/bot/1395532235872141312`). `botlists.ts` publica stats vía AutoPoster y el webhook `POST /api/votes` (firma v1 HMAC o token v0, recompensa 500 monedas) está listo. Pendiente configurar `TOP_GG_TOKEN`, `TOP_GG_WEBHOOK_SECRET` y `TOPGG_REWARD_GUILD_ID` en el despliegue; `DISCORDBOTLIST_TOKEN` sigue pendiente |
| Dashboard web | ✅ Operativo | Cloudflare Workers, OAuth Discord (cookie HMAC), `/dashboard` + `/dashboard/[guildId]`, cola `bot_actions`, stats con autoguardado y modal de permisos |
| Producción Cloudflare | ✅ Activa | 4 webs en Cloudflare Workers + fachada FreeDomain; Vercel queda como respaldo pausado (`VERCEL_PAUSED=true`) |
| Env vars Vercel | ✅ Añadidas | DISCORD_BOT_TOKEN, DISCORD_CLIENT_ID, SUPABASE_SERVICE_ROLE_KEY, SESSION_SECRET, NEXT_PUBLIC_SITE_URL (producción) |
| 24/7 hosting | ✅ Activo | Bot-Hosting.net con bundle pre-construido Linux, heartbeat fresco y autoPull desactivado |
| Documentación | ✅ Actualizada 2027 | documentation + txt/md/docx/pdf sincronizados |
| documentation | ✅ Completo | Archivos con estructura completa |
| public/docs/ | ✅ Creado | En website/public/docs/ |
| Shigamens Server Docs | ✅ Incluidas | Reglas y directrices |
| Stats | ✅ Completo | Página `/stats` leyendo métricas reales desde `ciszubot_stats` (Supabase) |
| Changelog | ✅ Completo | Página `/changelog` con filtros, búsqueda, orden, paginación y likes con login |
| Support | ✅ Completo | Página `/support` con sistema de tickets (tabla `ciszubot_tickets`) y AuthWarningModal |
| Disclaimers | ✅ Actualizado | Soporte de botones de acción (`--action "Texto|URL"` o `--action "OK|close"`) en devcon y componente `DisclaimerStack` |

## Notas técnicas (13 nov 2026)

- **Top.gg (27 dic 2026)**: CiszuBot quedó aceptado y listado en Top.gg. El código de posting de estadísticas (`@top-gg/sdk` AutoPoster) y el webhook de votos v1/v0 con recompensa ya estaban listos; solo falta colocar los secretos `TOP_GG_TOKEN`, `TOP_GG_WEBHOOK_SECRET` y `TOPGG_REWARD_GUILD_ID` en el despliegue. `DISCORDBOTLIST_TOKEN` sigue pendiente.
- **Vercel (13 nov 2026)**: comprobadas las 4 webs; siguen pausadas (HTTP 402), por lo que no hay deploy ni validación online del dashboard/OAuth.
- **Auditoría de seguridad (10 nov 2026)**: eliminado el fallback hardcodeado de `SESSION_SECRET`; las sesiones llevan expiración absoluta (7 días) y el state OAuth usa `crypto.randomBytes`. `POST /api/update-stats` exige `STATS_UPDATE_SECRET` y los webhooks de votos fallan cerrados si falta token. Tests del bot 81/81.
- **Auditoría documental (10 nov 2026)**: fechas de revisión refrescadas; sin cambios funcionales adicionales en bot ni web. El bot reporta v3.4.0; Top.gg denegó la verificación el 13 nov 2026 por el dashboard caído.
- Registry soporta arrays y fábricas por archivo (`utils/commandRegistry.ts`).
- SimulatedMessage ampliado (mentions con users/roles/channels, member con permissions/roles/voice).
- Limitación conocida: `configService.ts` cachea guild_configs en memoria del bot; cambios desde el dashboard no invalidan la caché hasta reiniciar el bot.
- `framer-motion` instalado en website para soportar animaciones en changelog y support.
- Navbar responsive arreglada: overflow resuelto con `overflow-x-hidden`, breakpoints expandidos a 16 niveles.

## Stack

- **Website**: Next.js 15 + TypeScript + Tailwind 4 + framer-motion
- **Bot**: Discord.js v14 + TypeScript
- **Package Manager**: pnpm
- **Backend**: Supabase (PostgreSQL + Auth + Storage)

ÚLTIMA ACTUALIZACIÓN: 2027-01-02

_Última revisión: 2027-01-02._
