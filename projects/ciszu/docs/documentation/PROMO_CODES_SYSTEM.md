# PROMO_CODES_SYSTEM — Sistema de códigos de canjeo PROMO / CC

| Campo | Valor |
| --- | --- |
| **Versión** | 1.0 |
| **Actualización** | 16 dic 2026 |
| **Identificador** | `PROMO_CODES_SYSTEM` |
| **Definición** | Sistema compartido de códigos virtuales de canjeo (PROMO y CC) para las 4 webs: creación supervisada, alcance por website, límites/filtros, recompensas automáticas, auditoría inmutable, panel staff, devcon y solicitudes de creador/CC. |

---

## 1. Resumen

Los códigos de canjeo son **códigos virtuales** que se canjean desde las webs del ecosistema
(`ciszunetwork`, `ciszubot`, `ciszukoantony`, `muzicmania`) y entregan una o varias recompensas
configurables de forma automática. No son solo rangos: pueden entregar secretos animados, Beatz,
artículos, descuentos, planes premium, códigos de creador o recompensas personalizadas.

El sistema vive en tablas compartidas `public.*` (independiente del legado
`muzicmania.promo_codes` / `premium_promos` / `creator_codes`) y se consume mediante una API
compartida montada en las 4 webs:

```text
packages/utils/src/redemptionCodes.ts          reglas puras, mensajes y helpers de UI
packages/utils/src/redemptionCodesServer.ts    backend REST/RPC + dispatcher de endpoints
packages/ui/src/promo/                         PromoRedeemCard (tienda/CC), PromoCodeCard (solo PROMO), PromoStaffPanel, overlays
app/api/promo/[...path]/route.ts               wrapper por web (deps: website + auth)
```

---

## 2. Modelo de datos (`public.*`)

Migración: `services/supabase/migrations/20261216000003_redemption_codes.sql` (aplicada por
Management API; carpeta ignorada por Git).

### 2.1 Tablas

| Tabla | Contenido |
| --- | --- |
| `public.promo_codes` | Definición del código: valor único, tipo PROMO/CC, categoría, alcance, recompensas, vigencia, límites, filtros, autoría, aprobación, soft-delete, contador de canjes. |
| `public.promo_code_redemptions` | Registro real e inmutable de cada canje: quién, web, país, fecha, recompensa snapshot y metadatos. |
| `public.promo_code_audit` | Trazabilidad inmutable de creación, edición, expiración, reactivación, aprobación/rechazo, soft-delete, pruebas y entrega fallida. |
| `public.promo_user_rewards` | Recompensas activas/estado por cuenta (secretos, ítems, descuentos, planes, creador, custom). |
| `public.user_creator_codes` | Código de creador activo por cuenta y día UTC (se reinicia/limpia diariamente). |
| `public.promo_code_requests` | Solicitudes desde `/contact`: código de creador o validación de cuenta CC. |
| `public.account_tags` | Etiquetas de cuenta validadas por staff/soporte (p. ej. `cc`). |

### 2.2 Invariantes

- `promo_code_redemptions` y `promo_code_audit` tienen triggers que bloquean `UPDATE` y `DELETE`
  (`immutable_promo_record`).
- `promo_codes` tiene trigger que bloquea `DELETE` físico: solo existe **soft-delete**
  (`deleted_at`), nunca hard-delete. Los registros de creación/uso se conservan.
- RLS activada en las 7 tablas con policies deny explícitas separadas por comando
  (`SELECT/INSERT/UPDATE/DELETE`) para `anon` y `authenticated`; solo `service_role` tiene acceso.
- Cualquier función nueva con `SECURITY DEFINER` usa `search_path` explícito; el RPC de consumo
  atómico `consume_promo_redemption` está revocado de `PUBLIC` y solo lo ejecuta `service_role`.
- `code` cumple `^[A-Z0-9]{2,20}$` (MAYÚSCULAS y números, 2–20 caracteres) y tiene índice único.

---

## 3. PROMO vs CC

| Aspecto | PROMO Code | CC Code |
| --- | --- | --- |
| Uso por cuenta | **1 canje de por vida**; no se reinicia; reutilizarlo devuelve `already_redeemed` | **Cooldown rodante de 24 h** desde el último canje de la cuenta; reintentar antes devuelve `daily_cooldown` |
| Dónde se canjea | Configuración de cuenta, páginas Premium y tienda (según alcance) | **Solo en la tienda de MuzicMania** (`context=store`); en otros flujos responde `cc_store_only` y nunca se acepta como PROMO |
| Límite por cuenta | Fijado en 1 | 1 canje por ventana de 24 h (cooldown) |
| Límite simultáneo | No aplica | Configurable (`max_concurrent_accounts`): cuentas únicas en las últimas 24 h |
| Etiqueta requerida | Opcional (filtros generales) | **Siempre exige `cc`** (se añade automáticamente): la cuenta debe estar validada por soporte |
| Creación web | Admin/owner desde panel staff | Admin/owner desde panel staff (pregunta CC o PROMO) |

