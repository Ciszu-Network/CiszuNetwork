/**
 * Temas visuales de cada stage de selección de niveles de MuzicMania.
 * Cada modo/etapa tiene su propio gradiente de logotipo (colores + dirección),
 * fondo (colores + dirección + patrón) y pista musical del álbum Prism Overture.
 */
export type StageThemeId =
  | 'hub'
  | 'solo'
  | 'local'
  | 'multijugador'
  | 'crear'
  | 'tienda'
  | 'eventos'
  | 'historia'
  | 'pause'
  | 'options'
  | 'results'
  | 'gameover';

export type StagePattern = 'aurora' | 'sunrays' | 'grid' | 'diagonal' | 'blueprint' | 'bokeh' | 'starfall' | 'moon' | 'glass' | 'lantern' | 'victory' | 'glitch';

export interface StageTheme {
  id: StageThemeId;
  label: string;
  trackId: string;
  logo: { angle: number; stops: string[] };
  background: {
    angle: number;
    from: string;
    via: string;
    to: string;
    orb1: string;
    orb2: string;
    orb3: string;
    grid: string;
    accent: string;
    pattern: StagePattern;
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

const DARK = '#05020d';

export const STAGE_THEMES: Record<StageThemeId, StageTheme> = {
  hub: {
    id: 'hub',
    label: 'Menú principal',
    trackId: 'prism_overture',
    logo: { angle: 115, stops: ['#00e5ff', '#7c5cff', '#ff4fd8'] },
    background: {
      angle: 135,
      from: '#06152e',
      via: '#05021a',
      to: '#1b0733',
      orb1: hexToRgba('#00e5ff', 0.16),
      orb2: hexToRgba('#a855f7', 0.17),
      orb3: hexToRgba('#ff4fd8', 0.1),
      grid: hexToRgba('#00e5ff', 0.13),
      accent: '#00e5ff',
      pattern: 'aurora',
    },
  },
  solo: {
    id: 'solo',
    label: 'Modo Solo',
    trackId: 'solar_cadence',
    logo: { angle: 60, stops: ['#ffe45e', '#ff9f1c', '#ff2bd6'] },
    background: {
      angle: 72,
      from: '#2b1605',
      via: '#170b04',
      to: '#26051e',
      orb1: hexToRgba('#ffd166', 0.18),
      orb2: hexToRgba('#ff7b00', 0.16),
      orb3: hexToRgba('#ff2bd6', 0.12),
      grid: hexToRgba('#ffd166', 0.12),
      accent: '#ffd166',
      pattern: 'sunrays',
    },
  },
  local: {
    id: 'local',
    label: 'Modo Local',
    trackId: 'echo_chamber',
    logo: { angle: 160, stops: ['#34d399', '#22d3ee', '#818cf8'] },
    background: {
      angle: 166,
      from: '#042024',
      via: '#031317',
      to: '#0a1238',
      orb1: hexToRgba('#34d399', 0.15),
      orb2: hexToRgba('#22d3ee', 0.16),
      orb3: hexToRgba('#818cf8', 0.13),
      grid: hexToRgba('#22d3ee', 0.13),
      accent: '#34d399',
      pattern: 'grid',
    },
  },
  multijugador: {
    id: 'multijugador',
    label: 'Multijugador',
    trackId: 'rival_frequency',
    logo: { angle: 25, stops: ['#ff2e88', '#ff7a18', '#8b5cf6'] },
    background: {
      angle: 28,
      from: '#2b0620',
      via: '#1a0414',
      to: '#19073b',
      orb1: hexToRgba('#ff2e88', 0.18),
      orb2: hexToRgba('#8b5cf6', 0.17),
      orb3: hexToRgba('#ff7a18', 0.13),
      grid: hexToRgba('#ff2e88', 0.12),
      accent: '#ff2e88',
      pattern: 'diagonal',
    },
  },
  crear: {
    id: 'crear',
    label: 'Rhythmor',
    trackId: 'forge_of_beats',
    logo: { angle: 200, stops: ['#10b981', '#84cc16', '#06b6d4'] },
    background: {
      angle: 204,
      from: '#062218',
      via: '#04140c',
      to: '#041b24',
      orb1: hexToRgba('#10b981', 0.16),
      orb2: hexToRgba('#84cc16', 0.12),
      orb3: hexToRgba('#06b6d4', 0.15),
      grid: hexToRgba('#10b981', 0.15),
      accent: '#10b981',
      pattern: 'blueprint',
    },
  },
  tienda: {
    id: 'tienda',
    label: 'Twangies',
    trackId: 'bazaar_pulse',
    logo: { angle: 320, stops: ['#facc15', '#fb923c', '#d946ef'] },
    background: {
      angle: 324,
      from: '#2b2106',
      via: '#1a1404',
      to: '#24072d',
      orb1: hexToRgba('#facc15', 0.16),
      orb2: hexToRgba('#f97316', 0.15),
      orb3: hexToRgba('#d946ef', 0.14),
      grid: hexToRgba('#facc15', 0.1),
      accent: '#facc15',
      pattern: 'bokeh',
    },
  },
  eventos: {
    id: 'eventos',
    label: 'Eventos',
    trackId: 'starfall_stage',
    logo: { angle: 95, stops: ['#fb923c', '#ef4444', '#f472b6'] },
    background: {
      angle: 98,
      from: '#2b1008',
      via: '#1a0808',
      to: '#26071b',
      orb1: hexToRgba('#fb923c', 0.17),
      orb2: hexToRgba('#ef4444', 0.15),
      orb3: hexToRgba('#f472b6', 0.12),
      grid: hexToRgba('#fb923c', 0.1),
      accent: '#fb923c',
      pattern: 'starfall',
    },
  },
  historia: {
    id: 'historia',
    label: 'Historia',
    trackId: 'story_lantern',
    logo: { angle: 240, stops: ['#94a3b8', '#a78bfa', '#38bdf8'] },
    background: {
      angle: 248,
      from: '#101726',
      via: '#0a0d1a',
      to: '#140f2e',
      orb1: hexToRgba('#94a3b8', 0.12),
      orb2: hexToRgba('#a78bfa', 0.15),
      orb3: hexToRgba('#38bdf8', 0.11),
      grid: hexToRgba('#a78bfa', 0.09),
      accent: '#a78bfa',
      pattern: 'moon',
    },
  },
  pause: {
    id: 'pause',
    label: 'Pausa',
    trackId: 'glass_pause',
    logo: { angle: 300, stops: ['#67e8f9', '#a5b4fc', '#f0abfc'] },
    background: {
      angle: 306,
      from: '#07182c',
      via: '#081226',
      to: '#190f2e',
      orb1: hexToRgba('#67e8f9', 0.16),
      orb2: hexToRgba('#a5b4fc', 0.14),
      orb3: hexToRgba('#f0abfc', 0.12),
      grid: hexToRgba('#67e8f9', 0.1),
      accent: '#67e8f9',
      pattern: 'glass',
    },
  },
  options: {
    id: 'options',
    label: 'Opciones',
    trackId: 'tuning_lantern',
    logo: { angle: 140, stops: ['#5eead4', '#93c5fd', '#c4b5fd'] },
    background: {
      angle: 146,
      from: '#0a1c1b',
      via: '#0a1218',
      to: '#12132d',
      orb1: hexToRgba('#5eead4', 0.14),
      orb2: hexToRgba('#93c5fd', 0.14),
      orb3: hexToRgba('#c4b5fd', 0.12),
      grid: hexToRgba('#93c5fd', 0.1),
      accent: '#5eead4',
      pattern: 'lantern',
    },
  },
  results: {
    id: 'results',
    label: 'Resultados',
    trackId: 'victory_horizon',
    logo: { angle: 45, stops: ['#fde047', '#fb7185', '#a855f7'] },
    background: {
      angle: 48,
      from: '#2b1d06',
      via: '#170a04',
      to: '#1e072e',
      orb1: hexToRgba('#fde047', 0.17),
      orb2: hexToRgba('#fb7185', 0.15),
      orb3: hexToRgba('#a855f7', 0.15),
      grid: hexToRgba('#fde047', 0.11),
      accent: '#fde047',
      pattern: 'victory',
    },
  },
  gameover: {
    id: 'gameover',
    label: 'Game Over',
    trackId: 'silent_combo',
    logo: { angle: 180, stops: ['#ef4444', '#b91c1c', '#a855f7'] },
    background: {
      angle: 188,
      from: '#26060b',
      via: '#140207',
      to: '#18052b',
      orb1: hexToRgba('#ef4444', 0.17),
      orb2: hexToRgba('#7f1d1d', 0.2),
      orb3: hexToRgba('#a855f7', 0.13),
      grid: hexToRgba('#ef4444', 0.1),
      accent: '#ef4444',
      pattern: 'glitch',
    },
  },
};

export const STAGE_THEME_LIST: StageTheme[] = Object.values(STAGE_THEMES);

export function themeForPhase(phase: string): StageTheme {
  switch (phase) {
    case 'solo':
      return STAGE_THEMES.solo;
    case 'local':
      return STAGE_THEMES.local;
    case 'multijugador':
      return STAGE_THEMES.multijugador;
    case 'crear':
      return STAGE_THEMES.crear;
    case 'tienda':
      return STAGE_THEMES.tienda;
    case 'eventos':
      return STAGE_THEMES.eventos;
    case 'historia':
      return STAGE_THEMES.historia;
    case 'results':
      return STAGE_THEMES.results;
    case 'gameover':
      return STAGE_THEMES.gameover;
    default:
      return STAGE_THEMES.hub;
  }
}

export function themeForMode(mode: string | null | undefined): StageTheme {
  if (mode && mode in STAGE_THEMES) return STAGE_THEMES[mode as StageThemeId];
  return STAGE_THEMES.hub;
}

export const PAUSE_THEME = STAGE_THEMES.pause;
export const OPTIONS_THEME = STAGE_THEMES.options;
export { DARK as STAGE_DARK_BASE };
