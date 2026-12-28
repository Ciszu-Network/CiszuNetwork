# Ciszu DRSV 2.4 — Ciszu DaVinci Resolve Sound Visualizator

Visualizador musical nativo para **DaVinci Resolve / Fusion** en GPU (Fuse DCTL), parte de
**CiszuMods → DaVinci Plugins** de Ciszu Network.

**Versión:** 2.4.4 · **Autor:** Ciszuko Antony / Ciszu Network · **Licencia:** MIT

---

## Dónde está la herramienta

- **Edición (efecto):** Efectos → **Ciszu** → **Ciszu DRSV**.
- **Edición (generador / componente):** Generadores → **Ciszu** → **Ciszu DRSV**
  (se añade como clip propio con fondo transparente).
- **Fusión (plantilla):** Effects Library → Plantillas → Herramientas → **Ciszu** → **Ciszu DRSV**.
- **Fusión (nodo directo):** clic derecho → **Add Tool → Fuses → Ciszu DRSV**.
- **Ayuda integrada:** primera pestaña del Inspector (**Ayuda / Créditos**) con instrucciones,
  créditos y estado de presets.

> Tras instalar o actualizar hay que **reiniciar DaVinci Resolve**. En la página Edición se
> recomienda buscar “Ciszu DRSV” en la biblioteca de efectos. Los clips creados con una versión
> anterior conservan su plantilla guardada: añade un clip nuevo para ver los controles 2.4.

---

## Corrección 2.4.4

### Lienzo completo de la timeline (sin máscara/recorte global)

- **Causa raíz:** las plantillas de Edición (Efecto/Generador) y de Fusión instanciaban el Fuse
  `CiszuDRSV1` con `Inputs = {}`. Sin `UseFrameFormatSettings = 1`, el Fuse tomaba el tamaño por
  defecto de sus controles globales (1920×1080) en lugar del formato real de la timeline. En una
  timeline 720×720 el render quedaba como un lienzo 16:9 centrado: las bandas negras exteriores
  recortaban fondo, capas, logo y efectos, aunque los manejadores del clip abarcaran todo el frame.
- **Cambio:** `tools/gen_templates.py` añade `UseFrameFormatSettings = Input { Value = 1 }` (con
  `Width = 1920`, `Height = 1080` como referencia) al Fuse interno en las plantillas de Efecto,
  Generador y Fusión. El Fuse usa así `Width`/`Height` reales de la timeline y ya no existe un
  límite de recorte global: los elementos pueden colocarse en cualquier parte del encuadre.
- **Background:** `Background: Fit Mode` pasa a **Cover (1)** por defecto para cubrir el encuadre
  sin deformar (recorte centrado proporcional). **Contain (0)** y **Stretch (2)** siguen disponibles.
- **Nota:** los clips creados con plantillas anteriores conservan su definición guardada; hay que
  añadir un clip nuevo para heredar la corrección 2.4.4.

## Corrección 2.4.3

### 1. Posiciones negativas reales (Center Y, Logo Y, Offset Y, X/Y)

- **Causa raíz:** los `SliderControl` de `Center X/Y` (capas 1–4), `Logo: Center X/Y` y
  `Background: Offset X/Y` tenían `INP_MinScale = 0.0` / `INP_MaxScale = 1.0` aunque
  `INP_MinAllowed` fuera `-1e9`. En la UI de Fusion y en el `InstanceInput` del Macro de Edición
  el slider no podía arrastrarse por debajo de 0, así que `Center Y` parecía quedarse en 0.
  El kernel no recortaba `cy`, pero nunca recibía valores negativos desde la UI.
- **Cambio:** los sliders de posición pasan a `MinScale = -2.0` / `MaxScale = 2.0` manteniendo
  `MinAllowed = -1e9` / `MaxAllowed = 1e9` (se puede escribir cualquier valor fuera de rango).
  El generador `tools/gen_templates.py` copia estos rangos al Macro y ahora avisa si un control
  con `MinAllowed` negativo tiene `MinScale >= 0`. Comportamiento en `Center Y = 0.5` intacto.
- El kernel dibuja con coordenadas reales (`cy` puede ser negativo): círculo, barras,
  triángulos, cuadrados, gráfica, línea, dots, radial, punto, texto y logo pueden salir total o
  parcialmente por abajo/arriba/lados.

