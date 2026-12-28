# COMMUNITY_ALBUMS_SYSTEM — Álbumes y niveles comunitarios de MuzicMania

**Versión:** 1.0.0
**Actualización:** 2026-12-27
**Identificador:** COMMUNITY_ALBUMS_SYSTEM_V1.0.0_2026_12_27_muzicmania
**Definición:** sistema real de álbumes y niveles comunitarios de MuzicMania con audio y portada propios, autoría real, metadatos, licencia, permisos por álbum (`open_public`, `closed_public`, `private`), panel de gestión con modales, editor Rhythmor ampliado, reproducción de audio comunitario y etiqueta exclusiva «Muzicmania oficial» para niveles oficiales.

**Estado (27 dic 2026):** implementado localmente. Migración `20261226000007_muzicmania_community_albums_levels.sql` aplicada en Supabase (tablas `community_albums`, `community_album_members`, columnas nuevas en `custom_levels` y bucket `muzicmania-community`). APIs, editor, panel de álbumes, librería y reproducción ampliados; E2E de API y Playwright de UI verificados en local. Cambios pendientes de commit/push según instrucción del usuario.

---

## 1. Alcance

Antes, `custom_levels` solo guardaba chart/dificultad/BPM/track_id de pistas existentes en `TRACKS_DATA`, sin audio propio, portada, artista, álbum ni licencia. Ahora un nivel comunitario real puede:

- Subir su propio audio (MP3, OGG, OPUS, WAV, M4A o AAC, máximo 25 MB).
- Subir una portada propia (PNG/JPG/WebP, máximo 3 MB).
- Indicar autor/artista real, descripción, BPM, dificultad, chart y metadatos de licencia (`license`, `license_url`, `source_url`, `duration_sec`).
- Pertenecer a **ningún álbum** o a un álbum comunitario propio/abierto/cerrado por invitación.
- Ser editado, publicado, despublicado, archivado y eliminado desde Rhythmor o vía API token con scopes.

Los niveles oficiales siguen usando `custom_levels.official = true` y son los únicos que muestran la etiqueta **«Muzicmania oficial»**. Los niveles comunitarios no llevan tag de oficialidad.

---

## 2. Álbumes comunitarios

### 2.1 Estados

| Visibilidad | Quién ve el álbum | Quién puede añadir niveles |
| --- | --- | --- |
| `open_public` | Todos | Cualquier usuario autenticado |
| `closed_public` | Todos | Creador, staff e invitados (`community_album_members`) |
| `private` | Solo creador (y staff) | Creador y staff; los niveles de un álbum privado quedan ocultos al resto |

Reglas adicionales:

- El creador siempre puede editar/eliminar su álbum y gestionar invitados.
- Staff (`owner`, `admin`, `moderator`, `staff` en `public.user_roles` de `muzicmania` o `muzicmania.profiles.role`) puede gestionar y subir niveles a cualquier álbum.
- Al eliminar un álbum, los niveles asociados quedan con `album_id = NULL` (no se borran).
- Límite de 100 álbumes por usuario.
- Las cuentas bot (`public.user_roles.role = 'bot'`) no pueden crear álbumes, ser invitadas ni subir archivos.

### 2.2 Modelo de datos

Migración `20261226000007_muzicmania_community_albums_levels.sql`:

- `muzicmania.community_albums`: `id`, `user_id`, `name` (1–80), `description` (≤500), `cover_url`, `visibility` (`open_public`/`closed_public`/`private`), `created_at`, `updated_at`.
- `muzicmania.community_album_members`: PK `(album_id, user_id)`, `added_by`, `created_at`.
- `muzicmania.custom_levels` añade: `artist` (default ''), `album_id` FK `community_albums(id) ON DELETE SET NULL`, `audio_url`, `audio_key`, `cover_url`, `source_url`, `license`, `license_url`, `duration_sec` (default 0).
- Índices: `custom_levels_album_idx`, `custom_levels_published_idx`, `community_albums_user_idx`, `community_albums_visibility_idx`, `community_album_members_user_idx`.
- RLS habilitada sin políticas para `anon`/`authenticated`; acceso solo con `service_role` (el servidor valida permisos).

### 2.3 Storage

Bucket público `muzicmania-community`:

