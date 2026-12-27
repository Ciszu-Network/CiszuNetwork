# BRAND_PLAN — Plan de Marca Visual de MuzicMania

Versión: 1.0.4
Actualización: 2026-12-27
Identificador: BRAND_PLAN_V1.0.4_2026_12_27_muzicmania

> **Definición**: plan de marca **visual** del juego de ritmo **MuzicMania**: diseño y
> variantes de logos, paleta neon del juego, tipografía, arrowskins, particleskins, portadas
> de álbumes musicales y reglas de maquetación del arte del juego (web + app Tauri).

---

## 1. Propósito y alcance

Este documento es la **biblia visual** de MuzicMania: centraliza el diseño de logos (isotipo
y logotipo), la paleta neon extendida, la tipografía (Exo_2, Rajdhani, Century Gothic), los
arrowskins (flechas de notas), los particleskins, las portadas de los álbumes musicales y las
reglas de uso del arte en la web (`muzicmania.vercel.app`), la app desktop (Tauri) y el
schema de datos. Se apoya en la marca matriz de `ciszu/docs/documentation/BRAND_PLAN.md` y en
los sistemas técnicos (`COLOR_SYSTEM.md`, `STYLES_SYSTEM.md`, `ICON_SYSTEM.md`).

Alcance: identidad visual del juego en todas sus superficies.

## 2. Identidad de la marca visual

| Dato | Valor |
|---|---|
| Nombre | MuzicMania |
| Marca matriz | Ciszu Network |
| Web | `muzicmania.vercel.app` |
| Paleta núcleo | Neon violeta/cian + brand azul |
| Tipografía web | Exo_2 (sans) + Rajdhani (header) + Century Gothic (accent) |
| Fondo | `#000000` / `#000617` (bg-darker) |

### 2.1 Propuesta visual

- Estética **neon inmersiva** (violeta/cian) sobre negro, con acentos musicales.
- Flechas de juego (arrowskins) con skins configurables por estilo.
- Álbumes musicales con portadas propias (`content/music/albums/`).

## 3. Diseño de logos

### 3.1 Piezas de marca

| Pieza | Descripción | Ubicación |
|---|---|---|
| **Isotipo** | Símbolo del juego (degradado, invertido, monocromo y combinaciones z/c) | `content/logos/images/not-outline/isotype/` |
| **Logotipo** | Texto "MuzicMania" (degradado, invertido, monocromo y combinaciones z/c) | `content/logos/images/not-outline/logotype/` |

### 3.2 Nomenclatura de archivos

```
muzicmania_logo_isotipo_notoutline_{degradado_color|degradado_invertido_color|monocromo_z*_c*|color_z*_c*}.{ai|png|svg|webp}
muzicmania_logotipo_{degradado_color|degradado_invertido_color|monocromo_z*_c*|color_z*_c*}.{ai|png|svg|webp}
muzicmania_logo_isotipo_notoutline_*_background.{svg|png|webp}
muzicmania_logotipo_*_background.{svg|png|webp}
```

- `notoutline` = sin trazo (sobre fondos oscuros).
- Familias: `gradient` (degradado), `monochrome` (monocromo) y `color` (color sólido/combinaciones).
- `z` = color de fondo/zone; `c` = color del contenido (p. ej. `zwhite_cpurple`, `zblack_cblue`).
- `invertido` = intercambio de azul por morado y morado por azul conservando luminancia/saturación.
- Formatos: `.ai` (PDF vectorial Illustrator-compatible), `.svg`, `.png` y `.webp`; las muestras de perfil van en `samples/background/{isotype|logotype}/...`.

### 3.3 Variantes disponibles

| Pieza | Familia / archivo |
|---|---|
| Isotipo degradado color (original) | `gradient/color/muzicmania_logo_isotipo_notoutline_degradado_color.{ai,svg,png}` |
| Isotipo degradado invertido | `gradient/color/muzicmania_logo_isotipo_notoutline_degradado_invertido_color.{ai,svg,png,webp}` |
| Isotipo monocromo | `monochrome/muzicmania_logo_isotipo_notoutline_monocromo_z{black|white}_c{black|white}.{ai,svg,png,webp}` |
| Isotipo color combinado | `color/muzicmania_logo_isotipo_notoutline_color_zwhite_cpurple`, `..._zblack_cblue`, `..._zwhite_cblue`, `..._zblack_cpurple`, `..._zpurple_cwhite`, `..._zblue_cblack` |
| Isotipo base sólido (web/hub) | `color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.{svg,png,webp}` — sin degradado, usado por defecto en el hub |
| Isotipos de temporada (12) | `isotype/season/<slug>/muzicmania_logo_isotipo_notoutline_season_<slug>_color.{svg,png,webp}` (slugs: `new_year`, `valentine`, `spring`, `easter`, `flowers`, `summer`, `beach`, `festival`, `school`, `halloween`, `autumn`, `christmas`) |
| Logotipo degradado color (original) | `gradient/color/muzicmania_logotipo_degradado_color.{ai,svg,png}` |
| Logotipos de temporada (12) | `logotype/season/<slug>/muzicmania_logotipo_notoutline_season_<slug>_color.{svg,png,webp}` (mismos slugs que el isotipo; color y degradado propios de la temporada) |
| Logotipo degradado invertido | `gradient/color/muzicmania_logotipo_degradado_invertido_color.{ai,svg,png,webp}` |
| Logotipo monocromo/color | `monochrome/muzicmania_logotipo_monocromo_z*_c*`, `color/muzicmania_logotipo_color_z*_c*` (mismas 10 combinaciones) |
| Muestras con fondo | `samples/background/isotype/..._background.{svg,png,webp}` y `samples/background/logotype/..._background.{svg,png,webp}` (1024×1024; isotipo con margen 16 %, logotipo 12 %) |

