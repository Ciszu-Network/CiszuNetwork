# PROJECT_STATE — Estado de Ciszuko Antony Portfolio

Versión: 1.1.1
Actualización: 2027-01-02
Identificador: PROJECT_STATE_V1.1.1_2027_01_02_ciszunetwork

> **Definición**: estado actual del proyecto **Ciszuko Antony Portfolio** (portfolio personal
> de Ciszuko Antony): website, documentación y estructura. Documento vivo: se actualiza en
> cada sesión. Solo lo edita Ciszuko Antony.


## Actualización 2027 (2 Ene 2027)

- **Website:** activo en Cloudflare Workers (antony.ciszu.run.place) con fachada FreeDomain y Vercel pausado como respaldo; PWA/PDWA instalable, certificados, música, proyectos y redes oficiales.
- **Cuenta y soporte:** CISZU ID compartido con el ecosistema (2FA, passkeys, API tokens); soporte con tickets reales, referencia y aviso por correo; contacto y feedback con el pipeline compartido; ciclo de eliminación/recuperación de cuenta de 15 días y enlace por UUID/correo.
- **Actualización documental:** documentation y documentos públicos (txt, md, docx y pdf) refrescados a 2027 y sincronizados en `website/public/docs`; ayuda, FAQ e Information actualizados con el estado real de 2027.

## Estado actual

| Componente | Estado | Notas |
|---|---|---|
| Website | ✅ Activo | Portfolio personal en Cloudflare Workers + fachada FreeDomain |
| Stats | ✅ Completo | Página `/stats` leyendo métricas reales desde `ciszukoantony_stats` (Supabase) |
| Changelog | ✅ Completo | Página `/changelog` con filtros, búsqueda, orden, paginación y likes con login |
| Support | ✅ Completo | Página `/support` con sistema de tickets (tabla `ciszukoantony_tickets`) y AuthWarningModal |
| Disclaimers | ✅ Actualizado | Soporte de botones de acción (`--action "Texto|URL"` o `--action "OK|close"`) en devcon y componente `DisclaimerStack` |
| Documentación | ✅ Completa | Todos los formatos |
| documentation | ✅ Completo | 14 archivos actualizados a 2027 |
| public/docs/ | ✅ Sincronizado | txt, md, docx y pdf en website/public/docs/ |

## Notas (10 nov 2026)

- Auditoría documental: fechas de revisión refrescadas; sin cambios funcionales en el portfolio en esta sesión.
- Estado de Vercel: pausa por fair use hasta el 7 dic 2026; el portfolio sigue servido desde el último deploy válido.

## Stack

- Next.js 15 + TypeScript + Tailwind 4 + framer-motion
- pnpm + Vercel

ÚLTIMA ACTUALIZACIÓN: 2027-01-02

_Última revisión: 2027-01-02._
