# LAUNCHER_SYSTEM — Launcher reutilizable de escritorio (Ciszu Network)

Versión: 1.2.2
Actualización: 2026-12-30
Identificador: LAUNCHER_SYSTEM_V1.2.2_2026_12_30_ciszunetwork

> **Definición**: sistema oficial del launcher de escritorio de Ciszu Network: splash,
> actualización, tutorial, login, hub, offline, configuración, bandeja y cierre, reutilizable
> para cualquier producto.

---

## 1. Propósito

El launcher es la primera experiencia de escritorio del producto. No es una web envuelta:
gestiona actualizaciones, sesión, conexión, modo offline, configuración local, bandeja y
cierre. Este documento define el **modelo reutilizable** y la implementación de referencia.

Implementación canónica:

- `projects/ciszugames/muzicmania/launcher/src-tauri/splash/index.html`
- `projects/ciszugames/muzicmania/launcher/src-tauri/splash/launcher.js`
- `projects/ciszugames/muzicmania/launcher/src-tauri/splash/launcher.css`
- `projects/ciszugames/muzicmania/launcher/src-tauri/splash/offline.html`
- `projects/ciszugames/muzicmania/launcher/src-tauri/splash/offline-game.html`
- `projects/ciszugames/muzicmania/launcher/src-tauri/src/main.rs`

Plantilla:

- `shared/templates/desktop-shell/`
- `pnpm shell:new --kind launcher`

## 2. Vistas del launcher

| Vista | Contenido | Acción principal |
|---|---|---|
| Splash | Logo, versión, estado, progreso | Leer configuración y sesión |
| Update | Comprobación, notas, descarga | Actualizar o continuar |
| Tutorial | Pasos de bienvenida | Entrar al hub |
| Login | CISZU ID o invitado | Abrir login oficial |
| Hub | Cuenta, estado, juego, comunidad, ayuda | Jugar online/offline |
| Configuración | Modal centrado (idioma, tema, arranque, updates, telemetría) | Guardar preferencias |
| Notificaciones | Bandeja de la barra de ventana: cuenta online + locales + logs | Buscar, filtrar, ordenar, marcar, borrar |
| Offline | Shell local con hub, modos, ajustes y editor | Volver al menú / Jugar |
| Offline game | Juego local | Jugar pistas |
| Close dialog | Cerrar a bandeja o salir | Recordar elección |
| Update chip | Icono de actualización en la barra | Abrir el actualizador existente |

## 3. Flujo de arranque

```text
Splash
  → leer settings + sesión
  → comprobar actualización (servidores de update independientes; prueba red siempre)
  → comprobar conexión con el servicio de juego (con fallback a Worker si la fachada falla)
  → tutorial (primer inicio)
  → login (si online y no hay sesión)
  → hub
```

- El chequeo de actualización se ejecuta **antes** de decidir online/offline: aunque el servicio de juego no responda, la política firmada se consulta por red y solo cae a caché/embebida si la red de updates falla (corregido el 27 dic 2026). `checkOnline` prueba el `API_BASE` activo y el Worker oficial como respaldo.
- Si `?offline=1`, se salta la comprobación de red y se abre el hub con sesión invitado.
- Si hay sesión recordada, no se pide login de nuevo.
- Si el servidor responde fuera del rango 2xx/3xx, el estado es offline.
- El hub debe seguir disponible sin conexión.

## 4. Hub

El hub contiene:

- Cabecera: logo, configuración, estado online/offline, cuenta.
- Hero: logotipo oficial, bienvenida, Jugar online, Jugar offline, Reintentar conexión.
- Cuenta: nombre, sesión, iniciar sesión, perfil, cerrar sesión.
- Launcher: acceso a configuración y actualizaciones.
- Comunidad: Discord, YouTube, Instagram, TikTok, X, GitHub.
- Ayuda: soporte, changelog, descarga, WhatsApp, Ciszu Network.
- Estado de sesión: nota y botón de actualizar estado.
- Footer: isotipo, copyright, enlace a Ciszuko Antony, derechos.

### 4.1 Estado online/offline

- Online: punto verde.
- Offline: punto rojo con parpadeo lento.
- Offline no elimina la sesión local ni los datos del hub.
- “Reintentar conexión” vuelve a consultar el servicio.
- “Actualizar estado” debe:
  1. Consultar conexión.
  2. Si no hay conexión, mantenerse offline y mostrar error.
  3. Si hay conexión y no hay sesión, abrir login.
  4. Si hay sesión, continuar al hub/juego.

### 4.2 Cuenta y menú de usuario

- La barra muestra el avatar y el nombre: `GuestXXXXXX` para invitados y `display_name` para
  cuentas online.
- Click en la cuenta abre un menú contextual:
  - Offline: configuración del launcher y “Actualizar conexión”.
  - Online: configuración del launcher, configuración de cuenta y cerrar sesión; si es invitado,
    además “Iniciar sesión”.
- El invitado conserva una numeración local persistente (`Guest` + 6 dígitos) y la web la recibe
  por `?guest=` para que `/play` use el mismo nombre. Nunca se muestra “Invitado” genérico si ya
  existe un nombre local.

### 4.3 Notificaciones y logs

- La barra de ventana incluye una campana con contador de no leídas y un icono de actualización
  cuando hay una versión nueva.
- Fuentes de notificaciones:
  - **Cuenta online**: `GET/PATCH /api/launcher/notifications`, autenticado con un token de
    alcance limitado (solo leer/marcar notificaciones). Nunca se transporta el `access_token`
    de Supabase.
  - **Locales**: eventos del launcher (offline, errores, actualizaciones, cuenta) persistidos en
    `localStorage`.
  - **Logs**: errores y avisos del archivo `launcher.log` se convierten en notificaciones; el
    filtro “Logs” permite ver el historial completo.
