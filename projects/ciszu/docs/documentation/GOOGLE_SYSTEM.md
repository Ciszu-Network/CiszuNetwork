# GOOGLE_SYSTEM — Negocio de Google y reseñas de Google de Ciszu Network

Versión: 1.1.0
Actualización: 2026-12-18
Identificador: GOOGLE_SYSTEM_V1.1.0_2026_12_18_ciszunetwork

> **Definición**: perfil de negocio de Google (Google Business Profile) de Ciszu Network,
> sus identificadores, el enlace público de reseñas de Google y la integración de ambos en la
> web principal. Complementa a `REVIEWS_SYSTEM.md` (todas las plataformas de valoración) y a
> `PAYMENTS_SYSTEM.md` (monetización); es **un sistema propio** porque Google Business es la
> única plataforma que da reputación local (negocio físico) con verificación directa.

**Estado (17 ago 2026)**: perfil de negocio en Google Business Profile **enlazado con la cuenta
del usuario** (misma cuenta Google que UptimeRobot/Supabase). El enlace de reseñas
`https://g.page/r/CTGLyn7UrVHPEAE/review` está publicado en el bloque "Reseñas" de la página
`/support` de `ciszunetwork.vercel.app`, junto a los datos públicos del negocio. Todos los
identificadores quedaron guardados en el vault (`services/supabase/.env`, claves `GOOGLE_*`).

## 1. Objetivo

Centralizar y documentar la presencia de Ciszu Network en **Google Business Profile** y en
**Google Reviews**, de modo que:

1. El negocio tenga un perfil local verificable (dirección `98J5+WQ Coro, Falcón`).
2. Los usuarios puedan dejar una reseña de Google desde la web con un solo clic.
3. Los identificadores (ID de negocio, código de tienda, conexión, link) estén respaldados en
   el vault y documentados, sin depender de la memoria de nadie.

## 2. Datos del negocio en Google

### 2.1 Identificadores

| Campo | Valor | Vault key | Dónde se muestra en la web |
| --- | --- | --- | --- |
| **ID de negocio** | `12451554180623658502` | `GOOGLE_BUSINESS_ID` | Bloque Reseñas de `/support` |
| **Código de tienda** | `15916715880116624592` | `GOOGLE_STORE_CODE` | Bloque Reseñas de `/support` |
| **Conexión** | `om-4449155801906919160` | `GOOGLE_BUSINESS_CONNECTION` | Bloque Reseñas de `/support` |
| **Enlace del negocio** | `https://share.google/i2XMvOrh6y3ap0sBq` | `GOOGLE_BUSINESS_LINK` | Bloque Reseñas de `/support` |
| **Dirección (código plus)** | `98J5+WQ Coro, Falcón` | `GOOGLE_BUSINESS_ADDRESS` | Bloque Reseñas de `/support` |
| **Enlace de reseñas** | `https://g.page/r/CTGLyn7UrVHPEAE/review` | `GOOGLE_REVIEWS_URL` | Bloque Reseñas de `/support` |

### 2.2 Naturaleza de los datos

- Son **datos públicos de negocio** (dirección, enlaces, IDs de perfil público), no secretos.
- Aun así, por decisión de Ciszuko Antony, se **respaldan en el vault** (`services/supabase/.env`,
  claves `GOOGLE_*`) como referencia única y fuente de verdad para re-sincronizar la web.
- En el código de la web principal se duplican como constante pública `GOOGLE_BUSINESS`
  (`projects/ciszu/website/src/app/support/page.tsx`), porque son públicos por diseño.

## 3. Enlace de reseñas de Google

### 3.1 Qué es

`https://g.page/r/CTGLyn7UrVHPEAE/review` abre directamente el cuadro "Deja tu opinión" del
perfil de Google Business de Ciszu Network, sin pasar por el buscador.

### 3.2 Reglas de uso

- Es el **único** enlace oficial de reseñas de Google del ecosistema. No inventar otros.
- Solo se usa en la web principal (`/support`, bloque "Reseñas") salvo que Ciszuko Antony indique
  lo contrario.
