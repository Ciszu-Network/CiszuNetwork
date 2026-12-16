# MONETIZATION_MODELS_SYSTEM — Modelos freemium, pagos y cobro en Venezuela

Versión: 1.0.0
Actualización: 2026-12-16
Identificador: MONETIZATION_MODELS_SYSTEM_V1.0.0_2026_12_16_ciszunetwork

> **Definición**: radiografía operativa de la monetización del ecosistema Ciszu Network al
> 16 de diciembre de 2026: qué productos ya pueden cobrar, modelos freemium vigentes, planes y
> precios, métodos de pago por producto, ruta de cobro y conversión a bolívares o dólares en
> Venezuela, analíticas, seguridad y estado legal/fiscal. Complementa `PAYMENTS_SYSTEM.md`,
> `MONETIZATION_PROTOCOLS.md`, `STORE_ECONOMY_PLAN.md` y `ANALYTICS_SYSTEM.md`.
>
> **Actualización 16 dic 2026:** se implementó el sistema de suscripciones Premium en
> MuzicMania y CiszuBot (Beta Trial automático, checkout cripto, cancelación y panel staff
> con step-up). La implementación vigente y los detalles técnicos están en
> `PREMIUM_SUBSCRIPTION_SYSTEM.md`; las secciones de este documento que describían el
> checkout de suscripciones como no implementado quedan superadas por esa actualización.

---

## 1. Resumen ejecutivo

- **MuzicMania ya puede cobrar en cripto**: la tienda de Beatz tiene 6 paquetes activos en
  `muzicmania.point_packages` y el cobro con NOWPayments está habilitado en producción
  (`PAYMENTS_CRYPTO_ENABLED` activo; endpoints `/api/payments/invoice`, `/api/payments/orders`,
  `/api/payments/order/[id]`, `/api/payments/refund` y `/api/webhooks/nowpayments`).
- **CiszuBot todavía no cobra Premium**: los planes Dorado, Diamante, Platino y de por vida
  están definidos en producto/UI, pero la beta mantiene todas las funciones premium gratis
  (`premium_beta` activo). El checkout está bloqueado y no existe endpoint de compra de plan;
  solo hay donaciones/enlaces externos y anuncios.
- **CiszuNetwork** tiene rutas de donación con NOWPayments y direcciones directas configuradas
  (`DONATE_ETH`, `DONATE_USDT_ERC20`). **CiszukoAntony** funciona como portfolio y funnel de
  servicios; no tiene checkout propio.
- **Ventas reales registradas al 16 dic 2026**: 0 órdenes en `pagos.orders` y 0 eventos en
  `pagos.webhook_events`. Hay 1 wallet de prueba en `muzicmania.wallets`. El negocio aún no ha
  facturado ingresos reales.
- **Lo que falta para cobrar ingresos serios**: activar checkout de CiszuBot Premium al salir
  de beta, confirmar wallet de retiro en NOWPayments, definir facturación/reembolsos y
  contabilidad, añadir métricas de ingresos y decidir el riel de cobro no-cripto (tarjetas /
  PayPal / MoR) cuando exista proveedor aprobado.
- **Cobro en Venezuela**: la ruta principal hoy es cripto (NOWPayments) → wallet propia →
  Binance P2P USDT/VES → bolívares en banco venezolano (Pago Móvil/transferencia) → gasto con
  tarjeta de débito, Pago Móvil o retiro en efectivo. Los dólares físicos se consiguen por
  cuentas en divisas con retiro en taquilla (según disponibilidad y comisión) o por
  intercambio/P2P, no como salida directa de NOWPayments.
- **Legal/fiscal**: el RIF de persona natural ya está obtenido (nov 2026) y la mayoría de edad
  se cumplió el 11 nov 2026. Faltan marca (SAPI), empresa/LLC y operar facturación digital y
  contabilidad desde el primer ingreso. Este documento es informativo y no sustituye asesoría
  legal, fiscal ni financiera profesional.

---

## 2. Principios del modelo de negocio

1. **Freemium real, no pay-to-win**: las funciones base de webs, bot y juego siguen gratis. El
   pago acelera cosméticos, capacidad o apoyo, nunca bloquea el núcleo ni da ventaja
   competitiva directa.
2. **Beatz es moneda cerrada**: se compra, gana, gasta, regala y dona dentro de MuzicMania.
   No se convierte en dinero real, no se retira y no es canjeable por bolívares/dólares.
3. **Compras con dinero real solo 18+**: Beatz, cosméticos con pago, regalos, códigos de
   creador y funciones sujetas a verificación requieren edad autodeclarada y bloqueo de
   servidor (`purchase_credentials`).
4. **Transparencia de precio**: se muestra el precio en USD y, cuando aplique, la conversión a
   la moneda/cripto del proveedor. El cobro solo se considera confirmado por webhook firmado,
   nunca por el estado del navegador.
5. **Seguridad y privacidad**: sin datos de tarjeta en servidores propios; claves solo en vault
   y variables de entorno; webhooks firmados, idempotencia, RLS y rate limits.
6. **Repo público**: la documentación puede nombrar variables y proveedores, pero nunca
   valores de claves, tokens, credenciales ni datos personales.
7. **Separación de rieles**: una cosa es cómo paga el cliente final (cripto, tarjeta, wallet) y
   otra cómo cobra el negocio y cómo lo convierte a bolívares o efectivo en Venezuela.

---

## 3. Estado por producto (16 dic 2026)

