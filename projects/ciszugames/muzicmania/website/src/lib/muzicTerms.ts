/**
 * Terminología oficial de MuzicMania.
 *
 * Estas palabras son la identidad del juego: se usan en la web, el juego, el
 * launcher y la documentación. No son simples etiquetas: mantienen el tono
 * musical de la marca.
 */

export const MUZIC_TERMS = {
  currency: 'Beatz',
  currencyShort: 'BZ',
  xp: 'Ivoryexps',
  level: 'Melodevyl',
  levels: 'Melodevyls',
  album: 'Albumony',
  albums: 'Albumenies',
  score: 'Partitura',
  editor: 'Rhythmor',
  tempo: 'Tempo',
  bps: 'Measure',
  arrows: 'Arrows Scale',
  staff: 'Stave',
  notifications: 'Timbre',
  social: 'VibeWave',
} as const;

export const MUZIC_DIFFICULTIES = [
  { id: 'acoustics', name: 'Acoustics', tier: 'Fácil', color: '#34d399' },
  { id: 'tuning', name: 'Tuning', tier: 'Normal', color: '#22d3ee' },
  { id: 'chorus', name: 'Chorus', tier: 'Difícil', color: '#a78bfa' },
  { id: 'convert', name: 'Convert', tier: 'Muy difícil', color: '#f472b6' },
  { id: 'symphony', name: 'Symphony', tier: 'Experto', color: '#f59e0b' },
] as const;

export function difficultyLabel(name: string, tier?: string): string {
  const legacy: Record<string, string> = {
    easy: 'Acoustics',
    normal: 'Tuning',
    hard: 'Chorus',
    expert: 'Symphony',
    convert: 'Convert',
    unclassified: 'Sin clasificar',
  };
  const found = MUZIC_DIFFICULTIES.find(
    (item) => item.name.toLowerCase() === name.toLowerCase() || item.id === name.toLowerCase(),
  );
  const resolvedName = found?.name ?? legacy[name.toLowerCase()] ?? name;
  const resolvedTier = tier ?? MUZIC_DIFFICULTIES.find((item) => item.name === resolvedName)?.tier;
  return resolvedTier ? `${resolvedName} (${resolvedTier})` : resolvedName;
}

export const MUZIC_THEMES = {
  dark: { id: 'dark', name: 'Chanson Dirge', label: 'Chanson Dirge (dark)' },
  light: { id: 'light', name: 'Hymn Chant', label: 'Hymn Chant (light)' },
} as const;

/**
 * Rangos 1-100. El último (100) es Piano. La progresión va de la voz y la
 * percusión hasta los instrumentos de teclado, pasando por vientos y cuerdas.
 */
export const MUZIC_RANKS = [
  'A cappella', 'Baton', 'Percussion', 'Soprano', 'Alto', 'Tenor', 'Baritone', 'Bass', 'Mezzo', 'Countertenor',
  'Choir', 'Ensemble', 'Quartet', 'Quintet', 'Octet', 'Orchestra', 'Chamber', 'Symphony', 'Philharmonic', 'Concertmaster',
  'Maestro', 'Virtuoso', 'Soloist', 'Aria', 'Bel Canto', 'Coloratura', 'Falsetto', 'Vibrato', 'Legato', 'Staccato',
  'Crescendo', 'Diminuendo', 'Fermata', 'Cadenza', 'Overture', 'Prelude', 'Etude', 'Nocturne', 'Ballad', 'Anthem',
  'Hymn', 'Dirge', 'Requiem', 'Serenade', 'Sonata', 'Concerto', 'Fugue', 'Canon', 'Rondo', 'Waltz',
  'Mazurka', 'Polka', 'Tango', 'Bolero', 'Salsa', 'Bossa Nova', 'Swing', 'Blues', 'Jazz', 'Ragtime',
  'Gospel', 'Soul', 'Funk', 'Disco', 'Techno', 'Trance', 'House', 'Dubstep', 'Lo-fi', 'Chiptune',
  'Acoustic', 'Electric', 'Analog', 'Digital', 'Synth', 'Sampler', 'Sequencer', 'Mixer', 'Turntable', 'Theremin',
  'Glass Harmonica', 'Waterphone', 'Hang', 'Kalimba', 'Mbira', 'Marimba', 'Vibraphone', 'Glockenspiel', 'Celesta', 'Xylophone',
  'Timpani', 'Snare', 'Bass Drum', 'Cymbals', 'Gong', 'Tambourine', 'Harpsichord', 'Organ', 'Accordion', 'Piano',
];

export function rankForLevel(level: number): { level: number; name: string } {
  const index = Math.max(1, Math.min(100, Math.trunc(level))) - 1;
  return { level: index + 1, name: MUZIC_RANKS[index] ?? 'A cappella' };
}
