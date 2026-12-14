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

---

## 🌐 Ecosistema Ciszu Network

**Ciszu Network** es el ecosistema digital de **CiszukoAntony** — desarrollador, músico y creador de contenido desde Venezuela. Un monorepo moderno que agrupa 4 productos web, un bot de Discord, la comunidad CiszuGamens, paquetes compartidos y un CDN propio sobre Supabase Storage.

| Producto           | Descripción                                              | Tecnologías                              | Estado        |
| ------------------ | -------------------------------------------------------- | ---------------------------------------- | ------------- |
| **Ciszu Network**  | Web principal — portafolio, blog, documentación técnica  | Next.js 15, Tailwind 4, Supabase         | 🟢 Producción |
| **Ciszuko Antony** | Portfolio personal — proyectos, música, galería          | Next.js 15, Tailwind 4, Supabase         | 🟢 Producción |
| **MuzicMania**     | Juego musical web + app Tauri (desktop)                  | Next.js 15, Tauri v2, Supabase, WebAudio | 🟢 Producción |
| **CiszuBot**       | Bot de Discord 24/7 + dashboard web (landing, stats, tickets) | Discord.js, NestJS/Fastify, Next.js 15  | 🟢 Producción |
| **CiszuGamens**    | Comunidad gaming — servidor Discord                      | Discord                                  | 🟢 Activa     |
| **CiszuPy**        | Paquete Python + CLI híbrida                             | Python 3.10+, Typer, Rich, Poetry        | 🟢 Publicado  |

