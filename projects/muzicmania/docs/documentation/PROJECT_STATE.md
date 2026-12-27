# Estado del Proyecto MuzicMania 2.1.1 (Next.js Edition)

**Última actualización:** 2026-12-26
**Autor y Propietario:** Ciszuko Antony (Francisco Garcia)
**Stack:** Next.js 15 + TypeScript + Tailwind CSS v4 + Supabase + Tauri

## Sistema de temporadas mensuales, pase, eventos y moneda estacional (26 Dic 2026)

- **12 temporadas mensuales UTC:** `src/lib/seasons.ts` centraliza las 12 temporadas (Año Nuevo, San Valentín, Primavera, Pascua, Flores, Verano, Playa, Festival, Regreso a Clases, Halloween, Otoño, Navidad) con moneda propia (campanadas, corazones, pétalos, huevitos, flores, conchas, estrellas de mar, pulseras, lápices, calabazas, hojas, chocolates), paleta, decoración, promo code `<PREFIJO><año>`, 6 artículos exclusivos, 6 misiones y canción/chart/portada nuevas de evento. Cada temporada empieza el día 1 00:00 UTC y termina el último día 23:59:59 UTC; el pase, la moneda, las misiones, la tienda estacional y el evento activo rotan automáticamente.
- **Pase Gratis/Premium (0–100):** XP de temporada (50 XP/nivel) en `season_progress` por `season_key`; Gratis con recompensa cada 2 niveles (50) y Premium en todos (100); el nivel se gana solo jugando y Premium se valida con la entidad Premium vigente (Beta Trial incluido). Histórico en `profiles.historical_xp/historical_level`; el perfil muestra nivel/XP actual, récord histórico y monedas actuales/históricas. Recompensas calculadas en servidor (`buildPassRewards` + `season_claim_pass`).
- **Eventos singleplayer:** 12 eventos con música/chart/arte propios en `content/music/albums/seasonal_events/` y charts en `src/data/levels/charts/events/`; `/events` muestra el actual primero, próximos bloqueados y pasados; `/play?event=<eventKey>` inicia el nivel; al completarlo durante su temporada se otorgan XP/Beatz/monedas + 2 artículos aleatorios no poseídos y queda desbloqueado para siempre en la Librería (`SeasonLibraryPanel`), donde los no completados aparecen bloqueados con tag de evento.
- **Moneda estacional y tienda:** `season_wallets`/`season_ledger` (idempotente) por temporada; ganada en misiones, pase, evento, promos, conversión y paquetes. 72 artículos estacionales (`shop_items` metadata `seasonal/season_month/acquisition/pass_level/price_coins`), visibles solo en su mes; compra con Beatz (`/api/shop/purchase`) o moneda (`/api/season/shop/purchase`). `StorePanel` añade pestañas `Temporada` y `Convertir` (1 moneda = 5 Beatz al comprar, 2 Beatz al vender; idempotente) y paquetes `season_coins` comprables con NOWPayments (`product_type='season_package'`, fulfillment en moneda de temporada).
- **Misiones:** `tasks` admite `season_month`/`reward_coins` y cadencia `monthly`; 72 misiones sembradas (diaria/semanales/mensuales por temporada, incluida completar el evento). `claim_task` devuelve y acredita monedas además de Beatz/XP; `MissionsPanel` muestra cadencia, etiqueta de temporada, NEW y monedas.
- **Promocodes automáticos:** `<PREFIJO><año>` válido solo en su temporada, canje único por usuario/temporada (`redeem_season_promo`), interceptado en `/api/season/promo` y `/api/economy/promo`; flag `muzicmania.feature_flags.season_auto_promocodes` activable/desactivable desde devcon (`scripts/features.mjs` + `dev_console.ps1`). Difundido en notificaciones web/launcher, carrusel de noticias, `/events`, `/changelog` y panel de home.
- **Noticias y decoraciones:** carrusel `SeasonNewsModal` automático al entrar al hub si hay novedades pendientes y botón `Noticias` junto a Changelog; `SeasonDecorations` (capa global animada y accesorios en logos de Navbar/Footer/Home/hub) con toggles en hub, opciones del juego, `/settings/profile` y launcher (`DesktopSettings.seasonal_decorations` + partículas y accesorios en logos del splash/titlebar/hub/offline); disclaimer estacional en `DisclaimerStack` con botones a evento y pase; sección de branding de evento en `/information`.
- **Logros y leaderboard:** badges progresivos `season_events`, `season_coins`, `season_pass_free`, `season_pass_premium`, `season_levels` con `refresh_season_badges`; leaderboard con filtro/orden XP y nivel actual vs histórico.
- **Migración y APIs:** `20261226000005_muzicmania_season_system.sql` aplicada (tablas `season_*` con RLS+policy propia, RPCs, semillas, grants de secuencia y EXECUTE solo a service_role); APIs `/api/season/{context,profile/[userId],pass/claim,event/complete,promo,convert,shop/purchase}` y cambios en shop, payments/invoice, economy, notifications/launcher, profile/settings, scores/submit y leaderboard. Corrección colateral: canal Realtime único en `NotificationBell` para evitar colisión entre Navbar y `SettingsHeader`.
- **Validación:** `pnpm typecheck` (ui + 4 webs), ESLint, `build:vinext` de MuzicMania, E2E de API con usuario temporal y Playwright (público y con sesión) OK; usuario/datos de prueba eliminados; prueba de carga/compra/evento/misiones/badges/notificaciones/paquetes/leaderboard. `next build` legacy sigue fallando por `node:buffer` preexistente. Documento técnico: `SEASON_SYSTEM.md`.

## Cosméticos ampliados, booster x2 EXP y editor profesional Rhythmor (26 Dic 2026)

