# PREMIUM_SUBSCRIPTION_SYSTEM — Beta Trial, planes y suscripciones (MuzicMania + CiszuBot)

Versión: 1.0.0
Actualización: 2026-12-16
Identificador: PREMIUM_SUBSCRIPTION_SYSTEM_V1.0.0_2026_12_16_ciszunetwork

> **Definición**: implementación técnica y operativa del sistema Premium de MuzicMania y
> CiszuBot: free trial automático de beta (mismo tier que el plan premium 1), compra de planes
> pagados con NOWPayments aun teniendo trial, convivencia/reemplazo de trial y plan pagado,
> cancelación, panel de staff con step-up y políticas de uso. Complementa
> `MONETIZATION_MODELS_SYSTEM.md`, `PAYMENTS_SYSTEM.md` y `MONETIZATION_PROTOCOLS.md`.

---

## 1. Resumen de la implementación (16 dic 2026)

- **Beta Trial automático** en ambos proyectos mientras el flag `premium_beta` del sitio esté
  activo. No requiere reclamar nada, no tiene fecha de fin propia y equivale al **tier premium
  1** (no Business):
  - MuzicMania: **VIP**.
  - CiszuBot: **Dorado (Gold)** (3 servidores premium).
- **Plan pagado comprable aunque el usuario tenga Beta Trial**: el checkout está activo con
  cripto (NOWPayments). Mientras hay una suscripción pagada activa, esta reemplaza al trial en
  la práctica (se muestra el plan pagado). El trial sigue disponible en pausa y se explica en
  pagos/premium que, para volver a usarlo, hay que cancelar la suscripción o esperar a que
  venza.
- **Fin de beta**: si el usuario mantiene un plan pagado activo, conserva su premium. Si no
  tenía plan pagado, el trial desaparece y vuelve a Free.
- **Vencimiento/cancelación de plan pagado con beta activa**: el usuario recupera
  automáticamente el Beta Trial (si no fue desactivado por staff para su cuenta).
- **CiszuBot solo planes**: no incluye tienda/economía; su Premium es exclusivamente de planes
  por cuenta/servidor (Dorado, Diamante, Platino, De por vida; beta = Dorado).
- **MuzicMania**: conserva tienda Beatz/economía y añade suscripciones Premium (VIP /
  Empresarial) con el mismo sistema de trial y checkout.
- **Panel de staff (Step-up obligatorio)**: desde el dock Stave de MuzicMania y CiszuBot el
  staff autorizado puede consultar el estado, activar/desactivar el premium, desactivar o
  reactivar el free trial, otorgar un plan (incluido **Business** en MuzicMania) o quitarlo,
  y (admin+/owner) activar/desactivar la beta global. Todas las acciones se auditan.
- **Políticas**: actualizados los términos de MuzicMania (artículos 27 y 28) y los textos de
  Ciszubot (`premiumContent.ts` / términos) sobre Beta Trial, pagos, renovación manual,
  cancelación y reembolsos.

---

## 2. Reglas de entitlement (fuente única: `@ciszunetwork/utils/premium-access`)

`resolvePremiumEntitlement({ site, betaActive, paid, staff, legacyPlan })` calcula el plan
efectivo sin depender de filas de trial materializadas:

1. **Bloqueo de staff** (`premium_staff_controls.premium_blocked = true`) ⇒ sin premium
   (`plan = free`, `staffBlocked = true`). Prevalece sobre pago, trial y roles legacy.
2. Si no está bloqueado, se eligen candidatos por rango:
   - **Pago activo** (`pagos.premium_subscriptions`: `status = active` y
     `current_period_end` nulo o futuro) ⇒ plan pagado (`vip`/`business` en MuzicMania;
     `gold`/`diamond`/`platinum`/`lifetime` en CiszuBot).
   - **Grant de staff** (`granted_plan` válido) ⇒ plan otorgado (p. ej. `business`).
   - **Rol legacy de MuzicMania** (`public.user_roles`: `vip`/`premium` → VIP;
     `business` → Empresarial). No se incluyen `owner`/`admin` como premium automático.
   - **Beta Trial** si `premium_beta = true` y `trial_disabled = false` ⇒ tier 1
     (`vip` en MuzicMania; `gold` en CiszuBot).
