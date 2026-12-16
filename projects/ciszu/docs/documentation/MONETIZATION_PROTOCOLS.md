# MONETIZATION_PROTOCOLS — Monetización de Ciszu Network

Versión: 1.1.0
Actualización: 2026-12-16
Identificador: MONETIZATION_PROTOCOLS_V1.1.0_2026_12_16_ciszunetwork

> **Definición**: protocolos de monetización de Ciszu Network: donaciones directas e
> indirectas, anuncios, tienda de MuzicMania con Beatz, planes Premium de CiszuBot y reglas de
> comunicación, medición y rendición. Regula qué se cobra, cómo se ofrece y qué no se promete.
> Estado operativo y métodos de pago en `MONETIZATION_MODELS_SYSTEM.md` y `PAYMENTS_SYSTEM.md`.
> **Actualización 16 dic 2026:** las suscripciones Premium ya tienen implementación técnica
> (Beta Trial automático, checkout NOWPayments, cancelación y staff con step-up) en
> `PREMIUM_SUBSCRIPTION_SYSTEM.md`.

---

## 1. Visión general (estado dic 2026)

Ciszu Network es un ecosistema digital **freemium** en su núcleo: las 4 webs, el bot y el juego
base siguen siendo gratuitos. La monetización es **voluntaria, transparente y sin pay-to-win**.
Orden de prioridad actual:

1. **Donaciones directas**: NOWPayments invoice y direcciones directas ETH/USDT-ERC20 en
   CiszuNetwork; enlaces de apoyo/Patreon y widget de donación en CiszuBot/otras webs.
2. **Anuncios** propios y AdSense (GA4/GTM) — `AD_SYSTEM.md`; nunca bloquean el contenido.
3. **Tienda de MuzicMania**: paquetes de Beatz con cobro cripto NOWPayments activo y cosméticos
   pagables con Beatz; economía cerrada y sin retiro a dinero real.
4. **Suscripciones premium**: planes definidos en CiszuBot y pantallas informativas en
   CiszuBot/MuzicMania; **beta gratuita, sin checkout ni cobro real todavía**.
5. **Servicios profesionales/portfolio**: CiszukoAntony como funnel de servicios y apoyo.

Regla de oro: **el usuario nunca se siente obligado a pagar ni a ver anuncios invasivos**; todo
anuncio es cerrable, toda donación es opcional y ninguna compra da ventaja competitiva directa.

---

## 2. Donaciones directas

### 2.1 Cripto (NOWPayments)

- Pasarela integrada en la web principal (`POST /api/payments/invoice` y
  `POST /api/webhooks/nowpayments`), con verificación HMAC-SHA512, rate limits e idempotencia.
- Acepta múltiples criptomonedas; genera invoice hosted bajo demanda y redirige al checkout.
- Reglas:
  - Mostrar siempre el monto en USD equivalente y la cripto/red exacta a pagar.
  - El estado del front no es prueba de pago: solo el webhook firmado confirmado.
  - No vincular una donación a privilegios ni ventajas de cuenta; se agradece, no se premia.
  - Las direcciones públicas de donación (`DONATE_*`) salen de variables de entorno/vault; nunca
    se hardcodean.
- Estado: `DONATE_ETH` y `DONATE_USDT_ERC20` configurados en `ciszunetworkpage`; otras redes/
  medios (`DONATE_USDT_TRC20`, `DONATE_BTC`, `DONATE_PAYPAL`, `DONATE_ZINLI`,
  `DONATE_PAYONEER`) son opcionales y no están activos.

### 2.2 Fiat y enlaces de apoyo

- Enlaces a Patreon/Ko-fi/páginas oficiales en páginas de soporte/donación de las webs.
- PayPal, tarjetas y Creditotal no están operativos como cobro del ecosistema (PayPal/Creditotal
  bloqueados temporalmente; flags de tarjeta/PayPal desactivados en MuzicMania).
- Regla: los enlaces van siempre a la página oficial del creador, nunca a acortadores ni a
  terceros no verificados.

