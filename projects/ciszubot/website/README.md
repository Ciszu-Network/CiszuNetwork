# CiszuBot — Web oficial y dashboard

Landing web y dashboard del bot multisocial **CiszuBot** de **Ciszu Network**.

## Stack

- **Next.js 15** (App Router) + React 19 + TypeScript 6 + Tailwind CSS 4 + Zustand + TanStack Query
- **Supabase** (Postgres/RLS, Auth, Storage/CDN)
- **Cloudflare Workers** + `vinext` (deploy primario multi-PaaS) y **Cloudflare Pages** (`ciszu-facade`) como fachada gratuita **FreeDomain.one/DNSExit**
- **Cloudflare Turnstile** (widget propio de la web)
- **Vercel** como respaldo pausado (`VERCEL_PAUSED=true`)
- **Netlify** registrado como PaaS por debajo de Vercel (deshabilitado hasta desplegar `ciszubot.netlify.app`)

## Rutas oficiales

| Proveedor | URL |
| --- | --- |
| Dominio propio (planificado) | `https://bot.ciszu.com` |
| Cloudflare Workers | `https://ciszubot.ciszuko-antony.workers.dev` |
| FreeDomain (fachada) | `https://bot.ciszu.run.place` · `https://bot.ciszu.work.gd` · `https://bot.ciszu.linkpc.net` |
| Vercel (respaldo pausado) | `https://ciszubot.vercel.app` |
| Netlify (PaaS registrado) | `https://ciszubot.netlify.app` (pendiente de despliegue) |

> El bot en sí corre 24/7 en Bot-Hosting (`projects/ciszubot/discord-bot`, Docker + Node 24);
> el routing de la web vive en `projects/ciszu/docs/documentation/SITE_ROUTING_SYSTEM.md`.

## Desarrollo

```bash
pnpm install
pnpm --filter ciszubot-website dev
```

## Build

```bash
pnpm --filter ciszubot-website build
# Cloudflare Workers (vinext)
pnpm --filter ciszubot-website run build:vinext
pnpm --filter ciszubot-website run deploy:vinext
```