3. Se elige el candidato de mayor rango; en empate: pagado > staff > legacy > trial.
4. Campos devueltos: `plan`, `source` (`free|paid|beta_trial|staff|legacy`), `hasPremium`,
   `trialAvailable`, `trialActive`, `trialPaused`, `paidActive`, `paidPlan`, `staffBlocked`,
   `trialDisabled`, `grantedPlan`.
5. `trialPaused = trialAvailable && !trialActive`: el usuario conserva el free trial, pero
   otro plan activo lo reemplaza.

### 2.1 Tabla de planes

| Proyecto | Plan | Precio | Cupos/beneficios | Notas |
|---|---|---|---|---|
| MuzicMania | Free | USD 0 | Juego completo, ranking, perfil | Base gratuita |
| MuzicMania | VIP | USD 3,99/mes · USD 38,30/año | Sin anuncios, historial ilimitado, skins/color, acceso anticipado, insignia VIP | Tier premium 1; Beta Trial equivale a VIP |
| MuzicMania | Empresarial (Business) | USD 9,99/mes · USD 95,90/año | Todo VIP + soporte directo, sin rate limit de niveles, protección legal/revisión, insignia y prioridad en torneos | Tier superior; se puede otorgar desde staff |
| CiszuBot | Free | USD 0 | Comandos base, moderación esencial, economía/niveles | Base gratuita |
| CiszuBot | Dorado (Gold) | USD 2,99/mes · anual ×12 −15% | 3 servidores premium, música/búsqueda, embeds, drops/comandos | Beta Trial equivale a Dorado |
| CiszuBot | Diamante (Diamond) | USD 9,99/mes · anual ×12 −20% | 8 servidores, todo Dorado + analíticas y soporte | Plan más popular |
| CiszuBot | Platino (Platinum) | USD 39,99/mes · anual ×12 −30% | 20 servidores, todo Diamante + soporte/enterprise | Tier empresarial |
| CiszuBot | De por vida (Lifetime) | USD 100 pago único | 20 servidores, funciones Platino, sin renovaciones | Sin rebajas |

Los precios de CiszuBot usan la rebaja ya incluida en `discountedPrice` de
`packages/utils/src/premiumPlans.ts` (Dorado 15%, Diamante 20%, Platino 30%). En MuzicMania
los precios anuales ya incluyen el 20% de descuento y los promocodes de `muzicmania.premium_promos`
aplican un porcentaje adicional validado en servidor.

### 2.2 Reglas de negocio del trial

- El trial **no** se guarda como suscripción ni fecha de vencimiento: se deriva de
  `premium_beta` y de `trial_disabled`. Por eso desaparece solo al apagar la beta.
- Un usuario con plan pagado puede comprar igualmente otro plan o renovar (p. ej. para
  apoyar/probar). El pago actualiza/reemplaza la suscripción local; no hay prorrateo al
  cambiar de plan (el periodo del nuevo plan empieza ahora, salvo renovación del mismo plan
  que extiende desde el final vigente).
- Cancelación: `POST /api/premium/cancel` marca la suscripción local como `canceled`,
  `canceled_at = now()` y `current_period_end = now()`. No hay reembolso. Si la beta sigue
  activa y el trial no está desactivado, el entitlement vuelve inmediatamente al Beta Trial.
- El panel de pagos muestra un aviso explícito cuando el usuario conserva el trial en pausa
  por tener un plan pagado.

---

## 3. Base de datos (Supabase `pagos` + `muzicmania.feature_flags`)

Migración local (gitignored en `services/`, aplicada en producción el 16 dic 2026):
`services/supabase/migrations/20261216000001_premium_subscriptions.sql`.

### 3.1 `muzicmania.feature_flags`

