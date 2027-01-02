# OAUTH_SYSTEM — Acceso externo (Google/GitHub) del ecosistema

Versión: 1.4.1
Actualización: 2027-01-02
Identificador: OAUTH_SYSTEM_V1.4.1_2027_01_02_ciszunetwork

> **Definición**: reglas y arquitectura del acceso con proveedores externos (OAuth) en las
> webs de Ciszu Network. El OAuth **autentica** cuentas existentes y **registra** cuentas
> nuevas cuando el correo verificado del proveedor no tiene perfil (habilitado en todas las
> webs y el launcher); nunca reemplaza datos configurados. Este documento es la referencia
> para añadir nuevos proveedores.

---

## 1. Proveedores y estado

| Proveedor | Modo | Callback | Estado |
| --- | --- | --- | --- |
| Google | Proxy propio (no usa el provider de Supabase) | `https://ciszunetwork.ciszuko-antony.workers.dev/api/auth/oauth/google/callback` | ✅ Activo (callback registrado en Google) |
| GitHub | Proxy propio | `https://ciszunetwork.ciszuko-antony.workers.dev/api/auth/oauth/github/callback` | ✅ Código activo; ⚠️ actualizar el callback en GitHub OAuth App (solo UI web, la API de GitHub no permite editarlo) |
| Microsoft (Azure) | Provider de Supabase | — | ⏸️ Bloqueado: requiere tenant Entra (sin plan gratuito viable) |
| Discord | Provider de Supabase (solo ciszubot) | — | ✅ Flujo existente |

El proxy propio existe para (a) controlar el alta OAuth (crear la cuenta global si el
correo es nuevo o entrar si ya existe), (b) no mostrar el dominio de Supabase en el
consentimiento y (c) controlar qué datos se copian al perfil.

**Routing (18 dic 2026):** el inicio de sesión resuelve en cliente el origen activo de
Ciszunetwork con `/api/site-routing?site=ciszunetwork` (`oauthStartUrl` en
`@ciszunetwork/utils/site-origin-client`) y navega a
`<origen-activo>/api/auth/oauth/<provider>/start?site=<web>&origin=<web>`. El callback
del proveedor es fijo al Worker de Ciszunetwork (registrado en Google) para no depender de
que todos los hosts de fachada estén en la consola del proveedor. `state.origin` acepta
cualquier origen conocido del ecosistema (`isAllowedSiteOrigin`: dominios propios,
fachadas FreeDomain, Workers, Pages, Vercel y localhost).

---

## 2. Reglas obligatorias (no negociables)

1. **El registro con OAuth está habilitado en todas las webs y el launcher.** El correo
   verificado del proveedor es la identidad global CISZU ID. `ensureOAuthAccount` busca
   primero el perfil en la web de origen y, si falta, en los demás schemas; si existe en
   otra web crea el perfil mínimo en la de origen (mismo `id` de `auth.users`). Si el
   correo no existe en ningún schema, **crea la cuenta**: usuario de Auth confirmado
   (`email_confirm: true`), username único derivado del correo, nombre visible y avatar
   del proveedor, perfiles por trigger en las cuatro webs (con `ensureSiteProfile` como
   respaldo) y vínculos (`ensureAccountLinks`). Una carrera con otro registro simultáneo
   reutiliza el perfil ya creado. No hay bloqueo beta ni código `not_registered` en el
   flujo actual (se conserva traducido por compatibilidad).
2. **El OAuth alimenta la cuenta global CISZU ID.** Al entrar o registrarse, el proxy
   registra el identificador (`internal.account_identifiers`, `kind=google|github`; CHECK
   y grants ampliados en migración `20261219000001_oauth_identifiers_kind.sql`) y asegura
   los vínculos (`internal.account_links`) de las cuatro webs. La consulta de perfiles es
   schema-aware: `phone` solo se selecciona/actualiza en MuzicMania (único schema que
   tiene esa columna).
