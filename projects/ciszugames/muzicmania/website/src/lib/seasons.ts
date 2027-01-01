/**
 * Sistema de temporadas mensuales de MuzicMania (12 temporadas, 1 por mes).
 *
 * Reglas:
 * - Cada temporada empieza el día 1 a las 00:00:00 UTC y termina el último
 *   día del mes a las 23:59:59.999 UTC. El servidor y el cliente derivan la
 *   temporada de la fecha UTC, así que el cambio de mes es automático.
 * - El pase (gratis y premium) se reinicia cada mes: nivel 0..100, XP actual
 *   de la temporada. El nivel histórico se conserva en la cuenta.
 * - Cada temporada tiene 1 evento de una sola canción, moneda propia,
 *   decoración, promo code automático (prefijo + año) y 6 artículos exclusivos.
 * - El texto base está en inglés (`en`) y traducido al español (`es`); los
 *   helpers aceptan cualquier código de idioma y caen a inglés.
 */

export type LocalizedText = { en: string; es: string };

export type SeasonId =
  | 'new_year' | 'valentine' | 'spring' | 'easter' | 'flowers' | 'summer'
  | 'beach' | 'festival' | 'school' | 'halloween' | 'autumn' | 'christmas';

export type SeasonLang = 'en' | 'es' | 'pt' | 'fr' | 'de' | 'it' | 'ja' | 'ko' | 'zh' | 'ru' | 'ar' | 'hi';

export interface SeasonCurrencyConfig {
  key: string;
  name: LocalizedText;
  short: LocalizedText;
  icon: string;
  color: string;
  color2: string;
  gradient: string;
  /** Coste en Beatz de comprar 1 moneda de temporada. */
  buyRateBeatz: number;
  /** Beatz que se reciben al vender 1 moneda de temporada. */
  sellRateBeatz: number;
}

export interface SeasonDecorConfig {
  kind: 'snow' | 'hearts' | 'petals' | 'eggs' | 'flowers' | 'sun' | 'shells' | 'confetti' | 'leaves' | 'bats' | 'ghosts' | 'autumn' | 'snow';
  symbols: string[];
  label: LocalizedText;
  description: LocalizedText;
  logoAccessory: 'santa_hat' | 'hearts' | 'flower' | 'bunny_ears' | 'blossom' | 'sun' | 'seashell' | 'confetti' | 'pencil' | 'bat' | 'leaf' | 'snowflake';
  logoAccessoryLabel: LocalizedText;
}

export interface SeasonItemConfig {
  assetKey: string;
  slug: string;
  name: LocalizedText;
  description: LocalizedText;
  category: 'profile_frame' | 'title' | 'arrow_skin' | 'particle_skin';
  rarity: 'rare' | 'epic' | 'legendary';
  acquisition: 'pass_free' | 'pass_premium';
  /** Nivel fijo del pase donde se obtiene. */
  passLevel: number;
  /** Precio en Beatz (más caro que la moneda de temporada). */
  priceBeatz: number;
  /** Precio en moneda de temporada. */
  priceCoins: number;
}

export interface SeasonSongConfig {
  trackId: string;
  title: LocalizedText;
  artist: string;
  bpm: number;
  bars: number;
  difficulty: 'Easy' | 'Normal' | 'Hard' | 'Convert' | 'Expert' | 'Unclassified';
  description: LocalizedText;
}

export interface SeasonConfig {
  id: SeasonId;
  month: number;
  slug: string;
  name: LocalizedText;
  tagline: LocalizedText;
  currency: SeasonCurrencyConfig;
  colors: { primary: string; secondary: string; accent: string; background: string; gradient: string; text: string };
  promoPrefix: string;
  promoRewards: { xp: number; beatz: number; coins: number };
  eventRewards: { xp: number; beatz: number; coins: number; randomItems: number };
  song: SeasonSongConfig;
  decorations: SeasonDecorConfig;
  disclaimer: { title: LocalizedText; body: LocalizedText; cta: LocalizedText };
  items: SeasonItemConfig[];
  /** Claves de misión específicas de la temporada (se generan por mes). */
  missions: SeasonMissionConfig[];
}

export interface SeasonMissionConfig {
  key?: string;
  cadence: 'daily' | 'weekly' | 'monthly';
  metric: string;
  target: number;
  title: LocalizedText;
  description: LocalizedText;
  points: number;
  xp: number;
  coins: number;
}

export interface ActiveSeason extends SeasonConfig {
  year: number;
  seasonKey: string; // YYYY-MM
  eventKey: string; // event_<slug>_<year>
  promoCode: string;
  startAt: string;
  endAt: string;
  startMs: number;
  endMs: number;
  eventTitle: LocalizedText;
  passTitle: LocalizedText;
  /** Portada/banner del evento activo (agenda/manual o config). */
  eventCoverUrl?: string | null;
  eventBannerUrl?: string | null;
  /** Ventanas independientes por sistema (agenda). */
  passStartMs?: number;
  passEndMs?: number;
  eventStartMs?: number;
  eventEndMs?: number;
  decorationStartMs?: number;
  decorationEndMs?: number;
}

export const SEASON_LEVEL_XP = 50;
export const PASS_MAX_LEVEL = 100;
/** Día de lanzamiento del sistema de temporadas (para etiquetas NEW del primer mes). */
export const SEASON_SYSTEM_LAUNCH_MS = Date.UTC(2026, 11, 26, 0, 0, 0);

export const SEASON_NEW_WINDOWS = {
  storeItemDays: 14,
  eventDays: 10,
  missionDays: 7,
  inventoryDays: 7,
  passDays: 10,
} as const;

export function localized(text: LocalizedText | string | null | undefined, lang?: string | null): string {
  if (!text) return '';
  if (typeof text === 'string') return text;
  const normalized = String(lang ?? 'en').toLowerCase();
  if (normalized.startsWith('es')) return text.es || text.en;
  return text.en;
}

/** Mapea el idioma de la app (es-latam/en-us/...) al idioma base de temporada. */
export function seasonLangFromApp(lang?: string | null): SeasonLang {
  const raw = String(lang ?? 'en').toLowerCase();
  const short = raw.split('-')[0];
  return (['en', 'es', 'pt', 'fr', 'de', 'it', 'ja', 'ko', 'zh', 'ru', 'ar', 'hi'] as SeasonLang[]).includes(short as SeasonLang)
    ? (short as SeasonLang)
    : 'en';
}

const t = (en: string, es: string): LocalizedText => ({ en, es });

