# MOBILE_APP_SYSTEM — App móvil Android/iOS de MuzicMania

Versión: 1.0.3
Actualización: 2026-12-30
Identificador: MOBILE_APP_SYSTEM_V1.0.3_2026_12_30_muzicmania

> **Definición**: arquitectura, flujo de usuario, servicios nativos, empaquetado y
> distribución de **MuzicMania Mobile** (`1.0.2-beta`), la app Android/iOS basada en
> Tauri v2 con launcher propio, hub, juego directo en modo teléfono, logros de
> Google Play Games/Game Center, notificaciones, permisos y telemetría.

---

## 1. Objetivo y alcance

MuzicMania Mobile lleva el launcher de escritorio y el juego al teléfono sin crear una
versión web separada. La app usa tecnología web por dentro (WebView + assets locales
del shell), pero el usuario nunca ve un navegador, una barra de ventana ni el selector
web/juego del launcher de PC:

1. Pantalla de carga + comprobación de actualización.
2. Permisos del sistema (primera vez).
3. Login (Google nativo del teléfono, CISZU ID con MFA o invitado).
4. Hub del launcher móvil.
5. Al pulsar **Jugar** se entra directo al juego en modo teléfono; para volver al
   launcher se usa el botón **Atrás** del teléfono.

La app móvil tiene **versión propia e independiente** del launcher de escritorio
(`2.6.44`) y del juego (`2.1.1`): `mobileVersion = 1.0.2-beta`, `versionCode = 10002`,
`buildNumber = 3`, canal `beta` (release `mobile-v1.0.2-beta`).

## 2. Estructura del proyecto

```text
projects/ciszugames/muzicmania/mobile/
├── build.config.json                 # Versión móvil, IDs, bases web/API y tiendas
├── package.json                      # Tauri CLI local (2.12.4) y scripts ios/android
├── versions/
│   ├── android/1.0.1-beta/manifest.json
│   ├── android/1.0.2-beta/manifest.json
│   └── ios/1.0.0-beta/manifest.json  # Estado, ABIs, formatos y artefactos
├── scripts/
│   ├── android-env.sh                # JAVA_HOME / ANDROID_HOME / NDK_HOME
│   ├── tauri-bin.sh                  # Localiza @tauri-apps/cli del monorepo
│   ├── build-android.sh              # apk|aab debug|release [-t aarch64...]
│   ├── build-ios.sh                  # Solo macOS/Xcode
│   ├── prepare-ios-ci.py             # Inyecta plugin Swift, Info.plist y entitlements en CI
│   ├── run-android.sh                # adb install + scrcpy para probar en teléfono
│   └── tauri                         # Puente Node para el BuildTask de Gradle
├── src-tauri/
│   ├── Cargo.toml · build.rs         # Tauri v2; versión leída de build.config.json
│   ├── tauri.conf.json               # productName MuzicMania, frontendDist shell
│   ├── tauri.android.conf.json       # minSdk 26
│   ├── tauri.ios.conf.json           # iOS 15.0+
│   ├── src/lib.rs                    # Comandos Rust (boot, HTTP proxy, plugin móvil)
│   ├── src/mobile_plugin.rs          # Registro Android/iOS del plugin nativo
│   ├── tauri                         # Shim para `node tauri` de Gradle
│   ├── shell/                        # SPA local del launcher móvil (sin build step)
│   │   ├── index.html · mobile.css · mobile.js · telemetry-client.js
│   │   └── assets/ (logo, isotipo, fuentes)
│   ├── icons/                        # Iconos Android/iOS/desktop
│   └── gen/android/                  # Proyecto Gradle real generado por Tauri
├── android/
│   ├── README.md · config/           # Plantillas de firma y google-services
└── ios/
    ├── README.md · Info.plist.additions.xml · MuzicMania.entitlements
    └── MuzicMobilePlugin.swift       # Plugin nativo iOS (Game Center, share, etc.)
```

`mobile/android/` y `mobile/ios/` documentan y guardan configuración/plantillas de cada
OS; el proyecto compilable Android vive en `src-tauri/gen/android/` (estándar Tauri) y
se versiona en Git (ignorando `build/`, `target/`, `jniLibs/`, keystores y
`google-services.json`).

## 3. Flujo de la app móvil

### 3.1 Carga y actualización
`mobile_boot` devuelve versión móvil, canal, fecha, appId, base web y plataforma.
La shell avanza la barra de progreso mientras ejecuta:
- `mobile_device_info` (plugin nativo): modelo, fabricante, versión Android/iOS, SDK,
  pantalla, densidad, ABI, instalador (Play/sideload), flags de servicios.
- Comprobación de actualización vía `GET /api/download/mobile?platform=...&version=...`.
  Si hay una versión mayor con artefacto/tienda disponible se muestra la vista de
  actualización; si no, continúa automáticamente.

### 3.2 Permisos
En la primera ejecución se muestra la pantalla «Permisos del sistema»: notificaciones,
controles táctiles y logros del dispositivo. En Android 13+ solicita
`POST_NOTIFICATIONS`; en iOS usa `UNUserNotificationCenter.requestAuthorization`. La
elección se guarda en `muzic_mobile_prefs_v1` (`permissionsDone`). Puede repetirse desde
Ajustes → Permisos.

