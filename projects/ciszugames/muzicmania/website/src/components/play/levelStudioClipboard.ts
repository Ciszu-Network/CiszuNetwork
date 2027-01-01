import type { CustomLevelDetail } from '@/lib/editor/editorModel';
import type { ChartData, LevelDifficulty } from '@/types/level';

const STORAGE_PREFIX = 'muzicmania:rhythmor:clipboard:';
const VALID_DIFFICULTIES: LevelDifficulty[] = ['Easy', 'Normal', 'Hard', 'Convert', 'Expert', 'Unclassified'];

export interface LevelClipboardPayload {
  description: string;
  track_id: string;
  difficulty: LevelDifficulty;
  bpm: number;
  chart_offset: number;
  artist: string;
  album_id: string | null;
  audio_url: string | null;
  cover_url: string | null;
  disc_url: string | null;
  source_url: string | null;
  license: string | null;
  license_url: string | null;
  duration_sec: number;
  chart: ChartData;
}

export interface LevelClipboardSnapshot {
  version: 1;
  copiedAt: string;
  sourceId: string;
  title: string;
  payload: LevelClipboardPayload;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.min(max, Math.max(min, numeric));
}

function cleanString(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

function sanitizeChart(raw: ChartData | null | undefined, offset: number): ChartData {
  let chart: ChartData;
  try {
    chart = JSON.parse(JSON.stringify(raw ?? { formatVersion: '1.0', offset, notes: [] })) as ChartData;
  } catch {
    chart = { formatVersion: '1.0', offset, notes: [] };
  }
  if (!chart || typeof chart !== 'object') chart = { formatVersion: '1.0', offset, notes: [] };
  chart.formatVersion = typeof chart.formatVersion === 'string' && chart.formatVersion.trim() ? chart.formatVersion.slice(0, 12) : '1.0';
  chart.offset = offset;
  chart.notes = Array.isArray(chart.notes) ? chart.notes : [];
  if (chart.meta && typeof chart.meta === 'object') {
    const meta = { ...(chart.meta as Record<string, unknown>) };
    delete meta.deletedAt;
    delete meta.deletedFromStatus;
    delete meta.deletedFromArchived;
    chart.meta = meta as ChartData['meta'];
  }
  return chart;
}

/** Crea un snapshot serializable de un nivel detallado para copiar/pegar entre borradores. */
export function buildLevelClipboardSnapshot(level: CustomLevelDetail): LevelClipboardSnapshot {
  const difficulty = VALID_DIFFICULTIES.includes(level.difficulty) ? level.difficulty : 'Normal';
  const chartOffset = clampNumber(level.chart_offset ?? level.chart?.offset, -30, 30, 0);
  const audioUrl = cleanString(level.audio_url, 500);
  const durationSec = Math.round(clampNumber(level.duration_sec, 0, 3600, 0));
  const title = String(level.title ?? '').trim().slice(0, 120) || 'Nivel sin título';
  return {
    version: 1,
    copiedAt: new Date().toISOString(),
    sourceId: level.id,
    title,
    payload: {
      description: String(level.description ?? '').trim().slice(0, 600),
      track_id: String(level.track_id ?? '').trim().slice(0, 80) || 'custom',
      difficulty,
      bpm: clampNumber(level.bpm, 40, 400, 120),
      chart_offset: chartOffset,
      artist: audioUrl ? String(level.artist ?? '').trim().slice(0, 120) : 'MuzicMania',
      album_id: cleanString(level.album_id ?? level.album?.id, 64),
      audio_url: audioUrl,
      cover_url: cleanString(level.cover_url, 500),
      disc_url: cleanString(level.disc_url, 500),
      source_url: cleanString(level.source_url, 500),
      license: cleanString(level.license, 120),
      license_url: cleanString(level.license_url, 500),
      duration_sec: durationSec,
      chart: sanitizeChart(level.chart, chartOffset),
    },
  };
}

/** Payload exacto que espera POST /api/levels (siempre como borrador comunitario, nunca oficial). */
export function buildCreateLevelPayload(snapshot: LevelClipboardSnapshot, title: string): Record<string, unknown> {
  return {
    title: title.trim().slice(0, 120),
    ...snapshot.payload,
    chart: { ...snapshot.payload.chart, offset: snapshot.payload.chart_offset },
  };
}

/**
 * Devuelve el siguiente título libre tipo "… (copia)", "(copia 2)"…
 * Recorta la base para no superar el máximo de 120 caracteres del API.
 */
export function nextCopyTitle(baseTitle: string, usedLowerTitles: Set<string>): string {
  const root = String(baseTitle ?? '').trim().replace(/\s*\(copia(?:\s+\d+)?\)\s*$/i, '').trim() || 'Nivel';
  for (let index = 1; index <= 50; index += 1) {
    const suffix = index === 1 ? ' (copia)' : ` (copia ${index})`;
    const maxRootLength = 120 - suffix.length;
    const candidate = `${root.slice(0, maxRootLength).trim()}${suffix}`;
    if (!usedLowerTitles.has(candidate.toLowerCase())) return candidate;
  }
  const fallbackSuffix = ` (copia ${Date.now().toString().slice(-4)})`;
  return `${root.slice(0, 120 - fallbackSuffix.length).trim()}${fallbackSuffix}`;
}

function storageKey(userId: string | null): string {
  return `${STORAGE_PREFIX}${userId ?? 'guest'}`;
}

function isSnapshot(value: unknown): value is LevelClipboardSnapshot {
  if (!value || typeof value !== 'object') return false;
  const snapshot = value as Partial<LevelClipboardSnapshot>;
  if (snapshot.version !== 1 || typeof snapshot.title !== 'string' || !snapshot.title.trim()) return false;
  if (!snapshot.payload || typeof snapshot.payload !== 'object') return false;
  const payload = snapshot.payload as Partial<LevelClipboardPayload>;
  return Boolean(
    payload.chart
    && typeof payload.chart === 'object'
    && Array.isArray(payload.chart.notes)
    && typeof payload.track_id === 'string',
  );
}

export function readStoredClipboard(userId: string | null): LevelClipboardSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSnapshot(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Persiste el snapshot en localStorage; devuelve false si el navegador bloquea el almacenamiento. */
export function writeStoredClipboard(userId: string | null, snapshot: LevelClipboardSnapshot): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function clearStoredClipboard(userId: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(storageKey(userId));
  } catch {
    /* almacenamiento no disponible */
  }
}

/** Traduce códigos/errores del API a mensajes en español para los toasts. */
export function describeLevelApiError(message: string, fallback: string): string {
  const clean = String(message ?? '').trim();
  const map: Record<string, string> = {
    rate_limited: 'Demasiadas operaciones seguidas. Espera unos segundos antes de crear otra copia.',
    unauthorized: 'Inicia sesión para guardar copias.',
    title_taken: 'Ya existe un nivel con ese nombre. Elige otro título.',
    invalid_chart: 'El chart del nivel no es válido para crear una copia.',
    invalid_audio_url: 'El audio del nivel no es una URL válida del bucket comunitario.',
    invalid_cover_url: 'La portada del nivel no tiene una URL válida.',
    invalid_disc_url: 'El disco del nivel no tiene una URL válida.',
    invalid_source_url: 'La fuente del nivel no tiene una URL válida.',
    invalid_license_url: 'La URL de licencia del nivel no es válida.',
    license_required: 'El nivel usa audio propio y necesita una licencia para copiarse.',
    artist_required: 'El nivel usa audio propio y necesita un autor para copiarse.',
    album_not_allowed: 'No puedes añadir niveles a ese álbum.',
    album_not_found: 'El álbum del nivel ya no existe.',
    not_found: 'El nivel ya no está disponible.',
    unauthorized_official_editor: 'No tienes permisos para copiar niveles oficiales.',
    forbidden_official_editor: 'No tienes permisos para copiar niveles oficiales.',
  };
  if (map[clean]) return map[clean];
  if (!clean || /^[a-z0-9_]+$/.test(clean)) return fallback;
  return clean;
}
