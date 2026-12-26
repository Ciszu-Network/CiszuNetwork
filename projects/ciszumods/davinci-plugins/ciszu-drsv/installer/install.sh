#!/usr/bin/env bash
# ============================================================================
# Ciszu DRSV — Instalador para DaVinci Resolve / Fusion (Linux y macOS)
# Proyecto oficial de Ciszu Network (CiszuMods / DaVinci Plugins).
#
# Uso:
#   ./installer/install.sh              Instala Fuse + plantilla + extras.
#   ./installer/install.sh --dry-run    Muestra lo que haría sin copiar.
#   ./installer/install.sh --keep-legacy  No retira la versión anterior.
#
# Cierra DaVinci Resolve antes de ejecutarlo (o reinícialo al terminar).
# ============================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -f "$SCRIPT_DIR/fuses/CiszuDRSV.fuse" ]; then
  ROOT="$SCRIPT_DIR"
elif [ -f "$SCRIPT_DIR/../fuses/CiszuDRSV.fuse" ]; then
  ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
else
  echo "ERROR: no se encontró fuses/CiszuDRSV.fuse junto al instalador." >&2
  exit 1
fi

DRY_RUN=0
KEEP_LEGACY=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --keep-legacy) KEEP_LEGACY=1 ;;
    -h|--help)
      sed -n '1,15p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Opción desconocida: $arg" >&2
      exit 2
      ;;
  esac
done

OS="$(uname -s)"
case "$OS" in
  Linux)
    RESOLVE_FUSION="${CISZU_RESOLVE_FUSION_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/DaVinciResolve/Fusion}"
    FUSION_STUDIO="${HOME}/.fusion/BlackmagicDesign/Fusion"
    ;;
  Darwin)
    RESOLVE_FUSION="${CISZU_RESOLVE_FUSION_DIR:-$HOME/Library/Application Support/Blackmagic Design/DaVinci Resolve/Fusion}"
    FUSION_STUDIO="$HOME/Library/Application Support/Blackmagic Design/Fusion"
    ;;
  *)
    echo "Sistema no soportado por este script: $OS. En Windows usa installer/install.ps1." >&2
    exit 1
    ;;
esac

run() {
  if [ "$DRY_RUN" -eq 1 ]; then
    printf '  [dry-run] %s\n' "$*"
  else
    "$@"
  fi
}

install_file() {
  local src="$1" dst="$2" mode="${3:-644}"
  if [ "$DRY_RUN" -eq 1 ]; then
    echo "  copiar $(basename "$src") -> $dst"
  else
    mkdir -p "$(dirname "$dst")"
    install -m "$mode" "$src" "$dst"
  fi
}

backup_dir="$RESOLVE_FUSION/CiszuDRSV-backup/$(date +%Y%m%d-%H%M%S)"
backup_item() {
  local f="$1"
  if [ -f "$f" ]; then
    if [ "$DRY_RUN" -eq 1 ]; then
      echo "  respaldar $f -> $backup_dir/"
    else
      mkdir -p "$backup_dir"
      cp -p "$f" "$backup_dir/"
    fi
  fi
}

echo "Ciszu DRSV 2.3.0 — instalación para DaVinci Resolve"
echo "  Origen : $ROOT"
echo "  Destino: $RESOLVE_FUSION"

echo "[1/7] Fuse principal"
FUSE_DST="$RESOLVE_FUSION/Fuses/Miscellaneous/CiszuDRSV.fuse"
install_file "$ROOT/fuses/CiszuDRSV.fuse" "$FUSE_DST" 644

echo "[2/7] Plantilla Edición (Efecto + Generador) y plantilla Fusion"
TPL_EFFECT="$RESOLVE_FUSION/Templates/Edit/Effects/Ciszu"
install_file "$ROOT/templates/Edit/Effects/Ciszu/CiszuDRSV.setting" "$TPL_EFFECT/CiszuDRSV.setting" 644
if [ -f "$ROOT/templates/Edit/Effects/Ciszu/CiszuDRSV.png" ]; then
  install_file "$ROOT/templates/Edit/Effects/Ciszu/CiszuDRSV.png" "$TPL_EFFECT/CiszuDRSV.png" 644
fi
if [ -f "$ROOT/templates/Edit/Generators/Ciszu/CiszuDRSV.setting" ]; then
  TPL_GEN="$RESOLVE_FUSION/Templates/Edit/Generators/Ciszu"
  install_file "$ROOT/templates/Edit/Generators/Ciszu/CiszuDRSV.setting" "$TPL_GEN/CiszuDRSV.setting" 644
  [ -f "$ROOT/templates/Edit/Generators/Ciszu/CiszuDRSV.png" ] && install_file "$ROOT/templates/Edit/Generators/Ciszu/CiszuDRSV.png" "$TPL_GEN/CiszuDRSV.png" 644
