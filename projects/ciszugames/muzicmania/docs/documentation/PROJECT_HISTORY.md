# Historial del Proyecto MuzicMania

Este documento registra los hitos importantes, correcciones y evoluciones del proyecto.


## 2 de Enero, 2027

### Álbum/gauntlet, ranked multijugador, privacidad y menciones

- **Álbum/gauntlet:** selector modal de álbumes, detalle con top 5 discos, paciencia/sanidad, desbloqueos con validación de ciclos, multi-álbum en salas y mini reproductor rediseñado.
- **Ranked:** divisiones/tiers, ELO, recompensas, salas casual/ranked, auto-match, anti-cheat con sanciones/compensación, roadmap y leaderboard filtrado; logros ranked y badges actualizados.
- **Perfil y social:** privacidad granular, niveles publicados/artista, menciones de artista con certificado, 3 puntos con compartir/QR, denuncias ampliadas y soporte real con tickets; info/FAQ/ayuda actualizadas a 2027 y documentación regenerada en todos los formatos.
- **Validación:** migraciones `20270103000001..00005` aplicadas en Supabase; `pnpm typecheck`, ESLint focalizado, `pnpm test` (476/476), build del bot y E2E de testing accounts verdes; `TODO.md` ajenos intactos.

## 31 de Diciembre, 2026

### Agenda independiente, IDs universales y conversiones (31 Dic 2026)

- **Agenda:** migración `20261231000004` y resolver `agendaServer.ts` con sistemas `season|pass|event|decoration` independientes, ventanas UTC exactas, overlays `replace`/`adjacent`, plantillas, calendario automático editable por año/mes/sistema y preferencias por usuario; `/events` muestra la agenda activa/futura y `SeasonDecorations` soporta múltiples capas.
- **Pases/eventos:** XP, wallets, reclamos, eventos, promos y compras usan la clave activa de la agenda; eventos simultáneos con PK compuesta; portadas/banners/colores/recompensas/canciones configurables por payload.
- **IDs y devcon:** UUID para season_currencies; IDs visibles en debug y copiables en 3 puntos/paquetes; comandos devcon de agenda, overrides automáticos, plantillas, `pass-retro`, `item-find`, `item-convert`/`item-refund` y usuarios por UUID/@username/nombre/email. `tsc`, ESLint y `build:vinext` verdes.

### Inventario, conjuntos, paletas y leaderboard (31 Dic 2026)

- **Precios de marcos y labels ganados:** migración `20261231000003` aplicada; los 17 objetos staff/racha con valor 1 pasan a valores de inventario de `25.000`–`500.000` Beatz, sin habilitarlos en tienda (`hidden_from_shop/earned/inventory_value_only`).
- **Inventario:** barra sticky completa (búsqueda, categoría, rareza, orden, limpiar) en Objetos, Favoritos, Guardados y Deseados; contador movido a `Objetos (N objetos)`; saldo Beatz enlaza a facturación y las pills de valor/saldo/moneda viven en la fila de tabs.
- **Conjuntos:** sin autoguardado del Default; Descartar junto a Guardar; Aplicar/Reaplicar restablece el último guardado incluso en el activo; confirmación al cambiar de conjunto con cambios sin guardar con opciones de guardar, descartar o cancelar.
- **Paletas/cards:** editor de paletas y confirmaciones con z-index/portal corregidos; tarjetas de flechas, estelas y partículas recuperan descripción, valor, favoritos/guardados, menú de 3 puntos, publicador y autor; corregido el texto «sin asignar».
- **Leaderboard:** portadas de álbum/track en la búsqueda de alcance; `src/utils/musicAssets.ts` añade `albumCover()`. Validación: `tsc`, ESLint focalizado y `build:vinext` verdes.

### Launcher 2.6.49 beta, matriz completa Windows/Linux/macOS y Android multi-ABI

