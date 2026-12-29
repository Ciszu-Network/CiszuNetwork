# SEASON_SYSTEM — Sistema de temporadas mensuales de MuzicMania

**Versión:** 1.0.0
**Actualización:** 2026-12-26
**Identificador:** SEASON_SYSTEM_V1.0.0_2026_12_26_muzicmania
**Definición:** diseño, modelo de datos, APIs, reglas económicas, experiencia de usuario y operación del sistema de 12 temporadas mensuales de MuzicMania (pase Gratis/Premium, evento singleplayer, moneda estacional, misiones, tienda, promocodes automáticos, decoraciones, logros y leaderboard actual/histórico).

**Estado (26 dic 2026):** implementado, migración `20261226000005_muzicmania_season_system.sql` aplicada en Supabase, assets de los 12 eventos subidos al CDN `ciszu-cdn` (`projects/ciszugames/muzicmania/content/music/albums/seasonal_events/`), validado con `pnpm typecheck`, ESLint, `build:vinext`, E2E de API (57/60 con los 3 restantes siendo expectativas del test, no fallos del sistema) y Playwright (páginas nuevas, hub, carrusel, toggles y flujo con sesión). Commit y push a `main` realizados al cierre de la sesión (26 dic 2026).

---

## 1. Concepto y reglas generales

- **12 temporadas rotativas, una por mes calendario UTC.** Cada temporada empieza el día 1 a las 00:00:00 UTC y termina el último día del mes a las 23:59:59.999 UTC. El cambio de mes reinicia automáticamente el pase, la moneda, las misiones, la tienda estacional y el evento activo.
- **Sin compra de niveles.** El nivel del pase (0–100) solo sube jugando; cada nivel requiere 50 XP de temporada. El XP de temporada se gana en partidas, misiones, pase, evento y promocodes.
- **Pase Gratis y Premium comparten el mismo XP/nivel de temporada.** Gratis entrega recompensa en niveles pares (2, 4, …, 100; 50 recompensas); Premium entrega recompensa en todos los niveles (100 recompensas). Premium se valida en servidor con la entidad Premium vigente (`getMuzicPremiumState` → `entitlement.hasPremium`, que en la beta actual incluye el Beta Trial automático).
- **Histórico persistente.** `profiles.historical_xp` y `profiles.historical_level` guardan el máximo histórico de temporada. `profiles.xp/exp/level` legacy se mantienen como XP/nivel acumulado de la cuenta para compatibilidad con rank y otros sistemas.
- **Moneda propia por temporada.** Se reinicia cada temporada (saldos por `season_key` en `season_wallets`); el histórico de monedas por temporada/evento se conserva y se muestra en el perfil.
- **Evento singleplayer de una canción por temporada**, con canción, chart, portada, banner y disco nuevos. El evento actual aparece primero y los futuros después como adelantos bloqueados. Completarlo durante su temporada desbloquea su nivel en la Librería para siempre y otorga recompensas + 2 artículos aleatorios no poseídos del pool de temporada (solo en la primera completación).
- **Contenido nuevo en inglés primero y traducido al español** (la app expone `es-latam`, `es-es`, `en-us`, `en-uk`). `src/lib/seasonI18n.ts` contiene los textos de UI en EN (base) y ES; los nombres de temporada/moneda/objetos usan `LocalizedText { en, es }` con fallback a inglés.
- **Repo público:** todos los assets, código y docs son públicos; los secretos siguen solo en vault/Bitwarden. No hay tokens en este doc.

---

## 2. Las 12 temporadas

| Mes | ID / slug | Nombre (EN / ES) | Moneda | Icono | Promocode base | Canción del evento |
|---|---|---|---|---|---|---|
| 1 | `new_year` | New Year / Año Nuevo | Bells / Campanadas | 🔔 | `NEWYEAR{year}` | Golden Midnight |
| 2 | `valentine` | Valentine's Day / San Valentín | Hearts / Corazones | ❤️ | `VALENTINE{year}` | February Letter |
| 3 | `spring` | Spring / Primavera | Petals / Pétalos | 🌸 | `SPRING{year}` | First Bloom |
| 4 | `easter` | Easter / Pascua | Eggs / Huevitos | 🥚 | `EASTER{year}` | Egg Hunt Groove |
| 5 | `flowers` | Flowers / Flores | Flowers / Flores | 🌸 | `FLOWERS{year}` | Secret Garden |
| 6 | `summer` | Summer / Verano | Shells / Conchas | 🐚 | `SUMMER{year}` | June Waves |
| 7 | `beach` | Beach / Playa | Starfish / Estrellas de Mar | ⭐ | `BEACH{year}` | July Tide |
| 8 | `festival` | Festival / Festival | Wristbands / Pulseras | 🎟️ | `FESTIVAL{year}` | Festival Night |
| 9 | `school` | Back to School / Regreso a Clases | Pencils / Lápices | ✏️ | `BACKTOSCHOOL{year}` | School Bell |
| 10 | `halloween` | Halloween / Halloween | Pumpkins / Calabazas | 🎃 | `HALLOWEEN{year}` | Pumpkin Night |
| 11 | `autumn` | Autumn / Otoño | Leaves / Hojas | 🍂 | `AUTUMN{year}` | November Leaves |
| 12 | `christmas` | Christmas / Navidad | Chocolates / Chocolates | 🍫 | `MERRYCHRISTMAS{year}` | Crystal Christmas |

