# SITE_ROUTING_SYSTEM — Routing multi-PaaS y fachada

**Versión:** 1.9.2
**Actualización:** 2026-12-23
**Identificador:** SITE_ROUTING_SYSTEM
**Definición:** sistema centralizado para definir por web el proveedor activo (dominio propio, fachada FreeDomain/DNSExit, Cloudflare Workers, Cloudflare Pages, Vercel o Netlify), su prioridad jerárquica, habilitar/deshabilitar proveedores, comprobar salud y manejar redirecciones/enlaces sin cambiar la URL pública.

---

## 1. Objetivo

Permitir probar y alternar entre PaaS sin cambiar la URL pública ni borrar despliegues:

```text
Prioridad por defecto: domain > facade > cf > vercel > netlify
Modo: dynamic (por defecto) o manual (domain|facade|cf|pages|vercel|netlify)
```

- `dynamic`: elige el primer proveedor **habilitado** y **sano** según la prioridad. Un proveedor deshabilitado no participa aunque tenga URL.
- Un proveedor con `healthy = null` (aún no comprobado) se considera candidato; `healthy = false` se descarta.
- Si el proveedor de un modo manual está deshabilitado o marcado `healthy = false`, se cae automáticamente a `dynamic` (no se queda apuntando a un host caído).
- `pages` existe en el catálogo pero no está en la prioridad por defecto; el owner puede añadirlo o habilitarlo cuando lo necesite.
- `netlify` queda registrado en el catálogo y **por debajo de Vercel** (`domain > facade > cf > vercel > netlify`), pero deshabilitado (`enabled = false`, `healthy = null`) hasta desplegar los sitios `*.netlify.app`; no participa en `dynamic` mientras esté deshabilitado.
- **Fachada subdinámica (`site_route_facade_urls`)**: `facade` no es una sola URL, sino un pool de 3 URLs por web (una por dominio gratuito: `run.place`, `work.gd`, `linkpc.net`). El resolver elige la mejor URL de fachada: primero sanas (`healthy = true`), luego **prioridad** (estabilidad del host activo), latencia y URL. La prioridad evita que el host activo salte entre dominios por ruido de latencia en cada `route-check`, conservando cookies/sesión. El Worker de fachada (Cloudflare Pages `ciszu-facade`) hace de reverse proxy hacia los backends no-fachada sanos (`cf`, `pages`, `vercel`, `netlify`, `domain`) en orden de prioridad, con failover automático si el primero responde 402/403/407/408/5xx o falla la red.
- **Clientes runtime dinámicos**: el bot de Discord (`services/siteLinks.ts`), el launcher de MuzicMania (Rust `site_route.rs` + JS `launcher.js`/`local.js`/`telemetry-client.js`), el proxy de fachada y devcon (`Get-ActiveSiteHref` vía `site-control.js resolve-url`) resuelven la URL activa y una cadena de candidatos respetando modo/dynamic, enabled/disabled y `healthy`. Ante error de red/HTTP reintentan el siguiente candidato sano; nunca emiten URLs fijas a Vercel.
- La prioridad, el modo, habilitar/deshabilitar proveedores/URLs de fachada y cambiar URLs son **solo para el owner** desde devcon (o CLI con actor owner). Resumen, listar, comprobar, resolver URL e historial son de consulta.
- **Health check automatizado**: workflow `.github/workflows/route-health-watch.yml` ejecuta `.github/scripts/route-health-watch.js --history=false --actor=system` cada 10 min (y en push del script/workflow), manteniendo `healthy` y el pool de fachadas al día para que `dynamic` conmute sin intervención (p. ej. Vercel 402 -> `cf`/fachada). El script de CI es autocontenido porque `scripts/` está gitignored en el repo público (`repo-guard`).

---

## 2. Proveedores y URLs semilla

Seed aplicado por `services/supabase/migrations/20261218000005_site_routes.sql` y ampliado con Netlify por `20261223000001_site_route_netlify_provider.sql`:

| Web | domain | facade | cf | pages | vercel | netlify |
|---|---|---|---|---|---|---|
| ciszunetwork | `https://ciszu.com` | `https://www.ciszu.run.place` | `https://ciszunetwork.ciszuko-antony.workers.dev` | `https://ciszunetwork.pages.dev` | `https://ciszunetwork.vercel.app` | `https://ciszunetwork.netlify.app` |
| ciszukoantony | `https://antony.ciszu.com` | `https://antony.ciszu.run.place` | `https://ciszukoantony.ciszuko-antony.workers.dev` | `https://ciszukoantony.pages.dev` | `https://ciszukoantony.vercel.app` | `https://ciszukoantony.netlify.app` |
| ciszubot | `https://bot.ciszu.com` | `https://bot.ciszu.run.place` | `https://ciszubot.ciszuko-antony.workers.dev` | `https://ciszubot.pages.dev` | `https://ciszubot.vercel.app` | `https://ciszubot.netlify.app` |
| muzicmania | `https://muzicmania.ciszu.com` | `https://muzicmania.ciszu.run.place` | `https://muzicmania.ciszuko-antony.workers.dev` | `https://muzicmania.pages.dev` | `https://muzicmania.vercel.app` | `https://muzicmania.netlify.app` |

Pool de fachadas (`services/supabase/migrations/20261218000006_site_route_facade_pool.sql`):

| Web | Fachada `run.place` | Fachada `work.gd` | Fachada `linkpc.net` |
|---|---|---|---|
| ciszunetwork | `https://www.ciszu.run.place` | `https://www.ciszu.work.gd` | `https://www.ciszu.linkpc.net` |
| ciszukoantony | `https://antony.ciszu.run.place` | `https://antony.ciszu.work.gd` | `https://antony.ciszu.linkpc.net` |
| ciszubot | `https://bot.ciszu.run.place` | `https://bot.ciszu.work.gd` | `https://bot.ciszu.linkpc.net` |
| muzicmania | `https://muzicmania.ciszu.run.place` | `https://muzicmania.ciszu.work.gd` | `https://muzicmania.ciszu.linkpc.net` |

Estado al 23 dic 2026 (multi-PaaS operativo en las 4 webs):

