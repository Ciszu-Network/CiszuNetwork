# PAYMENTS_SYSTEM — Metodología de pagos y donaciones de Ciszu Network

Versión: 2.3.0
Actualización: 2026-12-26
Identificador: PAYMENTS_SYSTEM_V2.3.0_2026_12_26_ciszunetwork

> **Definición**: metodología de pagos y donaciones del ecosistema: matriz producto×método,
> rieles por país (Venezuela), integración NOWPayments (paquete `@ciszunetwork/payments`),
> retiros/conversión, seguridad y estado operativo al 16 dic 2026.

**Actualización (16 dic 2026)**: implementado el checkout cripto de suscripciones Premium
(Beta Trial automático, planes pagados, cancelación y panel staff con step-up) en MuzicMania
y CiszuBot; detalle en `PREMIUM_SUBSCRIPTION_SYSTEM.md`.

**Estado (16 dic 2026)**: **NOWPayments ACTIVO** en `ciszunetworkpage` (donaciones/invoices),
`muzicmania` (paquetes de Beatz y planes Premium) y `ciszubot` (planes Premium). La tienda de
MuzicMania tiene 6 paquetes habilitados en `muzicmania.point_packages`; los endpoints de
invoice, órdenes, webhook, refund y suscripciones Premium están desplegados. **Ventas
registradas al cierre: 0** (`pagos.orders = 0`; `pagos.premium_orders = 0`); hay 1 wallet de
prueba. **Suscripciones Premium implementadas** en MuzicMania (VIP/Empresarial) y CiszuBot
(Dorado/Diamante/Platino/De por vida) con Beta Trial automático, checkout cripto, cancelación y
panel de staff con step-up (`PREMIUM_SUBSCRIPTION_SYSTEM.md`). Las donaciones directas
`DONATE_ETH` y `DONATE_USDT_ERC20` están configuradas en la web principal. El RIF de persona
natural ya está obtenido (nov 2026); la mayoría de edad se cumplió el 11 nov 2026. PayPal y
Creditotal están bloqueados temporalmente; **Payoneer, Zinli, Binance, MetaMask y Airtm** están
operativos en el entorno del usuario. La radiografía completa de modelos, precios, cobro y
retiro vive en `MONETIZATION_MODELS_SYSTEM.md`.

## 1. Contexto y reglas de la financiación

- Sin tarjeta de crédito ni planes de pago corporativos hasta que existan ingresos estables; la
  infraestructura corre sobre free tiers monitoreados.
- El dueño cumplió 18 años el 11 nov 2026 y cuenta con RIF de persona natural (nov 2026), por lo
  que puede facturar y contratar servicios elegibles sujeto a verificación.
- Objetivo: cobrar primero con cripto vía NOWPayments (la vía operativa actual) y añadir
  tarjetas/PayPal solo mediante un proveedor aprobado (MoR o adquirente) que gestione
  cumplimiento, impuestos y disputas.
- Toda compra con dinero real (Beatz, cosméticos, propinas, suscripciones) es 18+; Beatz es
  moneda virtual cerrada, no convertibles ni retirable.
- Los secretos viven en el vault cifrado y variables de entorno de Vercel; nunca en el repo,
  docs, logs ni capturas. En documentación solo se nombran variables (`NOWPAYMENTS_API_KEY`,
  etc.).

## 2. Matriz producto × método (dic 2026)

