#!/usr/bin/env python3
"""Prepara el proyecto iOS generado por `tauri ios init` para CI:
- copia el plugin Swift nativo a Sources/ (XcodeGen lo incluye al regenerar)
- fusiona ios/Info.plist.additions.xml y los client IDs públicos de Google
- copia los entitlements de Game Center
- regenera el .xcodeproj con xcodegen
"""
import os
import plistlib
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GEN = ROOT / "src-tauri" / "gen" / "apple"


def fail(message: str) -> None:
    print(f"[ios-ci] ERROR: {message}", file=sys.stderr)
    raise SystemExit(1)


if not GEN.is_dir():
    fail(f"No existe {GEN}; ejecuta antes `tauri ios init`.")

# 1) Plugin Swift nativo dentro de Sources (project.yml incluye Sources/)
sources_dir = GEN / "Sources"
sources_dir.mkdir(parents=True, exist_ok=True)
shutil.copy2(ROOT / "ios" / "MuzicMobilePlugin.swift", sources_dir / "MuzicMobilePlugin.swift")

# 2) Localizar Info.plist y entitlements generados
plist_files = sorted(GEN.rglob("Info.plist"))
if not plist_files:
    fail("No se encontró Info.plist generado en gen/apple.")
info_path = next((p for p in plist_files if "iOS" in str(p.parent)), plist_files[0])
with info_path.open("rb") as fh:
    info = plistlib.load(fh)

# 3) Fusionar claves de ios/Info.plist.additions.xml
additions = ROOT / "ios" / "Info.plist.additions.xml"
if additions.exists():
    wrapper = plistlib.loads(b"<plist version=\"1.0\"><dict>" + additions.read_bytes() + b"</dict></plist>")
    for key, value in wrapper.items():
        info[key] = value

# 4) Client IDs públicos de Google (variables de entorno/secretos, nunca secretos OAuth)
server_id = os.environ.get("GOOGLE_MOBILE_SERVER_CLIENT_ID", "").strip()
ios_id = os.environ.get("GOOGLE_IOS_CLIENT_ID", "").strip()
if server_id:
    info["GoogleServerClientId"] = server_id
if ios_id:
    info["GoogleIosClientId"] = ios_id
    url_types = info.get("CFBundleURLTypes") or []
    scheme = f"com.googleusercontent.apps.{ios_id.replace('.apps.googleusercontent.com', '')}"
    if not any(scheme in (item.get("CFBundleURLSchemes") or []) for item in url_types if isinstance(item, dict)):
        url_types.append({
            "CFBundleURLName": "com.ciszunetwork.muzicmania.google",
            "CFBundleURLSchemes": [scheme, "muzicmania"],
        })
    info["CFBundleURLTypes"] = url_types

with info_path.open("wb") as fh:
    plistlib.dump(info, fh)

# 5) Entitlements de Game Center
entitlements = sorted(GEN.rglob("*.entitlements"))
if entitlements:
    shutil.copy2(ROOT / "ios" / "MuzicMania.entitlements", entitlements[0])
else:
    target = info_path.parent / f"{info_path.parent.name}.entitlements"
    shutil.copy2(ROOT / "ios" / "MuzicMania.entitlements", target)

# 6) Regenerar el proyecto Xcode con el plugin incluido
xcodegen = shutil.which("xcodegen")
if xcodegen:
    subprocess.run([xcodegen, "generate"], cwd=GEN, check=True)
else:
    print("[ios-ci] Aviso: xcodegen no está en PATH; se omite regenerar el proyecto.", file=sys.stderr)

print(f"[ios-ci] Listo: plugin + Info.plist ({info_path}) + entitlements.")