- Controles: búsqueda, filtro por tipo/estado, orden recientes/antiguas, marcar visto, leer todo,
  borrar notificaciones y borrar logs.
- El chequeo silencioso de actualizaciones corre cada 60 s cuando hay red, independientemente del
  modo online/offline del hub. Si hay versión nueva, crea una notificación y muestra el icono de
  actualización; al pulsarlo se abre el flujo de autoactualización existente.

### 4.4 Logs locales y detección de fallos

- `launcher.log` (junto a `desktop_settings.json`) registra arranque, cierre, errores, pánicos,
  navegación y eventos de red.
- Un hilo de Rust comprueba el heartbeat del webview cada 15 s; si no responde en 120 s escribe
  `hang_detected`.
- Al arrancar, si la última línea del log no es un cierre limpio, escribe
  `previous_session_unclean` y lo muestra como aviso en la bandeja.
- Rotación automática al superar 2 MB (conserva las últimas 1.500 líneas).

### 4.5 Botones

- Jugar online: solo si hay conexión.
- Jugar offline: siempre disponible.
- Reintentar conexión: visible en offline.
- Actualizar estado: siempre en el hub.
- Todos con icono y estado de carga.

### 4.6 Splash, hub y paridad visual con `/play` (2.5.1)

- Splash con isotipo + logotipo oficiales, animación de flotación/pulso, parpadeo del estado y
  aviso de “Soporte por tardanza” tras 15 s sin respuesta.
- Barra de ventana con isotipo y logotipo; se elimina el bloque duplicado “Launcher · BETA” del hub.
- Hub centrado: logotipo lockup, acciones de juego apiladas verticalmente, fondo animado (orbes,
  rejilla y notas), tarjeta de cuenta con marco de avatar y tarjeta de últimos cambios.
- Campana de notificaciones junto a Configuración y sección de preferencias de notificaciones
  (no molestar, sonidos, correo, autoeliminación y tipos capturados).
- Fuentes oficiales Exo 2 y Rajdhani empaquetadas en el launcher.
- Shell offline alineado con `/play`: sidebar de modos/opciones, previsualización central al
  hover, perfil arriba a la izquierda, changelog arriba a la derecha, panel social, now playing y
  quickdocks de tema/idioma en la barra inferior.
- Motor local alineado con `useGameEngine`: mismo generador de chart/semilla, ventanas de juicio,
  puntuación, vida, KPS, precisión, holds, minas, HUD y pausa con cuenta atrás y auto-pausa.

## 5. Configuración

La configuración se muestra en un **modal centrado**, no en una tarjeta del hub.

Opciones:

- Idioma (con banderas y todos los idiomas oficiales).
- Iniciar con Windows.
- Comportamiento al cerrar: preguntar, mantener en segundo plano o cerrar completamente.
- Actualizaciones automáticas.
- Confirmar enlaces externos.
- Buscar actualización.
- Anclar a taskbar.
- Reiniciar launcher.
- Ayuda.

### 5.1 Idioma

- El selector muestra bandera + nombre.
- Los 18 idiomas oficiales deben estar disponibles.
- La preferencia se guarda en `desktop_settings.json`.
- Al cambiar idioma se muestra un modal:
  - **Reiniciar ahora** (recomendado).
  - **Cancelar cambio**.
  - **Continuar sin reiniciar** (no recomendado).
- Si se continúa sin reiniciar, algunos textos dinámicos pueden quedar en el idioma anterior.
- El idioma no debe cambiar a mitad de una partida o instalación.

### 5.2 Inicio con Windows

- Escribe una entrada `MuzicMania` en `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`.
- El desinstalador la elimina.
- Debe ser configurable por el usuario.

### 5.3 Cierre

- La ventana usa **decoración personalizada** (`decorations(false)`), sin la barra clásica de Windows.
- La barra superior incluye logo, botón **HUB**, configuración global, minimizar, maximizar y cerrar.
- El botón HUB vuelve al hub desde offline, juego offline, login o tutorial; configuración abre el modal global.
- **Cierre seguro**: `CloseRequested` previene la ventana antes de tocar el webview hijo, oculta el juego y muestra el diálogo; el cierre real corre fuera del hilo de la UI. Alt+F4 muestra siempre la advertencia y el juego se restaura al cancelar.
- **Atajos**: Alt+F1 minimizar, Alt+F2 HUB, Alt+F3 maximizar, Alt+F4 cerrar, Alt+F5 notificaciones, Alt+F6 actualizar, Alt+F7 perfil, Alt+F8 descargas, Alt+F9 tema; Ctrl+Shift+H/Q/N/M/X. En el juego se inyectan los seguros (F1–F4, F7, F8) y se enrutan por `on_navigation`.
- **Modo Juego / Modo Web**: la web expone `#muzic=game|web`; la titlebar cambia a una barra de navegación de solo lectura con URL, atrás, refrescar, copiar y abrir en el navegador. `window.__MUZIC_LAUNCHER__` marca el webview real; un navegador normal con `?launcher=1` solo conserva la marca de entrada.
- El arrastre se realiza con `data-tauri-drag-region` y doble clic maximiza/restaura.
- La X no cierra el proceso directamente.
- Muestra un modal con:
  - Mantener en segundo plano.
  - Cerrar completamente.
  - Cancelar.
  - Recordar mi elección.
- Si el usuario elige recordar, la próxima X usa la acción elegida.
- El menú de bandeja ofrece:
  - Abrir MuzicMania.
  - Información.
  - Salir completamente.

