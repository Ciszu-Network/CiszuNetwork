# API_TOKENS_SYSTEM — API tokens personales de CISZU ID

**Versión:** 1.0.0
**Actualización:** 2026-12-27
**Identificador:** API_TOKENS_SYSTEM_V1.0.0_2026_12_27_ciszunetwork
**Definición:** sistema de tokens de API personales por cuenta y por website de Ciszu Network (CiszuNetwork, CiszukoAntony, CiszuBot y MuzicMania), con prefijos aislados, hash en base de datos, scopes granulares, verificación 2FA obligatoria y gestión desde Seguridad de la cuenta.

**Estado (27 dic 2026):** implementado en las 4 webs. Migración `20261226000006_ciszu_api_tokens.sql` aplicada en Supabase; handlers y utilidades en `packages/utils/src/apiTokens.ts` y `apiTokenRoutes.ts`; UI compartida `packages/ui/src/auth/ApiTokensSection.tsx`; E2E de API verificado (creación con 2FA, scopes, aislamiento por website, pausa/reanudación, renovación, rollback, historial y borrado) y UI verificada con Playwright.

---

## 1. Concepto

Un API token personal permite a una cuenta usar las APIs de **una sola web** del ecosistema sin exponer su contraseña ni su sesión. Los tokens no son credenciales de cuenta completas: están limitados por `scopes` y por una lista blanca de rutas. Acciones sensibles como jugar, reclamar recompensas, comprar, operar economía, gestionar la cuenta o gestionar los propios tokens **nunca** están disponibles con un API token.

Reglas de producto:

- Cada token pertenece a un usuario (`user_id`) y a un website (`website`).
- El valor completo se muestra **una sola vez** en un modal copiable al crearlo. Después solo se conserva el hash y un prefijo corto.
- Crear un token exige siempre verificación 2FA (código de correo, TOTP, SMS o código de recuperación).
- La expiración por defecto es **1 día**; la opción `never` solo se permite tras verificar 2FA.
- El token se envía como `Authorization: Bearer czak...`.
- Se puede pausar/reanudar, renovar, editar, hacer rollback del último cambio, eliminar y consultar el historial.

---

## 2. Prefijos y formato

Formato: `czak<letra>-<serie aleatoria>`.

| Website | Prefijo | `website` en BD | Sitio MFA interno |
| --- | --- | --- | --- |
| Ciszuko Antony | `czaka-` | `ciszukoantony` | `ciszukoantony` |
| MuzicMania | `czakm-` | `muzicmania` | `muzicmania` |
| Ciszu Network | `czakc-` | `ciszunetwork` | `ciszu` |
| CiszuBot | `czakb-` | `ciszubot` | `ciszubot` |

- La serie aleatoria usa `crypto.randomBytes(48)` codificados en un alfabeto alfanumérico (60+ caracteres).
- `parseApiToken` valida el prefijo y deriva el website; un token de una web es rechazado en las otras.
- `websiteForMfaSite` traduce `ciszu` → `ciszunetwork` para que el MFA de CiszuNetwork use la misma cuenta y sitio MFA de siempre.
- El prefijo visible (`token_prefix`) guarda solo los primeros 8 caracteres de la serie (`czakm-XXXXXXXX`), útil para identificar el token en la UI y auditoría.

Fuente: `packages/utils/src/apiTokens.ts`.

---

## 3. Modelo de datos

Migración: `services/supabase/migrations/20261226000006_ciszu_api_tokens.sql`.

### 3.1 `public.api_tokens`

| Columna | Tipo | Uso |
| --- | --- | --- |
| `id` | uuid PK | Identificador interno |
| `user_id` | uuid FK `auth.users` | Dueño del token |
| `website` | text | `ciszunetwork` / `ciszukoantony` / `ciszubot` / `muzicmania` |
| `name` / `description` | text | Metadatos mostrados en Seguridad |
| `token_prefix` | text | Prefijo corto visible |
| `token_hash` | text | PBKDF2-SHA512 determinista (100k iteraciones) del token completo |
| `scopes` | text[] | Alcances concedidos (o `['all']`) |
| `expires_at` | timestamptz nullable | `NULL` = nunca (requiere 2FA al crear/renovar) |
| `paused_at` / `revoked_at` | timestamptz nullable | Estado del token |
| `last_used_at` / `last_used_ip` / `use_count` | varios | Telemetría de uso |
| `created_mfa_type` | text | Factor 2FA usado al crear |
| `created_at` / `updated_at` | timestamptz | Fechas |

### 3.2 `public.api_token_events`

Auditoría separada sin FK hacia `api_tokens` para conservar el historial tras eliminar un token. Guarda `token_id`, `user_id`, `website`, nombre/prefijo, `action`, `actor_user_id`, `ip`, `snapshot_before`, `snapshot_after`, `metadata` y `created_at`.

Acciones registradas: `created`, `paused`, `resumed`, `renewed`, `updated`, `rollback`, `deleted`.

### 3.3 RLS y privilegios

