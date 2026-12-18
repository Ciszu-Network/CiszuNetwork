# HOSTING_ROADMAP_PLAN — Informe, roadmap y simulación de métricas

**Versión:** 1.0
**Actualización:** 2026-12-18
**Identificador:** HOSTING_ROADMAP_PLAN
**Definición:** informe estratégico del bloqueo de Vercel Hobby en las 4 webs de Ciszu Network, simulación de métricas con los datos reales del panel, comparativa de plataformas gratuitas/de pago, estrategia de dominios/multiproveedor, hobby block legal y roadmap de recuperación sin gastar dinero.

---

## 1. Resumen ejecutivo

1. El bloqueo actual de Vercel es por **fair use de Fluid Active CPU**
   (`4h 58m / 4h`, +24%) tras solo **10 días** de operación desde el
   desbloqueo del 7 dic 2026. No es un problema de disco, ancho de banda ni
   storage.
2. Con el ritmo medido, un mes completo habría consumido **~14.9 h de CPU**,
   **~2.08 M invocaciones** y **~19.4 GB de Fast Origin Transfer**, superando
   con holgura los límites Hobby (4 h / 1 M / 10 GB).
3. **No es legal ni viable crear cuentas o equipos Hobby por proyecto**:
   la Acceptable Use Policy de Vercel prohíbe expresamente crear múltiples
   cuentas para evadir límites; además Hobby es solo personal/no comercial y
   cada cuenta tiene un solo team Hobby.
4. Se implementó un **hobby block** real por web (DB + middleware + cliente +
   devcon) que bloquea tienda, premium, facturación, promos, publicidad,
   donaciones y servicios/comisiones sin borrar código ni datos. Arranca
   activo en las 4 webs y es reversible por devcon en <=60 s.
5. **Sin gastar dinero**, las opciones viables son:
   - pedir un unpause manual a Soporte de Vercel (gratis, no garantizado);
   - migrar a **Cloudflare Workers/Pages Free** con `vinext` (compatibilidad
     medida 90–91% en las 4 webs; 100K req/día, 10 ms CPU/invocación, sin
     tarjeta), apoyándose en Supabase Edge Functions Free (500K inv/mes) para
     endpoints pesados;
   - evitar Netlify Free como principal (créditos insuficientes para 4 webs) y
     VPS/Coolify/Dokploy/Oracle Free mientras no haya presupuesto/tarjeta.
6. La decisión de mayor impacto a futuro es dejar de depender de `*.vercel.app`:
   sin dominio propio no se puede mover el dominio ni hacer failover real; un
   dominio `.com` cuesta ~$11–12/año y habilita Cloudflare/CDN/failover. Con
   cero presupuesto hoy, la salida es un subdominio gratuito (`*.workers.dev`)
   y actualizar las URLs hardcodeadas.

---

## 2. Estado actual y métricas reales

- **Team:** `Ciszu Network` · `team_5jgNxUepGOS2xUXzYAO4e77z` · plan Hobby.
- **Soft block:** `FAIR_USE_LIMITS_EXCEEDED` · `blockedDueToOverageType=fluidCpuDuration`.
- **Bloqueado:** 17 dic 2026, 9:35 p. m. Caracas (18 dic 01:35 UTC).
- **Panel:** “Unpauses in 29d 23h”. La documentación oficial de Vercel indica
  que un Hobby pausado no se reanuda solo al terminar el plazo y requiere
  soporte o transferencia a Pro; verificar el comportamiento real en el
  dashboard y no asumir disponibilidad automática.
- **Webs:** las 4 devuelven `402 DEPLOYMENT_DISABLED`; los deploys del commit
  `63f3dde4` fallaron por fair use; los últimos deployments READY son de
  `10e9f48a` y están deshabilitados por el bloqueo del team.
- **Días operando desde el bloqueo anterior (7 dic):** ~10 días.

### 2.1 Métricas del panel (ventana medida: ~10 días)