- Si el enlace dejara de funcionar (perfil movido/reclamado de nuevo), regenerarlo desde el
  perfil (Compartir reseña) y actualizar **a la vez**: `support/page.tsx`, vault y este doc.

## 4. Integración técnica

### 4.1 En la web principal (`ciszunetwork.vercel.app`)

Archivo: `projects/ciszu/website/src/app/support/page.tsx`.

- Constante `GOOGLE_BUSINESS` con los 6 valores (sección 2.1).
- Bloque "Reseñas" (gradiente verde, tras el widget de Trustpilot):
  - Botón **"Opiniones en Google"** → `GOOGLE_BUSINESS.reviewsUrl` (nueva pestaña, `rel="noopener noreferrer"`).
  - Cuadrícula 2×2 con: Dirección (enlazada al `GOOGLE_BUSINESS.link`), Código de tienda,
    ID de negocio y Conexión.

### 4.2 En el vault

Archivo: `services/supabase/.env` (gitignored; gestión con `scripts/vault.ps1`).

```
GOOGLE_REVIEWS_URL=https://g.page/r/CTGLyn7UrVHPEAE/review
GOOGLE_BUSINESS_ID=12451554180623658502
GOOGLE_STORE_CODE=15916715880116624592
GOOGLE_BUSINESS_CONNECTION=om-4449155801906919160
GOOGLE_BUSINESS_LINK=https://share.google/i2XMvOrh6y3ap0sBq
GOOGLE_BUSINESS_ADDRESS=98J5+WQ Coro, Falcón
```

- No se usan como `process.env` en runtime (son datos de página pública); viven en el vault como
  **respaldo documental**.
- Ver `VAULT_SYSTEM.md` para el ciclo cifrado/backup/verify.

### 4.3 En las webs hermanas

- **MuzicMania / CiszukoAntony / CiszuBot**: sin perfil Google por ahora. Si en el futuro se
  crean, cada negocio tendrá su propio ID y se documentará aquí la matriz.

## 5. Flujo de una reseña de Google

1. Usuario visita `/support` de `ciszunetwork.vercel.app`.
2. Pulsa "Opiniones en Google".
3. Google abre el cuadro de reseña del perfil del negocio (requiere cuenta Google).
4. La reseña aparece pública en el perfil; desde el Dashboard se gestiona (responder, reportar).

## 6. Verificación (QA)

- [x] `curl -I https://g.page/r/CTGLyn7UrVHPEAE/review` → sigue redirección y termina en el
      cuadro de reseña del perfil.
- [x] `https://share.google/i2XMvOrh6y3ap0sBq` → abre el perfil del negocio.
- [x] Claves `GOOGLE_*` presentes en `services/supabase/.env`.
- [x] `/support` renderiza el botón de reseñas + la cuadrícula con los 4 datos del negocio.

## 7. Google Analytics 4, Tag Manager y AdSense (ago 2026 — ACTIVO)

Ciszuko creó las propiedades de Google del ecosistema. **Implementación real** en las 4 webs
(componente `GoogleScripts` de `@ciszu/ui` renderiza GTM + GA4 + AdSense en el **HTML estático
SSR**; `GoogleAnalytics` hace el tracking client). Config por env (Vercel/`.env.local`):

### 7.1 Inventario por web

| Web | GTM (container) | GA4 (measurement ID) | GA4 (data stream) | AdSense client |
|---|---|---|---|---|
| ciszunetwork | `GTM-N7Q8DGX5` | `G-TQH12LRZK6` | `15503788796` | `ca-pub-3471969072198962` |
| ciszukoantony | `GTM-WNDXGD63` | `G-V6E1QC7GQM` | `15503832664` | `ca-pub-3471969072198962` |
| ciszubot | `GTM-T9LG9N6C` | `G-Y3X7RSM2J3` | `15503892170` | `ca-pub-3471969072198962` |
| muzicmania | `GTM-N2SXL2FN` | `G-GQ197GD1RH` | `15503882473` | `ca-pub-3471969072198962` |

