export const MUZIC_LEVEL_AUTHOR = 'MuzicMania';
export const UNKNOWN_LEVEL_AUTHOR = 'Sin autor declarado';
export const UNDECLARED_ALBUM = 'Álbum no declarado';
export const UNDECLARED_UPLOADER = 'Sin declarar';
export const UNDECLARED_DATA = 'No declarado';
/** Retención de niveles en la papelera antes de borrarse definitivamente. */
export const LEVEL_TRASH_RETENTION_DAYS = 10;
export const LEVEL_TRASH_RETENTION_MS = LEVEL_TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000;

export interface LevelAuthorSource {
  audio_url?: string | null;
  artist?: string | null;
  author?: string | null;
  official?: boolean | null;
  uploaded_by?: string | null;
  publisher?: {
    id?: string | null;
    username?: string | null;
    display_name?: string | null;
  } | null;
}

/** Nombre visible del perfil que subió el nivel, si está disponible. */
export function uploaderNameFrom(row: LevelAuthorSource): string | null {
  const explicit = typeof row.uploaded_by === 'string' ? row.uploaded_by.trim() : '';
  if (explicit) return explicit;
  const publisher = row.publisher;
  const name = publisher?.display_name?.trim() || publisher?.username?.trim();
  return name || null;
}

/**
 * "Subido por": para oficiales es MuzicMania; para niveles comunitarios es el
 * perfil real (publisher/uploaded_by) y nunca "Sin declarar" si hay usuario.
 */
export function resolveUploaderName(row: LevelAuthorSource, fallback = UNDECLARED_UPLOADER): string {
  if (row.official) return MUZIC_LEVEL_AUTHOR;
  return uploaderNameFrom(row) || fallback;
}

/**
 * Autor mostrado del nivel:
 * - Oficial: MuzicMania.
 * - Con audio propio: el artista declarado o, si falta, el uploader real.
 * - Nivel sobre canción del catálogo: el uploader real (creador del chart),
 *   no un "MuzicMania" genérico ni "Sin autor declarado".
 */
export function resolveLevelAuthor(row: LevelAuthorSource, opts?: { uploadedBy?: string | null }): string {
  if (row.official) return MUZIC_LEVEL_AUTHOR;
  const declared = typeof row.artist === 'string' ? row.artist.trim() : '';
  const uploader = (uploaderNameFrom(row) ?? opts?.uploadedBy ?? '').trim();
  const hasAudio = typeof row.audio_url === 'string' && row.audio_url.trim().length > 0;
  if (hasAudio) {
    if (declared) return declared;
    return uploader || UNKNOWN_LEVEL_AUTHOR;
  }
  if (uploader) return uploader;
  if (declared && declared !== MUZIC_LEVEL_AUTHOR) return declared;
  return UNKNOWN_LEVEL_AUTHOR;
}

export function resolveAlbumName(row: { album?: { name?: string | null } | null; album_id?: string | null }): string {
  const name = row.album?.name?.trim();
  return name || UNDECLARED_ALBUM;
}

export function isUndeclaredAlbumName(name?: string | null): boolean {
  const value = (name ?? '').trim().toLowerCase();
  return !value || value === UNDECLARED_ALBUM.toLowerCase() || value === 'sin álbum' || value === 'sin album';
}

export type ComplexityKey = 'easy' | 'normal' | 'hard' | 'expert';

export function complexityForDifficultyName(difficulty?: string | null): ComplexityKey {
  switch (String(difficulty ?? '').trim().toLowerCase()) {
    case 'easy': return 'easy';
    case 'normal': return 'normal';
    case 'hard':
    case 'convert': return 'hard';
    case 'expert': return 'expert';
    default: return 'normal';
  }
}

export function complexityLabel(complexity?: string | null, difficulty?: string | null): string {
  const key = String(complexity ?? '').trim().toLowerCase() || complexityForDifficultyName(difficulty);
  switch (key) {
    case 'easy': return 'Fácil';
    case 'normal': return 'Normal';
    case 'hard': return 'Difícil';
    case 'expert': return 'Experto';
    default: return UNDECLARED_DATA;
  }
}

export function deletedAtOfChart(chart: unknown): string | null {
  if (!chart || typeof chart !== 'object') return null;
  const meta = (chart as { meta?: Record<string, unknown> }).meta;
  const raw = meta && typeof meta === 'object' ? meta.deletedAt : null;
  return typeof raw === 'string' && raw.trim() ? raw : null;
}