---

## 3. Donaciones indirectas (anuncios)

Los anuncios son una forma pasiva de monetizar sin pedir dinero:

- **Anuncios propios** (promo del ecosistema): sin costo ni cookies de terceros; mueven usuarios
  entre las webs.
- **Google AdSense** (activo desde ago 2026): publisher en las 4 webs; unidades servidas según
  revisión; los usuarios premium/VIP del juego pueden tener publicidad desactivada dentro del
  juego (ej. MuzicMania con `?launcher=1`/VIP).
- **Medición**: GA4 + GTM (impresiones/clics/cierres); ver `AD_SYSTEM.md` §6.
- **Reglas**: todo anuncio es cerrable; intrusivos solo tras acción real (fin de partida,
  compra); particulares con frecuencia mínima; recompensa con espera y mitad de beneficio;
  nunca incrustar en layout (solo flotantes); nunca engañar con CTAs.

---

## 4. Suscripciones y planes Premium

### 4.1 Estado actual

- **CiszuBot**: planes definidos en producto y UI — Free (USD 0), Beta Trial (Dorado temporal
  gratis, 3 servidores), Dorado (USD 2,99/mes, 3 servidores), Diamante (USD 9,99/mes, 8),
  Platino (USD 39,99/mes, 20) y De por vida (USD 100 pago único, 20). Anual = mensual ×12;
  rebajas Dorado 15%, Diamante 20%, Platino 30% (indefinidas; Free y Lifetime nunca).
  `premium_beta = true`: todas las funciones premium son gratis durante la beta y **no se
  realizan cobros**; el checkout está deshabilitado y no existe endpoint de compra de plan.
- **MuzicMania**: página `/premium`, comparativa de planes, promociones de descuento en UI y
  `BillingPanel` informativo; el botón de compra muestra “Checkout al salir de beta” y el estado
  “Ya tienes suscripción” cuando corresponde. No hay motor de suscripción recurrente ni cobro
  de premium activo.

### 4.2 Reglas para activar cobros de suscripción

1. **No-paywall**: el contenido/funciones base siguen gratis; Premium amplía cupos, comodidad o
   capacidades, no bloquea el núcleo.
2. **Precio y ciclo claros**: mostrar precio vigente, ciclo mensual/anual, rebaja aplicada,
   renovación/cancelación y política de reembolsos antes de confirmar.
3. **Activación verificable**: el plan se activa solo tras pago confirmado por webhook/estado
   del proveedor; en CiszuBot se requiere plan activo en cuenta + activación por servidor con
   UUID único, cupos y cooldown de 7 días al liberar; `premiumLifecycle.ts` expira vencidos.
4. **Facturación y reembolsos**: definir facturación digital, recibos, cancelación y
   reembolsos antes de habilitar el primer cobro; no prometer reembolsos inexistentes.
5. **Proveedor**: cripto (NOWPayments) para fase inicial si se valida el flujo de orden/
   activación; tarjetas/PayPal solo con MoR/adquirente aprobado. No implementar recurrencia
   real sin manejar renovaciones, reintentos y cancelaciones.

---

## 5. Compras en tienda (MuzicMania)

- **Modelo**: moneda virtual cerrada **Beatz** (no retirable ni convertible a dinero) comprada
  en paquetes con dinero real y usada para cosméticos/inventario; también se gana con login
  diario, tareas, XP y recompensas; se puede regalar/donar internamente a creadores.
- **Paquetes activos**: `starter` 200 Beatz/USD 1,99; `popular` 600+30/USD 4,99; `pro`
  1.300+100/USD 9,99; `elite` 2.800+300/USD 19,99; `legend` 7.500+1.000/USD 49,99; `mythic`
  16.000+2.500/USD 99,99. Configurables en `muzicmania.point_packages`.
- **Cobro**: cripto NOWPayments activo; tarjetas/PayPal desactivados por flags hasta proveedor
  aprobado (fase 4). Verificación 18+ autodeclarada con bloqueo servidor; el cliente nunca
  escribe saldo; el webhook firmado activa `fulfill_points_order` una sola vez.
