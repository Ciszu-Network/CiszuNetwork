# AGENDA_SYSTEM — Agenda independiente de MuzicMania

**Versión:** 1.0
**Actualización:** 2026-12-31
**Identificador:** AGENDA_SYSTEM_V1.0_2026_12_31
**Definición:** sistema de calendario independiente para los subsistemas de
MuzicMania (temporada, pase, evento y decoración). Cada subsistema tiene su
propia identidad, ventana de tiempo (de segundos a años), recompensas,
contenido y forma de activarse: calendario automático mensual editable o
entradas manuales superpuestas en modo reemplazo o adyacente.

## 1. Por qué existe

El sistema anterior derivaba temporada, pase, evento, moneda, misiones y
decoración de un único `month` (1..12) en `src/lib/seasons.ts`. Eso impedía:

- que un pase dure 15 días y otro pase distinto los otros 15 del mismo mes;
- que la decoración de un mes no coincida con el pase o el evento;
- tener varios eventos, pases o decoraciones simultáneos;
- reemplazar temporalmente un evento por otro (por ejemplo un evento de Lego
  del 2 al 9 de enero) sin tocar el calendario automático;
- editar recompensas, canciones, portadas, colores o nombres por sistema;
- guardar una configuración como plantilla reutilizable o exclusiva de una vez.

La regla de diseño es: **cada sistema es independiente y se autorelaciona solo
cuando el resolver construye la vista compuesta para la web**. Ningún cambio en
un evento obliga a cambiar un pase, una decoración o una temporada.

## 2. Modelo de datos

### 2.1 `muzicmania.agenda_entries` (agenda manual)

Entrada programada con ventana exacta `timestamptz` (precisión de segundos):

- `id uuid` — identificador estable de la entrada.
- `system` — `season | pass | event | decoration`.
- `key` — clave lógica única por sistema (`^[a-z0-9][a-z0-9_.:-]{1,80}$`).
  Para el pase es la clave de progreso/reclamos (`season_progress`,
  `season_pass_claims`, `season_wallets`).
- `title`, `title_es`, `description`, `description_es` — textos bilingües.
- `mode` — `replace` o `adjacent`:
  - `replace`: si hay al menos una entrada activa en modo reemplazo, se
    suprime el calendario automático y las entradas adyacentes de ese sistema.
  - `adjacent`: se suma al calendario automático y a otras adyacentes; permite
    varios eventos, pases o decoraciones activos a la vez.
- `enabled` — activa/desactiva la entrada sin borrarla.
- `starts_at`, `ends_at`, `indefinite` — ventana; `ends_at = NULL` con
  `indefinite = true` significa duración indefinida.
- `priority` — desempate de orden (mayor primero; el calendario automático usa 0).
- `festivity`, `exclusive` — festividad/tipo para plantillas y si la entrada
  es exclusiva de esa vez (no reutilizable automáticamente).
- `save_template` — guarda también el payload en `agenda_templates`.
- `payload jsonb` — configuración propia del sistema. Los campos aceptados
  son parciales de `SeasonConfig` y se aplican en cascada en este orden:
  `season` → `pass` → `event` → `decoration`.
  Campos frecuentes:
  - evento: `track_id`, `cover_url`, `banner_url`, `song` (`trackId`, `title`,
    `description`, `artist`, `bpm`, `bars`, `difficulty`), `eventRewards`
    (`xp`, `beatz`, `coins`, `randomItems`), `items` (slugs u objetos),
    `eventTitle`, `colors`.
  - pase: `name`, `tagline`, `colors`, `currency`, `items`,
    `passRewardOverrides` (`[{tier, level, patch}]`), `passTitle`,
    `promoPrefix`, `promoRewards`, `missions`.
  - decoración: `decorations` (`kind`, `symbols`, `label`, `description`,
    `logoAccessory`, `logoAccessoryLabel`) o los campos directos, `colors`.
  - temporada: `name`, `tagline`, `slug`, `colors`, `currency`,
    `promoPrefix`, `promoRewards`, `missions`, `items`.