3. **Vinculación por correo verificado.** Si el correo del proveedor coincide con una
   cuenta registrada, se inicia sesión en esa cuenta y se vincula automáticamente. Si no
   coincide con ninguna, se crea una cuenta nueva: nunca se vincula silenciosamente a una
   cuenta con otro correo. Para vincular un proveedor cuyo correo es distinto, el usuario
   debe iniciar sesión con su cuenta y vincularlo desde **Cuenta → Vínculos**.
4. **Nunca reemplazar datos.** Solo se completan campos **vacíos** del perfil con lo que
   aporte el proveedor (avatar, nombre visible, teléfono). País, idioma, biografía, banner
   y cualquier dato ya configurado se respetan siempre. La regla es *sumar, no sustituir*.
5. **La contraseña es global (CISZU ID).** Las cuatro webs comparten `auth.users`; cambiar
   la contraseña en una web la cambia para todas. Cada web puede desactivar la
   *visualización* de un vínculo, pero no divergir la contraseña sin un sistema de auth
   separado (fuera de alcance).
6. **Re-vincular con sesión iniciada.** Un usuario autenticado puede vincular o
   revincular Google/GitHub desde **Cuenta → Vínculos** (`linkIdentity` de Supabase).
   Esa vía usa el provider de Supabase y sirve para crear la identidad real del usuario;
   el login diario usa el proxy propio.
7. **Errores claros.** El login traduce los códigos del proxy
   (`account_failed`, `email_not_verified`, `email_not_available`, `invalid_state`,
   `token_exchange_failed`, `session_failed`, `oauth_not_configured`) a mensajes
   accionables. Nunca se muestra un error genérico sin explicar qué hacer.
8. **Marca visible.** El consentimiento debe mostrar "Ciszu Network" (nombre de la app en
   Google/GitHub) y, en Google, el dominio `ciszunetwork.ciszuko-antony.workers.dev` o el
   host canónico activo. El proxy evita que aparezca `obwzzmbvkrcscqwptlqo.supabase.co`.

---

## 3. Flujo técnico (proxy propio)

```
web (login) ──▶ resuelve origen activo de ciszunetwork (site-routing) y abre
                /api/auth/oauth/<provider>/start?site=<web>&origin=<web>
                 │  firma state (HMAC-SHA256, 10 min) y redirige al proveedor
                 ▼
proveedor ──▶ https://ciszunetwork.ciszuko-antony.workers.dev/api/auth/oauth/<provider>/callback
                 │  1. verifica state
                 │  2. intercambia el código en el servidor (client secret)
                 │  3. exige correo verificado
                 │  4. busca cuenta global; si no existe la crea (auth user confirmado
                 │     + perfiles + vínculos) con ensureOAuthAccount
                 │  5. completa solo campos vacíos
                 │  6. registra identificador + vínculos de las 4 webs
                 │  7. crea ticket de un solo uso (captcha + MFA/staff antes de sesión)
                 ▼
web /login?oauth_token_hash=… ──▶ supabase.auth.verifyOtp() ──▶ sesión
```

- `state` incluye `origin`, `site`, `provider`, `exp` y `nonce`; el callback solo acepta
  orígenes conocidos del ecosistema (`isAllowedSiteOrigin`: Workers, fachadas FreeDomain,
  Pages, dominio propio, Vercel y localhost de desarrollo).
- La sesión se emite con `admin.generateLink({ type: 'magiclink' })` y se canjea en el
  cliente; el token no sirve dos veces y caduca.
- El launcher abre el **navegador del sistema** con `provider`, `launcher_callback` y
  `launcher_state`; la web guarda esos datos en `sessionStorage` (sobreviven al salto al
  proveedor) y, tras el MFA, devuelve la sesión a un **loopback** `http://127.0.0.1:<puerto>/auth`.
  `/launcher-auth` queda solo como fallback del webview antiguo. No hay tokens OAuth en Rust.
  La página de vuelta del loopback (`oauth_callback_html`) ya no navega a `about:blank`:
  intenta cerrar la pestaña tras unos segundos y, si el navegador lo bloquea, muestra el
  mensaje de cierre manual con el acceso ya entregado al launcher.