| Métrica | Consumo real | Límite Hobby | % de límite en 10 días |
|---|---:|---:|---:|
| **Fluid Active CPU** | **4h 58m** | **4 h** | **124% (bloqueo)** |
| Function Invocations | 693,000 | 1,000,000 | 69% |
| Fast Origin Transfer | 6.46 GB | 10 GB | 65% |
| CDN Requests | 419,000 | 1,000,000 | 42% |
| ISR Reads | 114,000 | 1,000,000 | 11% |
| Fluid Provisioned Memory | 26.4 GB-h | 360 GB-h | 7% |
| Fast Data Transfer | 4.21 GB | 100 GB | 4% |
| CDN Request CPU Duration | 2m 13s | 1h | 4% |
| Deployment Storage | 3.74 GB | 10 GB | 37% |
| Functions Storage | 1.63 GB | 10 GB | 16% |

### 2.2 Proyección lineal a 30 días (sin optimizaciones)

| Métrica | Ritmo diario | Proyección 30 días | Límite Hobby | % | Veredicto |
|---|---:|---:|---:|---:|---|
| Fluid Active CPU | 29.8 min/día | **14.90 h** | 4 h | 372% | Bloqueo seguro |
| Function Invocations | 69,300/día | **2,079,000** | 1,000,000 | 208% | Bloqueo |
| Fast Origin Transfer | 0.646 GB/día | **19.38 GB** | 10 GB | 194% | Bloqueo |
| CDN Requests | 41,900/día | **1,257,000** | 1,000,000 | 126% | Bloqueo |
| ISR Reads | 11,400/día | 342,000 | 1,000,000 | 34% | OK |
| Fluid Provisioned Memory | 2.64 GB-h/día | 79.2 GB-h | 360 GB-h | 22% | OK |
| Fast Data Transfer | 0.421 GB/día | 12.63 GB | 100 GB | 13% | OK |
| CDN Request CPU | 13.3 s/día | 6.65 min | 60 min | 11% | OK |

**Lectura:** el 95% del problema son tres métricas ligadas a funciones
dinámicas (CPU activa, invocaciones y transferencia origin). El resto está
holgado. Reducir CPU sin bajar invocaciones no basta; hay que cachear en CDN,
eliminar polling y bloquear bots para mover las tres a la vez.

---

## 3. Por qué ocurrió con un solo usuario

Las métricas son del **team completo** (4 webs), no de un endpoint aislado.
Como Hobby no incluye Observability Plus, no hay desglose por ruta de 30 días;
se auditó el código y se aplicaron reducciones sobre las fuentes verificables:

1. **357 de 410 API routes** tenían `force-dynamic` y solo ~15 tenían caché
   pública. Cualquier hit a una API pública invocaba una función Fluid.
2. **APIs públicas repetidas sin CDN**: presencia (`/api/presence`), trending,
   tienda, changelogs/likes, badges, tags, ping, descargas.
3. **`/api/badges/[userId]` ejecutaba un RPC de escritura + 5 consultas en cada
   GET** (se eliminó el RPC y se añadió caché de 120 s).
4. **Polling cliente** (todas las webs): `StaffDock` cada 10 s para no-staff
   (hasta 8.640 inv/día por pestaña), `DebugProvider` en cada foco,
   `TelemetryTracker` heartbeat 60 s + cada `visibilitychange`, notificaciones
   120 s, SocialHub 45 s incluso cerrado, multiplayer 10/5/15 s, tickets 15 s,
   dashboard 10/15 s, hooks de economía/premium duplicados.
5. **Middleware en cada request no-asset** con 7 regex IAST por request,
   `getScreens()` consultando Supabase cada 60 s por isolate y matcher amplio.
6. **Bots/crawlers** golpeando HTML/APIs dinámicas y rutas de escaneo.
7. **Descargas** podían servirse desde la función Fluid (se redirigió a GitHub
   Releases y se añadió caché).

### 3.1 Optimizaciones ya aplicadas (commits `f450531f` y `2e686369`)

- Caché CDN en APIs públicas: presencia (20 s), trending anónimo, shop
  packages/items anónimo, changelogs likes anónimo, badges (120 s), profile
  tags (300 s), ping/build-status, registry, redirecciones de descargas.
- Eliminado RPC de badges en GET.
- Polling reducido en StaffDock (bug de 10 s corregido), DebugProvider,
  TelemetryTracker (15 min), NotificationBell (5 min), SocialHub (solo abierto
  cada 3 min), Multiplayer (30/15 s + Realtime), tickets/soporte (60 s),
  dashboard CiszuBot (30/60 s), live bot (5 min), economía/premium (throttle
  de foco + dedupe).