La validación de cuenta CC se hace por staff autorizado desde el panel (pestaña Solicitudes /
etiquetas) o por devcon (`tag` / `request-review`), añadiendo la etiqueta `cc` en
`public.account_tags`. Sin esa etiqueta el canje de un CC responde `account_filtered`. Las cuentas
con etiqueta `cc` muestran el tag público **Creator Content (CC)** en los perfiles (API
`/api/profile/tags` en las 4 webs).

**Componentes**: `PromoRedeemCard` se usa en la tienda de MuzicMania (modo `storeMode`, habilita CC, disclaimer de soporte descartable en localStorage y panel CC actual editable/removible); `PromoCodeCard` es el componente solo-PROMO usado en Premium de MuzicMania/CiszuBot, configuración de cuenta e inventario (nunca ofrece CC). El endpoint `POST /api/promo/creator-code` admite `action: cc_update` para cuentas con tag `cc`, guardando el código CC actual en `user_creator_codes`. Además, todo canje `kind='cc'` en la tienda actualiza automáticamente `user_creator_codes` con el código canjeado (un único código actual por cuenta, sin importar la categoría del código); la migración `20261219000005_cc_redemption_current_code.sql` aplica esa regla en `consume_promo_redemption` y backfillea el último CC canjeado de cada cuenta.

**CC ≠ PROMO**: los CC son códigos de Creator Content; los secretos que otorgan se guardan en
`promo_user_rewards` con `params.source_kind = 'cc'` (misma tabla que los PROMO, pero con su
origen distinguido). Un CC sí puede tener recompensas de tipo `secret`.

La etiqueta `cc` de la semilla `CISZUKOANTONY` está aplicada a la cuenta del owner para que la
semilla sea canjeable desde el primer momento; el resto de cuentas debe ser validada por soporte.

---

## 4. Alcance (scope) vs canal de recompensa

Son conceptos **distintos**:

- **Alcance (`scope_websites`)**: webs donde el código puede canjearse. Acepta `all` o una lista
  de websites (`ciszunetwork`, `ciszubot`, `ciszukoantony`, `muzicmania`). Si un código tiene
  alcance `ciszunetwork` e intentas canjearlo desde `muzicmania`, falla con `wrong_scope` y no se
  registra canje.
- **Canal de la recompensa (`rewards[].channel`)**: vía por la que se entrega la recompensa. Por
  ejemplo, un código de alcance `ciszunetwork` con una recompensa `beatz` de canal `muzicmania`
  se canjea en Ciszu Network y acredita los Beatz en la cartera de MuzicMania.
- La creación **web** (panel staff) fuerza siempre `scope_websites = [web actual]`. Solo la CLI
  de devcon puede crear alcance global o multi-web.
- En la edición web se conserva el alcance de la web actual.

---

## 5. Categorías y recompensas

Categorías normalizadas: `general`, `discount` (rebajas), `automatic_item` (artículo
automático), `secret` (secretos), `creator` (creador). La API acepta alias en español.

Tipos de recompensa soportados (`rewards[] = { type, channel, params }`):

| Tipo | `params` relevantes | Entrega |
| --- | --- | --- |
| `secret` | `variant`, `channel_name`, `message`, `url` | Fila en `promo_user_rewards` (con `source_kind` del código: `promo` o `cc`) + payload en la respuesta del canje; el cliente dispara `ciszu:promo-secret` y `SecretBounceOverlay` rebota el logo oficial por la página (SVG de Ciszu Network para `CISZU2027`; logo circular con bordes del canal de Ciszuko Antony para `CISZUKOANTONY`). |
| `beatz` | `amount` (entero 1..10M) | RPC `muzicmania.wallet_apply` con idempotencia `promo:<redemption>:<i>`; actualiza cartera y `point_ledger`. |
| `item` | `item_id` UUID o `item_slug`/`slug`/`item` | Busca en `muzicmania.shop_items`, inserta en `muzicmania.user_inventory` si no lo tiene y guarda recompensa. |
| `discount` | `discount_code`/`discount_id` (descuento existente) o `percent` inline + `applies_to` | Crea concesión particular en `discount_grants` (`source='promo_code'`) para el sistema de descuentos (si es inline se crea `DISC-<CODE>-<N>`); también guarda fila en `promo_user_rewards`. Ver `DISCOUNTS_SYSTEM.md`. |
| `plan` | `plan`/`plan_id`, canal `muzicmania` o `ciszubot` | Upsert en `pagos.premium_staff_controls` con `granted_plan` y `granted_by = promo:<code>` + fila de recompensa. |
| `creator` | `label` | Fila de recompensa + registro de creador diario (si la categoría es `creator`). |
| `custom` | parámetros libres | Fila genérica en `promo_user_rewards`. |

