# AUTH_MFA_PLAN — Autenticación por capas, TOTP y WebAuthn

**Versión:** 1.0.0
**Actualización:** 7 de diciembre de 2026
**Identificador:** CZ-AUTH-MFA-2026-12
**Definición:** plan de implementación para el CISZU ID por capas: identificadores múltiples, recuperación con códigos de un solo uso, 2FA/MFA por email, SMS, TOTP, passkey y llave USB, con políticas por proyecto y UI dinámica.

---

## 1. Objetivo

Pasar del login actual (email/usuario + contraseña + OTP por email opcional) a un sistema por capas:

- **Capa 1 — Identidad:** username, email o teléfono + contraseña; OAuth; recuperación y forgot.
- **Capa 2 — Verificación:** OTP email, OTP SMS, TOTP (Google Authenticator/Authy), passkey (WebAuthn) o llave USB de seguridad.
- **Capa 3 — Política:** cada web decide qué factores acepta, cuáles exige y en qué orden; la UI solo muestra lo disponible.
- **Recovery:** 20 códigos de un solo uso por usuario en un `.txt` generado una vez.
- **Desactivado por defecto:** una cuenta sin capa 2 entra solo con contraseña; al añadir factores sube su nivel de confianza.

---

## 2. Estado actual del CISZU ID

- Supabase Auth con email + contraseña; perfiles por schema (`muzicmania`, `ciszubot`, `ciszu`, `ciszukoantony`).
- 2FA por email ya implementado (`two_factor_codes`/`two_factor_settings`, endpoints `/api/auth/2fa/*`, UI en `AccountSettingsPanel`).
- OAuth Google/Microsoft existente.
- Launcher con login directo (`/api/launcher/login`), guard de staff `ELEV-` y BotID.
- No existe TOTP, passkey/WebAuthn ni códigos de recuperación.

---

## 3. Modelo de datos propuesto

Tablas en schema `public` (compartidas) o `internal` para datos sensibles:

| Tabla | Campos clave |
| --- | --- |
| `account_identifiers` | `user_id`, `site`, `kind` (`username`/`email`/`phone`), `value_normalized`, `verified_at`, `created_at`; unique `(site, kind, value_normalized)` |
| `mfa_factors` | `id`, `user_id`, `site`, `type` (`email`/`sms`/`totp`/`webauthn`), `label`, `secret_encrypted` (solo TOTP), `credential_id`, `public_key`, `sign_count`, `transports`, `created_at`, `last_used_at`, `disabled_at` |
| `mfa_challenges` | `id`, `user_id`, `factor_id`, `challenge`, `expires_at`, `consumed_at`, `attempts` |
| `recovery_codes` | `id`, `user_id`, `code_hash`, `used_at`, `created_at`; 20 por lote |
| `site_auth_policy` | `site`, `factors_enabled` jsonb, `required_level`, `priority` jsonb, `recovery_enabled`, `remember_days` |
| `auth_events` | `id`, `user_id`, `site`, `kind`, `ip`, `user_agent`, `created_at`, `metadata` jsonb |

Reglas:

- RLS obligatoria; solo `service_role` para escrituras internas.
- `secret_encrypted` con AES-256-GCM y clave `MFA_ENCRYPTION_KEY` del vault.
- Códigos de recuperación con HMAC-SHA256 (nunca en claro).
- WebAuthn guarda clave pública, `credential_id`, contador y transports; nunca claves privadas.

---

## 4. Flujos

### 4.1 Login capa 1

1. El usuario escribe username, email o teléfono.
2. RPC `auth_resolve_identifier(site, identifier)` normaliza y resuelve sin revelar si existe.
3. Contraseña contra Supabase Auth; rate limit por IP + identificador y lockout progresivo.
4. Si la cuenta tiene factores y la política lo exige, se emite un ticket temporal `mfa_ticket` (5 min) y se pasa a capa 2.
5. Sin factores, sesión normal (aal1).

### 4.2 Capa 2 (selección dinámica)

- El backend devuelve solo los factores activos del usuario en esa web y la prioridad de `site_auth_policy`.
- UI muestra un selector: OTP email, OTP SMS, TOTP, passkey/llave USB.
- Cada método tiene su challenge y verificación; al superar uno se emite `aal2` (cookie firmada 12 h o 30 días con “recordarme”).
- Código de recuperación como último recurso; consume un código y fuerza a regenerar el lote.

### 4.3 Recuperación de contraseña / usuario

- “Olvidé mi contraseña”: verificar por email o SMS; después permitir nueva contraseña.
- “Olvidé mi usuario”: verificar por email/teléfono y enviar el username enmascarado.
- Todo con rate limit, respuestas genéricas y auditoría.

### 4.4 Recovery codes

- Se generan al activar el primer factor (o a petición).
- 20 códigos en un `.txt` descargable una sola vez: `ciszuid-<username>-recovery-<fecha>.txt`.
- Se muestran una vez; en BD solo hashes; regenerar invalida los anteriores.
- En la UI: “Descargar códigos” + aviso de que no se volverán a mostrar.