- **Catálogo Twangies (70 objetos activos):** 13 skins de flechas (nuevas `sakura`, `frost`, `solar`, `toxic`, `galaxy`, `gold`, `cyber`, `crimson`, `aqua`, `spectrum`; render procedural propio en `arrowSkins.ts`), 10 de partículas (`aurora`, `ember`, `frost`, `galaxy`, `sakura`, `confetti`, `toxic`, `gold`, `void`, `prism`; fábrica de sprites y `FREE_PARTICLE_SKINS` en `particleSkins.ts`), **20 marcos de perfil premium** (`PROFILE_FRAMES` en `packages/ui`, categoría `profile_frame`), **20 títulos** (`PROFILE_TITLES` + `ProfileTitle` en `packages/ui`), 5 potenciadores (2 de racha + 3 x2 EXP) y 2 personajes existentes. Tarjetas con `CosmeticVisual` compartido y filtros por categoría en tienda e inventario; la skin de partículas equipada ahora se carga en `/play`.
- **Marcos y títulos equipables:** migración `20261226000004_muzicmania_cosmetics_xp_booster.sql` aplicada en Supabase (`profiles.equipped_title`, `profiles.xp_booster_until`, categoría `profile_frame`, semillas idempotentes). `equip_item` sincroniza `profiles.profile_frame` / `equipped_title` y rechaza `booster`/`bundle` (`not_equippable`); `/api/shop/equip` devuelve el cosmético equipado; `/api/profile/settings` valida propiedad real contra `user_inventory` (`frame_not_owned`/`title_not_owned`) y sincroniza `equipped_slot`. El modal de personalización y `/settings/profile` muestran marcos bloqueados/desbloqueados y selector de títulos; el perfil público y `PublicProfileView` renderizan el título equipado.
- **Potenciador x2 EXP temporal:** `xp_booster_30m` (180 Beatz), `xp_booster_2h` (420) y `xp_booster_8h` (1200), acumulables. `activate_xp_booster` descuenta inventario y suma duración a `xp_booster_until` (desde `max(now, until)`); API `/api/economy/booster` (GET estado / POST activar) con rate limit y bloqueo de bots; el inventario muestra banner de activo hasta fecha y botón “Activar x2 EXP”. `submit_game_score_as` aplica x2 a la XP cuando el booster está activo (y usa `GREATEST(xp, exp)` como base para no perder progreso); `/api/scores/submit` devuelve `xp_gained`, `xp_booster_active`, `xp_booster_multiplier` y `xp_booster_until`.
- **Editor profesional Rhythmor/LevelStudio:** `types/level.ts` ampliado con `ChartData.events/elements/meta`, `EditorElement` (formas, texto, título, imagen URL, x/y/ancho/alto/rotación/escala/opacidad/color/borde/z-index/visible/bloqueado/inicio/fin) y `EditorKeyframe` (x, y, escala, rotación, opacidad, color, easing); cada `ChartNote` admite `hitEvents`, `missEvents` y `skin`. `lib/editor/editorModel.ts` concentra modelo, validación, presets de complejidad (`easy`/`normal`/`hard`/`expert` con snap y generador de esqueleto), interpolación de keyframes/easing/color, exportación/importación `.melodevyl.json` y armado de payload.
- **UI tipo Blender/Godot (`components/play/editor/`):** barra de archivo/proyecto (Nuevo, Abrir archivo exacto `.json/.melodevyl`, selector de proyectos del usuario, Guardar nube, Guardar como… con copia en nube / descarga a PC `.melodevyl.json` / export chart, Deshacer/Rehacer, Probar en juego, Publicar, aviso de cambios sin guardar); centro con **Preview inicial** y cambio a **Editor**; barra de herramientas (Seleccionar/Mover, pinceles TAP/HOLD/MINE, rectángulo, círculo, triángulo, rombo, estrella, anillo, flecha, texto, título, imagen); lienzo canvas 1280×720 con escena, pista de 4 carriles, selección y arrastre de elementos en tiempo real, ghosts de herramienta, playtest con audio (fallback CDN→local), flechas que caen y teclado ←↓↑→ que dispara eventos hit/miss; timeline con pestañas **Flechas** (pintar/arrastrar/eliminar notas; holds y minas), **Eventos** (agrupados: pulse, bounce, flash, shader, background_change, character_change, camera_shake/zoom, speed/bpm/volume, particle_effect, note_skin_change) y **Keyframes** (dope sheet por propiedad, añadir/mover/eliminar); panel derecho con **Inspector** contextual (proyecto, capa, evento, flecha con editor de triggers de acierto/fallo y keyframes), **Capas** (visibilidad, bloqueo, subir/bajar z-index) y **Proyecto** (resumen, complejidad, filtro de contenido, atajos). El tema claro/oscuro del usuario (`useAppStore.darkMode`) se aplica a todo el editor vía `editorTheme`.
- **Persistencia, validación y filtros:** `lib/levels/chartSchema.ts` valida y normaliza el chart rico en `POST/PATCH /api/levels` (límites de notas/eventos/elementos/keyframes, imágenes solo https/rutas locales con bloqueo de dominios prohibidos) y `lib/contentPolicy.ts` escanea en vivo y en servidor títulos, descripciones, tags, nombres/textos de elementos y etiquetas/datos de eventos (NSFW, gore, violencia, drogas, Automod y enlaces prohibidos), bloqueando guardado/publicación con 422 `content_blocked` y avisos por campo. `play/page.tsx` usa los `events` del chart custom/oficial y los `hitEvents`/`missEvents` de cada nota; `useEventsEngine`/`useGameEngine` (Canvas2D) aplican los eventos nuevos y los disparadores por flecha. `StorePanel` importa la moneda desde `@ciszunetwork/utils/currency` para evitar `node:buffer` en cliente.
- **Validación:** `pnpm typecheck` (ui + 4 webs) OK; `eslint` sin errores/avisos en los archivos tocados; `build:vinext` de MuzicMania OK; prueba SQL transaccional (compra/equipado de marco y título, activación de booster, XP x2: 10→20) con rollback OK; E2E de API con usuario temporal (catálogo 13/10/20/20/5, compras/equipado/inventario, validación de propiedad en perfil, booster, partida x2, filtro de contenido en título/elemento y PATCH, persistencia rica, publicación/eliminación) y E2E Playwright de editor (preview, pintar nota, crear rectángulo/título, keyframe, evento, filtro gore en vivo, Play con avance de tiempo, guardado) + tienda/inventario/perfil/modal OK; usuario y datos de prueba eliminados; `next build` legacy sigue fallando por `node:buffer` en `reset-password` (preexistente). Sin commit/push; `TODO.md` intacto.

## Álbum Prism Overture, temas de stage y charts por complejidad (26 Dic 2026)

- **Segundo Albumony — Prism Overture:** 12 pistas originales sintetizadas/masterizadas localmente (`tools/music-ai/generate-prism-overture.js`), oficializadas en `content/music/albums/prism_overture/` con el mismo contrato que Genesis Neon: por pista `cover.png/webp` (1024×1024), `banner.png/webp` (1200×400), `disc.svg`, `about_readme.md/txt`, `license.md/txt`, `<slug>.json`, audio `mp3` 192k con portada, `ogg` Vorbis q5 y `opus` 96k; más `cover.png/webp`, `about_readme`, `playlist`, `license` de álbum. Pistas: `prism_overture` (hub), `solar_cadence` (solo), `echo_chamber` (local), `rival_frequency` (multijugador), `forge_of_beats` (Rhythmor), `bazaar_pulse` (Twangies), `starfall_stage` (eventos), `story_lantern` (historia), `glass_pause` (pausa), `tuning_lantern` (opciones), `victory_horizon` (resultados), `silent_combo` (game over). Todo subido al CDN.
- **Temas de stage:** `src/lib/stageThemes.ts` + `StageBackdrop`/`GradientLogo`/`StageBrand` dan a cada modo un gradiente de logotipo propio (colores y dirección distintos), fondo distinto (dirección, paleta, patrón, orbes y marcas de agua) y música propia del álbum. El hub cambia tema/logo al hover de cada modo; solo/local/multijugador/crear/tienda/eventos/historia y resultados/gameover usan su backdrop; pausa usa `glass_pause`, opciones/ajustes `tuning_lantern` y resultados/game over sus pistas.
- **Reproductor global:** `useAppStore` cambia de pista sobre el mismo AudioContext/analyser (`playGlobalMusic(trackId)`) con fallback `.ogg → .opus → .mp3 → local`; `musicAssets` resuelve rutas por álbum y los motores de juego usan `levelConfig.files.audio` como fuente preferente (soporta niveles custom).
- **Rechart justo con holds:** `src/data/levels/charts/<slug>/{easy,normal,hard}.json` para las 16 pistas (4 de Genesis Neon + 12 de Prism Overture), generados por `tools/music-ai/rechart-official.js` desde onsets reales (FFT spectral flux) del audio. Duraciones reales corregidas en `TRACKS_DATA` y `levels/*` (OLED 3:33, Neon Dreams 4:30, Digital Soul 2:35, Cyber Beat 2:19). Sin notas fuera de tiempo, acordes limitados a 2 y flechas mantenidas (`hold`) en todas las complejidades; `handleStartGame` conserva `endTime` para que los motores dibujen holds.
- **Complejidad independiente:** `Track` mantiene su dificultad nativa (Easy/Normal/Hard/Expert) y cada chart tiene complejidad Fácil/Normal/Difícil (cantidad de flechas) en JSON separado. En la tarjeta de presentación del track seleccionado hay un switch de complejidad con conteo de flechas/holds (`getChartSummary`); `getLevel(trackId, complexity)` carga el JSON elegido. La dificultad de la canción no limita la complejidad del chart.
- **Validación:** `tsc --noEmit`, `eslint` y `build:vinext` OK; 48 JSON de charts; CDN 200 para audio/imágenes. Sin commit/push; `TODO.md` intacto.