### 2.2 `muzicmania.agenda_auto_overrides` (calendario automático editable)

El calendario mensual histórico de 12 festividades sigue siendo la base
automática. Cada fila permite editar o desactivar un sistema para un mes
concreto (`year`) o para todos los años (`year = NULL`):

- `system`, `month`, `year` (nullable), `enabled`.
- `starts_at`, `ends_at`, `indefinite` — recortan o extienden la ventana del
  sistema automático (por ejemplo pase de Navidad solo del 1 al 15 de diciembre).
- `patch jsonb` — parche que se fusiona en la configuración automática del mes.
- Índice único por `(COALESCE(year, 0), month, system)`.

### 2.3 `muzicmania.agenda_templates` (plantillas)

Guarda configuraciones reutilizables por `system` y `key`:

- `name`, `festivity`, `exclusive`, `payload`.
- `exclusive = true` marca la plantilla como de una sola vez; el operador
  decide si la vuelve a aplicar manualmente o no.
- Un pase puede guardar sus overrides de recompensa como parte de la plantilla
  (`pass-set --save-template --festivity navidad`).

### 2.4 Preferencias del usuario

`muzicmania.profiles.agenda_preferences jsonb` guarda:

```json
{ "disabled_ids": ["auto:decoration:2026-12"], "disabled_systems": [] }
```

El resolver filtra las entradas desactivadas para el usuario. En `/events` el
panel de agenda permite ocultar/activar eventos y decoraciones activos. El
toggle global `season_decorations` se conserva para apagar todas las
decoraciones.

## 3. Resolución

`src/lib/agenda.ts` contiene los tipos y helpers compartidos.
`src/lib/agendaServer.ts` es el resolver server-only:

1. Carga `agenda_entries`, `agenda_auto_overrides` y las preferencias.
2. Construye la entrada automática del mes actual para cada sistema (y las de
   los próximos 6 meses para el calendario futuro). Aplica `enabled`, ventana y
   `patch`.
3. Filtra las entradas manuales activas (`starts_at <= now <= ends_at`).
4. Por sistema:
   - si hay entradas manuales activas en `replace`, usa solo esas;
   - si no, usa la automática + las manuales `adjacent`.
   Ordena por origen manual, prioridad y fecha de inicio, y luego excluye las
   deshabilitadas por el usuario (`available` conserva las deshabilitadas para
   la UI de toggles).
5. Construye el `SeasonContextResponse`:
   - `season`: vista compuesta compatible con la web actual (aplica los
     payloads `season`, `pass`, `event`, `decoration` en ese orden).
   - `agenda`: `{ now, active, available, upcoming, preferences }` con las
     listas independientes por sistema y el calendario futuro.
   - `seasonKey`: clave del pase activo; `eventKey`: clave del evento activo.
   - `passStartMs/passEndMs`, `eventStartMs/eventEndMs`,
     `decorationStartMs/decorationEndMs` y `eventCoverUrl/eventBannerUrl` para
     que cada vista use su propia ventana y portada.
   - `passRewardOverrides`: overrides del pase del payload activo más los de
     `season_pass_overrides` para la clave del pase.

## 4. Integración con la base de datos

La migración `20261231000004_muzicmania_agenda_system.sql` añade las tablas
anteriores, `profiles.agenda_preferences`, IDs uuid estables a
`season_currencies`, y desacopla las RPC del mes calendario:

- `agenda_active_key(system, now)` y `agenda_active_pass_key(now)`: resuelven
  la clave activa; si no hay pase manual activo, caen a `YYYY-MM`.
- `season_apply_xp`, `award_xp`, `season_wallet_apply`,
  `season_wallet_convert` y `purchase_seasonal_item` usan la clave activa.
