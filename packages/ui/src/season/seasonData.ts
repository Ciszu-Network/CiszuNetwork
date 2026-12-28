/**
 * Núcleo compartido de temporadas mensuales (deco tempo) para las 4 webs.
 * Las 12 temporadas son las mismas que usa MuzicMania; en el resto de webs
 * solo aportan decoración y logos estacionales (sin eventos ni monedas).
 */
export type SeasonName = { en: string; es: string };

export interface SeasonCore {
  id: string;
  month: number;
  slug: string;
  name: SeasonName;
  tagline: SeasonName;
  colors: { primary: string; secondary: string; accent: string; background: string };
  decorations: {
    kind: string;
    symbols: string[];
  };
}

export interface ActiveSeasonCore extends SeasonCore {
  year: number;
  seasonKey: string;
  startAt: string;
  endAt: string;
  startMs: number;
  endMs: number;
}

export const SEASON_CORES: SeasonCore[] = [
  {
    "id": "new_year",
    "month": 1,
    "slug": "new_year",
    "name": {
      "en": "New Year",
      "es": "Año Nuevo"
    },
    "tagline": {
      "en": "A new year, a new rhythm. Ring every bell.",
      "es": "Un año nuevo, un nuevo ritmo. Toca cada campanada."
    },
    "colors": {
      "primary": "#facc15",
      "secondary": "#38bdf8",
      "accent": "#f472b6",
      "background": "#0a0f24"
    },
    "decorations": {
      "kind": "snow",
      "symbols": [
        "✦",
        "✧",
        "⋆",
        "✺",
        "🎆"
      ]
    }
  },
  {
    "id": "valentine",
    "month": 2,
    "slug": "valentine",
    "name": {
      "en": "Valentine's Day",
      "es": "San Valentín"
    },
    "tagline": {
      "en": "Love is on the beat. Share your rhythm.",
      "es": "El amor está en el ritmo. Comparte tu compás."
    },
    "colors": {
      "primary": "#fb7185",
      "secondary": "#f472b6",
      "accent": "#fecdd3",
      "background": "#220814"
    },
    "decorations": {
      "kind": "hearts",
      "symbols": [
        "♥",
        "♡",
        "❥",
        "💕",
        "✦"
      ]
    }
  },
  {
    "id": "spring",
    "month": 3,
    "slug": "spring",
    "name": {
      "en": "Spring",
      "es": "Primavera"
    },
    "tagline": {
      "en": "Bloom with every beat.",
      "es": "Florece con cada beat."
    },
    "colors": {
      "primary": "#86efac",
      "secondary": "#f9a8d4",
      "accent": "#fef08a",
      "background": "#081c16"
    },
    "decorations": {
      "kind": "petals",
      "symbols": [
        "✿",
        "❀",
        "✾",
        "🍃",
        "✦"
      ]
    }
  },
  {
    "id": "easter",
    "month": 4,
    "slug": "easter",
    "name": {
      "en": "Easter",
      "es": "Pascua"
    },
    "tagline": {
      "en": "Hop into the rhythm and find every egg.",
      "es": "Salta al ritmo y encuentra cada huevo."
    },
    "colors": {
      "primary": "#fde68a",
      "secondary": "#c4b5fd",
      "accent": "#86efac",
      "background": "#17112b"
    },
    "decorations": {
      "kind": "eggs",
      "symbols": [
        "🥚",
        "🐣",
        "🐰",
        "✿",
        "✦"
      ]
    }
  },
  {
    "id": "flowers",
    "month": 5,
    "slug": "flowers",
    "name": {
      "en": "Flowers",
      "es": "Flores"
    },
    "tagline": {
      "en": "A garden of melodies for every mother and maker.",
      "es": "Un jardín de melodías para cada madre y creadora."
    },
    "colors": {
      "primary": "#f472b6",
      "secondary": "#fb923c",
      "accent": "#fef08a",
      "background": "#23101a"
    },
    "decorations": {
      "kind": "flowers",
      "symbols": [
        "🌷",
        "🌹",
        "🌼",
        "🍃",
        "✦"
      ]
    }
  },
  {
    "id": "summer",
    "month": 6,
    "slug": "summer",
    "name": {
      "en": "Summer",
      "es": "Verano"
    },
    "tagline": {
      "en": "Turn up the heat and ride the waves.",
      "es": "Sube la temperatura y cabalga las olas."
    },
    "colors": {
      "primary": "#38bdf8",
      "secondary": "#fde047",
      "accent": "#fb7185",
      "background": "#062033"
    },
    "decorations": {
      "kind": "sun",
      "symbols": [
        "☀",
        "🌊",
        "🐚",
        "🍹",
        "✦"
      ]
    }
  },
  {
    "id": "beach",
    "month": 7,
    "slug": "beach",
    "name": {
      "en": "Beach",
      "es": "Playa"
    },
    "tagline": {
      "en": "Sand, sea and perfect combos.",
      "es": "Arena, mar y combos perfectos."
    },
    "colors": {
      "primary": "#22d3ee",
      "secondary": "#f9a8d4",
      "accent": "#fde047",
      "background": "#04202e"
    },
    "decorations": {
      "kind": "shells",
      "symbols": [
        "🐚",
        "⭐",
        "🌟",
        "🌊",
        "✦"
      ]
    }
  },
  {
    "id": "festival",
    "month": 8,
    "slug": "festival",
    "name": {
      "en": "Festival",
      "es": "Festival"
    },
    "tagline": {
      "en": "Lights up, volume up, festival season!",
      "es": "¡Luces arriba, volumen arriba, temporada de festival!"
    },
    "colors": {
      "primary": "#c084fc",
      "secondary": "#fb923c",
      "accent": "#22d3ee",
      "background": "#160b2c"
    },
    "decorations": {
      "kind": "confetti",
      "symbols": [
        "🎉",
        "🎊",
        "✨",
        "🎆",
        "✦"
      ]
    }
  },
  {
    "id": "school",
    "month": 9,
    "slug": "school",
    "name": {
      "en": "Back to School",
      "es": "Regreso a Clases"
    },
    "tagline": {
      "en": "New notebooks, new beats.",
      "es": "Cuadernos nuevos, beats nuevos."
    },
    "colors": {
      "primary": "#f59e0b",
      "secondary": "#22d3ee",
      "accent": "#f472b6",
      "background": "#111a2c"
    },
    "decorations": {
      "kind": "leaves",
      "symbols": [
        "📚",
        "✏️",
        "🎒",
        "🍂",
        "✦"
      ]
    }
  },
  {
    "id": "halloween",
    "month": 10,
    "slug": "halloween",
    "name": {
      "en": "Halloween",
      "es": "Halloween"
    },
    "tagline": {
      "en": "Trick or beat? Spooky season is live.",
      "es": "¿Truco o beat? La temporada espeluznante está activa."
    },
    "colors": {
      "primary": "#fb923c",
      "secondary": "#a855f7",
      "accent": "#facc15",
      "background": "#120612"
    },
    "decorations": {
      "kind": "bats",
      "symbols": [
        "🦇",
        "🎃",
        "🕷️",
        "🕸️",
        "👻"
      ]
    }
  },
  {
    "id": "autumn",
    "month": 11,
    "slug": "autumn",
    "name": {
      "en": "Autumn",
      "es": "Otoño"
    },
    "tagline": {
      "en": "Warm colors, cozy beats and falling leaves.",
      "es": "Colores cálidos, beats acogedores y hojas cayendo."
    },
    "colors": {
      "primary": "#d97706",
      "secondary": "#f59e0b",
      "accent": "#fef3c7",
      "background": "#20120a"
    },
    "decorations": {
      "kind": "autumn",
      "symbols": [
        "🍂",
        "🍁",
        "🌰",
        "🌾",
        "✦"
      ]
    }
  },
  {
    "id": "christmas",
    "month": 12,
    "slug": "christmas",
    "name": {
      "en": "Christmas",
      "es": "Navidad"
    },
    "tagline": {
      "en": "A very MuzicMania Christmas: snow, gifts and rhythm.",
      "es": "Una Navidad muy MuzicMania: nieve, regalos y ritmo."
    },
    "colors": {
      "primary": "#ef4444",
      "secondary": "#22c55e",
      "accent": "#fef08a",
      "background": "#0d1f1a"
    },
    "decorations": {
      "kind": "snow",
      "symbols": [
        "❄",
        "❅",
        "❆",
        "🎄",
        "🎁",
        "★"
      ]
    }
  }
];

export function getActiveSeasonCore(date: Date = new Date()): ActiveSeasonCore {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const season = SEASON_CORES.find((entry) => entry.month === month) ?? SEASON_CORES[0];
  const startMs = Date.UTC(year, season.month - 1, 1, 0, 0, 0, 0);
  const endMs = Date.UTC(year, season.month, 1, 0, 0, 0, 0) - 1;
  return {
    ...season,
    year,
    seasonKey: `${year}-${String(month).padStart(2, '0')}`,
    startAt: new Date(startMs).toISOString(),
    endAt: new Date(endMs).toISOString(),
    startMs,
    endMs,
  };
}

export function getSeasonCoreBySlug(slug: string): SeasonCore | null {
  return SEASON_CORES.find((entry) => entry.slug === slug) ?? null;
}

export function localizedSeasonText(value: SeasonName | undefined | null, lang?: string | null): string {
  if (!value) return '';
  const normalized = String(lang ?? 'es').toLowerCase();
  return normalized.startsWith('en') ? value.en || value.es : value.es || value.en;
}