Configuración central: `projects/ciszugames/muzicmania/website/src/lib/seasons.ts` (`SEASON_CONFIGS`, `getSeasonForDate`, `getSeasonByKey`, `getSeasonByEventKey`, `getUpcomingSeasons`, `getRecentSeasons`, `buildPassRewards`, `seasonLevelProgress`, `matchSeasonPromoCode`, `toPublicSeason`).

### 2.1 Fechas y claves

- `season_key`: `YYYY-MM` (ej. `2026-12`).
- `event_key`: `event_<slug>_<year>` (ej. `event_christmas_2026`).
- `promoCode`: `<PREFIJO><year>` en mayúsculas (ej. `MERRYCHRISTMAS2026`).
- Títulos con año: `Event <Name> <Year>` / `Evento <Nombre> <Año>` y `Season Pass <Name> <Year>` / `Pase de temporada de <Nombre> <Año>`.
- Todas las fechas se muestran en UTC (`formatSeasonRange`, `formatCountdown`).

### 2.2 Assets de eventos

Generados localmente con `tools/music-ai/generate-season-events.js` (síntesis con `generate-prism-overture.js`, `ffmpeg` y `sharp`):

- Audio por evento: `.ogg`, `.opus`, `.mp3` (24 compases, ~44–58 s).
- Arte: `cover.png` (1024×1024), `banner.png` (1200×400), `disc.svg`.
- Chart jugable: `website/src/data/levels/charts/events/event_<slug>.json` con notas tap/hold/mine, triggers hit/miss y eventos visuales.
- Metadatos: `projects/ciszugames/muzicmania/content/music/albums/seasonal_events/<slug>/<slug>.json`.
- CDN: prefijo `projects/ciszugames/muzicmania/content/music/albums/seasonal_events/<slug>/`.
- Registro cliente: `website/src/data/seasonEvents.ts` (`SEASON_EVENT_TRACKS`, `getSeasonEventLevel`, `eventTrackForSeason`); `musicAssets.ts` resuelve `event_*` al álbum `seasonal_events`.

---

## 3. Pase de temporada

### 3.1 Reglas de XP/nivel

- `SEASON_LEVEL_XP = 50`; `PASS_MAX_LEVEL = 100`.
- `seasonLevelForXp(xp) = clamp(floor(xp / 50), 0, 100)`.
- El XP de temporada se otorga en `season_progress` por `season_key`:
  - Partidas: `submit_game_score_as` llama a `season_apply_xp(p_user_id, xp_ganado)` (mantiene booster x2 y estadísticas).
  - Promocode estacional: +150/120 XP según temporada.
  - Evento: +220/250 XP.
  - Misiones: recompensa `xp` (multiplicada por racha).
  - Pase: recompensas con `xp` (no usado en la fórmula actual; queda soportado).
- `season_apply_xp` actualiza `season_progress.xp/level`, `profiles.historical_xp/historical_level` (máximo) y el XP/nivel legacy acumulado (`profiles.xp/exp/level`, curva sqrt existente).
- El pase se reinicia cada mes porque `season_progress` y `season_pass_claims` están indexados por `season_key`.

### 3.2 Recompensas (`buildPassRewards`)

- **Ruta Gratis (niveles pares 2–100):**
  - Nivel 40: artículo de temporada `title_<slug>_a` + 20 monedas + 10 Beatz.
  - Nivel 80: artículo `arrow_<slug>` + 20 monedas + 10 Beatz.
  - Resto de niveles pares: `15 + floor(level/2)*2` monedas + `5 + floor(level/4)` Beatz (+40 monedas y +50 Beatz extra en nivel 100).
- **Ruta Premium (todos los niveles 1–100):**
  - Niveles con artículo (15 `frame_<slug>_a`, 35 `particle_<slug>`, 60 `title_<slug>_b`, 85 `frame_<slug>_b`): artículo + 60% de las monedas base + 50% de Beatz base.
  - Resto de niveles: `25 + level` monedas + `10 + floor(level*0.6)` Beatz (+150 monedas y +150 Beatz en nivel 100).
- **Reclamo:** `POST /api/season/pass/claim` con `{ season_key, tier, level }`; el servidor calcula la recompensa con `buildPassRewards` (nunca confía en el cliente), valida temporada activa, Premium para la ruta premium y llama a `season_claim_pass`. La RPC valida nivel alcanzado, paridad free y duplicados; inserta en `season_pass_claims` (PK `user_id, season_key, tier, level`), acredita monedas/Beatz/XP/artículo (si el artículo ya existe entrega 150 monedas de compensación), registra evento de misión `claim_pass_reward` y refresca logros.

