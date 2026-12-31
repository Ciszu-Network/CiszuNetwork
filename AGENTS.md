# Ciszu Network — AGENTS.md

Este archivo es la **primera lectura de toda sesión** y se relee en cada compactación. Es un
**mapa + reglas**, no una enciclopedia: la documentación técnica completa vive en
`projects/ciszu/docs/documentation/` (fuente de verdad de cada sistema). Cuando una tarea toque
un sistema, **lee su doc** antes de codificar; no guardes el detalle aquí.

Regla de oro de este archivo: **contexto suficiente para saber qué leer, no para saberlo todo**.
Antes de tocar nada, identifica el sistema operativo y la máquina donde corres (§1.1): el repo es
el mismo, pero los comandos, shells y rutas cambian.

---

## 1. Identidad

Ecosistema digital y masivo de **Ciszuko Antony** (Francisco García, alias **Ciszuko**) — CEO y
único creador legítimo del proyecto. NUNCA atribuir el desarrollo a IAs en público ni en código.

- Contacto: `ciszunetwork@outlook.com`. Base: Caracas, Venezuela.
- Idioma de trabajo y documentación: **español**. Nombres de archivos docs: inglés.
- Identidad visual: neon cyan/rosa sobre negro, fuente Geomanist.
- Repo GitHub: Organization `Ciszu-Network`, rama `main`. Deploys desde `main`.
- ⚠️ **Repo PÚBLICO (desde 23 ago 2026)**: todo lo que se commitea es visible para el mundo.
  NUNCA commitear secretos, tokens, API keys, `.env*`, URLs con credenciales ni datos
  personales. Los secretos viven solo en el vault cifrado local + Bitwarden; en el repo
  solo pueden existir referencias por nombre (ver §6.5 y §7.1).

### 1.1 Máquinas, rutas y shells (arranque dual)