| Producto | Modelo | Cobro activo | Estado verificable | Pendiente principal |
|---|---|---|---|---|
| **MuzicMania** | Free-to-play + cosméticos + paquetes de Beatz + creadores | Cripto con NOWPayments | 6 paquetes activos; endpoints de invoice/orders/webhook/refund; fase 3 (login diario, tareas, XP, regalos, donaciones, códigos de creador) implementada; `pagos.orders = 0` | Confirmar wallet de retiro; activar tarjetas/PayPal solo con proveedor aprobado; revisar checkout de suscripciones (hoy informativo) |
| **CiszuBot** | Freemium + planes Premium definidos | No Premium; solo donaciones/enlaces y AdSense | `premium_beta = true`; API de cuenta/servidor gestiona plan beta y activaciones; checkout bloqueado; sin endpoint de pago de plan | Salir de beta con checkout real, facturación de suscripciones, vencimientos y reembolsos |
| **CiszuNetwork** | Hub de marca + donaciones + anuncios | NOWPayments invoice + donaciones directas ETH/USDT-ERC20 | Rutas de invoice/webhook NOWPayments desplegadas; `DONATE_ETH` y `DONATE_USDT_ERC20` en producción | Completar donaciones pendientes (USDT-TRC20/BTC si se desea); ampliar/privacidad legal |
| **CiszukoAntony** | Portfolio + servicios + apoyo | Enlaces de donación/apoyo; sin checkout | Páginas de support/donate; funnel de servicios | Emitir facturación formal de servicios y acordar alcance por contrato |
| **Launcher MuzicMania** | Cliente gratuito del juego | No | Distribución/servicio del juego, sin cobro propio | Ninguno de monetización directa; consume la tienda web |

### 3.1 Verificación técnica de producción (16 dic 2026)

- **Vercel — ciszunetworkpage**: presentes `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET`,
  `NOWPAYMENTS_PUBLIC_KEY`, `NOWPAYMENTS_DONATE_URL`, `NOWPAYMENTS_POS_URL`, `DONATE_ETH`,
  `DONATE_USDT_ERC20`, `NEXT_PUBLIC_GA4_MEASUREMENT_ID`, `NEXT_PUBLIC_POSTHOG_KEY`,
  `NEXT_PUBLIC_POSTHOG_HOST`.
- **Vercel — muzicmania**: presentes `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET`,
  `PAYMENTS_CRYPTO_ENABLED`, `PAYMENTS_CARD_ENABLED`, `PAYMENTS_PAYPAL_ENABLED`,
  `NEXT_PUBLIC_GA4_MEASUREMENT_ID`, `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`.
  Los flags de tarjeta y PayPal permanecen desactivados hasta proveedor aprobado; cripto es el
  único método activo.
- **Vercel — ciszubot y ciszukoantony**: presentes variables de GA4 y PostHog; sin variables
  de PAYMENTS/NOWPAYMENTS donde el cobro no está integrado.
- **Supabase**: `muzicmania.point_packages` contiene 6 paquetes habilitados;
  `pagos.orders = 0`, `pagos.webhook_events = 0`; `muzicmania.wallets = 1` (fila de prueba).
- **Vault local**: el `.env` local no muestra claves `NOWPAYMENTS_*` al 16 dic 2026; las
  credenciales de producción viven en Vercel. Si se va a administrar pagos localmente, hay que
  cargarlas en el vault/entorno local sin imprimirlas ni commitearlas.
- **Prueba pública**: `GET https://muzicmania.vercel.app/api/shop/packages` respondió HTTP 200.

---

## 4. Modelo freemium de CiszuBot

### 4.1 Planes definidos

| Plan | Precio | Cupos de servidor | Rebaja | Notas |
|---|---:|---:|---:|---|
| Free | USD 0 | 0 premium | No aplica | Comandos base, moderación esencial, economía y niveles; de por vida |
| Beta Trial | USD 0 | 3 | No aplica | Dorado temporal mientras dure la beta; no se cobra; al terminar vuelve a Free |
| Dorado (Gold) | USD 2,99/mes | 3 | 15% | Música/búsqueda, embeds personalizados, drops y comandos; anual = mensual ×12 |
| Diamante (Diamond) | USD 9,99/mes | 8 | 20% | Todo Dorado + analíticas avanzadas y soporte prioritario; plan más popular |
| Platino (Platinum) | USD 39,99/mes | 20 | 30% | Todo Diamante + soporte prioritario/enterprise |
| De por vida (Lifetime) | USD 100 único | 20 | Nunca | Funciones Platino sin renovaciones |

### 4.2 Reglas de activación

1. El plan debe estar activo en la cuenta y habilitado desde las preferencias del bot.
2. Después se aplica por servidor; cada activación tiene UUID único ligado a usuario y servidor.
3. Liberar un servidor inicia cooldown de 7 días para reasignar ese cupo.
4. Al caducar/cambiar el plan, las activaciones se invalidan y las opciones premium se
   desactivan; al reactivar se restaura el snapshot guardado cuando corresponda.
5. `premiumLifecycle.ts` expira planes vencidos y limpia activaciones huérfanas al arrancar y
   cada hora; `cz!premium activate/deactivate` redirige al dashboard.
6. **Beta**: `premium_beta` está activo; los botones de pago y la activación real de un plan de
   pago están bloqueados. La API existente (`/api/premium/account`) crea/actualiza el plan
   `beta` y el flag `premium_enabled`, pero no procesa cobros.
7. **Pendiente antes de cobrar**: definir checkout, activación tras pago confirmado, renovación,
   gracia/vencimiento, cancelación, reembolsos, facturación y términos definitivos. El texto
   actual de la página Premium/Términos menciona “No hay reembolsos”; debe revisarse antes de
   procesar pagos reales.

### 4.3 Qué ya está implementado