Paridad con `ciszubot.feature_flags`: `feature` (PK), `enabled`, `reason`, `updated_at`,
`updated_by`. Semilla `premium_beta = true`. RLS activa con política `FOR SELECT` para
`anon, authenticated` (lectura pública del estado beta); escritura solo `service_role`.
Ciszubot usa su tabla existente `ciszubot.feature_flags` con la misma fila `premium_beta`.

### 3.2 `pagos.premium_subscriptions`

Una fila por `(website, user_ref)`:
`id`, `website` (`muzicmania|ciszubot`), `user_ref` (UUID CISZU en MuzicMania; Discord ID en
CiszuBot), `user_id` (UUID CISZU opcional en CiszuBot), `plan_id`, `billing_cycle`
(`monthly|annual|lifetime`), `status` (`active|canceled|expired|refunded`), `provider`,
`provider_payment_id`, `order_id`, `amount_cents`, `currency`, `started_at`,
`current_period_end`, `canceled_at`, `created_at`, `updated_at`. Índices por `order_id` y
`user_id`.

### 3.3 `pagos.premium_orders`

Órdenes de checkout de planes: `id`, `website`, `user_ref`, `user_id`, `plan_id`,
`billing_cycle`, `amount_cents`, `currency`, `provider`, `provider_order_id`,
`provider_payment_id`, `checkout_url`, `status`
(`pending|fulfilled|failed|expired|refunded|review`), `idempotency_key`, `promo_code`,
`metadata`, `created_at`, `updated_at`, `fulfilled_at`. Única por
`(website, user_ref, idempotency_key)`.

### 3.4 `pagos.premium_staff_controls`

Una fila por `(website, user_ref)` con `trial_disabled`, `premium_blocked`, `granted_plan`,
`granted_by`, `granted_at`, `updated_at`.

### 3.5 `pagos.premium_staff_audit`

Registro append-only de acciones de staff: `id`, `website`, `target_ref`, `actor`,
`actor_role`, `action`, `details`, `created_at`.

### 3.6 RLS, grants y RPC

- RLS activa en todas las tablas nuevas del schema `pagos` y en `muzicmania.feature_flags`.
- `service_role` tiene todos los privilegios en las tablas nuevas; `anon/authenticated` no
  tienen acceso a las tablas de `pagos` (solo políticas `FOR SELECT` propias para
  `premium_orders`/`premium_subscriptions` cuando `user_id = (SELECT auth.uid())`).
- `ciszubot_app` (rol Drizzle del bot) tiene `USAGE` en `pagos` y `SELECT` (con policy de
  sitio `website='ciszubot'`) sobre `premium_subscriptions` y `premium_staff_controls` para
  que el bot calcule el acceso en vivo.
- `pagos.fulfill_premium_order(p_order_id uuid, p_provider_payment_id text, p_price_cents
  integer, p_currency text)` es `SECURITY INVOKER`, bloquea la orden, valida importe/moneda,
  extiende o crea la suscripción (lifetime sin vencimiento; misma renovación extiende desde
  el fin vigente; plan distinto reinicia periodo), marca la orden `fulfilled` y consume el
  promocode si aplica. `EXECUTE` solo para `service_role`.
- Grants adicionales otorgados a `service_role` para las APIs server-side:
  `ciszubot.premium_accounts`, `premium_guilds`, `feature_flags` y
  `muzicmania.premium_promos`.

---

## 4. Backend y flujos

### 4.1 MuzicMania (CISZU ID, Bearer token)

- `GET /api/premium/status` — público/autenticado; devuelve estado completo (`loggedIn`,
  `betaActive`, `entitlement`, `trial`, `paid`, `staff`, `legacyRole`, `canPurchase`, `flags`,
  `orders`, `account`).
- `POST /api/premium/checkout` — autenticado; body
  `{ plan_id: 'vip'|'business', billing_cycle: 'monthly'|'annual', idempotency_key,
  promo_code? }`. Valida flags (`PAYMENTS_CRYPTO_ENABLED`), bloqueo de staff, promo
  (`muzicmania.premium_promos`: activo, no expirado, usos disponibles, plan coincidente),
  calcula precio en servidor y crea invoice NOWPayments con callback
  `${MUZICMANIA_PUBLIC_URL}/api/webhooks/nowpayments` y retorno a
  `/premium?payment=success|cancel&order=...`.