> **Las 4 webs están desplegadas en Vercel**, el bot corre 24/7 en Bot-Hosting y **CiszuPy** se publica en PyPI. Los instalables y sus versiones están en [Descargas e instalables](#-descargas-e-instalables).

---

## 🏗️ Arquitectura del Monorepo

```
ciszunetwork-monorepo/
├── projects/                    # Productos independientes (webs + comunidad + paquetes)
│   ├── ciszu/                   # Web principal (ciszunetwork.vercel.app)
│   │   └── website/             # Next.js 15 (ciszunetwork-website)
│   ├── ciszukoantony/           # Portfolio (ciszukoantony.vercel.app)
│   │   └── website/             # Next.js 15 (ciszukoantony-website)
│   ├── muzicmania/              # Juego musical (muzicmania.vercel.app)
│   │   ├── website/             # Next.js 15 (muzicmania-website)
│   │   ├── launcher/            # Tauri v2 (app desktop Windows)
│   │   └── mobile/              # App móvil (futuro)
│   ├── ciszubot/                # Bot + Dashboard (ciszubot.vercel.app)
│   │   ├── website/             # Next.js 15 (ciszubot-website)
│   │   └── discord-bot/         # Discord.js v14 + NestJS/Fastify (24/7 en Bot-Hosting)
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
| **CI/CD**                 | GitHub Actions                     | Ubuntu Latest             |
| **Deploy**                | Vercel                             | Produccion + Preview      |
| **CDN**                   | Supabase Storage                   | Bucket`ciszu-cdn`         |
| **Captcha**               | Cloudflare Turnstile               | Widget global             |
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
- **Captcha invisible** Cloudflare Turnstile (widget global, 4 hostnames)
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

### Juego Musical (MuzicMania)

- WebAudio + Tone.js para reproducción
- Leaderboards globales (Supabase RPC)
- App desktop nativa con Tauri v2 (Windows NSIS installer)
- Contenido: covers, arrows, particles, partículas personalizadas

---

## 📥 Descargas e instalables

> **Launcher MuzicMania 2.6.32 beta** (juego 2.1.1), publicado el 13 dic 2026.
> Descarga siempre desde **GitHub Releases** o desde la página oficial de descargas; no se
> distribuyen binarios por otros canales. La página
> [muzicmania.vercel.app/download](https://muzicmania.vercel.app/download) lista todas las
> versiones y permite filtrar por versión, sistema operativo, formato y arquitectura.

### Versiones y sistemas operativos

| Producto | Componente | Versión | SO / plataforma | Formato | Descarga |
| --- | --- | --- | --- | --- | --- |
| **MuzicMania** | Launcher beta | **2.6.32** | Windows 10 x64 | NSIS `.exe` · 12,1 MB | [Descargar](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.32-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.32_beta_windows10_x64.exe) |
| **MuzicMania** | Launcher beta | **2.6.32** | Windows 11 x64 | NSIS `.exe` · 12,1 MB | [Descargar](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.32-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.32_beta_windows11_x64.exe) |
| **MuzicMania** | Juego web | **2.1.1** | Navegador moderno (Windows, macOS, Linux, Android, iOS) | Web | [Jugar](https://muzicmania.vercel.app/play) |
| **CiszuPy** | CLI + librería | **0.1.1** | Windows, macOS y Linux (Python >=3.10) | wheel / sdist | [PyPI](https://pypi.org/project/ciszupy/) |
| **CiszuBot** | Bot alojado | **3.4.0** | Discord (Windows, macOS, Linux, Android, iOS) | Servicio 24/7 | [Web](https://ciszubot.vercel.app) |
| **CiszuBot** | Autohospedaje | **3.4.0** | Linux, Windows o macOS (Node 24 + Docker) | Código fuente + Dockerfile | [Repositorio](https://github.com/Ciszu-Network/CiszuNetwork/tree/main/projects/ciszubot/discord-bot) |

### Matriz de soporte por sistema operativo

| Sistema | Launcher | Juego web | CiszuPy | CiszuBot | Webs |
| --- | --- | --- | --- | --- | --- |
| Windows 10/11 x64 | ✅ 2.6.32 beta | ✅ | ✅ 0.1.1 | ✅ Discord | ✅ |
| macOS (Intel / Apple Silicon) | — (usar web) | ✅ | ✅ 0.1.1 | ✅ Discord | ✅ |
| Linux x64 | — (usar web) | ✅ | ✅ 0.1.1 | ✅ Discord | ✅ |
| Android / iOS | — (usar web) | ✅ | — | ✅ Discord | ✅ |

> El launcher nativo se compila para **Windows 10/11 x64** (NSIS, instalación para todos los
> usuarios). Linux y macOS pueden jugar desde la web; el launcher para esos sistemas aún no se
> publica. El manifiesto de actualización va firmado y el launcher valida la firma antes de
> actualizar.

### Instalables por proyecto

#### MuzicMania — launcher de escritorio

- **Versión:** 2.6.32 beta · **juego:** 2.1.1 · **canal:** beta.
- **SO:** Windows 10/11 x64. Usa WebView2 (incluido en Windows 11; en Windows 10 se instala el
  runtime si falta).
- **Formato:** instalador NSIS `.exe`, instalación para todos los usuarios y selector de idioma.
- **Tamaño / SHA256:** 12.120.364 bytes · `D68FA08C5242CCAA7D2B50C614573FA21E0ED0855C7EED02886A90E48D491375`.
- **Descarga:** [Windows 10](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.32-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.32_beta_windows10_x64.exe) ·
  [Windows 11](https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.32-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.32_beta_windows11_x64.exe) ·
  [Release](https://github.com/Ciszu-Network/CiszuNetwork/releases/tag/launcher-v2.6.32-beta) ·
  [Changelog](https://muzicmania.vercel.app/changelog/launcher-v2.6.32-beta).
- **Web (sin instalación):** [muzicmania.vercel.app/play](https://muzicmania.vercel.app/play).
- **Móvil:** pendiente; por ahora se usa la web.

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

- **SHA256 del launcher 2.6.32:** `D68FA08C5242CCAA7D2B50C614573FA21E0ED0855C7EED02886A90E48D491375`.
- **Manifiesto firmado:** [releases-manifest.json](https://muzicmania.vercel.app/releases-manifest.json)
  y su firma `.sig`; el launcher valida la firma antes de actualizar.
- **Release oficial:** [launcher-v2.6.32-beta](https://github.com/Ciszu-Network/CiszuNetwork/releases/tag/launcher-v2.6.32-beta).
- No descargues instaladores de sitios no oficiales.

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

## 🔗 Enlaces en Producción

| Producto                  | URL                                   |
| ------------------------- | ------------------------------------- |
| **Ciszu Network**         | https://ciszunetwork.vercel.app       |
| **Ciszuko Antony**        | https://ciszukoantony.vercel.app      |
| **MuzicMania**            | https://muzicmania.vercel.app         |
| **CiszuBot**              | https://ciszubot.vercel.app           |
| **CiszuGamens (Discord)** | https://discord.com/invite/W3kMtMMj6E |

---

## 🛡️ Seguridad y Transparencia

Este repositorio es **público por transparencia y credibilidad**. El código está abierto para:

- ✅ Auditoría de seguridad
- ✅ Aprendizaje y referencia
- ✅ Contribuciones (ver [CONTRIBUTING.md](CONTRIBUTING.md))
- ✅ Verificación de prácticas de desarrollo

**No incluye**: credenciales, tokens, `.env` files, claves privadas. Todas las variables sensibles están en `.gitignore` y se gestionan via GitHub Secrets / Vercel Environment Variables.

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

> **Nota**: Este es un proyecto personal de código abierto para mostrar transparencia en el desarrollo. No está diseñado para ser clonado y ejecutado directamente por terceros (requiere infraestructura propia: Supabase, Vercel, Cloudflare, Discord App). Si te inspira, ¡dale una ⭐ y síguenos!
