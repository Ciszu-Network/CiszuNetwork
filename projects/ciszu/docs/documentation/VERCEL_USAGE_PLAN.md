# VERCEL_USAGE_PLAN — Límites, pausa y prevención de consumo

**Versión:** 1.4
**Actualización:** 2027-01-02
**Identificador:** VERCEL_USAGE_PLAN
**Definición:** diagnóstico y plan operativo para la pausa por fair use de Vercel, causas del consumo, recuperación y reglas para no volver a exceder los límites del plan Hobby.

> **Estado actual (23 dic 2026):** Vercel pasa a **respaldo pausado** (`VERCEL_PAUSED=true`); el hosting primario es **Cloudflare Workers + `vinext`** (piloto CiszukoAntony activo), con fachada gratuita **FreeDomain.one/DNSExit sobre Cloudflare Pages (`ciszu-facade`)** y routing `domain > facade > cf > vercel > netlify` en `SITE_ROUTING_SYSTEM.md`. **Netlify queda registrado como PaaS por debajo de Vercel** (deshabilitado hasta desplegar los sitios `*.netlify.app`). Se conservan `vercel.json` y workflows para un posible retorno manual.

---

## 1. Estado actual

El equipo `Ciszu Network` quedó pausado por Vercel:

- Motivo principal: **Fluid Active CPU**.
- Consumo: **6h 45m / 4h** en los últimos 30 días.
- ISR Writes: **270K / 200K**.
- Build Time: **102h / 100h**.
- Pausa: desde el **7 de noviembre de 2026**.
- Fin estimado: **7 de diciembre de 2026**.
- Las cuatro webs responden **HTTP 402** mientras dure la pausa.
- Los deploys están bloqueados con `Your Team exceeded our fair use limits and has been blocked`.

Vercel no pausa por un solo deploy: el equipo acumuló consumo de cómputo, revalidaciones ISR y builds durante 30 días.

## 2. Qué mide cada límite

### 2.1 Fluid Active CPU

Tiempo de CPU realmente ejecutado por funciones Fluid, no tiempo de espera de red. Un endpoint que espera Supabase no consume CPU mientras espera, pero sí consume al serializar, renderizar, validar y procesar respuestas.

Consumo actual: **6h 45m**. Límite Hobby: **4h**.

### 2.2 ISR Writes

Cada revalidación de una página ISR escribe una nueva entrada en la caché. `revalidate = 60` implica reescribir la página cada minuto, multiplicado por regiones, rutas y demanda.

Consumo actual: **270K**. Límite Hobby: **200K**.

### 2.3 Build Time

Tiempo de construcción de deployments. Cuatro webs desplegando en cada push, más reintentos automáticos, multiplican el coste.

Consumo actual: **102h**. Límite Hobby: **100h**.

## 3. Causas identificadas

### 3.1 ISR writes

- `projects/ciszubot/website/src/app/page.tsx` tenía `revalidate = 60` y un `fetch` con `next.revalidate = 60`.
- `projects/ciszu/website/src/app/donate/page.tsx` tenía `revalidate = 300`.
- Las páginas de changelog mantienen `revalidate = 3600`, que es razonable.

La home del bot era la principal fuente de reescrituras: una página cada minuto, en varias regiones, durante 30 días.

### 3.2 Build time

Los cuatro workflows de deploy se disparaban en **cualquier push a main**, sin filtros de rutas. Un cambio de documentación, un cambio del bot o un cambio de MuzicMania provocaba hasta cuatro builds completos del monorepo.

Además, `ensure-deploys.yml` relanzaba deploys fallidos cada hora. Durante la pausa, esos reintentos solo consumían Actions y llamadas a Vercel sin posibilidad de éxito.

### 3.3 Fluid Active CPU

Las fuentes principales son:

- Funciones API con `force-dynamic` y varias consultas a Supabase por request.
- Polling de depuración cada 60 segundos para usuarios autenticados.
- Polling de salas de multijugador cada 2,5–4 segundos y chat global cada 5 segundos.
- Endpoints públicos sin caché de CDN (`packages`, `items`, `levels`, `official`).
- Renderizado dinámico de dashboards y páginas con sesión.
- Reintentos y builds no relacionados con el tráfico real.

El objetivo no es eliminar funciones, sino reducir invocaciones y hacer que las rutas públicas usen la caché de Vercel.

## 4. Correcciones aplicadas

### 4.1 ISR

- Home de CiszuBot: `revalidate` de **60 → 3600** (y el fetch interno igual).
- Donate de CiszuNetwork: `revalidate` de **300 → 3600**.