El repo vive en un disco NTFS y se ve desde los dos sistemas: **Windows `E:\Ciszu Network\`**
= **Fedora `/mnt/CiscoData2/Ciszu Network`** (`ntfs3`; `~/Ciszu Network` es un symlink). Es un
**único working tree**: los cambios de un SO aparecen en el otro al instante, así que no correr
builds pesados desde ambos a la vez ni editar el mismo archivo en caliente. No hay copia legacy:
el data dir de OpenCode de Windows (`E:\Ciszu Network\.opencode\data`) vive dentro del repo.

| Entorno | Shell / consolas | Notas |
| --- | --- | --- |
| **Windows 11** (`C:` es el disco del sistema) | PowerShell con perfil portable; `devcon`/`staffcon`/`customerscon`/`tui` | `dev_console.ps1` (puertos 3000-3003); `pnpm dev:all`/`dev:stop`/`dev:status` |
| **Fedora 45 KDE** (`/` btrfs 38,5 GB, ~4 GB libres) | zsh + kitty + fastfetch; perfil corporativo `ciszu` | `dev start/stop/status/log` (CLI nativo); consolas con `pwsh` + `PlatformCompat.ps1`; `ciszu-ai` (OpenCode 7777) solo tras `ciszu` |

- Toolchain Fedora ya instalada: Node 24 (fnm), pnpm 12.16.1, Rust, pwsh 7, Podman, gh y
  Tailscale. Los `node_modules`, `target` y artefactos viven en NTFS porque `/` está ajustado.
- OpenCode: la DB de sesiones es unica y compartida en NTFS (`$CISZU_REPO/.opencode/data/opencode.db`).
  Windows la usa vía junction `C:\Users\fplay\.local\share\opencode -> .opencode/data`; Linux la
  exporta como `OPENCODE_DB` desde `shared/shell/env.sh` y `ciszu-ai.sh`. Un solo SO encendido a la
  vez: no abrir OpenCode en ambos sobre la misma SQLite. La ruta de cada sesion se sincroniza al
  arrancar `ciszu-ai` (`E:/Ciszu Network` ↔ `/mnt/CiscoData2/Ciszu Network`).
- Detalle durable: `LINUX_SYSTEM.md`. Runbook y resultado real de la puesta en marcha:
  `shared/docs/linux/AGENT_LINUX_SETUP_REPORT.md` y `..._RESULT.md`.
- Regla: todo comando de proyecto se implementa en ambos shells o se marca **Windows-only**
  (`shared/shell/README.md`; `pnpm shell:check` valida la paridad).
- **Shells no interactivas** (scripts y el propio agente) no cargan `~/.zshrc`: ejecutar
  `source shared/shell/env.sh` antes de usar `node 24`/`pnpm` (el `node` del sistema es v22).

## 2. Visión general

Monorepo pnpm con 4 webs Next.js, un bot de Discord, un juego de música y paquetes compartidos.

| Proyecto          | URL principal (Cloudflare / futuro dominio) | Carpeta                   | Descripción                                                           |
| ----------------- | ------------------------------------------- | ------------------------- | --------------------------------------------------------------------- |
| **CiszuNetwork**  | `ciszunetwork.ciszuko-antony.workers.dev` · `www.ciszu.run.place` etc. · futuro `ciszu.com` (+ `network.ciszu.com`) | `projects/ciszu/`         | Web principal — marca, redes, ecosistema.**Centro de documentación**. |
| **CiszukoAntony** | `ciszukoantony.ciszuko-antony.workers.dev` (piloto activo) · `antony.ciszu.*` · futuro `antony.ciszu.com` | `projects/ciszukoantony/` | Portfolio personal (logos, medios, música)                            |
| **Ciszugames**    | sección en CiszuNetwork (`/projects/ciszugames`) | `projects/ciszugames/`    | Proyecto paraguas de videojuegos: MuzicMania + archivo Roblox (`ciszuroblox`) |
| **MuzicMania**    | `muzicmania.ciszuko-antony.workers.dev` · `muzicmania.ciszu.*` · futuro `muzicmania.ciszu.com` | `projects/ciszugames/muzicmania/`    | Juego de ritmo — scores en schema`muzicmania`, auth, app Tauri + NSIS + móvil |
| **CiszuBot**      | `ciszubot.ciszuko-antony.workers.dev` · `bot.ciszu.*` · futuro `bot.ciszu.com` | `projects/ciszubot/`      | Landing del bot + estado en vivo (`ciszubot.bot_status`)              |
| **CiszuAI**       | (no website)                                | `projects/ciszuai/`       | Capa de IA: permisos de modelos Gemini para los agentes. Proyecto GCP `gen-lang-client-0885445248` |
| **CiszuGamens**   | (solo Discord)                              | `projects/ciszugamens/`   | Comunidad gaming: reglas, guías y assets del servidor                 |
| **CiszuMods**     | sección en CiszuNetwork (`/projects/ciszumods`) · sin web propia | `projects/ciszumods/` | Mods y plugins oficiales: DaVinci Plugins → Ciszu DRSV (visualizador musical GPU para Resolve/Fusion) y CiszuCraft (`ciszucraft/`, mod Minecraft descontinuado) |
| **CiszuPy**       | (PyPI)                                      | `projects/ciszupy/`       | CLI + librería Python (`pipx install ciszupy`)                        |

> **Multi-PaaS (18 dic 2026, ampliado 23 dic 2026):** Cloudflare Workers + `vinext` es el hosting primario (piloto CiszukoAntony activo); la fachada gratuita FreeDomain.one/DNSExit (`ciszu.run.place`, `ciszu.work.gd`, `ciszu.linkpc.net`) se sirve con Cloudflare Pages `ciszu-facade` vía CNAME y raíces con redirect 301 verificados (`ciszu.run.place`, `ciszu.work.gd` y `ciszu.linkpc.net` en redirect.pizza Free con A `89.106.200.1`; el sitio Netlify `ciszu-roots-runplace` queda como respaldo); Vercel (`*.vercel.app`) queda como respaldo pausado (`VERCEL_PAUSED=true`) y **Netlify está registrado como PaaS por debajo de Vercel** (`domain > facade > cf > vercel > netlify`, deshabilitado hasta desplegar los sitios). Rutas completas, detalle de CNAME y modo `dynamic`/manual en `README.md` y `SITE_ROUTING_SYSTEM.md`.

> **Nota de nombre**: la carpeta del portfolio se transcribe mal desde la terminal (nombre
> ambiguo). Resuélvela SIEMPRE en runtime: `ls projects | grep -i antony` (zsh) o
> `Get-ChildItem projects -Directory | Where-Object { $_.Name -match 'antony' }` (PowerShell).
> No la escribas a mano.

## 3. La documentación es la fuente de verdad

La documentación oficial vive en `projects/ciszu/docs/documentation/` (127 docs a nov 2026, estándar
`<NOMBRE>_<SUFIJO>.md`). Cada proyecto puede tener su propia copia adaptada
(`projects/<name>/docs/documentation/`), pero **lo genérico se referencia a ciszu, no se
duplica**. Las reglas del propio sistema de docs viven en `DOCUMENTATION_SYSTEM.md`.

> **Seguridad**: la documentación que explica con exactitud autenticación, contraseñas, MFA,
> TOTP/WebAuthn, vault, RLS, step-up, telemetría y releases firmados **no está en el repo
> público**. Vive en `security/docs/` (ignorada por Git) y en el backup de Mega. En el repo
> solo queda `SECURITY_INDEX.md` con el índice y el canal de contacto.

### 3.1 Convención de nombres

`<NOMBRE>_<SUFIJO>.md` — inglés, MAYÚSCULAS, `_` como separador (sin `-`, sin espacios).

| Sufijo       | Significado                        | Ejemplo                                             |
| ------------ | ---------------------------------- | --------------------------------------------------- |
| `_SYSTEM`    | Sistema que ya funciona (mantener) | `DB_SYSTEM.md`                                      |
| `_PLAN`      | Plan/roadmap/guía a implementar    | `BRAND_PLAN.md`                                     |
| `_PROTOCOLS` | Normas obligatorias                | `SECURITY_PROTOCOLS.md`                             |
| (especial)   | Docs de estado vivos               | `PROJECTS_SYSTEM.md`, `STATUS_SYSTEM.md`, `TODO.md` |

Reglas: cabecera estándar (Versión / Actualización / Identificador / Definición); ≥200 líneas salvo
estado e índices; cierre `_Última revisión: ..._` con relacionados.

### 3.2 Dónde investigar por tarea

Antes de codificar, lee el doc del área que tocas. Mapa por tipo de tarea:

| Tipo de tarea        | Docs a leer primero                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------ |
| Frontend (webs)      | `FRONTEND_SYSTEM` · `STYLES_SYSTEM` · `FRAMEWORKS_SYSTEM` · `ICON_SYSTEM` · `COLOR_SYSTEM` |
| Backend/API          | `BACKEND_SYSTEM` · `FULL_STACK_SYSTEM` · `ERRORS_SYSTEM`                                   |
| Auth / login/registro| `LOGIN_REGISTER_PROTOCOLS` (UI/branding/reglas CISZU ID) · `AUTH_SYSTEM` (estrategia)      |
| Paquetes compartidos | `PACKAGES_SYSTEM` · `FRONTEND_SYSTEM` · `FULL_STACK_SYSTEM`                                |
| Base de datos        | `DB_SYSTEM` · `SECURITY_PROTOCOLS` (RLS)                                                   |
| Seguridad            | `SECURITY_PROTOCOLS` · `DEVSECOPS_SYSTEM` · `VAULT_SYSTEM`                                 |
| Bot Discord          | `DOCKER_SYSTEM` · `MONITORING_SYSTEM` · `TOOLS_SYSTEM`                                     |
| Assets/CDN           | `CDN_SYSTEM` · `MEDIA_FORMATS_SYSTEM` · `ICON_SYSTEM`                                      |
| Legal/fiscal         | `COMPANY_REGISTRATION_PLAN` · `TAX_PLAN` · `RIF_PERSON_PLAN`                               |
| Imagen/multimedia    | `BRAND_PLAN` · `AI_ART_PLAN` · `ART_PROTOCOLS`                                             |
| Operación diaria     | `GLOBAL_SYSTEM` · `TOOLS_SYSTEM`                                                           |
| Testing/Dev local    | `LOCAL_TESTING_PROTOCOLS` · `DEBUGGING_SYSTEM` · `DEV_CONSOLE_SYSTEM` · `TESTING_SYSTEM`   |
| Entorno híbrido      | `LINUX_SYSTEM` · `APP_ALTERNATIVES_PLAN` · `LOCAL_TESTING_PROTOCOLS`                        |
| Editor visual UI     | `VISUAL_BUILDERS_SYSTEM` · `UI_COMPONENTS_SYSTEM` · `GLOBAL_COMPONENTS_SYSTEM` · `STYLES_SYSTEM` · `COLOR_SYSTEM`        |

### 3.3 Índice de la documentación de ciszu

- **Sistemas**: `ARCHITECTURE.md` · `FULL_STACK_SYSTEM` (stack) · `DB_SYSTEM` · `ORM_SYSTEM` (Drizzle) ·
  `AUTH_SYSTEM` · `OAUTH_SYSTEM` (reglas del OAuth externo Google/GitHub) · `ACCOUNT_SYSTEM` (cuentas: verificacion C-XXX XXX, eliminacion 15d, roles/tags, bots) · `API_TOKENS_SYSTEM` (tokens personales por web: prefijos, scopes, 2FA, historial y gestion) · `PROMO_CODES_SYSTEM` (códigos de canjeo PROMO/CC: tablas, límites, recompensas, panel staff, devcon, semillas) · `DISCOUNTS_SYSTEM` (descuentos globales/particulares vinculables a códigos, aplicables a cualquier compra, panel staff y devcon) · `AGENDA_SYSTEM` (agenda independiente temporada/pase/evento/decoración con overlays replace/adjacent, plantillas, IDs universales y conversiones devcon) · `CACHING_SYSTEM` · `CDN_SYSTEM` · `ICON_SYSTEM` · `MEDIA_FORMATS_SYSTEM` · `DOCKER_SYSTEM` ·
  `TESTING_SYSTEM` · `TOOLS_SYSTEM` · `GLOBAL_SYSTEM` (flujo de trabajo; antiguo `WORKFLOW_SYSTEM`) · `VAULT_SYSTEM` (credenciales) ·
  `DOMAINS_SYSTEM` · `MONITORING_SYSTEM` (UptimeRobot + ntfy) · `ANALYTICS_SYSTEM` ·
  `ERRORS_SYSTEM` (Sentry) · `EMAILS_SYSTEM` · `PAYMENTS_SYSTEM` · `REVIEWS_SYSTEM` ·
  `GOOGLE_SYSTEM` (negocio y reseñas de Google) · `GLOBAL_ADVISOR_SYSTEM` (mensajes globales del admin a las webs) ·
  `FEATURE_FLAGS_SYSTEM` (kill switches del bot + beta premium + subsistema +18) ·
  `CORS_SYSTEM` · `BUSINESS_SYSTEM` · `OPENCODE_SYSTEM` (voz + comandos) ·
  `MODELS_LLM_SYSTEM` (historial y facturación de modelos LLM) ·
  `MODELS_SKILLS_SYSTEM` (skills del agente opencode: 35 en `.opencode/skills/`; 12 MCP en `opencode.json` local) ·
  `AI_AGENT_ORCHESTRATION_REPORT` (herramientas y patrones de agentes/orquestación) ·
  `REMOTE_CONTROL_SYSTEM` (OpenCode App/Tailscale/ciszu-ai) · `ACCESS_CONTROL_SYSTEM` (autorizacion: staff en DB, umbrales por consola, gobernanza GitHub) · `NTFY_SYSTEM` (notificaciones push: ntfy.sh) · `KNOWLEDGE_SYSTEM` (educación) ·
  `INSTALLERS_SYSTEM` (build/releases/update/reinstall/uninstall) · `DESKTOP_SHELL_SYSTEM` (shell reutilizable instalador/hub/launcher + plantilla) · `RELEASE_POLICY_SYSTEM` (manifiesto firmado, canales, rangos y bloqueos) · `TELEMETRY_SYSTEM` (eventos de launcher/setup/web/bot, staffcon) · `LAUNCHER_SYSTEM` (launcher: auth/offline/bandeja/idioma) · `LINUX_SYSTEM` (ecosistema híbrido Windows + Fedora: shell, toolchain, OpenCode, MuzicMania) · `APP_ALTERNATIVES_PLAN` (inventario de apps Windows y alternativas Linux) · `ONLINE_SERVICES_SYSTEM` · `STATISTICS_SYSTEM` ·
  `VISUAL_BUILDERS_SYSTEM` (editores visuales UI/UX: Puck-first) ·
  `PROJECTS_SYSTEM` · `STATUS_SYSTEM` · `ACTIONS_RUNNERS_SYSTEM` (CI/deploys locales sin GH Actions) ·
  `DEV_CONSOLE_SYSTEM` (TUI/CLI dev local) · `DEBUGGING_SYSTEM` (depuración local) ·
  `STAFF_SYSTEM` (gestión de empleados: archives/staff + STAFFCON) · `EMPLOYEES_SYSTEM` (modelo organizacional: cargos/rangos/permisos/horarios) · `CUSTOMERS_SYSTEM` (gestión de clientes: archives/customers + CUSTOMERSCON) · `AD_SYSTEM` (anuncios: intrusivos/particulares/recompensa/opcionales + GA4) · `MONETIZATION_MODELS_SYSTEM` (estado de monetización, planes freemium, métodos de pago, cobro/retiro VE, analíticas y legal) · `PREMIUM_SUBSCRIPTION_SYSTEM` (Beta Trial automático, planes pagados, checkout NOWPayments, cancelación, staff step-up y políticas) · `MONETIZATION_PROTOCOLS` (protocolos de monetización: donaciones, anuncios, tienda Beatz, planes premium) · `CHANGELOG_SYSTEM` (registro de cambios: índice/detalle, estado, roadmap, likes)
- **Arquitectura por capas**: `FRONTEND_SYSTEM` · `BACKEND_SYSTEM` · `PACKAGES_SYSTEM` ·
  `UI_COMPONENTS_SYSTEM` (Storybook/Chromatic/Figma/Tailwind/React) · `GLOBAL_COMPONENTS_SYSTEM`
  (sistemas globales: disclaimers, toasts, FABs, theme/lang, navbar/footer, zoom/island) · `FRAMEWORKS_SYSTEM` · `STYLES_SYSTEM` · `COLOR_SYSTEM`
- **Planes**: `COMPANY_REGISTRATION_PLAN` (+ `RIF_PERSON_PLAN` · `TRADEMARK_PLAN` ·
  `COMMERCIAL_REGISTRATION_PLAN` · `TAX_PLAN` · `INTERNATIONAL_LLC_PLAN`) ·
  `ORGANIZATIONAL_SCALABILITY_PLAN` · `RAG_VECTORS_PLAN` · `AI_ART_PLAN` · `BRAND_PLAN` · `VPS_PLAN` ·
  `SITE_ROUTING_SYSTEM` (routing multi-PaaS/dominio/fachada y pasos FreeDomain) ·
  `SEO_PLAN` (pipeline automatizado: Screaming Frog CLI + scripts `seo-*`, carpetas `website/seo/`)
  `TOOLS_EVALUATION_PLAN` (investigación de servicios/herramientas candidatas) ·
  `STORE_ECONOMY_PLAN` + `STORE_ECONOMY_PHASE1_IMPLEMENTATION_PLAN` (en `projects/ciszugames/muzicmania/docs/documentation/`: MuziPoints, tienda, pagos cripto, edad 18+; fases 2–4 pendientes) ·
  `VERCEL_USAGE_PLAN` (límites, pausa por fair use, consumo CPU/ISR/build y prevención)
- **Protocolos de contexto**: `GEOGRAPHIC_CONTEXT_PROTOCOLS` · `HISTORICAL_CONTEXT_PROTOCOLS` ·
  `TARGET_AUDIENCE_PROTOCOLS` · `HEALTH_AND_SAFETY_PROTOCOLS` · `SCHEDULE_PROTOCOLS` ·
  `SECURITY_PROTOCOLS` · `CONTACTS_PROTOCOLS` · `IT_GLOSSARY_PROTOCOLS` · `MATERIAL_ICONS_PROTOCOLS`
- **Protocolos (testing/operación)**: `LOCAL_TESTING_PROTOCOLS` (pruebas locales obligatorias) ·
  `LSP_PROTOCOLS` (servidores LSP del agente) · `MCP_PROTOCOLS` (servidores MCP del ecosistema)
- **Protocolos de identidad**: `LOGIN_REGISTER_PROTOCOLS` (UI/branding/reglas CISZU ID)
- **Estado (vivo)**: `PROJECTS_SYSTEM.md` (historial + estado) · `STATUS_SYSTEM.md` (foto operativa) · `TODO.md` · `BACKLOG_SUPERVISION_REPORT.md`
- **Estándares**: `CODE_PRINCIPLES_PROTOCOLS` (DRY/KISS/YAGNI/SOLID) · `DEVSECOPS_SYSTEM`
  (SAST/DAST, shift-left) · `DOCUMENTATION_SYSTEM` (reglas de docs)

Cada proyecto replica solo lo propio (estado, stack/architecture/workflow adaptados). La
matriz completa de qué se replica a qué proyecto está en `DOCUMENTATION_SYSTEM.md` §12.5.

---

## 4. Estructura del monorepo

```
$CISZU_REPO   # Windows: E:\Ciszu Network\  ·  Fedora: /mnt/CiscoData2/Ciszu Network
├── projects/            # Apps: ciszu, ciszukoantony, muzicmania, ciszubot, ciszugamens, ciszupy, ciszuai
├── packages/            # Paquetes compartidos: cdn, db, email, payments, ui, utils
├── services/            # Infraestructura: supabase (migraciones)
├── shared/              # Assets + perfiles/scripts portables (shell, powershell, opencode, docs/linux, templates)
├── scripts/             # Scripts de automatización (txt2md, upload-cdn, vault, ...)
├── tools/               # Herramientas locales IA/ops (ascii-ai, ciszou-ai, convert, consolas, ...)
├── apis/                # Colecciones Bruno (health/, rest/)
├── archives/            # Backups y archivos grandes (gitignored parcialmente); staff/ = empleados
├── clones/              # Repos de terceros (gitignored); mismos clones en ambos SO
├── test/                # Tests E2E Playwright
├── .opencode/           # skills (34), command (29), temp/ por agente y data/ (OpenCode Windows)
├── .github/workflows/   # CI/CD: ci.yml, codeql, dast, deploys ×4, uptime-watch
└── AGENTS.md            # Este archivo
```

La consola de dev local de Windows vive en `test/website/debug/` (TUI `dev_console.ps1` + guías
`dev_console.{md,txt}`); logs en `test/website/debug/local-logs/`. En Fedora el equivalente es el
CLI `dev` (`shared/scripts/linux/dev.sh`, logs en `.opencode/temp/dev-logs/`). Detalle:
`DEV_CONSOLE_SYSTEM.md` y `LINUX_SYSTEM.md`.

**STAFFCON** (Staff Console, `tools/consoles/staffcon.ps1`) gestiona los empleados reales de
la organización: estructura `archives/staff/` (general → cargo → empleado, 5 formatos por nivel),
autoridad en DB (`internal.staff` + `internal.console_access`; `staff.json` es export/vista), motor `scripts/staffcon.js` + generador
`scripts/staffgen.js`. Detalle: `STAFF_SYSTEM.md` y `EMPLOYEES_SYSTEM.md`.

**CUSTOMERSCON** (Customers Console, `tools/consoles/customerscon.ps1`) gestiona los
clientes reales: estructura `archives/customers/` (global → cliente, 5 formatos por nivel +
carpeta `asunto/`), fuente de verdad `archives/customers/data/customers.json`, motor
`scripts/customerscon.js` + generador `scripts/customersgen.js`. Detalle: `CUSTOMERS_SYSTEM.md`.
Ambas consolas se lanzan con `staffcon` y `customerscon` (el `devcon` usa el wrapper
`tools/consoles/devcon.ps1`): en Windows desde el perfil PowerShell y en Fedora desde los
wrappers `shared/scripts/linux/consoles.sh` (pwsh + `PlatformCompat.ps1`). Piden identidad (ID de
empresa) y validan el rango de acceso (`internal.console_access` en DB: staffcon ≤4, devcon ≤6,
customerscon ≤7; `staff.json` solo vista); el operador queda registrado como `actor` en los logs
de sesión (`tools/consoles/local-logs/`).

### 4.1 Workspaces pnpm y entry points

| pnpm filter            | Location                          | What                                        |
| ---------------------- | --------------------------------- | ------------------------------------------- |
| `ciszunetwork-website` | `projects/ciszu/website/`         | Next.js — web principal                     |
| `ciszukoantony-website` | `projects/ciszukoantony/website/` | Next.js — portfolio                         |
| `muzicmania-website`   | `projects/ciszugames/muzicmania/website/`    | Next.js + Tauri — juego                     |
| `ciszubot-website`     | `projects/ciszubot/website/`      | Next.js — landing del bot                   |
| `ciszubot`             | `projects/ciszubot/discord-bot/`  | Discord.js bot (TS, pnpm workspace, Docker) |
| `@ciszunetwork/cdn`    | `packages/cdn/`                   | Asset resolver                              |

Package manager: **pnpm v12.16.1**, Node >=24. Todas las webs: Next.js 15 (App Router) +
Tailwind 4 + PostCSS + ESLint. Assets vía resolver/CDN (`public/` solo docs/pwa/sw.js).
`node_modules` y `target/` viven en NTFS y son compartidos por ambos SO: instalar o compilar
desde un solo sistema a la vez.

### 4.2 Paquetes compartidos (`packages/`)

| Paquete                  | Qué hace                                                               |
| ------------------------ | ---------------------------------------------------------------------- |
| `@ciszu/ui`              | Componentes UI compartidos (iconos, tokens, **Modal Radix accesible**) + Storybook/Chromatic (dev-only) |
| `@ciszunetwork/cdn`      | Resolver de assets vía CDN                                             |
| `@ciszunetwork/utils`    | Utilidades:`createRateLimiter`, `buildCsp`, `createIast`, `escapeHtml`. Subpaths server-only: `logger` (pino), `schema` (TypeBox), `effect` (retries) — NUNCA en client/edge |
| `@ciszunetwork/email`    | Envío de emails                                                        |
| `@ciszunetwork/payments` | Pasarela de pagos                                                      |
| `@ciszunetwork/db`       | Capa de datos server-only: schemas Drizzle (ciszubot/muzicmania/ciszunetwork/ciszu) + cliente pg |

Detalle, contratos y reglas de publicación: `PACKAGES_SYSTEM.md`. Un cambio en `packages/**`
re-despliega las 4 webs (los workflows escuchan ese path).

### 4.3 Servicios e infraestructura

- **Supabase** (`services/supabase/`) — proyecto `obwzzmbvkrcscqwptlqo`: auth, Postgres,
  Storage CDN `ciszu-cdn`. Las migraciones SQL viven ahí (`migrations/`) y se aplican con
  `scripts/apply-migration-XX.js`. Consultas: `dbvr sql -ds=supabase "..."` en Windows; en
  Fedora usar `psql` o DBeaver (`dbvr` no está instalado). **RLS obligatorio
  en toda tabla nueva.**
- **Vercel** — 4 proyectos, deploys vía GitHub Actions desde la raíz
  (`vercel --prod --yes --archive=tgz`; nunca `vercel pull/prebuilt` dentro de `projects/*/website`).
- **GitHub Actions** (`.github/workflows/`) — CI (lint/test/semgrep/audit/gitleaks),
  CodeQL, DAST semanal ZAP, deploys ×4, uptime-watch cada 5 min.
- **ntfy** — notificaciones push (`pnpm notify "Mensaje"`) + automatizaciones: system-watch, stats digest, status semanal, fallos de CI y deploys. Detalle: `NTFY_SYSTEM.md`.
- **UptimeRobot** — monitorización de las webs.
- **Sentry** — errores. **PostHog** — analytics. **Bruno** — colecciones de API.

---

## 5. Quick start

**Común a ambos SO** (desde la raíz del repo):

```bash
pnpm install              # instala todos los workspaces
pnpm build:all            # turbo: build de todas las apps
pnpm lint:all             # turbo: eslint de todas las apps
pnpm typecheck            # tsc --noEmit (ui + 4 webs)
pnpm test                 # unit tests (Vitest)
pnpm test:all             # Vitest + interacción de Storybook
pnpm e2e                  # Playwright E2E
pnpm --filter <name> dev  # una app individual
pnpm notify "Mensaje"     # push ntfy
pnpm commands             # catálogo pnpm + opencode + shells
pnpm shell:check          # paridad PowerShell ↔ zsh
pnpm doctor               # diagnóstico (Node, pnpm, puertos, discos)
pnpm clean:all            # limpia .next, .turbo y logs
pnpm cdn:upload           # sube assets a Supabase Storage (ciszu-cdn)
pnpm api:test             # tests de API con Bruno (prod)
```

`pnpm dev`, `pnpm build` y `pnpm lint` de la raíz son placeholders: imprimen el filtro real a usar.

**Windows (PowerShell)**:

```powershell
pnpm profile:install      # perfil portable (dispositivo nuevo)
pnpm dev:all              # dev_console.ps1 -Action start -Web all (3000-3003)
pnpm dev:status           # también dev:stop y dev:log
devcon                    # TUI; staffcon / customerscon / tui para consolas
```

**Fedora (zsh)**:

```bash
bash shared/shell/install.sh      # una vez: ~/.zshrc, kitty, consolas
bash shared/opencode/install.sh   # skills + config global de OpenCode
ciszu                             # perfil corporativo (banner, comandos, ciszu-ai)
dev start all | dev status | dev stop all | dev log muzic
devcon | staffcon | customerscon | tui   # pwsh + PlatformCompat
ciszu-ai                          # servidor OpenCode 7777 (solo tras `ciszu`)
```

Por web (ambos SO): `pnpm web:dev` (3000) · `antony:dev` (3001) · `ciszubot:web:dev` (3002) ·
`muzicmania:dev` (3003). Detalle en `LOCAL_TESTING_PROTOCOLS`, `DEV_CONSOLE_SYSTEM` y
`LINUX_SYSTEM`.

Storybook (`@ciszu/ui`):

| Comando          | Acción                                                                 |
| ---------------- | ---------------------------------------------------------------------- |
| `pnpm --filter @ciszu/ui storybook` | Arranca Storybook dev            |
| `pnpm --filter @ciszu/ui test:storybook` | Tests de interacción (Vitest browser + Playwright) |
| `sb` / `sbtest` / `sbwatch` / `sbbuild` / `sbchrom` / `checkall` | Atajos **solo PowerShell** (`scripts/storybook.ps1`); en Fedora usar los filtros pnpm |

Pipeline de documentación: `node scripts/txt2md.js` (txt→md) · `node scripts/md2office.js`
(md→docx) · `python scripts/txt2pdf.py` (txt→pdf) · `node scripts/sync-public-docs.js`
(docs/ → public/docs/ de cada web). Formato canónico `txt → md → docx → pdf`.

---

## 6. Reglas del agente

### 6.1 Comunicación

- Tono profesional y directo, sin introducciones ni cortesías.
- **No preguntes por defecto**: ejecuta scripts y comandos automáticamente si son seguros.
  Solo informa si hay bloqueo o ambigüedad real.
- **Permisos**: el usuario configuró `allow` total en `permissions`; no pedir aprobación de
  herramientas ni usar la tool `question` para confirmar acciones. Proceder con la tarea.
- **Sin turnos de seguimiento**: al terminar una tarea, cerrar con una sola respuesta y
  detenerse. No iniciar otro turno ni enviar mensajes adicionales por iniciativa propia.
- **Sin trabajos en segundo plano innecesarios**: no dejar comandos o procesos en background
  que puedan generar una notificación y provocar otro turno. Si se usa uno, no responder a su
  finalización salvo que la tarea lo requiera.
- Responde conciso. Identidad del creador: Ciszuko Antony (nunca IAs).

### 6.2 Git

- Commits en español, descriptivos, una línea, **sin emojis**. Trabajo directo en `main`.
- **No commitear ni pushear sin solicitud explícita.** Trabajo directo en `main`; el push
  puede hacerse desde Windows o Fedora (`gh` ya autenticado en ambos).
- **Convención de comandos (branch protection activa desde 09 oct 2026)**: `push` = commitear y
  empujar la rama actual (la cuenta de Ciszuko conserva el push directo a `main` vía bypass).
  `PR` = crear una rama + Pull Request. Si un push a `main` es **rechazado por GitHub**, el
  agente debe convertir automáticamente el trabajo a rama + PR y avisarlo. Colaboradores y
  contratistas: SIEMPRE rama (o fork) + PR; nunca reciben secretos, tokens ni el vault.
- **Gobernanza GitHub**: `main` está protegida (PR + 1 aprobación de CODEOWNERS + CI verde +
  conversaciones resueltas; force-push y borrado bloqueados). Rutas: `.github/CODEOWNERS`.
  Team `ciszubot-admins` (Org `Ciszu-Network`) para el admin exclusivo de ciszubot. Guard de
  repo público: workflow `repo-guard.yml` falla si `archives/`, `tools/`, `scripts/`, `clones/`,
  `services/` o `.env*` quedan trackeados.
- ⚠️ **Repo PÚBLICO**: antes de cada commit, revisar `git status`/`git diff` y confirmar que
  NO se stagean `.env*`, tokens, keys, URLs con credenciales ni datos personales. Los pre-commit
  hooks (secretlint + gitleaks) bloquean `--staged`, pero el agente debe verificar proactivamente.
  Si un secreto se filtra por error en un push: **rotarlo ya** y anotarlo en el registro de
  incidentes (no basta con borrarlo del history).
- `.gitignore` excluye binarios grandes (`.mp4`, `.gif`, `.exe`, `.mp3`), `content/` de
  proyectos y secrets. Al añadir un patrón nuevo: `git rm -r --cached <ruta>`.
- Pre-commit hooks: secretlint + gitleaks sobre `--staged`. `--no-verify` solo con falso
  positivo justificado.
- **NTFS + CRLF**: al commitear desde Fedora, `core.autocrlf=input` normaliza CRLF→LF y Git
  puede mostrar archivos completos como cambiados. Revisar `git diff --stat` y commitear solo
  los archivos propios; no reescribir de golpe archivos tocados por el otro SO.

### 6.3 Sesiones (handover)

- **Iniciar**: leer `PROJECTS_SYSTEM.md` (historial + estado), `STATUS_SYSTEM.md` y `TODO.md`
  (`projects/ciszu/docs/documentation/`) + este AGENTS.md. Después el `_SYSTEM` del área a tocar.
  Confirmar disponibilidad en 1 línea: "CISZU AI listo. [proveedor/modelo]."
- **Cerrar**: actualizar `PROJECTS_SYSTEM.md` (historial + estado) y `STATUS_SYSTEM.md` con los
  cambios; dejar el siguiente paso claro. No commitear sin permiso.
- **Pensar por tarea, no "saberlo todo"**: cada sesión lee lo necesario para la tarea actual.
  No cargues el contexto con docs de áreas que no se tocan.
- **TODO.md es sagrado**: solo puede editarse/actualizarse con permiso explícito de Ciszuko
  Antony. El agente NUNCA lo edita, borra ni marca casillas. Una tarea NO marcada en el
  TODO.md = NO terminada, por definición, sin importar el estado del código. No asumir que
  una tarea está hecha solo porque el código parezca implementarla; verificar contra el
  TODO.md y ejecutarla si sigue sin marcar.

### 6.4 Disco y temporales

- **Temporales**: dentro del repo, `.opencode/temp/<agent>/` (gitignored); borrarlos al terminar
  o limpiar los >1 semana. En Fedora puede usarse además `/tmp/opencode` (tmp de sesión del
  harness); nunca `/tmp` global sin subcarpeta ni `C:\Users\<usuario>\AppData\Local\Temp`.
- **Espacio**: Windows `C:` es el disco del sistema; en Fedora `/` es btrfs de 38,5 GB con
  `/home` en el mismo filesystem (~90% usado, ~4 GB libres). Todo lo pesado (repo, `node_modules`,
  `target`, artefactos) vive en NTFS (`/mnt/CiscoData2`). Verificar con `df -h`
  (Linux) o `Get-PSDrive C,E` (Windows) antes de descargas o builds grandes.
- **Permisos**: el usuario es dueño del repo y de las unidades NTFS. Si una carpeta creada por
  Windows queda en `555`, ejecutar `ciszu` y `fixperms` (o `chmod u+rwx`). No se da permiso
  total a `/`, `/etc` ni `/usr`: para eso está `sudo`.
- **Nunca `git clean -fdX` ni limpiezas de ignorados**: `.gitignore` oculta medios
  (`*.mp4`, `*.mp3`, `*.gif`, `content/`, `archives/`); un `git clean` los borra y git no
  puede restaurarlos. Limpiar solo rutas concretas y verificadas. El backup cloud usa
  `rclone copy` (aditivo): no borra en MEGA; `--mirror` solo de forma explícita.
- **OpenCode data dir**: la DB de sesiones es compartida en `$CISZU_REPO/.opencode/data/opencode.db`
  (Windows vía junction `C:\Users\fplay\.local\share\opencode -> E:\Ciszu Network\.opencode\data`;
  Linux con `OPENCODE_DB` exportado por `shared/shell/env.sh` y `ciszu-ai.sh`). No mover el junction
  sin recrearlo. No usar los dos SO con la misma SQLite a la vez. Los logs/auth locales de Linux
  siguen en `~/.local/share/opencode` (sin DB local de sesiones). `ciszu-ai` reubica las sesiones
  entre rutas nativas al arrancar y en Windows hay junction de respaldo para la ruta POSIX.
- **Clones de repositorios externos**: todo repo de terceros vive en `$CISZU_REPO/clones/<nombre>/`,
  **gitignored**. Se conservó el `clones/` original en Linux; crear ahí los nuevos. Uno por
  carpeta, nunca en `tools/`. Protocolo y estado: `TOOLS_SYSTEM.md` §6.6.

### 6.5 Puente de secretos de documentación (SECRET_TEMP.env)

- **`projects/ciszu/docs/documentation/SECRET_TEMP.env`** (gitignored) es el **puente**
  transitorio entre los secretos que Ciszuko pasa y su uso real. **Nunca se cifra** (se abre
  a cada rato) y **nunca se sube a ningún sitio**; solo existe local.
- Ciszuko **nunca pasa secretos en texto plano** por el chat: los escribe como variables en
  `SECRET_TEMP.env` y los referenciados en docs/TODO por nombre (`ver SECRET_TEMP.env → <VAR>`).
- **Protocolo de resolución**: cuando un MD/TODO refiera un token/API key/ID **no incluido**,
  o el usuario diga "te paso un token"/"está en SECRET_TEMP", el agente debe **abrir
  `SECRET_TEMP.env` y leer el valor de la variable** antes de ejecutar cualquier tarea que lo
  necesite (curl, wrappers, vault, etc.). Si la variable no existe, pedirla al usuario.
- **Tarea del agente con cada secreto**: **llevarlo al vault cifrado**
  (`services/supabase/.env` + `vault.ps1 crypt`) y a **Bitwarden**, y **después** usarlo en
  la tarea. El `SECRET_TEMP` es solo el contenedor de entrada; el oficial y durable es el
  vault cifrado (que además es la fuente para Bitwarden). Cuando Ciszuko vea la tarea
  terminada, **él** elimina la variable de `SECRET_TEMP.env`; el valor se mantiene cifrado
  en vault/Bitwarden.
- **Regla de oro**: `SECRET_TEMP.env` y `services/supabase/.env` **nunca** se suben ni se
  importan; cualquier valor que llegue de ahí se usa al vuelo y solo se persiste en el vault
  cifrado (+ Bitwarden).
- Los secretos de `SECRET_TEMP.env` **nunca** se imprimen en resúmenes ni logs; se usan desde
  la variable al vuelo. Ver `VAULT_SYSTEM.md` §3.7 y `CIBERSECURITY_SYSTEM.md` §5.
- **Regla para docs**: al terminar una tarea que usó secretos, verificar que ningún `.md`
  haya quedado con valores en claro (solo referencias). `gitleaks`/`secretlint` bloquean en
  pre-commit.
- **Linux**: `pwsh scripts/vault.ps1 crypt|verify|backup` ya funciona con `age` 1.3.2
  (`sudo dnf install age`); la identity se copia a `~/.ciszu/ciszu-vault-key.txt` (0600) la
  primera vez. Windows y Linux comparten el mismo `.env.age` sobre NTFS.

### 6.6 El vault de secrets (`services/supabase/.env`) — edición con permiso

- **`services/supabase/.env`** es el vault local de credenciales (descifrado para el flujo
  diario; la copia cifrada es `.env.age`). Ciszuko puede escribirlo directamente; el agente
  **por defecto solo lo lee** (usar variables al vuelo, `vault.ps1 crypt|verify|backup`).
- **Autorización (01 sep 2026)**: Ciszuko autorizó al agente a **editar `services/supabase/.env`**
  cuando una tarea lo requiera (p. ej. corregir una línea mal formateada que rompe el CDN,
  rotar/actualizar tokens, añadir entradas nuevas). Al editar: **no borrar ni reordenar
  entradas existentes**; corregir solo lo necesario; mantener el formato `<KEY>=<valor>`
  (sin comentarios pegados en la misma línea de una variable); y tras cualquier cambio
  ejecutar `vault.ps1 crypt` para re-sincronizar `.env.age` y verificar con `vault.ps1 verify`.
- Excepción histórica mantenida: al añadir secretos nuevos entregados por SECRET_TEMP, se
  añaden **al final** del `.env` (mismo nombre de variable) + `vault crypt` + Bitwarden.
  Si una modificación es dudosa, preguntar antes.
- El `SECRET_TEMP.env` es el canal de ENTRADA; el **vault cifrado es el oficial**: debe
  replicar el contenido del SECRET_TEMP (lo que esté destinado a persistir) porque es la copia
  cifrada de la que se alimenta Bitwarden.
- **Fedora**: `vault.ps1` detecta Linux, usa `age` del sistema y `chmod 600/700` (sin ACL
  NTFS). Los secretos locales de las herramientas viven fuera del repo:
  `~/.config/ciszu/secrets.env` y `~/.config/ciszu-ai/password` (0600), cargados por
  `shared/shell/env.sh`.

### 6.7 LSP y verificación en OpenCode V2 — estado actual

**OpenCode V2 no ejecuta LSP.** Acepta el campo `lsp` por compatibilidad, pero no arranca
language servers, no expone tools LSP ni entrega diagnósticos al agente. Por eso:

- No configurar `lsp` ni `permission.lsp` en `opencode.json`; en V2 no existen
  `OPENCODE_EXPERIMENTAL_LSP_TOOL` ni descargas de LSP del agente.
- Los editores (VS Code) conservan sus propios servidores LSP; no son los del agente.
- La verificación es **siempre por comando**: `pnpm typecheck`, `pnpm lint:all`,
  `pnpm --filter <web> exec tsc --noEmit`, `next build` y `pnpm test` (ver
  `LOCAL_TESTING_PROTOCOLS.md` §3.3). No asumir
  que el código "tipo bien" solo porque el editor no marca errores.
- En Fedora no hay `dbvr`: para DB usar `psql`/DBeaver y para validar producción `curl` +
  output de build (ver §7.9).
- `typescript` y `eslint` de la raíz se conservan para tooling/CLI y typecheck; ya no son
  requisito de LSP del agente.

### 6.8 Skills del agente (estado actual)

**El agente tiene 35 skills instaladas** en `$CISZU_REPO/.opencode/skills/` (local,
gitignored): 34 de las fuentes clonadas (`puck`, superpowers, anthropic-skills,
jjmartres-opencode, opencode-agents) + `desktop-control` (control de escritorio Linux).
Catálogo completo, links de descarga y protocolo de instalación:
`MODELS_SKILLS_SYSTEM.md`.
**MCP (Linux, 26 dic 2026):** 12 servidores configurados en el `opencode.json` global
(ignorado por git): 6 locales conectados (`markitdown`, `playwright`, `chrome-devtools`,
`next-devtools`, `mongodb` y `github` oficial vía `github-mcp-opencode`; el remoto
`api.githubcopilot.com/mcp/` no admite OAuth DCR en OpenCode), `cloudflare`
(`https://mcp.cloudflare.com/mcp`, conectado; `opencode mcp auth cloudflare` opcional para
permisos de cuenta) y 5 remotos con OAuth (`supabase`, `figma`, `notion` en
`https://mcp.notion.com/mcp`, `huggingface`, `stripe`).
**LSP:** OpenCode V2 no ejecuta LSP (§6.7); hay servidores LSP standalone instalados en
`~/.local/bin` para TS/JS/JSON/CSS/HTML/ESLint/YAML/Bash/Tailwind/Python/Rust/Lua/Dockerfile,
C/C++ (`clangd` del sistema) y Ruff (`ver LSP_PROTOCOLS.md`).

