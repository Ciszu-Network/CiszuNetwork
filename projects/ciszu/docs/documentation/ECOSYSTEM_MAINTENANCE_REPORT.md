# ECOSYSTEM_MAINTENANCE_REPORT — Mantenimiento, Vercel y relanzamiento

**Versión:** 1.0.0
**Actualización:** 2027-01-02
**Identificador:** CZ-MNT-2026-12
**Definición:** diagnóstico del estado real del ecosistema antes del relanzamiento en Vercel, optimizaciones aplicadas, riesgos por límites del plan Hobby, runbook del 7 de diciembre y recordatorios de Top.gg y PyPI.

---

## 1. Resumen ejecutivo

- Vercel desbloquea las cuatro webs el **7 de diciembre de 2026**. La variable `VERCEL_PAUSED` sigue en `true` y debe cambiarse a `false` antes de desplegar.
- La causa de la pausa no fue un único pico: fue la suma de **Fluid Active CPU**, **ISR Writes (270K/200K)** y **Build Time (102h/100h)** durante 30 días.
- El mayor desperdicio de ISR estaba en **67 páginas `/changelog/[id]` con `revalidate = 3600`** y en **`/api/changelogs` con 60 s**. Con los cambios aplicados, las escrituras bajan de ~48.000 a ~2.000 al mes por región (24× menos).
- Sentry pasa de muestrear el 100 % de trazas y replays a 10 %, y la telemetría web se envía por lotes cada 5 minutos. Ninguna característica se elimina.
- Dependencias auditadas sin vulnerabilidades abiertas; el único aviso restante (`rsa`, medio) se elimina del grafo al compilar `sea-orm` solo con SQLite.
- Páginas legales, changelogs y documentación de las cuatro webs quedan fechados en diciembre de 2026 y sincronizados.
- Launcher **2.6.0** preparado con changelog interno actualizado y paridad Windows/Linux.
- Top.gg: el rechazo fue por la web caída; el código ya acepta firmas v1, no descarta votos legítimos y acredita la recompensa en un guild real del votante. Reaplicar **después** de 48 h de estabilidad.
- ciszupy: versión **0.1.1** lista (metadatos, licencia MIT, workflow restringido a tags `ciszupy-v*` y `skip-existing`). Publicar con el release `ciszupy-v0.1.1`.

---

## 2. Estado real del ecosistema

### 2.1 Vercel

| Elemento | Estado |
| --- | --- |
| Cuenta | `ciszukoantony` (plan Hobby), sin bloqueo de usuario (`softBlock: null`) |
| Proyectos | 4: `ciszunetworkpage`, `ciszukoantonypage`, `muzicmania`, `ciszubot` |
| Runtime | Node.js 24.x en los cuatro |
| Región de funciones | `iad1` (Washington) |
| Integración Git | **Desactivada** (`link: none`): los deploys solo ocurren por GitHub Actions |
| `VERCEL_PAUSED` | `true` (repo variable) |
| Último deploy de producción | 7 de noviembre de 2026 |
| Pausa | Fair use; desbloqueo el 7 de diciembre de 2026 |

### 2.2 Consumo actual (con la web pausada)

| Métrica | Uso | Límite | Margen |
| --- | --- | --- | --- |
| Fluid Active CPU | 9m 20s | 4 h | 96 % |
| Fluid Provisioned Memory | 0.70 GB-Hrs | 360 GB-Hrs | 99 % |
| ISR Writes | 6K | 200K | 97 % |
| ISR Reads | 10K | 1M | 99 % |
| Function Invocations | 3K | 1M | 99.7 % |
| CDN Requests | 5.2K | 1M | 99.5 % |
| Fast Data Transfer | 449.48 MB | 100 GB | 99.6 % |
| Fast Origin Transfer | 153.06 MB | 10 GB | 98.5 % |
| Functions Storage | 666.35 MB | 10 GB | 93 % |
| Deployment Storage | 489.37 MB | 10 GB | 95 % |

