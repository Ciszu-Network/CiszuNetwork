# Ciszuko Antony — Portfolio

Sitio web oficial de **Ciszuko Antony**, CEO & Fundador de **Ciszu Network**.

## Stack

- **Next.js 15** (App Router) + **vinext / Cloudflare Workers** (deploy primario)
- **React 19** + **TypeScript**
- **Tailwind CSS v4** + Framer Motion
- **Supabase** (Auth, Postgres/RLS, Storage/CDN)
- **Cloudflare Workers** (deploy primario) + **Cloudflare Pages** (`ciszu-facade` como fachada) + **Turnstile** (widget propio)
- **FreeDomain.one / DNSExit** (`ciszu.run.place`, `ciszu.work.gd`, `ciszu.linkpc.net`) como fachada gratuita
- **Vercel** como respaldo pausado (`VERCEL_PAUSED=true`)
- **Netlify** registrado como PaaS por debajo de Vercel (deshabilitado hasta desplegar `ciszukoantony.netlify.app`)

## Rutas oficiales

| Proveedor | URL |
| --- | --- |
| Dominio propio (planificado) | `https://antony.ciszu.com` |
| Cloudflare Workers (activo) | `https://ciszukoantony.ciszuko-antony.workers.dev` |
| FreeDomain (fachada) | `https://antony.ciszu.run.place` · `https://antony.ciszu.work.gd` · `https://antony.ciszu.linkpc.net` |
| Vercel (respaldo pausado) | `https://ciszukoantony.vercel.app` |
| Netlify (PaaS registrado) | `https://ciszukoantony.netlify.app` (pendiente de despliegue) |

> El routing entre proveedores es `dynamic` por defecto (o manual por owner) y se documenta en
> `projects/ciszu/docs/documentation/SITE_ROUTING_SYSTEM.md`.

## Desarrollo

```bash
pnpm install
pnpm --filter ciszukoantony-website dev
```

## Build

```bash
pnpm --filter ciszukoantony-website build        # Next.js
pnpm --filter ciszukoantony-website run build:vinext  # Cloudflare Workers
pnpm --filter ciszukoantony-website run deploy:vinext # desplegar a Cloudflare Workers
```

---

&copy; 2024-2027 Ciszu Network — Ciszuko Antony. MIT License.