- `GET /api/premium/order/[id]` — estado de una orden propia.
- `POST /api/premium/cancel` — cancela la suscripción pagada activa (inmediato, sin
  reembolso) y devuelve el estado actualizado.
- `POST /api/webhooks/nowpayments` — extendido para detectar `pagos.premium_orders` antes de
  las órdenes de Beatz; verifica HMAC-SHA512, audita `webhook_events`, valida importe/moneda,
  llama `fulfill_premium_order` y marca el evento procesado. Las órdenes de Beatz siguen su
  flujo `fulfill_points_order`.

### 4.2 CiszuBot (sesión Discord + CISZU opcional para `user_id`)

- `GET /api/premium/status` — estado con sesión Discord (o `loggedIn=false` si no hay).
- `GET/POST /api/premium/account` — estado y toggle `premium_enabled` (preferencia de
  cuenta); por defecto `premiumEnabled = true` cuando hay entitlement para que el Beta Trial
  se aplique sin reclamar nada. Desactivarlo desactiva las activaciones de servidor con
  cooldown de 7 días.
- `POST /api/premium/checkout` — requiere cookie de sesión Discord; acepta
  `{ plan_id: 'gold'|'diamond'|'platinum'|'lifetime', billing_cycle, idempotency_key }`,
  calcula precio con `ciszubotPlanPriceCents`, crea orden e invoice NOWPayments con callback
  `${CISZUBOT_PUBLIC_URL}/api/webhooks/nowpayments`.
- `GET /api/premium/order/[id]` — estado de orden propia (Discord ID).
- `POST /api/premium/cancel` — cancela la suscripción pagada activa y devuelve el estado.
- `POST /api/webhooks/nowpayments` — webhook propio de CiszuBot para `premium_orders`;
  valida firma y llama `fulfill_premium_order`.
- `GET/POST /api/dashboard/[guildId]/premium` — activación de premium por servidor; usa el
  entitlement efectivo y `premiumEnabled`; límites 3/8/20/20 por plan (trial Dorado = 3).
- **Bot Discord**: `services/premiumAccess.ts` consulta `pagos.premium_subscriptions` y
  `pagos.premium_staff_controls` + `premium_accounts.premium_enabled`;
  `isPremiumGuild` y `syncPremiumLifecycle` usan el entitlement efectivo. Si el staff bloquea
  premium (`premiumBlocked`) se conservan las activaciones (solo se bloquean comandos); si
  se acaba la beta o vence el plan sin trial, se desactivan con cooldown de 7 días y se
  controla el límite de servidores del plan efectivo.

### 4.3 Panel de staff (`/api/staff/premium` + StaffDock)

Disponible en MuzicMania y CiszuBot. Exige:
1. Bearer CISZU ID válido (`authenticate`).
2. Rol en `public.user_roles` para el website con rango ≥ 30 (`mod`/`admin`/`owner`).
3. Cabecera `x-staff-elevation` válida (`verifyStaffElevation` — token step-up de 45 min
   emitido por `/api/staff/elevate` con código `ELEV-` de devcon). Sin elevación responde
   `401 step_up_required`.

`GET ?userId=...` devuelve estado y planes permitidos. `POST` acepta
`grant_plan` (vip/business o gold/diamond/platinum/lifetime), `clear_grant`,
`disable_premium`, `enable_premium`, `disable_trial`, `enable_trial` y `set_beta`
(solo admin+/owner). Cada acción actualiza `premium_staff_controls` o
`feature_flags.premium_beta`, inserta auditoría en `premium_staff_audit` y devuelve el estado
actualizado. En el dock Stave (pestaña Staff) hay sección “Premium, free trial y planes” con
consulta, botones de acción y aviso de step-up. El target es UUID en MuzicMania y Discord ID
en CiszuBot.