Esto reduce las reescrituras de la home del bot de 1.440/día a 24/día por región.

### 4.2 Builds

- Cada workflow de deploy tiene ahora filtros `paths`:
  - `deploy-ciszunetwork-website.yml` solo con cambios de `projects/ciszu/website`, paquetes, shared y lockfiles/config raíz.
  - `deploy-ciszubot-website.yml` solo con cambios de `projects/ciszubot/website`, paquetes y raíz.
  - `deploy-ciszukoantony-website.yml` solo con cambios de `projects/ciszukoantony/website`, paquetes y raíz.
  - `deploy-muzicmania-website.yml` solo con cambios de `projects/ciszugames/muzicmania/website`, paquetes y raíz.
- Un cambio de documentación ya no dispara ningún deploy.
- Un cambio aislado de una web solo construye esa web.

### 4.3 Pausa controlada

- Variable de repositorio `VERCEL_PAUSED=true`.
- Los cuatro workflows de deploy y `ensure-deploys.yml` tienen `if: vars.VERCEL_PAUSED != 'true'`.
- Mientras la cuenta esté pausada, no se intenta desplegar ni se reintenta cada hora.
- Para reanudar cuando Vercel lo permita:

```bash
gh variable set VERCEL_PAUSED --body "false"
gh workflow run deploy-muzicmania-website.yml -f environment=production
```

### 4.4 CPU y funciones

- `DebugProvider` ya no consulta `/api/debug/status` cada 60s para todos: solo consulta si el usuario está autorizado y cada **300s**.
- Polling de salas multijugador: **10s** para la lista, **5s** para la sala.
- Chat global de la sala: **15s**; el chat de sala usa Realtime.
- `GET /api/shop/packages`: caché pública **300s**.
- `GET /api/shop/items`: caché pública **120s** para anónimos; privada para usuarios con sesión.
- `GET /api/levels`: caché pública **120s** para exploración; privada para `mine/admin`.
- `GET /api/levels/official`: caché pública **300s**.
- Impresiones de anuncios: pasan de la función `/api/ads/impression` a INSERT directo en Supabase (`ciszunetwork.ads_impressions`), eliminando una invocación de Vercel por cada anuncio mostrado.

## 5. Acción inmediata

La pausa no se puede levantar con código. Hay dos caminos:

1. **Upgrade a Vercel Pro** (recomendado si las webs deben estar online ahora). Pro elimina la pausa de Hobby y da límites de producción. Hay que revisar el coste y configurar alertas de gasto.
2. **Esperar al 7 de diciembre de 2026** y desplegar con los cambios de reducción ya aplicados.

No se debe crear otra cuenta/team para evadir la pausa: puede violar los términos y fragmentar el proyecto.

## 6. Prevención

### 6.1 Antes de cada deploy

- Verificar que el cambio pertenece a la web que se va a desplegar.
- No hacer pushes de documentación esperando deploy.
- No usar `workflow_dispatch` para probar producción si no hay cambio funcional.
- Un solo deploy por cambio relevante.

### 6.2 Presupuesto mensual

- Fluid CPU: mantener < 2h/mes (50% del límite Hobby).
- ISR writes: mantener < 100K/mes (50%).
- Build time: mantener < 50h/mes (50%).
- Deployment storage: < 7GB.
- Functions storage: < 8GB.

Si se supera el 60% de cualquier métrica, revisar antes de hacer más cambios.

### 6.3 Reglas de diseño

- Preferir static/ISR de larga duración (`3600` o `86400`) sobre `revalidate` corto.
- No poner `revalidate = 60` en páginas de contenido que no cambia cada minuto.
- APIs públicas: `s-maxage` + `stale-while-revalidate`.
- APIs privadas: `no-store` consciente y sin polling agresivo.
- Polling de estado: 10–60s según criticidad; Realtime cuando sea posible.
- Debug: solo staff autorizado, intervalo ≥5 min.
- Todo endpoint POST: rate limit, idempotencia y sin bucles de reintento.
- Evitar `force-dynamic` en páginas que pueden ser estáticas.
- No usar Vercel Functions para servir assets ni para proxies que el CDN puede resolver.

### 6.4 Alertas

- Configurar alertas de uso en el dashboard de Vercel al 50%, 75% y 90%.
- Revisar el uso cada lunes.
- Revisar los logs de funciones por rutas con más CPU si se dispone de Observability Plus.
- Si se contrata Pro, definir un presupuesto de gasto y alertas de facturación.

