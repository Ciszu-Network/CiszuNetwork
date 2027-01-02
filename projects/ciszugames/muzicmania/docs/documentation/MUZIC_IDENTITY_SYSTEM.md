# MUZIC_IDENTITY_SYSTEM — Terminología, moneda e identidad de MuzicMania

**Versión:** 1.0.0
**Actualización:** 2027-01-02
**Identificador:** MUZIC_IDENTITY_SYSTEM_V1.0.0_2027_01_02_ciszunetwork
**Definición:** términos oficiales de MuzicMania, moneda Beatz, tienda Twangies, temas, rangos, dificultades y reglas de uso en web, juego y launcher.

---

## 1. Principio

MuzicMania no usa vocabulario genérico de videojuego: cada concepto tiene un nombre musical propio. Estos nombres son **identidad de marca** y deben mantenerse en la interfaz, la documentación y los textos legales. La fuente de verdad en código es `projects/ciszugames/muzicmania/website/src/lib/muzicTerms.ts`.

Reglas:

1. No traducir los nombres propios (Beatz, Twangies, Melodevyl, Ivoryexps, VibeWave, Stave, Chanson Dirge, Hymn Chant).
2. Los identificadores internos (tablas, columnas, slugs, rutas) no se renombran: solo la capa visible.
3. Si un término nuevo reemplaza a otro, actualizar la web, el juego, el launcher y esta documentación en el mismo cambio.

## 2. Economía: Beatz y Twangies

- **Beatz** es la moneda de MuzicMania. Se representa con una **gema morada en forma de nota musical** con brillos rosas.
- **Beat Coin** es la moneda física de la tienda para paquetes pequeños y recompensas.
- **Beat Bill** es el billete para paquetes grandes.
- **Twangies** es la tienda de MuzicMania. Nombre visible completo: **Twangies · MuzicMania Shop**.
- Ruta web: `/shop`. En el juego se abre como pestaña **TWANGIES**.
- El botón **+** del saldo lleva a `/shop` en la web y a la tienda interna cuando se está dentro del juego.
- Los Beatz no son dinero real, no se convierten ni se retiran. Las compras requieren sesión, edad verificada y proveedor habilitado.

Componentes: `components/icons/MuzicBrandIcons.tsx` (`BeatzIcon`, `BeatCoinIcon`, `BeatBillIcon`). El SVG oficial vive en `content/icons/beatz/beatz-gem.svg`.

## 3. Progresión: Ivoryexps y rangos

- **Ivoryexps** sustituye a “XP” en la interfaz. Icono: icosaedro amarillo con brillos blancos y **EXP** en el centro.
- Los rangos van del **1 al 100** y llevan nombres de instrumentos y voces.
- El rango **100 es Piano**.
- La progresión empieza por la voz y la percusión y termina en el teclado: A cappella, Baton, Percussion, Soprano, Alto, Tenor, Baritone, Bass, Mezzo, Countertenor, Choir, Ensemble, Quartet, Quintet, Octet, Orchestra, Chamber, Symphony, Philharmonic, Concertmaster, Maestro, Virtuoso, Soloist, Aria, Bel Canto, Coloratura, Falsetto, Vibrato, Legato, Staccato, Crescendo, Diminuendo, Fermata, Cadenza, Overture, Prelude, Etude, Nocturne, Ballad, Anthem, Hymn, Dirge, Requiem, Serenade, Sonata, Concerto, Fugue, Canon, Rondo, Waltz, Mazurka, Polka, Tango, Bolero, Salsa, Bossa Nova, Swing, Blues, Jazz, Ragtime, Gospel, Soul, Funk, Disco, Techno, Trance, House, Dubstep, Lo-fi, Chiptune, Acoustic, Electric, Analog, Digital, Synth, Sampler, Sequencer, Mixer, Turntable, Theremin, Glass Harmonica, Waterphone, Hang, Kalimba, Mbira, Marimba, Vibraphone, Glockenspiel, Celesta, Xylophone, Timpani, Snare, Bass Drum, Cymbals, Gong, Tambourine, Harpsichord, Organ, Accordion, Piano.
- `lib/ranks.ts` genera los 100 rangos a partir de esa lista y aplica una paleta por decena.