## Perfiles oficiales, cuentas bot y variantes de marca (26 Dic 2026)

- **Perfiles desarrollados:** las cuentas oficiales del ecosistema (`ciszunetwork`, `ciszubot`, `muzicmania`, `ciszukoantony`, `anticheat`/`muzicmania_anticheat`, `automod`) tienen fila completa en los 4 schemas. `@ciszukoantony` conserva perfil completo (avatar, banner `content/banners/images/banner.png` en CDN, bio de promoción, país `VE`, idiomas `es/en`, `label_skin=rainbow`, `profile_frame=prism`, redes oficiales y `email_verified`). Las cuentas bot tienen perfil básico: avatar, nombre/usuario, bio de autopromoción y tags; sin banner, país, idiomas, redes, marco/label, stats ni logros.
- **Tags y roles:** `public.user_roles` asigna `owner` a `@ciszukoantony` y `bot` a las 5 cuentas bot en las 4 webs; `public.account_tags` añade `official` a las cuentas oficiales y `anticheat`/`automod` a sus bots (se mantiene `cc` del owner). `/api/profile/tags` de las 4 webs reconoce `cc`, `official`, `anticheat` y `automod`; los perfiles muestran los tags reales por web. Metadata de auth: `account_type=bot` y `bot_category` (`official`/`anticheat`/`automod`).
- **Restricciones de bots:** helper `public.is_bot_account(uuid)` (`role='bot'` en cualquier web; las cuentas de testing no son bots). Guardas en BD (`20261226000003_muzicmania_bot_account_guards.sql`): triggers en `follows`, `friend_requests`, `reports`, `social_reports`, `chat_messages` (DM), `chat_group_members`, `user_badges` y `profile_favorite_badges`; limpieza de follows, solicitudes, DMs, notificaciones, logros y stats de bots. APIs `/api/follow`, `/api/friends`, `/api/reports`, `/api/social/action`, `/api/chat`, `/api/badges/[userId]` (+grant), `/api/profile/{settings,avatar,banner,streak}`, `/api/groups`, `/api/economy/gift`, `/api/inventory/[userId]` y `/api/relations/block` rechazan interacciones/configuración de bots (`bot_account_restricted`). El perfil de MuzicMania y `PublicProfileView` ocultan acciones, stats, logros, inventario, presencia y edición para bots.
- **Variantes de marca MuzicMania:** set nuevo derivado de los SVG originales (originales intactos): isotipo y logotipo `degradado_invertido_color` (azul↔morado), `monochrome` zblack/zwhite × cblack/cwhite y `color` (zwhite_cpurple, zblack_cblue, zwhite_cblue, zblack_cpurple, zpurple_cwhite, zblue_cblack), con `.ai`/`.svg`/`.png`/`.webp`; muestras `samples/background/isotype|logotype/..._background.{svg,png,webp}` (1024×1024). Avatares: `@muzicmania` usa el sample degradado, `@muzicmania_anticheat` el invertido, `@automod` el sample zwhite_cpurple.
- **Variantes Ciszubot:** logotipo con `color_invertido`, `degradado_invertido_color`, mono/color combos y samples con fondo (`.ai/.svg/.png/.webp`), más 2 variantes IA del personaje (`ciszubot_logo_isotipo_anticheat_color`, `..._automod_color`, PNG/WebP 1024 + JSON de prompt) y sus versiones círculo 512×512 en `samples/circle/`; originales intactos. `@ciszubot` mantiene el isotipo círculo original; anticheat/automod usan sus círculos IA. Todo subido al CDN.
- **Migración y validación:** `services/supabase/migrations/20261226000003_muzicmania_bot_account_guards.sql` aplicada; `tsc --noEmit`, `eslint`, `build:vinext` (4 webs) y pruebas SQL de triggers OK.

## Automod, chat temporal y auditoría de chats (26 Dic 2026)