## 6. Sesión y autenticación

- CISZU ID es el proveedor de identidad.
- El launcher abre una ventana de login externa y espera la sesión.
- La sesión se guarda en `launcher_session.json` sin tokens ni email.
- Invitado local: sesión sin cuenta online.
- “Actualizar estado” puede abrir login si hay conexión y no hay sesión.
- Cerrar sesión limpia los datos de navegación del WebView.

## 7. Update

- Comprueba GitHub Releases.
- No debe bloquear el hub indefinidamente.
- Si falla la red, ofrece reintentar u omitir.
- Si hay actualización:
  1. Descargar el setup.
  2. Mostrar notas y progreso.
  3. Instalar con permisos.
  4. Relanzar el launcher.
- El update del launcher es distinto del update del instalador: el primero actualiza la
  app; el segundo actualiza los archivos instalados sin desinstalar.

## 8. Offline

El modo offline vive dentro del mismo shell del launcher, no en una página separada:

- `Jugar offline` abre la vista offline.
- `Volver al menú` regresa al hub sin recargar la ventana.
- `Jugar offline` carga el juego local en un iframe; no hay fetch ni servicios externos.
- La barra de título permanece visible, con HUB y configuración global.
- La X sigue mostrando el modal de cierre y nunca deja la ventana bloqueada.
- El juego offline es una **beta local**: cuatro pistas, charts generados, mejores puntajes locales y modos online desactivados. El sistema de niveles completo queda pendiente.

- Se activa al pulsar “Jugar offline” o al abrir `?offline=1`.
- La pantalla intermedia debe indicar que no hay conexión.
- Botones:
  - **Volver al menú**: regresa al hub en modo offline.
  - **Jugar**: abre el juego offline.
- Si `launcher_offline_game` falla, la navegación a la pantalla de juego debe continuar.
- No usar `alert()` para errores offline.
- El juego offline debe cargar pistas locales y guardar mejores puntajes locales.

## 9. Ventana y diseño

- Tema oscuro, cian/rosa/morado, Geomanist/Segoe UI.
- Logotipo oficial en el hero, no solo texto.
- Footer con isotipo y copyright.
- Iconos de línea para acciones; iconos de marca para redes.
- Hover, cursor pointer, foco visible y animaciones suaves.
- Responsive: 520 px, 900 px y 1280 px como mínimo.
- El hub se maximiza; splash/update usan ventana compacta centrada.
- Selects personalizados; no usar el estilo nativo del navegador para el idioma.

## 10. Bandeja y ventanas

- `launcher_hide` oculta la ventana.
- `launcher_close` cierra completamente.
- `launcher_restart` relanza y sale.
- La bandeja debe mantenerse aunque la ventana esté oculta.
- El icono debe tener tooltip y menú contextual.
- Al abrir desde la bandeja: mostrar, restaurar y enfocar.

## 11. Contrato de comandos

| Comando | Uso |
|---|---|
| `launcher_boot` | Versión, primer inicio, sesión y settings |
| `launcher_log` | Escribir una entrada en el log local |
| `launcher_logs_read` | Leer las últimas entradas del log |
| `launcher_logs_clear` | Borrar el log local |
| `launcher_heartbeat` | Señal de vida del webview |
| `launcher_notifications` | Leer notificaciones de la cuenta (token de alcance limitado) |
| `launcher_notifications_read` | Marcar notificaciones como leídas |
| `offline_back_to_hub` | Volver al hub desde el shell offline |
| `launcher_session` | Leer sesión |
| `launcher_guest` | Crear invitado |
| `launcher_logout` | Cerrar sesión |
| `launcher_open_login` | Abrir login |
| `launcher_ready` | Abrir experiencia online |
| `launcher_offline_game` | Preparar ventana offline |
| `offline_game_close` | Cerrar juego offline |
| `launcher_show_hub` | Maximizar hub |
| `launcher_show_small` | Ventana compacta |
| `launcher_pin_taskbar` | Anclar |
| `launcher_check_update` | Comprobar versión |
| `launcher_start_update` | Descargar |
| `launcher_update_progress` | Progreso |
| `launcher_apply_update` | Aplicar y salir |
| `launcher_hide` | Bandeja |
| `launcher_close` | Salir |
| `launcher_restart` | Reiniciar |
| `set_launch_on_startup` | Autostart |

## 12. Configuración persistida

`desktop_settings.json`:

```json
{
  "close_confirm": true,
  "link_confirm": true,
  "auto_update": true,
  "tutorial_done": false,
  "language": "1034",
  "theme": "light",
  "launch_on_startup": false,
  "close_action": "ask"
}
```

- `language` usa el código numérico.
- `theme` acepta `light` (por defecto) o `dark`; se aplica al instante en launcher, splashes y shell local.
- `close_action` acepta `ask`, `background` o `exit`.
- El `launcher_session.json` puede guardar un token de notificaciones de alcance limitado; nunca el
  `access_token`/`refresh_token` de Supabase ni emails.
- Nunca guardar tokens de acceso completos, emails ni secretos.

## 13. Plantilla

```powershell
pnpm shell:new --target projects/ciszubot/launcher-shell --config .\ciszubot.shell.json --kind launcher
```

El generador copia `index.html`, `launcher.js`, `launcher.css`, `offline.html`,
`offline-game.*`, `logo.svg` y `flags/` desde la referencia canónica. No copia música,
contenido ni binarios.

Después de generar:

- [ ] Cambiar logo/iconos.
- [ ] Cambiar nombre, URLs, redes y marca.
- [ ] Adaptar los comandos Rust.
- [ ] Configurar auth y update.
- [ ] Revisar offline y pistas.
- [ ] Traducir todos los textos del producto.
- [ ] Probar bandeja y cierre.

