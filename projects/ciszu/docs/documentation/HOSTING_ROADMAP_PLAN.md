# HOSTING_ROADMAP_PLAN — Informe, roadmap y simulación de métricas

**Versión:** 1.3
**Actualización:** 2027-01-02
**Identificador:** HOSTING_ROADMAP_PLAN
**Definición:** informe estratégico del bloqueo de Vercel Hobby en las 4 webs de Ciszu Network, simulación de métricas con los datos reales del panel, verificación de free tiers y requisitos de tarjeta (dic 2026), comparativa de plataformas, cobertura estimada por servicio, estrategia de dominios/multiproveedor, hobby block legal, decisión y roadmap de recuperación sin gastar dinero.

> **Estado actual (23 dic 2026):** el plan se ejecutó parcialmente y la arquitectura ya es multi-PaaS: **Cloudflare Workers + `vinext`** (piloto CiszukoAntony desplegado), **Cloudflare Pages `ciszu-facade`** como fachada gratuita **FreeDomain.one/DNSExit** (`ciszu.run.place`, `ciszu.work.gd`, `ciszu.linkpc.net` + CNAME pendientes), **`ciszu.com`/`network.ciszu.com`** planificados y **Vercel pausado como respaldo** (`VERCEL_PAUSED=true`). **Netlify** quedó registrado como PaaS por debajo de Vercel en el sistema de routing (`domain > facade > cf > vercel > netlify`), deshabilitado hasta desplegar los sitios `*.netlify.app`; el sistema de routing dinámico/manual vive en `SITE_ROUTING_SYSTEM.md`. Las métricas de este informe corresponden al periodo Vercel previo a la migración.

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
5. **Verificación de free tiers (18 dic 2026):** varias plataformas son
   realmente gratis sin tarjeta, pero **casi ninguna sirve como principal para
   las 4 webs a la vez**:
   - **Cloudflare Workers/Pages Free:** gratis, sin tarjeta para Workers/Pages
     (R2, Workers Paid y Zero Trust sí piden método de pago); assets estáticos
     gratis/ilimitados, 100K req/día, 10 ms CPU/invocación. Único candidato
     serio como hosting principal $0.
   - **AWS Amplify Basic:** $0 con registro social sin tarjeta, pero la cuenta
     AWS Free expira a los 6 meses y el plan da solo 5 vCPU-h/mes (incluye
     builds); sirve como puente temporal para 1 web, no para las 4.
   - **Railway Free:** $0 sin tarjeta ($5 crédito/mes), pero 1 proyecto con
     hasta 3 servicios y los contenedores duermen; no encaja con 4 webs.
   - **Render Free:** $0 sin tarjeta, pero solo 5 GB/mes de bandwidth en el
     workspace Hobby y los servicios duermen 15 min; insuficiente para el
     tráfico actual (~12.6 GB/mes).
   - **Netlify Free:** $0 sin tarjeta, 300 créditos/mes con límite duro;
     insuficiente para las 4 webs (solo tráfico ya consume ~504 créditos).
   - **Upsun:** solo 15 días de trial sin tarjeta; después exige método de pago
     y no tiene plan gratuito permanente.
   - **Vercel Hobby:** $0 sin tarjeta, pero personal/no comercial, bloqueado
     por fair use y sin auto-resume.
6. **Decisión:** migrar las 4 webs a **Cloudflare Workers Free + Static Assets**
   con `vinext` (piloto CiszukoAntony; fallback OpenNext Cloudflare si algún
   gap bloquea), manteniendo **Supabase** como backend de datos/auth/storage y
   moviendo solo las APIs pesadas a **Supabase Edge Functions Free**
   (500K inv/mes). No crear cuentas ni equipos adicionales para evadir límites.
   AWS Amplify Basic queda como puente de 6 meses solo si Cloudflare vuelve a
   exigir tarjeta y no se puede resolver con soporte; no como destino final.
7. La decisión de mayor impacto a futuro es dejar de depender de `*.vercel.app`:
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

Datos oficiales verificados el 18 dic 2026 (ver §5.1 para fuentes y letra
pequeña):