- **Chat temporal de sala y en partida:** el chat multijugador de las salas (lobby y overlay `MultiplayerGameChat` durante la partida) usa UI de grupo/mensajería (cabecera con integrantes y cupo del modo 2/4/6, avatares, burbujas agrupadas, separadores de día/hora, mensajes de sistema centrados y aviso de chat temporal). Al cerrarse la sala los mensajes desaparecen para los jugadores y quedan archivados para moderación.
- **Archivo atemporal:** `muzicmania.chat_message_archive` + trigger `chat_messages_archive_row` (AFTER INSERT/UPDATE/DELETE sobre `chat_messages`) archiva todos los scopes (`global`, `room`, `group`, `dm`, `blog`) con snapshot de emisor, contenido, metadata, `deleted_at`/`deleted_reason`; sobrevive a cierres de sala, borrado de grupos, mensajes y usuarios. `chat_messages` añade `message_type` (`user`/`system`), `metadata` y `sender_id` nullable para mensajes de sistema; backfill inicial realizado.
- **Bot Automod:** cuenta bot oficial `automod@ciszunetwork.com` (@automod, rol `bot` en `user_roles`), tablas `automod_detections` y `chat_restrictions`, listas multilingües (es/en/pt/fr/it/de) con normalización anti-evasión (tildes, leetspeak, repeticiones), censura con caracteres aleatorios (`!$#%&*?@`) y bloqueo de enlaces prohibidos (phishing/malware/pornografía/apuestas/doxxing). Insultos leves permitidos (`tonto`, `burro`, `bobo`...) no se sancionan.
- **Escalada:** primera detección = censura + aviso; reincidencias = silencio temporal en el chat afectado → expulsión de sala → baneo temporal → baneo permanente → eliminación de cuenta en casos extremos; considera detecciones previas 24 h, sanciones activas 30 días y strikes activos. Aplica `secure` en notificaciones, mensajes de sistema centrados, `public.sanctions`/`anticheat.sanctions` y `moderation_actions`; sanciones apelables desde `/appeal`.
- **Denuncias:** 3 denunciantes distintos en 24 h por grupo de motivos (o 5 en total) activa sanción temporal de Automod (baneo 24–48 h para abuso/sexual/estafa; mute global para spam/otros), con deduplicación de 12 h.
- **Filtros de contenido:** Automod verifica nombres visibles, bio, enlaces sociales, registro de nombres, avatares/banners (firma mágica, límites de dimensiones, re-codificación sin metadatos con `sharp`), nombres de grupos y niveles (título/descripción al crear, editar y publicar). Rechaza con `automod_blocked`/`forbidden_link` y registra la detección.
- **Panel staff y devcon:** `ModerationPanel` en Soporte → Panel staff (acciones `warn`, `mute`, `mute_chat`, `unmute_chat`, `room_kick`, `ban`, `unban`, `unmute` + visor de detecciones y archivo de chats); controles nuevos en el perfil (aviso, mute chat, expulsión de sala) y `scripts/supportcon.js` añade `automod`, `archive` y `moderate`. API `/api/moderation/automod` y `/api/moderation/action` ampliada con jerarquía, step-up y auditoría.
- **Reglas/legal:** actualizados `rules`, `guidelines`, `terms` y `policy` con uso del chat temporal, Automod/censura, archivo de chats, enlaces prohibidos, perfiles/nombres/bio y avatares/banners.
- **Migración local aplicada:** `services/supabase/migrations/20261226000002_muzicmania_automod_chat_archive.sql` (Supabase, `services/` gitignored). Validación: `tsc --noEmit`, `eslint` y `build:vinext` OK; prueba end-to-end de Automod con usuario temporal (censura → mute global por reincidencia) con limpieza; `next build` (script legacy) falla por error preexistente `node:buffer` en `packages/utils/src/emailBranding.ts` vía `reset-password/page.tsx`. Overlay `MultiplayerGameChat` añade el chat de sala durante la partida.

## Soporte conversacional, denuncias e inventario (12 Dic 2026)