Los valores son bajos porque no hay tráfico. La referencia real es el mes que provocó la pausa: **6h 45m de CPU (límite 4h)**, **270K ISR Writes (límite 200K)** y **102h de build (límite 100h)**.

---

## 3. Diagnóstico de consumo y causas

1. **ISR de changelogs**: 18 (ciszu) + 15 (antony) + 22 (muzicmania) + 12 (ciszubot) = 67 rutas con `revalidate = 3600`. Son 1.608 revalidaciones/día = 48.240/mes por región. Las páginas ya están horneadas y el contenido vivo llega por cliente, así que 24 h es suficiente.
2. **`/api/changelogs` a 60 s**: 1.440 revalidaciones/día = 43.200/mes por región. El launcher no necesita precisión al minuto.
3. **Builds**: cada push a `main` con cambios en `packages/**` o `shared/**` dispara hasta cuatro builds completos. `ensure-deploys.yml` reintenta cada hora los deploys fallidos.
4. **CPU de funciones**: telemetría cada 60 s por sesión (especialmente en `/play`), notificaciones cada 30 s, polling del multijugador (10 s/5 s) con consultas N+1, Sentry al 100 % y `fetch` de analítica en cada pageview.
5. **Almacenamiento**: 489 MB de deployments y 666 MB de funciones; los deployments antiguos no se purgan. Los binarios de descarga de MuzicMania (315 MB locales) no estaban excluidos de `.vercelignore` para deploys locales.

---

## 4. Optimizaciones aplicadas

| Cambio | Archivos | Efecto |
| --- | --- | --- |
| ISR de changelogs 3600 → 86400 | `projects/*/website/src/app/changelog/[id]/page.tsx` (4) | ~24× menos ISR writes |
| `/api/changelogs` 60 → 300 s (data cache y `s-maxage`) | `projects/ciszugames/muzicmania/website/src/app/api/changelogs/route.ts` | ~5× menos revalidaciones |
| Telemetría por lotes (hasta 50 eventos, flush cada 5 min y al ocultar/cerrar) | `packages/ui/src/TelemetryTracker.tsx` | ~80 % menos invocaciones del endpoint |
| Analítica de usuario solo con sesión | `packages/ui/src/GoogleScripts.tsx` | elimina una invocación por pageview anónimo |
| Notificaciones: polling 30 → 120 s y pausa en pestaña oculta | `projects/ciszugames/muzicmania/website/src/components/layout/NotificationBell.tsx` | 75 % menos llamadas y menos carga en Supabase |
| Sentry: trazas y replays 100 % → 10 % | `sentry.server.config.ts`, `sentry.edge.config.ts`, `instrumentation-client.ts` (12 archivos) | menos CPU y cuota de Sentry |
| `.vercelignore` excluye descargas locales, `.AppImage/.deb/.rpm` y `clones/` | `.vercelignore` | evita subir cientos de MB por deploy local |
| `sea-orm` solo con SQLite (`default-features = false`) | `launcher/src-tauri/Cargo.toml` | elimina `sqlx-mysql` y `rsa` del grafo |

---

## 5. Optimizaciones recomendadas (no aplicadas aún)

1. **Páginas SSR por `cookies()`** (9 rutas: credits, terms, policy, faq, services en ciszu; credits, policy, faq en ciszubot): renderizar idioma base y dejar que `LangSync` corrija en cliente. Requiere probar el cambio de idioma en esas páginas.
2. **Realtime en notificaciones y multijugador** con Supabase en lugar de polling; el proyecto ya usa Realtime en el lobby.
3. **Multijugador sin N+1**: una consulta de jugadores y otra de perfiles por lote en `api/multiplayer/rooms`.
4. **Imágenes locales pesadas** (portadas PNG de Antony 1,84 MB; ACTA duplicado) a WebP/AVIF en CDN.
5. **Turbo Remote Cache** para reutilizar builds entre las cuatro apps en CI.
6. **Purga de deployments antiguos** en Vercel (los 15 actuales; conservar el de producción y uno de rollback por proyecto).
7. **Runners self-hosted** para CI: `PREFERRED_RUNNER` está en `ubuntu-latest`, así que se consumen minutos de GitHub en cada push.

