# DISCOUNTS_SYSTEM — Descuentos globales y particulares

| Campo | Valor |
| --- | --- |
| **Versión** | 1.0 |
| **Actualización** | 17 dic 2026 |
| **Identificador** | `DISCOUNTS_SYSTEM` |
| **Definición** | Sistema único de descuentos configurables para cualquier artículo o servicio de compra del ecosistema (planes Premium, paquetes de Beatz, artículos, donaciones, productos y servicios), con estado global/particular, motivo aclaratorio, alcance, objetivos, condiciones, límites, filtros, auditoría, vínculo con códigos de canjeo y gestión desde devcon/panel staff. |

---

## 1. Resumen

Antes de este sistema los únicos descuentos reales estaban hardcodeados en las páginas
Premium de MuzicMania (20% anual) y CiszuBot (15/20/30% por plan). Ahora todos los
descuentos viven en la tabla compartida `public.discounts` y se aplican mediante un motor
común de cotización/consumo que usan las 4 webs.

Un descuento puede aplicarse a **cualquier compra** identificada por tipo e ID/slug:

| `target_type` | Uso actual / previsto |
| --- | --- |
| `all` | Cualquier compra (comodín) |
| `premium_plan` | Planes/suscripciones Premium de MuzicMania y CiszuBot |
| `points_package` | Paquetes de créditos/Beatz de MuzicMania (`point_packages`) |
| `shop_item` | Artículos de tienda de MuzicMania (`shop_items`, precio en Beatz) |
| `donation` | Donaciones (reservado para checkout futuro) |
| `product` / `service` | Productos y servicios digitales |
| `custom` | Cualquier otro artículo/servicio personalizado |

El porcentaje se aplica **antes de la conversión de moneda**: la conversión es **real y fija**
(`packages/utils/src/currency.ts`, `CURRENCIES`) y la misma tasa se usa en la interfaz y en el
checkout. La moneda preferida se guarda en la cuenta (`public.notification_preferences.currency`,
sección «Moneda» de la configuración de cuenta) y se sincroniza en cliente (`ciszu_currency`);
Premium MuzicMania/CiszuBot, tienda de MuzicMania y BillingPanel la respetan. El backend recibe
`currency`, convierte el importe final y crea la orden/checkout en esa moneda (el webhook valida
importe y moneda convertidos).

---

## 2. Relación con los códigos de canjeo PROMO / CC

La tabla `public.discounts` es independiente de `public.promo_codes`, pero se enlazan:

- Una recompensa `type: "discount"` de un código PROMO/CC puede indicar:
  - `params.discount_code` (código de un descuento existente), o
  - `params.discount_id` (UUID de un descuento existente).
  Al canjear el código se crea/actualiza una concesión en `public.discount_grants`
  (`source = 'promo_code'`, `source_code`, `source_redemption_id`) para la cuenta, de modo
  que el descuento particular queda activo automáticamente al comprar.
- Compatibilidad legacy: si la recompensa solo indica `params.percent` (sin vínculo), al
  canjear se crea de forma determinista un descuento particular
  `DISC-<CODIGO>-<N>` con ese porcentaje y se otorga a la cuenta.
- El canje sigue creando además su registro en `promo_user_rewards` (tipo `discount`) para
  mostrarlo en la tarjeta de códigos/recompensas activas.
- `scripts/promo-codes.js` y el wizard de devcon aceptan `--discount-code=...` para vincular
  un descuento existente como recompensa de un código.

---

## 3. Modelo de datos

Migración: `services/supabase/migrations/20261217000001_discounts_system.sql` (aplicada por
Management API; carpeta ignorada por Git).

