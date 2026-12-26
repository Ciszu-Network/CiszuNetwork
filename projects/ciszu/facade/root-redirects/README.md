# Root redirects for FreeDomain/DNSExit roots

Sitios estáticos mínimos para redirigir con **301 real** las raíces
`ciszu.run.place`, `ciszu.work.gd` y `ciszu.linkpc.net` a su `www.*`
(que sigue apuntando por CNAME a `ciszu-facade.pages.dev`).

## Estado actual verificado (25 dic 2026)

| Raíz | Proveedor | Apex A | Redirect 301 | Estado |
| --- | --- | --- | --- | --- |
| `ciszu.run.place` | **redirect.pizza Free** | `89.106.200.1` | `https://ciszu.run.place/<path>?<query>` → `https://www.ciszu.run.place/<path>?<query>` | **Activo y verificado** (TLS + 301) |
| `ciszu.work.gd` | **redirect.pizza Free** | `89.106.200.1` | `https://ciszu.work.gd/<path>?<query>` → `https://www.ciszu.work.gd/<path>?<query>` | **Activo y verificado** (TLS + 301; www 308 al canónico) |
| `ciszu.linkpc.net` | **redirect.pizza Free** | `89.106.200.1` | `https://ciszu.linkpc.net/<path>?<query>` → `https://www.ciszu.linkpc.net/<path>?<query>` | **Activo y verificado** (TLS + 301; www 308 al canónico) |

- Las tres raíces usan redirect.pizza Free (3/5 hostnames) con apex A `89.106.200.1`,
  AAAA opcional `2a12:5240::1`, TLS Let's Encrypt y 301 con path + query forwarding.
- El sitio Netlify `ciszu-roots-runplace` queda como respaldo de `ciszu.run.place`;
  Netlify rechazó `work.gd`/`linkpc.net` (dominio padre gestionado por Netlify DNS en otro
  equipo / propiedad de otra cuenta).
- En DNSExit los CNAME de los subdominios apuntan a `ciszu-facade.pages.dev`; las raíces
  ya tienen los A de la tabla y el URL Forwarding de DNSExit está retirado (el trial vence
  el 2026-12-26 y ya no se usa).
- Las carpetas `ciszu.run.place/`, `ciszu.work.gd/` y `ciszu.linkpc.net/` contienen
  `_redirects` (`/* https://www.<dominio>/:splat 301!`) e `index.html` como respaldo estático.

Verificación:

```bash
dig +short A ciszu.run.place        # 89.106.200.1
dig +short A ciszu.work.gd          # 89.106.200.1
dig +short A ciszu.linkpc.net       # 89.106.200.1
curl -sI https://ciszu.run.place/   # 301 -> https://www.ciszu.run.place/
curl -sI https://ciszu.work.gd/     # 301 -> https://www.ciszu.work.gd/
curl -sI https://ciszu.linkpc.net/  # 301 -> https://www.ciszu.linkpc.net/
curl -sI https://www.ciszu.work.gd/ # 308 -> https://www.ciszu.run.place/
```

Notas operativas completas en
`projects/ciszu/docs/documentation/SITE_ROUTING_SYSTEM.md` §6.3. Credenciales
de Netlify y redirect.pizza en el vault cifrado (`services/supabase/.env`).
