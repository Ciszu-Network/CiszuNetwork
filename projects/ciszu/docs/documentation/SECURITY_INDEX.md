# SECURITY_INDEX — Documentación de seguridad

La documentación que explica **con exactitud** cómo funcionan la autenticación,
las contraseñas, el MFA/TOTP/WebAuthn, el cifrado del vault, las políticas RLS,
el step-up del staff y la telemetría **no vive en este repositorio público**.

Está en la bóveda local `security/` (ignorada por Git) y en el backup cifrado
de Mega. Este índice solo describe qué hay y cómo solicitarlo.

## Público (sí está en el repo)

- `SECURITY.md` — cómo reportar una vulnerabilidad.
- `projects/ciszu/docs/documentation/SECURITY_PUBLIC_PROTOCOLS.md` — reglas de divulgación responsable.
- `AGENTS.md` §7 — checklist de seguridad para contribuciones.

## Fuera del repo (bóveda local)

- Autenticación y contraseñas: `AUTH_SYSTEM`, `AUTH_HARDENING_SYSTEM`, `LOGIN_REGISTER_PROTOCOLS`, `ACCOUNT_SYSTEM`.
- MFA/TOTP/WebAuthn: `AUTH_MFA_PLAN`.
- Cifrado y secretos: `VAULT_SYSTEM`, `CIBERSECURITY_SYSTEM`, `SECURITY_PROTOCOLS`, `DEVSECOPS_SYSTEM`.
- Autorización y consolas: `ACCESS_CONTROL_SYSTEM`, `CONSOLE_SECURITY_SYSTEM`.
- Telemetría y OSINT: `TELEMETRY_SYSTEM`.
- Releases firmados: `RELEASE_POLICY_SYSTEM`.
- Estado interno: `SESSION_HANDOVER_REPORT`.

## Acceso

Solo el owner del ecosistema (Ciszuko Antony) y el staff autorizado. Se solicita
por los canales oficiales de contacto; nunca se comparte por issues, PRs ni
comentarios públicos.

## Regla

Ningún documento de esta lista, ninguna migración SQL, ningún script de
migración y ninguna clave debe volver al repositorio público. Si se detecta una
exposición: rotar la credencial, retirar el archivo y registrar el incidente.

_Última revisión: 8 dic 2026._