| Producto | Hoy | Al formalizar / aprobar proveedor | Futuro (LLC/dominio) |
| --- | --- | --- | --- |
| Donaciones | **NOWPayments invoice** + **ETH/USDT-ERC20** directos en ciszunetwork; enlaces de apoyo en webs | + PayPal/monedas fiat cuando se reactive; + Lemon Squeezy si aplica | Stripe directo |
| MuzicMania — paquetes Beatz | **NOWPayments cripto activo** (6 paquetes: USD 1,99–99,99) | Tarjetas/PayPal con MoR o Stripe (flags `PAYMENTS_CARD_ENABLED`/`PAYMENTS_PAYPAL_ENABLED` hoy desactivados) | Suscripciones/recurrencia con Stripe Billing/MoR |
| MuzicMania — cosméticos | Compra con Beatz ganados/comprados; sin pago directo con dinero | Igual; catálogo y precios configurables en BD | Igual |
| MuzicMania — suscripciones Premium | **Beta Trial VIP automático + checkout cripto activo** (VIP/Empresarial); cancelación y panel staff con step-up | Tarjetas/PayPal con MoR o Stripe; recurrencia gestionada | Stripe/recurrencia gestionada |
| CiszuBot Premium | **Beta Trial Dorado automático + checkout cripto activo** (Dorado/Diamante/Platino/De por vida); activación por cuenta/servidor y cancelación | Tarjetas/PayPal con MoR; renovaciones y facturación gestionadas | Suscripciones administradas con MoR/Stripe |
| Licencias de software | — | Keygen API (free tier) + MoR | Stripe Billing |
| Servicios, arte y música | NOWPayments; Payoneer/Zinli/Binance/Airtm para cobros B2B y retiros según acuerdo | Facturación digital formal + PayPal/Zinli | Facturación SAPI/LLC |
| Anuncios | AdSense/GA4/GTM y ads propios (`AD_SYSTEM.md`, `MONETIZATION_PROTOCOLS.md`) | Igual | Igual |

## 3. Rieles de pago por país (Venezuela)

| Riel | Sirve para | Estado (16 dic 2026) | Notas |
| --- | --- | --- | --- |
| **NOWPayments** | Pasarela cripto para invoices, tienda y donaciones | Activo en ciszunetworkpage y muzicmania | Fee oficial 1% misma moneda, 1,5% convertido/fixed-rate + red; KYC/KYB opcional con descuentos; payout a wallet propia; off-ramp fiat solo EUR/SEPA vía tercero con KYB (no bolívares) |
| **MetaMask / Ethereum** | Cobro directo y autocustodia | Cuenta creada; `DONATE_ETH`/`DONATE_USDT_ERC20` activos en ciszunetworkpage | Sin conciliación automática; comisión de red; confirmar red antes de enviar |
| **Binance** | Recibir USDT, P2P y conversión a VES/USD | Cuenta operativa del usuario; riel principal de conversión | P2P USDT/VES con Pago Móvil/transferencia a BDV, Banesco, Bancamiga y otros; retiro directo VES en despliegue gradual (verificar en la app) |
| **Payoneer** | Cobros B2B/freelance y retiro | Cuenta operativa; retiro directo a banco sujeto a disponibilidad | Alternativa oficial Payoneer→Airtm disponible en Venezuela para retirar por P2P; no es checkout para clientes finales |
| **Airtm** | Billetera USD/USDC y red P2P de retiro/ingreso | **Cuenta operativa del usuario (dic 2026)** | Puente de tesorería: Payoneer→Airtm o USDC→Airtm, luego retiro P2P a banco venezolano o a cripto; comisiones/tasa variables según cajero; no es checkout para clientes finales |
| **Zinli** | Billetera USD/tarjeta Visa prepagada | Cuenta operativa; no es checkout web ni salida bancaria general | Se gasta con tarjeta, se vende saldo por P2P o se envía a Mercantil por portal (reportado 4%, verificar); límites/KYC en la app |
| **Tarjetas / PayPal** | Checkout fiat global | Desactivado por flags; PayPal y Creditotal bloqueados temporalmente | Requiere MoR/adquirente aprobado, KYC, facturación y política de reembolsos |
| **Lemon Squeezy** | MoR tarjetas/PayPal | Stub en `@ciszunetwork/payments`; sin credenciales configuradas | Elegible por edad; verificación/activación pendiente; gestiona impuestos/facturas del MoR |
| **Stripe** | Procesador directo | No soportado para Venezuela; evaluar con LLC | Requiere entidad soportada, banco corporativo y KYC |
| **Cuentas bancarias VE** | Recibir bolívares del P2P; cuenta en divisas si el banco la ofrece | Operativas para liquidación local | Retiro de USD en efectivo por taquilla sujeto a disponibilidad y comisión máxima 3%–3,80% (BCV sep 2026) |
| **Patria / Cashea / Krece** | Billeteras gubernamentales / BNPL | No son rieles de cobro del ecosistema | No sustituyen una pasarela de pago para productos digitales |