- Página `/premium` con comparativa, precios, ciclo mensual/anual, rebajas, testimonios de
  confianza, términos y política de reembolsos (texto informativo).
- `BillingPanel` en configuración de cuenta (CiszuBot y MuzicMania) con plan actual, cupos,
  divisa, métodos, historial y datos fiscales como pantalla aún no transaccional.
- Tablas `ciszubot.premium_accounts` y `ciszubot.premium_guilds` y lógica de cuotas/activación.
- Feature flag `premium_beta` en `ciszubot.feature_flags` activo.

---

## 5. Modelo de MuzicMania: tienda, Beatz y creadores

### 5.1 Paquetes de Beatz activos

| Slug | Nombre | Beatz base | Bonus | Precio USD | Etiqueta |
|---|---:|---:|---:|---:|---|
| `starter` | Inicio | 200 | 0 | 1,99 | — |
| `popular` | Popular | 600 | 30 | 4,99 | POPULAR |
| `pro` | Mejor valor | 1.300 | 100 | 9,99 | MEJOR VALOR |
| `elite` | Élite | 2.800 | 300 | 19,99 | — |
| `legend` | Leyenda | 7.500 | 1.000 | 49,99 | — |
| `mythic` | Mítico | 16.000 | 2.500 | 99,99 | — |

Los precios, bonus, etiquetas y estado `enabled` viven en `muzicmania.point_packages`. Los
cosméticos se compran con Beatz (no con dinero directo) y no otorgan ventaja competitiva.

### 5.2 Flujo de compra cripto vigente

1. Usuario 18+ con credenciales de compra aceptadas elige paquete y código de creador opcional.
2. `POST /api/payments/invoice` crea una orden `pending` en `pagos.orders` y una invoice en
   NOWPayments.
3. La orden guarda `provider_order_id`, importe, moneda, Beatz base/bonus, clave de idempotencia
   y URL de checkout.
4. El usuario es redirigido al hosted checkout de NOWPayments y puede elegir cripto/red.
5. NOWPayments llama a `POST /api/webhooks/nowpayments` con cuerpo crudo y firma HMAC-SHA512.
6. El servidor verifica firma, estado, importe, moneda y orden antes de acreditar. Solo con
   confirmación válida ejecuta `fulfill_points_order` de forma atómica e idempotente.
7. Si el importe no coincide, la orden queda en `review` o `failed`; no se acredita nada.
8. `GET /api/payments/order/[id]` consulta el estado propio; el cliente nunca escribe saldo.

### 5.3 Recompensas, regalos y creadores (fase 3)

- Login diario con rachas y recompensa en Beatz; tareas diarias/semanales; XP/levels.
- Regalos de Beatz/ítems entre cuentas con límites antifraude; no se permite regalar a uno
  mismo; cuentas nuevas o sin email verificado tienen restricciones.
- Donaciones internas a creadores mediante Beatz (no retiro a dinero real); código de creador
  calcula 5% sobre Beatz base de la compra; niveles personalizados reciben likes únicos con
  recompensa interna.
- Inventario y equipamiento por slots (`user_inventory`, `equipped_slot`), skins premium
  iniciales `prism`, `ember`, `void` (600/900/1.800 Beatz).

### 5.4 Suscripciones / planes Premium en MuzicMania

- Existe página `/premium` y pantalla de facturación (`/profile/billing`, `BillingPanel`) con
  planes, comparativa, cupos, divisa y estado de suscripción; el botón de compra indica
  “Checkout al salir de beta” e “Ya tienes suscripción” cuando aplica.
- **No existe aún un motor de facturación recurrente ni checkout de suscripción activo** para
  MuzicMania. El pago cripto actual cubre paquetes de Beatz; una suscripción real requiere
  definir plan, precio, duración, renovación, cancelación, facturación y lógica de activación
  (o integrar renovaciones del proveedor/MoR).
- Los promocodes de planes (`premium_promos` / `/api/premium/promo`) existen como soporte de
  UI/descuentos, no habilitan cobro por sí solos.

### 5.5 Qué falta para cerrar la fase de pagos

- Tarjetas y PayPal: flags `PAYMENTS_CARD_ENABLED` y `PAYMENTS_PAYPAL_ENABLED` apagados; fase 4
  bloqueada hasta tener proveedor MoR/adquirente aprobado (Lemon Squeezy, Stripe u otro) y
  cumplimiento fiscal/reembolsos.
- Reembolsos: endpoint administrativo `/api/payments/refund` existe como base; falta definir
  política, plazos, estado contable y flujo con proveedor.
- Facturación automática: pendiente; los pagos cripto no gestionan IVA/IGTF/facturación local.

---

## 6. Matriz de métodos de pago (cliente → negocio)