---

## 4. Moneda estacional

- Tabla `muzicmania.season_currencies (month PK, currency_key)` con las 12 monedas.
- `muzicmania.season_wallets (user_id, season_key, currency_key, balance, lifetime_earned, lifetime_spent)` PK compuesta. El saldo se reinicia cada temporada; el histórico se conserva.
- `muzicmania.season_ledger` append-only con `idempotency_key UNIQUE` (misma idempotencia que `wallet_apply` de Beatz). Secuencia `season_ledger_id_seq` con `GRANT USAGE, SELECT` a `service_role` (corrección aplicada tras E2E; ver §12).
- RPC `season_wallet_apply(p_user_id, p_amount, p_reason, p_reference_type, p_reference_id, p_idempotency_key, p_metadata, p_season_key DEFAULT NULL)`:
  - Calcula `season_key` actual (o el indicado para paquetes comprados antes del cambio de mes) y moneda del mes.
  - Inserta en `season_ledger`; si la clave ya existe devuelve el saldo actual sin duplicar.
  - Bloquea la fila de wallet, valida saldo en débitos y actualiza saldo/lifetime.
- Fuentes de moneda: misiones, pase, evento, promocode, conversión desde Beatz, compra de paquetes con dinero real y compensación por artículo duplicado en pase.
- Usos: comprar artículos exclusivos de la temporada vigente en tienda.
- Conversión (`season_wallet_convert`):
  - **Comprar monedas con Beatz:** 1 moneda = 5 Beatz.
  - **Vender monedas por Beatz:** 1 moneda = 2 Beatz.
  - El diferencial hace que Beatz sea más caro que la moneda estacional. Ambas direcciones usan ledger idempotente en Beatz y en moneda estacional.

---

## 5. Evento de temporada y Librería

- Página `/events` (`EventsClient`): evento actual primero con portada/descripción, reglas, recompensas, estado completado, score/accuracy, promo code, countdown, CTA jugar/repetir; luego próximos 6 eventos bloqueados y eventos pasados recientes.
- `/play?event=<eventKey>`: arranque automático del nivel del evento (en `play/page.tsx` el efecto de `eventParam` carga `getSeasonEventLevel` y llama a `handleStartGame`). Para eventos pasados solo se permite si el usuario lo completó durante su temporada.
- Al terminar la partida ganada, el cliente llama a `POST /api/season/event/complete` con `{ event_key }`. El servidor:
  1. Valida que sea el evento activo (o replay de un evento ya completado).
  2. Comprueba que exista una puntuación ganada reciente en `scores` para `track_id = season.song.trackId` (no confía en score/accuracy del cliente).
  3. Elige hasta 2 artículos de temporada no poseídos (incluye marcos/títulos equipados en perfil como poseídos).
  4. Llama a `season_complete_event`: inserta `season_event_completions` (PK `user_id, season_key`), acredita XP/Beatz/monedas, entrega artículos en `user_inventory` con `acquired_via='season_event'`, registra evento de misión `complete_event` y refresca logros.
- Repeticiones: si ya está completado devuelve `{ ok: true, already: true, replay: true }` sin volver a otorgar recompensas.
- **Librería (`SeasonLibraryPanel`):** muestra los niveles de evento de la temporada actual + 12 anteriores con tag de evento, portada, badge `NUEVO` en el actual, estado `Bloqueado en Librería`/`Completado`. Solo se puede jugar desde la Librería si `season_event_completions.event_key` existe; el evento actual bloqueado enlaza a `/events` para completarlo. La lista regular de tracks se mantiene intacta.

---

## 6. Misiones estacionales

- Tabla `muzicmania.tasks` ampliada con `season_month` (1–12 nullable) y `reward_coins` (moneda estacional). Constraint `tasks_cadence_check` ampliado a `daily | weekly | monthly`.
- `task_period(cadence)` soporta `monthly` → `YYYY-MM` (además de daily `YYYY-MM-DD` y weekly ISO).
- 6 misiones por temporada (72 en total) sembradas por la migración:
  - `sMM_daily_play` (diaria, jugar 2 canciones, +20 Beatz/+15 XP/+12 monedas).
  - `sMM_weekly_play` (semanal, jugar 5 canciones, +60/+40/+30).
  - `sMM_weekly_multiplayer` (semanal, 2 partidas multijugador, +60/+35/+25).
  - `sMM_monthly_event` (mensual, completar el evento de la temporada, +150/+150/+80).
  - `sMM_monthly_play` (mensual, jugar 15 canciones, +250/+200/+100).
  - `sMM_monthly_pass` (mensual, reclamar 5 recompensas del pase, +120/+80/+50).
