CISZUKO ANTONY - DOCUMENTACIÓN OFICIAL
Nombre: SECURITY
Versión: 2.0.1
Actualización: 2027-01-02
Identificador: SECURITY_V2.0.1_2027_01_02_ciszukoantony

---

SEGURIDAD / SECURITY

[ESPAÑOL]
SEGURIDAD DEL PORTFOLIO Y CUENTA

PRINCIPIOS:
- Privacidad y mínimo privilegio.
- Sin secretos en el repositorio público.
- Validación de entradas, rate limiting en POST y CSP/IAST.

MEDIDAS IMPLEMENTADAS:
- Cloudflare Workers con HTTPS forzado, cabeceras de seguridad y WAF/Turnstile.
- Supabase con RLS en todas las tablas; Drizzle/Zod para validación.
- CISZU ID 2027: contraseñas con hash, MFA (email OTP, SMS, TOTP, passkeys), 20 códigos de recuperación, tickets de un solo uso, API tokens con scopes y hash, historial de dispositivos/sesiones.
- Eliminación de cuenta con 15 días de recuperación y anonimización multiesquema.
- Testing accounts reales restringidas por web y con caducidad automática.
- Dependencias auditadas en CI (pnpm audit, CodeQL, gitleaks, Semgrep).

REPORTE DE VULNERABILIDADES:
Envía un correo a ciszunetwork@outlook.com con asunto "Seguridad". No divulgues el fallo públicamente hasta su resolución. No incluyas datos personales ni secretos en issues públicos.


---

[ENGLISH]
PORTFOLIO AND ACCOUNT SECURITY

PRINCIPLES:
- Privacy and least privilege.
- No secrets in the public repository.
- Input validation, rate limiting on POST, and CSP/IAST.

IMPLEMENTED MEASURES:
- Cloudflare Workers with forced HTTPS, security headers, and WAF/Turnstile.
- Supabase with RLS on all tables; Drizzle/Zod validation.
- CISZU ID 2027: hashed passwords, MFA (email OTP, SMS, TOTP, passkeys), 20 recovery codes, single-use tickets, scoped hashed API tokens, device/session history.
- Account deletion with 15-day recovery and multi-schema anonymization.
- Real testing accounts restricted per website with automatic expiration.
- Dependencies audited in CI (pnpm audit, CodeQL, gitleaks, Semgrep).

VULNERABILITY REPORTING:
Email ciszunetwork@outlook.com with subject "Security". Do not disclose publicly until resolved. Never include personal data or secrets in public issues.
