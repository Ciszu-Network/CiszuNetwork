# PROJECTS_SYSTEM — Sistema de Proyectos del Ecosistema (Ciszu Network)

Versión: 2.5.26
Actualización: 2027-01-02
Identificador: PROJECTS_SYSTEM_V2.5.26_2027_01_02_ciszunetwork

> **Definición**: documento maestro de los proyectos de Ciszu Network. Fusiona la vista
> general (Projects), el estado detallado (Project State) y el historial cronológico
> (Project History) en un solo sistema. Es la fuente de verdad de qué existe, en qué
> estado está y qué se ha hecho.

---

## 1. Proyectos del ecosistema

| Proyecto | Ubicación | Tipo | URL Vercel (respaldo pausado) | Filter pnpm |
|---|---|---|---|---|
| **CiszuNetwork Page** | `projects/ciszu/website` | Web principal Next.js 15 | ciszunetwork.vercel.app | `ciszunetwork-website` |
| **Ciszuko Antony Portfolio** | `projects/ciszukoantony/website` | Portfolio personal Next.js 15 | ciszukoantony.vercel.app | `ciszukoantony-website` |
| **MuzicMania** | `projects/ciszugames/muzicmania` (subproyecto web de Ciszugames en `/projects/ciszugames/muzicmania`) | Juego de ritmo: web + Tauri desktop + app Android APK beta; editor con record/espectrograma | muzicmania.vercel.app | `muzicmania-website` |
| **Ciszugames** | `projects/ciszugames` + `/projects/ciszugames` | Proyecto paraguas de videojuegos: MuzicMania (activo), Roblox (descontinuado), CiszuCraft (Minecraft, descontinuado) | — (página en CiszuNetwork) | — |
| **CiszuRoblox / CiszuCraft** | `projects/ciszugames/ciszuroblox`, `projects/ciszumods/ciszucraft` | Archivo de experiencias Roblox y mods Minecraft (CiszuCraft depende de CiszuMods) | — | — |
| **CiszuBot** | `projects/ciszubot` | Bot Discord.js + landing Next.js 15 | ciszubot.vercel.app | `ciszubot-website`, `ciszubot` |
| **CiszuGamens** | `projects/ciszugamens` | Comunidad gaming + Discord server + Landing Next.js 15 | ciszugamens.vercel.app (por crear) | `ciszugamens-website` |
| **CiszuMods** | `projects/ciszumods` + `/projects/ciszumods` | Mods y plugins oficiales: DaVinci Plugins → Ciszu DRSV (Fuse GPU para Resolve/Fusion) | — (página en CiszuNetwork) | — |

### 1.1 Rutas multi-PaaS (23 dic 2026)

Cada web tiene rutas por proveedor; el routing `dynamic` (default) o manual por owner está en
`SITE_ROUTING_SYSTEM.md` (prioridad `domain > facade > cf > vercel > netlify`). `network.ciszu.com` es alias
de `ciszu.com`; la raíz de cada dominio FreeDomain redirige a `www.*`.

| Web | Dominio propio (planificado) | Cloudflare Workers | FreeDomain (fachada) | Vercel (respaldo pausado) | Netlify (PaaS registrado) |
|---|---|---|---|---|---|
| **Ciszu Network** | `ciszu.com` · `network.ciszu.com` | `ciszunetwork.ciszuko-antony.workers.dev` | `www.ciszu.run.place` · `www.ciszu.work.gd` · `www.ciszu.linkpc.net` | `ciszunetwork.vercel.app` | `ciszunetwork.netlify.app` (pendiente deploy) |
| **Ciszuko Antony** | `antony.ciszu.com` | `ciszukoantony.ciszuko-antony.workers.dev` (activo) | `antony.ciszu.run.place` · `antony.ciszu.work.gd` · `antony.ciszu.linkpc.net` | `ciszukoantony.vercel.app` | `ciszukoantony.netlify.app` (pendiente deploy) |
| **CiszuBot** | `bot.ciszu.com` | `ciszubot.ciszuko-antony.workers.dev` | `bot.ciszu.run.place` · `bot.ciszu.work.gd` · `bot.ciszu.linkpc.net` | `ciszubot.vercel.app` | `ciszubot.netlify.app` (pendiente deploy) |
| **MuzicMania** | `muzicmania.ciszu.com` | `muzicmania.ciszuko-antony.workers.dev` | `muzicmania.ciszu.run.place` · `muzicmania.ciszu.work.gd` · `muzicmania.ciszu.linkpc.net` | `muzicmania.vercel.app` | `muzicmania.netlify.app` (pendiente deploy) |
| **Fachada Pages** | — | — | `ciszu-facade.pages.dev` (origen de CNAMEs; 15/15 custom domains activos) | — | — |
| **CiszuPy** | `projects/ciszupy` | CLI + librería Python (Typer/Rich) publicada en PyPI | — | — |
| **CiszuAI** | `projects/ciszuai` | Capa de IA: permisos de modelos Gemini para los agentes (GCP `gen-lang-client-0885445248`) | — | — |
| **Ciszuko Antony (brand)** | `projects/ciszukoantony/` | Identidad personal / content creator (Twitch, YouTube) | — | — |
| **@ciszunetwork/cdn** | `packages/cdn` | Resolver de assets + iconos + deliveryVariants | — | — |

### 1.1 CiszuNetwork Page

- **Filtro pnpm:** `ciszunetwork-website`
- **URL:** ciszunetwork.vercel.app
- **Framework:** Next.js 15 (App Router) + Tailwind v4
- **Estado:** ⏸️ Pausado en Vercel (HTTP 402 `DEPLOYMENT_DISABLED`, 13 nov 2026); código listo para desplegar desde `main` (GitHub Actions → Vercel)
- **Docs:** docs/ (root) multi-formato + documentation/ completa

### 1.2 Ciszuko Antony Portfolio

- **Filtro pnpm:** `ciszukoantony-website`
- **URL:** ciszukoantony.vercel.app
- **Framework:** Next.js 15 (App Router) + Tailwind v4
- **Estado:** ⏸️ Pausado en Vercel (HTTP 402 `DEPLOYMENT_DISABLED`, 13 nov 2026); código listo
- **Docs:** projects/ciszukoantony/docs/ multi-formato
- **Media:** content/ (fuente maestra de logos en content/logos)

### 1.3 MuzicMania

- **Filtro pnpm:** `muzicmania-website`
- **URL:** muzicmania.vercel.app
- **Framework:** Next.js 15 + Tauri 2 (Rust)
- **Versions:** website (web), launcher (desktop, Windows), mobile (placeholder)
- **Content:** arrowskins, logos, music (genesis_neon), particleskins
- **Icons:** 5.194 SVGs en shared/icons/
- **Estado:** ⏸️ Pausado en Vercel (HTTP 402 `DEPLOYMENT_DISABLED`, 13 nov 2026); código listo — REST corregido (schema muzicmania), auth Supabase, scoreboard cacheado
- **Docs:** projects/ciszugames/muzicmania/docs/ multi-formato

### 1.4 CiszuBot

- **Filtro pnpm:** `ciszubot-website` (website), `ciszubot` (bot)
- **URL:** bot.ciszu.run.place (Cloudflare Workers + fachada FreeDomain)
- **Framework:** Next.js 15 (website) + Discord.js v14 + NestJS/Fastify (bot, TS)
- **Estado:** ✅ Bot v3.20.4 activo 24/7 en Bot-Hosting (paquete 3.4.0, 179 comandos, 100 slash activos, heartbeat `bot_status` cada 60 s); web y dashboard OAuth operativos en Cloudflare Workers. Drizzle ORM + Supabase (schema ciszubot).
- **Panel:** NestJS + Fastify :5000 (stats + /api/votes; Express eliminado en F2)
- **Docs:** projects/ciszubot/docs/ multi-formato

### 1.5 CiszuGamens

- **Filtro pnpm:** `ciszugamens-website`
- **URL:** ciszugamens.vercel.app (landing por desplegar)
- **Framework:** Next.js 15 (App Router) + Tailwind v4
- **Discord:** https://discord.gg/W3kMtMMj6E (servidor activo)
- **Discord Bot List:** https://discordbotlist.com/servers/ciszugamens
- **Estado:** ✅ Comunidad activa — Landing web en desarrollo (Fase 1)
- **Ads:** `source: 'ciszugamens'` en `@ciszu/ui/Ads.tsx` (acento cian #22d3ee)
- **CDN:** Assets en `ciszu-cdn` bucket (5 logos + 1 banner)
- **Docs:** `projects/ciszugamens/docs/` multi-formato + `documentation/` completa
- **Integración:** Sistema de anuncios, GA4/GTM/AdSense, CDN, Discord webhook

### 1.6 @ciszunetwork/cdn

- **Tipo:** Paquete npm compartido
- **Función:** Resolver de assets e iconos + sistema de formatos (deliveryVariants)
- **Integración:** Supabase Storage (bucket: ciszu-cdn)
- **Estado:** ✅ Activo

---

## 2. Estado del ecosistema (25 nov 2026)

### 2.1 Sistemas

| Sistema | Estado |
|---|---|
| 4 websites en producción (Vercel) | ⏸️ Pausadas por fair use hasta el 7 dic 2026; las 4 URLs responden HTTP 402 `DEPLOYMENT_DISABLED` (13 nov 2026) |
| CDN Supabase Storage `ciszu-cdn` | ✅ 7.577 objetos (verificado 25 nov 2026; bucket legacy `ciszu-assets` eliminado 10 ago 2026) |
| Sistema de formatos (avif/webp/opus) | ✅ Implementado (8 ago 2026) + `SmartImage` en las webs |
| PWA (manifest + sw + botón instalar) | ✅ Las 4 webs |
| Auth Supabase (MuzicMania) | ✅ REST corregido, RLS activo |
| Bot de Discord | ✅ v3.20.4 (paquete 3.4.0), 179 comandos y 100 slash activos en 13 categorías; 24/7 en Bot-Hosting con heartbeat `bot_status`; web/dashboard en Cloudflare Workers; Top.gg pendiente de reintentar con la web activa |
| Caché multi-tienda | ✅ Implementado (9 ago 2026) — memoria → KV Upstash (`upstash-kv-ciszunetwork`) → Postgres `ciszu.cache` |
| Monitoreo externo | ✅ UptimeRobot 5 monitores + watcher ntfy (10 ago 2026) |
| Fedora 45 KDE (Linux) | ✅ Operativo (25 nov 2026): toolchain, shell, OpenCode, consolas y vault; repo en `/mnt/CiscoData2/Ciszu Network` (`E:\Ciszu Network`) |
| Cloudflare (standalone) | ✅ Web Analytics + Turnstile en las 4 webs |
| Seguridad | ✅ RLS 28/28 tablas, migración 16 aplicada, rate limits, robots.ts ×4 |
| Testing | ✅ Vitest (157 tests, 11 ago 2026) + Playwright E2E |
| Backups BD | ✅ PostgreSQL 18.4 instalado + primer backup OK (10 ago 2026); Fedora 18.3 (`pg_dump`) desde 25 nov 2026 |
| Ciszubot OAuth dashboard | ✅ Operativo en Cloudflare Workers (bot.ciszu.run.place) |

### 2.2 Documentación

Multi-formato (TXT/MD/DOCX/PDF) en los 5 proyectos + `documentation/` con los sistemas
(nomenclatura `_SYSTEM`/`_PLAN`/`_PROTOCOLS`).

### 2.3 Scripts de automatización

| Script | Función | Estado |
|---|---|---|
| scripts/txt2md.js | TXT → MD | ✅ |
| scripts/md2office.js | MD → DOCX | ✅ (PDF falla) |
| scripts/txt2pdf.py | MD → PDF | ✅ |
| scripts/docx2pdf.ps1 | DOCX → PDF | ⚠️ Word COM hangs |
| scripts/sync-public-docs.js | docs/ → public/docs/ | ✅ |
| scripts/upload-cdn.js | CDN upload | ✅ |
| scripts/backup-db.js | Backup BD Supabase | ✅ (pg_dump ≥17 instalado) |
| scripts/delete-storage-bucket.js | Borrado masivo de buckets (protegido) | ✅ |
| scripts/generate-icon-registry.js | Regenera icon-registry.ts | ✅ |
| scripts/generate-material-icons-doc.js | Regenera MATERIAL_ICONS_PROTOCOLS | ✅ |

### 2.4 Stack tecnológico

- **Monorepo**: pnpm 12.16.1 + Turborepo
- **Web**: Next.js 15 + TypeScript + Tailwind CSS v4
- **Backend**: Supabase (PostgreSQL + Auth + Storage)
- **Desktop**: Tauri 2 (Rust + WebView2)
- **Bot**: Discord.js v14 (projects/ciszubot/discord-bot/)
- **CI/CD**: GitHub Actions + Vercel
- **Docs**: Pandoc 3.10 + Reportlab (Python)

---

## 3. Pendientes (vigentes — viven en su documentación de origen)

1. **Ciszubot OAuth**: ✅ operativo en Cloudflare Workers (bot.ciszu.run.place) con callback en Discord Developer Portal y `DISCORD_CLIENT_SECRET` en el vault/Worker.
2. **Bot lists**: Top.gg denegó la verificación de CiszuBot el 13 nov 2026 por el dashboard caído; reintentar con la web activa en `bot.ciszu.run.place`. Quedan pendientes los tokens `TOP_GG_TOKEN`/`DISCORDBOTLIST_TOKEN`.
3. **Vercel**: activo; las 4 webs despliegan desde `main` (verificado 13 dic 2026).
4. **MuzicMania**: validar OAuth, economía y notificaciones online cuando Vercel vuelva; payout/refund sigue siendo manual.
5. **Mobile**: Android/iOS nativo pendiente de Android Studio/Xcode y firma.

## 4. Historial cronológico (changelog del monorepo)

> Este historial absorbe `PROJECT_HISTORY.md` (eliminado 13 ago 2026). Añadir aquí los
> nuevos hitos al cierre de sesión.

### 9 de Diciembre, 2026 — Launcher 2.6.10 con VIP, vínculos globales y cierre de bloqueos

- **Launcher 2.6.10** (beta): VIP automático para cuentas staff/VIP al iniciar sesión online (nunca local/offline), identidad real (avatar y @username) en el juego, interruptor de VIP en el hub, changelog propio y actualizador con espejo CDN. Release de GitHub `launcher-v2.6.10-beta` + CDN `ciszu-cdn` (200) + manifiesto firmado: canal beta → 2.6.10, mínimo soportado 2.6.9.
- **Cuenta global CISZU ID**: al completar el registro en cualquier web se crean los vínculos `internal.account_links` y el identificador de email verificado (`@ciszunetwork/utils/account-links`, subpath `./account-links`); sección "Vínculos" (correo principal + Google/Microsoft) en el panel de cuenta compartido de las 4 webs.
- **Staff**: duración de la elevación configurable desde consola (`internal.staff_settings`, comando `duration` de `scripts/staff-elevate.js`); cierre remoto de sesiones por categoría (mods/admins/staff/bots) en `/api/moderation/action` y en el StaffDock (admin+).
- **Settings MuzicMania**: traducciones ES/EN completas (perfil, cuenta, seguridad y estado), campana de notificaciones en el header de settings, IP con ubicación aproximada (cabeceras geo de Vercel), teléfono guardable y página `/settings/security` rastreada (excepción en `.gitignore`).
- **Premium**: promocodes con rebajas (tabla `muzicmania.premium_promos`, API `/api/premium/promo`, consola `scripts/premium-promos.js`) aplicados en la página de planes.
- **Chat**: los mensajes directos generan notificación de cuenta (la lee el launcher); blog del chat restringido a staff.
- **Correcciones**: botón de biografía traducido, label skins en perfil, tarjeta del jugador con foto real y contador de usuarios sin bots/pruebas.

### 9 de Diciembre, 2026 — OAuth propio, launcher 2.6.11 y arreglo de privilegios

- **Google OAuth con callback propio**: rutas `/api/auth/oauth/google/start` y `/callback` en ciszunetwork; el consentimiento muestra `ciszunetwork.vercel.app` en vez de Supabase; state firmado con HMAC, intercambio server-side y sesión de un solo uso (magiclink) devuelta a la web de origen. Funciona en las 4 webs y en el launcher.
- **GitHub OAuth**: botones y mapeo en las 4 webs, fila en Vínculos y `linkIdentity` en el panel, tras el flag `NEXT_PUBLIC_GITHUB_OAUTH_ENABLED`. Pendiente el OAuth App del usuario (GitHub no permite crearlo por API).
- **Reglas OAuth (nuevo `OAUTH_SYSTEM.md`)**: el OAuth no crea cuentas (solo entra si el correo ya está registrado), vincula por correo, completa únicamente campos vacíos (nunca reemplaza) y registra el vínculo en las 4 webs. GitHub pasa a usar proxy propio (start/callback), igual que Google, para controlar el alta y el branding. *(Regla histórica hasta el 20 dic 2026; desde entonces el registro con OAuth está habilitado en las 4 webs y el launcher — ver `OAUTH_SYSTEM.md` v1.4.0).*
- **Launcher 2.6.11**: botón «Entrar con Google o GitHub» en el splash; abre la ventana web de CISZU ID y la sesión vuelve sola al hub por `/launcher-auth`. Release GitHub + CDN 200 + manifiesto firmado (beta → 2.6.11).
- **Arreglo crítico de auth**: los perfiles devolvían 404 y settings se veía en blanco porque a `profiles` (4 esquemas), `public.user_roles` y `public.sanctions` les faltaban los GRANT para `anon`/`authenticated`. Restaurados + `notify pgrst`; verificado por REST (200). settings/profile ahora muestra el error real en vez de quedarse en blanco.
- **Medios**: recuperados 96 assets de ciszukoantony desde el CDN + backups de Mega; los medios de edición perdidos no estaban en git/CDN/Mega (informe en `archives/backups/incidente-ciszukoantony-20261209.md`), backup actualizado para incluirlos.

### 9 de Diciembre, 2026 — Correos secundarios y historial de dispositivos

- **Correos de la cuenta**: lista, añadir, verificar (código C-XXX XXX con namespace propio `muzicmania-email`), eliminar y reenviar en `/settings/security`; APIs `/api/account/emails` y `/api/account/emails/verify`; el email no puede pertenecer a otra cuenta verificada.
- **Dispositivos**: historial real en `internal.account_devices` (navegador, SO, tipo, IP, país/ciudad vía cabeceras geo); se registra al abrir seguridad, al hacer login en el launcher y al completar el registro; un dispositivo nuevo genera una notificación de seguridad que lee el launcher.
- **OAuth externo**: proveedor **Google habilitado** en Supabase (cliente del vault) vía Management API y `site_url` corregido a `ciszunetwork.vercel.app`; la callback (`…/auth/v1/callback`) cubre las 4 webs por el `uri_allow_list`. Queda pendiente autorizar esa redirect URI en Google Console (redirect_uri_mismatch si no) y crear la app Azure para Microsoft.
- **SMS**: soporte Twilio nativo añadido (`SMS_PROVIDER=twilio` + `TWILIO_ACCOUNT_SID/AUTH_TOKEN/FROM`); hoy corre Textbelt (plan gratuito limitado).
- **Extras**: fecha real de alta ("Miembro desde") en `/settings/status`; engranaje del juego navega a `/settings/profile` (cambiar foto); textos de vínculos actualizados.

### 7 de Diciembre, 2026 — Vercel desbloqueado y despliegues

- **Vercel**: desbloqueo a las 12:30; `VERCEL_PAUSED=false` y las cuatro webs desplegadas en producción.
- **Verificación**: 200 en las cuatro raíces, changelogs y páginas legales; `/api/changelogs` sirve el launcher 2.6.0.
- **Top.gg**: propuesta enviada; bot restaurado desde backup tras la baja de Bot-Hosting y OAuth verificado.
- **Launcher 2.6.1**: actualizador corregido (botón único, instalación silenciosa, recuperación y notificación limpia) y online con sesión obligatoria.

### 7 de Diciembre, 2026 — Avisos de Dependabot del día y espera de Vercel

- **Dependabot**: `cross-spawn` 7.1.1 (#159) y `minimatch` 11.0.10 (#161) corregidos; `glob` 7.2.3 (#160) aceptado como riesgo dev-only.
- **Vercel**: las cuatro webs siguen en HTTP 402; el runbook del relanzamiento está listo en `ECOSYSTEM_MAINTENANCE_REPORT.md`.

### 6 de Diciembre, 2026 — Mantenimiento integral y preparación del relanzamiento

- **Vercel**: ISR de changelogs a 24 h, `/api/changelogs` a 300 s, Sentry al 10 %, telemetría web por lotes, notificaciones cada 120 s, `.vercelignore` sin binarios y tope de reintentos en `ensure-deploys`.
- **Dependencias**: árbol JS sin vulnerabilidades (`pnpm audit` limpio), `cookie` 0.18.3 y `sea-orm` sin MySQL (elimina `rsa`).
- **Legal y marca**: fechas/versión 2026.12 en las cuatro webs, contradicciones de licencia y privacidad corregidas en CiszuBot y “Ciszuko Network” → “Ciszu Network” en Antony y MuzicMania.
- **Contenido**: changelogs 2.8.0, 2.10.0, 2.7.0 y launcher 2.6.0; documentación sincronizada.
- **Top.gg y PyPI**: webhook v1 con HMAC y recompensas corregidas; ciszupy 0.1.1 publicado en TestPyPI y PyPI.
- **Entorno**: `node_modules` reinstalado en Windows, typecheck/lint/tests en verde y guía de relanzamiento en `ECOSYSTEM_MAINTENANCE_REPORT.md`.
- **Launcher**: 2.6.0 compilado para Windows y Linux y release `launcher-v2.6.0-beta` con manifiesto firmado.

### 2 de Diciembre, 2026 — Parches de Dependabot: minimatch, tar, cookie, ws y terser

- **minimatch** 11.0.5 → 11.0.8 (#153 memoria, #155 tiempo cuadrático) con override de rango `>=11.0.0 <=11.0.7`.
- **tar** 7.5.22 → 8.0.5 (#156 y #157, UnpackSync) como dependencia directa de desarrollo; no se usa en los scripts del repo.
- **cookie (Rust)** 0.18.1 → 0.18.3 (#154, nonces repetidos al bifurcar) en el `Cargo.lock` del launcher.
- **Extra de `pnpm audit`**: `ws` 8.21.x → 8.23.1 y `terser` 5.51.2 → 5.51.4 vía overrides.
- **Verificación**: `pnpm audit` y `pnpm audit --prod` sin vulnerabilidades; `cargo metadata --locked` OK.

### 1 de Diciembre, 2026 — Release 2.5.2 y parches de dependencias

- **Release**: `launcher-v2.5.2-beta` publicado en GitHub como *latest* con los instaladores de Windows 10/11 y los paquetes deb/rpm de Linux; las cuatro `downloadUrl` del manifiesto responden 200 y los SHA256 coinciden con el registro.
- **Dependabot**: `cross-spawn` 7.0.6 → 7.1.0 (crítica, GHSA-ghv9-86vm-4v8m) y `glob` 14.0.4 → 14.0.6 (media, GHSA-qxr8-q827-836c) mediante overrides en `pnpm-workspace.yaml`; lockfile regenerado.
- **pnpm híbrido**: `virtualStoreDirMaxLength: 120` compartido para que Windows no rechace el `node_modules` creado por Linux; queda pendiente reinstalar módulos desde Windows para que node siga los symlinks de ntfs3.

### 30 de Noviembre, 2026 — MuzicMania 2.5.2 en Windows y Linux y cierre de CodeQL

- **Paridad**: la diferencia entre Windows y Linux era de artefactos, no de código. El working tree es único y la fuente ya estaba en 2.5.2; Windows instalado seguía en 2.4.2 y el manifiesto en 2.4.2.
- **Windows 2.5.2**: instalador NSIS reconstruido con `build-installer.ps1` (12.071.981 bytes, SHA256 `E3BDE3B1…`), manifiesto firmado e instalación verificada (`version.txt` y `muzicmania.exe` en 2.5.2).
- **Linux 2.5.2**: el workflow *Build launcher* compiló deb y rpm desde `ubuntu-latest` para el commit `6309f927`; publicados con `scripts/publish-linux-downloads.mjs` (deb 12.164.852 bytes, rpm 12.170.042 bytes) y añadidos al registro de descargas.
- **Manifiesto firmado**: cuatro entradas 2.5.2 (Windows 10/11 y Linux deb/rpm); canal beta `latest 2.5.2`, mínimo soportado 2.4.1; firma validada con `release-policy.pub`.
- **CodeQL**: #77 `js/client-side-unvalidated-url-redirection` y #78/#79 `js/xss` cerradas como *fixed*. `local.js` estrena `safeHttpsUrl` para avatares y enlaces externos, perfil renderizado con `textContent` y allowlist de paneles en el modal.
- **Herramienta**: `build-installer.ps1` ahora ejecuta `node ../website/node_modules/@tauri-apps/cli/tauri.js` (el layout pnpm no expone `.bin/tauri.cmd`).
- **Pendiente**: release `launcher-v2.5.2-beta` con los binarios para que las `downloadUrl` del manifiesto resuelvan.

### 27 de Noviembre, 2026 — Launcher: cuenta, tema, notificaciones y paridad offline

- **Invitados**: numeración local persistente `Guest` + 6 dígitos en launcher y shell offline; `/play` recibe `?guest=` y conserva el mismo nombre. Con cuenta online se muestra `display_name` y avatar.
- **Menú de cuenta**: click en el usuario abre configuración del launcher; offline añade “Actualizar conexión”; online añade configuración de cuenta y logout (invitado: iniciar sesión). Se puede continuar como invitado desde el login.
- **Tema**: claro por defecto y selector claro/oscuro en Opciones; aplicado a launcher, splashes, instalador/desinstalador y shell local. El shell embebido oculta su topbar/footer y el launcher deja de duplicar la barra.
- **Notificaciones**: campana en la barra con contador, búsqueda, filtros, orden, marcar visto, leer todo y borrar. Mezcla notificaciones locales, de cuenta online y logs de error; el icono de actualización aparece al detectar versión nueva.
- **Cuenta online**: nuevo token de alcance limitado (`/api/launcher/session` + `/api/launcher/notifications`) para leer/marcar notificaciones; no se transporta el `access_token` de Supabase.
- **Logs**: `launcher.log` local con pánicos, cierres sucios, heartbeat/hangs y errores del webview; rotación a 2 MB y visor en la bandeja.
- **Chequeo de updates**: cada 60 s con red, incluso en hub offline; abre el flujo de autoactualización existente desde el icono de la barra.
- **Offline**: hub con sidebar y mismas opciones que `/play` (solo/local/1v1/editor/inventario/ayuda/info/créditos/redes/cambios/config/otros), easter egg de 3 clicks (modo gato), identidad de invitado y tema.
- **Correcciones**: `offline_back_to_hub` vuelve a la raíz del launcher; el topbar local se oculta dentro del iframe.
- **Ciszubot**: home con sección “Todas las apps” y Discord como CTA principal; rutas `/invite/telegram` y `/invite/whatsapp` en estado “próximamente”.
- **Validación**: `cargo check`, `tsc --noEmit` y builds de MuzicMania y Ciszubot; pruebas de UI con Playwright (launcher, cuenta, tema, notificaciones, shell local y páginas nuevas).
- **Launcher 2.5.1 (27 nov)**: splash con isotipo+logotipo animados y soporte por tardanza; hub centrado con acciones apiladas, changelog, marco de avatar y fondo reactivo; preferencias de notificaciones; shell offline con tipografías y assets oficiales y layout de `/play`; motor de juego con las constantes, charts, holds/minas y pausa del motor online.

### 25 de Noviembre, 2026 — Fedora 45 operativo y repo consolidado

- **Entorno dual**: Fedora 45 KDE junto a Windows 11; un solo repo en NTFS (`E:\Ciszu Network` = `/mnt/CiscoData2/Ciszu Network`), con el data dir de OpenCode dentro de `.opencode/data`. Residuo del árbol duplicado eliminado.
- **Toolchain Linux**: Node 24.22.3 (fnm), pnpm 12.16.1, Rust 1.100, pwsh 7.7, Podman 6.2, gh y Tailscale autenticados; `pnpm doctor`, `shell:check` (36) y tests/build verdes en la puesta en marcha.
- **Shell híbrido**: perfiles zsh personal/corporativo, 34 skills y config de OpenCode por symlink, `ciszu-ai` (7777); corregidos `dev`, `devall` y `devstop`.
- **Vault**: `scripts/vault.ps1` multiplataforma (age 1.3.2 en Fedora, identity 0600 en `~/.ciszu`); `.env.age` regenerado y verificado.
- **Docs**: AGENTS.md con §1.1 de máquinas/rutas; estado movido a `PROJECTS_SYSTEM`/`STATUS_SYSTEM`; rutas corregidas en `GLOBAL_SYSTEM` y `LINUX_SYSTEM`; consolidación en un solo repo y `deploy` de ciszubot reubicado.
- **Espacio**: `/` al 100% → ~4,2 GB libres (VSIX de VS Code, store pnpm huérfano, cachés npm/dnf/mozilla, journal).
- **Apps**: OBS con perfil/escenas portados (fuentes Windows remapeadas a PipeWire/V4L2/Pulse/FT2) y VS Code con settings de Windows, Doki (fondo/chibi/wallpaper) y Python del sistema.
- **Instaladores**: DEB/RPM reconstruidos con AppStream, licencia MIT e iconos 512; empaquetado Flatpak/Snap/AUR/DNF/DEB preparado en `projects/ciszugames/muzicmania/packaging/`. AppImage queda fuera de este pase.
- **Licencia**: ecosistema migrado a MIT/open source y eliminadas las cláusulas no comerciales contradictorias en webs, docs y metadatos.
- **Ventanas MuzicMania**: corregidos maximize/drag/minimizado con capabilities de Tauri, flags del launcher y foco; KDE `FocusStealingPreventionLevel` ajustado a 0.
- **Launcher Linux (26 nov)**: autostart XDG multiplataforma, opción “Iniciar con el sistema”, panel de información de instalación, logo del hub y estado/cuenta junto a Configuración; actualizaciones Linux descargan el paquete y lo abren con el instalador del sistema.
- **Descargas y repos (26 nov)**: filtros por OS/formato/distro/arquitectura/canal/versión y enlaces Linux corregidos; repos DNF/APT firmados publicados en GitHub Pages (`muzicmania-packages`) y paquetes 2.4.2 en GitHub Releases. Flatpak/Snap/AUR/Fedora oficial pendientes de revisión o cuenta.
- **Modo offline local (27 nov)**: fase 1 del shell offline en `splash/local/` (hub, teclas, pistas oficiales, niveles/canciones locales, récords); launcher integrado; editor local y 1v1 local implementados; modo local online añadido a `/play`. Recuperación tras corte de energía verificada con `git fsck` y builds.
- **Tooling Linux (26 nov)**: scripts de documentación, backups, SEO y conversión con detección de binarios/rutas Linux; workflow del launcher con dependencias correctas y sin AppImage.

### 13 de Noviembre, 2026 — Vercel sigue pausado y Top.gg deniega CiszuBot

- **Vercel**: las 4 URLs responden HTTP 402 `DEPLOYMENT_DISABLED`; sigue pausado, sin deploy ni validación online.
- **Top.gg**: verificación de CiszuBot denegada porque `ciszubot.vercel.app` y el dashboard están caídos. Reintentar con la web operativa; callback OAuth y tokens de bot lists pendientes.

### 10 de Noviembre, 2026 — MuzicMania 2.1.1, documentación legal y auditoría de docs

- **MuzicMania legal**: actualizados términos, privacidad, directrices, reglas y licencia con Beatz/NOWPayments, compras 18+, reembolsos/retiros manuales, promociones, notificaciones, CISZU ID/OAuth, contenido de usuario, copyright y anticheat.
- **Reglas nuevas**: subida de niveles/charts, límites técnicos, fotos de perfil y canciones con copyright; transparencia del anticheat en `/information` y `/about`.
- **Navegación legal**: componente compartido en las cinco páginas legales; metadatos y fechas del portal al 10 nov 2026.
- **Documentación**: fechas de revisión refrescadas en las cuatro carpetas de docs; TODO intactos.
- **Release**: `muzicmania-v2.1.1` (11.692.682 bytes, SHA256 `E04C6941…68F3BC`); instalador NSIS 2.3.1 y desinstalador 2.1.0.
- **Bloqueo**: Vercel pausado por fair use hasta el 7 dic 2026; sin validación online de OAuth/economía.
- **Auditoría de seguridad (10 nov)**: cerrada la lectura pública de emails y la escalada de rol en `muzicmania.profiles`; `scores` solo por RPC (con columnas restauradas: el guardado de partidas estaba roto), DML directo cerrado en niveles/multijugador/chat/amistades/notificaciones; grants de perfiles por web y `public.sanctions` sin IP/motivo/actor para anon. Ciszubot: sesión con expiración, sin secreto fallback, state OAuth CSPRNG, stats/votos fail-closed. Migraciones locales aplicadas (gitignored).

### 9 de Noviembre, 2026 — finanzas, notificaciones y experiencia de launcher

- **MuzicMania**: `/profile/billing`, solicitudes de reembolso/retiro, códigos promocionales, regalos, rangos/badges y leaderboard por periodos.
- **Notificaciones**: campana, `/notifications`, amistades y avisos automáticos.
- **Launcher**: auto-instalación de updates, toast nativo, botón manual de taskbar y sesión CISZU ID.
- **STAFFCON**: bandeja `MUZICMANIA FINANZAS` restringida; devcon retiró la opción.

### 17 de Octubre, 2026 — CiszuBot 24/7 en Bot-Hosting, emails Gmail SMTP + advisor, TUI de consolas

- **Bot 24/7 DESPLEGADO** en **Bot-Hosting.net** (plan Free; SillyDev sin capacidad):
  bundle pre-construido (dist + node_modules Linux, sin instalar en el host) subido por
  API, env vars secretas vía `env.set`, verificado en línea (2 servidores, slash
  recargados, 0 errores, ~80MB RAM). Renovación cada 4 días con recordatorio ntfy
  (`bot-renewal-reminder.yml`). **Monitoreo separado**: webs (UptimeRobot) vs bot
  (heartbeat `bot_status.last_seen` → `bot-heartbeat-watch.yml`). Devcon: sección
  ESTADO DEL BOT con HOSTING real (API) + WEB (bot_status). README del bot reescrito.
- **Emails**: transporte por **Gmail SMTP** (App Password de ciszunetwork@gmail.com) +
  custom SMTP en Supabase (rate limit del mailer integrado eliminado); plantillas con
  fondos sólidos/iconos/CZ-; detección del **límite diario de Gmail** (550 5.4.5) con
  mensaje interno para staff, **mensaje genérico "Email en mantenimiento" para usuarios**
  (sin detalle técnico) y **aviso global automático** vía advisor kind=error (dedupe 24h).
- **TUI de consolas**: motor compartido `tools/consoles/tui.ps1` (devcon + staffcon +
  customerscon): teclas GRUB multi-dígito, búsqueda Ctrl+S/`\`, ratón (clic/doble
  clic/rueda), paginación, `Show-TuiInput`/`Show-TuiConfirm`; ~200 líneas duplicadas
  eliminadas y 20 checks automáticos.
- **Devcon**: proyectos sincronizados con carpetas reales (demo fuera), roles resueltos
  por perfiles (owner concedido en las 4 webs), fix de `ConvertFrom-Json` en PS 5.1
  (System.Object[]), botstatus con heartbeat/forzado, tag beta alineado + iconos
  free/premium/mixed, modal de idiomas, JSON export/import con vista previa.
- **Portfolio**: CV 2026 nuevo al CDN (hash verificado) y hub completo con nombre real.

### 12 de Octubre, 2026 — Correos (PNG por https, Token y redes), hidratación ciszubot, BotID y entorno Vercel

- **Correos con imágenes reales**: todos los assets de email pasaron de `data:` URI (bloqueados
  por Gmail) a PNG alojados por https en `ciszu-cdn/email/` (44 assets + logo/isotipo de la
  plantilla de Supabase); plantilla Supabase con fondos sólidos de respaldo (Gmail ignora los
  gradientes), código `{{ .Token }}` para el flujo de consola y fila de redes sociales; botones
  de copiar eliminados (Gmail borra el JavaScript). Script reejecutable `fix-email-assets.mjs`.
- **Hidratación ciszubot (crítico)**: `last_seen` se formateaba con `toLocaleString` en SSR
  (UTC) y en el cliente (zona local) ⇒ texto distinto ⇒ React rompía TODA la hidratación de la
  home (ningún botón respondía, incluido el FAB de feedback). Nuevo `LocalDateTime` (render
  local tras montar) aplicado a StatsStrip, ReviewsStrip y ServersGrid.
- **BotID**: `checkBotId()` eliminado de las 68 rutas que NO están en la lista `protect`
  (misconfiguration documentada por Vercel; se mantiene solo en moderation/action, staff/elevate
  y dashboard/*). Corregido un `ReferenceError` latente en el audio de MuzicMania.
- **Entorno de producción de Vercel reparado** (4 proyectos): `SUPABASE_SERVICE_ROLE_KEY`
  ausente/vacía (causaba 500 + Sentry + sin email 2FA en `/api/auth/2fa/*`) y
  `GOOGLE_OAUTH_*` vacías (sin transporte de email); valores restaurados desde el vault.
- **Supabase Auth**: rate limit del mailer integrado (429 `over_email_send_rate_limit`) ⇒ el
  flujo de consola cae al fallback Gmail; pendiente SMTP propio (credencial del usuario).
- **Dashboard ciszubot**: tag `BETA TRIAL FREE` alineado y presente en cada tag Premium;
  JSON EXPORT/IMPORT en TODAS las opciones (incluidas las funciones) con vista previa —
  export muestra lo que se descargará e import muestra solo los cambios (con "sin cambios").
- **Bot**: embed de bloqueo "⛔ Comando no activado" con la función concreta y enlace al panel.

### 10 de Octubre, 2026 — Feature flags + sistema Premium (beta) + hosting del bot

- **Feature flags globales** (`ciszubot.feature_flags`, migración 58): kill switches por
  función (música, búsqueda, minijuegos, economía, ayuda…) con motivo visible al usuario,
  control en tiempo real desde la devcon (sección `FEATURES DEL BOT`; gate doble: devcon
  + subcargo `ciszubot` + cargo admin) y override por deploy (`FEATURES_OFF`).
- **Interceptor del bot**: bloquea funciones desactivadas con embed de motivo; sistema
  Premium con interceptación (beta ⇒ aviso `⭐` + disclaimer `🧪` y gratis; post-beta ⇒
  bloqueo real con CTA), tabla `premium_guilds`, comando `cz!premium` y ayuda con marcas
  `⛔`/`⭐`.
- **Web**: página `/premium` (beneficios + suscripción "por definir" + modal bloqueante
  de beta con gating futuro cableado), promos en home/dashboard/explore y términos
  (`/terms`) con compras, reembolsos y cancelación.
- **Hosting 24/7 investigado**: Sillydev primario (sin renovaciones ni tarjeta);
  Bot-Hosting.net respaldo (4 días + 3 de gracia ⇒ borra si no renuevas); Falix
  descartado (gratis solo EEUU/Canadá/UE/UK/Australia/NZ).
- **Standalone arreglado y verificado**: postbuild de aliases `@ciszunetwork/*`,
  `typescript`/`@types` en dependencies, `DATABASE_URL` y `FEATURES_OFF` en
  `.env.example`, rutas layout-agnósticas (config/public) y smoke test de arranque OK.
- Verificación: `pnpm typecheck` ✅ · lint/build ciszubot-website ✅ · `verify:i18n`
  (0 deuda) ✅ · migración aplicada ✅ · CLI de flags probado ✅.

### 3 de Octubre, 2026 — Páginas de proyectos completas en CiszuNetwork y CiszukoAntony

- **CiszuNetwork /projects**: índice reconstruido como explorador — búsqueda por texto,
  filtros por categoría, orden (recientes/antiguos/A-Z/Z-A), cards únicas con isotipo real y
  fondo del color de cada marca, y modal por proyecto con ficha completa (propietario,
  comunidad, página oficial) y botón directo a su página. Catálogo central en
  `projects/ciszu/website/src/data/projects.ts` (5 proyectos).
- **Navegación**: el ítem "Projects" del navbar de ciszunetwork ahora es un Link a `/projects`
  (antes solo desplegaba el menú). El grupo "Projects" de ciszukoantony también navega a
  `/projects`.
- **Páginas internas enriquecidas (ciszunetwork)**: MuzicMania con biblioteca Genesis Neon
  (4 pistas con portadas, BPM, dificultad y récords reales), cómo se juega y modos;
  CiszuBot con 6 categorías de comandos reales (60+), cómo se usa y directorios; Ciszuko
  Antony con pilares, selfie y plataformas; Ciszu Network con áreas, ecosistema y valores;
  Ciszugamens con héroe, isotipo y cifras.
- **CiszukoAntony /projects**: catálogo ampliado a los 4 mundos (Ciszuko Antony, MusicBoard,
  Francisco García y Ciszu Network) con el mismo explorador (búsqueda, filtros, orden y
  modal) y páginas de detalle únicas: discografía real y playlists en MusicBoard, retrato +
  certificados en Francisco García, redes reales en la marca y ecosistema/comisiones en la
  empresa.
- **Icono oficial de portfolio**: nuevo SVG `portfolio` (maletín) en `shared/icons/svg/outline`
  + registro regenerado (212 iconos); reemplaza la paleta de pintura en nav, footer, hero de
  `/portfolio` y CTAs relacionados.
- **Sliders y animaciones (fase 2)**: componentes reutilizables `ProjectSlider` (carrusel
  horizontal con scroll-snap, flechas con estado real y fundidos laterales) y
  `Reveal`/`Floating`/`GlowOrb` (framer-motion) en ambas webs. Aplicados a todas las páginas
  de proyecto: MuzicMania (pistas de Genesis Neon en slider), CiszuBot (6 categorías de
  comandos en slider), Ciszuko Antony (plataformas reales en slider), Ciszu Network
  (ecosistema en slider) y Ciszugamens (canales en slider); en ciszukoantony: playlists,
  certificados, redes y ecosistema en sliders y reveals escalonados en stats, features y
  cards. Logos/isotipos con flotación suave y fondos con orbes pulsantes. Sin librerías
  nuevas (framer-motion ya estaba en ambas webs).
- **Verificación**: `tsc --noEmit`, ESLint y `next build` OK en ambas webs tras la fase 2
  (SSG de los 4 slugs en ciszukoantony; 5 rutas `/projects/*` estáticas en ciszunetwork).

### 20 de Agosto, 2026 — Tema oscuro/claro en las 4 webs (infraestructura)

- **Infraestructura de tema dark-first completa en ciszu, ciszukoa y muzicmania** (ciszubot
  ya la tenía con `.dark`): tokens CSS en `:root` (`--bg`, `--bg-soft`, `--bg-card`, `--ink`,
  `--ink-muted`, `--ink-faint`, `--border`, `--surface`, `color-scheme`) + clase `.light`
  que los sobreescribe y remapeo de superficies hardcodeadas (`bg-black`, `bg-[#0a0a0f]`,
  `bg-white/5`, `bg-white/10`, `border-white/10`, `text-white`, `text-gray-*`) para que el
  toggle tenga efecto visible sin refactor masivo.
- **Anti-FOUC**: script inline en `<head>` de cada layout lee `ciszu_preferences` de
  localStorage y aplica `.light` antes de hidratar; `suppressHydrationWarning` en `<html>`.
  Cuerpos sin colores hardcodeados (usan `var(--bg)`/`var(--ink)`).
- **Stores**: ciszu/ciszukoa `setTheme` aplica `.light` y persiste `theme` en
  `ciszu_preferences`; muzicmania `setDarkMode` aplica `.light`. Los paneles de preferencias
  de las 4 webs llaman a estos setters.
- **Selectores de idioma unificados en 4 webs**: `PreferencesPanel` de ciszukoa y ciszubot
  (11 flags `LANGS_DISPLAY`), ciszu (11 flags `LANGS` con códigos duplicados ES-LA/ES-ES y
  EN-US/EN-UK), muzicmania (selector completo `LANGS` de `@/config/navigation`). Se eliminó
  el toggle segmentado ES/EN y los verificadores auxiliares redundantes.
- Verificación: `tsc --noEmit` exit 0 en las 4 webs; `next build` exit 0 en ciszukoa y
  muzicmania.
- Pendiente: revisión visual del modo claro (el remapeo es pragmático: zonas con gradientes o
  clases arbitrarias `bg-[#...]` no listadas pueden quedar oscuras); marcar en TODO.md.

### 20 de Agosto, 2026 — Auth CISZU ID pulido en las 4 webs (protocolo LOGIN_REGISTER)

- **Nuevo doc oficial `LOGIN_REGISTER_PROTOCOLS.md` v1.0.0** (fuente de verdad del flujo auth:
  branding, orden de acciones, seguridades Cloudflare/reCAPTCHA, 2FA `C-123 434`, olvido con
  link de un solo uso, logs de intentos, geo-idioma). `AUTH_SYSTEM.md` y `AGENTS.md`
  actualizados con la referencia.
- **Componentes compartidos en `packages/ui/src/auth/`**: `CiszuIdBrand` (isotipo CISZU + X +
  isotipo web, cabecera "CISZU ID" + subtítulo web), `AuthField`, `PasswordStrengthBar`
  (criterios 1 mayúscula/1 minúscula/1 número/1 especial, mínimo Media), `OAuthProviders`
  (heading "CONTINUAR CON:", iconos Google/Microsoft idénticos en las 4 webs),
  `AuthSecondaryActions` (RECUPÉRALA / REGÍSTRATE / ACCEDER / SOPORTE) y `PreferencesModal`
  (Radix, centrado, X) — exportados y consumidos por las 4 webs.
- **Login/Registro reescritos en las 4 webs**: branding `CiszuIdBrand`, OAuth bajo
  "CONTINUAR CON:", footer de acciones, errores a la izquierda, campos con placeholder/requerido/
  opcional/botón de ayuda. Muzicmania conserva reCAPTCHA, olvido con OTP, 2FA simulado y
  selects de país/fecha; ciszubot mantiene Discord funcional prominente.
- **Preferencias locales → modal centrado**: botón "Preferencias locales" dentro del dropdown
  AUTH abre `PreferencesModal`. `PreferencesPanel` nuebo en ciszukoantony (botones de
  tema/idioma yzoom/mute idénticos al hamburguesa/footer); Navbar de ciszubot y muzicmania
  migrados de panel inline a modal.
- Verificación: tsc + lint + build exit 0 en las 4 webs; smoke localhost — 8 endpoints
  login/register (3000–3003) responden 200 con branding/CONTINUAR CON/footer.
- Pendiente: push + deploys Vercel de las 4 webs.

### 19 de Agosto, 2026 — Identidad unificada (AUTH + invitados + preferencias) en las 4 webs

- **AUTH CISZU ID no-centralizado** (nivel N1, `AUTH_SYSTEM.md`): cada web tiene su propio
  schema auth (`ciszunetwork.profiles`, `ciszukoantony.profiles`, `ciszubot.profiles` —
  muzicmania ya lo tenía en `muzicmania`). Migración 20 (`20260819000020_identity_profiles.sql`,
  aplicada): tablas `profiles` + RLS por comando + triggers `handle_new_user` por schema.
- **Login/Registro en las 4 webs**: rutas `/login` y `/register` con diseño CISZU ID
  (email/contraseña por defecto, patrón de muzicmania), campo usuario + `signUp` con
  `options.data`. OAuth Google/Microsoft como **placeholders beta** (error al click).
  Discord sigue siendo **obligatorio y funcional** en ciszubot (OAuth cookie/HMAC existente
  conservada + sesión CISZU ID alternativa en el mismo navbar).
- **Sistema de invitados**: `Invitado` + 6 dígitos (localStorage) en el navbar de las 4 webs
  (icono genérico + nombre, botón AUTH). En muzicmania el ID es **el mismo en header y en
  `/play`** (`play_guest_name` unificado vía `src/lib/guest.ts`). Nunca va a base de datos.
- **Fixes por-website**: en ciszubot el botón AUTH se movió **después** del botón de menú
  hamburguesa (el TODO lo marcaba como error); verificado que los assets del portfolio de
  ciszukoantony cargan correctamente (todos responden 200 contra el CDN local, rutas
  `/`, `/about`, `/team`, `/certificates`, `/projects`, `/support` y resto de páginas).
- **Preferencias locales**: panel en el botón AUTH (logueado o no) con idioma, tema, ayuda,
  zoom +/- y silenciar pestaña. Se guardan en `localStorage` siempre (`ciszu_preferences`
  / `syncPreferencesToProfile`) y, con sesión, se **sincronizan a `profiles`
  (`settings_lang`, `settings_theme`, `settings_controls`)** reutilizando los botones de
  theme/language existentes de cada navbar.
- `@supabase/supabase-js` añadido a `ciszunetwork-website` y `ciszukoantony-website`
  (mismo patrón que muzicmania/ciszubot).
- Verificación: tsc + lint + build OK en las 4 webs.

### 18 de Agosto, 2026 — Tarea OSINT y ciberseguridad completada

- **Stack OSINT integrado y verificado** (TODO cerrado): Sherlock 0.16.0, Maigret 0.6.4,
  SimpleLogin (API, cuenta `fplayersoffcial@proton.me`), SpiderFoot 4.0.0 (clon en
  `clones/spiderfoot`) y Maltego 4.12.1 Community (instalada por Ciszuko, en configuración).
  Wrappers PowerShell en `tools/cibersecurity/osint/`, comandos opencode `/osint`,
  `/sherlock`, `/maigret`, `/simplelogin`, `/spiderfoot`, `/maltego`, funciones en el perfil
  PowerShell (`osint`, `osint-mai`, `osint-sher`, `osint-slo`, `osint-sfx`, `maltego`).
- **`tools/osint/` movida a `tools/cibersecurity/osint/`** por decisión de Ciszuko; todas las
  rutas (wrappers, comandos, docs, perfil, `.gitignore`) actualizadas.
- **Correcciones**: ruta de raíz en wrappers (`$PSScriptRoot/../..` → `..\..\..` tras el
  move) que duplicaba `tools\tools` y rompía SimpleLogin; `maigret[pdf]` instalado
  (extra opcional, actualiza `cryptography` a 50.0.0) y `--pdf`/`--xlsx` añadidos a los
  presets `full` de maigret/sherlock (verificado: csv/json/html/graph/pdf).
- **Herramientas manuales aplicadas** (sin CLI, webs protegidas contra bots): Epieos y
  Thatsthem documentadas en `OSINT_PROTOCOLS.md` §4.7; Maltego como GUI manual.
- **Descartadas** (decisión Ciszuko, 18 ago 2026): SEON, Hunter.io, Sherlockeye, PhoneInfoga
  y todas las API de pago de SpiderFoot, hasta tener capital.
- **Flujo de secretos SECRET_TEMP.env** formalizado en `OSINT_PROTOCOLS.md` §5.1 y
  `AGENTS.md` §6.5; SimpleLogin verificada con Bitwarden + vault cifrado.
### 18 de Agosto, 2026 — ERD Editor integrado + editor visual UI/UX (Puck) implementado

- **ERD Editor (`dineug.vuerd-vscode`) integrado como herramienta oficial de diagramas de BD
  versionables**:
  - `scripts/generate-erd.js` — generador SQL → `*.erd.json` (formato v3.0.0, dedupe por schema,
    soporte de dollar-quotes, tabla sintética `users` para FK a `auth.users`, relaciones desde
    `REFERENCES` inline a diferencia del importador oficial).
  - Diagramas versionados: `services/supabase/schema.erd.json` (schema.sql),
    `services/supabase/migrations/migrations.erd.json` (32 tablas consolidadas) y
    `services/supabase/seeds/seeds.erd.json`. Extension `.erd.json` obligatoria en el generador.
- **Editor visual UI/UX (tarea TODO) implementado — híbrido Puck-first** (ver
  `VISUAL_BUILDERS_SYSTEM.md`):
  - `@puckeditor/core@0.23.0` + skill oficial en `.opencode/skills/puck/` (local, gitignored).
  - `ciszunetwork-website`: `puck.config.tsx` (bloques Hero/SectionTitle/Stats/Cta/Wrapper),
    `src/puck/blocks.tsx`, `PuckEditor.tsx`, rutas `/edit/[[...path]]` y `/pages/[[...path]]`,
    endpoint `POST /api/puck/save` (rate limit 20/min + Zod), `src/lib/puck.ts` (Drizzle).
  - BD: migración `20260818000018_puck_pages.sql` (tabla `ciszu.puck_pages` con RLS, SELECT
    público, write solo service_role vía `ciszu.save_puck_page`) aplicada a producción; schema
    Drizzle `packages/db/src/schemas/ciszu.ts` (`puckPages`).
  - Verificación: lint + tsc + `next build` OK (rutas dinámicas) y smoke test local
    (`/edit/home` 200, `/pages/home` 404, POST /api/puck/save 400 sin payload).
- **Pendiente**: validar guardado real en despliegue (requiere `DATABASE_URL`) y E2E de editor.


- **Cookies banner ×3 webs (ciszu, ciszubot, ciszukoa)** siguiendo el patrón de muzicmania:
  localStorage `cookies_accepted`, store `hasAcceptedCookies`/`setHasAcceptedCookies`,
  `fixed bottom-0 left-0 w-full z-[100]` con `bg-black/90 backdrop-blur-xl border-t` y glow
  del color neon de cada web. ciszu y ciszukoa usan framer-motion y enlazan a `/policies`;
  ciszubot (sin framer-motion) usa la animación CSS `animate-fade-in-up` y es bilingüe
  (props `lang`/`dict`, enlaces `/privacidad` + `/terminos`, sección `cookiesBanner` nueva
  en su `i18n.ts` es/en). Montado dentro de `CloudflareGuard`, tras el `Footer`, en los 3
  layouts. `tsc` OK en las 3 webs.
- **Hero titles interactivos ×3 homes** con el patrón de muzicmania: logotipos como `Link`
  al propio sitio (`href="/"`), `animate-float`/`animate-float-delayed`, glow `drop-shadow`
  intensificado en hover (`group-hover:drop-shadow-[...]`) y `transition-all duration-500`.
  ciszu necesitó añadir los keyframes `float`/`float-delayed` y sus utilidades `.animate-*`
  a su `globals.css`; ciszukoa también (`float-delayed`). ciszubot conserva su isotipo
  circular con `animate-float` y añade glow al logotipo.
- **Navbar ciszu — Soporte independiente**: la página `/support` se sacó del dropdown
  "Información" (`NAV_ITEMS`) y ahora es un ítem de navegación propio + link directo, igual
  que muzicmania. El catálogo de búsqueda (`ALL_PAGES`) ya lo listaba aparte.
- **Navbar ciszubot — botón Invitar antes del search**: reordenados los botones del header
  para el equilibrio visual pedido (3 redondos + 1 largo): Invitar → Search → Cuenta →
  Hamburguesa.
- **Sidebar ciszukoa — bajo el header + toggle**: el panel hamburguesa bajó de `top-0 h-full`
  a `top-[64px] h-[calc(100vh-64px)]` (no cubre el header, paridad ciszu/muzicmania); el
  botón hamburguesa es ahora un toggle real (`setIsMenuOpen(!isMenuOpen)`), se eliminó la X
  incrustada dentro del panel (redundante) porque el toggle ya alterna Menu ↔ X.
- **Iconos oficiales next.js/typescript en muzicmania**: sustituidos los dos SVGs de la
  sección "stack" de `information/page.tsx` (íconos alucinados por IA) por los SVGs oficiales
  descargados, subidos al CDN híbrido (`ciszu-cdn`, ruta
  `projects/ciszugames/muzicmania/content/logos/images/tech/nextjs.svg|typescript.svg`, verificado
  HTTP 200) y resueltos con `resolveAssetPath` + `SmartImage`-compatible. `team/page.tsx`
  también corregido (definía los mismos íconos inline sin usarlos).
- **Verificado**: `tsc --noEmit` + `eslint` en verde en ciszu, ciszubot y ciszukoa.

### 16 de Agosto, 2026 — Consola dev local (TUI/CLI) + docs de testing local

- **`test/website/debug/dev_console.ps1`**: nueva consola interactiva (TUI navegable por
  flechas) y modo CLI para encender/reiniciar/detener las 4 webs en local con **puertos
  fijos** (ciszu 3000, antony 3001, ciszubot 3002, muzicmania 3003), estado de puertos,
  apertura en navegador, logs en vivo (ventana PowerShell separada, `Get-Content -Wait`),
  herramientas extra (limpiar logs, procesos node, ocupación de puertos) y ayuda/créditos.
  Guías `dev_console.{md,txt}` en la misma carpeta.
- **Modo CLI no interactivo**: `-Action start|stop|restart|status|log -Web <key>` para
  automatización (opencode, scripts). Comandos del perfil PowerShell: `devcon`, `devall`,
  `devstop`, `devstatus`, `devlog`, `devweb`, `devantony`, `devbotweb`, `devmuzic`.
  Comandos opencode: `/dev` (CLI) y `/devcon` (TUI). Scripts pnpm raíz: `dev:console`,
  `dev:all`, `dev:stop`, `dev:status`, `dev:log`; los scripts por web fijan puerto
  (`web:dev` 3000, `antony:dev` 3001, `ciszubot:web:dev` 3002, `muzicmania:dev` 3003).
- **Docs nuevas**: `DEV_CONSOLE_SYSTEM.md`, `DEBUGGING_SYSTEM.md`, `LOCAL_TESTING_PROTOCOLS.md`
  (estándar de cabecera, ≥200 líneas) + apartado "Pruebas en local de las webs" en
  `TESTING_SYSTEM.md` (§9). AGENTS.md actualizado (índice docs, mapa de investigación,
  estructura, quick start).
- **Verificado**: sintaxis del parser PS ok; `dev_console.ps1 -Demo` y `-Action status`
  muestran los 4 puertos `[OFF]`; lint/typecheck de las webs siguen en verde.
- TODO pendiente de Ciszuko: marcar en el TODO.md las tareas de frontend ya resueltas.

### 16 de Agosto, 2026 — Frontend pulido en las 4 webs (paridad con muzicmania) + FAB hints apilables y contador fluido

- **FAB hints apilables (`FabDismissHint`)**: cada aviso ahora se registra en el `FabStack`
  con un `order` único creciente desde `FAB_HINT_ORDER_BASE` (100), de modo que varios
  avisos abiertos a la vez se apilan entre sí sin superponerse y SIEMPRE quedan por encima
  de los botones flotantes. Resuelve el TODO "las advertencias se sobreponen".
- **Contador fluido**: la cuenta atrás pasó de `setInterval` (1 s, se trababa en 1–3) a
  `requestAnimationFrame` con timestamps reales; conserva el tiempo restante al pausar
  (hover) y auto-cierra al llegar a 0. Resuelve el TODO "el contador se congela".
- **Menú de idiomas completo ×3 webs (ciszu, ciszubot, ciszukoa)**: `LANGS` ahora replica
  los 11 idiomas de muzicmania (ES-LA, ES-ES, EN-US, EN-UK, PT, FR, IT, DE, RU, JA, KO) con
  sus banderas SVG. Solo los idiomas implementados cambian el idioma (es/en, EN/ES); el
  resto dispara un toast "Esta función no está desarrollada para la beta aún" (estilo
  muzicmania). Se añadió `sidebarView: 'main' | 'lang'` al store de ciszu y ciszukoa.
- **Sidebar sin overlay oscuro ×3 webs**: se eliminó el fundido `bg-black/60` del menú
  hamburguesa en ciszu, ciszubot y ciszukoa (paridad con muzicmania, solo panel lateral).
- **Footer con pill LANG ×3 webs**: el pill de idioma del footer ahora muestra **LANG** y
  abre el sidebar del navbar en la vista de idiomas (`setIsMenuOpen(true)` +
  `setSidebarView('lang')`), igual que muzicmania.
- **Ciszubot**: panel del sidebar ahora `top-[64px]` (debajo del header, sin sobreponerlo);
  hamburguesa tipo toggle (Menu ↔ X) eliminando la X incrustada del panel; iconos migrados
  a lucide-react idénticos a ciszu (usuario con línea, menú más grueso, lupa); botón invitar
  del footer con el degradado neon del header; copyright con el formato unificado de las
  demás webs (© 2024-{año}, mayúsculas, enlaces) y colocado SIEMPRE al final del footer.
- **Ciszukoa**: el isotipo YouTube del footer ya no se enmarca con borde azul en hover
  (paridad con el header: solo glow).
- **Verificado**: `lint` ×4 webs + `typecheck` global en verde.

### 16 de Agosto, 2026 — Navbar ciszubot con paridad total de diseño (búsqueda full-width + sidebar MENÚ/IDIOMAS)

- **Buscador full-width bajo el nav**: el panel flotante de búsqueda se reemplazó por un
  panel a ancho completo que se despliega bajo la navbar (mismo sistema que ciszu y
  muzicmania): input con icono, resultados en grilla por categorías, estado vacío con
  aviso + botón "Reiniciar búsqueda" y cierre con Escape.
- **Hamburguesa siempre visible + sidebar slide-right**: el menú móvil en el nav se
  sustituyó por un panel lateral fijo con vistas `MENÚ`/`IDIOMAS` (estilo muzicmania):
  navegación con iconos, sección de cuenta (Panel / Login con Discord) e invitación con
  el degradado neon; overlay oscuro **sin blur**.
- **Selector de idioma completo**: lista `LANGS` (es/en) con banderas SVG e indicador de
  selección, accesible desde la vista `IDIOMAS` de la sidebar; el botón pill del header
  se conserva en desktop.
- **Verificado**: `tsc --noEmit` + `next lint` en verde en las 4 webs.

### 15 de Agosto, 2026 — Self-hosted runner operativo (CISZU-PC) + CI híbrido

- **Runner instalado como servicio de Windows**: `scripts/runner-install.ps1` automatiza
  descarga, checksum (SHA256), configuración con token del vault y registro de servicio con
  `config.cmd --runasservice`. Runner **online** en GitHub (licencia/cromatics) y servicio
  `actions.runner.Ciszu-Network-CiszuNetwork.CISZU-PC` arrancado (auto retardado + reinicio
  en fallo).
- **Lección clave**: `RunnerService.exe init` falla si el binPath del servicio contiene
  espacios (error -532462766). Los runners viven en `E:\actions-runners\<runner>` (sin
  espacios), no en `.opencode\runner`. El token de registro es de un solo uso y expira: se
  regenera con `gh api repos/Ciszu-Network/CiszuNetwork/actions/runners/registration-token --method POST`.
- **CI híbrido activado**: los jobs portables de `ci.yml` y los 4 deploys corren en
  `runs-on: self-hosted` local (sin consumir minutos de la organización); semgrep, gitleaks,
  security-e2e, CodeQL, DAST y uptime-watch quedan en runners hospedados de GitHub.

### 15 de Agosto, 2026 — Pulido de frontend: footers, favicons y FAB dismiss (TODO global)

- **FAB dismiss unificado (`FabDismissHint`)**: nuevo componente compartido en `@ciszu/ui`
  (aviso al cerrar un FAB con contador de 3 s, texto de reactivación desde la página y
  botón reactivar con `restoreFabButtons`). Migrados a él `InstallPdwaButton` (PDWA) y los
  `FeedbackFab` de las 4 webs (ciszu, ciszukoa, muzicmania, ciszubot). Resuelve el TODO
  "advertencias al cerrar con X" (antes solo uno de los 2 mostraba aviso y se superponía).
- **Footers ×4**: copyrights centrados con espacio inferior, créditos "hecho con amor por
  Ciszuko Antony · respaldado por Ciszu Network" con enlaces en color, rango 2024–2026 y
  icono de copyright; enlaces nav del footer en tonos adaptados al tema (ciszubot) y
  perfil de YouTube circular en el header del footer de ciszukoa.
- **Favicon error corregido (ciszu y ciszukoa)**: el `<link rel="icon">` ya no usa el
  `/favicon.ico` cacheado con el logo antiguo.
  - ciszunetwork → isotipo con fondo transparente (`ciszu_logo_isotipo_outline_zwhite_ccolor.svg`).
  - ciszukoa → perfil circular de YouTube (`youtube_canal.png`), mismo asset que el turnstile
    (el `CloudflareGuard` ahora recibe `PROFILE_PIC` en lugar del isotipo).
  - Verificado en el HTML `.next`: los icon link apuntan al CDN en ambas webs.
- **Navbar ciszu**: hamburguesa movida antes del botón Account; toggles de tema/idioma
  fuera del header (solo en la sidebar/menú); `NAV_ITEMS` con Descargas y Feedback fuera
  de la sección "Información".
- **Navbar ciszubot**: toggles de tema/idioma al header estilo muzicmania + hamburguesa en
  móvil (con las mismas opciones dentro); botón "Invitar" con texto; nav con
  `transform-gpu will-change-transform [backface-visibility:hidden]` (fix del blur bug en
  modo claro); tema oscuro por defecto (script en `layout.tsx`, cookie `ciszubot_theme`).
- **Tema claro ciszubot**: navbar y footer migrados a tokens del tema (`bg-bg`, `bg-card`,
  `bg-surface`, `text-ink`, `text-muted`, `text-faint`, `border-border`, `bg-muted/15`);
  `text-white` solo sobre gradientes vivos (neon y `#5865F2`); footers con fondo claro
  consistente (no negro). Footer con 6 redes (Discord, GitHub, YouTube, Facebook,
  Instagram, X) + toggles theme/idioma.
- **Assets**: `FACEBOOK`, `INSTAGRAM`, `X_SOCIAL` añadidas a `src/lib/i18n.ts` de ciszubot
  (URLs canónicas de `site.ts` de ciszu).
- **Verificado**: tsc ×4, lint ×4 (ciszu, ciszukoa, muzicmania, ciszubot), builds ×4 OK.

### 15 de Agosto, 2026 — Directus endurecido + errores de compilación local documentados

- **Credenciales Directus actualizadas**: el admin se cambió a `ciszunetwork@gmail.com` /
  `admin0012` con 2FA activado y proyecto renombrado a `ciszunetwork`. Token de admin
  regenerado. Todo guardado en el vault (`DIRECTUS_*` en `services/supabase/.env` →
  `.env.age` re-cifrado, bundle cifrado renew). Los seats `ADMIN_EMAIL/ADMIN_PASSWORD` del
  compose arrancan con defaults locales; las credenciales reales viven solo en el vault.
- **Errores de compilación local documentados (sin arreglar a propósito)**: al compilar
  las webs localmente hay fallos visuales/de runtime que se dejan registrados para
  referencia posterior (ver §4.2 «Problemática local conocida»). No se tocan de momento.

### 4.1 Problemática local conocida (compilación / dev local)

> Estado: **registrado, NO corregido** (decisión tomada el 15 ago 2026). Si una tarea futura
> toca estos componentes, revisar aquí antes. No es bloqueante para producción (los deploys
> funcionan), solo afecta al entorno local.

| Síntoma | Dónde | Estado | Notas |
| --- | --- | --- | --- |
| **Logos que no se resuelven** (imagen rota / 404) en varias vistas | Webs (frontend, componente de imágenes/logos) | Sin arreglar | Probable relación con resolver CDN/`@ciszunetwork/cdn` y assets locales; revisar `CDN_SYSTEM` y `SmartImage` cuando se ataque |
| **Interacciones que no responden** (botones/click sin efecto visible) | Varias páginas | Sin arreglar | Posible evento no enlazado o hydration; revisar por página al abordarse |
| **Body que no carga** en páginas enteras (solo cabecera/fondo, contenido vacío) | Páginas completas | Sin arreglar | Coincide con el patrón de rutas que dependen de assets/interacciones rotas; revisar por ruta |

> Nota de operación: no bloquear tareas productivas por esto; valoración económica de
> arreglo queda para cuando el CEO lo priorice en `TODO.md`.

### 15 de Agosto, 2026 — Docker/WSL reparado + Directus GUI local + Turnstile dev fix

- **Docker Desktop/WSL2 reparado** (corrupción del engine y del disco de datos):
  - `main/ext4.vhdx` (system del engine) no montaba con `E_ACCESSDENIED` de HCS —
    regenerado (respaldado a `.bak`).
  - `docker_data.vhdx` (21 GB, contenedores) dañado y con ACLs corruptas; ACLs
    reseteadas con `icacls /reset` (elevado) y disco regenerado (backup en
    `docker_data.vhdx.old`). Los contenedores/imágenes del bot son reconstruibles
    (Dockerfile + Supabase). Docker 29.6.2 operativo verificado con `hello-world`.
  - Nota: `wsl --unregister docker-desktop` + relanzar regen el raíz limpio.
- **Directus GUI local instalado**: `tools/directus/docker-compose.yml` con la imagen
  `directus/directus` + SQLite (volumen `./data`). Operativo en
  `http://localhost:8055` (admin@example.com / admin, primeras credenciales locales).
  `tools/directus/data/` gitignored. Directus pasa de "solo con editores" a probado
  localmente (TOOLS_EVALUATION_PLAN §4.4).
- **Turnstile ya no bloquea en dev local**: `CloudflareGuard` (`packages/ui`) solo se
  activa en producción; en `NODE_ENV=development` renderiza children directo (antes el
  overlay de verificación se quedaba para siempre en `localhost`). Override para probarlo
  puntualmente: `NEXT_PUBLIC_TURNSTILE_FORCE=1`. Tests 11/11 verdes.

### 15 de Agosto, 2026 — Better Stack logging conectado + worker Miniflare corregido

- **Cuenta Better Stack (Telemetry/Uptime) creada** y credenciales guardadas en el vault
  (`services/supabase/.env` → `.env.age`, re-cifrado age 15 ago): `BETTERSTACK_API_TOKEN`,
  `BETTERSTACK_TELEMETRY_TOKEN`, `BETTERSTACK_UPTIME_TOKEN` y `BETTERSTACK_BACKUP_1..10`
  (cupos de respaldo).
- **Logging a Better Stack implementado**: `@logtail/pino` instalado en
  `@ciszunetwork/utils` y `logger.ts` ahora añade el transporte a Telemetry en producción
  cuando existe `BETTERSTACK_TELEMETRY_TOKEN` (en dev se mantiene pino-pretty sin envío,
  para no gastar el cupo free). `TOOLS_EVALUATION_PLAN` actualizado: Better Stack pasa de
  "⚠️ Condicional" a "✅ Usar (logs)".
- **Worker Miniflare corregido**: `workers/src/index.ts` respondía 404 en `/` y
  `/favicon.ico` (solo `/health`); ahora `/` y `/favicon.ico` devuelven 200 JSON informativo.
  Verificado con `pnpm mf:dev` (200 en ambas rutas) y `mf:test` (dry-run OK).
- **`workers/.wrangler/` añadido a `.gitignore`** (estado local de Miniflare).
- **Docs**: `MONITORING_SYSTEM`, `VAULT_SYSTEM` y `TODO.md` actualizados.

### 14 de Agosto, 2026 — Evaluación de herramientas + Husky/Lint-staged + Nuqs

- **`TOOLS_EVALUATION_PLAN.md` creado** (12 candidatos, 11 secciones): veredictos sobre
  logging (Better Stack gana), bundlers (Turbopack default), validación (**zod gana** sobre
  ArkType/TypeBox), hosting (Coolify ⏸️ hasta `VPS_PLAN`), workflows (ninguno hoy), versionado
  (**Changesets** cuando toque), UI (**Radix bajo demanda**). Tabla final §10 y referencias §11.
- **Husky + Lint-Staged versionados**: pre-commit migrado de local a `.husky/pre-commit`
  (lint-staged + secretlint + gitleaks, con `core.hooksPath`), `.lintstagedrc.mjs` con ESLint
  sobre `ts/tsx` de 3 webs y `@ciszu/ui`.
- **Nuqs adoptado en MuzicMania**: `nuqs` instalado, `NuqsAdapter` en el root layout, y
  `play/page.tsx` + `library/page.tsx` migrados de `useSearchParams().get('track')` a
  `useQueryState('track')`. Build verificado OK.
- **Fix de build en `@ciszu/ui`**: `ZoomWarning.tsx` y `ScrollSpy.tsx` sin directiva
  `'use client'` usando hooks — añadida (rompía `next build` de muzicmania).
- **TODO.md**: tarea de investigación marcada como completada con resumen del veredicto.

### 14 de Agosto, 2026 — Storybook completo + componentes portados a @ciszu/ui

- **Guion de Storybook completado**: addon-docs (`Introduction.mdx`), coverage de vitest
  (`@vitest/coverage-v8`, `coverage-storybook/`), viewports globales (mobile/tablet/laptop/
  desktop) en `preview.ts`, agrupación de stories (`Atoms/` y `Molecules/`).
- **7 componentes reales portados de los proyectos a `@ciszu/ui`**: `Button`, `RichText`,
  `VinylDisc`, `ScrollSpy`, `FlagIcon`, `SocialIcon` (+ `SOCIAL_COLORS`) y `ZoomWarning` — sin
  dependencias nuevas (iconos de `ZoomWarning` inline, sin `lucide-react`). Ya exportados en
  `packages/ui/src/index.ts`.
- **34 stories en 9 componentes** (antes 5 en 2): todas pasan con `pnpm --filter @ciszu/ui
  test:storybook` (34/34, 9 archivos).
- **Secret `CHROMATIC_PROJECT_TOKEN` configurado en el repo** (Ciszu-Network/CiszuNetwork)
  desde el vault (`services/supabase/.env`); el workflow `chromatic.yml` ya está listo.
- **Push realizado**: commit `c1e9f8d` a `main`.

### 1 de Agosto, 2026 — Cierre de Sesión de Seguridad y Estándares de Ingeniería

- **Builds 4/4 corregidos**: el error `ReactNode` (doble identidad de tipos) era causado por
  `@types/react` añadido al ROOT — revertido; los types de react viven solo en `packages/ui`
  y cada app.
- **DOMPurify aplicado**: `packages/ui/src/Icon.tsx` sanitiza HTML dinámico; `SocialIcon.tsx`
  reescrito sin `dangerouslySetInnerHTML` (semgrep 0 findings).
- **Errores de consola eliminados**: 7 sitios con `.single()` → `.maybeSingle()` en muzicmania
  (406 PGRST116).
- **Migración 11 aplicada** (REVOKE EXECUTE trigger functions) vía Management API con PAT nuevo.
- **PAT viejo revocado** (cierra alerta de secret scanning).
- **Schemas expuestos**: `muzicmania, ciszubot, ciszunetwork` en Dashboard.
- **Herramientas completas**: semgrep 0 findings reales, ZAP 2.17.0 instalado + DAST probado
  (0 High / 4 Medium), secretlint + gitleaks hooks activos.
- **Configs de seguridad**: `.gitleaks.toml`, `.semgrepignore`, `trivy.yaml`.
- **Documentación**: `DEVSECOPS_SYSTEM.md` y `CODE_PRINCIPLES_PROTOCOLS.md`; SECURITY.md a v3.0.0.

### 29 de Julio, 2026 — CDN Unificado y Seguridad de Base de Datos

- **@ciszunetwork/cdn**: completado con `resolveIcon()` y `AssetResolver` (resolución híbrida CDN/local).
- **Integración en 4 websites**: todas importan `@ciszunetwork/cdn` y usan `resolveIcon()`.
- **upload-cdn.js reescrito**: subida inteligente con diff-check (compara tamaño local vs objeto).
- **backup-db.js reescrito**: Management API de Supabase + pg_dump. Script `pnpm db:backup`.
- **Seguridad DB**: 27 advertencias Security Advisor corregidas (SECURITY INVOKER, permisos
  anon revocados, initplan wrapping, policies mergeadas).
- **Protección XSS**: `escapeHtml()` en formularios de búsqueda y autenticación.
- **Protección SQLi**: validación regex en scripts que construyen SQL dinámico.
- **Migraciones 08-10**: fixes de seguridad y performance advisors.
- **Bucket unificado**: `ciszu-assets`→`ciszu-cdn` en scripts y referencias.

### 28 de Julio, 2026 — Documentación Masiva del Monorepo

- **Reestructuración completa de documentación**: todos los proyectos con docs reales en todos
  los formatos (txt, md, docx, pdf).
- **Pipeline de formatos**: `txt → md → docx → pdf` con scripts automatizados.
- **documentation reescritos**: todos los directorios `documentation/` siguiendo el modelo de
  MuzicMania.
- **public/docs/ creado**: cada website con su carpeta de documentación descargable.
- **Proyectos documentados**: CiszuNetwork, Ciszuko Antony, MuzicMania, CiszuBot, CiszuGamens.
- **Scripts creados**: `txt2md.js`, `md2office.js`, `txt2pdf.py`, `docx2pdf.ps1`, `sync-public-docs.js`.
- **Correcciones**: eliminados archivos temporales; reemplazados junctions rotos; contenido de
  MuzicMania sustituido en ciszugamens/docs.

### 13 de Agosto, 2026 — Reestructuración de Documentation (nomenclatura)

- Fusiones: `CDN_MIGRATIONS`+`CLOUDFLARE_SYSTEM`→`CDN_SYSTEM`, `PROJECTS`+`PROJECT_HISTORY`+
  `PROJECT_STATE`→`PROJECTS_SYSTEM`, `ANALYTICS_POSTHOG`→`ANALYTICS_SYSTEM` (sistema global,
  PostHog = herramienta).
- Renombrados a convención: `ART_PROTOCOLS`, `CODE_PRINCIPLES_PROTOCOLS`, `CONTACTS_PROTOCOLS`,
  `DEVSECOPS_SYSTEM`, `TAX_PLAN`, `MATERIAL_ICONS_PROTOCOLS`, `ONLINE_SERVICES_SYSTEM`,
  `TRADEMARK_PLAN`, `STATISTICS_SYSTEM`, `STATUS_SYSTEM`.
- Eliminado: `GLOBAL_SYSTEM.md` (redundante con AGENTS.md + WORKFLOW_SYSTEM).
- Creados: `COLOR_SYSTEM`, `IT_GLOSSARY_PROTOCOLS`, `FRAMEWORKS_SYSTEM`, `INSTALLERS_SYSTEM`,
  `STYLES_SYSTEM`, `BACKEND_SYSTEM`.

---

## 5. Cómo actualizar este documento

1. **Estado (§2)**: al cambiar un sistema, actualizar su fila en la tabla 2.1.
2. **Historial (§4)**: al cerrar sesión, añadir un bloque con fecha y cambios al INICIO.
3. **Pendientes (§3)**: mover a historial cuando se resuelva, añadir nuevos bloqueos.
4. Marcar "Última actualización" y actualizar `STATUS_SYSTEM.md` y `STATISTICS_SYSTEM.md`.

_Última revisión: 27 nov 2026._ Relacionado: `STATUS_SYSTEM.md`, `STATISTICS_SYSTEM.md`,
`ARCHITECTURE.md`, `GLOBAL_SYSTEM.md`, `AGENTS.md`.

## Historial — Sesión 21-22 oct 2026

- **Seguridad**: next 15.5.28, @sentry/nextjs 10.75.2, storybook 10.6.3, vitest 5.0.5/4.1.12, vite 8.3.5, fastify 5.12.6; `pnpm audit --prod` sin vulnerabilidades.
- **@ciszu/ui**: nuevo componente `SiteSearch` (buscador global con filtros, orden, páginas y usuarios) adoptado por las 4 webs.
- **Muzicmania**: tema claro completo (capa `.light`), nota musical en header/footer, tema funcional sin recarga, hub sin títulos con llaves, panel de config responsive, táctil móvil y canvas sin distorsión.
- **Ciszubot**: v3.20.4, disclaimer offline corregido, manager de comandos propios y confesiones separadas en el dashboard.
- **Changelogs**: 4 entradas publicadas en `ciszunetwork.global_changelogs`.
- **Mantenimiento**: ~8.2 GB liberados (temp + caches `.next`).

_Última revisión: 10 nov 2026._

## Historial — Sesión 23 oct 2026

- **Arranque/BitLocker**: tareas programadas reapuntadas a stubs en C: con guard de BitLocker y salida silenciosa; Git Updater desactivado.
- **Docs**: auditoría de 190 documentos, corrección de referencias rotas y refresco de fechas.

_Última revisión: 10 nov 2026._

## Historial — Sesión 26 oct 2026

- **Buscador global**: `SiteSearch` separa modos Páginas/Usuarios (mínimo uno, Páginas por defecto), Enter refresca, `@` fuerza usuarios y las cards muestran avatar, `@username` y “Ver perfil”.
- **Perfiles públicos**: rutas `/profile/[identifier]` en ciszu, ciszukoantony y ciszubot por `@username` o UUID; vista compartida `PublicProfileView` en `@ciszu/ui`; reviews enlazan a `/profile/@username` en las 4 webs.
- **Ciszubot**: iconos del subnav del dashboard con color por función y tamaño 16 px; `embeds` conserva el morado.
- **Validación**: `pnpm typecheck` y builds de las 4 webs verdes; `SiteSearch` 5/5 tests.
- **Ciszubot (cont.)**: Nitro dashboard/slash, ayuda por categoría, subcomandos slash anidados, moneda por servidor, NSFW con usuario/alias, trivia con 24 categorías y canal fijo, confesiones con modos/roles/registro, matrimonio con DM y preferencia por usuario, social feeds ampliados y exclusión de roles al votar encuestas.
- **Migraciones**: categorías de trivia, registro privado de confesiones, RSS de noticias y estilos de encuestas aplicados con RLS deny-all.
- **Extras**: RSS personalizada por servidor, estilos de encuesta `classic/neon/pulse/compact` y cobertura i18n de las 4 webs en 0 literales pendientes.

_Última revisión: 10 nov 2026._

## Historial — Sesión 8 dic 2026

- **Autenticación por capas**: contraseña (username/email/teléfono) + MFA opcional con email OTP, SMS, TOTP y passkey/llave USB; 20 códigos de recuperación de un solo uso; ticket entre capas de un solo uso (10 min).
- **UI de cuenta**: sección MFA en `AccountSettingsPanel` (alta/baja de factores, QR TOTP, passkeys, SMS, descarga de códigos). Gate de login compartido en las 4 webs.
- **Launcher**: login directo con capa 2 (TOTP/email/SMS/recovery) y guard de staff `ELEV-`; versión 2.6.7 con actualizador/reinstalador corregido (instala encima sin desinstalar, oculta la ventana durante la instalación y la reabre al terminar).
- **Seguridad del repo**: documentación de auth/cripto/RLS/vault/telemetría movida a `security/` (gitignored); backup en Mega (`ciszu-backup:CiszuSecurity/2026-12-08`).
- **CodeQL #80**: las claves de staff pasan de SHA-256 a scrypt con salt.
- **Validación**: typecheck de las 4 webs + `@ciszu/ui` + `@ciszunetwork/utils`, build de MuzicMania, lint de las 4 webs, 13 tests nuevos y E2E real de login → TOTP → sesión.

_Última revisión: 8 dic 2026._

## Historial — Sesión 10 dic 2026

- **Papelera de MEGA**: recuperación solo-lectura de 2.189 archivos (5,2 GB); 663 de diseño/media/PFL y 1.526 de código, todos verificados por MAC. La papelera no se modificó.
- **Orden**: 210 archivos devueltos junto a sus pares del repo, 91 variantes únicas (`_v2`/`_v3`) y 362 duplicados exactos eliminados; PFL y MOV en `ciszukoantony/content`, diseño en la carpeta de su proyecto.
- **Código**: 610 duplicados exactos eliminados; 915 archivos únicos o versiones antiguas en `archives/backups/recovery-code-20261210` (6 versiones previas de archivos actuales). Nada único se perdió.
- **Nombres**: sin sufijos `__handle`; 5 vídeos y 2 iconos renombrados con nombres descriptivos.
- **Limpieza**: `services/mega/recovery` vacío. Dos archivos no bajaron por HTTP 509 (`params.py` y un PFL), descartados por indicación.
- **Exclusión**: `services/mega/recovery/` ignorada en Git y en el backup de MEGA (carpeta completa).
- **Operación**: tarea `Ciszu Mega Recovery` eliminada (era la ventana que aparecía cada 10 min); tareas restantes ocultas.
- **Respaldo**: commit, push a `main` y copia aditiva a MEGA completada (4.069 GiB / 8.450 archivos; 14,97 GiB usados, 10,04 GiB libres). El aviso de sintaxis del script fue por edición en caliente y no afectó la copia.

## Historial — Sesión 13 dic 2026

- **Estados de presencia**: `public.user_presence` guarda estado y dispositivo por `(user_id, website, client)` (`web`/`launcher`); APIs `/api/presence` (lectura individual/lote) y `/api/account/presence` (GET/PUT autenticados) en las 4 webs, con lógica en `@ciszunetwork/utils/presence` y `presence-server`. Migración `20261213000002_user_presence.sql` aplicada con RLS propia.
- **UI**: `PresenceBadge` (activo verde, no molestar rojo, desconectado gris; globo web o `M` launcher; icono de dispositivo) en navbars, perfiles, stats y card del juego; `PresenceControl` en ajustes de cuenta (sección Apariencia y estado). La cuenta privada fuerza `offline`.
- **Efectos**: no molestar silencia notificaciones de soporte y mensajes directos (`isUserDnd`); desconectado bloquea solicitudes de amistad (`isUserOffline`).
- **Launcher 2.6.31**: release `launcher-v2.6.31-beta` (SHA256 `9CAB3F3C…FDA8`) publicada e instalada. El juego abre con `?launcher=1` y la web desactiva los anuncios; el enlace de descargas del launcher abre `/download` con la marca de entrada.
- **Launcher 2.6.32/2.6.33**: releases `launcher-v2.6.32-beta` (SHA256 `D68FA08C…1375`) y `launcher-v2.6.33-beta` (SHA256 `F5EA5A38…729B`) publicada e instalada. El cierre durante el juego ya no congela MuzicMania: `CloseRequested` previene la ventana antes de tocar el webview, oculta el juego y muestra el diálogo; el cierre real corre fuera del hilo de la UI y sin el mutex; si el juego aún se estaba creando, se cancela sin dejar un webview huérfano. Alt+F4 muestra siempre la advertencia, Alt+F2 vuelve al HUB y se añaden Alt+F1–F9 + Ctrl+Shift+H/Q/N/M/X. Probado con WM_CLOSE real.
- **Navegación híbrida (MuzicMania)**: `/play` alterna Modo Juego (focus, sin chrome global) y Modo Web sin recargar ni perder estado; visor iframe para páginas internas, menú ESC del launcher, botón Web en el hub, barra de URL/atrás/refrescar/copiar/abrir en la titlebar y reglas de enlaces internos/externos. Release `launcher-v2.6.34-beta` (SHA256 `7CFB8D06…F5CE`) y `launcher-v2.6.35-beta` (SHA256 `EC6C57C3…1FD9`) con visor embebido para configuración de cuenta sin entrar al juego; `launcher-v2.6.37-beta` (SHA256 `948B2F18…4BEE`) corrige la prioridad de la titlebar sobre el juego y añade el navbar de páginas del hub en iframe; `launcher-v2.6.38-beta` (SHA256 `5C9F6C40…9A5A`) sincroniza skin, marco y avatar desde las páginas embebidas del hub.
- **Perfil personalizable (MuzicMania)**: marcos de avatar, label skin animado/estático, bio con default, username copiable sin alterar mayúsculas, país completo con bandera, idiomas en fila propia, iconos de rango, OWNER morado, STAFF verde, VIP premium, redes sociales y vista previa como otro usuario. Modal de personalización por secciones y botón adicional junto a Configurar cuenta.
- **Social del perfil**: amistad (solicitud/aceptar/cancelar), seguir/dejar de seguir y chat directo; tabla `muzicmania.follows` con RLS, API `/api/follow` y privacidad de MD (`everyone`/`friends`/`nobody`).
- **Descargas**: sección de beneficios del launcher (sin anuncios, juego dentro del launcher, sesión automática, offline, actualizaciones firmadas, rendimiento) y aviso cuando se entra desde la app.
- **MuzicMania**: filtros multiselección por estado en los resultados de búsqueda de stats, corrección del z-index del toolbar de filtros para que los desplegables queden sobre las cards y badge de presencia en el perfil propio (variante `M` al entrar desde el launcher).
- **README**: nueva zona de descargas e instalables con versiones por sistema operativo (launcher 2.6.31 beta para Windows 10/11 x64, juego web 2.1.1, CiszuPy 0.1.1, bot 3.4.0), matriz de soporte, enlaces directos a GitHub Releases/PyPI, tamaño y SHA256; se eliminó la sección duplicada de CiszuPy.
- **Validación**: typecheck y build de las 4 webs en verde; APIs de presencia probadas contra Supabase real (PUT, lectura individual, lote y cuenta); badge web (`Activo · PC`) y launcher (`Activo · PC · Launcher`) verificados en producción con Edge headless; CI y deploy de MuzicMania en verde; launcher `cargo check` y sintaxis JS correctos.

## Historial — Sesión 12 dic 2026

- **Soporte**: chat privado por ticket con `muzicmania.ticket_messages` (usuario/staff, notas internas y no leídos), panel staff en `/support` y APIs propias (`/api/support/tickets`). Los tickets ya no se escriben directo desde el navegador.
- **Denuncias**: `muzicmania.reports` y `report_appeals`; rate limit 10/24 h, notificación a denunciante y denunciado, strike temporal automático al acumular 3 denunciantes distintos en 24 h, apelaciones y gestión desde web, STAFFCON y DEVCON (`scripts/supportcon.js`).
- **Inventario**: `user_inventory` unificado en perfil, juego y Twangies (`/api/inventory/[userId]`, `InventorySection`); equipar arrow skins persiste `equipped_slot`, localStorage y evento entre pestañas.
- **Modo claro**: LIGHT-AUDIT regenerado y corregido para footer/nav, dificultades, medios de pago, keycaps y grises; verificación con contraste real en 9 rutas.
- **Debug del juego**: cheats de vida infinita, skins infinitas, score +100k/0, cambio de nivel y skip; `setDebugScore` en los tres motores.
- **Validación**: `tsc` y ESLint de MuzicMania y `@ciszu/ui` en verde; `next build` correcto; APIs de tickets, personal staff, denuncias, strike automático e inventario probadas contra Supabase real y limpiadas.
- **Launcher 2.6.17**: callback OAuth local resistente a favicon/robots y callbacks inválidos; release `launcher-v2.6.17-beta` con SHA256 `980E2A09…C766`, manifiesto beta y equipo actualizado.
- **Banderas**: 250 PNG locales en `projects/ciszugames/muzicmania/website/public/flags/` y selector con búsqueda; `ciszukoantony/about` desbloqueado.
- **Kill switch**: pantalla 503 compartida con isotipo/martillo, tonos por web, motivo, cuenta atrás, footer de soporte y botón de actualizar; historial en `public.site_control_history`; desbloqueo por índice de lista.
- **Step-up/staff**: reintento si el usuario no existe, negativa del owner capturada sin cerrar DEVCON y nombres capitalizados (RAFAEL → Rafael Menolascina).
- **Launcher 2.6.18**: loader local del juego, fallback al navegador a los 30 s, reconectar/actualizar estado ya no abre una ventana blanca y los botones de conexión se ocultan online; callback OAuth con cuenta atrás y cierre real.
- **Premium y feedback**: el plan activo ya no se puede comprar y se muestra “Ya tienes suscripción”; los formularios de feedback de las 4 webs incluyen dispositivo y país.
- **Launcher 2.6.19**: perfil WebView2 aislado para el juego y fallback al navegador en 15 s; chat de soporte con avatares, perfiles, verdes por staff, maximizar, descarga, asignación e historial; denuncias y apelaciones separadas; contador animado de Beatz.
- **Launcher 2.6.21**: “Jugar online” abre el navegador del sistema con log completo, fallbacks de Windows y prueba `--test-play`; verificado con UI Automation (Edge abierto). CodeQL en 0 alertas: ticket OAuth fuera de sessionStorage y redirect por POST al loopback. Banderas PNG en las 4 webs y chats global/amigos con perspectiva, avatar, perfil y STAFF.
- **Launcher 2.6.25**: “Jugar online” se abre dentro del launcher (misma ventana WebView2 del hub, sin segunda ventana ni navegador externo), con barra nativa y enlace `← Launcher` que vuelve al hub; probado con UI Automation. CodeQL en 0 alertas.
- **Launcher 2.6.30**: webview hijo dentro de la ventana del launcher (titlebar propio siempre visible), puente de sesión web `/api/launcher/web-session`, pantalla de carga y botón HUB que cierra el juego y vuelve al hub; probado con UI Automation.
- **Soporte con hilos (paridad)**: CiszuNetwork, CiszuBot y CiszukoAntony estrenan `ticket_messages`, APIs `/api/support/tickets` y el componente compartido `SupportInbox` (lista, hilo, avatares, perfil, staff verde, no leídos, maximizar, descargar, asignar, historial, notas internas). Migración `20261213000001_support_chat_public.sql` aplicada; backfill del mensaje inicial y RLS de lectura propia.
- **Email Smailor**: fallback entrante a `ciszunetwork@smailor.com` probado (HTTP 200) cuando Resend/Gmail fallan; fallback saliente preparado pero desactivado hasta verificar un dominio propio (las direcciones `@smailor.com` no pueden enviar por API). Evaluación y límites en `EMAILS_SYSTEM.md` §9.

## Historial — Sesión 11 dic 2026

- **Updater**: el botón degradado queda en la versión más nueva; las opciones son botones visibles y Cerrar usa rojo. El espejo CDN se arma con `path` (`windows/x64/...`) y ya no con `os` (`windows10/...`).
- **Descarga**: los instaladores 2.6.11 se subieron a GitHub Releases con el nombre largo esperado (404 → 200); el 2.6.9 puede actualizar. Se publicó la 2.6.16 beta para Windows 10/11 (12.101.133 bytes, SHA256 `3A81A664…8B19`), con release `launcher-v2.6.16-beta` y espejo CDN.
- **Instalador**: el cierre de procesos es selectivo: solo mata `muzicmania.exe` sin `--installer`/`--uninstaller`, de modo que el hub sobrevive. La política bloquea 2.6.10–2.6.12.
- **Identidad MuzicMania**: Beatz sustituye a MZP/MuziPoints; Twangies es la tienda (`/shop`) y comparte `StorePanel` con el juego; Ivoryexps sustituye a XP; Melodevyl/Albumony/Partitura/Rhythmor/Tempo/Measure/Arrows Scale/Stave/Timbre/VibeWave; temas Chanson Dirge (dark) y Hymn Chant (light); 100 rangos de instrumentos y voces (Piano en el 100); dificultades Acoustics/Tuning/Chorus/Convert/Symphony. Documentado en `MUZIC_IDENTITY_SYSTEM.md`.
- **OAuth**: el retorno al launcher fallaba porque el store de usuario no se hidrataba cuando Supabase detectaba la sesión de la URL; se suscribe antes de `getSession`, se reintenta la hidratación y el login en modo launcher consulta la sesión directamente y la envía al loopback.
- **Staff/debug**: un solo dock con píldora estilo DEBUG y panel con pestañas Staff/Debug, arrastrable; se eliminó el segundo panel flotante y se movió dentro de `DebugProvider`.
- **Auth**: `service_role` no tenía GRANT sobre `internal.auth_tickets`; se aplicaron los grants y se corrigió `session_failed`. Google y GitHub separados, OAuth en navegador con loopback, ojo de contraseña y botones visibles. Recordar sesión como checkbox de 30 días (también en OAuth), sin modal.
- **Repo Guard**: la migración de grants se había forzado dentro de `services/`; se quitó del índice y se revirtió la excepción del `.gitignore`. Debe seguir viviendo solo en local/vault.
- **Tailscale**: la sesión de OpenCode no caducó; el backend de Windows quedó en `NoState` porque `tailscale-ipn.exe` no corría y el nodo del móvil llevaba 63 días offline. `ensure-server.ps1` arranca la GUI y espera la IP; la sesión del móvil persiste y el enlace de 5 min es solo para emparejar.
- **Validación**: `pnpm typecheck` en las 4 webs y `@ciszu/ui`, `node --check` del splash y builds NSIS 2.6.15/2.6.16 correctos.

_Última revisión: 12 dic 2026._


## Historial — Sesión 15 dic 2026

- **Diagnóstico**: 4 webs HTTP 200; manifiesto beta 2.6.38; bot online (v3.20.4); 0 alertas abiertas en Dependabot, CodeQL y secret scanning; `account_deletions` vacío; ntfy solo alertó del fallo diario de Finalize Deletions.
- **Limpieza**: `pnpm clean:all` liberó ~7,6 GB (`.next` de las 4 webs, `.turbo` y logs locales); se limpiaron `.opencode/temp/deepseek` y `.opencode/temp/opencode-go`.
- **CI y seguridad**: `finalize-deletions.yml` ejecuta `.github/scripts/finalize-deletions.js` versionado (ya no depende de `scripts/` ignorado); `dast.yml` usa `-T 20` para que ZAP no sobrescriba el target y `allow_issue_writing: false` para mantener permisos de solo lectura; overrides de `semver` 6.3.2 y 7.8.6 en `pnpm-workspace.yaml` (`pnpm audit --prod` limpio); launcher con `ed25519-dalek` 3, `sea-orm` 2, `libsqlite3-sys` 0.40.0, `url` 2.5.9, `serde_json` 1.0.157 y `tokio` 1.54.2, `cargo audit` sin vulnerabilidades y `cargo check` en verde (default y `--features local-db`).
- **Documentación**: `STATUS_SYSTEM` actualizado a launcher 2.6.38, webs activas y bot v3.20.4; `PROJECT_STATE` sin el bloqueo obsoleto de Vercel.
- **Entorno local**: `.env.local` de la raíz regenerado desde `services/supabase/.env` (ignorado por Git).
- **Pendiente**: PRs de Dependabot/release-please antiguos revisados sin tocar; stash automático del 11 dic descartado por ser un backup de lint-staged superado por commits posteriores.

## Historial — Sesión 16 dic 2026

- **Documentación de monetización**: creado `MONETIZATION_MODELS_SYSTEM.md` (estado por producto, planes freemium, precios, matriz de métodos, cobro/retiro en Venezuela, analíticas, seguridad, legal/fiscal y hoja de ruta 2027) y actualizados `PAYMENTS_SYSTEM.md` (v2.2.0), `MONETIZATION_PROTOCOLS.md` (v1.1.0), `STORE_ECONOMY_PLAN.md` (v1.1.0), `STORE_ECONOMY_PHASE1_IMPLEMENTATION_PLAN.md`, índice `README.md` y `AGENTS.md`.
- **Estado verificado**: MuzicMania con 6 paquetes de Beatz activos y cobro cripto NOWPayments operativo; `pagos.orders = 0` y `pagos.webhook_events = 0` (sin ventas reales aún); CiszuBot Premium en beta gratuita (`premium_beta` activo) sin checkout; donaciones ETH/USDT-ERC20 activas en ciszunetworkpage; RIF de persona natural obtenido (nov 2026); claves NOWPayments en Vercel producción y ausentes del vault local al 16 dic (cargar si se opera localmente).
- **Siguiente paso**: confirmar payout wallet en NOWPayments, completar cobertura legal/facturación, implementar checkout de CiszuBot Premium al salir de beta, evaluar MoR para tarjetas/PayPal y añadir analítica de embudo/dashboard de ingresos.

## Historial — Sesión 16 dic 2026 (implementación Premium)

- **Suscripciones Premium**: implementado en MuzicMania (VIP / Empresarial) y CiszuBot (Dorado / Diamante / Platino / De por vida) el modelo de entitlement en `packages/utils/src/premiumAccess.ts`: Beta Trial automático equivalente al tier 1 (VIP/Dorado) mientras `premium_beta` esté activo; plan pagado reemplaza al trial; al vencer/cancelar con beta activa vuelve el trial; al terminar la beta se conserva el plan pagado; controles de staff con bloqueo, desactivación de trial y grant de plan (Business incluido).
- **Base de datos**: migración `20261216000001_premium_subscriptions.sql` aplicada en Supabase con `pagos.premium_orders`, `pagos.premium_subscriptions`, `pagos.premium_staff_controls`, `pagos.premium_staff_audit`, `muzicmania.feature_flags` y RPC `pagos.fulfill_premium_order` (probada en transacción con rollback). RLS activa, grants a `service_role` y lectura acotada a `ciszubot_app`.
- **Backend**: nuevos endpoints `/api/premium/status`, `checkout`, `cancel`, `order/[id]`, `/api/staff/premium` y webhook NOWPayments de planes en ambas webs; MuzicMania extendió su webhook existente para distinguir órdenes Premium de Beatz. Bot Discord actualizado (`premiumAccess.ts`, `isPremiumGuild`, lifecycle) y panel staff del dock Stave con sección Premium/free trial/planes.
- **UI**: páginas `/premium` dinámicas (sin sesión, beta trial activo, pagado, trial en pausa, bloqueado, trial desactivado, etc.), checkout/cancelación, banners de free trial en pagos y `BillingPanel`/facturación actualizados. Integración MuzicMania en Navbar/Ads/play/perfil/launcher mediante `usePremiumAccess`.
- **Entorno y verificación**: dependencia `@ciszunetwork/payments` añadida a `ciszubot-website`; entorno de Vercel `ciszubot` configurado con `PAYMENTS_CRYPTO_ENABLED=true`, flags de tarjeta/PayPal en false, `CISZUBOT_PUBLIC_URL` y claves NOWPayments; typecheck de utils/ui/webs/bot, builds de ambas webs y 7 pruebas unitarias de entitlement en verde.
- **Políticas**: términos de MuzicMania (art. 27–28) y `premiumContent.ts` de CiszuBot actualizados sobre Beta Trial, reemplazo/recuperación del trial, renovación manual, cancelación inmediata sin reembolso salvo ley, impuestos y pagos cripto. Documento `PREMIUM_SUBSCRIPTION_SYSTEM.md` creado e indexado.


## Historial — Sesión 17 dic 2026 (seguridad, rachas, inventario unificado y pulido UI)

- **Seguridad (CodeQL + Supabase linter)**: corregida la generación de códigos aleatorios con `crypto.randomInt` (sin sesgo de módulo), validación de email y normalización de rutas sin regex polinómicas (CreatorCodeRequestCard, PageFeedback). Migración `20261217000004_security_lint_search_path_grants.sql`: `search_path = ''` en triggers de inmutabilidad y `REVOKE EXECUTE` de `anon/authenticated/PUBLIC` en `consume_promo_redemption` y `consume_discount_usage` (solo `service_role`).
- **UI general**: icono de Premium cambiado a sparkles en MuzicMania y CiszuBot (se distingue de Reviews); eliminados los atajos de Misiones/Inventario del header (quedan en el menú de perfil), con colores distintos y etiquetas traducidas ES/EN; Reviews de las 4 webs con iconos por orden/filtros/estrellas y etiquetas traducidas; Leaderboard con buscador dentro de cada filtro (modalidad, tiempo, orden y alcance); Library con barra de progreso sin degradado roto (gradiente limitado al progreso) y reinicio limpio de estado/caché de audio al cambiar de pista conservando volumen/velocidad; PaymentTrustBadges con borde del color real de cada marca, tags inferiores centrados con iconos.
- **Moneda real**: tasas fijas actualizadas al 17 dic 2026 desde open.er-api.com (VES 939,92 por USD: 38 USD = Bs. 35.717 VES), con metadata de actualización y nota visible en Premium/Configuración; preferencia de cuenta sigue persistiendo en `notification_preferences.currency` y checkout/invoice convierten el importe.
- **PROMO/CC**: rediseño de `PromoRedeemCard` (bordes suaves con profundidad, espaciado, etiqueta `Códigos creados por ti (staff)` aclarada); panel de cuenta CC con código CC actual y acciones Editar/Remover (`POST /api/promo/creator-code` acción `cc_update`, solo cuentas con tag `cc`), disclaimer de soporte para solicitar código CC con descarte guardado en localStorage; nuevo componente `PromoCodeCard` solo-PROMO usado en Premium, configuración y pestaña PROMO del inventario; inventario con pestaña para canjear PROMO (nunca CC) y etiquetas aclaradas «Valor del inventario» vs «Saldo actual».
- **Inventario unificado MuzicMania**: un solo `InventorySection` para perfil, página `/inventory`, modal del header y modal de `/play`; incluye gratis las skins base del juego, categorías Arrow Skins/Partículas/Personajes/Banners/Títulos/Bundles/Potenciadores, buscador dinámico, filtros multiselección por categoría y rareza, orden, vista agrupada por categorías, multiselección con acciones en lote, representación visual según categoría/forma y datos de cantidad/autouso; semillas nuevas de partículas, personajes y potenciadores.
- **Rachas y potenciadores (MuzicMania)**: migración `20261217000005_muzicmania_streak_boosters.sql` y `20261217000006_streak_risk_goal_pending.sql`: tabla `muzicmania.play_streaks` (días, estado active/frozen/inactive, ventana de congelación 24 h, meta opcional con barra, hitos ocultos, Doble o Nada x4, tiers), `user_inventory.quantity/auto_use`, `notification_preferences.streak_reminders_enabled`; al jugar se activa/continúa la racha (x2 en recompensas de misiones, x4 con Doble o Nada), recompensas de `claim_task` multiplicadas; Protector de racha (congela/acumula 24 h) y Reactivador de racha (recupera congelada) comprables en el nuevo tab **Potenciadores** de la tienda, acumulables e infinitos, con uso manual o autouso desde el inventario; modal global Doble o Nada al alcanzar hitos o la meta; aviso de racha a punto de perderse configurable en la cuenta.
- **Validación**: `pnpm typecheck`, `pnpm lint:all`, `pnpm test` (436) e inspección SQL transaccional de rachas/boosters; migraciones aplicadas; documentación y estado actualizados.

## Historial — Sesión 17 dic 2026 (CC, moneda fija, leaderboard, Library, Reviews, tienda, misiones/inventario y contadores)

- **CC (Creator Content) y secretos**: los CC solo se canjean en la tienda de MuzicMania (`context=store`), tienen cooldown rodante de 24 h desde el último canje, no funcionan como PROMO en otros flujos y pueden otorgar secretos (origen `source_kind` guardado en la recompensa). Semilla `CISZUKOANTONY` corregida para liberar el cooldown; canjes CC de prueba fuera de tienda retirados y `times_redeemed` recalculados (migraciones `20261217000002` y `20261217000003`). El overlay de secretos usa el SVG oficial de Ciszu Network y el logo circular con bordes del canal de Ciszuko Antony; las cuentas con etiqueta `cc` muestran el tag **Creator Content (CC)** en los perfiles de las 4 webs (API `/api/profile/tags`).
- **Moneda real y fija**: nuevo módulo `packages/utils/src/currency.ts` con tasas fijas, `packages/utils/src/premiumPlans.ts` re-exporta desde ahí; eliminadas las consultas a tasas en vivo. La preferencia de moneda se guarda en `public.notification_preferences.currency` y en la configuración de cuenta (`AccountSettingsPanel`, `BillingPanel`) y se sincroniza en cliente (`ciszu_currency`). Premium MuzicMania/CiszuBot, tienda y BillingPanel convierten de forma real; los endpoints `/api/premium/checkout` y `/api/payments/invoice` reciben `currency`, guardan la orden en la moneda convertida y generan la invoice convertida (webhook valida importe/moneda).
- **MuzicMania leaderboard**: búsqueda sin forzar mayúsculas, enlaces corregidos a `/profile/@username`, filtro de élite sin recorte (`overflow-visible` + z-index), bots/anticheat/test ocultos para usuarios no-staff (visibles con tags para staff) y tags `owner/staff/premium/bot/anticheat/test` por cuenta; API con auth opcional para distinguir staff.
- **MuzicMania Library y Reviews**: reproductor con sliders redondeados, barra con eje/tiempo transcurrido/restante, tooltip preciso al hover, porcentaje de volumen y sincronización real de `timeupdate`; Reviews (4 webs) con icono por tag, icono de edición, lupa en el buscador y estrella maestra en el promedio.
- **Pagos y tienda**: `PaymentTrustBadges` rediseñado (iconos blancos sobre fondo de marca con contorno, banco centrado, tags inferiores con icono, ambos webs y resto del ecosistema). Tienda MuzicMania: fila duplicada moneda/billete/beatz eliminada, selector de moneda, iconos en Volver/tabs/Facturación, “Paquetes”→“Comprar Beatz” tras Cosméticos, tag Beatz morado degradado, tag Ivoryexps amarillo con modal EXP centrado reutilizado en perfil, tab de creadores eliminado y barra de creador persistente entre tabs.
- **Misiones e inventario**: fuera de la tienda; páginas completas `/missions` y `/inventory` con guard de sesión, modales centrados reutilizables, accesos desde el menú del perfil/header, contador rojo de misiones pendientes en header y `/play`, opción de misiones en la cuadrícula de `/play`, inventario centralizado en un solo componente y páginas indexadas en Information, dropdown/header, menú hamburguesa, footer y búsqueda.
- **Contadores Beatz**: componente `BeatzCounter` unificado (degradado morado, conteo/ingreso animado y actualización por eventos) en header, tienda, facturación y play; en tienda el chip incrustado se oculta si el header está activo en navegador, y se muestra en launcher/embed/modo juego o con header desactivado. Nuevo hook compartido `useEconomy` para saldo y resumen de misiones.
- **Políticas y docs**: términos/políticas de las 4 webs actualizados (CC≠PROMO, solo tienda, cooldown 24 h, secretos, moneda fija y preferencia de cuenta); actualizados `PROMO_CODES_SYSTEM.md`, `DISCOUNTS_SYSTEM.md` y `PREMIUM_SUBSCRIPTION_SYSTEM.md`.

## Historial — Sesión 17 dic 2026 (descuentos globales/particulares y gestión premium en devcon)

- **Sistema de descuentos**: migración `20261217000001_discounts_system.sql` aplicada con `public.discounts`, `discount_grants`, `discount_overrides`, `discount_usages` (inmutable), `discount_audit` (inmutable), RLC deny por comando, solo `service_role`, bloqueo de hard-delete/delete de grants, RPC atómico `consume_discount_usage`. Configuración con id/código, estado `global`/`particular`, motivo/mensaje aclaratorio obligatorio, porcentaje, alcance por websites, tipos/IDs de destino, condiciones (`billing_cycles`), vigencia, límites, filtros (país/cuentas/etiquetas), autoría, aprobación, soft-delete y edición segura.
- **Semillas beta**: los descuentos hardcodeados de planes pasan a 4 registros globales sin límite ni fecha, alcance `muzicmania,ciszubot` y motivo de beta actual (`BETA-MUZIC-ANUAL` 20% anual, `BETA-CISZUBOT-GOLD` 15%, `BETA-CISZUBOT-DIAMOND` 20%, `BETA-CISZUBOT-PLATINUM` 30%), aclarando que aviso beta/descuentos/Beta Trial son sistemas independientes (no existe estado beta único). Se quitaron descuentos hardcodeados de `premiumPlans`, `premiumAccess`, planes de MuzicMania y UI; el 20% anual de MuzicMania pasa a base 12×mensual + descuento DB y se corrigió la conversión de moneda de MuzicMania Premium con tasas en vivo.
- **Motor y aplicación**: `packages/utils/src/discounts.ts` + `discountsServer.ts`, endpoints `/api/discounts/{quote,active,staff}` en las 4 webs; cotización con mejor descuento único, filtros/límites/condiciones/objetivos y conversión de moneda; integración en checkout Premium MuzicMania y CiszuBot, factura de paquetes Beatz, compra de artículos con Beatz (`purchase_item` con precio efectivo), precios de tienda y selector de moneda; todos registran uso atómico y orden/importe final.
- **Vínculo con códigos canjeables**: recompensa `discount` acepta `discount_code`/`discount_id` (valida existencia) o `percent` inline legacy (crea descuento particular determinista `DISC-<CODE>-<N>`); al canjear crea `discount_grants` y fila de recompensa activa; validado en API y CLI (`--discount-code`).
- **Panel staff y devcon**: nueva pestaña **Descuentos** en `StaffDock` (`DiscountStaffPanel`) para desactivar/reactivar globales por cuenta (override), otorgar/revocar particulares y ver detalle. Secciones nuevas en devcon **DESCUENTOS** (crear/editar/listar/pendientes/detalle/expirar/reactivar/eliminar/otorgar/revocar/disable/enable/probar con `scripts/discounts.js`) y **PREMIUM / SUSCRIPCIONES** (`scripts/premium-admin.js`: list/inspect con PAGADO vs BETA TRIAL vs GRANT STAFF, grant staff/pago manual real en lote, revoke-grant, cancel-paid con confirmación explícita, block/unblock, disable/enable trial; conserva premium por servidor de CiszuBot en ESTADO DEL BOT).
- **Documentación y políticas**: `DISCOUNTS_SYSTEM.md` creado; actualizados `PROMO_CODES_SYSTEM.md`, `PREMIUM_SUBSCRIPTION_SYSTEM.md`, `AGENTS.md` y políticas/términos de las 4 webs con descuentos y aclaración de beta.
- **Validación**: `pnpm typecheck`, `pnpm lint:all`, `pnpm test` (436) y builds individuales de las 4 webs en verde; 34/34 pruebas reales de API de descuentos (semillas, quote, override, grant/revoke, consumo atómico/límite, inmutabilidad, vínculo código, inline legacy, RLS anon), pruebas CLI de descuentos y premium-admin (grant staff/paid, cancel protegido, etc.) y prueba transaccional de `purchase_item` con precio reducido; limpieza de datos temporales.

## Historial — Sesión 16 dic 2026 (códigos de canjeo PROMO / CC)

- **Sistema compartido**: migración `20261216000003_redemption_codes.sql` aplicada en Supabase con `public.promo_codes`, `promo_code_redemptions`, `promo_code_audit`, `promo_user_rewards`, `user_creator_codes`, `promo_code_requests` y `account_tags`; RLS deny separada por comando, grants solo a `service_role`, triggers de inmutabilidad en uso/auditoría, bloqueo de hard-delete (soft-delete), RPC atómico `consume_promo_redemption` con alcance, expiración, límites, cooldown diario, concurrencia, filtros, creador diario y validación de recompensa exacta duplicada (artículo/descuento/plan). Semillas globales `CISZUKOANTONY` (CC con etiqueta `cc`, secreto de Ciszuko Antony + 20 Beatz) y `CISZU2027` (PROMO, secreto con logo Ciszu Network + 100 Beatz).
- **Backend**: módulo compartido `packages/utils/src/redemptionCodes.ts` + `redemptionCodesServer.ts` y catch-all `/api/promo/[...path]` en las 4 webs (`me`, `redeem`, `creator-code`, `request`, `staff`). Entrega automática de secretos, Beatz vía `muzicmania.wallet_apply`, artículos en inventario, descuentos, planes en `pagos.premium_staff_controls`, creador y custom. Edición segura (bloquea reducir límite por debajo de canjes alcanzados), expiración/reactivación con nueva fecha, soft-delete, rate limit admin de 1/día, aprobación owner, step-up staff, validación de mismo origen en POST y auditoría completa.
- **UI**: `PromoRedeemCard` en configuración de las 4 webs, `/premium` de MuzicMania/CiszuBot y tienda/inventario de MuzicMania; `SecretBounceOverlay` global en los 4 layouts (rebote de marca Ciszuko Antony/Ciszu Network); `PromoCreatorCodeBox` en la tienda; `CreatorCodeRequestCard` en las 4 páginas `/contact`; nueva pestaña Códigos en `StaffDock` (`PromoStaffPanel`) con creación CC/PROMO (alcance solo web actual), edición, activos/expirados/pendientes/historial, probar, aprobar/rechazar, expirar/reactivar/eliminar, solicitudes y etiquetas CC.
- **Devcon y documentación**: `scripts/promo-codes.js` con crear/list-active/list-expired/list-pending/detail/expire/reactivate/delete/test/approve/reject/requests/request-review/tag, y sección **CÓDIGOS PROMO / CC** en `test/website/debug/dev_console.ps1`. Políticas/términos de las 4 webs actualizados con la explicación PROMO/CC y creado `PROMO_CODES_SYSTEM.md` indexado en `AGENTS.md`.
- **Validación**: `pnpm typecheck`, `pnpm lint:all` y builds de las 4 webs; pruebas reales de API contra Supabase con 66/66 PASS + 4/4 PASS de secreto (auth/step-up/origen, alcance vs canal, Beatz MuzicMania, expiración relativa, CC diario vs PROMO, filtro CC, concurrencia, edición segura, admin 1/día y aprobación owner, expirar/reactivar/soft-delete, descuento duplicado, creador diario, solicitudes, RLS anon, inmutabilidad y semillas) con limpieza de datos temporales.

## Historial — Sesión 16 dic 2026 (métricas reales, feedback, premium y UI)

- **MuzicMania datos reales**: migración `20261216000002_muzicmania_stats_changelog_feedback.sql` con `scores.won/xp_gained/duration_seconds`, `profiles.wins/losses`, RPC `submit_game_score_as` actualizado (toda partida gana o pierda otorga XP, actualiza wins/losses, high_score/highest_score, max_multiplier y tiempo), RPC `record_track_play`, `leaderboard_aggregates`, tablas `public.changelog_likes` y `public.page_feedback_votes` (RLS). APIs `/api/tracks/stats|like|play|trending`, `/api/changelogs/likes` y `/api/page-feedback`; library, home, changelog/detalle, play, leaderboard y trending conectados a datos persistidos y auth real. Leaderboard con filtros modalidad/tiempo/alcance multi-select (global/álbum/track), orden con iconos, XP/wins/losses y partidas perdidas/custom guardadas; usuario localtestsimvd verificado con 1 win / 1 loss.
- **Feedback global**: componente compartido `PageFeedback` path-aware en `@ciszu/ui` montado en los 4 layouts para páginas de información/políticas, con like anónimo, cifra real, agradecimiento y opción de quitar like vía API service_role.
- **Auth y premium**: `staff/elevate` marca `staff_verified_at` en las 4 webs; `authStaffStatus` filtra por website (`ciszu` → `ciszunetwork`); login de CiszuBot respeta `next` y ofrece conectar Discord OAuth; modales de login avisan según sesión dual (solo Discord/solo CISZU ID/ninguna); iconos oficiales de marcas de pago (Stripe, Payoneer, Mercado Pago, Visa, Mastercard, Google) + `IconSelect` con banderas/periodos en Premium de ambas webs.
- **UI e iconografía**: `PresenceBadge` corregido con posición externa y badge en dashboard; botones Invitar/Premium compactos y Stats en Information (CiszuBot); Preferencias locales dentro del dropdown de perfil debajo de Configuración con icono paleta (CiszuBot/Ciszu/CiszukoAntony); iconos Google Reviews/Discord en Trust & Verification; deduplicación de iconos en navbars/footers/menús de las 4 webs.
- **Validación**: typecheck de ui + 4 webs, lint de 9 paquetes y 436 tests unitarios en verde; APIs de MuzicMania probadas contra Supabase real con sesión válida y limpieza posterior; scripts/diagnósticos de dev server verificados.
- **Pendiente**: builds completos de las 4 webs y `test:all` (Storybook) antes de push/deploy; los cambios quedan en commits locales sin push por orden de Ciszuko Antony.

## Historial — Sesión 17 dic 2026 (guardado inteligente, editores de media y Mensajería)

- **Guardado inteligente compartido**: `packages/ui/src/smartSave/SmartSave.tsx` (`useSmartSave`, `SmartSaveDock`, `SmartSaveGuardModal`) con autoguardado configurable, historial deshacer/rehacer, guardar/descartar y guardia al cambiar de sección. Integrado en `AccountSettingsPanel` (las 4 webs) y `ProfileCustomizeModal` (atajo de perfil de MuzicMania); toggle de autoguardado visible en la misma página de configuración de cuenta.
- **Media de perfil**: `AvatarUploadModal` reescrito para avatar (máscara circular + vista previa) y banner (3:1), con sliders de zoom/rotación estilizados, botones ±90°, restablecer, submenú Mis fotos (reutilizar subidas), enlace HTTPS confiable y confirmación antes de aplicar; `/api/profile/avatar` y `/api/profile/banner` listan archivos propios y aceptan URL confiable; botones Editar foto/Editar banner en ajustes de perfil y modal de personalización.
- **Mensajería MuzicMania**: migraciones de mensajería social y RLS aplicadas; nuevas APIs `/api/social`, `/api/social/action`, `/api/groups`, `/api/chat` ampliado; `SocialHub` como panel Mensajería grande y arrastrable (tabs con iconos, Global/Blog en nav principal, Amigos/Seguidores/Seguidos con búsqueda y paginación de 5, Grupos hasta 4 integrantes, 3 puntos con acciones, presencia/última conexión configurables, mensajes de sistema, estados y reintentos, sonido, ajustes rápidos, página completa `/messages`); `/social` VibeWave con mismas categorías/acciones y apertura de chat; Navbar reordenado y campana con botón Ver y sonido.
- **Validación**: `pnpm typecheck`, `pnpm lint` de MuzicMania, `pnpm test` (440) y build de producción de MuzicMania en verde; pendiente build de las otras 3 webs si se requiere antes del deploy.

## Historial — Sesión 17 dic 2026 (segundo bloqueo Vercel: diagnóstico, plan y optimización)

- **Estado Vercel:** bloqueo por fair use (`fluidCpuDuration`, Fluid Active CPU 4h58m/4h) a los 10 días de reabrir; 4 webs en 402 `DEPLOYMENT_DISABLED`; deploys de `63f3dde4` fallidos. `VERCEL_PAUSED=true` activado. Análisis y plan en `VERCEL_USAGE_PLAN.md` §10–§12. Conclusión multi-cuenta: no permitido (1 team Hobby por cuenta; Fair Use prohíbe evadir límites; Hobby solo personal/no comercial); opciones legítimas: Vercel Pro ($20/mes, transferir proyectos, spend cap) o migración a Cloudflare/VPS con dominio propio.
- **Optimizaciones de consumo:** caché CDN en APIs públicas (presencia, trending anónimo, shop packages/items anónimo, changelogs likes anónimo, badges, tags, ping, build-status, registry, descargas redirigidas a GitHub), eliminación de RPC de badges en GET; polling reducido en StaffDock (bug de 10 s), DebugProvider, telemetría (5 min), NotificationBell (5 min), SocialHub (solo abierto/3 min), Multiplayer, tickets/soporte, dashboard CiszuBot, live bot y hooks de economía/premium; middleware con kill-switch cache 5 min e IAST con prefiltro; robots bloquea crawlers agresivos y `X-Robots-Tag` en `/api/*`.
- **Pendiente:** decisión de Ciszuko Antony entre Pro (inmediato) o migración (requiere dominio/cuenta), desplegar las optimizaciones cuando se recupere el servicio y medir top rutas por CPU en las primeras 72 h.
- **Sin coste (17 dic):** investigadas alternativas gratuitas; AUP prohíbe múltiples cuentas para evadir fair use y Hobby es solo no comercial. Se evaluó Cloudflare Workers Free con `vinext` (90–91% compatible en las 4 webs), Supabase Edge Functions Free (500K invocaciones/mes) y solicitud de unpause manual a soporte. Segunda tanda aplicada: `edgeGuard` (bloqueo temprano de bots/scanners), optimización de `page-feedback` y telemetría cada 15 min. Detalle en `VERCEL_USAGE_PLAN.md` §13.
- **Hobby block + informe (18 dic):** implementado kill switch de funciones comerciales por web (tablas `site_hobby_blocks`/`site_hobby_history`, middleware 403 HTML/JSON en las 4 webs, `/api/site-hobby`, `useHobbyBlock`/`HobbyGate`, desactivación de ads/BillingPanel/PromoCodeCard y sección HOBBY BLOCK en Devcon con resumen/on-off/por función). Creado `HOSTING_ROADMAP_PLAN.md` con informe, simulación de métricas reales (14.9 h CPU/mes proyectadas; reducciones mínimas -73.2% CPU, -51.9% invocaciones, -48.4% FOT para Hobby), comparativa de plataformas, dominios/multiproveedor y roadmap gratis. Semilla: las 4 webs en HOBBY ON con todas las features comerciales bloqueadas.
- **Routing multi-PaaS + guía de dominio (18 dic):** sistema `site_routes`/`site_route_providers`/`site_route_history` (migración `20261218000005`), prioridad `domain > facade > cf > vercel`, `dynamic` por defecto, proveedores habilitables/deshabilitables (incluye `pages` opcional), health check CLI, redirección 308 en middleware, `/api/site-routing` en las 4 webs, hook `useSiteRouting`, y acciones owner-only en devcon/CLI. Documento de operación y pasos manuales en `SITE_ROUTING_SYSTEM.md` (instalación en Cloudflare Dashboard/API token, comprar `ciszu.com`, configurar Workers custom domains, y fachada FreeDomain por Cloudflare Pages + CNAME en DNSExit —no por zona Cloudflare, rechazada en Free con error 1116—). Dominios FreeDomain.one/DNSExit ya registrados: `ciszu.run.place`, `ciszu.work.gd`, `ciszu.linkpc.net` (NS DNSExit, SSL 90 días archivado en `archives/SSL/` ignorado; ver `DOMAINS_SYSTEM.md` §1.1). Workflows Cloudflare con gate por web: solo CiszukoAntony listo; las otras 3 requieren `CLOUDFLARE_DEPLOY_<WEB>=true`.
- **Piloto Cloudflare + fachada Pages subdinámica (18 dic):** Worker `ciszukoantony` desplegado y sano en `https://ciszukoantony.ciszuko-antony.workers.dev`; token de Cloudflare en vault/GitHub Secrets; deploy con `cf deploy --prebuilt --secrets-file .env.cloudflare-secrets` (helper filtra bindings). Proyecto Pages `ciszu-facade` con `_worker.js` (router/proxy de los 3 dominios gratis y subdominios) y 12 custom domains (www/antony/bot/muzicmania; la raíz usa URL Forwarding de DNSExit) pendientes de CNAME; migración `20261218000006_site_route_facade_pool.sql` (`site_route_facade_urls` con 3 URLs por web, health/latencia, selección de la mejor); CLI `route-facades`/`route-facade` y toggle owner en devcon; workflow `freedomain-renewal-reminder.yml` (ntfy días 1 y 15 por renovación mensual de dominios); Turnstile por web. Pendiente: CNAMEs en DNSExit y habilitar `facade`; `ciszu.com` diferido pero ya modelado en `domain`.
- **Docs/README/info pages + rutas (18 dic):** actualizados `README.md` raíz, READMEs de cada web/proyecto, documentación global (`ARCHITECTURE`, `FULL_STACK_SYSTEM`, `FRONTEND_SYSTEM`, `GLOBAL_SYSTEM`, `HOSTING_ROADMAP_PLAN`, `VERCEL_USAGE_PLAN`, `DOMAINS_SYSTEM`, `SITE_ROUTING_SYSTEM`, `NTFY_SYSTEM`, `STATUS_SYSTEM`, `PROJECTS_SYSTEM`) y las páginas `/information` de las 4 webs con el stack **Cloudflare Workers + Cloudflare Pages + FreeDomain/DNSExit** y Vercel como respaldo pausado. Añadidas las rutas enlazadas por proyecto (dominio propio `ciszu.com`/`network.ciszu.com` y subdominios, Cloudflare Workers, FreeDomain y Vercel). Además: `facade` activado para `ciszukoantony` (`dynamic` elige la mejor fachada; `workers.dev` redirige 308 a `https://antony.ciszu.run.place`), reCAPTCHA Enterprise `allowedDomains` actualizado en los 4 proyectos GCP vía API y Supabase Auth `site_url`/redirect URLs actualizados vía Management API.

## Historial — Sesión 18-19 dic 2026 (4 Workers, fachada activa, auth/WebAuthn dinámicos, reCAPTCHA y URLs)

- **Multi-PaaS completo:** `cloudflare.config.ts`/`vite.config.ts`/scripts `dev:vinext`/`build:vinext`/`deploy:vinext` y `cf` en las 4 webs; 4 Workers desplegados y sanos (`ciszunetwork`, `ciszukoantony`, `ciszubot`, `muzicmania`); secrets `CLOUDFLARE_ENV_*` actualizados y gates `CLOUDFLARE_DEPLOY_CISZUNETWORK`/`CISZUBOT`/`MUZICMANIA` en `true`. MuzicMania se desplegó sin `public/downloads/` (1,38 GB ignorados por Git; descargas por API/GitHub Releases).
- **Routing:** `route-check` OK en `cf` y las 3 fachadas por web (pool 3/3 sano); `facade` habilitado en las 4; `dynamic` resuelve como activo `www.ciszu.work.gd`, `antony.ciszu.work.gd`, `bot.ciszu.work.gd` y `muzicmania.ciszu.work.gd`; `*.workers.dev` redirige 308 al host activo; `network.ciszu.*` redirige al canónico; 15/15 custom domains de `ciszu-facade` activos; Vercel DOWN 402.
- **Auth y passkeys:** OAuth proxy con callbacks fijados al Worker de Ciszunetwork y origen de inicio resuelto por `/api/site-routing?site=ciszunetwork`; `state.origin` acepta todos los orígenes conocidos (`isAllowedSiteOrigin`); WebAuthn deriva origen/RP ID por petición (Workers/fachadas/dominio/localhost) con env solo como fallback; login pages de las 4 webs usan `oauthStartUrl` dinámico.
- **reCAPTCHA/URLs/docs:** `allowedDomains` actualizado por API GCP en las claves Enterprise+v2+v3 de ciszunetwork, ciszubot y muzicmania; pendientes claves clásicas v2/v3 de ciszukoantony (manual). URLs `*.vercel.app` reemplazadas en código/paquetes/bot/scripts/templates/launcher/datos por Workers/fachada + resolución dinámica; manifiesto de MuzicMania regenerado y firmado; Supabase Auth `site_url`/43 patrones actualizados; docs/READMEs/info pages actualizados.
- **Validación:** `pnpm typecheck` verde, `pnpm test` (44 archivos / 440 tests) verde, rutas y fachadas 200, OAuth 307/400, reCAPTCHA rutas con secretos cargados; `git status` sin commit/push.
- **Pendientes manuales:** URL Forwarding raíz en DNSExit (3 dominios), callback de GitHub OAuth App + flag, dominios de claves clásicas reCAPTCHA de Ciszukoantony, compra `ciszu.com`, callback Discord OAuth si aplica.

## Historial — Sesión 19 dic 2026 (continuación: routing inteligente, clientes dinámicos y fixes Cloudflare)

- **Routing:** `resolveSiteRoute`/fachada con fallback automático de manual caído a dynamic; `pickBestFacadeUrl` estable por prioridad; `getSiteRouteCandidates`; failover multi-backend en `_worker.js`; `route-health-watch.yml` cada 10 min; `resolve-url` y parseo de flags en `site-control.js`; activo estable `*.ciszu.run.place` en las 4.
- **Clientes:** bot `siteLinks.ts` + comandos dinámicos (dist reconstruido y desplegado en Bot-Hosting; vault `BOTHOSTING_DEPLOYMENT_ID` corregido y disco del deploy limpio); launcher MuzicMania `site_route.rs` + JS/CSP dinámicos; devcon `Get-ActiveSiteHref`; docs `SITE_ROUTING_SYSTEM.md` v1.3.
- **Cloudflare:** BotID condicional a Vercel + `isBotRequest()` (sin 500 en Workers); `<SpeedInsights />` retirado; CDN productivo forzado; GitHub OAuth flag activo; 4 webs rebuild/deploy en Workers y fachada Pages redeployada.
- **Validación:** typecheck verde, tests 45/448 verdes, smoke tests de consolas OK; sin commit/push. Google, GitHub y Discord OAuth verificados OK (sin `redirect_uri_mismatch`); único pendiente manual: DNSExit URL Forwarding de las 3 raíces cuando el usuario cargue el teléfono.

## Historial — Sesión 19 dic 2026 (release launcher 2.6.39, Sentry y DNSExit)

- **Launcher 2.6.39:** versión bumpeada en `build.config.json`/`tauri.conf.json`/`Cargo.toml`/`build-info.js` y changelog 2.6.39 añadido; build Windows NSIS x64 (Windows 10/11) firmado con la política del vault, manifiesto verificado y `release-manifest*.sig` sincronizados; publicados GitHub release `launcher-v2.6.39-beta` y mirror CDN Supabase (HTTP 200, SHA256 `7707FD98…5A01`); registro/latest de descargas actualizados y Worker `muzicmania` redeployado (sin `public/downloads/` en assets; 25,84 s) sirviendo manifiesto/changelog 2.6.39. Linux/macOS pendientes de build en Linux/CI.
- **Sentry:** sin token API en vaults locales ni envs (solo DSN); Bitwarden CLI `locked`; error BotID corresponde al build anterior y queda evitado por `isBotRequest()`. Gestión API pendiente de desbloquear Bitwarden o recibir token por `SECRET_TEMP.env`.
- **Decisiones y pendientes:** reCAPTCHA listo (confirmado por Ciszuko Antony); AdSense y `ciszu.com` ignorados/diferidos. DNSExit URL Forwarding verificado activo en los 3 dominios (raíces 302 → `https://www.<dominio>` → 308/200 en host activo; `redirects=1` en run.place y `2` en work.gd/linkpc.net; público resuelve a `69.30.249.131`). Nota: DNS de filtrado `1.1.1.2`/`1.0.0.2` bloquea `ciszu.work.gd` (`0.0.0.0`) y Quad9 da `NXDOMAIN`; el panel muestra `Trial Expires after 12/26/2026`, `Paid: No`, `Auto Renew: Off` (revisar/pagar antes del 26 dic). Verificación: bot v3.20.4 `running` heartbeat fresco, `route-check muzicmania` OK en `cf`/fachadas y activo `*.ciszu.run.place`; sin commit/push.
- **Prueba completa:** typecheck, lint:all (sin `@ts-nocheck` en `cloudflare.config.ts` ×4), 448 tests unitarios, 34 tests Storybook, shell:check, builds Next ×4 y `cargo check` del launcher en verde; bot typecheck OK; DNSExit 302→www→200 en las 3 raíces; se eliminaron temporales de Playwright y artefactos temporales de build/env.
- **Fixes CI post-push (dea400a6):** los 4 deploys Cloudflare fallaron porque los secrets `CLOUDFLARE_ENV_*` traían BOM UTF-8 y el helper hacía `JSON.parse` directo; `with-cloudflare-env.mjs` ahora quita BOM/espacios y tolera doble serialización (probado con fixture BOM). `route-health-watch` falló al invocar `scripts/site-control.js` (gitignored en repo público); se creó `.github/scripts/route-health-watch.js` autocontenido (misma lógica de `route-check`, Management API Supabase) y se actualizó el workflow; probado localmente en verde. CI, Chromatic, Repo Guard y release-please pasaron en `dea400a6`.
- **Fixes CI segunda pasada (30c949f):** `CLOUDFLARE_API_TOKEN` de GitHub Secrets traía BOM (fallo `cf deploy` con `\uFEFF` en Authorization); secret re-cargado desde el vault y workflows limpian BOM/CRLF antes del deploy. `sync:certificates` de Ciszukoantony fallaba en ESM (`require` en `.js` con `type: module`): renombrado a `sync-certificates.cjs` + package/hook/docs actualizados y sync local OK. `release-please` falló por error transitorio de la API de GitHub (`No server is currently available`).
- **Hyperdrive + OAuth/login + hobby off + baseline CF (19 dic, continuación):** Discord OAuth de Ciszubot fallaba por el acceso Drizzle/pg a Supabase pooler en Workers (CA privada rechazada por `cloudflare:sockets`); creado Hyperdrive Free `ciszu-supabase-direct` (directo 5432), binding `HYPERDRIVE` en los 4 Workers, `HyperdrivePool` en `@ciszunetwork/db`, grants DML/sequences/functions de `ciszubot_app` en `muzicmania`/`ciszunetwork`/`ciszu`, 4 Workers redeployados manualmente; login/sesión/auditoría y resolve-username operativos. Auditoría OAuth Google/GitHub/Discord y Supabase Auth OK. `hobby-off` aplicado en las 4 webs (`/api/site-hobby` enabled=false). Baseline CF Free en `.opencode/temp/deepseek/cf-metrics/` (32.878 req 24h, 19.425 hoy, 409 s CPU, riesgo CPU >10ms; ver `report-baseline-2026-12-19T18-12-16Z.md`). Cambios locales de Hyperdrive/docs quedaron sin commit/push (no solicitado en esta sesión).

## Historial — Sesión 19 dic 2026 (optimización de rendimiento y assets de fachada)

- **Prerender estático + menos CPU SSR:** `force-static` en `/` y layouts de segmentos client de las 4 webs (`/about`, `/appeal`, `/changelog`, `/certificates`; `/donate` en CiszuBot), sin `useSearchParams` en los modales de auth de CiszuBot (leen `window.location` en `useEffect`); CiszuBot `/` conserva ISR 3600. Vinext prerenderiza ahora 56/68/47/93 rutas y las páginas principales responden `x-nextjs-cache=HIT` (`s-maxage=31536000`; CiszuBot `/` `s-maxage=3600`). Páginas dependientes de `cookies()` de idioma, dashboard, premium y edit/login permanecen dinámicas.
- **`runWorkerFirst` reducido** en los 4 Workers a `["/_vinext/static-cache/*"]`: assets públicos y `_next/static` servidos directo por Static Assets sin invocar Worker; caché interna `/_vinext` protegida (404 directo).
- **Fachada Pages `ciszu-facade`:** `_worker.js` con guardia temprana de scanners/bots, Cache API para config de routing (60 s) y HTML público (clave por host/build `ac294eea3ff43239`, tope 300 s, solo GET sin query/API/RSC); assets estáticos de las 4 webs espejados (6.144 archivos, 38,35 MiB) con `_routes.json` y `_headers` (Pages los sirve sin invocar Functions; verificado cache HIT y CDN headers). Nuevos `.github/scripts/deploy-facade.mjs`, workflow `deploy-cloudflare-facade.yml` y `scripts/deploy-facade.js` local; el deploy valida conflictos de contenido entre webs. MuzicMania `build:vinext` agrega `scripts/prune-cloudflare-assets.mjs` para excluir `downloads/` (1,35 GB) del bundle Cloudflare. 4 Workers y fachada redeployados manualmente; `pnpm typecheck`, `pnpm lint:all` y `pnpm test` (448) verdes. Sin commit/push.

## Historial — Sesión 19 dic 2026 (fix regresión CDN tras prerender y assets 400)

- **Regresión de assets:** los builds prerenderizados incrustaron `http://localhost:8788/...` (desde `.env.local`) y `NEXT_PUBLIC_SITE_URL` local/`*.vercel.app` en HTML/RSC/chunks; logos e imágenes rotos en las 4 webs y logout de CiszuBot redirigiendo a `http://localhost:3002/`.
- **Fix:** `packages/cdn` ignora en producción cualquier `NEXT_PUBLIC_CDN_URL` local y usa el CDN canónico en todas sus APIs (`assetUrl`, `resolveIcon`, `AssetResolver`, `CDN_CONFIG`); los 4 `vite.config.ts` sanean en `command === 'build'` CDN y `NEXT_PUBLIC_SITE_URL` (local/`.vercel.app` → producción); `/certificates` usa `getCdnBase()`; Ciszubot auth/logout usan origen público de la petición; test de regresión CDN. Assets 400 extra corregidos: iconos `PROFILE_TOOLS` de CiszukoAntony con `style="brand"` (8 SVG inline), logo Ciszukoantony en AppsHub a `.ai.svg` y logo CiszuBot en AppsHub con variante PNG explícita (sin derivado `.webp` en CDN).
- **Rebuild/deploy/validación:** `build:vinext` ×4 y auditoría sin `localhost:8788/`; Workers finales `ciszunetwork` `68ab4aac-7d01-4f5c-b80c-12e55a574cfb`, `ciszukoantony` `e5a6ead9-579c-4972-9d0b-dfd4ea39361f`, `ciszubot` `257eb123-4080-43f8-83f1-f9955bbcec37`, `muzicmania` `93e52aaa-baff-48bf-ab62-5d677107ce97` (secrets 51/63/59/59 + HYPERDRIVE + ASSETS); fachada build `cff99803ad97544f` (6.156 archivos / 39,82 MiB, deployment `https://ae58395e.ciszu-facade.pages.dev`). Verificación 60/60 PASS (homes 200 `x-nextjs-cache=HIT`, todas las imágenes CDN de las homes 200, `/api/site-hobby` `enabled:false`, routing `facade` en `*.ciszu.run.place`, workers.dev 308, OAuth Google/GitHub/Discord 307, logout/origen canónico y `resolve-username` DB 404 controlado). `pnpm typecheck`, `pnpm test` (45 archivos / 450 tests) y lint de Ciszukoantony/CiszuBot verdes. Sin commit/push.
- **Vercel redirects:** no es posible mientras el team siga bloqueado (los 4 `*.vercel.app` dan 402 `DEPLOYMENT_DISABLED` sin `Location`; los redirects necesitan deployment y el DNS de `vercel.app` es de Vercel). Si se desbloquea (o con Pro/soporte) podría desplegarse un redirect 308 en cada proyecto viejo hacia los hosts canónicos; mientras tanto los enlaces activos usan la fachada y solo quedan referencias históricas/contextuales y el enlace externo de Trustpilot. **Cuidado:** si `<web>.vercel.app` se vuelve redirect-only a `run.place`, no puede a la vez ser el backend `vercel` de la fachada (bucle 308); habrá que separar host legacy de redirect y host backend (o detectar `x-ciszu-facade-proxy` en la app Vercel).

## Historial — Sesión 19 dic 2026 (URL de fachada, failover 429 y research de dominios gratuitos)

- **URL recomendada y routing confirmado:** los enlaces públicos (texto, anuncios, redes, top.gg) usan los hosts canónicos de la fachada (`www.ciszu.run.place`, `antony.ciszu.run.place`, `bot.ciszu.run.place`, `muzicmania.ciszu.run.place`); imágenes/assets por CDN canónico. `/api/site-routing` de las 4 webs: `mode=dynamic`, prioridad `domain,facade,cf,vercel`, `facade` activo/sano y `cf` como backend actual; `vercel` habilitado pero `healthy=false` (402). Al cambiar el backend, el host público de la fachada no cambia.
- **Failover CF→Vercel:** añadido `429` a `shouldFailover` de `projects/ciszu/facade/_worker.js` (límite/cuota de Workers; ya incluía red/402/403/407/408/5xx). Prueba local mockeada OK (CF 429 → Vercel 200; CF deshabilitado → Vercel directo; CF sano → CF). Para conservar `run.place`: mantener `dynamic` o `facade`; si se requiere forzar Vercel, deshabilitar `cf` en devcon (con `vercel` enabled/healthy) o esperar health check; no usar `mode=vercel` manual (308 a `vercel.app`). Futuros PaaS requieren añadir proveedor a allowlist/DB/fachada; la URL `run.place` se mantiene.
- **Research de dominios gratuitos:** documentado en `DOMAINS_SYSTEM.md` §1.2. FreeDomain/DNSExit: cuota 3/3 cubierta; `ciszubot.run.place` disponible pero requiere cupo/retiro o pago y el apex no admite CNAME; bases `jo3.org`/`2bd.net`/`publicvm.com` disponibles pero no claramente mejores. `is-a.dev`/`is-a.bot` permiten CNAME limpio sin `www` (`ciszubot.is-a.bot`, `ciszukoantony.is-a.dev`, etc. disponibles; `antony.is-a.dev` ocupado) pero con PR manual y ToS no comercial. `.bot`/`.network`/`.website` son TLDs pagos. Sin registrar dominios nuevos; recomendación: mantener `*.ciszu.run.place` hasta dominio propio o aprobación `is-a.*`. **Decisión de Ciszuko Antony (19 dic 2026):** quedarse con `*.ciszu.run.place` hasta el dominio propio, sin migrar a otras bases ni solicitar `is-a.*` por ahora.
- **Docs:** `SITE_ROUTING_SYSTEM.md` v1.6, `DOMAINS_SYSTEM.md` v2.3.0, `projects/ciszu/facade/README.md`, `STATUS_SYSTEM.md` v2.7.6, `PROJECTS_SYSTEM.md` v2.5.2. Sin commit/push.

## Historial — Sesión 19 dic 2026 (SEO canónico, auth Cloudflare y UI)

- **SEO:** canonical y `og:url` por ruta (helper `withPageOpenGraph` en 75 metadatas estáticas y `metadataForPath`), JSON-LD, sitemap y robots de las 4 webs en `*.ciszu.run.place`; layouts nuevos para rutas sin metadata y `changelog/[id]`; eliminados `public/robots.txt` que tapaban `app/robots.ts`; enlaces/ads/i18n/datos/scripts/Lighthouse actualizados a hosts canónicos; auditoría viva 188/188 URLs de sitemap 200 + canonical y `og:url` coincidentes. Fachada: espejo `musicboard/` acotado a `musicboard/covers/*` para no tapar `/musicboard` (CiszukoAntony).
- **Auth/Cloudflare:** sincronizados secretos reCAPTCHA clásicos v2/v3 de las 4 webs (GCP → vault → `.env.local` → Workers) y tolerancia v3 cuando v2 es válido; corregido `RECAPTCHA_SECRET_KEY_V2_CISZU` y claves V3 genéricas. Causa raíz de login/step-up en Workers: límite PBKDF2 de 100 000 iteraciones + grants faltantes de `service_role` en `service_credentials`/`staff_settings`; añadidas migraciones 94 (OAuth kinds), 95 (grants), 96 (RPC verificación PBKDF2 legacy 210k) y 97 (trigger de borrado recursivo de perfiles MuzicMania). Hashes nuevos a 100k; fallback Postgres para legacy 210k y upgrade tras login; tickets MFA/launcher a HMAC-SHA256. Verificado en vivo `service/login` y `staff/elevate` con hashes 100k y 210k.
- **OAuth:** búsqueda de perfil schema-aware y global CISZU ID en las 4 webs, alta automática del perfil mínimo en la web de destino y soporte `kind=google|github` en `account_identifiers`.
- **UI/Devcon:** componente compartido `CiszuCheckbox` por website aplicado a auth, registro, stage de seguridad, ajustes de cuenta, apelaciones y telemetría; botones reales de auth y «Preferencias locales» coherentes en CiszuNetwork; comando/opción de devcon para expirar una clave step-up exacta.
- **CI/secretos:** nuevo `CLOUDFLARE_ENV_OVERRIDES_JSON` en `with-cloudflare-env.mjs` + secretos GitHub `CLOUDFLARE_ENV_OVERRIDES_<SITIO>` (12 claves reCAPTCHA por web) leídos por los workflows de deploy/fachada; `scripts/seo-crawl.js` tolera la ausencia de `projects/*/website/seo/scripts/process-sf-csv.ts`.
- **Validación:** builds Vinext ×4, Workers `30ddf469`/`001dc81e`/`faf09a58`/`77c95c55`, fachada `1fa235aabe646911` (`b3022644.ciszu-facade.pages.dev`); `pnpm typecheck`, `pnpm lint:all` y `pnpm test` (46 archivos/457 tests) verdes; Playwright viva de AuthMenu y checkboxes; robots y 188/188 sitemaps con canonical+`og:url`; sin commit/push.
- **Seguridad:** override `fflate@>=0.7.0 <0.7.5 → 0.7.5` (GHSA-px8p-9vwx-vf98 / CVE-2026-45820, Dependabot #162) y `isAllowedSiteOrigin` sin regex polinómica mediante `stripTrailingSlashes` lineal + test de regresión (CodeQL #97).
- **Ajustes web:** `ProfileAvatar` compartido con fallback a icono invitado; Ciszubot sincroniza avatar de Discord al perfil CISZU ID en dual login (`sync-avatar`) y header con identidad Discord combinada sin email; MuzicMania `SocialHub` en portal `body` z-1600 sobre anuncios; CC guarda el código actual al canjear (migración `20261219000005` + backfill); `CloudflareGuard` limpia error de Turnstile al instante y acorta reintentos (1.5s/3s).

## Historial — Sesión 20 dic 2026 (OAuth/registro, launcher, play y multijugador)

- **OAuth/registro:** `ensureOAuthAccount` crea la cuenta global CISZU ID confirmada (+ perfiles por trigger, `ensureAccountLinks`) cuando el correo verificado de Google/GitHub es nuevo, tanto en las 4 webs como en el launcher; si ya existe reutiliza la cuenta global. GitHub prioriza el correo primario verificado y se quitó `allow_signup=false`; `oauthMessages` añade `account_failed`. El callback loopback del launcher ya no abre `about:blank`: cierre seguro de pestaña con aviso manual si el navegador lo bloquea. `OAUTH_SYSTEM.md` v1.4.0 refleja la regla nueva.
- **Email/registro:** en las 4 webs `register` redirige a `/login?verified=1` y avisa revisar el correo en estado pendiente; `login` reconoce `verified/registered` y errores `otp_expired`/`access_denied`, limpia la URL y muestra un aviso persistente (además del toast), corrigiendo el error tras abrir el enlace de verificación.
- **CiszuNetwork:** `AppButton` nativo Tailwind sustituye HeroUI en `AuthMenu`, `PreferencesPanel`, `AuthWarningModal`, `CookiesBanner`, login y registro; los botones de acceso, creación de cuenta y “Local preferences” vuelven a tener apariencia real de botón.
- **Launcher MuzicMania 2.6.40:** acciones de salida/ESC/ventana mediante fragmento de URL (`__muzicLauncherAction` + watcher Rust), eliminando navegaciones HTTP que causaban Forbidden; pantalla `#game-paused` (“Web en pausa” + “Volver al juego”) al usar la barra de ventana; anuncios, guardas y pill “Próximo anuncio” desactivados en launcher; salida de pantalla completa disponible en resultados del juego; menú de selección de track con Misiones, Twangies, Rhythmor, Eventos, Historia y Perfil además de las opciones existentes. Versión 2.6.40 en `build.config.json`/`Cargo.toml`/`tauri.conf.json`/`Cargo.lock`/`build-info.js`; instalador NSIS x64 compilado con la clave de política del vault (temporal eliminada), manifiesto firmado y verificado, changelog `launcher-v2.6.40-beta` añadido y registro/latest actualizados. Publicados GitHub release `launcher-v2.6.40-beta` y mirror CDN Supabase (`windows/x64/2.6.40/beta/...`), ambos `.exe` HTTP 200 con tamaño 12152984 y SHA256 `A3E9D233DE27397266CBB1FED6AB203D7966FEB4E0988EAE42D2F9FF17A98F01`; Linux/macOS pendientes de build en Linux/CI.
- **Multijugador:** migración `20261220000001_multiplayer_room_cleanup.sql` aplicada (trigger `updated_at`, función `cleanup_stale_multiplayer_rooms()` con timeout de 10 min), `api/multiplayer/_lib.ts`, GET/POST `rooms` y GET/PATCH `[id]` con limpieza atómica de salas vacías/obsoletas, heartbeat por polling, `leave` idempotente y auto-rejoin `ready`; `MultiplayerLobby` detecta salas cerradas y hace `leave` keepalive en `pagehide`/unmount/logout; `play` hace `leave` al abortar/cerrar. E2E autenticado verificado (crear, listar, detalle, doble `leave` 200, limpieza de sala antigua y borrado de usuario temporal).
- **Validación/despliegue:** `pnpm typecheck`, `pnpm lint:all` y `pnpm test` (46 archivos/457 tests) verdes; builds Vinext ×4; Playwright viva de AuthMenu, submit, aviso de enlace caducado, registro OAuth, `/play?launcher=1` sin anuncios y menú del play completo. Workers `ciszunetwork` `9a5f5e92`, `ciszukoantony` `611cc825`, `ciszubot` `26396bb4`, `muzicmania` `bf062eb9` y redeploy final del Worker `muzicmania` `55bcdce7-409d-43c5-bfcb-fa304eed087e` para servir el manifiesto/registro/changelog 2.6.40; fachada build `0bedfd75657b6306` (`02cd064a.ciszu-facade.pages.dev`). Verificación de producción: `https://muzicmania.ciszu.run.place/releases-manifest.json` con `channels.beta.latest=2.6.40` y firma válida, `/api/download/registry` con 2.6.40 primero, `/api/changelogs` con `launcher-v2.6.40-beta` primero, `.exe` de GitHub y CDN Supabase 200 (hash CDN coincide). Sin commit/push; launcher 2.6.40 empaquetado y publicado.


## Historial — Sesión 20 dic 2026 (OpenCode compartido, limpieza Fedora, DaVinci)

- **OpenCode compartido:** Windows actualizado a `@opencode/cli` 2.6.6 (reemplazo offline del paquete npm en `%APPDATA%\npm`; backup `@opencode-cli-2.4.1-backup`; `service.json`/contraseña/remote route del teléfono intactos). DB de Windows migrada a 2.6.6 (backup `.opencode/data/backups/2026-12-20-pre-fusion/`); el intento inicial de fusion solo dejo importada la sesion local `Saludo` y se revirtio en la limpieza del 20 dic. `shared/shell/env.sh` exporta `OPENCODE_DB` a la DB de Windows en NTFS; `ciszu-ai.sh` y espejo Windows `C:\Users\fplay\ciszu-ai` autoactualizan OpenCode antes de arrancar, reinician si cambia la version, usan siempre `0.0.0.0:7777` y la DB compartida; `shared/shell/README.md`, `LINUX_SYSTEM.md` y `REMOTE_CONTROL_SYSTEM.md` actualizados. Servidor Linux activo 2.6.6 (PID 29108) sobre la DB compartida.
- **Cierre de sesiones locales (20 dic):** la DB local de Linux (3 sesiones: `CISZU AI`, `LOCAL`, `Saludo`) se respaldo en `.opencode/data/backups/2026-12-20-local-linux-sessions/` (SHA256 `19effbce…`) y se elimino; en la DB compartida se borro la sesion importada `Saludo` y quedo solo la sesion activa `ses_0304f3cd7ffe4sxVNBlqqul13D` (1 root + 222 subagentes, 223 filas `session_v2`, `quick_check ok`). `ciszu-ai.sh` y `tools/ciszu-ai/ensure-server.ps1` (y espejo Windows `C:\Users\fplay\ciszu-ai\ensure-server.ps1`) reubican automaticamente la sesion entre `E:/Ciszu Network` y `/mnt/CiscoData2/Ciszu Network` (`POST /api/session/<id>/move`, mueve subagentes); en Windows ademas se crea el junction `E:\mnt\CiscoData2\Ciszu Network -> E:\Ciszu Network` (y `C:\mnt\...` con permisos) como respaldo de la ruta POSIX. Windows mantiene `@opencode/cli` 2.6.6 y el junction del data dir a `.opencode/data`. Sin commit/push.
- **Limpieza Fedora:** liberados ~3,4 GB en `/` (de 1,4 GB a 4,5 GB libres): caches `~/.cache` (excepto `opencode`), npm, VS Code VSIX/cache, caches de apps Flatpak (Sober/Spotify; Opera omitido por estar abierto), prefijo Wine residual, caches dnf/PackageKit/libdnf5/fwupd/swcatalog y temporales. Se conservaron apps/extensiones/datos de usuario.
- **DaVinci Resolve:** investigado sin instalar en Linux. Hardware: Ryzen 3 3200G 4C/4T, 30 GB RAM, Vega 8 iGPU (OpenCL 3.1 Rusticl; sin NVIDIA/CUDA). Resolve Windows 21.0.2 en C:; proyectos (4) en `AppData\Roaming\Blackmagic Design\DaVinci Resolve\Support\Resolve Project Library`, 37 medios referenciados todos en E:, caches/proxies/plugins en `E:\Francisco Garcia A. M\Archivos\DaVinci` (38 GB, 36 GB cache regenerable). Linux solo soporta oficialmente Rocky Linux 8.6 (CUDA) y en Linux H.264/H.265 son Studio-only (fuentes OBS H.264/AAC); no vale la pena en esta PC. Migracion viable si se diera: export `.drp` (con stills/LUTs) o `.dra` proxy-only, importar en Linux 21.x, Path Mapping `E:\` → `/mnt/CiscoData2/`, fuentes a `/usr/share/fonts` + `fc-cache`, reinstalar `.drfx`/`.drb` y copiar LUTs/presets.

## Historial — Sesión 22 dic 2026 (Fedora diaria, Illustrator, Neutron, Resolve/Bedrock y propuesta URL forwarding)

- **Illustrator 30.0.0 en Neutron/Wine 11.10-256:** confirmado que el warning Wacom y el crash eran independientes. Sin `Prefs. de Adobe Illustrator` el perfil usaba GPU preview por defecto; al abrir un documento registraba `Rendering Mode Set GPU` + `Use GPU Preview with CMYK Documents` y ~0,5 s después `STATUS_ACCESS_VIOLATION` en el worker (`MSVCP140!_Cnd_wait -> SleepConditionVariableSRW -> NtWaitForAlertByThreadId`, execute access a `0x0`). Se sembró `drive_c/users/ciszuko/AppData/Roaming/Adobe/Adobe Illustrator 30 Settings/es_ES/x64/Prefs. de Adobe Illustrator` desde el perfil Windows (rutas hex `fplay` → `ciszuko` y contadores `[ 89/110/105 ]` corregidos a `[ 91/112/107 ]`) con `/Performance`: `GPUSupported 0`, `EnableGPU_Ver19_2 0`, `TurnOffGPUDueToCrash 1`, `AutoSwitchEngine 0`; además `AIDisableAsyncRendering 1`, `EnableWacom 0`. Se mantiene `wintab32=d` en `neutron-env.conf` + `"wintab32"=""` en `user.reg` (backup `user.reg.bak-wacom-20261222`). Verificado con una apertura de `Imprimir.ai` (copia): documento abre, conmuta a CPU (`cantFinishGPUPreviewingErr`) sin crash y cierra limpio. Runtime 11.10-267 no aplica (solo OpenCL/Premiere/ventanas); no actualizar runtime.
- **URL forwarding raíces FreeDomain/DNSExit:** el trial de URL Forwarding vence el 2026-12-26 y cuesta `$7.99/año` por dominio en cuentas FreeDomain; los CNAME de subdominios (`www`, `network`, `antony`, `bot`, `muzicmania`) siguen gratis. Propuesta gratuita (pendiente de aprobación/aplicación): 3 sitios estáticos gratuitos en Netlify, uno por raíz, con `_redirects` `/* https://www.<dominio>/:splat 301!`; apuntar en DNSExit el apex (`@`) con A `75.2.60.5` y retirar el URL Forwarding del apex, manteniendo nameservers DNSExit y todos los CNAME actuales a `ciszu-facade.pages.dev`. Alternativa sin Netlify: apex en GitHub Pages con A `185.199.108-111.153` y meta-refresh a `www` (sin 301 real). Verificado que Cloudflare no acepta estas raíces como zonas (error 1116). No aplicado aún.
- **Fedora diaria:** DaVinci Resolve nativo con 4 proyectos relinkeados a `/mnt/CiscoData2` (backup `resolve-library-backup-20261222.tar.gz`; 8 medios únicos siguen offline), AutoSubs 3.11.0, monitor derecho reconectado con `ciszu-monitor-wake.service` + `/usr/local/bin/ciszu-monitor-wake-guard`, Piper/libratbag para Logitech G203, Google Cloud SDK, SquirrelDisk 2.7.0 (qdirstat desinstalado), Minecraft Java Flatpak operativo, VirtualBox 7.2.22 compilado (MOK pendiente con contraseña `ciszu2026`), Docker Desktop en imagen ext4 montada, BedrockOnLinux montado en `~/.local/share/bedrock-on-linux` (requiere `bedrock-on-linux store-login`), limpieza de `CiscoData1`/`CiscoData2` (se conserva `.pnpm-store` de 2,9 GB por decisión pendiente). Fortnite no se instala ni prueba por indicación del usuario; Windows 11 sin reparar.
- **Scripts sin commitear:** `shared/scripts/linux/ciszu-ai.sh` (`timeout 600 ... </dev/null`) y `tools/ciszu-ai/ensure-server.ps1` (sin `--method npm` forzado). Sin commits ni push. Próximos pasos: aprobar/aplicar Netlify + A antes del 26 dic, `bedrock-on-linux store-login`, aceptar MOK en el próximo arranque y decidir si se elimina `.pnpm-store`.

## Historial — Sesión 23 dic 2026 (Resolve GPU/libclc, AutoSubs 21.2, previews .ai, limpieza y multimedia)

- **DaVinci Resolve 21.2.2 GPU/OpenCL:** el error `GPU failed ... Error Code: -1` venía de `Failed to build OpenCL program: CL_BUILD_PROGRAM_FAILURE` / `nir_shader not fully linked` con el `libclc22-spirv` upstream. Se instalaron los binarios parcheados de `karolherbst/mesa-libclc` 22.1.8.3 en `/usr/lib64/clc22/spirv-mesa3d-.spv` y `spirv64-mesa3d-.spv` (originales `.upstream`; copia en `/mnt/CiscoData1/Installed Programs/DaVinci Resolve/backup-libclc-22.1.8.3/`; nota en `RESOLVE_LINUX_FIXES.txt`). Verificado con el proyecto `Youtube Videos`: carga sin fallos OpenCL, sin modal de GPU y con caché OpenCL actualizada; si `libclc22-spirv` se actualiza hay que restaurar los `.spv` parcheados.
- **AutoSubs 3.11.0 nativo + Resolve 21.2:** el script oficial fallaba por `loadfile`/`SavePrefs` eliminados en Resolve 21.2. Se actualizaron los recursos Lua de `/usr/lib/AutoSubs/resources` desde el PR oficial #1045 de `tmoroney/auto-subs` con puente de respuestas por `Fusion.prefs` + `SetData` compatible con la app 3.11.0, se regeneró `Utility/AutoSubs.lua` embebiendo módulos, se eliminó el duplicado de sistema `/opt/resolve/Fusion/Scripts/Utility/AutoSubs.lua` y el directorio viejo `/usr/lib/autosubs` (backup en `backup-autosubs-3.11.0/`). Verificado: Workspace → Scripts muestra una sola entrada AutoSubs y el puente respondió con `projectName=Youtube Videos`, timeline `FNF #1`; queda ejecutar el script una vez por sesión de Resolve.
- **Línea negra en pantalla:** era una marca persistente del efecto KWin `mousemark` (`Color=0,0,0`), no un artefacto de Illustrator; se limpió con `ClearMouseMarks` (Meta+Shift+F11) y desapareció de ambos monitores.
- **Previsualización .ai/.psd/.pdf:** `.ai` no tenía thumbnailer porque `application/illustrator` no heredaba de PostScript; se añadió `~/.local/share/mime/packages/ciszu-illustrator.xml` como subclase de `application/postscript` y se actualizó la base MIME (Ghostscript `gsthumbnail`). PSD/PDF ya los cubren `imagethumbnail`/`gsthumbnail`; se vació la caché de miniaturas y se verificó con Dolphin offscreen que `.ai` genera miniatura. Reabrir Dolphin si estaba abierto.
- **Limpieza y TODO:** eliminado `/mnt/CiscoData2/.pnpm-store` (3,1 GB; es solo caché de instalación, `node_modules` actual sigue operativo; pnpm lo recreará al instalar de nuevo). `TODO.md` de ciszu actualizado al final con la solución de URL forwarding (Netlify + A 75.2.60.5) y la tarea futura de proxy combinado (reverse proxy + proxy). Sin commits ni push.
- **CiszukoAntony multimedia:** generados `content/thumbnails/video/thumbnail.mp4` (3840×2160, 20 s, desde `thumbnail.png`, completo sin recorte, zoom suave en loop) y `content/logos/video/samples/circle/circle_1_yt.mp4` + `content/logos/video/gif/samples/circle/circle_1_yt.gif` (1080×1080 4 s / GIF 378×378 12 fps, 3,2 MB) desde `banner_yt.png` y `circle_1.png`; `generate_video` falló por falta de créditos de la cuenta, así que se renderizó el zoom determinista con Pillow + ffmpeg. `BRAND_PLAN.md` actualizado con las nuevas rutas.

## Historial — Sesión 23 dic 2026 (continuación: plugins Resolve, Reactor/AudioWaveform, VOD H.264, redirects raíz y vault)

- **DaVinci Resolve — plugins .drfx:** extraídos los 9 `.drfx` de `/mnt/CiscoData2/Davinci Resolve/plugins` en `~/.local/share/DaVinciResolve/Fusion/Templates/` (17 `.setting`: Blurry, LM_*, Wipp/EditorCollection, LetMeAnimate, MagicAnimate, MagicZoom, MagicSubtitle, Wobble Tool, etc.); Resolve detectó los cambios de plantillas en caliente. Backup en `backup-plugins-reactor-20261223/`. `Snap Captions - Clean Pack V02.02.drb` es un BIN exportado (importar desde Media Pool), no una plantilla.
- **Reactor + audio visualizers:** instalado `AudioWaveform.fuse` v2.0 (JiPi) en `~/.local/share/DaVinciResolve/Fusion/Fuses/Miscellaneous/` (waveform + spectrum FFT en Fusion). Reactor Standalone 4.0.5 desplegado en `/mnt/CiscoData2/Davinci Resolve/Reactor-Standalone/` con acceso directo; scripts `Open Reactor...` usan fallback a Standalone porque Resolve 21.2 no expone `require`/`lj2curl` al sandbox Lua; parcheado fallback de `package.config` en scripts Reactor/Reactor.fu.
- **Causa real de VODs/mp4 en gris:** Resolve Free Linux no decodifica H.264/H.265 ni AAC (`Codec (avc1) not Found in Repository`); no era fallo de vínculo. VOD `2026-10-17 16-27-45.mp4` transcodificado a DNxHR LB 4:2:2 + ALAC en `/mnt/CiscoData2/Davinci Resolve/video/VODS/2026-10-17 16-27-45.mov` (4,0 GB; original en `VODS_originals/`); ruta del proyecto con symlink al `.mov`, verificado sin errores de decode del VOD. Script `scripts/resolve-linux-transcode.sh` + acceso en menú Dolphin para futuros H.264/H.265/AAC; otros 5 VODs y ~1120 mp4/memes quedan pendientes de convertir (usar el script o Resolve Studio). Symlink roto `content/videos/outro/outro.mp4` corregido a `../outros/outro.mp4`. Faltan físicamente 2 VODs referenciados en `Youtube Videos` y 3 assets de `ciszugamens`.
- **Netlify / redirect.pizza:** cuenta Netlify (GitHub) y sitios `ciszu-roots-runplace` (redirect 301 `ciszu.run.place` desplegado, `sso_login=false`, apex A `75.2.60.5`), `ciszu-roots-workgd` y `ciszu-roots-linkpcnet`; Netlify rechazó work.gd/linkpc.net por dominio padre gestionado en otro equipo. `ciszu.work.gd` y `ciszu.linkpc.net` configurados en redirect.pizza Free (301 con path y query forwarding, apex A `89.106.200.1` / AAAA `2a12:5240::1`). **Pendiente:** aplicar A y retirar URL Forwarding en DNSExit; login bloqueado por 2FA Google Authenticator (no hay `SECRET_TEMP.env`). Vence el 2026-12-26.
- **Vault:** añadidos a `services/supabase/.env` (y `.env.age` verificado): `NETLIFY_OAUTH_CLIENT_ID/SECRET`, `NETLIFY_TEAM_ID`, `NETLIFY_TEAM_SLUG`, `NETLIFY_AUTH_TOKEN`, `REDIRECT_PIZZA_EMAIL/PASSWORD`. El PAT de Netlify `ciszu-ops-roots-redirect` (7 días) lo creó el agente para desplegar los sitios; la OAuth app `Ciszu OAuth Netlify` no fue creada por el agente. Sin commits ni push.

- **Netlify como PaaS (23 dic 2026):** añadido `netlify` al sistema multi-PaaS por debajo de Vercel (`domain > facade > cf > vercel > netlify`): tipos/seed/prioridad/allowlist en `packages/utils/src/siteRouting.ts` (+ test en `packages/utils/tests/siteRouting.test.ts`, 11/11), `PROVIDERS`/`DEFAULT_PRIORITY` en `projects/ciszu/facade/_worker.js`, `ROUTE_PROVIDERS`/CLI en `scripts/site-control.js`, `siteLinks.ts` del bot y `site_route.rs` del launcher. Migración `services/supabase/migrations/20261223000001_site_route_netlify_provider.sql` aplicada en Supabase: CHECK de `mode`/`provider` actualizados, prioridad con `netlify` al final y 4 filas `site_route_providers` (`https://<web>.netlify.app`, `enabled=false`, `healthy=null`). Docs/readmes/páginas `/information` y FAQ actualizados con Netlify, Cloudflare, FreeDomain/DNSExit y Vercel; `pnpm exec vitest run packages/utils/tests/siteRouting.test.ts` y `tsc --noEmit` de las 4 webs verdes. Sin commits ni push.

- **Verificación DNS/redirects y Reactor (23 dic 2026, actualización):**
  - **Raíces FreeDomain verificadas end-to-end:** `ciszu.run.place` en Netlify Free (`A @ 75.2.60.5`, certificado Let's Encrypt `CN=ciszu.run.place` activo, `sso_login=false`) → HTTP 301 a HTTPS y HTTPS 301 a `https://www.ciszu.run.place/<path>?<query>`; `ciszu.work.gd` y `ciszu.linkpc.net` en redirect.pizza Free (`A @ 89.106.200.1`, TLS Let's Encrypt, 301 con path/query a `www.*`); `www.work.gd` y `www.linkpc.net` → 308 al canónico `https://www.ciszu.run.place/` (200). Sin URL Forwarding de DNSExit. El redirect extra de `run.place` que se creó en redirect.pizza fue eliminado (quedan 2/5 hostnames).
  - **Reactor:** causa del fallo en Resolve 21.2 identificada: el sandbox Lua no expone `os.execute`/`require`/`ffi`/`lj2curl`; se registró el handler de escritorio `ciszu-reactor://open` (`~/.local/share/applications/ciszu-reactor.desktop`) y se parchearon `Reactor.fu`, `Open Reactor....lua`, `Open Reactor Standalone....lua`, `Resources/*.lua` y `Tools/Reinstall Reactor.lua` (copia usuario y `/var/BlackmagicDesign/.../Reactor/System/Scripts`) para abrir Reactor Standalone con `bmd.openfileexternal("Open", "ciszu-reactor://open")`. Probado con `fuscript` + `bmd.openfileexternal`: lanza Reactor Standalone v4 beta 37 (sincroniza `~/Reactor/JSON/Reactor.json`); reiniciar Resolve una vez para recargar el menú. Backups en `backup-plugins-reactor-20261223/reactor-scripts/`.
  - **Transcodificación masiva Resolve (en curso):** `scripts/resolve-linux-batch-transcode.py` procesa 1132 archivos (1126 clips de `Francisco Garcia A. M/Videos` + 5 VODs reales de `OBS/VODS`; omite el symlink del VOD activo) a DNxHR LB + ALAC `.mov`, verifica duración/códec, mueve el original a `/mnt/CiscoData1/DaVinci Resolve/Resolve_originals/` y deja symlink relativo `original -> .mov`. Log/progreso en `/mnt/CiscoData1/DaVinci Resolve/resolve_transcode_{batch.log,progress.txt}`. Estimación ~4,16 h de fuente, ~60-64 GB de salida, ~90 min en Ryzen 3 3200G. El VOD activo `2026-10-17 16-27-45.mp4` ya estaba convertido y verificado. Algunos mp4 corruptos/dañados se reintentan aparte.
  - **Pendientes:** reiniciar Resolve para ver el menú Reactor; esperar/verificar fin de transcodificación y probar clips convertidos. Sin commits ni push.

- **Páginas verificadas + Reactor eliminado + visualizador nativo + VirtualBox (23 dic 2026):**
  - Todas las URLs de las 3 raíces y subdominios (`www`, `network`, `antony`, `bot`, `muzicmania` × `ciszu.run.place`/`ciszu.work.gd`/`ciszu.linkpc.net`) responden **200** con su web correcta tras la cadena de redirects (verificado con `curl -sSL`).
  - **Reactor eliminado:** Reactor 4.1 no corre en el sandbox Lua de Resolve 21.2 (sin `require`/`ffi`/`lj2curl`/`os.execute`/`io`/`ldofile`/`debug`); se retiraron `Reactor.fu`, `Scripts/Comp/Reactor`, `Reactor-Installer.lua`, `/var/BlackmagicDesign/.../Fusion/Reactor` y accesos de escritorio (backup en `backup-reactor-eliminado-20261223/`).
  - **Visualizador nativo listo:** `/mnt/CiscoData2/Davinci Resolve/AudioVisualizer/` con `Espectro_Barras.comp`, `Espectro_Agujas.comp`, `Espectro_Relleno.comp` (Fusion Composition sobre `AudioWaveform.fuse` v2.0 ya instalado; fondo transparente para superponer en V2), `convertir_a_wav.sh` (audio→WAV PCM16 48k estéreo), `demo_espectro.wav` y README. Compases validados con `bmd.readfile` vía `fuscript`.
  - **VirtualBox:** paquetes y config/VMs íntegros (`GPartedLive` y `WindowsTiny11` registradas, discos/ISOs presentes, GUI Qt abre sin errores). Único bloqueo: `vboxdrv` firmado por clave MOK de akmods no inscrita con Secure Boot activo; solicitud MOK pendiente lista (`MokNew`), requiere reiniciar y confirmar en MOK Manager (instrucciones y contraseña temporal en `/mnt/CiscoData1/VMs/REVISAR_VIRTUALBOX.txt`, fuera del repo).
  - **Transcodificación:** en curso al cierre de esta nota (1131 archivos reales; ~7 fallos por clips corruptos/dimensiones mínimas a reintentar tras el lote); symlinks relativos ya aplicados por archivo. Al terminar se verifica el proyecto de Resolve.

- **Codecs Resolve Free Linux + CiszukoAntony convertido (23 dic 2026):**
  - Investigación: PDF oficial Blackmagic *DaVinci Resolve 21.1 Supported Formats and Codecs* (Rocky Linux): H.264/H.265 decodificación **Studio only**; AAC decode `–`; MP3 CBR sí; GoPro CineForm sí (YUV 10-bit/RGB 16-bit); DNxHR/ProRes/FFV1/MPEG-4/VP8-VP9 sí; ALAC/PCM en MOV sí. ArchWiki confirma que Free Linux no decodifica/encodea H.264/H.265/AAC y recomienda transcodificar a DNxHR+ALAC (o MPEG-4 Part 2+ALAC en MP4, lossy). No hay plugin legítimo de decode H.264/H.265 para Free (Blackmagic deshabilita input plugins; AAC bridge de terceros solo Studio). No se puede "forzar" Free Linux a leer los originales.
  - `projects/ciszukoantony`: 44 videos (5,25 GB) convertidos a **DNxHR LB 4:2:2 + ALAC** (`-ibias 2`), salida en `_resolve_dnxhr/<nombre>.resolve.mov` y symlink relativo en la ruta original (44/44 resuelven a `dnxhd`, 6,62 GB; originales en `/mnt/CiscoData1/DaVinci Resolve/Resolve_originals_repo_ciszukoantony`, 4,9 GB). Motivo: los `.mov` eran CineForm `gbrap12le` 12-bit RGB + MP3 y los `.mp4` mezclaban CineForm/H.264 + AAC; Resolve cargó `libCFHDDecoder` pero falló con H.264/AAC y crasheó (Signal 11 en Fairlight) al cargar el lote. Script `scripts/resolve-linux-ciszukoantony-media.py` con guardia de disco.
  - Lote memes/VODs: terminó con 1121 OK + VOD activo omitido + **10 pendientes de reintento** (7 memes y 3 VODs OBS fallidos por `put_bits` del encoder dnxhd de ffmpeg 9; corregido con `-ibias 2`). `scripts/resolve-linux-retry-failed.py` listo para reintentar (resumible, con guardia de disco: 12 GiB + 1,35× estimado + 8 GiB; espacio libre actual 44 GB). No ejecutado aún.
  - **Visualizador nativo:** `/mnt/CiscoData2/Davinci Resolve/AudioVisualizer/` (3 `.comp`: Barras/Agujas/Relleno + `convertir_a_wav.sh` + `demo_espectro.wav` + README) sobre `AudioWaveform.fuse` v2.0; uso en Media Pool → Importar medios → elegir `.comp` → timeline → Fusion → AudioWaveform1 → Wave File WAV. Reactor eliminado.
  - **VirtualBox/W11:** MOK pendiente (`MokNew` + MokAuth listos; contraseña temporal solo en `/mnt/CiscoData1/VMs/REVISAR_VIRTUALBOX.txt`); reiniciar y confirmar MOK Manager. `WindowsTiny11` tiene ISO tiny11 adjunta y orden Floppy/DVD/Disco: para arrancar Windows instalado retirar ISO y poner disco primero; si falla boot, recuperar con `bcdboot C:\Windows /s S: /f UEFI` desde símbolo del sistema de recuperación.

## Historial — Sesión 23 dic 2026 (cierre: red, VMs, Ventoy, conversión y limpieza)

- **Red/WiFi:** cambio a `garcia_5G` (5 GHz) con prioridad 100 y `garcia` 2.4 GHz como respaldo; powersave off; DNS router 192.168.1.1 + fallback 1.0.0.1/8.8.8.8 en NetworkManager y systemd-resolved; BBR+`fq`, buffers 16 MB y tuning TCP en `/etc/sysctl.d/99-ciszu-net.conf`; config NM de respaldo en `/root/nm-backup-20261223`. Señal 5 GHz débil (-81 dBm), Ethernet sin cable; descargas ahora de una ISO a la vez.
- **VirtualBox/VMs:** limpieza de VMs viejas (WindowsTiny11, GPartedLive) y de distros descartadas (EndlessOS, Tails, SugarOnAStick, RaspberryPiOS); solo `ArchLinux` y `KaliLinux` en `/mnt/CiscoData1/VMs/` (carpetas Linux duplicadas eliminadas), defaultMachineFolder actualizado, ISOs verificadas adjuntas. MOK pendiente de reinicio.
- **Ventoy/USB:** GParted, StressLinux y tiny11 eliminados sin backups; SystemRescue 13.04, Slax 2026.13, Tails 7.19.1 (firma OpenPGP OK) y Nano11 (2.43 GiB, SHA256 OK, reemplazo de tiny11) verificados y copiados; `ventoy.json` con alias de los 4; USB 6.04 GiB usados/1.28 GB libres. Alternativa más liviana a tiny11: Nano11/Tiny11 IoT LTSC Extreme (2.4–2.5 GiB).
- **Conversión:** retry final `{'ok': 3}` (3 VODs + 7 memes); 3 VODs nuevos verificados `dnxhd` 720p59.94 con symlinks y originales respaldados; sin temporales; FFmpeg parcheado local en `.opencode/temp/ffmpeg-patched/ffmpeg`, scripts con `-ibias 0`.
- **Pendientes:** StressLinux/Tails en USB (requiere USB mayor o decisión), aclarar ruta de “carpeta OS” para shortcut, MOK/reboot. Sin commits ni push.

## Historial — Sesión 24 dic 2026 (cierre: disco, arranque, VirtualBox y Ventoy 1.1.19)

- **Particiones/arranque:** eliminadas particiones residuales; NTFS de Windows reducido a 147,731,775,488 bytes (~137.6 GiB, ~10 GiB libres en C:) conservando PARTUUID; añadida `sda5` (44.4 GiB) como segundo dispositivo del btrfs de Fedora (`sda4`+`sda5`, 84 GB totales, ~46 GB libres) y regenerado initramfs (`dracut`). BCD de Windows recreado y `bootmgfw.efi` actualizado en la ESP; Windows 11 arrancó correctamente.
- **VirtualBox/MOK:** la MOK de akmods ya estaba inscrita en `MokList` junto a la CA de Ventoy (no había `MokNew`). Corregido `vboxdrv` recompresando los `.ko.xz` con CRC32/dict=1MiB, `depmod` y blacklist de `kvm_intel` en CPU AMD; `vboxdrv.service` activo y `VBoxManage` 7.2.22 operativo. VMs restantes: `ArchLinux` y `KaliLinux`.
- **Ventoy/USB:** actualizado Ventoy del USB de 1.1.18 a 1.1.19 (upgrade no destructivo; ISOs y `ventoy.json` intactos; paquete guardado en `/mnt/CiscoData2/Installed Programs/ventoy-1.1.19`). Causa del fallo de SystemRescue: regresión de modo GRUB2 introducida en 1.1.18 y corregida en 1.1.19. Verificado en QEMU UEFI: SystemRescue 13.04 arranca en modo normal hasta `Welcome to SystemRescue 13.04` montando `/dev/disk/by-label/RESCUE1304`.
- **ISOs/decisiones:** Nano11 es solo instalador y queda guardado en `/mnt/CiscoData1/ISOs/nano11-v1.iso`; Tails 7.19.1 y Slax 2026.13 funcionan. Hiren's BootCD PE v2.0.2 (Win11 PE, 4,561,305,600 bytes) no cabe en el USB de 8 GB junto a Tails+SystemRescue (faltan ~673 MB; ni quitando Slax cabe); opción de USB 16 GB o Hiren's v1.0.7 (Win10 PE, ~3.29 GB) pendiente de decisión.
- **Pendientes:** reprobar SystemRescue en el USB físico; decidir Hiren's/Slax; VMs ArchLinux y KaliLinux sin iniciar; confirmar `chkdsk C: /f` y `powercfg /h off` en Windows. Sin commits ni push.

## Pendientes recordados por Ciszuko — 24 dic 2026

1. Entrar a Windows 11 para verificar que funciona tras los cambios de particiones.
2. Cuando estén todas las OS en Ventoy, probar las que faltan.
3. En VirtualBox, la única VM a probar es **Kali** (actualmente en instalación, complicada por fallas de internet).
4. DaVinci: intercambiar los videos de `media` de CiszukoAntony que son QuickTime con alpha a un códec compatible (ProRes 4444) para que se vea bien el alpha en Linux.
5. Los `.comp` de los audiovisualizadores importados en DaVinci no hicieron nada; revisar/arreglar.
6. Iniciar sesión en Bedrock, instalar Minecraft Bedrock y Java si hace falta, y probarlos.
7. Instalar Fortnite: el launcher dio error de permisos y ahora se cierra solo (bug de Epic Games); instalar y probar.
8. Eliminar el TXT de pendientes de Fedora y seguir con el desarrollo de CiszuNetwork.
9. Terminar el USB: Hiren’s v1.0.7 + Puppy Linux TrixiePup64 Retro (descargas en curso), verificar hashes, copiar a Ventoy, quitar Slax, actualizar `ventoy.json` y `PENDIENTES_USB.txt`.

- **Actualización 24 dic 2026 ~04:00:** media de `projects/ciszukoantony/content/media` intercambiada a **ProRes 4444 con alpha** (`yuva444p12le`): `Sublike1.mov`, `Sublike2.mov`, `facebook.mov`, `instagram.mov`, `search.mov`, `share.mov`, `twitch.mov`, `twitter.mov`, `youtube.mov`, `yt1.mov`, `yt2.mov` y restaurado `dalelike.mov`; duración/fps/frames/alpha verificados contra los originales QuickTime/CineForm. Copia de los DNxHR anteriores en `/mnt/CiscoData1/DaVinci Resolve/backup-dnxhr-media-ciszukoantony-20261224/`. Resolve sigue abierto: hay que reiniciarlo/recargar el proyecto para ver el nuevo alpha (los originales son premultiplicados; en Clip Attributes usar Alpha Mode `Premultiplied`).
- **Epic Games Launcher (24 dic 2026 ~04:15):** causa del error de permisos: Flatpak `com.epicgames.launcher` no tenía acceso a `~/.local/share/fonts` ni a carpetas de juegos, y Fortnite tenía una ruta de portal Flatpak caducada (`/run/user/1000/doc/.../Fortnite/Fortnite`). Añadidos permisos persistentes `flatpak override --user --filesystem=/mnt/CiscoData1/Games:create --filesystem="/mnt/CiscoData2/Installed Games:create" --filesystem="$HOME/Games:create"`; `defaultInstallDir` cambiado a `/mnt/CiscoData1/Games` (102 GB libres). Verificada escritura dentro del sandbox y arranque del launcher 20 s sin cierre; entrada fantasma de Fortnite eliminada. Nota: el launcher intercepta Fortnite en Linux con aviso de EAC (Easy Anti-Cheat); puede bloquear la ejecución online.
- **USB FINALIZADO (24 dic 2026 04:50):** USB Ventoy 1.1.19 con **SystemRescue 13.04**, **Hiren's BootCD PE v1.0.7 (Win10 PE)**, **Tails 7.19.1** y **Puppy Linux TrixiePup64 Retro**; Nano11 y Slax eliminados del USB (conservados en `/mnt/CiscoData1/ISOs`). Hiren reparado parcheando 1 bloque de 2 MiB desde el torrent de Archive.org; MD5/SHA1/SHA256 y SHA512 de Puppy verificados también en el USB. `ventoy.json` actualizado con 4 alias/tips; `PENDIENTES_USB.txt` guardado; 142 MB libres. USB desmontado y listo para reiniciar/probar.
- **Kali VM (24 dic 2026 ~14:21):** descargado y verificado SHA256 el ISO offline `kali-linux-2026.4-installer-amd64.iso` (4,912,717,824 bytes, hash `d5adef…da56e`). VM `Kali LInux` apuntando al ISO offline (SATA puerto 1) con el mismo disco `KaliLinux.vdi` (sin respaldo ni disco nuevo), DVD primero en arranque; VM arrancada en menú **Kali Linux installer menu (UEFI mode)**. Instalación pendiente de elegir Graphical install y XFCE por defecto.
- **Fix USB Secure Boot (24 dic 2026 ~17:10):** SystemRescue y Puppy fallaban con Secure Boot activado (kernel unsigned; Puppy GRUB daba “you need to load the kernel first”). Añadidas entradas **F6 loopback** para SystemRescue y Puppy en `ventoy_grub.cfg`. Puppy ISO del USB renombrado a `TrixiePup64-Retro-2509-261203_VTGRUB2.iso` y parcheado en sus dos `/grub.cfg` con `img_dev=4E21-0000 img_loop=/...iso`; alias/tips actualizados. Verificado en QEMU que ambos arrancan por loopback y Puppy desde la lista principal. PENDIENTE: probar en hardware físico; si SystemRescue falla aún por Secure Boot, usar entrada F6 o desactivar Secure Boot.


## Historial — Sesión 24 dic 2026 (cierre: USB Ventoy unificado, Puppy Secure Boot, monitores Fedora)

- **USB Ventoy listo para reiniciar/probar:** menú único en `ventoy_grub.cfg` (sin Esc/Volver, sin “loopback”) con Fedora 45, Windows 11, SystemRescue 13.04, Hiren's BootCD PE v1.0.7, Tails 7.19.1 y TrixiePup64 Retro 2509; QEMU UEFI verificado; Hiren/Tails con submenú de modo Normal por defecto (timeout 3 s); `PENDIENTES_USB.txt` actualizado; USB sincronizado y desmontado.
- **Puppy Linux:** input muerto y aviso de swap zram causados por lockdown EFI de Secure Boot bloqueando módulos sin firmar (`evdev.ko`, `zram.ko`, `amdgpu.ko`); requiere Secure Boot desactivado en BIOS para funcionar completo. SystemRescue loopback sí funciona con Secure Boot activo.
- **Monitor Fedora:** `ciszu-monitor-wake-guard` ampliado para reaplicar ambos monitores al inicio de KWin (arreglo de pantalla principal sin imagen al arrancar) y conservar el toggle de `DVI-D-1` al desbloquear/reanudar; probado reiniciando servicio el 24 dic 19:51 con ambos monitores `enabled`, DPMS On y posiciones correctas; se ejecuta al iniciar Fedora.
- **DaVinci `Youtube Videos` (completado 25 dic 2026 00:14):** relinkeados los 5 clips activos (`share.mov`, `Sublike1.mov`, `yt1.mov`, `yt2.mov`, `search.mov`) a **Apple ProRes 4444** (`ap4h`) con `Alpha mode = Premultiplied`, `Online`, guardado y Resolve cerrado; verificado en `BtVideoInfo.Clip`.
- **Estado:** sin commits ni push; `TODO.md` sin tocar; Resolve/QEMU/ydotoold cerrados; USB desmontado.


## Compactación de sesión — 24 dic 2026 (foco: DaVinci Resolve + Ciszu Network)

- **Foco activo:** solo DaVinci Resolve y Ciszu Network; juegos/USB/pruebas de OS quedan en pausa o a cargo del usuario.
- **DaVinci:** 12 medios de CiszukoAntony convertidos y verificados a ProRes 4444 alpha (backup DNxHR en `/mnt/CiscoData1/DaVinci Resolve/backup-dnxhr-media-ciszukoantony-20261224/`). `Youtube Videos` relinkeado el 25 dic 2026 00:14: los 5 clips activos (`share.mov`, `Sublike1.mov`, `yt1.mov`, `yt2.mov`, `search.mov`) quedaron Apple ProRes 4444 (`ap4h`) con `Alpha mode = Premultiplied`, guardado y verificado en DB; `.comp` de audiovisualizadores pendientes.
- **Ciszu Network:** `main` en `d7bb611e`, 44 rutas locales modificadas/untracked sin commit ni push; no tocadas en esta revisión. Ecosistema en producción: 4 webs, bot 24/7, CiszuPy, CDN y routing multi-PaaS operativo (15/15 hostnames, raíces con 301 Netlify/redirect.pizza); Netlify backend deshabilitado hasta deploy. `TODO.md` con 3 pendientes sin marcar (devcon, URL Forwarding ya resuelto en infra pero no marcado, proxy combinado); otros pendientes: Sentry token, claves reCAPTCHA clásicas de CiszukoAntony, callback GitHub OAuth App, `ciszu.com`, deploy Netlify. `TODO.md` sin editar.
- **Limpieza:** eliminados temporales propios en `/tmp/opencode` y crash dump; sin procesos Resolve/QEMU/ydotoold; USB desmontado; `.opencode/temp` (695 MB) se conserva intacto por contener backups y herramientas del proyecto; disco libre: `/` 23 GB, CiscoData1 78 GB, CiscoData2 24 GB. Sin commits ni push.

## Historial — Sesión 25 dic 2026 (juegos Flatpak, iconos GTK, Minecraft y actualización Fedora)

- **Epic Games Launcher + Minecraft Launcher (diálogos de archivo/carpeta):** ambos cerraban por el tema de iconos `Tela-Sistema-Breeze` (symlinks absolutos inválidos dentro de Flatpak → `Gtk:ERROR: gtkiconhelper.c:495: assertion failed` al cargar `image-missing.svg`). Reparado el tema: 19.277 symlinks internos relativos, 21.041 archivos de `breeze-dark` copiados como archivos reales y `apps/` restaurado; verificado dentro del sandbox Flatpak. No se modificaron las apps ni sus permisos de Game dirs.
- **Minecraft Java (mundos de Windows):** fallo `InvalidPathException` con `§aOneblock §2Original §rv3_4_0` por `LC_ALL=C` en el override del Flatpak; cambiado a `LC_ALL=C.UTF-8` y verificado `sun.jnu.encoding=UTF-8` en el JRE. Los demás mundos no presentan rutas no ASCII.
- **Fedora update:** detenido `plasma-discover` colgado; deshabilitado Copr `zeno/scrcpy` (404); ejecutando `dnf5 upgrade` (483 paquetes, 2 GiB; kernel 7.3.10 ya instalado en transacción anterior). Red en `garcia` 2.4 GHz (-69/-72 dBm, RX 26 Mbit/s).
- **Monitores:** guard arreglado para exportar `WAYLAND_DISPLAY`; servicio activo; coredumps de `kscreen-doctor` limpiados (4,1 GB liberados en `/`).
- **Sin cambios en Ciszu Network:** `main` sigue en `d7bb611e`, 44 rutas locales sin commit/push; `TODO.md` intacto.

## Historial — Sesión 25 dic 2026 (continuación: comps, titlebar Resolve, monitores y actualización)

- **AudioVisualizer:** corregidos los 3 `.comp` a `Fuse.AudioWaveformWork` (ID real del Fuse v2.0; `AudioWaveform` no existe como tipo y por eso la importación no hacía nada) y README con el flujo correcto (Nuevo Fusion Composition → página Fusion → Archivo > Importar Composición de Fusion; no arrastrar al Media Pool). Pendiente de prueba visual de Ciszuko.
- **Resolve titlebar:** regla KWin creada y aplicada en vivo (`noborder=false`, `noborderrule=2`, `wmclass=resolve`); frame extents 4,4,23,6 presentes en la ventana abierta.
- **Guard de monitores:** reescrito sin `output.disable`/`enable`; mismo modo + DPMS on + reposición solo si hace falta; marcador de inicio por sesión; probado sin modificar `plasma-org.kde.plasma.desktop-appletsrc`.
- **Fedora:** actualización grande completada (976 ops, kernel 7.3.10 instalado; reiniciar para bootearlo; quedan actualizaciones menores 7.3.11 opcionales). Sin commits ni push; `TODO.md` intacto.

## Historial — Sesión 25 dic 2026 (continuación: Fuse Visualizador Musical)

- **AudioVisualizer:** creado Fuse propio `CiszuMusicVisualizer.fuse` (nombre **Visualizador Musical**) que replica el anillo circular de onda (gradiente/arcoíris, rotación, grosor, radio, amplitud) y la cuadrícula de puntos FFT inferior de los videos/Filmora de Musicboard (`Audio_Visualization_16` + `audio_visualization_05`). Plantilla de efecto Edición en `Templates/Edit/Effects/Ciszu/VisualizadorMusical.setting` con miniatura; README actualizado con pasos y presets. AudioWaveform.fuse parcheado en los dos `last_display_data[i]` nulos; `.comp` antiguos movidos a `backup/comps-legacy/`. Pendiente: reiniciar Resolve y probar el efecto en un clip.
- **Fedora updates:** completada también la segunda tanda (550 MiB, kernel 7.3.11 y git/kde-settings/qt-settings); `dnf5 check-update` limpio. Sin commits ni push; `TODO.md` intacto.

## Historial — Sesión 25 dic 2026 (Fortnite en menú de programas)

- **Fortnite (Epic Flatpak):** instalado completo (90 GB) en `/mnt/CiscoData1/EpicGames/Fortnite`; no aparecía en el menú porque la instalación se hizo con `create_shortcut=false` y el Flatpak no crea entradas de menú. Creados `~/.local/bin/fortnite-epic` (deep link `com.epicgames.launcher://apps/fn%3A4fe75bbc5a674f4f9b356b5c90567da5%3AFortnite?action=launch&silent=true` vía `flatpak run`), `~/.local/share/applications/fortnite.desktop` con icono `fortnite.svg` en hicolor y menú KDE reconstruido. Pendiente de probar el lanzamiento; EAC de Fortnite puede bloquear juego en Linux/Proton.

## Historial — Sesión 25 dic 2026 (fix Fuse Visualizador Musical)

- **Fix `CiszuMusicVisualizer.fuse`:** eliminado `INP_Default` string del FileControl `WaveFile` (causaba `bad argument #3 to 'func'` en `Create()` y dejaba el nodo sin controles); añadido filtro WAV como AudioWaveform. Probado Create/Process con harness mock LuaJIT (30 inputs, render sin errores). Requiere reiniciar Resolve y recrear el nodo `VisualizadorMusical1`. Preview en `AudioVisualizer/preview_visualizador.png`.

## Historial — Sesión 25 dic 2026 (Magic Music Visuals eliminado; alternativas nativas)

- **Magic Music Visuals:** demo oficial instalado solo con Flatpak Wine para prueba, pero descartado y eliminado completamente por no ser nativo de Linux (Windows/macOS). Limpiados prefijos Wine, instalador y overrides. Alternativas nativas recomendadas: Resolve/Fusion (ya instalado, Fuse corregido), Blender, Processing/Hydra, FFmpeg, OBS Studio, Kdenlive/Natron. Sin commits ni push.

## Historial — Sesión 25 dic 2026 (fix SourceTool Visualizador Musical)

- **Fuse convertido a CT_SourceTool:** antes requería imagen de entrada y sin MediaIn conectado no generaba frames (`MediaOut` vacío). Ahora genera su propia imagen RGBA transparente del tamaño del comp (1920x1080 etc.) y se conecta directo a MediaOut, o vía Merge sobre portada. Plantilla Edit actualizada con Merge. Validado con harness mock LuaJIT (29 inputs, 49 draw calls, OutImage.Set 1920x1080). Pendiente: reiniciar Resolve, borrar nodo viejo y agregar `Visualizador Musical` nuevo.

## Historial — Sesión 25 dic 2026 (Visualizador Musical v2 GPU)

- **Fuse v2 GPU:** reescrito `CiszuMusicVisualizer.fuse` con kernel DCTL (`DVIPComputeNode`) para anillo + puntos en un pase: antialias, gradiente suave por píxel/arcoíris, FFT counts[64], textura WAV 512x2, `LoopAudio` default 1. Corrige dots invisibles, bandas del gradiente y falta de animación (demo 12 s vs timeline 1901 frames). Validado Lua (luajit + mock harness) y kernel con g++ syntax check. Pendiente: reiniciar Resolve, recrear nodo y probar.

## Historial — Sesión 25 dic 2026 (CiszuMods + Ciszu DRSV oficial)

- **CiszuMods registrado en CiszuNetwork:** alta en `projects.ts` (`id: ciszumods`, categorías Mods/Plugins/Herramientas), `PROJECT_SECTIONS`, Navbar, Footer, `sitemap.ts` y layout de proyectos; páginas `/projects/ciszumods` y `/projects/ciszumods/davinci-plugins/ciszu-drsv` con i18n ES/EN. Assets en `projects/ciszumods/content/` (añadido a `scripts/upload-cdn.js`).
- **Ciszu DRSV 1.0.0 (CiszuMods → DaVinci Plugins):** proyecto en `projects/ciszumods/davinci-plugins/ciszu-drsv/` con Fuse `CiszuDRSV.fuse` (ID `CiszuDRSV`, créditos/metadatos Ciszu Network), plantilla Edit `Ciszu/CiszuDRSV.setting + .png`, instaladores `install.sh`/`install.ps1`, extras `ciszu-drsv-convert` y `ciszu_drsv_fit.py`, README, LICENSE MIT, metadata.json, artwork y audios de prueba (`demo_espectro.wav`; `demo_pulso.wav/.flac/.m4a`).
- **Funciones nuevas:** capas de anillo/dots (hasta 4), rainbow dots activado por defecto, bounce global y por elemento, logo interior, Background/Cover con dim o transparencia, marca de agua centrada "CISZU NETWORK" en GPU, Live Level para Fairlight Animator, WAV nativo PCM 8/16/24/32-bit + float 32-bit y conversión automática MP3/FLAC/OGG/M4A/AAC/OPUS/WMA con ffmpeg si `io.popen` está disponible.
- **Paquetes/web:** `extras/build-package.sh` genera `.drfx` (plantilla) y `.tar.gz` completo; copias descargables + audios en `projects/ciszu/website/public/ciszumods/`. La página del subproyecto incluye botones de descarga, reproductores de audio, instalación paso a paso, controles y créditos.
- **Audio y duración:** documentado que un Fuse no emite audio ni lee muestras del timeline (agregar pista de audio; fallback Live Level con Fairlight Animator) y que la duración se ajusta con `ciszu_drsv_fit.py` (`TimelineItem.SetEnd` + `WaveFile`).
- **Instalación local:** `install.sh` instaló Fuse + plantilla + extras en `~/.local/share/DaVinciResolve/Fusion/` y respaldó/retiró `CiszuMusicVisualizer`/`Visualizador Musical`; requiere reiniciar Resolve. Validación: LuaJIT+mock (WAV/FLAC/M4A/24-bit/float/live), `g++ -fsyntax-only`, `tsc`, ESLint y dev server (HTTP 200 en páginas y descargas). Sin commits ni push.

## Historial — Sesión 25 dic 2026 (Ciszu DRSV 2.0: capas, tipos, presets y audio timeline)

- **Ciszu DRSV 2.0.0:** Fuse reescrito con 4 capas visuales independientes (Capa 1 = círculo activo por defecto; Capas 2-4 opcionales), 10 tipos (Circle, Bars, Triangles, Squares, Graph, Line, Dots, Radial Bars, Point, Text), Sharpness 0-1, colores/rainbow/bounce/rotación/onda propios por capa y bounce global.
- **Fondo/Logo y Flash/Pulse:** fondo y logo por archivo (`Clip` + fallback ffmpeg) o entradas de imagen, con opacity, size, stretch X/Y, offset, rotation, bounce, tint y dim; opción transparente; Flash por umbral de bounce (color, potencia, opacidad, Add/Screen/Alpha/Overlay, contraste) y Pulse (saturación, contraste, hue).
- **Audio de timeline:** modo `Audio: Auto Timeline` que lee `~/.cache/ciszu-drsv/current.txt`; script `Workspace > Scripts > Ciszu DRSV - Sync Timeline` (`extras/ciszu_drsv_fit.py`) extrae/mezcla el audio de la pista de la timeline con ffmpeg a caché, apunta `current.txt`, deja los nodos en Auto Timeline y ajusta la duración con `TimelineItem.SetEnd`.
- **Presets y ayuda:** 8 presets integrados (Default, Trap Nation, NCS, Neon Radial, Trapcode, Classic Bars, Oscilloscope, Neon Pulse, Minimal Text) + guardar/cargar presets con nombre en `~/.config/ciszu-drsv/presets.txt`; panel de ayuda/créditos en el Inspector; inicializador de presets y combos.
- **Distribución:** plantillas `Templates/Edit/Effects/Ciszu`, `Templates/Edit/Generators/Ciszu` y `Templates/Fusion/Tools/Ciszu`, `.drfx` con Efecto+Generador+Fusion, `.tar.gz` 2.0.0, instaladores actualizados (`Scripts/Utility/Ciszu DRSV - Sync Timeline.py`), web `/projects/ciszumods/davinci-plugins/ciszu-drsv` actualizada a 2.0.0 (nuevas secciones: dónde está, 10 tipos, presets y Sync Timeline). Instalado en local y validado con LuaJIT+mock, g++ kernel, tsc, ESLint y dev server. Sin commits ni push.

## Historial — Sesión 25 dic 2026 (Ciszu DRSV 2.1: fade por elemento y fixes)

- **Ciszu DRSV 2.1.0:** Fuse ampliado a 191 inputs con fade in/out independiente por elemento (Capas 1–4, Fondo, Logo y Marca de agua): `Fade Enable` activado por defecto + `Fade In/Out Duration (s)` y `Fade In Start` / `Fade Out Start (s before end)` ajustables; curva smoothstep aplicada sobre el alpha/opacidad y duración de la canción.
- **Fix Auto Timeline:** el Fuse detecta automáticamente el proyecto/timeline activo (lee `Project.db` con `sqlite3` y extrae/mezcla audio con `ffmpeg`, caché `~/.cache/ciszu-drsv/`) y usa `current.txt` si existe; ya no depende de ejecutar el script. Script `extras/ciszu_drsv_fit.py` corregido para escribir `current.txt` aunque no haya clip Fusion y documentado como opcional (mezcla de pistas + duración).
- **Fix plantillas/UI:** plantillas regeneradas desde el spec con `NameSet = true`, `CtrlWZoom = false`, etiqueta corta `Ayuda / Créditos` y todos los controles; etiqueta `Audio: …` de estado en Fusión y errores en consola. Validado en Resolve real: generador en V2 sobre EBU Bars, anillo con forma de onda del audio de la timeline a 00:00:52:00 sin script/current.txt, checkbox Enable de Capa 1 apaga el anillo y deja la marca de agua (los cambios del Inspector sí se aplican), fade-in visible en el primer frame.
- **Empaquetado/web:** `ciszu-drsv-2.1.0.tar.gz` y `.drfx` en `dist/` y `public/ciszumods/`, Fuse/setting públicos actualizados, `metadata.json`/README/instaladores a 2.1.0, página `/projects/ciszumods/davinci-plugins/ciszu-drsv` e i18n ES/EN con fade y Auto Timeline automático, proyecto `ciszumods` y `ciszumods/README.md` actualizados. `tsc --noEmit` y ESLint OK; mock LuaJIT (fade, auto DB, presets, audio) y kernel OpenCL OK.
- **Estado local:** instalado en `~/.local/share/DaVinciResolve/Fusion/` (Fuse, plantillas, script); proyecto MusicBoard restaurado a su estado previo a las pruebas y Resolve abierto de nuevo en MusicBoard. Sin commits ni push; `TODO.md` intacto.
- **EAC/Fortnite (pendiente del usuario):** preparación EAC Linux v2 completada (helper standalone verificado, kernel args lockdown/inommu/kexec, blacklist VirtualBox, MOKs de Ventoy y `ciszupc` encolados). Falta reiniciar, confirmar borrado en MOK Manager (contraseña `eacmok2026`), activar Secure Boot/TPM 2.0/IOMMU en UEFI y ejecutar `eac-status`; Secure Boot sigue `disabled`.

## Historial — Sesión 25 dic 2026 (Ciszu DRSV 2.2 + EAC Fortnite + autonomía escritorio)

- **Ciszu DRSV 2.2.0 (Fuse 237 inputs):** `CircleSmooth` (0–1, def. 0.55) y `CircleFolds` (2–128, def. 16) con onda elástica/interpolación suave; rotación continua por coordenadas para todos los tipos + `BgRot` + `WatermarkRotation`; fades con enables separados (`*FadeInEnable`/`*FadeOutEnable`) en Watermark, Fondo, Logo, Capas 1–4 y Pulse; `Pulse` rediseñado (`PulseOpacity` 0.35, `PulseBlend` Screen por defecto, colores cíclicos, `PulseOnBg/Logo/Watermark/L1..4`, fades propios) + viñeta (`VignetteEnable/Strength/Size/Feather/Pulse`); fondo rotación + `BgBlur` (bokeh 12+1 muestras) + bounce opcional; bounds ampliados (`MAX_COLS=128`, `bands[128]`, count 128, rows 64, Size/Fill/Span/Stretch 1000, Thickness 100); `BgFile`/`LogoFile` con `FC_ClipBrowse=false`; UI dinámica con `NotifyChanged` + `IC_Visible`/`INP_Disabled` (hijos desactivados con padre off, opciones ocultas por tipo de capa).
- **Validación DRSV 2.2:** LuaJIT sintaxis OK; mock completo (237 inputs, defaults, fades independientes, pulse por elemento, viñeta, reglas de visibilidad/disable) OK; kernel OpenCL compilado (`build err 0`); `tsc --noEmit` OK. En Resolve real con proyecto nuevo `DRSV22Test`: MacroOperator 237 inputs, plantillas v2.2 cargan, habilita/deshabilita controles de forma dinámica y al cambiar tipo Circle→Dots aparecen Count/Rows/Span y se ocultan Circle Smooth/Folds/Thickness/Wave; pendiente prueba visual/UI del usuario (selectores de archivo y render de nuevas opciones).
- **Empaquetado/web:** plantillas `.setting` 2.2 regeneradas (Effects/Generators/Fusion) con 235 InstanceInput + Background; parches de `metadata.json`, README, instaladores, build-package (2.2.0), página DRSV/layout/i18n ES/EN/`projects.ts` (237 parámetros, features 2.2), paquetes `ciszu-drsv-2.2.0.{tar.gz,drfx}` en `dist/` y `public/ciszumods/`, Fuse/setting/png públicos actualizados; instalado en `~/.local/share/DaVinciResolve/Fusion/` y Resolve relanzado con 2.2 final. `MusicBoard` restaurado desde backup pre-pruebas (se había insertado un clip de prueba durante la verificación); proyecto `DRSV22Test` conservado para pruebas. Sin commits ni push; `TODO.md` intacto.
- **Fortnite/EAC:** override `flatpak override --user --filesystem=/sys:ro com.epicgames.launcher` aplicado y verificado dentro del sandbox (`lockdown=integrity`, BTF, efivars, lsm con bpf); con Epic Launcher relanzado el log muestra `EAC readiness checked: 0 failing ([])` (antes `[SecureBoot, Btf]`). El error 206 restante («Secure Boot keys not among supported Linux distributions») se debe a que el USB Ventoy estaba primero en `BootOrder`: cada arranque intentaba Ventoy (shim/grub con certificado Rocky Linux) y dejaba una autoridad extra en PCR7; `efibootmgr -o 0002,0003,0000,0004` deja Fedora primero y Ventoy al final (accesible por menú F12). **Pendiente del usuario: reiniciar** para arrancar limpio y relanzar Fortnite; si persiste revisar log TPM PCR7. `eac-status` sigue todo `[OK]`; Secure Boot `enabled`.
- **Autonomía de escritorio:** instalados `tesseract` + `tesseract-langpack-spa`, `xclip`, `scrot`, `tpm2-tools`, `sbsigntools` (ya estaban `xdotool`, `wl-copy`, `xsel`, `wtype`, `ydotool`, ImageMagick, `python3-pyatspi`, `at-spi2-core`); creada skill local `.opencode/skills/desktop-control/SKILL.md` con flujo verificado de capturas/OCR/portapapeles xdotool/AT-SPI y notas de Resolve/consola Lua. Guía EAC actualizada con diagnóstico Ventoy/PCR7 en `/home/ciszuko/eac-migration/README-FORTNITE.md`.

## Historial — Sesión 25 dic 2026 (Ciszu DRSV 2.3: rotación opcional, círculo irrompible, máscara circular de logo y Auto Timeline corregido)

- **Ciszu DRSV 2.3.0 (248 inputs):** nuevos `L1..L4RotationEnable`, `BgRotEnable`, `LogoRotEnable`, `WatermarkRotationEnable` (checkbox `Rotation: Enable`, default 0; velocidad default 0.04 turns/s pero se ignora si el enable está apagado; controles de velocidad deshabilitados en UI hasta activar). Presets con rotación activan su enable; preset Default arranca sin rotación.
- **Círculo irrompible:** corregido signo de `vm_atan2` en el cuadrante izquierdo (causaba discontinuidad/rotura del anillo) y acotados `waveAmp` (≤42% del radio) y `wobAmp` (≤15%) en el kernel para que la curva radial nunca cruce el centro; muestreo periódico sin costura en ±π.
- **Auto Timeline corregido:** `find_project_db` usa `.recentprojects` para el proyecto activo; SQL resta `MIN(Start)` de la timeline para obtener offsets relativos (Resolve guarda Start absoluto p. ej. 86400 por timecode 01:00:00:00; antes generaba delays de 1 h); `Audio: Auto Timeline` prioriza la BD en vivo sobre `current.txt` y filtra clips cuyo archivo no existe. Validado el SQL sobre `DRSV22Test.db` (T22 → start relativo 0).
- **Logo máscara circular + rodeo:** `LogoCircleMask`, `LogoCircleFeather`, `LogoRingEnable` (`Ring / Rodeo`), `LogoRingWidth`; recorte circular en coordenadas de pantalla (círculo real incluso con logo rectangular), aro con tinte, pulse, bounce, opacidad, fades y rotación; reglas de UI dinámica para enable de rotación, máscara y aro.
- **Código dentro del proyecto:** plantillas regeneradas con `tools/gen_templates.py` (script persistente en el proyecto); `tools/` incluido en `.tar.gz`; plantillas Effects/Generators con 246/245 InstanceInput (248 inputs totales contando Background/Logo); README/metadata/instaladores/build-package/docs/`projects/ciszumods/README.md`/`docs/README.md`/página web/i18n ES-EN/`projects.ts`/layout actualizados a 2.3.0; paquetes `ciszu-drsv-2.3.0.{tar.gz,drfx}` en `dist/` y `public/ciszumods/` (versiones anteriores retiradas de public), Fuse/setting/png públicos actualizados. Validación estática: LuaJIT OK, kernel OpenCL `build err 0`, referencias de plantillas completas. Sin commits/push; `TODO.md` intacto. Pendiente: pruebas funcionales del usuario.

## Historial — Sesión 26 dic 2026 (Paridad W11 en Fedora: skills, MCP, LSP y voz)

- **Skills/comandos:** 35 skills (`~/.config/opencode/skills` y `~/.agents/skills`) y 29 comandos (`~/.config/opencode/commands` → `.opencode/command`); `shared/opencode/install.sh` actualizado para enlazar comandos.
- **MCP:** 12 servidores en `shared/opencode/opencode.json` (local ignorado): 6 locales conectados (markitdown, playwright, chrome-devtools, next-devtools, mongodb y github oficial v2.4.2 vía `github-mcp-opencode` con token en `~/.config/ciszu/secrets.env`) y cloudflare (`https://mcp.cloudflare.com/mcp`) conectado; remotos con OAuth: supabase, figma, notion (`https://mcp.notion.com/mcp`), huggingface y stripe (`opencode mcp auth <nombre>`). OAuth remoto de GitHub falla por falta de DCR. Binarios en `~/.local/share/ciszu-mcp/` + `~/.local/bin/`; markitdown-mcp vía uv tool Python 3.12; Chromium `/usr/bin/chromium-browser`.
- **LSP:** `typescript-language-server`, `tsc`, `vscode-{json,eslint,css,html}-language-server`, `yaml-language-server`, `bash-language-server`, `tailwindcss-language-server`, `pyright`, `pyright-langserver`, `docker-langserver`, `lua-language-server`, `rust-analyzer`, `clangd` (sistema) y `ruff server` en `~/.local/share/ciszu-lsp`/`~/.local/bin`; OpenCode V2 sigue sin LSP; VS Code 218 extensiones.
- **Voz:** `sox`, `ffmpeg`; `whisper-cli` compilado (whisper.cpp 1.9.6-dev) en `~/.local/bin/whisper-cli`; modelo `~/.local/share/whisper-cpp/ggml-large-v3-turbo-q5_0.bin` (574 MB); `piper-tts 1.9.2` con Python 3.12 y 5 voces en `~/.local/share/piper-voices/`; `lib/llm-client.js` lee también `~/.config/ciszu/secrets.env`; probado Piper TTS y Whisper STT.
- **Docs:** `shared/opencode/README.md`, `shared/opencode/install.sh`, `AGENTS.md` §6.8, `MODELS_SKILLS_SYSTEM.md`, `MCP_PROTOCOLS.md` §2.2, `LSP_PROTOCOLS.md` §2.2, `OPENCODE_SYSTEM.md`, `LINUX_SYSTEM.md` §5/§10 y `AGENT_LINUX_SETUP_RESULT.md` §12 actualizados. Sin commit/push; `TODO.md` intacto.


## Historial — Sesión 26 dic 2026 (Auditoría y configuración de cuentas: Notion, Supabase, Cloudflare, HuggingFace y Stripe)

- **Cuentas verificadas:** GitHub `CiszukoAntony` + org `Ciszu-Network`; Hugging Face `CiszukoAntony` + org `ciszunetwork` (admin, Space de tarjeta de organización actualizado, commit `1e19cf36`); Cloudflare cuenta `Ciszuko Antony` (Super Administrator, único miembro); Supabase org/proyecto `Ciszu Network` / `obwzzmbvkrcscqwptlqo` (`ACTIVE_HEALTHY`, Postgres 17.6); Figma `Cisco Antony Garcia M. (Ciszuko)` starter admin; Notion workspace de Cisco Antony Garcia M. (fplayersoffcial@gmail.com).
- **Notion:** hub `Centro de gestión de proyectos — Ciszu` rehecho con panel real y enlaces; bases Proyectos/Tareas/Roadmap ampliadas (Estado, Área, Responsable, Prioridad, Sitio/Repositorio, Fechas) y pobladas con 8 proyectos, 7 tareas y 7 hitos de roadmap; creada página hija `Cuentas y servicios — Ciszu Network` (`https://app.notion.com/p/442ac1ad1a7a81ebb4afc517e69737da`).
- **Supabase advisors (26 dic 2026):** inicial — seguridad: 75 INFO `rls_enabled_no_policy`, 1 WARN función SECURITY DEFINER ejecutable por anon/authenticated, 1 WARN `auth_leaked_password_protection`; performance: 62 WARN `auth_rls_initplan`, 6 WARN `multiple_permissive_policies`, 40 INFO FKs sin índice, 64 INFO índices sin uso; salud sin lints. Aplicada migración `services/supabase/migrations/20261226000001_security_advisor_fixes.sql`: `REVOKE EXECUTE` de `muzicmania.touch_multiplayer_room_from_player()` (verificado `anon/auth=false`) y consolidación de policies de `ciszunetwork.staff_members` preservando semántica; desaparecen el WARN SECURITY DEFINER y `multiple_permissive_policies`; `auth_rls_initplan` baja a 60. `password_hibp_enabled` no se pudo activar (Management API HTTP 402, requiere plan Pro); pendientes 75 INFO RLS sin policy, 40 FKs sin índice y 64 índices sin uso.
- **Cloudflare:** cuenta `15998e7d30c91f76da162eadfd6748f2`; 1 Pages (`ciszu-facade`, 15 dominios activos, último deployment OK 26 dic 03:34Z commit `72b0357e`) y 4 Workers (`ciszunetwork`, `ciszukoantony`, `muzicmania`, `ciszubot`, últimos deploys 26 dic 03:32Z); todos los dominios públicos (`ciszu.run.place`, `ciszu.work.gd`, `ciszu.linkpc.net`, workers.dev) respondieron 200 con redirects correctos; `ciszu-facade.pages.dev` devuelve 404 (fachada sin ruta raíz, esperado). DNS externo (FreeDomain/DNSExit) por diseño.
- **HuggingFace:** tarjeta de organización `ciszunetwork/README` personalizada (HTTP 200 en `huggingface.co/ciszunetwork`); modelo `CiszukoAntony/ciszuai` y dataset `CiszukoAntony/ciszuai-dataset` existentes; OAuth MCP expira 26 dic ~13:07 UTC (renovar si caduca).
- **Stripe:** cuenta conectada `acct_1U3UIkLkcGt7polo` (live) llamada `Buymeacoffee` — cuenta individual de Francisco Garcia creada el 12 ago 2026 vía Buy Me a Coffee; `charges_enabled=false`, `payouts_enabled=false`, `details_submitted=false`; URL `buymeacoffee.com/ciszukoantony` devuelve 404; balance 0 sin productos/prices/payment links/cargos. No operativa para cobros de Ciszu Network; requiere entidad/LLC, banca corporativa y KYC completo. Documentado en `PAYMENTS_SYSTEM.md` y en Notion.
- **Decisión Stripe (26 dic 2026):** Ciszuko eligió posponer Stripe hasta contar con LLC/entidad; operar con NOWPayments y Buy Me a Coffee; tarea de Stripe en Notion pasa a Backlog prioridad Baja.
- **Revisión de TODOs (26 dic 2026):** `TODO.md` de CiszuNetwork (3 abiertas: devcon, URL forwarding ya resuelto vía redirect.pizza, proxy combinado), CiszuBot (1 abierta: Top.gg; web/dashboard ya operativos vía Cloudflare), CiszuGamens (vacío; PROJECT_STATE pide CDN upload). CiszukoAntony y MuzicMania no tienen TODO.md pese a que su README lo referencia; pendientes de MuzicMania extraídos de PROJECT_STATE. Tareas espejo creadas en Notion.
- **Docs/estado:** `PAYMENTS_SYSTEM.md` v2.3.0 actualizado con diagnóstico y decisión de Stripe. Sin commit/push; `TODO.md` intacto.


## Historial — Sesión 26 dic 2026 (MuzicMania: Automod, chat temporal de salas y auditoría de chats)

- **Chat de sala temporal:** `MultiplayerLobby` rediseñado como chat de grupo/mensajería (integrantes/cupo por modo, avatares, burbujas, separadores, mensajes del sistema centrados, aviso de chat temporal); al cerrarse la sala se eliminan los mensajes vivos y el archivo conserva la evidencia.
- **Archivo atemporal:** migración `services/supabase/migrations/20261226000002_muzicmania_automod_chat_archive.sql` aplicada en Supabase: `chat_message_archive` + trigger `chat_messages_archive_row` para todos los scopes (`global`, `room`, `group`, `dm`, `blog`), incluyendo mensajes borrados/cierre de salas/grupos/usuarios; `chat_messages` admite `message_type` (`user`/`system`), `metadata` y `sender_id` nullable; backfill inicial.
- **Automod:** bot `automod` (perfil @automod, `user_roles` bot), `automod_detections` y `chat_restrictions`; listas multilingües es/en/pt/fr/it/de, normalización leetspeak/tildes/repeticiones, censura aleatoria `!$#%&*?@`, bloqueo de enlaces prohibidos; escalada primera detección = aviso/censura → mute por chat → expulsión de sala → ban temporal → ban permanente → eliminación de cuenta, según detecciones 24 h, sanciones activas 30 días y strikes; notificaciones, mensajes de sistema centrados, estado de cuenta y apelaciones; umbral de denuncias (3 denunciantes/24 h) sanciona temporalmente.
- **Filtros:** nombres/bio/enlaces sociales y registro (`service/register`), avatares/banners (firma mágica, dimensiones y re-codificación sin metadatos con `sharp`), nombres de grupos y niveles (crear/editar/publicar).
- **Staff/devcon:** `ModerationPanel` en Soporte → Panel staff, botones nuevos en perfil, `/api/moderation/action` ampliada (`warn`, `mute_chat`, `unmute_chat`, `room_kick`), `/api/moderation/automod` para detecciones/archivo, y `scripts/supportcon.js` con `automod`, `archive`, `moderate`.
- **Legal:** `rules`, `guidelines`, `terms` y `policy` actualizados (chat temporal, Automod, archivo de chats, enlaces prohibidos, perfiles/imágenes/niveles).
- **Validación:** `tsc --noEmit`, `eslint` y `build:vinext` del website OK; prueba end-to-end de Automod con usuario temporal (primera detección censura/aviso, segunda mute global 60 min) y limpieza total; trigger de archivo probado con sala/mensajes de prueba eliminados y cleanup; `next build` (legacy) falla por error preexistente `node:buffer` (`packages/utils/src/emailBranding.ts` vía `reset-password/page.tsx`). Overlay `MultiplayerGameChat` añade chat de sala durante la partida. Sin commit/push; `TODO.md` intacto.


## Historial — Sesión 26 dic 2026 (perfiles oficiales, bots y variantes de marca del ecosistema)

- **Perfiles desarrollados (4 webs):** cuentas oficiales `ciszunetwork`, `ciszubot`, `muzicmania`, `ciszukoantony`, `anticheat`/`muzicmania_anticheat` y `automod` con avatar/bio/tags en los 4 schemas. Owner con perfil completo (banner, país, idiomas, skin/frame, redes, verificado); bots con perfil básico y avatares variante del logo oficial de cada web.
- **Tags/roles:** `public.user_roles` con `owner` y `bot` en las 4 webs; `public.account_tags` con `official`/`anticheat`/`automod` (+ `cc`); `/api/profile/tags` de las 4 webs ampliado; páginas de perfil leyendo `user_roles` por web y `PublicProfileView` mostrando tags y aviso de bot.
- **Protección de bots:** migración `20261226000003_muzicmania_bot_account_guards.sql` aplicada en Supabase (helper `is_bot_account`, triggers, limpieza de follows/friends/DMs/notificaciones/badges/stats) + guardas en APIs de MuzicMania (`bot_account_restricted`) y bloqueo de edición de perfil; cuentas de testing excluidas.
- **Marca MuzicMania (26 dic 2026):** set de variantes .ai/.svg/.png/.webp de isotipo y logotipo (invertido, monocromo, combinaciones z/c) y samples con fondo; `BRAND_PLAN.md` de MuzicMania actualizado.
- **Marca CiszuBot (26 dic 2026):** variantes de logotipo .ai/.svg/.png/.webp + samples con fondo; 2 variantes IA del personaje (anticheat/automod) PNG/WebP + JSON de prompt y círculos 512×512; `BRAND_PLAN.md` de CiszuBot actualizado; originales sin modificar.
- **CDN y docs:** assets nuevos subidos a `ciszu-cdn`; `ACCOUNT_SYSTEM.md`, `ANTICHEAT_SYSTEM.md`, `PROJECT_STATE.md`/`PROJECT_HISTORY.md` de MuzicMania y CiszuBot actualizados. Validación: `tsc --noEmit`, `eslint`, `build:vinext` (4 webs), pruebas SQL de triggers y curl CDN 200. Sin commit/push; `TODO.md` intacto.


## Historial — Sesión 26 dic 2026 (continuación: Prism Overture, temas de stage, rechart y complejidad)

- **Segundo álbum Prism Overture:** 12 pistas originales en `projects/ciszugames/muzicmania/content/music/albums/prism_overture/` con estructura oficial completa (mp3/ogg/opus, cover/banner PNG+WebP, disc.svg, about/license/playlist md+txt, JSON por pista, portada y metadatos de álbum) y subidas al CDN; motor local `tools/music-ai/generate-prism-overture.js`.
- **Música y visuales por modo:** temas de stage en `stageThemes.ts` + `StageBackdrop`/`GradientLogo`/`StageBrand`; cada modo (hub, solo, local, multijugador, Rhythmor, Twangies, eventos, historia) tiene gradiente de logotipo propio con dirección distinta, fondo propio y música distinta; pausa (`glass_pause`), opciones (`tuning_lantern`), resultados (`victory_horizon`) y game over (`silent_combo`) también. Reproductor global con cambio de pista y fallback de formatos.
- **Rechart y niveles jugables:** charts JSON por complejidad (`easy`/`normal`/`hard`) para las 16 pistas (4 Genesis Neon + 12 Prism Overture) en `website/src/data/levels/charts/`, generados desde onsets reales del audio con holds; duraciones reales de Genesis Neon corregidas; `handleStartGame` conserva `endTime`; complejidad independiente de la dificultad con switch Fácil/Normal/Difícil y contador de flechas/holds en la tarjeta del track; todas las pistas nuevas son jugables.
- **Validación:** `tsc --noEmit`, `eslint`, `build:vinext` OK; 48 JSON de charts; CDN 200. Sin commit/push todavía (se hará al cierre solicitado); `TODO.md` intacto.


## Historial — Sesión 26 dic 2026 (cosméticos de tienda, booster x2 EXP y editor profesional Rhythmor)

- **Twangies y perfiles:** migración `20261226000004_muzicmania_cosmetics_xp_booster.sql` aplicada en Supabase; catálogo de 70 objetos activos con 20 marcos premium (`profile_frame`) y 20 títulos en `packages/ui` (`PROFILE_FRAMES`/`PROFILE_TITLES`), 10 skins nuevas de flechas, 9 de partículas y 3 potenciadores x2 EXP (30 min/2 h/8 h). Equipado desde tienda, inventario, modal de perfil y `/settings/profile` con validación de propiedad y sincronización de `profiles.profile_frame`/`equipped_title`; perfil público y `PublicProfileView` renderizan el título.
- **Booster x2 EXP:** RPC `activate_xp_booster` + `/api/economy/booster`; el inventario activa y muestra vigencia; `submit_game_score_as` duplica la Ivoryexp ganada y `/api/scores/submit` informa multiplicador y XP.
- **Editor profesional:** `projects/ciszugames/muzicmania/website/src/components/play/LevelStudio.tsx` + `src/components/play/editor/*` + `src/lib/editor/editorModel.ts`: barra de archivo/proyecto tipo escritorio (nuevo, abrir archivo, proyectos del usuario, guardar, guardar copia, guardar en PC, undo/redo, playtest, publicar), Preview inicial → Editor, herramientas de flechas/elementos, capas/z-index, keyframes, timelines de flechas/eventos, triggers hit/miss por flecha, complejidad, tema del usuario. Chart rico validado en `src/lib/levels/chartSchema.ts` y filtro NSFW/gore en `src/lib/contentPolicy.ts` (cliente + servidor `content_blocked`); `play/page.tsx` y `useEventsEngine`/`useGameEngine` reproducen eventos y triggers.
- **Validación:** `pnpm typecheck` (ui + 4 webs), `eslint` y `build:vinext` (MuzicMania) OK; SQL transaccional, E2E API y Playwright (editor, tienda, inventario, perfil, modal) OK; usuario/datos de prueba limpiados. Sin commit/push; `TODO.md` intacto.


## Historial — Sesión 26 dic 2026 (MuzicMania: temporadas mensuales, pase, eventos y moneda estacional)

- **Implementación:** `projects/ciszugames/muzicmania/website/src/lib/seasons.ts` (12 temporadas), `seasonServer.ts`/`seasonPromo.ts`/`seasonClient.ts`/`seasonI18n.ts`; APIs `/api/season/{context,profile/[userId],pass/claim,event/complete,promo,convert,shop/purchase}`; páginas `/season-pass` y `/events`; componentes de hub, carrusel de noticias, decoraciones globales, branding y perfil; cambios en shop, invoice, tasks, promo, leaderboard, notifications/launcher, profile/settings, scores y play/library/information/changelog/home; launcher con `seasonal_decorations` y logos decorados; migración `20261226000005_muzicmania_season_system.sql` (tablas `season_*`, RPCs, 72 artículos, 72 misiones, 5 badges, paquetes `season_coins` y flag de promos); devcon actualizado en `scripts/features.mjs` + `dev_console.ps1`. Detalle en `projects/ciszugames/muzicmania/docs/documentation/SEASON_SYSTEM.md`.
- **Validación:** `pnpm typecheck` (ui + 4 webs), ESLint, `build:vinext` de MuzicMania, E2E de API con usuario temporal y Playwright (público y con sesión) con limpieza total. Corrección colateral: `NotificationBell` usa nombre de canal Realtime único por instancia. Commit y push a `main` realizados al cierre de la sesión (26 dic 2026).


## Historial — Sesión 27 dic 2026 (fachada Cloudflare unificada, launcher, API tokens y álbumes comunitarios)

- **Cloudflare/fachada (urgente, desplegado):** unificado el workflow `deploy-cloudflare-facade.yml` («Deploy Cloudflare Sites and Facade») para compilar las 4 webs una vez y desplegar los 4 Workers + fachada desde los mismos artefactos; envoltorios `deploy-cloudflare-<web>.yml` delegan en él. Corrige los chunks 404 de Antony/MuzicMania causados por builds independientes con hashes circulares no deterministas y el 404 de `ciszu-facade.pages.dev`, que ahora redirige al host activo de Ciszunetwork. Commits `649c3956` y `64ffb656`; run `52051313898` OK; Playwright confirma que las 4 webs cargan sin «¡Ups!».
- **Launcher 2.6.41-beta (publicado):** actualización comprobada por red antes del estado online/offline; `checkOnline` con fallback a la fachada y al Worker oficial; `server_status` reintenta con GET si HEAD falla; flujo de update no bloqueante si falla la consulta de política. Versión, changelog y workflow de build NSIS parcheado actualizados; build Windows compilado en CI, publicado en GitHub Release `launcher-v2.6.41-beta` (Windows 10/11), espejo CDN y manifiesto firmado/verificado. Commit `e173aff0` y actualización de registro/manifiesto en `main`.
- **API tokens personales y álbumes comunitarios de MuzicMania:** migraciones `20261226000006` y `20261226000007` aplicadas; APIs, UI, editor, uploads, reproducción y documentación nueva (`API_TOKENS_SYSTEM.md`, `COMMUNITY_ALBUMS_SYSTEM.md`). E2E de API y Playwright verdes.
- **CloudflareGuard, anti-copy, anticheat y automod:** guard corregido (sin watchdog de iframe a 8s, sin bypasses por query/session, recarga real de api.js al reintentar); `AntiCopyGuard` global en las 4 webs; anticheat server-side en `/api/scores/submit`; automod y saneado de imágenes en álbumes, niveles y subidas comunitarias.


## Historial — Sesión 27 dic 2026 (cierre: pase horizontal, holds, header y launcher 2.6.42)

- **Pase de temporada y hub:** `SeasonPassClient` rediseñado en horizontal por columnas con scroll y navegación anterior/siguiente/mi nivel, candados/opacidad y modal de invitación Premium; selector Free/Premium y un solo botón “Reclamar todo” con claim masivo (`all: true` en `/api/season/pass/claim`). `SeasonHubPanel` muestra el punto actual (LV) y los 3 niveles siguientes con recompensas Free/Premium interactivas que abren el pase en el nivel elegido (`focusLevel`). Modales de `/play` movidos dentro de `[data-play-root]` para pantalla completa.
- **Holds y editor:** `useGameEngine` aplica las reglas nuevas (mantener completo = GOOD sin miss; soltar antes = 1 miss con menos vida; no pulsar = 2 misses y desaparece el trazo; `HOLD_RELEASE_GRACE = 0.08`); `handleRelease` conectado en teclado/táctil y en Pixi/Phaser. `EditorTimeline`/`LevelEditor` permiten redimensionar holds y eventos con duración desde los bordes.
- **Header y monedas:** Navbar global y barra del hub compactados (botones, gaps, paddings y enlaces progresivos) para que el avatar/perfil quepa en pantalla; eliminado el tag NEW junto a la moneda de temporada y la palabra “Beatz” en etiquetas de recompensas (sustituida por el icono de la moneda). Isotipos base sólido + 12 de temporada en web y launcher; audios/charts de eventos renovados (73–96 s vs 69 s del hub); tienda/inventario con previews y títulos; verificación de perfil + Best Songs; UI de MFA; logro staff; salas multijugador públicas/privadas por código; tema automático oscuro y modo claro corregido.
- **Launcher 2.6.42-beta:** versión en `build.config.json`, `tauri.conf.json`, `Cargo.toml`/`Cargo.lock`, `build-info.js` y changelog embebido/web; build Linux (`build-linux.sh`) con DEB/RPM/AppImage; publicados GitHub Release `launcher-v2.6.42-beta` y mirror CDN; registro/latest y manifiestos regenerados y firmados con la clave de política (`release-manifest.sig` sincronizado); instalado `muzic-mania-2.6.42-1.x86_64` en Fedora.
- **Validación:** `tsc --noEmit`, ESLint, Vitest (46 archivos / 459 tests) y `build:vinext` verdes; Playwright verificó cabecera sin desbordar a 1024–1440 px; manifiesto firmado verificado contra `release-policy.pub`. `TODO.md` intacto.


## Historial — Sesión 27 dic 2026 (settings unificados, logotipos de temporada y launcher 2.6.43)

- **Ajustes unificados:** `SettingsDashboard` en `@ciszu/ui` con sidebar/tabs y tokens de tema; las 4 webs migradas, slots propios de MuzicMania (perfil/apariencia con label skins unificadas, privacidad, dispositivos, estado y facturación), rutas legacy convertidas en redirects a `/settings?tab=...`; Facturación movida de `/profile/billing` a `/settings`; campana/home de ajustes solo visibles sin header global; `SecretBounceOverlay` deja de auto-mostrar secretos reclamados al iniciar sesión.
- **Identidad de temporada:** 12 logotipos estacionales SVG/PNG/WebP en `logotype/season/<slug>/` y CDN; `SeasonLogotype` aplicado en header, footer, home, play/hub, Information, branding de temporada y `GradientLogo`; launcher con 12 `logo.svg` estacionales aplicados a titlebar, splash y hub.
- **Launcher 2.6.43-beta:** compilación Linux DEB/RPM/AppImage; corrección del selector de artefactos de `publish-linux-downloads.mjs` (antes publicaba 2.6.9 por orden alfabético) y reparación del espejo 2.6.42; callback OAuth con isotipo SVG real y cierre automático; webviews Linux reparentadas a `gtk::Fixed`; manifiesto firmado y verificado; release `launcher-v2.6.43-beta` y mirror CDN; RPM `muzic-mania-2.6.43-1.x86_64` instalado en Fedora.
- **Validación:** `pnpm typecheck`, ESLint, Vitest (459 tests) y `build:vinext` de las 4 webs verdes; Playwright de `/settings` (4 webs, tabs y billing), fallback de header, logotipos estacionales en home/play, y CDN 200 para 12 logotipos y paquetes Linux. `TODO.md` intacto.


## Historial — Sesión 27 dic 2026 (Twangies 2.0: carrito, acumulables, favoritos y creadores)

- **Precios y promoción:** migración `20261227000003_muzicmania_store_cart_creators.sql` aplicada; todos los artículos quedaron con precios terminados en 9 (técnica del 9, p. ej. 1500→1499, 850→799) incluidas monedas de temporada; sin rebaja real activa la API expone un precio de lista visual ≈ +35 % y la UI lo tacha como «REBAJA»; los descuentos reales se aplican sobre el precio original del catálogo.
- **Acumulables y carrito:** modal de cantidad con +/−, deslizador, máximo según saldo (Beatz o moneda de temporada) y confirmación; carrito lateral con badge por artículo, AutoCartPay y memoria del carrito configurables desde el carrito y Facturación, filtros/orden, cambio de moneda por línea, +/− unidades, quitar, ver en tienda, totales y confirmación; `shop_carts`, `shop_orders` y `shop_order_items` registran compras directas y por carrito; RPC atómica `purchase_shop_order`; modal de saldo insuficiente con accesos a paquetes, conversión y Premium.
- **Interacciones y creadores:** `item_favorites` (solo poseídos), `item_saves` y `item_wishes` (se quitan al obtener el artículo); contadores públicos; favoritos visibles en perfil público con `show_favorites_public`; `show_saved_public`; botones junto al carrito y por artículo; `shop_items` con publicador/autor, verificación e hipervínculo (actualmente MuzicMania/MuzicMania); etiquetas de rareza más llamativas, filtros reales por tipo/rareza con secciones; accesos a Pase y Eventos bajo Twangies en la tarjeta de perfil del header.
- **Documentación:** `STORE_ECONOMY_PLAN.md` v1.2.0 §16 y entrada de changelog `MZ-STORE-44`. `TODO.md` intacto.

## Historial — Sesión 27 dic 2026 (Deco Tempo multi-web, inventario social y página del carrito)

- **Deco Tempo en las 4 webs:** `packages/ui/src/season/*` (12 temporadas, `SeasonProvider` con `localStorage` `ciszu_season_decorations:<site>`, `SeasonDecorations`, `SeasonLogo`, `SeasonInfoSection`) exportado por `@ciszu/ui` y estilos en `motion.css`; montado en los layouts de Ciszu Network, Ciszuko Antony y CiszuBot; toggle «Deco Tempo» en `PreferencesPanel` de las 4 webs (MuzicMania conserva su provider con perfil + invitados). Sección `#temporada` en `/information` de las tres webs con temporada activa, isotipo/logotipo estacional, paleta, las 12 temporadas y control local. Sin eventos, pase ni monedas en esas webs.
- **Logos estacionales:** 120 assets (12 temporadas × isotipos/logotipos de Ciszu, CiszuBot y Ciszuko Antony, en SVG/PNG) derivados por recoloreo de la paleta oficial y subidos a `ciszu-cdn`; `SeasonLogo` los aplica en Navbar, Footer, Home e Information con fallback al logo base y filtro de tema claro solo sobre el base.
- **Inventario social (MuzicMania):** `InventorySection` con pestañas Favoritos, Guardados y Deseados (contadores y búsqueda), tarjetas enriquecidas con visual/rareza/precio/creadores y botones de favorito/guardado por objeto; `InteractionButtons` admite subconjunto `kinds`.
- **Página del carrito:** nueva ruta `/cart` (`app/cart/page.tsx`, `CartPage` y `CartDrawer` en modo `inline`) con carga real de catálogo/preferencias/carrito, guardado con debounce, checkout atómico, modal de saldo insuficiente y aviso de memoria; Facturación muestra «Abrir carrito (N)» e «Ir a Twangies» en la tarjeta Carrito y AutoCartPay.
- **Documentación:** `GLOBAL_COMPONENTS_SYSTEM.md` v1.3.0 §13.3, `BRAND_PLAN.md` v1.0.2 y `STORE_ECONOMY_PLAN.md` v1.3.0 §16.8. `TODO.md` intacto.
- **Validación:** `pnpm typecheck` (ui + 4 webs), ESLint en archivos tocados, Vitest (459 tests) y `build:vinext` de las 4 webs verdes; assets estacionales subidos y verificados en CDN (HTTP 200). Sin commit/push; `TODO.md` intacto.

## Historial — Sesión 27 dic 2026 (MuzicMania Mobile Android/iOS, teléfono y responsive)

- **App móvil Tauri v2:** nuevo proyecto `projects/ciszugames/muzicmania/mobile/` con versión propia `1.0.0-beta` (`versionCode 10000`), separada del launcher `2.6.43` y del juego `2.1.1`; `src-tauri/` (Rust + shell SPA local), `src-tauri/gen/android` (Gradle/Kotlin), `ios/` (Swift/Info.plist/entitlements) y `versions/{android,ios}/1.0.0-beta/manifest.json`. Flujo boot/update → permisos → login (Google nativo Credential Manager/ASWebAuthenticationSession, CISZU ID+MFA, invitado) → hub → juego directo en modo teléfono con botón Atrás; sin barra de ventana ni modo web.
- **Juego táctil directo:** `/play` detecta `mobile=1&app=1`, oculta chrome web, fuerza modo táctil sin listeners de teclado ni edición de teclas, añade asistente de primera vez (tamaño 52/64/78, distribución, altura, vista previa), HUD móvil, safe-area para notch y oculta controles en pausa/carga.
- **Servicios OS listos sin cuentas de consola:** plugin Android `MuzicMobilePlugin.kt` (Play Games Services v2, Credential Manager Google, POST_NOTIFICATIONS, notificaciones locales, Custom Tabs, share, Play In-App Review, hápticos) y plugin iOS `MuzicMobilePlugin.swift` (Game Center, UNUserNotificationCenter, SFSafariViewController, UIActivityViewController, SKStoreReviewController, hápticos); devuelven `configured=false` mientras falten IDs públicos de Play Console/Apple. Endpoints nuevos `/api/launcher/oauth/google`, `/api/mobile/achievements` (GET público/POST sync), `/api/download/mobile|android|ios`; migración `20261227000004_mobile_app_platform.sql` aplicada (presencia `client='mobile'`, tabla `muzicmania.mobile_achievements` con RLS); `parseUa` detecta `MuzicManiaMobile/<version>`; telemetría acepta `source='mobile'`.
- **Web móvil:** `/mobile-bootstrap` canjea token de launcher por sesión Supabase y marca runtime móvil; modal «Disponible ya para teléfonos» en navegador móvil; `/download` con tarjetas Android (APK directo + Google Play) e iOS (App Store) y logos, botones activables por `mobile-downloads.json`, centro de versiones con filtros Android/iOS; `/reviews` con acceso a review de Google Play/App Store; perfil público con sección de logros Play Games/Game Center y botón Compartir (share nativo/web); navegador in-app `MobileBrowserHost`; responsive global en `@ciszu/ui/motion.css` con FABs/avisos/toasts/ads compactos y ajustes de paddings/radios/tipos en las 4 webs. Changelog `MZ-MOBILE-45` y doc `MOBILE_APP_SYSTEM.md`.
- **Herramientas instaladas (Fedora):** JDK 17 Temurin en `~/.local/share/jdk-17`; Android SDK en `~/Android/Sdk` (cmdline-tools, platform-tools, platforms 35/36/37.0, build-tools 35/36/37, NDK 27.2.12479018); Rust targets Android + iOS; Android Studio 2026.2.3.7 en `~/.local/share/android-studio` (`~/.local/bin/android-studio`) y `scrcpy`; scripts `build-android.sh`, `run-android.sh`, `build-ios.sh`.
- **Validación:** `tsc --noEmit` en `@ciszu/ui`, `@ciszunetwork/utils` y las 4 webs verde; ESLint en archivos tocados, Vitest (46 archivos / 459 tests) y `build:vinext` de las 4 webs verdes; APK debug Android compilado (`app-universal-debug.apk`, arm64, 153 MB, 6BF66439…AFD01) e inspeccionado con aapt2 (package `com.ciszunetwork.muzicmania`, versionName `1.0.0-beta`, minSdk 26, targetSdk 37, permisos POST_NOTIFICATIONS/VIBRATE); shell móvil verificado con Playwright (permisos → login → hub → logros → ajustes). `TODO.md` intacto.


## Historial — Sesión 27 dic 2026 (jerarquía de proyectos, Ciszugames, Deco Tempo y editor RHYTHMOR)

- **Jerarquía de proyectos:** Ciszugames pasa a ser proyecto paraguas de videojuegos con MuzicMania como subproyecto activo; la ficha web de MuzicMania se movió a `/projects/ciszugames/muzicmania` (la ruta antigua `/projects/muzicmania` redirige). Landing `/projects/ciszugames` con MuzicMania, archivo de Roblox (Extreme Hard Obby 99.99% Imposible y The Placement: COLLECT ALL COINS, descontinuados) y CiszuCraft/Minecraft (mod Booga Booga en CurseForge, descontinuado; CiszuMods es su proyecto padre). Catálogo `data/projects.ts` con `parentId`, `getProjectPath()` y subproyectos; sitemap, navbar y footer actualizados.
- **CiszuMods:** retirado el logotipo inexistente de la página y de la card (fallback con icono); documentación de Ciszu DRSV y CiszuCraft actualizada en README.
- **Devcon:** soporte de subproyectos en `console-guard.mts` (`projects-create|link --parent`, `projects-move`, árbol en `projects-list` con `meta.parentSlug`); menú PROYECTOS de `dev_console.ps1` con padre/mover.
- **Deco Tempo multi-web:** `SeasonDivider` en `@ciszu/ui` aplica el degradado de la temporada activa a las líneas divisorias de header y footer en las 4 webs y vuelve al degradado base al apagar Deco Tempo. Auth con sesión activa redirige fuera de login/registro en las 4 webs (excepción de doble sesión en registro de CiszuBot; no re-login si ya hay sesión).
- **MuzicMania:** cosméticos ganados por staff/racha y defaults blancos, notificaciones/modales de obtención, recompensas del pase/eventos, racha apagada si no se jugó hoy, misiones con reclamar todo y filtro potenciadores, biblioteca solo oficial, eventos como álbum, pase con un botón y flechas laterales/rueda, niveles con `uploadedBy`/`author`/`Sin autor declarado`/`Álbum no declarado`/filtro oficial-comunidad/Albumony con portadas, leaderboard comunitario, récords online, tienda/precios/anuncios, perfil completo en play, edición de niveles oficiales reales, editor con modo record, bot preview 100%, selector de flechas y espectrograma real, anuncio de fin de partida dentro de fullscreen y oculto para premium, y APK Android descargable. `TODO.md` intacto.
- **Validación:** `tsc --noEmit` en `@ciszu/ui` y las 4 webs en verde. Sin commit/push. `TODO.md` intacto.


## Historial — Sesión 27 dic 2026 (mudanza de carpetas, launcher 2.6.44 y Ciszu DRSV 2.4)

- **Estructura:** las carpetas movidas quedaron consolidadas en `projects/ciszugames/muzicmania/`, `projects/ciszugames/ciszuroblox/` y `projects/ciszumods/ciszucraft/`; `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `tsconfig.base.json`, `vitest.config.mts`, workflows, scripts, tools, mobile/launcher/packaging y docs actualizados. Las claves de assets en el CDN (`projects/muzicmania/content/...`) se conservan sin cambios y `upload-cdn.js` mapea la nueva carpeta física a ese prefijo.
- **Ciszu DRSV 2.4.0:** eliminados límites artificiales de X/Y/tamaño/span/fill/stretch/thickness/offset/bounce (rangos propagados a los `InstanceInput` del Macro), Dots sin radio mínimo ni separación forzada, hasta 512 columnas y 256 filas por capa, Bounce global siempre sobre el fondo, PulseOnBg activado por defecto y carga robusta de Background/Logo (`Clip(mapped,false)` + `GetFrame(0)`, `MapPath` verificado, reintentos, temporales únicos y aviso en consola); plantillas regeneradas, paquete `.drfx`/`.tar.gz` 2.4.0 en `dist/` y `public/ciszumods/`, instalado en Resolve de Fedora (pendiente reiniciar Resolve para cargarlo).
- **Launcher 2.6.44-beta:** modal de perfil y páginas embebidas dentro del hub (cabecera/X/backdrop/Escape, sin salir del juego) compilado en Linux (DEB/RPM/AppImage), publicados DEB/RPM en `website/public/downloads/linux/x64/2.6.44/beta/`, espejo en `launcher/downloads/`, registro/latest y manifiesto firmado con la clave de política (`2.6.44` beta).
- **Validación:** `pnpm typecheck`, ESLint, Vitest (46 archivos / 459 tests), `node --check` del launcher y build Tauri Linux OK; `TODO.md` intacto.


## Historial — Sesión 28 dic 2026 (alertas CodeQL, deploy Cloudflare, Twangies, workflows de builds y Firebase)

- **Alertas CodeQL (#101–#119):** `hashApiToken` y `hashRecoveryCode` pasan a PBKDF2-SHA512 determinista (100k) mediante `hashPbkdf2Deterministic`; `generateApiToken` usa `randomInt` (sin sesgo); `apiTokenScopeForRequest` elimina la regex polinómica de barras finales; `publish-linux-downloads.mjs` escapa la versión con `escapeRegExp`; `mobile.js` genera el invitado con `crypto.getRandomValues`; las funciones de API se renombran a `verifyApiGrant`/`resolveApiGrantRequest` para que CodeQL no propague taint de contraseña a las firmas HMAC. CodeQL Advanced verde y **0 alertas abiertas** en `main`.
- **Deploy Cloudflare:** `.github/scripts/deploy-facade.mjs` localiza MuzicMania en `projects/ciszugames/muzicmania/website` (el resto en `projects/<web>/website`) y el workflow dispara con `projects/**/website/**`. Run `Deploy Cloudflare Sites and Facade` verificado en verde.
- **Icono de Twangies:** nuevo `TwangiesIcon` (escaparate/bolsa de tienda) sustituye a la gema de Beatz/estrella en la cabecera de `/shop`, acceso desde `/glossary`, menú de perfil del header (`Navbar`), botón de `PlayProfileModal` y botón Twangies del hub del launcher (`i-shop`).
- **Workflows de builds:** `build-launcher.yml` ahora compila matriz Windows x64 + arm64 (NSIS), Linux x64 + arm64 (DEB/RPM) y macOS x64 + arm64 (app/DMG), con `macos-latest` para arm64; los 6 trabajos terminaron en verde. `build-mobile.yml` compila Android APK debug (SDK/NDK, `platforms;android-37.0`) e iOS Simulator debug sin firma (`macos-latest`, XcodeGen, `prepare-ios-ci.py`, `pnpm tauri ios`). Se versionó `gradle-wrapper.jar`, se añadió `mobile/package.json` con Tauri CLI 2.12.4, se corrigió `tauri-bin.sh`/`android-env.sh`, `PKGBUILD` y el plugin iOS (`ios_plugin_binding`, `load(webview:)`, `requestAppPermissions`, `.cargo/config.toml` con `dynamic_lookup`).
- **Ciszu DRSV 2.4.1 (hotfix):** corregido el error de sintaxis Lua en `load_image_path` (escape de barra invertida de Windows) que impedía cargar el Fuse en Resolve (plugin sin controles ni salida); Fuse 2.4.1 reinstalado en `~/.local/share/DaVinciResolve/Fusion`, plantillas regeneradas y paquetes 2.4.1 publicados en `public/ciszumods/`.
- **Firebase/GCP:** `identitytoolkit.googleapis.com` habilitada en `muzicmania-1779157973357`; `firebase projects:addfirebase` y `firebase:provisionFirebaseApp` devuelven `TOS_REQUIRED: [firebase]`. Aceptar los Términos de Firebase solo puede hacerse desde la consola (`https://console.firebase.google.com/?forceCheckTos=true`); una vez aceptados quedan pendientes crear apps/OAuth y descargar `google-services.json`/`GoogleService-Info.plist`.
- **Validación:** `pnpm typecheck`, ESLint, Vitest (46 archivos / 459 tests), CI, Repo Guard, CodeQL y Deploy Cloudflare verdes; workflows de launcher y Android APK verificados.

## Historial — Sesión 28 dic 2026 (DRSV 2.4.2, MuzicMania 500/overview, glib y Ciszubot)

- **Ciszu DRSV 2.4.2:** causa raíz de fondo/logo invisibles: en el entorno Fuse `Clip` es un puntero `cdata` invocable y la guarda `type(Clip) ~= "function"` bloqueaba la carga; ahora se valida `Clip ~= nil` y se usa `Clip(mapped,false)+GetFrame(0)` (con fallback ffmpeg). El logo acepta dimensiones por `Width/Height` o `DataWindow`, y las entradas conectadas `Background`/`Logo` usan `image_dims`. Verificado en Resolve con imagen cargada 800×800 y sin errores; bounce, flash y pulse afectan al fondo al quedar visible. Fuse/plantillas/paquetes 2.4.2 regenerados e instalados.
- **MuzicMania 500:** el layout raíz renderizaba `ItemGrantNotifier` fuera de `<ToastProvider>` (`useToast debe usarse dentro de <ToastProvider>`), rompiendo el SSR de todas las páginas (HTTP 500). Movido dentro del provider; APIs seguían respondiendo 200.
- **Página de MuzicMania en CiszuNetwork:** nueva API pública `/api/public/overview` en el Worker de MuzicMania (catálogo real de 16 pistas y 2 álbumes, stats reales de `track_stats`/`custom_levels`, récords por pista de `scores` y leaderboard real de `profiles`); la ficha `/projects/ciszugames/muzicmania` consume la API mediante el proxy same-origin `/api/projects/muzicmania/overview` (caché 30 s) y un fetch cliente con reintento/refresco cada 60 s: selector de álbumes, pistas reales con plays/likes/récord, leaderboard, temporada activa y fallback si la API no responde. Catálogo `projects.ts` e i18n ES/EN actualizados (Prism Overture, 16 pistas, apps y móvil).
- **Dependabot #170 (glib):** launcher actualizado a Tauri 2.13.1 / `gtk` 0.19 / `webkit2gtk` 3.1 / `glib` 0.22.11 (fuera del rango vulnerable <0.20.0) y `windows` 0.62 con `.join()` en `IAsyncOperation`; `cargo check` Linux y Windows verdes y lock/schemas regenerados (alerta Dependabot #170 en estado fixed).
- **Ciszubot divisores:** `SeasonDivider` ya aplicaba el degradado de la temporada activa (rojo/verde/amarillo en Navidad) en header y footer; verificado en vivo con Playwright tras el deploy; el fallback azul solo aplica con Deco Tempo apagado.
- **Pendiente:** aceptar Términos de Firebase en `https://console.firebase.google.com/?forceCheckTos=true` y enviar la API key owner para publicar los 100 niveles.


## Historial — Sesión 28 dic 2026 (Twangies 2.0, pruebas limitadas, SmartSave y DRSV 2.4.3)

- **Twangies:** barra superior sticky island bajo disclaimers en una fila (volver, Cosméticos, Temporada, Monedas, Potenciadores, carrito, favoritos, guardados, deseados, Convertir y Regalos como acciones rápidas con modal, Facturación, moneda y contadores solo en modo embebido/juego); búsqueda y filtros multiselect con iconos propios SVG por categoría/rareza/tipo/moneda, dropdowns en portal; estado «Todo» sin agrupar; paginación de 20 por sección y 60 en Todo con puntos numéricos, flechas, inicio/fin y bloques de 20; tarjetas con título centrado, creadores discretos, descuento con icono, tiempo limitado con contador, acciones centradas y menú de 3 puntos (seguir/ver perfiles, denunciar artículo/cuentas e información) en tarjetas, detalle e inventario; descripciones de temporada corregidas; tarjetas de temporada con selector Beatz/moneda estacional (por defecto estacional, check verde, color/acción del botón), nivel de pase, rebaja/tiempo limitado una sola vez al final, cambio de moneda por línea en carrito y equipar desde la tienda; botón de carrito oculto con AutoCartPay desactivado.
- **Pruebas limitadas y Ticket Deseado:** migraciones `20261228000002`–`20261228000004` aplicadas (`user_inventory.trial_expires_at`, `shop_item_trial_tickets` con RLS, `profiles.wish_ticket_item_id`, Ticket Deseado 24 h, Ticket de Prueba acumulable hasta 100 por artículo, descripciones corregidas y notificación `commerce`); `claim_item_trial`, `activate_wish_ticket` (objetivo elegido o aleatorio) y `grant_trial_ticket_booster`; expiración perezosa con retiro y notificación en inventario/tienda/economía; API `/api/shop/trial`, booster y preferencias; modal «Probar» reactivo (flechas según controles de cuenta con estados acierto/mantener/fallar, partículas activables/animated y personajes) fuera y dentro del detalle; inventario con etiqueta «objeto de prueba limitada», contador y canje de tickets; Ticket Deseado seleccionable y usable en el modal de deseados y en inventario.
- **SmartSave (4 webs):** `SmartSaveDock`, `SmartSaveGuardModal` y `SmartSaveConfirmModal` en portal `document.body` (z 900/1450, safe-area y apilado), `SmartSaveGuardProvider` con confirmación modal al cambiar pestaña/sección, navegar o cerrar sesión; autoguardado/deshacer/rehacer/descartar/guardar robustecidos; acciones destructivas con confirmación modal; JSON de configuración solo en Ciszubot; secciones de MuzicMania (perfil, privacidad, dispositivos, facturación y perfil público) cubiertas con SmartSave.
- **Ciszu DRSV 2.4.3:** controles X/Y/Logo/BgOffset con rango negativo real; composición `src-over-dst` (fondo siempre debajo de capas/logo/watermark/flash); modo de fondo `Contain/Cover/Stretch` con `bgAspect` real sin deformar; detección de beats/onset y composición corregida para Flash visible; plantillas regeneradas, paquetes 2.4.3 en `public/ciszumods/`, Fuse instalado en Resolve y página/i18n/metadata/README actualizados.
- **Descarga APK:** `/api/download/android?format=apk` usa redirect absoluto y `mobile-downloads.json` apunta al asset del release `mobile-v1.0.0-beta` de GitHub (APK 159,5 MB verificado HTTP 302→200).
- **Validación:** `pnpm typecheck` (ui + 4 webs), ESLint en archivos tocados, Vitest (46 archivos / 459 tests), `build:vinext` de MuzicMania y CiszuNetwork, `luajit -bl` + `verify_fixes.py` de DRSV y pruebas SQL/RPC de prueba limitada/Ticket Deseado/expiración verdes. `TODO.md` intacto.

## Historial — Sesión 28 dic 2026 (fix settings/ad-status, DRSV 2.4.4 y Firebase/FCM)

- **Settings de Muzicmania:** el `@source` de Tailwind en `projects/ciszugames/muzicmania/website/src/app/globals.scss` apuntaba a `projects/packages/ui/src` (faltaba un `../` por la profundidad `projects/ciszugames/muzicmania/website`). Por eso faltaban clases de `packages/ui` (`.lg:w-72`, `.lg:sticky`, `.lg:top-24`, `.z-[700]`, `.bg-card/70`, etc.) y el sidebar de configuración se estiraba/rompía según el ancho de la ventana. Ruta corregida a `../../../../../../packages/ui/src/**/*.{ts,tsx}`; CSS regenerado con las clases correctas.
- **Aviso de anuncios:** `AdStatusNotice` ahora fija `zIndex: 700`/`pointer-events-auto` inline (además de la clase), limpia también el primer timeout y guarda el cierre en cookie compartida para `.ciszu.run.place`/`.ciszu.work.gd`/`.ciszu.linkpc.net` (24 h) además de localStorage; la X cierra el aviso y no reaparece en las demás webs del ecosistema.
- **Ciszu DRSV 2.4.4:** corregido el recorte global/máscara del generador: las plantillas Edit Efecto/Generador y Fusión ahora fijan `UseFrameFormatSettings = 1` (con Width/Height de referencia 1920x1080) en el Fuse interno, por lo que el render usa la resolución y aspecto reales de la timeline (verificado timeline 720×720 del proyecto MusicBoard) y ya no encierra todo en un lienzo 16:9. `Background: Fit Mode` por defecto pasa a **Cover** (sin deformar); Contain y Stretch siguen disponibles. Plantillas regeneradas, paquetes 2.4.4 publicados en `public/ciszumods/`, Fuse instalado en Resolve, README/metadata/i18n/página actualizados.
- **Firebase/FCM:** TOS aceptados; `firebase projects:addfirebase muzicmania-1779157973357`; apps Android (`com.ciszunetwork.muzicmania`, SHA-1/SHA-256 debug registrados), iOS (`com.ciszunetwork.muzicmania`) y Web creadas; `google-services.json` y `GoogleService-Info.plist` descargados en rutas gitignored. Cuenta de servicio `firebase-adminsdk-fbsvc@...` con clave en el vault cifrado (`FIREBASE_SERVICE_ACCOUNT_BASE64`, `.env.age` verificado; fuera de Git); política org de claves restaurada a `enforced=true` tras emitirla. Código Android: plugin Google Services condicional (CI sin archivo sigue compilando), `firebase-messaging 26.0.3`, `MuzicFirebaseMessagingService`, comando `fcmToken` (Kotlin/Rust/shell) y registro/borrado de token en `/api/launcher/push-token` sobre `muzicmania.mobile_push_tokens` (RLS, service role); helper `sendMobilePush` FCM HTTP v1; workflow `build-mobile` inyecta `GOOGLE_SERVICES_JSON` si existe el secret. Compilación Kotlin Android con y sin `google-services.json` verde.
- **Validación:** `pnpm typecheck`, ESLint en archivos tocados, Vitest 459 tests, `build:vinext` de MuzicMania y CiszuNetwork, DRSV `luajit` + `verify_fixes.py`, Gradle `compileUniversalDebugKotlin` con/sin config Firebase y `vault verify` OK. `TODO.md` intacto.

## Historial — Sesión 28 dic 2026 (Tienda sticky/tickets diarios, notificaciones, MFA/OTP, launcher y stages de play)

- **Twangies (MuzicMania):** segunda barra (búsqueda/filtros) sticky debajo de la barra superior con altura medida; badges de botones sin recorte; precio original tachado en cada opción de moneda de temporada; modales y dropdowns de tienda con portal dentro de `[data-play-root]` para funcionar en pantalla completa/modo juego; Beatz y moneda de temporada visibles en la barra de la tienda siempre que el header global esté oculto (modo juego, launcher, embed, `header=0`), detectado de forma reactiva; contador de moneda de temporada junto al saldo de Beatz en el inventario.
- **Tickets de prueba (migración local `20261228000006_muzicmania_daily_trial_rotation.sql` aplicada):** el Ticket de Prueba genérico deja de venderse (`enabled=false`, oculto) y se elimina la prueba gratis universal (`trial_free=false`); los tickets pasan a ser por artículo (`shop_item_trial_tickets.daily_*`) y cada día UTC la tienda rota automáticamente 1 artículo aleatorio por tipo (flecha y partículas) en `shop_trial_daily`, concede 1 ticket diario por artículo al usuario y crea una notificación `commerce` «Artículos de prueba renovados hoy» (web y launcher); RPC nuevas `ensure_daily_trial_rotation`, `grant_daily_trial_for_user`, `grant_item_trial_ticket` y `claim_item_trial` sin prueba gratis; UI de Probar solo aparece con ticket o prueba activa; el Ticket Deseado sigue vendiéndose y funciona igual; el inventario oculta el ticket genérico legado.
- **Play/stages:** eliminados los `StageBrand` (logo por sección) en multijugador, Rhythmor, tienda, eventos, historia y resultados; stages centrados y con menos padding; cuadrícula del hub sin Pase, Eventos, Redes, Foro ni Noticias, con los enlaces de «Otros» (Equipo, FAQ, Reglas, Reviews, Librería, Soporte, Contacto, Lineamientos, Inicio) movidos a la cuadrícula y modal Otros retirado; panel de temporada del hub sin la fila de botones inferior (Jugar evento/Pase/Decoraciones).
- **Notificaciones web y launcher:** diseño unificado con tarjetas, iconos coloridos por tipo, etiqueta de categoría, hora, acciones por notificación «Ver» y «Marcar como leído», botón «Marcar todo leído» con icono de escoba; panel web más ancho hacia la izquierda, filtros con wrap (sin scroll horizontal); en el launcher «Ver» abre un modal de detalle (no navega) y conserva acción de actualizar; notificaciones online conservan su `kind` original.
- **Configuración/MFA:** OTP por correo movido a la sección MFA como método con icono (email, TOTP, passkey, llave USB, SMS, recuperación); estado `emailEnabled` añadido a `/api/auth/2fa/status` en las 4 webs; botón de reenvío con enfriamiento de 60 s y máximo 3 reenvíos (`AUTH_CODE_MAX_RESENDS=3`), contador de restantes y caducidad; sidebar de settings con scroll independiente (`lg:max-h` + `lg:overflow-y-auto` + scrollbar fina) en todas las webs.
- **Descargas/launcher:** toasts y etiquetas de `/download` traducidos ES/EN (gracias de descarga incluida); en el launcher, si falla la comprobación/descarga de una actualización o se pulsa continuar tras el error, se fuerza modo offline y no entra en online.
- **Validación:** `pnpm typecheck`, ESLint en archivos tocados, Vitest 459/459, `build:vinext` de MuzicMania y CiszuNetwork, Gradle/launcher JS syntax, RPC de rotación probadas en Supabase (grant/claim/notificación + limpieza). `TODO.md` intacto.

## Historial — Sesión 28 dic 2026 (Pase de temporada por niveles/recompensas, preview de artículos, CC 24 h y facturación de monedas de tempo)

- **Pase de temporada (MuzicMania):** rediseño de la pista de recompensas: se quitó la etiqueta «ruta gratis/premium» de cada tarjeta y la leyenda superior; el extremo izquierdo de la pista muestra ahora una columna fija con FREE (cada 2 niveles) y PREMIUM (cada nivel), y abajo el botón «Activar Premium» o el estado «Premium activado». Cada tarjeta muestra el nivel centrado arriba, estado con icono + texto («Reclamado» junto al check, bloqueado, solo premium o disponible) y una lista ordenada por prioridad (monedas → Beatz → XP → potenciadores → cosméticos con preview, rareza, categoría y valor de tienda), usando los datos reales de `shop_items` y `CosmeticVisual`. Tamaño de tarjeta crece con la lista.
- **Flujo anidado del pase:** clic en el nivel abre modal con las dos recompensas grandes; clic en una recompensa (desde el pase o desde el modal de nivel) abre su modal detallado; clic en un artículo dentro de la recompensa abre el mismo `ItemDetailModal` de Twangies (con probar/preview, equipar si se posee, compras/redirección a tienda y deseados). El modal de recompensa permite reclamar la recompensa individual cuando está disponible y muestra el CTA de Premium cuando falta.
- **Reclamar todo / filtros:** junto a «Reclamar todo» se añadieron «Reclamar solo Free» y «Reclamar solo Premium»; todos los tags de filtro llevan icono (Todo, Disponible, No disponibles, Ruta gratis, Ruta premium, Beatz, Monedas de temporada, Skins de flecha, Partículas, Marcos, Títulos, Potenciadores) y el botón «Mi nivel» incorpora icono. `GET/POST` del pase notifican recompensas no-item o duplicadas (los ítems ya usan el trigger de inventario), además de toast y modal de obtención vía `announceItemsGranted`.
- **Probar como preview:** el botón «Probar» de tienda/detalle/recompensa abre la vista previa interactiva sin requerir ticket ni obtener el artículo; el ticket de prueba solo se consume si el usuario decide activar horas de prueba limitada dentro del modal. Se quitó el botón de menú duplicado junto a la X en el detalle del artículo.
- **CC 24 h:** `/api/promo/me` (`redemptionCodesServer.handleMe`) solo devuelve el código CC como actual si `active_date` es el día UTC actual; al caducar se muestra «Sin código CC activo hoy» y se puede agregar/editar uno nuevo (antes quedaba fijo como «CC actual de la cuenta»).
- **Notificaciones → item específico:** las notificaciones de obtención de artículo reconstruyen el `ShopItem` desde `metadata` y «Ver» abre el modal de detalle del artículo (con «Ver en Twangies»), en campana y página de notificaciones.
- **Facturación:** se añadió la sección «Monedas actuales e históricas» que carga `/api/season/context` y lista TODAS las filas de `season_wallets` (saldo actual, histórico, ganado y gastado) con la moneda y el icono de cada temporada.
- **Validación:** `pnpm typecheck`, ESLint en archivos tocados, Vitest 459/459, `build:vinext` de MuzicMania y CiszuNetwork, tests de `twoFactor`/`authCodes`. `TODO.md` intacto.

## Historial — Sesión 28 dic 2026 (MuzicMania V3: app móvil, gráficos, modo invitado, Studio y panel staff)

- **App móvil V3 (MuzicMania):** iconos de app por temporada (12 variantes Android con activity-alias + cambio en runtime y marca estacional en el shell), hub centrado con JUGAR ONLINE/JUGAR OFFLINE, detección de internet, tarjetas compactas con iconos, reseña inteligente y ajustes responsivos. Actualizaciones: detección de SO/tienda (Play Store/App Store), recomendación de migración para APK sideload, actualización obligatoria a la última versión, actualización automática desde tienda y reinicio de la app (plugin Android `storeUpdate`/`installUpdate`/`restartApp`).
- **Login móvil:** Google nativo con apertura automática cuando está configurado y fallback en navegador (`muzicmania://oauth/callback`) para Google, GitHub y Apple; endpoint `/api/launcher/oauth/providers`, retorno por `/launcher/redirect` y plugin `openAuthBrowser` (`CustomTabs`/`ASWebAuthenticationSession`) con deep link Android.
- **Modo juego:** disclaimers solo en web con header activo (`useHeaderChromeActive`, `data-muzic-header`, CSS de supresión), pantalla completa automática al entrar en play desde launcher/móvil, invitados/offline sin pase, eventos, misiones, tienda, inventario, Beatz ni monedas de temporada; controles táctiles clicables en PC; nuevas opciones gráficas (presets 1–5, bloqueo del preset 1 en teléfonos, blur, viñetas, degradados, flashes, animaciones, pulsos, partículas, FX/glow, fondo e iconos flotantes) y anuncios móviles más compactos.
- **Contenido V3:** changelog `MUZICMANIA V3.0`, roadmap reiniciado en 19 %, slide de modo teléfono y noticias dinámicas en el carrusel; `/events` muestra eventos especiales; overrides de recompensas del pase (tabla `season_pass_overrides`), noticias (`news_items`), eventos (`season_event_overrides`) y filtros/ventana/ítem de misiones (`tasks`). Migración local `20261228000007_muzicmania_v3_studio.sql` aplicada en Supabase.
- **DevOps:** `scripts/muzicmania-admin.js` (Studio CLI/interactivo) y sección «MuzicMania Studio» en la devcon local (gitignored por repo-guard); panel staff de MuzicMania en `StaffDock` + `/api/staff/muzicmania` con ajustes de Beatz/monedas, artículos, nivel de pase/perfil, misiones, reclamos, badges, notificaciones y step-up.
- **Validación:** `pnpm typecheck`, ESLint, Vitest 459/459, `build:vinext` de las 4 webs, APK debug Android compilado (161,6 MB, SHA256 `6BFCD8DE…92A47`, copiado a descargas locales), shell móvil verificado con Playwright y CRUD del Studio probado con limpieza. `TODO.md` intacto.

_Última revisión: 28 dic 2026._

## Historial — Sesión 28 dic 2026 (Ciszubot: textbox, idiomas, social, casamiento y stats; MuzicMania: launcher, Google IDs/FCM y CI)

- **Ciszubot dashboard (componentes reutilizables):** `DiscordMarkdownField` movió los botones de emoji/rol/canal dentro del textbox, corrigió la vista previa (toggle funcional con estado vacío y cierre de menús por Escape/click fuera) y tradujo las descripciones de variables vía `mdVar*`; se aplica a nivel, bienvenida, despedida, drops, mensajes, invitación, tickets y feeds sociales. `DashboardShell` pasó de un mapa local es/en a `dict.shell` (4 idiomas), `QuickHelp` y el aviso de decoración usan diccionario, y los iconos del subnav llevan `shrink-0` (el icono de Embeds personalizados ya no se encoge al envolver el texto). Los chips de filtro TODOS/FREE/PREMIUM muestran iconos propios (`stack`, `gift`, `crown`).
- **Ciszubot social:** las sub-opciones (AFK, Casamiento) despliegan su configuración justo debajo de su propia tarjeta; se eliminó el toggle duplicado «Casamiento activado» (el sub-toggle sincroniza `features.social_marriage` y `marriage_enabled`).
- **Ciszubot casamiento:** el error `cz!marry` venía de consultar `ciszubot.profiles` (id UUID) con el snowflake de Discord (`invalid input syntax for type uuid`). Nueva tabla `ciszubot.user_preferences` (migración local `20261228000008`, RLS activado) keyed por snowflake; `proposalsAllowed`/`marrysettings` la usan y `cz!marry` ya no falla. También se tradujeron `hi`, `bye`, `ping`, `status`, `profile`, `serverinfo`, `setlang` (respuesta en el idioma nuevo) y `setup`.
- **Ciszubot stats (comandos y dashboard):** `services/counters.ts` con 6 tipos e iconos/emojis distintos, plantillas con `{counter}` (compatibilidad con `{n}` y entradas antiguas), creación de canal de voz o selección de uno existente, sincronización inmediata y periódica (miembros, canales, roles y `bot_actions` `counter_sync`). `cz!counters add` y `cz!setupcounters` crean o reutilizan canal y aplican el nombre al instante; `cz!setupcounters` ahora crea canal de voz (antes texto). Dashboard: `counters` añadido al esquema Zod del PATCH (antes se descartaba), nueva ruta `POST /api/dashboard/[guildId]/channels` con invalidación de caché de guild, `CounterRowEditor` con tipo iconizado, plantilla editable, vista previa y botón de crear canal; el selector de canal se actualiza al instante.
- **Ciszubot idioma:** `applySiteLang` + eventos en vivo siguen aplicando al instante; se localizaron textos fijos de términos (PROMO/CC, descuentos, telemetría), bump, tickets, markdown y shell; `setlang` responde ya en el nuevo idioma y `hi`/comandos base dejaron de estar fijos en español.
- **MuzicMania launcher:** corregido el doble manejador de Escape (al cerrar el modal embebido ya no abre el menú del launcher), se cierran overlays al abrir un embed y el modal queda limpio con `defaultPrevented`; JS validado con `node --check`, `cargo check` y prueba Playwright headless del shell.
- **MuzicMania Google IDs/FCM:** `google_server_client_id` (strings.xml Android y `build.config.json`) y `GoogleServerClientId` (Info.plist iOS) poblados con el Web Client ID público del ecosistema (`GOOGLE_LOGIN_CLIENT_ID`), aceptado por `/api/launcher/oauth/google`; variable GitHub `GOOGLE_MOBILE_SERVER_CLIENT_ID` y secreto `GOOGLE_SERVICES_JSON` cargados; migración `20261228000005_muzicmania_mobile_push_tokens.sql` aplicada; `sendMobilePush` (FCM HTTP v1, cuenta de servicio verificada) conectado a notificaciones de automod, soporte, staff, amigos, social y temporada. Play Games (`play_games_app_id=0`), cliente iOS propio y App Store quedan pendientes de consolas/cuentas de pago (documentado en READMEs).
- **Workflows:** `build-mobile` iOS vuelve al runner `macos-15-intel` x86_64 (el arm64 `macos-latest` quedaba en cola y se cancelaba a los 15 min); `build-launcher` macOS arm64 se compila cross-compilado (`aarch64-apple-darwin`) en `macos-15-intel` y se amplió la subida de artefactos para targets con triple.
- **Validación:** `pnpm typecheck`, ESLint, Vitest 459/459, `build:vinext` de CiszuBot, `tsc --noEmit` de MuzicMania, `cargo check` del launcher, `node --check` del splash, Playwright del dashboard (textbox preview, stats y filtros) y del launcher. `TODO.md` intacto.

## Historial — Sesión 28 dic 2026 (GitGuardian, rotación de claves, TruffleHog, backup y header de CiszuBot)

- **Seguridad y auditoría:** GitGuardian/ggshield 1.57.0 instalado y autenticado en Fedora (token en el vault cifrado; `vault verify` OK); TruffleHog OSS `v3.101.0` añadido al CI (job `trufflehog` en `.github/workflows/ci.yml`, escaneo completo con `--only-verified`). Incidentes activos remediados: webhooks Discord revocados y `projects/ciszugamens/docs/backups/backups_2026-08-29.json` sanitizado localmente; claves legacy Supabase `anon`/`service_role` desactivadas y signing key HS256 revocada (nuevas `sb_publishable_*`/`sb_secret_*` en vault, `.env.local` de las 4 webs y bot, secrets GitHub y bindings de Workers); secretos Turnstile de los 4 widgets rotados (vault, GitHub, Workers y envs; CiszuNetwork con `invalidate_immediately=true`). `.github/scripts/with-cloudflare-env.mjs` normaliza claves Supabase legacy a las nuevas y respeta overrides por proceso; el workflow de deploy pasa `SUPABASE_SECRET_KEY`/`SUPABASE_PUBLISHABLE_KEY` y `TURNSTILE_SECRET_KEY_<SITIO>`. Pendiente manual: cambiar la contraseña de la cuenta Supabase filtrada en histórico.
- **Backup cloud:** `scripts/backup-cloud.sh` corregido en Fedora (rutas POSIX sin conversión Windows en `linux-gnu` y uso de `rclone` del sistema en vez de `tools/rclone/rclone.exe`); backup manual aditivo ejecutado parcialmente hacia `ciszu-backup:CiszuNetwork` (excluye `.env*`, `*.age`, `security/backups`, caches/builds; incluye medios y docs): subió 7.525 GiB nuevos (18.351 GiB totales en `CiszuNetwork`) y se detuvo al llenarse la cuota MEGA (25.178 GiB usados de 25 GiB; ~6.1 GiB en papelera de MEGA y 0.72 GiB en `CiszuNetwork-trash`). Pendiente liberar cuota/espacio (p. ej. vaciar papelera MEGA) y reanudar; faltan ~1.7 GiB.
- **Ciszubot header:** colisión Invitar/Información corregida como en MuzicMania: etiquetas de enlaces como tooltip absoluto al hover (sin ensanchar el header) mediante `navLabelCls`, `Information` con tooltip y dropdown operativo, logotipo visible desde `xl` (isotipo desde `lg`); sin eliminar enlaces ni botones. Verificado con Playwright a 1024/1100/1180/1260/1280/1440 px sin solapamiento ni scroll horizontal. `TODO.md` intacto.
- **Validación:** `tsc --noEmit` y ESLint de `ciszubot-website` verdes; YAML de CI/deploy y `node --check` de `with-cloudflare-env.mjs` OK; sitios de producción HTTP 200 con claves nuevas y legacy Supabase 401; `vault verify` OK. Sin commit/push.

## Historial — Sesión 29 dic 2026 (Android Studio en español, proyecto móvil vinculado y emulador x86_64)

- **Android Studio en español:** instalado el plugin comunitario gratuito `idelocalization.es` 262.1 (solo recursos `.properties`, sin clases ejecutables) en `~/.local/share/Google/AndroidStudio2026.2.3/SpanishLanguagePack`; seleccionado locale `es` en `early-access-registry.txt` e `ide.general.xml`; UI en español verificada. Lanzador `~/.local/bin/android-studio` con entorno (node 24, cargo/rustup, Android SDK, NDK 27.2.12479018, X11/XWayland forzado) y entrada `.desktop` actualizada.
- **Proyecto y emulador:** proyecto real `projects/ciszugames/muzicmania/mobile/src-tauri/gen/android` abierto y sincronizado en Android Studio 2026.2.3 (Gradle 9.6.1, JDK `jbr-25`, `local.properties` con `sdk.dir`). AVD `Medium_Phone_API_37.0` (x86_64, API 37, Play Store) configurado con `hw.gpu.mode=host` (SwiftShader crasheaba), 4 cores y 4 GB RAM; boot verificado (~15 s), ventana visible y app instalada/ejecutándose. Se validaron APK arm64 (traducción ARM) y APK x86_64 nativo.
- **Run desde el IDE sin CLI activo:** `src-tauri/tauri` levanta un servidor de opciones local mínimo cuando Gradle ejecuta `tauri android android-studio-script` sin un `tauri android dev/build` en marcha, y aporta linker/rustflags NDK; `gradle.properties` fija por defecto `targetList/archList/abiList=x86_64` para el emulador (el CLI de Tauri sobrescribe con `-P...` para builds reales). `:app:assembleX86_64Debug` y `:app:assembleUniversalDebug` verdes con Gradle; APK x86_64 instalado y ejecutado vía adb. Nota: la WebView carga `webBase` remoto; el shell Tauri local vive en `src-tauri/shell`.


## Historial — Sesión 29 dic 2026 (hub de play, Android Studio/MuzicMania Android y reanudación de backup)

- **MuzicMania play hub:** quitado `INICIO` del grid; `CONFIG` movido a pestaña debajo de `PASE` en el menú lateral (abre el modal de configuración); añadidas las previsualizaciones centrales al hover de `PASE`/`CONFIG` y de todas las opciones restantes del grid (`premium`, `inventario`, `ayuda`, `info`, `créditos`, `leaderboard`, `cambios`, `equipo`, `FAQ`, `reglas`, `reviews`, `librería`, `soporte`, `contacto`, `lineamientos`), corrigiendo el fallback que mostraba `MODO SOLO` al pasar sobre `PASE`. `tsc --noEmit` y ESLint de MuzicMania verdes.
- **Android Studio / app:** proyecto renombrado a `CiszuNetwork-Ciszugames-MuzicMania-Mobile-Android` (`settings.gradle` + `.idea/.name`), etiqueta de app `MuzicMania Android` (`strings.xml`) y configuración Run renombrada; AGP actualizado con Upgrade Assistant de 9.3.1 a 9.5.3; `RustPlugin.kt` crea sabores solo para `archList` (`universalDebug`/`x86_64Debug` por defecto), eliminando `armDebug` que provocaba el error de split APK incompatible con el emulador. Gradle sync y `assembleX86_64Debug` verdes; aapt2 confirma `application-label:'MuzicMania Android'`.
- **Mega/backup:** con autorización se vació la papelera de MEGA (`rclone cleanup`) y se eliminó `CiszuNetwork-trash` (backups antiguos); cuota liberada a 22.214/25 GiB (2.786 GiB libres) y backup reanudado con `scripts/backup-cloud.sh`: completado el 29 dic 03:26 (4937 archivos nuevos, 3.197 MiB; archivos grandes ya estaban en MEGA; `Checks: 39945/39945`, sin errores; 24.157/25 GiB usados, 863 MiB libres).

## Historial — Sesión 29 dic 2026 (MuzicMania: correcciones de play, tienda, inventario, editor, multijugador, eventos y modales)

- **Hub de play y navegación interna:** uploader real en niveles comunitarios (`uploaded_by`/`publisher`/propio) en vez de «Sin declarar»; icono de álbum no declarado con cara triste visible; tags TODOS/OFICIAL/COMUNIDAD con iconos; todas las opciones del grid abren modal/visor dentro de play (perfil abre la página real `/profile/...` en visor embebido); eliminado botón «Salir de pantalla completa» en resultados; modo local ahora elige Solo o Versus 1v1 (por turnos, máximo 2 jugadores) con textos correctos.
- **Tienda, carrito e inventario:** carrito con Añadir deseados, Guardar seleccionados y Eliminar seleccionados + iconos; contadores Beatz/moneda visibles en tienda dentro de play sin header; Regalos/Convertir/Facturación como botones solo icono; sticky corregido; compra/checkout crean notificación y disparan toast+modal de obtención; overlays (toasts, modales, advisors, anuncios, campana, racha) portalizados al árbol de play/fullscreen; anuncios ocultos para staff/premium salvo flag `mandatory_ads` activable desde panel staff; favoritos habilitados para artículos poseídos (incl. prueba activa) y favorito conservado/bloqueado al expirar prueba hasta volver a poseerlo.
- **Editor (Rhythmor):** modos preview/editor/record separados y una sola interfaz normal; ventanas flotantes arrastrables/redimensionables con autoajuste, plantillas y visibilidad; config al lado de Publicar (teclado juego/alternativo, bot preview, flechas preview, espectro en timeline con tipos, autoguardado 1 s, atajos editables); proyectos en modal estilizado con portada/búsqueda; selector de canción con subida propia + modal de canciones oficiales con portada/preview; imágenes URL/archivo con errores visibles y fondo propio; inspector vacío mínimo y ajustes del proyecto en pestaña Proyecto; complejidad/dificultad con iconos; modal propio para notas auto; timeline con iconos por tab/evento y evento de personaje desbloqueado; playtest con Volver al editor / Reintentar prueba / Salir, editor suspendido y confirmación modal si hay cambios sin guardar (autoguardado activo exime); subida de audio/portada/fondo robustecida en `/api/community/upload`; sin diálogos nativos ni selects/spinners nativos.
- **Preeditor, multijugador, eventos y mensajería:** Melodevyls/Álbumes con pestañas iconizadas, búsqueda, filtros (publicados, borradores, archivados, borrados), papelera recuperable con purga a 10 días y confirmación modal al borrar, tarjetas con BPM/complejidad/dificultad/álbum/estado y datos «sin declarar» explícitos; botón Crear cambia según pestaña y Explorar → «Editar en Melodevyls»; multijugador con stage completo de selección de canción, iconos por modo/acción/tipo de sala y código solicitado al elegir sala privada; eventos con los 12 eventos del año, selector visible, portadas corregidas/info y evento activo/completado/bloqueado; `/messages` corregido (canal Realtime único por instancia + diálogos propios en lugar de confirm/prompt) y verificado 200 sin errores.
- **SSR/overlays:** `Modal` de `@ciszu/ui` evita `HTMLElement` en SSR (`typeof HTMLElement`) y `useOverlayPortalTarget` resuelve `[data-play-root]`/fullscreen; `/messages` y `/play` respondieron 200 en dev y Playwright sin errores de página.
- **Validación:** `pnpm typecheck` raíz (ui + 4 webs), ESLint de archivos tocados de MuzicMania, backup Mega completado (24.157/25 GiB usados, 863 MiB libres, 39945 checks sin errores). `TODO.md` intacto.

_Última revisión: 29 dic 2026._

## Historial — Sesión 29 dic 2026 (actualización móvil 1.0.1-beta y releases oficiales del ecosistema)

- **Diagnóstico de la actualización móvil:** la app instalada comparaba solo `latest.version` contra `1.0.0-beta`; `mobile-downloads.json` seguía en `1.0.0-beta` y el APK de GitHub era anterior a los iconos/etiqueta. Se elevó `mobileVersion` a `1.0.1-beta` (`versionCode 10001`, `buildNumber 2`, `releaseTag mobile-v1.0.1-beta`), se actualizaron `build.config.json`, `tauri.conf.json`, `package.json`, `build.gradle.kts`, `tauri.properties`, `build.rs`, `lib.rs` (expone `versionCode`), `shell/mobile.js` (compara versión + versionCode), `MuzicMobilePlugin.kt` (`deviceInfo.versionCode`) y `/api/download/mobile` (query `version`/`versionCode`, `updateAvailable`/`mandatory`, URL directa).
- **APK publicado:** build arm64 `app-universal-debug.apk` (161.668.976 bytes, SHA256 `835496F6…BC94`, etiqueta `MuzicMania Android`, misma firma debug que 1.0.0-beta) en GitHub Release `mobile-v1.0.1-beta`; copiado a `website/public/downloads/android/`; actualizados `mobile-downloads.json`, manifiestos `versions/android/1.0.0-beta` y `1.0.1-beta`, changelog `mobile-v1.0.1-beta` (y alias `mobile-v1.0.0-beta`). Probado en dev: app 1.0.0 recibe `updateAvailable=true` y 1.0.1 `false`.
- **Launcher/releases oficiales:** creada `launcher-v2.6.44-beta` con DEB, RPM y AppImage reales (coinciden con hashes del registro); restauradas las releases faltantes `launcher-v2.6.28/27/26/24/23/22-beta` con sus instaladores Windows 10/11 locales; `publish-linux-downloads.mjs` ahora incluye AppImage, firma el manifiesto con la clave Ed25519 y sincroniza todas las copias/signatures (`release-manifest.json/.sig` y `releases-manifest*`); 121 entradas del registro verificadas contra assets reales de GitHub (0 enlaces rotos). `ciszupy-v0.1.1` recibió wheel/sdist y se creó `ciszu-drsv-v2.4.4` con paquete completo, `.drfx`, `.fuse`, `.setting` e icono.
- **Automatización:** `build-release-manifest.mjs` versionado en `launcher/scripts/`; `build-installer.ps1` y `publish-linux-downloads.mjs` actualizados; `build-launcher.yml` publica assets canónicos + `SHA256SUMS.txt` al tag `launcher-v*` o `workflow_dispatch.publish_release`; `build-mobile.yml` compila arm64 con `ANDROID_DEBUG_KEYSTORE_BASE64` (secreto CI y vault) y publica release con tag `mobile-v*` o `publish_release`; `publish.yml` adjunta wheel/sdist a releases `ciszupy-v*`. README, `MOBILE_APP_SYSTEM.md` y `LAUNCHER_SYSTEM.md` actualizados. `pnpm typecheck` raíz y ESLint verdes; API dev verificada (`updateAvailable` true/false, redirect 307 al APK). `TODO.md` intacto.

## Historial — Sesión 29 dic 2026 (móvil 1.0.2-beta: updater nativo, sesión segura, workflows iOS/macOS y alertas)

- **Updater Android 1.0.2-beta:** reescrito `MuzicMobilePlugin.installUpdate` con validación de URL/hosts, descarga `DownloadManager` a `files/Download/muzicmania-update.apk`, permiso `ACTION_MANAGE_UNKNOWN_APP_SOURCES` con reanudación en `onResume`, verificación SHA-256/paquete/`versionCode`, instalación con `FileProvider` (`file_paths.xml` + `ClipData` + grants) y limpieza de APKs antiguos al arrancar/descargar/volver del instalador; eventos `window.__muzicUpdateEvent` y botón bloqueado/reintentable en `mobile.js`. `GET /api/download/mobile` envía `sha256`/`size` y `mobile.js` espera cambio de versión o `versionCode`.
- **Sesión y seguridad:** `launcher_token` sale de `localStorage` y se cifra con Android Keystore AES-GCM / Keychain iOS (`mobile_secure_store|load|clear` en Kotlin/Swift/Rust + migración JS); `semverParts` de `route.ts` pasa a parser lineal sin regex (#123); `oauthPending` deja de alimentar datos persistidos (#122); URLs internas validadas y DOM sin `innerHTML`/`data-open-url` reinterpretado (#121); `tar` sube a 8.2.3 (#171). `pnpm --filter muzicmania-website exec tsc --noEmit`, ESLint y `node --check mobile.js` verdes.
- **Workflows:** `build-mobile.yml` compila iOS en `macos-15-intel` con `--target aarch64 --no-sign` (IPA arm64 sin firma; se descarta `aarch64-sim`/`x86_64` en Intel por el fallo de `ARCHS` nulo y evita la cola de `macos-latest` arm64); `build-launcher.yml` macOS compila `app` y crea el DMG con `hdiutil create -srcfolder` para evitar `bundle_dmg.sh`/`Resource busy`; publish Android no sobrescribe un asset ya publicado.
- **Release móvil:** APK arm64 `1.0.2-beta` (`versionCode 10002`, `buildNumber 3`, `161.708.576` bytes, SHA256 `5FDB6EC2E269C3AE3CFBEB8C9D2CB26C535060964179C964F4F9D9325797D7A3`, etiqueta `MuzicMania Android`, firma debug `A06735B2…8281`), release `mobile-v1.0.2-beta`; actualizados `mobile-downloads.json`, `versions/android/1.0.2-beta/manifest.json`, `build.config.json`, `package.json`, `tauri.conf.json`, `build.gradle.kts`, fallbacks y changelog `mobile-v1.0.2-beta`. `MOBILE_APP_SYSTEM.md` y `LAUNCHER_SYSTEM.md` actualizados. Validado en emulador: 1.0.1 detecta la 1.0.2, permiso de apps desconocidas + reanudación automática, descarga SHA-256/paquete y limpieza de APK; `mobile_secure_store/load/clear` OK. `build-launcher` run 52642599373 en verde (6/6, macOS x64/arm64 con DMG `hdiutil`). `TODO.md` intacto.


## Historial — Sesión 29 dic 2026 (editor Rhythmor: imágenes, modales dentro de play y portadas)

- **Subida de imágenes:** la ruta `/api/community/upload` fallaba en Cloudflare Workers con `Could not load the "sharp" module using the linuxnull-x64 runtime` (el binario nativo no existe en workerd). `imageAutomod.ts` ahora importa `sharp` dinámicamente y, si no está disponible, valida magic bytes, formato, límites y dimensiones reales (PNG/JPEG/WebP) con parser puro en JS; el cliente del editor ya normaliza a PNG con canvas y las portadas de álbum también pasan por `normalizeEditorImage`. El catch de la ruta devuelve un mensaje genérico sin filtrar el error nativo.
- **Imágenes por URL:** el CSP de MuzicMania (`img-src`) solo permitía Supabase y hosts puntuales, bloqueando cualquier URL https externa del editor. Se añadió `https:` a `imgSrc` en `middleware.ts`; las imágenes del editor usan `referrerPolicy="no-referrer"` para evitar bloqueos por Referer.
- **Inspector de capa:** oculto el campo «Tipo» cuando la capa seleccionada es una imagen (el nombre ocupa la fila completa); no aplica cambiar tipo a una capa de imagen.
- **Modales dentro de play:** `EditorModal`, el desplegable `SelectMenu` y `StudioModal` (ConfirmDialog/PromptDialog de LevelStudio/AlbumPanel) ahora portalizan con `useOverlayPortalTarget()` de `@ciszu/ui` al `[data-play-root]`/elemento fullscreen en lugar de `document.body`; Proyectos, Configuración, canciones, skins, confirmaciones y selects quedan dentro del árbol visible de play.
- **Portadas en preeditor/eventos:** las miniaturas (`TrackThumb` de LevelStudio, `EventCover` de EventsClient, `AlbumCover`/`LevelCover`, `SongCover` de MultiplayerLobby y previews del editor) usaban un `<span>` inline con `h-* w-*`; el navegador ignoraba altura/anchura y la imagen tomaba el tamaño natural (178px en eventos en vez de 96px). Se añadió `block` a los contenedores para respetar las dimensiones fijas.
- **Validación:** `pnpm --filter muzicmania-website exec tsc --noEmit`, ESLint de los archivos tocados y `pnpm --filter muzicmania-website run build:vinext` verdes; fallback de `sanitizeUploadedImage` probado sin sharp (PNG/JPEG válidos y rechazo de bytes basura). `TODO.md` intacto.


## Historial — Sesión 29 dic 2026 (launcher: sesión/guard en paneles, fullscreen y assets; editor: zoom/pan con lupa y mano)

- **Paneles embebidos del launcher con sesión:** `launcher_open_embed`/iframe del hub (`/profile`, `/settings`, páginas) ahora reciben la sesión web del launcher por `postMessage`. Nuevo comando Tauri `launcher_embed_session` (obtiene la sesión Supabase desde el `launcher_token`, sin exponer el token al iframe); script inline en el `<head>` de MuzicMania escucha `muzic-launcher-embed-ready`, guarda la sesión en `localStorage`/`sessionStorage` y `AuthProvider` la aplica con `supabase.auth.setSession` sin recargar ni volver a pedir login. El guard Cloudflare se mantiene por sesión del launcher: `launcher.js` guarda `muzic_launcher_guard_verified` y lo envía al iframe; `CloudflareGuard` desactiva en webviews nativos (`isLauncherRuntime`) y en iframes ya verificados, y avisa al launcher al verificar (`muzic-launcher-guard-verified`).
- **Fullscreen online:** el `/play` dejó de pedir `requestFullscreen` automáticamente cuando corre en el launcher (solo la app móvil lo hace); en el launcher el contenedor usa `100vh` sin marco y el botón de pantalla completa alterna el maximizado nativo de Tauri (`maximize`). Evita el layout a saltos y el fullscreen descolocado del webview hijo.
- **Assets del hub:** el boot de `/play` ya no bloquea en las 4 portadas del CDN (se precalientan en segundo plano); el mínimo visual bajó a ~420 ms. Se agregó `preconnect`/`dns-prefetch` a Supabase, preload de logos estacionales en el `<head>`, `priority` en isotipo/logotipo del hub y fallback de temporada por fecha en `SeasonIsotipo`/`SeasonLogotype`/`GradientLogo` para evitar la doble carga base→estacional. `index.html` del launcher precarga logos y fuentes locales y abre conexiones al CDN/sitio.
- **Editor Rhythmor (zoom/pan):** `EditorCanvas` envuelve el lienzo en un viewport con zoom (rueda del ratón alrededor del puntero, botones `−`/`%`/`+` y restablecer, rango 25%–500%) y pan; se añadieron las herramientas **Lupa** (`Z`) y **Mano** (`H`) con atajos configurables en `editorPrefs`, iconos SVG, cursor adecuado y pan con botón central/rueda. La vista se comparte entre los modos preview y editor del centro.
- **Validación:** `pnpm --filter muzicmania-website exec tsc --noEmit`, ESLint de los archivos tocados, `pnpm --filter muzicmania-website run build:vinext`, `cargo check` del launcher y `node --check` de `launcher.js` verdes; prueba Playwright local del editor verificó zoom con rueda (100%→143%), lupa (→186%) y arrastre con mano (+80/+40 px). `TODO.md` ajeno intacto.


## Historial — Sesión 30 dic 2026 (MuzicMania: offline, grabación HOLD y paquetes de skins con paletas)

- **Modo offline (launcher):** rediseñado el shell `launcher/src-tauri/splash/local/` (`index.html` y `local.css`) con hub, menús y vistas alineados al hub online de `/play`: sidebar con títulos de sección, cards de modos con icono/acento/estado, grid compacto de opciones, cards de perfil/estadísticas/última actualización, preview con datos, ecualizador animado, estética unificada en Solo/1 vs 1/Inventario/Configuración/Editor, temas claro y oscuro con tokens y responsive móvil; CSP intacta (`connect-src 'none'`). `local.js`/`local-versus.js` sin cambios y `node --check` verdes.
- **Editor (Rhythmor) — grabación de HOLD:** en `LevelEditor.tsx`, al mantener una tecla de flecha ≥0.5 s se registra un `hold` desde la pulsación hasta el soltado; si se suelta antes queda como `tap`. `recordHeldRef`, `releaseRecordedLane`, `flushRecordedHolds` (al detener, pausar o desmontar), keydown/keyup en captura sin interferir con otras teclas; se puede pulsar otra flecha mientras se mantiene la primera.
- **Sistema de skins (flechas + estelas):** cada arrow skin es ahora un paquete (`muzicmania.skin_packages` + `skin_package_items`, RLS y grants) que entrega la flecha y su estela (`${arrowId}_tail`); precio del pack siempre menor que la suma de componentes y detalle de tienda permite comprar el artículo faltante si ya se posee una parte. Catálogo ampliado: +50 label skins y +50 marcos (`EXTRA_LABEL_TITLES`/`EXTRA_PROFILE_FRAMES` en `@ciszu/ui`, sembrados en `shop_items`), +16 flechas/estelas extra (`skinCatalogExpansion.json`, `arrowSkins.ts`). Migración `20261230000001_muzicmania_skins_packages_palettes.sql` aplicada en Supabase: 41 paquetes, 41 estelas, 82 componentes, 4 estelas auto-otorgadas a dueños previos de flechas, categoría `tail_skin` permitida y columnas `profiles.skin_palettes`/`skin_loadout`.
- **Paletas y loadout por tecla:** propuesta B (paletas/tintes): hasta 4 paletas por usuario y 24 tintes por paleta con color exacto/cuentagotas sobre píxel, hue/saturación/brillo y extracción (0 = exacto, más = radio); `getPaletteContext` transforma fill/stroke/glow/stops en canvas y `resolvePaletteColor` en previews. `skin_loadout.lanes[0..3]` guarda arrow, tail y paleta por tecla; API `/api/profile/skin-style` GET/PATCH valida propiedad y límites y limpia el equipado global antiguo; `/api/shop/skin-packages` + `/purchase` (RPC `purchase_skin_package`) y `/api/shop/items` oculta flechas/estelas individuales. Inventario: `SkinInventoryPanel` con controles por tecla y `SkinPaletteStudio` (único lugar para editar/guardar paletas); tienda: `SkinPackagesStore` equipa el pack en las 4 teclas. Motores Canvas/Pixi/Phaser reciben `setSkinLoadout`; el Canvas dibuja flechas por carril y estelas reales en holds.
- **Validación:** `tsc --noEmit` de MuzicMania y `@ciszu/ui`, ESLint de archivos tocados, `build:vinext` completado; API dev verificada (`/api/shop/skin-packages` 200 con 41 packs y precios < suma, `/api/shop/items` sin arrow/tail), smoke Playwright de `/play` y offline sin errores de página, canvas gradient expando y lógica de paletas verificados con `tsx`. `TODO.md` ajenos intactos; sin commit.

_Última revisión: 30 dic 2026._ Relacionado: `STATUS_SYSTEM.md`, `STORE_ECONOMY_PLAN.md`, `LINUX_SYSTEM.md`.


## Historial — Sesión 30 dic 2026 (MuzicMania: launcher, offline local, /play y app Android)

- **Launcher escritorio:** maximizado robusto (`launcher_maximize` idempotente + sincronización de bounds del webview hijo); volumen maestro 0–100 persistido en `DesktopSettings.master_volume` y aplicado al webview online (`window.__muzicSetMasterVolume`) y al shell offline (`postMessage`/`localStorage`); invitados siempre pasan por login al abrir (online/offline) con botones de login visibles; idiomas limitados a `es-latam`, `es-es`, `en-us`, `en-uk`; campana/notificaciones retiradas de la UI.
- **Offline local:** hub sin Tienda/Editor/Eventos/Inventario; botón de tema muestra `Chanson Dirge`/`Hymn Chant`; importación de niveles `.melodevyl.json`/`.chart.json`/locales/notas crudas en Solo y Multijugador; listas con búsqueda, filtros, orden, iconos de dificultad y complejidad real; 16 pistas oficiales con audio/portada locales y 48 charts oficiales (`local/official-data.js`); Solo y 1v1 con estética del multijugador online, HUD, holds/minas, juicios, pausa con overlay y cuenta atrás, auto-pausa, resultados y volumen maestro.
- **Web `/play`:** iconos SVG con tamaño correcto; topbar del launcher sin `Perfil/Soporte/Créditos/Web [ESC]`; única campana dentro de `/play` junto al engranaje de cuenta (visor dentro de play) y eliminada de Navbar/SettingsHeader; modo teléfono en web por UA/puntero táctil (HUD móvil, controles táctiles, sin atajos PC); idiomas filtrados a los 4 soportados con textos de sidebar/opciones/pausa/disclaimer traducidos; `/api/launcher/oauth/google` exige MFA y código `ELEV-` para staff.
- **App Android:** nombre `MuzicMania` (`strings.xml`), iconos SVG corregidos, hub redimensionado y clickeable, invitado siempre a login al reiniciar (reutiliza `GuestXXXXXX`) con chip de login visible; login con Recordarme, MFA/OTP, passkeys/WebAuthn con fallback web, Google nativo con fallback y flujo `mfa_required`→login web / `staff_guard_required`→`ELEV-`; updater con descarga directa `DownloadManager`, polling, persistencia y fallback navegador/tienda; ajustes con iconos, login, borrar caché y datos nativos; 4 idiomas. Sin nueva versión/APK (sigue `1.0.2-beta`).
- **Validación:** `node --check` de JS del launcher/offline/móvil, `cargo check --offline` (launcher y móvil), `tsc --noEmit` de MuzicMania y `@ciszu/ui`, ESLint focalizado, `build:vinext` y pruebas Playwright (offline local, móvil, web) verdes; `TODO.md` ajenos intactos.

_Última revisión: 30 dic 2026._ Relacionado: `STATUS_SYSTEM.md`, `LAUNCHER_SYSTEM.md`, `MOBILE_APP_SYSTEM.md`.


## Historial — Sesión 30 dic 2026 (MuzicMania: paletas/partículas, paquetes de tienda, Rhythmor y secretos)

- **Paletas y splash:** `SkinInventoryPanel` estiliza la lista de paletas con dropdown propio, iconos y miniaturas; `SkinPaletteStudio` rediseña sliders (neón), añade iconos a todos los controles, botón Descartar cambios y lupa de cuentagotas (píxeles ampliados + muestra/hex). Las partículas ("splash") se asignan por tecla (`particle`/`particlePaletteId` en `skin_loadout`), tienen paleta y preview propias (`CosmeticVisual`, `getParticleSkinVisual`), y `useGameEngine` aplica skin/paleta por carril en `perfect`; `/api/profile/skin-style` valida propiedad de partículas y paletas.
- **Paquetes de tienda:** `SkinPackagesStore` muestra Publicado por/Autor (`CreatorLine`), precio original tachado, rebaja/ahorro, favorito/guardar/deseado, menú de 3 puntos, vista previa, carrito y detalle con los 2 artículos reales y sus opciones; `StorePanel`/`CartDrawer`/`CartPage` soportan paquetes en el carrito y checkout mixto; APIs `/api/shop/skin-packages`, `/api/shop/interactions` y `/api/shop/cart/checkout` ampliadas; migración `20261230000002_muzicmania_skin_package_interactions.sql` aplicada en Supabase (tablas `skin_package_favorites/saves/wishes` con RLS y triggers).
- **Rhythmor y play:** botón `Config` en la biblioteca `LevelStudio` y `Config Rhythmor` en las opciones de `/play` (`RhythmorConfigModal` + `EditorConfigModal`); botones `Página completa` con icono en inventario de `/play`, `InventoryModal` y `SeasonHubPanel`.
- **Secretos:** `deliverRewards` comprueba `userRewardExists` y no reentrega/rebota secretos ya obtenidos; el botón manual `Ver secreto` de recompensas activas sigue disponible.
- **Validación:** `tsc --noEmit` (MuzicMania y `@ciszunetwork/utils`), ESLint focalizado, `build:vinext`, API dev (`skin-packages` 200 con 41 paquetes, interactions 200) y preview Playwright (dropdown, partículas, pack/detalle, sliders/lupa/descartar) verdes; `TODO.md` ajenos intactos.

_Última revisión: 30 dic 2026._ Relacionado: `STATUS_SYSTEM.md`, `STORE_ECONOMY_PLAN.md`, `PROJECT_HISTORY.md`.


## Hotfix 30 dic 2026 (manifiesto launcher 2.6.45 Linux)

- Corregidos `size`/`sha256` de DEB y RPM 2.6.45 Linux x64 en el manifiesto firmado y registros de descargas (los assets de GitHub habían cambiado tras el build); manifiesto regenerado y firmado con la clave Ed25519 de producción. `launcher_start_update` reintenta el mirror ante mismatch de tamaño y la UI muestra un error legible.

## Historial — Sesión 31 dic 2026 (MuzicMania: launcher 2.6.46, iconos, volumen visible y stage loader en /play)

- **Launcher 2.6.46 beta:** publicada release `launcher-v2.6.46-beta` (CI run `52898631613` verde 6/6) con DEB/RPM/AppImage Linux x64 y NSIS Windows 10/11 x64; se completó la iconografía de todos los botones del launcher (estáticos y dinámicos) y se hizo visible/usable el volumen maestro en Configuración con botón de silenciar/restaurar. Artefactos: DEB 23.736.522 bytes (`F64FF718…E07E`), RPM 23.740.158 bytes (`1E30B039…043B`), AppImage 126.409.208 bytes (`39C0C265…D60D`); Windows 23.669.362 bytes (`83BCDC95…6F59`).
- **`/play`:** corregido el recuadro negro superior y la scrollbar en launcher/webview (padding-top de `SiteMain` a 0 y overflow oculto en los modos sin chrome); nuevo `StageLoadingOverlay` para cada cambio de stage (modos, hub, resultados, game over), `handleStartGame` garantiza loader al entrar/salir a jugar y `MultiplayerLobby` envuelve crear/unirse a sala y carga de nivel con `withStageLoader`.
- **Manifiesto/registro:** manifiesto firmado regenerado (Ed25519 verificado; `beta.latest = 2.6.46`) y sincronizado en las 3 copias versionadas; `downloads-registry.json`/`downloads-latest.json` añaden Linux x64 y Windows 10/11 x64 de 2.6.46 (Windows sale de 2.6.41). README y docs actualizados.
- **Validación:** tsc, ESLint focalizado, `build:vinext`, `cargo check --offline`, `node --check`, Playwright del launcher con Tauri mockeado (119 botones con icono; slider/mute verificados) y de `/play` (viewport 900/900, padding 0 y loaders por stage); AppImage local compilado y subido. `TODO.md` ajenos e `image/` intactos.

_Última revisión: 31 dic 2026._
## Historial — Sesión 31 dic 2026 (MuzicMania: launcher 2.6.47, misiones, inventario inteligente y avisos de temporada)

- **Launcher 2.6.47 beta:** release `launcher-v2.6.47-beta` publicada por CI (run `52918746047`, 7/7 jobs) desde el commit `5500dc36`; confirmación de actualización durante partida (ir al HUB y actualizar / seguir jugando), cosméticos sincronizados al instante en titlebar y hub vía `postMessage`, Últimos cambios con tarjetas sin overflow/modal/likes reales, panel staff exclusivo Mod Bug · Modo debug y footers `2024-2027`. Artefactos: DEB `23.748.124` bytes (`29218016…CA805`), RPM `23.757.365` (`29660BA6…E9C73`), AppImage `126.421.496` (`B3B38A38…4EFAB`), Windows x64 `23.681.187` (`B0F6BC95…660F24`).
- **Misiones/recompensas:** misiones con búsqueda, filtros, orden, agrupación, secciones de 6 con paginación tipo libro, iconos/colores propios, tags de temporada clicables, pluralización automática y botón inteligente de potenciadores; claim individual/todo con toast único, notificaciones persistentes por recompensa y modal detalle/resumen portalizado al árbol de juego.
- **Inventario/skins/paletas:** bundles por teclas con contador de cambios y Reequipar/Desequipar, equipamiento individual, paletas por skin con cupo 4/ilimitado Premium, búsqueda/filtros/orden y copiar/pegar/clonar, cursor crosshair en cuentagotas, Conjuntos (`profiles.skin_sets`; migración `20261231000002_muzicmania_skin_sets.sql` aplicada) con undo/redo/clonar y límites por plan, barra sticky, título oculto en embed, favoritos optimistas y preview de valor.
- **Perfiles, temporada y web:** posición global real vía `/api/profile/global-rank`, stats reales sin placeholders, aviso de fin de temporada a ≤12 h con endpoint protegido y workflow horario, Rhythmor con copiar/pegar/clonar niveles, stage loader con isotipo oficial y sidebar de cambios real en `/play`, modales de avatar centrados y cierres con icono propio.
- **Integridad y validación:** manifiesto Ed25519 regenerado (`beta.latest = 2.6.47`) y sincronizado en las 3 copias; registro de descargas actualizado con Linux x64 y Windows 10/11 x64; tsc, ESLint, `build:vinext`, `cargo check --offline`, `node --check` y Playwright verdes.

_Última revisión: 31 dic 2026._
## Historial — Sesión 31 dic 2026 (MuzicMania: launcher 2.6.48, embed seguro, marcos dinámicos y OTP visible)

- **Launcher 2.6.48 beta:** release `launcher-v2.6.48-beta` publicada por CI (run `52934175599`, 7/7) desde el commit `2efc8e9a`; el updater descarga los artefactos con el nombre canónico (sin `MuzicMania-2`), Rust fusiona parches parciales de cosméticos (`launcher_update_profile`/`handle_launcher_profile`) y los mensajes del iframe se validan por `source`/`origin`. Artefactos: DEB `23.752.432` bytes (`173F4CE7…BC3B0`), RPM `23.760.954` (`9DD53DA0…3DA04B`), AppImage `126.425.592` (`A3699FD7…F143D97BAB`), Windows x64 `23.685.169` (`8C7CC360…DB7EA1F`).
- **Modo embedido:** nuevo `embedBootstrap`/`EmbedModeGuard`/`embedNav` y `ChromeMode` reactivo; conserva `embed=1&launcher=1` en navegación SPA y redirects legacy, bloquea Play/login/registro/editor/launcher/descargas con el modal «El modo embedido te prohíbe hacer esto», intercepta externos/`window.open` y mantiene operativas las acciones de misma página (MFA/OTP, pestañas de ajustes).
- **Marcos y perfiles:** respuestas de login/OAuth/complete del launcher con `profile_frame`, `equipped_title`, `label_skin`; parches parciales sin borrar el marco; detección de runtime embed en Linux; tienda/inventario/settings y perfiles públicos de las 4 webs sincronizan marcos y títulos.
- **OTP/correo/registro:** plantillas con código claro visible (`bgcolor="#f8fafc"`), `{{ .Token }}` literal, SMTP de Workers con `cloudflare:sockets` TLS 465, reenvío real al reutilizar códigos, limpieza de códigos fallidos y `SupabaseEmailOtpPanel` para verificar el OTP de Supabase en el registro. Activación OTP + creación de API key probadas de extremo a extremo con correo real y datos de prueba eliminados.
- **CI/seguridad:** override `ws@<8.23.4 → >=8.23.4` en `pnpm-workspace.yaml` y lockfile; `pnpm audit (SCA)` y CI `b6c21666` verdes; manifiesto Ed25519 regenerado (`beta.latest = 2.6.48`) y registros/deploy Cloudflare verificados.

_Última revisión: 31 dic 2026._

## Historial — Sesión 31 dic 2026 (MuzicMania: launcher 2.6.49 en todas las arquitecturas y Android multi-ABI)

- **Launcher 2.6.49 beta:** release `launcher-v2.6.49-beta` publicada por CI (tag run `53031449957`, 13/13; build main `53029370226`, 12/12) desde el commit `36b29ae5`. Incluye Windows 10/11 x64/x86/ARM64, macOS Intel x64/Apple Silicon arm64, Linux x64/ARM64 DEB/RPM/AppImage, Flatpak x64/ARM64, Snap x64/ARM64 y Pacman Arch x64; `collect-launcher-assets.mjs` publica 19 assets canónicos y `SHA256SUMS.txt`; el `publish` solo corre con la matriz completa en verde.
- **CI/empaquetado:** `build-launcher.yml` añade targets `i686-pc-windows-msvc` y `aarch64-apple-darwin`, runners ARM y jobs `flatpak`/`snap`/`arch`; scripts `build-flatpak-ci.sh`, `build-snap-ci.sh` y `build-arch-ci.sh` incluyen políticas/logo y compilan en CI; manifestaciones y README de AUR/Flatpak/Snap/metainfo a 2.6.49 con fuente `muzicmania-2.6.49-src.tar.gz` y SHA-256.
- **Android multi-ABI:** `build-mobile.yml` compila `arm64-v8a`, `armeabi-v7a`, `x86_64` y `x86`; APKs publicados en `mobile-v1.0.2-beta` (firma debug estable y SHA-256); `mobile-downloads.json` con `directs` por ABI, `/api/download/android?arch=`, `/api/download/mobile` y `/api/download/registry` actualizados; página `/download` con botones por ABI.
- **APIs/registro/manifiesto:** `/api/download/windows` x86/x64/arm64; `/api/download/linux` x64/arm64 y formatos appimage/deb/rpm/flatpak/snap/pacman; nueva `/api/download/macos`; manifiesto Ed25519 regenerado y verificado (`beta.latest = 2.6.49`) sincronizado en launcher, `website/public` y `website/src/data`; `downloads-registry.json`/`downloads-latest.json` con las 19 variantes de escritorio.
- **Límites/cuentas:** macOS DMG sin firmar/notarizar e iOS debug sin firma (Apple Developer Program necesario para firma/notarización/IPA/App Store); Flatpak/Snap/AUR directos en GitHub Releases, tiendas Flathub/Snap Store/AUR requieren cuenta/revisión. `TODO.md` ajenos e `image/` intactos.
- **Validación:** `build-launcher` main 12/12 y tag 13/13 verdes; `build-mobile` run `53023271453` 5/5 verde; `pnpm typecheck`/ESLint/`build:vinext` y deploy Cloudflare verificados; API de descargas y manifiesto comprobados en vivo.

_Última revisión: 31 dic 2026._
## Historial — Sesión 31 dic 2026 (MuzicMania: inventario, conjuntos, paletas y leaderboard)

- **Valores de inventario:** migración `20261231000003_muzicmania_earned_cosmetics_prices.sql` aplicada; marcos/labels staff y racha dejan de valer 1 Beatz y pasan a 25.000–500.000 Beatz solo para cálculo (siguen ocultos de la tienda).
- **Inventario web:** filtros sticky completos en Favoritos/Guardados/Deseados; contador en el tab `Objetos (N objetos)`; saldo Beatz enlaza a `/settings?tab=billing`; pills de valor, saldo y moneda de temporada en la fila de tabs.
- **Conjuntos:** optimizados sin autoguardado de Default, botón Descartar junto a Guardar, Aplicar restablece el último guardado y confirmación al cambiar de conjunto con cambios sin guardar.
- **Paletas/tarjetas/leaderboard:** editor de paletas y confirmaciones sobre el modal de inventario; tarjetas de skins con descripción, interacciones, menú, autor/publicador; texto de partícula corregido; portadas en búsqueda de álbum/track del leaderboard. `tsc`, ESLint y `build:vinext` verdes.

_Última revisión: 31 dic 2026._
## Historial — Sesión 31 dic 2026 (MuzicMania: agenda independiente, IDs universales y devcon)

- **Agenda independiente:** migración `20261231000004_muzicmania_agenda_system.sql` aplicada; `agenda_entries`, `agenda_auto_overrides`, `agenda_templates` y `profiles.agenda_preferences`; resolver `src/lib/agendaServer.ts` con sistemas `season|pass|event|decoration` independientes, ventanas UTC exactas, overlays `replace`/`adjacent`, plantillas y calendario automático editable/desactivable; `/events` muestra agenda activa/futura y toggles por usuario; decoraciones múltiples por capas.
- **Pases/eventos/monedas:** funciones SQL de XP, wallet, reclamos, eventos y promos desacopladas del mes; eventos simultáneos; `season_currencies.id` UUID; API/checkout/shop usan la temporada compuesta.
- **IDs y conversiones:** shop_items/skin_packages/point_packages/season_currencies localizables por UUID/slug/nombre; IDs visibles en debug y copiables; `item-convert`/`item-refund` masivo y `pass-retro` con dry-run; devcon actualizado en CLI, Studio y `dev_console.ps1`. Documento `AGENDA_SYSTEM.md`.
- **Validación:** `tsc` (website/ui), ESLint focalizado, `build:vinext`, `node --check` y pruebas devcon verdes; `TODO.md` ajenos e `image/` intactos.

_Última revisión: 31 dic 2026._

## Historial — Sesión 1 ene 2027 (Auditoría integral, limpieza de caches y referencias)

- **Limpieza de artefactos:** eliminados `.next`, `.cloudflare`, `.vinext` y `.turbo` de las 4 webs (incluida MuzicMania anidada), `.turbo` raíz, `.wrangler`, `.playwright-mcp`, logs temporales de `test/website/debug/local-logs`, `.opencode/temp/{ciszu-launcher-build.log,ciszubot-dev.log,mobile-build.log,deepseek/facade-dist}`; ~2,9 GiB liberados en NTFS (2,3 → 5,2 GiB libres). Se preservaron `backup-cloud.log`, `ffmpeg-patched`, `opencode-fedora` (con backup de librería Resolve) y `releases.tsv` por estar referenciados/respaldar datos. Queda `projects/ciszubot/website/.next/corrupt-old` con handle NTFS obsoleto (`OSError 116`).
- **Leaks/seguridad:** 0 tokens/secretos en 3.307 archivos de texto rastreados y en 5.921 logs temporales/untracked (patrones GitHub, AWS, Stripe, Google, JWT Supabase, Resend, claves privadas); `.env.local`, `services/supabase/.env` y `.opencode/` están gitignored. **Hallazgo PII:** `projects/ciszu/docs/pdf/ACTA.pdf` era en realidad un DOCX ajeno (TecnoRed) con 7 correos y 10 C.I. de terceros; `ACTA.md`/`ACTA.txt`/`ACTA.pdf` de `projects/ciszu` estaban corruptos/binarios. Se regeneraron desde el `ACTA.docx` oficial (pandoc + PDF real Chromium) en `docs/` y espejo `website/public/docs/`, con media extraída; el `ACTA.docx` oficial contiene datos del fundador (revisar si deben ser públicos) y la historia Git aún conserva el archivo antiguo (pendiente purga con git filter-repo/BFG).
- **Referencias/duplicados:** corregidos enlaces relativos del README de MuzicMania en 4 copias (`docs/md`, `launcher/public`, `mobile/public`, `website/public`) y el enlace `LICENSE` de `projects/ciszupy/README.md` → `python-package/LICENSE`; 0 enlaces markdown relativos rotos en docs rastreados. 264 grupos de archivos idénticos clasificados como sincronización esperada (161 docs md/txt↔public, 100 copias multiweb/config, 2 wrappers index, 1 iconos); sin duplicados basura.
- **Supabase advisors (obwzzmbvkrcscqwptlqo):** Security WARN: `function_search_path_mutable` 1 (`muzicmania.charm_price`), `anon/authenticated_security_definer_function_executable` 5+5 (`agenda_active_key`, `agenda_active_pass_key`, `agenda_currency_for_key`, `notify_inventory_item_granted`, `refresh_badges_on_role_change`), `auth_leaked_password_protection` 1 desactivada; INFO `rls_enabled_no_policy` 82. Performance WARN: `auth_rls_initplan` 60, `duplicate_index` 1 (`muzicmania.custom_levels`: `custom_levels_published_idx` = `idx_custom_levels_public`); INFO `unindexed_foreign_keys` 49, `unused_index` 124. Health: 0. Sin cambios aplicados en DB (auditoría).
- **Estado webs (live):** `www.ciszu.run.place` 200, `antony.ciszu.run.place` 200, `muzicmania.ciszu.run.place` 200 (agenda API 200, `seasonKey=2027-01`), `bot.ciszu.run.place` 200; workers.dev redirigen 200 a la fachada; `ciszu.run.place`, `ciszu.work.gd`, `ciszu.linkpc.net` 200 → `www.ciszu.run.place`. Commit `1587693f` con CI/Deploy/Repo Guard verdes.

_Última revisión: 1 ene 2027._

## Historial — Sesión 1 ene 2027 (MuzicMania: editor multi-chart, detalle, API tokens y 100 niveles CC BY 4.0)

- **Editor / modelo:** dificultad general de 5 niveles oficiales (`Easy/Normal/Hard/Convert/Expert` = Acoustics/Tuning/Chorus/Convert/Symphony) separada de los 3 slots de complejidad (`easy/normal/hard`) con variantes en `chart.variants` y `chart.meta.difficultyRating` (1-20 estrellas); el chart base copia la variante Normal y se conservan eventos y elementos por slot. Migración `20270101000001_muzicmania_difficulty_convert.sql` aplicada en Supabase (check de dificultad con `Convert`).
- **Selección y edición:** herramienta Seleccionar + Lazo debajo; selección múltiple (Shift/Ctrl), marquee/lazo en timeline (flechas, eventos y keyframes) y en el lienzo/preview; copiar/pegar/eliminar, invertir carriles (espejo, incluye holds), ajustar duración de holds, menú contextual con acciones y atajos Ctrl+C/V/A; botones de slot de charteo (copiar/pegar/vaciar) y estrellas de dificultad.
- **Skins y detalle:** colores de skin aplicados a carriles/notas/ holds (degradado, sin amarillo) y línea de acierto del preview; panel de detalle con iconos en Récord Personal/Global, Récord Global enlaza al leaderboard completo (sin botón inferior), complejidad con icono/colores/desglose y pill inteligente con delta vs Normal, botón Jugar con gradiente del acento del cover/banner; estrellas y resumen de variantes para niveles comunitarios; `Convert` integrado en filtros/etiquetas/play.
- **API tokens:** `IconSelect` propio (sin `<select>` nativo) con icono/hint/check por opción en orden y expiración; iconos en labels de Nombre/Descripción/Expiración/Nueva duración; 2FA/passkeys integrados con detección de autenticador de plataforma (`webauthnSupport`).
- **Contenido:** 100 niveles originales de Kevin MacLeod (incompetech.com, CC BY 4.0; 10 álbumes × 10 pistas: Hits Reconocibles, Electrónica & Synth, Rock & Distorsión, Jazz Blues & Funk, Épica Cinematográfica, Misterio & Terror, Humor & Videojuegos, Clásica & Piano, Folk & Mundo, Pop Polka & Escenario) subidos como `ciszukoantony` (autor original Kevin MacLeod, licencia y fuente declaradas, 100 audios MP3 + portadas 640×640 + banners 1280×720 + 10 portadas de álbum; archivos locales en `Francisco Garcia A. M/Audios/Musica/KM - ... [CC-BY 4.0].mp3`). Cada nivel: BPM real, 3 variantes crecientes (105–1546 flechas), 42–182 eventos con sentido (inicio, fondos, pulsos, partículas, cámara, velocidad, cierre), rating 1–20 (distribución Easy 11 / Normal 24 / Hard 29 / Convert 30 / Expert 6), `track_id` `kevin-macleod-*`/`km-*` y 100 publicados verificados en `muzicmania.custom_levels` y API.
- **Notas:** token de MuzicMania guardado cifrado en vault (`CISZUKOANTONY_MUZICMANIA_API_KEY`); durante la carga el Worker de producción devolvió 1102 (CPU) en el camino de auth por API token (PBKDF2), por lo que los últimos niveles se publicaron contra la API local (`dev:vinext`) y el chart completo se persistió por SQL (Management API/psql) manteniendo propietario `ciszukoantony`. Sin commit ni deploy en esta sesión.

_Última revisión: 1 ene 2027._

## Historial — Sesión 1 ene 2027 (MuzicMania: correcciones de detalle, álbumes/covers reales, discos, velocidad y reglas)

- **Commit `8fe75271` desplegado:** Cloudflare Worker OK; corregido Cloudflare 1102 en auth con API token migrando el hash de tokens de PBKDF2 a SHA-256 (compatibilidad legacy con migración al vuelo). Perfil público en detalle (hover/clic en autor y uploader; modal de perfil; si el autor no tiene cuenta → toast "Este autor no está asociado a ninguna cuenta." y sin icono de verificado). Likes de niveles comunitarios en el selector (`/api/tracks/like` acepta `community_<uuid>` y stats incluye likes propios). Filtros corregidos y filtro por autor/usuario.
- **Pase de temporada:** el XP de `grant_level_upload_reward` ya no otorga XP de temporada (solo Beatz/tarea); se revirtieron los 5000 XP de subidas del 2027-01 (pase 100 → 0, perfil 9/6723 → 5/1723, histórico 33/1663) y se limpió el `xp_ledger` de `level_upload`.
- **Datos reales:** los 100 niveles se reasignaron a **55 álbumes reales** (Apple Music/MusicBrainz/incompetech) en estado `closed_public`, con portadas originales descargadas (una por track y una por álbum); se eliminaron los 10 álbumes temáticos inventados. Se reemplazó `Bet You Can ver 2` por `Bet You Can` (álbum real Exhilarate) para eliminar el único caso sin portada real. Cada nivel tiene `disc_url` (disco PNG generado con portada/colores/título) y 3 fondos propios (URLs) usados en eventos `background_change`; `chart.meta.backgroundUrl` apunta al fondo 1.
- **Velocidad:** por complejidad se guardan `variants.{easy,normal,hard}.speed` y `trackSpeed` (100 niveles actualizados con velocidades crecientes según rating); el motor aplica `complexitySpeed` a la caída y `trackSpeed` al audio; nuevos eventos `track_speed_change` y keyframes `speedKeyframes`. El detalle muestra «Velocidad ×…» con delta vs Normal; selector y leaderboard tienen filtro de velocidad (lento/normal/rápido) y el selector ordena por velocidad. Editor añade controles de velocidad chart/track, keyframes de velocidad y eventos de fondo con URL/subida/temas.
- **Reglas de publicación:** `Normal` obligatorio; complejidades opcionales se bloquean en el detalle con aviso; publicación bloqueada en cliente y servidor si Fácil ≥ Normal o Difícil ≤ Normal (`validateComplexityStructure`). Nueva dificultad `Unclassified` (sin estrellas) en editor, filtros, API, BD y leaderboard; aviso de sanción al declarar dificultad manual + botón de detección automática (`detectLevelDifficulty`) que pondera flechas, velocidad, eventos y duración sin disclaimer. Nueva opción devcon `audit-levels` (menú MuzicMania Studio y CLI) con lista de niveles sospechosos (ID, autor, título, URL, dificultad declarada/detectada, complejidades, velocidades, fechas y motivos).
- **Mini editores:** generador visual en el editor para disco, portada y banner/fondo (colores, imagen con zoom/recorte/redondez/opacidad, textos, descarga PNG y subida directa) y botón equivalente en portada de álbum.
- **Verificación:** tsc y ESLint focalizados verdes; auditoría devcon: 1 sospechoso (nivel de prueba antiguo `Testing tasty`); 100/100 niveles publicados con portada, disco, álbum real, variantes crecientes, fondos URL y velocidades crecientes.

_Última revisión: 1 ene 2027._


## Historial — Sesión 2 ene 2027 (MuzicMania: modo álbum/gauntlet, ranked multijugador, privacidad y menciones de artista)

- **Modo álbum/gauntlet:** `albumMode.ts` + migración `20270103000001` aplicada; selector de álbumes en modal centrado con modo Tracks/Álbumes, filtros/orden/tags/promedios por álbum, likes de álbum, quickplay doble y panel de detalle con top 5 discos, métricas, récords por track/promedio y lista de tracks; configuración sticky "Paciencia" (orden/aleatorio, track único y multiplicador x1.4, repetición x2.0, descarte), complejidad global/por track (default Normal) y estado de sanidad que desactiva XP/logros/récords online; pausa con álbum/nivel actual/siguientes y resultados por tanda; multi-álbum en salas si todos aceptan (sin repetición ni tracks no únicos).
- **Desbloqueos/editor:** orden explícito + desbloqueo por orden y por instrucción (Premium, XP, nivel, tags) en álbumes y tracks, multiselección de requisitos, bloqueo de guardado ante ciclos (`unlock_inconsistency`), candados/mensajes agrupados, filtros de bloqueados/desbloqueados y APIs `/api/albums/complete|unlocks|like`.
- **Mini reproductor:** rediseñado sin cover/nombre, autoplay al seleccionar, timeline con hover de tiempo preciso, descarga, "Crear nivel" en Rhythmor, pausa/reanudación con fade de la música master y hover accent en quickplay; cover del álbum junto al nombre con modal informativo.
- **Ranked multijugador:** divisiones tierra→muzicmaniatico con 3 tiers, copas con piso de división, recompensas XP/Beatz, unranked inicial, empatés 0, desconexión 10s/20s, team split, modos PVP/TEAM/FFA <5, salas casual/ranked, auto-match, cambio de equipo, APIs de perfil/leaderboard/resultado, modal roadmap/recompensa y anti-cheat con sanciones/compensación; leaderboard con filtros Ranked/Casual y multiselección de modos/estilos.
- **Perfil/privacidad/social:** perfil con panel ranked (emblema configurable, stats, privacidad granular), categorías niveles publicados y niveles como artista (solo menciones aceptadas de publicadores verificados), menciones de artista con aceptar/rechazar/ignorar (7d) y reenvío/revocación de certificado desde editor/menú 3 puntos; autoguardado desactivado en privacidad/seguridad (compartido y MuzicMania); menú 3 puntos en tracks/álbumes/detalle/pausa con seguir, bloquear, editar propio, certificado y denuncias ampliadas (copyright, nivel, álbum, artista, publicador); logros ranked y badge de artista ajustado a menciones verificadas.
- **Validación:** migraciones aplicadas en Supabase; `tsc` website + `@ciszu/ui`, ESLint focalizado y `build:vinext` verdes. Cambios sin commit ni deploy; `TODO.md` ajenos e `image/` intactos.

_Última revisión: 2 ene 2027._

## Historial — Sesión 2 ene 2027 (TODOs MuzicMania, CiszuBot y CiszuNetwork; cuenta, soporte y perfiles)

- **MuzicMania TODO:** `scripts/roles.js` reescrito contra REST de Supabase (service role) para eliminar el `fetch failed` al otorgar roles; `iconage` sin `label_skin=rainbow` + trigger/guardia; compartir en sistema + modal copiar/QR en perfiles, tracks, álbumes e ítems; presencia offline por defecto; plurales de seguidores/amigos; racha en perspectiva de visitante; alineación de añadir amigo; contacto/feedback con placeholders, iconos, país/dispositivo y envío real; soporte MuzicMania con `IconSelect`/iconos/etiquetas, Automod solo auditoría y categoría Creador/CC en tickets; ayuda/FAQ actualizadas con álbum/gauntlet, ranked, privacidad, menciones, compartir y denuncias.
- **CiszuBot TODO:** `DiscordMarkdownField` con emoji/ping/canal junto a código, vista previa que resuelve canales/menciones/emojis y popovers bajo toolbar; `configService` sin cachear fallos y `lang`/`help`/`hi`/menús/errores traducidos + rebuild de `dist`; heartbeat con polling 60s, foco/visibilidad/online y tolerancia 5 min con compensación de reloj; `counter_create`/`counter_edit`/`counter_sync` vía `bot_actions` con modal reutilizable «Requiere permisos» y autoguardado al crear canal; header sin colisión Invite/Information y sin encabezado duplicado; comando casamiento corregido en build y tablas verificadas.
- **CiszuNetwork/Ciszu TODO:** Danger Zone con username repetido + contraseña + ELIMINAR y advertencia final; eliminación = suspensión 15 días con backup de los 4 perfiles, anonimización pública `Deleted Account`, desindexación y revocación de sesiones; recuperación desde login con restauración de perfiles y bloqueo 30 días; finalización invalida credenciales, sesiones y service credentials; reclaim reutiliza UUID/correo con disclaimer y credenciales nuevas; baneos/mutes persistentes por UUID/IP; modal `SanctionNotice` ampliado a anticheat; cierre remoto por rango en GUI y devcon (categorías admin+ y jerarquía); testing accounts reales (auth.users + perfiles solo en webs elegidas + credenciales + restricción en `serviceLogin`); perfil `@ciszukoantony` protegido con `CISZU_PROFILE_PASSWORD` del vault (cookie HMAC); contacto/soporte/feedback compartidos en las 4 webs; ayuda/FAQ actualizadas con los nuevos conceptos.
- **Validación:** `pnpm typecheck` (UI + 4 webs), ESLint focalizado de las 4 webs, `pnpm test` (476/476), `pnpm --filter ciszubot build`, prueba real de crear/login/eliminar cuenta testing (restricción por web verificada) y `vault.ps1 crypt/verify` verdes. `TODO.md` ajenos e `image/` intactos. Commits `da07a56b` y `b2bc0b5e` desplegados en Cloudflare (4 webs) y bot actualizado en Bot-Hosting (autoPull desactivado para no pisar el bundle).

_Última revisión: 2027-01-02._

## Historial — Sesión 2 ene 2027 (Actualización documental 2027 y páginas /information)

- **Páginas /information (4 webs):** integrado el componente compartido `InfoEcosystem2027` en `@ciszu/ui` con variantes por web (ciszunetwork, ciszubot, ciszukoantony, muzicmania), textos ES/EN, estadísticas 2027, tarjetas por proyecto y timeline 2024→2027; añadido al ScrollSpy/índices como «Actualidad 2027». Actualizados stats y roadmaps obsoletos: Ciszu (6 paquetes / 125 docs), Ciszubot (v3.20.4, 179 comandos, 100 slash), MuzicMania (fases 2026/2027 completadas/activas, objetivos) y CiszukoAntony (docs y actualidad).
- **Documentación técnica:** 212 documentos en `docs/documentation` revisados con cabeceras, versiones, identificadores y cierre `2027-01-02`; `PROJECT_STATE`/`PROJECT_HISTORY` actualizados en todos los proyectos (MuzicMania, CiszuBot, CiszukoAntony, CiszuPy, CiszuGamens, CiszuAI); corregidos identificadores y fechas de cabecera.
- **Documentación pública:** 99 TXT fuente actualizados con contenido 2027 (Ciszu, CiszuBot, CiszukoAntony, MuzicMania, CiszuPy y reglas de CiszuGamens) y regenerados MD, DOCX y PDF mediante txt2md/pandoc/ReportLab para 89 documentos (ACTA conservado manual; GUIDELINES/RULES conservan su composición manual). Espejos `public/docs` sincronizados en 4 webs, launcher, mobile y `discord-bot/public/docs` (638 archivos), preservando AC3 y extras; limpiados locks `~$*.docx` y temporales.
- **Validación:** `pnpm typecheck` (UI + 4 webs), ESLint focalizado y `pnpm test` (476/476) verdes; commit y push a `main` con verificación de CI/deploys.

_Última revisión: 2027-01-02._