### 3.3 Login
- **Google nativo:** en Android usa **Credential Manager + GetGoogleIdOption** (selector
  de cuentas de Google del teléfono, sin abrir la web); en iOS usa
  `ASWebAuthenticationSession` con el client ID de iOS. El ID token se envía a
  `POST /api/launcher/oauth/google`, que verifica la audiencia/emisor con Google y emite
  la misma sesión de launcher (token HMAC de alcance limitado).
  Sin `google_server_client_id` / `GoogleIosClientId` configurados, la UI avisa y usa
  el login CISZU ID por correo.
- **CISZU ID:** `POST /api/launcher/login` con correo/contraseña; si la cuenta tiene
  MFA (TOTP, email, SMS, recovery) se muestra el paso de verificación
  (`/api/launcher/mfa*`) y, para staff, el campo `ELEV-` + `/api/launcher/complete`.
- **Invitado:** sesión local `Guest######` sin cuenta online; el juego abre con
  `?guest=` y guarda el nombre en localStorage.
- **Puente al juego:** al pulsar Jugar, la app navega a
  `/mobile-bootstrap#token=<launcher_token>&platform=...&app_version=...&device=...`.
  El token viaja en el hash (no llega al servidor) y `/mobile-bootstrap` lo canjea por
  una sesión Supabase con `supabase.auth.setSession`, registra el dispositivo
  (`POST /api/account/devices`) y la presencia `client: 'mobile'`, guarda
  `muzic_mobile_runtime`, y redirige a `/play?mobile=1&app=1&platform=...&controls=1`.
- **Logout:** limpia sesión/invitado, detiene el polling de notificaciones y vuelve al
  login.

### 3.4 Hub
El hub móvil ocupa toda la pantalla y respeta `env(safe-area-inset-*)` (notches, islas
dinámicas, bordes redondeados). Muestra:
- Estado online/offline, campana de notificaciones, cuenta y ajustes.
- Botón **JUGAR**, **Logros**, **Perfil**, **Controles**.
- Tarjetas: logros/Play Games, modo teléfono, valorar app y comunidad (Tienda/Soporte
  en navegador dentro de la app).
- Ficha de dispositivo: modelo, sistema, versión móvil, pantalla/tablet, servicios OS.
- Pie: versión móvil independiente y copyright de Ciszu Network.

### 3.5 Juego directo en modo teléfono
`/play` detecta `mobile=1&app=1` (y `muzic_mobile_runtime`) y:
- Oculta navbar/footer/cookies/FABs (`body.mobile-app-mode`, `data-muzic-presentation="game"`).
- Fuerza `isTouchDevice = true`, `inputMode = 'touch'`, controles táctiles activos.
- Salta welcome/disclaimer/intro de teclado y entra al hub del juego.
- Desactiva los listeners de teclado y la edición de teclas; en Configuración →
  Controles solo muestra opciones táctiles.
- La primera vez (o con `?controls=1`) abre el asistente **«Configura tus controles»**:
  tamaño (52/64/78 px), distribución (separados izquierda/derecha, juntos a la
  izquierda o derecha), altura inferior (8–96 px) y vista previa; guarda
  `touch_size`, `touch_bottom`, `touch_layout`, `display_tactile` y
  `muzic_mobile_controls_configured=1`.
- Los botones táctiles respetan el notch (`paddingLeft/Right: env(safe-area-inset-*)`),
  usan `pointerdown/up/cancel/leave`, `touch-action: none` y se ocultan durante pausa,
  carga y countdown.
- HUD: en móvil se oculta el dock lateral de escritorio y se usa el HUD compacto
  (Partitura/Combo); la barra de vida sube para no chocar con los botones.
- El botón **Atrás** de Android/iOS lo gestiona el plugin nativo: si el WebView puede
  retroceder vuelve al hub de la app; si no, sale de la app.
- No existe botón «Modo Web» ni barra de ventana en móvil.

## 4. Servicios del sistema operativo

### 4.1 Android (`MuzicMobilePlugin.kt`)
| Comando | Servicio |
|---|---|
| `deviceInfo` | Build.MODEL/MANUFACTURER/VERSION/SDK, pantalla, densidad, ABIs, instalador |
| `permissionStatus` / `requestAppPermissions` | POST_NOTIFICATIONS (API 33+) |
| `googleSignIn` | Credential Manager (`GetGoogleIdOption`) — selector nativo de Google |
| `playGamesSignIn` | Google Play Games Services v2 (`PlayGamesSdk.initialize`) |
| `unlockAchievement` / `submitScore` | Play Games achievements/leaderboards (`configured=false` sin App ID) |
| `showAchievements` | Intent nativo de logros de Play Games |
| `syncNotifications` | Canal `muzicmania` + NotificationCompat |
| `share` | `Intent.ACTION_SEND` + chooser |
| `openInAppBrowser` | Chrome Custom Tabs (`androidx.browser`) con fallback a Intent |
| `requestReview` / `openStoreListing` | Play In-App Review y ficha de Play Store |
| `haptic` | HapticFeedbackConstants |
| Atrás | `OnBackPressedDispatcher`: `webView.goBack()` o `finish()` |