---

## 6. Escenarios y riesgos del relanzamiento

| Escenario | Síntoma | Mitigación |
| --- | --- | --- |
| Uso normal (< 40 % de límites) | Todo estable | Mantener cadencia de deploys y revisar métricas semanalmente |
| Pico de CPU por tráfico | Fluid CPU se acerca a 4 h | Reducir polling, activar Realtime, revisar endpoints más invocados |
| ISR alto por cambios frecuentes | Writes > 150K | Subir `revalidate` o pasar páginas a estáticas |
| Build Time alto | > 80 h | Desplegar solo por release, usar caché remota, evitar rebuilds de `packages/**` innecesarios |
| Segundo bloqueo fair use | HTTP 402 en las cuatro webs | Pausar deploys, migrar MuzicMania a VPS o abrir segunda cuenta Hobby para separar cargas |
| Migración definitiva | Coste o límites insostenibles | VPS propio (plan existente), Cloudflare Pages para estáticas, Supabase para datos |

**Regla operativa propuesta:** ningún push a `main` debe desplegar por inercia. Los deploys se lanzan manualmente (`workflow_dispatch`) tras verificar CI; como máximo un deploy por web y día salvo hotfix.

---

## 7. Runbook del 7 de diciembre

**Ejecutado el 7 dic 2026**: desbloqueo a las 12:30, `VERCEL_PAUSED=false`, cuatro deploys de producción en verde y smoke tests 200. Antony tardó ~20 min por cola de build; el resto entre 8 y 15 min.

1. Confirmar en el dashboard que la pausa terminó (sin HTTP 402).
2. `gh variable set VERCEL_PAUSED --body false`.
3. Desplegar en este orden y esperar `READY` entre cada uno:
   - `gh workflow run deploy-ciszunetwork-website.yml -f environment=production`
   - `gh workflow run deploy-ciszukoantony-website.yml -f environment=production`
   - `gh workflow run deploy-muzicmania-website.yml -f environment=production`
   - `gh workflow run deploy-ciszubot-website.yml -f environment=production`
4. Smoke test por web: `/`, `/changelog`, `/documentation`, `/terms`, `/policy`, login y una API pública.
5. MuzicMania: `/play`, `/downloads`, `/api/changelogs?limit=3` y descarga del instalador 2.6.0.
6. CiszuBot: `/dashboard`, callback OAuth de Discord, `/privacy` y `/terms`.
7. Monitorizar 48 h: uso de Vercel, Sentry, uptime y logs. Si todo está estable, reaplicar Top.gg.
8. Registrar el resultado en `STATUS_SYSTEM.md` y `PROJECTS_SYSTEM.md`.

---

## 8. Mantenimiento realizado

- **Repositorio**: `node_modules` reinstalado de forma nativa en Windows (los symlinks creados por Linux no eran legibles desde Node en Windows). Se conserva una copia en `.opencode/temp/opencode-go/nm-linux` para limpieza diferida.
- **Dependencias JS**: `cross-spawn` 7.1.1, `glob` 14.0.6, `minimatch` 11.0.10, `tar` 8.0.5, `ws` 8.23.1, `terser` 5.51.4; `pnpm audit` y `pnpm audit --prod` sin vulnerabilidades.
- **Rust**: `cookie` 0.18.3; `sea-orm` sin MySQL/SQLite; `rsa` fuera del grafo.
- **Legal**: fechas y versión `2026.12` en terms/policy/license de ciszu, policy/policies/license de antony, terms/privacy/policy/license de ciszubot y terms/policy/license de muzicmania (ES/EN). Corregidas las contradicciones de licencia MIT y alcance de IP en ciszubot.
- **Marca**: “Ciszuko Network” → “Ciszu Network” en metadatos, navegación, PWA, feedback y README de Antony, y en el manifest de MuzicMania.
- **Changelogs**: nuevas entradas 2.8.0 (ciszu), 2.10.0 (antony), 2.7.0 (bot), 2.6.0 (launcher); `CHANGELOG_STATUS` alineado; snapshot `public/changelog.json` y fallback del launcher actualizados.
- **Documentación**: metadatos de docs a 2026-12-06 y versiones alineadas; `sync-public-docs.js` ejecutado.
- **Top.gg**: webhook v1 con HMAC, cuerpo crudo en Fastify, límite anti-DoS alto, recompensa en guild real y conteo de usuarios de DBL corregido.
- **ciszupy**: 0.1.1 con `LICENSE`, `license-files`, URLs, autor oficial, scripts en `[project.scripts]` y workflow limitado a tags `ciszupy-v*`.