function itemDefs(input: {
  slugPrefix: string;
  frameAName: [string, string];
  frameBName: [string, string];
  titleAName: [string, string];
  titleBName: [string, string];
  arrowName: [string, string];
  particleName: [string, string];
  colors: string[];
  priceBase: number;
  coinBase: number;
}): SeasonItemConfig[] {
  const [c1, c2, c3 = c2] = input.colors;
  const palette = input.colors.join(', ');
  const items: SeasonItemConfig[] = [
    {
      assetKey: `frame_${input.slugPrefix}_a`,
      slug: `frame_${input.slugPrefix}_a`,
      name: t(input.frameAName[0], input.frameAName[1]),
      description: t(`Seasonal profile frame (${palette}).`, `Marco de perfil de temporada (${palette}).`),
      category: 'profile_frame',
      rarity: 'epic',
      acquisition: 'pass_premium',
      passLevel: 15,
      priceBeatz: input.priceBase + 900,
      priceCoins: input.coinBase + 80,
    },
    {
      assetKey: `frame_${input.slugPrefix}_b`,
      slug: `frame_${input.slugPrefix}_b`,
      name: t(input.frameBName[0], input.frameBName[1]),
      description: t(`Legendary animated frame for the season (${palette}).`, `Marco animado legendario de la temporada (${palette}).`),
      category: 'profile_frame',
      rarity: 'legendary',
      acquisition: 'pass_premium',
      passLevel: 85,
      priceBeatz: input.priceBase + 2000,
      priceCoins: input.coinBase + 190,
    },
    {
      assetKey: `title_${input.slugPrefix}_a`,
      slug: `title_${input.slugPrefix}_a`,
      name: t(input.titleAName[0], input.titleAName[1]),
      description: t('Seasonal profile title available on the free pass track.', 'Título de perfil de temporada disponible en el pase gratis.'),
      category: 'title',
      rarity: 'rare',
      acquisition: 'pass_free',
      passLevel: 40,
      priceBeatz: input.priceBase + 500,
      priceCoins: input.coinBase + 45,
    },
    {
      assetKey: `title_${input.slugPrefix}_b`,
      slug: `title_${input.slugPrefix}_b`,
      name: t(input.titleBName[0], input.titleBName[1]),
      description: t('Premium seasonal profile title with exclusive glow.', 'Título de perfil premium de temporada con brillo exclusivo.'),
      category: 'title',
      rarity: 'legendary',
      acquisition: 'pass_premium',
      passLevel: 60,
      priceBeatz: input.priceBase + 1500,
      priceCoins: input.coinBase + 140,
    },
    {
      assetKey: `arrow_${input.slugPrefix}`,
      slug: `arrow_${input.slugPrefix}`,
      name: t(input.arrowName[0], input.arrowName[1]),
      description: t('Seasonal arrow skin with its own glow and trail.', 'Skin de flechas de temporada con brillo y estela propios.'),
      category: 'arrow_skin',
      rarity: 'epic',
      acquisition: 'pass_free',
      passLevel: 80,
      priceBeatz: input.priceBase + 800,
      priceCoins: input.coinBase + 70,
    },
    {
      assetKey: `particle_${input.slugPrefix}`,
      slug: `particle_${input.slugPrefix}`,
      name: t(input.particleName[0], input.particleName[1]),
      description: t('Seasonal particle burst for every hit.', 'Estallido de partículas de temporada en cada acierto.'),
      category: 'particle_skin',
      rarity: 'rare',
      acquisition: 'pass_premium',
      passLevel: 35,
      priceBeatz: input.priceBase + 600,
      priceCoins: input.coinBase + 55,
    },
  ];
  return items.sort((a, b) => a.passLevel - b.passLevel);
}

function missionsFor(month: number, name: LocalizedText): SeasonMissionConfig[] {
  const prefix = `s${String(month).padStart(2, '0')}`;
  return [
    {
      key: `${prefix}_daily_play`, cadence: 'daily', metric: 'play_song', target: 2,
      title: t('Season warm-up', 'Calentamiento de temporada'),
      description: t(`Play 2 songs during ${name.en}.`, `Juega 2 canciones durante ${name.es}.`),
      points: 20, xp: 15, coins: 12,
    },
    {
      key: `${prefix}_weekly_play`, cadence: 'weekly', metric: 'play_song', target: 5,
      title: t('Weekly rhythm', 'Ritmo semanal'),
      description: t(`Play 5 songs during ${name.en}.`, `Juega 5 canciones durante ${name.es}.`),
      points: 60, xp: 40, coins: 30,
    },
    {
      key: `${prefix}_weekly_multiplayer`, cadence: 'weekly', metric: 'multiplayer', target: 2,
      title: t('Season rivals', 'Rivales de temporada'),
      description: t(`Play 2 multiplayer matches during ${name.en}.`, `Juega 2 partidas multijugador durante ${name.es}.`),
      points: 60, xp: 35, coins: 25,
    },
    {
      key: `${prefix}_monthly_event`, cadence: 'monthly', metric: 'complete_event', target: 1,
      title: t(`Complete the ${name.en} event`, `Completa el evento de ${name.es}`),
      description: t(`Finish the seasonal event level once during ${name.en}.`, `Termina el nivel del evento de temporada una vez durante ${name.es}.`),
      points: 150, xp: 150, coins: 80,
    },
    {
      key: `${prefix}_monthly_play`, cadence: 'monthly', metric: 'play_song', target: 15,
      title: t('Monthly marathon', 'Maratón mensual'),
      description: t(`Play 15 songs during ${name.en}.`, `Juega 15 canciones durante ${name.es}.`),
      points: 250, xp: 200, coins: 100,
    },
    {
      key: `${prefix}_monthly_pass`, cadence: 'monthly', metric: 'claim_pass_reward', target: 5,
      title: t('Pass collector', 'Coleccionista del pase'),
      description: t(`Claim 5 pass rewards during ${name.en}.`, `Reclama 5 recompensas del pase durante ${name.es}.`),
      points: 120, xp: 80, coins: 50,
    },
  ];
}

function mkItems(month: number, slug: string, name: [string, string], colors: string[], base: number, frameA: [string, string], frameB: [string, string], titleA: [string, string], titleB: [string, string], arrow: [string, string], particle: [string, string]): SeasonItemConfig[] {
  return itemDefs({
    slugPrefix: slug,
    frameAName: frameA, frameBName: frameB, titleAName: titleA, titleBName: titleB, arrowName: arrow, particleName: particle,
    colors, priceBase: base, coinBase: 50 + month * 5,
  });
}