Dependencias Gradle añadidas: `androidx.credentials:credentials:1.3.0`,
`credentials-play-services-auth`, `googleid:1.1.1`, `play-services-auth:21.2.0`,
`play-services-games-v2:20.1.2`, `androidx.browser:browser:1.8.0`,
`com.google.android.play:review:2.0.2`, `kotlinx-coroutines-android`.

AndroidManifest: `INTERNET`, `ACCESS_NETWORK_STATE`, `POST_NOTIFICATIONS`, `VIBRATE`,
`REQUEST_INSTALL_PACKAGES`, GLES 2.0, `screenOrientation="sensorLandscape"`, `shortEdges`
para cutouts, `enableOnBackInvokedCallback`, meta-data
`com.google.android.gms.games.APP_ID`. Versión Android actual: `versionCode 10002`,
`versionName "1.0.2-beta"`, minSdk 26, compile/targetSdk 37.

### 4.2 iOS (`ios/MuzicMobilePlugin.swift`)
- Game Center: `GKLocalPlayer.authenticateHandler`, `GKAchievement.report`,
  `GKLeaderboard.submitScore`, `GKGameCenterViewController`.
- `UNUserNotificationCenter` para permisos y notificaciones locales.
- `SFSafariViewController` (navegador in-app), `UIActivityViewController` (compartir),
  `SKStoreReviewController` (review), hápticos con `UIImpactFeedbackGenerator`,
  `ASWebAuthenticationSession` para Google.
- Entitlement `com.apple.developer.game-center` y orientación landscape en
  `Info.plist.additions.xml`.

### 4.3 Código listo sin cuentas de consola
No se ha contratado Google Play Console (25 USD) ni Apple Developer Program (99 USD).
El código queda listo para activarse al rellenar:
- Android: `app/src/main/res/values/strings.xml` → `google_server_client_id`,
  `play_games_app_id` (Play Console + Google Cloud). Mientras estén vacíos/0, la app
  devuelve `configured=false` y no falla.
- iOS: claves `GoogleServerClientId`, `GoogleIosClientId`, `AppStoreId` del Info.plist y
  Game Center en App Store Connect.
- Web: variables `GOOGLE_MOBILE_SERVER_CLIENT_ID` (o `GOOGLE_MOBILE_CLIENT_ID` /
  `GOOGLE_LOGIN_CLIENT_ID` / `GOOGLE_IOS_CLIENT_ID`),
  `MOBILE_ACHIEVEMENT_ANDROID_PREFIX` (`mz_`), `MOBILE_ACHIEVEMENT_IOS_PREFIX`
  (`com.ciszunetwork.muzicmania.achievement`).

## 5. Logros, perfil y API

- Migración `20261227000004_mobile_app_platform.sql` aplicada en Supabase:
  - `public.user_presence.client` admite `'mobile'` (además de `web`/`launcher`).
  - Nueva tabla `muzicmania.mobile_achievements` (`user_id`, `platform`,
    `achievement_key`, `platform_achievement_id`, `unlocked_at`, `metadata`), con RLS
    activado, sin acceso directo de anon/authenticated y `service_role` completo.
- `GET /api/mobile/achievements?userId=&platform=android|ios`: devuelve los badges de
  MuzicMania con estado desbloqueado/nivel y su ID de plataforma
  (`mz_<badge>` en Android, `com.ciszunetwork.muzicmania.achievement.<badge>` en iOS);
  respeta `account_privacy.visibility = public`.
- `POST /api/mobile/achievements`: registra desbloqueos reportados por la app (auth
  Supabase, rate limit, Zod).
- Perfil público: `MobileAchievementsSection` muestra pestañas Google Play Games / Game
  Center, cuenta de desbloqueados y lista de logros; cualquier visitante puede verla si
  el perfil es público. La app sincroniza al hub los logros desbloqueados con
  `unlockAchievement` y muestra el panel nativo (`showAchievements`).
- `PresenceBadge` reconoce `client='mobile'` y muestra icono de teléfono; PresenceControl
  acepta el cliente `mobile`.
- Dispositivos conectados: `parseUa` detecta `MuzicManiaMobile/<version>` y registra
  navegador `MuzicMania Mobile <version>`, OS Android/iOS y tipo mobile/tablet.

## 6. Notificaciones, navegador in-app, reviews y compartir

- **Notificaciones:** la shell consulta `/api/launcher/notifications` con el token de
  launcher cada 60 s mientras está visible y envía las nuevas al plugin nativo
  (`syncNotifications`), que crea notificaciones reales del sistema. El timbre del hub
  lista los avisos y los marca como vistos. Para push con la app cerrada queda preparado
  el punto de integración FCM/APNs (requiere proyecto Firebase/Apple y no bloquea la
  entrega actual).
- **Navegador dentro de la app:** `openInAppBrowser` (`@ciszu/ui`) abre overlay
  `MobileBrowserHost` (iframe con barra superior) para rutas internas de MuzicMania, o
  Chrome Custom Tabs / `SFSafariViewController` desde la shell. El visor interno del
  juego (`gameViewer`) también se usa en modo móvil para Perfil/Logros/Tienda.
- **Reviews:** la página `/reviews` añade un bloque «Valora MuzicMania en Google Play /
  App Store» con botón nativo de review (cuando la app está instalada) y botón de
  tienda que solo se activa cuando `mobile-downloads.json` marca la ficha como
  disponible. Ajustes y hub también tienen «Valorar app».