- RLS habilitado y **sin políticas** para `anon`/`authenticated` en ambas tablas.
- Solo `service_role` tiene GRANT; todas las lecturas/escrituras pasan por los handlers server-side.
- El valor plano del token jamás se guarda ni se devuelve en listados/detalles.

---

## 4. Seguridad y ciclo de vida

### 4.1 Creación con 2FA

`createApiTokenHandlers(website).create` valida:

1. Sesión web (Bearer de Supabase Auth); se rechaza explícitamente cualquier Bearer `czak...`.
2. Nombre (1–80), descripción (≤300), scopes válidos del catálogo de esa web.
3. Expiración: `1d` (por defecto), `7d`, `30d`, `90d`, `365d` o `never`.
4. Factor 2FA configurado y código válido mediante `verifyMfaFactor` (email OTP, TOTP, SMS o recovery). Si la cuenta no tiene ningún factor activo se devuelve `mfa_not_configured`.
5. Límite de 25 tokens por usuario/website.

Respuesta `201`: token completo + `tokenInfo` + aviso de mostrarlo una sola vez.

### 4.2 Gestión

- `pause` / `resume`: marca o limpia `paused_at`.
- `renew`: cambia `expires_at`; para `never` exige de nuevo 2FA con `mfa_type`/`mfa_code`/`mfa_challenge_id`.
- `update`: cambia nombre, descripción y/o scopes.
- `rollback`: restaura `snapshot_before` del último evento de gestión con snapshot (excluye `created`); el propio rollback queda auditado.
- `delete`: elimina el token y registra `deleted` en el historial.

Cada mutación guarda `snapshot_before`/`snapshot_after` para auditoría y rollback.

### 4.3 Validación en peticiones

`verifyApiGrant` busca por el hash PBKDF2 determinista de `raw` + `website`, comprueba que no esté revocado/pausado/expirado, actualiza `last_used_at`, `last_used_ip` y `use_count`, y devuelve `ApiTokenAuth` con scopes.

`resolveApiGrantRequest`:

1. Traduce el sitio MFA a website de tokens.
2. Consulta `apiTokenScopeForRequest(website, method, pathname, searchParams)`.
3. Si la ruta no está mapeada devuelve `null` (denegada por defecto).
4. Verifica el token y comprueba que sus scopes satisfagan el scope requerido.

`tokenSatisfiesScope` acepta `all` como comodín de los scopes de la web, nunca de acciones excluidas.

---

## 5. Catálogo de scopes

### 5.1 Comunes a las 4 webs

| Scope | Descripción |
| --- | --- |
| `profile:read` | Leer preferencias y datos básicos de la cuenta |
| `profile:write` | Editar preferencias y privacidad |
| `support:write` | Crear y responder tickets de soporte |
| `contact:write` | Enviar mensajes desde el formulario de contacto |
| `feedback:write` | Enviar feedback de páginas |
| `all` | Todos los scopes permitidos de la web (no incluye acciones excluidas) |

### 5.2 MuzicMania

`levels:read`, `levels:write`, `albums:read`, `albums:write`, `likes:write`, `comments:write`, `messages:write`, `follows:write`, `friends:write`, `groups:manage`, `social:manage`, `reports:write`.

### 5.3 CiszuBot

`dashboard:read`, `dashboard:write`, `premium:read`.

### 5.4 Acciones excluidas

No hay scope para: jugar, enviar puntajes, reclamar recompensas/misiones/pases, economía/wallet/compras, presencia, gestión de tokens, cambio de contraseña/2FA/sesiones, staff/devcon ni operaciones internas. Las rutas no listadas en `apiTokenScopeForRequest` se rechazan si se presentan con un API token.

### 5.5 Mapa de rutas (resumen)

- `/api/auth/account/preferences`, `/api/auth/account/privacy`: `profile:read` (GET) / `profile:write` (escritura).
- `/api/support/*`, `/api/contact`, `/api/page-feedback`.
- MuzicMania: `/api/levels*`, `/api/albums*`, `/api/community/upload` (según `purpose=level|album`), `/api/levels/[id]/like`, `/api/tracks/like`, `/api/changelogs/likes`, `/api/social/action` (ajuste fino por acción en el handler), `/api/chat` (comments/messages), `/api/follow*`, `/api/friends*`, `/api/groups*`, `/api/relations/block*`, `/api/reports*`, `/api/profile/settings*`, `/api/profile/avatar|banner`.
- CiszuBot: `/api/dashboard*`, `/api/premium/account`.
- `/api/account/api-tokens*` siempre denegado para API tokens.
- Si un endpoint público recibe un Bearer `czak...` inválido, pausado o sin scope, responde `401` en lugar de degradar a invitado (`optionalAuthenticate`).

---

## 6. Endpoints de gestión

Montados en cada web por `projects/<web>/website/src/app/api/account/api-tokens/route.ts` y `[id]/route.ts` con `createApiTokenHandlers('ciszunetwork'|'ciszukoantony'|'ciszubot'|'muzicmania')`.

