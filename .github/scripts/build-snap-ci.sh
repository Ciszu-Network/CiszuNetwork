#!/usr/bin/env bash
# Construye un paquete .snap de MuzicMania en Linux (x64 o arm64) para CI.
set -euo pipefail

ARCH="${1:-x64}"
ROOT="$(pwd)"
PKG_DIR="$ROOT/projects/ciszugames/muzicmania/packaging/snap"
CONFIG="$ROOT/projects/ciszugames/muzicmania/launcher/build.config.json"
VERSION="$(node -p "require('$CONFIG').launcherVersion")"
GAME="$(node -p "require('$CONFIG').gameVersion")"
CHANNEL="$(node -p "require('$CONFIG').channel")"

if ! command -v snapcraft >/dev/null 2>&1; then
  sudo apt-get update
  sudo apt-get install -y snapd
  sudo systemctl enable --now snapd.socket || true
  sudo snap wait system seed.loaded || true
  sudo snap install snapcraft --classic
fi

tar -C "$ROOT" \
  --exclude=projects/ciszugames/muzicmania/launcher/src-tauri/target \
  --exclude=projects/ciszugames/muzicmania/launcher/src-tauri/gen \
  -czf "$PKG_DIR/muzicmania-src.tar.gz" \
  projects/ciszugames/muzicmania/launcher/src-tauri \
  projects/ciszugames/muzicmania/launcher/release-policy.json \
  projects/ciszugames/muzicmania/launcher/release-policy.pub \
  projects/ciszugames/muzicmania/content/logos/images/not-outline/isotype/color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.svg

python3 - "$PKG_DIR/snapcraft.yaml" "$PKG_DIR/snapcraft.ci.yaml" "$VERSION" <<'PY'
import sys
import yaml

src, dst, version = sys.argv[1], sys.argv[2], sys.argv[3]
with open(src, encoding='utf-8') as fh:
    data = yaml.safe_load(fh)
data['version'] = version
part = data['parts']['muzicmania']
part['source'] = 'muzicmania-src.tar.gz'
part['build-packages'] = sorted(set((part.get('build-packages') or []) + [
    'ca-certificates',
    'curl',
    'libwebkit2gtk-4.1-dev',
    'libgtk-3-dev',
    'libayatana-appindicator3-dev',
    'librsvg2-dev',
    'libssl-dev',
    'pkg-config',
    'build-essential',
]))
with open(dst, 'w', encoding='utf-8') as fh:
    yaml.safe_dump(data, fh, sort_keys=False)
PY

cd "$PKG_DIR"
rm -f ./*.snap
sudo /snap/bin/snapcraft pack --destructive-mode --verbosity=brief
BUILT="$(find . -maxdepth 2 -name '*.snap' -type f | head -n 1)"
if [ -z "$BUILT" ]; then
  echo "Snapcraft no generó ningún .snap" >&2
  exit 1
fi
mkdir -p "$ROOT/dist"
OUT="$ROOT/dist/MuzicMania_Game-v${GAME}_Launcher-v${VERSION}_${CHANNEL}_linux_${ARCH}.snap"
cp "$BUILT" "$OUT"
ls -la "$OUT"