- **Compartir:** botón «Compartir» en el perfil público; usa `navigator.share` en web
  móvil, `mobile_share` (hoja nativa) en la app y copia el enlace como fallback en
  escritorio.
- **Permisos:** pantalla de bienvenida + sección en Ajustes; estado visible en la ficha
  del dispositivo.

## 7. Descargas y disponibilidad

`projects/ciszugames/muzicmania/website/src/data/mobile-downloads.json` es el registro de la app
móvil:
- Android: `direct` (APK) y `play` (Google Play), con `available`, `url`, `fileName`,
  `size`, `sha256`; requisito Android 8.0+ (recomendado 13+), `arm64-v8a/armeabi-v7a/x86_64`.
- iOS: `appStore` (`available`, `url`, `appStoreId`), requisito iOS 15+ (recomendado 17+
  y iPhone 11 o superior).
- APIs: `GET /api/download/mobile?platform=...`, `GET /api/download/android?format=apk|play`,
  `GET /api/download/ios?format=appstore`. `/api/download/registry` fusiona las entradas
  móviles con las de escritorio para el centro de versiones.
- `download/page.tsx`: la sección **Ediciones móviles** muestra tarjetas Android/iOS
  con logos (Android, Google Play, Apple/App Store), versión, requisitos, notas y
  botones que se habilitan automáticamente al marcar `available: true`. El centro de
  versiones añade filtros Android/iOS y formatos APK/Google Play/App Store, con estado
  «PRÓXIMAMENTE» si aún no está publicado.
- Estado actual: **desarrollo**. Se compiló un APK debug local verificable con
  `scripts/run-android.sh` (metadata en `versions/android/1.0.0-beta/manifest.json`),
  pero no está firmado para producción ni subido a tienda, por lo que los botones
  públicos permanecen «Próximamente».

## 8. Web de MuzicMania y otras webs en teléfono

- **Aviso en navegador móvil:** `MobileAppModal` aparece una vez por sesión al navegar
  MuzicMania desde un teléfono (excepto `/download`, `/mobile-bootstrap` y `/play`):
  «Disponible ya para teléfonos», con botones Android (APK/Google Play) e iOS (App
  Store) que reflejan la disponibilidad real y enlace a `/download#mobile`.
- **`/mobile-bootstrap`:** página noindex que canjea el token de launcher, guarda la
  marca de app móvil, registra dispositivo/presencia y redirige a `/play?mobile=1`.
- **Modo teléfono del juego:** ver §3.5; `touchLayout`, `touchSize`, `touchBottom` y
  asistente de primera vez; sin edición de teclas ni listeners de teclado.
- **Responsive global:** `packages/ui/src/motion.css` añade reglas móviles compartidas
  por las 4 webs: FABs de PDWA/Feedback/avisos/escalado (~0.78×), toasts y
  GlobalAdvisor compactos, scroll-nav y ads reducidos, inputs a 16 px (evita zoom iOS),
  radios/paddings/tamaños tipográficos ajustados en pantallas ≤640 px y HUD móvil para
  el juego. `InstallPdwaButton`, `FeedbackFab`, `Toast`, `GlobalAdvisor`,
  `AdStatusNotice`, `ScrollNavButton`, `DebugDock` y `Ads` exponen atributos
  `data-ciszu-float` para el escalado selectivo.
- **Telemetría:** `POST /api/telemetry/ingest` acepta `source: 'mobile'`; la shell envía
  `app_boot`, `login_success`, `game_launch`, `notifications_polled`, `review_requested`,
  heartbeat y `session_end` con versión móvil, plataforma, modelo, OS y `device_type`.
  `TelemetryTracker` en la web detecta el runtime móvil y adjunta `os_version`,
  `app_version` y `mobile_app: true`.

## 9. Compilación y herramientas

Entorno Fedora preparado (2026-12-27):
- JDK 17 Temurin en `~/.local/share/jdk-17` (`JAVA_HOME`).
- Android SDK en `~/Android/Sdk`: command-line tools, platform-tools, platforms
  Android 35/36/37.0, build-tools 35/36/37, NDK `27.2.12479018`.
- Rust 1.100 + targets `aarch64-linux-android`, `armv7-linux-androideabi`,
  `x86_64-linux-android`, `aarch64-apple-ios`, `aarch64-apple-ios-sim`.
- Tauri CLI 2.12.4 vía `projects/ciszugames/muzicmania/website/node_modules/@tauri-apps/cli`.
- Android Studio 2026.2.3.7 en `~/.local/share/android-studio` (acceso `~/.local/bin/android-studio`
  y entrada de escritorio) además de `scrcpy`/`adb` para visualizar y controlar el teléfono
  desde el escritorio. El proyecto Gradle generado se abre directamente en Android Studio.

Comandos:
```bash
bash projects/ciszugames/muzicmania/mobile/scripts/build-android.sh apk debug -t aarch64
bash projects/ciszugames/muzicmania/mobile/scripts/run-android.sh   # adb install + scrcpy
bash projects/ciszugames/muzicmania/mobile/scripts/build-android.sh aab release  # requiere firma
bash projects/ciszugames/muzicmania/mobile/scripts/build-ios.sh    # solo macOS + Xcode 16+
pnpm --dir projects/ciszugames/muzicmania/mobile tauri ios init --ci   # genera gen/apple
pnpm --dir projects/ciszugames/muzicmania/mobile tauri ios build --debug --target aarch64-sim --no-sign --ci
```