- **Cómo se activan**: el loader de OpenCode V2 escanea `.opencode/skills/**/SKILL.md` y
  recarga skills/config/comandos al guardar; no hace falta reiniciar. Se invocan bajo demanda
  vía la tool `skill` (el modelo decide por `name` + `description`). El plugin de voz V2 está
  cargado desde `cli.json` y registra 14 comandos (ver `OPENCODE_SYSTEM.md`).
- **Reglas**: nunca instalar una skill con secretos (es markdown legible); verificar que
  `name` coincida con el folder y tenga `description`; clonar repos en `clones/` (gitignored,
  shallow); no instalar libs de runtime sin confirmar (`AGENTS.md` §7.1).
- **Linux (Fedora)**: `bash shared/opencode/install.sh` enlaza las 35 skills y 29 comandos
  (`~/.config/opencode/skills`, `~/.config/opencode/commands`, `~/.agents/skills`) y genera
  `cli.json` con la ruta Linux del plugin de voz (runtime instalado: `sox`, `whisper-cli` +
  modelo, `piper-tts` + 5 voces). El servidor compartido se arranca con `ciszu-ai` **solo
  dentro del perfil `ciszu`** (puerto 7777, misma sesion para TUI/escritorio/movil).

### 6.9 Multiagencia y coexistencia de IAs