- `public = true`, límite 25 MiB.
- MIME permitidos: `audio/mpeg`, `audio/ogg`, `audio/opus`, `audio/wav`, `audio/x-wav`, `audio/mp4`, `audio/m4a`, `audio/aac`, `image/png`, `image/jpeg`, `image/webp`.
- Subida únicamente desde el servidor con `service_role` tras autenticar y validar.
- Rutas: `albums/covers/<uid>/<uuid>.<ext>`, `levels/audio/<uid>/<uuid>.<ext>`, `levels/covers/<uid>/<uuid>.<ext>`.

---

## 3. APIs

### 3.1 `/api/albums`

- `GET`: lista álbumes accesibles; `?mine=1` devuelve propios + invitaciones; `?q=` busca por nombre/descripción; `?visibility=` filtra. Incluye `owner`, `level_count` (publicados), `member_count`, `can_edit`, `can_add`, `is_member`, `is_staff`. Oculta álbumes privados ajenos (salvo staff).
- `POST`: crea álbum autenticado con `name`, `description`, `visibility` (por defecto `closed_public`) y `cover_url` opcional (bucket comunitario o HTTPS). Bloquea cuentas bot.

### 3.2 `/api/albums/[id]`

- `GET`: detalle del álbum, niveles publicados (o todos si el espectador puede editar) y miembros si es gestor. Devuelve `404` si el álbum es privado y el espectador no es creador/staff. Incluye `publisher` y `album` en cada nivel.
- `PATCH`: solo creador/staff. Edita `name`, `description`, `visibility`, `cover_url`.
- `DELETE`: solo creador/staff. Los niveles quedan sin álbum.

### 3.3 `/api/albums/[id]/members`

- `GET`: lista invitados (solo gestor del álbum).
- `POST`: invita por `username` o `user_id`; no permite invitar al creador ni cuentas bot; no duplica.
- `DELETE`: retira invitado por `user_id`.

### 3.4 `/api/community/upload`

`POST` autenticado; `multipart/form-data` con `file`, `kind` (`audio`/`cover`) y `purpose` (`level`/`album`; también por query `?purpose=`). Devuelve `{ success, url, path, kind, purpose, name, size, content_type }`. Valida MIME, tamaño, propósito (`album` solo portada) y cuenta bot. Rate limit 20/min.

### 3.5 `/api/levels` y `/api/levels/[id]`

- `GET /api/levels?scope=public|official|mine|admin`: añade los campos nuevos y `album`/`publisher`; en `public` oculta niveles cuyo álbum sea privado salvo para su dueño/staff; responde `Cache-Control: private, no-store` si hay espectador autenticado para no filtrar niveles privados desde caché compartida.
- `POST /api/levels`: acepta `artist`, `album_id`, `audio_url`, `cover_url`, `source_url`, `license`, `license_url`, `duration_sec`. Reglas:
  - `audio_url` debe pertenecer al bucket comunitario.
  - Si hay `audio_url`, exige `artist` y `license` (`artist_required`, `license_required`).
  - `cover_url` debe ser bucket comunitario o HTTPS; `source_url`/`license_url` HTTPS.
  - `album_id` se valida con `canAddLevelToAlbum` (`album_not_found`, `album_not_allowed`).
  - `official` sigue requiriendo permisos de staff con editor oficial.
- `GET /api/levels/[id]`: verifica visibilidad de álbum privado antes de devolver el nivel (404 para ajenos). Usa `optionalAuthenticate` para rechazar API tokens inválidos/sin scope.
- `PATCH /api/levels/[id]`: permite editar título, descripción, artista, álbum, audio, portada, fuente, licencia, URL de licencia, duración, chart/dificultad/BPM/offset, estado, archivado y (staff) oficial. Valida de nuevo URLs, autor/licencia si hay audio y permiso sobre el álbum destino. Devuelve el nivel con los campos nuevos.
- `DELETE /api/levels/[id]`: sin cambios de permisos; conserva la protección de niveles oficiales para staff.

### 3.6 Scopes de API tokens

Mapeados en `packages/utils/src/apiTokens.ts`:

- `levels:read` / `levels:write` para `/api/levels*`.
- `albums:read` / `albums:write` para `/api/albums*` (incluidos miembros).
- `/api/community/upload`: `albums:write` si `purpose=album`; `levels:write` si `purpose=level`.
- `likes:write` para `/api/levels/[id]/like`, `/api/tracks/like` y `/api/changelogs/likes`.
- Acciones excluidas (jugar, economía, cuenta, staff) siguen denegadas por defecto.

