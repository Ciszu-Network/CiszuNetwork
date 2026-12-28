# CiszuMods

Colección oficial de mods, plugins y herramientas propias de **Ciszu Network**.

## Divisiones

- **DaVinci Plugins → Ciszu DRSV** (`davinci-plugins/ciszu-drsv/`): visualizador musical
  nativo para DaVinci Resolve / Fusion en GPU (Fuse DCTL v2.4 sin límites artificiales de X/Y/tamaño/span, puntos sin radio mínimo, carga robusta de imágenes de fondo/logo, círculo irrompible, rotación opcional, logo con máscara circular/aro, fade in/out por elemento, detector de audio de la timeline corregido + plantillas Edit/Fusion + Sync Timeline opcional + instalador + tools + audios de prueba).

## Estructura

```text
projects/ciszumods/
├── content/                      # Arte para la web (logos, preview) y CDN
├── docs/                         # Documentación de usuario de CiszuMods
└── davinci-plugins/
    └── ciszu-drsv/
        ├── fuses/                # CiszuDRSV.fuse
        ├── templates/            # Plantillas Edit Effects/Generators y Fusion Tools
        ├── installer/            # install.sh / install.ps1
        ├── extras/               # Conversor de audio, script de duración, build-package
        ├── tools/                # gen_templates.py (regenera plantillas desde el Fuse)
        ├── test-audios/          # Demos en WAV, FLAC y M4A
        ├── artwork/              # Preview
        ├── README.md             # Guía completa de instalación y uso
        └── metadata.json         # Metadatos del plugin
```

## Web

- `/projects/ciszumods` — página del proyecto y divisiones.
- `/projects/ciszumods/davinci-plugins/ciszu-drsv` — subproyecto Ciszu DRSV con descargas,
  audios de prueba, instalación y créditos.

Los archivos descargables viven en `projects/ciszu/website/public/ciszumods/` y se
regeneran con `extras/build-package.sh` + copia a `public/ciszumods/`.