## 14. Pruebas del launcher

- [ ] Arranque en limpio y con sesión recordada.
- [ ] Update disponible / no disponible / sin red.
- [ ] Tutorial de primer inicio.
- [ ] Login real y cancelado.
- [ ] Invitado offline.
- [ ] Hub online y offline.
- [ ] Botón Actualizar estado con y sin sesión.
- [ ] Configuración: idioma, autostart, cierre, update, enlaces.
- [ ] Cambio de idioma y reinicio.
- [ ] Bandeja: abrir, ocultar, salir.
- [ ] X con recordar activado.
- [ ] Offline: volver al menú y jugar.
- [ ] Responsive 520/900/1280.
- [ ] Sin errores en consola ni `alert`/`confirm`.

## 15. Relación con otros documentos

- `DESKTOP_SHELL_SYSTEM.md`: contrato general del shell.
- `INSTALLERS_SYSTEM.md`: instalación, NSIS y releases.
- `AUTH_SYSTEM.md`: autenticación.
- `FEATURE_FLAGS_SYSTEM.md`: flags del producto.
- `FRONTEND_SYSTEM.md`: UI y componentes.
- `ERRORS_SYSTEM.md`: captura de errores.

---

## 16. Resumen ejecutivo

El launcher oficial de Ciszu Network es un shell reutilizable con splash, update, tutorial,
login, hub, offline, configuración modal, idiomas con banderas, bandeja y cierre controlado.
MuzicMania es la referencia canónica; cualquier producto nuevo parte de
`shared/templates/desktop-shell` y solo cambia marca, acciones y adaptadores.

## 17. Versionado, canales y comparación de builds

Desde el 27 dic 2026 la versión de referencia es **launcher 2.6.43**, juego **2.1.1** y canal
**beta** (release `launcher-v2.6.43-beta` publicada con paquetes Linux RPM/DEB, espejo CDN y manifiesto firmado; el build Windows de referencia sigue siendo 2.6.41 hasta su compilación en CI). Incluye el logotipo estacional en launcher y web, la página de retorno OAuth con isotipo real y cierre automático, y el arreglo GTK Fixed de las webviews apiladas en Linux. La fuente única es `projects/ciszugames/muzicmania/launcher/build.config.json`; `build.rs` la
inyecta en Rust y `build-installer.ps1` genera `splash/build-info.js`, archiva los setups y
actualiza el registro de descargas.

- **Prioridad de versión**: primero launcher; `gameVersion` es secundaria y describe el
  paquete offline. Una build nueva del launcher puede mantener la misma versión de juego.
- **Canales**: `beta` es el público actual, `release` el canal estable futuro y `testing`
  solo builds debug/dev. `alpha` está deprecado y no debe publicarse.
- **Contrato**: launcher y setup comparten `launcherVersion`; el nombre del artefacto incluye
  `Game-v<game>`, `Launcher-v<launcher>`, canal y OS.
- **Hub**: compara la versión instalada (`version.txt`) con la del setup. Igual = al día;
  instalada menor = recomendar update/reinstall; instalada mayor = advertir y **bloquear
  reinstall**. Nunca se degrada una instalación.
- **Updater**: distingue error de red (recomendar setup local), release del repositorio más
  nueva (descargar) y versión local más reciente que la publicada (avisar, no descargar). El
  botón degradado apunta siempre a la versión más nueva; las demás opciones son botones
  visibles y Cerrar usa énfasis rojo. El espejo CDN usa `path` del manifiesto
  (`windows/x64/...`), no `os` (`windows10/...`).
- **Instalador**: al abrir el hub cierra solo procesos `muzicmania.exe` sin
  `--installer`/`--uninstaller`; el hub es el mismo binario y debe sobrevivir.
- **UI**: titlebar propia con isotipo, tag de canal y estado/cuenta; el hub no repite el logo
  grande ni el botón de configuración. Los setups usan la misma barra compacta con idioma.
- **Changelog**: cada build apunta a su URL real (`changelogUrl`) y el tag de release
  (`releaseTag`) se usa para los assets de GitHub.

### 17.1 Primer inicio, bienvenida y login

En el primer arranque (sin `tutorial_done`) el launcher muestra una vista exclusiva de
bienvenida, después el tutorial guiado y finalmente el acceso CISZU ID antes del hub. El login
del launcher reutiliza `/login?launcher=1`: soporta OAuth, recuperación, 2FA, CAPTCHA, soporte y
`Recordarme`; el registro se oculta en modo launcher. El check de política se ejecuta antes de
esta secuencia para no permitir saltarse un bloqueo obligatorio.

La sesión se guarda en `launcher_session.json` solo si `remember=true`. Si el usuario no marca
Recordarme, la sesión vive durante la ejecución actual y se elimina al cerrar. El invitado
automático se usa cuando no hay conexión y también puede elegirse con “Continuar como invitado”
en la pantalla de login. El hub muestra “BIENVENIDO A MUZICMANIA · ¿PRIMERA VEZ?” durante la
primera sesión y cambia a “BIENVENIDO DE VUELTA” en las siguientes.

El invitado lleva numeración local persistente (`Guest` + 6 dígitos). El launcher la pasa a
`/play?guest=GuestXXXXXX` para que la web use exactamente el mismo nombre, y al shell offline
por `local/index.html?guest=...`. Con cuenta online se muestra `display_name` y avatar reales.

_Última revisión: 27 dic 2026._ Relacionado: `DESKTOP_SHELL_SYSTEM.md`,
`INSTALLERS_SYSTEM.md`, `RELEASE_POLICY_SYSTEM.md`, `AUTH_SYSTEM.md`, `FRONTEND_SYSTEM.md`.