- `record_task_event` filtra tareas por `season_month IS NULL OR season_month = mes actual` y soporta cadencias mensuales; `claim_task` devuelve `(points, xp, coins, already)`, aplica multiplicador de racha a los tres, acredita Beatz (`wallet_apply`), XP (`award_xp`) y monedas (`season_wallet_apply`), y refresca logros.
- `GET /api/economy/tasks` filtra misiones visibles al mes activo, añade `seasonal`, `reward_coins`, `effective_coins`, `is_new` y devuelve `season { season_key, month, currency_key, currency_name, xp, level, current_xp, percent }`.
- Registro de eventos de misión: `/api/economy/play` registra `play_song` (y `multiplayer` cuando el cliente lo indica al terminar una sala); el pase registra `claim_pass_reward`; el evento registra `complete_event` en la RPC.
- `MissionsPanel` muestra cadencia (DAILY/WEEKLY/MONTHLY), etiqueta de temporada, badge NEW y recompensa en moneda estacional junto a Beatz/EXP; el hub mantiene el contador de misiones pendientes.

---

## 7. Tienda de temporada, conversión y paquetes

### 7.1 Catálogo exclusivo

- 6 artículos por temporada (72 en total) en `shop_items` con `metadata`:
  - `seasonal: true`, `season_month`, `season_slug`, `season_name`, `season_name_es`, `acquisition: pass_free | pass_premium`, `pass_level`, `price_coins`.
  - Categorías: 2 marcos (`profile_frame`), 2 títulos (`title`), 1 skin de flecha (`arrow_skin`), 1 partícula (`particle_skin`).
  - `price_points` (Beatz) es deliberadamente más caro que el valor equivalente en moneda estacional para priorizar la moneda de temporada.
- `GET /api/shop/items` filtra los artículos `seasonal` al mes activo (los demás desaparecen al cambiar la temporada), añade `seasonal`, `season_month`, `price_coins`, `acquisition`, `pass_level`, `is_new` (ventana NEW de tienda) y el resumen `season`.
- `POST /api/shop/purchase` (Beatz) valida que un artículo estacional pertenezca al mes activo; `POST /api/season/shop/purchase` compra con moneda estacional vía `purchase_seasonal_item` (valida temporada, no poseído, descuenta monedas y añade a inventario con `acquired_via='season_shop'`).
- UI `StorePanel`: pestañas nuevas `Temporada` (`SeasonShopSection`: indicador de temporada/moneda, filtro por categoría, precio y compra en Beatz y en moneda estacional) y `Convertir` (`SeasonConvertSection`). La pestaña de cosméticos excluye los artículos estacionales para evitar duplicidad.

### 7.2 Conversión

- `POST /api/season/convert` con `{ direction: 'beatz_to_coins' | 'coins_to_beatz', amount, idempotency_key? }`.
- Tarifas fijas 5/2 Beatz por moneda; UI muestra saldos de Beatz y moneda estacional, coste/recibo y tasas; actualiza contexto de temporada y saldo de Beatz al instante.

### 7.3 Paquetes de moneda estacional

- `point_packages.kind` (`beatz` | `season_coins`). Semillas: `season_coins_100` ($0.99), `season_coins_350` (+25 bonus, $2.99), `season_coins_800` (+100 bonus, $5.99). Precios más bajos que los paquetes de Beatz equivalentes.
- `POST /api/payments/invoice`: si `pkg.kind === 'season_coins'` crea la orden en `pagos.orders` con `product_type='season_package'` y `metadata.season_key`/`currency_key`; el producto de la factura muestra monedas en lugar de Beatz.
- `fulfill_points_order` ampliado: para `season_package` acredita `points_base + points_bonus` con `season_wallet_apply(..., p_season_key = metadata.season_key o mes actual)` en lugar de Beatz. El webhook NOWPayments existente no requiere cambios.
- UI: la pestaña `Comprar Beatz` muestra debajo los paquetes de monedas de temporada con el icono/color de la temporada; el flujo de factura/polling acredita y refresca el contexto.

---

## 8. Promocodes automáticos de temporada

- Código = `<PREFIJO><AñO>` (ej. `HALLOWEEN2028`, `MERRYCHRISTMAS2029`). Válido únicamente durante su temporada; al terminar el mes caduca.
- `matchSeasonPromoCode(code)` reconoce cualquier prefijo de las 12 temporadas + año de 4 dígitos y determina si es actual/expirado.
- `redeemSeasonPromoCode` (`src/lib/seasonPromo.ts`, server-only):
  - Si el código no es de temporada devuelve `handled: false` y `/api/economy/promo` sigue con el sistema legacy.
  - Comprueba el feature flag `muzicmania.feature_flags.season_auto_promocodes`; si está desactivado responde `promo_disabled`.
  - Rechaza códigos de temporadas pasadas o futuras como `promo_expired`.
  - Llama a `redeem_season_promo` con las recompensas de la temporada (XP, Beatz y monedas), una sola vez por usuario y temporada (`season_promo_redemptions` PK `user_id, season_key`).