- `mode = dynamic`, prioridad `domain > facade > cf > vercel > netlify`; las 4 webs resuelven `facade` como proveedor activo.
- `domain` deshabilitado (pendiente de comprar `ciszu.com`; el sistema ya está listo para activarlo).
- `facade` **habilitado y sano** en las 4 webs; los 3 dominios están registrados en FreeDomain/DNSExit, el proyecto Pages `ciszu-facade` está desplegado y los **15/15 hostnames activos** (`www`, `network`, `antony`, `bot`, `muzicmania` × 3 dominios). El pool tiene 3/3 fachadas sanas por web; `route-check` elige la fachada de **mayor prioridad** (actualmente `*.ciszu.run.place`, prioridad 10, en las 4) y solo conmuta a `work.gd`/`linkpc.net` si la anterior se marca caída. La raíz (`@`) no admite CNAME en DNSExit: se configuró **URL Forwarding** en los 3 dominios y quedó verificado el 19 dic 2026 (`https://<dominio>` → 302 a `https://www.<dominio>` → host activo → 200). `network.<dominio>` es alias de Ciszunetwork que redirige al host canónico activo.
- `cf` **habilitado**; los 4 Workers están desplegados y sanos en `https://*.ciszuko-antony.workers.dev`: `ciszunetwork`, `ciszukoantony`, `ciszubot` y `muzicmania`. El frontend de MuzicMania se desplegó excluyendo `public/downloads/` (1,38 GB ignorados por Git; se sirven vía GitHub Releases/API de descargas).
- `pages` deshabilitado (proveedor directo Pages opcional; no confundir con el proyecto de fachada `ciszu-facade`).
- `vercel` habilitado pero `healthy = false` por el bloqueo 402 (`route-check` lo marca DOWN).
- `netlify` **habilitado en el catálogo pero deshabilitado y sin health check** (`enabled = false`, `healthy = null`), por debajo de Vercel; las URLs `https://<web>.netlify.app` son la semilla hasta crear/desplegar cada sitio. El seed de Netlify (`20261223000001_site_route_netlify_provider.sql`) solo añade la fila y la prioridad, sin tocar los sitios Netlify existentes de redirects de raíz.

> El seed no cambia nada en Vercel ni borra despliegues; solo configura el router lógico.
> `network.ciszu.com`, `www.ciszu.com` y los alias gratuitos `network.ciszu.run.place`, `network.ciszu.work.gd`, `network.ciszu.linkpc.net` son alias de `ciszu.com`/Ciszunetwork: el middleware y el Worker de fachada los reconocen (`ROUTING_HOST_ALIASES` en `packages/utils/src/siteRouting.ts` y `resolveSiteFromHost` en `projects/ciszu/facade/_worker.js`) y redirigen al host activo/canónico; se pueden configurar como custom domains del Worker + Redirect Rule al apex.

---

## 3. Base de datos

Migraciones:

- `services/supabase/migrations/20261218000005_site_routes.sql`.
- `services/supabase/migrations/20261218000006_site_route_facade_pool.sql`.
- `services/supabase/migrations/20261223000001_site_route_netlify_provider.sql` (añade `netlify` a los CHECK de `site_routes.mode` y `site_route_providers.provider`, inserta filas deshabilitadas y añade `netlify` al final de `priority`).

Tablas:

- `public.site_routes`: `website`, `mode`, `priority text[]`, `updated_by`, `updated_at`.
- `public.site_route_providers`: `website`, `provider`, `url`, `enabled`, `healthy`, `http_status`, `last_error`, `checked_at`, `updated_by`, `updated_at`.
- `public.site_route_facade_urls`: `website`, `url`, `label`, `priority`, `enabled`, `healthy`, `http_status`, `latency_ms`, `last_error`, `checked_at`, `updated_by`, `updated_at` (PK `website,url`).
- `public.site_route_history`: auditoría (`id`, `website`, `action`, `provider`, `actor`, `detail`, `created_at`).
- RLS: `site_routes`, `site_route_providers` y `site_route_facade_urls` son lectura pública (API/middleware/Worker de fachada); `site_route_history` solo `service_role`; escrituras solo `service_role` (CLI/devcon).

---

## 4. Runtime en las webs

- `packages/utils/src/siteRouting.ts`:
  - `fetchSiteRouting(site)` / `createRoutingLoader(site)` leen Supabase (rutas, proveedores y pool de fachadas) con cache de 60 s.
  - `resolveSiteRoute(config)` devuelve `activeProvider`, `activeUrl`, `source`, `reason`. Si el activo es `facade`, `activeUrl` es la mejor URL del pool (`pickBestFacadeUrl`: sanas, prioridad, latencia, URL). En modo manual, si el proveedor elegido está deshabilitado o `healthy = false`, cae a `dynamic`.
  - `getSiteRouteCandidates(config)` devuelve la cadena ordenada de candidatos sanos (activo primero, fachadas por prioridad, `cf` al final) para reintentos de red sin quedar atado a un host caído.
  - `routingRedirectTarget(config, host, pathname, search)` calcula redirección 308 si el host es de un proveedor o fachada conocido y no es el activo.
