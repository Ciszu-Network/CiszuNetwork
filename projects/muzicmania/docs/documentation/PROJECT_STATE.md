# Estado del Proyecto MuzicMania 2.1.1 (Next.js Edition)

**Última actualización:** 2026-12-20
**Autor y Propietario:** Ciszuko Antony (Francisco Garcia)
**Stack:** Next.js 15 + TypeScript + Tailwind CSS v4 + Supabase + Tauri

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