Reglas de entrega y duplicados:

- El canje entrega las recompensas **automáticamente** y devuelve el detalle para toast/notificación;
  no hay segundo paso.
- Antes de consumir el código, el RPC rechaza con error específico si la cuenta ya tiene el
  **artículo exacto** (`already_has_item`), **descuento exacto** (`already_has_discount`) o
  **plan exacto** (`already_has_plan`).
- Si una entrega falla tras registrar el canje, se registra `reward_delivery_failed` en la
  auditoría y se devuelven `warnings`; el registro de uso permanece.

---

## 6. Límites, filtros, vigencia y edición segura

- **Vigencia**: `starts_at`, `expires_at` y `validity_minutes`; el RPC rechaza con `not_started`
  o `expired`. El servidor compone el mensaje relativo de expiración («expiró hace X tiempo»)
  usando `expires_at`/`expired_at`.
- **Límites**: `max_redemptions` (0 = ilimitado) y `max_concurrent_accounts` (CC, ventana de 24 h).
  El campo legacy `daily_reset` se mantiene en `true` para CC, pero la semántica real es un
  **cooldown rodante de 24 h desde el último canje** (`daily_cooldown`); para PROMO rige
  `already_redeemed`. Los CC exigen `context=store` y web `muzicmania` (`cc_store_only`).
  Otros errores: `limit_reached`, `concurrency_limit`.
- **Filtros**: `allowed_countries`, `blocked_countries`,
  `allowed_user_ids`, `blocked_user_ids` y `required_tags`. Todos fallan con `account_filtered`.
- **Edición cuidada**:
  - `code` es inmutable; `kind` (PROMO/CC) no se puede cambiar.
  - No se puede reducir `max_redemptions` por debajo de `times_redeemed` (`limit_below_usage`).
  - Los canjes previos conservan su snapshot de recompensas aunque el código se edite.
  - Un admin solo puede editar códigos propios; al editar un código aprobado vuelve a
    `pending` y se desactiva hasta aprobación del owner.
- **Expiración y reactivación**: `expire` desactiva manualmente; `reactivate` exige una fecha
  futura y un código aprobado no eliminado. Un código con `deleted_at` nunca puede reactivarse
  (`deleted_cannot_reactivate`).
- **Códigos de creador**: solo 1 activo simultáneamente por cuenta y día UTC
  (`creator_code_active`); se limpian solos al cambiar el día y se agregan/quitan manualmente en
  la tienda (`POST /api/promo/creator-code`, `action=clear|set`).

---

## 7. Supervisión, autoría y telemetría

- El **owner** tiene poder absoluto: crea códigos aprobados y activos al instante, aprueba,
  rechaza, reactiva y hace soft-delete.
- Un **admin** puede crear desde web/CLI, pero:
  - tiene **rate limit de 1 creación por día UTC** (`admin_daily_limit`);
  - su código nace **pendiente** (`approval_status = pending`, `active = false`) y no es canjeable
    hasta que un superior (owner) lo aprueba; el rechazo lo deja `rejected`.
  - no puede aprobar, rechazar ni hacer soft-delete.
- Todo código guarda: `created_by` (UUID), `created_by_email`, `created_by_label`,
  `created_by_role`, `created_website`, `created_via`, `created_at`, `updated_by/email`,
  aprobación y expiración/reactivación.
- La **telemetría** cuenta los códigos registrados por usuario (`registeredByUser` en la lista
  staff y `telemetry.registeredCodes` en `/api/promo/me`) además de canjes totales y estado.
- Las acciones staff exigen rol admin+ en `public.user_roles` de la web y sesión **step-up**
  (`x-staff-elevation`). Los POST validan mismo origen (`Origin`/`Sec-Fetch-Site`); la API usa
  Bearer token, no cookies de sesión, por lo que no existía un CSRF token previo.

---

## 8. API compartida (`/api/promo/...`)

Cada web expone `app/api/promo/[...path]/route.ts` delegando en `handlePromoRequest`.