> **Cuenta Stripe conectada (26 dic 2026):** `acct_1U3UIkLkcGt7polo` (modo live), nombre
> `Buymeacoffee`, titular individual Francisco Garcia (fplayersoffcial@gmail.com, país US),
> creada el 12 ago 2026 vía Buy Me a Coffee; URL `buymeacoffee.com/ciszukoantony` devuelve 404.
> `charges_enabled=false`, `payouts_enabled=false`, `details_submitted=false`; balance 0 sin
> productos, precios, payment links ni cargos. Faltan KYC (MCC, descripción de producto,
> teléfono de soporte, dirección/DOB/teléfono/SSN últimos 4, aceptación de ToS) y entidad/LLC
> con banca corporativa; no usar para cobros hasta completarlo. Diagnóstico completo en Notion
> → «Cuentas y servicios — Ciszu Network». **Decisión (26 dic 2026):** posponer Stripe hasta
> contar con LLC/entidad soportada; operar con NOWPayments y Buy Me a Coffee mientras tanto.

## 4. Fases (roadmap de activación)

- **Fase 0 (operativa)**: NOWPayments y wallets propias; MuzicMania tienda cripto (fases 1–3 de
  su economía implementadas); donaciones directas ETH/USDT-ERC20; registro contable manual en
  carpeta privada (`archives/legal` o vault, fuera del repo público).
- **Fase 1 (18 años cumplidos, 11 nov 2026)**: RIF persona natural obtenido; Payoneer, Zinli,
  Binance y Airtm operativos según el usuario; PayPal/Creditotal bloqueados temporalmente; Lemon
  Squeezy/Keygen pendientes de verificación; Stripe solo con LLC/entidad soportada.
- **Fase 2 (dominio propio / entregabilidad)**: Resend y correo transaccional; hoy existe
  fallback entrante Smailor y saliente desactivado hasta dominio propio.
- **Fase 3 (SAPI / empresa / LLC)**: marca SAPI, S.R.L./E.I.R.L. o LLC, cuenta bancaria
  corporativa, Stripe directo y distribuidores; ver `COMPANY_REGISTRATION_PLAN.md` e
  `INTERNATIONAL_LLC_PLAN.md`.

## 5. NOWPayments — integración técnica

**Paquete `@ciszunetwork/payments`**:

```
packages/payments/
  src/types.ts        PaymentProvider (createInvoice / verifyWebhook), PaymentOrder, PaymentResult, PaymentStatus
  src/nowpayments.ts  createNowPaymentsProvider() → POST /v1/invoice (x-api-key) + IPN HMAC-SHA512 (x-nowpayments-sig)
  src/lemonsqueezy.ts createLemonSqueezyProvider() → POST /v1/checkouts (Bearer) + webhook HMAC-SHA256 (X-Signature) — STUB
  src/donations.ts    getDonationMethods() → direcciones desde env (nunca hardcodeadas)
  src/index.ts        getPaymentProvider('nowpayments' | 'lemonsqueezy')
  tests/              invoice, HMAC válido/inválido, errores, donaciones por env
```

### 5.1 Variables de entorno (por nombre)

| Variable | Uso | Estado verificado 16 dic 2026 |
| --- | --- | --- |
| `NOWPAYMENTS_API_KEY` | API key de la cuenta | Presente en Vercel producción (`ciszunetworkpage`, `muzicmania`) |
| `NOWPAYMENTS_IPN_SECRET` | Firma/verificación IPN | Presente en Vercel producción (`ciszunetworkpage`, `muzicmania`) |
| `NOWPAYMENTS_PUBLIC_KEY` | Embeds/widget | Presente en Vercel producción (`ciszunetworkpage`) |
| `NOWPAYMENTS_DONATE_URL` / `NOWPAYMENTS_POS_URL` | Página de donación / POS | Presentes en Vercel producción (`ciszunetworkpage`) |
| `NOWPAYMENTS_API` | Override base URL (sandbox/pruebas) | Opcional |
| `PAYMENTS_CRYPTO_ENABLED` / `PAYMENTS_CARD_ENABLED` / `PAYMENTS_PAYPAL_ENABLED` | Flags de métodos en MuzicMania | Presentes en Vercel producción (`muzicmania`); cripto activo, tarjeta/PayPal desactivados |
| `MUZICMANIA_PUBLIC_URL` | URL pública para callbacks | Revisar en entorno de despliegue |
| `DONATE_USDT_TRC20`, `DONATE_BTC`, `DONATE_PAYPAL`, `DONATE_ZINLI`, `DONATE_PAYONEER` | Direcciones/medios opcionales de donación | Pendientes/opcionales; hoy activos `DONATE_ETH` y `DONATE_USDT_ERC20` en ciszunetworkpage |
| `LEMONSQUEEZY_API_KEY`, `_STORE_ID`, `_PRODUCT_ID`, `_WEBHOOK_SECRET` | MoR futuro | Sin configurar |
| Vault local `services/supabase/.env` | Respaldo local de credenciales | Al 16 dic no se detectaron claves `NOWPAYMENTS_*`; si se requiere operar localmente, cargarlas sin exponerlas ni commitearlas |