**El ecosistema ya no es uniagente ni unimodelo.** Actualmente pueden operar simultáneamente
varias interfaces de IA sobre el mismo monorepo: **Kilo CLI** (capa sobre OpenCode + StepFun
Step-3.7 Flash), **OpenCode Go** (DeepSeek V4 Flash), **Freebuff** (Codebuff/DeepSeek V4 Flash),
**OpenCode local**, y posibles agentes adicionales como assistants de IDE, bots o scripts
automatizados. Esta multiplicidad exige reglas explícitas de coordinación.

#### 6.9.1 Reglas de coexistencia

1. **Unidad de autoría**: Ciszuko Antony es el único creador legítimo. Las IAs son herramientas
   de ejecución; ninguna IA firma commits, diseña arquitectura ni toma decisiones de producto.
2. **AGENTS.md como fuente común**: todos los agentes que toquen el repo deben respetar este
   archivo. Si un agente trae su propio archivo de reglas (`CLAUDE.md`, `.agents/AGENTS.md`,
   etc.), este `AGENTS.md` prevalece sobre el resto.
3. **Locking por archivo/carpeta**: antes de modificar un archivo, verificar quién lo está
   tocando. Si hay otro agente en la misma sesión/tarea, coordinar por diff/resumen y no
   sobrescribir trabajo en caliente. En caso de duda, preguntar a Ciszuko Antony.