| Método | Tipo | Estado actual | Productos | Notas operativas |
|---|---|---|---|---|
| **NOWPayments** | Pasarela cripto | Activo en ciszunetworkpage y muzicmania | Donaciones e invoices; paquetes Beatz | Fee oficial 1% misma moneda, 1,5% convertido/fixed-rate + red; KYC opcional con descuentos; off-ramp fiat solo EUR/SEPA vía tercero con KYB, no bolívares; payout a wallet propia; términos excluyen residentes de EE. UU./UE/Reino Unido/UAE/Rusia |
| **Wallets directas** | Autocustodia | Activo ETH/USDT-ERC20 en ciszunetworkpage | Donaciones | Sin interfaz de conciliación automática; confirmar red correcta; comisión de red; no usar para cobros automáticos de producto |
| **Tarjetas / PayPal** | Fiat global | Desactivado por flags; PayPal/Creditotal bloqueados temporalmente | Futuro MuzicMania/CiszuBot | Requiere MoR/adquirente; no almacenar datos de tarjeta; revisar reembolsos, impuestos y KYC del proveedor |
| **Lemon Squeezy** | MoR (tarjetas/PayPal) | Stub/no configurado | Futuro | Elegible por edad; verificación/activación pendiente; puede gestionar impuestos/facturas del MoR |
| **Stripe** | Procesador directo | No disponible para Venezuela; se evalúa con LLC | Futuro | Solo tiene sentido con entidad soportada/LLC y banco corporativo |
| **Payoneer** | Cobro B2B/freelance | Cuenta operativa del usuario | Servicios, arte, música, colaboraciones | No es checkout para clientes finales; retiro a banco sujeto a disponibilidad; integración oficial Payoneer → Airtm disponible en Venezuela para retiro P2P |
| **Airtm** | Billetera USD/USDC + red P2P | **Cuenta operativa del usuario (dic 2026)** | Tesorería y retiro; no checkout web | Recibe desde Payoneer (integración oficial) o vía USDC/cripto según métodos disponibles; retiro P2P a banco venezolano o a cripto; tasa/comisión variable según cajero/método; confirmar recepción antes de liberar; no es banco ni garantiza depósitos |
| **Zinli** | Billetera USD/tarjeta Visa prepagada | Operativa en el entorno del usuario | Gasto operativo, pagos digitales; no checkout web | Saldo en USD; se gasta con tarjeta o se cambia por P2P; enviar a bolívares vía Mercantil (4%) o vender saldo, verificar límites/KYC; cajero con tarjeta física 1,50 USD (<30) o 5% (>30) |
| **Binance / USDT** | Exchange + P2P | Cuenta operativa; P2P es el riel principal VE | Conversión de ingresos cripto a VES/USD | Vender USDT por VES con Pago Móvil/transferencia a BDV/Banesco/Bancamiga; retiro directo de Binance Fiat VE en gradual, verificar en la cuenta |
| **Patria / Cashea / Krece** | Billeteras/consumo/BNPL | No son rieles de cobro del ecosistema | — | Patria es plataforma gubernamental; Cashea/Krece son crédito de consumo/BNPL; no sustituyen pasarela de pago de ingresos digitales |
| **Cuenta en divisas VE** | Banco local | Evaluar según banco (BDV/Banesco/Bancamiga) | Retiro en efectivo USD | Retiro de dólares por taquilla sujeto a disponibilidad; comisión máxima BCV 3%–3,80% (Gaceta 7.073 del 11 sep 2026); guardar soportes de origen de fondos |

### 6.1 Variables de entorno relevantes (por nombre)

- `PAYMENTS_CRYPTO_ENABLED`, `PAYMENTS_CARD_ENABLED`, `PAYMENTS_PAYPAL_ENABLED`
  (MuzicMania; cripto activo, tarjeta/PayPal desactivados).
- `NOWPAYMENTS_API_KEY`, `NOWPAYMENTS_IPN_SECRET`, `NOWPAYMENTS_PUBLIC_KEY`,
  `NOWPAYMENTS_DONATE_URL`, `NOWPAYMENTS_POS_URL` (producción Vercel; no imprimir valores).
- `DONATE_ETH`, `DONATE_USDT_ERC20` (ciszunetworkpage); opcionales futuras:
  `DONATE_USDT_TRC20`, `DONATE_BTC`, `DONATE_PAYPAL`, `DONATE_ZINLI`, `DONATE_PAYONEER`.
- `LEMONSQUEEZY_API_KEY`, `LEMONSQUEEZY_STORE_ID`, `LEMONSQUEEZY_PRODUCT_ID`,
  `LEMONSQUEEZY_WEBHOOK_SECRET` (pendientes de activar si se aprueba el MoR).
- `MUZICMANIA_PUBLIC_URL` para construir URLs de retorno/webhook.

### 6.2 Matriz rápida producto × método

| Producto | Cripto NOWPayments | Donación directa | Tarjeta/PayPal | Suscripción recurrente |
|---|---|---|---|---|
| MuzicMania Beatz | Activo | No aplica | Desactivado (fase 4) | No aplica |
| MuzicMania cosméticos | Vía Beatz | No aplica | No aplica | No aplica |
| MuzicMania Premium (VIP/Empresarial) | **Activo** (checkout cripto) | No aplica | Desactivado por flags | Periodos prepagos mensual/anual; sin auto-renovación; Beta Trial VIP automático |
| CiszuBot Premium (Dorado/Diamante/Platino/De por vida) | **Activo** (checkout cripto) | Donación aparte | Bloqueado | Periodos prepagos; Lifetime único; sin auto-renovación; Beta Trial Dorado automático |
| CiszuNetwork | Invoice/donaciones | ETH/USDT-ERC20 activas | Bloqueado | No aplica |
| CiszukoAntony | Enlaces de apoyo | Enlaces | Bloqueado | No aplica |

---

## 7. Cobro, retiro y conversión en Venezuela

> Regla: los clientes pagan al negocio; el retiro es un paso posterior y separado. Antes de
> mover dinero real, verificar comisiones, límites, KYC y disponibilidad directamente en cada
> app, porque cambian con frecuencia. No es asesoría financiera ni legal.

### 7.1 Ruta principal actual: NOWPayments → USDT → Binance P2P → bolívares

1. **Configurar payout wallet** en NOWPayments (Dashboard → Settings → Payouts) con una wallet
   propia (idealmente USDT-TRC20 para menores comisiones de red, o la red que se valide). Sin
   esto los fondos quedan retenidos en la cuenta de la pasarela.
2. **Pago confirmado**: el cliente paga la invoice; NOWPayments acredita/netea según fee y red y
   envía a la wallet configurada (flujo non-custodial) o al balance Custody si se usa.
