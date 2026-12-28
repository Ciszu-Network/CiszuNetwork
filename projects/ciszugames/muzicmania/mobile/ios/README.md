# MuzicMania Mobile — iOS

Proyecto iOS preparado sobre Tauri v2. La compilación y firma requieren macOS
con Xcode 16+ (no es posible compilar iOS en Linux/Windows).

## Estructura
- `MuzicMobilePlugin.swift`: plugin nativo con Game Center (logros/leaderboards),
  notificaciones locales, compartir, `SFSafariViewController` (navegador in-app),
  `SKStoreReviewController` (review App Store), permisos y hápticos.
- `Info.plist.additions.xml`: orientación landscape, scheme `muzicmania`, claves
  de configuración pública (`GoogleIosClientId`, `AppStoreId`).
- `MuzicMania.entitlements`: entitlement de Game Center.
- Versión: `versions/ios/1.0.0-beta/manifest.json`.

## Generar el proyecto Xcode (en macOS)
```bash
export JAVA_HOME=/ruta/jdk-17
export ANDROID_HOME=/ruta/android-sdk
pnpm --dir projects/ciszugames/muzicmania/mobile ios:init   # tauri ios init
```
1. Copia `MuzicMobilePlugin.swift` en `src-tauri/gen/apple/Sources/` y añádelo al target.
2. Fusiona `Info.plist.additions.xml` en `src-tauri/gen/apple/muzicmania_iOS/Info.plist`.
3. Añade `MuzicMania.entitlements` al target y activa Game Center en App Store Connect.
4. Rellena `GoogleIosClientId` / `AppStoreId` cuando existan las cuentas.
5. Firebase iOS: `GoogleService-Info.plist` descargado en esta carpeta (gitignored) y
   copiado por `scripts/prepare-ios-ci.py` a `Sources/`; integrar Firebase Messaging/APNs
   con Xcode/SPM cuando exista Apple Developer Program. El plugin Swift expone
   `fcmToken` con `configured=false` hasta ese paso.
6. `pnpm --dir projects/ciszugames/muzicmania/mobile ios:build` y archiva con Xcode Organizer.

Sin Apple Developer Program ni Mac, el código queda listo pero no se puede
firmar ni subir a TestFlight/App Store.