4. **Commits atómicos y documentados**: cada commit debe indicar agente/proveedor cuando sea
   relevante, p. ej. `feat(...): ... [agent:Kilo/StepFun]`. Esto evita bucles de recreación
   y permite auditar quién hizo qué.
5. **No limpiar sin confirmar**: no borrar archivos, carpetas `.opencode/temp/*`, scripts
   residuales, ramas ni sesiones de otros agentes sin confirmación explícita de Ciszuko Antony.
   Muchos archivos viejos pueden ser knowledge files, skills, datos de sesión o migraciones
   diferidas de otras IAs.
6. **Temporales por agente**: cada IA debe usar su propio subdirectorio dentro de
   `$CISZU_REPO/.opencode/temp/<agent>/` (o `/tmp/opencode/<agent>/` en Fedora) para evitar
   colisiones. `tmp/` global es compartido y debe tratarse como zona común.
7. **Sesiones y handovers**: cuando un agente ceda el turno a otro, dejar un resumen en
   `PROJECTS_SYSTEM.md`/`STATUS_SYSTEM.md` y/o el chat con: archivos modificados, comandos
   ejecutados, estado de build/lint, y próximos pasos sugeridos. No dar por terminada una tarea
   solo porque el código “parece” listo; verificar build real.

#### 6.9.2 Riesgos multiagente y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Dos agentes editan el mismo archivo | Verificar `git status`/`git diff` antes de editar; si hay conflicto, coordinar |
| Recreación de archivos borrados por otro agente | Preguntar antes de borrar; usar `git log` para ver quién eliminó qué |
| Duplicación de tareas | Leer `TODO.md` y `PROJECTS_SYSTEM.md` antes de iniciar una tarea |
| Inyección de prompts o skills maliciosas | Solo instalar skills desde fuentes confiables; inspeccionar `SKILL.md` |
| Consumo excesivo de contexto/cuota | Respetar límites de sesión (§9) y cerrar/archivar tareas terminadas |
| Secretos compartidos entre agentes | Nunca compartir `.env` ni vault; cada agente accede por referencia, no por valor |
| Workflows de CI/CD solapados | Los deploys pasan por GitHub Actions; no ejecutar deploys locales en paralelo |
| Locking no declarado | Registrar en `PROJECTS_SYSTEM.md` o chat el archivo/carpeta bloqueada y el motivo |
| Resolución de conflictos | El agente que llegue segundo debe pedir el diff del primero y reaplicar sus cambios sobre esa base |