3. **Mover a Binance**: depositar USDT en la billetera Spot/Funding de Binance usando la misma
   red; nunca compartir claves ni firmar transacciones fuera de la app oficial.
4. **Vender USDT por VES en Binance P2P**: elegir Vender, USDT, moneda VES, filtrar Pago Móvil o
   transferencia bancaria (BDV, Banesco, Bancamiga u otro banco activo). Verificar comprador por
   reputación, monto y método; abrir orden y esperar pago.
5. **Confirmar en el banco**: entrar a la app del banco y verificar monto exacto y titular antes
   de liberar USDT. No liberar por captura, SMS ni comprobante del chat; no aceptar pagos de
   terceros.
6. **Bolívares disponibles**: se pueden usar con Pago Móvil, tarjeta de débito, transferencias o
   retirar efectivo en taquilla/cajero según límites y disponibilidad del banco.
7. **Ruta directa Binance Fiat VE**: Binance habilitó de forma gradual depósitos/retiros en
   bolívares con procesamiento de Casa de Cambios Insular; se reporta comisión de 0,3% y tope
   temporal de 1.000.000 Bs por retiro (verificar en la propia cuenta si ya está habilitado).
   No asumir que está activo para todos los perfiles.

### 7.2 Costos y spreads aproximados (ilustrativo, dic 2026)

| Tramo | Costo típico | Comentario |
|---|---:|---|
| NOWPayments | 1% misma moneda; 1,5% convertido/fixed-rate | Más comisión de red; descuentos por KYC/KYB pueden bajar el fee |
| Red blockchain | Variable (USDT-TRC20 suele ser bajo) | Depende de congestión y red elegida |
| Binance P2P USDT/VES | Spread aproximado 0,5%–2% | Sin comisión fija para quien toma anuncio; comparar tasa y reputación |
| Retiro directo Binance Fiat VE | Reportado 0,3% | Despliegue gradual; confirmar límites en la app |
| Retiro efectivo USD en banco VE | 3%–3,80% del monto (máximo BCV) | Pagado en bolívares; sujeto a disponibilidad de la agencia |
| Payoneer → banco | Fee fijo/porcentaje según país/moneda | Retiro a banco sujeto a disponibilidad; ruta Payoneer→Airtm disponible en VE |
| Airtm P2P → banco VE/cripto | Comisión/tasa variable según cajero y método | Cuenta Airtm del usuario operativa; revisar tasa/comisión en la app y confirmar abono en el banco antes de confirmar |

### 7.3 Opciones para obtener dólares en efectivo

- **Cuenta en divisas en banco venezolano**: bancos que ofrecen cuenta en moneda extranjera
  permiten retiro de dólares en efectivo por taquilla según disponibilidad de la agencia.
  El BCV fija comisiones máximas de 3% a 3,80% del monto (pagadas en bolívares), con posible
  límite por operación/día según banco. Guardar soportes del origen del dinero.
- **Vender USDT por dólares físicos**: algunos anuncios P2P aceptan efectivo USD/Zelle o
  coordinación presencial; hay menor liquidez y mayor riesgo de contraparte. Hacer solo con
  contrapartes verificadas, en lugar seguro y con conteo/verificación; no liberar cripto antes
  de recibir el efectivo.
- **Casas de cambio/cambistas**: pueden entregar USD o VES; comparar tasa, legalidad, KYC,
  comprobantes y riesgo; no usar intermediarios que exijan salir de la plataforma.
- **Payoneer/Airtm**: Payoneer puede mover saldo a Airtm (integración oficial disponible en
  Venezuela) y desde Airtm retirar por P2P a banco venezolano o a otras billeteras/cripto. El
  usuario ya cuenta con **cuenta Airtm operativa (dic 2026)**, por lo que esta es una ruta de
  tesorería disponible sin depender solo del retiro directo Payoneer→banco (sujeto a
  elegibilidad/aprobación). Revisar comisiones y tasa antes de confirmar; confirmar el abono en
  la app del banco antes de liberar el saldo en Airtm.
- **Zinli**: sirve sobre todo para gastar en dólares digitales con tarjeta Visa; no es una
  salida directa a bolívares en banco general. Se puede vender saldo por P2P o usar el envío a
  Mercantil (reportado 4%) si la cuenta lo permite; verificar límites mensuales y comisiones.
- **Airtm (cuenta del usuario operativa, dic 2026)**: billetera de dólares digitales/USDC con
  red P2P; puede recibir desde Payoneer y entregar bolívares en banco venezolano o retirar a
  cripto/billeteras. No es un banco ni garantiza depósitos; la disponibilidad de métodos y las
  comisiones varían por perfil/país y deben revisarse en la app antes de cada operación. No es
  una pasarela de checkout para clientes finales.

### 7.4 Seguridad operativa y fiscal del retiro

1. Activar **2FA** en NOWPayments, Binance, Payoneer, Zinli, Airtm, correo y GitHub; usar
   contraseñas únicas y whitelist de direcciones/IP en NOWPayments.
2. Probar primero montos pequeños (por ejemplo, un retiro equivalente a USD 10–20) de extremo a
   extremo y registrar cada fee, tasa y tiempo.
3. No mezclar cuentas personales y del proyecto sin registro; guardar facturas, recibos,
   comprobantes P2P, capturas de tasas y movimientos on-chain para contabilidad.
4. Mantener un **fondo de reserva fiscal** antes de gastar (ISLR/IVA/IGTF y comisiones).
5. Nunca compartir capturas con claves QR, códigos 2FA, tokens de API ni correos de acceso.
6. Verificar el cumplimiento del banco y del proveedor ante montos crecientes (KYC, AML,
   origen de fondos); las operaciones con cripto pueden requerir soporte documental.