- Polling global a Supabase reducido en `GlobalAdvisor`, `GlobalDisclaimer`,
  `usePublishedChangelogs` y anuncios globales (60 s + pausa con pestaña
  oculta), `DisclaimerStack` (15 s), `/stats` de 3 webs (120 s).
- `edgeGuard` compartido en las 4 webs: bloqueo de crawlers SEO/IA agresivos,
  escaneos de exploits, APIs debug en producción y APIs con Bearer ausente.
- Middleware: kill-switch cacheado 5 min; IAST con prefiltro barato.
- `page-feedback`: `count=exact` + consulta de voto filtrada; caché pública sin
  `voter`. `robots.ts` + `X-Robots-Tag` en `/api/*`.
- `VERCEL_PAUSED=true` activado en GitHub para detener reintentos.

---

## 4. Simulación de métricas reales

**Modelo:** proyección determinista sobre las métricas reales de 10 días
(§2.1), asumiendo que el tráfico se mantiene constante. Los escenarios aplican
un porcentaje de reducción global a cada métrica; **no son mediciones
post-despliegue**: sirven para fijar umbrales y decidir hosting.

### 4.1 Reducción mínima necesaria para caber en Hobby 30 días

| Métrica | Proyección 30d | Límite | Reducción mínima para entrar | Objetivo interno (50%) |
|---|---:|---:|---:|---:|
| Fluid Active CPU | 14.90 h | 4 h | **-73.2%** | -86.6% (2 h) |
| Function Invocations | 2.079 M | 1 M | **-51.9%** | -88.0% (250K) |
| Fast Origin Transfer | 19.38 GB | 10 GB | **-48.4%** | -84.5% (3 GB) |
| CDN Requests | 1.257 M | 1 M | **-20.4%** | -60.2% (500K) |
| ISR Reads | 342K | 1M | 0% (holgado) | 0% |
| Provisioned Memory | 79.2 GB-h | 360 GB-h | 0% (holgado) | 0% |

### 4.2 Escenarios simulados (30 días)

| Escenario | Reducción aplicada (CPU/Inv/FOT/CDN) | CPU | Inv | FOT | CDN | ¿Cabe en Hobby? |
|---|---|---:|---:|---:|---:|---|
| Sin cambios | 0% | 14.90 h (372%) | 2.08 M (208%) | 19.38 GB (194%) | 1.257 M (126%) | No |
| Conservador | -40% / -40% / -35% / -30% | 8.94 h (224%) | 1.25 M (125%) | 12.60 GB (126%) | 0.880 M (88%) | No (CPU/Inv/FOT) |
| Objetivo | -65% / -65% / -60% / -55% | 5.21 h (130%) | 0.728 M (73%) | 7.75 GB (78%) | 0.566 M (57%) | Casi: CPU aún 130% |
| Agresivo | -85% / -85% / -80% / -75% | **2.24 h (56%)** | 0.312 M (31%) | 3.88 GB (39%) | 0.314 M (31%) | **Sí** (margen CPU justo) |
| Ideal | -90% / -90% / -85% / -80% | 1.49 h (37%) | 0.208 M (21%) | 2.91 GB (29%) | 0.251 M (25%) | Sí, dentro del objetivo interno |

Conclusión de la simulación: **Hobby solo es seguro si se logra un recorte
real de CPU ≥73% y de invocaciones ≥52%**; el objetivo operativo debe ser
**CPU <1.5 h/mes** (≥90% de recorte) para tener margen ante picos. Las
optimizaciones aplicadas son necesarias pero **la reducción exacta solo se
sabe tras desplegar y medir**; si el escenario real queda en “Objetivo” o
“Conservador”, Hobby volverá a bloquear y hay que usar Cloudflare/Supabase.

### 4.3 Capacidad estimada de plataformas gratuitas con el tráfico actual

