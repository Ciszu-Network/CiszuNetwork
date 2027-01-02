# Historial del Proyecto CiszuBot


## 2 de Enero, 2027

- **TODOs cerrados:** `DiscordMarkdownField` con emoji/ping/canal en la barra superior y vista previa completa de canales, menciones y emojis; `configService` sin silenciar fallos de upsert e invalidando caché; `setlang`, `help`, `hello`, menús y errores traducidos + `dist` reconstruido; heartbeat con polling 60 s, foco/visibilidad/online y tolerancia 5 min; comando casamiento corregido en `user_preferences`; stats con canales creados/editados vía `bot_actions`, autoguardado y modal reutilizable de permisos; header sin colisión Invite/Information y sin encabezado duplicado.
- **Despliegue:** Bot actualizado en Bot-Hosting (179 comandos, 100 slash activos, heartbeat activo); web en Cloudflare Workers. Reconocimiento 2FA/CISZU ID 2027, testing accounts reales por web, soporte/contacto/feedback con tickets reales y ayuda/FAQ/información actualizadas.

## 26 de Diciembre, 2026

- **Marca:** variantes de logotipo (invertido, monocromo, combinaciones z/c) en `.ai/.svg/.png/.webp` y samples con fondo; variantes IA del personaje anticheat y automod con versión círculo; originales intactos; todo en CDN.
- **Cuenta bot:** perfil `@ciszubot` desarrollado (avatar, bio, tags) y restricciones de bot aplicadas en web/BD para todas las webs (migración `20261226000003_muzicmania_bot_account_guards.sql`).

## 13 de Noviembre, 2026

- **Top.gg**: denegó la verificación de CiszuBot porque `ciszubot.vercel.app` y su dashboard están caídos por la pausa de Vercel. Reintentar cuando la web esté operativa; el callback OAuth y `DISCORDBOTLIST_TOKEN` siguen pendientes.
- **Vercel**: comprobación externa de las 4 URLs; todas responden HTTP 402 `DEPLOYMENT_DISABLED`. El ecosistema sigue pausado, sin deploy ni validación online.
- Sin cambios funcionales en el bot ni en la web.

## 10 de Noviembre, 2026

- Auditoría documental: fechas de revisión actualizadas y estado sincronizado.
- Sin cambios funcionales en esta sesión; la verificación en Top GG sigue bloqueada por tokens de bot lists.

## 29 de Julio, 2026
- CDN integrado: `@ciszunetwork/cdn` con `resolveIcon()` en icons.ts y useIcon.tsx.
- vercel.json actualizado con `NEXT_PUBLIC_CDN_URL`.
- Build lint verificado.

## 28 de Julio, 2026

### Documentación Completa
- **Documentación reescrita**: Todos los formatos (txt, md, docx, pdf) con contenido real del bot.
- **documentation reestructurados**: Siguiendo el modelo de MuzicMania.
- **public/docs/ creado**: En `website/public/docs/` para distribución.
- **DOCX regenerados**: Re-extraídos de MD actualizados (ya no placeholders de MuzicMania).
- **Shigamens Server**: Documentación especial del servidor de Discord añadida.

### Pendiente
- Implementación del bot en `discord/` (pendiente de crear).

_Última revisión: 2027-01-02._