- **Launcher 2.6.49 beta:** release oficial `launcher-v2.6.49-beta` (CI `53031449957`, 13/13; build main `53029370226` 12/12) desde el commit `36b29ae5`. Publica Windows 10/11 x64/x86/ARM64, macOS x64/ARM64, Linux x64/ARM64 en DEB/RPM/AppImage, Flatpak x64/ARM64, Snap x64/ARM64 y Pacman Arch x64; el job publish solo se ejecuta con la matriz completa en verde.
- **CI de empaquetado:** workflows/scripts nuevos para Flatpak (runtime GNOME 50 + rust-stable), Snap (core24 con rustup propio) y Arch (Docker `archlinux:base-devel`); fuentes con `release-policy.*` y logo del launcher; `collect-launcher-assets.mjs` genera nombres canónicos y `SHA256SUMS.txt`.
- **Android multi-ABI:** `build-mobile.yml` compila y publica APKs `arm64-v8a`, `armeabi-v7a`, `x86_64` y `x86` en `mobile-v1.0.2-beta` (firma debug estable, SHA-256); `mobile-downloads.json`, `/api/download/android?arch=`, `/api/download/mobile` y la UI `/download` listan las 4 arquitecturas.
- **APIs/registro:** Windows acepta x86/x64/arm64; Linux acepta x64/arm64 y appimage/deb/rpm/flatpak/snap/pacman; nueva API macOS; `/api/download/registry` añade entradas Android por ABI; página `/download` con selector Linux x64/ARM64, tarjeta macOS y formatos nuevos.
- **Integridad/docs:** manifiesto Ed25519 regenerado (`beta.latest = 2.6.49`) y sincronizado en 3 copias; `downloads-registry.json`/`downloads-latest.json` con las 19 variantes de escritorio; metainfo, PKGBUILD, Flatpak y README de empaquetado a 2.6.49; DMG/iOS sin firma Apple (requiere Apple Developer Program) y tiendas Flathub/Snap/AUR pendientes de cuenta; `TODO.md` ajenos e `image/` intactos.

### Launcher 2.6.48 beta, embed seguro, marcos dinámicos y OTP por correo

- **Launcher 2.6.48 beta:** release oficial `launcher-v2.6.48-beta` (CI `52934175599`, 7/7; Linux x64 DEB/RPM/AppImage, Windows 10/11 x64 NSIS, arm64/macOS). El updater usa el nombre canónico del asset (sin `MuzicMania-2`), Rust fusiona parches parciales de cosméticos y el iframe del hub valida origen/source y delega apertura externa/juego/logout/cierre.
- **Embed seguro:** bootstrap persistente, conservación de `embed=1&launcher=1` en navegación SPA y enlaces, bloqueo con modal «El modo embedido te prohíbe hacer esto» de Play/login/registro/editor/launcher/descargas, redirects legacy con query, `window.open` interceptado y acciones de misma página (pestañas, activar OTP/MFA) operativas dentro del panel.
- **Marcos:** login/OAuth/complete del launcher devuelven `profile_frame`/`equipped_title`/`label_skin`; StorePanel/inventario/perfil y perfiles públicos de las 4 webs actualizan y muestran el marco real; fix de detección de runtime embebido en Linux.
- **OTP/registro/API key:** SMTP de Workers con `cloudflare:sockets` TLS 465, plantillas con código visible en Outlook/Gmail y `{{ .Token }}` literal, reenvío real en códigos reutilizados y limpieza de fallidos; `SupabaseEmailOtpPanel` completa registro con OTP de Supabase; flujo OTP→2FA→API key probado E2E con correo real.
- **Integridad y CI:** manifiesto Ed25519 (`beta.latest = 2.6.48`) y registros actualizados; override `ws` 8.23.4 para `pnpm audit (SCA)`; DEB `173F4CE7…BC3B0`, RPM `9DD53DA0…3DA04B`, AppImage `A3699FD7…F143D97BAB`, Windows `8C7CC360…DB7EA1F`; tsc/ESLint/build/cargo tests/Playwright verdes; `TODO.md` ajenos intactos.