### 2. El fondo siempre queda debajo de capas, logo y marca de agua

- **Causa raíz:** `vm_layer_over` llamaba a `vm_over(background, capa)` con el orden invertido.
  `vm_over(a, b)` calcula `a + b * (1 - alpha_a)` (a over b), por lo que el fondo opaco
  (`alpha = 1`) tapaba por completo las capas. El orden de dibujo del kernel ya era correcto
  (fondo primero), pero la fórmula de composición lo ponía encima.
- **Cambio:** `vm_layer_over` compone ahora `capa over destino` (`src over dst`) con
  premultiplicado consistente. Fondo se dibuja primero; capas 1–4, logo, marca de agua y flash
  se componen encima. Funciona igual con fondo opaco, fondo con alfa o generador transparente.

### 3. Fondo aspect-aware: Contain / Cover / Stretch

- **Causa raíz:** el fondo mapeaba la imagen directo al rectángulo de pantalla (`bx/bv` en
  0..1) sin considerar `bgAspect`, deformando imágenes con relación de aspecto distinta a la
  del proyecto.
- **Cambio:** nuevos controles en `Fondo y Logo`:
  - `Background: Fit Mode` (`BgFitMode`, por defecto **0 = Contain / Ajustar**): conserva la
    relación de aspecto real de la imagen sin recortar (letterbox proporcional).
  - **1 = Cover / Cubrir**: llena toda la pantalla manteniendo la proporción, con recorte
    centrado proporcional (sin deformar).
  - **2 = Stretch / Estirar (legacy)**: reproduce el estirado de versiones anteriores.
- El Fuse calcula `bgAspect` desde las dimensiones reales de la imagen cargada (archivo o
  entrada `Background`) y lo pasa por `VMParams` como `bgAspect`/`bgFitMode`.
  `Size`, `Stretch X/Y`, `Offset X/Y`, `Rotation`, `Blur/Bokeh` y `Bounce` siguen funcionando
  y se combinan con el modo de ajuste (con `Stretch` el resultado es idéntico a 2.4.2).

### 4. Flash visible y funcional (fondo opaco o transparente)

- **Causas raíz:** `Flash Enable` viene apagado por defecto; con umbral 0.35 y la fórmula
  `over² * power * opacity`, niveles RMS típicos (~0.25–0.5) producían una mezcla de ~3–5 %
  imperceptible. Además, sobre fondos transparentes la composición premultiplicada multiplicaba
  el alfa por la intensidad dos veces. `Flash: Contrast Driven` usaba el color premultiplicado.
- **Cambio:** el análisis de audio calcula un `flashDrive` que combina el nivel RMS con
  detección de beats/onset (diferencia de RMS entre la ventana actual y la de un frame atrás).
  El kernel usa un umbral efectivo más sensible (`threshold * 0.5`), curva de respuesta
  `over * (0.55 + 0.45 * over)` y composición alfa/premult correcta para los 4 modos
  (`Add`, `Screen`, `Alpha`, `Overlay`), tanto sobre fondo opaco como transparente/generador.
  - Nuevo default de `Flash: Bounce Threshold`: `0.25` (sigue siendo ajustable 0–1).
  - Se mantienen `Flash: Enable`, `Threshold`, `Power`, `Opacity/Mix`, `Color 1/2 RGB`,
    `Color Cycle Speed`, `Blend Mode` y `Contrast Driven`.
  - Para usarlo: activa `Flash: Enable`; sube `Power`/`Opacity` si quieres un destello más
    fuerte. Con el audio de prueba `demo_pulso.wav` el flash responde en los ataques de bajo y
    percusión y de forma sostenida con `demo_espectro.wav`.

### 5. Plantillas regeneradas y empaquetado 2.4.3

- Plantillas regeneradas con **249 inputs** en el Fuse (247 `InstanceInput` en Efecto, 246 en
  Generador, incluidos los rangos negativos y `BgFitMode`).
- Paquetes actualizados a `ciszu-drsv-2.4.4.drfx` y `ciszu-drsv-2.4.4.tar.gz`.

## Corrección 2.4.2 (histórico)