export const SEASON_CONFIGS: SeasonConfig[] = [
  {
    id: 'new_year', month: 1, slug: 'new_year',
    name: t('New Year', 'Año Nuevo'),
    tagline: t('A new year, a new rhythm. Ring every bell.', 'Un año nuevo, un nuevo ritmo. Toca cada campanada.'),
    currency: { key: 'campanadas', name: t('Bells', 'Campanadas'), short: t('Bells', 'Campanadas'), icon: 'bell', color: '#facc15', color2: '#38bdf8', gradient: 'from-yellow-300 via-amber-400 to-sky-400', buyRateBeatz: 5, sellRateBeatz: 2 },
    colors: { primary: '#facc15', secondary: '#38bdf8', accent: '#f472b6', background: '#0a0f24', gradient: 'from-yellow-300 via-sky-400 to-fuchsia-400', text: '#fef9c3' },
    promoPrefix: 'NEWYEAR', promoRewards: { xp: 120, beatz: 150, coins: 60 },
    eventRewards: { xp: 220, beatz: 100, coins: 120, randomItems: 2 },
    song: { trackId: 'event_new_year', title: t('Golden Midnight', 'Medianoche Dorada'), artist: 'MuzicMania', bpm: 118, bars: 24, difficulty: 'Normal', description: t('Fireworks, bells and a bright synth anthem for the first night of the year.', 'Fuegos artificiales, campanadas y un brillante himno synth para la primera noche del año.') },
    decorations: { kind: 'snow', symbols: ['✦', '✧', '⋆', '✺', '🎆'], label: t('New Year sparkles', 'Destellos de Año Nuevo'), description: t('Fireworks, gold sparkles and clock motifs across the site.', 'Fuegos artificiales, destellos dorados y motivos de reloj por todo el sitio.'), logoAccessory: 'confetti', logoAccessoryLabel: t('Golden stars & clock', 'Estrellas doradas y reloj') },
    disclaimer: { title: t('Happy New Year!', '¡Feliz Año Nuevo!'), body: t('A new season begins: play the New Year event and climb the seasonal pass.', 'Empieza una nueva temporada: juega el evento de Año Nuevo y sube en el pase de temporada.'), cta: t('Open New Year event', 'Abrir evento de Año Nuevo') },
    items: mkItems(1, 'new_year', ['New Year', 'Año Nuevo'], ['#facc15', '#38bdf8', '#f472b6'], 1200, ['Marco Campanada Dorada', 'Golden Bell Frame'], ['Marco Cielo de Medianoche', 'Midnight Sky Frame'], ['Título Propósito de Enero', 'January Resolution'], ['Título Leyenda del Año Nuevo', 'New Year Legend'], ['Flecha Destello de Medianoche', 'Midnight Spark Arrow'], ['Partículas Fuegos de Enero', 'January Fireworks']),
    missions: [],
  },
  {
    id: 'valentine', month: 2, slug: 'valentine',
    name: t('Valentine\'s Day', 'San Valentín'),
    tagline: t('Love is on the beat. Share your rhythm.', 'El amor está en el ritmo. Comparte tu compás.'),
    currency: { key: 'corazones', name: t('Hearts', 'Corazones'), short: t('Hearts', 'Corazones'), icon: 'heart', color: '#fb7185', color2: '#f472b6', gradient: 'from-rose-400 via-pink-500 to-fuchsia-500', buyRateBeatz: 5, sellRateBeatz: 2 },
    colors: { primary: '#fb7185', secondary: '#f472b6', accent: '#fecdd3', background: '#220814', gradient: 'from-rose-400 via-pink-500 to-fuchsia-500', text: '#ffe4e6' },
    promoPrefix: 'VALENTINE', promoRewards: { xp: 120, beatz: 150, coins: 60 },
    eventRewards: { xp: 220, beatz: 100, coins: 120, randomItems: 2 },
    song: { trackId: 'event_valentine', title: t('February Letter', 'Carta de Febrero'), artist: 'MuzicMania', bpm: 104, bars: 24, difficulty: 'Easy', description: t('A warm love-letter melody with soft bells and heartbeat drums.', 'Una cálida melodía de carta de amor con campanas suaves y tambores de latido.') },
    decorations: { kind: 'hearts', symbols: ['♥', '♡', '❥', '💕', '✦'], label: t('Hearts & roses', 'Corazones y rosas'), description: t('Floating hearts, petals and rose accents replace the notes in the hub.', 'Corazones flotantes, pétalos y rosas reemplazan las notas en el hub.'), logoAccessory: 'hearts', logoAccessoryLabel: t('Heart halo', 'Aureola de corazones') },
    disclaimer: { title: t('Happy Valentine\'s Day!', '¡Feliz San Valentín!'), body: t('The Valentine\'s event is live: unlock exclusive hearts, frames and titles.', 'El evento de San Valentín está activo: desbloquea corazones, marcos y títulos exclusivos.'), cta: t('Open Valentine\'s event', 'Abrir evento de San Valentín') },
    items: mkItems(2, 'valentine', ['Valentine\'s Day', 'San Valentín'], ['#fb7185', '#f472b6', '#fecdd3'], 1200, ['Marco Corazón de Cristal', 'Crystal Heart Frame'], ['Marco Rosa Eterna', 'Eternal Rose Frame'], ['Título Cupido del Ritmo', 'Rhythm Cupid'], ['Título Amor Eterno', 'Eternal Love'], ['Flecha Flechazo', 'Love Strike Arrow'], ['Partículas Corazones', 'Heart Particles']),
    missions: [],
  },
  {
    id: 'spring', month: 3, slug: 'spring',
    name: t('Spring', 'Primavera'),
    tagline: t('Bloom with every beat.', 'Florece con cada beat.'),
    currency: { key: 'petalos', name: t('Petals', 'Pétalos'), short: t('Petals', 'Pétalos'), icon: 'flower', color: '#86efac', color2: '#f9a8d4', gradient: 'from-emerald-300 via-lime-300 to-pink-300', buyRateBeatz: 5, sellRateBeatz: 2 },
    colors: { primary: '#86efac', secondary: '#f9a8d4', accent: '#fef08a', background: '#081c16', gradient: 'from-emerald-300 via-lime-300 to-pink-300', text: '#ecfdf5' },
    promoPrefix: 'SPRING', promoRewards: { xp: 120, beatz: 150, coins: 60 },
    eventRewards: { xp: 220, beatz: 100, coins: 120, randomItems: 2 },
    song: { trackId: 'event_spring', title: t('First Bloom', 'Primer Brote'), artist: 'MuzicMania', bpm: 112, bars: 24, difficulty: 'Normal', description: t('Fresh morning arpeggios and light percussion for the first bloom of the year.', 'Arpegios frescos de mañana y percusión ligera para el primer brote del año.') },
    decorations: { kind: 'petals', symbols: ['✿', '❀', '✾', '🍃', '✦'], label: t('Cherry blossoms', 'Flores de cerezo'), description: t('Petals, leaves and a soft blossom breeze decorate every page.', 'Pétalos, hojas y una suave brisa de flores decoran cada página.'), logoAccessory: 'flower', logoAccessoryLabel: t('Blossom crown', 'Corona de flores') },
    disclaimer: { title: t('Happy Spring!', '¡Feliz Primavera!'), body: t('The Spring event and pass are here with fresh petal rewards.', 'El evento y el pase de Primavera llegan con recompensas de pétalos.'), cta: t('Open Spring event', 'Abrir evento de Primavera') },
    items: mkItems(3, 'spring', ['Spring', 'Primavera'], ['#86efac', '#f9a8d4', '#fef08a'], 1100, ['Marco Pétalos al Viento', 'Wind Petal Frame'], ['Marco Jardín Secreto', 'Secret Garden Frame'], ['Título Primer Brote', 'First Bloom'], ['Título Jardín Eterno', 'Eternal Garden'], ['Flecha Pétalo Rosa', 'Pink Petal Arrow'], ['Partículas Polen de Luz', 'Light Pollen']),
    missions: [],
  },
  {
    id: 'easter', month: 4, slug: 'easter',
    name: t('Easter', 'Pascua'),
    tagline: t('Hop into the rhythm and find every egg.', 'Salta al ritmo y encuentra cada huevo.'),
    currency: { key: 'huevitos', name: t('Eggs', 'Huevitos'), short: t('Eggs', 'Huevitos'), icon: 'egg', color: '#fde68a', color2: '#c4b5fd', gradient: 'from-yellow-200 via-pink-300 to-violet-300', buyRateBeatz: 5, sellRateBeatz: 2 },
    colors: { primary: '#fde68a', secondary: '#c4b5fd', accent: '#86efac', background: '#17112b', gradient: 'from-yellow-200 via-pink-300 to-violet-300', text: '#fefce8' },
    promoPrefix: 'EASTER', promoRewards: { xp: 120, beatz: 150, coins: 60 },
    eventRewards: { xp: 220, beatz: 100, coins: 120, randomItems: 2 },
    song: { trackId: 'event_easter', title: t('Egg Hunt Groove', 'Caza de Huevos'), artist: 'MuzicMania', bpm: 108, bars: 24, difficulty: 'Normal', description: t('A playful springtime groove with bouncing synths and bell accents.', 'Un groove primaveral juguetón con sintetizadores rebotando y campanillas.') },
    decorations: { kind: 'eggs', symbols: ['🥚', '🐣', '🐰', '✿', '✦'], label: t('Easter eggs & bunnies', 'Huevos y conejos de Pascua'), description: t('Colorful eggs and little bunnies hide around the interface.', 'Huevos coloridos y conejitos se esconden por la interfaz.'), logoAccessory: 'bunny_ears', logoAccessoryLabel: t('Bunny ears', 'Orejas de conejo') },
    disclaimer: { title: t('Happy Easter!', '¡Feliz Pascua!'), body: t('Find the hidden eggs in the Easter event and level up your pass.', 'Encuentra los huevos escondidos en el evento de Pascua y sube tu pase.'), cta: t('Open Easter event', 'Abrir evento de Pascua') },
    items: mkItems(4, 'easter', ['Easter', 'Pascua'], ['#fde68a', '#c4b5fd', '#86efac'], 1100, ['Marco Huevo Arcoíris', 'Rainbow Egg Frame'], ['Marco Nido de Pascua', 'Easter Nest Frame'], ['Título Cazador de Huevos', 'Egg Hunter'], ['Título Conejo Dorado', 'Golden Bunny'], ['Flecha Salto de Pascua', 'Easter Hop Arrow'], ['Partículas Confeti de Pascua', 'Easter Confetti']),
    missions: [],
  },
  {
    id: 'flowers', month: 5, slug: 'flowers',
    name: t('Flowers', 'Flores'),
    tagline: t('A garden of melodies for every mother and maker.', 'Un jardín de melodías para cada madre y creadora.'),
    currency: { key: 'flores', name: t('Flowers', 'Flores'), short: t('Flowers', 'Flores'), icon: 'flower', color: '#f472b6', color2: '#fb923c', gradient: 'from-pink-400 via-rose-300 to-amber-300', buyRateBeatz: 5, sellRateBeatz: 2 },
    colors: { primary: '#f472b6', secondary: '#fb923c', accent: '#fef08a', background: '#23101a', gradient: 'from-pink-400 via-rose-300 to-amber-300', text: '#fff1f2' },
    promoPrefix: 'FLOWERS', promoRewards: { xp: 120, beatz: 150, coins: 60 },
    eventRewards: { xp: 220, beatz: 100, coins: 120, randomItems: 2 },
    song: { trackId: 'event_flowers', title: t('Secret Garden', 'Jardín Secreto'), artist: 'MuzicMania', bpm: 100, bars: 24, difficulty: 'Easy', description: t('A gentle serenade with harp-like plucks and warm pads.', 'Una serenata suave con arpegios de arpa y pads cálidos.') },
    decorations: { kind: 'flowers', symbols: ['🌷', '🌹', '🌼', '🍃', '✦'], label: t('Spring flowers', 'Flores de mayo'), description: t('Tulips, roses and daisies bloom around the site.', 'Tulipanes, rosas y margaritas florecen por el sitio.'), logoAccessory: 'blossom', logoAccessoryLabel: t('Flower pin', 'Broche de flor') },
    disclaimer: { title: t('Happy Mother\'s Day!', '¡Feliz Día de las Madres!'), body: t('Celebrate with the Flowers event and exclusive garden rewards.', 'Celebra con el evento de Flores y recompensas exclusivas de jardín.'), cta: t('Open Flowers event', 'Abrir evento de Flores') },
    items: mkItems(5, 'flowers', ['Flowers', 'Flores'], ['#f472b6', '#fb923c', '#fef08a'], 1150, ['Marco Ramo de Mayo', 'May Bouquet Frame'], ['Marco Jardín Dorado', 'Golden Garden Frame'], ['Título Para Ti', 'For You'], ['Título Reina del Jardín', 'Garden Queen'], ['Flecha Pétalo de Oro', 'Golden Petal Arrow'], ['Partículas Lluvia Floral', 'Floral Rain']),
    missions: [],
  },
  {
    id: 'summer', month: 6, slug: 'summer',
    name: t('Summer', 'Verano'),
    tagline: t('Turn up the heat and ride the waves.', 'Sube la temperatura y cabalga las olas.'),
    currency: { key: 'conchas', name: t('Shells', 'Conchas'), short: t('Shells', 'Conchas'), icon: 'shell', color: '#38bdf8', color2: '#fde047', gradient: 'from-sky-400 via-cyan-300 to-yellow-300', buyRateBeatz: 5, sellRateBeatz: 2 },
    colors: { primary: '#38bdf8', secondary: '#fde047', accent: '#fb7185', background: '#062033', gradient: 'from-sky-400 via-cyan-300 to-yellow-300', text: '#e0f2fe' },
    promoPrefix: 'SUMMER', promoRewards: { xp: 120, beatz: 150, coins: 60 },
    eventRewards: { xp: 220, beatz: 100, coins: 120, randomItems: 2 },
    song: { trackId: 'event_summer', title: t('June Waves', 'Olas de Junio'), artist: 'MuzicMania', bpm: 124, bars: 24, difficulty: 'Hard', description: t('Driving summer bass and bright surf guitars under the sun.', 'Bajo veraniego impulsor y brillantes guitarras surf bajo el sol.') },
    decorations: { kind: 'sun', symbols: ['☀', '🌊', '🐚', '🍹', '✦'], label: t('Sun & waves', 'Sol y olas'), description: t('Sun rays, waves and shells bring summer to every corner.', 'Rayos de sol, olas y conchas traen el verano a cada rincón.'), logoAccessory: 'sun', logoAccessoryLabel: t('Summer sun', 'Sol de verano') },
    disclaimer: { title: t('Happy Summer!', '¡Feliz Verano!'), body: t('Dive into the Summer event and collect shells for the pass.', 'Sumérgete en el evento de Verano y reúne conchas para el pase.'), cta: t('Open Summer event', 'Abrir evento de Verano') },
    items: mkItems(6, 'summer', ['Summer', 'Verano'], ['#38bdf8', '#fde047', '#fb7185'], 1200, ['Marco Ola de Junio', 'June Wave Frame'], ['Marco Atardecer Tropical', 'Tropical Sunset Frame'], ['Título Rey del Verano', 'Summer King'], ['Título Luz de Verano', 'Summer Light'], ['Flecha Ola Turquesa', 'Turquoise Wave Arrow'], ['Partículas Burbujas de Sol', 'Sun Bubbles']),
    missions: [],
  },
  {
    id: 'beach', month: 7, slug: 'beach',
    name: t('Beach', 'Playa'),
    tagline: t('Sand, sea and perfect combos.', 'Arena, mar y combos perfectos.'),
    currency: { key: 'estrellas_mar', name: t('Starfish', 'Estrellas de Mar'), short: t('Starfish', 'Estrellas'), icon: 'star', color: '#22d3ee', color2: '#f9a8d4', gradient: 'from-cyan-300 via-sky-400 to-pink-300', buyRateBeatz: 5, sellRateBeatz: 2 },
    colors: { primary: '#22d3ee', secondary: '#f9a8d4', accent: '#fde047', background: '#04202e', gradient: 'from-cyan-300 via-sky-400 to-pink-300', text: '#cffafe' },
    promoPrefix: 'BEACH', promoRewards: { xp: 120, beatz: 150, coins: 60 },
    eventRewards: { xp: 220, beatz: 100, coins: 120, randomItems: 2 },
    song: { trackId: 'event_beach', title: t('July Tide', 'Marea de Julio'), artist: 'MuzicMania', bpm: 116, bars: 24, difficulty: 'Normal', description: t('Relaxed coastal groove with marimba-like leads and ocean pads.', 'Groove costero relajado con leads tipo marimba y pads de océano.') },
    decorations: { kind: 'shells', symbols: ['🐚', '⭐', '🌟', '🌊', '✦'], label: t('Starfish & shells', 'Estrellas y conchas'), description: t('Starfish, shells and sea sparkles wash over the pages.', 'Estrellas de mar, conchas y destellos marinos bañan las páginas.'), logoAccessory: 'seashell', logoAccessoryLabel: t('Pearl seashell', 'Concha de perla') },
    disclaimer: { title: t('Hello from the Beach!', '¡Hola desde la Playa!'), body: t('The Beach event is open: collect starfish and enjoy the tide.', 'El evento de Playa está abierto: reúne estrellas de mar y disfruta la marea.'), cta: t('Open Beach event', 'Abrir evento de Playa') },
    items: mkItems(7, 'beach', ['Beach', 'Playa'], ['#22d3ee', '#f9a8d4', '#fde047'], 1200, ['Marco Estrella de Mar', 'Starfish Frame'], ['Marco Perla del Pacífico', 'Pacific Pearl Frame'], ['Título Alma Marina', 'Sea Soul'], ['Título Tesoro de la Playa', 'Beach Treasure'], ['Flecha Marea Rosa', 'Pink Tide Arrow'], ['Partículas Chispas de Mar', 'Sea Sparkles']),
    missions: [],
  },
  {
    id: 'festival', month: 8, slug: 'festival',
    name: t('Festival', 'Festival'),
    tagline: t('Lights up, volume up, festival season!', '¡Luces arriba, volumen arriba, temporada de festival!'),
    currency: { key: 'pulseras', name: t('Wristbands', 'Pulseras'), short: t('Bands', 'Pulseras'), icon: 'ticket', color: '#c084fc', color2: '#fb923c', gradient: 'from-violet-400 via-fuchsia-400 to-amber-300', buyRateBeatz: 5, sellRateBeatz: 2 },
    colors: { primary: '#c084fc', secondary: '#fb923c', accent: '#22d3ee', background: '#160b2c', gradient: 'from-violet-400 via-fuchsia-400 to-amber-300', text: '#f3e8ff' },
    promoPrefix: 'FESTIVAL', promoRewards: { xp: 120, beatz: 150, coins: 60 },
    eventRewards: { xp: 220, beatz: 100, coins: 120, randomItems: 2 },
    song: { trackId: 'event_festival', title: t('Festival Night', 'Noche de Festival'), artist: 'MuzicMania', bpm: 132, bars: 24, difficulty: 'Hard', description: t('High-energy festival drop with lasers, claps and a huge chorus.', 'Drop de festival lleno de energía con láseres, palmas y un coro enorme.') },
    decorations: { kind: 'confetti', symbols: ['🎉', '🎊', '✨', '🎆', '✦'], label: t('Festival lights', 'Luces de festival'), description: t('Confetti, lights and stage sparkles turn the site into a festival.', 'Confeti, luces y destellos de escenario convierten el sitio en un festival.'), logoAccessory: 'confetti', logoAccessoryLabel: t('Festival burst', 'Estallido de festival') },
    disclaimer: { title: t('Festival Season is here!', '¡Llegó la temporada de Festival!'), body: t('Turn the volume up: the Festival event and pass are live.', 'Sube el volumen: el evento y el pase de Festival están activos.'), cta: t('Open Festival event', 'Abrir evento de Festival') },
    items: mkItems(8, 'festival', ['Festival', 'Festival'], ['#c084fc', '#fb923c', '#22d3ee'], 1250, ['Marco Backstage VIP', 'Backstage VIP Frame'], ['Marco Luces de Escenario', 'Stage Lights Frame'], ['Título Alma de Festival', 'Festival Soul'], ['Título Headliner', 'Headliner'], ['Flecha Láser Violeta', 'Violet Laser Arrow'], ['Partículas Confeti Neón', 'Neon Confetti']),
    missions: [],
  },
  {
    id: 'school', month: 9, slug: 'school',
    name: t('Back to School', 'Regreso a Clases'),
    tagline: t('New notebooks, new beats.', 'Cuadernos nuevos, beats nuevos.'),
    currency: { key: 'lapices', name: t('Pencils', 'Lápices'), short: t('Pencils', 'Lápices'), icon: 'pencil', color: '#f59e0b', color2: '#22d3ee', gradient: 'from-amber-300 via-orange-400 to-cyan-300', buyRateBeatz: 5, sellRateBeatz: 2 },
    colors: { primary: '#f59e0b', secondary: '#22d3ee', accent: '#f472b6', background: '#111a2c', gradient: 'from-amber-300 via-orange-400 to-cyan-300', text: '#fef3c7' },
    promoPrefix: 'BACKTOSCHOOL', promoRewards: { xp: 120, beatz: 150, coins: 60 },
    eventRewards: { xp: 220, beatz: 100, coins: 120, randomItems: 2 },
    song: { trackId: 'event_school', title: t('School Bell', 'Timbre Escolar'), artist: 'MuzicMania', bpm: 120, bars: 24, difficulty: 'Normal', description: t('A playful beat with pencil taps and a bright school bell hook.', 'Un beat juguetón con golpes de lápiz y un brillante gancho de timbre escolar.') },
    decorations: { kind: 'leaves', symbols: ['📚', '✏️', '🎒', '🍂', '✦'], label: t('Notebooks & pencils', 'Cuadernos y lápices'), description: t('Notebooks, pencils and autumn leaves highlight every page.', 'Cuadernos, lápices y hojas de otoño destacan en cada página.'), logoAccessory: 'pencil', logoAccessoryLabel: t('Pencil behind the logo', 'Lápiz tras el logo') },
    disclaimer: { title: t('Back to School!', '¡Regreso a Clases!'), body: t('The Back to School event is live: sharpen your rhythm.', 'El evento de Regreso a Clases está activo: afila tu ritmo.'), cta: t('Open Back to School event', 'Abrir evento de Regreso a Clases') },
    items: mkItems(9, 'school', ['Back to School', 'Regreso a Clases'], ['#f59e0b', '#22d3ee', '#f472b6'], 1150, ['Marco Cuaderno de Notas', 'Notebook Frame'], ['Marco Patio Escolar', 'Schoolyard Frame'], ['Título Alumno Ejemplar', 'Honor Student'], ['Título Maestro del Compás', 'Master of Rhythm'], ['Flecha Lápiz Afilado', 'Sharp Pencil Arrow'], ['Partículas Notas de Clase', 'Class Notes']),
    missions: [],
  },
  {
    id: 'halloween', month: 10, slug: 'halloween',
    name: t('Halloween', 'Halloween'),
    tagline: t('Trick or beat? Spooky season is live.', '¿Truco o beat? La temporada espeluznante está activa.'),
    currency: { key: 'calabazas', name: t('Pumpkins', 'Calabazas'), short: t('Pumpkins', 'Calabazas'), icon: 'pumpkin', color: '#fb923c', color2: '#a855f7', gradient: 'from-orange-500 via-purple-600 to-slate-900', buyRateBeatz: 5, sellRateBeatz: 2 },
    colors: { primary: '#fb923c', secondary: '#a855f7', accent: '#facc15', background: '#120612', gradient: 'from-orange-500 via-purple-600 to-slate-900', text: '#ffedd5' },
    promoPrefix: 'HALLOWEEN', promoRewards: { xp: 150, beatz: 180, coins: 75 },
    eventRewards: { xp: 250, beatz: 120, coins: 140, randomItems: 2 },
    song: { trackId: 'event_halloween', title: t('Pumpkin Night', 'Noche de Calabazas'), artist: 'MuzicMania', bpm: 128, bars: 24, difficulty: 'Hard', description: t('A spooky minor-key anthem with organ stabs, bats and midnight drums.', 'Un himno espeluznante en tono menor con órgano, murciélagos y tambores de medianoche.') },
    decorations: { kind: 'bats', symbols: ['🦇', '🎃', '🕷️', '🕸️', '👻'], label: t('Bats & pumpkins', 'Murciélagos y calabazas'), description: t('Bats, spider webs and jack-o-lanterns replace notes in the hub.', 'Murciélagos, telarañas y calabazas reemplazan las notas en el hub.'), logoAccessory: 'bat', logoAccessoryLabel: t('Bat wing', 'Ala de murciélago') },
    disclaimer: { title: t('Happy Halloween!', '¡Feliz Halloween!'), body: t('The Halloween event is open: face the pumpkin night and earn exclusive rewards.', 'El evento de Halloween está abierto: enfrenta la noche de calabazas y gana recompensas exclusivas.'), cta: t('Open Halloween event', 'Abrir evento de Halloween') },
    items: mkItems(10, 'halloween', ['Halloween', 'Halloween'], ['#fb923c', '#a855f7', '#facc15'], 1300, ['Marco Calabaza Tallada', 'Carved Pumpkin Frame'], ['Marco Noche de Murciélagos', 'Bat Night Frame'], ['Título Dulce o Travesura', 'Trick or Treat'], ['Título Rey de la Noche', 'Night King'], ['Flecha Fuego de Caldero', 'Cauldron Fire Arrow'], ['Partículas Murciélagos', 'Bat Swarm']),
    missions: [],
  },
  {
    id: 'autumn', month: 11, slug: 'autumn',
    name: t('Autumn', 'Otoño'),
    tagline: t('Warm colors, cozy beats and falling leaves.', 'Colores cálidos, beats acogedores y hojas cayendo.'),
    currency: { key: 'hojas', name: t('Leaves', 'Hojas'), short: t('Leaves', 'Hojas'), icon: 'leaf', color: '#d97706', color2: '#f59e0b', gradient: 'from-amber-600 via-orange-500 to-yellow-400', buyRateBeatz: 5, sellRateBeatz: 2 },
    colors: { primary: '#d97706', secondary: '#f59e0b', accent: '#fef3c7', background: '#20120a', gradient: 'from-amber-600 via-orange-500 to-yellow-400', text: '#fef3c7' },
    promoPrefix: 'AUTUMN', promoRewards: { xp: 120, beatz: 150, coins: 60 },
    eventRewards: { xp: 220, beatz: 100, coins: 120, randomItems: 2 },
    song: { trackId: 'event_autumn', title: t('November Leaves', 'Hojas de Noviembre'), artist: 'MuzicMania', bpm: 102, bars: 24, difficulty: 'Easy', description: t('A cozy lo-fi autumn waltz with warm keys and soft rain.', 'Un acogedor vals lo-fi de otoño con teclados cálidos y lluvia suave.') },
    decorations: { kind: 'autumn', symbols: ['🍂', '🍁', '🌰', '🌾', '✦'], label: t('Autumn leaves', 'Hojas de otoño'), description: t('Falling amber leaves and warm lanterns decorate the interface.', 'Hojas ámbar cayendo y farolillos cálidos decoran la interfaz.'), logoAccessory: 'leaf', logoAccessoryLabel: t('Maple leaves', 'Hojas de arce') },
    disclaimer: { title: t('Happy Autumn!', '¡Feliz Otoño!'), body: t('Listen to the November Leaves event and gather warm-leaf rewards.', 'Escucha el evento Hojas de Noviembre y reúne recompensas de hojas.'), cta: t('Open Autumn event', 'Abrir evento de Otoño') },
    items: mkItems(11, 'autumn', ['Autumn', 'Otoño'], ['#d97706', '#f59e0b', '#fef3c7'], 1150, ['Marco Hoja de Ámbar', 'Amber Leaf Frame'], ['Marco Farol de Otoño', 'Autumn Lantern Frame'], ['Título Brisa de Noviembre', 'November Breeze'], ['Título Cosecha Dorada', 'Golden Harvest'], ['Flecha Hojas Doradas', 'Golden Leaves Arrow'], ['Partículas Hojas Secas', 'Dry Leaves']),
    missions: [],
  },
  {
    id: 'christmas', month: 12, slug: 'christmas',
    name: t('Christmas', 'Navidad'),
    tagline: t('A very MuzicMania Christmas: snow, gifts and rhythm.', 'Una Navidad muy MuzicMania: nieve, regalos y ritmo.'),
    currency: { key: 'chocolates', name: t('Chocolates', 'Chocolates'), short: t('Chocolates', 'Chocolates'), icon: 'chocolate', color: '#f59e0b', color2: '#ef4444', gradient: 'from-amber-500 via-red-500 to-emerald-600', buyRateBeatz: 5, sellRateBeatz: 2 },
    colors: { primary: '#ef4444', secondary: '#22c55e', accent: '#fef08a', background: '#0d1f1a', gradient: 'from-red-500 via-emerald-500 to-amber-300', text: '#ffe4e6' },
    promoPrefix: 'MERRYCHRISTMAS', promoRewards: { xp: 150, beatz: 200, coins: 80 },
    eventRewards: { xp: 250, beatz: 120, coins: 150, randomItems: 2 },
    song: { trackId: 'event_christmas', title: t('Crystal Christmas', 'Navidad de Cristal'), artist: 'MuzicMania', bpm: 110, bars: 24, difficulty: 'Normal', description: t('Sparkling bells, warm choir pads and a festive synthwave finale.', 'Campanas brillantes, pads corales cálidos y un final synthwave festivo.') },
    decorations: { kind: 'snow', symbols: ['❄', '❅', '❆', '🎄', '🎁', '★'], label: t('Snowflakes & Santa hats', 'Copos de nieve y gorros navideños'), description: t('Snowflakes replace the notes in the hub while Santa hats sit on the logos.', 'Copos de nieve reemplazan las notas del hub y los gorros de Papá Noel adornan los logos.'), logoAccessory: 'santa_hat', logoAccessoryLabel: t('Santa hat', 'Gorro de Papá Noel') },
    disclaimer: { title: t('Merry Christmas!', '¡Feliz Navidad!'), body: t('The Christmas event and seasonal pass are live. Collect chocolates and unwrap exclusive rewards!', 'El evento de Navidad y el pase de temporada están activos. ¡Reúne chocolates y desenvuelve recompensas exclusivas!'), cta: t('Open Christmas event', 'Abrir evento de Navidad') },
    items: mkItems(12, 'christmas', ['Christmas', 'Navidad'], ['#ef4444', '#22c55e', '#fef08a'], 1300, ['Marco Copos de Navidad', 'Christmas Snowflake Frame'], ['Marco Trineo Dorado', 'Golden Sleigh Frame'], ['Título Espíritu Navideño', 'Christmas Spirit'], ['Título Leyenda de Navidad', 'Christmas Legend'], ['Flecha Carámbano', 'Icicle Arrow'], ['Partículas Nieve Mágica', 'Magic Snow']),
    missions: [],
  },
].map((config) => ({
  ...config,
  missions: missionsFor(config.month, config.name),
})) as SeasonConfig[];