---

## 4. Editor Rhythmor y metadatos

`EditorProjectState` (`src/lib/editor/editorModel.ts`) añade `artist`, `albumId`, `audioUrl`, `coverUrl`, `sourceUrl`, `license`, `licenseUrl`, `durationSec`. Se cargan/guardan en `projectFromLevelDetail`, `createEmptyProject`, `parseProjectFile`, `exportProjectFile`, `buildLevelPayload` y `buildDraftDetail`.

En el panel derecho, pestaña **Proyecto** (y campo de autor también en Inspector):

- **Álbum**: selector con «Sin álbum» y álbumes donde el usuario puede añadir (`can_add` o staff); botón «Actualizar álbumes». Los álbumes se crean/editan en la pestaña **Álbumes** de Rhythmor.
- **Audio propio**: subida desde el editor a `/api/community/upload?purpose=level`; reproduce con `<audio controls>`; mide duración en cliente y actualiza `durationSec`; permite quitarlo y volver a la canción base.
- **Portada**: subida de imagen, vista previa y opción de quitarla.
- **Licencia**: campo obligatorio si hay audio propio, con sugerencias (Original propia, CC0 1.0, CC BY 4.0, CC BY-SA 4.0, CC BY-ND 4.0, Dominio público).
- **URL de fuente** y **URL de licencia** opcionales.
- Aviso explícito de subir solo música libre o propia (sin OST, rips de YouTube ni material con copyright).

Validaciones al guardar: si `audioUrl` existe debe haber `artist` y `license`; el filtro de contenido (NSFW/gore/violencia) sigue aplicando antes de guardar/publicar. El editor reproduce el audio propio si existe (con fallback al audio de la pista base) y usa `durationSec` para timeline y skeleton.

---

## 5. Panel de álbumes y UI Rhythmor

`src/components/play/AlbumPanel.tsx` se muestra en la pestaña **ÁLBUMES** de `LevelStudio`:

- Lista «Mis álbumes / invitaciones» y «Álbumes públicos de la comunidad».
- Tarjetas con portada, dueño, nº de niveles, invitados, estado y descripción.
- Modal de creación/edición: nombre, descripción, visibilidad (`open_public`, `closed_public`, `private` con explicación), portada opcional con subida.
- Modal de detalle: portada, metadatos, lista de niveles (con etiqueta «Muzicmania oficial» solo si `official`), botón «Crear nivel en este álbum» si `can_add`.
- Modal/panel de invitados: invitar por `@usuario`, listar y retirar invitados.
- Botones editar, invitados y eliminar visibles según `can_edit`.

`LevelStudio` además:

- Carga álbumes con `/api/albums` (autenticado si hay sesión) y refresca tras guardar/crear.
- Usa portada propia o del álbum en las tarjetas (`level.cover_url || level.album?.cover_url`).
- Muestra artista real y nombre de álbum en las tarjetas.
- Etiqueta oficial exclusiva «MUZICMANIA OFICIAL» cuando `level.official` es verdadero; los niveles comunitarios no muestran tag de oficialidad.
- Permite crear un nivel preseleccionando el álbum desde el panel de álbumes.

---

## 6. Reproducción y librería

`handleStartCustomLevel` en `src/app/play/page.tsx`:

- Ya no exige que `track_id` exista en `TRACKS_DATA` si el nivel tiene `audio_url`.
- Construye una pista sintética `community_<levelId>` con título, artista real, álbum, portada, duración, BPM y licencia.
- Configura `LoadedLevel` con `files.audio = audio_url || audio base`, `files.banner/disc = cover_url || base`, y `durationSec` propio.
- Muestra portada propia en las distintas vistas del juego usando helpers `coverArtFor`/`discArtFor`/`bannerArtFor` con fallback a la portada oficial.
- Soporta apertura directa desde la librería con `/play?level=<id>`: descarga el nivel público, valida visibilidad y llama al arranque comunitario.

`src/app/library/page.tsx`:

- Añade sección **Niveles comunitarios** con portada, título, artista, álbum, dificultad/BPM y botón «Jugar» (`/play?level=<id>`).
- Los niveles oficiales de `TRACKS_DATA` muestran la etiqueta «Muzicmania oficial»; los comunitarios no.
- Si un nivel comunitario fuese marcado oficial por staff, muestra la etiqueta; el resto no lleva tag.