---

## 9. Verificación

| Comprobación | Resultado |
| --- | --- |
| `pnpm typecheck` (ui + 4 webs) | OK |
| `tsc --noEmit` del bot | OK |
| `pnpm lint:all` | OK (9 paquetes) |
| `pnpm test` (Vitest) | OK (40 archivos, 416 pruebas) |
| `pnpm audit` / `pnpm audit --prod` | Sin vulnerabilidades |
| CodeQL abierto | 0 |
| Dependabot abierto | 1 (`glob` 7.2.3, medio y solo dev: llega por flat-cache/rimraf del eslint 8 legacy; sin `ignore`/`cwd` controlados) |
| `next build` ×4 | OK (92, 83, 84 y 68 páginas estáticas; changelogs con `Revalidate 1d`) |
| Launcher 2.6.0 Windows | OK (12.072.408 bytes, SHA256 `EE7D90AA…`, manifiesto firmado) |
| Launcher 2.6.0 Linux | OK (deb 12.167.900 / rpm 12.173.277); release `launcher-v2.6.0-beta` con los cuatro assets |
| ciszupy 0.1.1 | Publicado en TestPyPI y PyPI |
| E2E Playwright | Bloqueado: los smoke tests apuntan a producción (402 hasta el 7 dic) |
| Deploys de producción | 4/4 OK el 7 dic; URLs y changelogs 200 |

---

## 10. Recordatorios

### Top.gg (CiszuBot)

1. No reaplicar hasta que `https://ciszubot.vercel.app` y `/dashboard` lleven 48 h estables.
2. Registrar el callback exacto `https://ciszubot.vercel.app/api/auth/discord/callback` y `DISCORD_CLIENT_SECRET` en producción.
3. Crear `TOP_GG_TOKEN`, `TOP_GG_WEBHOOK_SECRET` y `DISCORDBOTLIST_TOKEN`; guardarlos en el vault y en el `.env` del bot.
4. Configurar el webhook de Top.gg (v1) apuntando a la URL pública del statsServer y probar un voto real.
5. Enviar la revisión con nota de contexto: web, dashboard, comandos de prueba y estado del bot.

### PyPI (ciszupy)

1. Crear release `ciszupy-v0.1.1` (no reutilizar el tag fallido `0.1.0-CiszuPY-r2`).
2. El workflow publicará en TestPyPI y PyPI con Trusted Publishing; `skip-existing` evita fallos por duplicados.
3. Verificar `https://pypi.org/pypi/ciszupy/json` (0.1.1), `pip index versions ciszupy` y `pipx install ciszupy==0.1.1`.
4. Corregir la documentación de ciszupy (hoy es copia de CiszuBot) en una tarea aparte.

---

## 11. Próximos pasos

1. Completar builds y pruebas de esta sesión; corregir cualquier fallo.
2. Publicar el release del launcher 2.6.0 y actualizar el manifiesto firmado.
3. Ejecutar el runbook del 7 de diciembre y vigilar el consumo durante 48 h.
4. Abordar las optimizaciones pendientes de la sección 5 en orden de impacto.
5. Reaplicar Top.gg y publicar ciszupy 0.1.1.

_Última revisión: 6 dic 2026. Relacionado: `VERCEL_USAGE_PLAN.md`, `STATUS_SYSTEM.md`, `PROJECTS_SYSTEM.md`, `LOCAL_TESTING_PROTOCOLS.md`._

_Última revisión: 2027-01-02._