- **Tickets**: `internal.auth_tickets` necesita `GRANT SELECT/INSERT/UPDATE` para
  `service_role` (migración `20261211000001_auth_tickets_grants.sql`). Sin esos permisos
  `createAuthTicket` devuelve `null` y el login responde `session_failed` o "servicio con
  fallos" aunque las credenciales sean correctas.

---

## 4. Datos que aporta cada proveedor

| Dato | Google | GitHub | Regla |
| --- | --- | --- | --- |
| Correo verificado | ✅ | ✅ (primary verificado) | obligatorio para entrar |
| Nombre | ✅ | ✅ | solo si el display name está vacío |
| Avatar | ✅ | ✅ | solo si el avatar está vacío |
| Teléfono | ❌ | ❌ | se aceptará si algún proveedor lo aporta y no hay teléfono |
| País | ❌ (locale, no país) | ❌ | no se usa |

Un proveedor futuro (redes sociales) seguirá la misma tabla: se añade a
`fillEmptyProfileFields` y se documenta aquí antes de activarlo.

---

## 5. Añadir un proveedor nuevo

1. Crear la app OAuth en el proveedor con callback
   `https://ciszunetwork.ciszuko-antony.workers.dev/api/auth/oauth/<provider>/callback`.
2. Guardar `X_OAUTH_CLIENT_ID`/`X_OAUTH_CLIENT_SECRET` en el vault cifrado y en Vercel.
3. Añadir `start`/`callback` en `projects/ciszu/website/src/app/api/auth/oauth/<provider>/`.
4. Añadir el botón en `OAuthProviders` (flag `NEXT_PUBLIC_<X>_OAUTH_ENABLED`) y el mapeo
   en los 4 logins.
5. Añadir la fila en **Vínculos** y su lectura en `/api/account/identities`.
6. Actualizar esta tabla y `STATUS_SYSTEM.md`.

---

## 6. Seguridad

- El client secret nunca llega al cliente; el intercambio de código es server-side.
- El `state` va firmado con HMAC y caduca a los 10 minutos.
- Solo se aceptan correos verificados; GitHub exige además email primario verificado.
- Las cuentas nuevas por OAuth se crean con el correo ya confirmado por el proveedor y
  siguen el mismo gate que el login (ticket + captcha + MFA/staff antes de emitir sesión),
  por lo que no se puede saltar la seguridad ni crear cuentas sin correo verificado.
- Los errores no exponen tokens ni detalles internos; se registran códigos estables.
- Rate limit: los endpoints de login ya están cubiertos por el rate limit general de auth.

---

## 7. Auth dinámico por servicio (contraseña independiente)

Cada web guarda su propia contraseña en `internal.service_credentials`
(PBKDF2-HMAC-SHA512, 210k iteraciones, salt aleatorio; nunca en claro).
El **email es el único identificador compartido**; el resto de datos
(país, teléfono, bio, avatar…) es independiente por web.

- **Registro**: crea la cuenta global (`auth.users` + `profiles` en las 4 webs
  por trigger) y siembra la credencial del sitio **y la de ciszunetwork** en las
  cuatro webs; si el email ya existía, solo activa la credencial del sitio con
  la contraseña indicada.
- **Login** (`/api/auth/service/login`): prioridad → credencial del sitio →
  credencial de ciszunetwork (se replica al sitio) → contraseña histórica de
  Supabase (bootstrap de cuentas antiguas, se migra a credenciales). Si la
  contraseña del sitio no coincide, no se prueba la de ciszunetwork: cada web
  manda sobre su propia contraseña.
- **Cambio de contraseña** (`/api/auth/service/password`): actualiza solo la
  credencial de esa web. La contraseña global de Supabase deja de usarse para
  login (solo bootstrap).