## 4. Juego

| Término | Significado | Sustituye a |
| --- | --- | --- |
| **Melodevyl** | Nivel/canción jugable | “nivel” |
| **Albumony** | Álbum o colección de Melodevyls | “álbum” |
| **Partitura** | Score final de la partida | “score” / “puntuación final” |
| **Rhythmor** | Editor de Melodevyls | “editor de niveles” |
| **Tempo** | Tiempo restante para terminar el Melodevyl | “tiempo” |
| **Measure** | Velocidad a la que caen las flechas (BPS) | “BPS” / “notas por segundo” |
| **Arrows Scale** | Cantidad de flechas de un Melodevyl | “notas” / “flechas” |
| **Stave** | Miembro genérico del staff (pentagrama) | “staff” genérico |
| **Timbre** | Campana de notificaciones | “notificaciones” |

La interfaz puede seguir usando “staff” para roles concretos (owner/admin/mod) cuando hable de permisos; **Stave** es el nombre genérico de la persona.

## 5. Comunidad

- **VibeWave** es la red completa de MuzicMania: amigos, staff, jugadores y creadores en un solo ecosistema social. Sustituye a “Social” en la interfaz.
- La campana de notificaciones se llama **Timbre**.
- El dock de staff se llama **Panel Stave** y es arrastrable.

## 6. Temas (solo MuzicMania)

| Modo | Nombre oficial | Etiqueta visible |
| --- | --- | --- |
| Oscuro | **Chanson Dirge** | `Chanson Dirge (dark)` |
| Claro | **Hymn Chant** | `Hymn Chant (light)` |

Se aplica en el menú del header, el juego, el launcher y sus notificaciones. `MUZIC_THEMES` centraliza los nombres.

## 7. Dificultades

| Nombre | Dificultad entre paréntesis |
| --- | --- |
| Acoustics | Fácil |
| Tuning | Normal |
| Chorus | Difícil |
| Convert | Muy difícil |
| Symphony | Experto |

Los valores internos de los charts siguen siendo `Easy/Normal/Hard/Expert`; `difficultyLabel()` los presenta con los nombres oficiales.

## 8. Dónde se implementa

- `lib/muzicTerms.ts`: términos, dificultades, temas y 100 rangos.
- `lib/ranks.ts`: rangos de cuenta y progreso.
- `components/icons/MuzicBrandIcons.tsx`: Beatz, Beat Coin, Beat Bill, Ivoryexps.
- `app/shop/page.tsx`: Twangies.
- `app/glossary/page.tsx`: glosario público.
- `components/shop/StorePanel.tsx`: tienda compartida web/juego.
- `launcher.js`, `index.html`, `local/index.html`: temas, Timbre y login.
- `lib/i18n.ts`: etiquetas de tema, Partitura, Measure, Timbre.

## 9. Reglas de contenido

1. No usar “MZP” ni “MuziPoints” en la interfaz: siempre **Beatz**.
2. No usar “XP” en la interfaz: siempre **Ivoryexps**.
3. No usar “score” en la interfaz: **Partitura**.
4. No usar “BPS” en la interfaz: **Measure**.
5. No usar “notas” para la cantidad total del nivel: **Arrows Scale**.
6. Los nombres propios no se traducen; las dificultades sí llevan su paréntesis.

## 10. Estado

- Identidad vectorial creada (la generación por IA falló por clave inválida; el SVG oficial es la fuente).
- Tienda web `/shop` y tienda interna comparten `StorePanel`.
- Pendiente: sustituir los textos históricos de changelog que mencionan nombres antiguos y ampliar la tienda con pasarelas cuando se habiliten.

_Última revisión: 12 dic 2026. Relacionados: `STORE_ECONOMY_PLAN.md`, `STORE_ECONOMY_PHASE1_IMPLEMENTATION_PLAN.md`, `FRONTEND_SYSTEM.md`._

_Última revisión: 2027-01-02._