- Endpoint público en las 4 webs: `GET /api/site-routing` (cache `s-maxage=60, stale-while-revalidate=300`); incluye `facades` y `resolved`. Acepta `?site=<website>` para consultar la configuración pública de otro sitio desde cualquier web (usado por OAuth, telemetría, bot y launcher para resolver el host activo).
- Helpers de URL dinámica en `packages/utils/src/siteRouting.ts`: `isAllowedSiteOrigin`, `getAllowedSiteOrigins`, `getSiteAllowedOrigins`, `siteWorkerOrigin`, `resolveActiveSiteOriginServer`/`resolveActiveSiteUrl` (servidor, cache 60 s con fallback al Worker) y `resolveActiveSiteOrigin`/`oauthStartUrl` en `siteOriginClient.ts` (cliente, vía `/api/site-routing?site=`). Se usan en OAuth, WebAuthn, CSP, telemetría, emails de soporte, pagos y login.
- Middleware de las 4 webs: en páginas `GET/HEAD` (no `/api/*`), si el host actual es un proveedor conocido y no es el activo, redirige 308 a la URL activa. No afecta `/api/*` ni assets. Para probar un host no activo sin redirección se puede abrir cualquier ruta con `?__route_direct=1` (guarda cookie `site_routing_direct=1` durante 30 min); `?__route_direct=0` la borra. El header interno `x-ciszu-facade-proxy: 1` (enviado por el Worker de fachada) desactiva la redirección para evitar bucles.
- Worker de fachada (`projects/ciszu/facade/_worker.js`, Pages advanced mode): mapea los 3 dominios y subdominios (`antony`, `bot`, `muzicmania`) a cada web; si el proveedor activo no es `facade` redirige 308 a la URL activa; si es `facade` (o `?__route_direct=1`) hace reverse proxy a los backends no-fachada habilitados/sanos en orden de prioridad, con failover automático ante red/402/403/407/408/429/5xx y recarga forzada de la config (cache 60 s) si todos fallan. Envía `x-ciszu-facade-proxy: 1`. **Optimización (19 dic):** el deploy ensambla también los assets estáticos comunes de las 4 webs (6.156 archivos, 39,82 MiB; build final `cff99803ad97544f`) con `_routes.json`/`_headers` para que Pages los sirva directo sin invocar Functions; `_worker.js` añade guardia temprana de scanners/bots y Cache API para config de routing (60 s) y HTML público (GET sin query/API/RSC; tope 300 s; clave con `FACADE_BUILD` inyectado en cada deploy). `deploy-facade.mjs` + `.github/workflows/deploy-cloudflare-facade.yml` construyen las 4 webs **una sola vez** y despliegan los 4 Workers y la fachada desde los mismos artefactos (unificado el 27 dic 2026 para evitar chunks 404 por renombrado no determinista de Vite); no desplegar `projects/ciszu/facade/` en crudo porque borraría los assets espejados. La URL del proyecto `ciszu-facade.pages.dev` (y sus previews) se resuelve como `ciszunetwork` y redirige al host activo en lugar de devolver «host no configurado».
- `packages/ui/src/routing/SiteRouting.tsx`: hook `useSiteRouting()` para construir enlaces con la URL activa (`href(path)`), cache 60 s en cliente.
- **Clientes dinámicos (19 dic)**:
  - **CiszuBot Discord**: `src/services/siteLinks.ts` consulta `/api/site-routing?site=<web>` en los Workers (bootstrap, cache 60 s + TTL 20 s por comando), respeta modo/enabled/healthy y construye las URLs de los comandos (`links`, `web`, `webpages`, `platforms`, `drops`, `testsignal`, `telemetria`, `giveaways`, embeds/botones) en tiempo de ejecución. El dist empaquetado para Bot-Hosting debe reconstruirse tras cambios (`pnpm --filter ciszubot build` + bundle standalone).
  - **Launcher MuzicMania**: `src-tauri/src/site_route.rs` resuelve `muzicmania` y las 4 webs (cache 60 s, candidatos con reintento en `curl_json_site`/`post_json_site`), `policy.rs` lee el manifiesto firmado desde el activo + fallbacks, y `splash/launcher.js`, `local.js`, `telemetry-client.js` actualizan `API_BASE`/enlaces desde el comando Tauri `launcher_site_routes` cada 60 s y al enfocar. Los enlaces `data-url`/externos se reescriben al host activo; el CSP acepta Workers, fachadas, Vercel y dominio propio.
  - **Devcon**: `Get-ActiveSiteHref` usa `node scripts/site-control.js resolve-url <web> [--path=...]` (Supabase, fallback Worker) para los anuncios y ya no cae a `ciszu*.vercel.app`.
  - **Consolas**: `staffcon`/`customerscon` mantienen operación local + Supabase; el parseo de flags de `site-control.js` acepta comandos con flags sin website y `route-check --history=false` evita inflar `site_route_history` en el cron.
- **Ajustes Cloudflare (19 dic)**: los 4 `vite.config.ts` fuerzan en `command === 'build'` `NEXT_PUBLIC_CDN_URL` al CDN Supabase canónico y `NEXT_PUBLIC_SITE_URL` productivo si el valor de `.env.local` es local o `*.vercel.app` (el `.env.local` de desarrollo usa `localhost:8788`/`localhost:3002`/`.vercel.app` y rompía imágenes y redirecciones en Workers); `@ciszunetwork/cdn` además ignora en producción cualquier CDN local y cae al canónico (`assetUrl`, `resolveIcon`, `AssetResolver`, `CDN_CONFIG`). `<SpeedInsights />` retirado de las 4 webs (404 de `/_vercel/speed-insights`); BotID solo se aplica en Vercel (`process.env.VERCEL === '1'` para `withBotId`, `NEXT_PUBLIC_VERCEL_ENV` para `initBotId`, helper server `isBotRequest()` que devuelve `false` fuera de Vercel) porque `checkBotId()` lanzaba 500 en Workers/Pages en `/api/staff/elevate`, `/api/moderation/action`, `/api/dashboard/*` y login del launcher.

---

## 5. Devcon y CLI

### Devcon

Nuevas entradas:

- Menú principal: **ROUTING / PAAS (URLs y proveedores)**.
- Control de sitios: **ROUTING / PAAS (URLs y proveedores)**.

Acciones:

| Acción | Permiso |
|---|---|
| Resumen de routing | Cualquiera con acceso a devcon |
| Listar URLs y proveedores | Cualquiera |
| Comprobar disponibilidad (health check) | Cualquiera (registra actor) |
| Historial | Cualquiera |
| Cambiar modo | **Owner (nivel 0 / CEO) + contraseña devcon** |
| Cambiar prioridad | **Owner + contraseña** |
| Activar/desactivar proveedor | **Owner + contraseña** |
| Activar/desactivar URL de fachada FreeDomain (pool) | **Owner + contraseña** |
| Cambiar URL de proveedor | **Owner + contraseña** |

### CLI equivalente

```bash
node scripts/site-control.js route-providers
node scripts/site-control.js route-status
node scripts/site-control.js route-status ciszunetwork
node scripts/site-control.js route-list [website]
node scripts/site-control.js route-facades [website] [--json=true]
node scripts/site-control.js route-check [website] [--all=true] [--history=false]
node scripts/site-control.js route-history [website]
node scripts/site-control.js resolve-url <website> [--path=/ruta]   # URL activa (lo usa devcon)
node scripts/site-control.js route-status [website]                 # también route-summary/route-list

# Mutaciones (solo owner; actor = ID de staff owner, ej. CZ-001)
node scripts/site-control.js route-mode ciszunetwork --mode=dynamic --actor=CZ-001
node scripts/site-control.js route-priority ciszunetwork --priority=domain,facade,cf,vercel,netlify --actor=CZ-001
node scripts/site-control.js route-provider ciszunetwork --provider=cf --enabled=true --actor=CZ-001
node scripts/site-control.js route-url ciszunetwork --provider=domain --url=https://ciszu.com --actor=CZ-001
node scripts/site-control.js route-facade ciszunetwork --url=https://ciszu.run.place --enabled=true --actor=CZ-001
node scripts/site-control.js route-facade ciszunetwork --url=https://ciszu.work.gd --enabled=false --actor=CZ-001
```

