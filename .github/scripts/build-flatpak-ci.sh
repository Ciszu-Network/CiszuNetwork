#!/usr/bin/env bash
# Construye un bundle Flatpak de MuzicMania en Linux (x64 o arm64) para CI.
set -euo pipefail

ARCH="${1:-x64}"
ROOT="$(pwd)"
PKG_DIR="$ROOT/projects/ciszugames/muzicmania/packaging/flatpak"
CONFIG="$ROOT/projects/ciszugames/muzicmania/launcher/build.config.json"
VERSION="$(node -p "require('$CONFIG').launcherVersion")"
GAME="$(node -p "require('$CONFIG').gameVersion")"
CHANNEL="$(node -p "require('$CONFIG').channel")"
WORK_BASE="$ROOT/.opencode/temp/flatpak-${ARCH}"
WORK="$WORK_BASE/work"

rm -rf "$WORK_BASE"
mkdir -p "$WORK"

if ! command -v flatpak-builder >/dev/null 2>&1 || ! command -v flatpak >/dev/null 2>&1; then
  sudo apt-get update
  sudo apt-get install -y flatpak flatpak-builder python3-pip git
fi

sudo flatpak remote-add --if-not-exists flathub https://flathub.org/repo/flathub.flatpakrepo
sudo flatpak install -y --noninteractive flathub \
  org.gnome.Platform//50 org.gnome.Sdk//50 \
  org.freedesktop.Sdk.Extension.rust-stable//25.08

python3 -m pip install --quiet --break-system-packages 'aiohttp<4.0.0,>=3.9.5' 'PyYAML<7.0.0,>=6.0.2' 'tomlkit>=0.13.3,<1.0'
curl -fsSL https://raw.githubusercontent.com/flatpak/flatpak-builder-tools/master/cargo/flatpak-cargo-generator.py \
  -o "$WORK/flatpak-cargo-generator.py"
python3 "$WORK/flatpak-cargo-generator.py" \
  "$ROOT/projects/ciszugames/muzicmania/launcher/src-tauri/Cargo.lock" \
  -o "$PKG_DIR/cargo-sources.ci.json"

git archive --format=tar.gz --prefix= \
  -o "$PKG_DIR/ci-source.tar.gz" HEAD \
  projects/ciszugames/muzicmania/launcher/src-tauri \
  projects/ciszugames/muzicmania/launcher/release-policy.json \
  projects/ciszugames/muzicmania/launcher/release-policy.pub \
  projects/ciszugames/muzicmania/packaging/assets \
  projects/ciszugames/muzicmania/content/logos/images/not-outline/isotype/color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.svg

python3 - "$PKG_DIR/network.ciszu.muzicmania.yml" "$PKG_DIR/ci.yml" <<'PY'
import sys
import yaml

src, dst = sys.argv[1], sys.argv[2]
with open(src, encoding='utf-8') as fh:
    manifest = yaml.safe_load(fh)
manifest['runtime-version'] = '50'
module = manifest['modules'][0]
module['sources'] = [
    {'type': 'archive', 'path': 'ci-source.tar.gz'},
    'cargo-sources.ci.json',
]
module['build-commands'] = ['''
set -e
CARGO_TOML="$(find . -path '*muzicmania/launcher/src-tauri/Cargo.toml' | head -n 1)"
if [ -z "$CARGO_TOML" ]; then echo 'Cargo.toml no encontrado en la fuente Flatpak' >&2; exit 1; fi
SRC_DIR="$(dirname "$CARGO_TOML")"
ASSETS_DIR="$(find . -type d -path '*muzicmania/packaging/assets' | head -n 1)"
cargo build --release --manifest-path "$CARGO_TOML"
install -Dm755 "$SRC_DIR/target/release/muzicmania" /app/bin/muzicmania
install -Dm644 "$ASSETS_DIR/network.ciszu.muzicmania.desktop" /app/share/applications/network.ciszu.muzicmania.desktop
install -Dm644 "$ASSETS_DIR/network.ciszu.muzicmania.metainfo.xml" /app/share/metainfo/network.ciszu.muzicmania.metainfo.xml
install -Dm644 "$SRC_DIR/icons/512x512.png" /app/share/icons/hicolor/512x512/apps/network.ciszu.muzicmania.png
install -Dm644 "$SRC_DIR/LICENSE.txt" /app/share/licenses/network.ciszu.muzicmania/LICENSE
'''.strip()]
with open(dst, 'w', encoding='utf-8') as fh:
    yaml.safe_dump(manifest, fh, sort_keys=False)
PY

flatpak list --runtime --columns=application,arch,branch,installation | grep -E 'gnome|rust-stable' || true
flatpak-builder --force-clean --disable-rofiles-fuse \
  --repo="$WORK_BASE/repo" --state-dir="$WORK_BASE/state" \
  "$WORK_BASE/build" "$PKG_DIR/ci.yml"

mkdir -p "$ROOT/dist"
OUT="$ROOT/dist/MuzicMania_Game-v${GAME}_Launcher-v${VERSION}_${CHANNEL}_linux_${ARCH}.flatpak"
rm -f "$OUT"
flatpak build-bundle "$WORK_BASE/repo" "$OUT" network.ciszu.muzicmania \
  --runtime-repo=https://dl.flathub.org/repo/flathub.flatpakrepo

ls -la "$OUT"