- `season_claim_pass`, `season_complete_event` y `redeem_season_promo`
  validan la clave activa del pase.
- `season_event_completions` tiene PK compuesta
  `(user_id, season_key, event_key)` para permitir varios eventos simultáneos.

## 5. Devcon (MuzicMania Studio)

Todas las opciones están en `scripts/muzicmania-admin.js` y en el menú
interactivo de `test/website/debug/dev_console.ps1`.

### 5.1 Agenda manual

```bash
# Evento Lego del 2 al 9 de enero, adyacente (no reemplaza el automático)
node scripts/muzicmania-admin.js agenda-create \
  --system event --key lego_2027 --title "Lego Party" --title-es "Fiesta Lego" \
  --description "Evento especial de Lego" --mode adjacent \
  --starts-at 2027-01-02T00:00:00Z --ends-at 2027-01-09T23:59:59Z \
  --priority 150 --festivity lego --track event_christmas \
  --cover https://cdn.example/lego-cover.png --banner https://cdn.example/lego-banner.png \
  --xp 300 --beatz 50 --coins 80 --random-items 2 \
  --items title_christmas_a,frame_christmas_a \
  --primary "#00d4ff" --secondary "#ff33cc"

# Reemplazar la decoración de Halloween por fantasmas todo el mes
node scripts/muzicmania-admin.js agenda-create \
  --system decoration --key deco_halloween_ghosts --title "Fantasmas" \
  --mode replace --starts-at 2026-10-01T00:00:00Z --ends-at 2026-11-01T00:00:00Z \
  --kind bats --symbols "👻,🎃,🕷️,🕸️,✦" \
  --deco-label-es "Fantasmas y calabazas" --deco-description-es "Fantasmas en lugar de murciélagos" \
  --primary "#b794f4" --accent "#facc15"

node scripts/muzicmania-admin.js agenda-list
node scripts/muzicmania-admin.js agenda-active
node scripts/muzicmania-admin.js agenda-toggle <uuid|system:key> --enabled false
node scripts/muzicmania-admin.js agenda-remove <uuid|system:key>
```

### 5.2 Calendario automático editable

```bash
node scripts/muzicmania-admin.js agenda-auto-list
# Desactivar el evento automático de enero 2030
node scripts/muzicmania-admin.js agenda-auto-set --year 2030 --month 1 --system event --enabled false
# Recortar el pase automático de Navidad 2027 al 1–15 de diciembre
node scripts/muzicmania-admin.js agenda-auto-set --year 2027 --month 12 --system pass \
  --starts-at 2027-12-01T00:00:00Z --ends-at 2027-12-15T23:59:59Z
# Editar el nombre/colores del evento automático de marzo para todos los años
node scripts/muzicmania-admin.js agenda-auto-set --month 3 --system event \
  --patch '{"name":{"en":"Spring Special","es":"Especial Primavera"}}'
node scripts/muzicmania-admin.js agenda-auto-remove <uuid>
```

### 5.3 Plantillas, pase y retro-recompensas

```bash
node scripts/muzicmania-admin.js agenda-template-list
node scripts/muzicmania-admin.js template-save --system pass --key pass_navidad \
  --name "Pase de Navidad" --festivity christmas \
  --payload '{"passRewardOverrides":[{"tier":"premium","level":50,"patch":{"item_slug":"frame_christmas_a"}}]}'
node scripts/muzicmania-admin.js template-apply --system pass --key pass_navidad \
  --new-key navidad_2027 --mode replace --starts-at 2027-12-01T00:00:00Z --ends-at 2027-12-16T00:00:00Z

# Editar recompensa de nivel 50 y guardar como plantilla de Navidad
node scripts/muzicmania-admin.js pass-set --season-key 2026-12 --tier premium --level 50 \
  --item frame_christmas_a --label-es "Marco Nuevo" --save-template --festivity christmas

# Dar el nuevo ítem a quienes reclamaron o alcanzaron el nivel y opcionalmente quitar el viejo
node scripts/muzicmania-admin.js pass-retro --season-key 2026-12 --tier premium --level 50 \
  --item frame_christmas_b --remove-old frame_christmas_a --audience claimed --dry-run
```