> **Comisiones oficiales NOWPayments (2026)**: 1% para pagos en la misma moneda y 1,5% para
> pagos multi-moneda, fixed-rate o “fee paid by user”, más comisiones de red. KYC/KYB opcional
> puede reducir el fee (mínimos desde ~0,6% individual / ~0,5% business según el proveedor).
> El off-ramp fiat de NOWPayments se gestiona con un tercero con KYB y liquida EUR/SEPA, **no
> bolívares**; para Venezuela la salida práctica es retirar cripto a wallet propia y convertir
> en Binance P2P u otro riel local.

### 5.2 Flujo de pago activo en ciszunetworkpage (donaciones)

1. Front pide `POST /api/payments/invoice` (rate limit 10/min por IP). Body: `{ amount, email? }`;
   valida USD 1–10.000. Rate limits extra por IP en webhook (30/min).
2. Server llama `createNowPaymentsProvider().createInvoice({...})` → `POST /v1/invoice` con
   `x-api-key`; incluye `ipn_callback_url` = `https://ciszunetwork.vercel.app/api/webhooks/nowpayments`.
3. Redirige al `checkoutUrl` (hosted invoice de NOWPayments).
4. NOWPayments llama a `POST /api/webhooks/nowpayments` con cuerpo crudo firmado; se valida
   HMAC-SHA512 en tiempo constante antes de parsear y se mapean estados.
5. Solo con estado confirmado se registra el pago; los emails de confirmación usan
   `@ciszunetwork/email` cuando el dominio/Resend están configurados.

### 5.3 Mapeo de estados IPN

| Estado IPN | Normalizado |
| --- | --- |
| `waiting`, `confirming` | `waiting` |
| `confirmed`, `sending`, `finished` | `confirmed` |
| `partially_paid` | `partially_paid` |
| `failed`, `refunded`, `expired` | mismo nombre |

### 5.4 Flujo de la tienda MuzicMania (Beatz)

1. Usuario 18+ elige paquete y código de creador opcional; se crea orden `pending` en
   `pagos.orders` y invoice en NOWPayments (`product_type: 'points_package'`).
2. El webhook firmado verifica estado, importe, moneda y orden; solo entonces ejecuta
   `muzicmania.fulfill_points_order(...)` de forma atómica e idempotente.
3. `pagos.webhook_events` guarda `(provider, event_id)` único con payload/resultado; repetir un
   webhook no duplica Beatz. Si el importe no coincide, la orden queda `failed`/`review` sin
   acreditar.
4. `GET /api/payments/order/[id]` y `/api/payments/orders` permiten consultar órdenes propias;
   existe además `/api/payments/refund` como base administrativa de reembolsos (definir política).
5. Tarjetas y PayPal permanecen desactivados hasta proveedor aprobado; la UI muestra
   “Próximamente”/checkout bloqueado en beta y nunca simula cobro.

### 5.5 Reglas de seguridad (obligatorias)

1. Todo endpoint que muta lleva rate limit (regla `SECURITY_PROTOCOLS.md`): invoice 10/min,
   webhook 30/min; compras/órdenes con `createRateLimiter`.
2. **NUNCA confiar en el estado del front**: el webhook firmado es la única fuente de verdad
   para marcar pagos; el cliente nunca escribe saldo.