- Corregido un error de sintaxis Lua en `load_image_path` (escape de la barra invertida de Windows) que impedía que Fusion cargara el Fuse: el plugin aparecía sin controles y sin salida de video.
- Se mantienen todas las mejoras de la versión 2.4.

## Novedades de la versión 2.4

### 1. Sin límites artificiales de posición, tamaño ni recorte

- `Center X`, `Center Y`, `Size / Scale`, `Fill`, `Span`, `Stretch`, `Thickness`, `Offset`,
  `Bounce`, `Rotation`, `Logo`, `Background` y `Watermark` permiten ahora rangos amplios
  (sin los topes anteriores de ±100 / 4× / 128 columnas). El generador de plantillas propaga
  `MinScale`, `MaxScale`, `MinAllowed` y `MaxAllowed` a cada `InstanceInput` del Macro.
- **Dots:** se eliminó el radio mínimo forzado de 1,2 px y la separación mínima entre filas.
  Los puntos subpíxel se dibujan con cobertura proporcional y las barras/gráfica/línea/puntos
  usan margen de anti-alias en los bordes del `Span`, sin recortes laterales.
- Hasta **512 columnas** y **256 filas** por capa (antes 128 / 64).

### 2. Fondo, logo y efectos

- **Bounce global** aplica siempre zoom al fondo; `Bounce Background` añade su impulso extra.
- `Pulse: Affect Background` viene activado por defecto para que el pulse/flash/bounce se vea
  sobre el fondo sin depender de un toggle manual.
- **Carga de imágenes robusta** (`Background` / `Logo`): se intenta `Clip(mapped, false)` +
  `GetFrame(0)` (forma oficial de Fusion), con respaldo `Open()/Close()`; `MapPath` verifica
  que el archivo exista antes de usar la ruta mapeada; los fallos no se cachean de forma
  permanente (se reintentan); los temporales de `ffmpeg` usan nombres únicos; los errores se
  registran en consola y los controles de archivo disparan notificación inmediata.

### 3. Plantillas regeneradas

- `tools/gen_templates.py` copia los rangos al Macro (246 `InstanceInput` en Efecto, 245 en
  Generador) y se regeneraron las plantillas de Edición y Fusión.

---

## Funciones de la versión 2.3 (mantenidas)

### 1. Rotación desactivable por elemento (apagada por defecto)

La rotación continua ya existe en capas, fondo, logo y marca de agua, pero ahora cada elemento
tiene su propio interruptor **`Rotation: Enable`** / **`Background: Rotation Enable`** /
**`Logo: Rotation Enable`** / **`Watermark: Rotation Enable`**, desactivado por defecto en
proyectos nuevos:

- Con el enable apagado, la velocidad se ignora y el elemento no gira (aunque conserve su valor
  de `Rotation (turns/s)` para cuando lo actives).
- El deslizador de velocidad queda deshabilitado hasta activar su enable.
- Los presets integrados que incluyen rotación activan su enable correspondiente; el preset por
  defecto arranca sin rotación.

### 2. Detector de audio de la timeline corregido

- **Proyecto activo:** `find_project_db` lee `.recentprojects` y usa el `Project.db` del proyecto
  abierto (con respaldo al más reciente si no se encuentra).
- **Offset de timecode:** Resolve guarda el `Start` de los clips en frames absolutos (por ejemplo
  86400 por el timecode 01:00:00:00). El detector resta el primer frame de la timeline para
  obtener el offset relativo real; un solo clip de audio al inicio usa el archivo original sin
  generar silencios de una hora ni WAV gigantes.
- **Prioridad en vivo:** `Audio: Auto Timeline` consulta primero el proyecto/timeline activo y
  usa `current.txt` solo como respaldo, evitando rutas antiguas del script Sync Timeline.
- Los clips cuyo archivo ya no existe se ignoran y se vuelve a consultar al cambiar la timeline.

### 3. Círculo irrompible

- Corregido `vm_atan2` (signo del cuadrante izquierdo): antes el ángulo se plegaba y provocaba
  una discontinuidad/rotura en el lado izquierdo del anillo al aumentar onda, tamaño o folds.
- La amplitud de la onda y el bamboleo radial quedan acotados respecto al radio (`waveAmp` ≤ 42%
  del radio y `wobAmp` ≤ 15%), de modo que la curva radial nunca cruza el centro ni se
  auto-intersecta. El círculo solo se deforma; la línea permanece siempre unida y cerrada.