- **Soporte**: los tickets usan `muzicmania.ticket_messages` (hilo privado usuario ↔ staff, notas internas, no leídos). APIs `/api/support/tickets` con listado, creación, respuesta, cambio de estado/prioridad y borrado; panel staff dentro de `/support`.
- **Denuncias**: `muzicmania.reports` + `report_appeals`; `file_report` guarda enviadas/recibidas, limita a 10/día y 3 denunciantes distintos en 24 h ⇒ strike temporal de 30 días en `anticheat.strikes`; notifica a denunciante y denunciado. Apelaciones desde Soporte y gestión staff en la web, STAFFCON y DEVCON (`scripts/supportcon.js`).
- **Inventario**: `/api/inventory/[userId]` y `InventorySection` muestran el mismo `user_inventory` en perfil, juego y Twangies; equipar skins persiste en `equipped_slot`, `localStorage` y evento `muzic-arrow-skin`.
- **Modo claro**: bloque LIGHT-AUDIT regenerado con el script local, reglas para footer/nav, dificultades, medios de pago, keycaps y grises; verificado con `scripts/check-light-theme.mjs` en home, soporte, tienda, stats, contacto, glosario, premium, information y FAQ.
- **Debug del juego**: barra de cheats con vida infinita, skins infinitas, score +100k/0, cambio de nivel y skip; `setDebugScore` añadido a los tres motores.
- Migración local: `20261212000001_support_reports_inventory.sql` (aplicada en Supabase; `services/` no se versiona).
- **Launcher 2.6.17** (12 Dic 2026): el callback OAuth de `/auth` ya no cierra el listener ante favicon/robots ni callbacks inválidos; se publicó release `launcher-v2.6.17-beta` (SHA256 `980E2A09…C766`) y se instaló en el equipo. Manifiesto beta actualizado.
- **Launcher 2.6.19** (12 Dic 2026): perfil WebView2 propio para el juego, loader local y fallback al navegador en 15 s; release `launcher-v2.6.19-beta` (SHA256 `05AFDD99…02F6`) instalada. Log `main_window_created` para diagnosticar aperturas.
- **Launcher 2.6.21** (13 Dic 2026): “Jugar online” abre MuzicMania en el navegador del sistema sin depender de WebView2 ni del ping inicial; log `play_online_requested`/`browser_open_ok`/`play_online_failed`, fallbacks `cmd start`/`rundll32` y prueba `--test-play`. Release `launcher-v2.6.21-beta` (SHA256 `AF9E18EA…80A1`) instalada; botón probado por UI Automation con apertura real de Edge.
- **Launcher 2.6.25** (13 Dic 2026): “Jugar online” vuelve a abrirse **dentro del launcher**: la ventana del hub navega a MuzicMania en WebView2, sin navegador externo y sin crear una segunda ventana WebView2 (que bloqueaba el hilo). Barra nativa para cerrar/mover y enlace `← Launcher` que vuelve al hub. Release `launcher-v2.6.25-beta` (SHA256 `16AC36B8…1467`) instalada y probada con UI Automation: juego cargado (209 nodos) y retorno al hub (99 nodos).
- **Launcher 2.6.30** (13 Dic 2026): el juego se abre como **webview hijo de la misma ventana** del launcher: el titlebar propio (HUB, minimizar, maximizar, cerrar) queda siempre visible. Puente `/api/launcher/web-session` que inyecta la sesión CISZU ID en el `localStorage` del juego antes de cargar, pantalla de carga y botón HUB que cierra el webview y vuelve al hub. Release `launcher-v2.6.30-beta` (SHA256 `2562A7E1…7574`) instalada; probado con UI Automation: titlebar visible, cuenta Ciszuko Antony y retorno al hub.
- **Launcher 2.6.31** (13 Dic 2026): el juego abre con `?launcher=1` y la web desactiva los anuncios; el botón de descargas del launcher abre `/download` con la marca de entrada y la sección de beneficios. Release `launcher-v2.6.31-beta` (SHA256 `9CAB3F3C…FDA8`) publicada e instalada; `cargo check` y sintaxis del splash en verde.
- **Launcher 2.6.32** (13 Dic 2026): cierre seguro durante el juego. El evento `CloseRequested` previene la ventana antes de tocar el webview, oculta el juego y muestra el diálogo; el cierre real se ejecuta fuera del hilo de la UI y sin el mutex tomado. Alt+F4 muestra siempre la advertencia, Alt+F2 vuelve al HUB y se añaden Alt+F1–F9 + Ctrl+Shift+H/Q/N/M/X. El diálogo ya no tapa la titlebar y el juego se restaura al cancelar. Release `launcher-v2.6.32-beta` (SHA256 `D68FA08C…1375`) publicada e instalada; probado con WM_CLOSE real: diálogo visible, cancelar restaura el juego y cerrar completamente termina el proceso.
- **Launcher 2.6.33** (13 Dic 2026): cierre seguro también durante la creación del webview: si el juego aún no existe cuando se cierra o se vuelve al HUB, el hilo de creación se cancela y no deja un webview huérfano. Release `launcher-v2.6.33-beta` (SHA256 `F5EA5A38…729B`) publicada e instalada; mismo diálogo, atajos y restauración que 2.6.32.
- **Launcher 2.6.34 / navegación híbrida** (13 Dic 2026): Modo Juego (focus) y Modo Web conmutables en `/play` sin recargar ni perder estado; el chrome global se oculta en focus y vuelve en web. Visor iframe para perfil, soporte, créditos y páginas internas, con cierre y aviso de cambios sin guardar. ESC abre el menú del launcher (Modo Web, Salir, Cancelar) y Shift+ESC en partida. La titlebar cambia a barra de navegación en Modo Web (URL de solo lectura, atrás, refrescar, copiar y abrir en navegador). Enlaces externos al navegador; internos al visor o Modo Web. Release `launcher-v2.6.34-beta` (SHA256 `7CFB8D06…F5CE`) publicada e instalada.
- **Launcher 2.6.35 / visor embebido** (13 Dic 2026): la configuración de cuenta y páginas internas se abren en un webview embebido con barra de navegación (atrás, refrescar, copiar URL y abrir en navegador) sin iniciar una partida. El botón HUB cierra el visor y vuelve al hub; la sesión CISZU ID se inyecta igual que en el juego. Release `launcher-v2.6.35-beta` (SHA256 `EC6C57C3…1FD9`) publicada e instalada.
- **Launcher 2.6.37 / titlebar prioritaria** (13 Dic 2026): `hideOnlineLoading` ya no desactiva el flag de juego activo; ajustes, notificaciones, cuenta, enlaces y menú ESC ocultan la webview del juego y la restauran al cerrar. El hub estrena navbar de páginas en iframe (sin descargas, con fallback offline), oculta logo/cuenta de la titlebar en el hub, sincroniza skin/marco del perfil y permite cambiar el estado desde la cuenta. Release `launcher-v2.6.37-beta` (SHA256 `948B2F18…4BEE`) publicada e instalada.
- **Launcher 2.6.38 / skin desde el hub** (14 Dic 2026): la personalización guardada en las páginas embebidas del hub actualiza al instante label skin, marco y avatar del launcher; el aviso se intercepta en la webview principal sin navegar ni perder el hub y la sesión persiste los cambios. Release `launcher-v2.6.38-beta` (SHA256 `5C9F6C40…9A5A`) publicada e instalada.
- **Launcher 2.6.39 / URLs dinámicas multi-PaaS** (19 Dic 2026): el launcher resuelve en runtime el host activo de MuzicMania y del ecosistema desde `/api/site-routing` con cadena de candidatos/failover (`site_route.rs`, `policy.rs`, `main.rs`); API/login/MFA/descargas/manifiesto/política y enlaces de la UI usan las URLs activas, CSP ampliado a Workers/fachadas/dominio y refresco cada 60 s. Release `launcher-v2.6.39-beta` publicada en GitHub y mirror CDN (Windows 10/11 NSIS, SHA256 `7707FD98…5A01`), manifiesto firmado y verificado; changelog y registro de descargas actualizados y Worker `muzicmania` redeployado. Linux/macOS pendientes de build en Linux/CI.
- **Launcher 2.6.40 / OAuth estable, sin anuncios y salida segura** (20 Dic 2026): OAuth con Google/GitHub vuelve al launcher con cierre seguro de pestaña (sin `about:blank`) y permite registrar cuentas nuevas; anuncios, flotantes, guardas y aviso “Próximo anuncio” desactivados por completo en el launcher; pantalla “Web en pausa” con botón “Volver al juego” al usar la barra de ventana; acciones de salida/ESC/atajos por fragmento interno de URL sin errores Forbidden/404; salida de pantalla completa en resultados y menú del play con Misiones, Twangies, Rhythmor, Eventos, Historia y Perfil. Release `launcher-v2.6.40-beta` publicada en GitHub y mirror CDN (Windows 10/11 NSIS, tamaño 12152984, SHA256 `A3E9D233DE27397266CBB1FED6AB203D7966FEB4E0988EAE42D2F9FF17A98F01`), manifiesto firmado/verificado, changelog y registro actualizados; Worker `muzicmania` `55bcdce7-409d-43c5-bfcb-fa304eed087e` sirve el manifiesto, registro y changelog 2.6.40. Linux/macOS pendientes de build en Linux/CI.
- **Correcciones web 20 Dic 2026:** registro con Google/GitHub habilitado en las 4 webs y el launcher (`ensureOAuthAccount` crea cuenta confirmada + perfiles + vínculos si el correo verificado es nuevo); registro avisa revisar el correo y login muestra aviso persistente para correo verificado y enlace caducado; multijugador con limpieza atómica de salas vacías/obsoletas (timeout 10 min, migración `20261220000001_multiplayer_room_cleanup.sql`), heartbeat por polling, `leave` idempotente y cierre al desloguear/cerrar; verificado con E2E autenticado.
- **Perfil personalizable** (13 Dic 2026): marco de avatar (`profile_frame`: MuzicMania, Aurora, Atardecer, Océano, Brasa, Prisma, Monocromo, Royal), label skin animado/estático, bio con default `I'm using MuzicMania`, copia de username sin alterar mayúsculas, país completo con bandera, idiomas en fila propia, iconos por rango, OWNER morado, STAFF verde con icono, VIP ACCESS premium, enlaces sociales y vista previa como otro usuario. Modal `ProfileCustomizeModal` con guardado por sección; se mantiene la configuración de cuenta con un botón adicional de modificar perfil.
- **Social del perfil** (13 Dic 2026): solicitud/aceptación/cancelación de amistad, seguir/dejar de seguir con contadores y apertura de chat directo desde el perfil; `muzicmania.follows` con RLS y API `/api/follow`. El botón de mensaje aparece según `dm_privacy` (`everyone`, `friends`, `nobody`).
- **Estados de presencia** (13 Dic 2026): badge junto al avatar (verde activo, rojo no molestar, gris desconectado; globo en web, `M` en launcher; icono PC/teléfono/tablet/otro) en navbar, perfil, stats y card del juego. El estado se guarda por cuenta/servicio/cliente en `public.user_presence`; no molestar silencia notificaciones, desconectado bloquea invitaciones y la cuenta privada fuerza offline. Selector en ajustes de cuenta (`PresenceControl`).
- **Stats y filtros** (13 Dic 2026): búsqueda con filtros multiselección por estado y z-index del toolbar corregido para que los desplegables de nivel queden por encima de las cards.
- **CodeQL**: cerradas las 4 alertas (92–89). El ticket OAuth ya no se guarda en sessionStorage y `/launcher/redirect` entrega la sesión al loopback por POST, sin `location.replace` ni destino en la URL.
- **Banderas del feedback (4 webs)**: 250 PNG en `public/flags/` y `CountrySelect` compartido con búsqueda; verificado en producción (`/flags/ve.png` 200 y sin `<select>` nativo).
- **Chats de MuzicMania**: soporte, global y amigos alinean mensajes por emisor, muestran avatar/enlace al perfil y etiqueta STAFF en verde; los tickets muestran STAFF/BETATESTING/TÚ, iconos en tags y botones, contador de no leídos y barra de 3 activos.
- **Chat de soporte**: mensajes alineados por autor, avatar e hipervínculo al perfil, staff en verdes por cuenta, etiqueta BETATESTING, maximizar, descargar transcripción, asignarse e historial; denuncias y apelaciones separadas con acento rojo/ámbar; barra 3 tickets activos y campana de no leídos.
- **Beatz**: contador animado en la wallet con +N flotante, icono que crece y actualización sin recargar.
- **Premium**: detecta el rol real en `public.user_roles`, muestra “Ya tienes suscripción” con el plan actual, marca el plan activo como no comprable, ofrece mejora a Empresarial o soporte y deshabilita los planes ya incluidos.
- **Feedback (4 webs)**: campos de dispositivo (autodetectado) y país (catálogo ISO compartido) añadidos al mensaje de correo y a los formularios de CiszuNetwork, CiszukoAntony, CiszuBot y MuzicMania.
- **Banderas del soporte**: 250 PNG locales en `public/flags/` y selector propio con búsqueda; se ven igual en Windows/Linux/móvil, sin depender del emoji del sistema.
- **Kill switch**: pantalla 503 compartida con isotipo + martillo, tonos por web, motivo, cuenta atrás/indefinido, footer de soporte/contacto/redes y botón de actualizar; historial de bloqueos/mantenimientos en `public.site_control_history` y consola. Desbloqueo por número de lista (corrige el desfase de IDs).
- **Step-up y staff**: DEVCON reintenta si el usuario no existe y captura la negativa del owner sin cerrar la consola; los nombres se capitalizan al crear/modificar y RAFAEL quedó como Rafael Menolascina.