### Launcher 2.6.47 beta, misiones renovadas, inventario inteligente y avisos de temporada

- **Launcher 2.6.47 beta:** release oficial `launcher-v2.6.47-beta` (CI `52918746047`, 7/7; Linux x64 DEB/RPM/AppImage, Windows 10/11 x64 NSIS, arm64/macOS). Confirmación al actualizar en partida, cosméticos instantáneos en titlebar/hub, Últimos cambios con tarjetas sin overflow/modal/likes reales, panel staff **Mod Bug · Modo debug** y footers `2024-2027`.
- **Misiones y recompensas:** buscador, filtros múltiples, orden, agrupación, secciones paginadas de 6, iconos/colores por misión, tags estacionales clicables, pluralización automática y botón inteligente de potenciadores; reclamos con un toast, una notificación por recompensa y modal individual/resumen dentro del árbol de juego.
- **Inventario y paletas:** bundles por 4 teclas con Reequipar/Desequipar y contador de cambios, equipamiento individual inteligente, paletas por skin (4/gratis, ilimitadas Premium) con búsqueda/filtros/orden y copiar/pegar/clonar, cuentagotas `crosshair`, panel de Conjuntos con `profiles.skin_sets` (migración aplicada) y límites por plan, barra sticky, preview del valor y favoritos optimistas.
- **Perfiles, temporada y web:** posición global real y stats sin placeholders; aviso de fin de temporada a ≤12 h con workflow horario; Rhythmor con copiar/pegar/clonar niveles; `/play` con isotipo oficial en loaders, iconos de paneles, cierres propios, avatar centrado y sidebar de cambios real.
- **Integridad y validación:** manifiesto Ed25519 (`beta.latest = 2.6.47`) y registros actualizados; DEB `29218016…CA805`, RPM `29660BA6…E9C73`, AppImage `B3B38A38…4EFAB`, Windows `B0F6BC95…660F24`; tsc, ESLint, `build:vinext`, `cargo check --offline`, `node --check` y Playwright verdes; `TODO.md` ajenos intactos.

### Launcher 2.6.46 beta, volumen maestro visible y stage loader en /play

- **Launcher 2.6.46 beta:** release oficial `launcher-v2.6.46-beta` (Linux x64 DEB/RPM/AppImage + Windows 10/11 x64 NSIS y builds arm64/macOS). Todos los botones tienen icono (estáticos y dinámicos); Configuración estrena sección Volumen con slider 0–100, porcentaje, botón de silenciar/restaurar y persistencia en `DesktopSettings.master_volume`.
- **`/play`:** eliminado el hueco negro superior y la scrollbar dentro del launcher/webview; stage loader neón en cada cambio de modo/stage/resultados y siempre al entrar a modo juego, más creación/unión a salas y carga de nivel en multijugador.
- **Integridad:** manifiesto firmado Ed25519 regenerado (`beta.latest = 2.6.46`), registros de descargas y README actualizados; DEB `F64FF718…E07E`, RPM `1E30B039…043B`, AppImage `39C0C265…D60D`, Windows `83BCDC95…6F59`.
- **Validación:** tsc, ESLint, `build:vinext`, `cargo check --offline`, `node --check`, AppImage local y Playwright del launcher y `/play`; `TODO.md` ajenos intactos.

## 30 de Diciembre, 2026

### Paletas y partículas, paquetes de tienda, Rhythmor y secretos

- **Paletas y splash:** dropdown de paletas estilizado con iconos y swatches; estudio de color con sliders neón, iconos en todos los controles, botón Descartar cambios y lupa de cuentagotas con píxeles ampliados/hex; partículas seleccionables por tecla con paleta propia (`particle`/`particlePaletteId` en `skin_loadout`), previsualización y motor Canvas aplicando la paleta por carril; API de estilo valida propiedad.
- **Tienda:** paquetes con Publicado por/Autor, precio original tachado, rebaja/ahorro, favorito/guardar/deseado (tablas `skin_package_*` con RLS/triggers aplicadas en Supabase), menú 3 puntos, vista previa, carrito y detalle con los 2 artículos y sus opciones; carrito/checkout soportan paquetes y carritos mixtos.
- **Play/Rhythmor:** acceso rápido a Config de Rhythmor desde la biblioteca y desde las opciones del juego; iconos en botones Página completa (inventario y pase).
- **Secretos:** un secreto solo se entrega/dispara la primera vez; después solo se muestra con el botón manual de recompensas activas.

