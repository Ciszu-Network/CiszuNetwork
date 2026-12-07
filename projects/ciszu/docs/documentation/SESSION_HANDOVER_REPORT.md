# SESSION_HANDOVER_REPORT — Estado compacto 7 dic 2026

**Versión:** 1.0.0
**Actualización:** 7 de diciembre de 2026
**Identificador:** CZ-HANDOVER-2026-12-07
**Definición:** resumen de continuidad para retomar el ecosistema sin releer la sesión completa.

---

## 1. Estado de producción

- Vercel desbloqueado; las cuatro webs responden 200.
- `VERCEL_PAUSED=false`; deploys manuales por `workflow_dispatch`.
- Changelogs live: 2.8.0 (ciszu), 2.10.0 (antony), 2.7.0 (bot), 2.6.5 (launcher).
- Top.gg: propuesta enviada; bot restaurado desde backup.
- Supabase/CDN operativos; CV 2027 subido al CDN.

## 2. Launcher

- Versión actual: **2.6.5**, obligatoria (`minimumSupported.beta = 2.6.5`).
- Windows y Linux publicados; manifiesto firmado; descargas 200.
- Login directo `/api/launcher/login` (sin webview), BotID invisible y rate limit.
- Guard de staff: rol staff exige clave `ELEV-` de DEV CON.
- Instalador oscuro por defecto, botón de tema, modo claro pulido y reapertura tras actualizar.
- Recovery/2FA del launcher: pendiente de la Fase 5 del plan MFA.

## 3. Autenticación

- 2FA por email (OTP `C-XXX XXX`) ya existe en `AccountSettingsPanel`.
- TOTP, passkey/WebAuthn, llave USB, SMS y recovery codes: **planificados, no implementados**.
- Plan completo: `AUTH_MFA_PLAN.md` (fases 0-6, modelo de datos, seguridad).
- Problema abierto: `fplayers` falla también en la web; es credenciales/estado de cuenta, no launcher.

## 4. Consolas

- STAFFCON/CUSTOMERSCON cargan `tui.ps1`; ya no falla `Show-TuiMenu`.
- Kill switch corregido; prompts con nombre de variable del vault.
- Step-up robusto ante fallo de BotID.
- Telemetría STAFFCON: proyecto → usuario/UUID/email → IP, radar 10 s, informes en `services/telemetry/`.
- OSINT automático con Maigret/Sherlock en el primer ciclo.

## 5. Privacidad

- `.gitignore`: `services/telemetry/` y `**/osint/`.
- `tools/`, `scripts/` y `services/` fuera del repo público.
- Nunca commitear informes OSINT/telemetría ni secretos.

## 6. Repo y verificaciones

- `pnpm typecheck`, `pnpm lint:all`, 416 tests unitarios en verde en la última pasada completa.
- `next build` ×4 en verde (antes de los últimos cambios de auth).
- CodeQL 0 abiertos; Dependabot 0 abiertos.
- Commits recientes: `371fd3e2` (Linux 2.6.5 obligatorio), `820f4406` (guard staff), `038b3c1c` (gitignore telemetría/OSINT).

## 7. Siguiente paso

1. Aprobar dependencias del plan MFA (`otpauth`, `qrcode`, `@simplewebauthn/server`, `@simplewebauthn/browser`, `libphonenumber-js`).
2. Ejecutar Fase 0: migración de tablas y RLS.
3. Fase 1: identificadores múltiples + recovery codes + forgot.
4. Fase 2: TOTP; Fase 3: passkeys/llave USB; Fase 4: SMS y políticas por sitio.
5. Fase 5: launcher; Fase 6: endurecimiento y rollout.

## 8. Archivos clave

- `AUTH_MFA_PLAN.md`
- `ECOSYSTEM_MAINTENANCE_REPORT.md`
- `VERCEL_USAGE_PLAN.md`
- `launcher/src-tauri/src/main.rs`
- `launcher/src-tauri/splash/launcher.js`
- `website/src/app/api/launcher/login/route.ts`
- `scripts/telemetry-radar.js` (local, gitignored)
- `tools/consoles/{staffcon,customerscon,console-guard,tui}.ps1` (local, gitignored)

_Última revisión: 7 dic 2026._
