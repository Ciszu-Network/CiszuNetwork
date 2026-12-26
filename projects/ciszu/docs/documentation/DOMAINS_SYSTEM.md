# DOMAINS_SYSTEM — Sistema de Dominios de Ciszu Network

Versión: 2.3.5
Actualización: 2026-12-23
Identificador: DOMAINS_SYSTEM_V2.3.5_2026_12_23_ciszunetwork

> **Definición**: plan maestro de dominios del ecosistema: estado actual (vercel.app gratis),
> conceptos (registrar/DNS/hosting), comparativa de registradores, precios, recomendación y
> checklist de activación.

**Documento de plan maestro — investigado: 10 ago 2026**. Se aplica cuando el proyecto sea
sustentable. Aplica a **TODAS las páginas actuales y futuras** de Ciszu Network (las 4 webs
de hoy y cualquier web nueva: blog, docs, status, tienda, etc.).

> ⚠️ **Aclaración importante (creencia común falsa)**: un dominio **NO se compra de por vida ni
> se paga mensual**. Es un **alquiler anual** del nombre. Lo máximo que se puede hacer es
> **prepagar hasta 10 años** (algunos registradores permiten menos, p.ej. Cloudflare solo 1 año
> con renovación automática). Tras el periodo prepagado hay que renovar obligatoriamente o el
> dominio vuelve al mercado.

---

## 1. Estado actual (verificado 10 ago 2026 vía API Vercel)

| Proyecto Vercel         | Dominio actual        | Coste |
| ----------------------- | --------------------- | ----- |
| `ciszunetworkpage`      | `ciszunetwork.vercel.app` | $0 |
| `ciszukoantonypage`     | `ciszukoantony.vercel.app` | $0 |
| `muzicmania`            | `muzicmania.vercel.app` | $0 |
| `ciszubot`              | `ciszubot.vercel.app` | $0 |

Hoy **no pagamos nada**: los subdominios `*.vercel.app` son gratis, incluyen SSL automático y
renovación. El problema: no somos **dueños** del nombre (lo es Vercel) y la URL es larga/fea
para la marca.

### 1.1 Dominios gratuitos activos (FreeDomain.one / DNSExit — 18 dic 2026)

