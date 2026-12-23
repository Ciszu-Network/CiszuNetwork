# STATUS_SYSTEM — Estado del Ecosistema CISZU NETWORK

Versión: 2.7.13
Actualización: 2026-12-20
Identificador: STATUS_SYSTEM_V2.7.13_2026_12_20_ciszunetwork

> **Definición**: documento operativo de estado del monorepo. Se actualiza al cerrar cada
> sesión de trabajo. Refleja la foto actual de proyectos, sistemas y scripts.

## Estado actual del monorepo

### Resumen General (18 dic 2026)

| Proyecto | Website | App | Docs | documentation | public/docs/ |
|---|---|---|---|---|---|
| CiszuNetwork Page | ✅ Multi-PaaS: Cloudflare Worker activo + fachada FreeDomain (15 CNAME activos) + Vercel respaldo | — | ✅ Completo | ✅ | ✅ |
| Ciszuko Antony Portfolio | ✅ Multi-PaaS: Cloudflare Worker activo + fachada FreeDomain activa + Vercel respaldo | — | ✅ Completo | ✅ | ✅ |
| MuzicMania | ✅ Multi-PaaS: Cloudflare Worker activo + fachada FreeDomain activa + Vercel respaldo | ✅ Tauri launcher 2.6.40 beta (NSIS, publicada 20 dic) | ✅ Completo | ✅ | ✅ |
| CiszuBot | ✅ Multi-PaaS: Cloudflare Worker activo + fachada FreeDomain activa (+ bot activo) | ✅ Discord bot v3.20.4 | ✅ Completo | ✅ | ✅ |
| CiszuGamens | — | — | ✅ Histórico | ✅ | — |
| @ciszunetwork/cdn | — | ✅ Activo | — | — | — |

### Estado real (actualizado 15 dic 2026)

| Sistema | Estado |
|---|---|
| Launcher MuzicMania | ✅ 2.6.40 beta publicada (20 dic 2026): OAuth del launcher sin `about:blank`, anuncios/pill “Próximo anuncio” desactivados por completo, pantalla “Web en pausa” con retorno al juego al usar la barra de ventana, acciones ESC/salida por fragmento de URL (sin Forbidden), salida de pantalla completa en resultados y menú del play con Misiones/Twangies/Rhythmor/Eventos/Historia/Perfil; build Windows 10/11 NSIS SHA256 `A3E9D233…8F01`, release `launcher-v2.6.40-beta` y mirror CDN, manifiesto firmado y Worker `muzicmania` `55bcdce7-409d-43c5-bfcb-fa304eed087e` sirviendo 2.6.40; Linux/macOS pendientes de build en Linux/CI. Incluye 2.6.39 beta (19 dic 2026): URLs dinámicas multi-PaaS con failover entre proveedores, manifiesto/política resueltos en runtime y CSP ampliado (SHA256 `7707FD98…5A01`, release `launcher-v2.6.39-beta`). Incluye 2.6.38 beta instalada (14 dic 2026): “Jugar online” se abre en un webview hijo de la misma ventana del launcher (titlebar propio, HUB, minimizar, maximizar y cerrar siempre visibles), con puente de sesión CISZU ID, pantalla de carga y retorno al hub; el cierre durante el juego ya no congela la app (diálogo siempre visible, cierre fuera del hilo de la UI), Alt+F4 advierte, Alt+F2 vuelve al HUB y hay atajos Alt+F1–F9 + Ctrl+Shift; el juego abre con `?launcher=1` y la web desactiva anuncios; navegación híbrida con Modo Juego/Modo Web, visor iframe, menú ESC (Shift+ESC en partida), titlebar tipo navegador en Modo Web y visor embebido para páginas internas sin entrar a jugar; titlebar prioritaria sobre el juego, hub con navbar de páginas en iframe (`?embed=1&launcher=1`, sin Descargar, enlaces externos al navegador y fallback offline con reintentar/abrir web), logo y cuenta ocultos en el hub, campana oculta en Modo Web y cambio rápido de estado desde la cuenta; skin, marco y avatar del launcher sincronizados desde las páginas embebidas; modo offline con iframe local; identidad musical completa (Beatz, Twangies, Melodevyls, Albumony, Partitura, Rhythmor, Tempo, Measure, Arrows Scale); temas Chanson Dirge (dark) y Hymn Chant (light) |
| Correcciones 20 dic 2026 (OAuth/registro, launcher, play y multijugador) | ✅ Registro con Google/GitHub habilitado en las 4 webs y el launcher (`ensureOAuthAccount` crea cuenta confirmada + perfiles + vínculos si el correo es nuevo, sin bloqueo beta; GitHub sin `allow_signup=false` y correo verificado prioritario); registro avisa revisar el correo y login muestra aviso persistente para `verified/registered` y enlace caducado (`otp_expired`); botones de auth y “Local preferences” de CiszuNetwork con `AppButton` Tailwind real (sin HeroUI); anuncios y guardas de anuncios desactivados en launcher; menú de selección de track con las opciones nuevas; multijugador con limpieza atómica de salas vacías/obsoletas (timeout 10 min, trigger `updated_at`), polling como heartbeat, salida idempotente y cierre al desloguear/cerrar pestaña — ver `PROJECTS_SYSTEM.md` |
| Suscripciones Premium (MuzicMania + CiszuBot) | ✅ Implementado 16 dic 2026: Beta Trial automático (VIP en MuzicMania, Dorado en CiszuBot), compra de planes pagados con NOWPayments aun teniendo trial, cancelación con retorno automático al trial, panel de staff con step-up (activar/desactivar premium, free trial y Business) y políticas actualizadas; ver `PREMIUM_SUBSCRIPTION_SYSTEM.md`. UI con logos de marcas y selectores de periodo/moneda con iconos (16 dic) |
| Métricas reales MuzicMania | ✅ 16 dic 2026: likes/plays de library persistentes, likes de changelog compartidos (home/índice/detalle), trending real (track_stats + custom_levels), leaderboard con XP/wins/losses, filtros modalidad/tiempo/alcance y partidas ganadas/perdidas/custom guardadas; APIs tracks/changelogs/leaderboard con auth real — ver `PROJECTS_SYSTEM.md` |
| Feedback anónimo de páginas (4 webs) | ✅ 16 dic 2026: `PageFeedback` path-aware en `@ciszu/ui` + `public.page_feedback_votes` + `/api/page-feedback` con like, cifra visible, agradecimiento y quitar like sin login obligatorio |
| Códigos de canjeo PROMO / CC (4 webs) | ✅ 16 dic 2026: sistema compartido `public.promo_codes`/`promo_code_redemptions`/`promo_code_audit`/`promo_user_rewards`/`user_creator_codes`/`promo_code_requests`/`account_tags` + `/api/promo/*` en las 4 webs; panel staff (pestaña Códigos en StaffDock), devcon (`scripts/promo-codes.js`), tarjetas de canje en settings/premium/tienda/inventario, overlay de secretos rebotando, solicitudes de creador/CC en contacto, políticas actualizadas y semillas `CISZUKOANTONY` (CC, +20 Beatz) / `CISZU2027` (PROMO, +100 Beatz) — ver `PROMO_CODES_SYSTEM.md` |
| Correcciones 17 dic 2026 (racha, inventario, seguridad, UI) | ✅ CodeQL/Supabase linter resueltos (randomInt, regex, search_path y grants); Premium usa sparkles; header sin atajos de Misiones/Inventario (colores y traducciones corregidos); panel PROMO/CC rediseñado con CC actual editable/removible, disclaimer local y componente PromoCodeCard solo-PROMO; inventario unificado MuzicMania con categorías, búsqueda, filtros, orden, multiselección, visuales y tab PROMO; rachas de juego con x2/x4, ventana congelada 24 h, metas, hitos, Doble o Nada, Protector/Reactivador con autouso, tab Potenciadores y recordatorio configurable; moneda VES actualizada (939,92/USD); Leaderboard con búsqueda por filtro; Library y Reviews pulidos; trust badges con bordes de marca — ver `PROJECTS_SYSTEM.md` |
| Correcciones 17 dic 2026 (CC, moneda, leaderboard, Library, Reviews, tienda y contadores) | ✅ CC (Creator Content): solo tienda MuzicMania, cooldown rodante 24 h, recompensa secreto permitida, tag CC en perfiles, logos oficiales en secretos, registros de uso corregidos; conversión real/fija de moneda con preferencia guardada y checkout en moneda elegida; leaderboard sin bots/test para no-staff, links de perfil corregidos, overflow de filtros arreglado, tags por rol y búsqueda sin mayúsculas; reproductor Library con sliders, progreso/restante, tooltip y volumen %; iconos en Reviews; PaymentTrustBadges rediseñado; tienda MuzicMania con moneda, tabs con iconos, sin duplicados, modal EXP reutilizable, misiones/inventario fuera de la tienda con páginas, modales e índices en nav/info/footer; contadores Beatz unificados con animación; misiones con badge rojo |
| Descuentos globales / particulares y PREMIUM en devcon | ✅ 17 dic 2026: `public.discounts`/`discount_grants`/`discount_overrides`/`discount_usages`/`discount_audit` + `/api/discounts/{quote,active,staff}` en las 4 webs, motor de cotización/consumo atómico y vínculo con códigos de canjeo; 4 semillas beta globales (alcance MuzicMania+CiszuBot, sin límite/fecha, motivo beta), precios dinámicos en planes Premium, paquetes Beatz y artículos (con conversión de moneda); pestaña Descuentos en StaffDock; devcon DESCUENTOS (`scripts/discounts.js`) y PREMIUM/SUSCRIPCIONES (`scripts/premium-admin.js`) con distinción PAGADO/BETA TRIAL/GRANT STAFF, otorgamiento en lote y cancelación protegida; políticas y docs actualizadas — ver `DISCOUNTS_SYSTEM.md` |
| Auth dual y step-up | ✅ 16 dic 2026: `authStaffStatus` por website `ciszunetwork`, `staff/elevate` marca `staff_verified_at` en las 4 webs, login CiszuBot con `next` + conexión Discord OAuth y modales diferenciados solo Discord / solo CISZU ID / sin sesión |
| Perfil personalizable (MuzicMania) | ✅ Marcos de avatar, label skin animado/estático, bio con default, username copiable sin alterar mayúsculas, país completo con bandera, idiomas en fila propia, iconos de rango, OWNER morado, STAFF verde, VIP premium, redes sociales y vista previa como otro usuario; modal de personalización por secciones — 13 dic 2026 |
| Social del perfil (MuzicMania) | ✅ Amistad (solicitud/aceptar/cancelar), seguir/dejar de seguir con contadores y chat directo; `muzicmania.follows` con RLS, API `/api/follow` y privacidad de MD — 13 dic 2026 |
| Estados de presencia (4 webs + launcher) | ✅ `public.user_presence` por `(user_id, website, client)`, APIs `/api/presence` y `/api/account/presence`, `PresenceBadge`/`PresenceControl` en `@ciszu/ui`; activo/no molestar/desconectado, dispositivo y variante web (globo) o launcher (M); no molestar silencia notificaciones, desconectado bloquea invitaciones y la cuenta privada fuerza offline — 13 dic 2026 |
| Soporte y denuncias MuzicMania | ✅ Chat privado por ticket (`ticket_messages`), panel staff, prioridades y no leídos; denuncias con RLS, rate limit, notificación a ambas partes, strike automático por 3 denunciantes/24 h, apelaciones y gestión en web/STAFFCON/DEVCON; inventario unificado perfil-juego-Twangies; banderas locales para 250 países — 12 dic 2026 |
| Soporte con hilos (4 webs) | ✅ CiszuNetwork, CiszuBot y CiszukoAntony estrenan tablas de mensajes, APIs `/api/support/tickets` y `SupportInbox` compartido (lista, hilo, avatares, perfil, staff verde, no leídos, maximizar, descargar, asignar, historial y notas internas); migración `20261213000001_support_chat_public.sql` aplicada — 13 dic 2026 |
| Email transaccional | ✅ Resend → Gmail SMTP → Gmail API; fallback entrante a Smailor (`ciszunetwork@smailor.com`) probado cuando los dos primeros fallan; saliente Smailor preparado pero desactivado hasta verificar un dominio propio — 13 dic 2026 |
| Kill switch y step-up | ✅ Pantalla 503 compartida por las 4 webs con isotipo, martillo, tonos por web, motivo, cuenta atrás y footer de soporte; historial de bloqueos/mantenimientos y desbloqueo por índice; DEVCON reintenta step-up si el usuario no existe y captura la negativa del owner — 12 dic 2026 |
| Step-up de staff | ✅ Duración configurable desde consola (`internal.staff_settings` + `scripts/staff-elevate.js duration`), expiración exacta de una clave (`scripts/staff-elevate.js expire` / opción devcon), tickets HMAC-SHA256 y claves PBKDF2 100k con fallback legacy; cierre remoto de sesiones por categoría en `/api/moderation/action` y StaffDock — 19 dic 2026 |
| Cuenta global CISZU ID | ✅ Vínculos automáticos al registrar (`internal.account_links`/`account_identifiers`, `@ciszunetwork/utils/account-links`); sección Vínculos (Google/Microsoft) en el panel compartido de las 4 webs — 9 dic 2026 |
| Promocodes premium | ✅ `muzicmania.premium_promos` + API `/api/premium/promo` + consola `scripts/premium-promos.js` — 9 dic 2026 |
| Correos secundarios | ✅ Lista/añadir/verificar/eliminar/reenviar en `/settings/security` (APIs `/api/account/emails` + `/verify`, códigos C-XXX XXX en namespace propio) — 9 dic 2026 |
| Dispositivos conectados | ✅ Historial real en `internal.account_devices` (web + launcher), ubicación por cabeceras geo y aviso de seguridad al detectar un dispositivo nuevo — 9 dic 2026 |
| Settings MuzicMania | ✅ Traducciones ES/EN completas, campana de notificaciones en el header, IP + ubicación aproximada, teléfono guardable; `/settings/security` rastreada — 9 dic 2026 |
| OpenCode V2 (agente) | ✅ `opencode 2.4.1` (API v2); servidor headless en `7777` (loopback; `0.0.0.0` durante `pair`); LSP retirado del agente; plugin de voz V2 cargado (14 comandos); Windows y Fedora (`ciszu-ai`) |
| Consola dev local | ✅ Windows: `test/website/debug/dev_console.ps1` (TUI + CLI, 3000-3003); Fedora: CLI `dev` (`shared/scripts/linux/dev.sh`) + consolas por `pwsh` — 25 nov 2026 |
| 4 websites en producción | ✅ **Cloudflare Workers** (4 Workers desplegados; últimos `9a5f5e92`/`611cc825`/`26396bb4`/`55bcdce7`) + fachada **FreeDomain/DNSExit** en Pages build `0bedfd75657b6306` (`02cd064a.ciszu-facade.pages.dev`); 15/15 custom domains activos; Vercel pausado por fair use (402) — 20 dic 2026 |
| CDN Supabase Storage `ciszu-cdn` | ✅ 7.577 objetos (verificado 25 nov 2026; bucket legacy `ciszu-assets` eliminado 10 ago 2026) |
| Sistema de formatos (avif/webp/opus) | ✅ Implementado (8 ago 2026) + `SmartImage` en las webs |
| PWA (manifest + sw + botón instalar) | ✅ Las 4 webs |
| Sistema de invitados | ✅ Invitado local (`Invitado` + 6 dígitos, localStorage) en las 4 webs; en muzicmania ID unificado header/`/play` (`play_guest_name`) — 19 ago 2026 |
| Preferencias locales | ✅ En **modal centrado** (botón "Preferencias locales" del dropdown AUTH) en las 4 webs; idioma, tema, ayuda, zoom y silenciar pestaña con botones iguales al hamburguesa/footer; localStorage siempre + sync a `profiles` si sesión — 20 ago 2026 |
| Auth Supabase (MuzicMania) | ✅ REST corregido, RLS activo |
| Auth CISZU ID (4 webs) | ✅ Login/registro por schema propio (ciszu/ciszukoantony/ciszubot/muzicmania), migración 20 (profiles + RLS + trigger), branding CISZU ID (isotipo CISZU + X + isotipo web), OAuth Google/Microsoft bajo "CONTINUAR CON:", footer de acciones (recuperar/registrar/acceder/soporte), errores a la izquierda, Discord obligatorio en ciszubot — 20 ago 2026 |
| OAuth externo (Supabase) | ✅ **Google con callback propio** en Ciszunetwork (`/api/auth/oauth/google/start|callback`): callback en `https://ciszunetwork.ciszuko-antony.workers.dev/api/auth/oauth/google/callback`, inicio resuelto por routing activo; funciona en las 4 webs y el launcher. **Registro con OAuth habilitado el 20 dic 2026** en las 4 webs y el launcher (cuenta global confirmada + perfiles + vínculos si el correo verificado es nuevo; sin bloqueo beta). GitHub listo en código (flag `NEXT_PUBLIC_GITHUB_OAUTH_ENABLED=false` hasta actualizar el callback de la OAuth App en GitHub; la API de GitHub no permite editarlo) |
| SMS (Twilio) | ✅ Credenciales Twilio en vault cifrado + Vercel (4 proyectos: `TWILIO_ACCOUNT_SID`/`TWILIO_AUTH_TOKEN`); cuenta Trial activa verificada por API. **Pendiente**: verificar el número en la consola Twilio (error 21404) para comprar el número remitente y activar `SMS_PROVIDER=twilio` + `TWILIO_FROM` — 9 dic 2026 |
| Autenticación por capas (CISZU ID) | ✅ Contraseña + MFA opcional (email OTP, SMS, TOTP, passkey/llave USB) + 20 códigos de recuperación; ticket de un solo uso; launcher con capa 2; docs sensibles fuera del repo (`security/`) — 8 dic 2026 |
| Componentes de auth compartidos | ✅ `packages/ui/src/auth/*` (CiszuIdBrand, AuthField, PasswordStrengthBar, OAuthProviders, AuthSecondaryActions, PreferencesModal) usados en las 4 webs — 20 ago 2026 |
| Bot de Discord | ✅ v3.20.4 (reportado por `bot_status`), Supabase conectado (heartbeat `bot_status`) |
| Caché multi-tienda | ✅ Implementado (9 ago 2026) — memoria → KV Upstash (`upstash-kv-ciszunetwork`) → Postgres `ciszu.cache` |
| Monitoreo externo | ✅ UptimeRobot 5 monitores + watcher ntfy (10 ago 2026) |
| Logging centralizado | ✅ Better Stack Telemetry conectado (15 ago 2026) — `@logtail/pino` en `@ciszunetwork/utils/logger`, envía en producción con `BETTERSTACK_TELEMETRY_TOKEN` |
| Docker Desktop | ✅ Operativo (15 ago 2026, engine 29.6.2) tras reparar WSL2 (vhdx engine y de datos corruptos) |
| Fedora 45 KDE (Linux) | ✅ Operativo (25 nov 2026): Node 24 + pnpm 12.16.1 + Rust + pwsh 7.7 + Podman 6.2; shell zsh/`ciszu`; OpenCode 2.4.1 + `ciszu-ai`; vault age 1.3.2; repo en `/mnt/CiscoData2/Ciszu Network` |
| Directus GUI local | ✅ `tools/directus/docker-compose.yml`, `http://localhost:8055` (admin ciszunetwork@gmail.com, 2FA, proyecto `ciszunetwork`) — credenciales en vault |
| Compilación local de webs | ✅ Las 4 webs compilan y cargan assets correctamente en dev (puertos 3000–3003, CDN local 8788); el reporte previo de "assets no cargan" en ciszukoantony correspondía a servers viejos con puertos cruzados — 19 ago 2026 |
| Navbar ciszubot (orden botones) | ✅ Botón AUTH movido **después** del botón hamburguesa — 19 ago 2026 |
| Cloudflare (multi-PaaS) | ✅ 4 Workers desplegados (`ciszunetwork`, `ciszukoantony`, `ciszubot`, `muzicmania`) + fachada Pages `ciszu-facade` con 15/15 custom domains activos + Turnstile por web; raíces FreeDomain con URL Forwarding activo en DNSExit (302 → `www.*` → host activo 200) |
| Seguridad | ✅ RLS 29/29 tablas, migración 18 aplicada, rate limits, robots.ts ×4 |
| Editor visual UI/UX (Puck) | ✅ Implementado en ciszunetwork (`/edit`, `/pages`, `POST /api/puck/save`, tabla `ciszu.puck_pages` con RLS) — 18 ago 2026; ver `VISUAL_BUILDERS_SYSTEM.md` |
| Editor visual UI/UX multi-web | ✅ Las 4 webs (ciszu/ciszukoantony/ciszubot/muzicmania) con `app` en BD (migración 19 + PK compuesta), token `PUCK_EDIT_TOKEN`, 404 en producción (`/edit/*` y `/api/puck/*`), chrome del sitio oculto en `/edit/*` — 19 ago 2026; ver `VISUAL_BUILDERS_SYSTEM.md` |
| Storybook `@ciszu/ui` | ✅ Chromatic (builds 1–5, visual) + a11y + addon-vitest + addon-designs (Figma) + themes/dark-mode/tag-badges/Visual Tests/MSW |
| Testing | ✅ Vitest (171 unit) + Playwright E2E + Storybook (component + a11y + visual) |
| Backups BD | ✅ Fedora: `pg_dump 18.3` instalado (25 nov 2026); el comando sigue requiriendo credenciales del vault |
| Ciszubot OAuth dashboard | ⏳ Pendiente registrar callback en Discord Developer Portal |