Notas:

- `route-mode` manual a un proveedor exige que esté habilitado; si se deshabilita el proveedor activo en modo manual, el modo vuelve automáticamente a `dynamic`. Si el proveedor manual se marca `healthy = false` en `route-check`, el resolver lo ignora y cae a `dynamic` automáticamente.
- `route-check` hace `HEAD` (y `GET` si 405/501) con timeout de 8 s, considera sano HTTP 200-399 y guarda `healthy`, `http_status`, `last_error`, `checked_at` y `latency_ms`. Prueba los proveedores y las URLs del pool de fachada; deriva el estado del proveedor lógico `facade` (sano si alguna URL enabled está sana) y registra `check_facade` en el historial (salvo `--history=false`).
- `route-check` en GitHub Actions (`route-health-watch.yml` → `.github/scripts/route-health-watch.js`) corre cada 10 min con `--history=false --actor=system` usando el secret `SUPABASE_ACCESS_TOKEN`; así el failover Vercel 402 -> `cf`/fachada es automático sin perder historial útil.
- Al habilitar `facade` se exige al menos una URL de fachada habilitada; si se deshabilita la última con modo manual `facade`, el modo vuelve a `dynamic`.
- Los cambios aplican en ≤60 s por la cache del middleware/API.
- `route-check` sin `--all=true` prueba solo proveedores/URLs habilitados.

---

## 6. Pasos manuales recomendados

### 6.1 Instalación en Cloudflare Dashboard (hacer una vez)

Estado actual (19 dic 2026): cuenta `Ciszuko Antony` (plan Free), Workers subdomain `ciszuko-antony`; **token `CLOUDFLARE_API_TOKEN` guardado en el vault local cifrado y en GitHub Secrets** (no se muestra); proyecto Pages `ciszu-facade` desplegado con 15/15 custom domains activos; **los 4 Workers desplegados y sanos**: `ciszunetwork`, `ciszukoantony`, `ciszubot` y `muzicmania` en `https://<web>.ciszuko-antony.workers.dev`. No hay zonas propias en Cloudflare: los dominios gratis van por **Pages custom domains + CNAME** (§6.3), no por zonas delegadas (Cloudflare rechaza `*.run.place`/`*.work.gd`/`*.linkpc.net` como zonas propias en Free con error 1116).

> El token se guardó en `services/supabase/.env` + `.env.age` (`vault.ps1 crypt`/`verify`) y en el secret de GitHub. Para rotarlo o crear otro, seguir los pasos siguientes; nunca commitear ni pegar el valor en el chat.

1. **Crear/rotar API token de despliegue** en el dashboard: avatar → **My Profile → API Tokens → Create Token → Create Custom Token**.
   - Nombre: `ciszu-workers-deploy`.
   - Permisos recomendados:
     - Account → Workers Scripts → **Edit**
     - Account → Account Settings → **Read**
     - Account → Cloudflare Pages → **Edit** (solo si se van a probar Pages)
     - Zone → Zone → **Read**
     - Zone → Workers Routes → **Edit**
     - Zone → DNS → **Edit** (para dominios personalizados/registros; opcional si todo se hace desde la UI)
   - Account Resources: Include → `Ciszuko Antony`.
   - Zone Resources: Include → All zones from an account → `Ciszuko Antony` (o las zonas concretas cuando existan).
   - TTL: sin expiración.
   - Al crearlo, copiarlo **una sola vez** a Bitwarden y al vault local (o a `SECRET_TEMP.env` para que el agente lo migre con `vault.ps1 crypt`); nunca al repo ni al chat.
   - Cloudflare **no vuelve a mostrar el valor** de un token ya creado: el dashboard solo enseña nombre, permisos y fechas. Para reutilizar un token existente hay que tener su valor guardado en el vault; si se editan sus permisos en el dashboard, el valor del token no cambia. Los tokens listados en **My Profile → API Tokens** son del usuario (no aparecen en `accounts_tokens_list` del MCP); para desplegar necesitan **Account → Workers Scripts → Edit**.
   - Si se intenta reutilizar el token antiguo de la cuenta (`ciszuai-token`, creado el 29 jul 2026): tiene Workers Scripts/Pages/Routes Write y Account Settings Read, suficiente para desplegar el Worker, pero **no** incluye Zone Read/DNS Edit para gestionar zonas/dominios; su valor solo está disponible si se guardó en Bitwarden.
2. **Cargar el token en GitHub Secrets** (sin imprimirlo):
   ```bash
   gh secret set CLOUDFLARE_API_TOKEN
   ```
   Pegar el token cuando lo pida. Verificar que exista con `gh secret list` (debe aparecer `CLOUDFLARE_API_TOKEN`).
3. **Habilitar el despliegue del piloto** (`CLOUDFLARE_DEPLOY_ENABLED=true`; ya configurado) y ejecutarlo manualmente si hace falta:
   ```bash
   gh variable set CLOUDFLARE_DEPLOY_ENABLED --body true
   gh workflow run "Deploy Cloudflare Ciszuko Antony Website"
   ```
   No hace falta conectar el repo en **Workers Builds** ni instalar la GitHub App de Cloudflare: el despliegue lo hace GitHub Actions con `CLOUDFLARE_API_TOKEN`. El script local/CI usa `cf deploy --prebuilt --secrets-file .env.cloudflare-secrets`; el helper `.github/scripts/with-cloudflare-env.mjs` escribe `.env.production.local` (build) y `.env.cloudflare-secrets` filtrado solo a los `bindings.secret()` de `cloudflare.config.ts` (sin subir al Worker variables ajenas). Los secretos `CLOUDFLARE_ENV_CISZUNETWORK`, `CLOUDFLARE_ENV_CISZUKOANTONY`, `CLOUDFLARE_ENV_CISZUBOT` y `CLOUDFLARE_ENV_MUZICMANIA` contienen el JSON con valores reales (no el envelope cifrado de la API de Vercel). Las variables de gate `CLOUDFLARE_DEPLOY_CISZUNETWORK`, `CLOUDFLARE_DEPLOY_CISZUBOT` y `CLOUDFLARE_DEPLOY_MUZICMANIA` están en `true`, por lo que los 4 workflows de deploy se ejecutan en `main` (el de Antony usa solo `CLOUDFLARE_DEPLOY_ENABLED`).