## Launcher 2.4.2, política y telemetría (19 Nov 2026)

- Build beta 2.4.2 publicada en GitHub con SHA256 `B728BACA0F9F8B11C224DD2AD78FCD2D5FC1578E6B83A5AE549DF005B5F95B0E`.
- Política firmada activa: mínimo soportado 2.4.1; builds anteriores bloqueadas por soporte.
- Telemetría implementada en launcher, setup, desinstalador, cuatro webs y bot: eventos por dispositivo/sesión, heartbeat, estado online/offline, país/IP, versión y motivo de desinstalación.
- Migración `ciszu.telemetry_events/devices/sessions` aplicada en Supabase; Staffcon consulta por usuario o IP.
- Toggle de telemetría en launcher y en la configuración de cuenta web; setup/desinstalador son obligatorios.
- Documentación: `RELEASE_POLICY_SYSTEM.md`, `TELEMETRY_SYSTEM.md`, `LAUNCHER_SYSTEM.md`, `INSTALLERS_SYSTEM.md`.
- Bloqueo externo: Vercel pausado; el endpoint de telemetría no está público hasta reactivar el deploy. CodeQL: 0 alertas abiertas.

## Tienda y economía Beatz (4 Nov 2026)

- Fase 1 implementada: wallet/ledger, catálogo de cosméticos, compra/equipamiento, paquetes Beatz, invoice NOWPayments, webhook firmado, estado de orden y gate 18+.
- La edad de compra vive en `muzicmania.purchase_credentials` (privada); no se exponen términos ni fecha de nacimiento en el perfil público.
- La tienda está integrada en `/play` y las skins premium `prism`, `ember` y `void` requieren compra; las skins clásicas siguen gratis.
- NOWPayments cripto está activo en producción (`PAYMENTS_CRYPTO_ENABLED=true`); se validó invoice real e idempotencia. Tarjetas y PayPal siguen bloqueados.
- Fases 2–3 implementadas: login diario, rachas, tareas, XP, recompensas por publicar niveles/likes, regalos de Beatz, donaciones a creadores y código de creador (5% de Beatz base).
- Fase 4 pendiente por bloqueo externo: tarjetas/PayPal requieren proveedor MoR aprobado (la edad ya está cumplida: 18 el 11 nov 2026); la UI muestra “próximamente” y los flags están en false.
- Documentación: `STORE_ECONOMY_PLAN.md` y `STORE_ECONOMY_PHASE1_IMPLEMENTATION_PLAN.md`.

## 🖥️ Portabilidad desktop (14 Nov 2026)

- `cargo check` del launcher Windows: OK.
- `build-installer.ps1`: OK; NSIS custom generado y copiado a descargas (11.68 MB, SHA256 `DF88BD85…93087A`).
- Preparados `tauri.linux.conf.json` (DEB/AppImage) y `tauri.macos.conf.json` (app/DMG) + workflow `build-launcher.yml`.
- El launcher ya usa `dirs`, `open` y rutas nativas para configuración, URLs, estado HTTP y reinicio; el login OAuth compila fuera de Windows.
- Verificado en CI (`build-launcher` 43633415206): Windows x64, Linux x64 y macOS arm64 en verde; artefactos Windows 11.3 MB, Linux 101.4 MB (DEB/AppImage) y macOS 12.3 MB (app/DMG).
- Limitaciones: el instalador custom y el taskbar pin son Windows-only; Android/iOS siguen pendientes de toolchain y firma. Los paquetes Linux/macOS aún deben probarse en máquinas reales.

## 🛠️ Pendientes Próximos (Prioridad Alta)

1. **Producción**: las 4 webs están activas en Vercel y desplegando desde `main` (verificado el 15 de diciembre de 2026); el bloqueo por fair use quedó resuelto.
2. **Payout/refund real**: los reembolsos y retiros son solicitudes con revisión manual; falta integración automática con el proveedor de pagos.
3. **Taskbar automática**: `TaskbarManager` funciona, pero el anclaje automático de Windows 11 requiere un escritorio interactivo; el botón manual del hub es el fallback.
4. **App móvil nativa**: solo existe el plan (`MOBILE_LAUNCHER_PLAN.md`); Android Studio/Xcode y firma siguen bloqueados.
5. **Recaptcha v3 / Turnstile**: revisar protección de formularios y eliminar cualquier fallback hardcodeado al rotar claves.

## 📄 Documentación legal y transparencia (10 Nov 2026)

- Actualizados `terms`, `policy`, `guidelines`, `rules` y `license` con Beatz/NOWPayments, reembolsos y retiros manuales, promociones, notificaciones, contenido de usuario, copyright, avatares y anticheat.
- Añadida navegación legal compartida en todas las páginas legales y sección de transparencia del anticheat en `/information` y `/about`.
- Reglas nuevas para subida de niveles/charts, fotos de perfil y canciones con copyright; límites técnicos alineados con `/api/levels` y `/api/profile/avatar`.
- `ANTICHEAT_SYSTEM.md` (ciszu) sigue siendo la fuente técnica: señales ponderadas, umbrales, strikes, sanciones y apelaciones.