CI (GitHub Actions):
- `.github/workflows/build-mobile.yml`: compila **Android APK debug** (Ubuntu, SDK/NDK
  27.2.12479018, `platforms;android-37.0`, `build-tools;37.0.0`, targets Rust Android) y
  **iOS debug sin firma arm64** (`macos-15-intel`, XcodeGen, `ios init`, `prepare-ios-ci.py`
  y build con `--target aarch64 --no-sign`). Se dispara por push a `main` en `mobile/**` o
  manualmente.
- `.github/workflows/build-launcher.yml`: matriz Windows x64 + arm64, Linux x64 + arm64
  y macOS x64 + arm64; sube DEB/RPM/NSIS/DMG como artefactos.
- `gradle-wrapper.jar` se versiona (excepción en `.gitignore`) para que el wrapper de
  Gradle funcione en un checkout limpio.
El APK debug se genera en
`projects/ciszugames/muzicmania/mobile/src-tauri/gen/android/app/build/outputs/apk/universal/debug/`.
`vite`/Next/Vitest del monorepo no compilan el shell móvil: es HTML/CSS/JS estático
embebido por Tauri.

## 10. Seguridad y pendientes

- Sin secretos en el repo: keystores, `key.properties`, `google-services.json` y
  `GoogleService-Info.plist` están en `.gitignore`; las plantillas viven en
  `mobile/android/config/`. El vault/Bitwarden guardará la firma release y credenciales
  de tiendas cuando existan.
- Endpoints nuevos con rate limit, validación Zod, verificación de token de Google y
  `service_role` solo en servidor. `mobile_http_request` de Rust solo permite hosts
  HTTPS de MuzicMania/Supabase.
- Pendiente para publicar en tiendas: cuentas de desarrollador (Play Console / Apple
  Developer), firma release y AAB/APK firmado, App Store Connect, IDs de Google/Play
  Games/Game Center, configuración de Firebase/Google OAuth (el proyecto GCP
  `muzicmania-1779157973357` ya tiene las APIs habilitadas; la consola exige que la
  cuenta acepte manualmente los Términos de Firebase en
  `https://console.firebase.google.com/?forceCheckTos=true` antes de `addFirebase`),
  FCM/APNs para push en segundo plano y pruebas de rendimiento en teléfonos físicos de
  gama media.
- **APK directo activado (27 dic 2026):** el APK debug universal (153 MB, SHA256
  `6BF664397EBA5E4A76A2A1D14397ECBA9BB4CBD2DFDE89F574435EA2C11AFD01`) se copió a
  `projects/ciszugames/muzicmania/website/public/downloads/android/` (gitignored en `downloads/`) y
  `src/data/mobile-downloads.json` marca `direct.available=true`; `/download` y
  `/api/download/android?format=apk` ya permiten descargarlo. Para producción duradera
  conviene publicarlo como asset de GitHub Release o CDN (el APK no se commitea).

## 11. Changelog

### mobile-v1.0.0-beta — 27 dic 2026
- Base completa Tauri v2 Android/iOS con shell local (boot/update, permisos, login
  Google/CISZU ID+MFA/invitado, hub, logros, ajustes, notificaciones).
- Juego directo en modo teléfono con controles táctiles configurables por primera vez,
  sin teclado ni modo web.
- Plugin nativo Android (Kotlin) e iOS (Swift) con Play Games/Game Center, notificaciones,
  compartir, navegador in-app, review, permisos y hápticos.
- APIs de descarga móvil, Google nativo, logros públicos, presencia `mobile`, parser UA
  móvil, modal de disponibilidad, centro de versiones y responsive global.
- APK debug Android compilado y verificado; proyecto iOS preparado para Mac/Xcode.

_Última revisión: 27 dic 2026. Relacionados: `MOBILE_LAUNCHER_PLAN`, `TAURI_SYSTEM`,
`AUTH_SYSTEM`, `PROFILE_SYSTEM`, `SEASON_SYSTEM`, `STORE_ECONOMY_PLAN`,
`PROJECT_STATE`, `PROJECT_HISTORY`._

## 12. Cambios 27 dic 2026

- APK Android beta descargable desde la web (`/download` y `/api/download/android?format=apk`).
- El anuncio de fin de partida se muestra centrado dentro del juego (portal al elemento fullscreen o `[data-play-root]`), sin salir de pantalla completa, también en launcher/mobile, y no aparece a usuarios premium.
- Guía de publicación pendiente: IDs públicos de Play Console/Play Games/Google Cloud OAuth/Game Center, build iOS en macOS + Xcode, y push FCM/APNs para avisos con la app cerrada.

_Última revisión: 27 dic 2026._

## 13. Actualización 28 dic 2026 — MuzicMania V3 móvil

