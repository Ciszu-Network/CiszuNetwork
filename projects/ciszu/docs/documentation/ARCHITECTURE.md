# ARCHITECTURE — Arquitectura de Ciszu Network

Versión: 2.1.2
Actualización: 2027-01-02
Identificador: ARCHITECTURE_V2.1.2_2027_01_02_ciszunetwork

> **Definición**: visión estructural del monorepo: repositorio, proyectos, paquetes
> compartidos, servicios y decisiones de diseño clave del ecosistema.

Visión estructural del monorepo: repositorio, proyectos, paquetes compartidos, servicios y decisiones de diseño clave.

## Estructura del repositorio

```
ciszu-network/                        # Monorepo pnpm + Turbo
├── projects/                         # Productos (webs y apps)
│   ├── ciszu/website/                # CiszuNetwork — web principal (Next.js 15)
│   ├── ciszukoantony/website/         # CiszukoAntony — portfolio (Next.js 15)
│   ├── muzicmania/                   # MuzicMania — juego de ritmo
│   │   ├── website/                  #   Web (Next.js 15 + Tauri)
│   │   ├── launcher/                 #   App escritorio (Tauri + Rust)
│   │   └── mobile/                   #   App móvil Android (Capacitor/Tauri)
│   └── ciszubot/                     # CiszuBot
│       ├── website/                  #   Landing + estado en vivo (Next.js 15)
│       └── discord-bot/              #   Bot (Discord.js + NestJS/Fastify, TypeScript)
│   └── ciszugamens/                  # CiszuGamens
│       ├── website/                  #   Landing Next.js 15 (en desarrollo)
│       ├── content/                  #   Assets (logos, banners, thumbnails)
│       └── docs/                     #   Documentación multi-formato
├── packages/                         # Paquetes compartidos
│   ├── cdn/                          # @ciszunetwork/cdn — asset resolver
│   ├── ui/                           # @ciszu/ui — componentes UI compartidos
│   ├── utils/                        # @ciszunetwork/utils — caché, rate limit, IAST, CSP
│   ├── config/                       # @ciszu/config — configuraciones compartidas
│   ├── email/                        # @ciszunetwork/email — proveedor de email
│   └── payments/                     # @ciszunetwork/payments — pagos
├── services/
│   └── supabase/                     # Vault de credenciales + migraciones
├── shared/                           # Assets y contenido compartido entre webs
│   ├── icons/                        # Catálogo de iconos (outline/filled)
│   └── images/                       # Contenido compartido (p.ej. fotos de perfil)
├── scripts/                          # Automatización raíz (CDN, backups, checks)
├── tools/                            # Generadores IA, voz, legal, conversión, ciszu-ai
├── test/                             # E2E (Playwright) — gitignored
├── apis/bruno/                       # Colecciones API (Bruno)
└── docs/                             # Documentación raíz
```

## Decisiones de diseño clave

- **pnpm workspaces + Turbo** para gestión de dependencias y builds.
- **Next.js 15 (App Router) + Tailwind 4 + PostCSS** en las 4 webs; build multi-PaaS con **vinext + Cloudflare Workers** (piloto CiszukoAntony activo), **Vercel** como respaldo pausado (`VERCEL_PAUSED=true`; `images.unoptimized` por límite Hobby) y **Netlify** registrado por debajo de Vercel en el sistema de routing (deshabilitado hasta desplegar `*.netlify.app`).
- **Supabase** como backend único (auth, Postgres con RLS, Storage CDN).
- **Cloudflare** como capa principal de entrega: **Workers** (`vinext`), **Pages** (`ciszu-facade`) como fachada gratuita con **FreeDomain.one/DNSExit** (`run.place`, `work.gd`, `linkpc.net`), Turnstile, Web Analytics y DNS futuro de `ciszu.com`; **Docker** para el bot.
- **Dominio propio planificado:** `ciszu.com` (con alias `network.ciszu.com`); no comprado aún. La fachada gratuita usa 3 dominios de DNSExit con routing subdinámico (`SITE_ROUTING_SYSTEM.md`).
- **Vercel** queda como respaldo/manual (workflows pausados, se conserva `vercel.json`); no es el único proveedor.
- **Netlify** queda registrado como PaaS del sistema multi-PaaS por debajo de Vercel (`ROUTING_PRIORITY_DEFAULT`: `domain > facade > cf > vercel > netlify`), con filas semilla deshabilitadas hasta desplegar los sitios `*.netlify.app` (ver `SITE_ROUTING_SYSTEM.md`).
- **Assets vía CDN** (`packages/cdn` resolver) — el bucket `ciszu-cdn` espeja las rutas del repo; `public/` solo docs/pwa/sw.
- **Sistema de iconos inline-first** (registry generado) + CDN fallback.
- **Modelo de negocio de un solo fundador**: 4 productos, infra compartida, free tiers.

