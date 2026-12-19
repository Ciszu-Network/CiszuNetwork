# MuzicMania - Web Rhythm Portal (Private Repo)

Bienvenido a **MuzicMania 2.0**.
Este es el repositorio privado del juego, migrado a una arquitectura Full-Stack con **Next.js 15, Tailwind CSS v4 y Supabase**.

## 🛠️ Stack Tecnológico
- **Frontend**: Next.js 15 (React), TypeScript, Tailwind CSS v4.
- **Backend & Base de Datos**: Supabase (Postgres, RPC, RLS).
- **Hosting / Edge**: Cloudflare Workers + `vinext` (migración multi-PaaS) con **Cloudflare Pages** (`ciszu-facade`) como fachada gratuita **FreeDomain.one/DNSExit**; **Vercel** queda como respaldo pausado (`VERCEL_PAUSED=true`).
- **Desktop (Futuro)**: Tauri.
- **Package Manager**: pnpm.

## 🌐 Rutas oficiales

| Proveedor | URL |
| --- | --- |
| Dominio propio (planificado) | `https://muzicmania.ciszu.com` |
| Cloudflare Workers | `https://muzicmania.ciszuko-antony.workers.dev` |
| FreeDomain (fachada) | `https://muzicmania.ciszu.run.place` · `https://muzicmania.ciszu.work.gd` · `https://muzicmania.ciszu.linkpc.net` |
| Vercel (respaldo pausado) | `https://muzicmania.vercel.app` |

> Detalle de prioridad `domain > facade > cf > vercel`, modo `dynamic`/manual y health checks en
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

```bash
pnpm --filter muzicmania-website run build:vinext
pnpm --filter muzicmania-website run deploy:vinext
```

*Nota: La documentación interna y de agentes IA se encuentra en la carpeta `/supabase/ia/documentation/`.*