| Plataforma | Cuota gratis | Tráfico actual proyectado 30d | ¿Cabe? / observación |
|---|---|---|---|
| Vercel Hobby | 4 h CPU, 1M inv, 10 GB FOT, 1M CDN | 14.9 h, 2.08M, 19.38 GB, 1.257M | **No** sin recorte ≥73% CPU |
| Cloudflare Workers Free | 100K req/día (~3M/mes), 10 ms CPU/invocación, assets estáticos por CDN | 69.3K inv/día (69% de 100K/día), CPU media 25.8 ms/inv | Requests diarios caben; **CPU por invocación excede 10 ms** en rutas pesadas; assets estáticos no cuentan. Requiere optimizar/partir APIs a Supabase Edge Functions. |
| Supabase Edge Functions Free | 500K inv/mes | 2.08M inv/mes totales | No para todo; sí para endpoints pesados concretos si el resto se cachea/estático. |
| Netlify Free (créditos) | ~300 créditos/mes: deploy 15, bandwidth 20/GB, requests 2/10K | 12.63 GB → ~253 créditos; 1.257M requests → ~251 créditos | **No** como principal para 4 webs; solo respaldo puntual. |
| Fly.io / Render / Railway | No son gratis reales (crédito limitado o pago por uso) | Cualquiera | Descartados sin presupuesto; útiles si más adelante hay $5–20/mes. |
| Coolify/Dokploy en VPS | VPS ~$4–6/mes (Oracle Free requiere tarjeta/cupo) | Cualquiera | Mejor control y coste fijo, pero no es $0 inmediato. |
| PC propio + Cloudflare Tunnel | $0 | Variable | Solo emergencia; depende de que el PC esté encendido. |

**Nota sobre Cloudflare Workers Free y CPU:** los 100K req/día son suficientes
para el volumen proyectado, pero el límite de **10 ms de CPU por invocación**
es el punto crítico: el runtime Next.js/vinext y las routes con Supabase pueden
superarlo. El plan es servir estáticos por assets CDN y mover las rutas
dinámicas más pesadas a Supabase Edge Functions (Deno/TS, 500K/mes) o
reducirlas; si en la práctica se supera, Cloudflare Workers Paid cuesta $5/mes
(no disponible ahora).

---

## 5. Comparativa de plataformas

| Plataforma | Coste mínimo real | Tarjeta | Fortalezas | Debilidades para este caso | Veredicto |
|---|---|---|---|---|---|
| **Vercel Hobby** | $0 | No | DX, Next.js nativo, CDN | Pausa fair use 30 días, CPU 4 h, solo personal/no comercial, 1 team Hobby/cuenta | Solo con hobby block + CPU <1.5 h + unpause; frágil |
| **Vercel Pro** | $20/mes + uso | Sí | Sin pausa Hobby, $20 crédito, 6000 deploys/día | Cuesta dinero; el usuario no puede pagar | Descartado por presupuesto |
| **Cloudflare Workers/Pages Free + vinext** | $0 | No | 100K req/día, assets CDN, sin pausa por 30 días, `*.workers.dev`; `vinext check` 90–91% en las 4 webs | 10 ms CPU/invocación; vinext beta; adaptar `__dirname`, alias webpack, URLs hardcodeadas | **Principal recomendado a medio plazo** |
| **Supabase Edge Functions Free** | $0 (ya se usa Supabase) | No | 500K inv/mes, Deno/TS, cerca de DB/Auth/Realtime | Límite 500K, requiere reescribir endpoints pesados | Complemento ideal de Cloudflare |
| **Netlify Free** | $0 | No | Next.js, CDN | ~300 créditos/mes (deploy/bandwidth/requests); justo para 4 webs | Respaldo, no principal |
| **AWS Amplify** | Free tier limitado; luego paga | Sí | Ecosistema AWS | Curva y coste impredecible; free tier temporal; no es $0 sostenible | No prioritario |
| **Fly.io** | crédito/uso; sin tarjeta no | Sí | Contenedores persistentes, sin CPU por invocación | Egress y coste; no $0 real | Si hay presupuesto futuro |
| **Render** | Free con suspensión; pago para 24/7 | Sí | Workers/contenedores | Free duerme; pago | No ahora |
| **Railway** | pago por uso (~$5) | Sí | Muy fácil, contenedores | Coste variable, no gratis | No ahora |
| **Upsun** | Enterprise | Sí | Multi-servicio | Coste alto | Descartado |
| **Coolify / Dokploy en VPS** | ~$4–6/mes (Oracle Free requiere tarjeta) | Normalmente sí | Control total, coste fijo, sin fair use | Administración, backups, seguridad; no $0 inmediato | Opción futura si hay $5/mes |

