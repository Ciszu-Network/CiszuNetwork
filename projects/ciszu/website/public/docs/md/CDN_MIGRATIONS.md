CISZU NETWORK - DOCUMENTACIÓN OFICIAL
Nombre: CDN_MIGRATIONS
Versión: 2.0.1
Actualización: 2027-01-02
Identificador: CDN_V2.0.1_2027_01_02_ciszunetwork

---

PLAN DE MIGRACIÓN A CDN MULTIMEDIA — Ciszu CDN (Cloudflare R2)
CDN MULTIMEDIA MIGRATION PLAN

[ESPAÑOL]

1. PROBLEMA ACTUAL

El repositorio de Ciszu Network contiene (o referenciaba) assets multimedia pesados:
- GIFs animados
- Videos (MP4, WEBM)
- Imágenes grandes (PNG, JPG de banners, fondos)
- Archivos de música (MP3, OGG, WAV)
- Instaladores EXE (MuzicMania)
- Documentación (PDF, DOCX, MD)

Aunque .gitignore excluye la mayoría (*.gif, *.mp4, *.mp3, etc.),
el contenido referenciado en el código usa rutas locales (public/, content/),
lo que impide:
- Servir assets optimizadamente (sin CDN, sin caché global)
- Mantener el repo liviano si se añadieran nuevos assets
- Sincronizar assets entre versiones (web, desktop, mobile)
- Escalar la distribución de contenido

2. SOLUCIÓN: CLOUDFLARE R2 (Ciszu CDN)

Cloudflare R2 (bucket ciszu-cdn) actuará como CDN multimedia.
Ventajas:
- 10 GB de almacenamiento gratuito
- Sin tarifas de egress (ancho de banda de salida gratuito)
- S3-compatible API (misma librería que AWS S3)
- Edge global de Cloudflare (baja latencia)
- Cache-Control configurable para assets inmutables
- La librería @ciszunetwork/cdn ya tiene assetResolver.resolve() preparado

Supabase Storage queda exclusivamente para contenido generado por usuarios
(avatares, archivos adjuntos en DB). NO para CDN.

3. INFRAESTRUCTURA EXISTENTE

packages/cdn/index.ts:
  resolve(path, { forceCdn, forceLocal }) → resolución híbrida local+CDN
  resolveIcon(name, style, format) → resuelve iconos SVG
  Modos: Tauri (local), desarrollo (local), producción (R2)

scripts/upload-cdn.js:
  Sube assets a Cloudflare R2 usando S3 API (AWS Signature V4)
  Necesita: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY
  Comando: pnpm cdn:upload
  Opción: --dry-run para vista previa

scripts/copy-assets.js:
  ELIMINADO (11 ago 2026): los assets se sirven vía resolver/CDN (NEXT_PUBLIC_CDN_URL), sin mirrors en public/
  Modo normal: solo críticos | --all: todos los assets

assets/:
  Fuente de verdad única para CDN. Estructura trackeada en git con .gitkeep.
  Contenido binario excluido de git por .gitignore global.

4. SISTEMA MIXTO LOCAL + CDN

El AssetResolver implementa una estrategia híbrida:

| Entorno    | forceCdn | forceLocal | Resultado                          |
|
---
|
---
|
---
|
---
|
| Tauri      | —        | —          | tauri://localhost/assets/ (local)  |
| Tauri      | ✓        | —          | CDN (R2)                           |
| Desarrollo | —        | —          | Ruta relativa /path (local)        |
| Desarrollo | —        | ✓          | Ruta relativa /path (local)        |
| Producción | —        | —          | CDN (R2)                           |
| Producción | ✓        | —          | CDN (R2)                           |
| Producción | —        | ✓          | Ruta relativa /path (desde public/)|

El programador elige por llamada:
  resolveIcon('home')                          → automático
  resolveIcon('home', 'outline', 'svg', { forceCdn: true })   → CDN forzado
  resolveIcon('home', 'outline', 'svg', { forceLocal: true }) → local forzado

5. INVENTARIO DE ASSETS POR PROYECTO

5.1 CiszuNetwork Page (projects/ciszu/website)
  - public/images/ — Banners, fondos, logos
  - public/icons/ — Iconos (ya en shared/icons/svg/)
  - public/logos/ — Logotipos
  - content/ — Estructura vacía (por crear)

5.2 Ciszuko Antony Portfolio (projects/ciszukoantony/website)
  - public/images/ — Imágenes de perfil, proyectos, galería
  - public/logos/ — Logos personales
  - content/ — banners, buttons, intros, logos, mc_skin, media, stickers, thumbnails

