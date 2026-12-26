#!/usr/bin/env bash
# ============================================================================
# build-package.sh — Genera los artefactos descargables de Ciszu DRSV:
#   dist/ciszu-drsv-2.3.0.drfx     (plantilla Edición para Resolve)
#   dist/ciszu-drsv-2.3.0.tar.gz   (paquete completo: Fuse + plantilla + extras)
# Uso: ./extras/build-package.sh
# ============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
VERSION="2.3.0"
OUT="$ROOT/dist"
STAGE="$OUT/ciszu-drsv-$VERSION"

rm -rf "$OUT"
mkdir -p "$OUT" "$STAGE"

cp -p "$ROOT/README.md" "$ROOT/LICENSE" "$ROOT/metadata.json" "$STAGE/"
mkdir -p "$STAGE/installer" "$STAGE/fuses" "$STAGE/templates/Edit/Effects/Ciszu" "$STAGE/templates/Edit/Generators/Ciszu" "$STAGE/templates/Fusion/Tools/Ciszu" "$STAGE/extras" "$STAGE/test-audios" "$STAGE/artwork" "$STAGE/tools"
cp -p "$ROOT/installer/install.sh" "$ROOT/installer/install.ps1" "$STAGE/installer/"
cp -p "$ROOT/fuses/CiszuDRSV.fuse" "$STAGE/fuses/"
cp -p "$ROOT/templates/Edit/Effects/Ciszu/CiszuDRSV.setting" "$ROOT/templates/Edit/Effects/Ciszu/CiszuDRSV.png" "$STAGE/templates/Edit/Effects/Ciszu/"
cp -p "$ROOT/templates/Edit/Generators/Ciszu/CiszuDRSV.setting" "$ROOT/templates/Edit/Generators/Ciszu/CiszuDRSV.png" "$STAGE/templates/Edit/Generators/Ciszu/"
cp -p "$ROOT/templates/Fusion/Tools/Ciszu/CiszuDRSV.setting" "$ROOT/templates/Fusion/Tools/Ciszu/CiszuDRSV.png" "$STAGE/templates/Fusion/Tools/Ciszu/"
cp -p "$ROOT/extras/ciszu-drsv-convert" "$ROOT/extras/ciszu_drsv_fit.py" "$STAGE/extras/"
cp -p "$ROOT/tools/"* "$STAGE/tools/" 2>/dev/null || true
cp -p "$ROOT/test-audios/"* "$STAGE/test-audios/" 2>/dev/null || true
cp -p "$ROOT/artwork/preview.png" "$STAGE/artwork/"

# .drfx: solo plantilla de Edición (formato oficial de bundles de Resolve)
DRFX_DIR="$OUT/drfx-root"
mkdir -p "$DRFX_DIR/Edit/Effects/Ciszu" "$DRFX_DIR/Edit/Generators/Ciszu" "$DRFX_DIR/Fusion/Tools/Ciszu"
cp -p "$ROOT/templates/Edit/Effects/Ciszu/CiszuDRSV.setting" "$ROOT/templates/Edit/Effects/Ciszu/CiszuDRSV.png" "$DRFX_DIR/Edit/Effects/Ciszu/"
cp -p "$ROOT/templates/Edit/Generators/Ciszu/CiszuDRSV.setting" "$ROOT/templates/Edit/Generators/Ciszu/CiszuDRSV.png" "$DRFX_DIR/Edit/Generators/Ciszu/"
cp -p "$ROOT/templates/Fusion/Tools/Ciszu/CiszuDRSV.setting" "$ROOT/templates/Fusion/Tools/Ciszu/CiszuDRSV.png" "$DRFX_DIR/Fusion/Tools/Ciszu/"
( cd "$DRFX_DIR" && zip -q -r -X "$OUT/ciszu-drsv-$VERSION.drfx" Edit Fusion )
rm -rf "$DRFX_DIR"

# Paquete completo
( cd "$OUT" && tar -czf "ciszu-drsv-$VERSION.tar.gz" "ciszu-drsv-$VERSION" )
rm -rf "$STAGE"

echo "Paquetes generados en $OUT:"
ls -lh "$OUT"/ciszu-drsv-"$VERSION".*
echo "Contenido del .drfx:"
unzip -l "$OUT/ciszu-drsv-$VERSION.drfx"