### Documentación

Multi-formato (TXT/MD/DOCX/PDF) en los 5 proyectos + `documentation/` con los sistemas.

### Scripts de Automatización
| Script | Función | Estado |
|---|---|---|
| scripts/txt2md.js | TXT → MD | ✅ |
| scripts/md2office.js | MD → DOCX | ✅ (PDF falla) |
| scripts/txt2pdf.py | MD → PDF | ✅ |
| scripts/docx2pdf.ps1 | DOCX → PDF | ⚠️ Word COM hangs |
| scripts/sync-public-docs.js | docs/ → public/docs/ | ✅ |
| scripts/upload-cdn.js | CDN upload | ✅ |
| scripts/backup-db.js | Backup BD Supabase | ✅ script, ⏳ requiere pg_dump ≥17 |
| scripts/delete-storage-bucket.js | Borrado masivo de buckets (protegido) | ✅ |

### CDN Migration
| Paso | Estado |
|---|---|
| Documento CDN_MIGRATIONS | ✅ |
| Inventario de assets | ✅ |
| Subida a Supabase Storage | ✅ (ciszu-cdn espejo del repo) |
| Migración de código | ✅ (NEXT_PUBLIC_CDN_URL ×4 proyectos) |
| Limpieza de repo | ✅ (bucket legacy eliminado, EXCLUDED_EXT) |

### Stack Tecnológico
- **Monorepo**: pnpm 12.16.1 + Turborepo
- **Web**: Next.js 15 + TypeScript + Tailwind CSS v4
- **Backend**: Supabase (PostgreSQL + Auth + Storage) + **Drizzle ORM** (`@ciszunetwork/db`, server-only) + Zod (borde de entrada)
- **CLientes dinámicos**: TanStack Query (ciszubot dashboard) + Storybook + Chromatic (dev-only, `@ciszu/ui`)
- **Runtime**: Node.js 24 confirmado (decisión 14 ago: Bun/Deno descartados para prod, ver `FULL_STACK_SYSTEM.md` §Runtime)
- **Desktop**: Tauri 2 (Rust + WebView2)
- **Bot**: Discord.js v14 + NestJS + Fastify (microservicio HTTP; Express eliminado)
- **CI/CD**: GitHub Actions + Vercel
- **Docs**: Pandoc 3.10 + Reportlab (Python)
- **UI adicional instalada (listo para usar)**: `@heroui/react` (NextUI), `shadcn/ui` base configurada (`components.json` + `lib/utils.ts`), `recharts`, `embla-carousel-react`, `react-intersection-observer`, `next-themes`
- **Juego**: Canvas 2D vanilla en MuzicMania + `pixi.js` y `phaser` instalados para migración futura

### Herramientas Instaladas
- Node.js 24.18.0
- Python 3.14
- Pandoc 3.10
- Reportlab 5.0.0
- dbvr 26.1.4 + DBeaver CE
- Bruno 4.0.0
- Fork 2.16.1
- ZAP 2.17.0, semgrep, trivy, gitleaks, secretlint
- Vitest + Playwright

## Pendientes de infraestructura (bloqueos conocidos)

| Bloqueo | Detalle | Doc |
|---|---|---|
| Push a GitHub | ✅ DNS resuelve github.com y `git ls-remote` funciona (verificado 25 nov 2026) | `GLOBAL_SYSTEM.md` |
| R2 Cloudflare | Requiere tarjeta → CDN activo = Supabase `ciszu-cdn` | `CDN_SYSTEM.md` |
| Ciszubot OAuth | Pendiente registrar callback en Discord Developer Portal | `PROJECTS_SYSTEM.md` |
| Top.gg CiszuBot | Verificación denegada el 13 nov 2026 por el dashboard caído; reintentar cuando Vercel vuelva | `PROJECT_STATE.md` (ciszubot) |
| PDF engine | WeasyPrint requiere GTK DLLs no instaladas | `TOOLS_SYSTEM.md` |
| Word COM | Se cuelga al convertir DOCX→PDF automáticamente | `TOOLS_SYSTEM.md` |

## Cómo actualizar este documento

1. Ejecutar `pnpm build` / `pnpm test` para confirmar el estado real.
2. Actualizar tablas de proyectos y sistemas con lo verificado.
3. Registrar fecha en "ÚLTIMA ACTUALIZACIÓN".
4. Complementar con `PROJECTS_SYSTEM.md` (detalle) y `STATISTICS_SYSTEM.md` (cifras).

## Estado por proyecto (resumen)

| Proyecto | Estado | Notas |
|---|---|---|
| CiszuNetwork | Pausado temporalmente | Último deploy válido; Vercel en pausa por fair use hasta el 7 dic 2026 |
| CiszukoAntony | Pausado temporalmente | Último deploy válido; Vercel en pausa por fair use hasta el 7 dic 2026 |
| MuzicMania | Pausado temporalmente | Juego + app Tauri 2.1.1 (NSIS 2.5.2 en Windows y deb/rpm en Linux); Vercel en pausa hasta el 7 dic 2026 |
| CiszuBot | Operativo con web pausada | Bot Discord v3.4.0 activo; landing y dashboard caídos por Vercel (HTTP 402). Top.gg denegó la verificación el 13 nov 2026 por el dashboard no disponible |
| CDN Supabase | Operativo | `ciszu-cdn`, 7.577 objetos |
| CI/CD | Operativo | GitHub Actions: CI, CodeQL, DAST, deploy ×4, uptime-watch. **3 runners self-hosted online** (servicios Windows en `E:\actions-runners\CISZU-PC`, `CISZU-PC-2`, `CISZU-PC-3`) desde 15 ago 2026: jobs portables del CI y deploys ×4 en `self-hosted`, sin consumir minutos de la org |

## Estado por sistema (resumen)

| Sistema | Estado | Referencia |
|---|---|---|
| Tema oscuro/claro | Operativo en las 4 webs | `STYLES_SYSTEM.md` / `COLOR_SYSTEM.md` |
| Auth | Operativo | `AUTH_SYSTEM.md` |
| Base de datos | Operativo | `DB_SYSTEM.md` |
| Cacheo | Operativo | `CACHING_SYSTEM.md` |
| CDN | Operativo | `CDN_SYSTEM.md` |
| Correos | Operativo | `EMAILS_SYSTEM.md` |
| Pagos | Operativo | `PAYMENTS_SYSTEM.md` |
| Analítica | Operativo | `ANALYTICS_SYSTEM.md` |
| Errores (Sentry) | Operativo | `ERRORS_SYSTEM.md` |
| Monitorización | Operativo | `MONITORING_SYSTEM.md` |
| Seguridad | Operativo | `SECURITY_PROTOCOLS.md` |

## Últimas acciones verificadas (14 ago 2026)

- **F1** Drizzle ORM: `packages/db` (4 schemas + cliente pg lazy), migrado en webs (`muzicmania`,
  `ciszubot`) y bot; eliminado `@supabase/supabase-js` del bot. `ORM_SYSTEM.md` creado.
- **F2** Bot: `statsServer` Express migrado a **NestJS + Fastify**; dependencia `express` eliminada.
- **F3** Herramientas client: Zod (`parseJsonBody`) en todas las API routes que mutan; Storybook
  dev-only en `@ciszu/ui` (v10.5.8); TanStack Query en `ciszubot-website` (dashboard).
- **F4 (14 ago)** Chromatic: Storybook de `@ciszu/ui` publicado (build 1, 5 stories/2 componentes);
  `CHROMATIC_PROJECT_TOKEN` en vault. Decisión runtime documentada (Node 24; Bun/Deno descartados).
  Vault +2 secrets (`TANSTACK_API_KEY`, `CHROMATIC_PROJECT_TOKEN`) re-cifrado y verificado.
- **F5 (14 ago)** Guion de Storybook completado: addon-docs (`Introduction.mdx`), coverage v8,
  viewports, agrupación `Atoms`/`Molecules`. **7 componentes portados** de los proyectos a
  `@ciszu/ui` (Button, RichText, VinylDisc, ScrollSpy, FlagIcon, SocialIcon, ZoomWarning) →
  **34 stories en 9 componentes**. `CHROMATIC_PROJECT_TOKEN` fijado como secret del repo.
  Commit `c1e9f8d` pusheado a `main`.
- Verificación: lint global ✅, 171 tests ✅, builds webs+bot ✅, build-storybook ✅, test:storybook
  (34/34) ✅.
- Frontend: fases 1–11 del to-do frontend completadas y verificadas (ver `TODO.md`).
- CDN limpio (7.353 objetos) y tests en 171.

### 17 oct 2026 — CiszuBot 24/7 (Bot-Hosting) + emails Gmail SMTP + TUI

- **Bot**: desplegado y **en línea 24/7** en Bot-Hosting (Free). Bundle pre-construido
  Linux, env por API (secretos), renovación cada 4 días (recordatorio ntfy por CI),
  heartbeat monitoreado aparte de las webs (`bot-heartbeat-watch.yml`). Consumo ~80MB.
- **Emails**: Gmail SMTP (App Password) como transporte + SMTP custom en Supabase;
  límite diario de Gmail detectado → mensaje genérico al usuario + advisor global
  automático; plantillas arregladas (fondos sólidos, iconos, CZ-).