| Dominio | Rol previsto | Registro | Expira dominio | Nameservers actuales | SSL (Let's Encrypt) |
| --- | --- | --- | --- | --- | --- |
| `ciszu.run.place` | Fachada principal (`SITE_ROUTING_SYSTEM`) | 2026-12-18 | 2027-12-18 | `ns10.dnsexit.com` … `ns13.dnsexit.com` | 2026-12-18 → 2027-03-18 (apex + `www`) |
| `ciszu.work.gd` | Fachada alternativa / respaldo | 2026-12-18 | 2027-12-18 | `ns10.dnsexit.com` … `ns13.dnsexit.com` | 2026-12-18 → 2027-03-18 (apex + `www`) |
| `ciszu.linkpc.net` | Fachada alternativa / respaldo | 2026-12-18 | 2027-12-18 | `ns10.dnsexit.com` … `ns13.dnsexit.com` | 2026-12-18 → 2027-03-18 (apex + `www`) |

- Cuenta FreeDomain.one/DNSExit con DNS estático (no dinámico), estado **Active**.
- **Renovación mensual obligatoria:** los 3 dominios gratuitos deben renovarse cada mes desde
  `https://freedomain.one/users/login/` o `https://dnsexit.com/Direct.sv?cmd=renew`. El workflow
  `.github/workflows/freedomain-renewal-reminder.yml` avisa por ntfy los días 1 y 15 a las 12:00
  UTC (~08:00 VE). Si un dominio no se renueva, se pierde.
- Certificados y claves privadas archivados **fuera de Git** en `archives/SSL/` (carpeta
  ignorada; ver `archives/SSL/README.md`). No copiar claves privadas a docs ni al repo.
- Los certificados DNSExit vencen a los 90 días (renovables dentro de los 30 días previos). Al
  servir la fachada con **Cloudflare Pages** (`ciszu-facade.pages.dev`), Cloudflare/Pages emite y
  renueva sus propios certificados edge; los de `archives/SSL/` quedan como respaldo.
- **Fachada real:** Cloudflare rechaza `*.run.place`, `*.work.gd` y `*.linkpc.net` como zonas
  propias en plan Free (error 1116; son subdominios de terceros). Por eso la fachada usa el
  proyecto Cloudflare Pages `ciszu-facade` con **15 custom domains externos activos**: en DNSExit
  los CNAME de los subdominios (`www`, `network`, `antony`, `bot`, `muzicmania` en los 3 dominios)
  apuntan a `ciszu-facade.pages.dev` (verificado por DNS y estado `active` en Pages el 18 dic 2026).
  La raíz (`@`) no admite CNAME en DNSExit: se sustituyó el antiguo **URL Forwarding**
  (trial de DNSExit que vencía el 2026-12-26) por redirectores gratuitos con registro A:
  **`ciszu.run.place` + `ciszu.work.gd` + `ciszu.linkpc.net` → redirect.pizza Free**
  (apex A `89.106.200.1`, AAAA opcional `2a12:5240::1`, TLS y 301 path/query,
  verificados 25 dic 2026; **3/5 hostnames**; el sitio Netlify `ciszu-roots-runplace`
  queda como respaldo).
  `www.ciszu.work.gd` y `www.ciszu.linkpc.net` responden 308 al canónico
  `https://www.ciszu.run.place/<path>?<query>` y el canónico responde 200. Los dominios
  expiran 2027-12-18 y los CNAME de subdominios son gratis; ver `SITE_ROUTING_SYSTEM.md` §6.3.
  El Worker de fachada (`projects/ciszu/facade/_worker.js`) hace de reverse proxy hacia el
  mejor backend y el pool `site_route_facade_urls` elige la mejor URL (para `ciszunetwork`
  las URLs canónicas son `www.*`). Detalle en `SITE_ROUTING_SYSTEM.md` §4 y §6.3.
- **Redirección gratuita de raíces (verificada 25 dic 2026):** `ciszu.run.place`, `ciszu.work.gd`
  y `ciszu.linkpc.net` en redirect.pizza Free (`A 89.106.200.1`, 3/5 hostnames), las tres
  con TLS y 301 path/query a `www.*` (Netlify `ciszu-roots-runplace` como respaldo); `www.work.gd` y
  `www.linkpc.net` → 308 al canónico `www.ciszu.run.place` (200); sin URL Forwarding de
  DNSExit. Sitios Netlify `ciszu-roots-*` como respaldo. **Netlify registrado como PaaS** por
  debajo de Vercel (`domain > facade > cf > vercel > netlify`), deshabilitado hasta desplegar
  los sitios `*.netlify.app`.

- **Dominio propio (planificado):** `ciszu.com` + alias `network.ciszu.com` (`www.ciszu.com` y `network.ciszu.com` redirigen al apex/canónico; pendiente de compra; una sola zona Cloudflare con `ciszu.com`, `antony.ciszu.com`, `bot.ciszu.com` y `muzicmania.ciszu.com`).

### 1.2 Investigación de dominios gratuitos alternativos (19 dic 2026)

Objetivo: conseguir una URL más descriptiva que `*.ciszu.run.place` sin pagar dominio propio, valorando poder usar un subdominio de un solo nivel para cada web (ej. `ciszubot.DOMINIO` en lugar de `bot.ciszu.run.place`). Comprobaciones de disponibilidad hechas el 19 dic 2026 (checker de FreeDomain y API de GitHub), sin registrar nada.

| Opción | Estructura / ejemplos | Coste y cuota | Ventajas | Limitaciones | Veredicto |
| --- | --- | --- | --- | --- | --- |
| **FreeDomain.one / DNSExit (actual)** | Bases gratuitas: `publicvm.com`, `jo3.org`, `run.place`, `2bd.net`, `linkpc.net`, `work.gd` | **Máximo 3 dominios gratis por cuenta**; la cuenta ya tiene **3/3** (`ciszu.run.place`, `ciszu.work.gd`, `ciszu.linkpc.net`). Nombres extra: términos anuales pagos. Renovación gratuita anual en ventana (avisos actuales de renovación mensual/trial del panel) | Registrador DNS real, DNS estático completo, CNAME/URL Forwarding disponibles ya probados con `ciszu-facade` | El apex (`@`) no admite CNAME en DNSExit: se usa URL Forwarding `@` → `www`; pool de 3 dominios completo | Mantener `run.place` como canónica hasta dominio propio; no hay cupo gratis para añadir otro nombre sin retirar uno |
| **FreeDomain.one otras bases** | `ciszu.jo3.org`, `ciszu.2bd.net`, `ciszu.publicvm.com`, `ciszubot.jo3.org`, `ciszubot.2bd.net`, `ciszubot.publicvm.com` — **disponibles** (también `ciszubot.run.place`, `work.gd`, `linkpc.net`) | Misma cuota 3/3 (ocuparía el cupo de una fachada de respaldo existente o plan pago) | `.org` / `.net` / `.com` resultan más tradicionales que `.run.place` | Bases `jo3`, `2bd`, `publicvm` poco descriptivas; misma limitación de CNAME en raíz (probable `www.` o forwarding); perder un dominio de respaldo del pool | No es claramente mejor que `run.place`; solo si se prioriza la extensión sobre el nombre |
| **is-a.dev / is-a.bot (GitHub PR)** | `ciszu.is-a.dev`, `ciszukoantony.is-a.dev`, `muzicmania.is-a.dev`, `ciszubot.is-a.dev`, `ciszu.is-a.bot`, `ciszubot.is-a.bot`, `antony.is-a.bot` — **disponibles**; `antony.is-a.dev` **ocupado** | Gratis; sin cuota de 3 dominios; se registra con un PR a `is-a-dev/register` o `free-domains/is-a.bot` | CNAME directo en la etiqueta (`ciszubot.is-a.bot` → `ciszu-facade.pages.dev`), URL limpia sin `www`, TLS vía Pages/Cloudflare; `ciszubot.is-a.bot` encaja semánticamente con el bot | Revisión manual por voluntarios (tiempo variable); ToS: subdominios raíz para portfolios de desarrollo y proyectos **no comerciales** (is-a.bot orientado a webs de bots); sitios comerciales/ads/premium pueden ser rechazados o cerrados; sin SLA de registrador | **Mejor opción gratuita para un host limpio de un solo nivel** si el proyecto cumple ToS; probar con PR antes de migrar enlaces (p. ej. `ciszubot.is-a.bot`, `ciszukoantony.is-a.dev`) |
| **js.org** | `ciszu.js.org`, `ciszubot.js.org` | Gratis | Prestigio en proyectos JavaScript | Exige GitHub Pages con contenido JS y CNAME en repo + PR; no encaja con fachada multi-PaaS que apunta a Cloudflare Pages | Solo si algún día se publica documentación o demo estática en GitHub Pages |
| **pp.ua / eu.org** | `ciszubot.pp.ua`, `ciszu.eu.org` | Gratis | Extensiones conocidas | `pp.ua` exige registrador acreditado en Ucrania + activación por SMS; `eu.org` es aprobación manual lenta y delegación NS; menos prácticos para la fachada actual | Baja prioridad |
| **Freenom (.tk/.ml/.ga/.cf/.gq)** | — | Históricamente gratis | — | Servicio discontinuo/inestable y con mala reputación; no usar | Descartado |
| **TLDs reales .bot / .network / .website** | `ciszu.bot`, `ciszu.network`, `ciszu.website` | **Pago** (no gratis; registro/renovación anual) | Nombre corto y de marca; `ciszu.bot` ideal para Ciszubot | No existe versión gratuita estilo FreeDomain; `.go` no es un TLD público general | Comprar solo con dominio propio / presupuesto; no ahora |

- **`ciszubot.run.place` es un dominio aparte, no un subdominio de `ciszu.run.place`:** está disponible en FreeDomain, pero requeriría reclamarlo como cuarto nombre (la cuenta está en 3/3) o retirar `ciszu.work.gd`/`ciszu.linkpc.net`, con el riesgo de perder un dominio de respaldo del pool. Además, si DNSExit tampoco permite CNAME plano en su raíz, la URL limpia podría terminar en `www.ciszubot.run.place` (verificar en el panel antes de migrar). Para la fachada actual, la vía limpia sin `www` sería un CNAME en un servicio como `ciszubot.is-a.bot` (sujeto a ToS/revisión) o esperar al dominio propio (`bot.ciszu.com`/`ciszubot.ciszu.com`).
- **Recomendación (19 dic 2026):** no migrar aún las URLs públicas de `*.ciszu.run.place`; son estables y ya funcionan con el routing multi-PaaS. Si se quiere mejorar el branding antes de comprar `ciszu.com`: (1) mantener `run.place` como canónico; (2) opcionalmente solicitar `ciszubot.is-a.bot` o `ciszukoantony.is-a.dev` mientras se cumpla su ToS no comercial (mantener `bot.ciszu.run.place` redirigiendo al nuevo host); (3) si se insiste en `ciszubot.run.place`, decidir qué dominio de respaldo se sacrifica y probar primero el comportamiento del apex en DNSExit; (4) no pagar TLDs `.bot`/`.network`/`.website` sueltos antes de tener el dominio principal `ciszu.com`.
- **Decisión (19 dic 2026):** Ciszuko Antony decide **quedarse con `*.ciszu.run.place`** hasta comprar el dominio propio; no se migra a `jo3.org`/`2bd.net`/`publicvm.com` ni se solicitan `is-a.dev`/`is-a.bot` por ahora.

## 2. Conceptos clave (3 cosas distintas)

| Concepto   | Qué es                                             | Quién lo da                              |
| ---------- | -------------------------------------------------- | ---------------------------------------- |
| **Registrar** | Vende el derecho de uso del nombre (anual)       | Vercel Domains, Namecheap, Cloudflare, Porkbun, FreeDomain/DNSExit |
| **DNS**    | Resuelve `dominio.com` → IP de tu servidor          | Vercel, Cloudflare, DNSExit, el propio registrar |
| **Hosting**| Sirve el contenido de la web                        | Cloudflare Workers + Pages (primario), Vercel (respaldo pausado), FreeDomain (fachada) |

Un dominio se compra en el registrar y se **apunta** (nameservers o records) al hosting
(Cloudflare Workers/Pages o Vercel de respaldo). Hoy el hosting gratuito de Cloudflare cubre las webs;
comprar dominio NO obliga a pagar Vercel Pro.

Costes fijos adicionales del `.com`: **ICANN fee** (~$0.20/año, lo cobran todos los registrars).
La **privacidad WHOIS** (ocultar tus datos personales en el registro público) es **gratis** en
los 4 registradores comparados.

## 3. Comparativa de registradores (precios verificados 10 ago 2026)

| Criterio | **Vercel Domains** | **Namecheap** | **Cloudflare Registrar** | **Porkbun** |
| --- | --- | --- | --- | --- |
| Precio `.com` 1er año | Precio del registrar (según docs, sin recargo) | **$11.28** (promo 25%); **$6.79** nuevo cliente | **≈ at-cost** (~$10.4–10.7, precio Verisign) | **$11.08** |
| Precio renovación `.com` | Precio del registrar | ⚠️ **$18.48** (+64%) | **igual que compra** (at-cost) | **$11.08** (igual) |
| Precio `.xyz` | Precio del registrar | similar a Porkbun | at-cost | **$2.04** 1er año / **$12.98** renovación |
| Métodos de pago | Tarjeta | Tarjeta, **PayPal**, Bitcoin | ⚠️ **Solo tarjeta** | Tarjeta, **PayPal**, Apple/Google Pay |
| Años prepagables | 1–10 | 1–10 | ⚠️ **Solo 1 año** (renueva solo automáticamente) | 1–10 |
| Extras gratis | Auto-config DNS, renovación auto, WHOIS privacy | WHOIS privacy, DNSSEC, BasicDNS | **DNS + CDN + SSL + WHOIS + DNSSEC** (todo gratis) | WHOIS gratis, SSL, email forwarding, DNSSEC |
| Email con el dominio | ❌ **No ofrece email** | Private Email (de pago) | Email Routing (gratis, requiere DNS en CF) | Email forwarding (gratis) |
| Transferencia fuera | Permitida (después de 60 días) | Permitida (después de 60 días) | Permitida (fácil, es el más transparente) | Permitida |
| Registrante ideal para | Cero configuración, todo en Vercel | Compras con descuento de promo | **Permanencia al coste real** | Pago sin tarjeta, precios estables |

**Descartados**: GoDaddy (renovaciones caras + upsells agresivos), IONOS/Hostinger (renovaciones
abusivas), Google Domains (cerrado, vendido a Squarespace), `.com.ve` (ccTLD de Venezuela con
requisitos de presencia local — no disponible en estos registradores).

## 4. Precios de respaldo (TLD alternativos, Porkbun ago 2026)

| TLD | 1er año | Renovación |
| --- | --- | --- |
| `.net` | $12.52 | $12.52 |
| `.org` | $7.98 | $7.98 |
| `.co` | $15.76 (sale) | $31.20 |
| `.io` | $28.12 (sale) | $51.80 |
| `.app` | $8.75 (sale) | $14.93 |
| `.dev` | $8.75 (sale) | $12.87 |
| `.xyz` | $2.04 | $12.98 |

## 5. Recomendación

**Fase 0 (hoy)**: seguir en `*.vercel.app`. Coste $0. ✔

**Fase 1 (cuando sea sustentable — presupuesto mínimo ~$11/año por dominio):**

- **Opción A — RECOMENDADA: Cloudflare Registrar**. El precio de compra y de **renovación es
  el mismo para siempre** (at-cost, sin margen). Además nos da DNS, CDN, SSL y DNSSEC gratis
  (ya usamos Cloudflare como CDN del bucket Supabase). **Requisito: tarjeta** (no acepta PayPal).
  ⚠️ Solo prepaga 1 año: activar auto-renew en la cuenta.
- **Opción B — si no hay tarjeta (solo PayPal): Porkbun**. $11.08/.com sin subida en renovación,
  WHOIS gratis, ICANN incluido, email forwarding gratis. Mejor que Namecheap porque NC sube a
  **$18.48** en la renovación (+64%).
- **Evitar** Namecheap para renewals (upsell), Vercel Domains solo si quieres cero configuración
  y aceptas el precio del registrar (sin descuentos de promo, y **sin email**).
- **`.com` como principal** + **`.xyz` barato como respaldo** ($2.04 1er año) cuando el `.com`
  esté tomado, o como redirección a marca.

**Presupuestos anuales** (4 webs):

| Escenario | Año 1 | Renovación/año |
| --- | --- | --- |
| Fase 0 (vercel.app) | $0 | $0 |
| Fase 1 mínima (solo `ciszunetwork.com`) | ~$10.5–11.3 | ~$10.5–11.3 (CF/Porkbun) · **$18.48** (Namecheap) |
| Fase 1 completa (4× `.com`) | ~$42–44 | ~$42–44 (CF/Porkbun) · ~$74 (Namecheap) |
| Con respaldos `.xyz` (4×) | +~$8–12 | +~$52 |

## 6. Nombres recomendados (página → principal → respaldo)

| Página | `.com` (principal) | Respaldo `.xyz` | Notas |
| --- | --- | --- | --- |
| Web principal | `ciszunetwork.com` | `ciszunetwork.xyz` | Marca raíz |
| Portfolio | `ciszukoantony.com` | `ciszukoantony.xyz` | Nombre personal del CEO |
| MuzicMania | `muzicmania.com` ⚠️ | `muzicmania.xyz` / `playmuzicmania.com` | El `.com` puede estar tomado (verificar); alternativas: `muzicmania.gg`, `muzicmania.games` |
| CiszuBot | `ciszubot.com` | `ciszubot.xyz` | |
| Futuras (blog, docs, status...) | `blog.ciszunetwork.com`, `docs.ciszunetwork.com`, `status.ciszunetwork.com` | — | **Subdominios, sin compra extra** |

Verificar disponibilidad en el checkout del registrador elegido antes de decidir (Vercel no
guarda historial de búsquedas).

## 7. Implementación paso a paso (cuando se active)

1. **Comprar** en el registrador elegido con registrante **Ciszu Network** (no personal),
   auto-renew ON desde el inicio.
2. **DNS — dos caminos**:
   - **a) Nameservers de Vercel** (`ns1.vercel-dns.com` / `ns2.vercel-dns.com`) → Vercel gestiona
     todo (recomendado: todo el hosting ya vive en Vercel). Aplicar en el registrar.
   - **b) Mantener DNS en Cloudflare** (si el dominio vive en CF Registrar) y añadir records:
     apex `A → 76.76.21.21`, `www → CNAME cname.vercel-dns.com` (Vercel los sugiere al añadir
     el dominio).