### Launcher, offline local, /play y app Android

- **Launcher:** `launcher_maximize` idempotente con sincronización de bounds del webview; volumen maestro 0–100 en todo el launcher (online y offline); login obligatorio para invitados al abrir; 4 idiomas; campana/notificaciones fuera de la UI.
- **Offline local:** sin Tienda/Editor/Eventos/Inventario; tema `Chanson Dirge`/`Hymn Chant`; importación de niveles online en Solo y Versus; búsqueda/filtros/orden/complejidad con iconos; 16 pistas y 48 charts oficiales empaquetados con audio/portadas locales; Solo y 1v1 con estética online, pausa/cuenta atrás y volumen maestro.
- **Web `/play`:** iconos SVG corregidos; topbar launcher sin `Perfil/Soporte/Créditos/Web [ESC]`; única campana junto al engranaje de cuenta; modo teléfono por UA/puntero táctil; 4 idiomas completos; Google nativo con MFA/step-up staff obligatorio.
- **App Android:** `MuzicMania`; hub y login arreglados (invitado siempre a login al reiniciar, chip de login visible); Recordarme, MFA/OTP, passkeys, Google con fallback web y flujo ELEV-; updater con DownloadManager/polling/persistencia/fallback; ajustes con iconos, login, borrar caché y datos; 4 idiomas. Sin nueva build APK (sigue 1.0.2-beta).

### Offline, grabación HOLD y paquetes de skins con paletas

- **Offline:** hub/menús/vistas de `splash/local/` rediseñados a la estética de `/play` (tokens claro/oscuro, responsive, cards y ecualizador), sin peticiones de red.
- **Editor:** grabación de HOLD ≥0.5 s (keydown inicia, keyup decide TAP/HOLD; flush al pausar/detener) y se puede iniciar otra flecha al soltar.
- **Skins:** arrow+tail como paquetes independientes (41 packs y 41 estelas, precio menor que la suma, compra del faltante), +50 labels, +50 marcos, +16 flechas/estelas; estelas auto-otorgadas a dueños previos; 4 paletas máx. por usuario con cuentagotas/sliders/extracción y loadout por tecla; APIs `skin-style` y `skin-packages`.

---

## 26 de Diciembre, 2026

### Sistema de temporadas mensuales, pase, eventos y moneda estacional

- **Temporadas:** 12 temporadas mensuales UTC con configuración central (`src/lib/seasons.ts`), moneda, paleta, decoración, promo code automático, 6 artículos exclusivos, 6 misiones y evento singleplayer con canción/chart/arte nuevos (`content/music/albums/seasonal_events/`, 12 charts y assets en CDN).
- **Pase:** Gratis (cada 2 niveles) y Premium (todos los niveles) 0–100; XP de temporada en `season_progress`, histórico en `profiles.historical_xp/level`; reclamos validados en servidor; perfil con nivel/XP actual, récord e histórico de monedas.
- **Evento y Librería:** evento actual primero, próximos y pasados; completar el evento en su temporada otorga recompensas + 2 artículos aleatorios y desbloquea el nivel en la Librería para siempre (bloqueado con tag de evento si no se completó).
- **Economía estacional:** moneda por temporada con ledger idempotente; misiones con monedas; tienda de temporada con pestañas Temporada/Convertir y compra en Beatz o moneda; paquetes `season_coins` por NOWPayments más baratos que Beatz; conversión 1 moneda = 5/2 Beatz.
- **Promocodes, noticias y decoraciones:** códigos `<PREFIJO><año>` automáticos con flag en devcon; anuncios en notificaciones, carrusel de noticias, eventos, changelog y home; decoraciones globales y accesorios de logo en web y launcher con toggles en hub/opciones/cuenta/launcher; branding de evento en Information; disclaimer estacional.
- **Logros y leaderboard:** 5 badges progresivos de temporada y filtro XP/nivel actual vs histórico.
- **Migración:** `services/supabase/migrations/20261226000005_muzicmania_season_system.sql`. **Validación:** `pnpm typecheck`, ESLint, `build:vinext`, E2E de API (57/60 con 3 expectativas del script corregidas) y Playwright público/con sesión OK; datos temporales limpiados. Documento: `SEASON_SYSTEM.md`.

