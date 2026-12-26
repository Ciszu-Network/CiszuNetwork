# Cloudflare Pages — `ciszu-facade`

Worker de fachada gratuita multi-dominio (Pages advanced mode, `_worker.js`).

## Qué hace

- Recibe tráfico de los 3 dominios FreeDomain/DNSExit:
  - `www.<dominio>` y `network.<dominio>` → `ciszunetwork` (la raíz redirige con 301 a `www` vía redirect.pizza Free en los 3 dominios; Netlify `ciszu-roots-runplace` queda como respaldo)
  - `antony.<dominio>` → `ciszukoantony`
  - `bot.<dominio>` → `ciszubot`
  - `muzicmania.<dominio>` → `muzicmania`
- Lee `site_routes`, `site_route_providers` y `site_route_facade_urls` (Supabase público).
- Si el proveedor activo no es `facade`, redirige `308` a la URL activa.
- Si `facade` es el activo (o se entra con `?__route_direct=1`), hace de reverse
  proxy hacia el mejor backend no-fachada (`cf`, `pages`, `vercel`, `netlify`, `domain`)
  con header interno `x-ciszu-facade-proxy: 1` (el middleware del backend lo
  usa para no volver a redirigir a la fachada). Failover automático por
  petición ante error de red o `402/403/407/408/429/5xx` (incluye límite de
  cuota diaria de Workers); el host público de la fachada no cambia.
- Elige la mejor URL del pool de fachadas: sana primero, menor latencia, luego
  prioridad.
- Guardia temprana de scanners/bots y Cache API para configuración de routing
  (60 s) y HTML público (GET sin query/API/RSC, tope 300 s, invalidada por
  `FACADE_BUILD`).
- El despliegue espeja assets estáticos comunes de las 4 webs (6.156 archivos,
  39,82 MiB) con `_routes.json`/`_headers`: Pages los sirve directo sin invocar
  Functions (assets de `_next/static`, `shared`, `flags`, `musicboard`,
  `brand-logos`, `music`, `tech`, `sw.js`, `ads.txt` y verificación Google).

## Despliegue

Proyecto Pages: `ciszu-facade` → `https://ciszu-facade.pages.dev`.

No desplegar `projects/ciszu/facade/` en crudo: el proyecto debe incluir los
assets espejados de las 4 webs y `_routes.json`; el script lo ensambla y valida
que no haya conflictos de contenido entre webs. Requiere builds previos
(`pnpm --filter <web> run build:vinext`) de las 4 webs.

```powershell
$env:CLOUDFLARE_API_TOKEN = "<token del vault>"
$env:CLOUDFLARE_ACCOUNT_ID = "15998e7d30c91f76da162eadfd6748f2"
# local (equivale a scripts/deploy-facade.js):
node scripts/deploy-facade.js --deploy
# CI / repo público:
node .github/scripts/deploy-facade.mjs --deploy
```

El workflow `.github/workflows/deploy-cloudflare-facade.yml` reconstruye las 4
webs con sus secrets `CLOUDFLARE_ENV_*` y despliega la fachada en cada push que
afecte websites, packages o shared. Solo ensamblar sin publicar:
`node scripts/deploy-facade.js` (dist temporal en
`.opencode/temp/deepseek/facade-dist`).

Variables/secrets del proyecto Pages (Production):

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

Configurar con `wrangler pages secret put <KEY> --project-name=ciszu-facade` (o por API).
Los valores son los mismos del vault local (`SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`).

## Dominios personalizados (Pages)

Los 15 hostnames se agregan al proyecto Pages vía API/dashboard (el CNAME en
FreeDomain/DNSExit apunta a `ciszu-facade.pages.dev`; ver
`projects/ciszu/docs/documentation/SITE_ROUTING_SYSTEM.md` §6.3):

- `www.ciszu.run.place`, `network.ciszu.run.place`, `antony.ciszu.run.place`, `bot.ciszu.run.place`, `muzicmania.ciszu.run.place`
- `www.ciszu.work.gd`, `network.ciszu.work.gd`, `antony.ciszu.work.gd`, `bot.ciszu.work.gd`, `muzicmania.ciszu.work.gd`
- `www.ciszu.linkpc.net`, `network.ciszu.linkpc.net`, `antony.ciszu.linkpc.net`, `bot.ciszu.linkpc.net`, `muzicmania.ciszu.linkpc.net`

> Los dominios `*.run.place`, `*.work.gd` y `*.linkpc.net` son subdominios de
> tercer nivel gestionados por FreeDomain/DNSExit: Cloudflare no permite
> crearlos como zonas propias en plan Free (error 1116). Pages sí acepta
> subdominios externos por CNAME.