- La muestra de la onda es periódica en todo el perímetro (sin costura en ±π).

### 4. Logo con máscara circular y aro / rodeo animable

En la pestaña `Fondo y Logo`:

| Control | Por defecto | Descripción |
| --- | --- | --- |
| `Logo: Circle Mask (crop logo to circle)` | 0 | Recorta el logo/imagen en un círculo perfecto con borde suave; ideal para logos con fondo o covers. |
| `Logo: Circle Mask Feather` | 0.02 | Suavizado del borde del recorte circular (0–0.5). |
| `Logo: Ring / Rodeo` | 0 | Dibuja un aro circular en el borde de la máscara (debe estar activa la máscara). |
| `Logo: Ring Width` | 0.04 | Grosor del aro como fracción del diámetro del logo. |

El recorte circular, el aro, el pulse, el bounce, la rotación (si se activa), el fade y la
opacidad se aplican juntos: el aro hereda el tinte del logo y recibe el `Pulse` y el `Bounce`
del logo, por lo que sirve como animación de rodeo reactiva al audio. Los controles de máscara y
aro se desactivan dinámicamente cuando `Logo: Circle Mask` está apagado.

### 5. Código y herramientas en el proyecto

El código fuente principal sigue en `fuses/CiszuDRSV.fuse`, las plantillas en `templates/` y el
generador de plantillas en `tools/gen_templates.py` (dentro de este proyecto, no en temporales).

---

## Funciones de la versión 2.2 (mantenidas)

### 1. Círculo: suavizado y pliegues tipo banda elástica

Cada capa de tipo **Circle** incluye ahora:

| Control | Rango | Por defecto | Efecto |
| --- | --- | --- | --- |
| `Circle: Smoothness (roundness)` | 0.0 – 1.0 | 0.55 | Mezcla interpolación lineal y suave (smoothstep) entre anclas de la onda, con ponderación de vecinos para redondear picos. |
| `Circle: Folds / Lobes` | 2 – 128 | 16 | Número de pliegues/anclas alrededor del anillo; define el aspecto de banda elástica sin romper la circunferencia. |

La onda se limita y suaviza para evitar puntas que atraviesen el anillo; `Sharpness` sigue
funcionando entre redondeado (0) y afilado (1).

### 2. Rotación continua para todos los elementos (activar con Rotation Enable desde 2.3)

`Rotation (turns/s)` rota sobre el centro cualquier tipo de capa (barras, triángulos, cuadrados,
gráfica, línea, puntos, barras radiales, punto y texto), no solo el texto o el círculo. Además:

- **Fondo:** `Background: Rotation Enable` + `Background: Rotation (turns/s)` (`BgRot`).
- **Logo:** `Logo: Rotation Enable` + `Logo: Rotation (turns/s)` (`LogoRotSpeed`).
- **Marca de agua:** `Watermark: Rotation Enable` + `Watermark: Rotation (turns/s)`.
- Las posiciones X/Y quedan como coordenadas del centro y la rotación se aplica alrededor de él.

### 3. Fade in y fade out independientes por elemento

Cada elemento tiene **dos interruptores separados** (`Fade In Enable` y `Fade Out Enable`), además
de duración e inicio:

- Capas 1–4, Fondo, Logo, Marca de agua y Pulse.
- Desactivar `Fade In Enable` deja el elemento visible desde el primer frame; desactivar
  `Fade Out Enable` evita el desvanecido final. Los controles de duración/inicio se desactivan
  cuando su interruptor padre está apagado.
- El fade de salida se mide en segundos antes del final real de la canción (Auto Timeline) o de la
  duración del comp.

### 4. UI dinámica en el Inspector

- Los controles hijos se **desactivan** cuando el control padre está apagado (`Enable` de capa,
  `Use Background`, `Show Logo`, `Watermark: Show`, `Flash: Enable`, `Pulse: Enable`,
  `Vignette: Enable`, `Bounce Background`, fade in/out, etc.).