### Cosméticos de tienda, booster x2 EXP y editor profesional Rhythmor

- **Twangies ampliada:** 10 skins nuevas de flechas (16 en total), 9 skins nuevas de partículas (aurora y 8 más, 10 en total), 20 marcos de perfil premium y 20 títulos comprables; 3 potenciadores x2 EXP (30 min, 2 h, 8 h) acumulables. Catálogo activo: 70 objetos.
- **Equipar marcos y títulos:** desde la tienda, el inventario, el modal de personalización del perfil y `/settings/profile`; validación de propiedad en servidor y sincronización con `profiles.profile_frame`/`equipped_title`; el perfil público muestra el título equipado.
- **Boosters x2 EXP:** activación desde el inventario con contador/estado activo; `submit_game_score_as` duplica la Ivoryexp ganada mientras esté vigente y `/api/scores/submit` informa la XP obtenida y el multiplicador.
- **Editor Rhythmor profesional:** barra de archivo/proyecto tipo escritorio (nuevo, abrir archivo exacto, proyectos del usuario, guardar/copia en nube, guardar en PC `.melodevyl.json`, deshacer/rehacer, playtest, publicar), centro Preview → Editor, herramientas de dibujo y elementos gráficos, capas/z-index, keyframes y timelines de flechas y eventos; cada flecha admite eventos exactos al acertar/fallar; complejidades con snap y generador base; tema del usuario aplicado al editor.
- **Filtros NSFW/gore:** detección en vivo y bloqueo servidor (títulos, descripciones, tags, textos de elementos y eventos) con `content_blocked`; el chart rico (eventos, elementos, keyframes, triggers) se valida y persiste, y el juego reproduce los eventos del nivel.
- **Migración:** `services/supabase/migrations/20261226000004_muzicmania_cosmetics_xp_booster.sql` aplicada en Supabase. **Validación:** `pnpm typecheck`, `eslint`, `build:vinext`, SQL transaccional, E2E de API y Playwright OK; datos de prueba limpiados. Sin commit/push; `TODO.md` intacto.

### Automod, chat temporal de salas y archivo atemporal de chats

- **Chat de sala estilo grupo:** el chat multijugador de las salas se rediseñó como conversación de grupo temporal (integrantes/cupo del modo, burbujas, separadores, mensajes de sistema centrados); al cerrar la sala desaparece para los jugadores y queda archivado.
- **Archivo de chats:** `muzicmania.chat_message_archive` con trigger en `chat_messages` para todos los scopes (`global`, `room`, `group`, `dm`, `blog`) y todos los mensajes, incluidos borrados/cierre de salas/grupos/usuarios; `chat_messages` soporta `message_type='system'` y `metadata`.
- **Bot Automod:** cuenta bot `automod`, listas multilingües, normalización anti-evasión, censura aleatoria `!$#%&*?@`, bloqueo de enlaces prohibidos, escalada aviso/censura → mute por chat → expulsión de sala → ban temporal/permanente → eliminación de cuenta, notificaciones + mensajes centrados + estado de cuenta + apelaciones; umbral de denuncias activa sanciones temporales automáticas.
- **Filtros:** perfiles (nombres, bio, enlaces), registro, avatares/banners (validación + re-codificación `sharp`), grupos y niveles (crear/editar/publicar).
- **Staff/devcon:** `ModerationPanel` en Soporte → Panel staff, acciones nuevas en perfil y `/api/moderation/action`, API `/api/moderation/automod`, y comandos `automod`/`archive`/`moderate` en `scripts/supportcon.js`.
- **Legal:** reglas, directrices, términos y política de privacidad actualizados.
- Overlay `MultiplayerGameChat` para usar el chat de sala durante la partida (mismo `/api/chat?scope=room`, Automod y archivo).
- Migración `20261226000002_muzicmania_automod_chat_archive.sql` aplicada; `tsc --noEmit`, `eslint` y `build:vinext` OK; prueba real de Automod con usuario temporal y limpieza.