| Método | Ruta | Acción |
| --- | --- | --- |
| GET | `/api/account/api-tokens` | Catálogo de scopes, prefijo, expiraciones, tokens del usuario e historial reciente |
| POST | `/api/account/api-tokens` | Crear token (exige 2FA) |
| GET | `/api/account/api-tokens/[id]` | Detalle de un token y sus eventos |
| PATCH | `/api/account/api-tokens/[id]` | `pause`, `resume`, `renew`, `update`, `rollback` |
| DELETE | `/api/account/api-tokens/[id]` | Eliminar token |

Autenticación de gestión: Bearer de sesión Supabase (`sessionUserFrom` consulta `/auth/v1/user`). Rate limit: 20/min creación, 60/min gestión.

Errores relevantes: `unauthorized`, `mfa_required`, `mfa_invalid`, `mfa_not_configured`, `mfa_not_available`, `invalid_scopes`, `invalid_expiry`, `token_limit_reached`, `nothing_to_rollback`, `invalid_action`, `not_found`.

---

## 7. Integración UI

Componente compartido: `packages/ui/src/auth/ApiTokensSection.tsx` (exportado como `ApiTokensSection`).

Integrado en:

- `AccountSettingsPanel` (secciones Seguridad + API tokens) usado por CiszuNetwork `/settings`, CiszukoAntony `/settings`, CiszuBot `/settings` y MuzicMania `/settings/account`.
- MuzicMania `/settings/security` y la pestaña Seguridad de `/settings/profile`.

La sección incluye:

- Cabecera con prefijo de la web y aviso de que el token solo funciona en esa web.
- Guía de uso con ejemplo `curl` y reglas de expiración/scopes.
- Listado con estado (`Activo`, `Pausado`, `Expirado`, `Revocado`), prefijo corto, scopes, fechas, último uso y contador.
- Modal de creación: nombre, descripción, expiración, scopes con casillas o «Todo», y bloque 2FA obligatorio (correo, TOTP, SMS o recuperación; botón para enviar código email/SMS).
- Modal de token recién creado con botón **Copiar** y aviso de que no se volverá a mostrar.
- Modales de renovación (incluye «Nunca» con 2FA), edición de metadatos/scopes y confirmaciones de pausa/rollback/eliminación.
- Historial desplegable con acción, token, IP y fecha.

---

## 8. Integración con autenticación

Los cuatro `src/app/api/auth/2fa/_lib.ts`:

- Exportan `apiTokenAllows(user, required)`.
- `authenticate(request)` detecta Bearer `czak...` y llama `resolveApiGrantRequest(request, token, SITE)`; devuelve `AuthedUser` con `apiToken` (id, website, scopes, name, prefix) o `null` si falla.
- MuzicMania añade `optionalAuthenticate` para endpoints públicos (niveles/álbumes/oficial) que rechaza tokens inválidos/sin scope.
- `packages/utils/src/supportTicketsServer.ts` y `supportServer.ts` aceptan API tokens con el mismo mecanismo para `support:write`, `contact:write` y `feedback:write`.

Al crear un token con `all`, el usuario obtiene todos los scopes de esa web, pero las rutas no mapeadas (economía, juego, cuenta/seguridad, staff) siguen bloqueadas.

---

## 9. Operación y verificación

- Aplicar migración con `node scripts/apply-migration-XX.js` o SQL directo en Supabase; verificar grants/RLS con `dbvr` o `psql`.
- `pnpm --filter @ciszunetwork/utils exec tsc --noEmit`, `pnpm --filter @ciszu/ui exec tsc --noEmit` y typecheck de las 4 webs deben quedar verdes.
- E2E local: usuario temporal, habilitar OTP email en `public.two_factor_settings`, insertar código en `public.two_factor_codes`, crear token, probar scopes/aislamiento/pausa/renovación/rollback/historial/borrado; limpiar usuario y eventos.
- No subir tokens reales al repo; en documentación y ejemplos usar `czakm-...` o `czakc-...` ficticios.

---

## 10. Archivos clave

- `services/supabase/migrations/20261226000006_ciszu_api_tokens.sql`
- `packages/utils/src/apiTokens.ts`
- `packages/utils/src/apiTokenRoutes.ts`
- `packages/utils/package.json` (exports `./api-tokens`, `./api-token-routes`)
- `packages/ui/src/auth/ApiTokensSection.tsx`
- `packages/ui/src/auth/AccountSettingsPanel.tsx`
- `projects/{ciszu,ciszukoantony,ciszubot,muzicmania}/website/src/app/api/account/api-tokens/`
- `projects/{ciszu,ciszukoantony,ciszubot,muzicmania}/website/src/app/api/auth/2fa/_lib.ts`

---

## 11. Relacionados

`SECURITY_PROTOCOLS.md` · `AUTH_SYSTEM.md` · `ACCOUNT_SYSTEM.md` · `LOGIN_REGISTER_PROTOCOLS.md` · `DB_SYSTEM.md` · `BACKEND_SYSTEM.md` · `PACKAGES_SYSTEM.md` · `COMMUNITY_ALBUMS_SYSTEM.md` (MuzicMania) · `SITE_ROUTING_SYSTEM.md`.

_Última revisión: 27 dic 2026. Implementado y verificado localmente; cambios pendientes de commit/push según instrucción del usuario._