---

## 5. Frontend y estados dinámicos

### 5.1 Páginas `/premium`

- Accesibles sin sesión (CiszuBot ya no redirige): muestran planes, CTA de login y bloquean
  el checkout.
- Estados representados:
  - Sin sesión / sin login del sitio.
  - Beta activa + Beta Trial activo (banner y badge; el plan equivalente se marca incluido
    en beta pero **se permite comprar** el plan pagado).
  - Suscripción pagada activa (plan, vencimiento/de por vida, botón de cancelar; banner de
    trial en pausa con explicación de cancelar/esperar si la beta sigue activa).
  - Plan otorgado por staff; premium bloqueado por staff; trial desactivado por staff.
  - Beta finalizada sin plan pagado (aviso).
  - Post-pago: mensaje de confirmación y refresco diferido del estado; cancelación de pago.
- Checkout: botón por plan con `idempotency_key` (UUID), redirección al `checkout_url` de
  NOWPayments; manejo de errores de flags/bloqueo/promo.
- MuzicMania mantiene su sistema de promocodes y selector de moneda; CiszuBot mantiene
  comparativa, rebajas y tarjeta Lifetime. Ambos usan conversión real y fija (`currency.ts`,
  tasas de referencia actualizadas al 17 dic 2026 desde open.er-api.com: VES 939,92 / USD),
  guardan la preferencia de moneda en la configuración de cuenta y envían `currency` al
  checkout para procesar el importe convertido en la moneda elegida. Las tarjetas de pago y
  confianza usan el borde del color real de cada marca y los enlaces legales inferiores están
  centrados con icono; el canje de códigos en Premium usa `PromoCodeCard` (solo PROMO).
- MuzicMania `/profile/billing` y `BillingPanel` (`/settings/account` en ambas webs) muestran
  plan/precio efectivo, banners de Beta Trial y trial pausado, historial de órdenes Premium,
  y en `/profile/billing` botón de cancelar suscripción.

### 5.2 Integración con otras funciones

- MuzicMania: `usePremiumAccess()` (cliente, `/api/premium/status`) guarda el entitlement en
  `useAppStore.premium`; Navbar, `AdsWithUser` (anuncios), `/play` (insignia VIP) y perfil
  propio lo consumen. El payload del launcher (`buildLauncherPayload`) recibe el estado real
  del entitlement para marcar `vip` a usuarios de pago/trial/staff.
- CiszuBot: el dashboard y el bot validan el plan efectivo; `/premium` y `/settings` se
  actualizan vía `/api/premium/status` y `/api/premium/account`.

---

## 6. Variables de entorno y despliegue

- MuzicMania (Vercel producción): `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET`,
  `PAYMENTS_CRYPTO_ENABLED=true`, `PAYMENTS_CARD_ENABLED=false`,
  `PAYMENTS_PAYPAL_ENABLED=false`, `MUZICMANIA_PUBLIC_URL` opcional (fallback
  `https://muzicmania.vercel.app`), `SUPABASE_SERVICE_ROLE_KEY`,
  `NEXT_PUBLIC_SUPABASE_URL`, `STAFF_ELEVATION_SECRET`.
- CiszuBot (Vercel producción): necesita `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET`,
  `PAYMENTS_CRYPTO_ENABLED=true`, `CISZUBOT_PUBLIC_URL` (o `NEXT_PUBLIC_SITE_URL`),
  además de `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`,
  `STAFF_ELEVATION_SECRET`, `SESSION_SECRET`, credenciales Discord y `DATABASE_URL` para el
  bot. Las claves NOWPayments pueden copiarse desde el proyecto MuzicMania/CiszuNetwork en
  Vercel; nunca se imprimen ni se commitean.
- El bot se despliega/ejecuta con el código actualizado y el rol `ciszubot_app` ya tiene
  permiso de lectura de las tablas `pagos` necesarias. El build de las webs requiere
  `@ciszunetwork/payments` como dependencia workspace en `ciszubot-website`.