### Álbum Prism Overture, temas de stage y charts por complejidad

- **Prism Overture (segundo album):** 12 pistas originales para hub, solo, local, multijugador, Rhythmor, Twangies, eventos, historia, pausa, opciones, resultados y game over; carpetas oficiales con mp3/ogg/opus, cover/banner PNG+WebP, disc.svg, about/license/playlist y JSON; masterizadas con el motor local `tools/music-ai/generate-prism-overture.js`; CDN actualizado.
- **Stages con identidad propia:** cada modo de selección de niveles tiene gradiente de logotipo (colores y dirección propios), fondo único (degradado/patrón/orbes/marcas de agua) y pista del nuevo álbum; pausa y menú de opciones tienen música propia; el reproductor global cambia de pista con fallback de formatos.
- **Rechart y complejidad:** 16 pistas × 3 JSON (`easy`, `normal`, `hard`) en `src/data/levels/charts`, generados desde onsets reales del audio con holds; duraciones reales de Genesis Neon corregidas; `handleStartGame` conserva `endTime`; switch Fácil/Normal/Difícil en la tarjeta del track con conteo de flechas/holds; `getLevel` carga el JSON por complejidad.
- Validado: `tsc --noEmit`, `eslint`, `build:vinext`; CDN 200.

### Perfiles oficiales, cuentas bot y variantes de marca

- **Cuentas:** perfiles desarrollados en los 4 schemas para `@ciszunetwork`, `@ciszubot`, `@muzicmania`, `@ciszukoantony`, `@anticheat`/`@muzicmania_anticheat` y `@automod`; avatares desde el CDN, bios de autopromoción y tags `official`/`anticheat`/`automod` + `cc` del owner. `@ciszukoantony` conserva perfil completo; los bots tienen perfil básico.
- **Tags/roles:** rol `bot` para las 5 cuentas bot en las 4 webs, `owner` para `@ciszukoantony`; metadata `account_type=bot`/`bot_category`; `/api/profile/tags` de las 4 webs admite los nuevos tags públicos.
- **Restricciones bot:** migración `20261226000003_muzicmania_bot_account_guards.sql` (helper `public.is_bot_account`, triggers en follows/friends/reports/social_reports/chat DM/grupos/badges/favoritos, limpieza de interacciones y stats) + guardas `bot_account_restricted` en APIs de MuzicMania y UI de perfil/PublicProfileView; las cuentas de testing no se marcan como bot.
- **Marca:** set de variantes de MuzicMania (isotipo y logotipo invertido, monocromo y combinaciones z/c, `.ai/.svg/.png/.webp` + samples con fondo) y de Ciszubot (logotipo + samples; personajes IA anticheat/automod en PNG/WebP y círculo). Originales sin modificar; variantes subidas al CDN.
- **Docs:** `BRAND_PLAN.md` de MuzicMania y Ciszubot actualizados (nomenclatura, archivos, prompts IA) y `security/docs/ACCOUNT_SYSTEM.md` ampliado con el régimen de bots/tags.
- Validado: `tsc --noEmit` (ui + 4 webs), `eslint`, `build:vinext` (4 webs), pruebas SQL de triggers y CDN 200.

---

## 10 de Noviembre, 2026

### Documentación legal, anticheat y reglas de contenido