### 6.5 Interacciones y prefetch

- Las microinteracciones viven en `packages/ui/src/motion.css` (CSS puro, cero JS y
  cero dependencias): hover, press, shine, reveal y focus visible. Se importan desde
  los cuatro layouts y no generan tráfico ni CPU de Vercel.
- Los grids con muchas tarjetas usan `prefetch={false}` (servicios, proyectos,
  QuickDocks y tracks) para evitar RSC prefetch masivo al entrar en una página.
- El middleware importa `@ciszunetwork/utils/iast` y `@ciszunetwork/utils/csp` por
  subpath, no el barrel `@ciszunetwork/utils`; así el Edge no arrastra
  `emailBranding` ni APIs Node (`process.getBuiltinModule`).
- `optimizePackageImports` limita el JS de `framer-motion` y `lucide-react` en las
  cuatro webs.
- `useReducedMotion` y el bloque global `prefers-reduced-motion` evitan animaciones
  para quien las desactiva, sin coste de servidor.

## 7. Consecuencias de no corregirlo

- Pausa total de las cuatro webs hasta el siguiente ciclo.
- Deploys bloqueados.
- Pérdida de tráfico, confianza y conversiones.
- Riesgo de bloqueo repetido cada mes.
- Imposibilidad de usar Vercel para producción mientras el consumo supere el fair use.
- Coste de migración de emergencia a otro proveedor.

## 8. Runbook de recuperación

1. Confirmar que Vercel levantó la pausa o que se contrató Pro.
2. Setear `VERCEL_PAUSED=false` en GitHub.
3. Verificar que los deploys tienen `paths` y que no hay pushes pendientes.
4. Revisar `pnpm audit` y CI.
5. Desplegar una sola web primero (MuzicMania o la de menor riesgo).
6. Verificar 200, funciones críticas y logs.
7. Desplegar el resto.
8. Revisar el uso a las 24h y 72h.
9. Si el consumo vuelve a subir, desactivar features no críticas antes de tocar límites.

## 9. Actualización 6 dic 2026 — optimizaciones aplicadas

- **ISR**: los 67 changelogs pasan de 3600 s a 86400 s (24× menos escrituras) y `/api/changelogs` de 60 s a 300 s.
- **Observabilidad**: Sentry al 10 % de trazas y replays; el `fetch` de analítica de usuario solo corre con sesión.
- **Telemetría**: eventos por lotes de hasta 50, flush cada 5 minutos y al ocultar/cerrar la pestaña.
- **Notificaciones**: polling de 120 s y pausa cuando la pestaña está oculta.
- **Deploy**: `.vercelignore` excluye descargas locales y binarios; `ensure-deploys` limita a 3 intentos por SHA.
- **Runbook y escenarios**: `ECOSYSTEM_MAINTENANCE_REPORT.md`.

## 10. Incidente 17 dic 2026 — segundo bloqueo por Fluid Active CPU

### 10.1 Estado y diagnóstico

- **Team:** `Ciszu Network` (`ciszunetwork`), plan **Hobby**.
- **Bloqueo:** `softBlock` con `reason=FAIR_USE_LIMITS_EXCEEDED` y
  `blockedDueToOverageType=fluidCpuDuration`.
- **Inicio:** 17 dic 2026, 9:35 p. m. (Caracas) / 18 dic 01:35 UTC.
- **Fin mostrado:** 16 ene 2027, 9:35 p. m. (Caracas). Vercel **no reanuda
  automáticamente** un Hobby team pausado al cumplirse el periodo: hay que
  contactar soporte o transferir los proyectos a un team Pro.
- **Deploys:** los 4 workflows fallaron a las 01:36–01:37 UTC con
  `Your Team exceeded our fair use limits and has been blocked`.
- **Producción:** las 4 URLs responden `402 DEPLOYMENT_DISABLED`; los últimos
  deployments READY son del commit `10e9f48a` (17 dic, ~6:35–6:45 p. m.
  Caracas) y quedaron deshabilitados por el bloqueo del team.
- **Último bloqueo:** 7 nov–7 dic 2026. Del 7 al 17 dic solo hubo **10 días**
  de operación; en ese lapso se consumió casi todo el cupo mensual.

Métricas del periodo (dashboard de Vercel):

