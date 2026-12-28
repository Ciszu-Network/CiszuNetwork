#!/usr/bin/env bash
# Compila MuzicMania Mobile para Android.
# Uso: build-android.sh [apk|aab] [debug|release] [--target aarch64|armv7|x86_64]
set -euo pipefail
cd "$(dirname "$0")/.."
source scripts/android-env.sh
FORMAT="${1:-apk}"
BUILD="${2:-debug}"
shift 2 2>/dev/null || true
ARGS=()
case "$FORMAT" in
  apk) ARGS+=("--apk") ;;
  aab) ARGS+=("--aab") ;;
  *) echo "Formato inválido: $FORMAT (usa apk o aab)" >&2; exit 2 ;;
esac
case "$BUILD" in
  debug) ARGS+=("--debug") ;;
  release) ;;
  *) echo "Build inválido: $BUILD (usa debug o release)" >&2; exit 2 ;;
esac
echo "[mobile] Android $FORMAT $BUILD · versión $(node -e "console.log(require('./build.config.json').mobileVersion)")"
bash scripts/tauri-bin.sh android build "${ARGS[@]}" "$@"
