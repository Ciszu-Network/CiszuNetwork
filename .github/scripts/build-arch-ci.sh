#!/usr/bin/env bash
# Construye el paquete Arch Linux (.pkg.tar.zst) x86_64 dentro de Docker.
set -euo pipefail

ROOT="$(pwd)"
CONFIG="$ROOT/projects/ciszugames/muzicmania/launcher/build.config.json"
VERSION="$(node -p "require('$CONFIG').launcherVersion")"
GAME="$(node -p "require('$CONFIG').gameVersion")"
CHANNEL="$(node -p "require('$CONFIG').channel")"
OUT_NAME="MuzicMania_Game-v${GAME}_Launcher-v${VERSION}_${CHANNEL}_linux_x64.pkg.tar.zst"
TMP_DIR="$ROOT/.opencode/temp"
mkdir -p "$ROOT/dist" "$TMP_DIR"

cat > "$TMP_DIR/arch-inner.sh" <<'INNER'
set -euo pipefail
pacman -Syu --noconfirm --needed >/dev/null
pacman -S --noconfirm --needed rust cargo pkgconf openssl gtk3 webkit2gtk-4.1 libayatana-appindicator librsvg >/dev/null
id builder >/dev/null 2>&1 || useradd -m -u 1001 builder
mkdir -p /tmp/pkgbuild
cat > /tmp/pkgbuild/PKGBUILD <<'PKGEND'
pkgname=muzicmania
pkgver=__VERSION__
pkgrel=1
pkgdesc="Ecosistema rítmico de alto rendimiento"
arch=("x86_64")
url="https://muzicmania.ciszu.run.place"
license=("MIT")
depends=("webkit2gtk-4.1" "gtk3" "libayatana-appindicator")
options=(!debug !strip)
build() {
  cd /src
  cargo build --release --locked --manifest-path projects/ciszugames/muzicmania/launcher/src-tauri/Cargo.toml
}
package() {
  cd /src
  install -Dm755 projects/ciszugames/muzicmania/launcher/src-tauri/target/release/muzicmania "$pkgdir/usr/bin/muzicmania"
  install -Dm644 projects/ciszugames/muzicmania/packaging/assets/network.ciszu.muzicmania.desktop "$pkgdir/usr/share/applications/network.ciszu.muzicmania.desktop"
  install -Dm644 projects/ciszugames/muzicmania/packaging/assets/network.ciszu.muzicmania.metainfo.xml "$pkgdir/usr/share/metainfo/network.ciszu.muzicmania.metainfo.xml"
  install -Dm644 projects/ciszugames/muzicmania/launcher/src-tauri/icons/512x512.png "$pkgdir/usr/share/icons/hicolor/512x512/apps/network.ciszu.muzicmania.png"
  install -Dm644 projects/ciszugames/muzicmania/launcher/src-tauri/LICENSE.txt "$pkgdir/usr/share/licenses/$pkgname/LICENSE"
}
PKGEND
sed -i "s/__VERSION__/${VERSION}/g" /tmp/pkgbuild/PKGBUILD
chown -R builder:builder /tmp/pkgbuild
chown -R builder:builder /src/projects/ciszugames/muzicmania/launcher/src-tauri/target 2>/dev/null || true
su -s /bin/bash builder -c "cd /tmp/pkgbuild && makepkg --nodeps --force --noconfirm"
cp /tmp/pkgbuild/*.pkg.tar.zst "/src/dist/${OUT_NAME}"
INNER

docker run --rm \
  -v "$ROOT:/src" \
  -w /src \
  -e VERSION="$VERSION" \
  -e OUT_NAME="$OUT_NAME" \
  archlinux:base-devel bash /src/.opencode/temp/arch-inner.sh
ls -la "$ROOT/dist/$OUT_NAME"