| Plataforma | Cuota gratis real | Tarjeta | Cálculo con tráfico proyectado 30d | Veredicto |
|---|---|---|---|---|
| **Vercel Hobby** | 4 h CPU, 1M inv, 10 GB FOT, 1M CDN | No | 14.9 h, 2.08M, 19.38 GB, 1.257M | **No** sin recorte ≥73% CPU; además bloqueado y solo no comercial |
| **Cloudflare Workers Free** | 100K req/día (~3M/mes) compartidas, 10 ms CPU/inv, assets estáticos gratis/ilimitados; KV/D1/Hyperdrive con límites diarios | No para Workers/Pages; sí para R2, Workers Paid y Zero Trust | 69.3K inv/día (69% de 100K/día); CPU media actual 25.8 ms/inv | **Sí para requests** (con margen justo); **CPU 10 ms es el límite crítico**. Assets estáticos no cuentan. Requiere estáticos por workers assets, caché/ISR y APIs pesadas en Supabase Edge Functions. |
| **Supabase Free (actual) + Edge Functions** | 500K Edge inv/mes; DB 500 MB; 2 proyectos activos; 5 GB egress + 5 GB cached egress; 50K MAU; pausa tras 1 semana de inactividad | No | 2.08M inv/mes totales; 500K = 24% del total | **Backend de datos/auth/storage para las 4 webs** (API requests ilimitadas vía PostgREST/Auth/Storage); Edge Functions solo para endpoints pesados, no para todo. |
| **AWS Amplify Basic** | $0/mes: 5 vCPU-h compute (incluye builds), 400 GB-h RAM, 1M CDN req, 100 GB data transfer, 25 apps, 2 envs/app, 2 backends, 1 GB DB/backend | No con registro social; cuenta AWS Free expira a 6 meses | 14.9 h CPU actual vs 5 vCPU-h; con recorte agresivo (~85%) quedaría ~2.2 h, pero compite con builds de 4 webs | **No para las 4**; posible puente de 6 meses para 1 web ligera (CiszukoAntony). |
| **Netlify Free (créditos)** | 300 créditos/mes hard limit: deploy 15, bandwidth 20/GB, requests 2/10K, server compute 3/GB-h, functions 10/GB-h | No (solo Personal/Pro exigen método de pago) | 12.63 GB → 253 créditos; 1.257M req → 251 créditos = **504 créditos** antes de compute/deploys | **No como principal**; solo respaldo para 1 web si se recorta mucho. |
| **Render Free** | 750 instance-h/mes, 0.1 CPU/512 MB, sleep 15 min (despierta ~1 min), 5 GB bandwidth/mes en Hobby; Postgres free expira a 30 días | No | 12.63 GB/mes > 5 GB; sin método de pago suspende todos los servicios free el resto del mes | **No viable** para las 4; cold start ~1 min y suspensión por bandwidth. |
| **Railway Free** | $0/mes con $5 crédito/mes; 1 proyecto con hasta 3 servicios (1 vCPU/0.5 GB c/u); contenedores duermen 5–10 min; static websites gratis/ilimitados; sin dominio propio en contenedores | No | $5/mes alcanza ~0.25 vCPU o ~0.5 GB RAM 24/7; 1 proyecto/3 servicios no cubre 4 apps Next.js | **No para las 4 webs**; útil a lo sumo para 1 bot/API pequeño. |
| **Upsun** | Solo trial 15 días; 1 proyecto, 2 entornos; luego First Project Incentive $19/mes cubre project fee + user license, pero recursos se cobran aparte | No en trial; sí después | 15 días y luego suspensión sin método de pago | **No** como opción $0 permanente; solo prueba/staging temporal. |
| **Fly.io** | $1 crédito único sin tarjeta (expira en 7 días) y machines se apagan a los 5 min; $5/mes solo con tarjeta | Sí para el plan mensual | Sin tarjeta no hay uso continuo | **Descartado** sin tarjeta. |

**Nota sobre Cloudflare Workers Free y CPU:** los 100K req/día son suficientes
para el volumen proyectado, pero el límite de **10 ms de CPU por invocación**
es el punto crítico: el runtime Next.js/vinext y las routes con Supabase pueden
superarlo. El plan es servir estáticos por assets CDN (gratis/ilimitados) y
mover las rutas dinámicas más pesadas a Supabase Edge Functions (Deno/TS,
500K/mes) o reducirlas; si en la práctica se supera, Cloudflare Workers Paid
cuesta $5/mes (no disponible ahora).

---

## 5. Comparativa de plataformas, tarjeta y uso real

La columna **Cobertura potencial** es una estimación de qué porcentaje del
workload de las 4 webs cabría en el plan gratuito con el tráfico proyectado de
§2.2; **Uso previsto** es lo que asignaría el plan final. No son mediciones
post-despliegue y las alternativas no se suman entre sí.