- `POST /api/season/promo` y `POST /api/economy/promo` (intercepta códigos estacionales) devuelven `{ code, credited, balance, xp, coins, season_balance, season_key, rewards }`.
- La migración inserta el código de la temporada de lanzamiento en `muzicmania.promo_codes` (`kind='seasonal'`) y crea notificaciones idempotentes para todos los usuarios existentes; los códigos de temporadas futuras se resuelven automáticamente por configuración sin requerir fila previa.
- **Activación/desactivación desde devcon:** flag `season_auto_promocodes` en `muzicmania.feature_flags`. `scripts/features.mjs` amplía `FEATURES` con la entrada y enruta ese slug al schema `muzicmania` (el resto sigue en `ciszubot`); `test/website/debug/dev_console.ps1` muestra la fila `Promocodes de temporada (MuzicMania)` en `FEATURES DEL BOT` y usa `enable/disable/reason`. La UI de temporada muestra el estado desactivado y el endpoint responde `promo_disabled`.
- Difusión: notificaciones web y del launcher (`ensureSeasonNotifications` en `/api/notifications` y `/api/launcher/notifications`), slide de promo en el carrusel de noticias, tarjeta en `/events`, banner en `/changelog` y panel de la home.

---

## 9. Noticias, decoraciones y branding

### 9.1 Carrusel de noticias

- `SeasonNewsModal` (en `/play`): slides dinámicos de actualización (changelog más reciente), nueva temporada, misiones estacionales, evento actual, promo code (con canje) y decoraciones. Navegación con botones, puntos, flechas de teclado, Escape, autoavance cada 7 s (se pausa al pasar el ratón).
- Se abre automáticamente al entrar al hub si `localStorage['muzic_news_seen_v1']` no coincide con la firma `seasonKey:promoCode:latestChangelogId`; al cerrarlo se marca visto. Botones `Noticias` junto a Changelog en el hub (grid compacto, preview de Changelog y modal de Changelog) permiten reabrirlo.

### 9.2 Decoraciones estacionales

- `SeasonProvider` (layout raíz) comparte contexto de temporada, estado de decoración y fetch único. Preferencia: `profiles.season_decorations` para usuarios; `localStorage['muzic_season_decorations']` para invitados.
- `SeasonDecorations` monta una capa global fija con símbolos animados por tipo de temporada (nieve, corazones, pétalos, huevos, flores, sol, conchas, confeti, hojas, murciélagos, otoño) y aplica variables CSS `--season-primary/secondary/accent`, `data-season-kind` y clase `season-decor-on` en `<html>`.
- `SeasonLogoAccessory` superpone un accesorio estacional al logo original sin sustituirlo (gorro de Papá Noel, murciélago, corazones, flores, orejas de conejo, sol, concha, confeti, lápiz, hoja, copo). Presente en Navbar, Footer, hero de Home, hub de `/play` y demo de `/information`; el launcher tiene su propia implementación JS/CSS (`launcher.js` + `launcher.css`) que envuelve los logos `logo.svg`/`isotipo.svg` de splash, titlebar, welcome, login, hub, offline y perfil, con partículas propias.
- Interruptores: grid del hub (`DECOR`, junto a Changelog/Noticias), modal de Configuración del juego («Opciones del juego», pestaña General), `/settings/profile` (sección de cuenta) y ajustes del launcher (`modal-seasonal-decorations`, campo Rust `DesktopSettings.seasonal_decorations` con `serde(default = default_true)`). Todos comparten la misma preferencia por usuario en la web; el launcher guarda su preferencia local en `desktop_settings.json`.
- Respeta `prefers-reduced-motion`.

### 9.3 Branding de evento en Information

- `SeasonBrandingSection` en `/information` (`#branding-evento`) muestra el logo con accesorio estacional, descripción, paleta de la temporada, evento actual, promocode y ámbitos de aplicación (launcher/splash, header/footer, iconos/index, hub). No modifica los archivos originales del logo.

### 9.4 Disclaimer estacional

- `SeasonDisclaimer` publica un ítem en el `DisclaimerProvider`/`DisclaimerStack` existente bajo el header, con el mensaje de la temporada (ej. «¡Feliz Navidad!» / «Merry Christmas!»), countdown hasta `endAt` y botones de acción → `/events` (evento) y `/season-pass` (pase). Se muestra una vez por temporada mientras no se cierre; el sistema de disclaimers existente sigue gestionando zoom, globales y locales.

---

## 10. Perfil, logros, notificaciones y leaderboard

### 10.1 Perfil

