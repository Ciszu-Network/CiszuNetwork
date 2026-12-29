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
  `google_server_client_id` ya está configurado en `app/src/main/res/values/strings.xml`
  con el Web Client ID público del ecosistema (`GOOGLE_LOGIN_CLIENT_ID`); el backend
  `/api/launcher/oauth/google` acepta esa audiencia. Si Google no entrega token, el
  shell cae automáticamente al login OAuth en navegador.
- `playGamesSignIn`, `unlockAchievement`, `submitScore`, `showAchievements`:
  Google Play Games Services v2. Requieren `play_games_app_id` (Play Console)
  y el meta-data `com.google.android.gms.games.APP_ID` (ya presente).
  Sin ID configurado devuelven `configured=false` sin romper la app.
- `syncNotifications`: canal `muzicmania` + notificaciones locales.
- `fcmToken`: token FCM del dispositivo (Firebase Messaging). El shell lo registra en
  `/api/launcher/push-token` y el backend puede enviar push con `sendMobilePush`
  (`FIREBASE_SERVICE_ACCOUNT_BASE64` en el vault) usando FCM HTTP v1.
- `MuzicFirebaseMessagingService`: guarda el token renovado y muestra notificaciones
  FCM con la app cerrada/en segundo plano en el canal `muzicmania`.
- `share`: hoja de compartir de Android.
- `openInAppBrowser`: Chrome Custom Tabs (`androidx.browser`).
- `requestReview`: Play In-App Review; `openStoreListing`: Play Store.
- `haptic`: vibración en hub/juego; `MainActivity` + plugin gestionan Atrás
  (vuelve al hub si el WebView puede retroceder).

## Firebase / FCM (configurado 28 dic 2026)
- Proyecto Firebase `muzicmania-1779157973357` (apps Android/iOS/Web creadas).
- `google-services.json` descargado en `src-tauri/gen/android/app/` (gitignored).
  El plugin de Google Services se aplica solo si el archivo existe, así CI sin el
  archivo sigue compilando; para APK con FCM, inyectar `GOOGLE_SERVICES_JSON` como
  secret en GitHub Actions o copiar el archivo local antes de compilar.
- SHA-1/SHA-256 debug registrados en Firebase (`F1:6D:...:64`, `A0:67:...:81`).
- La cuenta de servicio `firebase-adminsdk-fbsvc@muzicmania-1779157973357.iam.gserviceaccount.com`
  tiene clave guardada solo en el vault cifrado (`services/supabase/.env` →
  `FIREBASE_SERVICE_ACCOUNT_BASE64`, `.env.age` verificado y fuera de Git).
- El secreto de GitHub `GOOGLE_SERVICES_JSON` ya está cargado para que el APK de CI
  incluya FCM sin versionar `google-services.json`.
- La tabla `muzicmania.mobile_push_tokens` (migración `20261228000005`) está aplicada;
  `/api/launcher/push-token` registra tokens y `sendMobilePush` envía por FCM HTTP v1.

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