---

## 7. Seguridad, auditoría y cumplimiento

- **Step-up siempre** para acciones de staff sobre premium (GET y POST), además de RBAC por
  `user_roles` de cada website; `set_beta` restringido a admin+/owner.
- **Auditoría** de cada acción en `pagos.premium_staff_audit` (actor, rol, acción, target,
  detalle, fecha).
- **Idempotencia**: órdenes únicas por `(website, user_ref, idempotency_key)`;
  `fulfill_premium_order` ignora reintentos ya fulfilled; los webhooks deduplican por
  `(provider, event_id)`.
- **Webhooks**: HMAC-SHA512 sobre cuerpo crudo con comparación timing-safe antes de parsear;
  límite de tasa 30/min; validación de importe/moneda/underpaid; estado `review` para
  discrepancias.
- **Sin datos de tarjeta**; checkout hosted NOWPayments. Claves en variables de entorno/vault.
- **RLS** activa en todas las tablas nuevas; funciones de fulfillment `SECURITY INVOKER` con
  `search_path` explícito; RPC ejecutable solo por `service_role`.
- **Privacidad**: la API pública de estado no expone datos de pago sensibles ni importes de
  otros usuarios; el panel staff solo es accesible con rol+elevación.
- **Políticas legales**: MuzicMania términos artículos 27–28; CiszuBot términos y
  `PREMIUM_COPY` actualizados (beta trial automático, reemplazo/recuperación del trial,
  renovación manual, cancelación inmediata sin reembolso salvo ley, impuestos del usuario).
  Revisar con asesoría legal antes de escalar ventas.

---

## 8. Verificación y operación

- `pnpm install --offline` (lockfile con `@ciszunetwork/payments` en ciszubot-website).
- Typecheck: `@ciszunetwork/utils`, `@ciszu/ui`, `ciszubot-website`, `muzicmania-website`,
  `ciszubot` (bot).
- Pruebas de base de datos: aplicar/verificar migración con Management API (tablas, RLS,
  grants, RPC). Probar `fulfill_premium_order` con una orden de prueba en servicio/BD antes
  de un pago real; no dejar datos de prueba en producción.
- Pruebas de flujo recomendadas tras desplegar:
  1. Beta activa: usuario gratis debe ver Beta Trial activo y poder iniciar checkout de un
     plan pagado.
  2. Tras pago confirmado (webhook simulado o invoice real pequeña): plan pagado reemplaza al
     trial; banner de trial en pausa; se conserva al apagar beta.
  3. Cancelar plan con beta activa: vuelve Beta Trial inmediatamente.
  4. Apagar `premium_beta` (staff admin con step-up o feature flag): usuarios sin plan
     pagado pasan a Free; con plan pagado lo conservan.
  5. Staff con step-up: desactivar premium, desactivar free trial, conceder Business y
     reactivar; sin step-up debe responder `step_up_required`.
- Pendiente operativo: configurar las variables NOWPayments/flags en Vercel para `ciszubot`
  (si no estaban), desplegar ambos proyectos y ejecutar las pruebas de humo end-to-end.

---

## 9. Variables/archivos clave

- `packages/utils/src/premiumAccess.ts` — resolución pura de entitlements.
- `packages/ui/src/BillingPanel.tsx` — panel de pagos con banners de trial/pausa/órdenes.
- `packages/ui/src/auth/StaffDock.tsx` — sección de staff para premium/free trial/planes.
- `projects/ciszugames/muzicmania/website/src/lib/premium/{plans.ts,server.ts,client.ts}` — planes,
  estado server y hook cliente de MuzicMania.
- `projects/ciszugames/muzicmania/website/src/app/api/premium/{status,checkout,cancel,order/[id]}` y
  `api/staff/premium` — backend MuzicMania.
