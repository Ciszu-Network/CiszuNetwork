# Ciszu Network

[![GitHub Stars](https://img.shields.io/github/stars/Ciszu-Network/CiszuNetwork?style=for-the-badge&logo=github&color=5865F2)](https://github.com/Ciszu-Network/CiszuNetwork/stargazers)
[![GitHub Forks](https://img.shields.io/github/forks/Ciszu-Network/CiszuNetwork?style=for-the-badge&logo=github&color=8B5CF6)](https://github.com/Ciszu-Network/CiszuNetwork/network/members)
[![GitHub Watchers](https://img.shields.io/github/watchers/Ciszu-Network/CiszuNetwork?style=for-the-badge&logo=github&color=EC4899)](https://github.com/Ciszu-Network/CiszuNetwork/watchers)
[![License: MIT](https://img.shields.io/badge/License-MIT-7C3AED?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](LICENSE)
[![Node](https://img.shields.io/badge/Node-24+-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org)
[![pnpm](https://img.shields.io/badge/pnpm-12+-F69220?style=for-the-badge&logo=pnpm&logoColor=white)](https://pnpm.io)
[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20Pages-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://workers.cloudflare.com)
[![Netlify](https://img.shields.io/badge/Netlify-PaaS%20registrado-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)](https://www.netlify.com)
[![Vercel](https://img.shields.io/badge/Vercel-respaldo%20pausado-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com)
[![FreeDomain](https://img.shields.io/badge/FreeDomain-DNSExit-22D3EE?style=for-the-badge&logo=internetarchive&logoColor=white)](https://freedomain.one)

---

## 🌐 Ecosistema Ciszu Network

**Ciszu Network** es el ecosistema digital de **CiszukoAntony** — desarrollador, músico y creador de contenido desde Venezuela. Un monorepo moderno que agrupa 4 productos web, un bot de Discord, la comunidad CiszuGamens, paquetes compartidos y un CDN propio sobre Supabase Storage.

| Producto           | Descripción                                              | Tecnologías                              | Estado        |
| ------------------ | -------------------------------------------------------- | ---------------------------------------- | ------------- |
| **Ciszu Network**  | Web principal — portafolio, blog, documentación técnica  | Next.js 15, Tailwind 4, Supabase         | 🟢 Producción |
| **Ciszuko Antony** | Portfolio personal — proyectos, música, galería          | Next.js 15, Tailwind 4, Supabase         | 🟢 Producción |
| **MuzicMania**     | Juego musical web + launcher Tauri (desktop) + app Android (APK beta) — subproyecto de **Ciszugames** | Next.js 15, Tauri v2, Supabase, WebAudio | 🟢 Producción |
| **CiszuBot**       | Bot de Discord 24/7 + dashboard web (landing, stats, tickets) | Discord.js, NestJS/Fastify, Next.js 15  | 🟢 Producción |
| **CiszuMods**      | Mods, plugins y herramientas: **DaVinci Plugins → Ciszu DRSV** para DaVinci Resolve/Fusion y **CiszuCraft** (mods Minecraft, archivado) | Fusion Fuse, DCTL/Lua, Bash, PowerShell, Java | 🟢 DRSV activo · CiszuCraft archivado |
| **Ciszugames**     | Proyecto paraguas de videojuegos: MuzicMania (activo), Roblox (archivado), CiszuCraft (archivado) | Next.js 15, Tauri, Roblox Studio, Minecraft | 🟢 Activo |
| **CiszuGamens**    | Comunidad gaming — servidor Discord                      | Discord                                  | 🟢 Activa     |
| **CiszuPy**        | Paquete Python + CLI híbrida                             | Python 3.10+, Typer, Rich, Poetry        | 🟢 Publicado  |

> **Las 4 webs operan sobre multi-PaaS:** **Cloudflare Workers + `vinext`** (4 Workers desplegados), **fachada gratuita FreeDomain.one/DNSExit** sobre **Cloudflare Pages** (`ciszu-facade`, 15 custom domains activos; raíces con redirect 301 verificados en redirect.pizza Free (`A 89.106.200.1`)), **dominio propio planificado `ciszu.com`** (+ `network.ciszu.com`), **Vercel como respaldo pausado** (`VERCEL_PAUSED=true`) y **Netlify registrado como PaaS por debajo de Vercel** (deshabilitado hasta desplegar los sitios `*.netlify.app`). El bot corre 24/7 en Bot-Hosting y **CiszuPy** se publica en PyPI. Los instalables y sus versiones están en [Descargas e instalables](#-descargas-e-instalables).

---

## 🏗️ Arquitectura del Monorepo

```
ciszunetwork-monorepo/
├── projects/                    # Productos independientes (webs + comunidad + paquetes)
│   ├── ciszu/                   # Web principal (Cloudflare Workers + fachada FreeDomain + Vercel/Netlify fallback)
│   │   ├── website/             # Next.js 15 (ciszunetwork-website) + vinext/Cloudflare
│   │   └── facade/              # Worker de fachada Pages (ciszu-facade: proxy + rutas FreeDomain)
│   ├── ciszukoantony/           # Portfolio (Cloudflare Workers + fachada FreeDomain + Vercel/Netlify fallback)
│   │   └── website/             # Next.js 15 (ciszukoantony-website) + vinext/Cloudflare
│   ├── muzicmania/              # Juego musical (subproyecto web de Ciszugames en /projects/ciszugames/muzicmania)
│   │   ├── website/             # Next.js 15 (muzicmania-website)
│   │   ├── launcher/            # Tauri v2 (app desktop Windows/Linux)
│   │   └── mobile/              # App móvil Android (APK beta) + base iOS
│   ├── ciszubot/                # Bot + Dashboard (Cloudflare Workers + fachada FreeDomain + Vercel/Netlify fallback)
│   │   ├── website/             # Next.js 15 (ciszubot-website)
│   │   └── discord-bot/         # Discord.js v14 + NestJS/Fastify (24/7 en Bot-Hosting)
│   ├── ciszumods/               # Mods y plugins: DaVinci Plugins (Ciszu DRSV) — padre de CiszuCraft
│   ├── ciszugames/              # Proyecto paraguas de videojuegos (MuzicMania, Roblox, CiszuCraft)
│   ├── ciszuroblox/             # Archivo de experiencias Roblox (descontinuado)
│   ├── ciszucraft/              # Archivo de mods Minecraft (descontinuado, bajo CiszuMods)
│   ├── ciszugamens/             # Comunidad gaming (Discord)
│   └── ciszupy/                 # Paquete Python + CLI (ciszupy)
│       └── python-package/      # Poetry + Typer + Rich
├── packages/                    # Paquetes compartidos (pnpm workspace)
│   ├── cdn/                     # @ciszunetwork/cdn — Asset resolver + CDN client
│   └── ui/                      # @ciszu/ui — Componentes compartidos, iconos, CloudflareGuard
├── shared/                      # Recursos globales
│   ├── icons/svg/               # 5.194 SVGs (outline, filled, flags, logos)
│   ├── fonts/                   # Fuentes tipográficas (Geomanist, etc.)
│   ├── images/                  # Imágenes compartidas
│   └── widgets/                 # Widgets HTML (Ko-fi, Top.gg)
├── .github/workflows/           # CI/CD (GitHub Actions)
├── apis/bruno/                  # Colecciones API (Bruno OpenCollection YAML)
└── services/supabase/           # Migraciones SQL, schema, seeds
```

---

## ⚙️ Stack Tecnológico

| Capa                      | Tecnología                         | Versión                   |
| ------------------------- | ---------------------------------- | ------------------------- |
| **Runtime**               | Node.js                            | 24+                       |
| **Package Manager**       | pnpm                               | 12+                       |
| **Framework Web**         | Next.js                            | 15 (App Router)           |
| **Styling**               | Tailwind CSS                       | 4                         |
| **Language**              | TypeScript                         | 6                         |
| **Database/Storage/Auth** | Supabase                           | Postgres + Storage + Auth |
| **Bot Discord**           | Discord.js                         | 14                        |
| **Desktop App**           | Tauri                              | 2                         |
| **Python Package**        | Python + Poetry                    | 3.10+ / Poetry            |
| **CI/CD**                 | GitHub Actions + Cloudflare CLI    | Ubuntu Latest             |
| **Hosting / Edge**        | Cloudflare Workers + Pages (fachada) + Netlify (PaaS) | Workers Free + Static Assets (`vinext`) + Netlify Free |
| **Deploy**                | Cloudflare Workers (primario) + Vercel (respaldo pausado) + Netlify (registrado) | `vinext`/`cf deploy`; `VERCEL_PAUSED=true`; Netlify `enabled=false` hasta deploy |
| **Dominios**              | FreeDomain.one/DNSExit + Cloudflare Registrar (planificado) | `run.place` / `work.gd` / `linkpc.net` + `ciszu.com` |
| **CDN**                   | Supabase Storage                   | Bucket`ciszu-cdn`         |
| **Captcha**               | Cloudflare Turnstile               | 1 widget por web (10 hosts máx.) |
| **Analytics**             | PostHog + Cloudflare Web Analytics | US Cloud                  |
| **Error Tracking**        | Sentry                             | 5 proyectos               |
| **Testing**               | Vitest + Playwright                | Unit + E2E                |
| **Lint/Format**           | ESLint + Prettier                  | Flat config               |

---

## 🔑 Características Principales

### CDN Propio (`@ciszunetwork/cdn`)

- **Bucket público**: `ciszu-cdn` en Supabase Storage
- **Resolver híbrido**: CDN → local → fallback según entorno
- **Estrategia inline-first** para iconos (5.194 SVGs registrados)
- **Sin mirrors locales**: assets servidos vía resolver/CDN

### Seguridad

- **RLS** en todas las tablas Supabase (políticas por comando)
- **Captcha invisible** Cloudflare Turnstile (widget por web; hasta 10 hosts por widget)
- **Rate limiting** propio (`createRateLimiter` en `@ciszunetwork/utils`)
- **Secret scanning**: gitleaks + secretlint en CI
- **SAST/DAST**: Semgrep + OWASP ZAP programados

### Discord Bot (CiszuBot)

- Slash commands + prefix (`cz!`), 73 comandos en 10 categorías, i18n de respuestas
- Música (play-dl), economía, niveles, minijuegos, moderación, búsqueda, social
- **Feature flags** (kill switches globales y por servidor) + **Premium (beta)**
- Dashboard web con OAuth2 Discord + leaderboards públicos
- **En línea 24/7** (Bot-Hosting; bundle pre-construido + deploy por API) con
  heartbeat monitoreado por CI y control desde la devcon
- Auto-post a Top.gg / DiscordBotList cada 30 min

### Juego Musical (MuzicMania · subproyecto de Ciszugames)

- WebAudio + Tone.js para reproducción
- Leaderboards globales (Supabase RPC), biblioteca oficial, pase de temporada, eventos, misiones, racha y Twangies
- Editor RHYTHMOR con modo grabación (record), preview con bot, espectrograma y edición de niveles oficiales para owner/admin
- App desktop nativa con Tauri v2 (Windows/Linux) y app móvil Android con **APK directo beta** (`/api/download/android?format=apk`)
- Contenido: covers, arrows, particles, partículas personalizadas

### Mods y Plugins (CiszuMods)

- **DaVinci Plugins → Ciszu DRSV** (Ciszu DaVinci Resolve Sound Visualizator): Fuse GPU DCTL para DaVinci Resolve y Fusion, visualizador musical con capas independientes, plantillas Edit/Fusion, instalador y herramientas.
- **CiszuCraft**: división de mods de Minecraft bajo CiszuMods (mod Booga Booga en CurseForge); proyecto **descontinuado y cancelado**, conservado como archivo.

### Videojuegos (Ciszugames)

- Proyecto paraguas con subproyectos: MuzicMania (activo), experiencias Roblox (descontinuadas y en desuso) y CiszuCraft (Minecraft, descontinuado).
- Ficha web: `/projects/ciszugames` y subproyecto `/projects/ciszugames/muzicmania` (la antigua `/projects/muzicmania` redirige).
- En la devcon los proyectos admiten `--parent` y `projects-move` para organizar subproyectos.

---

## 📥 Descargas e instalables

> **Launcher MuzicMania 2.6.45 beta** (juego 2.1.1) en Linux y **2.6.41 beta** en Windows ·
> **MuzicMania Mobile 1.0.1-beta** (Android arm64, 29 dic 2026).
> Descarga siempre desde **GitHub Releases** o desde la página oficial de descargas; no se
> distribuyen binarios por otros canales. La página
> [muzicmania.ciszu.run.place/download](https://muzicmania.ciszu.run.place/download) lista todas las
> versiones y permite filtrar por versión, sistema operativo, formato y arquitectura.

### Versiones y sistemas operativos

| Producto | Componente | Versión | SO / plataforma | Formato | Descarga |
| --- | --- | --- | --- | --- | --- |
| **MuzicMania** | Launcher beta | **2.6.45** | Linux x64 | DEB · 12,4 MB | [Descargar](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.45-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.45_beta_linux_x64.deb) |
| **MuzicMania** | Launcher beta | **2.6.45** | Linux x64 | RPM · 12,4 MB | [Descargar](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.45-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.45_beta_linux_x64.rpm) |
| **MuzicMania** | Launcher beta | **2.6.45** | Linux x64 | AppImage · 115 MB | [Descargar](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.45-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.45_beta_linux_x64.AppImage) |
| **MuzicMania** | Launcher beta | **2.6.41** | Windows 10 x64 | NSIS `.exe` · 12,1 MB | [Descargar](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.41-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.41_beta_windows10_x64.exe) |
| **MuzicMania** | Launcher beta | **2.6.41** | Windows 11 x64 | NSIS `.exe` · 12,1 MB | [Descargar](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.41-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.41_beta_windows11_x64.exe) |
| **MuzicMania** | Juego web | **2.1.1** | Navegador moderno (Windows, macOS, Linux, Android, iOS) | Web | [Jugar](https://muzicmania.ciszu.run.place/play) |
| **MuzicMania** | App móvil Android | **1.0.1-beta** | Android 8.0+ (arm64-v8a) | APK directo (debug firmado) | [Descargar APK](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/mobile-v1.0.1-beta/MuzicMania_Mobile-v1.0.1-beta_beta_android_arm64.apk) |
| **Ciszu DRSV** | Plugin DaVinci Resolve/Fusion | **2.4.4** | Windows, Linux, macOS | `.tar.gz` / `.drfx` / `.fuse` | [Release](https://github.com/Ciszu-Network/CiszuNetwork/releases/tag/ciszu-drsv-v2.4.4) |
| **CiszuPy** | CLI + librería | **0.1.1** | Windows, macOS y Linux (Python >=3.10) | wheel / sdist | [PyPI](https://pypi.org/project/ciszupy/) · [Release](https://github.com/Ciszu-Network/CiszuNetwork/releases/tag/ciszupy-v0.1.1) |
| **CiszuBot** | Bot alojado | **3.4.0** | Discord (Windows, macOS, Linux, Android, iOS) | Servicio 24/7 | [Web](https://bot.ciszu.run.place) |
| **CiszuBot** | Autohospedaje | **3.4.0** | Linux, Windows o macOS (Node 24 + Docker) | Código fuente + Dockerfile | [Repositorio](https://github.com/Ciszu-Network/CiszuNetwork/tree/main/projects/ciszubot/discord-bot) |

### Matriz de soporte por sistema operativo

| Sistema | Launcher | Juego web | Móvil | CiszuPy | CiszuBot | Webs |
| --- | --- | --- | --- | --- | --- | --- |
| Windows 10/11 x64 | ✅ 2.6.41 beta | ✅ | ✅ Android APK | ✅ 0.1.1 | ✅ Discord | ✅ |
| Linux x64 | ✅ 2.6.45 beta (DEB/RPM/AppImage) | ✅ | ✅ Android APK | ✅ 0.1.1 | ✅ Discord | ✅ |
| macOS (Intel / Apple Silicon) | — (usar web) | ✅ | — (App Store pendiente) | ✅ 0.1.1 | ✅ Discord | ✅ |
| Android | — | ✅ | ✅ 1.0.1-beta APK | — | ✅ Discord | ✅ |

> El launcher nativo se publica para **Windows 10/11 x64** (NSIS) y **Linux x64** (DEB, RPM y AppImage).
> macOS puede jugar desde la web; el launcher para macOS aún no se publica. El manifiesto de
> actualización va firmado y el launcher valida la firma antes de actualizar.

### Instalables por proyecto

#### MuzicMania — launcher de escritorio

- **Versión:** 2.6.45 beta (Linux) · 2.6.41 beta (Windows) · **juego:** 2.1.1 · **canal:** beta.
- **Linux x64 (glibc 2.39+):** [DEB](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.45-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.45_beta_linux_x64.deb) (12.431.104 bytes · `30BF60B1…3E43`) ·
  [RPM](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.45-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.45_beta_linux_x64.rpm) (12.436.586 bytes · `84E1D27B…9B31`) ·
  [AppImage](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.45-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.45_beta_linux_x64.AppImage) (115.096.056 bytes · `54921761…A53A`).
- **Windows 10/11 x64:** instalador NSIS `.exe` (12.144.629 bytes · SHA256 `2D5DD17F…C1A5`):
  [Windows 10](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.41-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.41_beta_windows10_x64.exe) ·
  [Windows 11](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.41-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.41_beta_windows11_x64.exe).
- **Release oficial Linux:** [launcher-v2.6.45-beta](https://github.com/Ciszu-Network/CiszuNetwork/releases/tag/launcher-v2.6.45-beta) · **Windows vigente:** [launcher-v2.6.41-beta](https://github.com/Ciszu-Network/CiszuNetwork/releases/tag/launcher-v2.6.41-beta) ·
  [Todas las versiones](https://github.com/Ciszu-Network/CiszuNetwork/releases?q=launcher&expanded=true).
- **Web (sin instalación):** [muzicmania.ciszu.run.place/play](https://muzicmania.ciszu.run.place/play).
- **Móvil:** app Android 1.0.1-beta con APK arm64 directo en [mobile-v1.0.1-beta](https://github.com/Ciszu-Network/CiszuNetwork/releases/tag/mobile-v1.0.1-beta) y `/api/download/android?format=apk` (o página `/download`); iOS requiere compilar en macOS con Xcode 16+ y Apple Developer Program.

#### MuzicMania — app móvil Android

- **Versión:** 1.0.1-beta · `versionCode` 10001 · **canal:** beta.
- **Archivo:** `MuzicMania_Mobile-v1.0.1-beta_beta_android_arm64.apk` · 161.668.976 bytes ·
  SHA256 `835496F6ACDB8640BC548CCA6FE691372F6FD595CA58C54C911AEDCEB984BC94`.
- **Firma:** debug estable (misma que 1.0.0-beta), por lo que instala como actualización directa sin desinstalar.
- **Descarga:** [APK directo](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/mobile-v1.0.1-beta/MuzicMania_Mobile-v1.0.1-beta_beta_android_arm64.apk) ·
  [Release oficial](https://github.com/Ciszu-Network/CiszuNetwork/releases/tag/mobile-v1.0.1-beta) ·
  [Changelog](https://muzicmania.ciszu.run.place/changelog/mobile-v1.0.1-beta).
- **Actualización:** `GET /api/download/mobile` compara `version` y `versionCode`; la app
  muestra la actualización obligatoria y descarga/instala el APK desde GitHub Releases.

#### CiszuBot — bot de Discord

- **Versión:** 3.4.0.
- **Uso:** bot alojado 24/7; no requiere instalación. Entra desde
  [ciszubot.vercel.app](https://ciszubot.vercel.app) o desde el servidor de Discord.
- **Autohospedaje:** el código está en `projects/ciszubot/discord-bot` e incluye Dockerfile;
  requiere Node 24, PostgreSQL/Supabase y credenciales propias. No se publica una imagen
  pública.

#### CiszuPy — CLI y librería Python

- **Versión:** 0.1.1 · **Python:** >=3.10 · **SO:** independiente (Windows, macOS y Linux).
- **Instalación:**

  ```bash
  pip install ciszupy
  # o
  pipx install ciszupy
  ```

- **PyPI:** [pypi.org/project/ciszupy](https://pypi.org/project/ciszupy/) ·
  **Código:** `projects/ciszupy`.

#### Webs y comunidad

- **Ciszu Network, Ciszuko Antony, MuzicMania y la web de CiszuBot:** no se instalan; se usan
  en el navegador.
- **CiszuGamens:** comunidad en Discord; no hay instalable.

#### Paquetes compartidos (solo monorepo)

`@ciszu/ui`, `@ciszunetwork/cdn`, `@ciszunetwork/utils`, `@ciszunetwork/db`,
`@ciszunetwork/email` y `@ciszunetwork/payments` son paquetes privados del workspace. No se
publican en npm; se instalan con `pnpm install` al trabajar dentro del monorepo.

### Verificación de integridad

- **Launcher 2.6.45 Linux:** DEB `30BF60B162203C6EF0A2B9B3C7BB11B670CAECB1D43591A53C995BFE23653E43` · RPM `84E1D27B24A4C306D8BF7315A2D41A79330AA3DF7A67B2773508CBD4077A9B31` · AppImage `549217615C79B71B068326993BCA89D3E98952ACD44496F2D55072D315FDA53A`.
- **Launcher 2.6.41 Windows:** SHA256 `2D5DD17F5FDF45A9FBC829832667D0A7240A57A9B58A40C8616573B39C53C1A5`.
- **MuzicMania Mobile 1.0.1-beta:** SHA256 `835496F6ACDB8640BC548CCA6FE691372F6FD595CA58C54C911AEDCEB984BC94`.
- **Manifiesto firmado:** [releases-manifest.json](https://muzicmania.ciszu.run.place/releases-manifest.json)
  y su firma `.sig`; el launcher valida la firma antes de actualizar.
- **Releases oficiales:** [launcher-v2.6.45-beta](https://github.com/Ciszu-Network/CiszuNetwork/releases/tag/launcher-v2.6.45-beta) ·
  [mobile-v1.0.1-beta](https://github.com/Ciszu-Network/CiszuNetwork/releases/tag/mobile-v1.0.1-beta) ·
  [ciszu-drsv-v2.4.4](https://github.com/Ciszu-Network/CiszuNetwork/releases/tag/ciszu-drsv-v2.4.4) ·
  [ciszupy-v0.1.1](https://github.com/Ciszu-Network/CiszuNetwork/releases/tag/ciszupy-v0.1.1).
- No descargues instaladores de sitios no oficiales. Todas las descargas publicadas se listan
  en [GitHub Releases](https://github.com/Ciszu-Network/CiszuNetwork/releases).

---

## 📦 Paquetes Compartidos

| Paquete             | Descripción                               | Exportaciones clave                                                 |
| ------------------- | ----------------------------------------- | ------------------------------------------------------------------- |
| `@ciszunetwork/cdn` | Asset resolver, CDN client, icon resolver | `assetResolver`, `resolveIcon`, `deliveryVariants`                  |
| `@ciszu/ui`         | Componentes React compartidos             | `Icon`, `CloudflareGuard`, `Modal`, `Button`, `Input`, `escapeHtml` |

## 🐍 Paquete Python

| Paquete | Versión | Descripción | Requisitos | Instalación |
| --- | --- | --- | --- | --- |
| `ciszupy` | **0.1.1** | CLI + librería Python híbrida (Typer, Rich, Keyboard) | Python >=3.10 · Windows, macOS y Linux | `pip install ciszupy` · `pipx install ciszupy` |

Detalle y comandos en [`projects/ciszupy/README.md`](projects/ciszupy/README.md) y en la
[ficha de PyPI](https://pypi.org/project/ciszupy/).

---

## 🔗 Enlaces en Producción y rutas por proyecto

Cada web tiene una ruta por proveedor (detalle operativo y prioridad en
`projects/ciszu/docs/documentation/SITE_ROUTING_SYSTEM.md`). `network.ciszu.com` es alias de
`ciszu.com`; la raíz de los dominios FreeDomain redirige a `www.*`.

| Producto | Dominio propio (planificado) | Cloudflare Workers | FreeDomain (fachada) | Vercel (respaldo pausado) | Netlify (PaaS registrado) |
| --- | --- | --- | --- | --- | --- |
| **Ciszu Network** | `ciszu.com` · `network.ciszu.com` | `ciszunetwork.ciszuko-antony.workers.dev` | `www.ciszu.run.place` + `network.ciszu.run.place` · `www.ciszu.work.gd` + `network.ciszu.work.gd` · `www.ciszu.linkpc.net` + `network.ciszu.linkpc.net` | `ciszunetwork.vercel.app` | `ciszunetwork.netlify.app` (pendiente deploy) |
| **Ciszuko Antony** | `antony.ciszu.com` | `ciszukoantony.ciszuko-antony.workers.dev` | `antony.ciszu.run.place` · `antony.ciszu.work.gd` · `antony.ciszu.linkpc.net` | `ciszukoantony.vercel.app` | `ciszukoantony.netlify.app` (pendiente deploy) |
| **MuzicMania** | `muzicmania.ciszu.com` | `muzicmania.ciszuko-antony.workers.dev` | `muzicmania.ciszu.run.place` · `muzicmania.ciszu.work.gd` · `muzicmania.ciszu.linkpc.net` | `muzicmania.vercel.app` | `muzicmania.netlify.app` (pendiente deploy) |
| **CiszuBot** | `bot.ciszu.com` | `ciszubot.ciszuko-antony.workers.dev` | `bot.ciszu.run.place` · `bot.ciszu.work.gd` · `bot.ciszu.linkpc.net` | `ciszubot.vercel.app` | `ciszubot.netlify.app` (pendiente deploy) |
| **CiszuGamens (Discord)** | — | — | — | — | — |
| **Fachada Pages** | — | — | `ciszu-facade.pages.dev` (origen de los CNAME) | — | — |

- **Cloudflare Workers:** las 4 webs están desplegadas (`*.ciszuko-antony.workers.dev`) y sanas; el routing `dynamic` elige la fachada FreeDomain cuando está activa/sana y usa el Worker como backend.
- **Netlify:** registrado en el sistema multi-PaaS por debajo de Vercel (`domain > facade > cf > vercel > netlify`); deshabilitado en Supabase hasta desplegar los 4 sitios `*.netlify.app`. El sitio `ciszu-roots-runplace` de Netlify Free queda como respaldo del redirector 301 de `ciszu.run.place`; las raíces activas usan redirect.pizza Free.
- **Fachada FreeDomain:** los 15 CNAME (`www`, `network`, `antony`, `bot`, `muzicmania` × 3 dominios) están activos en Cloudflare Pages; las 3 raíces redirigen 301 con path/query a `www.*` y están verificadas en redirect.pizza Free (`ciszu.run.place`, `ciszu.work.gd` y `ciszu.linkpc.net`, `A 89.106.200.1`, 3/5 hostnames); `www.work.gd`/`www.linkpc.net` → 308 al canónico `www.ciszu.run.place` (200). Sin URL Forwarding de DNSExit.
- **Pendientes manuales de terceros:** callback de GitHub OAuth App al Worker de Ciszunetwork; dominios de las claves clásicas reCAPTCHA v2/v3 de Ciszukoantony; callbacks de Discord/Google OAuth con dominio propio cuando se compre `ciszu.com`.
- Los enlaces de descarga de MuzicMania y demás se mantienen activos en GitHub Releases; las rutas Vercel quedan como respaldo hasta que Vercel levante la pausa.

---

## 🛡️ Seguridad y Transparencia

Este repositorio es **público por transparencia y credibilidad**. El código está abierto para:

- ✅ Auditoría de seguridad
- ✅ Aprendizaje y referencia
- ✅ Contribuciones (ver [CONTRIBUTING.md](CONTRIBUTING.md))
- ✅ Verificación de prácticas de desarrollo

**No incluye**: credenciales, tokens, `.env` files, claves privadas. Todas las variables sensibles están en `.gitignore` y se gestionan via GitHub Secrets, el vault local cifrado y variables/env de Cloudflare/Vercel.

## 📄 Licencia

Este proyecto está bajo licencia **MIT** — ver [LICENSE](LICENSE) para detalles.

> **© 2024-2026 Ciszu Network** — Desarrollado por **CiszukoAntony** (Venezuela 🇻🇪)

---

## 🤝 Conectar

### Discord

[![Discord CiszuGamens](https://img.shields.io/badge/Discord-CiszuGamens-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.com/invite/W3kMtMMj6E)

- **CiszuGamens** — la comunidad gaming oficial de Ciszu Network.
- **CiszuBot** — el bot del ecosistema.

### Redes sociales

[![GitHub](https://img.shields.io/badge/GitHub-Ciszu_Network-181717?style=for-the-badge&logo=github)](https://github.com/Ciszu-Network)
[![Twitter/X](https://img.shields.io/badge/X-@CiszukoAntony-000000?style=for-the-badge&logo=x&logoColor=white)](https://x.com/CiszukoAntony)
[![YouTube](https://img.shields.io/badge/YouTube-Ciszu_Network-FF0000?style=for-the-badge&logo=youtube&logoColor=white)](https://youtube.com/@CiszuNetwork)
[![Email](https://img.shields.io/badge/Email-ciszunetwork@gmail.com-D14836?style=for-the-badge&logo=gmail&logoColor=white)](mailto:ciszunetwork@gmail.com)

---

## 🙏 Créditos

- **Iconos**: Sistema propio basado en Tabler Icons, Material Icons, Remix Icon, Lucide
- **Fuentes**: Geomanist, Inter, JetBrains Mono
- **Inspiración**: Vercel, Supabase, Cloudflare, Discord.js, Tauri communities
- **Herramientas**: pnpm, Turbo, ESLint, Prettier, Vitest, Playwright, Bruno, ZAP

---

> **Nota**: Este es un proyecto personal de código abierto para mostrar transparencia en el desarrollo. No está diseñado para ser clonado y ejecutado directamente por terceros (requiere infraestructura propia: Supabase, Cloudflare Workers/Pages + FreeDomain/DNSExit, Vercel como respaldo y Discord App). Si te inspira, ¡dale una ⭐ y síguenos!