4. **Verificar el despliegue**: abrir `https://ciszukoantony.ciszuko-antony.workers.dev`, luego ejecutar:
   ```bash
   node scripts/site-control.js route-check ciszukoantony
   ```
   Debe quedar `cf` en `OK` y el routing `dynamic` lo elegirá mientras `domain`/`facade` sigan deshabilitados.
5. **Subdominio de Workers**: ya existe `ciszuko-antony`; no hay que crearlo. Si se creara una cuenta nueva, se define en **Workers & Pages** al activar el primer Worker (elegir el mismo nombre para conservar las URLs semilla).
6. **Turnstile**: en **Dashboard → Turnstile → widget** usado por `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, agregar en **Settings → Hostnames** los hosts nuevos (`ciszukoantony.ciszuko-antony.workers.dev` y los demás `*.workers.dev` que se prueben; luego `ciszu.com`, subdominios y `ciszu.run.place`). Sin ese alta el widget puede rechazar los hosts nuevos.
7. **Dominio y fachada**: continuar con §6.2 (`ciszu.com`) y §6.3 (FreeDomain). Turnstile/reCAPTCHA, OAuth, Supabase y CORS se actualizan en §6.5.

### 6.2 Dominio propio `ciszu.com`

1. Comprar `ciszu.com` en **Cloudflare Registrar** (precio at-cost; $11.17/año al 18 dic 2026; requiere método de pago). La zona se crea en la misma cuenta.
2. Verificar que la zona esté **Active** y con SSL/TLS en **Full (strict)** (Cloudflare aplica el certificado del Worker/custom domain).
3. En cada Worker, al desplegarlo, agregar **Custom Domain**:
   - `ciszunetwork` → `ciszu.com` (+ `network.ciszu.com` y `www.ciszu.com` como alias/Redirect Rule al apex; `network.ciszu.com` es "lo mismo que ciszu.com").
   - `ciszukoantony` → `antony.ciszu.com`.
   - `ciszubot` → `bot.ciszu.com`.
   - `muzicmania` → `muzicmania.ciszu.com`.
4. Probar con `curl -I https://ciszu.com` y rutas principales.
5. Configurar en el routing:
   ```bash
   node scripts/site-control.js route-url ciszunetwork --provider=domain --url=https://ciszu.com --actor=CZ-001
   node scripts/site-control.js route-provider ciszunetwork --provider=domain --enabled=true --actor=CZ-001
   # repetir route-url/route-provider para las otras 3 webs
   node scripts/site-control.js route-mode ciszunetwork --mode=domain --actor=CZ-001   # prueba manual
   node scripts/site-control.js route-check ciszunetwork
   node scripts/site-control.js route-mode ciszunetwork --mode=dynamic --actor=CZ-001 # luego dynamic
   ```
6. Actualizar `NEXT_PUBLIC_SITE_URL`/URLs públicas en el build de Cloudflare a los nuevos subdominios de `ciszu.com`; pre-registrar `ciszu.com` y sus subdominios en Supabase Auth/OAuth/Turnstile/reCAPTCHA antes de activar pagos/passkeys.

### 6.3 Fachada gratuita: FreeDomain.one / DNSExit (Pages + CNAME + pool subdinámico)

**Estado (18 dic 2026):** dominios registrados y activos en FreeDomain.one/DNSExit:

- `ciszu.run.place` — fachada principal (coincide con las URLs seed de `facade`).
- `ciszu.work.gd` y `ciszu.linkpc.net` — fachadas alternativas / respaldo.

Los tres usan DNS estático (nameservers `ns10.dnsexit.com` … `ns13.dnsexit.com`), registro/expiración de dominio `2026-12-18` → `2027-12-18` y **renovación manual mensual obligatoria** (ver recordatorio ntfy más abajo). Certificados Let's Encrypt iniciales: `2026-12-18` → `2027-03-18` (apex + `www`), archivados fuera de Git en `archives/SSL/` (ver `archives/SSL/README.md`).

**Por qué Pages y no zona Cloudflare:** Cloudflare rechaza agregar `ciszu.run.place`, `ciszu.work.gd` o `ciszu.linkpc.net` como zonas propias en plan Free (error 1116: son subdominios de dominios de terceros; `subdomain setup` es solo Enterprise). Cloudflare **Pages** sí permite dominios personalizados externos por CNAME para subdominios: el proyecto `ciszu-facade` (`https://ciszu-facade.pages.dev`) recibe los 15 hostnames y su `_worker.js` (§4) resuelve contra Supabase. Los CNAME se crean en DNSExit apuntando a `ciszu-facade.pages.dev`; mantienen los nameservers `ns*.dnsexit.com`.

**CNAME en DNSExit (ya configurados):** los subdominios admiten CNAME. En el panel de DNS de cada dominio (`https://dnsexit.com/Direct.sv?cmd=dnsSwitch`) quedaron apuntando a `ciszu-facade.pages.dev` (Host → Target; el panel añade el dominio automáticamente):

| Dominio | Hosts CNAME → `ciszu-facade.pages.dev` |
|---|---|
| `ciszu.run.place` | `www`, `network`, `antony`, `bot`, `muzicmania` |
| `ciszu.work.gd` | `www`, `network`, `antony`, `bot`, `muzicmania` |
| `ciszu.linkpc.net` | `www`, `network`, `antony`, `bot`, `muzicmania` |