### 3.4 Reglas del diseño del logo

- El logo sin trazo se usa sobre fondos oscuros del juego.
- Degradado reservado a piezas destacadas; en web preferir `.svg`.
- **Origen de variantes:** se derivan de los SVG oficiales existentes; no se regeneran con IA ni se alteran los archivos originales. Paleta usada: morado `#a900df`, azul `#293eff`, blanco `#ffffff`, negro `#000000`.
- **Uso en perfiles:** la foto de perfil de las cuentas oficiales usa una muestra con fondo (`_background.png`); `@muzicmania` = degradado color, `@muzicmania_anticheat` = degradado invertido, `@automod` = `zwhite_cpurple`.
- **Prohibido**: deformar, rotar, cambiar colores arbitrariamente o recomponer el símbolo.
- **Isotipo base en el hub:** sólido `ztransparent_cpurple` sin degradado (el degradado queda reservado al logotipo y piezas destacadas).
- **Temporadas:** cada temporada tiene su propio isotipo y logotipo reales en `isotype/season/<slug>/` y `logotype/season/<slug>/` con la paleta de temporada. Se usan `SeasonIsotipo` y `SeasonLogotype` en la web (header, footer, home, play, Information y branding) y `season/<slug>/{isotipo,logo}.svg` en el launcher; nunca se superponen emojis sobre el logo base (`SeasonLogoAccessory` retirado).

## 4. Paleta de marca

Fuente completa: `COLOR_SYSTEM.md`. Paleta extendida del juego:

| Token | Hex | Uso |
|---|---|---|
| **Neon-violet** | `#7830d0` | Modos violeta |
| **Neon-sky** | `#56d5ff` | Variante cyan |
| **Neon-electric** | `#0099ff` | Eléctrico |
| **Neon-cyan** | `#68cfff` | Glow cyan, gradientes |
| **Neon-orange** | `#ff6600` | Avisos/energía |
| **Neon-yellow** | `#ffd900` | Estrellas/premios |
| **Neon-red** | `#ff0000` | Errores/danger |
| **Neon-green** | `#00ff88` | Éxito, puntos, validación |
| **Neon-purple** | `#4800ff` | Profundidad, violeta |
| **Brand** | `#233f92` | Color de marca |
| **Bg-dark** | `#000000` | Fondo principal |
| **Bg-darker** | `#000617` | Fondo más profundo (juego) |

Regla: **neon violeta/cian sobre negro** con acentos por estado (verde=éxito, rojo=error,
amarillo=estrellas).

## 5. Tipografía

| Tipo | Fuente | Uso |
|---|---|---|
| Sans (cuerpo) | **Exo_2** | `--font-sans` en `globals.css` |
| Header (títulos) | **Rajdhani** | `--font-header` en `globals.css` |
| Accent | **Century Gothic** | `--font-accent` (token propio del juego) |

- Cargadas con `next/font/google` (subset `latin`) y token `--font-century-gothic`.
- Century Gothic es el toque distintivo del juego (fuente en `shared/fonts/CenturyGothic.ttf`).

## 6. Multimedia y maquetación

### 6.1 Arrowskins (flechas de juego)

| Skin | Estilo | Ubicación |
|---|---|---|
| `default` | Flechas por defecto | `content/arrowskins/default/` |
| `default_round` | Redondeadas | `content/arrowskins/default_round/` |
| `default_simplify` | Simplificadas | `content/arrowskins/default_simplify/` |
| `circle` / `circle_full` | Circulares | `content/arrowskins/circle/`, `circle_full/` |
| `rectangle` / `rectangle_full` | Rectangulares | `content/arrowskins/rectangle/`, `rectangle_full/` |
| `header` / `header_full` | Header | `content/arrowskins/header/`, `header_full/` |
| `maniac` / `manic_round` | Maniac | `content/arrowskins/maniac/`, `manic_round/` |
| `stylish` / `stylish_round` | Stiloso | `content/arrowskins/stylish/`, `stylish_round/` |

- Cada skin incluye flechas (arriba/abajo/izquierda/derecha), estados `-press`/`-fail`,
  `hold-head`/`hold-tail`/`hold-trail` y `skin.json`.
- Formatos: `.svg` (y `.png` en `default`).

### 6.2 Particleskins

| Skin | Ubicación |
|---|---|
| `default` | `content/particleskins/default/` (`particle.png`, `particle.svg`, `skin.json`) |

### 6.3 Música y portadas

