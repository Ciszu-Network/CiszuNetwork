export const MUZIC_LEVEL_AUTHOR = 'MuzicMania';
export const UNKNOWN_LEVEL_AUTHOR = 'Sin autor declarado';
export const UNDECLARED_ALBUM = 'Álbum no declarado';

export interface LevelAuthorSource {
  audio_url?: string | null;
  artist?: string | null;
}

/** Autor de la música del nivel: catálogo MuzicMania o autor declarado/detectado. */
export function resolveLevelAuthor(row: LevelAuthorSource): string {
  if (!row.audio_url) return MUZIC_LEVEL_AUTHOR;
  const declared = typeof row.artist === 'string' ? row.artist.trim() : '';
  return declared || UNKNOWN_LEVEL_AUTHOR;
}
