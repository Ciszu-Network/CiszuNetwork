#!/usr/bin/env bash
# Localiza el CLI de Tauri 2 instalado en el workspace (projects/ciszugames/muzicmania/website).
set -e
ROOT="$(cd "$(dirname "$0")/../../../../.." && pwd)"
BIN="$ROOT/projects/ciszugames/muzicmania/website/node_modules/.bin/tauri"
if [ ! -x "$BIN" ]; then
  echo "No se encontró Tauri CLI en $BIN. Ejecuta pnpm install en la raíz." >&2
  exit 1
fi
exec "$BIN" "$@"