| Álbum | Pistas | Ubicación |
|---|---|---|
| **Genesis Neon** | `cyber_beat`, `digital_soul`, `neon_dreams`, `oled_darkness` | `content/music/albums/genesis_neon/` |
| **Prism Overture** | `prism_overture`, `solar_cadence`, `echo_chamber`, `rival_frequency`, `forge_of_beats`, `bazaar_pulse`, `starfall_stage`, `story_lantern`, `glass_pause`, `tuning_lantern`, `victory_horizon`, `silent_combo` | `content/music/albums/prism_overture/` |

- Cada pista tiene `cover.png`/`cover.webp` (1024×1024), `banner.png`/`banner.webp` (1200×400), `disc.svg`, `about_readme.md/txt`, `license.md/txt`, `<slug>.json` y el audio en `.mp3` (192k con portada) / `.ogg` (Vorbis q5) / `.opus` (96k).
- El álbum tiene `cover.png`/`cover.webp`, `about_readme.md/txt`, `playlist.md/txt` y `license.md/txt`.
- La portada de cada álbum mantiene la paleta neon del juego.
- **Prism Overture** (26 dic 2026) es el segundo Albumony: doce temas temáticos para los stages de selección de niveles y overlays. Cada pista oficial tiene tres charts JSON (`easy`, `normal`, `hard`) en `website/src/data/levels/charts/<slug>/`, con holds y notas alineadas a los onsets reales del audio.
- **Temas de stage:** `website/src/lib/stageThemes.ts` define para cada modo su gradiente de logotipo (colores + dirección), fondo (degradado + patrón + orbes) y pista; `StageBackdrop`/`GradientLogo` los aplican en `/play`.

### 6.4 Reglas de maquetación

- Los arrowskins se exportan como `.svg` + `skin.json` para el motor de juego.
- Las partículas siguen la estética neon (`.svg`/`.png`).
- Las portadas de álbumes usan la paleta del juego y formato `cover.webp` para web.
- Todo el contenido se sirve vía `@ciszunetwork/cdn`; no duplicar en `public/`.

## 7. Encabezado de marca

Fragmento reutilizable en piezas y documentos:

```
╔══════════════════════════════════════════════════════════════╗
║                     MUZICMANIA — JUEGO DE RITMO               ║
║                                                               ║
║  RED:         Ciszu Network                                   ║
║  WEB:         muzicmania.vercel.app                           ║
║  ACTUALIZACIÓN: [FECHA]                                        ║
╚══════════════════════════════════════════════════════════════╝
```

## 8. Tono y estilo de comunicación

| Aspecto | Regla |
|---|---|
| Idioma | Español |
| Tono | Energético, cercano, orientado a jugadores |
| Formalidad | Desenfadado en redes del juego; técnico en docs |
| Estética | Neon violeta/cian sobre negro con acentos musicales |
| Autoría | Desarrollo atribuido a Ciszuko Antony, nunca a IAs |
| Derechos | Créditos de canciones y material de terceros siempre visibles |

## 9. Checklist de diseño

- [ ] El logo usa variantes con contraste válido sobre el fondo destino.
- [ ] Los colores son de la paleta extendida del juego (`COLOR_SYSTEM.md` §2.1).
- [ ] La tipografía es Exo_2 (sans) + Rajdhani (header) + Century Gothic (accent).
- [ ] Los arrowskins incluyen todos los estados (`-press`/`-fail`, holds) y `skin.json`.
- [ ] Las portadas de álbumes mantienen la paleta y formato `cover.webp`.
- [ ] El contenido se sirve vía `@ciszunetwork/cdn`, no duplicado en `public/`.
- [ ] No se atribuye desarrollo a IAs.

## 10. FAQ

**¿Qué es un arrowskin?** Es el conjunto de flechas de juego (arriba/abajo/izquierda/derecha
y holds) con estados de presión/fallo; cada skin tiene su `skin.json`.

**¿Por qué Century Gothic?** Es la fuente accent distintiva del juego (token
`--font-accent`), que refuerza la estética musical junto a Exo_2 y Rajdhani.

**¿Dónde está la paleta completa?** En `COLOR_SYSTEM.md` §2.1 (paleta extendida MuzicMania).

**¿Dónde están las pistas?** En `content/music/albums/genesis_neon/` y `content/music/albums/prism_overture/` con portadas, banners, `disc.svg`, playlists, licencias y JSON por pista. Los charts jugables por complejidad viven en `website/src/data/levels/charts/<slug>/{easy,normal,hard}.json`.

## 11. Resumen ejecutivo

- Marca visual: neon violeta/cian sobre negro, con isotipo + logotipo en degradado.
- Tipografía: Exo_2 (sans) + Rajdhani (header) + Century Gothic (accent).
- Multimedia: arrowskins y particleskins configurables, portadas de álbumes musicales.
- Contenido servido vía `@ciszunetwork/cdn`.

_Última revisión: 26 dic 2026._ Relacionado: `TAURI_SYSTEM.md`, `ICON_SYSTEM.md`,
`DOC_EXPORT_PROTOCOLS.md`, `README.md`.