| Tabla | Contenido |
| --- | --- |
| `public.discounts` | Configuración del descuento: id UUID + `code` único, nombre, descripción, `state` (`global`/`particular`), `reason` (motivo/mensaje aclaratorio obligatorio), `percent`, `scope_websites`, `target_types`, `target_ids`, `conditions`, vigencia (`starts_at`, `expires_at`, `validity_minutes`), límites (`max_redemptions`, `per_account_limit`), filtros (`allowed_countries`, `blocked_countries`, `allowed_user_ids`, `blocked_user_ids`, `required_tags`), autoría, aprobación, expirado/reactivado, soft-delete y `times_used`. |
| `public.discount_grants` | Concesiones de descuentos particulares por cuenta (`user_ref` = UUID CISZU/MuzicMania o Discord ID de CiszuBot; `user_id` UUID opcional para vincular CISZU ID), fuente (`manual_devcon`, `manual_panel`, `promo_code`), vigencia, activo/revocado y trazabilidad. Único por `(discount_id, user_ref)` y sin borrado físico (solo revocación). |
| `public.discount_overrides` | Desactivación/reactivación de un descuento global para una cuenta concreta desde staff/devcon (`discount_id`, `website`, `user_ref`, `disabled`, nota, actor). |
| `public.discount_usages` | Registro inmutable de cada aplicación real: cuenta, web, tipo/ID de destino, pedido, importe original/descuento/final, moneda, porcentaje, estado, motivo y metadatos. |
| `public.discount_audit` | Trazabilidad inmutable de creación, edición, aprobación/rechazo, expiración/reactivación, concesión/revocación, overrides y pruebas. |

Invariantes:

- `discount_usages` y `discount_audit` bloquean `UPDATE`/`DELETE` con el trigger
  `discount_immutable_record()` (`immutable_discount_record`).
- `discounts` bloquea borrado físico (solo soft-delete con `deleted_at`); `discount_grants`
  bloquea `DELETE` (solo `active = false` + `revoked_at`).
- RLS activa con policies deny por comando para `anon`/`authenticated`; solo `service_role`
  tiene acceso.
- RPC `public.consume_discount_usage(...)` (`SECURITY DEFINER`, `search_path` explícito,
  solo `service_role`): bloquea la fila del descuento, valida estado/aprobación/alcance/
  vigencia/tipo de destino, override/global o concesión/particular, límite global y por
  cuenta, inserta el uso y suma `times_used` de forma atómica.
- `public.discounts` admite aprobación: owner crea/aprueba al instante; un admin tiene límite
  de 1 creación por día y su descuento queda `pending` e inactivo hasta aprobación del owner.

---

## 4. Estado global vs particular y motivo

| Estado | Comportamiento | Cómo se controla |
| --- | --- | --- |
| `global` | Aplica a todos los usuarios elegibles del alcance (sin necesidad de concesión). | Staff puede desactivarlo para una cuenta concreta mediante `discount_overrides` desde la pestaña **Descuentos** de `StaffDock` o desde devcon (`disable`/`enable`). |
| `particular` | Solo aplica a cuentas con una concesión activa en `discount_grants`. | Se otorga desde devcon (`grant`), desde el panel staff (admin+), desde un código de canjeo (recompensa `discount`) o desde integraciones autorizadas; se revoca con `revoke`/panel. |

Ambos estados exigen `reason` (motivo/mensaje aclaratorio) que se muestra en la UI junto al
precio rebajado (planes, tienda, etc.) y se guarda como snapshot en cada uso.

### 4.1 Aclaración sobre la beta

No existe un “estado beta” único por website. Son sistemas independientes que conviven:

- el **aviso/Disclaimer de beta** (UI/feature flags);
- los **descuentos beta** (registros globales de `public.discounts`);
- el **Beta Trial** automático (`premium_beta` + `pagos.premium_staff_controls.trial_disabled`).

Un descuento beta no activa el trial ni viceversa; el motivo aclaratorio explica que la
rebaja está vigente mientras dure la beta y que no implica un estado global de la web.

---

## 5. Descuentos beta existentes migrados (semillas)

Los descuentos que estaban hardcodeados pasan a ser registros `global`, sin límite
(`max_redemptions = 0`, `per_account_limit = 0`) y sin fecha de expiración, con alcance
`['muzicmania','ciszubot']`, estado `global` y motivo:

> Beta actual del proyecto: descuento vigente mientras dure la beta. No es un estado beta
> único: el aviso de beta, los descuentos y el Beta Trial son sistemas independientes.

| Código | % | Destino | Condición |
| --- | --- | --- | --- |
| `BETA-MUZIC-ANUAL` | 20% | `premium_plan` (`vip`, `business`) | `{"billing_cycles":["annual"]}` |
| `BETA-CISZUBOT-GOLD` | 15% | `premium_plan` (`gold`) | — |
| `BETA-CISZUBOT-DIAMOND` | 20% | `premium_plan` (`diamond`) | — |
| `BETA-CISZUBOT-PLATINUM` | 30% | `premium_plan` (`platinum`) | — |

Cambios en el código asociados:

- Se eliminaron los descuentos hardcodeados de `PREMIUM_PLANS.discountPercent`,
  `discountedPrice`/`discountActive` (quedan como base sin rebaja), `ciszubotPlanPriceCents`
  (precio base) y `MUZIC_PLANS.discount`.
- MuzicMania: precio anual base = 12 × mensual (VIP 47.88; Empresarial 119.88) y el 20% de
  descuento beta anual se calcula desde DB (precio final 38.30 / 95.90, igual que antes).
- CiszuBot: precios base mensual/anual se mantienen y los porcentajes beta (15/20/30%) se
  calculan desde DB; `?premium` muestra precio original, badge `-X%` y motivo del descuento.
- Se sustituyó la conversión visual/volátil por una tabla fija versionada (`currency.ts`) usada
  en UI y backends; los checkouts de Premium MuzicMania/CiszuBot y paquetes Beatz procesan el
  importe convertido en la moneda elegida.

---

## 6. Configuración y filtros

- **Alcance**: `scope_websites = ['all']` o subconjunto de las 4 webs.
- **Objetivo**: `target_types` (`all`, `premium_plan`, `points_package`, `shop_item`,
  `donation`, `product`, `service`, `custom`) y `target_ids` opcional (IDs/slugs; si está
  vacío aplica a todo el tipo). El matching compara `target_id`, `target_slug`, `target_key`,
  `identifiers` y metadatos (`plan_id`, `package_id`, `package_slug`, `item_id`, `item_slug`,
  etc.).
- **Condiciones** (`conditions` JSONB): `billing_cycles` (p. ej. `["annual"]`), `currencies`,
  `websites`, `min_amount`. El CLI acepta `--billing-cycles=annual` como atajo.
- **Vigencia**: `starts_at`, `expires_at` o `validity_minutes`; `expire` manual desactiva;
  `reactivate` exige nueva fecha futura; un soft-delete nunca se reactiva.
- **Límites**: `max_redemptions` (0 = ilimitado) y `per_account_limit` (0 = ilimitado).
- **Filtros**: países permitidos/bloqueados, UUIDs de cuentas permitidas/bloqueadas y
  etiquetas de cuenta requeridas (todas deben estar presentes). Para CiszuBot se usa el
  Discord ID como `user_ref`; si hay sesión CISZU ID vinculada se usa también su UUID para
  grants/tags.
- **Edición segura**: el código es inmutable; no se permite bajar `max_redemptions` por
  debajo de `times_used` ni `per_account_limit` por debajo del máximo ya usado por una
  cuenta; no se cambia global/particular si ya hay usos; un admin que edita un descuento
  aprobado lo devuelve a `pending`; los usos previos conservan su snapshot.

---

## 7. API y motor

Wrapper por web: `app/api/discounts/[...path]/route.ts` → `handleDiscountRequest` de
`packages/utils/src/discountsServer.ts`. Reglas puras en `packages/utils/src/discounts.ts`.

| Endpoint | Auth | Descripción |
| --- | --- | --- |
| `POST /api/discounts/quote` | opcional | Cotiza 1..60 artículos (`{ items: [...] }`); devuelve `base_amount`, `discount_amount`, `final_amount`, `percent`, `applied` (`id`, `code`, `name`, `state`, `state_label`, `reason`, `expires_at`) o `null`. |
| `GET /api/discounts/active` | opcional | Lista los descuentos vigentes para la cuenta/web actual (globales sin override + particulares concedidos). |
| `GET /api/discounts/staff?view=list\|detail&code=...` | staff + step-up | Lista con telemetría (totales, activos, globales, particulares, usos, grants, overrides) o detalle con grants, overrides, usos y auditoría. |
| `POST /api/discounts/staff` | staff + step-up | `set_user_override` (staff, desactivar/reactivar global por cuenta), `grant` y `revoke` (admin+ para particulares). Valida mismo origen en POST. |

Selección: se resuelven candidatos activos/aprobados que pasan alcance, estado (global con
override o particular con grant activo), filtros y límites; para cada artículo se filtra por
tipo/IDs/condiciones y se elige **el mejor descuento único** (mayor porcentaje; en empate
gana particular). El consumo se registra con `consume_discount_usage` para hacer cumplir
límites de forma atómica.

### Integraciones de compra