**Lenguaje:** no cambiar Next.js/TypeScript en el frontend. Para las APIs que
se muevan a Workers/Edge Functions, TypeScript + Hono (Workers) o Deno
(Supabase Edge Functions) reutiliza el código y evita reescrituras costosas.
Go/Rust solo se justificarían si un endpoint concreto fuese CPU-bound extremo,
que no es el caso con 1 usuario.

---

## 6. Dominios, multiproveedor y reparto por proyecto

### 6.1 El problema del dominio

Hoy las URLs son `https://<proyecto>.vercel.app`. Esos subdominios son
propiedad de Vercel y **no se pueden apuntar a Cloudflare, Netlify, Railway ni
a un VPS**: si se migra, las URLs cambian a `*.workers.dev`, `*.pages.dev`,
`*.netlify.app` o a un dominio propio.

Para migrar sin romper enlaces/SEO/OAuth hace falta:

1. **Comprar un dominio propio** (~$11–12/año en Porkbun/Cloudflare Registrar;
   no es gratis, pero es el gasto mínimo que da independencia real) y apuntar
   DNS a Cloudflare → Workers/Pages o VPS. Con dominio propio también se puede
   hacer failover o poner Cloudflare delante.
2. **Si no hay ni $12 ahora:** usar temporalmente los subdominios gratuitos
   del proveedor elegido y actualizar todas las URLs hardcodeadas:
   `packages/utils/src/{emailBranding,contactSupport,siteStatus,seo,authSession,telemetry,csp}.ts`,
   `projects/*/website/src/app/robots.ts`, metadata de layouts, `downloads-registry.json`,
   `shared/templates/desktop-shell/*`, Supabase Auth redirect URLs, OAuth
   callbacks de Google/GitHub, Turnstile/CORS y `origin` del ingest de
   telemetría. Es trabajo de configuración, no de reescritura.

### 6.2 ¿Se puede repartir por proyecto o usar varios PaaS a la vez?

- **Técnicamente sí:** cada web es un proyecto Next.js independiente en el
  monorepo y comparte Supabase; se puede desplegar CiszukoAntony/CiszuNetwork
  en Cloudflare Pages/Workers, MuzicMania en Workers/Supabase Edge Functions y
  CiszuBot en Workers/Netlify, cada uno con su subdominio.
- **Pero no es lo más eficiente ahora:** cada proveedor tiene su propio
  dominio/subdominio, auth/CORS, límites y pipeline; los enlaces entre webs
  (`ciszunetwork.vercel.app`, `muzicmania.vercel.app`) habría que cambiarlos
  en todos lados. Un solo proveedor gratuito (Cloudflare) con todas las webs
  simplifica dominios, sesiones y mantenimiento. Si más adelante una web
  concreta (p. ej. MuzicMania) supera los límites de Workers Free, se mueve
  solo esa a Supabase Edge Functions o a otro free tier, sin partir el resto.
- **Vercel como “front door” de otros hostings:** con `*.vercel.app` no se
  puede; con dominio propio se podría usar Cloudflare delante de Vercel, pero
  si Vercel bloquea el team el origin sigue caído y su fair use comercial
  seguiría aplicando. No resuelve el problema de fondo.
- **Reparto recomendado si hay que decidir por proyecto:**
  | Web | Ruta recomendada sin dinero | Motivo |
  |---|---|---|
  | CiszukoAntony | Cloudflare Workers/Pages | Mayormente estático/portfolio; bajo riesgo |
  | CiszuNetwork | Cloudflare Workers/Pages | Landing/docs/foro; APIs ligeras |
  | CiszuBot | Cloudflare Workers/Pages | Landing/dashboard; puede usar Supabase para datos |
  | MuzicMania | Cloudflare Workers + Supabase Edge Functions | Más rutas dinámicas; aislar APIs pesadas |

---

## 7. Hobby block y cumplimiento legal

### 7.1 Por qué no se pueden crear cuentas nuevas

Evidencia oficial (Vercel, dic 2026):

- **Acceptable Use Policy §2:** prohíbe *“Circumvent Vercel's Fair Use
  Guidelines, rate limits, or security measures, including by using automation
  to interact with Vercel's website, create multiple accounts, extract data,
  submit requests or queries, or search requests”*. La violación permite
  suspensión/terminación inmediata (AUP §5).