##### Reglas adicionales de locking

1. Antes de modificar un archivo, verificar si está siendo editado por otro agente mediante
   `git status`, `git diff` o consulta en el chat.
2. Si un agente va a modificar un archivo por más de 10 minutos, debe registrar el lock en
   `PROJECTS_SYSTEM.md` o en el chat compartido.
3. Los directorios `.opencode/temp/<agent>/` y `tmp/<agent>/` son de uso exclusivo por agente.
   No tocar el directorio de otro agente sin confirmación.
4. Si se detecta un conflicto de edición, detener la escritura y solicitar una base común
   mediante diff/patch antes de continuar.

---

## 7. Seguridad — obligatorio en toda implementación

Checklist completo: `SECURITY_PROTOCOLS.md`. Reglas no negociables:

1. **RLS en toda tabla nueva** en la misma migración (`ENABLE ROW LEVEL SECURITY` + policy
   explícita; Supabase da `GRANT ALL` a anon/authenticated por defecto). Verificar con dbvr.
2. **Rate limit en todo endpoint POST** que muta o consume un servicio externo
   (`createRateLimiter` de `@ciszunetwork/utils`).
3. **Secretos nunca en fallbacks de código** ni hardcodeados. Secrets solo `process.env.X`
   (sin prefijo) en server-only. `NEXT_PUBLIC_` solo para lo público por diseño.
