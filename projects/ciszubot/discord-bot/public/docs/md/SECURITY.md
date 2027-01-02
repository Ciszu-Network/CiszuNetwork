CISZUBOT - DOCUMENTACIÓN OFICIAL
Nombre: SECURITY
Versión: 2.5.6
Actualización: 2027-01-02
Identificador: SECURITY_V2.5.6_2027_01_02_ciszubot

---

SEGURIDAD / SECURITY

[ESPAÑOL]
SEGURIDAD DEL BOT

TOKEN Y CREDENCIALES:
- El token de Discord y las claves de Supabase se almacenan en el vault/entorno seguro (no versionado).
- No compartir tokens ni commitearlos; el repositorio es público.
- Rotar credenciales ante cualquier sospecha y registrar el incidente.

SERVICIO HTTP Y DASHBOARD:
- El microservicio NestJS/Fastify no se expone públicamente; el dashboard corre en Cloudflare Workers con OAuth de Discord y cookie HMAC.
- Rate limiting en endpoints POST; validación de entradas y comprobación real de permisos del bot.
- CSP/IAST en la web; RLS activo en todas las tablas de Supabase.

COMANDOS Y DATOS:
- confess publica el mensaje y elimina el original (anonimato); no se almacenan confesiones.
- Datos de economía, niveles, tickets y preferencias con RLS y acceso restringido.
- Automod y sanciones con auditoría; no se exponen datos entre servidores.

CUENTAS:
- Integración con CISZU ID 2027: MFA/passkeys, códigos de recuperación, API tokens y eliminación con recuperación de 15 días.
- Testing accounts reales restringidas a esta web.

DEPENDENCIAS:
- Mantener discord.js, NestJS, Fastify y Supabase actualizados.
- Ejecutar auditorías en CI (pnpm audit, CodeQL, gitleaks, Semgrep).
- Usar pnpm con ignore-scripts=true.


---

[ENGLISH]
BOT SECURITY

TOKEN AND CREDENTIALS:
- Discord token and Supabase keys are stored in the encrypted vault/safe environment (not versioned).
- Do not share or commit tokens; the repository is public.
- Rotate credentials on any suspicion and log the incident.

HTTP SERVICE AND DASHBOARD:
- The NestJS/Fastify microservice is not publicly exposed; the dashboard runs on Cloudflare Workers with Discord OAuth and HMAC cookie.
- Rate limiting on POST endpoints; input validation and real bot permission checks.
- CSP/IAST on the web; RLS enabled on all Supabase tables.

COMMANDS AND DATA:
- confess posts the message and deletes the original (anonymous); confessions are not stored.
- Economy, levels, tickets, and preferences data with RLS and restricted access.
- Automod and sanctions with audit logs; no cross-server data exposure.

ACCOUNTS:
- CISZU ID 2027 integration: MFA/passkeys, recovery codes, API tokens, and 15-day deletion recovery.
- Real testing accounts restricted to this website.

DEPENDENCIES:
- Keep discord.js, NestJS, Fastify, and Supabase updated.
- Run CI audits (pnpm audit, CodeQL, gitleaks, Semgrep).
- Use pnpm with ignore-scripts=true.
