#!/usr/bin/env bash
# Compila MuzicMania Mobile para iOS. Requiere macOS + Xcode 16+.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ "$(uname -s)" != "Darwin" ]; then
  echo "iOS requiere macOS con Xcode 16+ y Apple Developer Program. Este host es $(uname -s)." >&2
  echo "Consulta projects/ciszugames/muzicmania/mobile/ios/README.md para el flujo en Mac/CI." >&2
  exit 1
fi
bash scripts/tauri-bin.sh ios build "$@"
