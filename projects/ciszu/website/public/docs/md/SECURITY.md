CISZU NETWORK - DOCUMENTACIÓN OFICIAL
Nombre: SECURITY
Versión: 2.0.1
Actualización: 2027-01-02
Identificador: SECURITY_V2.0.1_2027_01_02_ciszunetwork

---

SEGURIDAD / SECURITY

[ESPAÑOL]
POLÍTICA DE SEGURIDAD DE CISZU NETWORK

La seguridad de los proyectos, datos y comunidad de Ciszu Network es una prioridad fundamental.

PRINCIPIOS DE SEGURIDAD
1. Privacidad: no compartimos información personal sin consentimiento explícito.
2. Transparencia: las acciones de seguridad se documentan y comunican.
3. Prevención: medidas proactivas contra vulnerabilidades y amenazas.
4. Mínimo privilegio: cada componente tiene solo los permisos necesarios.
5. Zero secretos en el repositorio: el repo es público y las credenciales viven solo en vault cifrado local y Bitwarden.

MEDIDAS IMPLEMENTADAS
Código y dependencias:
- pnpm con ignore-scripts=true para evitar ejecución de scripts maliciosos.
- TypeScript estricto, ESLint, Semgrep, CodeQL, gitleaks y auditorías de dependencias en CI.
- Prohibido dangerouslySetInnerHTML con datos de usuario; escape/sanitización nativa y CSP.
- Rate limiting en endpoints POST y validación con Zod/TypeBox.

Infraestructura:
- Cloudflare Workers/Pages con HTTPS forzado, WAF/Turnstile y cabeceras de seguridad.
- Supabase con Row Level Security (RLS) en todas las tablas, policies por comando y RPC para operaciones críticas.
- Middleware con CSP e IAST; variables de entorno fuera de git y secretos gestionados en vault cifrado.
- Backups de base de datos y documentación; monitoreo con UptimeRobot, Sentry y alertas ntfy.

Cuentas CISZU ID:
- Contraseñas con hash seguro, MFA opcional (email OTP, SMS, TOTP, passkeys), 20 códigos de recuperación y tickets de un solo uso.
- API tokens personales con prefijo, hash, scopes y verificación 2FA.
- Historial de dispositivos/sesiones, cierre remoto y aviso de nuevo dispositivo.
- Eliminación de cuenta con 15 días de recuperación y anonimización multiesquema.
- Testing accounts reales aisladas por web y con caducidad automática.

Comunidad:
- Verificación de cuentas en Discord, roles con permisos granulares, Automod y auditoría de moderación.

REPORTAR VULNERABILIDADES
Reporta cualquier vulnerabilidad a ciszunetwork@outlook.com con asunto "Seguridad". No divulgues el fallo públicamente hasta su resolución. Trabajamos para responder en un máximo de 48 horas.
No incluyas secretos reales en issues públicos.


---

[ENGLISH]
CISZU NETWORK SECURITY POLICY

The security of Ciszu Network projects, data, and community is a fundamental priority.

SECURITY PRINCIPLES
1. Privacy: we do not share personal information without explicit consent.
2. Transparency: security actions are documented and communicated.
3. Prevention: proactive measures against vulnerabilities and threats.
4. Least privilege: every component has only the permissions it needs.
5. Zero secrets in the repository: the repo is public and credentials live only in the local encrypted vault and Bitwarden.

IMPLEMENTED MEASURES
Code and dependencies:
- pnpm with ignore-scripts=true to prevent malicious script execution.
- Strict TypeScript, ESLint, Semgrep, CodeQL, gitleaks, and dependency audits in CI.
- dangerouslySetInnerHTML with user data is prohibited; native escaping/sanitization and CSP.
- Rate limiting on POST endpoints and Zod/TypeBox validation.

Infrastructure:
- Cloudflare Workers/Pages with forced HTTPS, WAF/Turnstile, and security headers.
- Supabase with Row Level Security (RLS) on all tables, per-command policies, and RPC for critical operations.
- CSP/IAST middleware; environment variables outside git and secrets managed in an encrypted vault.
- Database and documentation backups; monitoring with UptimeRobot, Sentry, and ntfy alerts.

CISZU ID accounts:
- Secure password hashing, optional MFA (email OTP, SMS, TOTP, passkeys), 20 recovery codes, and single-use tickets.
- Personal API tokens with prefix, hash, scopes, and 2FA verification.
- Device/session history, remote revocation, and new-device alerts.
- Account deletion with a 15-day recovery window and multi-schema anonymization.
- Real testing accounts isolated per website with automatic expiration.

Community:
- Discord account verification, granular role permissions, Automod, and moderation audit logs.

REPORTING VULNERABILITIES
Report any vulnerability to ciszunetwork@outlook.com with subject "Security". Do not disclose it publicly until resolved. We aim to respond within 48 hours.
Never include real secrets in public issues.