- `ProfileSeasonSection` en `/profile/[identifier]` (fetch a `GET /api/season/profile/[userId]`) muestra:
  - Temporada activa y título del pase con badge `NUEVO` si aplica.
  - Nivel actual X/100, XP actual y barra de progreso; contadores de pase gratis/premium y eventos completados.
  - Récord histórico (nivel y XP máximos).
  - Saldo actual de la moneda estacional y total ganado.
  - Histórico de monedas por temporada (`season_wallets` con `lifetime_earned > 0`, icono/nombre/color por mes).
- El perfil sigue mostrando el rango/EXP legacy y el inventario (`InventorySection`), que ahora marca con `NUEVO` los objetos obtenidos en los últimos 7 días (`acquired_at`).

### 10.2 Logros (badges)

Sembrados en `badge_definitions` (categoría `Temporada`, `kind='auto'`) con niveles progresivos en `thresholds`/`levels`:

| ID | Nombre | Métrica | Niveles |
|---|---|---|---|
| `season_events` | Eventos de temporada | Eventos completados | 1–12 |
| `season_coins` | Monedas de temporada | `lifetime_earned` acumulado | 100, 500, 1.500, 5.000, 15.000, 50.000 |
| `season_pass_free` | Pase gratis completado | Temporadas con 50 recompensas free | 1–5 |
| `season_pass_premium` | Pase premium completado | Temporadas con 100 recompensas premium | 1, 2, 3, 5, 10 |
| `season_levels` | Niveles de temporada | Suma de niveles de temporada | 10, 50, 100, 300, 600 |

- `refresh_season_badges(p_user)` calcula y actualiza `user_badges`; se invoca al reclamar pase, completar evento, canjear promo, reclamar misiones y desde `refresh_user_badges` (que a su vez se dispara por triggers de perfil, por lo que subir de nivel de temporada actualiza `season_levels`).
- El trigger existente `notify_badge_unlock` notifica los desbloqueos.

### 10.3 Notificaciones

- `ensureSeasonNotifications(userId, season)` inserta de forma idempotente (metadata `season_key` + `season_announcement`) notificaciones `kind='system'` de: nueva temporada (href `/season-pass`), nuevo evento (`/events`), nuevas misiones (`/missions`), promocode (`/events` con `promo_code`) y actualización del sistema (`/changelog`).
- Se ejecuta en `GET /api/notifications` y `GET /api/launcher/notifications`, por lo que web y launcher reciben los mismos avisos sin duplicar. La migración también crea las de la temporada de lanzamiento para todos los perfiles existentes (unión con `auth.users`, excluyendo bots/eliminados).

### 10.4 Leaderboard

- `GET /api/leaderboard` añade a cada entrada `season_xp`, `season_level` (temporada actual desde `season_progress`), `historical_xp`, `historical_level` (perfil) y `current_season_key`; admite orden por `season_xp`, `season_level`, `historical_xp`, `historical_level` además de los campos existentes.
- `/leaderboard` agrega el selector «XP / Level mode» (`Current season` / `Historical (best season)`) que cambia el orden y la columna de XP/nivel mostrada, manteniendo el ranking histórico sin reinicios.

---

## 11. Base de datos y APIs

### 11.1 Migración `20261226000005_muzicmania_season_system.sql`

- `profiles`: `season_decorations boolean NOT NULL DEFAULT true`, `historical_xp int NOT NULL DEFAULT 0`, `historical_level int NOT NULL DEFAULT 0`.
- Tablas nuevas con RLS habilitado, `REVOKE ALL` a `anon/authenticated`, `GRANT SELECT` a `authenticated`, `GRANT ALL` a `service_role` y policy `SELECT` propia `(SELECT auth.uid()) = user_id`:
  - `season_progress (user_id, season_key, xp, level, timestamps)` PK `(user_id, season_key)`.
  - `season_wallets (user_id, season_key, currency_key, balance, lifetime_earned, lifetime_spent, updated_at)` PK compuesta.
  - `season_ledger (id bigserial, user_id, season_key, currency_key, delta, balance_after, reason, reference_type, reference_id, idempotency_key UNIQUE, metadata, created_at)`.
  - `season_pass_claims (user_id, season_key, tier, level, reward, claimed_at)` PK `(user_id, season_key, tier, level)`.
  - `season_event_completions (user_id, season_key, event_key, score, accuracy, rewards, completed_at)` PK `(user_id, season_key)`.
  - `season_promo_redemptions (user_id, season_key, code, rewards, redeemed_at)` PK `(user_id, season_key)`.
  - `season_currencies (month PK, currency_key)` con lectura autenticada.
- Helpers/RPCs:
  - `season_level_for_xp(int)`, `season_apply_xp(uuid,int)`, `award_xp(uuid,int,text,text)` (reemplazado para usar `season_progress` + histórico y mantener `xp_ledger`), `season_wallet_apply(...)`, `season_wallet_convert(uuid,text,int,text)`, `purchase_seasonal_item(uuid,uuid,text)`, `season_claim_pass(...)`, `season_complete_event(...)`, `redeem_season_promo(...)`, `refresh_season_badges(uuid)`, `refresh_user_badges(uuid)` (reemplazado para incluir las de temporada).
  - `task_period` con `monthly`, `record_task_event`/`claim_task` actualizados (filtro `season_month`, `reward_coins`, devolución de `coins`).
  - `submit_game_score_as` reemplazado para enviar el XP de partida a `season_apply_xp` (conserva booster x2, estadísticas y high scores).
  - `fulfill_points_order` ampliado para `season_package`.
  - Secuencia `season_ledger_id_seq`: `GRANT USAGE, SELECT ... TO service_role`.