## 18. Actualización 29 dic 2026 — releases oficiales y manifiesto firmado

- **Launcher 2.6.44 beta (Linux x64):** release oficial `launcher-v2.6.44-beta` creada con
  DEB (12.320.306 bytes), RPM (12.325.587 bytes) y AppImage (115.001.848 bytes); el registro
  de descargas incluye los tres formatos y el manifiesto firmado se regeneró con la clave
  Ed25519 de producción (`release-policy.pub` verificado). Windows sigue en 2.6.41 beta hasta
  que CI compile el instalador 2.6.44.
- **Releases faltantes restaurados:** se crearon en GitHub Releases las etiquetas
  `launcher-v2.6.28/27/26/24/23/22-beta` con sus instaladores Windows 10/11 locales (121
  entradas del registro verificadas contra assets reales, 0 enlaces rotos). También se
  adjuntaron wheel/sdist a `ciszupy-v0.1.1` y se publicó `ciszu-drsv-v2.4.4` con el paquete
  completo, `.drfx`, `.fuse`, `.setting` e icono.
- **Automatización:** `build-release-manifest.mjs` se movió a
  `launcher/scripts/` (versionado, ya no depende de `scripts/` ignorado);
  `publish-linux-downloads.mjs` firma y copia el manifiesto a todas sus rutas;
  `.github/workflows/build-launcher.yml` añade trigger de tags `launcher-v*`, job `publish`
  con nombres canónicos y `SHA256SUMS.txt`; `build-mobile.yml` publica APK arm64 con firma
  estable (secreto `ANDROID_DEBUG_KEYSTORE_BASE64`); `publish.yml` adjunta los artefactos
  de ciszupy al release. `build-installer.ps1` usa el manifiesto versionado.
- **macOS en CI:** `build-launcher.yml` compila `app` y crea el DMG con
  `hdiutil create -srcfolder` (copia app + symlink `/Applications`), evitando el fallo
  intermitente de `bundle_dmg.sh` (`hdiutil: couldn't eject ... Resource busy`). El job
  iOS de `build-mobile.yml` compila en `macos-15-intel` con `--target aarch64 --no-sign`
  (IPA arm64 sin firma): los targets de simulador en Intel fallaban al archivar con `ARCHS`
  nulo y el runner `macos-latest` arm64 quedaba en cola.

- **Launcher 2.6.45 beta (Linux x64):** build oficial con DEB (12.431.104 bytes, SHA256 `30BF60B1…3E43`), RPM (12.436.586 bytes, SHA256 `84E1D27B…9B31`) y AppImage (115.096.056 bytes, SHA256 `54921761…A53A`); incluye sesión compartida por `postMessage` en los paneles embebidos del hub (`launcher_embed_session`), guard Cloudflare único por sesión del launcher, fullscreen online estable con maximizado nativo, precarga de assets del hub y zoom/paneo del editor Rhythmor con Lupa (`Z`) y Mano (`H`). Manifiesto regenerado y firmado; Windows vigente sigue en 2.6.41 beta hasta nueva build.


## 19. Actualización 30 dic 2026 — maximizado, volumen maestro, login obligatorio, idiomas y offline local

- **Maximizar/fullscreen robusto:** nuevo comando Rust idempotente `launcher_maximize` (el
  botón de `/play` ya no alterna ni puede minimizar por accidente); `launcher_toggle_maximize`
  queda para la titlebar. Los bounds del webview hijo se sincronizan al crearse, al maximizar
  y en `Resized`/`Moved`/`ScaleFactorChanged`; se corrige el desfase del iframe embebido al
  maximizar/restaurar.
- **Volumen maestro:** slider 0–100 en Configuración persistido en `DesktopSettings.master_volume`
  (`launcher_set_master_volume`). Se aplica al webview online con el hook
  `window.__muzicSetMasterVolume` (escala `HTMLMediaElement.prototype.volume` + WebAudio
  existente sin tocar el volumen propio del juego), al iframe offline por
  `postMessage({ type: 'muzic-volume', volume })` y por `localStorage`
  (`muzic_launcher_master_volume`).
- **Invitados:** al abrir/reiniciar el launcher (online u offline) un invitado siempre pasa por
  la pantalla de inicio de sesión; el hub mantiene `account-login` y `account-menu-login`
  visibles para invitados para que nunca queden sin forma de iniciar sesión.
- **Idiomas:** el launcher queda limitado a los 4 idiomas de MuzicMania (`es-latam`, `es-es`,
  `en-us`, `en-uk`) con diccionario completo y normalización legacy (`1034`→`es-latam`,
  `1033`→`en-us`). Selector con banderas `mx/es/us/gb`.
- **Campana:** se retiraron la campana/botón de notificaciones y su panel de la UI del launcher
  (titlebar y menú); la única campana vive dentro de `/play` junto al engranaje de cuenta.
- **Offline local (`splash/local/`):** eliminados Tienda, Editor, Eventos e Inventario del hub,
  vistas y JS. Botón de tema muestra el nombre real (`Chanson Dirge` / `Hymn Chant`) y se
  actualiza en caliente. Idiomas limitados a los 4 soportados con banderas y traducción completa.
  Solo y Multijugador local importan niveles `.melodevyl.json`/`.chart.json`/locales/notas crudas
  (normaliza tiempos, carriles, holds, minas, offset y `track_id` a pista oficial), con búsqueda,
  filtros por dificultad/complejidad/origen, ordenamiento y badges de dificultad/complejidad
  reales. Catálogo local con 16 pistas oficiales actuales (audio `.opus` y portadas locales) y
  48 charts oficiales empaquetados en `local/official-data.js`. Juego Solo y 1 vs 1 local con
  estética del online, HUD, holds/minas, juicios, barra de vida/Tempo, pausa con overlay y cuenta
  atrás 3-2-1-GO, auto-pausa por foco/visibilidad, resultados y volumen maestro compartido.
