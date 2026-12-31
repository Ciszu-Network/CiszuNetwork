import { resolveAssetPath } from '@ciszunetwork/cdn';
import { TRACKS_DATA } from '@/data/tracks';

const ALBUM_SLUGS: Record<string, string> = {
  'Genesis Neon': 'genesis_neon',
  'Prism Overture': 'prism_overture',
};

export function albumSlugForTrack(trackId: string): string {
  if (trackId.startsWith('event_')) return 'seasonal_events';
  const track = TRACKS_DATA.find((item) => item.id === trackId);
  if (track) {
    return ALBUM_SLUGS[track.album] ?? track.album.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  }
  return 'genesis_neon';
}

export function musicAsset(trackId: string, file: string): string {
  return resolveAssetPath(`projects/muzicmania/content/music/albums/${albumSlugForTrack(trackId)}/${trackId}/${file}`);
}

export function trackAudio(trackId: string): string {
  return musicAsset(trackId, `${trackId}.ogg`);
}

export function trackCover(trackId: string): string {
  return musicAsset(trackId, 'cover.png');
}

export function trackDisc(trackId: string): string {
  return musicAsset(trackId, 'disc.svg');
}

export function trackBanner(trackId: string): string {
  return musicAsset(trackId, 'banner.png');
}

export function albumCover(albumName: string): string {
  const known = TRACKS_DATA.find((track) => track.album === albumName);
  const slug = known
    ? albumSlugForTrack(known.id)
    : albumName.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return resolveAssetPath(`projects/muzicmania/content/music/albums/${slug}/cover.png`);
}

/**
 * Candidatos de audio para un track, de más a menos preferente:
 *   1. CDN `.ogg`  — entrega oficial (Vorbis q5).
 *   2. CDN `.opus` — derivada 96k (menos peso).
 *   3. CDN `.mp3`  — demo universal 192k.
 *   4. Pública `.ogg` — copia local de DEV (`/music/albums/...`).
 */
export function trackAudioCandidates(trackId: string): string[] {
  const album = albumSlugForTrack(trackId);
  return [
    trackAudio(trackId),
    musicAsset(trackId, `${trackId}.opus`),
    musicAsset(trackId, `${trackId}.mp3`),
    `/music/albums/${album}/${trackId}/${trackId}.ogg`,
  ];
}

/**
 * Crea un elemento `<audio>` que reproduce un track con FALLBACK automático:
 * prueba cada candidato en orden y usa el primero que cargue correctamente.
 */
export function createTrackAudio(
  trackId: string,
  opts?: { volume?: number; loop?: boolean; preload?: 'auto' | 'metadata' | 'none'; timeoutMs?: number; crossOrigin?: string; audioUrl?: string }
): { audio: HTMLAudioElement; used: () => string } {
  const baseCandidates = trackAudioCandidates(trackId);
  const candidates = opts?.audioUrl
    ? Array.from(new Set([opts.audioUrl, ...baseCandidates]))
    : baseCandidates;
  const timeoutMs = opts?.timeoutMs ?? 8000;
  const audio = new Audio();
  audio.preload = opts?.preload ?? 'auto';
  if (typeof opts?.volume === 'number') audio.volume = opts.volume;
  if (opts?.loop) audio.loop = true;
  if (opts?.crossOrigin) audio.crossOrigin = opts.crossOrigin;

  let idx = 0;
  let settled = false;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const clearTimer = () => {
    if (timeoutId) { clearTimeout(timeoutId); timeoutId = null; }
  };

  const loadCandidate = (i: number) => {
    if (i >= candidates.length || settled) return;
    idx = i + 1;
    audio.src = candidates[i];
    clearTimer();
    timeoutId = setTimeout(() => {
      if (!settled) loadCandidate(idx);
    }, timeoutMs);
  };

  const onOk = () => { settled = true; clearTimer(); };
  audio.addEventListener('loadeddata', onOk);
  audio.addEventListener('canplay', onOk);
  audio.addEventListener('error', () => {
    if (!settled) loadCandidate(idx);
  });

  loadCandidate(0);
  return {
    audio,
    used: () => candidates[idx - 1] ?? candidates[0],
  };
}