- **Consolas**: motor TUI compartido (GRUB multi-dígito, búsqueda Ctrl+S/`\`, ratón,
  paginación) en devcon/staffcon/customerscon; devcon con controles de HOSTING del bot.
- **SillyDev**: cuenta lista pero sin capacidad en nodos gratis (reintentar).
- Verificación: bot online (2 servidores, 0 errores, slash recargados) ✅ · heartbeat
  fresco ✅ · tests utils 32/32 ✅ · TUI 20/20 ✅ · tsc 4 webs + bot ✅.

### 12 oct 2026 — Correos, hidratación ciszubot, BotID y entorno Vercel

- **Emails**: PNG por https (CDN) en plantillas Supabase + branded; `{{ .Token }}` y redes en
  la plantilla; sin botones de copiar; re-aplicadas las 5 plantillas de Supabase.
- **ciszubot (crítico)**: hidratación de la home rota por `last_seen` con TZ servidor/cliente
  ⇒ `LocalDateTime` (fix verificado con servidor en UTC + navegador en Caracas).
- **BotID**: fuera de rutas no protegidas (68 rutas); solo moderation/staff/dashboard.
- **Vercel (4 proyectos)**: `SUPABASE_SERVICE_ROLE_KEY` y `GOOGLE_OAUTH_*` restauradas en
  producción (eran la causa del 500 + Sentry + email 2FA ausente). Aplican al próximo deploy.
- **Supabase Auth**: mailer integrado con rate limit (429) ⇒ fallback Gmail en consola;
  SMTP propio pendiente de credencial. `mailer_otp_exp`=10 min.
- **Dashboard**: tag BETA TRIAL FREE alineado/en cada Premium; JSON EXPORT/IMPORT en todas
  las opciones con vista previa de export y diff de import.
- Verificación: tsc 4 webs + bot ✅ · `verify:i18n` 0 deuda ✅ · build ciszubot ✅ · CI verde ✅.

### 10 oct 2026 — Feature flags + Premium beta (CiszuBot)

- **Kill switches globales** en tiempo real (`ciszubot.feature_flags`, migración 58): bot
  + devcon (sección FEATURES, gate admin de ciszubot) + `scripts/features.mjs`; override
  por deploy `FEATURES_OFF`. Doc: `FEATURE_FLAGS_SYSTEM.md`.
- **Premium beta**: interceptación en el bot (aviso gratis en beta / bloqueo real al
  salir de beta), página `/premium` con modal bloqueante, promos y términos actualizados.
- **Hosting del bot**: investigación de renovaciones y decisión Sillydev; standalone
  regenerado y verificado (postbuild de aliases, deps de tipos, `.env` con
  `DATABASE_URL`/`FEATURES_OFF`, smoke test OK).
- Verificación: `pnpm typecheck` ✅ · lint/build ciszubot ✅ · `verify:i18n` 0 deuda ✅ ·
  migración 58 aplicada ✅.

## Leyenda de estados

- **Operativo**: funciona en producción y verificado.
- **En construcción**: código activo pero incompleto o sin desplegar.
- **Pendiente**: planificado, no iniciado (referencia `*_PLAN.md`).
- **Bloqueado**: requiere algo externo (tarjeta, cuenta, decisión).
- **No aplica**: descartado o innecesario.

## Indicadores de salud del ecosistema

| Indicador | Objetivo | Fuente |
|---|---|---|
| Builds | 4/4 OK en cada push | GitHub Actions / Vercel |
| Tests | Verde con `pnpm test` | Vitest (157 al 11 ago 2026) |
| Uptime webs + bot | ≥ 99 % | UptimeRobot (5 monitores KEYWORD UP) |
| CDN | Bajo la cuota Free (≈16 % hoy) | Supabase Storage |
| Errores runtime | 0 críticos sin explicar | Sentry (org `ciszu-network`) |
| Advisors Supabase | 0 warnings pendientes | Dashboard Supabase |

## Procedimiento de actualización del documento

Este doc es una **foto del estado** del ecosistema; al cerrar sesión:

1. `pnpm build` y `pnpm test` para confirmar el estado real (no la memoria).
2. Pasar el checklist de la sección "Cómo actualizar este documento".
3. Actualizar solo celdas que han cambiado realmente; fechar los cambios nuevos.
4. Completar con `PROJECTS_SYSTEM.md` (historia) y `STATISTICS_SYSTEM.md` (cifras).

## Rutinas de mantenimiento del ecosistema

| Rutina | Frecuencia | Qué revisar |
|---|---|---|
| Backup BD | Semanal | `backup-db.js` (requiere pg_dump ≥17), ruta `archives/backups/db` |
| Limpieza CDN | Mensual / tras uploads | `upload-cdn.js --prune`, mimetypes |
| Revisión de dependencias | Semanal | `pnpm audit --prod`, Dependabot, `cargo audit` |
| DAST | Semanal (lunes) | ZAP baseline ×4 webs (`dast.yml`) |
| Revisión de docs | Fin de sesión | Cobertura ≥200 líneas + refs sin rotas |

## Recuperación ante incidencias

1. **Identificar** el síntoma: uptime abajo (ntfy), error en Sentry, 5xx en Vercel, alerta de monitor.
2. **Aislar**: curl a producción, `dbvr` a BD o logs de la función afectada.
3. **Corregir**: fix en `main` → deploy; rotar el secreto si hubo filtración (ver `DEVSECOPS_SYSTEM.md`).
4. **Registrar** la incidencia: `ERRORS_SYSTEM.md` + historial del proyecto.
5. **Aprender**: actualizar pendientes aquí y en `SECURITY_PROTOCOLS.md` si toca.

## Historial de estados (registro breve)

| Fecha | Cambio relevante |
|---|---|
| 2026-11-22 | **Migración del agente a OpenCode V2 (API v2, 2.3.2)**: `opencode.json` nativo (`snapshots`, `permissions`; sin `lsp`), LSP retirado del agente, MCP documentado como `mcp.servers`, `cli.json` reemplaza `tui.json`, server headless en `127.0.0.1:7777` con Basic auth `opencode` + `OPENCODE_PASSWORD` y `ciszu-ai pair` para la app móvil. El fork de voz fue portado a `@opencode/plugin/tui` y carga desde `cli.json` con 14 comandos. Docs actualizados: `AGENTS.md` §6.7/§6.8, `OPENCODE_SYSTEM.md`, `LSP_PROTOCOLS.md`, `MCP_PROTOCOLS.md`, `MODELS_SKILLS_SYSTEM.md`, `REMOTE_CONTROL_SYSTEM.md`, `SECURITY_PROTOCOLS.md`. |
| 2026-10-03 | **Páginas de proyectos completas en ciszunetwork y ciszukoantony**: ciszunetwork `/projects` reescrito como explorador (búsqueda, filtros por categoría, orden recientes/antiguos/A-Z/Z-A, cards únicas con isotipo real y fondo por color de marca, modal por proyecto con propietario/comunidad/página oficial y botón "Ir al proyecto"; catálogo central `src/data/projects.ts`). Navegación: "Projects" del navbar navega a `/projects` (antes solo desplegaba). Páginas internas enriquecidas: MuzicMania (biblioteca Genesis Neon con 4 pistas, BPM, dificultad y récords reales + cómo se juega + modos), CiszuBot (6 categorías con 60+ comandos reales, cómo se usa, directorios), Ciszuko Antony (pilares, selfie, plataformas), Ciszu Network (áreas, ecosistema, valores), Ciszugamens (héroe con isotipo y cifras). ciszukoantony: catálogo ampliado a 4 mundos (Ciszuko Antony, MusicBoard, Francisco García, Ciszu Network) con el mismo explorador + modal y páginas de detalle únicas (discografía y playlists en MusicBoard; retrato + certificados en Francisco García; redes reales en la marca; ecosistema y comisiones en la empresa). Nuevo icono oficial `portfolio` (SVG maletín) en `shared/icons` + registro regenerado (212 iconos), reemplaza la paleta en nav/footer/hero de `/portfolio`. Verificado: `tsc --noEmit`, ESLint y `next build` OK en ambas webs (SSG de los 4 slugs en ciszukoantony). **Fase 2 (sliders y animaciones)**: componentes `ProjectSlider` (scroll-snap con flechas y fundidos) + `Reveal`/`Floating`/`GlowOrb` (framer-motion) aplicados a todas las páginas de proyecto de ambas webs (pistas de Genesis Neon, comandos de CiszuBot, plataformas de Ciszuko Antony y ecosistema de Ciszu Network en ciszunetwork; canales en Ciszugamens; discografía, playlists, certificados, redes y ecosistema en los detalles de ciszukoantony), sin librerías nuevas; verificación re-ejecutada (tsc + ESLint + build OK). |
| 2026-08-24 | **Visual builders COMPLETADO** (`VISUAL_BUILDERS_SYSTEM.md` v1.2.0): **Plasmic** integrado en las 4 webs como builder local (`@plasmicapp/loader-nextjs@2.0.24`, `/plasmic-host` + `/plasmic/[[...path]]`, envs `PLASMIC_PROJECT_ID`/`PLASMIC_PUBLIC_TOKEN` solo en `.env.local`; sin envs → 404 en Vercel; `/plasmic-host` → notFound). Code components de `@ciszu/ui` registrados en el Studio (Button, RichText, SmartImage) ×4 webs. `PLASMIC_PROJECT_ID=9ibXRSf12whLRbaTQvvxjT` (Ciszu Network Playground) en los 4 `.env.local`. **Onlook POSPUESTO** (demo/self-host pesado; clon en `clones/onlook` gitignored, `bun install` OK, requiere CodeSandbox/OpenRouter/Morph keys + Docker). Verificado: tsc + lint + build OK en las 4 webs; deploy `d00a132a`. |
| 2026-08-23 | **Repo público + fix deploys/sitemaps/CodeQL**: repo pasó a público (reglas AGENTS.md §1/§6.2/§7.1, cero secretos). Deploy **MuzicMania** arreglado (root cause: `.vercelignore` con `**/CHANGELOG*` excluía `changelog.ts`/`changelogIcons.tsx` del upload a Vercel → `Can't resolve '@/data/changelog'`; corregido a `**/CHANGELOG.md` en root+4 webs; además sitemap dinámico `src/app/sitemap.ts` en las 4 webs sin `MetadataRoute` — no disponible en el next instalado — que rompía el build). **Sitemaps GSC**: eliminado el "índice anidado" (el `sitemap.xml` se referenciaba a sí mismo vía `robotsTxtOptions.additionalSitemaps` en `next-sitemap`); quitado `next-sitemap` de las 4 webs; corregido typo `cizukoantony`→`ciszukoantony` en robots/sitemap de ciszukoantony. **CodeQL**: 13 alerts cerrados (path-injection serve-cdn.js, ReDoS stt.js, xss-through-dom preferences.ts, insecure randomness guest.ts ×3, url-sanitization PostHog test, sanitización security.spec); dependabot tmp→0.2.7 (override), extract-zip sin fix (dismissed justificado). **Open source**: enlace "Open Source · Repositorio en GitHub" (https://github.com/Ciszu-Network/CiszuNetwork) en los 4 footers. **Titles auth**: `usePageTitle('LOGIN'/'REGISTER')` creado en ciszu/ciszubot (patrón "Nombre | SECCIÓN" como muzicmania). **Zoom**: barra con botones −/+ en extremos + barra progresiva en los 4 PreferencesPanel. **LanguagesModal**: botón "volver" añadido (arregla modal cortado/que no regresaba). **CDN al cambiar idioma**: ciszubot usa `router.refresh()` en vez de `window.location.reload()` (evita re-montar CloudflareGuard y assets que no cargaban). **DisclaimerStack**: usa `zoomStore` (extraído para romper ciclo de imports) y baja con el header cuando el zoom desplaza `mt-8`. **Isotipo auth antony**: `ANTONY_ISOTYPE` apuntaba a `ciszuko_logo_isotipo_outline_zwhite_ccolor.svg` no subido al CDN → corregido a `_zcolor_ccolor.svg` (200). **Lighthouse CI**: `.lighthouserc.json` con URLs de las 4 webs. Pendiente: terminar tema claro completo en 4 webs, idiomas ES/EN completos, estilo de errores de ciszukoantony. |
| 2026-08-20 | **Auth CISZU ID pulido en las 4 webs** según `LOGIN_REGISTER_PROTOCOLS.md` v1.0.0 (nuevo doc + AGENTS.md + AUTH_SYSTEM.md actualizados): branding `CiszuIdBrand` (isotipo CISZU + X + isotipo web, cabecera "CISZU ID" + subtítulo "Crea tu cuenta en (proyecto) con CISZU ID") en todos los login/registro; OAuth Google/Microsoft bajo heading "CONTINUAR CON:" via componente compartido `SharedOAuthProviders` (mismos iconos en las 4 webs); footer `AuthSecondaryActions` en todos los auth (RECUPÉRALA/REGÍSTRATE/ACCEDER/SOPORTE); errores de formulario a la izquierda; botón "Preferencias locales" en el dropdown AUTH abriendo **PreferencesModal** centrado con botones de tema/idioma iguales al hamburguesa/footer (PreferencesPanel nuevo en ciszukoantony; Navbar con modal en ciszubot y muzicmania). Muzicmania conserva reCAPTCHA, olvido con OTP, 2FA y selects de país/fecha. Verificado: tsc + lint + build exit 0 en las 4 webs y smoke localhost (8 endpoints login/register 200 con branding/continuar/footer). Pendiente push + deploys Vercel. |
| 2026-08-19 | **TODO globales verificados tras arrancar dev servers correctos (puertos 3000–3003, CDN local 8788)**: AUTH login/registro 200 en las 4 webs con placeholders OAuth Google/Microsoft β + Discord obligatorio en ciszubot; sistema de invitados (`Invitado` + 6 dígitos) y preferencias locales presentes en el SSR de las 4; guest ID de muzicmania unificado header/`/play` (`play_guest_name`). Fix: **botón AUTH de ciszubot movido después del botón de menú** (tsc+lint+build OK). Verificado que **los assets de ciszukoantony cargan en dev y en el CDN de producción** (todos 200; el log `.webp` del TODO era un estado anterior del código). |
| 2026-08-19 | **LSP del agente activado** en opencode: `opencode.json` (raíz) con `"lsp": true` + `permission.lsp: allow`; `typescript ^6.0.3` añadido a `devDependencies` de la raíz (requisito: dep resoluble en el root del workspace, pnpm no hoista) + `pnpm install`; env vars de usuario `OPENCODE_EXPERIMENTAL_LSP_TOOL=true` y `OPENCODE_DISABLE_LSP_DOWNLOAD=true`. Verificado: server del log emite `enabled LSP servers` (typescript, eslint, …). Documentado en `OPENCODE_SYSTEM.md` (nueva sección LSP, v2.1.0) y `AGENTS.md` §6.7 |
| 2026-08-19 | **Editor Puck multi-web completo** (`VISUAL_BUILDERS_SYSTEM.md` §6.6): integrado en las **4 webs** (ciszu/ciszukoantony/ciszubot/muzicmania) con `app` en BD (migración 19, PK compuesta `(app,path)`, `save_puck_page(p_app,…)`), token renombrado **`EDIT_TOKEN`→`PUCK_EDIT_TOKEN`** (48 chars, valor conservado) en código/`.env.local`×4/docs, en vault cifrado (`vault.ps1 crypt`/`verify`/`backup`) + Bitwarden (item "Puck (Visual Builder) - PUCK_EDIT_TOKEN"). Por web: `puck.config.tsx`+`puck/blocks.tsx` (identidad propia), `PuckEditor`, `lib/puck.ts` (APP fija), `lib/edit-auth.ts`, `/edit`+`/pages`+`/api/puck/*`+`/api/edit/login`, middleware con protección token. Login "Acceso de administración · Visual Builder de Puck". Fixes: `zod` añadido a ciszukoantony; `declarations.d.ts` de muzicmania ampliado (`notFound/redirect/permanentRedirect` en `next/navigation`); `globals.css.d.ts` con `declare module '*.css'`. tsc+lint ×4 webs OK; build OK ciszukoantony; smoke dev 3 webs (login 307→200, `/edit/home` 200 con cookie, API protegida). Pendiente push + validación Vercel (runners online). |
| 2026-08-18 | **ERD Editor integrado** (`scripts/generate-erd.js`, diagramas `*.erd.json` versionados: schema/migrations/seeds) + **editor visual UI/UX Puck** implementado en ciszunetwork (`@puckeditor/core@0.23.0`, bloque/hero/stats/cta/wrapper, `/edit` + `/pages` + `POST /api/puck/save`, tabla `ciszu.puck_pages` con RLS, migración 18 aplicada). Lint/tsc/build y smoke test OK. Ver `VISUAL_BUILDERS_SYSTEM.md` + `PROJECTS_SYSTEM` §4. Commits `c645aae`..`6ac7611` (ERD) + pendiente commit Puck |
| 2026-08-18 | **Tarea OSINT/ciberseguridad completada** (TODO): stack integrado y verificado — Sherlock 0.16.0, Maigret 0.6.4 (+extra `pdf`, genera csv/json/html/graph/pdf), SimpleLogin (API, cuenta proton), SpiderFoot 4.0.0 (`clones/spiderfoot`), Maltego 4.12.1 Community (instalada por Ciszuko, en configuración). `tools/osint/` → `tools/cibersecurity/osint/`; wrappers corregidos (ruta raíz `..\..\..`, arregla `tools\tools` duplicado y SimpleLogin) + `--pdf`/`--xlsx` en presets full. Epieos y Thatsthem documentadas como manuales (sin CLI, webs anti-bot, §4.7 OSINT_PROTOCOLS). Descartadas por capital: SEON, Hunter.io, Sherlockeye, PhoneInfoga, API de pago SpiderFoot. Protocolo `clones/` + flujo SECRET_TEMP.env formalizados. Commits: `3de46ce`..`49486c0` |
| 2026-08-17 | TODO global de frontend cerrado: cookies banner ×3 webs (patrón muzicmania, entrada en store + `/policies` o `/privacidad`+`/terminos`), hero titles interactivos ×3 homes (`Link` a sí mismo + `animate-float` + glow hover), Soporte como ítem independiente en navbar ciszu, botón Invitar antes del search en navbar ciszubot, sidebar ciszukoa bajo el header (`top-[64px]`) con hamburguesa-toggle (X interna redundante eliminada), e iconos oficiales next.js/typescript en muzicmania subidos al CDN híbrido (`tech/{nextjs,typescript}.svg`). `tsc` + `eslint` ×3 webs en verde |
| 2026-08-16 | Navbar ciszubot con paridad total de diseño: búsqueda full-width bajo el nav (reemplaza el panel flotante), hamburguesa siempre visible con sidebar slide-right (vistas MENÚ/IDIOMAS, overlay sin blur) y lista de idiomas es/en con banderas. `tsc` + `lint` ×4 webs en verde |
| 2026-08-16 | Runners consolidados: las 3 instalaciones dispersas (`E:\actions-runner`, `-2`, `-3`) se movieron a `E:\actions-runners\CISZU-PC`, `E:\actions-runners\CISZU-PC-2` y `E:\actions-runners\CISZU-PC-3`; binPath de los 3 servicios reconfigurados (`sc.exe config`), `workFolder` en `.runner` de -2/-3 actualizado a la nueva ruta. Los 3 runners quedaron online e idle desde la nueva ubicación (uptime-watch scheduled OK). Referencias actualizadas: `scripts/runner-install.ps1` (`$RUNNER_DIR`), `ACTIONS_RUNNERS_SYSTEM`, `PROJECTS_SYSTEM`, `STATUS_SYSTEM`. |
| 2026-08-16 | TODO frontend pulido y verificado: footers copyright centrado ×3 (ciszu, antony, muzicmania — patrón ciszubot); tagline ciszu con 400 en CDN resuelto (objeto `tagline_white.svg` subido a `ciszu-cdn`, verificado 200/`image/svg+xml`); Navbar Antony con Feedback y Descargas directos en `NAV_MAIN` (antes solo en menú/footer); ciszubot: dark default confirmado (`themeScript` `'dark'`), botones search/auth/hamburguesa a estilo circular `p-2 rounded-full` (como las 3 webs), selector de idioma segmentado ES\|EN reemplazado por botón pill único con globo (header + menú móvil + footer), isotipo circular añadido al footer (encima del logotipo). CI completo 10/10 en verde en runners self-hosted (migración confirmada, 3 runners online, 0 minutos de org consumidos). Deploys 4/4 en producción vía Vercel CLI (Ready ~9-10 min c/u). lint + tsc ×4 webs + build turbo 5/5 verdes. |
| 2026-08-15 | Pulido frontend TODO global: `FabDismissHint` compartido (`@ciszu/ui`) con contador de 3 s + reactivación, migrados `InstallPdwaButton` y `FeedbackFab` ×4. Footers ×4 con copyright centrado (2024–2026), créditos "hecho con amor por Ciszuko Antony · respaldado por Ciszu Network" en color y perfil YouTube circular (ciszukoa). Favicon error corregido: ciszunetwork usa isotipo transparente y ciszukoa el perfil circular de YouTube (igual en el turnstile `CloudflareGuard`). Navbar ciszu: hamburguesa antes de Account, toggles fuera del header, Descargas/Feedback fuera de "Información". Navbar ciszubot: toggles tema/idioma al header + hamburguesa móvil, botón "Invitar" con texto, fix blur modo claro, dark default, 6 redes en footer. Tema claro ciszubot a tokens (`bg-bg/bg-card/bg-surface/text-ink/text-muted/text-faint/border-border`). tsc/lint/builds ×4 verdes |
| 2026-08-14 | F6 Evaluación de 12 herramientas documentada en `TOOLS_EVALUATION_PLAN.md` (zod gana sobre ArkType/TypeBox; Coolify ⏸️ hasta VPS_PLAN). Implementado: Husky + Lint-Staged versionados (pre-commit extiende secretlint/gitleaks) y **Nuqs** en muzicmania (`play`/`library` → `useQueryState('track')`, `NuqsAdapter` en layout). Fix `'use client'` en `ZoomWarning` y `ScrollSpy` de `@ciszu/ui` (rompía build). TODO #investigación completada |
| 2026-08-14 | F5 Storybook completo: addon-docs + `Introduction.mdx`, coverage v8, viewports, agrupación; +7 componentes portados a `@ciszu/ui` (Button, RichText, VinylDisc, ScrollSpy, FlagIcon, SocialIcon, ZoomWarning) → 34 stories/9 componentes, test:storybook 34/34; `CHROMATIC_PROJECT_TOKEN` como secret del repo; commit `c1e9f8d` pusheado |
| 2026-08-14 | F1 Drizzle, F2 NestJS+Fastify, F3 Zod/Storybook/TanStack Query, F4 Chromatic (build 1) + decisión runtime Node 24; vault +2 secrets (TanStack, Chromatic); tests 171; lint/builds verdes. Storybook: addon-vitest (interacción/regresión local con Playwright) + a11y, play functions en stories, job `storybook-tests` en CI; piloto Bun: CJS/TS nativo OK, descartado para Next/Vercel (ver FULL_STACK §Runtime). Figma: `@storybook/addon-designs` 11.1.4 (integración Storybook↔Figma vía pestaña Design + plugin "Storybook Connect"); comandos opencode (storybook/vitest/playwright/test/ciszu) + perfil PowerShell (`sb*`/`pw*`/`checkall`/`ciszuh`) probados sin colisiones. Storybook: +themes, dark-mode, tag-badges, Visual Tests (`@chromatic-com/storybook`) y MSW (`msw-storybook-addon` + worker); fix `process` en Vite (define de NEXT_PUBLIC_CDN_URL en main.ts); Chromatic builds 4–5 publicados localmente (billing suspendido); doc `UI_COMPONENTS_SYSTEM.md` creada |
| 2026-08-13 | Docs ampliados a estándar; frontend fases 1–11 completas; CDN 7.353 objetos; tests 157 |
| 2026-08-12 | Pagos: infra NOWPayments lista, monetización pendiente hasta 18 |
| 2026-08-11 | Cuenta NOWPayments creada; suite Vitest a 157 |
| 2026-08-10 | CDN legacy eliminado; migración 16 aplicada; monitoreo externo activo |

- Convención: añadir una fila por sesión con el hecho más relevante; no borrar histórico.
- El detalle sucesivo se vuelca en `PROJECTS_SYSTEM.md` y `STATISTICS_SYSTEM.md`.

## FAQ de estado

| Pregunta | Respuesta |
|---|---|
| ¿Qué significa "Operativo"? | Ver leyenda: funciona en producción y verificado |
| ¿Cuándo es "Bloqueado"? | Requiere algo externo (tarjeta, cuenta, decisión) |
| ¿Dónde está el detalle por proyecto? | `PROJECTS_SYSTEM.md` |
| ¿Dónde están las cifras? | `STATISTICS_SYSTEM.md` |
| ¿Este doc reemplaza a `STATUS.md`? | No: `STATUS_SYSTEM.md` es el operativo de la carpeta |

## Checklist de estado operativo (cierre de sesión)

- [ ] `pnpm build` + `pnpm test` verdes (cifras reales).
- [ ] Tablas de proyectos/sistemas al día con lo verificado.
- [ ] Nuevas incidencias registradas en su `*_SYSTEM.md`.
- [ ] `ÚLTIMA ACTUALIZACIÓN` fechada y `PROJECTS_SYSTEM.md` con historia.

_Última revisión: 14 nov 2026._ Relacionado: `PROJECTS_SYSTEM.md`, `STATISTICS_SYSTEM.md`,
`GLOBAL_SYSTEM.md`, `ARCHITECTURE.md`, `FULL_STACK_SYSTEM.md`.

ÚLTIMA ACTUALIZACIÓN: 2026-10-23
## Sesión 21-22 oct 2026 — seguridad, buscador global y estabilidad

- **Seguridad (crítico)**: actualizadas todas las dependencias vulnerables — next 15.5.28 (RCE SVG Image Optimization + DoS Server Actions), @sentry/nextjs 10.75.2 (bypass tunnel), storybook 10.6.3 (code injection preview/dev server), vitest 5.0.5 / 4.1.12 + @vitest/mocker 5.0.5 + @vitest/ui 5.0.5, vite 8.3.5 (launch-editor), fastify 5.12.6 (header validation). `pnpm audit --prod`: 0 vulnerabilidades. Tests 367/367.
- **Buscador global**: componente `SiteSearch` en `@ciszu/ui` (filtros por categoría multicheck, orden asc/desc, fila de páginas, mosaico de usuarios con avatar y botón de perfil, `@` fuerza usuarios) integrado en las 4 webs.
- **Muzicmania**: tema claro con capa `.light` completa en `globals.scss`; header/footer con nota musical en lugar del isotipo; botones de tema funcionales en hub y ajustes (sin recarga); títulos del hub con llaves literales corregidos; panel de configuración responsive; spinner animado en escaneo de dispositivos; dropdowns de dispositivos por delante; controles táctiles móviles; canvas con aspect ratio fijo en fullscreen; `pixi.js/unsafe-eval`.
- **Ciszubot**: v3.20.4; disclaimer de offline corregido (modo manual exige heartbeat fresco); dashboard con manager de comandos personalizados, sección separada de confesiones e iconos corregidos (registry 321 iconos).
- **Changelogs**: publicadas 4 entradas (una por web) en `ciszunetwork.global_changelogs`.
- **Mantenimiento**: liberados ~8.2 GB (`.opencode/temp` 3.1 GB + caches `.next` 5.1 GB); eliminado archivo basura en la raíz.
- **Estado servicios**: bot online (Bot-Hosting renovado; v3.20.4), Vercel free con margen tras el reset de cuota, Supabase free, GTM 4 contenedores publicados, AdSense en revisión, Sentry/PostHog/ntfy operativos.

ÚLTIMA ACTUALIZACIÓN: 2026-10-23

## Sesión 23 oct 2026 — arranque con BitLocker y auditoría documental

- **Arranque silencioso**: las tareas `Ciszu Cloud Backup`, `Ciszu SSH Login Alert` y `opencode-server-ciszu` usan stubs en `C:\Users\fplay\ciszu-tasks\` que comprueban si E: está desbloqueada y salen con exit 0 sin ventanas cuando BitLocker la bloquea (antes el wscript no encontraba el .vbs y mostraba errores al iniciar).
- **Git Updater**: tarea `Git for Windows Updater` desactivada (fallaba con 0x2); Git se actualiza manualmente con `winget upgrade Git.Git` o el instalador oficial.
- **Auditoría documental**: 190 docs fuente revisados (enlaces internos 0 rotos); corregidas referencias a paquetes/rutas inexistentes, registro de rotaciones movido a `SECURITY_PROTOCOLS.md` y fechas de revisión refrescadas.
- **Mantenimiento**: ~8.2 GB liberados de temp/caches (sesión previa).

ÚLTIMA ACTUALIZACIÓN: 2026-10-23

## Sesión 26 oct 2026 — búsqueda de usuarios y perfiles públicos

- **Buscador global**: `SiteSearch` separa modos Páginas/Usuarios (mínimo uno, Páginas por defecto), Enter refresca, `@` fuerza usuarios y las cards muestran avatar, `@username` y “Ver perfil”; usuarios desde `profiles` de Supabase en las 4 webs.
- **Perfiles públicos**: rutas `/profile/[identifier]` en ciszu, ciszukoantony y ciszubot por `@username` o UUID; vista compartida `PublicProfileView` en `@ciszu/ui`; reviews enlazan a `/profile/@username` en las 4 webs.
- **Ciszubot**: iconos del subnav del dashboard con color por función y tamaño 16 px; `embeds` conserva el morado.
- **Validación**: `pnpm typecheck` + builds de las 4 webs verdes; `packages/ui/tests/SiteSearch.test.tsx` 5/5.

## Sesión 26 oct 2026 (cont.) — Ciszubot: sistemas y paridad de checklist

- **Nitro**: modo auto/manual y roles excluidos visibles en el dashboard; `/nitro mode` y `/nitro emoji`; auto exige permiso de emojis externos.
- **Ayuda/coin**: `cz!help <categoría>` funcional; subcomandos slash anidados (`/coin emoji`, `/coin name`, etc.) corregidos; caché de config a 1 s; formato de moneda usa idioma del servidor.
- **NSFW**: comandos aceptan `@usuario` y muestran “Con”; alias español para LGBT/fetiches; autopics respeta el kill switch global.
- **Trivia**: 24 categorías incluidas/excluidas y canal fijo opcional; banco ampliado.
- **Confesiones**: modos anónimo/público, roles excluidos y registro privado en dashboard.
- **Matrimonio**: anuncio público sin revelar objetivo, aceptación/rechazo por DM, timeout sin nombres, preferencia por usuario (`cz!marrysettings`) y arreglo del partner duplicado.
- **Social feeds**: plataformas Patreon/Ko-fi/Buy Me a Coffee, video RSS, límites premium 1000 y revalidación en el servicio.
- **Polls**: roles excluidos también bloquean el voto; estilos `classic`, `neon`, `pulse` (animación de 350 ms) y `compact` configurables.
- **Noticias**: RSS personalizada por servidor (`news_rss_url` + canal), validación HTTPS/anti-SSRF y dedupe propio.
- **Idiomas**: `verify:i18n` en 0 textos sin traducir en las 4 webs; perfiles, campos del dashboard y play usan diccionario.
- **Migraciones**: `trivia_categories`, `confessions`, `news_rss_*` y `poll_style` aplicadas; RLS deny-all en `ciszubot.confessions`.
- **Validación**: `pnpm typecheck`, `pnpm test` (405/405), build del bot y build de ciszubot verdes.

## Sesión 10 nov 2026 — documentación legal, anticheat y auditoría

- **MuzicMania**: actualizados términos, privacidad, directrices, reglas y licencia; añadidas reglas de niveles, avatares y copyright; navegación legal compartida y sección de transparencia del anticheat en `/information` y `/about`.
- **Docs**: fechas de revisión refrescadas en MuzicMania, Ciszu Network, Ciszubot y CiszukoAntony (excluyendo los TODO, que solo edita Ciszuko Antony).
- **Estado**: release `muzicmania-v2.1.1` publicado (11.692.682 bytes, SHA256 `E04C6941…68F3BC`); Vercel pausado hasta el 7 dic 2026.
- **Validación**: `tsc --noEmit`, ESLint y `next build` de MuzicMania en verde (72 páginas generadas).

### Auditoría de seguridad 10 nov 2026

- **RLS/grants**: cerrada la exposición de `email` en `muzicmania.profiles` (anon podía leer 6 correos), la escritura directa de `role/is_admin/xp/level` y el INSERT directo en `muzicmania.scores`; `custom_levels`, multijugador, chat, amistades y notificaciones pasan a service_role. Migraciones locales aplicadas: `20261110000001_security_hardening_public_tables.sql` a `20261110000006_score_sessions_server_rpc.sql`.
- **Bug crítico de puntuaciones**: `submit_game_score` insertaba columnas (`combo`, `grade`, `perfect`, `great`, `good`, `miss`) que no existían en `muzicmania.scores`; todas las partidas fallaban. Restauradas con `20261110000005_scores_restore_columns.sql` y probado el RPC dentro de una transacción.
- **Puntuaciones server-side**: nuevo flujo `/api/scores/session` → `/api/scores/submit` con sesión de partida de un solo uso; el navegador ya no puede invocar `submit_game_score` y la API usa `submit_game_score_as` como service_role.
- **Launcher**: CSP de Tauri activo; `/launcher-auth` ya no transporta `access_token`/`refresh_token` ni email; la sesión local se reescribe sin campos heredados.
- **Sanciones**: `public.sanctions` ya no expone `ip`, `reason` ni `actor` (email del staff) a anon; solo tipo, alcance y fechas. `user_roles` mantiene lectura pública de rol y pierde DML directo. 2FA, elevaciones staff, IP bans y auditoría de moderación quedan server-only.
- **Ciszubot**: eliminado el fallback hardcodeado de `SESSION_SECRET`; sesiones con expiración de 7 días, state OAuth con `crypto.randomBytes`, `/api/update-stats` protegido con `STATS_UPDATE_SECRET` y webhooks de votos fail-closed.
- **Privacidad funcional**: perfiles públicos de las 3 webs recuperan columnas públicas (`role`, `bio`, `banner_url`, etc.); preferencias sincronizan solo las columnas permitidas.
- **Actualizaciones aplicadas**: Next 15.5.29, React 19.3.1, @supabase/supabase-js 2.119, Tauri 2.12.4, discord.js 14.28.1, fastify 5.12.8, @fastify/static 10.1.10, Tailwind/PostCSS 4.3.5/8.5.32 y otros parches. Las mayores (Next 16, Sentry 11, NestJS 12, ESLint 10, TypeScript 7) quedan fuera de esta pasada.
- **Validación**: `pnpm typecheck` ✅, `pnpm lint:all` ✅, `pnpm test` 414/414 ✅, tests del bot 81/81 ✅, Storybook 34/34 ✅, `cargo check` ✅ y builds de las 4 webs ✅.

## Sesión 13 nov 2026 — Vercel sigue pausado y Top.gg deniega CiszuBot

- **Vercel**: comprobación externa de las 4 URLs (`HEAD`/`GET`); todas responden HTTP 402 `DEPLOYMENT_DISABLED`. No está desbloqueado: no hay deploy ni validación online del dashboard/OAuth.
- **Top.gg**: denegó la verificación de CiszuBot porque `ciszubot.vercel.app` y su dashboard están caídos. Reintentar cuando Vercel vuelva a servir la web; el callback OAuth y `DISCORDBOTLIST_TOKEN` siguen pendientes.
- **Frontend**: capa compartida `@ciszu/ui/motion.css` con hover, press, shine, reveal y focus visible; `prefers-reduced-motion` y `useReducedMotion`; aplicada a tarjetas, servicios, ecosistema y docks.
- **Vercel**: middleware migrado a subpaths `utils/iast` y `utils/csp` (−25 kB de Edge, sin `emailBranding`), `optimizePackageImports` para framer-motion/lucide y `prefetch={false}` en grids de tarjetas.
- **Estado**: bot de Discord operativo; web/dashboard de CiszuBot pausados. Sin cambios funcionales.

## Sesión 14 nov 2026 — automatizaciones de monitorización

- **System watch**: `system-watch.yml` cada 15 min; 4 webs, Supabase REST y CDN; estado persistente en `ciszu.ops_monitor_state` (service-only) y avisos solo en cambios.
- **Stats digest**: `stats-digest.yml` diario 12:00 UTC; cuentas (4 webs), reseñas, wallets, scores/niveles/plays/likes y bot.
- **Status report**: `status-report.yml` lunes 12:10 UTC; estado de sistemas, bot y fallos de GitHub Actions de 7 días.
- **CI/deploys**: `workflow-failure-notify.yml` avisa fallos/timeouts; `deploy-status-notify.yml` avisa el resultado de cada deploy.
- **CLI portable**: `pnpm commands`, `pnpm run doctor`, `pnpm clean:*`, `pnpm ops:*`, `pnpm profile:install|check`; perfil versionado en `shared/powershell/CiszuNetwork.Profile.ps1` con autocompletado de pnpm/dev/git y `gc/gcp` seguros.
- **Supervisión TODO**: 46 hechas / 48 abiertas; Ciszu solo devcon (tests 20/20 tras BOM), CiszuBot bloqueado por Vercel y MuzicMania 46 abiertas (33 producto, 13 launcher). Reporte: `BACKLOG_SUPERVISION_REPORT.md`.
- **Launcher**: `cargo check` OK, instalador NSIS generado (11.68 MB, SHA256 `DF88BD85…93087A`), idiomas NSIS corregidos y `build-launcher` 43633415206 en verde para Windows x64, Linux x64 y macOS arm64.
- **Investigación**: `AI_AGENT_ORCHESTRATION_REPORT.md` con Hermes Agent, LangGraph/LangSmith, MCP/A2A, sandboxes y playbook de producción.
- **Datos**: migraciones locales `20261114000001_service_role_metrics_select.sql` y `20261114000002_ops_monitor_state.sql`; grants solo a `service_role`.
- **Validación**: scripts con `node --check`, dry-run de system/stats/status, YAML de 24 workflows, baseline de `ops_monitor_state` y perfil instalado/cargado OK.

## Sesión 25 nov 2026 — Fedora 45 operativo (arranque dual)

- **Entorno**: Fedora 45 KDE + Windows 11; un solo repo en NTFS (`E:\Ciszu Network` = `/mnt/CiscoData2/Ciszu Network`), con el data dir de OpenCode (6,6 GB) dentro de `.opencode/data`.
- **Toolchain**: Node 24.22.3 (fnm), pnpm 12.16.1, Rust 1.100, pwsh 7.7, Podman 6.2; gh y Tailscale autenticados.
- **Shell**: perfiles zsh personal (fastfetch) y corporativo (`ciszu`), paridad 36 comandos y banner ANSI compartido; corregido `dev` (la función tapaba al CLI) y `devall/devstop`.
- **OpenCode**: 2.4.1; 34 skills por symlink desde el repo; `ciszu-ai` en 7777; DB local por SO.
- **Vault**: `vault.ps1` multiplataforma; age 1.3.2 en Fedora; identity en `~/.ciszu` (0600); `.env.age` regenerado y `verify` OK (SHA256 `B2D27052…7BCE0A`).
- **Validación**: `pnpm doctor` OK; `pnpm shell:check` 36; `pnpm lint:all` 9/9; `pnpm test` 414 tests; `pnpm build:all` 5/5; `dev status` 3000-3003 libres (puesta en marcha del 25 nov).
- **Documentación**: AGENTS.md §1.1 (máquinas/rutas); estado movido a `PROJECTS_SYSTEM`/`STATUS_SYSTEM`; `GLOBAL_SYSTEM` y `LINUX_SYSTEM` sin rutas rotas (`shared/scripts/linux/...`).
- **Consolidación**: residuo `Ciszu Network` eliminado; un solo repo (`E:\Ciszu Network` = `/mnt/CiscoData2/Ciszu Network`) con `clones/` y `.opencode/data` dentro; `deploy` de ciszubot en `projects/ciszubot/discord-bot/deploy` y referencias corregidas.
- **Espacio**: `/` estaba al 100% (11 MB); liberados ~4,2 GB (caché de VSIX de VS Code, store pnpm huérfano, cachés npm/mozilla/dnf, journal). Quedan ~4 GB libres.
- **Apps**: OBS (perfil `CiszukoAntony` y escenas `Stream`/`Video` portados con rutas Linux y fuentes remapeadas) y VS Code (settings de Windows fusionados, Doki fondo/chibi/wallpaper y Python `/usr/bin/python3`).
- **Instaladores Linux**: añadidos AppStream (`network.ciszu.muzicmania`), licencia y iconos 512 a DEB/RPM; AppImage queda fuera de este pase; reconstruidos y publicados en `downloads/linux/x64/2.4.2/beta/`.
- **Licencia**: todo el ecosistema pasa a MIT/open source; corregidas las cláusulas no comerciales en ciszu, ciszubot, ciszukoantony y MuzicMania, incluidas webs legales, docs y copias públicas. La música/assets de terceros conservan sus licencias.
- **Ventanas MuzicMania**: launcher con `resizable/maximizable` desde el inicio, `always_on_top` desactivado en el hub, `unminimize/show/set_focus`, capabilities de Tauri para drag/maximize/minimize y main window enfocada; probado el arranque.
- **KDE**: `FocusStealingPreventionLevel=2` pasó a `0` y se recargó KWin; no era un bug de KDE, era la prevención de robo de foco. Backup en `~/.config/kwinrc.bak-20261125`.
- **Launcher multiplataforma (26 nov)**: `Iniciar con el sistema` sustituye a “Iniciar con Windows”; autostart real por XDG (`~/.config/autostart`) en Linux, LaunchAgent en macOS y registro en Windows. Añadidos `--platform-info`, `--set-autostart` y `--unset-autostart` para diagnóstico/empaquetado. El estado y la cuenta volvieron junto a Configuración; el hub recupera logo, canal e información de instalación (OS, distro, arch, formato, sesión, kernel, versiones y build).
- **Descargas Linux (26 nov)**: la página usa `downloads-registry.json`, muestra RPM/DEB/AppImage/Flatpak por distro y permite filtrar por OS, formato, arquitectura, canal y versión. Corregidos los enlaces Linux del centro de versiones (antes apuntaban a Windows).
- **Repos publicados (26 nov)**: DNF y APT firmados en `https://ciszu-network.github.io/muzicmania-packages/` (repo `Ciszu-Network/muzicmania-packages`); RPM/DEB 2.4.2 subidos a GitHub Releases. Flatpak/Snap/AUR/Fedora oficial siguen pendientes de cuenta/revisión; el build Flatpak local queda bloqueado por espacio de runtimes.
- **Modo offline local (27 nov)**: shell `splash/local/` con bienvenida, configuración de teclas, hub, pistas oficiales, niveles/canciones locales, IndexedDB y récords; launcher abre `local/index.html`. Editor local y 1v1 local implementados en la misma fase; modo local online añadido al hub de `/play`. Incidencia de energía: NTFS reparado desde Windows; `git fsck`, TypeScript y `cargo check` limpios.
- **Herramientas Linux (26 nov)**: `md2office`/`txt2pdf` detectan Pandoc/fuentes y usan LibreOffice; `sync-public-docs` ya no hardcodea `E:\Ciszu Network`; `platform-run.js` delega `dev`/`profile`/`vault:bw`; `backup-db`, `seo-crawl`, `convert` y `update-env-keys` degradan con mensajes claros fuera de Windows. `build-launcher.yml` instala dependencias Linux correctas y dejó de compilar AppImage.

## Sesión 27 nov 2026 — launcher de MuzicMania y home de Ciszubot

- **Launcher**: invitados `GuestXXXXXX` persistentes (launcher, `/play` y shell offline comparten nombre), menú de cuenta offline/online, tema claro por defecto con selector, notificaciones con búsqueda/filtros/orden/leído/borrado y logs locales visibles.
- **Logs y estabilidad**: `launcher.log` con pánicos, cierres sucios, heartbeat y hangs; rotación a 2 MB; `offline_back_to_hub` corregido y barra local oculta dentro del iframe.
- **Actualizaciones**: chequeo silencioso cada 60 s con red, notificación + icono en la barra y reutilización del autoactualizador; launcher token de alcance limitado para notificaciones online (sin access_token de Supabase).
- **Offline**: hub con sidebar y opciones equivalentes a `/play`, submenús de ayuda/info/créditos/redes/cambios/config/otros y easter egg de modo gato.
- **Ciszubot**: sección de apps en la home con Discord como principal y páginas `/invite/telegram` y `/invite/whatsapp` en “próximamente”.
- **Launcher 2.5.1**: splash animado con isotipo+logotipo y aviso de soporte por tardanza; barra con logotipo, hub centrado, acciones apiladas, changelog, marco de avatar y fondo reactivo; preferencias de notificaciones; shell offline con fuentes oficiales, sidebar/preview de `/play` y quickdocks; motor local con charts, holds, minas, vida, KPS y pausa con cuenta atrás.
- **Validación**: `cargo check` ✅, `tsc --noEmit` MuzicMania/Ciszubot ✅, builds Next de ambas webs ✅, pruebas Playwright de launcher, cuenta, tema, notificaciones, shell local y páginas nuevas.
- **Estado**: Vercel sigue pausado (402); sin deploy online. Flatpak/Snap/AUR pendientes.

## Sesión 29 nov 2026 — plugin C++ de Panel Colorizer en Fedora

- **Síntoma**: el widget Panel Colorizer 8.2.0 mostraba "C++ plugin not found" en Fondo personalizado (blur) y en Reemplazo de iconos de la bandeja.
- **Causa**: la KDE Store instala solo el plasmoid en `~/.local/share/plasma/plasmoids/luisbocanegra.panel.colorizer`; el módulo QML C++ `org.kde.plasma.panelcolorizer` (`libpanelcolorizerplugin.so`) es un artefacto aparte que no estaba en `/usr/lib64/qt6/qml` ni en `~/.local/lib*`, y `QML_IMPORT_PATH` estaba vacío.
- **Solución**: repo OBS oficial del autor (`home:luisbocanegra`, Fedora_45) + `dnf install plasma-panel-colorizer` 8.2.0-1.1 (RPM firmado; requiere Qt 6.11 y LayerShellQt, ambos presentes). Se retiró la copia de usuario del plasmoid para que la única fuente sea `/usr/share/plasma/plasmoids` y las actualizaciones lleguen con `dnf upgrade`.
- **Verificación**: `pluginFound=true` en las 3 instancias tras reiniciar `plasma-plasmashell.service`; `ldd` sin dependencias rotas; efecto Blur activo; v8.2.0 coincide con la última release upstream (25 nov 2026).
- **Respaldo**: `.opencode/temp/opencode-go/panel-colorizer/` (plasmoid de usuario + `appletsrc-20261129.bak`).
- **Pendiente**: el video wallpaper `luisbocanegra.smart.video.wallpaper.reborn` sigue sin su módulo C++ `com.github.luisbocanegra.svwr` (mismo patrón: instalado desde la tienda sin el plugin).

## Sesión 29 nov 2026 (cont.) — dock de Ciszu y título para la barra

- **Iconos del dock**: cada carpeta usa los PNG de `Archivos/Personalizacion/Dock` mediante `.directory` y `~/.local/share/plasma_icons/*.desktop`: Archivos→`template`, Imagenes→`imagens`, Videos→`multimedia`, Audios/Musica→`music`, Downloads→`download`, Documentos→`documents`, Dibujos→`paints`, Personalizacion→`config`, Codes→`programs`.
- **Carpetas nuevas**: añadidos 4 applets `org.kde.plasma.icon` al panel inferior 283 (Documentos, Dibujos, Personalizacion, Codes) vía scripting de plasmashell; el panel queda con 12 applets.
- **Título**: plasmoid propio `network.ciszu.title` (Rajdhani Bold, texto cyan y punto rosa, configurable en sus ajustes) insertado después del lanzador en el panel 2 (`AppletOrder=3;304;129;131;5;243;294`).
- **Tienda KDE**: `knewstuff-dialog6 /usr/share/knsrcfiles/plasmoids.knsrc` lista widgets correctamente, así que la infraestructura KNS y la red funcionan; reparado el symlink roto `aurorae.knsregistry → window-decorations.knsregistry` (apuntaba a `/home/ciszukoantony`). El fallo del diálogo embebido de plasmashell no se reprodujo.
- **Dolphin**: `~/.local/share/user-places.xbel` ampliado con accesos para Archivos, Documentos, Imagenes, Videos, Audios, Música, Dibujos, Personalizacion y Codes, cada uno con su PNG de `Personalizacion/Dock`; corregido el icono de Audios (tenía `inode-directory`). Daemon de Dolphin reiniciado para recargar.
- **Iconos del dock (corrección)**: el applet `org.kde.plasma.icon` resuelve el icono con `KIO::iconNameForUrl`, así que una carpeta sin `.directory` se pinta con el icono del tema. Faltaba en Documentos, Dibujos, Personalizacion y Codes; creados con su PNG. Caché `~/.cache/icon-cache.kcache` regenerada y plasmashell reiniciado.
- **Iconos por nombre (2.ª corrección)**: para evitar fallos al resolver rutas absolutas con espacios, los 10 PNG se copiaron a `~/.local/share/icons/hicolor/256x256/apps/ciszu-dock-*.png` y todos los `.desktop`, `.directory` y bookmarks de Dolphin usan el nombre del icono. `kiconfinder6` resuelve los 10 correctamente.
- **Reloj del taskbar**: el widget es `com.marcinorlowski.htmlclock` 2.3.0 (panel 309, applet 340); su formato vive en la plantilla HTML, no en un ajuste 12/24h. Cambiado `{hh}` (24h) por `{kk}` (12h) y añadido `{AA}` (AM/PM) en `[Containments][309][Applets][340][Configuration][Layout]`. Los errores de `CalendarView.qml` son preexistentes del widget y no afectan al reloj.
- **Respaldos**: `.opencode/temp/opencode-go/ciszu-dock/` (appletsrc antes/después y `plasma_icons`).

## Sesión 30 nov 2026 — MuzicMania 2.5.2 en Windows y Linux y cierre de CodeQL

- **Paridad**: Windows y Linux comparten el mismo working tree y la misma fuente 2.5.2; la brecha era de artefactos (Windows instalado y manifiesto en 2.4.2), no de código.
- **Windows**: instalador NSIS 2.5.2 reconstruido con `build-installer.ps1` (12.071.981 bytes, SHA256 `E3BDE3B1…`), manifiesto firmado e instalación verificada (`version.txt` 2.5.2, `muzicmania.exe` 2.5.2).
- **Linux**: el workflow *Build launcher* compiló deb y rpm en ubuntu-latest para el commit `6309f927`; publicados con `scripts/publish-linux-downloads.mjs` (deb 12.164.852 bytes, rpm 12.170.042 bytes) y registrados en `downloads-registry.json`.
- **Manifiesto**: `release-manifest.json` + `.sig` con las cuatro entradas 2.5.2 (Windows 10/11, Linux deb/rpm); canal beta con `latest 2.5.2` y mínimo soportado 2.4.1; firma verificada contra `release-policy.pub`.
- **CodeQL**: #77 (`client-side-unvalidated-url-redirection`), #78 y #79 (`xss`) cerradas como *fixed* con el análisis del commit. `local.js` valida avatares y enlaces externos con `safeHttpsUrl` (solo https, sin credenciales, extensión de imagen cuando aplica), pinta el perfil con `textContent` y limita los paneles del modal a una allowlist.
- **Build script**: `build-installer.ps1` invoca `node ../website/node_modules/@tauri-apps/cli/tauri.js` porque el layout pnpm no crea `.bin/tauri.cmd`.
- **Pendiente**: publicar el release `launcher-v2.5.2-beta` con los artefactos para que las `downloadUrl` del manifiesto resuelvan; `pnpm` en Windows rechaza el `node_modules` creado por Linux por `virtual-store-dir-max-length` (120 frente a 60).

## Sesión 1 dic 2026 — release 2.5.2 y parches de dependencias

- **Release publicado**: `launcher-v2.5.2-beta` (marcado *latest*) con los cuatro binarios; las `downloadUrl` del manifiesto responden 200 y los SHA256 coinciden con el registro (Windows 12.071.981, deb 12.164.852, rpm 12.170.042 bytes).
- **Dependabot #152** (crítica): `cross-spawn` 7.0.6 → 7.1.0 por GHSA-ghv9-86vm-4v8m (inyección de comandos al invocar `.bat` en Windows).
- **Dependabot #151** (media): `glob` 14.0.4 → 14.0.6 por GHSA-qxr8-q827-836c; el override de 13.0.6 también apunta ya a 14.0.6.
- **pnpm entre sistemas**: `virtualStoreDirMaxLength: 120` en `pnpm-workspace.yaml`; Windows deja de rechazar el `node_modules` creado por Linux y `pnpm install --lockfile-only` corre sin flags. Residual: node en Windows no sigue los symlinks creados por ntfs3, así que `tsc`, `lint-staged` y el CLI de Tauri requieren reinstalar `node_modules` desde Windows antes de usarlos.

## Sesión 2 dic 2026 — avisos de Dependabot

- **minimatch** 11.0.5 → 11.0.8: cierra #153 (caché global retiene expansiones) y #155 (tiempo cuadrático en patrones largos); override de rango `>=11.0.0 <=11.0.7`.
- **tar** 7.5.22 → 8.0.5: cierra #156 y #157 (UnpackSync no termina tras una entrada fallida). Dependencia directa de desarrollo sin uso en scripts.
- **cookie (Rust)** 0.18.1 → 0.18.3: cierra #154 (nonces repetidos en procesos que bifurcan) en el `Cargo.lock` del launcher; `cargo metadata --locked` OK.
- **Extra de auditoría**: `ws` 8.21.0/8.21.3 → 8.23.1 (DoS por pong) y `terser` 5.51.2 → 5.51.4 (fuga de `sourcesContent`), ambos vía overrides.
- **Verificación**: `pnpm audit` y `pnpm audit --prod` sin vulnerabilidades; lockfile regenerado con las políticas de suministro del workspace.

## Sesión 6 dic 2026 — mantenimiento integral y preparación del relanzamiento

- **Entorno**: `node_modules` reinstalado de forma nativa en Windows (los symlinks de Linux no eran legibles por Node); typecheck de ui + 4 webs y del bot en verde, lint de 9 paquetes en verde y 416 pruebas unitarias aprobadas.
- **Vercel**: changelogs con ISR de 24 h (67 rutas), `/api/changelogs` a 300 s, Sentry al 10 %, telemetría por lotes cada 5 min, notificaciones cada 120 s, `.vercelignore` sin binarios locales y tope de 3 reintentos en `ensure-deploys`.
- **Contenido**: páginas legales con fecha y versión 2026.12; marca “Ciszu Network” corregida en Antony y MuzicMania; changelogs 2.8.0/2.10.0/2.7.0/2.6.0; docs a 2026-12-06 y sincronizadas.
- **Top.gg**: webhook v1 con HMAC y cuerpo crudo, límite anti-DoS alto, recompensa en guild real y conteo de miembros de DBL; pruebas del statsServer en verde.
- **ciszupy**: 0.1.1 con licencia MIT, metadatos completos y workflow restringido a tags `ciszupy-v*` con `skip-existing`.
- **Launcher**: 2.6.0 compilado para Windows y Linux, manifiesto firmado y release `launcher-v2.6.0-beta` publicado con los cuatro binarios.
- **ciszupy**: 0.1.1 publicado en TestPyPI y PyPI (Trusted Publishing).
- **Pendiente**: E2E (los smoke tests apuntan a producción y siguen bloqueados por la pausa) y reaplicar Top.gg tras 48 h de estabilidad.

## Sesión 7 dic 2026 — avisos nuevos y espera del desbloqueo

- **Dependabot**: `cross-spawn` 7.1.1 (#159) y `minimatch` 11.0.10 (#161) corregidos; `glob` 7.2.3 (#160) queda como riesgo aceptado, solo dev vía flat-cache/rimraf del eslint 8 legacy.
- **Vercel**: las cuatro URLs siguen devolviendo HTTP 402; el relanzamiento se ejecuta con el runbook de `ECOSYSTEM_MAINTENANCE_REPORT.md` cuando respondan 200.

## Sesión 7 dic 2026 — Vercel desbloqueado y despliegues

- **Desbloqueo**: a las 12:30 las cuatro URLs pasaron a 200; `VERCEL_PAUSED=false`.
- **Deploys**: ciszu, antony, muzicmania y ciszubot desplegados con éxito; smoke 200 en `/`, changelog, documentación, legal y descargas.
- **Contenido live**: changelogs 2.8.0, 2.10.0, 2.6.0 y 2.7.0 visibles; `/api/changelogs` devuelve 2.6.0.
- **CiszuBot**: OAuth verificado (redirect exacto al callback con scopes identify/email/guilds). Top.gg: propuesta enviada; bot restaurado desde backup tras caducar Bot-Hosting.
- **Launcher 2.6.1**: un solo botón de actualización, instalador NSIS `/S` con control de UAC, recuperación del setup tras reiniciar, notificación de update limpiada al instalar y acceso online condicionado a sesión CISZU ID. Login webview con timeout y salida a invitado; el rework a formulario directo queda pendiente.

## Sesión 10 dic 2026 — recuperación de la papelera de MEGA

- **Recuperación**: 2.189 archivos descargados y verificados por MAC (663 de diseño/media/PFL y 1.526 de código). La papelera de MEGA quedó intacta: solo lectura, sin mover ni borrar nodos.
- **Diseño y media**: 210 archivos movidos junto a sus pares del repo (PSD/AI junto a PNG/SVG; MP3/MP4/PFL junto a su proyecto), 91 variantes únicas conservadas como `_v2`/`_v3` y 362 duplicados exactos eliminados. Los 4 MOV y los PFL quedaron en `projects/ciszukoantony/content/media`; los PFL de outro en `content/videos/outros`.
- **Código**: 610 duplicados exactos eliminados y 915 archivos únicos o versiones antiguas conservados en `archives/backups/recovery-code-20261210` (6 versiones anteriores de archivos actuales). No se borró ningún archivo único.
- **Nombres**: eliminados los sufijos `__handle` de MEGA; 5 vídeos numéricos renombrados (`background_neon_grid`, `background_particle_vortex`, `background_synthwave_city`, `background_scifi_tunnel`, `neon_heart`) y 2 iconos (`megaphone.png`, `info.png`).
- **Cierre**: `services/mega/recovery` quedó vacío (0 archivos, sin manifest ni progreso). Los 2 archivos que MEGA no entregó por HTTP 509 (`params.py` 59.648 B y un PFL de 19.164 B) se descartaron por indicación.
- **Exclusión**: `services/mega/recovery/` queda ignorada en Git y en el backup de MEGA (la carpeta completa, no solo su contenido).
- **Ventana emergente**: la tarea `Ciszu Mega Recovery` se eliminó (reintentaba cada 10 min); `Ciszu Cloud Backup`, `Ciszu SSH Login Alert` y `opencode-server-ciszu` quedaron ocultas y lanzan sin ventana.
- **Respaldo**: commit y push a `main`; copia aditiva a MEGA completada: 4.069 GiB / 8.450 archivos (100 %), 14,97 GiB usados y 10,04 GiB libres. El script terminó con un aviso de sintaxis por edición en caliente, sin afectar la copia.

## Sesión 11 dic 2026 — launcher 2.6.13 y arreglos del updater

- **Updater**: el botón degradado corresponde siempre a la versión más nueva; las opciones (quedarse, elegir, descargar, soporte) son botones visibles y Cerrar tiene énfasis rojo. El espejo CDN usa la ruta real del manifiesto (`windows/x64/...`), no el `os` (`windows10/...`).
- **Descarga**: se subieron a GitHub Releases los instaladores 2.6.11 con el nombre largo que espera el updater; la URL pasó de 404 a 200 y el 2.6.9 puede actualizar.
- **2.6.13**: build NSIS de Windows 10/11 (12.093.098 bytes, SHA256 `650D23BC…A2A8F74`), manifiesto firmado y release `launcher-v2.6.13-beta`. Sustituye a 2.6.12, cuyo hub se cerraba solo.
- **Instalador**: el cierre de procesos es selectivo: solo mata `muzicmania.exe` sin `--installer`/`--uninstaller`; el hub sobrevive. La política bloquea 2.6.10–2.6.12.
- **Staff/debug**: botón STAFF verde con escudo; el DebugDock lee el token `ciszu-staff-elevation:<site>` que guarda el login y no vuelve a pedir el código step-up.
- **Validación**: `pnpm typecheck`, `cargo test` (firma del manifiesto y ruta del espejo), `node --check` del splash y build NSIS correcto.

## Sesión 16 dic 2026 — feedback, preferencias, iconos y cierre de métricas MuzicMania

- **MuzicMania**: migración `20261216000002_muzicmania_stats_changelog_feedback.sql` aplicada en Supabase (scores `won`/`xp_gained`/`duration_seconds`, profiles `wins`/`losses`, RPC de score/play/leaderboard, `public.changelog_likes`, `public.page_feedback_votes`). APIs `/api/tracks/stats|like|play|trending`, `/api/changelogs/likes`, `/api/leaderboard` y `/api/page-feedback`; library, home, changelog, detalle, play y leaderboard conectados; usuario `localtestsimvd` verificado con 1 victoria y 1 derrota; pruebas reales de like/play/changelog con token y limpieza posterior.
- **Global**: `PageFeedback` en layouts de las 4 webs; preferencias locales movidas al dropdown de perfil debajo de Configuración con icono paleta en CiszuBot/Ciszu/CiszukoAntony; iconos Google Reviews/Discord en Trust & Verification; deduplicación de iconos en navbars/footers; iconos de marcas de pago y `IconSelect` de periodo/moneda en Premium; `PresenceBadge` + dashboard CiszuBot; botones compactos y Stats en Information de CiszuBot; `authStaffStatus` por website y `staff_verified_at` en las 4 webs; login CiszuBot con `next` y estados de sesión dual en modales.
- **Validación**: `pnpm typecheck`, `pnpm lint:all` y `pnpm test` (436 tests) en verde. Pendiente: builds de las 4 webs y `test:all` (Storybook) antes de push/deploy; trabajo en commits locales sin push por indicación de Ciszuko Antony.

## Sesión 16 dic 2026 — códigos de canjeo PROMO / CC

- **Base de datos**: migración `20261216000003_redemption_codes.sql` aplicada; tablas públicas con RLS deny por comando, triggers de inmutabilidad y bloqueo de hard-delete; RPC `consume_promo_redemption` con alcance, expiración, límites, cooldown diario CC, concurrencia, filtros, creador diario y rechazo de recompensa exacta duplicada (ítem/descuento/plan). Semillas `CISZUKOANTONY` (CC, etiqueta `cc`, secreto Ciszuko Antony + 20 Beatz) y `CISZU2027` (PROMO, secreto Ciszu Network + 100 Beatz).
- **Backend y UI**: API compartida `/api/promo/[...path]` en las 4 webs con step-up y mismo origen; entrega automática de secretos/Beatz/ítems/descuentos/planes/creador/custom; panel staff en `StaffDock`; `PromoRedeemCard` en settings de las 4 webs, `/premium` y tienda/inventario MuzicMania; `SecretBounceOverlay` en los 4 layouts; `PromoCreatorCodeBox` en tienda; `CreatorCodeRequestCard` en contacto; devcon con sección PROMO/CC y CLI `scripts/promo-codes.js`; políticas/términos de las 4 webs y `PROMO_CODES_SYSTEM.md`.
- **Validación**: `pnpm typecheck`, `pnpm lint:all`, builds de las 4 webs y 66/66 pruebas reales de API + 4/4 de secreto contra Supabase con limpieza de residuos temporales (wallet del owner restaurada a 85; códigos de prueba en soft-delete; semillas sin consumir). Pendiente: push/deploy desde `main` si Ciszuko Antony lo requiere.

## Sesión 17 dic 2026 — descuentos globales/particulares + gestión premium en devcon

- **Descuentos**: migración `20261217000001_discounts_system.sql` aplicada; tablas públicas con RLS deny por comando, usos/auditoría inmutables y grants sin borrado; RPC `consume_discount_usage` atómico. Semillas beta globales `BETA-MUZIC-ANUAL` (20% anual), `BETA-CISZUBOT-GOLD` (15%), `BETA-CISZUBOT-DIAMOND` (20%), `BETA-CISZUBOT-PLATINUM` (30%), alcance MuzicMania+CiszuBot, sin límite ni fecha y motivo aclaratorio de beta actual; retirados los descuentos hardcodeados del código.
- **Aplicación**: endpoints `/api/discounts/quote|active|staff`; cotización con objetivos/condiciones/filtros/límites y moneda; integración en checkout Premium de MuzicMania y CiszuBot, invoices de paquetes Beatz, compra de artículos con Beatz (`purchase_item` con precio efectivo) y tienda; recompensas `discount` de códigos canjeables crean concesiones particulares (link `discount_code`/`discount_id` o inline legacy). Panel staff pestaña Descuentos (override global por cuenta, grant/revoke particular) y devcon sección DESCUENTOS (`scripts/discounts.js`, con crear/editar/listar/expirar/reactivar/eliminar/aprobar/rechazar/grant/revoke/disable/enable/test).
- **Premium / suscripciones**: confirmado registro en `pagos.premium_orders` y `pagos.premium_subscriptions` (webhook `fulfill_premium_order`), controles en `pagos.premium_staff_controls`/`premium_staff_audit`; nueva sección devcon PREMIUM/SUSCRIPCIONES (`scripts/premium-admin.js`) con list/inspect separando PAGADO, BETA TRIAL, GRANT STAFF y bloqueo, grant staff o pago manual real en lote, revoke-grant sin tocar pagos, cancel-paid con confirmación `PAGADO`, block/unblock y trial. El premium por servidor de CiszuBot sigue en ESTADO DEL BOT.
- **Validación**: `pnpm typecheck`, `pnpm lint:all`, `pnpm test` (43 archivos / 436 tests) y builds individuales de las 4 webs con `NODE_OPTIONS=--max-old-space-size=6144` en verde; 34/34 pruebas reales de API de descuentos, pruebas CLI de descuentos y premium-admin, prueba transaccional de `purchase_item` con precio reducido; limpieza de datos temporales (semillas beta activas, sin cuentas de prueba residuales).

## Sesión 17 dic 2026 — guardado inteligente, editores de media y Mensajería VibeWave

- **Guardado inteligente**: nuevo hook/barra compartida en `@ciszu/ui` (`useSmartSave`, `SmartSaveDock`, `SmartSaveGuardModal`) con autoguardado, historial deshacer/rehacer, guardar/descartar y advertencia al cambiar de sección. Integrado en `AccountSettingsPanel` (4 webs) con toggle de autoguardado, y en `ProfileCustomizeModal` de MuzicMania; menú de secciones y protección de cierre.
- **Editores de avatar y banner**: `AvatarUploadModal` rediseñado (sliders estilizados, rotación ±90°, zoom/arrastre en máscara circular, vista previa final, pestañas Subir nueva / Mis fotos / Usar enlace y confirmación antes de aplicar). Variante banner 3:1 en modal de perfil y ajustes de perfil; APIs `/api/profile/avatar|banner` con listado de fotos propias y aplicación de URL confiable; botones Editar foto / Editar banner.
- **Mensajería MuzicMania**: migraciones `20261218000001_muzicmania_messaging_social.sql` y `20261218000002_muzicmania_messaging_rls_policies.sql` aplicadas (grupos, estados de chat, apodos, bloqueos, silenciados, reportes, privacidad de conexión/última conexión, políticas RLS deny por comando). APIs nuevas `/api/social`, `/api/social/action` y `/api/groups`; `/api/chat` ampliado (grupos, scopes, perfiles, presencia, permisos DM, notificaciones). `SocialHub` reescrito como panel **Mensajería** grande, arrastrable y con scrollbars, con pestañas Global/Blog/Amigos/Seguidores/Seguidos/Grupos, búsqueda, paginación de 5 con salto de página, menú de 3 puntos con todas las acciones, grupos de hasta 4 integrantes, profile cards desde avatares, estados de mensaje (visto/no visto/no llegado/no enviado con reintento), avisos de cifrado/saludo/separadores de tiempo y fecha flotante, ajustes rápidos (estado, privacidad de conexión, sonido, gestionar amistades), mutear global por defecto, sonido y página completa `/messages`. VibeWave `/social` ampliada con categorías y mismas acciones; Navbar reordenado (Beatz → Búsqueda → Mensajería → Notificaciones → Menú → Perfil); campana con botón Ver y sonido para notificaciones sociales.
- **Validación**: `pnpm typecheck`, `pnpm --filter muzicmania-website lint`, `pnpm test` (44 archivos / 440 tests) y build de producción de MuzicMania (`/messages`, `/social` incluidos) en verde.

## Sesión 17 dic 2026 — segundo bloqueo Vercel y plan de contención

- **Vercel:** team bloqueado de nuevo por `FAIR_USE_LIMITS_EXCEEDED` (`fluidCpuDuration`) con 4h58m/4h de Fluid Active CPU tras solo 10 días de operación (probable reincidencia mensual); las 4 webs en HTTP 402 y deploys de `63f3dde4` fallidos. `VERCEL_PAUSED=true` reactivado para evitar reintentos. Plan completo, métricas, investigación de multi-cuenta/no permitido y ruta Pro/migración en `VERCEL_USAGE_PLAN.md` §10–§12.
- **Optimizaciones aplicadas (sin desplegar aún):** caché CDN de APIs públicas (presence, trending anónimo, shop packages/items, changelogs likes, badges, tags, ping, build-status, descargas), eliminación del RPC de badges en GET, reducción de polling (StaffDock, DebugProvider, telemetría, NotificationBell, SocialHub, multiplayer, tickets, dashboard, economía/premium), middleware/kill-switch cache 5 min + prefiltro IAST, y bloqueo de crawlers agresivos + `X-Robots-Tag` en APIs.
- **Validación:** `pnpm typecheck` verde; `pnpm test` 439/440 con fallo de IAST corregido y retest 11/11; lint de MuzicMania/CiszuBot verde.
- **Investigación sin coste:** AUP de Vercel prohíbe crear múltiples cuentas para evadir fair use; Hobby es solo personal/no comercial y un team Hobby por cuenta. Opciones gratuitas evaluadas: solicitud de unpause a soporte, Cloudflare Workers Free con `vinext` (compatibilidad 90–91% en las 4 webs), Supabase Edge Functions Free (500K/mes) y túnel Cloudflare temporal. Detalle en `VERCEL_USAGE_PLAN.md` §13.
- **Aplicado en las 4 webs:** optimizaciones compartidas de `packages/ui` y `packages/utils` activas para CiszuNetwork, CiszukoAntony, CiszuBot y MuzicMania: edgeGuard (bots/escaneos/APIs auth sin Bearer/debug en prod), polling global 60 s con pausa oculta, stats 120 s, `page-feedback` con count exacto, telemetría 15 min y caché de presencia/tags/ping/descargas/badges cuando aplica.
- **Hobby block (modo Hobby legal):** migraciones `20261218000003_site_hobby_blocks.sql` y `20261218000004_site_hobby_services.sql` aplicadas (tablas `site_hobby_blocks` + `site_hobby_history`, RLS). Middleware de las 4 webs bloquea páginas/APIs comerciales (tienda, premium, billing, promo, ads, donations, services) con HTML/JSON 403; cliente con `useHobbyBlock`/`HobbyGate` y `/api/site-hobby`; Devcon con sección HOBBY BLOCK (resumen, on/off por web, bloquear/permitir funciones). Semilla: HOBBY ON en las 4 webs.
- **Informe y roadmap:** creado `HOSTING_ROADMAP_PLAN.md` con simulación de métricas reales (10 días → proyección 30 días y escenarios de recorte), comparativa de plataformas gratis/de pago, estrategia de dominios/multiproveedor y roadmap gratis (Soporte Vercel + Cloudflare Workers/vinext + Supabase Edge Functions).
- **Sistema de routing multi-PaaS (18 dic):** migración `20261218000005_site_routes.sql` aplicada (`site_routes`, `site_route_providers`, `site_route_history`, RLS). Prioridad `domain > facade > cf > vercel`, modo `dynamic` por defecto, `pages` opcional; proveedores habilitables/deshabilitables; health checks con `route-check`; `packages/utils/src/siteRouting.ts`, `GET /api/site-routing` en las 4 webs, redirección 308 en middleware para hosts de proveedores no activos, hook `useSiteRouting`; devcon y `scripts/site-control.js` con acciones de resumen/listar/comprobar/historial y mutaciones solo owner. Guía manual (ciszu.com, dominios FreeDomain.one/DNSExit `ciszu.run.place`/`ciszu.work.gd`/`ciszu.linkpc.net` con NS DNSExit y SSL archivado en `archives/SSL/`, Workers/Pages/Vercel, API token y pasos del dashboard) en `SITE_ROUTING_SYSTEM.md`; metadatos de dominios en `DOMAINS_SYSTEM.md` §1.1. Workflows Cloudflare con gate por web: solo CiszukoAntony está listo para desplegar; las otras 3 requieren `CLOUDFLARE_DEPLOY_<WEB>=true` tras migrarse.
- **Piloto Cloudflare + fachada Pages subdinámica (18 dic):** cuenta Cloudflare configurada con token en vault/GitHub Secrets; Worker `ciszukoantony` desplegado y sano en `https://ciszukoantony.ciszuko-antony.workers.dev`; deploy usa `cf deploy --prebuilt --secrets-file .env.cloudflare-secrets` (helper filtra solo bindings `bindings.secret()`). Proyecto Pages `ciszu-facade` con `projects/ciszu/facade/_worker.js` (mapea los 3 dominios gratis y subdominios, redirige 308 al proveedor activo y hace reverse proxy al mejor backend no-fachada con `x-ciszu-facade-proxy: 1`); 12 custom domains agregados al proyecto (www/antony/bot/muzicmania × 3; la raíz usa URL Forwarding de DNSExit porque no admite CNAME; Cloudflare rechaza esos subdominios como zonas propias en Free). Migración `20261218000006_site_route_facade_pool.sql` aplicada: tabla `site_route_facade_urls` (3 fachadas por web, prioridad, health, latencia); resolver elige la mejor URL sana/más rápida; `route-facades`/`route-facade` en CLI y acción owner en devcon. Workflow `freedomain-renewal-reminder.yml` (ntfy días 1 y 15) para la renovación mensual obligatoria. Turnstile: widgets por web (1 por hostname set, límite 10) y secretos por web en vault/env. Pendiente: crear los CNAME en DNSExit, ejecutar `route-check` y habilitar `facade`; el dominio propio `ciszu.com` queda diferido pero ya soportado (`domain` en la prioridad).
- **Docs/README/info pages + rutas (18 dic):** actualizada la documentación global (`README.md` raíz + READMEs por proyecto/website, `ARCHITECTURE.md`, `FULL_STACK_SYSTEM.md`, `FRONTEND_SYSTEM.md`, `GLOBAL_SYSTEM.md`, `HOSTING_ROADMAP_PLAN.md`, `VERCEL_USAGE_PLAN.md`, `DOMAINS_SYSTEM.md`, `SITE_ROUTING_SYSTEM.md`, `NTFY_SYSTEM.md`) y las páginas `/information` de las 4 webs para declarar **Cloudflare Workers + Pages + FreeDomain/DNSExit** como stack/hostering primario (Vercel como respaldo). Añadidas rutas enlazadas por proyecto: dominio propio `ciszu.com` (+ alias `network.ciszu.com`) y subdominios, Cloudflare Workers `*.ciszukoantony/ciszuko-antony.workers.dev`, FreeDomain (`www.ciszu.*` y `antony/bot/muzicmania.*` en `run.place`/`work.gd`/`linkpc.net`) y Vercel (`*.vercel.app`).

## Historial — Sesión 18-19 dic 2026 (multi-PaaS completo, auth/WebAuthn dinámicos y URLs)

- **Workers + fachada activos (19 dic):** desplegados los 4 Workers (`ciszunetwork`, `ciszukoantony`, `ciszubot`, `muzicmania`) en Cloudflare; `vinext`/`vite` + `cloudflare.config.ts` + `cf` en las 4 webs; secrets `CLOUDFLARE_ENV_*` actualizados y variables `CLOUDFLARE_DEPLOY_CISZUNETWORK/CISZUBOT/MUZICMANIA=true`. `route-check` en OK para `cf` y las 3 fachadas por web; `vercel` DOWN 402. `facade` habilitado en las 4: `dynamic` activo -> `https://www.ciszu.work.gd`, `https://antony.ciszu.work.gd`, `https://bot.ciszu.work.gd`, `https://muzicmania.ciszu.work.gd` (3/3 sanas por web). Los `*.workers.dev` redirigen 308 al host activo y `network.ciszu.*` redirige al canonico. El deploy de MuzicMania excluyo `public/downloads/` (1,38 GB ignorados por Git; se sirven por API/GitHub Releases).
- **OAuth dinámico:** callbacks del proxy propio fijados al Worker de Ciszunetwork (`.../api/auth/oauth/google|github/callback`); el inicio resuelve el host activo de Ciszunetwork con `/api/site-routing?site=ciszunetwork` y `state.origin` valida contra `isAllowedSiteOrigin` (Workers, fachadas, Pages, dominio, Vercel y localhost). Verificado 307 a Google/GitHub y 400 para origen no permitido; Google ya registra el callback del Worker.
- **WebAuthn/passkeys dinámicos:** `mfaRoutes.ts` deriva origen/RP ID por petición (`Origin`/`x-forwarded-host`/`Host` validados) con `WEBAUTHN_*` solo como fallback; las passkeys funcionan en Workers, fachadas y dominio propio (cada credencial queda ligada al RP ID donde se registró).
- **reCAPTCHA:** `allowedDomains` actualizado por API de GCP en todas las claves (Enterprise + v2 + v3) de `ciszunetwork`, `ciszubot` y `muzicmania-1779157973357`; `RECAPTCHA_ALLOWED_HOSTNAMES` en las 4 webs. Pendiente manual: claves clásicas v2/v3 de `ciszukoantony` (`6LchEbAt...`, `6LcLErAt...`) no están en el proyecto GCP accesible; añadir sus dominios en `google.com/recaptcha/admin`.
- **URLs dinámicas/limpieza:** reemplazadas URLs muertas `*.vercel.app` en código de las 4 webs, `packages/ui`, `packages/utils`, bot de Discord, scripts, templates, launcher/instalador y datos de descargas por Workers/fachada + resolución dinámica (`siteRouting.ts`/`siteOriginClient.ts`, CSP ADS, WebAuthn, OAuth, telemetría, soporte/emails, pagos, SEO); `releases-manifest.json` regenerado y re-firmado (firma verificada por el script de build); `pnpm-lock` con `vinext`/`cf`.
- **Supabase Auth:** `site_url=https://www.ciszu.run.place` y `uri_allow_list` con 43 patrones (conserva Vercel/localhost; añade `ciszu.com`/subdominios, FreeDomain y `*.workers.dev`).
- **Validación:** `pnpm typecheck` verde; `pnpm test` 44 archivos / 440 tests verdes; rutas principales (`/`, `/information`, `/login`) y fachadas activas 200; OAuth/reCAPTCHA verificados por HTTP; 15/15 custom domains de `ciszu-facade` activos. Sin commit/push por indicación.
- **Pendientes manuales:** (1) URL Forwarding en DNSExit de las raíces `ciszu.run.place`, `ciszu.work.gd`, `ciszu.linkpc.net` -> `https://www.<dominio>`; (2) actualizar Authorization callback URL de GitHub OAuth App al Worker de Ciszunetwork (la API de GitHub no permite editar OAuth Apps; `gh` no lo cubre) y luego activar `NEXT_PUBLIC_GITHUB_OAUTH_ENABLED`; (3) dominios de las 2 claves clásicas reCAPTCHA de Ciszukoantony; (4) comprar `ciszu.com` y registrar custom domains; (5) revisar callback de Discord OAuth si se usa dashboard en Workers.

## Historial — Sesión 19 dic 2026 (continuación: clientes dinámicos, failover y fixes Cloudflare)

- **Routing más inteligente y estable:** `resolveSiteRoute` y la fachada caen automáticamente de modo manual a `dynamic` si el proveedor elegido está deshabilitado o `healthy = false`; `pickBestFacadeUrl` ordena sanas → prioridad → latencia → URL para que el host activo no salte entre dominios por ruido de latencia (`*.ciszu.run.place` estable en las 4). `getSiteRouteCandidates` expone cadena de candidatos sanos; `_worker.js` de fachada hace failover entre backends no-fachada (red/402/403/407/408/5xx) y recarga config forzada. Nuevo workflow `route-health-watch.yml` cada 10 min (`route-check --history=false`) y `site-control.js resolve-url`; parser de flags corregido para comandos sin website.
- **CiszuBot:** `services/siteLinks.ts` consulta `/api/site-routing` (cache 60 s + TTL 20 s por comando) y `LINKS`/comandos (`links`, `web`, `webpages`, `platforms`, `drops`, `testsignal`, `telemetria`, `giveaways`, `commandGate`) construyen URLs en runtime respetando modo/enabled/healthy; `dist` y bundle standalone reconstruidos (`@types/qrcode` añadido al generador standalone) y desplegados en Bot-Hosting. Se actualizó `BOTHOSTING_DEPLOYMENT_ID` en el vault (el ID anterior ya no existía y hacía fallar devcon/botstatus), se limpió el disco del deployment (de 1.06 GB a ~173 MB; el `decompress` fallaba por cuota) y el bot quedó `running` con heartbeat fresco v3.20.4.
- **Launcher MuzicMania:** `site_route.rs` resuelve las 4 webs con candidatos/reintentos HTTP; `main.rs` y `policy.rs` usan URLs activas para API/login/MFA/descargas/manifiesto; `launcher.js`, `local.js`, `telemetry-client.js` actualizan `API_BASE` y enlaces (comando `launcher_site_routes` cada 60 s), CSP ampliado y `cargo check` OK.
- **Devcon/consolas:** `Get-ActiveSiteHref` usa `resolve-url` (fallback Worker, nunca Vercel); `staffcon`/`customerscon` smoke tests OK; scripts PowerShell sin errores de sintaxis.
- **Fixes Cloudflare:** BotID solo en Vercel (`withBotId` condicional, `initBotId` condicional, helper `isBotRequest()` que evita 500 de `checkBotId` en Cloudflare); `<SpeedInsights />` retirado; `NEXT_PUBLIC_CDN_URL` forzado al CDN Supabase en build; `NEXT_PUBLIC_GITHUB_OAUTH_ENABLED=true` en envs; 4 webs reconstruidas/desplegadas en Workers.
- **Validación:** `pnpm typecheck` verde, `pnpm test` 45 archivos / 448 tests verdes, `siteRouting` 8 tests, rutas de proveedores/API verificadas; sin commit/push.
- **OAuth y pendientes (19 dic):** Google, GitHub y Discord verificados OK (el flujo de inicio redirige a Google/GitHub/Discord sin `redirect_uri_mismatch`; el cliente Web `...kp03...` ya tiene `https://ciszunetwork.ciszuko-antony.workers.dev/api/auth/oauth/google/callback`, y GitHub/Discord tienen los callbacks de Workers/fachada). Único pendiente manual: DNSExit (URL Forwarding de las 3 raíces `ciszu.run.place`, `ciszu.work.gd`, `ciszu.linkpc.net` a `https://www.<dominio>`), a la espera de que el usuario cargue el teléfono.

## Historial — Sesión 19 dic 2026 (launcher 2.6.39, Sentry y DNSExit)

- **Launcher MuzicMania 2.6.39:** `build.config.json`, `tauri.conf.json`, `Cargo.toml` y `build-info.js` actualizados a 2.6.39 (beta, 2026-12-19); build Windows NSIS x64 (Windows 10/11) con `build-installer.ps1 -PolicyKeyFile` usando la clave privada del vault (temporal borrado al terminar), `release-manifest.json` verificado contra `release-policy.pub` (`release-manifest.sig` y `release-manifest.json.sig` sincronizados). Publicado GitHub release `launcher-v2.6.39-beta` y mirror en Supabase CDN (ambos `.exe` HTTP 200, SHA256 `7707FD983C03A19919C6564E5918F1D644FA9A9009DD29A558D9B6DAF5515A01`); `downloads-registry.json`/`downloads-latest.json` y changelog 2.6.39 actualizados. Worker `muzicmania` reconstruido con `NEXT_PUBLIC_CDN_URL` productivo y desplegado excluyendo `public/downloads/` del bundle (25,84 s); manifiesto de producción y `/api/changelogs` ya sirven 2.6.39. Artefactos Linux/macOS pendientes (requieren build en Linux/CI con los cambios commiteados; no hay commit/push).
- **Sentry:** token de API ausente en los vaults locales (`services/supabase/.env`, `.env.age`, `security/vault.env.age`), `.env.local` y variables del sistema; solo hay DSNs en los `.env.local` de las webs. `bw status` sigue `locked` y no existe `SECRET_TEMP.env`. El error `CISZUBOT-X` de `botid/server` (`x-vercel-oidc-token` missing) corresponde al build anterior; el código actual lo evita con `isBotRequest()` y las rutas responden sin ese error. Para gestión vía API se requiere desbloquear Bitwarden o pasar `SENTRY_AUTH_TOKEN`/`SENTRY_PERSONAL_TOKEN` por `SECRET_TEMP.env`.
- **Decisiones (19 dic):** reCAPTCHA marcado como listo por Ciszuko Antony; AdSense y `ciszu.com` quedan ignorados/diferidos por decisión del usuario.
- **DNSExit (verificado 19 dic 2026):** URL Forwarding activo en los 3 dominios; las raíces responden 302 desde el servidor DNSExit (`69.30.249.131`) hacia `https://www.<dominio>`, los `www.*` redirigen 308 al host activo `https://www.ciszu.run.place/` (salvo `www.ciszu.run.place`, que da 200) y la cadena termina en 200 (`redirects=1` en run.place, `redirects=2` en work.gd/linkpc.net). Verificado con `--resolve` a `69.30.249.131`, DoH Cloudflare/Google y DNS `1.1.1.1`/`8.8.8.8`/AdGuard. Nota: `1.1.1.2`/`1.0.0.2` devuelven `0.0.0.0` para `ciszu.work.gd` y Quad9 `NXDOMAIN` (filtros de seguridad); la caché local de Windows tenía un A obsoleto `138.59.119.131` y tras `ipconfig /flushdns` resolvió bien. Aviso del panel: `Trial Expires after 12/26/2026`, `Paid: No`, `Auto Renew: Off`; confirmar/pagar antes del 26 dic para que el forwarding no se corte.
- **Verificación:** `botstatus.mjs version` → `running` v3.20.4 con heartbeat fresco `2026-12-19T08:04:21Z`; `route-check muzicmania` OK en `cf` y las 3 fachadas (Vercel 402), activo `https://muzicmania.ciszu.run.place`; manifiesto producción `channels.beta.latest=2.6.39`; `/api/changelogs` primero `launcher-v2.6.39-beta`; `/api/download/registry` con 2 entradas 2.6.39; GitHub release y CDN accesibles. Sin commit/push.
- **Verificación final (prueba completa):** `pnpm typecheck` verde; `pnpm lint:all` verde tras quitar `@ts-nocheck` de los 4 `cloudflare.config.ts`; `pnpm test` 45 archivos / 448 tests; Storybook browser 9 archivos / 34 tests; `pnpm shell:check` OK; builds Next de las 4 webs 4/4 OK en secuencial (el turbo paralelo agotó recursos con código `-1073741819`); `cargo check` del launcher OK; `pnpm --filter ciszubot run typecheck` OK; DNS raíces 302 → `www.*` → 308/200 en los 3 dominios; OAuth y `/api/site-routing` respondiendo. Temporales de prueba (Playwright) eliminados; cambios listos para commit/push a `main`.
- **Fixes CI post-push (`dea400a6`):** los 4 deploys Cloudflare fallaron por BOM UTF-8 en los secrets `CLOUDFLARE_ENV_*`; `with-cloudflare-env.mjs` ahora normaliza BOM/espacios y tolera doble serialización (fixture BOM verde). `route-health-watch` falló al llamar `scripts/site-control.js` (gitignored en repo público); se creó `.github/scripts/route-health-watch.js` autocontenido con la lógica de `route-check` y se actualizó el workflow (probado local con `--history=false` OK; run en GitHub 30c949f en verde). CI, Chromatic, Repo Guard, Dependency Graph y release-please ya pasaron.
- **Fixes CI segunda pasada (`30c949f`):** `CLOUDFLARE_API_TOKEN` de GitHub Secrets también traía BOM (los 4 `cf deploy` fallaban con `\uFEFF` en Authorization); se re-cargó el secret desde el vault local (limpio) y los 4 workflows ahora limpian BOM/CRLF defensivamente antes de desplegar. `Deploy Cloudflare Ciszuko Antony` fallaba en `sync:certificates` porque `package.json` es ESM y el script era CommonJS (`.js`); renombrado a `sync-certificates.cjs`, scripts/hook/docs actualizados y `pnpm sync:certificates` local en verde. `release-please` falló por error transitorio de GitHub API (`No server is currently available`), no por código.

## Historial — Sesión 19 dic 2026 (Hyperdrive, OAuth/login, hobby off y baseline CF)

- **Discord OAuth Ciszubot (fix):** el callback fallaba porque en Workers todo el acceso Drizzle (`@ciszunetwork/db`) fallaba al conectar al pooler de Supabase (`cloudflare:sockets` rechaza la CA privada de Supabase; `pg` lanzaba error interno y `/api/auth/session` daba 500). Se creó Hyperdrive Free `ciszu-supabase-direct` (Postgres directo `db.obwzzmbvkrcscqwptlqo.supabase.co:5432`, usuario `ciszubot_app`), se añadió el binding `HYPERDRIVE` a los 4 Workers y `packages/db/src/client.ts` usa `HyperdrivePool` (Client por operación; lee `HYPERDRIVE.connectionString` vía `cloudflare:workers`; Node/Vercel conserva `DATABASE_URL` con pooler). Se otorgó a `ciszubot_app` (BYPASSRLS) USAGE/DML/sequences/functions en `muzicmania`, `ciszunetwork` y `ciszu` (solo tenía `ciszubot`/`pagos`). 4 Workers redeployados manualmente con el binding; `/api/auth/session` con sesión firmada devuelve 200 y `ciszubot.audit_log` registra filas; `/api/auth/resolve-username` de Ciszubot y MuzicMania responden 404 controlado; callback Discord con código dummy registra `exchange_code_failed` (flujo y estado OK). Redirect URIs de Discord ya incluyen `bot.ciszu.run.place`, `bot.ciszu.work.gd`, `bot.ciszu.linkpc.net` y `ciszubot.ciszuko-antony.workers.dev`; el cliente/secreto validan contra Discord (`invalid_grant` con código dummy). Nota: la app tiene un redirect URI con typo `https://bot.ciszu.com/api/auth/discord/callback.` (limpiar en Developer Portal si se desea).
- **Auditoría OAuth/inicios de sesión:** Google y GitHub (`/api/auth/oauth/*/start`) responden 307 a `accounts.google.com`/`github.com` con `redirect_uri` fijo al Worker de Ciszunetwork para las 4 webs; callback con state inválido responde 302 a `/login?oauth_error=invalid_state`; `/login` y `/register` 200 en las 4 webs; `/api/site-routing?site=ciszunetwork` devuelve `https://www.ciszu.run.place` desde los 4 hosts; Supabase Auth `site_url=https://www.ciszu.run.place` y 43 patrones de `uri_allow_list` verificados por Management API.
- **Hobby block desactivado:** `site-control.js hobby-off` con `--actor=CZ-001` en `ciszunetwork`, `ciszukoantony`, `ciszubot` y `muzicmania`; historial `site_hobby_history` escrito y `/api/site-hobby` devuelve `enabled:false` en las 4 webs (características de pago activas).
- **Baseline métricas Cloudflare:** plan **Workers Free** confirmado (solo suscripción free de Beta Analytics Engine). Snapshot `2026-12-19T18:12:16Z` guardado en `.opencode/temp/deepseek/cf-metrics/baseline-2026-12-19T18-12-16-692Z.json` y reporte en `report-baseline-2026-12-19T18-12-16Z.md`; script reproducible `cf-metrics-snapshot.mjs`. 24h: 32.878 requests combinadas (fachada Pages 25.705 + CiszuNetwork 1.902 + CiszukoAntony 2.375 + CiszuBot 1.415 + MuzicMania 1.479 + 2 unknown), 0 errores runtime, 409,39 s CPU, 39.751 subrequests, 8.472 assets requests; hoy UTC 19.425/100.000 (19,43%), proyección 25.608 (25,61%); Hyperdrive 8 queries; riesgo principal CPU (10 ms Free): medias 50,6/65,9/57,1/34,3 ms y p90 90/259/209/55 ms; HTTP 500 históricos 6+9+2 (pre-fix/pruebas) y 404 de bots. Comparar contra baseline tras 2026-12-20 18:12 UTC.
- **Estado Git (Hyperdrive/oauth/hobby/baseline):** cambios de Hyperdrive (`packages/db/src/client.ts`, 4 `cloudflare.config.ts`, docs) quedaron sin commit/push por no haberse solicitado en esa sesión; los 4 Workers quedaron desplegados manualmente con el fix y los grants DB aplicados.

## Historial — Sesión 19 dic 2026 (optimización de rendimiento para evitar límites Free)

- **Prerender estático de páginas públicas:** añadido `export const dynamic = 'force-static'` en `/` server de las 4 webs y en layouts server de segmentos con páginas client (`/about`, `/appeal`, `/changelog`, `/certificates`; en Ciszubot también `/donate`). En Ciszubot se eliminó `useSearchParams` de `AuthErrorNotice`/`AuthRequiredModal` (leen `window.location` en `useEffect`), por lo que `/` quedó prerenderado con ISR `revalidate=3600`. Resultado vinext: CiszuNetwork 56 rutas rendered, CiszukoAntony 68, CiszuBot 47, MuzicMania 93; las páginas con `cookies()` para idioma (credits/faq/policy/terms/services en CiszuNetwork; credits/faq/policy en CiszuBot), dashboard/premium y edit/login siguen dinámicas. `/`, `/about`, `/appeal`, `/changelog` e `/information` responden 200 con `x-nextjs-cache=HIT` y `s-maxage=31536000` (CiszuBot `/` con `s-maxage=3600`).
- **Workers static assets:** `runWorkerFirst` de los 4 `cloudflare.config.ts` pasa de `["/*","!/_next/static/*","!/*/_next/static/*"]` a `["/_vinext/static-cache/*"]`. Los assets públicos (`_next/static`, `shared`, `flags`, `pwa`, docs, etc.) se sirven directos por Cloudflare Static Assets (gratis, sin invocar Worker ni consumir CPU); `/_vinext/static-cache/*` sigue pasando por Worker para proteger la caché interna (verificado: `index.json` directo devuelve 404).
- **Fachada `ciszu-facade` optimizada:** `_worker.js` añade guardia temprana de scanners/bots, caché compartida vía Cache API para configuración de routing (60 s) y para HTML público (GET sin query/API/RSC/cookies dinámicas; tope 300 s; clave incluye `FACADE_BUILD` inyectado en cada deploy por `.github/scripts/deploy-facade.mjs`), y failover existente. Se espejan 6.144 assets estáticos de las 4 webs (38,35 MiB; `_next/static`, `shared`, `flags`, `musicboard`, `brand-logos`, `music`, `tech`, `sw.js`, `ads.txt`, verificación Google) en el proyecto Pages con `_routes.json` (exclusiones) y `_headers` de caché: Pages los sirve directo sin invocar Functions (verificado `cache-control` propios y `x-ciszu-facade-cache: HIT` en páginas repetidas; `root` bajó de ~900 ms a ~45 ms en segunda petición).
- **Automatización y MuzicMania:** creados `.github/scripts/deploy-facade.mjs` y workflow `deploy-cloudflare-facade.yml` (construye las 4 webs con secrets `CLOUDFLARE_ENV_*` y despliega la fachada con assets espejados; validación de conflictos de contenido entre webs aborta si dos webs difieren en una ruta). MuzicMania `build:vinext` ahora ejecuta `scripts/prune-cloudflare-assets.mjs`: elimina `downloads/` (1,35 GB ignorados por Git) del bundle Cloudflare y lo añade a `.assetsignore`, evitando el límite de 25 MiB/archivo que bloqueó el primer intento de deploy.
- **Despliegue realizado:** 4 Workers redeployados manualmente con `cf deploy --prebuilt --force` sin reescribir secrets (se conservaron los bindings secret_text: 51/63/59/59 + HYPERDRIVE + ASSETS): ciszunetwork `34cc3373-70e1-4ed3-887d-c5939a74fb34`, ciszukoantony `cccdb36a-c1f6-46ab-a2e9-624e8f641792`, ciszubot `f56c33a2-367f-4d0f-a2ff-f73632a13505`, muzicmania `b0142f9e-7915-41be-864b-0f037d02488c`; fachada redeployada con deploy `a2c4e7f9-8bb6-4e91-bea2-fd590b99c8cb` y luego `d222f0fe` (cache + build `ac294eea3ff43239`). Verificación: `/api/site-hobby` 200 `enabled:false` en las 4, `/api/auth/oauth/google|github/start?origin=...` 307, `/api/auth/discord` 307, `/login` 200 y assets de fachada/propios 200.
- **Validación:** `pnpm typecheck` verde, `pnpm lint:all` 9/9 tareas ok, `pnpm test` 45 archivos / 448 tests verdes; smoke HTTP de rutas estáticas, assets directos, redirecciones de hosts no activos y cache. Medición post-cambio pendiente de ventana limpia (comparar contra baseline 18:12 UTC). _Última actualización: 2026-12-19._

## Historial — Sesión 19 dic 2026 (fix regresión CDN en builds prerenderizados)

- **Causa de logos/imágenes rotos:** al prerenderizar las homes/páginas estáticas, los builds tomaron de `.env.local` `NEXT_PUBLIC_CDN_URL=http://localhost:8788` y `NEXT_PUBLIC_SITE_URL` local (`ciszubot`) o `.vercel.app` (`ciszukoantony`); quedaron URLs `http://localhost:8788/...` incrustadas en HTML/RSC y chunks, y `ciszubot` redirigía `/api/auth/logout` a `http://localhost:3002/`.
- **Fix raíz:** `packages/cdn/src/cdn-client.ts` ignora en producción cualquier `NEXT_PUBLIC_CDN_URL` con host local (`localhost`/`127.0.0.1`/`::1`) y usa el CDN canónico (`assetUrl`, `resolveIcon`, `AssetResolver`, `CDN_CONFIG` comparten la base); los 4 `vite.config.ts` fuerzan en `command === 'build'` el CDN canónico y `NEXT_PUBLIC_SITE_URL` productivo si el valor es local o `*.vercel.app`; `/certificates` de Ciszukoantony usa `getCdnBase()`; Ciszubot usa origen público de la petición en logout/auth y fallback `https://bot.ciszu.run.place` en producción. Tests de regresión en `packages/cdn/tests/cdn-local.test.ts`.
- **Assets 400 extra corregidos:** en CiszukoAntony los 8 iconos de herramientas de la home (`PROFILE_TOOLS`) pedían `shared/icons/svg/outline/*.svg` inexistentes; ahora usan `style="brand"` (SVG inline del registry `brand`). En Ciszubot el logo de CiszukoAntony en AppsHub apuntaba a `.svg` inexistente (corregido a `.ai.svg`) y el isotipo de CiszuBot pedía un derivado `.webp` inexistente en CDN (añadida variante PNG explícita con `assetUrl`). Sin dependencias nuevas.
- **Rebuild, despliegue y verificación:** builds `build:vinext` ×4 (56/68/47/93 rutas); auditoría de `.cloudflare/output`: 0 URLs `localhost:8788/` en HTML/RSC/JS (solo queda el literal de orígenes dev en el módulo CSP). Workers finales: ciszunetwork `68ab4aac-7d01-4f5c-b80c-12e55a574cfb`, ciszukoantony `e5a6ead9-579c-4972-9d0b-dfd4ea39361f`, ciszubot `257eb123-4080-43f8-83f1-f9955bbcec37`, muzicmania `93e52aaa-baff-48bf-ab62-5d677107ce97`, conservando secrets (51/63/59/59 + HYPERDRIVE + ASSETS). Fachada redeployada con build `cff99803ad97544f` (6.156 archivos espejados, 39,82 MiB; deployment `https://ae58395e.ciszu-facade.pages.dev`). Validación viva 60/60 PASS: homes 200 `x-nextjs-cache=HIT`, cache fachada HIT, 64 imágenes CDN únicas de las homes 200, `/about`/`/information` 200 sin localhost, `/api/site-hobby` `enabled:false`, routing activo `facade` en `*.ciszu.run.place`, workers.dev 308, OAuth Google/GitHub/Discord 307 con callbacks correctos, logout redirige a `https://bot.ciszu.run.place/` y `resolve-username` (CiszuBot/MuzicMania) 404 controlado vía DB. `pnpm typecheck`, `pnpm test` (45 archivos / 450 tests) y lint de Ciszukoantony/CiszuBot verdes. Cambios locales sin commit/push.
- **Vercel (consulta de Ciszuko Antony):** los 4 `*.vercel.app` siguen respondiendo HTTP 402 `DEPLOYMENT_DISABLED` sin `Location`; mientras el team siga bloqueado **no es posible** añadir redirects allí (Vercel sirve los redirects desde un deployment y no controlamos el DNS de `vercel.app`). Cuando Vercel se desbloquee (o con Pro/soporte) sí se podría desplegar un redirect 308 mínimo en cada proyecto viejo hacia los hosts canónicos; mientras tanto no conviene dejar `*.vercel.app` en enlaces activos y los enlaces rotables son los de la fachada (`www.ciszu.run.place`, `antony.ciszu.run.place`, `bot.ciszu.run.place`, `muzicmania.ciszu.run.place`). Quedan solo referencias históricas/contextuales y el enlace externo de Trustpilot. **Cuidado:** si `<web>.vercel.app` se configura como redirect-only a `run.place`, no puede usarse a la vez como backend `vercel` de la fachada (bucle 308); separar host legacy de redirect y host backend (o detectar `x-ciszu-facade-proxy` en la app Vercel).

## Historial — Sesión 19 dic 2026 (URL canónica de fachada, failover CF 429 y research de dominios)

- **URL pública canónica confirmada:** usar los hosts de la fachada en todos los enlaces públicos (texto, anuncios, redes, dashboard/top.gg): `https://www.ciszu.run.place`, `https://antony.ciszu.run.place`, `https://bot.ciszu.run.place`, `https://muzicmania.ciszu.run.place`; assets por CDN Supabase canónico. `/api/site-routing` de las 4 webs confirmado: `mode=dynamic`, prioridad `domain,facade,cf,vercel`, `resolved.activeProvider=facade` y `activeUrl` = host canónico; `cf` enabled/healthy (backend actual) y `vercel` enabled/healthy=false (402). El host de fachada no cambia al cambiar el backend.
- **Failover de fachada endurecido:** `shouldFailover` en `projects/ciszu/facade/_worker.js` añade `429` (límite/cuota diaria de Workers); ya cubría red/`402/403/407/408/5xx`. Prueba local con el Worker mockeado: CF 429 → failover a Vercel 200; CF deshabilitado → Vercel directo; CF sano → CF sin failover; `node --check` OK. Operación: mantener `mode=dynamic` o `facade`; para pasar el backend a Vercel desde devcon deshabilitar `cf` (con `vercel` enabled/healthy; tras desbloquear Vercel ejecutar check o esperar `route-health-watch`) o dejar que el health check marque `cf` DOWN; **no** fijar `mode=vercel` manual si se quiere conservar `run.place` (la fachada haría 308 a `vercel.app`). Futuros PaaS (Netlify, etc.) requieren añadir el proveedor a las allowlists/DB/fachada/CLI, pero la URL pública sigue siendo la fachada.
- **Dominios gratuitos investigados (sin registrar):** detalle en `DOMAINS_SYSTEM.md` §1.2. FreeDomain/DNSExit ofrece 6 bases pero la cuenta está en **3/3** dominios gratis; `ciszubot.run.place` está disponible pero es un dominio aparte (requiere cupo/retirar respaldo o pagar) y el apex DNSExit no admite CNAME (`www`/URL Forwarding). `jo3.org`/`2bd.net`/`publicvm.com` disponibles pero bases poco descriptivas. `is-a.dev`/`is-a.bot` (CNAME limpio en etiqueta, sin `www`; `ciszubot.is-a.bot`, `ciszukoantony.is-a.dev`, etc. disponibles; `antony.is-a.dev` ocupado) son la mejor opción gratuita de un solo nivel, sujetos a PR manual y ToS no comercial. TLDs `.bot`/`.network`/`.website` son pagos. Recomendación: mantener `*.ciszu.run.place` hasta dominio propio o aprobación `is-a.*`. **Decisión de Ciszuko Antony (19 dic 2026):** quedarse con `*.ciszu.run.place` hasta el dominio propio, sin migrar a otras bases ni solicitar `is-a.*` por ahora.
- **Docs:** `SITE_ROUTING_SYSTEM.md` v1.6 (§6.6 URL canónica/cambio de backend/futuros PaaS), `DOMAINS_SYSTEM.md` v2.3.0 (§1.2 research), `projects/ciszu/facade/README.md` (failover 429), `STATUS_SYSTEM.md` v2.7.6 y `PROJECTS_SYSTEM.md` v2.5.2. Sin commit/push.

## Historial — Sesión 19 dic 2026 (SEO canónico, reCAPTCHA/Cloudflare auth y pulido UI)

- **SEO canónico `*.ciszu.run.place`:** corregidos `metadataBase`, `canonical` y `og:url` autorreferentes por ruta, `og:image`, JSON-LD, `sitemap.ts` y `robots.ts` de las 4 webs; añadidos layouts metadata para rutas sin canonical (contact, courses, reviews, stats, support, changelog, documentation, reset-password, donate, help, forum, leaderboard, login, premium) y `changelog/[id]` dinámico; helper `withPageOpenGraph` en `@ciszunetwork/utils/seo` completando `openGraph` (url/title/description/siteName/imágenes) en 75 metadatas estáticas y en `metadataForPath` de Antony/Muzic; eliminados los `public/robots.txt` estáticos que tapaban `app/robots.ts`; enlaces públicos, anuncios, i18n, datos de descargas, `scripts/seo-crawl.js`, `.lighthouserc.json` y workflow Lighthouse apuntan a los hosts canónicos; retiradas alias de redirección del sitemap de CiszuNetwork. Auditoría viva: 59+61+40+28=188 URLs de sitemap responden 200 con canonical y `og:url` coincidentes, robots con `Host`/`Sitemap` canónicos; `SEO_PLAN.md` §16 actualizado.
- **Fachada y `/musicboard`:** el prefijo espejado `musicboard/` de Pages tapaba la ruta `/musicboard` de CiszukoAntony (404); se acotó a `musicboard/covers/*` en `_routes.json`/`_headers` (local y `.github/scripts/deploy-facade.mjs`); `/musicboard` vuelve a 200 con canonical correcto.
- **reCAPTCHA:** sincronizados los 8 secretos clásicos v2/v3 de GCP al vault, `.env.local` y Workers de las 4 webs (corregido `RECAPTCHA_SECRET_KEY_V2_CISZU` y claves genéricas V3 de Ciszunetwork); CiszukoAntony reconstruido con las claves nuevas (`CiszukoAntony Casilla v2` / `Invisible V3`); `verifyRecaptchaPair` tolera fallo de v3 si v2 fue válido; login de MuzicMania y CiszuBot reinician el widget al fallar. Prueba viva con token dummy en las 4 webs: `403 reason=invalid` (secreto reconocido, sin `bad-secret`).
- **Login/claves en Cloudflare (causa raíz):** Workers rechaza PBKDF2 >100 000 iteraciones (`NotSupportedError`); además faltaban grants de `service_role` en `internal.service_credentials` y `internal.staff_settings`. Migraciones aplicadas: `20261219000001_oauth_identifiers_kind.sql` (kind google/github), `20261219000002_internal_auth_grants.sql`, `20261219000003_verify_pbkdf2_rpc.sql` (RPC `internal.verify_pbkdf2_sha512`), `20261219000004_fix_profile_delete_trigger.sql` (recursión al borrar perfiles de MuzicMania). Nuevos hashes PBKDF2 a 100k; hashes legacy de 210k se verifican vía RPC y se actualizan a 100k tras login correcto; tickets MFA y tokens del launcher pasan a HMAC-SHA256; OTP SMS usa 100k + fallback. Verificado en vivo: `service/login` 200 con credencial 100k y legacy 210k (upgrade a 100k), `staff/elevate` 200 con clave 100k y legacy 210k.
- **OAuth cuenta global:** `findRegisteredProfile` consulta columnas reales por schema (`phone` solo existe en MuzicMania), busca en la web de origen y en el resto del ecosistema (cuenta global CISZU ID) y asegura el perfil mínimo en la web de destino si falta; `account_identifiers` acepta `kind=google|github`; inserciones REST de identificador y vínculo verificadas.
- **UI/auth:** nuevo componente compartido `CiszuCheckbox` (checkbox/radio con degradado por website) aplicado a `RememberSessionCheckbox` (login y stage captcha), términos/marketing de registro en las 4 webs, `AccountSettingsPanel`, `SanctionAppeal` y `TelemetryPreference`; en CiszuNetwork el dropdown AUTH usa botones reales de HeroUI para Iniciar sesión/Crear cuenta y Preferencias locales con tipografía y tamaño coherentes.
- **Devcon step-up:** `scripts/staff-elevate.js expire <uuid> --actor=...` y opción «Expirar una clave exacta» en `Show-ElevateSection` (lista claves con `id=`, valida UUID, actualiza `expires_at=now()`, audita en `moderation_actions` y notifica por ntfy); prueba local y limpieza de fila temporal OK.
- **CI/Deploy/verificación:** `with-cloudflare-env.mjs` admite `CLOUDFLARE_ENV_OVERRIDES_JSON` y los 5 workflows de Cloudflare leen los nuevos secretos GitHub `CLOUDFLARE_ENV_OVERRIDES_<SITIO>` (12 claves reCAPTCHA por web) para que CI no reutilice claves viejas al reconstruir; `scripts/seo-crawl.js` no falla si falta el `process-sf-csv.ts` ignorado (`projects/*/website/seo/`). Builds `build:vinext` ×4, Workers `ciszunetwork` `30ddf469-00d5-4fc7-a84a-2c1279df4cc4`, `ciszukoantony` `001dc81e-c20f-4128-8491-c1c030d39aae`, `ciszubot` `faf09a58-1f20-437d-b229-a521e2dc82af`, `muzicmania` `77c95c55-c0dc-4f4f-9161-8d79411edd72`; fachada build `1fa235aabe646911` deployment `https://b3022644.ciszu-facade.pages.dev`; `pnpm typecheck`, `pnpm lint:all` y `pnpm test` (46 archivos/457 tests) verdes; verificación Playwright viva de AuthMenu y checkboxes en las 4 webs; `robots.txt` y 188/188 sitemaps con canonical+`og:url` OK; seguridad: override `fflate@0.7.5` (Dependabot #162) y `stripTrailingSlashes` en `isAllowedSiteOrigin` (CodeQL #97). Sin commit/push.
- **Ajustes web (19 dic, tras pruebas):** `ProfileAvatar` en `@ciszu/ui` con fallback al icono de invitado cuando falla una foto (auth menus, navbars, reviews, perfiles, soporte, stats/leaderboard/play/social); Ciszubot: endpoint `POST /api/auth/discord/sync-avatar` + `AuthProvider` sincronizan la foto de Discord en `ciszubot.profiles.avatar_url` en dual login (persiste al cerrar Discord y se actualiza al volver), header muestra identidad Discord combinada (display name + @username) con etiqueta dual y nunca email; MuzicMania: `SocialHub` se renderiza en portal `body` con `z-[1600]` para quedar sobre anuncios/banners; CC: migración `20261219000005_cc_redemption_current_code.sql` guarda/actualiza `user_creator_codes` al canjear cualquier código CC (1 por cuenta) y backfillea el último CC canjeado (cuenta owner verificada); `CloudflareGuard` limpia inmediatamente el iframe de error de Turnstile y acorta reintentos automáticos (1.5s/3s) antes de mostrar REINTENTAR.

## Historial — Sesión 20 dic 2026 (OAuth/registro, launcher, play y multijugador)

- **OAuth y registro:** `ensureOAuthAccount` en `projects/ciszu/website/src/app/api/auth/oauth/_lib.ts` crea cuenta global (auth user confirmado, username único, perfiles por trigger + `ensureSiteProfile`, `ensureAccountLinks`) cuando el correo verificado de Google/GitHub no existe, y reutiliza la cuenta global si ya existe; callbacks Google/GitHub usan la función y GitHub prioriza correo verificado (sin `allow_signup=false`). Registro con OAuth habilitado en las 4 webs (`register` inicia `oauthStartUrl` sin bloqueo beta); `oauthMessages` añade `account_failed`. En el launcher, `oauth_callback_html` ya no navega a `about:blank`: intenta cerrar la pestaña y muestra cierre manual seguro si el navegador lo bloquea. `OAUTH_SYSTEM.md` actualizado a v1.4.0.
- **Verificación de correo:** los 4 `register` usan `emailRedirectTo: ${origin}/login?verified=1` y muestran banner “Cuenta creada · revisa tu correo” en estado pendiente; los 4 `login` manejan `verified=1`, `registered=1`, `error_code`/`otp_expired`, limpian URL/hash y muestran además un aviso persistente `role=status` (no solo toast) con el mensaje de correo verificado o enlace caducado.
- **CiszuNetwork UI:** nuevo `AppButton` nativo Tailwind en `projects/ciszu/website/src/components/ui/AppButton.tsx`; reemplaza HeroUI en `AuthMenu`, `PreferencesPanel`, `AuthWarningModal`, `CookiesBanner`, `login` y `register`. Verificado en vivo: botones “Log in”/“Create account”/“Local preferences” y submit del login con fondo/borde reales.
- **Launcher 2.6.40:** `GAME_SHORTCUT_SCRIPT` y `/play` usan `__muzicLauncherAction` + fragmento de URL (`launcher_kind`/`launcher_action`/`launcher_arg`) leído por `spawn_game_bridge_watcher` en Rust, eliminando las navegaciones HTTP que producían Forbidden/404 al salir o pulsar ESC; `#game-paused` + CSS/JS muestran “Web en pausa” con botón “Volver al juego” al usar la barra de ventana; `Ads`, `AdsWithUser`, `AfterGameAd`, `AdStatusNotice` y `AdBlockerGuard` desactivan catálogo/polling/flotantes/pills/“Próximo anuncio” al detectar launcher. Compilado Windows NSIS x64 (10/11), manifiesto `release-manifest.json` firmado y verificado contra `release-policy.pub`; `build.config.json`, `Cargo.toml`, `tauri.conf.json`, `Cargo.lock` y `build-info.js` en 2.6.40; changelog `launcher-v2.6.40-beta` añadido; publicados GitHub release `launcher-v2.6.40-beta` y mirror CDN (ambos `.exe` HTTP 200, tamaño 12152984, SHA256 `A3E9D233DE27397266CBB1FED6AB203D7966FEB4E0988EAE42D2F9FF17A98F01`); `downloads-registry.json`/`downloads-latest.json` y manifiestos públicos sincronizados. Linux/macOS siguen pendientes de build en Linux/CI.
- **Play y multijugador:** `play/page.tsx` agrega botón “SALIR DE PANTALLA COMPLETA” en resultados con salida segura, amplía el menú “Menú” de selección de track (Misiones, Twangies, Rhythmor, Eventos, Historia, Perfil además de inventario/ayuda/etc.) y hace `leave` al abortar/cerrar. Migración `20261220000001_multiplayer_room_cleanup.sql` aplicada (trigger `updated_at` + `cleanup_stale_multiplayer_rooms()`); nuevo `api/multiplayer/_lib.ts`; GET/POST `rooms` y GET/PATCH `[id]` con limpieza atómica, heartbeat, `leave` idempotente y auto-rejoin `ready`; `MultiplayerLobby` con polling 10 s, detección de sala cerrada y `leave` keepalive en `pagehide`/unmount/logout. Prueba E2E autenticada: crear/listar/detalle, `leave` dos veces devuelve 200 `left/closed`, limpieza de sala con `updated_at` antiguo eliminada en BD y usuario temporal borrado.
- **Validación y despliegue:** `pnpm typecheck` OK; `pnpm lint:all` OK; `pnpm test` 46 archivos/457 tests OK; `node --check launcher.js` OK; `cargo check` OK; builds `build:vinext` ×4 OK. Playwright viva: botones de auth/submit de CiszuNetwork, aviso de enlace caducado con URL limpia, registro OAuth de Google arrancando el proxy, `/play?launcher=1` sin pill de anuncios y menú del play con las 7 opciones nuevas (Misiones/Twangies/Rhythmor/Eventos/Historia/Perfil/Inventario). Workers desplegados: `ciszunetwork` `9a5f5e92-5154-4c9d-bd67-8168abfb6ccb`, `ciszukoantony` `611cc825-b7fc-4f4f-8b30-6798af0fb26f`, `ciszubot` `26396bb4-d02b-478a-9420-56970af3edad`, `muzicmania` `bf062eb9-49f9-4407-9bcb-7f4860b40bd9` (luego redeployado a `55bcdce7-409d-43c5-bfcb-fa304eed087e` para el manifiesto/registro/changelog 2.6.40); fachada build `0bedfd75657b6306` deployment `https://02cd064a.ciszu-facade.pages.dev`. Producción verificada tras el release: `/releases-manifest.json` con `channels.beta.latest=2.6.40`, firma idéntica, `/api/download/registry` con 2.6.40 primero, `/api/changelogs` con `launcher-v2.6.40-beta` primero, assets GitHub y CDN 200, hash CDN coincide. Cambios locales sin commit/push; launcher 2.6.40 empaquetado y publicado.



## Historial — Sesión 20 dic 2026 (OpenCode compartido, limpieza Fedora, DaVinci)

- **OpenCode compartido:** Windows actualizado a `@opencode/cli` 2.6.6 (reemplazo offline del paquete npm en `%APPDATA%\npm`; backup `@opencode-cli-2.4.1-backup`; `service.json`/contraseña/remote route del teléfono intactos). DB de Windows migrada a 2.6.6 (backup `.opencode/data/backups/2026-12-20-pre-fusion/`); el intento inicial de fusion solo dejo importada la sesion local `Saludo` y se revirtio en la limpieza del 20 dic. `shared/shell/env.sh` exporta `OPENCODE_DB` a la DB de Windows en NTFS; `ciszu-ai.sh` y espejo Windows `C:\Users\fplay\ciszu-ai` autoactualizan OpenCode antes de arrancar, reinician si cambia la version, usan siempre `0.0.0.0:7777` y la DB compartida; `shared/shell/README.md`, `LINUX_SYSTEM.md` y `REMOTE_CONTROL_SYSTEM.md` actualizados. Servidor Linux activo 2.6.6 (PID 29108) sobre la DB compartida.
- **Cierre de sesiones locales (20 dic):** la DB local de Linux (`~/.local/share/opencode/opencode.db`, 3 sesiones: `CISZU AI`, `LOCAL`, `Saludo`) se respaldo en `.opencode/data/backups/2026-12-20-local-linux-sessions/` (SHA256 `19effbce…`) y se elimino; en la DB compartida se borro la sesion local importada `Saludo` (639 mensajes) y quedo solo la sesion activa `ses_0304f3cd7ffe4sxVNBlqqul13D` (1 root + 222 subagentes, 223 filas `session_v2`, 58 517 mensajes, `quick_check ok`). `ciszu-ai.sh` y `tools/ciszu-ai/ensure-server.ps1` (mas espejo Windows `C:\Users\fplay\ciszu-ai\ensure-server.ps1`) reubican automaticamente la sesion entre `E:/Ciszu Network` y `/mnt/CiscoData2/Ciszu Network` al arrancar (`POST /api/session/<id>/move`, mueve subagentes); `ensure-server.ps1` ademas crea el junction `E:\mnt\CiscoData2\Ciszu Network -> E:\Ciszu Network` (y `C:\mnt\...` con permisos) como respaldo de la ruta POSIX. Validado con `bash -n`, parser PowerShell 7, API viva (`/api/session?parentID=null` = 1 root) y `opencode debug paths` (Linux db = `.opencode/data/opencode.db`); sin commit/push.
- **Limpieza Fedora:** liberados ~3,4 GB en `/` (de 1,4 GB a 4,5 GB libres): caches `~/.cache` (excepto `opencode`), npm, VS Code VSIX/cache, caches de apps Flatpak (Sober/Spotify; Opera omitido por estar abierto), prefijo Wine residual, caches dnf/PackageKit/libdnf5/fwupd/swcatalog y temporales. Se conservaron apps/extensiones/datos de usuario.
- **DaVinci Resolve:** investigado sin instalar en Linux. Hardware: Ryzen 3 3200G 4C/4T, 30 GB RAM, Vega 8 iGPU (OpenCL 3.1 Rusticl; sin NVIDIA/CUDA). Resolve Windows 21.0.2 en C:; proyectos (4) en `AppData\Roaming\Blackmagic Design\DaVinci Resolve\Support\Resolve Project Library`, 37 medios referenciados todos en E:, caches/proxies/plugins en `E:\Francisco Garcia A. M\Archivos\DaVinci` (38 GB, 36 GB cache regenerable). Linux solo soporta oficialmente Rocky Linux 8.6 (CUDA) y en Linux H.264/H.265 son Studio-only (fuentes OBS H.264/AAC); no vale la pena en esta PC. Migracion viable si se diera: export `.drp` (con stills/LUTs) o `.dra` proxy-only, importar en Linux 21.x, Path Mapping `E:\` → `/mnt/CiscoData2/`, fuentes a `/usr/share/fonts` + `fc-cache`, reinstalar `.drfx`/`.drb` y copiar LUTs/presets.