- **La sesión se emite con magiclink** tras verificar la contraseña; el cliente
  la canjea y **siempre** pasa por el gate de seguridad (2FA/staff/OTP) antes
  de navegar. El registro no abre sesión: dirige al login para completar la
  seguridad allí.

### 7.1 Gate de seguridad obligatorio

- Tras cualquier login (contraseña u OAuth) la página permanece en `/login`
  hasta completar todos los factores configurados (email OTP, TOTP, SMS,
  passkey, staff ELEV).
- El gate ofrece reenvío con cuenta atrás, límite de intentos, cambio de
  método, enlace a soporte y recomendación de probar otro método.
- Si se perdió un factor, el gate permite entrar con el correo (o el código de
  recuperación) y luego desactivar el factor perdido en Configuración → Cuenta.

### 7.2 Migración y compatibilidad

- Migración `20261209000006_service_credentials.sql` (RLS solo service role).
- Los usuarios existentes siguen entrando con su contraseña actual: el primer
  login crea sus credenciales de sitio y de ciszunetwork automáticamente.
- Limitación conocida: la recuperación de contraseña sigue usando el enlace de
  Supabase; tras restablecerla hay que fijar la contraseña del sitio en
  Configuración → Cuenta (pendiente de enlazar el flujo de recuperación).

### 7.3 Sesión definitiva solo tras el MFA (diseño listo, pendiente de implementar)

Hoy la sesión de Supabase se crea al validar la contraseña y el gate la bloquea en
cliente (marca `ciszu-auth-pending`, guard global y `signOut` al intentar escapar).
Para que la sesión **no exista** hasta terminar la seguridad:

1. `internal.auth_tickets` (id, user_id, site, email, provider,
   requires_captcha, captcha_verified_at, mfa_verified_at, staff_verified_at,
   created_at, expires_at, used_at; RLS solo service role).
2. `service/login` verifica la contraseña y devuelve un **ticket** (sin sesión).
3. `/api/auth/mfa/*`, `/api/auth/2fa/*` y `/api/staff/elevate` aceptan
   `x-auth-ticket` además del bearer; los verificadores marcan el ticket.
4. `/api/auth/session/complete` exige ticket válido + MFA (si hay factores) +
   staff (si aplica) + captcha (si el ticket es OAuth) y solo entonces emite el
   magiclink de un solo uso.
5. El gate trabaja en modo ticket y el cliente solo hace `verifyOtp` al final.
6. OAuth usa el mismo ticket con `requires_captcha` y el gate muestra el
   reCAPTCHA obligatorio antes de completar.

Sin este flujo, un usuario técnico podría llamar a la API con el token antes de
terminar el MFA; la interfaz ya no lo permite (escape = cierre de sesión).

## 8. Pendientes conocidos

- Microsoft: bloqueado por falta de tenant Entra sin plan de pago.
- Vínculos por web independientes (desactivar un proveedor por sitio): requiere tabla
  `site_provider_links`; hoy se muestra el vínculo global.
- Redes sociales (YouTube, X, Discord) como vínculos informativos: mismo patrón, sin
  reemplazar datos existentes.

---

_Última revisión: 2026-12-20 (v1.4.0) — Registro con OAuth habilitado en las 4 webs y el
launcher (`ensureOAuthAccount`: cuenta confirmada + perfiles + vínculos si el correo es
nuevo, sin bloqueo beta), callback del launcher sin `about:blank` (cierre seguro con
mensaje manual), GitHub sin `allow_signup=false` y correo verificado prioritario.
Relacionados: `LOGIN_REGISTER_PROTOCOLS.md`, `AUTH_SYSTEM.md`, `SITE_ROUTING_SYSTEM.md`,
`SECURITY_PROTOCOLS.md`, `ACCOUNT_SYSTEM.md`._

_Última revisión: 2027-01-02._