- `projects/ciszugames/muzicmania/website/src/app/api/webhooks/nowpayments/route.ts` — webhook extendido.
- `projects/ciszugames/muzicmania/website/src/app/premium/page.tsx` y `profile/billing/page.tsx` — UI.
- `projects/ciszubot/website/src/lib/premium/server.ts` — estado/entitlement CiszuBot.
- `projects/ciszubot/website/src/app/api/premium/{status,account,checkout,cancel,order/[id]}`,
  `api/staff/premium` y `api/webhooks/nowpayments` — backend CiszuBot.
- `projects/ciszubot/website/src/app/premium/{page.tsx,client.tsx}` — UI dinámica.
- `projects/ciszubot/discord-bot/src/services/{premiumAccess.ts,featureFlags.ts,premiumLifecycle.ts}`
  — integración del bot.
- Migración: `services/supabase/migrations/20261216000001_premium_subscriptions.sql`.

---

## 10. Descuentos, beta y gestión desde devcon (17 dic 2026)

- **Descuentos**: las rebajas beta de planes ya no están hardcodeadas; viven en
  `public.discounts` (ver `DISCOUNTS_SYSTEM.md`) y los checkouts de MuzicMania/CiszuBot las
  cotizan y registran su uso de forma atómica. Se conservan los mismos precios finales beta
  (MuzicMania anual 20%; CiszuBot 15/20/30%) con motivo aclaratorio visible.
- **Registro de suscripciones**: los pedidos se guardan en `pagos.premium_orders`; el webhook
  NOWPayments confirma y llama a `pagos.fulfill_premium_order`, que crea/actualiza
  `pagos.premium_subscriptions`. Los grants/controles de staff están en
  `pagos.premium_staff_controls` y `pagos.premium_staff_audit`; en CiszuBot
  `ciszubot.premium_accounts` solo guarda `premium_enabled` y `ciszubot.premium_guilds`
  conserva las activaciones por servidor.
- **Aclaración de estados**: PAGADO (suscripción real), BETA TRIAL (beneficio automático por
  `premium_beta` y `trial_disabled`) y GRANT STAFF (`granted_plan`) son componentes
  independientes; no existe un “estado beta” único por web. `inspect` de devcon los muestra
  por separado y calcula el plan efectivo.
- **Devcon** (`scripts/premium-admin.js` + sección **PREMIUM / SUSCRIPCIONES**):
  `list`, `inspect`, `grant --kind=staff|paid` (acepta varios destinos para otorgar en
  cadena), `revoke-grant`, `cancel-paid --confirm-paid=true` (protegido, conserva histórico),
  `block`/`unblock`, `disable-trial`/`enable-trial`. Un grant staff nunca toca una suscripción
  pagada; `cancel-paid` exige confirmación explícita y avisa si hay pagos reales. El premium
  por servidor de CiszuBot sigue en **ESTADO DEL BOT → PREMIUM por servidor** (devcon).

## 11. Referencias

- `MONETIZATION_MODELS_SYSTEM.md` — modelos freemium, precios, métodos de pago y retiro VE.
- `PAYMENTS_SYSTEM.md` — NOWPayments, flags, webhooks y seguridad de pagos.
- `MONETIZATION_PROTOCOLS.md` — protocolos de monetización y comunicación.
- `STORE_ECONOMY_PLAN.md` — economía Beatz/MuzicMania (no afectada por suscripciones).
- `ANALYTICS_SYSTEM.md`, `SECURITY_PROTOCOLS.md`, `TAX_PLAN.md`.
- Términos MuzicMania: `projects/ciszugames/muzicmania/website/src/app/terms/page.tsx` (art. 27–28).
- Términos/premium CiszuBot: `projects/ciszubot/website/src/lib/premiumContent.ts` y
  `projects/ciszubot/website/src/app/terms/page.tsx`.

_Última revisión: 17 dic 2026._ Relacionado: `DISCOUNTS_SYSTEM.md`,
`MONETIZATION_MODELS_SYSTEM.md`, `PAYMENTS_SYSTEM.md`, `MONETIZATION_PROTOCOLS.md`,
`STORE_ECONOMY_PLAN.md`, `SECURITY_PROTOCOLS.md`.