| Método y ruta | Auth | Descripción |
| --- | --- | --- |
| `GET /api/promo/me` | usuario | Recompensas activas, secretos, código de creador activo/anterior, historial de canjes, etiquetas y telemetría personal. |
| `POST /api/promo/redeem` | usuario | Canje atómico (`consume_promo_redemption`) + entrega de recompensas + auditoría. Rate limit por IP. |
| `POST /api/promo/creator-code` | usuario | `{ action: 'clear' }` quita el código de creador activo; `{ action: 'set', code }` valida categoría `creator` y lo canjea. |
| `POST /api/promo/request` | pública | Solicitud de contacto (`creator_code` o `cc_account`). Rate limit por IP. |
| `GET /api/promo/staff?view=list\|detail\|requests` | staff admin+ step-up | Lista con telemetría, detalle con canjes/auditoría, solicitudes. |
| `POST /api/promo/staff` | staff admin+ step-up | Acciones `create`, `update`, `expire`, `reactivate`, `delete`, `approve`, `reject`, `test`, `tag_account`, `request_review`. |

El dispatcher aplica limiter por endpoint, autenticación, comprobación de origen en POST y
validación de elevación staff. Los errores incluyen `error` estable y `message` en español
(con contexto relativo/contadores cuando aplica).

---

## 9. Interfaz de usuario

Componentes compartidos en `packages/ui/src/promo/` (exportados desde `@ciszu/ui`):

- `PromoRedeemCard`: tarjeta de canje con input MAYÚSCULAS/números (2–20), toast, lista de
  recompensas entregadas, recompensas activas, secretos con botón «Ver secreto», código de
  creador y historial. Montada en:
  - configuración de cuenta de las 4 webs (`AccountSettingsPanel`);
  - `/premium` de MuzicMania y CiszuBot;
  - tienda e inventario de MuzicMania (`StorePanel`, `InventorySection`).
- `SecretBounceOverlay`: overlay global en los 4 layouts; escucha `ciszu:promo-secret` y muestra
  el secreto rebotando por la pantalla con identidad Ciszuko Antony (`CA` + play) o logo
  Ciszu Network; autoescucha secretos activos no vistos al cargar. Marca vistos en
  `localStorage` (`ciszu-promo-secret-seen:<variant>`).
- `PromoCreatorCodeBox`: campo manual de la tienda (pestaña Creadores) para agregar/quitar el
  código de creador activo; recuerda el límite de 1 activo y el reinicio diario.
- `CreatorCodeRequestCard`: formulario en las 4 páginas `/contact` para pedir código de creador
  o validación de cuenta CC. Enlaza con `public.promo_code_requests`.
- `PromoStaffPanel`: nueva pestaña «Códigos» en `StaffDock`; permite crear (preguntando CC vs
  PROMO y mostrando alcance solo de la web actual), editar, listar activos/expirados/pendientes,
  aprobar/rechazar, probar, expirar, reactivar, soft-delete (owner), ver detalle con auditoría,
  gestionar solicitudes y etiquetas de cuenta CC, y ver telemetría.

---

## 10. CLI y devcon

`scripts/promo-codes.js` (local, ignorado por Git) gestiona el sistema vía Management API:

```bash
node scripts/promo-codes.js create [code] --kind=promo|cc --category=... --scope=all|web1,web2 \
  --beatz=100 | --secret=variant --secret-channel=... --secret-message=... --secret-url=... | \
  --discount=20 --discount-applies=tienda | --item=slug | --plan=vip --plan-channel=muzicmania \
  --hours=N | --expires=ISO --max-redemptions=N --per-account=N --max-concurrent=N \
  --countries=VE,US --tags=cc --actor=CZ-001
node scripts/promo-codes.js list-active | list-expired | list-pending
node scripts/promo-codes.js detail <CODE>
node scripts/promo-codes.js expire <CODE> --actor=CZ-001
node scripts/promo-codes.js reactivate <CODE> --expires=ISO --actor=CZ-001
node scripts/promo-codes.js delete <CODE> --actor=CZ-001      # soft-delete, solo owner
node scripts/promo-codes.js approve|reject <CODE> [--note=...] --actor=CZ-001
node scripts/promo-codes.js test <CODE> --site=muzicmania [--user=UUID] --actor=CZ-001
node scripts/promo-codes.js requests [--status=pending]
node scripts/promo-codes.js request-review <ID> --decision=approve|reject [--tag=cc] --actor=...
node scripts/promo-codes.js tag <UUID> cc --action=add|remove --actor=...
```

