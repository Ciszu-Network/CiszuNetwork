# MuzicMania Mobile — Android

El proyecto Gradle real generado por Tauri v2 vive en
`src-tauri/gen/android/` (versionado en Git). Esta carpeta guarda configuración,
plantillas y notas específicas de Android.

## Versión y datos
- App ID: `com.ciszunetwork.muzicmania`
- Versión móvil: `1.0.0-beta` (`versionCode 10000`, independiente de launcher
  `2.6.43` y juego `2.1.1`). Se define en `build.config.json`, `build.gradle.kts`,
  `strings.xml`/`AndroidManifest.xml` y `tauri.conf.json`.
- minSdk 26 (Android 8.0), target/compile SDK 37 (generado por Tauri 2.12).
- Orientación: `sensorLandscape`, edge-to-edge con `shortEdges` para notches y
  CSS `env(safe-area-inset-*)` en el shell.

## Servicios del OS implementados en `MuzicMobilePlugin.kt`
- `deviceInfo`: modelo, fabricante, versión Android, SDK, pantalla, densidad,
  ABI, instalador, flags de servicios.
- `requestPermissions` / `permissionStatus`: permiso `POST_NOTIFICATIONS` (API 33+).
- `googleSignIn`: Credential Manager con selector nativo de cuentas de Google.
  Requiere `google_server_client_id` en `app/src/main/res/values/strings.xml`.
- `playGamesSignIn`, `unlockAchievement`, `submitScore`, `showAchievements`:
  Google Play Games Services v2. Requieren `play_games_app_id` (Play Console)
  y el meta-data `com.google.android.gms.games.APP_ID` (ya presente).
  Sin ID configurado devuelven `configured=false` sin romper la app.
- `syncNotifications`: canal `muzicmania` + notificaciones locales.
- `share`: hoja de compartir de Android.
- `openInAppBrowser`: Chrome Custom Tabs (`androidx.browser`).
- `requestReview`: Play In-App Review; `openStoreListing`: Play Store.
- `haptic`: vibración en hub/juego; `MainActivity` + plugin gestionan Atrás
  (vuelve al hub si el WebView puede retroceder).

## Compilar
```bash
bash projects/ciszugames/muzicmania/mobile/scripts/build-android.sh apk debug
bash projects/ciszugames/muzicmania/mobile/scripts/build-android.sh aab release
```
El APK/AAB queda en `src-tauri/gen/android/app/build/outputs/`.

## Publicación (pendiente de cuentas)
- Google Play Console: crear app `com.ciszunetwork.muzicmania`, configurar Play
  Games Services y App Signing (SHA-1/SHA-256), subir AAB a prueba interna.
- APK directo: firmar con keystore propio (plantilla en `config/`), publicar en
  GitHub Releases/CDN y activar la entrada en `downloads-registry.json`.