3. Verificar la firma **antes** de parsear el cuerpo (HMAC sobre body crudo, timing-safe).
4. Idempotencia por `provider_order_id`/`idempotency_key`/`event_id`; entrega solo por
   `service_role` con funciones SQL atómicas e `SECURITY INVOKER`.
5. Las direcciones de donación y claves van en env/vault, nunca en código ni docs.
6. No almacenar datos de tarjeta; si se activa tarjeta/PayPal, usar hosted checkout/MoR.
7. Tablas de pagos/economía con RLS y lectura propia; revisar advisors de Supabase antes de
   campañas.

## 6. Retiros y conversión (flujo del dinero)

> Este apartado es un resumen operativo; el detalle de comisiones, rieles y riesgos está en
> `MONETIZATION_MODELS_SYSTEM.md` §7. Verificar límites y tasas en cada app antes de operar.

1. **Pago confirmado**: NOWPayments envía el neto a la payout wallet configurada (flujo
   non-custodial) o al balance Custody. Configurar/verificar la wallet de retiro en
   Dashboard → Settings → Payouts; sin ella los fondos quedan retenidos en la cuenta.
2. **Cripto a bolívares**: retirar USDT (preferiblemente TRC20 por comisión de red) a Binance o
   wallet propia; en Binance P2P vender USDT por VES con Pago Móvil o transferencia a banco
   venezolano (BDV, Banesco, Bancamiga u otros). Verificar en la app del banco monto exacto y
   titular antes de liberar el escrow; nunca confiar en capturas. Spreads P2P observados en
   2026: ~0,5%–2% según mercado/volumen.
3. **Alternativa Binance Fiat VE**: Binance habilitó de forma gradual retiros directos en
   bolívares vía Casa de Cambios Insular (comisión reportada 0,3%, tope temporal de 1.000.000
   Bs por retiro). Verificar disponibilidad en la cuenta; si no aparece, usar P2P.
4. **Efectivo en bolívares**: los Bs en banco se usan con Pago Móvil, tarjeta de débito,
   transferencia o retiro en taquilla/cajero según límites y disponibilidad del banco.
5. **Dólares en efectivo**: no salen directo de NOWPayments. Opciones: (a) cuenta en divisas de
   banco venezolano con retiro de USD en taquilla, sujeto a disponibilidad; el BCV fija
   comisión máxima de 3%–3,80% del monto (pagada en Bs); (b) vender USDT por USD efectivo a
   contraparte P2P/cambista verificada con precaución; (c) **Payoneer→Airtm** (integración
   oficial disponible en Venezuela; cuenta Airtm del usuario operativa) y desde Airtm retiro
   por red P2P a banco venezolano o a cripto; revisar comisión/tasa y confirmar recepción en la
   app del banco antes de liberar saldo. Airtm no es banco ni garantiza depósitos.
6. **Zinli**: billetera USD/tarjeta Visa útil para gastos digitales; no es retiro bancario
   directo general (se puede vender saldo por P2P o usar envío a Mercantil reportado 4%, con
   límites/KYC). **Payoneer**: retiro directo a banco sujeto a disponibilidad/aprobación; no
   hay términos públicos específicos de Venezuela, confirmar dentro de la cuenta.
7. **Contabilidad**: registrar cada venta, fee, tasa, retiro y conversión en carpeta privada
   (`archives/legal` o vault; nunca en el repo público). NOWPayments no gestiona impuestos
   locales; la factura fiscal venezolana y la declaración ISLR/IVA/IGTF son responsabilidad
   del titular.

## 7. Premium CiszuBot — planes, activación y facturación (estado 16 dic 2026)

- **Planes**: Free (0 servidores premium, gratis de por vida), Beta Trial (Dorado temporal, 3
  servidores, gratis durante la beta), Dorado (3, USD 2,99/mes), Diamante (8, USD 9,99/mes),
  Platino (20, USD 39,99/mes) y De por vida (20, USD 100 pago único). Anual = mensual ×12.
- **Rebajas**: Dorado 15%, Diamante 20%, Platino 30%, indefinidas; Free y Lifetime nunca tienen
  rebaja. El precio final se calcula al comprar y se muestra con el original tachado.