| Métrica | Consumo | Límite Hobby | % | Estado |
|---|---:|---:|---:|---|
| **Fluid Active CPU** | **4h 58m** | **4h** | **124%** | **Excedido (causa del bloqueo)** |
| Function Invocations | 693K | 1M | 69% | Alto |
| Fast Origin Transfer | 6.46 GB | 10 GB | 65% | Alto |
| CDN Requests | 419K | 1M | 42% | Medio |
| ISR Reads | 114K | 1M | 11% | OK |
| Fluid Provisioned Memory | 26.4 GB-h | 360 GB-h | 7% | OK |
| Fast Data Transfer | 4.21 GB | 100 GB | 4% | OK |
| CDN Request CPU Duration | 2m 13s | 1h | 4% | OK |
| Deployment Storage | 3.74 GB | 10 GB | 37% | OK |
| Functions Storage | 1.63 GB | 10 GB | 16% | OK |

Con 10 días de operación, el ritmo equivalía a **~14.9 h de CPU/mes** y
**~2.08 M invocaciones/mes**, es decir, se volvería a bloquear en ~8 días cada
mes. Para un mes completo con margen se necesita reducir **≥75%** el consumo
(objetivo interno: **<1.5 h CPU/mes**, **<250K invocaciones**, **<3 GB FOT**).

### 10.2 Causas raíz encontradas en el código

1. **357 de 410 API routes** tienen `force-dynamic`; solo ~15 tienen caché
   pública. Cada request a una API dinámica invoca una función Fluid.
2. **Caché ausente en endpoints públicos muy repetidos**: `/api/presence`
   (cada `PresenceBadge`), `/api/tracks/trending`, `/api/shop/packages`,
   `/api/shop/items`, `/api/changelogs/likes`, `/api/badges/[userId]`,
   `/api/profile/tags`, `/api/ping`, `/api/download/*`.
3. **`/api/badges/[userId]` ejecutaba `refresh_user_badges` (RPC de escritura)
   + 5 consultas en cada GET**, sin caché.
4. **Polling excesivo en el cliente**, presente en todas las webs:
   - `StaffDock` hacía `GET /api/debug/status` cada **10 s** cuando el usuario
     no era staff (hasta 8.640 invocaciones/día por pestaña).
   - `DebugProvider` refrescaba en cada `focus`/`storage` de la ventana.
   - `TelemetryTracker` enviaba heartbeat cada **60 s** y en cada
     `visibilitychange` (todas las webs apuntan al ingest de MuzicMania).
   - `NotificationBell` cada 120 s; `SocialHub` (código nuevo) cada 45 s aun
     con el panel cerrado; `MultiplayerLobby` 10 s/5 s/15 s; `TicketThread` y
     `SupportInbox` 15 s; dashboard de CiszuBot 10 s/15 s.
   - Hooks de economía/premium duplicaban fetches en cada foco/montaje.
5. **Bots y escáneres** llegando a rutas dinámicas/API (middleware + 404s +
   endpoints sin caché), con `robots.txt` permisivo para crawlers agresivos.
6. **Middleware en cada request no-asset**: IAST ejecutaba 7 regex por request
   y `getScreens()` consultaba Supabase cada 60 s por isolate.
7. **Descargas de instaladores** podían servirse desde la función Fluid
   (`readFileSync`) en lugar de redirigir al CDN de GitHub Releases.

### 10.3 Optimizaciones aplicadas en esta sesión

- `VERCEL_PAUSED=true` en GitHub para detener deploys/reintentos inútiles.
- **Caché CDN** en endpoints públicos: presencia (20 s), tracks trending
  anónimo (300 s), shop packages/items anónimo (300 s), changelogs likes
  anónimo (120 s), badges (120 s), profile tags (300 s), ping/build-status
  (300 s), registry de descargas (1 h), redirecciones de descargas a GitHub.
- **Badges**: eliminado el RPC de escritura en GET y añadida caché.
- **Polling reducido**: StaffDock sin intervalo de 10 s; DebugProvider con
  throttle de foco (60 s) e intervalo de 10 min; heartbeat de telemetría
  máximo cada 5 min; NotificationBell 300 s; SocialHub solo refresca con el
  panel abierto cada 180 s; Multiplayer 30 s/15 s y chat global por Realtime;
  tickets/soporte 60 s; dashboard CiszuBot 30 s/60 s; live bot 5 min; hooks de
  economía con throttle de foco (30 s); `usePremiumAccess` deduplicado 60 s.
- **Middleware**: caché de `getScreens()` 60 s → 300 s; prefiltro barato en
  IAST para no ejecutar 7 regex en requests normales.
- **Bots**: `robots.ts` bloquea crawlers agresivos/IA no autorizados y
  `X-Robots-Tag: noindex, nofollow` en `/api/*` vía `vercel.json`.

