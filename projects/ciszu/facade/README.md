# Cloudflare Pages — `ciszu-facade`

Worker de fachada gratuita multi-dominio (Pages advanced mode, `_worker.js`).

## Qué hace

- Recibe tráfico de los 3 dominios FreeDomain/DNSExit:
  - `www.<dominio>` y `network.<dominio>` → `ciszunetwork` (la raíz redirige por URL Forwarding a `www`)
  - `antony.<dominio>` → `ciszukoantony`
  - `bot.<dominio>` → `ciszubot`
  - `muzicmania.<dominio>` → `muzicmania`
- Lee `site_routes`, `site_route_providers` y `site_route_facade_urls` (Supabase público).
- Si el proveedor activo no es `facade`, redirige `308` a la URL activa.
- Si `facade` es el activo (o se entra con `?__route_direct=1`), hace de reverse
  proxy hacia el mejor backend no-fachada (`cf`, `pages`, `vercel`, `domain`)
  con header interno `x-ciszu-facade-proxy: 1` (el middleware del backend lo
  usa para no volver a redirigir a la fachada).
- Elige la mejor URL del pool de fachadas: sana primero, menor latencia, luego
  prioridad.

## Despliegue

Proyecto Pages: `ciszu-facade` → `https://ciszu-facade.pages.dev`.

```powershell
$env:CLOUDFLARE_API_TOKEN = "<token del vault>"
$env:CLOUDFLARE_ACCOUNT_ID = "15998e7d30c91f76da162eadfd6748f2"
node_modules\.bin\wrangler.cmd pages deploy projects\ciszu\facade --project-name=ciszu-facade
```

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
