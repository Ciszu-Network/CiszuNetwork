MUZICMANIA - DOCUMENTACIÓN OFICIAL
Nombre: SECURITY
Versión: 2.0.1
Actualización: 2027-01-02
Identificador: SECURITY_V2.0.1_2027_01_02_muzicmania

---

POLÍTICA DE SEGURIDAD / SECURITY POLICY

[ESPAÑOL]
Nuestra prioridad es mantener MuzicMania seguro para todos los jugadores.

MEDIDAS DE PROTECCIÓN:
- Cloudflare Workers/Pages con HTTPS, WAF/Turnstile, CSP e IAST.
- Supabase con Row Level Security (RLS) en todas las tablas, policies por comando y RPC para operaciones críticas.
- Validación de entradas y rate limiting en endpoints POST; protección XSS y sanitización.
- Cuenta CISZU ID 2027: contraseñas con hash seguro, MFA opcional (email OTP, SMS, TOTP, passkeys), 20 códigos de recuperación, API tokens personales con scopes y verificación 2FA, historial de dispositivos/sesiones y cierre remoto.
- Eliminación de cuenta con 15 días de recuperación y anonimización multiesquema; testing accounts reales restringidas por web.
- Anti-cheat con detección de valores alterados, puntuaciones imposibles y patrones de bot; sanciones y compensación ELO.
- Automod de auditoría, denuncias con apelaciones y registro de moderación.
- Dependencias auditadas en CI (pnpm audit, CodeQL, gitleaks, Semgrep) y secretos fuera del repositorio.

REPORTE DE VULNERABILIDADES:
Si encuentras un fallo crítico, contacta a ciszunetwork@outlook.com (asunto "Seguridad") antes de hacerlo público. No divulgues la vulnerabilidad hasta que sea resuelta.

PRÁCTICAS RECOMENDADAS:
- Nunca compartas tu contraseña ni códigos de recuperación.
- Activa MFA/passkeys en /settings/security.
- Usa navegadores y apps actualizados; descarga instaladores solo desde la web oficial.


---

[ENGLISH]
Our priority is to keep MuzicMania safe for all players.

PROTECTION MEASURES:
- Cloudflare Workers/Pages with HTTPS, WAF/Turnstile, CSP, and IAST.
- Supabase with Row Level Security (RLS) on all tables, per-command policies, and RPC for critical operations.
- Input validation and rate limiting on POST endpoints; XSS protection and sanitization.
- CISZU ID 2027 account: secure password hashing, optional MFA (email OTP, SMS, TOTP, passkeys), 20 recovery codes, personal scoped API tokens with 2FA verification, device/session history, and remote revocation.
- Account deletion with 15-day recovery and multi-schema anonymization; real testing accounts restricted per website.
- Anticheat detecting altered values, impossible scores, and bot patterns; sanctions and ELO compensation.
- Audit-only Automod, reports with appeals, and moderation logging.
- Dependencies audited in CI (pnpm audit, CodeQL, gitleaks, Semgrep) and secrets outside the repository.

VULNERABILITY REPORTING:
If you find a critical flaw, contact ciszunetwork@outlook.com (subject "Security") before making it public. Do not disclose the vulnerability until it is resolved.

RECOMMENDED PRACTICES:
- Never share your password or recovery codes.
- Enable MFA/passkeys in /settings/security.
- Use updated browsers and apps; download installers only from the official website.