## 11. Plan para no volver a caer (y aguantar ≥1 mes)

### Fase 0 — Recuperar servicio YA (decisión humana, <1 h)

La pausa no se levanta con código. Opciones reales:

1. **Vercel Pro (recomendado si hay tarjeta):** crear team Pro ($20/mes; 1
   seat + $20 de crédito mensual; 6.000 deploys/día; sin pausa Hobby) y
   transferir los 4 proyectos. El consumo actual estimado (CPU ~5 h ×
   $0.128 ≈ $0.64; invocaciones ~693K × $0.60/M ≈ $0.42; memoria ~$0.28; FOT
   ~$1–2) debería quedar dentro del crédito de $20. Configurar Spend
   Management con límite duro ($25–$30) y alertas al 50/75/90%.
2. **Soporte de Vercel:** escribir desde el email del owner explicando las
   optimizaciones aplicadas y pedir revisión manual/unpause. No es inmediato
   ni garantizado; el Hobby pausado no se reanuda solo.
3. **Migrar de hosting:** Cloudflare Workers/Pages (OpenNext) o VPS con
   Docker/Coolify + Supabase; requiere dominio propio (los `*.vercel.app` no
   se pueden reapuntar) y 1–2 semanas de trabajo. Es la única forma de no
   depender nunca más de Vercel.

### Fase 1 — Primeras 72 h tras recuperar (medir antes de optimizar a ciegas)

1. En Vercel → Observability → Functions, ordenar por **Active CPU** e
   **Invocaciones** (lookback Hobby: 12 h; con Pro: 1 día) y anotar top 10
   rutas por proyecto.
2. Comparar CPU/invocación por ruta; si una ruta domina, atacarla primero.
3. Verificar `x-vercel-cache: HIT` en APIs públicas y páginas estáticas.
4. Revisar consumo cada 12 h durante 3 días y luego cada lunes.

### Fase 2 — Optimización profunda (si el consumo no baja de 1.5 h/mes)

- **Middleware → configuración**: mover CSP/cabeceras de seguridad a
  `next.config.ts`/`vercel.json` y dejar middleware solo para `/api`, `/edit`
  y kill switch; o reducir su matcher. Medir si `vercel.function_invocation`
  incluye middleware antes de tocarlo.
- **APIs**: convertir a caché CDN todas las GET públicas; unificar endpoints
  de carga inicial (p. ej. `/api/social` + `/api/groups`); usar Supabase
  Realtime en lugar de polling; evitar `force-dynamic` cuando no hay
  cookies/headers.
- **Páginas**: revisar layouts que fuerzan SSR; mantener ISR ≥1 h o 24 h;
  reducir `prefetch` de enlaces dinámicos; evitar RSC prefetch masivo.
- **Bot traffic**: reglas WAF (Hobby permite 3 custom rules / 10 IPs) para
  limitar `/api/*` y crawlers; `robots.txt` + `X-Robots-Tag` ya aplicados;
  valorar Cloudflare delante del dominio para cachear y filtrar bots.
- **Deploys**: mantener filtros `paths`, no desplegar las 4 webs por cambios
  compartidos si no es necesario, revisar cuota diaria de 100 deploys Hobby.

### Fase 3 — Independencia de Vercel (recomendada a medio plazo)

- Comprar dominio propio (~$11/año) en Cloudflare/Porkbun y montar:
  - **Opción A:** Cloudflare Workers/Pages con OpenNext para las 4 webs +
    Supabase como backend; CDN y DDoS incluidos; plan gratis/Workers Paid $5.
  - **Opción B:** VPS (~$4–6/mes Hetzner u Oracle Free) con Docker,
    `output: 'standalone'`, Caddy/Nginx y GitHub Actions; Supabase sigue
    remoto. Sin límites de fair use de Vercel.
- Mantener Vercel Pro como opción secundaria o retirarlo cuando la migración
  esté validada. Con dominio propio se puede hacer failover de DNS.

### Presupuesto mensual objetivo (cualquier proveedor)

| Métrica | Límite Hobby | Objetivo interno | Alerta |
|---|---:|---:|---:|
| Fluid Active CPU | 4 h | **<1.5 h** | 1.2 h |
| Function Invocations | 1M | **<250K** | 400K |
| Fast Origin Transfer | 10 GB | **<3 GB** | 5 GB |
| CDN Requests | 1M | <500K | 750K |
| ISR Reads | 1M | <100K | 300K |