## Pipeline de formato de documentos

```
txt (source of truth) → md (markdown) → docx (Word) → pdf (distribución)
```

## Proyectos activos

| Proyecto | Ruta | Tipo |
| -------- | ---- | ---- |
| CiszuNetwork Page | `projects/ciszu/website` | Web Next.js 15 |
| Ciszuko Antony Portfolio | `projects/ciszukoantony/website` | Web Next.js 15 |
| MuzicMania | `projects/ciszugames/muzicmania` | Web + Tauri app |
| CiszuBot | `projects/ciszubot` | Bot + web landing |
| CiszuGamens Community | `projects/ciszugamens` | Comunidad + Landing Next.js 15 |

## Subsistema +18 de CiszuBot

El contenido adulto es una capacidad **opt-in y aislada** del bot, no una categoría más:

- **Triple verificación por servidor**: consentimiento en Preferencias del bot, activación
  en General y apartado +18. Los tres candados viven en `ciszubot.guild_configs`; apagar
  uno apaga en cascada los siguientes y sus sub-opciones.
- **Canal NSFW obligatorio**: comandos y autopics solo se ejecutan/publican en canales
  marcados como NSFW por Discord. La API valida el canal antes de guardar.
- **Catálogo y proveedores**: 30 bases con estilos `anime`/`cartoon`/`real` y géneros
  `girl`/`boy`/`mixed`; Purrbot y RedGifs con allowlist HTTPS, timeout y bloqueo de tags
  de menores. El bot no almacena ni proxya el media.
- **Kill switch**: flag `nsfw` en `ciszubot.feature_flags` (devcon/`FEATURES_OFF`) y
  `nsfw_commands_enabled` / `nsfw_autopost_enabled` por servidor.
- **Separación de datos**: preferencias en `nsfw_content` JSONB; autopics con canal
  independiente opcional; nada se mezcla con economía, niveles o alianzas.

Detalle operativo y de seguridad: `FEATURE_FLAGS_SYSTEM.md` §3.1.

## Documentación relacionada

- `FULL_STACK_SYSTEM.md` — stack tecnológico completo
- `FEATURE_FLAGS_SYSTEM.md` — kill switches, Premium y subsistema +18
- `GLOBAL_SYSTEM.md` — flujos de trabajo y comandos diarios
- `DB_SYSTEM.md` — base de datos y consultas
- `CDN_SYSTEM.md` — historial de migraciones del CDN
- `SECURITY_PROTOCOLS.md` — protocolos de seguridad del ecosistema
- `AGENTS.md` — reglas y convenciones del agente (raíz del repo)

## Conceptos de arquitectura (contexto informático)

| Término | Definición |
|---|---|
| **Monorepo** | Repositorio con múltiples proyectos y paquetes |
| **Workspace** | Espacio de pnpm para un paquete/app |
| **Paquete compartido** | Librería reutilizada entre apps (`packages/*`) |
| **BaaS** | Backend gestionado (Supabase) |
| **CDN** | Red de entrega de contenido (Storage Supabase) |
| **SSR/SSG** | Render en servidor / generación estática |
| **Edge/Serverless** | Ejecución cerca del usuario o efímera |
| **Resolver** | Capa que traduce nombres de assets a URLs |
| **Registry** | Registro generado de iconos (inline-first) |
| **Source of truth** | Fuente canónica de un dato o formato |

## Principios de arquitectura del ecosistema

1. **Un monorepo, varios productos** — compartir infraestructura y paquetes.
2. **Backend único (Supabase)** — no crear servidores propios sin necesidad.
3. **Assets vía CDN/resolver** — `public/` solo docs/pwa/sw.
4. **Configuraciones compartidas** — `@ciszu/config` para no duplicar.
5. **Iconos inline-first** con fallback a CDN.
6. **Modelo de un solo fundador** — infra compartida y free tiers.

## Diagrama de flujo de datos (resumen)