- **Terms of Service §4:** *“You shall only use the Services under a Hobby plan
  for your personal or non-commercial use.”* El proyecto es comercial
  (Beatz, Premium, anuncios, donaciones, servicios); Hobby es riesgoso aunque
  no se supere la cuota.
- **Docs de planes:** cada cuenta tiene **un solo team Hobby**. Los teams Pro
  adicionales cuestan $20/mes cada uno.

Crear cuentas/equipos por proyecto o rotarlos para evadir el bloqueo es una
violación expresa y puede costar todas las cuentas. No se implementará.

### 7.2 Sistema Hobby block implementado

Se creó un kill switch de funciones comerciales **por web**, reversible, sin
borrar código ni datos:

- **Migraciones aplicadas:** `20261218000003_site_hobby_blocks.sql` y
  `20261218000004_site_hobby_services.sql` en Supabase:
  - `public.site_hobby_blocks (website PK, enabled bool, features jsonb, updated_by, updated_at)`
  - `public.site_hobby_history` (auditoría por acción/feature/actor)
  - RLS: lectura pública de solo lectura para `site_hobby_blocks`; histórico
    solo `service_role`; semilla **ON en las 4 webs** con todas las features
    bloqueadas.
- **Middleware servidor (las 4 webs):** lee la configuración con cache de 60 s
  y bloquea:
  - páginas → HTML 403 con la pantalla compartida “Función no disponible en
    modo Hobby”;
  - APIs → JSON 403 `{ error: 'hobby_blocked', feature }`.
- **Features y rutas bloqueadas:**

  | Feature | Rutas/APIs bloqueadas |
  |---|---|
  | `store` | `/shop`, `/api/shop/*`, `/api/creators/*`, `/api/economy/gift` |
  | `premium` | `/premium`, `/api/premium/*`, `/api/staff/premium`, `/dashboard/*/premium`, `/api/dashboard/*/premium` |
  | `billing` | `/profile/billing`, `/settings/billing`, `/billing`, `/api/payments/*`, `/api/billing/*`, `/api/economy/withdraw` |
  | `promo` | `/api/promo/*`, `/api/discounts/*` |
  | `ads` | `/api/ads/*` + AdsProvider / AdBlockerGuard / AdStatusNotice desactivados en cliente |
  | `donations` | `/donate`, `/donaciones`, `/api/economy/donate`, `/api/donations/*` |
  | `services` | `/services`, `/commissions` |

- **Cliente:** hook `useHobbyBlock` + `HobbyGate` en `@ciszu/ui`, endpoint
  público cacheable `/api/site-hobby` en las 4 webs; oculta BillingPanel,
  PromoCodeCard y anuncios según feature.
- **Devcon:** opción **HOBBY BLOCK (funciones comerciales)** en el menú
  principal y dentro de CONTROL DE SITIOS:
  - Resumen de las 4 webs (`hobby-status`);
  - Activar/desactivar por web (`hobby-on` / `hobby-off`);
  - Bloquear/permitir cada función por web (`hobby-block` / `hobby-unblock`);
  - `scripts/site-control.js` expone los mismos comandos con actor y auditoría.
- **Tiempo de efecto:** <=60 s (cache del middleware).
- **Advertencia legal:** el hobby block reduce la superficie comercial y
  permite operar como proyecto personal, pero **no garantiza** que Vercel
  acepte la calificación Hobby (sus términos son discrecionales). Para cero
  riesgo legal a largo plazo, migrar a Cloudflare/Supabase (sin restricción
  Hobby de Vercel) o pagar Pro si algún día se retoma la monetización.

---

## 8. Roadmap

### Fase 0 — Contención inmediata (ya hecho / <24 h)

- [x] `VERCEL_PAUSED=true` para parar reintentos.
- [x] Optimizaciones de caché, polling, bots y edgeGuard en las 4 webs
  (`f450531f`, `2e686369`).
- [x] Hobby block activo en las 4 webs + devcon + migraciones.
- [ ] Enviar solicitud de unpause a Soporte de Vercel (borrador en
  `VERCEL_USAGE_PLAN.md` §13.2); es gratis y no garantizado.
- [ ] Mantener las webs en modo Hobby (sin tienda/premium/pagos/ads) si Vercel
  las reactiva; no reanudar funciones comerciales en Hobby.