## 12. Investigación: ¿subdividir planes gratuitos en equipos/cuentas?

**No es viable ni recomendable dentro de Vercel:**

- **Un solo team Hobby por cuenta:** la documentación de Vercel limita cada
  cuenta a **un team en Hobby**; no se pueden crear varios teams Hobby con la
  misma cuenta.
- **Crear cuentas nuevas para repartir proyectos = evasión de límites:** las
  Fair Use Guidelines dicen literalmente que *"Circumventing or otherwise
  misusing Vercel's limits or usage guidelines is a violation"*; el plan
  Hobby es solo para uso personal/no comercial (Terms §4) y Vercel puede
  deshabilitar proyectos o terminar cuentas a discreción. Este ecosistema es
  comercial (pagos, Beats, Premium, anuncios), así que fragmentarlo en
  cuentas gratuitas añade riesgo de perder todas las cuentas.
- **Mover proyectos entre teams cada vez que uno se bloquea** es la misma
  evasión y además los proyectos transferidos siguen sujetos al estado del
  team/uso; no es una solución técnica legítima.
- **Separar en varios teams Pro** sí es posible pero cada team Pro cuesta
  $20/mes + seats; no es "gratis" y no hace falta: un solo team Pro agrupa
  los 4 proyectos con $20 de crédito y sin pausas Hobby.
- **Alternativa legítima para repartir carga:** usar otros proveedores con
  sus propios términos (Cloudflare/VPS) para proyectos concretos, o un
  dominio + caché CDN delante del origin. Eso sí reduce el riesgo de una
  caída única.

Conclusión: **no crear cuentas/equipos Hobby adicionales**. El cambio
correcto es: Pro ahora (si se puede pagar) + optimizaciones ya aplicadas +
migración a un hosting alternativo con dominio propio para independencia
total.

## 13. Opciones sin gastar dinero (investigación dic 2026)

### 13.1 Por qué NO se pueden crear cuentas/equipos Hobby por proyecto

Evidencia oficial de Vercel (consultada 17 dic 2026):

- **Acceptable Use Policy §2** prohíbe literalmente *"Circumvent Vercel's Fair
  Use Guidelines, rate limits, or security measures, including by using
  automation to interact with Vercel's website, create multiple accounts,
  extract data, submit requests or queries, or search requests"*. Crear
  cuentas nuevas para repartir proyectos es una violación material (AUP §5:
  Vercel puede restringir, suspender o terminar el acceso inmediatamente).
- **Terms of Service §4 (Hobby):** *"You shall only use the Services under a
  Hobby plan for your personal or non-commercial use."* El ecosistema tiene
  Beatz, Premium, anuncios y pagos; Vercel puede deshabilitar proyectos Hobby
  a discreción, con o sin aviso.
- **Docs de Pro/Hobby:** cada cuenta está limitada a **un solo team Hobby**.
  No se pueden tener varios teams Hobby con la misma cuenta; crear cuentas
  adicionales con otros correos para rodear el límite es justo la evasión que
  prohíbe la AUP. Varios teams Pro sí existen, pero cada uno cuesta $20/mes.

Conclusión: no crear cuentas/equipos adicionales. El riesgo es perder todas
las cuentas/proyectos y no resuelve la causa (CPU por visita).

### 13.2 Camino gratis #1 — pedir unpause manual a Vercel Support (inmediato, temporal)

Vercel no reanuda automáticamente el Hobby pausado. Desde el correo del owner
(`fplayersoffcial@gmail.com`) abrir `https://vercel.com/help` y pedir revisión
manual indicando:

- Team ID: `team_5jgNxUepGOS2xUXzYAO4e77z` (`ciszunetwork`).
- Motivo: bloqueo `FAIR_USE_LIMITS_EXCEEDED` por `fluidCpuDuration` (4h58m/4h).
- Correcciones aplicadas: caché CDN en APIs públicas, reducción de polling,
  eliminación de RPC en GET de badges, guardia de bots/scanners, redirección
  de descargas a GitHub, etc.
- Solicitar unpause de 30 días / reset de uso para desplegar y medir con las
  optimizaciones ya aplicadas.

No es garantizado, puede tardar, y Hobby sigue siendo solo personal/no
comercial; sirve como puente mientras se migra.

### 13.3 Camino gratis #2 — Cloudflare Workers/Pages Free (recomendado a medio plazo)

Cloudflare no cobra por el plan Free y, según su documentación, no pide
tarjeta para Workers/Pages (R2, Workers Paid y Zero Trust sí pueden pedir
método de pago). Ver verificación y letra pequeña en `HOSTING_ROADMAP_PLAN.md`
§5.1. El camino oficial actual para Next.js en Workers es **vinext** (o
OpenNext como fallback más maduro).