---

## 8. Analíticas, conciliación y reportes

### 8.1 Herramientas activas

- **PostHog** y **GA4/GTM** presentes en las 4 webs (variables públicas en Vercel y
  `.env.local` de cada app): producto, tráfico, anuncios y embudos.
- **Cloudflare Web Analytics**, **Sentry** y **UptimeRobot/ntfy**: tráfico, errores,
  disponibilidad y alertas.
- **Telemetría de launcher/webs/bot**: eventos por dispositivo/sesión y heartbeat del bot.
- **Base de datos de pagos**: `pagos.orders`, `pagos.webhook_events`, `pagos.premium_orders`,
  `pagos.premium_subscriptions`, `pagos.premium_staff_controls/audit`,
  `muzicmania.point_packages`, `muzicmania.wallets`, `muzicmania.point_ledger`,
  `muzicmania.user_inventory`, `muzicmania.creator_*`, `ciszubot.premium_accounts/guilds`.
- **Suscripciones Premium**: checkout cripto y Beta Trial automático ya implementados en
  MuzicMania y CiszuBot; ver `PREMIUM_SUBSCRIPTION_SYSTEM.md`.

### 8.2 Estado actual y brechas

- **No hay ingresos registrados**: 0 órdenes pagadas y 0 webhooks al 16 dic 2026; no hay MRR,
  churn ni historial de transacciones real.
- **No existe dashboard unificado de ingresos** ni exportación contable automática; la
  reconciliación es manual entre NOWPayments, `pagos.orders`, wallet/ledger, extractos de
  Binance/Payoneer/Zinli y banco.
- **Falta instrumentación de negocio en PostHog/GA4**: eventos de “paquete visto”, “invoice
  creada”, “checkout abierto”, “pago confirmado”, “abandono” y “canje/regalo”; hoy la verdad de
  pago está en Postgres, no en analítica de producto.
- **No hay facturación automática ni cálculo de impuestos** dentro del código; el recibo al
  comprador y la factura fiscal deben definirse antes de vender de forma sostenida.

### 8.3 KPIs y rutina mensual recomendados

- **Ingresos**: GMV bruto, ingresos netos tras fees/red, ticket promedio, paquetes más vendidos,
  donaciones, ads (GA4/AdSense), ingresos por creador.
- **Conversión**: visitas a tienda/premium → checkout iniciado → invoice creada → pago
  confirmado; tasa de abandono y reintentos.
- **Suscripciones (cuando existan)**: altas, renovaciones, cancelaciones, churn, MRR/ARR,
  cupos de servidor activos y tiempo hasta activación.
- **Tesorería**: saldo en NOWPayments/wallets/exchanges/banco, fees acumulados, spread P2P
  promedio, retiros, reserva fiscal y conciliación mensual firmada.
- **Cierre mensual**: exportar órdenes pagadas + webhooks + movimientos on-chain/P2P +
  facturas emitidas; archivar en carpeta privada fuera del repo público; contrastar con banco y
  declaraciones.

---

## 9. Seguridad de pagos

### 9.1 Controles ya implementados

- Webhook NOWPayments: verificación HMAC-SHA512 sobre cuerpo crudo con comparación timing-safe
  **antes** de parsear; mapeo de estados IPN; idempotencia por `provider_order_id`,
  `idempotency_key` y `unique(provider, event_id)` en `pagos.webhook_events`.
- Entrega de producto solo por `service_role` mediante RPC atómica `fulfill_points_order`; el
  cliente nunca escribe saldo ni inventario.
- Rate limit en endpoints mutantes (invoice 10/min, webhook 30/min, resto según
  `createRateLimiter`) y validación Zod; RLS en tablas de pagos/economía; funciones de saldo
  como `SECURITY INVOKER` con `search_path` explícito.
- Sin datos de tarjeta propios; claves solo en variables de entorno/vault; repo público con
  secret scanning, gitleaks/secretlint en pre-commit y Repo Guard.
- Separación de compras 18+ (`purchase_credentials`), límites antifraude de regalos/donaciones y
  lifecycle de premium.

### 9.2 Recomendaciones antes de escalar ingresos

1. Verificar con Supabase Security/Performance Advisors las tablas y políticas nuevas de
   pagos/economía y corregir cualquier warning antes de campañas comerciales.
2. Revisar que el vault local tenga respaldo cifrado y las claves NOWPayments necesarias para
   operar; rotar cualquier clave que haya salido del vault; no almacenar tokens en chats/logs.
3. Limitar permisos de API keys de NOWPayments/Binance/Payoneer/Zinli a lo mínimo; activar
   retiro con whitelist y 2FA; separar cuentas de operación y de retiro si crece el volumen.
4. Monitorear órdenes `review`/`failed`, webhooks fallidos, reintentos y conciliación; definir
   alerta ntfy/Sentry para anomalías (picos de invoices, órdenes sin fulfill).
5. Definir política de reembolsos, disputas, fraude y chargeback antes de abrir tarjetas/PayPal;
   documentar evidencia de aceptación de términos y edad 18+.
6. Hacer backups cifrados de recibos/registros contables y conservar logs de auditoría fuera
   del repo público; probar restauración.

---

## 10. Declaración legal y fiscal (Venezuela)

> **Aviso**: sección informativa basada en la documentación interna y fuentes públicas de dic
> 2026; no es asesoría legal, contable ni fiscal. Confirmar con un abogado/contador venezolano
> antes de operar pagos de forma habitual.

### 10.1 Estado societario y registros