- **Cuenta de Google Marketing Platform**: `zu-yPXlmRS2MReYKOuKMJw` (ID de cuenta).
- **Looker Studio** (antes Data Studio): cuenta creada para dashboards de GA4/AdSense.
- **Google Ads**: requiere crear una primera campaña para desbloquear (pendiente de Ciszuko).
- Los IDs de GTM/GA4/AdSense aparecen en el HTML público (por diseño). La cuenta de Marketing
  Platform y los data streams son **internos** → viven en el vault (`services/supabase/.env`,
  claves `GOOGLE_*`) y Bitwarden.

### 7.2 Componentes (código)

- `packages/ui/src/GoogleScripts.tsx` — renderiza GTM + GA4 + AdSense en el HTML estático (SSR),
  imprescindible para que la **verificación de AdSense** detecte el script.
- `packages/ui/src/GoogleAnalytics.tsx` — tracking client (page_view + `trackEvent`).
- Montados en los 4 layouts junto a `PostHogAnalytics`.

### 7.3 Verificación (QA)

- Env vars añadidas a **Vercel** (CLI, production + preview) en los 4 proyectos
  (`ciszunetworkpage`, `ciszukoantonypage`, `ciszubot`, `muzicmania`):
  `NEXT_PUBLIC_GTM_ID`, `NEXT_PUBLIC_GA4_MEASUREMENT_ID`, `NEXT_PUBLIC_ADSENSE_CLIENT`
  (verificadas con `vercel env ls production`).
- `curl -I https://www.googletagmanager.com/gtm.js?id=GTM-N7Q8DGX5` → 200.
- `curl -I https://www.googletagmanager.com/gtag/js?id=G-TQH12LRZK6` → 200.
- `curl -I "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3471969072198962"` → 200.
- En el navegador: `window.dataLayer` presente y `dataLayer.push` funcionando (GTM).
- **Deploy de `main` pendiente**: al pushear, el CI despliega las 4 webs con el stack Google
  (GA4 + GTM + AdSense) y las env vars se activan en producción.

### 7.4 Pendientes de verificación (tras deploys en verde)

- [x] **`ads.txt` creado** en `public/` de las 4 webs con
      `google.com,ca-pub-3471969072198962,DIRECT,f08c47fec0942fa0` — método de verificación
      de AdSense alternativo al código (01 sep 2026).
- [ ] **Testear las 4 webs**: carga sin errores de consola; `window.dataLayer`/`gtag` presentes;
      anuncios propios visibles (píldora ~2s, flotante ~8s, modal MuzicMania tras partida).
- [ ] **GA4** (`analytics.google.com`): Realtime muestra los page_views por web.
- [ ] **GTM** (`tagmanager.google.com`): contenedores publicados (N7Q8DGX5 / WNDXGD63 / T9LG9N6C /
      N2SXL2FN). Opcional: crear tag GA4 dentro del contenedor.
- [ ] **AdSense** (`adsense.google.com`): estado de la **revisión** del sitio (aprobación pendiente);
      crear unidades de anuncio cuando aprueben.
- [ ] **Looker Studio**: conectar cada propiedad GA4 como fuente de datos.

## 8. Relaciones

- `REVIEWS_SYSTEM.md` — todas las plataformas de valoración (Trustpilot, top.gg, DBL, Google).
- `VAULT_SYSTEM.md` — dónde y cómo se respaldan las claves `GOOGLE_*`.
- `PAYMENTS_SYSTEM.md` — monetización; Google Business es reputación, no pago.
- `AD_SYSTEM.md` — sistema de anuncios (GA4 + GTM + AdSense reales).
- `ANALYTICS_SYSTEM.md` — analíticas (GA4 + GTM son capas).
- `ONLINE_SERVICES_SYSTEM.md` — servicios online gestionados de la cuenta del usuario.
- `BUSINESS_SYSTEM.md` — identidad corporativa de Ciszu Network.

