# Versiones de MuzicMania Mobile

La app móvil tiene **versión propia** (`mobileVersion` en `build.config.json`),
independiente del launcher de escritorio (`2.6.43`) y del juego (`2.1.1`).

```text
versions/
├── android/
│   └── 1.0.0-beta/
│       └── manifest.json   # versionCode, SDK, ABIs, formatos, estado, artefactos
└── ios/
    └── 1.0.0-beta/
        └── manifest.json   # buildNumber, iOS mínimo, estado, App Store
```

Cada versión nueva crea su carpeta `versions/<os>/<semver>/manifest.json` y se
refleja en:
- `build.config.json` (`mobileVersion`, `versionCode`, `buildNumber`, `releaseTag`)
- `src-tauri/tauri.conf.json` (`version`)
- `src-tauri/gen/android/app/build.gradle.kts` (`versionName`, `versionCode`)
- `projects/ciszugames/muzicmania/website/src/data/mobile-downloads.json` (botones de descarga)
- `projects/ciszugames/muzicmania/mobile/docs/documentation/MOBILE_APP_SYSTEM.md` (changelog)