- **Cosméticos**: categorías `arrow_skin`, `particle_skin`, `profile_banner`, `title`, `bundle`;
  rarezas/precios orientativos; skins premium iniciales `prism`, `ember`, `void`. **Anti-P2W**:
  los cosméticos no otorgan ventaja competitiva.
- **Creadores**: código de creador con 5% sobre Beatz base; donaciones/regalos internos en
  Beatz; los creadores no pueden retirar Beatz como dinero real.
- **Reglas**: precios claros en USD y cripto mostrada por el proveedor; política de reembolso
  documentada y alineada con términos antes de escalar; comprobante/recibo al comprador;
  nunca simular pago ni acreditar sin confirmación firmada.

---

## 6. Protocolos de comunicación

1. **Nunca** presionar al usuario para donar/ver anuncios; tono de invitación.
2. Las páginas de soporte muestran donaciones y anuncios como **opción**, nunca requisito.
3. Los agradecimientos tras donar/compra usan notificaciones/toasts del sistema (verde = éxito);
   no prometer entrega instantánea si el webhook aún no confirmó.
4. En beta gratuita, dejar explícito que **no hay cobros**; no mostrar botones que parezcan
   cobrar si están bloqueados.
5. Todo ingreso y su origen se documenta sin secretos ni datos por usuario; ver
   `PAYMENTS_SYSTEM.md` y `MONETIZATION_MODELS_SYSTEM.md`.

---

## 7. Medición y rendición

- **GA4/GTM**: tráfico, anuncios (`ad_impression/click/dismiss`), AdSense.
- **PostHog**: comportamiento de producto y embudos; **pendiente** instrumentar embudo de
  tienda/pago (paquete visto → invoice → pago confirmado) y suscripciones.
- **Supabase**: fuente de verdad de pagos (`pagos.orders`, `pagos.webhook_events`), economía
  (`muzicmania.*`) y premium (`ciszubot.premium_*`). Al 16 dic 2026: 0 órdenes/webhooks, 6
  paquetes activos, `premium_beta = true`.
- **Rendición mensual**: registrar ingresos brutos/netos, fees, conversiones, retiros y reserva
  fiscal en carpeta privada; reportar solo agregados en `PROJECTS_SYSTEM.md`/`STATUS_SYSTEM.md`.
- **Nunca** exponer montos o datos por usuario en público ni en logs.

---

## 8. Referencias

- `MONETIZATION_MODELS_SYSTEM.md` — estado ejecutivo, planes/precios, matriz de métodos, cobro/
  retiro VE, analíticas, seguridad, legal y hoja de ruta 2027.
- `PAYMENTS_SYSTEM.md` — integración técnica NOWPayments, flags y verificación.
- `STORE_ECONOMY_PLAN.md` / `STORE_ECONOMY_PHASE1_IMPLEMENTATION_PLAN.md` — economía de
  MuzicMania y fase 4 pendiente.
- `AD_SYSTEM.md` — anuncios, reglas, GA4 y AdSense.
- `ANALYTICS_SYSTEM.md` — PostHog, GA4/GTM, Cloudflare, Sentry, KPIs.
- `BUSINESS_SYSTEM.md` — marco de negocio y estrategia.
- `RIF_PERSON_PLAN.md`, `COMPANY_REGISTRATION_PLAN.md`, `TAX_PLAN.md`,
  `INTERNATIONAL_LLC_PLAN.md` — legal, fiscal y societario.
- Páginas legales: términos de `ciszu`, `ciszubot`, `muzicmania`; privacidad de `ciszubot`;
  completar cobertura por web antes de activar cobros generalizados.

_Última revisión: 16 dic 2026._ Relacionado: `MONETIZATION_MODELS_SYSTEM.md`,
`PAYMENTS_SYSTEM.md`, `STORE_ECONOMY_PLAN.md`, `AD_SYSTEM.md`, `ANALYTICS_SYSTEM.md`.