```
Navegador ──► Cloudflare Workers (Next.js/vinext) ──► API routes (turnstile, leaderboard)
   │                │        ▲
   │                │        └── Cloudflare Pages (ciszu-facade) ← CNAME FreeDomain (subdinámico)
   │                ├──► Supabase (Postgres + RLS)
   │                ├──► KV (caché edge) / ciszu.cache
   │                └──► CDN ciszu-cdn (imágenes, skins, audio)
   │
   └──► CDN (assets optimizados vía resolver)
   └──► Vercel (*.vercel.app) como respaldo pausado/manual
   └──► Netlify (*.netlify.app) registrado como PaaS por debajo de Vercel (deshabilitado hasta deploy)

Bot ──► Discord API ──► Node (Discord.js) ──► Supabase (bot_status, counters)
```

## Servicios externos y propósito

| Servicio | Rol en la arquitectura |
|---|---|
| Cloudflare Workers + `vinext` | Hosting Edge primario de las 4 webs (piloto CiszukoAntony desplegado) |
| Cloudflare Pages (`ciszu-facade`) + FreeDomain/DNSExit | Fachada gratuita (`www.ciszu.*` y subdominios) con CNAME, proxy y routing subdinámico |
| Vercel | Respaldo pausado (`VERCEL_PAUSED=true`); conserva `vercel.json` y workflows |
| Netlify | PaaS registrado por debajo de Vercel (`enabled=false` hasta desplegar `*.netlify.app`) |
| Cloudflare Registrar (futuro) | Dominio propio `ciszu.com` + alias `network.ciszu.com` |
| Supabase | BD, auth, storage, CDN |
| Upstash KV | Caché edge (multi-tienda) |
| GitHub Actions | CI/CD + cron (DAST, uptime) |
| Cloudflare | Turnstile, Web Analytics, DNS/edge |
| PostHog | Analytics de producto |
| Sentry | Errores runtime |
| UptimeRobot + ntfy | Monitorización con push |
| NOWPayments | Pagos/donaciones (IPN) |

## Mapa de despliegue

```
GitHub (main) ──► GitHub Actions (ci + codeql + secretlint)
    │
    ├──► Cloudflare Workers + vinext
    │       ciszukoantony.ciszuko-antony.workers.dev (activo)
    │       ciszunetwork / ciszubot / muzicmania .ciszuko-antony.workers.dev (previstas)
    ├──► Cloudflare Pages ciszu-facade  ← CNAME FreeDomain/DNSExit
    │       www.ciszu.run.place · www.ciszu.work.gd · www.ciszu.linkpc.net
    │       antony/bot/muzicmania . ciszu.run.place|work.gd|linkpc.net
    ├──► Dominio propio planificado: ciszu.com (+ network.ciszu.com alias)
    └──► Vercel (respaldo pausado VERCEL_PAUSED=true)
            ciszunetwork.vercel.app · ciszukoantony.vercel.app
            muzicmania.vercel.app · ciszubot.vercel.app

Bot: Docker (node:24-alpine) ──► Discord ──► Supabase
```

## Modelo de capas (resumen)

| Capa | Componentes | Responsabilidad |
|---|---|---|
| **Presentación** | 4 webs Next.js 15 + PWA | Render, UI, interacción |
| **Aplicación** | Rutas API, middleware, `@ciszu/ui`, resolvers | Lógica de producto y servidor |
| **Soporte compartido** | `packages/*` (cdn, ui, utils, config, email, payments) | Funcionalidad reutilizada |
| **Backend como servicio** | Supabase (Postgres + Auth + Storage) | Datos, identidad, CDN |
| **Plataforma** | Cloudflare Workers/Pages, FreeDomain/DNSExit, Vercel (respaldo), Netlify (PaaS registrado), GitHub Actions, Docker | Deploy, CI/CD, entrega, protección |

## Cadena de una petición HTTP (ejemplo típico)

1. El navegador pide una página a Cloudflare Workers (o a la fachada Pages `ciszu-facade`, que hace proxy al backend sano); Next.js/vinext la renderiza según `CACHING_SYSTEM.md`.
2. El middleware aplica cabeceras de seguridad + CSP (`buildCsp()`) y enciende el sensor IAST (`createIast()`).
3. Los datos se leen de Supabase (RLS activo) o de la caché multi-tienda (memoria → KV → Postgres).
4. Los assets se resuelven con `@ciszunetwork/cdn`: inline-first para iconos o URL de `ciszu-cdn` para el resto.
5. Si la ruta muta o consume un servicio externo, la protege `createRateLimiter` (ver `SECURITY_PROTOCOLS.md`).
6. Los errores fluyen a Sentry y los eventos de producto a PostHog.