_Última revisión: 10 nov 2026._ Relacionados: `REVIEWS_SYSTEM.md` · `VAULT_SYSTEM.md` · `AD_SYSTEM.md` · `ANALYTICS_SYSTEM.md` · `SEO_PLAN.md` · `TOOLS_SYSTEM.md`.

## 9. Herramientas SEO de Google (Alertas, Trends, Keyword Planner) — AGOSTO 2026

Complementan a `SEO_PLAN.md` §2.3. Son **gratuitas** (Alerts, Trends) o **requieren cuenta Ads** (Keyword Planner) que ya existe en el ecosistema (`ca-pub-3471969072198962`).

### 9.1 Google Alerts
- **URL**: https://www.google.com/alerts
- **Alertas configuradas**: 5 términos de marca (Ciszu Network, Ciszuko Antony, MuzicMania, CiszuBot, Francisco Garcia).
- **Frecuencia**: diario; entrega por email a la cuenta Google del usuario.
- **Doc**: `SEO_PLAN.md` §2.3.1.

### 9.2 Google Trends
- **URL**: https://trends.google.com
- **Uso**: comparar interés de búsqueda (ej. "juego ritmo" vs "rhythm game", "bot Discord" vs "Discord bot").
- **Export**: CSV manual → `projects/<web>/website/seo/audits/google-trends/`.
- **Doc**: `SEO_PLAN.md` §2.3.2.

### 9.3 Google Keyword Planner
- **URL**: https://ads.google.com/aw/keywordplanner
- **Cuenta Ads**: `ca-pub-3471969072198962` (la misma de AdSense/GA4/GTM).
- **Export**: CSV → `projects/<web>/website/seo/audits/keyword-planner/`.
- **Doc**: `SEO_PLAN.md` §2.3.3.

### 9.4 Vault (claves relacionadas)
```
GOOGLE_ADS_CUSTOMER_ID=...          # ID de cliente Ads (si se usa API)
GOOGLE_ADS_DEVELOPER_TOKEN=...      # Developer token (si se usa API)
```
Actualmente no se usa API; todo es manual/CSV. Ver `VAULT_SYSTEM.md`.

## 10. Google Cloud Console (proyectos de reCAPTCHA)

- **4 proyectos GCP del ecosistema** (todos ACTIVE, sin billing, coste 0):
  `ciszunetwork`, `ciszubot`, `ciszukoantony`, `muzicmania-1779157973357` +
  `gen-lang-client-0885445248` (CiszuAI, capa de IA Gemini — ver
  `projects/ciszuai/docs/documentation/PROJECT_STATE.md`).
- **reCAPTCHA Enterprise (ACTIVO desde 02 oct 2026)**: las 4 webs validan tokens vía la
  API REST `assessments` (risk analysis + score, gratis hasta 1M evaluaciones/mes). Se
  eliminan los secretos de site key del flujo (la API key de GCP por proyecto autentica).
  - Cliente: `RecaptchaGate` carga `enterprise.js` + `grecaptcha.enterprise.execute`.
  - Servidor: `@ciszunetwork/utils/recaptcha` → `verifyEnterpriseAssessment`.
  - Claves Enterprise y API keys creadas por API (ver `AUTH_HARDENING_SYSTEM.md` §3).
  - **Actualización 18 dic 2026 (multi-PaaS):** se actualizaron por API de
    reCAPTCHA Enterprise los `allowedDomains` de **todas las claves de los proyectos**
    `ciszunetwork` (Enterprise + v2 + v3), `ciszubot` (Enterprise + v2 + v3) y
    `muzicmania-1779157973357` (Enterprise + v2 + v3): se añadieron `*.workers.dev`,
    `ciszu.com`/subdominios y los 3 dominios FreeDomain con sus subdominios (más `localhost`).
    Los formularios actuales de las 4 webs usan modo clásico v2+v3, así que ambos pares de
    claves deben conservar los dominios.
  - **Pendiente manual (solo Ciszukoantony):** las claves clásicas v2/v3
    `6LchEbAtAAAAAEVIokNOBZpCq3RFRoB_Lvabi6Aa` y
    `6LcLErAtAAAAADfePpxJ9bGvEUC8o76LAee7Zs7Y` no aparecen en el proyecto GCP
    `ciszukoantony` accesible por ADC (solo está la Enterprise `6LcegNot...`, ya actualizada).
    Añadir sus dominios en `https://www.google.com/recaptcha/admin`:
    `ciszukoantony.ciszuko-antony.workers.dev`, `ciszukoantony.vercel.app`,
    `antony.ciszu.com`, `antony.ciszu.run.place`, `antony.ciszu.work.gd`,
    `antony.ciszu.linkpc.net` y `localhost`.
  - **OAuth (Google):** el callback del proxy propio quedó fijado en
    `https://ciszunetwork.ciszuko-antony.workers.dev/api/auth/oauth/google/callback`
    (registrado en el cliente OAuth); el inicio resuelve el host activo de Ciszunetwork.
    Los orígenes JavaScript del cliente no son necesarios para este flujo de servidor.