| Compra | Endpoint | Integración |
| --- | --- | --- |
| Planes Premium MuzicMania | `/api/premium/checkout` | Cotiza `premium_plan`, aplica descuento antes de crear la orden, descuenta importe en `premium_orders.amount_cents` y registra uso con `orderId`. Compatibilidad con `premium_promos` legacy mantenida. |
| Planes Premium CiszuBot | `/api/premium/checkout` | Cotiza `premium_plan` con `user_ref = Discord ID` (y UUID CISZU si hay Bearer), aplica descuento, registra uso y crea orden con importe final. |
| Paquetes de Beatz | `/api/payments/invoice` | Cotiza `points_package` (por id/slug), registra uso y crea la orden con `amount_cents` final; el webhook valida contra el importe rebajado y acredita todos los Beatz. |
| Artículos de tienda (Beatz) | `/api/shop/purchase` y RPC `muzicmania.purchase_item(..., p_price_points)` | Cotiza `shop_item` en moneda `BEATZ`, descuenta el precio en puntos (redondeado) y descuenta la cartera al precio final; registra uso. |
| Consulta de precios | `/api/shop/packages`, `/api/shop/items` | Devuelven `base_price_*`, `effective_price_*` y `discount` con porcentaje/motivo para mostrar el precio tachado y el mensaje. |
| Moneda | UI Premium, tienda y checkouts | El importe final se convierte con tasas fijas (`currency.ts`) a la moneda seleccionada/guardada en cuenta; los endpoints `/api/premium/checkout` y `/api/payments/invoice` reciben `currency`, guardan la orden en esa moneda y generan la invoice convertida. |

---

## 8. Panel staff y devcon

### 8.1 Panel web staff

- `StaffDock` añade la pestaña **Descuentos** (`DiscountStaffPanel`): lista descuentos con
  estado/porcentaje/alcance/destino/motivo/límites/autoría, muestra detalle con grants,
  overrides y usos, y permite:
  - desactivar/reactivar un descuento global para una cuenta (override);
  - otorgar/revocar descuentos particulares a una cuenta (admin+);
  - los descuentos globales desactivados por override dejan de aplicarse solo a esa cuenta.

### 8.2 Devcon / CLI

Sección **DESCUENTOS (globales / particulares)** en `test/website/debug/dev_console.ps1` y
`scripts/discounts.js`:

```bash
node scripts/discounts.js create [code] --state=global|particular --reason="..." --percent=20 \
  [--scope=all|muzicmania,ciszubot] [--target-types=premium_plan,...] [--target-ids=vip,business] \
  [--billing-cycles=annual] [--conditions='{...}'] [--hours=N|--expires=ISO] \
  [--max-redemptions=N] [--per-account=N] [--countries=VE] [--blocked-countries=...] \
  [--user-ids=uuid,...] [--blocked-user-ids=...] [--tags=cc] --actor=CZ-001
node scripts/discounts.js edit <code> [--reason=...] [--percent=N] [--expires=...|--clear-expires=true] ...
node scripts/discounts.js list-active | list-expired | list-pending
node scripts/discounts.js detail <code>
node scripts/discounts.js expire <code> | reactivate <code> --hours=N | delete <code>
node scripts/discounts.js approve|reject <code> [--note=...]
node scripts/discounts.js grant <code> <ref[,ref2...]> [--hours=N] [--note=...] --actor=CZ-001
node scripts/discounts.js revoke <code> <ref...> --actor=CZ-001
node scripts/discounts.js disable|enable <code> <ref...> [--website=global|...] --actor=CZ-001
node scripts/discounts.js test <code> --website=... --target-type=... --target-id=... --amount=... --currency=...
```

El wizard de devcon permite crear (estado, motivo, porcentaje, alcance, tipo/IDs de destino,
ciclos, vigencia, límites y filtros), editar motivo/porcentaje/fecha/límites, listar,
expirar, reactivar, aprobar/rechazar pendientes, otorgar/revocar particulares, desactivar o
reactivar globales por cuenta, probar y eliminar (soft-delete).

---

## 9. Suscripciones y planes: registro, devcon y pagos reales

Estado verificado del sistema Premium:

- Los **pedidos** se registran en `pagos.premium_orders` desde el checkout.
- Las **suscripciones pagadas activas** se crean/actualizan en
  `pagos.premium_subscriptions` al confirmarse el pago (RPC `pagos.fulfill_premium_order`
  invocado por el webhook NOWPayments de MuzicMania y CiszuBot).
