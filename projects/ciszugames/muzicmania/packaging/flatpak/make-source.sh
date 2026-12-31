#!/usr/bin/env bash
# Genera el archivo fuente mínimo para Flatpak/AUR a partir de un tag.
# Uso: ./make-source.sh [tag] [salida]
set -euo pipefail

REPO="${CISZU_REPO:-}"
if [ -z "$REPO" ] || [ ! -d "$REPO" ]; then
  REPO="$(cd "$(dirname "$0")/../../../.." && pwd)"
fi
TAG="${1:-launcher-v2.6.49-beta}"
OUT="${2:-$REPO/.opencode/temp/muzicmania-2.6.49-src.tar.gz}"

mkdir -p "$(dirname "$OUT")"
git -C "$REPO" archive --format=tar.gz --prefix= -o "$OUT" "$TAG" \
  projects/ciszugames/muzicmania/launcher/src-tauri \
  projects/ciszugames/muzicmania/launcher/release-policy.json \
  projects/ciszugames/muzicmania/launcher/release-policy.pub \
  projects/ciszugames/muzicmania/packaging/assets \
  projects/ciszugames/muzicmania/content/logos/images/not-outline/isotype/color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.svg

echo "Fuente: $OUT"
sha256sum "$OUT"