- **Activación**: el plan debe estar activo en la cuenta y habilitado desde preferencias del
  bot; luego se activa por servidor. Cada activación tiene UUID único ligado a usuario y
  servidor; límites 3/8/20 servidores según plan. Liberar un servidor inicia cooldown de 7 días;
  al caducar/cambiar el plan las activaciones se invalidan y se guarda snapshot para restaurar.
- **Beta**: `premium_beta` está activo; los botones de pago y la activación real de pago están
  bloqueados. `premiumLifecycle.ts` expira planes vencidos y limpia activaciones huérfanas al
  arrancar y cada hora; los comandos de bot redirigen al dashboard.
- **Implementación**: `premium_accounts`, `premium_guilds.activation_id`, API
  `/api/premium/account`, `/api/dashboard/[guildId]/premium`; el bot valida cuenta + activación
  + beta antes de habilitar funciones.
- **Facturación**: `BillingPanel` en configuración de cuenta de CiszuBot y MuzicMania muestra
  plan actual, cupos, divisa, métodos, conexiones, historial y datos fiscales; **aún no procesa
  pagos**. No existe endpoint de checkout/compra de plan; antes de cobrar hay que implementar
  orden, pago, activación, renovación, facturación y reembolsos.
- **Reembolsos**: no hay sistema automático; la página Premium/Términos indica que los pagos son
  definitivos. Revisar esta política antes de habilitar cobros reales y alinear con el proveedor
  y la normativa aplicable.

## 8. Verificación y tareas operativas

### 8.1 Verificado el 16 dic 2026

- Vercel producción: claves `NOWPAYMENTS_*` y flags de pago presentes en `ciszunetworkpage` y
  `muzicmania`; GA4/PostHog presentes en las 4 webs; `ciszubot`/`ciszukoantony` sin checkout
  integrado.
- Supabase: 6 paquetes activos en `muzicmania.point_packages`; `pagos.orders = 0`;
  `pagos.webhook_events = 0`; 1 wallet de prueba; `ciszubot.feature_flags.premium_beta = true`.
- Prueba pública: `GET https://muzicmania.vercel.app/api/shop/packages` → HTTP 200.
- Documentos de API/pago y tests del paquete `@ciszunetwork/payments` existentes; CI/Repo Guard
  sin alertas abiertas al cierre de la rutina del 15 dic.

### 8.2 Pendientes de activación / operación

- [ ] Confirmar y configurar wallet de retiro en NOWPayments (Settings → Payouts); activar 2FA
      y whitelist de direcciones/IP.
- [ ] Guardar copia de credenciales NOWPayments en el vault local si se va a operar desde
      fuera de Vercel; nunca imprimir valores.
- [ ] Completar/actualizar cobertura legal de las 4 webs (privacidad, cookies, términos,
      reembolsos, datos del RIF) antes de promocionar cobros.
- [ ] Definir facturación digital SENIAT y registro contable de ingresos/fees/retiros; reservar
      ISLR/IVA/IGTF.
- [ ] Implementar checkout de CiszuBot Premium para salir de beta (cripto y/o MoR aprobado);
      definir renovaciones, vencimientos, cancelación y reembolsos.
- [ ] Evaluar Lemon Squeezy/equivalente para tarjetas/PayPal globales; Stripe solo con LLC o
      entidad soportada y banco corporativo.
- [ ] Añadir analítica de embudo de compra y dashboard/export de ingresos; conciliación mensual
      de `pagos.orders` vs NOWPayments/banco/wallet.
- [ ] Verificar Security/Performance Advisors de Supabase y revisar RLS de tablas de economía.

## 9. Riesgos y mitigaciones

| Riesgo | Mitigación |
| --- | --- |
| Pagos retenidos sin wallet de retiro | Configurar/verificar Payouts en NOWPayments y probar con monto pequeño |
| Replay de webhook o doble acreditación | Idempotencia por `provider_order_id`, `idempotency_key` y `event_id`; RPC atómica |
| Claves filtradas | Vault cifrado + rotación + 2FA; nunca en repo; secret scanning/gitleaks |
| Riel bloqueado (PayPal/Creditotal/tarjetas) | Roadmap por fases; cripto operativo; MoR cuando esté aprobado; no depender de un solo riel |
| Estafa en P2P/retiro | Verificar banco/app, no aceptar pagos de terceros, no liberar por capturas; contrapartes con reputación |
| Incumplimiento fiscal | RIF, facturación digital, registros y reserva; asesoría contable antes de escalar |
| Restricciones de proveedor | Revisar términos NOWPayments/MoR (jurisdicciones excluidas) antes de cambiar de entidad o residentes |