- **`/play` (web):** iconos SVG del sidebar/HUD con tamaño correcto (`w-full h-full`); topbar sin
  botones `Perfil/Soporte/Créditos/Web [ESC]` en runtime launcher; única campana junto al
  engranaje de cuenta (visor dentro de play) y fuera de Navbar/SettingsHeader; detector de
  teléfono (`PHONE_UA_PATTERN` + puntero táctil) que activa modo teléfono (HUD móvil, controles
  táctiles, sin atajos PC, salta intro PC); selector de idiomas limitado a 4 variantes y textos
  de sidebar/opciones/pausa/disclaimer traducidos.
- **Validación:** `node --check` de todo el JS del launcher y offline, `cargo check --offline`
  del launcher y de la app móvil, tsc/ESLint de la web y `build:vinext` verdes; pruebas
  Playwright locales del shell offline (temas, 4 idiomas, juego/pausa, importación), de la app
  móvil (login obligatorio de invitado, hub, ajustes) y del launcher DOM.

_Última revisión: 30 dic 2026._ Relacionado: `DESKTOP_SHELL_SYSTEM.md`,
`INSTALLERS_SYSTEM.md`, `RELEASE_POLICY_SYSTEM.md`, `MOBILE_APP_SYSTEM.md`, `PROJECTS_SYSTEM.md`.


### Hotfix manifiesto 2.6.45 Linux (30 dic 2026)

- **Síntoma:** al actualizar 2.6.45 en Linux aparecía `update_size_mismatch` (p. ej. `12425385:12436586`): los assets DEB/RPM publicados en GitHub Releases habían sido re-subidos con otro tamaño/hash y el manifiesto firmado conservaba los valores del build local.
- **Fix:** se actualizaron `size`/`sha256` de DEB y RPM 2.6.45 Linux x64 a los assets reales de GitHub (AppImage ya coincidía), se regeneró y firmó el manifiesto con la clave Ed25519 de producción (`release-manifest.json`, `releases-manifest.json` y sus `.sig` en launcher, `website/public` y `website/src/data`, además de `downloads-registry.json`/`downloads-latest.json`).
- **Robustez:** `launcher_start_update` prueba el `mirror_url` antes de fallar cuando hay mismatch de tamaño y elimina el archivo inválido; el JS muestra un mensaje legible para `update_size_mismatch` en lugar del código crudo.

_Última revisión: 30 dic 2026._

## Launcher 2.6.46 beta (31 dic 2026) — iconos, volumen maestro visible, /play y stage loader

- **Release oficial:** `launcher-v2.6.46-beta` publicada por CI (run `52898631613`, 6/6 builds) desde el commit `aea78a1e`. Incluye el shell renovado de `8e3b2a57`/`8479ae67` (volumen maestro, offline local, login obligatorio, idiomas, fullscreen) más los cambios de esta sesión.
- **Artefactos publicados y verificados:** Linux x64 DEB `23.736.522` bytes (`F64FF718…E07E`), RPM `23.740.158` bytes (`1E30B039…043B`), AppImage `126.409.208` bytes (`39C0C265…D60D`, compilado localmente y subido a la release); Windows 10/11 x64 NSIS `23.669.362` bytes (`83BCDC95…6F59`); también Linux arm64 y macOS x64/arm64 en la release. El crecimiento frente a 2.6.45 corresponde a los assets locales del shell offline incluidos en el bundle.
- **Iconos:** todos los botones de `splash/index.html` tienen SVG o bandera (actualización/error, welcome, tutorial, login/MFA, menús, ajustes, diálogos, selector de idioma y chip de cuenta). Se añadieron símbolos `i-close`, `i-arrow-right`, `i-external`, `i-save`, `i-pause`, `i-mail`, `i-key`, `i-volume-x`, `i-chevron-down` e `i-list`; los botones dinámicos (lista de versiones, métodos MFA, notificaciones, changelog) también generan icono con `svgIcon()`. `setElementLabel()` conserva el icono al traducir/cambiar textos.
- **Volumen maestro:** sección **Volumen** en Configuración con slider 0–100, porcentaje, botón de silenciar/restaurar (`#modal-master-volume-mute`), atajo de teclado visual y nota de alcance. Persiste en `DesktopSettings.master_volume`, actualiza `launcher_set_master_volume`/`update_settings` y llega al juego online (`__muzicSetMasterVolume`) y al shell offline (`postMessage`/`localStorage`).
- **`/play` en launcher:** `globals.scss` anula el `padding-top` de `SiteMain` y bloquea el overflow del body en `data-muzic-presentation="game"`, `data-muzic-play-phase="game"`, `data-muzic-embed="1"` y `.mobile-app-mode`; desaparecen el recuadro negro superior y la scrollbar.
- **Stage loader:** nuevo `StageLoadingOverlay` dentro de `[data-play-root]` con logo, anillo, barra y mensaje por stage (`STAGE_LOADER_COPY`), disparado en cada cambio de `phase` (modos, resultados, hub, etc.) y en `handleStartGame` aunque ya se esté en `game`; `MultiplayerLobby` envuelve crear sala, unirse por código y carga de nivel con `withStageLoader`.
- **Manifiesto y registros:** regenerado y firmado con Ed25519 (`release-manifest.json`, `releases-manifest.json` y `.sig` en launcher, `website/public` y `website/src/data`); `channels.beta.latest = 2.6.46`. `downloads-registry.json` y `downloads-latest.json` añaden Linux x64 (DEB/RPM/AppImage) y Windows 10/11 x64 de 2.6.46; los launcher Windows pasan de 2.6.41 a 2.6.46.
- **Validación:** `tsc --noEmit`, ESLint focalizado, `build:vinext`, `cargo check --offline`, `node --check` y build local de AppImage; Playwright DOM del launcher con Tauri mockeado (119 botones, 0 sin icono; slider emite `update_settings` + `launcher_set_master_volume`; mute/restore 35→0→35) y Playwright de `/play` (viewport 1440×900: `main padding-top: 0`, `body overflow: hidden`, `scrollHeight = clientHeight = 900`, loader en Solo/Local/Juego/Hub).