- La raíz (`ciszu.run.place`, `ciszu.work.gd`, `ciszu.linkpc.net`) **no puede ser CNAME** en DNSExit (restricción estándar del apex). Las tres usan **redirect.pizza Free** con registro A `89.106.200.1`, TLS y 301 path/query a `www.*`; verificado 25 dic 2026 y sin URL Forwarding de DNSExit.
- **Redirección gratuita de raíces (activa y verificada, 25 dic 2026):**
  las tres raíces redirigen con **301 + path/query forwarding** a su `www.*`:
  - `ciszu.run.place`, `ciszu.work.gd` y `ciszu.linkpc.net` → **redirect.pizza Free**
    (apex A `89.106.200.1`, AAAA opcional `2a12:5240::1`, TLS Let's Encrypt y 301 con
    path/query; **3/5 hostnames** usados). El sitio Netlify `ciszu-roots-runplace`
    queda como respaldo (Netlify rechazó `work.gd`/`linkpc.net`).
  - Verificado con `dig` + `curl`: `https://<raíz>/<path>?<query>` → 301 a
    `https://www.<dominio>/<path>?<query>` (incluido `ciszu.run.place`); `www.ciszu.work.gd` y
    `www.ciszu.linkpc.net` → 308 a `https://www.ciszu.run.place/<path>?<query>`;
    `https://www.ciszu.run.place/` responde 200. En DNSExit quedan los CNAME de
    subdominios a `ciszu-facade.pages.dev`, los A de las raíces de la tabla y
    sin URL Forwarding (el trial vence el 2026-12-26 y ya no se usa).
  - Archivos fuente de los redirects y README operativo en
    `projects/ciszu/facade/root-redirects/`. Credenciales Netlify/redirect.pizza
    solo en el vault cifrado.
- Los 15 hostnames (`www`, `network`, `antony`, `bot`, `muzicmania` × 3 dominios) están **activos** (`active`) en el proyecto Pages `ciszu-facade` (verificado 18 dic 2026).

1. Verificar en Cloudflare Pages → `ciszu-facade` → **Custom domains** que los 15 estén `active` (ya verificado: 15/15).
2. Probar `https://ciszu.run.place`, `https://ciszu.work.gd`, `https://ciszu.linkpc.net` (raíces 301 con path/query a `www.*` vía redirect.pizza en las tres; `www` responde 308 al host activo `https://www.ciszu.run.place/`; verificado 25 dic 2026).
3. Ejecutar health check del pool y habilitar `facade` con owner cuando las 3 URLs estén sanas:
   ```bash
   node scripts/site-control.js route-check ciszukoantony
   node scripts/site-control.js route-provider ciszukoantony --provider=facade --enabled=true --actor=CZ-001
   # repetir route-check/route-provider para las demás webs cuando tengan Worker backend sano
   ```
   `dynamic` elegirá la fachada habilitada de mayor prioridad (sana) y el Worker de fachada hará proxy a los backends sanos (`cf` mientras Vercel siga en 402) con failover automático.
4. Para pausar una fachada del pool (por ejemplo si un dominio falla o no se renueva) sin tocar las demás:
   ```bash
   node scripts/site-control.js route-facade ciszunetwork --url=https://ciszu.work.gd --enabled=false --actor=CZ-001
   ```
   También disponible en devcon → **ROUTING / PAAS** → **Activar/desactivar URL de fachada FreeDomain [owner]**.
5. **Renovación mensual FreeDomain:** los dominios gratuitos deben renovarse cada mes desde `https://freedomain.one/users/login/` o `https://dnsexit.com/Direct.sv?cmd=renew`. El workflow `.github/workflows/freedomain-renewal-reminder.yml` envía push ntfy los días 1 y 15 a las 12:00 UTC (~08:00 VE) con recordatorio de los 3 dominios (mismo canal que `bot-renewal-reminder.yml`). Si se pierde un dominio, retirar su URL del pool con `route-facade --enabled=false` y actualizar la documentación.
6. El dominio propio `ciszu.com` (cuando se compre) seguirá usando zona Cloudflare propia y `domain` en la prioridad; no interfiere con la fachada Pages.

### 6.4 Probar `workers.dev` y `pages`

- `cf` ya está habilitado en el seed y los 4 Workers están desplegados y sanos (`route-check` en OK). Tras desplegar la fachada y habilitar `facade`, `dynamic` elige la fachada sana de mayor prioridad (actualmente `*.ciszu.run.place`):
  ```bash
  node scripts/site-control.js route-check
  node scripts/site-control.js route-status
  ```
- Si más adelante quieres probar `pages`, crear el proyecto Pages con nombre `ciszunetwork`, `ciszukoantony`, `ciszubot`, `muzicmania` (URLs `*.pages.dev`), habilitar/actualizar `pages` con owner y añadirlo a la prioridad:
  ```bash
  node scripts/site-control.js route-url ciszunetwork --provider=pages --url=https://ciszunetwork.pages.dev --actor=CZ-001
  node scripts/site-control.js route-provider ciszunetwork --provider=pages --enabled=true --actor=CZ-001
  node scripts/site-control.js route-priority ciszunetwork --priority=domain,facade,cf,pages,vercel,netlify --actor=CZ-001
  ```
- Para deshabilitar un proveedor (por ejemplo Vercel mientras siga bloqueado):
  ```bash
  node scripts/site-control.js route-provider ciszunetwork --provider=vercel --enabled=false --actor=CZ-001
  ```
  `dynamic` lo ignora aunque esté en la prioridad.

### 6.5 Configuraciones que no se resuelven solo con `site_routes`

El routing maneja el host activo y las redirecciones de páginas, pero al cambiar de hostname hay que pre-configurar/actualizar una vez:

- **Cookies/sesión:** cookies host-only se pierden si cambia el host; con dominio propio o fachada estable se mantienen.
- **Supabase Auth:** Site URL y Redirect URLs allowlist → añadir `ciszu.com`/subdominios y `ciszu.run.place`/subdominios (incluidos `www`, `network` y los 3 dominios gratis si se usan todos). **Actualizado 18 dic 2026** vía Management API: `site_url=https://www.ciszu.run.place` y 43 patrones en `uri_allow_list` (conservando los de Vercel y localhost).
- **Google/GitHub OAuth:** el callback quedó fijado al Worker de Ciszunetwork (`https://ciszunetwork.ciszuko-antony.workers.dev/api/auth/oauth/google|github/callback`) y el inicio resuelve el host activo de Ciszunetwork; el `state` acepta todos los orígenes conocidos. Google ya tiene el callback del Worker (URI 24); el callback de GitHub OAuth App se actualiza manualmente en `https://github.com/settings/developers` (la API de GitHub no permite editar OAuth Apps).
- **WebAuthn/passkeys:** el origen y RP ID se calculan por petición desde `Origin`/`x-forwarded-host`/`Host` validados contra los orígenes conocidos del ecosistema (`WEBAUTHN_ORIGIN`/`WEBAUTHN_RP_ID` quedan solo como fallback). Las passkeys funcionan así en `*.workers.dev`, fachadas y dominio propio; una passkey registrada en un host pertenece a su RP ID (no se comparte entre hosts distintos).
- **Turnstile y reCAPTCHA:** Turnstile tiene un widget por web (límite de 10 hostnames) con sus hosts `*.workers.dev`, `www`/`network`/subdominios de los 3 dominios gratis, Vercel y el futuro dominio propio; los pares por web están en el vault (`TURNSTILE_SITE_KEY_<WEB>`/`TURNSTILE_SECRET_KEY_<WEB>`) y en los envs de Cloudflare. **reCAPTCHA Enterprise** (claves de los proyectos GCP `ciszunetwork`, `ciszubot`, `ciszukoantony`, `muzicmania-1779157973357`) se actualizó vía API de GCP el 18 dic 2026: `allowedDomains` incluye workers.dev, los 3 dominios gratis/subdominios, Vercel y `ciszu.com`/subdominios para todas las claves (Enterprise + v2 + v3) de `ciszunetwork`, `ciszubot` y `muzicmania`; además cada web tiene `RECAPTCHA_ALLOWED_HOSTNAMES` con todos sus hosts. Pendiente: las claves clásicas v2/v3 de `ciszukoantony` (`6LchEbAt...`, `6LcLErAt...`) no aparecen en el proyecto GCP accesible; deben actualizarse en `https://www.google.com/recaptcha/admin` (o migrar ese formulario a la clave Enterprise `6LcegNot...`, ya actualizada).
- **NOTA de hosts para `authSession` y verify-recaptcha:** `allowedHostnamesFromSiteUrl` lee `RECAPTCHA_ALLOWED_HOSTNAMES` (coma-separado); sin el host del navegador el backend responde `bad-hostname` aunque Google valide el token.
- **CSP/CORS:** `packages/utils/src/csp.ts` incluye todos los orígenes https de Ciszunetwork (`getSiteAllowedOrigins('ciszunetwork')`: Worker, fachadas, Vercel y `ciszu.com`) en `connect-src` para la API central de ADS; el CORS de telemetría valida contra `isAllowedSiteOrigin` + orígenes Tauri.
- **Build-time `NEXT_PUBLIC_*`:** se inlinean en build; poner la URL canónica en los envs de Cloudflare/Vercel y rebuild al cambiarla.
- **Webhooks de pago (NOWPayments IPN):** los checkouts/facturas resuelven en producción el origen activo (`resolveActiveSiteOriginServer`) para `successUrl`, `cancelUrl` y `ipnCallbackUrl`; no cambiar mientras haya pagos pendientes.
- **BotID/Vercel Speed Insights:** `<SpeedInsights />` retirado de las 4 webs (en Cloudflare daba 404 en `/_vercel/speed-insights/script.js`). BotID se aplica solo cuando `process.env.VERCEL === '1'`/`NEXT_PUBLIC_VERCEL_ENV` (Vercel); en Cloudflare no se inyectan los rewrites a `api.vercel.com` ni `initBotId`, y el helper `isBotRequest()` evita el 500 de `checkBotId()` fuera de Vercel (el rate limit/sesión/step-up siguen protegiendo).
- **Build Cloudflare:** los 4 `vite.config.ts` fuerzan en `command === 'build'` `NEXT_PUBLIC_CDN_URL=https://obwzzmbvkrcscqwptlqo.supabase.co/storage/v1/object/public/ciszu-cdn` y `NEXT_PUBLIC_SITE_URL` productivo si el valor es local o `*.vercel.app`; `@ciszunetwork/cdn` ignora además en producción cualquier CDN local y usa el canónico. Verificado tras rebuild (19 dic): 0 URLs `localhost:8788` en HTML/RSC/JS de las 4 webs (solo queda el literal de orígenes dev en el módulo CSP) e incluye `NEXT_PUBLIC_GITHUB_OAUTH_ENABLED=true`.
- **Enlaces hardcodeados heredados:** migrados en código a Workers/fachadas y resolución dinámica; los textos legales/documentación pueden conservar referencias históricas a `vercel.app`. `releases-manifest.json` de MuzicMania regenerado y firmado con URLs nuevas. Los docs/READMEs usan el inventario de rutas actualizado.

### 6.6 URL pública canónica, cambio de backend y futuros PaaS (19 dic 2026)

- **URL recomendada para presentar en cualquier sitio** (textos, anuncios, redes, imagen corporativa, dashboard de top.gg, soporte, etc.): el host canónico de la **fachada** de cada web, nunca el Worker directo (`*.workers.dev`), Vercel (`*.vercel.app`) ni `*.pages.dev`:
  - `https://www.ciszu.run.place` (CiszuNetwork; `https://ciszu.run.place` redirige 302 a `www`)
  - `https://antony.ciszu.run.place` (CiszukoAntony)
  - `https://bot.ciszu.run.place` (CiszuBot)
  - `https://muzicmania.ciszu.run.place` (MuzicMania)
  - Para assets/imágenes usar las URLs directas del CDN Supabase canónico (`ciszu-cdn`), no el host de la web.