fi
if [ -f "$ROOT/templates/Fusion/Tools/Ciszu/CiszuDRSV.setting" ]; then
  TPL_FUSION="$RESOLVE_FUSION/Templates/Fusion/Tools/Ciszu"
  install_file "$ROOT/templates/Fusion/Tools/Ciszu/CiszuDRSV.setting" "$TPL_FUSION/CiszuDRSV.setting" 644
  [ -f "$ROOT/templates/Fusion/Tools/Ciszu/CiszuDRSV.png" ] && install_file "$ROOT/templates/Fusion/Tools/Ciszu/CiszuDRSV.png" "$TPL_FUSION/CiszuDRSV.png" 644
fi

echo "[3/7] Extras (Sync Timeline, Scripts y conversor de audio)"
if [ -f "$ROOT/extras/ciszu_drsv_fit.py" ]; then
  install_file "$ROOT/extras/ciszu_drsv_fit.py" "$RESOLVE_FUSION/Scripts/Ciszu/ciszu_drsv_fit.py" 755
  install_file "$ROOT/extras/ciszu_drsv_fit.py" "$RESOLVE_FUSION/Scripts/Utility/Ciszu DRSV - Sync Timeline.py" 755
fi
if [ -f "$ROOT/extras/ciszu-drsv-convert" ]; then
  BIN_DIR="${CISZU_BIN_DIR:-$HOME/.local/bin}"
  install_file "$ROOT/extras/ciszu-drsv-convert" "$BIN_DIR/ciszu-drsv-convert" 755
  case ":$PATH:" in
    *":$BIN_DIR:"*) ;;
    *) echo "  Nota: agrega $BIN_DIR a tu PATH para usar ciszu-drsv-convert desde cualquier carpeta." ;;
  esac
fi

echo "[4/7] Carpetas de caché y presets del plugin"
if [ "$DRY_RUN" -eq 0 ]; then
  mkdir -p "$HOME/.cache/ciszu-drsv" "$HOME/.config/ciszu-drsv"
fi

echo "[5/7] Versión anterior (CiszuMusicVisualizer / Visualizador Musical)"
if [ "$KEEP_LEGACY" -eq 0 ]; then
  for legacy in \
    "$RESOLVE_FUSION/Fuses/Miscellaneous/CiszuMusicVisualizer.fuse" \
    "$RESOLVE_FUSION/Fuses/CiszuMusicVisualizer.fuse" \
    "$RESOLVE_FUSION/Templates/Edit/Effects/Ciszu/VisualizadorMusical.setting" \
    "$RESOLVE_FUSION/Templates/Edit/Effects/Ciszu/VisualizadorMusical.png"; do
    if [ -f "$legacy" ]; then
      backup_item "$legacy"
      run rm -f "$legacy"
    fi
  done
else
  echo "  (conservada por --keep-legacy)"
fi

echo "[6/7] Copia opcional para Fusion Studio"
if [ -d "$FUSION_STUDIO" ]; then
  install_file "$ROOT/fuses/CiszuDRSV.fuse" "$FUSION_STUDIO/Fuses/Miscellaneous/CiszuDRSV.fuse" 644
  install_file "$ROOT/templates/Edit/Effects/Ciszu/CiszuDRSV.setting" "$FUSION_STUDIO/Templates/Edit/Effects/Ciszu/CiszuDRSV.setting" 644
  [ -f "$ROOT/templates/Edit/Generators/Ciszu/CiszuDRSV.setting" ] && install_file "$ROOT/templates/Edit/Generators/Ciszu/CiszuDRSV.setting" "$FUSION_STUDIO/Templates/Edit/Generators/Ciszu/CiszuDRSV.setting" 644
  [ -f "$ROOT/templates/Fusion/Tools/Ciszu/CiszuDRSV.setting" ] && install_file "$ROOT/templates/Fusion/Tools/Ciszu/CiszuDRSV.setting" "$FUSION_STUDIO/Templates/Fusion/Tools/Ciszu/CiszuDRSV.setting" 644
  if [ -f "$ROOT/templates/Edit/Effects/Ciszu/CiszuDRSV.png" ]; then
    install_file "$ROOT/templates/Edit/Effects/Ciszu/CiszuDRSV.png" "$FUSION_STUDIO/Templates/Edit/Effects/Ciszu/CiszuDRSV.png" 644
  fi
else
  echo "  (Fusion Studio no detectado; solo Resolve)"
fi
echo "[7/7] Permisos y cierre"

echo
if [ "$DRY_RUN" -eq 1 ]; then
  echo "Simulación completada. No se modificó ningún archivo."
  exit 0
fi

echo "Instalación completada."
echo "  1. Reinicia DaVinci Resolve."
echo "  2. Edición: Efectos > Ciszu > Ciszu DRSV (o Generadores > Ciszu > Ciszu DRSV)."
echo "  3. Fusión: Add Tool > Fuses > Ciszu DRSV o Plantillas > Herramientas > Ciszu DRSV."
echo "  4. Coloca tu audio en la pista de AUDIO de la timeline y ejecuta Workspace > Scripts > Ciszu DRSV - Sync Timeline."
echo "  5. El plugin cargará automáticamente el audio de la timeline (Audio: Auto Timeline)."
echo
echo "Créditos: Ciszuko Antony / Ciszu Network — https://www.ciszu.run.place"