| Plataforma | Coste real | ¿Tarjeta? | Límite/catch principal | Cobertura potencial | Uso previsto | Veredicto |
|---|---|---|---|---|---|---|
| **Vercel Hobby** | $0 | No | 4 h CPU, 1M inv, 10 GB FOT; pausa fair use; solo personal/no comercial; 1 team Hobby/cuenta; sin auto-resume | 0% hoy (bloqueado); 10–25% si se despausa y solo queda 1 web no comercial | 0% | **No primario**; fallback solo si soporte despausa y se mantiene hobby block |
| **Vercel Pro** | $20/mes + uso | Sí | Cuesta dinero | 100% | 0% | Descartado por presupuesto; opción futura |
| **Cloudflare Workers/Pages Free + vinext** | $0 | No para Workers/Pages; sí R2/Workers Paid/Zero Trust | 100K req/día compartidas; 10 ms CPU/invocación; assets estáticos gratis/ilimitados; `vinext` en beta, check 90–91% en las 4 webs | **75–85%** (estáticos + SSR/API ligera); 100% solo si todas las rutas dinámicas caben en 10 ms CPU | **75–85%** del workload web | **Primario**; usar Workers + Static Assets (no Pages para SSR nuevo) |
| **Supabase Free (ya en uso) + Edge Functions** | $0 | No | 500K Edge inv/mes; 500 MB DB; 5 GB egress (+5 GB cached); pausa tras 1 semana de inactividad | 100% de datos/auth/storage; 15–25% del cómputo dinámico (500K/2.08M inv) | **Backend 100% + 15–25% APIs pesadas** | **Complemento obligatorio** de Cloudflare |
| **AWS Amplify Basic** | $0/mes en Basic | No con registro social; después tarjeta para cuenta Paid | 5 vCPU-h/mes (incluye builds), 400 GB-h RAM, 1M CDN req, 100 GB transfer; cuenta AWS Free expira a 6 meses; uso de evaluación, no datos sensibles | 10–25% (1 web ligera) por 6 meses; 0% permanente sin tarjeta | 0% (fallback de 6 meses) | **Puente temporal**, no destino |
| **Netlify Free** | $0/mes | No (solo Personal/Pro exigen pago) | 300 créditos/mes hard limit; 20/GB, 2/10K req, 15/deploy, 3–10/GB-h compute; todo el team se pausa al agotar | 10–20% (1 web pequeña) si se recorta mucho; hoy solo tráfico ya son ~504 créditos | 0% | **Respaldo puntual**, no principal |
| **Railway Free** | $0/mes ($5 crédito/mes) | No | 1 proyecto/3 servicios; 1 vCPU/0.5 GB; contenedores duermen 5–10 min; sin dominio custom en contenedores; sin cron/región en Free | 5–15% (1 bot/API pequeña o static website) | 0% | **No sirve para las 4 webs** |
| **Render Free** | $0/mes | No | 750 instance-h/mes; 0.1 CPU/512 MB; sleep 15 min y despierta ~1 min; 5 GB bandwidth/mes; sin pago suspende todo el free el resto del mes | 0–10% (1 static/staging muy ligero) | 0% | **No viable** para las 4 |
| **Upsun** | Trial 15 días; luego pago | No en trial; sí después | 1 proyecto/2 entornos; sin plan gratuito permanente; First Project Incentive ($19/mes) cubre project fee + user license, recursos aparte | 0% permanente; <10% temporal (15 días) | 0% | **No viable** como $0 sostenible |
| **Fly.io** | $1 único sin tarjeta; luego $5/mes con tarjeta | Sí para uso mensual | Sin tarjeta: $1 expira en 7 días y las machines se apagan a los 5 min; con tarjeta $5/mes | 0% sin tarjeta | 0% | **Descartado** |
| **Coolify / Dokploy en VPS** | ~$4–6/mes (Oracle Free requiere tarjeta/cupo) | Normalmente sí | Administración, backups, seguridad; coste fijo | 100% si se paga | 0% | Opción futura si hay $5/mes |
| **PC propio + Cloudflare Tunnel** | $0 | No | Depende de que el PC esté encendido y con red | Solo emergencia | 0% | Último recurso |

**Lenguaje:** no cambiar Next.js/TypeScript en el frontend. Para las APIs que
se muevan a Workers/Edge Functions, TypeScript + Hono (Workers) o Deno
(Supabase Edge Functions) reutiliza el código y evita reescrituras costosas.
Go/Rust solo se justificarían si un endpoint concreto fuese CPU-bound extremo,
que no es el caso con 1 usuario.