- **Icono de app estacional:** `scripts/generate-season-icons.py` genera `ic_launcher_<slug>.png` y `_round.png` para las 12 temporadas en todas las densidades; `AndroidManifest.xml` declara 12 `activity-alias` (`SeasonNewYear`…`SeasonChristmas`) con el icono de cada temporada y `mobile_set_season_icon` alterna el alias activo (`PackageManager.DONT_KILL_APP`). El shell aplica además el isotipo/logotipo de la temporada (`assets/season/<slug>/`) y llama al plugin al arrancar. En iOS el icono base es el de la temporada y el shell cambia su marca; el cambio dinámico de icono iOS queda sujeto a iconos alternativos de Xcode.
- **Hub rediseñado:** lockup centrado, botones grandes «JUGAR ONLINE» / «JUGAR OFFLINE» (online exige sesión registrada e internet; sin conexión solo queda offline), accesos rápidos con icono (Logros, Perfil, Controles), ficha de dispositivo compacta y 4 tarjetas pequeñas con icono (Logros, Modo teléfono, Valorar, Comunidad). Valorar usa la review nativa y cae a la ficha de la tienda en navegador si no está disponible.
- **Login OAuth:** `GET /api/launcher/oauth/providers` indica proveedores disponibles. Google nativo (Credential Manager / ASWebAuthenticationSession) se abre automáticamente si `googleSignInConfigured`; si no, o para GitHub/Apple, se abre `webBase/login?launcher=1&mobile=1&provider=...&mobile_callback=muzicmania://oauth/callback&mobile_state=...` en Custom Tabs/ASWebAuthenticationSession. La web guarda callback/estado, completa OAuth+MFA, devuelve la sesión de launcher por `muzicmania://oauth/callback` vía `/launcher/redirect`; Android la recibe en `MainActivity.onNewIntent` y la evalúa con `window.__muzicOAuthCallback`; iOS la resuelve en `ASWebAuthenticationSession`.
- **Actualizaciones:** `checkUpdate` devuelve `fromStore`/`sideloaded`/`migrateRecommended`/`mandatory`; los sideload con tienda disponible ven la recomendación de cambiar a la tienda (o mantener APK). Siempre que hay actualización es obligatoria instalar la última: desde tienda usa Play In-App Update inmediato (`storeUpdate`) y espera cambio de versión para reiniciar; APK directo usa `DownloadManager` + `FileProvider` (`installUpdate`) y `waitForVersionChange` llama a `restartApp`. `deviceInfo` añade `installer` y `storeInstalled`.
- **Deep link:** `AndroidManifest.xml` añade `muzicmania://oauth/callback`, permiso `REQUEST_INSTALL_PACKAGES`, `roundIcon` y alias de lanzador; dependencia `com.google.android.play:app-update:2.1.0`.
- **APK actualizado:** build debug universal arm64 (161.620.421 bytes, SHA256 `6BFCD8DE2270133709CCF7D320822E8E4B9597E9C55CB08ACEB6080DA6392A47`) copiado a `website/public/downloads/android/MuzicMania_Mobile-v1.0.0-beta_beta_android_arm64.apk` y reflejado en `mobile-downloads.json` y `versions/android/1.0.0-beta/manifest.json`.

_Última revisión: 28 dic 2026._

## 14. Actualización 29 dic 2026 — release 1.0.1-beta, icono/etiqueta y updater corregido

- **Causa del fallo de actualización:** la app instalada (1.0.0-beta) comparaba solo
  `latest.version` contra su versión; `mobile-downloads.json` seguía en `1.0.0-beta` y
  el APK publicado en GitHub era anterior a los cambios de icono/etiqueta. Resultado:
  `checkUpdate()` nunca detectaba una versión mayor y se quedaba la build vieja.
- **Versión nueva:** `mobileVersion = 1.0.1-beta`, `versionCode = 10001`,
  `buildNumber = 2`, `releaseTag = mobile-v1.0.1-beta`, `changelogUrl = .../changelog/mobile-v1.0.1-beta`.
  Actualizados `build.config.json`, `package.json`, `src-tauri/tauri.conf.json`,
  `build.gradle.kts`, `tauri.properties`, `build.rs`, `lib.rs` (expone `versionCode`),
  `shell/mobile.js` (FALLBACK_CONFIG y comparación por versión o `versionCode`) y
  `MuzicMobilePlugin.kt` (`deviceInfo.versionCode`).
- **Etiqueta e icono:** `strings.xml` usa `MuzicMania Android` en `app_name` y
  `main_activity_title`; el APK arm64 incluye los 12 `activity-alias` con iconos
  estacionales y `application-label:'MuzicMania Android'`.
- **APK oficial:** `MuzicMania_Mobile-v1.0.1-beta_beta_android_arm64.apk` (161.668.976
  bytes, SHA256 `835496F6ACDB8640BC548CCA6FE691372F6FD595CA58C54C911AEDCEB984BC94`),
  firmado con la misma clave debug que 1.0.0-beta (instalación directa sobre la app
  existente, certificado SHA-256 `A06735B2…8281`). Publicado en GitHub Release
  `mobile-v1.0.1-beta` y copiado a `website/public/downloads/android/` (ignorado por Git).
- **API y registro:** `GET /api/download/mobile` acepta `version` y `versionCode`, calcula
  `updateAvailable`/`mandatory` y devuelve `latest` con `direct.url`, `versionCode`,
  `buildNumber` y notas; `mobile-downloads.json` y `versions/android/1.0.1-beta/manifest.json`
  reflejan el asset real (el manifiesto 1.0.0 se corrigió con el asset y SHA reales).