- **Por qué la fachada es estable:** el host público no cambia cuando cambia el backend. La fachada hace reverse proxy a los proveedores no-fachada habilitados y sanos en orden de `priority`; los clientes (bot, launcher, devcon, OAuth, pagos) resuelven el host activo desde `/api/site-routing`. Si el backend migra entre Cloudflare Workers, Vercel, Netlify, Pages o dominio propio, los enlaces publicados en la fachada siguen siendo los mismos.
- **Operación para no perder `*.run.place`:**
  - Mantener `mode = dynamic` (recomendado) o `facade`. Con `dynamic` y la fachada habilitada/sana, `activeUrl` es la fachada y el backend se elige por la cadena `domain > cf > vercel > netlify` (con `pages` opcional; los deshabilitados o `healthy=false` se omiten).
  - **Automático (límite de CF):** la fachada hace failover inmediato por petición ante `402/403/407/408/429/5xx` de red o backend (incluye cuota diaria/límite de Workers); además `route-health-watch` corre cada 10 min y marca `cf` como `healthy=false` si responde fuera de 200–399. Al quedar `cf` fuera, la fachada usa el siguiente proveedor sano (Vercel cuando esté desbloqueado y `healthy=true`). El HTML público de la fachada puede estar cacheado hasta 300 s.
  - **Manual desde devcon:** en `ROUTING / PAAS` → **Activar / desactivar proveedor** → web → `cf` → **Deshabilitar** para pasar el backend a Vercel manteniendo la fachada activa (Vercel debe estar `enabled=true` y `healthy=true`; tras desbloquear Vercel, ejecutar **Comprobar disponibilidad** o esperar el health check). Para volver a CF, habilitar `cf` y comprobar salud.
  - **No usar `mode = vercel` manual si se quiere conservar `run.place`:** ese modo convierte a Vercel en proveedor activo (`activeUrl = https://<web>.vercel.app`) y la fachada responde 308 hacia Vercel; es solo para mover el tráfico directo a Vercel a propósito. `mode = facade` manual también mantiene la URL de fachada.
- **PaaS registrados y futuros (Netlify, Railway, Render, etc.):** **Netlify ya está registrado** como proveedor `netlify` por debajo de Vercel (URLs semilla `https://<web>.netlify.app`, deshabilitado hasta crear/desplegar cada sitio) en `ROUTING_PROVIDERS` (`packages/utils/src/siteRouting.ts`), `PROVIDERS` (`projects/ciszu/facade/_worker.js`), `ROUTE_PROVIDERS` (`scripts/site-control.js`), CHECK de `site_routes.mode`/`site_route_providers.provider` (migración `20261223000001`) y filas/prioridad en Supabase. Para otros PaaS futuros, el proxy de la fachada puede reenviar a cualquier backend HTTPS, pero deben añadirse a esas mismas listas y a la DB; la URL pública sigue siendo `*.run.place` y no hay que cambiar enlaces publicados. Antes de habilitar `netlify` hay que desplegar las 4 webs en Netlify con los nombres `<web>.netlify.app`, comprobar `route-check` y mantenerlo por debajo de Vercel (requisito actual).
- **Cuidado al reactivar Vercel (redirect legacy vs backend):** el proveedor `vercel` apunta hoy a `https://<web>.vercel.app`. Si ese mismo host se configura como redirect-only hacia `*.run.place`, la fachada **no** puede usarlo como backend (recibiría un 308 hacia sí misma → bucle). Al desbloquear Vercel hay que separar el host legacy de redirect (`<web>.vercel.app`) del host backend (otro alias/dominio Vercel o URL de deployment configurada en `site_route_providers.vercel.url`), o hacer que la app Vercel detecte `x-ciszu-facade-proxy: 1` y sirva la app en lugar de redirigir. Verificar con `route-check` y una petición de prueba; no dejar ambos usos en el mismo hostname.
- **Subdominio de un solo nivel (ej. `ciszubot.run.place`):** no está configurado hoy; requiere registrar un dominio/etiqueta nueva (la cuenta FreeDomain actual ya tiene 3/3 dominios gratis; `ciszubot.run.place` está disponible pero ocuparía un cupo o requiere plan pago), añadir el custom domain a Pages (ojo: el apex de DNSExit no admite CNAME; suele requerir URL Forwarding a `www`), mapear el host en `resolveSiteFromHost`, añadirlo a las allowlists de `siteRouting`/OAuth/CORS/Turnstile/reCAPTCHA/Supabase y al pool de fachadas. Detalle de la investigación en `DOMAINS_SYSTEM.md` §1.2.

---

## 7. Seguridad y auditoría

- Las mutaciones de routing requieren actor con cargo de nivel 0 (CEO) en `archives/staff/data/staff.json`; devcon además pide la contraseña `DEVCON_PASSWORD`.
- Se registra cada acción en `site_route_history` con actor, provider y detalle JSON (incluye comprobaciones del pool de fachadas con latencia).
- La API pública `/api/site-routing` es de solo lectura; no expone historial.
- El header `x-ciszu-facade-proxy: 1` solo evita redirecciones de routing en el backend cuando lo envía el Worker de fachada; no otorga acceso a rutas ni datos (la web es pública). El bypass de pruebas `?__route_direct=1`/cookie `site_routing_direct` dura 30 min y ya existía para diagnóstico.

---

## 8. Relacionados

- `HOSTING_ROADMAP_PLAN.md` — plan de hosting, simulación y FreeDomain/DNS.
- `VERCEL_USAGE_PLAN.md` — incidente de fair use y alternativas.
- `DOMAINS_SYSTEM.md` — dominios gratis, renovación mensual y SSL.
- `NTFY_SYSTEM.md` — recordatorios push (incluye renovación FreeDomain).
- `DEV_CONSOLE_SYSTEM.md` — consola devcon.
- `GLOBAL_SYSTEM.md`, `STATUS_SYSTEM.md`, `PROJECTS_SYSTEM.md`.
- `projects/ciszu/facade/README.md` — Worker Pages de fachada y despliegue.

---

_Última revisión: 23 dic 2026 (v1.9.2)._ Cuatro Workers desplegados y sanos; `facade` habilitado y activo en las 4 webs (15/15 custom domains activos, pool 3/3 sano, activo estable `*.ciszu.run.place` por prioridad); failover de fachada e infraestructura verificados; `netlify` registrado como PaaS por debajo de Vercel (`domain > facade > cf > vercel > netlify`, deshabilitado hasta desplegar `*.netlify.app`; migración `20261223000001_site_route_netlify_provider.sql` aplicada). Raíces FreeDomain verificadas (25 dic): `ciszu.run.place`, `ciszu.work.gd` y `ciszu.linkpc.net` en redirect.pizza Free con A `89.106.200.1` + TLS + 301 path/query (3/5 hostnames; Netlify `ciszu-roots-runplace` como respaldo); `www.*` → 308 canónico `https://www.ciszu.run.place/` (200); sin URL Forwarding de DNSExit. Pendiente: token API de Sentry (Bitwarden bloqueado).