- **Legal**: reescritos los términos, la política de privacidad, las directrices, las reglas y la licencia de MuzicMania para reflejar Beatz/NOWPayments, compras 18+, reembolsos y retiros con revisión manual, promociones, notificaciones, CISZU ID/OAuth, datos del anticheat y retención.
- **Contenido de usuario**: nuevas reglas para subida de niveles/charts, límites técnicos, fotos de perfil (JPEG/PNG/WebP ≤5 MB), canciones con copyright y reclamaciones de titularidad.
- **Anticheat**: sección de transparencia en `/information` y `/about`; se aclaró que el análisis es servidor-side, no instala drivers de kernel ni escanea archivos/procesos, y que las sanciones automáticas se apelan con revisión humana.
- **Navegación legal**: componente compartido en `/terms`, `/policy`, `/guidelines`, `/rules` y `/license`; fechas y metadatos del portal actualizados al 10 nov 2026.
- **Auditoría documental**: fechas de revisión refrescadas en la documentación de MuzicMania, Ciszu Network, Ciszubot y CiszukoAntony.

## 9 de Noviembre, 2026

### Launcher, notificaciones, rangos y finanzas

- **Launcher**: auto-instalación de updates con cuenta atrás, toast nativo al finalizar, botón manual de anclaje a taskbar y navegación de sesión CISZU ID.
- **Release**: `muzicmania-v2.1.1` publicado para Windows 10/11; instalador NSIS 2.3.1 y desinstalador 2.1.0.
- **Economía y perfiles**: facturación en `/profile/billing`, reembolsos/retiros como solicitudes, códigos promocionales, regalos, rangos y badges, leaderboard por periodos.
- **Notificaciones**: campana, página `/notifications`, amistades y avisos automáticos de logros, sanciones y comercio.
- **STAFFCON**: bandeja `MUZICMANIA FINANZAS` con acceso restringido; devcon retiró la opción.

## 31 de Enero, 2026

### Reparacion Masiva de Encoding UTF-8
- **Problema Critico**: Los archivos HTML mostraban caracteres corruptos (mojibake) al ejecutar en localhost.
- **Causa**: Archivos guardados con BOM UTF-8 interpretados incorrectamente multiples veces.
- **Solucion Implementada**:
  - Se crearon backups de los 17 archivos HTML.
  - Se desarrollaron scripts de reparacion (`repair_scripts/fix_encoding_final.py`).
  - Se repararon **todos los 17 archivos HTML** del proyecto.
- **Verificacion**: Se confirmo que no quedan patrones de encoding corrupto en ningun archivo.

### Refactorizacion de Navegacion y Quick Dock
- **Quick Access Dock**: Sistema unificado de accesos rapidos para paginas de informacion inyectado via `layout.js`.
- **Navegacion**: Reordenacion de menus siguiendo una jerarquia logica de secciones.

---

## 1 de Febrero, 2026

### Refinamiento de Layout y Escala (Optimizacion de Zoom)
- **Alineacion Horizontal de Identidad**: Logo y titulo ahora residen en una disposicion horizontal, creando una marca unificada y ahorrando espacio vertical critico.
- **Optimizacion Radical de Escala (Zoom 100%)**:
    - Ajustado el tamano del logo a **150px**.
    - Reduccion de paddings del Hero a **3.5rem** (Superior) y **7rem** (Inferior).
    - Titulo reescalado con `clamp` mas compacto para asegurar visibilidad total "Above the Fold".
- **Scroll Indicator Circular**: Implementado icono de desplazamiento con un **contorno circular neon** y mayor separacion vertical.

### Home Hero y Acceso Directo a Juego
- Hero ahora con enlace directo a `/play` con boton "ACCEDER AL JUEGO".
- Animaciones de entrada en el Hero con Framer Motion.

---

## 3 de Febrero, 2026

