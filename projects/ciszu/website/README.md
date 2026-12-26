# Ciszu Network

Página corporativa de **Ciszu Network** — innovación digital y desarrollo de software de alto rendimiento.

Liderada por **Ciszuko Antony**, CEO y fundador.

## Tecnologías

- Next.js 15 (App Router) + **vinext / Cloudflare Workers**
- React 19
- TypeScript 6
- Tailwind CSS v4
- Framer Motion
- Zustand
- Supabase (Postgres + RLS, Auth, Storage/CDN)
- **Cloudflare Workers** (deploy primario), **Cloudflare Pages** (`ciszu-facade` como fachada gratuita) y **Cloudflare Turnstile**
- **FreeDomain.one / DNSExit** (`ciszu.run.place`, `ciszu.work.gd`, `ciszu.linkpc.net`) como fachada gratuita
- **Vercel** como respaldo pausado (`VERCEL_PAUSED=true`) mientras se completa la migración
- **Netlify** registrado como PaaS en el sistema multi-PaaS por debajo de Vercel (deshabilitado hasta desplegar `ciszunetwork.netlify.app`)

## Rutas oficiales

| Proveedor | URL |
| --- | --- |
| Dominio propio (planificado) | `https://ciszu.com` · `https://network.ciszu.com` (alias del apex) |
| Cloudflare Workers | `https://ciszunetwork.ciszuko-antony.workers.dev` |
| FreeDomain (fachada) | `https://www.ciszu.run.place` · `https://www.ciszu.work.gd` · `https://www.ciszu.linkpc.net` (+ alias `network.ciszu.*`) |
| Vercel (respaldo pausado) | `https://ciszunetwork.vercel.app` |
| Netlify (PaaS registrado) | `https://ciszunetwork.netlify.app` (pendiente de despliegue) |
| Fachada Pages (origen CNAME) | `https://ciszu-facade.pages.dev` |

> La raíz de los dominios FreeDomain redirige a `www.*`; el enrutado dinámico/manual y la prioridad
> (`domain > facade > cf > vercel > netlify`) viven en `projects/ciszu/docs/documentation/SITE_ROUTING_SYSTEM.md`.

## Desarrollo

```bash
pnpm install
pnpm --filter ciszunetwork-website dev
```

## Build

```bash
pnpm --filter ciszunetwork-website build
# build Cloudflare/vinext
pnpm --filter ciszunetwork-website run build:vinext
# desplegar a Cloudflare Workers (requiere CLOUDFLARE_API_TOKEN)
pnpm --filter ciszunetwork-website run deploy:vinext
```