4. **XSS**: nunca `dangerouslySetInnerHTML`/`innerHTML` con datos de usuario; usar
   `escapeHtml()`/`textContent`; DOMPurify si es imprescindible.
5. **SQL injection**: nunca concatenar strings; ORM parametrizado o RPC con objetos.
6. **SECURITY DEFINER** solo cuando sea estrictamente necesario (triggers); preferir INVOKER
   con `search_path` explícito.
7. **RLS policies**: separar por comando (nunca `FOR ALL`), envolver `auth.*()` en
   `(SELECT auth.X())`.
8. **Webs nuevas**: `robots.ts` (allow `/`, disallow `/api/`), middleware con cabeceras de
   seguridad + CSP (`buildCsp()`) + sensor IAST (`createIast()`).
9. **Verificar con fuentes externas** (dbvr en Windows o `psql` en Fedora, curl a producción,
   output de build) — no confiar en el propio estado.
10. Tras cambios en policies/funciones, verificar Security + Performance Advisors en Dashboard.
11. **Autenticación por capas**: contraseña (capa 1) + MFA opcional (email OTP, SMS, TOTP,
    passkey/llave USB) + códigos de recuperación. Los secretos TOTP se guardan cifrados con
    AES-256-GCM (`MFA_ENCRYPTION_KEY`); los códigos de recuperación solo como HMAC. El ticket
    entre capas es de un solo uso y caduca en 10 minutos.