### 4.5 OAuth

- Mantener Google/Microsoft.
- Vincular identidad OAuth a la cuenta existente; si el email ya existe, pedir contraseña o verificación antes de fusionar.
- Nunca crear cuentas duplicadas por OAuth.

---

## 5. Paquetes y herramientas

| Necesidad | Paquete |
| --- | --- |
| TOTP | `otpauth` |
| QR | `qrcode` (SVG en servidor) |
| WebAuthn servidor | `@simplewebauthn/server` |
| WebAuthn cliente | `@simplewebauthn/browser` |
| Teléfonos | `libphonenumber-js` (normalización E.164) |

Instalación en la raíz y en las webs que ejecuten passkeys; el servidor WebAuthn vive en las rutas API de cada web con su `rpID`/`origin`.

---

## 6. Fases

### Fase 0 — Auditoría y esquema (1 sesión)
- Revisar tablas/auth actuales.
- Migración SQL de las 6 tablas + RLS + políticas.
- Variables `MFA_ENCRYPTION_KEY`, `WEBAUTHN_RP_ID`, `WEBAUTHN_ORIGIN`.
- Criterio: migración aplicada y asesores de Supabase sin errores.

### Fase 1 — Identificadores y recuperación (1-2 sesiones)
- Normalización de username/email/teléfono.
- RPC de resolución y login por cualquiera de los tres.
- Forgot de contraseña/usuario.
- Criterio: login con los 3 identificadores y recuperación con email/teléfono.

### Fase 2 — TOTP (1 sesión)
- Enrollment: secreto + QR + verificación de código.
- Desactivación con contraseña.
- Gateo `aal2` en login web y launcher.
- Criterio: cuenta con TOTP exige código tras contraseña; recovery code funciona.

### Fase 3 — WebAuthn/passkey y llave USB (1-2 sesiones)
- Registro de credenciales (`navigator.credentials.create`).
- Login (`navigator.credentials.get`) con challenge y verificación de origen.
- Soporte de llave USB como transporte `usb`.
- Criterio: passkey y llave USB permiten entrar sin TOTP; se puede revocar cada credencial.

### Fase 4 — SMS y políticas por sitio (1-2 sesiones)
- Proveedor SMS, verificación de teléfono y OTP.
- `site_auth_policy` editable desde STAFFCON/DEV CON.
- UI dinámica: solo muestra factores activos; orden por prioridad.
- Criterio: una cuenta con SMS pero sin email usa SMS; una con passkey puede elegir passkey.

### Fase 5 — Launcher y paridad (1 sesión)
- `/api/launcher/login` devuelve `mfa_required` + factores.
- UI del launcher para seleccionar método y verificar.
- Guard de staff `ELEV-` se mantiene como capa adicional para staff.
- Criterio: login del launcher con TOTP/passkey/recovery.

### Fase 6 — Endurecimiento y rollout (1 sesión)
- Rate limits, auditoría, detección de enumeración, pruebas E2E.
- Activación progresiva por web; desactivado por defecto.
- Criterio: 0 hallazgos CodeQL/DAST y pruebas de todos los métodos.

---

## 7. Seguridad

- Secretos TOTP cifrados; nunca en logs ni en el cliente después del enrollment.
- Challenge de un solo uso, TTL 5 min, ligado a user+factor+site.
- WebAuthn: verificar `origin`, `rpID`, `challenge`, `type`, `signCount`; rechazar credenciales duplicadas.
- Recovery codes: hash HMAC, un solo uso, regeneración invalida el lote.
- Rate limit por IP y por cuenta; backoff y suspensión temporal.
- Respuestas genéricas en forgot/login para evitar enumeración.
- Auditoría en `auth_events` con IP/UA y resultado.
- RLS en todas las tablas; asesores de Supabase sin avisos.

---

## 8. Compatibilidad

- Las cuentas actuales siguen entrando con contraseña + OTP email si lo tienen.
- Los factores son opcionales y por sitio; una web puede exigir más que otra.
- El launcher mantiene login directo y guard de staff; la capa 2 se añade después de la contraseña.
- No se elimina el 2FA por email existente; se convierte en un factor más.

---

## 9. Criterios de aceptación globales

1. Login con username, email o teléfono + contraseña.
2. Forgot de contraseña y de usuario funcionando por email y teléfono.
3. 20 recovery codes generados una vez, hashes en BD, archivo descargable.
4. TOTP enrolable y exigible; QR y códigos de respaldo.
5. Passkey y llave USB enrolables, revocables y usables para login.
6. Selector de factores dinámico por sitio (solo los configurados).
7. Launcher soporta los mismos factores.
8. 0 vulnerabilidades abiertas y pruebas E2E de cada flujo.

_Última revisión: 7 dic 2026. Relacionado: `AUTH_SYSTEM.md`, `LOGIN_REGISTER_PROTOCOLS.md`, `ACCOUNT_SYSTEM.md`, `SECURITY_PROTOCOLS.md`._
