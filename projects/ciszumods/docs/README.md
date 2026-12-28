# CiszuMods — Documentación de usuario

CiszuMods reúne los mods y plugins creados por Ciszuko Antony para Ciszu Network.

## DaVinci Plugins

### Ciszu DRSV 2.4.0

**Ciszu DaVinci Resolve Sound Visualizator** convierte el audio en un visualizador
profesional dentro de DaVinci Resolve (Edición y Fusión) y Fusion Studio:

- Hasta 4 capas visuales independientes, cada una con su propio tipo, colores, bounce,
  tamaño, rotación opcional, onda y posición. Por defecto solo la Capa 1 (círculo) está activa.
- **Sin límites artificiales de X/Y/tamaño/span/fill/stretch/thickness/offset/bounce:**
  rangos amplios propagados a los `InstanceInput` del Macro; Dots sin radio mínimo forzado ni
  separación mínima; hasta 512 columnas y 256 filas por capa.
- **Fondo y logo:** Bounce global siempre afecta al fondo (Bounce Background suma impulso);
  Pulse afecta al fondo por defecto; carga de imágenes robusta con `Clip(mapped,false)`,
  comprobación de archivo, reintentos y notificación inmediata al elegir archivo.
- 10 tipos de visualización: círculo elástico irrompible, barras, triángulos, cuadrados,
  gráfica, línea, puntos, barras radiales, punto y texto reactivo.
- **Rotación desactivable por elemento:** `Rotation: Enable` (apagado por defecto) en cada
  capa, además de fondo, logo y marca de agua; el slider de velocidad se desactiva hasta
  activar el enable.
- **Círculo irrompible:** `Circle Smoothness` y `Circle Folds / Lobes` deforman el anillo
  manteniendo siempre la línea unida y cerrada, con amplitud acotada al radio y ángulo corregido.
- **Logo con máscara circular y rodeo:** `Circle Mask (crop logo to circle)`,
  `Circle Mask Feather`, `Ring / Rodeo` y `Ring Width`; el pulse, bounce, rotación, tinte,
  opacidad y fades afectan al logo y al aro.
- Fondo y logo por archivo (o entrada de imagen en Fusión) con carga robusta y selectores corregidos,
  opacidad, tamaño, estiramiento, rotación opcional, tinte, bounce, dim y bokeh/blur.
- Fade in/out independiente (enables separados) por capa, fondo, logo, marca de agua y Pulse.
- Flash/luces por umbral de bounce y Pulse rediseñado con transparencia, fusión Screen por
  defecto, colores cíclicos, fades propios y activación por elemento; viñeta opcional.
- UI dinámica: oculta opciones incompatibles según el tipo de capa y desactiva controles
  hijos cuando el control padre está apagado.
- Marca de agua centrada "CISZU NETWORK" activada por defecto, con rotación y fades propios.
- 8 presets integrados y presets personalizados con nombre.
- **Audio de timeline automático corregido:** `Audio: Auto Timeline` detecta el proyecto
  activo (`.recentprojects`) y la timeline (SQLite + ffmpeg), calcula offsets relativos al
  inicio de la timeline y prioriza la detección en vivo sobre `current.txt`. El script
  `Workspace → Scripts → Ciszu DRSV - Sync Timeline` sigue siendo opcional.
- Audio WAV nativo (8/16/24/32-bit y float) y conversión automática de MP3, FLAC, OGG,
  M4A/AAC, OPUS y WMA mediante `ffmpeg` (o con el conversor incluido).
- Instalación en un comando con `installer/install.sh` (Linux/macOS) o `installer/install.ps1`
  (Windows); plantillas Edit (Efecto y Generador), plantilla Fusion, `.drfx`, nodo Fuse y
  herramientas de desarrollo en `tools/` (`gen_templates.py`).
- Panel de ayuda y créditos dentro del Inspector del plugin.

Guía completa: [`davinci-plugins/ciszu-drsv/README.md`](../davinci-plugins/ciszu-drsv/README.md).

### Notas de Fusion

- Un Fuse no emite audio: el sonido se reproduce desde la pista de audio de la timeline.
  Auto Timeline lee esa pista (SQLite + ffmpeg) para animar la imagen sin subir un WAV.
- También se puede usar `Audio: File Override`, `Live Level` (Fairlight Animator) o el script
  opcional Sync Timeline (API de scripting de Resolve).

---

_Última revisión: 27 dic 2026._