- El script resuelve el actor por `internal.staff` → correo → `auth.users` y detecta si es owner
  (cargo CEO/owner o rol owner) o admin (límite diario + pendiente).
- `test` es de escritorio: valida existencia, soft-delete, aprobación, vigencia, alcance,
  filtros, límites, etiquetas, creador y concurrencia **sin consumir** el código.
- `devcon` (`test/website/debug/dev_console.ps1`, invocada por `tools/consoles/devcon.ps1`)
  añade la sección **CÓDIGOS PROMO / CC (canjeo)** con crear (wizard con selección de
  recompensas, alcance global o multi-web, CC/PROMO, filtros), listar activos, listar expirados,
  pendientes (aprobar/rechazar), detalles, expirar, reactivar con nueva fecha, probar, eliminar
  (soft-delete), solicitudes de contacto y etiquetas CC.

---

## 11. Códigos semilla

Insertados por la migración con autoría del owner (`Ciszuko Antony`, rol `owner`, vía `seed`):

| Código | Tipo | Alcance | Límites/filtros | Recompensas |
| --- | --- | --- | --- | --- |
| `CISZUKOANTONY` | CC (secreto) | Global (`all`) | Sin expiración ni máximo de canjes; **solo tienda de MuzicMania**; cooldown rodante 24 h por cuenta; etiqueta `cc` requerida (cuenta CC validada). | Secreto del canal de Ciszuko Antony (logo circular oficial con bordes) rebotando en la página + **20 Beatz** vía MuzicMania. |
| `CISZU2027` | PROMO (secreto) | Global (`all`) | Sin expiración ni máximo de canjes; 1 uso por cuenta no reutilizable; sin filtros de país/etiqueta/IDs. | Secreto con SVG oficial de Ciszu Network rebotando en la página + **100 Beatz** vía MuzicMania. |

Ambos secretos usan el overlay global (`variant=csiszukoantony` / `ciszunetwork`), URL oficial de
su canal de YouTube y entregan Beatz en la cartera de MuzicMania independientemente de la web
donde se canjeen (alcance global).

---

## 12. Seguridad, privacidad y políticas

- Los códigos se crean solo con staff autenticado y elevado; el panel web restringe alcance a la
  web actual; la autoría y cada acción quedan auditadas.
- No se almacenan secretos en el repo; la gestión usa `SUPABASE_SERVICE_ROLE_KEY` y
  `SUPABASE_ACCESS_TOKEN` del vault local.
- Se aplican rate limits (`redeem`, `request`, `staff`) y validaciones de formato/palabras
  prohibidas (filtro de malas palabras + normalización leet) al generar o aceptar códigos.
- Corrección de registros (migraciones `20261217000002` y `20261217000003`): se retiraron canjes
  CC de prueba hechos fuera de la tienda de MuzicMania, se marcó el contexto `store` en los
  canjes CC válidos, se recalcularon contadores y se corrigió la marca temporal del canje
  semilla de `CISZUKOANTONY` para liberar el cooldown de 24 h.
- Los registros de uso/auditoría son inmutables y se conservan tras soft-delete; las políticas
  públicas de las 4 webs (policy/policies/terms) explican PROMO/CC, límites, filtros, alcance,
  canales, creadores, secretos, telemetría y derechos de contacto (`ciszunetwork@outlook.com`).
- La IP se usa solo para rate limiting/seguridad; en registros de canje se guarda un hash
  (`ip_hash`) y no la IP en claro.

---

## 13. Verificación

- `pnpm typecheck`, `pnpm lint:all`, `pnpm test` y builds de las 4 webs.
- Pruebas reales de API contra Supabase (health de los endpoints compartidos):
  auth/step-up/origen, alcance vs canal, Beatz vía MuzicMania, expiración con mensaje relativo,
  CC diario vs PROMO no reutilizable, filtro de etiqueta CC, límite simultáneo, edición segura,
  admin 1/día + aprobación owner, expirar/reactivar/soft-delete, descuento exacto duplicado,
  códigos de creador, solicitudes de contacto, RLS con anon, inmutabilidad de registros y
  semillas. Resultado del run: 66/66 PASS + prueba de secreto 4/4 PASS.

---

_Última revisión: 16 dic 2026._ Relacionados: `SECURITY_PROTOCOLS.md`, `DB_SYSTEM.md`,
`ACCOUNT_SYSTEM.md`, `FRONTEND_SYSTEM.md`, `DEV_CONSOLE_SYSTEM.md`, `PROJECTS_SYSTEM.md`,
`STATUS_SYSTEM.md`.