- **RIF de persona natural**: obtenido en noviembre de 2026 en el SENIAT (portal registrado);
  vigencia de 3 años, renovar antes del vencimiento. La mayoría de edad se cumplió el 11 nov
  2026, por lo que ya es posible contratar proveedores y abrir cuentas elegibles, sujeto a
  verificación.
- **Marca (SAPI)**: pendiente; presupuesto aproximado ~USD 410 en efectivo/depósito. Venezuela
  es *first-to-file*, por lo que conviene registrar la marca antes de crecer.
- **Empresa local (S.R.L./E.I.R.L.)**: pendiente; requiere Registro Mercantil/SAREN, RIF J-,
  libros y facturación jurídica (estimado ~USD 50–300 en efectivo según plan).
- **LLC en EE. UU.**: contemplada como fase con capital real (~USD 150–700/año) para Stripe y
  banca corporativa; no ejecutar sin evaluar costos, obligaciones y fricción de apertura
  bancaria de un no residente.
- **Registro Nacional de Emprendimientos**: trámite gratuito en línea recomendado por
  `COMPANY_REGISTRATION_PLAN.md`; verificar si ya se realizó y completar si aplica.

### 10.2 Obligaciones fiscales y facturación

- **ISLR**: grava el enriquecimiento neto anual de la persona natural/empresa; las ganancias
  por servicios digitales, ventas y criptoactivos deben declararse y soportarse.
- **IVA**: verificar régimen aplicable a ventas digitales y exportación de servicios; la
  exportación puede estar sujeta a tratamiento de 0% con registro que acredite la exportación,
  pero requiere confirmación profesional y facturación correcta.
- **IGTF**: 3% en pagos en moneda extranjera/criptoactivos para sujetos pasivos especiales y en
  operaciones con divisas según normativa vigente; confirmar cómo impacta en cada cobro y en
  las conversiones P2P.
- **Facturación digital**: desde marzo 2025 el SENIAT exige facturación digital (Providencias
  102 y 121) mediante sistema homologado o mecanismos habilitados. NOWPayments no emite
  factura fiscal venezolana ni gestiona impuestos: el recibo/comprobante de pago cripto no
  sustituye la factura.
- **Libros y registros**: llevar registro de ingresos por proyecto, gastos deducibles, facturas,
  conciliación bancaria/cripto, inventario de wallets y comprobantes de retiro; separar cuentas
  personales de las del negocio en la medida de lo posible.
- **Cripto en Venezuela**: comprar, tener, vender y usar criptoactivos es legal para personas;
  la minería está prohibida. SUNACRIP regula/registra proveedores de servicios (marco con
  reestructuración/incertidumbre operativa); las plataformas pueden tener requisitos de licencia
  y las operaciones deben cumplir KYC/AML y normativa de sanciones. Declarar ganancias en ISLR
  y conservar origen de fondos.

### 10.3 Páginas legales de las webs

- Existen páginas de **términos** en `ciszu`, `ciszubot` y `muzicmania`; **privacidad** en
  `ciszubot`; páginas de soporte/donación en las 4 webs.
- Antes de activar cobros generalizados o suscripciones: revisar cobertura de privacidad,
  cookies, términos de compra, política de reembolsos/cancelaciones y datos fiscales del
  titular (RIF) en todas las webs, y alinear los textos de la UI (“No hay reembolsos”, beta
  gratis, precios) con la operación real y el proveedor de pago.
- Cuando exista empresa/LLC, actualizar razón social, RIF, jurisdicción y canales de contacto
  en términos, privacidad y facturación.

---

## 11. Hoja de ruta 2027 para empezar a ganar

### Q1 2027 — Fundación legal, operativa y primeros cobros controlados

1. Confirmar RIF vigente y datos de facturación; decidir sistema de facturación digital
   homologado y abrir registro contable simple (ingresos, gastos, fees, impuestos).
2. Decidir prioridad de marca SAPI y presupuesto; evaluar registro de emprendimiento y empresa
   local según ingresos proyectados.
3. Configurar y verificar la wallet de retiro de NOWPayments; probar un ciclo completo con un
   monto pequeño y documentar fees, tasa, tiempos y recibo.
4. Completar la cobertura legal de las 4 webs (privacidad, cookies, términos, reembolsos,
   datos del titular) antes de hacer promoción de pago.
5. Lanzar MuzicMania con los paquetes de Beatz ya activos y cosméticos pagables con Beatz:
   revisar precios/bonus, textos de tienda, edad 18+, recibos y soporte de compras; medir
   conversión con eventos de embudo.
6. Añadir métricas de negocio y conciliación mensual (aunque sea manual) y registrar cada
   venta/retiro en carpeta privada.

### Q2 2027 — Salida de beta de CiszuBot Premium

1. Definir política comercial final de planes (Gold/Diamond/Platinum/Lifetime), ciclo
   mensual/anual, rebajas, renovación, cancelación y reembolsos; actualizar términos y página.
2. Implementar checkout real del plan (inicialmente cripto con orden local + activación tras
   webhook si se valida; o MoR si ya está aprobado), con activación de cuenta, cupos,
   vencimiento y reintentos/idempotencia.
3. Integrar `premiumLifecycle.ts` con pagos/renovaciones y alertas de vencimiento; probar
   upgrades/downgrades y desactivación de servidores.
4. Instrumentar embudo Premium y medir conversión, ARPU/MRR y churn; validar precios con datos
   reales antes de escalar.

### Q2–Q3 2027 — Rieles alternativos y madurez

1. Evaluar proveedor MoR (Lemon Squeezy/equivalente) para tarjetas/PayPal globales con
   facturación/impuestos gestionados; mantener NOWPayments como riel cripto.
