#!/usr/bin/env python3
"""Genera iconos de app por temporada para Android/iOS/escritorio.

Uso: python3 scripts/generate-season-icons.py
Requiere Pillow y ImageMagick (`magick` o `convert`) para rasterizar los SVG.
Los iconos resultantes se versionan en res/mipmap-*/ic_launcher_<slug>.png.
"""
from pathlib import Path
import subprocess
import sys
import tempfile
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SPLASH = ROOT.parents[0] / 'launcher' / 'src-tauri' / 'splash'
ANDROID_RES = ROOT / 'src-tauri' / 'gen' / 'android' / 'app' / 'src' / 'main' / 'res'
ICONS = ROOT / 'src-tauri' / 'icons'

SEASONS = {
    'new_year': ('#0a0f24', '#facc15', '#38bdf8'),
    'valentine': ('#220814', '#fb7185', '#f472b6'),
    'spring': ('#081c16', '#86efac', '#f9a8d4'),
    'easter': ('#17112b', '#fde68a', '#c4b5fd'),
    'flowers': ('#23101a', '#f472b6', '#fb923c'),
    'summer': ('#062033', '#38bdf8', '#fde047'),
    'beach': ('#04202e', '#22d3ee', '#f9a8d4'),
    'festival': ('#160b2c', '#c084fc', '#fb923c'),
    'school': ('#111a2c', '#f59e0b', '#22d3ee'),
    'halloween': ('#120612', '#fb923c', '#a855f7'),
    'autumn': ('#20120a', '#d97706', '#f59e0b'),
    'christmas': ('#0d1f1a', '#ef4444', '#22c55e'),
}
DENSITIES = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}


def hex_rgb(value: str):
    value = value.lstrip('#')
    return tuple(int(value[i:i + 2], 16) for i in (0, 2, 4))


def magick_bin():
    for candidate in ('magick', 'convert'):
        try:
            subprocess.run([candidate, '-version'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return candidate
        except Exception:
            continue
    raise SystemExit('ImageMagick no disponible (magick/convert)')


def rasterize(svg: Path, size: int, out: Path):
    tool = magick_bin()
    args = [tool, '-background', 'none', str(svg), '-resize', f'{size}x{size}', str(out)]
    if tool == 'magick':
        args.insert(1, '-background') if False else None
    subprocess.run(args, check=True)


def make_icon(svg: Path, bg: str, c1: str, c2: str, size: int, out: Path, circular: bool = False):
    bg_rgb, c1_rgb, c2_rgb = hex_rgb(bg), hex_rgb(c1), hex_rgb(c2)
    # Fondo con degradado diagonal suave
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    grad = Image.new('RGBA', (size, size))
    gp = grad.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / max(1, (size - 1) * 2)
            r = int(bg_rgb[0] * (1 - t * .55) + c1_rgb[0] * (t * .55))
            g = int(bg_rgb[1] * (1 - t * .55) + c1_rgb[1] * (t * .55))
            b = int(bg_rgb[2] * (1 - t * .55) + c1_rgb[2] * (t * .55))
            gp[x, y] = (r, g, b, 255)
    mask = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(mask)
    if circular:
        d.ellipse((0, 0, size - 1, size - 1), fill=255)
    else:
        d.rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.22), fill=255)
    canvas.paste(grad, (0, 0), mask)
    with tempfile.TemporaryDirectory() as tmp:
        iso_path = Path(tmp) / 'iso.png'
        rasterize(svg, int(size * 0.82), iso_path)
        iso = Image.open(iso_path).convert('RGBA')
        pos = ((size - iso.width) // 2, (size - iso.height) // 2)
        canvas.alpha_composite(iso, pos)
    out.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out)


def main():
    for slug, (bg, c1, c2) in SEASONS.items():
        svg = SPLASH / 'season' / slug / 'isotipo.svg'
        if not svg.exists():
            svg = ROOT / 'src-tauri' / 'shell' / 'assets' / 'season' / slug / 'isotipo.svg'
        if not svg.exists():
            print('missing svg', slug, file=sys.stderr)
            continue
        for density, size in DENSITIES.items():
            folder = ANDROID_RES / f'mipmap-{density}'
            make_icon(svg, bg, c1, c2, size, folder / f'ic_launcher_{slug}.png')
            make_icon(svg, bg, c1, c2, size, folder / f'ic_launcher_{slug}_round.png', circular=True)
    # Icono base actual (diciembre = christmas) y assets Tauri/escritorio
    current = 'christmas'
    svg = SPLASH / 'season' / current / 'isotipo.svg'
    bg, c1, c2 = SEASONS[current]
    for density, size in DENSITIES.items():
        folder = ANDROID_RES / f'mipmap-{density}'
        make_icon(svg, bg, c1, c2, size, folder / 'ic_launcher.png')
        make_icon(svg, bg, c1, c2, size, folder / 'ic_launcher_round.png', circular=True)
    for name, size in [('icon.png', 512), ('256x256.png', 256), ('128x128.png', 128), ('128x128@2x.png', 256), ('32x32.png', 32), ('64x64.png', 64), ('512x512.png', 512)]:
        make_icon(svg, bg, c1, c2, size, ICONS / name)
    for png in (ICONS / 'ios').glob('*.png'):
        make_icon(svg, bg, c1, c2, max(20, Image.open(png).width), png)
    print('season icons generated')


if __name__ == '__main__':
    main()