Límites gratuitos relevantes (docs dic 2026):

| Recurso | Cloudflare Workers Free |
|---|---:|
| Peticiones a Workers | 100,000/día (~3M/mes) |
| CPU por invocación | 10 ms |
| Memoria | 128 MB |
| Subrequests por invocación | 50 |
| Static Assets | 20,000 archivos por versión; los assets estáticos se sirven por CDN (no consumen CPU de Worker) |
| Subdominio | `*.workers.dev` gratis (sin dominio propio) |
| Coste | $0 |

Se ejecutó `npx vinext check` en las 4 webs (solo lectura, sin cambios):

| Web | Compatibilidad | Observación |
|---|---:|---|
| CiszuNetwork | 91% | único issue: `__dirname` en `eslint.config.mjs` |
| MuzicMania | 90% | único issue: `__dirname` en scripts/dev; parcial: imágenes, webpack alias, Sentry build |
| Ciszubot | 90% | único issue: `__dirname` en `eslint.config.mjs` y `sync-commands.mjs` |
| CiszukoAntony | 90% | único issue: `__dirname` en scripts de build/upload |

Pasos de migración cuando el usuario cree la cuenta gratuita y entregue un
API token (o autorice `wrangler login`):

1. `vinext init` por web (no destructivo; `next dev` sigue funcionando) o
   configurar OpenNext si vinext falla en alguna ruta.
2. Ajustar `__dirname` en scripts, alias de webpack→Vite y aceptar que Sentry
   no suba sourcemaps en build (el runtime de Sentry sigue).
3. Hacer configurables las URLs `*.vercel.app` (metadata, emails, CORS, OAuth,
   Supabase redirect URLs, Turnstile) para apuntar a `*.workers.dev` o dominio.
4. Desplegar una web primero (empezar por CiszukoAntony/CiszuNetwork), validar
   y seguir con las demás.
5. Si alguna API/SSR supera los 10 ms de CPU en Free, mover esa función a
   Supabase Edge Functions (500K invocaciones/mes gratis) o Hono en Workers;
   no hace falta cambiar de lenguaje: TypeScript/Deno es suficiente.

### 13.4 Camino gratis #3 — Supabase Edge Functions + frontend estático

Supabase Free ya se usa para DB/Auth/Storage/Realtime e incluye **500,000
invocaciones de Edge Functions/mes** (Deno/TypeScript). Se puede servir el
frontend estático en Cloudflare Pages/Workers Static Assets (gratis) y migrar
los endpoints server-side que excedan el CPU de Workers a Supabase Edge
Functions. Es más trabajo (los endpoints usan service_role y hay que
reimplementarlos con RLS/Edge Functions), pero da un stack 100% gratuito y sin
límite de CPU de 10 ms en las funciones de Supabase. Recomendado como plan B
de Cloudflare Workers o para endpoints concretos pesados.

### 13.5 Otras alternativas

> Verificación completa de free tiers, tarjeta, límites y cobertura estimada
> por servicio: `HOSTING_ROADMAP_PLAN.md` §5 y §5.1 (18 dic 2026).

- **Netlify Free:** nuevo plan por créditos (300 créditos/mes; deploy de
  producción 15, bandwidth 20/GB, requests 2/10k, cómputo 3–10/GB-h); solo el
  tráfico proyectado ya consume ~504 créditos; útil solo como respaldo de 1 web.
- **AWS Amplify Basic:** $0/mes con registro social sin tarjeta, pero 5 vCPU-h
  incluyendo builds y cuenta AWS Free limitada a 6 meses; solo puente temporal
  para 1 web.
- **Railway Free / Render Free:** gratis sin tarjeta, pero Railway limita a
  1 proyecto/3 servicios y Render a 5 GB/mes de bandwidth con cold start de
  ~1 min; no aguantan las 4 webs.
- **Upsun:** solo trial de 15 días; después exige método de pago.
- **VPS gratis (Oracle Always Free):** requiere tarjeta para verificar y hay
  lista de espera de capacidad; no es inmediato ni garantizado sin tarjeta.
- **PC propio + Cloudflare Tunnel:** `cloudflared tunnel --url http://localhost:3000`
  da URL temporal `*.trycloudflare.com` gratis; solo como emergencia mientras
  se migra, porque depende de que el PC esté encendido.
