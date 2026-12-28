#!/usr/bin/env bash
# Instala el APK debug en un teléfono/emulador conectado y (opcionalmente) abre
# la pantalla en el escritorio con scrcpy (visualización y control tipo Android Studio).
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/android-env.sh
APK="${1:-src-tauri/gen/android/app/build/outputs/apk/universal/debug/app-universal-debug.apk}"
if [ ! -f "$APK" ]; then
  echo "APK no encontrado: $APK. Ejecuta primero: bash scripts/build-android.sh apk debug -t aarch64" >&2
  exit 1
fi
adb devices
adb install -r "$APK"
adb shell am start -n com.ciszunetwork.muzicmania/.MainActivity
if command -v scrcpy >/dev/null 2>&1; then
  echo "Abriendo scrcpy (ctrl+c para cerrar la vista del teléfono)…"
  exec scrcpy --stay-awake --turn-screen-off
else
  echo "scrcpy no está instalado; usa el teléfono o instala scrcpy/Android Studio."
fi