## 10. FAQ de pagos

| Pregunta | Respuesta |
| --- | --- |
| ¿Puedo cobrar hoy? | Sí, en cripto: NOWPayments está activo para donaciones/invoices y la tienda de Beatz de MuzicMania; CiszuBot Premium aún está en beta gratis sin checkout |
| ¿Por qué no cobro con tarjeta o PayPal? | Los flags de tarjeta/PayPal están desactivados y PayPal/Creditotal están bloqueados temporalmente; se necesita proveedor MoR/adquirente aprobado y política de reembolsos/facturación |
| ¿Cómo llega el dinero? | NOWPayments envía a tu payout wallet en cripto; luego se convierte a bolívares vía Binance P2P (o retiro directo VES si está disponible) o se obtiene USD efectivo por cuenta en divisas/cambios verificados |
| ¿Beatz se puede cambiar por bolívares? | No. Beatz es moneda virtual cerrada sin retiro ni conversión a dinero real |
| ¿Los webhooks son fiables? | Sí, con HMAC-SHA512 verificada antes de parsear, idempotencia y entrega solo vía `service_role`; el front nunca marca pagos |
| ¿Dónde viven las keys? | En Vercel producción y, cuando se requiera operación local, en el vault cifrado; nunca en el repo público |
| ¿Qué falta para suscripciones? | Definir plan/precio/recurrencia, implementar checkout y ciclo de vida, facturación/reembolsos y proveedor fiat o recurrencia cripto; hoy solo hay UI informativa y beta gratis |

## 11. Reglas fiscales y de registro (resumen)

- A partir del primer ingreso real se aplica el criterio de `TAX_PLAN.md` y
  `COMPANY_REGISTRATION_PLAN.md`: registrar cada operación, emitir factura digital cuando
  corresponda y declarar ISLR/IVA/IGTF según el régimen aplicable.
- El RIF de persona natural está obtenido (nov 2026); marca SAPI, empresa local y LLC siguen
  pendientes según presupuesto/crecimiento.
- Los pagos cripto no traen factura fiscal venezolana; conservar comprobantes de la pasarela,
  movimientos on-chain, tasas P2P, extractos bancarios y recibos emitidos al comprador.
- La exportación de servicios digitales puede tener tratamiento de IVA 0% con soporte de
  exportación; confirmar con contador venezolano antes de facturar.

## 12. Relación con otros sistemas

- `MONETIZATION_MODELS_SYSTEM.md` — estado ejecutivo, modelos freemium, planes/precios, matriz
  de métodos, cobro/retiro en Venezuela, analíticas, seguridad y hoja de ruta 2027.
- `MONETIZATION_PROTOCOLS.md` — protocolos de donaciones, anuncios, compras y suscripciones.
- `STORE_ECONOMY_PLAN.md` / `STORE_ECONOMY_PHASE1_IMPLEMENTATION_PLAN.md` — economía de
  MuzicMania (Beatz, tienda, creadores, fase 4 pendiente).
- `ANALYTICS_SYSTEM.md` — PostHog, GA4/GTM/AdSense y KPIs.
- `COMPANY_REGISTRATION_PLAN.md`, `RIF_PERSON_PLAN.md`, `TAX_PLAN.md`,
  `INTERNATIONAL_LLC_PLAN.md` — ruta legal, fiscal y societaria.
- `SECURITY_PROTOCOLS.md`, `VAULT_SYSTEM.md`, `REVIEWS_SYSTEM.md`, `EMAILS_SYSTEM.md` —
  seguridad, credenciales, reseñas y correo transaccional.

_Última revisión: 26 dic 2026 (v2.3.0)._ Relacionado: `MONETIZATION_MODELS_SYSTEM.md`,
`MONETIZATION_PROTOCOLS.md`, `STORE_ECONOMY_PLAN.md`, `ANALYTICS_SYSTEM.md`,
`COMPANY_REGISTRATION_PLAN.md`, `TAX_PLAN.md`.