- **CI:** `.github/workflows/build-mobile.yml` ahora compila arm64, usa el secreto
  `ANDROID_DEBUG_KEYSTORE_BASE64` (misma firma estable) y publica el APK al crear un
  tag `mobile-v*` o ejecutar el workflow con `publish_release`. Changelog
  `mobile-v1.0.1-beta` añadido y entrada 1.0.0 con id `mobile-v1.0.0-beta` para que su
  URL corta funcione.

## 15. Actualización 29 dic 2026 — release 1.0.2-beta, updater nativo, sesión segura y seguridad

- **Causa del fallo del botón de actualización:** la app 1.0.0/1.0.1 descargaba el APK
  con `DownloadManager` pero no pedía el permiso de «instalar apps desconocidas», abría
  el instalador con la URI de descarga sin `FileProvider`, silenciaba errores del receptor
  y no limpiaba el APK anterior. Se reescribió `installUpdate` en `MuzicMobilePlugin.kt`:
  - valida URL HTTPS contra hosts permitidos y descarga a `files/Download/muzicmania-update.apk`;
  - comprueba `canRequestPackageInstalls()` y abre `Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES`
    (con `onResume` que reanuda la descarga o el instalador automáticamente al conceder permiso);
  - al completar, verifica estado de `DownloadManager`, SHA-256 esperado (`sha256` que envía
    `/api/download/mobile`), paquete y `versionCode` mayor con `PackageManager.getPackageArchiveInfo`;
  - instala con `FileProvider` (`file_paths.xml` añade `external-files-path` `Download/`),
    `ClipData` y permiso de lectura para los instaladores de Android;
  - emite eventos `window.__muzicUpdateEvent` (`permission`, `downloading`, `installing`,
    `error`) para que la UI muestre el estado real y bloquee/rehabilite el botón;
  - limpia `muzicmania-update*.apk` al arrancar (`load`), antes de cada descarga y al
    volver/cancelar el instalador; tras instalar, la nueva versión elimina el APK anterior en
    su primer arranque.
- **Sesión segura:** `launcher_token` deja de guardarse en claro en `localStorage`. Se
  cifra con Android Keystore (AES-GCM) en `mobile_secure_store`/`mobile_secure_load`/
  `mobile_secure_clear` y se guarda en Keychain en iOS; `mobile.js` persiste solo metadatos
  en `localStorage` y migra automáticamente tokens antiguos.