## 🔐 Auditoría de seguridad (10 Nov 2026)

- `muzicmania.profiles` ya no expone `email`, `phone` ni `birth_date` a anon; la escritura propia se limita a columnas de perfil/preferencias y `role/is_admin/xp/level` quedan server-only.
- `muzicmania.scores` perdió INSERT/UPDATE/DELETE directo; el flujo ahora es `/api/scores/session` + `/api/scores/submit` (sesión de un solo uso) y la API llama `submit_game_score_as` como service_role. El RPC antiguo ya no es ejecutable por el navegador.
- **Bug de puntuaciones corregido**: el RPC insertaba `combo`/`grade`/`perfect`/`great`/`good`/`miss`, columnas que faltaban en `muzicmania.scores`; se restauraron y el guardado volvió a funcionar (probado en transacción).
- `custom_levels`, `multiplayer_rooms`, `multiplayer_room_players`, `chat_messages`, `friend_requests` y `notifications` usan service_role desde sus APIs; no aceptan DML directo del navegador.
- `public.sanctions` dejó de exponer IP y motivo a anon; 2FA, elevaciones staff, IP bans y auditoría de moderación quedaron server-only.
- Migraciones aplicadas localmente (gitignored): `20261110000001_security_hardening_public_tables.sql`, `20261110000002_security_hardening_public_sensitive.sql`, `20261110000003_security_hardening_sanctions_actor.sql`, `20261110000004_security_hardening_user_roles_columns.sql`, `20261110000005_scores_restore_columns.sql` y `20261110000006_score_sessions_server_rpc.sql`.
- Launcher: CSP de Tauri activo; la sesión ya no transporta tokens ni email y el JSON heredado se reescribe sin campos sensibles.

## 🚀 Logros Recientes

### 🏗️ Arquitectura y Layout
- ✅ **MainLayout** unificado con Navbar y Footer.
- ✅ **Navegación Centralizada**: `src/config/navigation.tsx` como fuente única de verdad.
- ✅ **Refactorización Global**: Navbar y Footer eliminaron +200 líneas de código duplicado.

### 🛡️ Seguridad y Base de Datos (Auditoría Completada)
- ✅ **Supply Chain**: Migración de npm a `pnpm` (ignore-scripts=true) para bloquear exploits de dependencias.
- ✅ **Anti-XSS**: Verificación total de renderizado nativo React. Prohibido el uso de `dangerouslySetInnerHTML`. Documentado en protocolos IA.
- ✅ **Migración DB Local**: Implementación de la CLI de Supabase (`supabase db push/reset`). Código SQL unificado en `/supabase/migrations`.
- ✅ **Score Seguro (RPC)**: Creación de la función `submit_game_score` ejecutada en backend para evitar manipulación de puntajes desde cliente.

### 📄 Páginas Implementadas
- ✅ **`credits/page.tsx`** — Rediseño cinematográfico estilo End Credits.
- ✅ **`page.tsx` (Home)** — Rediseño integral completado con módulo premium de descargas.
- ✅ **`download/page.tsx`** — Centro de descargas avanzado con verificador del compilador de Windows.
- ✅ **`library/page.tsx`** — Librería de tracks con reproductor, favoritos, Supabase likes.
- ✅ **`changelog/page.tsx`** — Sistema de changelogs con tags, likes, estadísticas.
- ✅ **`stats/page.tsx`** — Página `/stats` leyendo métricas reales desde `muzicmania_stats` (Supabase).
- ✅ **`support/page.tsx`** — Página `/support` con sistema de tickets (tabla `muzicmania_tickets`) y AuthWarningModal.
- ✅ **`contact/page.tsx`** — Actualizada con datos de contacto reales.
- ✅ **`forum/page.tsx`** — Actualizada con embed de Discord.
- ✅ **`reviews/page.tsx`** — Actualizada con sistema de reseñas.

### 🎮 Página de Juego `/play` — Rework (En Progreso)
- ✅ **`src/data/tracks.ts`** — 6 canciones con: `bgColor`, `hexColor`, `hexColor2`, `colorKey`, `getStarColor()`, `TRACK_COLOR_MAP` estático.
- ✅ **`src/data/charts.ts`** — Generador algorítmico de charteo basado en BPM y dificultad (seeded random).
- ✅ **`src/hooks/useGameEngine.ts`** — Motor reescrito con:
  - Flechas estilo FNF dibujadas en Canvas (contorno blanco, fill neon).
  - Flash visual por carril al presionar tecla.
  - Nombres de acordes: DUET (x2), TRIPLE (x3), RAINBOW MAX (x4).
  - Contador KPS (teclas por segundo), mistakes, barra de progreso en Canvas.
  - Fondo único por canción (usando `bgColor`/`hexColor`/`hexColor2`).
  - Judgment flash animado (PERFECT/GREAT/GOOD/MISS) sobre notas.
- ⚠️ **`src/app/play/page.tsx`** — Página multi-fase rediseñada y optimizada:
  - Fases: Disclaimer → Tutorial → Menú → Juego → Resultados ✅
  - ✅ Selector de tracks avanzado con scroll, buscador de texto y filtros dinámicos (Dificultad, Favoritos, Recientes).
  - ✅ Info de track en tiempo real: BPM, duración, dificultad con estrellas reactivas y estadísticas de última partida.
  - ✅ Rediseño cinematográfico de la fase 'welcome' con imagotipo completo (isotipo + logotipo) y efectos neon hero.
  - ✅ Corrección del selector 'Custom' en la fase de introducción con mapeo WASD por defecto.
  - ✅ Mejora crítica de legibilidad en el menú de pausa con overlays densos y botones de alto contraste.
  - ✅ Corrección de centrado del countdown (1, 2, 3) en gameplay.
  - ✅ KPS/mistakes/progreso sincronizados en tiempo real.

### 🎨 Sistema de Estilos
- ✅ **`globals.css`**: Tokens de color neon, animaciones, scrollbar custom.
- ✅ **Icon System**: Librería `I` de SVGs nativos para rendimiento máximo.

### 🔧 Correcciones de Build
- ✅ `.color` → `.colorKey` en `play/page.tsx`, `library/page.tsx`, `page.tsx`.
- ✅ `React.Suspense` en lugar de `Suspense` named export.
- ✅ Llamada a `useGameEngine` actualizada con 5 parámetros (canvasRef + 4 colores/duración).
- ✅ `canvasRef` tipado como `RefObject<HTMLCanvasElement | null>`.

### 🚨 Correcciones Post-Deploy (Producción)
- ✅ **Fix Vercel 403:** Se eliminó la cabecera `X-Frame-Options: DENY` en `vercel.json` para permitir la previsualización del sitio dentro de los iframes del dashboard de Vercel.
- ✅ **Fix Audio Global (`/play`):** Se añadió el guardado del `AudioContext` en Zustand (`useAppStore`) y se invoca `audioContext.resume()` al encender la música para saltar las políticas estrictas de autoplay en navegadores.
- ✅ **Fix UI Logotipo (`/information`):** Se corrigió el desbordamiento del branding limitando el Logotipo a `w-64` en vez de `w-full` en la vista desktop (`xl:flex-row`), evitando que el texto se salga de la pantalla con zoom.