- Las concesiones/controles de staff (grant de plan, bloqueo, trial_disabled) viven en
  `pagos.premium_staff_controls` y su auditoría en `pagos.premium_staff_audit`.
- En CiszuBot, `ciszubot.premium_accounts` guarda la preferencia `premium_enabled`; el bot y
  la web resuelven el entitlement con las mismas tablas `pagos`. El premium por servidor
  (activaciones `ciszubot.premium_guilds`) sigue gestionándose desde la opción existente de
  devcon en **ESTADO DEL BOT → PREMIUM por servidor**.

Nueva sección **PREMIUM / SUSCRIPCIONES (planes y pagos)** en devcon y
`scripts/premium-admin.js`:

```bash
node scripts/premium-admin.js list [muzicmania|ciszubot|all] [--search=texto]
node scripts/premium-admin.js inspect <website> <ref|username|email>
node scripts/premium-admin.js grant <website> <plan> <ref[,ref2...]> --kind=staff|paid \
  [--cycle=monthly|annual|lifetime] [--days=N|--hours=N|--expires=ISO] [--amount-cents=N] [--note=...] --actor=...
node scripts/premium-admin.js revoke-grant <website> <ref...>
node scripts/premium-admin.js cancel-paid <website> <ref...> --confirm-paid=true
node scripts/premium-admin.js block|unblock <website> <ref...>
node scripts/premium-admin.js disable-trial|enable-trial <website> <ref...>
```

Aclaraciones clave:

- **PAGADO** es una suscripción real en `pagos.premium_subscriptions` (`status = active`,
  plan/ciclo/proveedor/importe/hasta). Solo se marca con checkout pagado o con
  `grant --kind=paid` (registro manual de pago real); se muestra separado del resto.
- **BETA TRIAL** es un beneficio automático derivado del flag global `premium_beta` (y
  `trial_disabled` por cuenta); no es un “estado de la web” y puede estar activo o pausado
  por un plan superior.
- **GRANT STAFF** es una concesión en `premium_staff_controls.granted_plan`; no altera ni
  borra una suscripción pagada y se puede retirar sin tocar pagos reales.
- `list` e `inspect` muestran plan efectivo y fuente, pagado, beta trial (activo/pausado/
  desactivado/beta OFF), grant staff, bloqueo e historial de pedidos, además del legacy de
  CiszuBot.
- `grant --kind=paid` admite varios destinos separados por coma para otorgar en cadena a
  usuarios que pagaron de verdad mientras se corrige un problema de activación; registra
  suscripción activa, periodo y auditoría.
- `cancel-paid` exige `--confirm-paid=true` y nunca se ejecuta accidentalmente desde el
  wizard sin escribir `PAGADO`; marca `status = canceled` conservando el histórico.
- `revoke-grant` solo limpia `granted_plan`; si la cuenta tiene PAGADO activo lo indica y lo
  deja intacto.

---

## 10. Seguridad y verificación

- Registros de uso/auditoría inmutables; descuentos y grants sin borrado físico.
- Endpoints staff exigen rol + step-up y validan mismo origen en POST; rate limits en
  quote/active/staff; RLS deny para anon/authenticated.
- Sin secretos en el repo: los scripts locales usan `SUPABASE_ACCESS_TOKEN` y service_role
  del vault.
- Pruebas reales ejecutadas (17 dic 2026): 34/34 PASS de API de descuentos (semillas beta,
  quote por plan/condiciones, override global por cuenta, grant/revoke particular, consumo
  atómico con límite, inmutabilidad, vínculo con código PROMO/CC, recompensa inline legacy,
  RLS anon) + pruebas CLI de crear/editar/grant/revoke/disable/enable/expire/reactivate/
  delete + pruebas de `premium-admin.js` (list/inspect/grant staff/revoke, grant paid,
  cancel-paid con y sin confirmación, block/unblock, trial) y prueba transaccional de
  `muzicmania.purchase_item` con precio reducido.

---

_Última revisión: 17 dic 2026._ Relacionados: `PROMO_CODES_SYSTEM.md`,
`PREMIUM_SUBSCRIPTION_SYSTEM.md`, `DB_SYSTEM.md`, `PAYMENTS_SYSTEM.md`, `SECURITY_PROTOCOLS.md`,
`FRONTEND_SYSTEM.md`, `DEV_CONSOLE_SYSTEM.md`, `PROJECTS_SYSTEM.md`, `STATUS_SYSTEM.md`.