2. Si se constituye LLC, evaluar Stripe y banca corporativa; verificar restricciones de
   NOWPayments para residentes/ciudadanos de ciertas jurisdicciones antes de cambiar de entidad.
3. Implementar suscripciones/recurrentes estables (renovaciones automáticas o recordatorios de
   renovación manual) solo con flujo contable y de reembolsos definido.
4. Revisar precios, catálogo de cosméticos, programa de creadores y costos de infraestructura
   frente a ingresos netos; documentar decisiones en `PROJECTS_SYSTEM.md`/`STATUS_SYSTEM.md`.

### Permanente — Operación y seguridad

- 2FA, whitelists, rotación de claves, respaldos cifrados, revisión de advisors RLS y monitoreo
  de webhooks/órdenes; nunca commitear secretos ni datos personales al repo público.
- Cierre mensual con conciliación de pagos, reserva fiscal y reporte agregado (sin datos por
  usuario) en la documentación de estado.
- Mantener actualizada esta ficha y `PAYMENTS_SYSTEM.md` cada vez que se active/desactive un
  método, plan, precio o proveedor.

---

## 12. Checklist antes de recibir el primer pago real

- [ ] RIF y datos fiscales verificados; sistema de facturación/recibo definido.
- [ ] Términos, privacidad, reembolsos/cancelaciones y datos del titular publicados en la web
      donde se cobra.
- [ ] Paquetes/precios revisados en BD y mostrados correctamente en UI (sin prometer funciones
      beta de pago).
- [ ] Wallet de retiro NOWPayments configurada y probada con monto pequeño; 2FA y whitelist.
- [ ] Webhook firmado, idempotencia y entrega verificados en producción; alertas de fallos.
- [ ] Ruta de conversión (P2P/banco/Airtm/Zinli) probada y registrada con fees y tasa.
- [ ] Registro contable privado listo; fondo de reserva fiscal definido.
- [ ] Soporte al cliente y política de disputas/reembolsos operativos.

---

## 13. Fuentes externas consultadas (dic 2026)

> Las condiciones de proveedores, bancos y reguladores cambian; confirmar en la app y con
> asesoría profesional antes de operar.

- NOWPayments — comisiones y flujo: `https://nowpayments.io/help/about-nowpayments/about/what-are-your-fees`
  y `https://nowpayments.io/pricing` (1% misma moneda, 1,5% convertido/fixed-rate + red;
  KYC/KYB opcional con descuentos).
- NOWPayments — fiat/off-ramp y términos: `https://nowpayments.io/fiat` y
  `https://nowpayments.io/doc/fd-tos.pdf` (off-ramp vía tercero con KYB; EUR/SEPA; restricciones
  de jurisdicción).
- Binance P2P Venezuela y retiro Fiat VE: guías públicas de 2026 sobre USDT/VES, Pago Móvil,
  bancos (BDV, Banesco, etc.) y despliegue gradual de retiro en bolívares vía Casa de Cambios
  Insular (verificar en la cuenta).
- Payoneer — retiro a banco y alianza con Airtm: `https://payoneer.com/es/products/local-bank-withdrawal/`,
  `https://www.payoneer.com/es/resources/business/payoneer-y-airtm` (retiro sujeto a
  disponibilidad; Payoneer→Airtm disponible en Venezuela).
- Zinli — preguntas frecuentes y tarifas de tarjeta/retiro: `https://zinli.com/preguntas-frecuentes`
  y fichas públicas de 2026 (saldo USD, tarjeta Visa, envío a Mercantil, retiro en cajero con
  comisiones).
- Banco Central de Venezuela — tarifario de comisiones en moneda extranjera (Gaceta Oficial
  N.° 7.073 Extraordinario del 11 sep 2026): retiro de divisas en efectivo mínimo 3% y máximo
  3,80% del monto, pagado en bolívares.
- Regulación venezolana de criptoactivos: Decreto Constituyente sobre el Sistema Integral de
  Criptoactivos (Gaceta Oficial 41.575 de 2019), marco SUNACRIP/RISEC y guías públicas de 2026
  (activos digitales legales para personas; minería prohibida; obligaciones ISLR/IGTF).

---

## 14. Relación con otros documentos

- `PAYMENTS_SYSTEM.md` — integración técnica de NOWPayments, matriz producto×método y retiros.
- `MONETIZATION_PROTOCOLS.md` — protocolos de donaciones, anuncios, compras y suscripciones.
- `STORE_ECONOMY_PLAN.md` y `STORE_ECONOMY_PHASE1_IMPLEMENTATION_PLAN.md` — diseño y ejecución
  de Beatz, tienda, cosméticos, creadores y pagos cripto de MuzicMania.
- `ANALYTICS_SYSTEM.md` — PostHog, GA4/GTM/AdSense, Cloudflare, Sentry y KPIs.
- `RIF_PERSON_PLAN.md`, `COMPANY_REGISTRATION_PLAN.md`, `COMMERCIAL_REGISTRATION_PLAN.md`,
  `TAX_PLAN.md` e `INTERNATIONAL_LLC_PLAN.md` — ruta legal, fiscal y societaria.
- `SECURITY_PROTOCOLS.md`, `VAULT_SYSTEM.md`, `AD_SYSTEM.md`, `BUSINESS_SYSTEM.md` — seguridad,
  credenciales, anuncios y marco de negocio.

_Última revisión: 16 dic 2026._ Relacionado: `PAYMENTS_SYSTEM.md`,
`MONETIZATION_PROTOCOLS.md`, `STORE_ECONOMY_PLAN.md`, `ANALYTICS_SYSTEM.md`, `TAX_PLAN.md`.