### 📦 Instaladores (Tauri & NSIS)
- ✅ **Instalador custom real:** NSIS 2.3.1 perMachine con UAC de administrador, UI WebView2, 18 idiomas con banderas y lista custom, inglés por defecto, licencia, ruta, progreso, cancelación con rollback, atajos, bienvenida y despedidas. Artefacto final de ~11.6 MB (ya no placeholders de 971 bytes).
- ✅ **Build reproducible:** `launcher/build-installer.ps1` compila, parchea, copia a `website/public/downloads/` y `launcher/downloads/` y verifica tamaño.
- ✅ **Descarga online:** Release `muzicmania-v2.1.1` con assets para Windows 10/11; el API route redirige al release si no existe el archivo local.
- ✅ **Launcher pre-game:** inicializador, update checker GitHub con descarga progressiva/reintentos/omitir offline, tutorial de primera ejecución, hub maximizado online/offline, invitado local, cuenta CISZU ID, sesión persistente, ajustes, redes y soporte. Ver `MOBILE_LAUNCHER_PLAN.md` para Android/iOS.
- ✅ **Anclaje a taskbar:** check final que encola `LAUNCH_PIN`/`PIN_ONLY`; Windows 11 usa `TaskbarManager` con diálogo de confirmación y Windows 10 el verbo Shell clásico. Si no está permitido, diálogo nativo topmost con instrucciones y `shell:AppsFolder`; AUMID y shortcut de Menú Inicio sincronizados.
- ✅ **Desinstalador custom:** UI propia v2.1.0 con versión/ruta/espacio, conservación o borrado de datos locales, feedback opcional, progreso y logs. Integrado en el hub y en el desinstalador de Windows; si no detecta instalación muestra vista "not installed" con descarga y soporte.
- ✅ **Roadmap visual compartido:** `roadmap.css/js` en instalador (6 etapas) y desinstalador (3 etapas), con completados verdes, bloqueados con candado, error rojo en todo el recorrido y navegación hacia atrás solo por etapas completadas.
- ✅ **Marca y soporte:** logo real `logo.svg` compartido, footer con copyright, versión, 6 redes sociales, WhatsApp de soporte y selector rápido de idioma; enlaces externos vía `open_url`.
- ✅ **Pulido UI:** rate limits de 500–1200 ms en acciones, hints de licencia, validación de rutas/espacio, easter egg de 5 clics al logo, botones de error con iconos y colores, y advertencias de red/soporte.
- ✅ **Modo offline jugable:** ventana local maximizada con las 4 pistas oficiales de Genesis Neon, charts generados, selector de dificultad y récords locales en localStorage.
- ✅ **Detección de instalación:** si MuzicMania ya existe, el setup muestra versión/ruta y permite actualizar/reinstalar, abrir el desinstalador o cerrar. El arranque normal ya no muestra una pantalla de instalación completada.
- ✅ **Bloqueo de Atajos:** Bloqueados teclas del navegador (F3, F5, F11, Ctrl+P, Ctrl+R, DevTools, etc.) en instalador y launcher.
- ✅ **Facturación y códigos:** `/profile/billing` con historial de compras, solicitudes de reembolso, canje de códigos promocionales y solicitudes de retiro (revisión manual). Los artículos comprados también se pueden regalar desde el inventario.
- ✅ **Rangos y medallas:** rangos Wood/Stone/Iron/Gold/Platinum/Diamond/Obsidian/Legend por nivel, badge de rango automático, staff y empresa verificada; los badges de logros existentes se muestran en perfil y leaderboard.
- ✅ **Leaderboard avanzado:** filtros diario/semanal/mensual/anual sobre `scores`, búsqueda, orden, rango de cuenta y hasta 3 badges destacados por jugador.
- ✅ **Migraciones fase 5/7/8:** `20261109000001_phase5_finance_ranks.sql`, `20261109000002_rank_badges_backfill.sql`, `20261109000003_rank_badges_extra.sql`, `20261109000004_notifications_friends.sql` y `20261109000005_notifications_status.sql` aplicadas.
- ✅ **Notificaciones:** campana junto a la cuenta con badge, slider de 50 actividades, filtros por logro/social/amistad/compras/seguridad, búsqueda, marcar leído y página completa `/notifications`. Incluye notificaciones automáticas de badges, solicitudes de amistad, sanciones y cambios de reembolso/retiro.
- ✅ **Amistad:** solicitudes desde el perfil, aceptar/rechazar desde la campana y notificaciones de resultado.
- ✅ **STAFFCON Finanzas:** bandeja de reembolsos/retiros y generador/listado de promociones en `MUZICMANIA FINANZAS`, con auditoría y sin exponer la service role; devcon ya no muestra esta opción.
- ✅ **Offline Screen:** Pantalla de error con botón para jugar en `Modo Offline` local y botón de salir.
- ✅ **Ventana de Launcher:** `always_on_top` y tamaño ampliado para el primer inicio.

### 🆕 Nuevas Páginas y Características (10 Sep 2026)
- ✅ **Stats**: Página `/stats` leyendo métricas reales desde `muzicmania_stats` (Supabase).
- ✅ **Changelog**: Página `/changelog` con filtros, búsqueda, orden, paginación y likes con login.
- ✅ **Support**: Página `/support` con sistema de tickets (tabla `muzicmania_tickets`) y AuthWarningModal.
- ✅ **Disclaimer Actions**: Soporte de botones de acción (`--action "Texto|URL"` o `--action "OK|close"`) en devcon y componente `DisclaimerStack`.

## Modo offline local (27 Nov 2026)

- Nuevo shell offline en `launcher/src-tauri/splash/local/`: bienvenida, configuración de teclado (flechas/WASD/DFJK), hub reducido, modo local, inventario default y configuración.
- Fase 1 completada: 4 pistas oficiales locales, carga de niveles JSON, carga de canciones locales en IndexedDB, récords locales, exportación de nivel y reproducción con el motor offline existente.
- Fase 2 completada: editor local con rejilla TAP/HOLD/MINE, guardado, carga, exportación y “guardar y jugar”.
- Fase 3 completada: 1 vs 1 local en el mismo equipo, J1 flechas y J2 D F J K, puntuación/combo por jugador, pausa, revancha y resultado local.
- El launcher abre `local/index.html` tanto desde el hub como desde la pantalla offline; no hay peticiones de red en el shell (`connect-src 'none'`).
- El modo `local` online se añadió como un modo más del hub de `/play`; usa la misma pantalla Solo, cuenta y almacenamiento online, sin las restricciones del shell offline.
- Incidencia: corte de energía el 26/27 nov; el disco NTFS se reparó desde Windows. `git fsck --full --strict`, TypeScript, `cargo check` y los tests del shell local pasan después de la reparación.