export const SEASON_BY_MONTH = new Map<number, SeasonConfig>(SEASON_CONFIGS.map((season) => [season.month, season]));

export function getSeasonConfigForMonth(month: number): SeasonConfig {
  return SEASON_BY_MONTH.get(((month - 1) % 12 + 12) % 12 + 1) ?? SEASON_CONFIGS[11];
}

export function seasonKeyOf(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function seasonStartMs(year: number, month: number): number {
  return Date.UTC(year, month - 1, 1, 0, 0, 0, 0);
}

export function seasonEndMs(year: number, month: number): number {
  return Date.UTC(year, month, 1, 0, 0, 0, 0) - 1;
}

export function buildActiveSeason(config: SeasonConfig, year: number): ActiveSeason {
  const startMs = seasonStartMs(year, config.month);
  const endMs = seasonEndMs(year, config.month);
  const eventTitle: LocalizedText = {
    en: `Event ${config.name.en} ${year}`,
    es: `Evento ${config.name.es} ${year}`,
  };
  const passTitle: LocalizedText = {
    en: `Season Pass ${config.name.en} ${year}`,
    es: `Pase de temporada de ${config.name.es} ${year}`,
  };
  return {
    ...config,
    year,
    seasonKey: seasonKeyOf(year, config.month),
    eventKey: `event_${config.slug}_${year}`,
    promoCode: `${config.promoPrefix}${year}`.toUpperCase(),
    startAt: new Date(startMs).toISOString(),
    endAt: new Date(endMs).toISOString(),
    startMs,
    endMs,
    eventTitle,
    passTitle,
  };
}

export function getSeasonForDate(date: Date = new Date()): ActiveSeason {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  return buildActiveSeason(getSeasonConfigForMonth(month), year);
}

export function getSeasonByKey(seasonKey: string): ActiveSeason | null {
  const match = /^(\d{4})-(\d{2})$/.exec(seasonKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return buildActiveSeason(getSeasonConfigForMonth(month), year);
}

export function getSeasonByEventKey(eventKey: string): ActiveSeason | null {
  const match = /^event_([a-z_]+)_(\d{4})$/.exec(eventKey);
  if (!match) return null;
  const config = SEASON_CONFIGS.find((season) => season.slug === match[1]);
  if (!config) return null;
  return buildActiveSeason(config, Number(match[2]));
}

/** Temporadas próximas (para el menú de eventos, siempre el actual primero). */
export function getUpcomingSeasons(from: Date = new Date(), count = 5): ActiveSeason[] {
  const result: ActiveSeason[] = [];
  let year = from.getUTCFullYear();
  let month = from.getUTCMonth() + 1;
  for (let i = 0; i < count; i += 1) {
    month += 1;
    if (month > 12) { month = 1; year += 1; }
    result.push(buildActiveSeason(getSeasonConfigForMonth(month), year));
  }
  return result;
}

export function getRecentSeasons(from: Date = new Date(), count = 6): ActiveSeason[] {
  const result: ActiveSeason[] = [];
  let year = from.getUTCFullYear();
  let month = from.getUTCMonth() + 1;
  for (let i = 0; i < count; i += 1) {
    month -= 1;
    if (month < 1) { month = 12; year -= 1; }
    result.push(buildActiveSeason(getSeasonConfigForMonth(month), year));
  }
  return result;
}

export function allSeasonPromoPrefixes(): Array<{ prefix: string; month: number; name: LocalizedText }> {
  return SEASON_CONFIGS.map((season) => ({ prefix: season.promoPrefix, month: season.month, name: season.name }));
}

export function seasonLevelForXp(xp: number): number {
  return Math.max(0, Math.min(PASS_MAX_LEVEL, Math.floor(Math.max(0, Number(xp) || 0) / SEASON_LEVEL_XP)));
}

export function seasonXpForLevel(level: number): number {
  return Math.max(0, Math.min(PASS_MAX_LEVEL, Math.floor(level))) * SEASON_LEVEL_XP;
}

export function seasonLevelProgress(xp: number): { level: number; currentXp: number; nextLevelXp: number; percent: number; isMax: boolean } {
  const safeXp = Math.max(0, Number(xp) || 0);
  const level = seasonLevelForXp(safeXp);
  const isMax = level >= PASS_MAX_LEVEL;
  const base = level * SEASON_LEVEL_XP;
  const currentXp = safeXp - base;
  const percent = isMax ? 100 : Math.min(100, Math.max(0, Math.round((currentXp / SEASON_LEVEL_XP) * 100)));
  return { level, currentXp, nextLevelXp: SEASON_LEVEL_XP, percent, isMax };
}

// ── Pase de temporada ────────────────────────────────────────────────────────
export type PassRewardKind = 'coins' | 'beatz' | 'item' | 'xp';

export interface PassReward {
  kind: PassRewardKind;
  /** Monedas de temporada que entrega (si aplica). */
  coins?: number;
  /** Beatz que entrega (si aplica). */
  beatz?: number;
  /** XP de temporada que entrega (si aplica). */
  xp?: number;
  /** Slug del artículo si kind === 'item'. */
  itemSlug?: string;
  /** Varios artículos si una recompensa incluye más de uno. */
  itemSlugs?: string[];
  label: LocalizedText;
}

export interface PassLevelRewards {
  level: number;
  free: PassReward | null;
  premium: PassReward;
}

export function buildPassRewards(season: ActiveSeason | SeasonConfig): PassLevelRewards[] {
  const currencyName = season.currency.name;
  const itemBySlug = new Map(season.items.map((item) => [item.slug, item]));
  const rewards: PassLevelRewards[] = [];
  for (let level = 1; level <= PASS_MAX_LEVEL; level += 1) {
    const freeSlot = level % 2 === 0;
    let free: PassReward | null = null;
    if (freeSlot) {
      const freeItem = ['title_' + season.slug + '_a', 'arrow_' + season.slug].find((slug) => itemBySlug.get(slug)?.passLevel === level);
      if (freeItem) {
        const item = itemBySlug.get(freeItem)!;
        free = { kind: 'item', itemSlug: item.slug, coins: 20, beatz: 10, label: { en: item.name.en, es: item.name.es } };
      } else {
        const coins = 15 + Math.floor(level / 2) * 2 + (level === PASS_MAX_LEVEL ? 40 : 0);
        const beatz = 5 + Math.floor(level / 4) + (level === PASS_MAX_LEVEL ? 50 : 0);
        free = {
          kind: 'coins', coins, beatz,
          label: { en: `${coins} ${currencyName.en}`, es: `${coins} ${currencyName.es}` },
        };
      }
    }
    const premiumItem = season.items.find((item) => item.passLevel === level);
    let premium: PassReward;
    const premiumCoins = 25 + level + (level === PASS_MAX_LEVEL ? 150 : 0);
    const premiumBeatz = 10 + Math.floor(level * 0.6) + (level === PASS_MAX_LEVEL ? 150 : 0);
    if (premiumItem) {
      const bonusCoins = Math.round(premiumCoins * 0.6);
      const bonusBeatz = Math.max(10, Math.round(premiumBeatz * 0.5));
      premium = {
        kind: 'item', itemSlug: premiumItem.slug, coins: bonusCoins, beatz: bonusBeatz,
        label: { en: premiumItem.name.en, es: premiumItem.name.es },
      };
    } else {
      premium = {
        kind: 'coins', coins: premiumCoins, beatz: premiumBeatz,
        label: { en: `${premiumCoins} ${currencyName.en}`, es: `${premiumCoins} ${currencyName.es}` },
      };
    }
    rewards.push({ level, free, premium });
  }
  return rewards;
}

export interface PassRewardOverrideRow {
  tier: 'free' | 'premium';
  level: number;
  patch: Record<string, unknown>;
}

/** Aplica overrides administrables (devcon/staff) sobre las recompensas del pase. */
export function applyPassRewardOverrides(
  rewards: PassLevelRewards[],
  overrides: PassRewardOverrideRow[] | null | undefined,
): PassLevelRewards[] {
  if (!overrides || overrides.length === 0) return rewards;
  const clone: PassLevelRewards[] = rewards.map((row) => ({
    level: row.level,
    free: row.free ? { ...row.free, label: { ...row.free.label } } : null,
    premium: { ...row.premium, label: { ...row.premium.label } },
  }));
  for (const override of overrides) {
    if (override.tier !== 'free' && override.tier !== 'premium') continue;
    const row = clone.find((entry) => entry.level === Number(override.level));
    if (!row) continue;
    const base = override.tier === 'free' ? row.free : row.premium;
    if (!base) continue;
    const patch = override.patch || {};
    const next: PassReward = { ...base, label: { ...base.label } };
    if (patch.coins !== undefined) next.coins = Math.max(0, Number(patch.coins) || 0);
    if (patch.beatz !== undefined) next.beatz = Math.max(0, Number(patch.beatz) || 0);
    if (patch.xp !== undefined) next.xp = Math.max(0, Number(patch.xp) || 0);
    const itemSlug = typeof patch.item_slug === 'string' ? patch.item_slug.trim() : '';
    if (itemSlug) {
      next.kind = 'item';
      next.itemSlug = itemSlug;
      next.itemSlugs = [itemSlug];
    } else if (patch.item_slug === '' || patch.item_slugs !== undefined) {
      delete next.itemSlug;
      delete next.itemSlugs;
      if (next.kind === 'item') next.kind = 'coins';
    }
    if (typeof patch.label_en === 'string' && patch.label_en.trim()) next.label.en = patch.label_en.trim();
    if (typeof patch.label_es === 'string' && patch.label_es.trim()) next.label.es = patch.label_es.trim();
    else if (typeof patch.label_en === 'string' && patch.label_en.trim()) next.label.es = patch.label_en.trim();
    if (patch.kind && ['coins', 'beatz', 'item', 'xp'].includes(String(patch.kind))) {
      next.kind = patch.kind as PassReward['kind'];
    }
    if (override.tier === 'free') row.free = next; else row.premium = next;
  }
  return clone;
}

export function parseSeasonKey(seasonKey: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(seasonKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

export function formatSeasonRange(season: { startMs: number; endMs: number }, lang?: string | null): string {
  const locale = seasonLangFromApp(lang) === 'es' ? 'es-VE' : 'en-US';
  const fmt = new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `${fmt.format(new Date(season.startMs))} — ${fmt.format(new Date(season.endMs))}`;
}

export function formatCountdown(ms: number, lang?: string | null): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (seasonLangFromApp(lang) === 'es') {
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
    return `${minutes}m ${seconds}s`;
  }
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return `${minutes}m ${seconds}s`;
}

// ── Ventanas de "NUEVO" ──────────────────────────────────────────────────────
export function seasonNewSinceMs(season: ActiveSeason): number {
  // Para la temporada de lanzamiento, el sistema se estrena el 26 dic 2026;
  // las etiquetas NEW cuentan desde esa fecha para que el evento actual se
  // marque como nuevo aunque el mes ya esté avanzado.
  return Math.max(season.startMs, SEASON_SYSTEM_LAUNCH_MS);
}

export function isSeasonContentNew(season: ActiveSeason, kind: 'store' | 'event' | 'mission' | 'pass', nowMs: number = Date.now()): boolean {
  const days = kind === 'store' ? SEASON_NEW_WINDOWS.storeItemDays : kind === 'event' ? SEASON_NEW_WINDOWS.eventDays : kind === 'mission' ? SEASON_NEW_WINDOWS.missionDays : SEASON_NEW_WINDOWS.passDays;
  const since = seasonNewSinceMs(season);
  return nowMs >= since && nowMs - since <= days * 86_400_000;
}

export function isCreatedRecently(iso: string | null | undefined, days: number, nowMs: number = Date.now()): boolean {
  if (!iso) return false;
  const ts = Date.parse(iso);
  return Number.isFinite(ts) && nowMs >= ts && nowMs - ts <= days * 86_400_000;
}

export function seasonItemIsNew(season: ActiveSeason, itemCreatedAt: string | null | undefined, nowMs: number = Date.now()): boolean {
  const seasonal = isSeasonContentNew(season, 'store', nowMs);
  const regular = isCreatedRecently(itemCreatedAt, SEASON_NEW_WINDOWS.storeItemDays, nowMs);
  return seasonal || regular;
}

// ── Códigos promocionales automáticos ────────────────────────────────────────
export function matchSeasonPromoCode(rawCode: string): { season: ActiveSeason; isCurrent: boolean; expired: boolean } | null {
  const code = String(rawCode ?? '').trim().toUpperCase();
  if (!code) return null;
  const now = new Date();
  const current = getSeasonForDate(now);
  // Año de 4 dígitos al final.
  const match = /^([A-Z]+)(\d{4})$/.exec(code);
  if (!match) return null;
  const prefix = match[1];
  const year = Number(match[2]);
  const config = SEASON_CONFIGS.find((season) => season.promoPrefix === prefix);
  if (!config) return null;
  const candidate = buildActiveSeason(config, year);
  return {
    season: candidate,
    isCurrent: candidate.seasonKey === current.seasonKey,
    expired: candidate.endMs < now.getTime(),
  };
}

// ── Serialización para el cliente ────────────────────────────────────────────
export interface PublicSeasonSummary {
  id: SeasonId;
  month: number;
  slug: string;
  name: LocalizedText;
  tagline: LocalizedText;
  currency: Omit<SeasonCurrencyConfig, 'name' | 'short'> & { name: LocalizedText; short: LocalizedText };
  colors: SeasonConfig['colors'];
  year: number;
  seasonKey: string;
  eventKey: string;
  promoCode: string;
  promoRewards: SeasonConfig['promoRewards'];
  eventRewards: SeasonConfig['eventRewards'];
  startAt: string;
  endAt: string;
  startMs: number;
  endMs: number;
  eventTitle: LocalizedText;
  passTitle: LocalizedText;
  eventCoverUrl?: string | null;
  eventBannerUrl?: string | null;
  passStartMs?: number;
  passEndMs?: number;
  eventStartMs?: number;
  eventEndMs?: number;
  decorationStartMs?: number;
  decorationEndMs?: number;
  song: SeasonSongConfig;
  decorations: SeasonDecorConfig;
  disclaimer: SeasonConfig['disclaimer'];
  items: SeasonItemConfig[];
  missions: SeasonMissionConfig[];
  isNew: { event: boolean; pass: boolean; missions: boolean; store: boolean };
}

export function toPublicSeason(season: ActiveSeason, nowMs: number = Date.now()): PublicSeasonSummary {
  const { items, ...rest } = season;
  return {
    id: rest.id,
    month: rest.month,
    slug: rest.slug,
    name: rest.name,
    tagline: rest.tagline,
    currency: rest.currency,
    colors: rest.colors,
    year: rest.year,
    seasonKey: rest.seasonKey,
    eventKey: rest.eventKey,
    promoCode: rest.promoCode,
    promoRewards: rest.promoRewards,
    eventRewards: rest.eventRewards,
    startAt: rest.startAt,
    endAt: rest.endAt,
    startMs: rest.startMs,
    endMs: rest.endMs,
    eventTitle: rest.eventTitle,
    passTitle: rest.passTitle,
    eventCoverUrl: rest.eventCoverUrl ?? null,
    eventBannerUrl: rest.eventBannerUrl ?? null,
    passStartMs: rest.passStartMs,
    passEndMs: rest.passEndMs,
    eventStartMs: rest.eventStartMs,
    eventEndMs: rest.eventEndMs,
    decorationStartMs: rest.decorationStartMs,
    decorationEndMs: rest.decorationEndMs,
    song: rest.song,
    decorations: rest.decorations,
    disclaimer: rest.disclaimer,
    items,
    missions: rest.missions,
    isNew: {
      event: isSeasonContentNew(season, 'event', nowMs),
      pass: isSeasonContentNew(season, 'pass', nowMs),
      missions: isSeasonContentNew(season, 'mission', nowMs),
      store: isSeasonContentNew(season, 'store', nowMs),
    },
  };
}