5.3 MuzicMania (projects/ciszugames/muzicmania)
  - content/music/ — Álbum genesis_neon y subálbumes (pesado)
  - content/logos/ — GIFs, imágenes, videos de logotipos
  - content/arrowskins/ — 384 SVGs de flechas
  - content/particleskins/ — Skins de partículas
  - public/downloads/ — Instaladores EXE (MuzicMania v2.0.1)
  - public/images/ — Imágenes varias
  - public/fonts/ — Fuentes tipográficas

5.4 CiszuBot (projects/ciszubot)
  - website/public/images/ — Imágenes del bot, banners
  - website/public/icons/ — Iconos
  - content/ — banners, flayers, logos, thumbnails

5.5 CiszuGamens (ciszugamens/)
  - content/ — banners, flayers, gifs, icons, logos, thumbnails

6. PLAN DE MIGRACIÓN — 5 FASES

FASE 1: INFRAESTRUCTURA R2
- [ ] Crear bucket ciszu-cdn en Cloudflare R2
- [ ] Generar token API (R2 Access Key ID + Secret Access Key)
- [ ] Configurar dominio público o usar r2.dev URL
- [ ] Rellenar R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, NEXT_PUBLIC_CDN_URL en .env.local

FASE 2: SUBIDA A R2
- [ ] Poblar assets/ con los archivos multimedia (desde content/, public/, muzicmania-source/)
- [ ] Ejecutar pnpm cdn:upload
- [ ] Verificar que los archivos aparecen en R2 (bucket ciszu-cdn)

FASE 3: ACTUALIZACIÓN DE CÓDIGO
- [ ] Modificar cada website para usar assetResolver.resolve() en lugar de rutas locales
- [ ] Actualizar componentes que referencian imágenes, videos, audio
- [ ] Para MuzicMania: migrar referencias en el motor de juego, skins, música
- [ ] Para el website principal: actualizar banners, logos, favicons
- [ ] Para el portfolio: actualizar galería de proyectos
- [ ] Para CiszuBot: actualizar imágenes del website

FASE 4: VERIFICACIÓN Y TESTING
- [ ] Probar cada website en desarrollo local
- [ ] Verificar que assets se cargan desde CDN (R2) en producción
- [x] Fallback offline ELIMINADO (11 ago 2026) — resolver/CDN en todas las webs, sin prebuild
- [ ] Probar modo forceLocal y forceCdn en diferentes entornos

FASE 5: LIMPIEZA DEL REPOSITORIO
- [ ] Eliminar assets migrados del tracking de git (actualizar .gitignore)
- [ ] Hacer commit + push + deploy

7. VARIABLES DE ENTORNO REQUERIDAS

R2_ACCOUNT_ID=           # Cloudflare Account ID
R2_ACCESS_KEY_ID=        # R2 API Token Access Key
R2_SECRET_ACCESS_KEY=    # R2 API Token Secret Key
R2_BUCKET=ciszu-cdn      # Nombre del bucket
NEXT_PUBLIC_CDN_URL=     # URL pública (ej: https://cdn.ciszunetwork.com)

8. RIESGOS Y MITIGACIONES

Riesgo: R2 caído o sin conexión
Mitigación: no hay fallback offline desde 11 ago 2026 (copy-assets.js eliminado); en dev sin CDN_URL el resolver devuelve rutas locales relativas

Riesgo: Cambio de URLs de CDN en el futuro
Mitigación: assetResolver.resolve() abstrae la URL — solo cambiar en un lugar

Riesgo: Límite de almacenamiento R2 excedido (10 GB免费)
Mitigación: Monitorear uso; comprimir assets; upgrade de plan si necesario


---

[ENGLISH]

1. CURRENT PROBLEM

The Ciszu Network repository contains (or referenced) heavy multimedia assets...

2. SOLUTION: CLOUDFLARE R2 (Ciszu CDN)

Cloudflare R2 (ciszu-cdn bucket) will act as multimedia CDN.
Advantages:
- 10 GB free storage
- Zero egress fees
- S3-compatible API
- Global Cloudflare edge network
- Configurable Cache-Control for immutable assets
- The @ciszunetwork/cdn package already has assetResolver.resolve() ready

Supabase Storage is for user-generated content ONLY (avatars, DB attachments). NOT for CDN.

3. HYBRID LOCAL + CDN SYSTEM

The AssetResolver implements a hybrid strategy:
- Tauri: local bundled files
- Development: local relative paths
- Production: Cloudflare R2
- Overridable per-call with forceCdn / forceLocal

4. MIGRATION PLAN — 5 PHASES

PHASE 1: R2 Infrastructure (bucket, token, credentials)
PHASE 2: Upload to R2
PHASE 3: Code update (replace local refs with assetResolver)
PHASE 4: Verification and testing
PHASE 5: Repository cleanup

5. ENV VARIABLES REQUIRED

R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=ciszu-cdn
NEXT_PUBLIC_CDN_URL=
