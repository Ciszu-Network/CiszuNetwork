# MuzicMania - Web Rhythm Portal (Private Repo)

Bienvenido a **MuzicMania 2.0**.
Este es el repositorio privado del juego, migrado a una arquitectura Full-Stack con **Next.js 15, Tailwind CSS v4 y Supabase**.

## 🛠️ Stack Tecnológico
- **Frontend**: Next.js 15 (React), TypeScript, Tailwind CSS v4.
- **Backend & Base de Datos**: Supabase (Postgres, RPC, RLS).
- **Hosting / Edge**: Cloudflare Workers + `vinext` (migración multi-PaaS) con **Cloudflare Pages** (`ciszu-facade`) como fachada gratuita **FreeDomain.one/DNSExit**; **Vercel** queda como respaldo pausado (`VERCEL_PAUSED=true`) y **Netlify** registrado como PaaS por debajo de Vercel (deshabilitado hasta desplegar `muzicmania.netlify.app`).
- **Desktop (Futuro)**: Tauri.
- **Package Manager**: pnpm.

## 🌐 Rutas oficiales

| Proveedor | URL |
| --- | --- |
| Dominio propio (planificado) | `https://muzicmania.ciszu.com` |
| Cloudflare Workers | `https://muzicmania.ciszuko-antony.workers.dev` |
| FreeDomain (fachada) | `https://muzicmania.ciszu.run.place` · `https://muzicmania.ciszu.work.gd` · `https://muzicmania.ciszu.linkpc.net` |
| Vercel (respaldo pausado) | `https://muzicmania.vercel.app` |
| Netlify (PaaS registrado) | `https://muzicmania.netlify.app` (pendiente de despliegue) |

> Detalle de prioridad `domain > facade > cf > vercel > netlify`, modo `dynamic`/manual y health checks en
> `projects/ciszu/docs/documentation/SITE_ROUTING_SYSTEM.md`.

## 🚀 Inicio Rápido (Desarrollo Local)

1. Instalar dependencias:
   ```bash
   pnpm install
   ```

2. Ejecutar servidor de desarrollo:
   ```bash
   pnpm run dev
   ```

3. (Solo Administradores) Sincronizar Base de Datos Local:

   ```bash
   npx supabase link --project-ref <tu_project_id>
   npx supabase db push
   ```

## Build y deploy Cloudflare

`build:vinext` ejecuta también `scripts/prune-cloudflare-assets.mjs`: elimina
`downloads/` (~1,35 GB ignorados por Git) del bundle de Cloudflare Assets y lo
añade a `.assetsignore`; las descargas se sirven por API/GitHub Releases. El
límite de Workers Assets es 25 MiB por archivo.

```bash
pnpm --filter muzicmania-website run build:vinext
pnpm --filter muzicmania-website run deploy:vinext
```

*Nota: La documentación interna y de agentes IA se encuentra en la carpeta `/supabase/ia/documentation/`.*