- Endurecimiento: `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated` y `GRANT EXECUTE ... TO service_role` sobre las funciones mutadoras de temporada, `claim_task`, `record_task_event`, `award_xp`, `season_apply_xp` y `refresh_*_badges`. Las mutaciones solo se invocan desde las API server-side con service role.
- Semillas: 72 artículos estacionales en `shop_items`, 72 misiones en `tasks`, 5 logros en `badge_definitions`, 3 paquetes `season_coins` en `point_packages`, fila del feature flag `season_auto_promocodes`, promo code de la temporada actual y notificaciones iniciales.

### 11.2 Endpoints nuevos

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/season/context` | Temporada activa, upcoming/recent, viewer (progreso, histórico, claims, evento, promo, wallets, premium, decoraciones, completions) y flags. Público; `viewer=null` para invitados. |
| GET | `/api/season/profile/[userId]` | Estadísticas públicas de temporada para el perfil. |
| POST | `/api/season/pass/claim` | Reclamo validado de recompensa del pase (free/premium). |
| POST | `/api/season/event/complete` | Finalización del evento activo (valida score reciente), recompensas aleatorias y replay. |
| POST | `/api/season/promo` | Canje de promocode estacional automático. |
| POST | `/api/season/convert` | Conversión Beatz ↔ moneda estacional idempotente. |
| POST | `/api/season/shop/purchase` | Compra de artículo estacional con moneda de temporada. |

Límites de tasa: `createRateLimiter` en todas las rutas (8–120 req/min según operación).

### 11.3 Endpoints modificados

- `/api/economy/promo`: intercepción de códigos estacionales antes del flujo legacy.
- `/api/economy/tasks`: misiones del mes, monedas, NEW y resumen de temporada.
- `/api/economy/play`: métrica opcional `multiplayer`.
- `/api/shop/items`, `/api/shop/purchase`, `/api/shop/packages`, `/api/economy/me`: catálogo estacional filtrado, campos de temporada/NEW, `kind` de paquetes.
- `/api/payments/invoice`: `product_type='season_package'` y metadata `season_key`.
- `/api/profile/settings`: `season_decorations` en GET/PATCH.
- `/api/leaderboard`: campos y orden actual/histórico.
- `/api/notifications`, `/api/launcher/notifications`: `ensureSeasonNotifications`.
- `/api/scores/submit`: devuelve además `season_key`, `season_xp`, `season_level`, `season_level_percent`, `historical_xp`, `historical_level`.

---

## 12. Validación realizada (26 dic 2026)

- `pnpm --filter muzicmania-website exec tsc --noEmit` y `pnpm --filter @ciszu/ui exec tsc --noEmit`: OK.
- `eslint` sobre archivos nuevos/tocados: sin errores.
- `pnpm build:vinext` de MuzicMania: OK (incluye `/season-pass` y `/events`).
- E2E de API con usuario temporal (script `/tmp/opencode/test-season.mjs`, fuera del repo) y limpieza total: 57/60 checks PASS; los 3 FAIL fueron expectativas del test (nombre de campo `credited` vs `beatz`, nivel esperado desactualizado y artículo ya obtenido por drop aleatorio del evento), confirmados manualmente. Se cubrió: contexto, filtro de tienda, promo válido/expirado/futuro/duplicado/desactivado por flag, XP/histórico, pase free/premium/duplicado/bloqueado/temporada expirada, conversión e idempotencia, score + evento + recompensas + replay, misiones mensuales y reclamo con monedas, compra con monedas y con Beatz, paquetes y `fulfill_points_order`, leaderboard actual/histórico, perfil, notificaciones, badges y contexto de invitado.
- Bug detectado y corregido durante E2E: faltaba `GRANT USAGE, SELECT` en `muzicmania.season_ledger_id_seq` para `service_role`, lo que hacía fallar todas las mutaciones de moneda (promo, pase, conversión, evento, compra, fulfillment). Añadido a la migración y aplicado en caliente; re-ejecución en verde.
- E2E Playwright de UI (Chromium headless): home (panel de evento/promo, logo accessory, capa de decoración), `/season-pass` (100 niveles, reglas), `/events` (actual + próximos + promo), `/library` (niveles de evento bloqueados), `/leaderboard` (selector actual/histórico), `/information` (branding), `/changelog` (banner + promo), `/shop` y flujo de hub (`/play`: START PLAYING → invitado → tutorial → hub, franja de temporada, modal de noticias automático, carrusel, toggle DECOR, botón Noticias y fase Eventos). Con sesión temporal: pase con nivel 3 y 80 monedas, reclamo de recompensa, pestañas de tienda Temporada/Convertir, conversión, paquetes de temporada, perfil con nivel actual/histórico/monedas, misiones estacionales con monedas y toggle de decoraciones en `/settings/profile`. Datos y usuarios temporales eliminados.
- Corrección colateral: `NotificationBell` usaba el mismo nombre de canal Realtime (`notifications-${userId}`) en Navbar y en `SettingsHeader`, provocando un error de Supabase al montar dos campanas y rompiendo `/settings/profile` con sesión; se añadió sufijo único por instancia.

### 12.1 Notas operativas y pendientes

- `next build` legacy sigue fallando por el error preexistente `node:buffer` en `packages/utils/src/emailBranding.ts` (vía `reset-password`); el build operativo es `build:vinext`.
- El launcher (Rust/Tauri) añade `seasonal_decorations` a `DesktopSettings`; no se compiló el instalador NSIS en esta sesión (requiere toolchain Windows/Tauri), el cambio es compatible por `serde(default = "default_true")` y el JS/CSS se validó estáticamente. Pendiente build/release cuando se publique la nueva versión del launcher.
- El nivel 100 en 50 XP/nivel puede alcanzarse rápido con puntuaciones altas; el parámetro `SEASON_LEVEL_XP` en `seasons.ts` centraliza el ajuste futuro.
- `TODO.md` de MuzicMania no existe en el árbol; no se editó ningún TODO (el permiso era solo para añadir al final si existía).
- Los scripts `tools/music-ai/generate-season-events.js` y `scripts/features.mjs`/`test/website/debug/dev_console.ps1` viven en zonas locales/operativas (algunas gitignored por repo-guard); la configuración de temporadas vive en el código versionado.

_Última revisión: 26 dic 2026._ Relacionado: `STORE_ECONOMY_PLAN.md`, `PROJECT_STATE.md`, `PROJECT_HISTORY.md`, `PREMIUM_SUBSCRIPTION_SYSTEM.md` (ciszu), `FEATURE_FLAGS_SYSTEM.md` (ciszu).


## Actualización 28 dic 2026 — presentación de recompensas y flujo anidado

- La pista del pase separa Free/Premium en una leyenda fija a la izquierda (con activación de Premium) en lugar de etiquetar cada tarjeta; las tarjetas muestran el nivel centrado, estado textual e iconos (Reclamado/Disponible/Bloqueado) y una lista ordenada de recompensas con preview de artículos desde `shop_items`.
- Interacción en cascada: pase → nivel → recompensa específica → artículo (`ItemDetailModal` de tienda), con reclamo individual, botones de reclamar todo/solo Free/solo Premium y filtros con icono (disponible, no disponibles, monedas, Beatz, categorías de cosméticos, potenciadores).
- Reclamar recompensas del pase notifica también las recompensas que no son artículos (los artículos los notifica el trigger `user_inventory_notify_granted`), y los artículos obtenidos abren el modal de detalle desde notificaciones web.

## Actualización 28 dic 2026 — overrides de pase, noticias/eventos y misiones filtradas

- **Overrides del pase:** tabla `muzicmania.season_pass_overrides (season_key, tier, level, patch jsonb)` con RLS; `applyPassRewardOverrides()` en `lib/seasons.ts` mezcla monedas/Beatz/XP/artículo/etiquetas y se usa en cliente (`SeasonPassClient`, `SeasonHubPanel`) y servidor (`/api/season/pass/claim`). Editable con `scripts/muzicmania-admin.js pass-set` y desde devcon.
- **Noticias y eventos editables:** `news_items` alimenta slides adicionales del carrusel (`SeasonNewsModal`, con imagen/banner y enlace a changelog); `season_event_overrides` alimenta `/api/season/context` y la sección «Eventos especiales» de `/events`; `/api/season/context` devuelve `news`, `eventOverrides` y `passRewardOverrides` (con ventana starts_at/ends_at y enabled).
- **Misiones:** `tasks` admite `target_user_ids`, `starts_at`, `ends_at`, `reward_item_slug`, `min_level`, `max_level`; `/api/economy/tasks` filtra por usuario, ventana y nivel, y al reclamar otorga el artículo si existe.
- **Invitados:** en `/play` (launcher/móvil o sin sesión) no se muestran pase, eventos, misiones, tienda, inventario, Beatz ni monedas de temporada; el carrusel de noticias de invitado solo conserva actualización, modo teléfono, noticias generales y decoraciones.
- **V3:** changelog `MUZICMANIA V3.0`, roadmap al 19 % y slide de modo teléfono en noticias. Migración local `20261228000007_muzicmania_v3_studio.sql` aplicada en Supabase.

_Última revisión: 28 dic 2026._