### 5.1 Verificación de tarjeta y letra pequeña (18 dic 2026)

- **Cloudflare:** la documentación y la página de producto de Workers/Pages
  dicen *“no credit card required”* para el plan Free; el límite de Workers
  Free es 100K req/día, 10 ms CPU/inv y assets estáticos gratis/ilimitados
  ([pricing](https://developers.cloudflare.com/workers/platform/pricing/),
  [limits](https://developers.cloudflare.com/workers/platform/limits/),
  [Pages](https://www.cloudflare.com/products/pages/)). **R2** sí requiere
  completar checkout de suscripción con método de pago aunque tenga 10 GB
  gratis ([R2 get started](https://developers.cloudflare.com/r2/get-started/)),
  **Workers Paid** cuesta $5/mes y **Zero Trust Free** puede pedir método de
  pago en el checkout. Si el formulario pide tarjeta al crear Pages/Workers,
  revisar que no se haya activado R2/Workers Paid/Zero Trust; si persiste, es
  una verificación antifraude de la cuenta, no un requisito documentado del
  plan Free. No usar tarjeta prestada ni crear cuentas adicionales; escalar a
  soporte o usar el fallback de 6 meses.
- **Cloudflare y uso comercial:** los términos no tienen cláusula de uso no
  comercial para Free, pero prohíben *“process or collect personal or business
  credit card information on any web property that is receiving Free Services”*
  ([Terms §2.2.1(h)](https://www.cloudflare.com/terms/)). Con el hobby block
  activo no hay cobro/card data en las webs; si algún día se reactiva
  facturación con tarjeta, evaluar Workers Paid o mover pagos a otro dominio.
- **AWS Amplify:** el anuncio oficial del 30 nov 2026 confirma Basic $0/mes,
  hasta 25 apps/2 backends y registro con cuenta social **sin tarjeta**
  ([What's New](https://aws.amazon.com/about-aws/whats-new/2026/11/reintroducing-aws-amplify-for-web-apps/),
  [pricing](https://aws.amazon.com/amplify/pricing/)). Límites: 5 vCPU-h/mes
  incluyendo builds, 400 GB-h RAM, 1M CDN requests, 100 GB transfer; al
  exceder, el recurso se pausa y no cobra. **Letra pequeña:** la cuenta nueva
  de AWS está en *Free Plan* y expira a los 6 meses o al agotar créditos; para
  seguir hay que pasar a *Paid Plan* (tarjeta) en 90 días o AWS borra recursos
  ([AWS Free Tier Terms](https://aws.amazon.com/free/terms/)). Además, los
  términos dicen que Free Plan es para evaluación y no para datos sensibles.
- **Railway:** [Free plan](https://docs.railway.com/pricing/free-plan): $0/mes,
  $5 de uso mensual, sin tarjeta; 1 proyecto con hasta 3 servicios (1 vCPU,
  0.5 GB RAM cada uno); los contenedores duermen a los 5–10 min sin tráfico
  saliente; sitios estáticos gratis/ilimitados; el trial de 30 días da $5
  únicos y luego se pasa a Free o Hobby ($5/mes).
- **Render:** [Free](https://render.com/docs/free): sin tarjeta; 750
  instance-h/mes por workspace; web services duermen a los 15 min y tardan
  ~1 min en despertar; 5 GB/mes de bandwidth en Hobby; si se excede sin método
  de pago, Render suspende todos los servicios free hasta el siguiente mes.
- **Netlify:** [Free](https://www.netlify.com/pricing/): $0, 300 créditos/mes
  con límite duro; deploy 15, bandwidth 20/GB, requests 2/10K, server compute
  3/GB-h, functions 10/GB-h; si se agotan, todos los proyectos del team se
  pausan. La FAQ de pagos solo exige método de pago a Personal/Pro, no a Free.
- **Upsun:** [trial](https://developer.upsun.com/docs/glossary): 15 días sin
  tarjeta, 1 proyecto y 2 entornos; al terminar sin método de pago se suspende
  y los proyectos con código se borran a los 5 días; el First Project
  Incentive ($19/mes) cubre project fee + user license, no los recursos.
- **Vercel:** [Hobby](https://vercel.com/docs/plans/hobby) es $0 sin tarjeta;
  [Terms §4](https://vercel.com/legal/terms#hobby-plan) limita a uso personal
  o no comercial; [AUP §2](https://vercel.com/legal/acceptable-use-policy)
  prohíbe crear múltiples cuentas para evadir fair use; un Hobby pausado no se
  reanuda solo al terminar el plazo.
- **Supabase:** [Free](https://supabase.com/pricing): 500K Edge Function
  invocaciones/mes, API requests ilimitadas, 500 MB DB, 5 GB egress + 5 GB
  cached egress, 50K MAU, 2 proyectos activos; los proyectos free se pausan
  tras 1 semana de inactividad.

### 5.2 Cómo se combinarían y porcentaje real de uso

- **Combinación principal (100% del proyecto):**
  - **Cloudflare Workers Free + Static Assets (75–85%):** frontend de las 4
    webs, assets estáticos, SSR ligero, middleware/hobby block y APIs ligeras
    cacheadas. Piloto: CiszukoAntony; luego CiszuNetwork, CiszuBot y MuzicMania.
  - **Supabase (100% backend + 15–25% del cómputo dinámico):** Postgres,
    Auth, Storage, Realtime y Edge Functions Free (500K inv/mes) para las APIs
    que superen los 10 ms CPU de Workers o que sean más baratas de ejecutar
    cerca de la base de datos.
  - **Hobby block:** se mantiene activo hasta validar hosting y decisión
    comercial; Cloudflare Free permite uso comercial, pero no procesar datos de
    tarjeta en propiedades Free.
- **No se combinarían en el plan final:** AWS Amplify Basic (solo puente),
  Netlify Free (respaldo de 1 web), Railway Free (bot/API suelto), Render Free
  (descartado), Upsun (trial), Vercel Hobby (solo fallback) y Fly.io.
- **Si Cloudflare vuelve a pedir tarjeta y soporte no lo resuelve:** el puente
  realista es **AWS Amplify Basic** con **solo CiszukoAntony** durante los 6
  meses de cuenta Free, manteniendo Supabase y el hobby block; las otras 3
  webs quedan sin host $0 equivalente hasta resolver Cloudflare (Netlify/Railway
  no aguantan las 4). Esto refuerza que la prioridad es resolver el signup
  Free de Cloudflare, no repartir las webs entre 4 proveedores.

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
  | CiszukoAntony | Cloudflare Workers + Static Assets | Mayormente estático/portfolio; bajo riesgo |
  | CiszuNetwork | Cloudflare Workers + Static Assets | Landing/docs/foro; APIs ligeras |
  | CiszuBot | Cloudflare Workers + Static Assets | Landing/dashboard; puede usar Supabase para datos |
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

1. Crear cuenta gratuita en Cloudflare desde el flujo **Workers & Pages**
   (email/GitHub; sin tarjeta) y verificar que no se active R2, Workers Paid ni
   Zero Trust. Si el flujo pide tarjeta, no ingresarla: probar en una sesión
   limpia, revisar suscripciones activas y escalar a soporte; si no se
   resuelve, activar el fallback de §5.2 (AWS Amplify Basic, solo
   CiszukoAntony, 6 meses).
2. Crear API token con plantilla **Edit Cloudflare Workers** (o `wrangler
   login`) y guardar account ID en `.env.local` (nunca en el repo).
3. Ejecutar `npx vinext check` (ya hecho: 90–91% en las 4) y revisar los
   issues reales (`__dirname` en configs/scripts, alias webpack, imágenes,
   sourcemaps Sentry).
4. Hacer `vinext init --platform=cloudflare` en una web piloto
   (CiszukoAntony). Si un gap de `vinext` bloquea el build o una ruta crítica,
   usar **OpenNext Cloudflare** como fallback para esa web (más maduro para
   Next.js 15; el límite de 10 ms CPU de Workers Free se mantiene).
5. Configurar `cloudflare.config.ts`/`wrangler`, desplegar a `*.workers.dev` y
   validar estáticos, auth Supabase, APIs, middleware/hobby block y headers de
   seguridad. Medir CPU/requests diarios desde el dashboard de Workers.
6. Centralizar URLs por variable de entorno (`NEXT_PUBLIC_SITE_URL`) en lugar
   de `*.vercel.app` antes de desplegar las demás.

### Fase 2 — Migración progresiva de las 4 webs (1–2 semanas, $0)

1. Orden recomendado: CiszukoAntony → CiszuNetwork → CiszuBot → MuzicMania.
2. Por cada web: build vinext (u OpenNext si aplica), desplegar preview,
   smoke test de home, login, settings, perfil, rutas bloqueadas por hobby
   block y APIs críticas.
3. En MuzicMania vigilar el límite de 10 ms CPU/invocación de Workers Free:
   - cachear APIs públicas en Cloudflare Cache API/CDN y usar ISR/caché de
     Workers;
   - mover endpoints pesados (leaderboard, economía, chat/auth, badges) a
     Supabase Edge Functions Free si exceden CPU o si conviene ejecutarlos
     cerca de Postgres;
   - mantener assets estáticos en Workers Static Assets (gratis/ilimitados).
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

## 9. Decisión recomendada y decisiones pendientes de Ciszuko Antony

### 9.1 Decisión

1. **Hosting principal:** Cloudflare Workers Free + Static Assets para las 4
   webs, con `vinext` como primera opción (piloto CiszukoAntony) y OpenNext
   Cloudflare como fallback por web si `vinext` falla. Es el único plan $0
   sin tarjeta con capacidad real para las 4 webs; el riesgo principal es el
   límite de 10 ms CPU/invocación, que se gestiona con assets estáticos,
   caché/ISR y Supabase Edge Functions.
2. **Backend:** mantener Supabase Free para Postgres/Auth/Storage/Realtime y
   usar Supabase Edge Functions Free (500K inv/mes) solo para APIs pesadas o
   cercanas a la base de datos.
3. **Legalidad:** no crear cuentas/equipos adicionales en Vercel, Cloudflare
   ni otros para evadir límites. Mantener el hobby block activo hasta que el
   hosting esté validado; Cloudflare Free permite uso comercial, pero no
   procesar datos de tarjeta en propiedades Free.
4. **Fallback sin tarjeta:** si Cloudflare sigue pidiendo tarjeta y soporte no
   lo resuelve, usar **AWS Amplify Basic** (registro social sin tarjeta) solo
   para CiszukoAntony durante los 6 meses de cuenta Free, y seguir intentando
   resolver Cloudflare. No intentar las 4 webs en Amplify Basic, Netlify Free,
   Render Free, Railway Free ni Upsun: sus límites no alcanzan.
5. **Dominio:** mientras no haya presupuesto, aceptar `*.workers.dev`
   temporalmente y centralizar las URLs; cuando se pueda (~$12/año), comprar
   dominio propio y apuntarlo a Cloudflare para recuperar independencia y
   habilitar failover/SEO.
6. **Vercel:** no es el plan; solo se envía la solicitud de unpause a soporte
   como gesto gratuito por si recupera las URLs actuales. Si Vercel despausa,
   no volver a poner las 4 webs comerciales en Hobby: mantener hobby block y
   usar solo como respaldo/preview.

### 9.2 Pendientes que dependen de Ciszuko Antony

1. **¿Se intenta primero unpause con Soporte de Vercel?** (gratis, incierto;
   permite recuperar las URLs actuales mientras se prepara Cloudflare).
2. **¿Se crea cuenta gratuita de Cloudflare y se entrega token para migrar?**
   Sin cuenta/token no se puede desplegar; el código y el hobby block están
   listos. Si el signup pide tarjeta, confirmar en qué paso ocurre (Workers &
   Pages, R2, Zero Trust, billing profile) para diagnosticar sin ingresar
   datos de pago.
3. **¿Se compra dominio propio cuando se pueda (~$12/año) o se aceptan
   subdominios gratuitos `*.workers.dev` temporalmente?**
4. **¿Se mantiene el hobby block activo en las 4 webs?** Recomendado mientras
   se use un hosting gratuito con cláusula no comercial o no se haya validado
   el nuevo; reversible por devcon en cualquier momento.

---

## 10. Relacionados

- `VERCEL_USAGE_PLAN.md` — diagnóstico del bloqueo, runbook, opciones gratis.
- `ONLINE_SERVICES_SYSTEM.md`, `DOMAINS_SYSTEM.md`, `VPS_PLAN.md`.
- `DEV_CONSOLE_SYSTEM.md` — consola y killers switches.
- `FEATURE_FLAGS_SYSTEM.md` — flags del bot (no confundir con hobby block web).
- `PROJECTS_SYSTEM.md`, `STATUS_SYSTEM.md` — estado vivo.

---

_Última revisión: 18 dic 2026 (v1.1). Simulación basada en métricas reales del panel de Vercel del 17 dic 2026 (10 días de operación); no constituye medición post-despliegue. Free tiers, tarjeta y límites verificados contra documentación oficial el 18 dic 2026; los porcentajes de cobertura son estimaciones de workload, no mediciones. Hobby block activo en las 4 webs; `VERCEL_PAUSED=true`._

_Última revisión: 2027-01-02._