- Los controles incompatibles con el tipo de capa se **ocultan** automáticamente: por ejemplo,
  `Circle Smooth/Folds`, `Thickness`, `Wave` y `Wave Speed` solo aparecen en Circle; `Fill`,
  `Count`, `Span` y `Sharpness` en los tipos de espectro; `Rows` en Dots; `Text` en Text.
- La visibilidad se recalcula al cambiar tipo, enable o presets, y también al cargar una
  plantilla nueva.

### 5. Sin límites prácticos de estiramiento/tamaño y bounce global de escena

- `Size`, `Fill / Width`, `Span` y `Stretch X/Y` admiten valores mucho mayores (hasta 1000 en
  Size/Fill/Span/Stretch, Thickness hasta 100, Count hasta 128, Rows hasta 64) sin recortes
  internos de 64 columnas: `MAX_COLS = 128`, `bands[128]`, `count` y `rows` ampliados.
- `Global Bounce` aplica un **zoom global de escena** alrededor del centro a todas las capas, logo
  y marca de agua, de forma coherente con el bounce propio de cada elemento.
- El fondo tiene `Bounce Background` independiente: al activarlo, el fondo también hace zoom con
  el sonido; si se desactiva, permanece estable aunque el resto de la escena rebote.

### 6. Fondo como última capa (al fondo) con bokeh y rotación

- El fondo siempre se compone primero (debajo de capas, logo y marca de agua). Si no hay archivo
  ni entrada `Background`, se usa el fondo transparente de la timeline o la entrada de imagen
  `Background` en Fusion.
- Nuevos controles: `Background: Rotation (turns/s)` y `Background: Blur / Bokeh` (0–1, muestreo
  circular de 12 anillos + centro en GPU).
- **Selectores de archivo corregidos:** `BgFile` y `LogoFile` usan `FC_ClipBrowse = false`, por lo
  que el diálogo de archivo de Resolve permite escribir/pegar la ruta y abrir la imagen sin
  quedarse bloqueado.

### 7. Pulse rediseñado con transparencia, fusión y fades propios

- `Pulse: Enable` activa un pulso reactivo al nivel de audio que se aplica **por elemento**:
  `Affect Background`, `Affect Logo`, `Affect Watermark` y `Affect Layer 1–4`.
- Por defecto usa **fusión Screen** con transparencia (`Pulse: Opacity / Mix` = 0.35), dos colores
  cíclicos (`Pulse: Color 1/2 RGB` + `Pulse: Color Cycle Speed`), y mantiene los controles de
  saturación/contraste/hue como refuerzo opcional.
- `Pulse: Fade In Enable` / `Pulse: Fade Out Enable` con duración e inicio independientes animan
  la intensidad del pulso al entrar y salir.

### 8. Viñeta opcional

En la pestaña `Flash y Pulse`:

| Control | Por defecto | Descripción |
| --- | --- | --- |
| `Vignette: Enable` | 0 | Activa/desactiva la viñeta. |
| `Vignette: Strength` | 0.45 | Oscurecimiento en bordes (0–1). |
| `Vignette: Size` | 0.75 | Radio interior donde empieza la viñeta. |
| `Vignette: Feather` | 0.5 | Suavidad del borde. |
| `Vignette: Pulse` | 1 | Hace latir la viñeta con el audio (requiere Pulse activo). |

---

## Funciones v2.0/v2.1 mantenidas

### Capas visuales independientes (hasta 4)

Al iniciar solo está activa la **Capa 1** como **círculo**. Las Capas 2, 3 y 4 arrancan
desactivadas y se configuran de forma totalmente independiente: tipo, colores, tamaño, bounce,
rotación, amplitud, velocidad, opacidad, posición, sharpness, `Circle Smooth/Folds` y fade propio.

| Tipo | Descripción |
| --- | --- |
| **Circle** | Anillo circular con forma de onda elástica (suavizado y pliegues ajustables). |
| **Bars** | Barras de espectro FFT. |
| **Triangles** | Triángulos de espectro FFT. |
| **Squares** | Bloques cuadrados de espectro apilados. |
| **Graph** | Gráfica de área de la forma de onda con línea. |
| **Line** | Línea tipo osciloscopio. |
| **Dots** | Cuadrícula de puntos FFT. |
| **Radial Bars** | Barras de espectro radiales alrededor de un círculo. |
| **Point** | Punto pulsante con halo reactivo al nivel. |
| **Text** | Texto personalizable reactivo al audio (fuente bitmap 5×7 en GPU). |