_Última revisión: 31 dic 2026._ Relacionado: `RELEASE_POLICY_SYSTEM.md`, `INSTALLERS_SYSTEM.md`, `PROJECTS_SYSTEM.md`.

## Launcher 2.6.47 beta (31 dic 2026) — update en partida, cosméticos al instante, changelog y panel staff

- **Release oficial:** `launcher-v2.6.47-beta` publicada por CI (run `52918746047`, 7/7 jobs) desde el commit `5500dc36`. Incluye Linux x64 DEB/RPM/AppImage, Windows 10/11 x64 NSIS, Linux arm64 y macOS x64/arm64.
- **Actualización durante partida:** pulsar actualizar mientras se juega abre una confirmación con «Ir al HUB y actualizar» o «Seguir jugando»; cancelar mantiene la sesión de juego intacta.
- **Cosméticos al instante:** los iframes embebidos emiten `muzic-launcher-profile` (`postMessage`) en lugar de navegar `window.top`; label skin, título y marco del avatar se aplican de inmediato en la titlebar y el hub del launcher, con mapas completos de títulos y marcos.
- **Últimos cambios del hub:** tarjetas con color e icono propios, sin overflow vertical, vista previa modal y likes reales mediante `/api/launcher/changelog-like` (autenticado con launcher token) y los comandos Rust `launcher_changelog_likes`/`launcher_changelog_like`; el fallback `LAUNCHER_CHANGELOG` queda actualizado a 2.6.47.
- **Panel staff Mod Bug · Modo debug:** exclusivo para cuentas staff/admin/owner/mod; ofrece diagnóstico, logs y recarga de rutas desde el propio launcher.
- **Footers:** todos los footers visibles (launcher, shell móvil y webs del ecosistema) muestran `2024-2027`.
- **Artefactos publicados:** DEB `23.748.124` bytes (`29218016…CA805`), RPM `23.757.365` (`29660BA6…E9C73`), AppImage `126.421.496` (`B3B38A38…4EFAB`, compilado localmente y subido a la release) y Windows x64 `23.681.187` (`B0F6BC95…660F24`).
- **Manifiesto y registros:** manifiesto firmado con Ed25519 (`beta.latest = 2.6.47`) y sincronizado en launcher, `website/public` y `website/src/data`; `downloads-registry.json` y `downloads-latest.json` añaden Linux x64 y Windows 10/11 x64 de 2.6.47.
- **Validación:** `tsc --noEmit`, ESLint focalizado, `build:vinext`, `cargo check --offline`, `node --check`, build local de AppImage y Playwright (launcher: tarjetas changelog sin overflow, modal/like, panel staff, cosméticos instantáneos y confirmación de update; web: misiones, inventario, `/play`).

_Última revisión: 31 dic 2026._ Relacionado: `RELEASE_POLICY_SYSTEM.md`, `INSTALLERS_SYSTEM.md`, `PROJECTS_SYSTEM.md`.

## Launcher 2.6.48 beta (31 dic 2026) — embed seguro, marcos dinámicos, OTP visible y RPM sin -2