### 5.4 IDs y conversiones masivas

`item-list` muestra `id`, `slug` y toda la metadata (incluidos ocultos con
`--all`). `item-find` resuelve por UUID, slug o nombre en `shop_items`,
`skin_packages`, `point_packages` y `season_currencies`.

```bash
node scripts/muzicmania-admin.js item-find frame_christmas_a
node scripts/muzicmania-admin.js grant-item @usuario <uuid|slug|nombre>
node scripts/muzicmania-admin.js item-convert --from frame_christmas_a --to frame_christmas_b --dry-run
node scripts/muzicmania-admin.js item-convert --from frame_christmas_a --to frame_christmas_b
node scripts/muzicmania-admin.js item-refund --from <item-retirado> --to <item-entregado>
```

`item-convert`/`item-refund` reemplaza todas las copias en `user_inventory`
(mantiene cantidad y slot equipado, suma si el usuario ya tenía el destino) y
elimina el origen salvo `--keep-old`. Acepta `--user <uuid|@usuario>` para una
sola cuenta y `--dry-run` para previsualizar.

## 6. UI y panel de eventos futuros

- `/events` muestra el panel **Agenda MuzicMania** con entradas activas por
  sistema, botón de jugar evento, toggles de ocultar/activar para el usuario,
  y un calendario desplegable con entradas activas y futuras (sistema, modo,
  origen automático/manual, festividad, exclusivo y fecha UTC con segundos).
- `SeasonDecorations` pinta una capa por cada decoración activa (además de la
  primaria), permitiendo varias decoraciones adyacentes a la vez.
- `/season-pass`, `/events`, home, hub y notificaciones usan la ventana del
  sistema correspondiente cuando existe.
- Las tarjetas de tienda e inventario muestran el **ID** cuando el modo debug
  tiene activado **Mostrar IDs**, y el menú de 3 puntos incluye **Copiar ID**.
  Los paquetes de Beatz/monedas muestran y copian su ID propio.

## 7. Ejemplos de combinaciones válidas

- Pase de Navidad del 1 al 15 de diciembre + pase de Halloween del 16 al 31 +
  decoración de San Valentín durante todo diciembre: tres entradas manuales
  independientes con sus propias claves y ventanas.
- 4 eventos simultáneos, 2 pases y 3 decoraciones en la misma semana: todas las
  entradas en modo `adjacent`; la UI muestra cada una y el usuario puede
  ocultar las que no quiera.
- Un evento de Lego del 2 al 9 de enero: `mode: adjacent` si debe coexistir con
  el evento automático, o `mode: replace` si debe sustituirlo por completo.
- Cambiar solo la decoración de Halloween por fantasmas: entrada `decoration`
  en `replace` durante octubre; el resto de sistemas sigue automático.

## 8. Reglas de seguridad y consistencia

- Las tablas nuevas tienen RLS habilitado; solo `service_role` escribe. El
  cliente recibe la agenda resuelta por `/api/season/context`.
- Las ventanas usan UTC (`timestamptz`) y se muestran con segundos.
- Borrar o desactivar una entrada no rompe el calendario automático: el
  resolver vuelve a la base del mes.
- Los pagos/reclamos de pase usan la clave activa de la agenda y no el mes
  calendario; las claves de agenda deben cumplir el formato seguro.
- Los cambios de recompensa retroactivos son explícitos (`pass-retro`) y
  admiten `--dry-run`; las conversiones masivas también.

_Última revisión: 31 dic 2026._ Relacionado: `SEASON_SYSTEM.md`, `DEV_CONSOLE_SYSTEM.md`, `STORE_ECONOMY_PLAN.md`, `PROJECTS_SYSTEM.md`.