3. **Añadir el dominio al proyecto**: Settings → Domains → Add (`apex` + `www`). Vercel emite
   SSL automáticamente (Let's Encrypt/ZeroSSL) y sugiere redirección `www ↔ raíz`.
4. **Redirecciones (301 permanentes para SEO)**:
   - `www` ↔ raíz: elegir canónico y redirigir (lo sugiere Vercel al añadir el apex).
   - `*.vercel.app` → dominio: en Settings → Domains el alias `.vercel.app` se puede marcar
     "Redirect to" el dominio propio.
   - `.xyz` → `.com`: si se compran ambos, apuntar el `.xyz` al mismo proyecto y añadir en su
     `vercel.json`:
     ```json
     { "redirects": [{ "source": "/:path*", "destination": "https://dominio.com/:path*", "permanent": true }] }
     ```
5. **Verificar**: `nslookup dominio.com`, HTTPS en navegador, `curl -I` en las redirecciones.
6. **Email @dominio**: Cloudflare Email Routing (gratis) si el DNS está en CF; alternativa:
   Resend.com para emails transaccionales (ver ítem #2 del toDo — emails). Configurar
   **SPF + DKIM + DMARC** (Vercel no da email). ➜ Sistema completo de servicios Cloudflare
   (gratis/pago/descartados): **`CLOUDFLARE_SYSTEM.md`**.
7. **Seguridad final**: auto-renew ON, registrar lock ON, DNSSEC ON (CF/Porkbun/NC lo soportan),
   WHOIS privacy ON, 2FA en la cuenta del registrador, anotar fechas de renovación en el
   calendario y exportar/backup de la zona DNS.

## 8. Checklist de activación

- [ ] El proyecto genera ingresos estables o decisión de marca firme
- [ ] Registrador elegido (recomendado: **Cloudflare Registrar** con tarjeta; si no, **Porkbun** vía PayPal)
- [ ] Disponibilidad de los 4 nombres verificada
- [ ] Compra con registrante **Ciszu Network** + auto-renew ON
- [ ] DNS → nameservers Vercel (o records en Cloudflare)
- [ ] Dominio añadido a los 4 proyectos Vercel + redirecciones `vercel.app`/`.xyz` → dominio
- [ ] Email routing + SPF/DKIM/DMARC
- [ ] DNSSEC + lock + 2FA + calendario de renovaciones
- [ ] Actualizar AGENTS.md y este documento con fecha real de compra y costes

## Conceptos de dominios (contexto informático)

| Término | Definición |
|---|---|
| **Dominio** | Nombre legible de un recurso en internet |
| **TLD** (Top-Level Domain) | Extensión (`.com`, `.net`, `.xyz`) |
| **ccTLD** | TLD de país (`.com.ve`) |
| **Registrar** | Vende el alquiler anual del nombre |
| **DNS** | Resuelve nombres → IP |
| **Nameservers** | Servidores autoritativos del dominio |
| **A record** | Dirección IPv4 del servidor |
| **CNAME** | Alias hacia otro dominio |
| **WHOIS** | Registro público del dueño del dominio |
| **DNSSEC** | Firma criptográfica del DNS |
| **SSL/TLS** | Cifrado de conexión (Let's Encrypt) |
| **Redirect 301** | Redirección permanente (SEO) |
| **Registrant** | Titular legal del dominio |
| **Auto-renew** | Renovación automática anual |

## Flujo de activación (resumen)

```
Comprar dominio (registrar) → Configurar DNS (Vercel/CF) → Añadir a proyecto Vercel
→ SSL automático → Redirecciones 301 → Email @dominio (SPF/DKIM/DMARC) → Seguridad (DNSSEC/lock/2FA)
```

## Presupuesto anual (resumen rápido)

| Escenario | Año 1 | Renovación |
|---|---|---|
| Fase 0 (vercel.app) | $0 | $0 |
| 1 dominio `.com` (CF/Porkbun) | ~$10.5–11.3 | ~$10.5–11.3 |
| 4 dominios `.com` | ~$42–44 | ~$42–44 |
| Respaldo `.xyz` (4×) | +~$8–12 | +~$52 |

## Decisión de registrador (TL;DR)

- **Con tarjeta** → Cloudflare Registrar (at-cost, renovación igual siempre, DNS+CDN+SSL+DNSSEC gratis).
- **Sin tarjeta (PayPal)** → Porkbun ($11.08/.com estable, WHOIS + email forwarding gratis).
- **Evitar**: Namecheap (renovación +64% → $18.48), GoDaddy/IONOS (upsells), Vercel Domains (sin email).

_Última revisión: 22 dic 2026._ Relacionado: `CLOUDFLARE_SYSTEM.md`, `EMAILS_SYSTEM.md`,
`ONLINE_SERVICES_SYSTEM.md`, `ARCHITECTURE.md`, `SITE_ROUTING_SYSTEM.md`.