- **Release oficial:** `launcher-v2.6.48-beta` publicada por CI (run `52934175599`, 7/7 jobs) desde el commit `2efc8e9a`; incluye Linux x64 DEB/RPM/AppImage, Windows 10/11 x64 NSIS, Linux arm64 y macOS x64/arm64.
- **Modo embedido seguro:** los paneles del hub abren con `embed=1&launcher=1`; el bootstrap conserva ambos parámetros en toda navegación SPA (`history.pushState/replaceState`), intercepta enlaces externos y `window.open`, y bloquea rutas prohibidas (`/play`, `/login`, `/register`, `/reset-password`, `/edit`, `/launcher/*`, `/mobile-bootstrap`, descargas) con el modal «El modo embedido te prohíbe hacer esto». Las acciones de misma página (cambiar pestañas de ajustes, activar OTP/MFA) siguen funcionando dentro del panel sin perder el embed ni mostrar header. Mensajes del iframe validados por `source`/`origin`; acciones `open-external`, `open-play`, `logout` y `close` delegadas al launcher. Los redirects legacy de settings conservan `embed/launcher`.
- **Marcos de perfil dinámicos:** `/api/launcher/login`, OAuth y complete devuelven `profile_frame`, `equipped_title`, `label_skin/label_skin_animated` reales; Rust fusiona parches parciales (`launcher_update_profile` + `handle_launcher_profile`) sin borrar el marco al equipar título/label; el iframe del hub detecta el runtime en Linux/Windows (`__MUZIC_LAUNCHER_EMBED__`) y emite `muzic-launcher-profile`; tienda, inventario, `/settings` y perfiles públicos de las 4 webs sincronizan marco/título/label.
- **OTP y correo:** plantilla 2FA y plantilla de Supabase Auth con bloque de código claro `bgcolor="#f8fafc"` y texto oscuro (visible en Outlook/Gmail), `{{ .Token }}` literal preservado para Supabase; SMTP de Workers migrado a `cloudflare:sockets` TLS 465 (el cliente `node:net`/`node:tls` fallaba en workerd); reenvío real cuando se reutiliza un código vigente y limpieza de códigos cuyo envío falló. Registro con `signUp` sin sesión ahora verifica el OTP de Supabase y completa la activación. Flujo OTP → habilitar 2FA → crear API key probado de extremo a extremo con correo real.
- **RPM sin prefijo MuzicMania-2:** el updater guarda el paquete con el nombre canónico del asset (`MuzicMania_Game-v2.1.1_Launcher-v2.6.48_beta_linux_x64.rpm`) en lugar de `MuzicMania-{version}-{stamp}.rpm`.
- **Artefactos publicados:** DEB `23.752.432` bytes (`173F4CE7…BC3B0`), RPM `23.760.954` (`9DD53DA0…3DA04B`), AppImage `126.425.592` (`A3699FD7…F143D97BAB`, compilado localmente y subido), Windows x64 `23.685.169` (`8C7CC360…DB7EA1F`).
- **Manifiesto/registros:** manifiesto firmado Ed25519 verificado (`beta.latest = 2.6.48`) y sincronizado en las 3 copias; `downloads-registry.json` y `downloads-latest.json` añaden Linux x64 y Windows 10/11 x64 de 2.6.48.
- **Validación:** `cargo test --offline` (incluye tests de nombre canónico y merge parcial de perfil), `cargo check --offline`, `node --check`, `tsc` en las 4 webs + ui + utils, ESLint, `build:vinext`, Playwright de embed (pestañas, OTP, enlaces externos, `/play`, redirects legacy, `window.open`) y E2E real de registro/OTP/API key con limpieza de datos de prueba.

_Última revisión: 31 dic 2026._ Relacionado: `RELEASE_POLICY_SYSTEM.md`, `INSTALLERS_SYSTEM.md`, `EMAILS_SYSTEM.md`, `PROJECTS_SYSTEM.md`.

## Launcher 2.6.49 beta (31 dic 2026) — matriz completa Windows/Linux/macOS y Android multi-ABI

- **Release oficial:** `launcher-v2.6.49-beta` publicada por CI (run `53031449957`, 13/13 jobs; build previo en main `53029370226`, 12/12) desde el commit `36b29ae5`. Incluye Windows 10/11 x64, x86 y ARM64 (NSIS), macOS Intel x64 y Apple Silicon arm64 (DMG), Linux x64 y ARM64 (DEB/RPM/AppImage), Flatpak x64/ARM64, Snap x64/ARM64 y Pacman Arch x64; `SHA256SUMS.txt` con los 19 artefactos.
- **CI multiplataforma:** `build-launcher.yml` amplía la matriz desktop (`i686-pc-windows-msvc`, `ubuntu-24.04-arm`, `macos-15-intel` con target `aarch64-apple-darwin`) y añade jobs `flatpak`, `snap` y `arch`; `build-flatpak-ci.sh`, `build-snap-ci.sh` y `build-arch-ci.sh` construyen con fuentes que incluyen `release-policy.json/.pub` y el logo; `collect-launcher-assets.mjs` nombra canónicamente cada asset y el job `publish` exige éxito de toda la matriz.
- **APIs de descarga:** `/api/download/windows` acepta x86/x64/arm64; `/api/download/linux` soporta x64/arm64 y formatos appimage/deb/rpm/flatpak/snap/pacman; nueva `/api/download/macos` (x64/arm64); `/api/download/android?arch=` sirve los 4 APKs; `/api/download/registry` emite entradas Android por ABI y la página `/download` calcula disponibilidad desde el registro.
- **Android multi-ABI:** APKs `arm64-v8a`, `armeabi-v7a`, `x86_64` y `x86` publicados en `mobile-v1.0.2-beta` con firma debug estable y SHA-256; `mobile-downloads.json` añade `directs` por ABI y la UI muestra botones por arquitectura.
- **Empaquetado:** `packaging/aur/PKGBUILD`, `packaging/flatpak/network.ciszu.muzicmania.yml`, `make-source.sh`, `packaging/snap/snapcraft.yaml` y el metainfo se actualizan a 2.6.49 con fuente `muzicmania-2.6.49-src.tar.gz` y SHA-256 verificado.
- **Manifiesto/registros:** manifiesto Ed25519 regenerado y verificado (`beta.latest = 2.6.49`) y sincronizado en launcher, `website/public` y `website/src/data`; `downloads-registry.json` y `downloads-latest.json` con las 19 variantes de escritorio (6 Windows, 2 macOS, 10 Linux x64/ARM64 + 1 Pacman).
- **Límites:** DMG macOS sin firmar/notarizar e iOS debug sin firma; firma/notarización, IPA instalable y App Store requieren Apple Developer Program. Flatpak/Snap/AUR se distribuyen como paquetes directos; Flathub/Snap Store/AUR requieren cuenta y revisión.
- **Validación:** `build-launcher` main 12/12 y tag 13/13 verdes; `build-mobile` 5/5 verde (iOS debug sin firma); `tsc`, ESLint, `build:vinext`, pruebas Rust/Playwright y deploy Cloudflare verificados; `TODO.md` ajenos e `image/` intactos.

_Última revisión: 31 dic 2026._ Relacionado: `RELEASE_POLICY_SYSTEM.md`, `INSTALLERS_SYSTEM.md`, `PROJECTS_SYSTEM.md`.