### Fase 1 — Preparación Cloudflare (1–3 días, $0)

1. Crear cuenta gratuita en Cloudflare (email; sin tarjeta).
2. Crear API token de Workers/Pages con permisos de edición de cuenta.
3. Ejecutar `npx vinext check` (ya hecho: 90–91% en las 4).
4. Hacer `vinext init` en una web piloto (CiszukoAntony), corregir
   `__dirname` de scripts (usar `import.meta.url`/`fileURLToPath`), alias de
   webpack → Vite y validar build local.
5. Configurar `wrangler`/`vinext` y desplegar a `*.workers.dev`; validar rutas
   estáticas, auth Supabase, APIs y hobby block.
6. Centralizar URLs por variable de entorno (`NEXT_PUBLIC_SITE_URL`) en lugar
   de `*.vercel.app` antes de desplegar las demás.

### Fase 2 — Migración progresiva de las 4 webs (1–2 semanas, $0)

1. Orden recomendado: CiszukoAntony → CiszuNetwork → CiszuBot → MuzicMania.
2. Por cada web: build vinext, desplegar preview, smoke test de home, login,
   settings, perfil, rutas bloqueadas por hobby block y APIs críticas.
3. En MuzicMania vigilar el límite de 10 ms CPU/invocación de Workers Free:
   - cachear APIs públicas en Cloudflare Cache API/CDN;
   - mover endpoints pesados (leaderboard, economía, chat/auth, badges) a
     Supabase Edge Functions Free si exceden CPU;
   - mantener assets estáticos en Workers Static Assets/Pages.
4. Actualizar enlaces internos, Supabase Auth redirect URLs, OAuth, Turnstile,
   CORS y telemetría a los nuevos subdominios (o al dominio propio si ya se
   compró).
5. Mantener Vercel solo como respaldo/código hasta que Cloudflare esté estable;
   no depender de `vercel.json`.

### Fase 3 — Consolidación (1–3 meses)

- Si se puede invertir ~$12/año: comprar dominio propio y apuntarlo a
  Cloudflare; configurar DNS/CDN/failover y usarlo en todas las webs.
- Si se puede invertir ~$5/mes más adelante: evaluar Cloudflare Workers Paid
  ($5/mes, 30 s CPU, millones de requests) o un VPS Hetzner/Oracle con
  Dokploy/Coolify para MuzicMania; no es necesario hoy.
- Observabilidad: revisar métricas semanalmente, alertas de uso, y volver a
  medir top rutas por CPU cuando haya servicio.
- Reevaluar hobby block: mantenerlo activo mientras se use un plan gratuito con
  cláusula no comercial; desactivar features por web solo si el hosting lo
  permite legalmente.

---

## 9. Decisiones pendientes de Ciszuko Antony

1. **¿Se intenta primero unpause con Soporte de Vercel?** (gratis, incierto;
   permite recuperar las URLs actuales mientras se prepara Cloudflare).
2. **¿Se crea cuenta gratuita de Cloudflare y se entrega token para migrar?**
   Sin cuenta/token no se puede desplegar; el código y el hobby block están
   listos.
3. **¿Se compra dominio propio cuando se pueda (~$12/año) o se aceptan
   subdominios gratuitos `*.workers.dev` temporalmente?**
4. **¿Se mantiene el hobby block activo en las 4 webs?** Recomendado mientras
   se use Vercel Hobby; reversible por devcon en cualquier momento.

---

## 10. Relacionados

- `VERCEL_USAGE_PLAN.md` — diagnóstico del bloqueo, runbook, opciones gratis.
- `ONLINE_SERVICES_SYSTEM.md`, `DOMAINS_SYSTEM.md`, `VPS_PLAN.md`.
- `DEV_CONSOLE_SYSTEM.md` — consola y killers switches.
- `FEATURE_FLAGS_SYSTEM.md` — flags del bot (no confundir con hobby block web).
- `PROJECTS_SYSTEM.md`, `STATUS_SYSTEM.md` — estado vivo.

---

_Última revisión: 18 dic 2026. Simulación basada en métricas reales del panel de Vercel del 17 dic 2026 (10 días de operación); no constituye medición post-despliegue. Hobby block activo en las 4 webs; `VERCEL_PAUSED=true`._