- **Sin facturación activa**: todo en tier gratuito (objetivo coste 0).
- **Estado de lo evaluado** (reporte previo: `report/google_cloud_report-2026-10-01.md`):
  1. Cloud Monitoring (uptime checks): **requiere billing** → pendiente de decisión
     (alternativa gratis activa: UptimeRobot + alertas propias).
  2. GA4 → BigQuery: datasets `analytics` **creados en los 4 proyectos**; falta el enlace
     final desde GA4 (Admin → Propiedad → BigQuery links → `ciszunetwork/analytics`, etc.).
  3. reCAPTCHA Enterprise: **activo** (migración completa en las 4 webs).
  4. Vertex AI/Gemini: tier limitado, evaluar si se necesita.
  5. Firebase Spark: opcional para MuzicMania desktop.
- **Tag de protección reCAPTCHA**: el badge "Protegido con reCAPTCHA Enterprise"
  (RecaptchaGate) es el requisito visual de Google.

## 11. Acceso OAuth a productos de Google (02 oct 2026)

El agente opera GA4, GTM, AdSense y Search Console vía la API con un **OAuth Client de
escritorio** (`ciszu-ops`, proyecto GCP del OAuth client) + refresh token en el vault
(`GOOGLE_OAUTH_CLIENT_ID/SECRET/REFRESH_TOKEN`). Scopes: analytics.readonly+edit,
tagmanager.readonly+edit.containers, webmasters.readonly, adsense.readonly+adsense,
bigquery, cloud-platform. **Sin claves de SA** (la política de claves sigue intacta).

Estado verificado (02 oct 2026):

- **GA4**: 1 propiedad (`properties/551642504`, "Ciszu Network", 4 data streams:
  `G-TQH12LRZK6`, `G-V6E1QC7GQM`, `G-GQ197GD1RH`, `G-Y3X7RSM2J3`). Tráfico real confirmado
  en las 4 webs (Home: 1795/576/522/456 views desde sep 2026). Realtime y reportes OK.
- **GTM**: cuenta `accounts/6373411045`; 4 contenedores (`GTM-N7Q8DGX5`, `GTM-WNDXGD63`,
  `GTM-T9LG9N6C`, `GTM-N2SXL2FN`) **vacíos** (0 tags). GA4/AdSense cargan directo en
  `GoogleScripts` (SSR). Decisión recomendada: dejar GTM vacío para no duplicar medición.
- **AdSense**: cuenta READY (`pub-3471969072198962`); 4 sitios en GETTING_READY (revisión
  automática). `ads.txt` servido con el `ca-pub` correcto en las 4 webs. **Crear ad units por
  API no está permitido** (solo AdSense for Platforms) → se crean en la UI.
- **Search Console**: 4 sitios verificados (siteOwner, URL-prefix). Datos incipientes.
- **Producción**: cero errores de consola ni bloqueos CSP (verificado con Playwright);
  GTM+GA4+AdSense cargan en las 4 webs.

Revocación: `gcloud auth application-default revoke` o Google → Seguridad → *Terceros con
acceso* → quitar "Ciszu Network Ops".