---

## 7. Licencias y copyright

Regla obligatoria del sistema:

- Solo se permite música **libre o propia**: original del usuario, CC0, CC BY, CC BY-SA, dominio público u otra licencia verificable.
- No se permite subir OSTs, bandas sonoras de juegos/series, rips de YouTube, remixes no autorizados ni canciones comerciales (p. ej. Night of Nights, Bad Apple y similares).
- El campo `license` es obligatorio en niveles con `audio_url`; la API rechaza con `license_required` si falta.
- El editor muestra un aviso de copyright y el campo de URL de licencia/fuente para trazabilidad.
- La carga masiva de catálogos locales debe filtrar estrictamente la licencia antes de subir; los archivos sin licencia verificable no se suben.

---

## 8. Pruebas y operación

Verificado localmente el 27 dic 2026 con Vite dev (`:3004`) y Supabase real:

- Tokens: creación de álbum, subida de portada/audio y creación/edición/publicación de nivel usando `Authorization: Bearer czakm-...` con scopes; rechazo de token limitado/pausado/eliminado; renovación `never` con 2FA; rollback; historial persistente tras borrar.
- Álbumes: `open_public` permite añadir a otro usuario; `closed_public` bloquea hasta invitar por username; `private` oculta álbum y niveles a anónimos y a otros usuarios; staff/creador ven y gestionan.
- Validación de nivel: `license_required` sin licencia; `album_not_allowed` cuando corresponde; edición de metadatos y reasociación de álbum.
- UI Playwright: sección de tokens en `/settings/security` crea token con 2FA y muestra modal de una sola vez; pestaña Álbumes de Rhythmor abre panel, crea álbum y el editor muestra los campos comunitarios.

Migración local aplicada con el helper de SQL; para producción, aplicar `20261226000007_muzicmania_community_albums_levels.sql` en Supabase y verificar bucket/RLS. No commitear/pushear hasta solicitud explícita del usuario.

---

## 9. Archivos clave

- `services/supabase/migrations/20261226000007_muzicmania_community_albums_levels.sql`
- `projects/ciszugames/muzicmania/website/src/lib/communityAlbums.ts` (helpers server-only)
- `projects/ciszugames/muzicmania/website/src/lib/communityTypes.ts` (tipos/etiquetas cliente)
- `projects/ciszugames/muzicmania/website/src/app/api/albums/route.ts`
- `projects/ciszugames/muzicmania/website/src/app/api/albums/[id]/route.ts`
- `projects/ciszugames/muzicmania/website/src/app/api/albums/[id]/members/route.ts`
- `projects/ciszugames/muzicmania/website/src/app/api/community/upload/route.ts`
- `projects/ciszugames/muzicmania/website/src/app/api/levels/route.ts`
- `projects/ciszugames/muzicmania/website/src/app/api/levels/[id]/route.ts`
- `projects/ciszugames/muzicmania/website/src/components/play/AlbumPanel.tsx`
- `projects/ciszugames/muzicmania/website/src/components/play/LevelStudio.tsx`
- `projects/ciszugames/muzicmania/website/src/components/play/editor/LevelEditor.tsx`
- `projects/ciszugames/muzicmania/website/src/components/play/editor/EditorPanel.tsx`
- `projects/ciszugames/muzicmania/website/src/lib/editor/editorModel.ts`
- `projects/ciszugames/muzicmania/website/src/app/play/page.tsx`
- `projects/ciszugames/muzicmania/website/src/app/library/page.tsx`
- `projects/ciszu/docs/documentation/API_TOKENS_SYSTEM.md`

---

## 10. Relacionados

`SEASON_SYSTEM.md` · `TAURI_SYSTEM.md` · `DOCUMENTATION_SYSTEM.md` · `API_TOKENS_SYSTEM.md` · `SECURITY_PROTOCOLS.md` · `MEDIA_FORMATS_SYSTEM.md` · `CONTENT_PROTOCOLS` / `SECURITY_PROTOCOLS.md` (moderación y contenido).

_Última revisión: 27 dic 2026. Implementado y probado localmente; pendiente de commit/push según instrucción del usuario._