- **Lenguaje:** no cambiar Next.js/TypeScript por otro lenguaje en el frontend;
  el cuello es hosting/CPU, no el lenguaje. Si se reescriben APIs para
  Workers/Edge Functions, TypeScript + Hono/Deno es el camino más rápido y
  reutiliza todo lo existente; Go/Rust solo se justificaría con cómputo muy
  intensivo (no es el caso con 1 usuario).

### 13.6 Segunda tanda de optimizaciones aplicada (misma sesión)

- `packages/utils/src/edgeGuard.ts` + middleware de las 4 webs: bloqueo
  temprano de crawlers SEO/IA agresivos, escaneos de exploits (`.env`, `.git`,
  `wp-admin`, `phpmyadmin`, `.php`, path traversal) antes de invocar Next.js.
- `pageFeedbackGet`: cuenta con `Prefer: count=exact` (sin descargar todos los
  `voter_key`) y consulta filtrada de 1 fila para el voto propio; caché pública
  de 60 s cuando no hay `voter`.
- Telemetría: heartbeat máximo cada 15 min (antes 60 s/300 s) y solo con la
  pestaña visible; el flush por lotes sigue cada 5 min.
- `vinext check` ejecutado en las 4 webs para medir viabilidad de Cloudflare.
- Aplicado a **las 4 webs** (no solo MuzicMania): `edgeGuard` compartido en
  middleware bloquea bots agresivos, escaneos de exploits, endpoints debug en
  producción y APIs que exigen Bearer sin cabecera; reducción de polling global
  en `GlobalAdvisor`/`GlobalDisclaimer`/`usePublishedChangelogs`/`Ads` (60 s +
  pausa con pestaña oculta), `DisclaimerStack` (expiración cada 15 s), páginas
  `/stats` de CiszuNetwork/CiszuBot/CiszukoAntony (120 s + visibilidad), y
  `page-feedback`/telemetría/`SupportInbox`/`DebugProvider`/`StaffDock`
  compartidos en los 4 proyectos.

### 13.7 Hobby block implementado (18 dic 2026)

Se añadió un kill switch de funciones comerciales por web, reversible y sin
borrar código/datos:

- Migraciones `20261218000003_site_hobby_blocks.sql` y
  `20261218000004_site_hobby_services.sql`: `public.site_hobby_blocks`
  (lectura pública) y `public.site_hobby_history` (solo service_role).
  Semilla activa en las 4 webs con todas las features bloqueadas.
- Middleware de las 4 webs bloquea páginas (HTML 403) y APIs (JSON 403) de:
  `store`, `premium`, `billing`, `promo`, `ads`, `donations`, `services`.
- Cliente: `useHobbyBlock`/`HobbyGate` en `@ciszu/ui` + `/api/site-hobby` en
  las 4 webs; desactiva AdsProvider/AdBlockerGuard/AdStatusNotice, oculta
  BillingPanel y PromoCodeCard cuando corresponde.
- Devcon: sección **HOBBY BLOCK (funciones comerciales)** (menú principal y
  dentro de CONTROL DE SITIOS) con resumen, activar/desactivar por web y
  bloquear/permitir cada función. CLI equivalente:
  `node scripts/site-control.js hobby-status|hobby-on|hobby-off|hobby-block|hobby-unblock`.
- Efecto <=60 s (cache del middleware).

Informe completo, simulación de métricas, comparativa de plataformas,
dominios/multiproveedor y roadmap: **`HOSTING_ROADMAP_PLAN.md`**.

## 14. Relacionados

- `projects/ciszugames/muzicmania/docs/documentation/STORE_ECONOMY_PLAN.md` — economía y tienda.
- `projects/ciszugames/muzicmania/docs/documentation/STORE_ECONOMY_PHASE1_IMPLEMENTATION_PLAN.md` — implementación de tienda.
- `HOSTING_ROADMAP_PLAN.md` — informe, simulación de métricas y roadmap de hosting.
- `PROJECTS_SYSTEM.md` — estado vivo.
- `TODO.md` — hoja de ruta de Ciszuko Antony.
- `MONITORING_SYSTEM.md` — uptime y alertas.

---

_Última revisión: 18 dic 2026. Segundo bloqueo por Fluid Active CPU (4h58m/4h); `VERCEL_PAUSED=true`; optimizaciones de caché/polling/edgeGuard y hobby block activo en las 4 webs; ver `HOSTING_ROADMAP_PLAN.md` para simulación de métricas, comparativa de plataformas y roadmap gratis._

_Última revisión: 2027-01-02._