## Criterios para añadir un paquete o servicio

- **¿Lo usan 2+ proyectos?** → va a `packages/*` (DRY); si es de un solo producto, queda en `projects/<producto>/`.
- **¿Lo cubre Supabase?** → preferir auth/Postgres/Storage de Supabase antes que un servicio nuevo.
- **¿Expone secretos?** → solo `process.env.X` en server; credenciales en vault (`VAULT_SYSTEM.md`).
- **¿Procesa dinero o firma acuerdos?** → integrar vía paquete `payments` y documentar en `PAYMENTS_SYSTEM.md`.
- Todo servicio externo nuevo se añade a la tabla "Servicios externos" y a su `*_SYSTEM.md` antes de darlo por activo.

## FAQ de arquitectura

| Pregunta | Respuesta |
|---|---|
| ¿Por qué un solo monorepo? | Comparte paquetes, configs y CI; cada web despliega sola desde `main` |
| ¿Por qué `images.unoptimized` y CDN? | Límite Hobby de Vercel (respaldo); `ciszu-cdn` espeja las rutas del repo |
| ¿Cloudflare o Vercel? | Cloudflare Workers + Pages es el primario; Vercel queda pausado como respaldo (`SITE_ROUTING_SYSTEM.md`) |
| ¿Cuándo separo un package? | Cuando 2+ webs necesitan el mismo código |
| ¿SSG, SSR o client? | Contenido estático → SSG; datos por usuario → SSR/client (App Router por ruta) |
| ¿Qué pasa si el DNS de GitHub falla? | Push manual del usuario; CI/DAST siguen en GitHub Actions |

## Patrones transversales

- **Una fuente de verdad por sistema**: un solo doc `*_SYSTEM.md` describe cada dominio; los demás referencian.
- **Assets por resolver, no por path duro**: todas las webs usan `@ciszunetwork/cdn`; `public/` solo docs, pwa y sw.
- **Seguridad shift-left**: pre-commit (gitleaks/secretlint) → CI (semgrep/CodeQL/audit) → DAST semanal (ZAP) → IAST en prod.
- **Deploy desde la raíz**: CI/CD multi-PaaS con workflows por web hacia Cloudflare Workers (`vinext`/`cf deploy`), Vercel conservado como respaldo pausado y Netlify registrado por debajo de Vercel en el routing; detalle en `SITE_ROUTING_SYSTEM.md` y `GLOBAL_SYSTEM.md`.
- **Cierre de sesión obligatorio**: estado + historial + estadísticas se actualizan antes de terminar (ver `GLOBAL_SYSTEM.md`).
- **Evitar servidores propios**: si Supabase o un servicio gestionado lo cubre, no montar infraestructura propia.

## Riesgos y mitigaciones a nivel de arquitectura

| Riesgo | Mitigación |
|---|---|
| Cuota Free de Supabase (Storage ≈1 GB) | Limpieza periódica + `check-cdn-mimes.js` (ver `STATISTICS_SYSTEM.md`) |
| Deploy roto por cambio en `packages/**` | Los 4 deploys hacen build; revisar `GLOBAL_SYSTEM.md` antes de tocar packages |
| Dependencias con CVE | `pnpm audit --prod` en CI + Dependabot + `DEVSECOPS_SYSTEM.md` |
| Dependencia de un solo hosting | Monitores UptimeRobot + ntfy; Cloudflare como futura capa DNS/CDN |
| Pérdida de contexto entre sesiones | Protocolos de inicio/cierre y handover en `GLOBAL_SYSTEM.md` |

## Checklist de alineación de arquitectura

- [ ] Nuevo componente → decidido package vs proyecto según los criterios anteriores.
- [ ] Nuevo servicio externo → añadido a "Servicios externos" y a su `*_SYSTEM.md`.
- [ ] Deploy/documentación → archivos de estado actualizados y refs cruzadas válidas.
- [ ] Seguridad → RLS, rate limit, CSP/IAST y secretos por env revisados.
- [ ] Los assets se sirven por resolver/CDN, nunca por `public/` salvo docs/pwa/sw.

_Última revisión: 2027-01-02._