### Fondo y logo por archivo o entrada

- **Background:** `BgFile` o entrada de imagen `Background` en Fusión. Controles: `Use Background`
  (off = transparente), `Fit Mode` (Contain/Cover/Stretch; por defecto Cover aspect-aware),
  `Bounce Background`, `Bounce Amount`, `Dim`, `Opacity`, `Size`, `Stretch X/Y`,
  `Offset X/Y` (valores negativos permitidos), `Rotation`, `Blur/Bokeh` y fade in/out
  independientes. `Contain` no recorta (letterbox proporcional); `Cover` llena la pantalla con
  recorte centrado sin deformar; `Stretch` mantiene el comportamiento legacy.
- **Logo:** `LogoFile` o entrada `Logo` en Fusión. Controles: `Show`, `Opacity`, `Size`,
  `Center X/Y` (negativos permitidos), `Stretch X/Y`, `Rotation Enable/Rotation`, `Bounce`,
  `Tint RGB`, `Circle Mask` + `Circle Mask Feather`, `Ring / Rodeo` + `Ring Width` y fade
  in/out independientes.
- Formatos: PNG, JPG/JPEG, WebP, BMP, TIFF, TGA, EXR, GIF y SVG (con `ffmpeg` como respaldo para
  formatos que `Clip` no lea directamente).

### Audio

- `Audio: Auto Timeline (Sync Script)` — activado por defecto; detecta el proyecto/timeline activo
  (SQLite + `ffmpeg`, offsets relativos al inicio de timeline) y usa `current.txt` solo como respaldo.
- `Audio: File Override` — ruta manual prioritaria (modo standalone).
- `Audio: Loop` — repite el audio si el clip es más largo que la canción.
- `Audio: Live Level` — entrada numérica para **Modify With → Fairlight Animator**.
- **Importante:** un Fuse no emite audio por sí mismo. El sonido se escucha siempre desde la pista
  de audio de la timeline; el plugin solo lee sus muestras para animar.

Formatos nativos: WAV RIFF PCM 8/16/24/32-bit y float 32-bit, mono/estéreo, 8–192 kHz. MP3,
M4A/AAC, FLAC, OGG, OPUS y WMA se convierten automáticamente con `ffmpeg` (o con
`ciszu-drsv-convert`).

### Flash / Luces

`Enable` (por defecto 0; actívalo para el destello), `Bounce Threshold` (por defecto 0.25;
umbral efectivo sensible), `Power`, `Opacity/Mix`, `Color 1/2 RGB`, `Color Cycle Speed`,
`Blend Mode` (Add, Screen, Alpha, Overlay) y `Contrast Driven`. La intensidad combina nivel RMS
y detección de beats/onset, y la composición es correcta sobre fondo opaco o transparente /
generador (ver correcciones 2.4.3 y 2.4.4).

### Presets integrados y personalizados

Incluidos: `Default · Ciszu DRSV`, `Trap Nation · White Ring`, `NCS · Neon Radial`,
`Trapcode · Circular Spectrum`, `Classic Bars · YouTube`, `Oscilloscope · Line`,
`Neon Pulse · Lights`, `Minimal Text · Lyrics`.

Escribe un nombre en **Preset Name**, ajusta los controles y marca **Guardar preset actual con
ese nombre**; se guarda en `~/.config/ciszu-drsv/presets.txt`. Para recuperarlo, escribe el nombre
y marca **Cargar preset con ese nombre** (los presets guardados también aparecen en el selector).
Los presets guardan y restauran también los controles nuevos de 2.2 y 2.3.

### Marca de agua, ayuda y créditos

- Marca de agua centrada **CISZU NETWORK** en GPU, con `Show`, `Opacity`, `Size`, `Rotation` y
  fade in/out independientes.
- Panel **Ayuda / Créditos** en la primera pestaña del Inspector.
- Metadatos y créditos en el Fuse: **Ciszu Network / Ciszuko Antony**, v2.4.4, URL y descripción.

---

## Instalación

### Linux / macOS

```bash
tar -xzf ciszu-drsv-2.4.4.tar.gz
cd ciszu-drsv-2.4.4
./installer/install.sh
```