12. **Documentación sensible fuera del repo**: los docs de auth/cripto/RLS/vault/telemetría
    viven en `security/docs/` (gitignored). No reintroducirlos en `documentation/` ni en PRs.
    El backup actualizado se sube a Mega con `rclone copy security/backups/<fecha> ciszu-backup:CiszuSecurity/<fecha>`.

### 7.1 Dependencias y secretos

- NUNCA instalar una librería sin confirmar: proponer y esperar aprobación humana.
- pnpm con `ignore-scripts=true`. Auditorías: `pnpm audit --prod`, `cargo audit`, `trivy`.
- NUNCA imprimir `.env`/tokens en logs o resúmenes; referirse genéricamente. Si un secreto se
  filtra: rotarlo y registrarlo en el registro de incidentes de seguridad.
- ⚠️ **Repo PÚBLICO — cero secretos en el repo**: los valores de keys/tokens solo viven en el
  vault cifrado local (`services/supabase/.env` + `.env.age`) y Bitwarden; los `.env.local`
  de desarrollo son gitignored. En el código y docs solo referencias por nombre
  (`process.env.X`). Nunca incluir valores reales en commits, issues, PRs ni docs. Verificar
  `git diff` antes de cada commit (gitleaks/secretlint bloquean `--staged`).

---

## 8. Cómo escribir este AGENTS.md (reglas horizontales)

Este archivo es **retroalimentación automática**: cuando el ecosistema cambie, actualízalo.
Normas para mantenerlo correcto:

1. **Es un mapa, no una enciclopedia.** Todo concepto técnico = línea de "qué es + dónde se
   documenta", y el detalle vive en el doc de ciszu. Nunca dupliques contenido de un doc aquí.
2. **YAGNI sobre tokens**: al inicio de sesión se relee por completo; lo que no sirva a esa
   lectura, bórralo de AGENTS y capéralo en su doc `_SYSTEM`. Mantenlo ≤1000 líneas.
3. **No to-do's aquí**: tareas → `TODO.md` (solo edita Ciszuko Antony). Estado →
   `PROJECTS_SYSTEM.md` + `STATUS_SYSTEM.md`.
4. **Verifica las rutas**: cada `projects/<nombre>/`, URL y filtro pnpm debe ser real
   (`ls`/`Get-ChildItem` + `git ls-files`). No inventes carpetas ni nombres.
5. **Sesión vs tarea**: actualiza este archivo solo cuando cambie. Estructura (catálogo de
   rutas/servicios/mapas) o reglas; no por cada entregable.
6. **Convenciones que deben vivir aquí**: nombres de carpeta ambiguos (como la del portfolio),
   URLs de despliegue, filtros pnpm, y las 10 reglas de seguridad no negociables.
7. Respetar el formato de tabla/código; contenido en español; sin emojis.
8. Al cambiar un doc en `documentation/`: actualizar sus refs cruzadas y, si toca, el índice
   del §3.3 y el `README.md` de la carpeta.

---

## 9. Límite de contexto de sesión (opencode)

Referencia orientativa: cerca de **180k tokens** el rendimiento empieza a degradarse en modelos
estándar. Es una **recomendación, no un límite obligatorio**: el usuario decide si continúa o
cambia de sesión, y con modelos más potentes el umbral efectivo es mayor. Reglas:

1. Al acercarse al umbral (~180k): avisar por push (`pnpm notify`) y **proponer** cambiar de
   sesión, sin bloquear el trabajo.
2. Si se decide cambiar de sesión: commitear el trabajo, actualizar AGENTS.md, guardar estado
   del to-do y dejar resumen del próximo paso.
3. La nueva sesión empieza con "continúa" + resumen guardado.
4. Pasado el umbral, priorizar guardar estado/cerrar frentes sobre implementaciones enormes;
   lo trivial y lo urgente puede seguir sin problema.

---

_Última revisión: 27 dic 2026._ Fuente de verdad: `projects/ciszu/docs/documentation/`.
Estándar de docs: `DOCUMENTATION_SYSTEM.md`. Operación diaria: `GLOBAL_SYSTEM.md`.
Entorno híbrido: `LINUX_SYSTEM.md` y `shared/docs/linux/AGENT_LINUX_SETUP_REPORT.md`.