- **Seguridad CodeQL/Dependabot:** `semverParts` de `/api/download/mobile` pasa a parser
  lineal acotado sin regex (alerta #123); `oauthPending` ya no alimenta `provider` persistido
  (#122); `openInAppBrowser` valida URLs, se elimina `window.location.href` con datos DOM,
  las notificaciones se renderizan con DOM API/`textContent` y los botones dejan de leer
  `data-open-url` (#121). `tar` sube a `8.2.3` en `pnpm-lock.yaml` (alerta #171).
- **Workflows:** `build-mobile.yml` compila iOS en `macos-15-intel` con
  `--target aarch64 --no-sign` (IPA/arm64 sin firma); los targets de simulador en Intel
  archivaban con `ARCHS` nulo y `macos-latest` arm64 quedaba en cola de runner.
  `build-launcher.yml` compila `app` en macOS y crea el DMG con `hdiutil create -srcfolder`
  (app + symlink `/Applications`), evitando `bundle_dmg.sh` y el error intermitente
  `hdiutil: couldn't eject ... Resource busy`.
- **Versión y APK:** `mobileVersion = 1.0.2-beta`, `versionCode = 10002`, `buildNumber = 3`,
  `releaseTag = mobile-v1.0.2-beta`; APK arm64 `161.708.576` bytes, SHA-256
  `5FDB6EC2E269C3AE3CFBEB8C9D2CB26C535060964179C964F4F9D9325797D7A3`, etiqueta
  `MuzicMania Android`, misma firma debug `A06735B2…8281` (instalación directa sobre
  1.0.0/1.0.1-beta). Publicado en GitHub Release `mobile-v1.0.2-beta`, copiado a
  `website/public/downloads/android/`, registrado en `mobile-downloads.json`,
  `versions/android/1.0.2-beta/manifest.json` y changelog `mobile-v1.0.2-beta`.
- **Validación:** APK compilado con Gradle/Tauri (`assembleUniversalDebug`),
  `aapt2`/`apksigner` confirman versión/etiqueta/firma; `pnpm --filter muzicmania-website
  exec tsc --noEmit`, ESLint de `route.ts`/`changelog.ts`, `node --check mobile.js` y YAML
  de workflows verdes. Probado en emulador Android (`Medium_Phone_API_37.0`): app 1.0.1
  detecta 1.0.2, `installUpdate` abre `ACTION_MANAGE_UNKNOWN_APP_SOURCES`, al conceder se
  reanuda la descarga, se verifica SHA-256/paquete y se limpia el APK; `mobile_secure_store/load/clear`
  cifra y recupera el token en Keystore. `TODO.md` intacto.

_Última revisión: 29 dic 2026._ Relacionados: `MOBILE_LAUNCHER_PLAN`, `TAURI_SYSTEM`,
`LAUNCHER_SYSTEM`, `INSTALLERS_SYSTEM`.


## Actualización 30 dic 2026 — hub, login seguro, updater y configuración

Sin subir versión de app ni publicar APK nuevo (sigue `1.0.2-beta`); los cambios están en el
código para la próxima build.

- **Nombre e iconos:** etiqueta Android `MuzicMania` (`strings.xml`, título del shell y
  `main_activity_title`), sin sufijo `Android`. Iconos SVG corregidos (`fill="currentColor"`/
  `stroke="none"` en símbolos rellenos) y sprite completo para hub, ajustes y login.
- **Hub utilizable:** cards y botones redimensionados para portrait/landscape con áreas
  táctiles reales; `JUGAR ONLINE`/`JUGAR OFFLINE` clickeables; el chip de invitado
  (`hub-guest-login`) abre login y también es visible en el hub de invitado.
- **Invitados siempre a login:** al abrir/reiniciar la app, con invitado guardado o no, se
  muestra la pantalla de inicio de sesión (se reutiliza el `GuestXXXXXX` local en el botón de
  invitado). Nunca se entra directo al hub como invitado.
- **Login y seguridad equivalentes a la web:** `Recordarme en este dispositivo` (persistencia de
  sesión y token cifrado en Keystore/Keychain), MFA/OTP con métodos por correo/TOTP/códigos de
  recuperación, passkey/WebAuthn nativo con fallback a navegador, Google nativo con fallback
  automático a OAuth web si falla o devuelve `28444`, y flujo endurecido para el endpoint
  `/api/launcher/oauth/google`: `428 mfa_required`→login web con callback, y
  `staff_guard_required`/`invalid_staff_code`→petición de código `ELEV-` y reintento con
  `staffCode`. El registro (`#login-open-web`) se abre en la web; la app no registra cuentas.
- **Updater arreglado:** descarga directa con `DownloadManager` + polling por `mainHandler` y
  persistencia en `SharedPreferences` (`active_download_id`, `pending_update_url/sha256`,
  `awaiting_install_permission`, `pending_install_path`, `installer_launched`); verifica
  SHA-256 y paquete, pide permiso de fuentes desconocidas y retoma la instalación al volver de
  Ajustes (`onResume`); si la descarga directa falla o no hay URL segura, ofrece/abre el
  navegador (`update-browser`) o la tienda (`update-store`). Polling se detiene en
  `onDestroy` y al limpiar datos.
- **Configuración:** iconos en todas las filas, `INICIAR SESIÓN` para invitados, `Buscar
  actualización`, `Permisos`, `Borrar caché` (`mobile_clear_cache` → `webView.clearCache(true)`)
  y `Borrar datos` (`mobile_clear_data`: cache, historial, cookies, WebStorage, prefs seguras y
  de updates, descargas APK y reinicio). Cuenta, dispositivo, versión, reseña, tienda, web y
  compartir.
- **Idiomas:** solo `es-latam`, `es-es`, `en-us`, `en-uk` con diccionario completo y
  normalización de códigos legacy.
- **Validación:** `node --check mobile.js`, `cargo check --offline` de la app móvil y pruebas
  Playwright del shell (invitado→login al reiniciar, hub clickeable, chip de invitado, ajustes y
  clear cache/data presentes) verdes. Sin emulador ni build APK en esta tanda.

_Última revisión: 30 dic 2026._ Relacionados: `MOBILE_LAUNCHER_PLAN`, `TAURI_SYSTEM`,
`LAUNCHER_SYSTEM`, `INSTALLERS_SYSTEM`.

## Actualización 31 dic 2026 — APKs Android multi-ABI y verificación iOS en CI

- **Android multi-ABI:** `build-mobile.yml` compila la matriz `arm64-v8a`, `armeabi-v7a`, `x86_64` y `x86` (APKs universales debug firmados con la misma clave debug estable). Publicados en `mobile-v1.0.2-beta`: `arm64` `161.708.576` bytes (`5FDB6EC2…7D7A3`), `armv7` `143.589.452` (`64F7B96C…261F4`), `x86_64` `162.743.510` (`47F539C7…405A5`) y `x86` `152.290.796` (`30F51231…4F45F`).
- **Datos y APIs:** `mobile-downloads.json` incluye `architectures` y `directs` por ABI (URL, fileName, size, sha256, abi y label); `/api/download/android?arch=` redirige al APK correspondiente; `/api/download/mobile` expone `directs`; `/api/download/registry` añade una entrada Android por ABI; la página `/download` muestra botones por arquitectura.
- **iOS:** job `iOS (debug, arm64, sin firma)` en `macos-15-intel` completa `tauri ios init`, plugin nativo y `tauri ios build --target aarch64 --no-sign`, subiendo el `.app` sin firma como artefacto CI. Distribución/instalación oficial y App Store requieren Apple Developer Program.
- **Validación:** `build-mobile` run `53023271453` verde (5/5): Android 4 ABIs e iOS debug sin firma; APKs verificados por ABI con `unzip -l`/SHA-256 y release `mobile-v1.0.2-beta` actualizada. `TODO.md` ajenos e `image/` intactos.

_Última revisión: 31 dic 2026._ Relacionados: `MOBILE_LAUNCHER_PLAN`, `TAURI_SYSTEM`, `LAUNCHER_SYSTEM`, `INSTALLERS_SYSTEM`.