El instalador copia el Fuse, las plantillas Edit (Efecto y Generador), la plantilla Fusion, el
script Sync Timeline (a `Fusion/Scripts/Utility/Ciszu DRSV - Sync Timeline.py`) y el conversor
`ciszu-drsv-convert`; crea `~/.cache/ciszu-drsv` y `~/.config/ciszu-drsv`; respalda y retira la
versión anterior (`CiszuMusicVisualizer` / `Visualizador Musical`). Después **reinicia Resolve**.

### Windows

```powershell
tar -xzf .\ciszu-drsv-2.4.4.tar.gz
cd .\ciszu-drsv-2.4.4
powershell -ExecutionPolicy Bypass -File .\installer\install.ps1
```

El script Sync Timeline queda en `Fusion\Scripts\Utility\Ciszu DRSV - Sync Timeline.py`.

### `.drfx` y manual

`ciszu-drsv-2.4.4.drfx` contiene las plantillas (Efecto, Generador y Fusion Template); **no
incluye el Fuse**, que debe instalarse con el instalador completo o copiando `CiszuDRSV.fuse` a
`Fusion/Fuses/Miscellaneous/`.

| Archivo | Destino |
| --- | --- |
| `fuses/CiszuDRSV.fuse` | `Fusion/Fuses/Miscellaneous/` |
| `templates/Edit/Effects/Ciszu/CiszuDRSV.setting` + `.png` | `Fusion/Templates/Edit/Effects/Ciszu/` |
| `templates/Edit/Generators/Ciszu/CiszuDRSV.setting` + `.png` | `Fusion/Templates/Edit/Generators/Ciszu/` |
| `templates/Fusion/Tools/Ciszu/CiszuDRSV.setting` + `.png` | `Fusion/Templates/Fusion/Tools/Ciszu/` |
| `extras/ciszu_drsv_fit.py` | `Fusion/Scripts/Utility/Ciszu DRSV - Sync Timeline.py` |
| `tools/gen_templates.py` | Herramienta de desarrollo: regenera las plantillas .setting desde el Fuse y valida rangos negativos. |
| `tools/verify_fixes.py` | Verificación lógica de composición, rangos, ajuste de fondo y flash. |

---

## Pruebas incluidas

`test-audios/`:

- `demo_espectro.wav` — 12 s, estéreo 48 kHz.
- `demo_pulso.wav` — 8 s, mono 48 kHz (bajo, arpegio, hats).
- `demo_pulso.flac` y `demo_pulso.m4a` — el mismo pulso en formatos no-WAV.

Verificación lógica sin Resolve/Fusion: `python3 tools/verify_fixes.py` (orden de
composición del kernel, rangos negativos en Fuse/plantilla, ajuste aspect-aware y respuesta del
Flash sobre fondo opaco/transparente con el audio demo).

---

## Notas y límites

- Reinicia Resolve tras instalar o actualizar el Fuse/plantillas.
- Los clips ya existentes en proyectos anteriores conservan la definición de macro con la que se
  crearon; añade un clip nuevo (Efectos/Generadores → Ciszu → Ciszu DRSV) para usar los controles
  2.4.4 (lienzo a formato real de timeline, `Background: Fit Mode` Cover por defecto, rangos negativos y flash corregido).
- La UI dinámica oculta/desactiva controles dentro del MacroOperator de Edición y del Fuse en
  Fusión; el estado se refresca al cambiar el control padre o cargar un preset.
- El Fuse no emite audio: lee muestras del audio de la timeline (o de un WAV/ruta manual) para
  animar la imagen; el sonido sale de la pista de audio de Resolve.
- La detección automática usa `sqlite3` y `ffmpeg` del sistema; si faltan, usa `Audio: File
  Override` o `WaveFile` manual.
- Si la vista previa va lenta, desactiva capas, baja `Count`/`Rows` o reduce `Background: Blur`.
- Si un archivo de audio o imagen no carga, revisa que la ruta sea accesible por el proceso de
  Resolve y que `ffmpeg` esté instalado para formatos no nativos.

---

_Última revisión: 28 dic 2026. Proyecto oficial: `projects/ciszumods/davinci-plugins/ciszu-drsv`._