### Paleta de Colores Neon y Saturacion Global
- **Aumento de Saturacion**: Incremento de saturacion en todos los elementos clave de la UI con colores mas vivos:
  - `#00D4FF` (Neon Cyan) -> `#00E5FF`
  - `#FF006E` (Neon Pink) -> `#FF007F`
  - `#7000FF` (Neon Purple) -> `#8A2BE2`
  - `#00FF88` (Neon Green) -> `#00FFA3`
- **Ajuste de Brillo**: Se elevaron los valores de brillo en fondos, bordes, sombras y gradientes.
- **Mejora de Contraste**: Botones, tarjetas y textos criticos recibieron mayor peso visual y contraste contra fondos oscuros.

---

## 5 de Febrero, 2026

### Arquitectura de Layout y Navegacion
- **MainLayout**: Implementado layout unificado para el Home y paginas secundarias.
- **Navbar**: Barra de navegacion responsiva con menu movil.
- **Footer**: Pie de pagina con enlaces a redes sociales y licencias.
- **QuickDocks**: Componente de docks de acceso rapido implementado.

---

## 22 de Mayo, 2026

### Migracion Total a Next.js 15
- **Migracion**: Proyecto migrado de HTML/CSS/JS vanilla a Next.js 15 con App Router.
- **TypeScript**: Todos los archivos migrados a TypeScript estricto.
- **Tailwind**: Sistema de estilos migrado a Tailwind CSS v4.
- **Componentes**: Arquitectura de componentes basada en Atomic Design.

---

## 23 de Mayo, 2026

### Integracion Tauri y Build de Escritorio
- **Tauri**: Integracion de Tauri 2 para builds nativos de Windows.
- **Build**: Primer build exitoso de instalador MSI/NSIS.
- **Iconos**: Personalizacion de iconos del instalador con isotipo de MuzicMania.

### Correcciones CI/CD
- **Vercel**: Fix header X-Frame-Options para preview en dashboard.
- **Audio**: Fix AudioContext para politicas de autoplay en navegadores.
- **UI**: Fix desbordamiento de logotipo en pagina de informacion.

---

## 29 de Julio, 2026

### CDN Unificado y Seguridad de Base de Datos
- **@ciszunetwork/cdn**: Integrado `resolveIcon()` y `AssetResolver` en el website.
- **Iconos**: `utils/icons.ts` reescrito como adapter thin que llama a `resolveIcon()`.
- **Hook**: `hooks/useIcon.ts` renombrado a `.tsx` con import React para build correcto.
- **Changelog visual**: Añadida entrada `PATCH V2.4.0` con los cambios CDN/DB/seguridad.
- **Supabase**: Migraciones 08-10 aplicadas con fixes de seguridad y performance.
- **Build**: Lint pasa correctamente.

---

## 10 de Junio, 2026

### Correcciones Tauri y Descargas
- **Centro de Descargas**: Se elimino Windows 11 x86 de AVAILABLE (no compilado). El overlay de descarga ahora muestra "HAZ CLIC EN CUALQUIER PARTE PARA CERRAR". Se elimino el toast rojo duplicado.
- **Metadatos de Instalador**: Se agrego Ciszu Network como publisher y Ciszuko Antony como autor en configuracion de Tauri. Cargo.toml actualizado.
- **Titlebar**: Se agrego manejo de errores (try/catch) a los botones de min/max/close. La barra ahora siempre esta visible al tope de la ventana via MainLayout.
- **Bloqueo de Atajos**: Se agrego bloqueo de F3, F5, F11, F12, Ctrl+P, Ctrl+S, Ctrl+U, menu contextual y arrastre de imagenes en DesktopGuard.
- **Audio del Menu**: Se corrigio la reanudacion de la musica global al volver al menu despues de una partida. Tambien se reanuda al abortar partida.
- **Licencias**: Actualizadas LICENSE.txt del instalador y root LICENSE con Ciszu Network.
- **BUILD.bat**: Se creo script de build automatizado para Windows.

_Última revisión: 2027-01-02._ Relacionado: `PROJECT_STATE.md`, `CHANGELOG_SYSTEM.md`.
