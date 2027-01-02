import type { LoadedLevel } from '@/data/levels';
import type { Track } from '@/data/tracks';
import { createTrackAudio } from '@/utils/musicAssets';

function isImageUrl(value: unknown): value is string {
  const raw = String(value ?? '').trim();
  return Boolean(raw) && (/^(https?:\/\/|data:image\/|\/)/i.test(raw));
}

function loadImage(url: string, timeoutMs = 7000): Promise<void> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') { resolve(); return; }
    const img = new Image();
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve();
    };
    const timer = window.setTimeout(done, timeoutMs);
    img.onload = () => {
      if (typeof img.decode === 'function') {
        void img.decode().catch(() => undefined).finally(done);
      } else {
        done();
      }
    };
    img.onerror = done;
    img.decoding = 'async';
    img.src = url;
  });
}

function preloadAudio(track: Track, audioUrl: string | undefined, timeoutMs = 6500): Promise<void> {
  return new Promise((resolve) => {
    if (typeof Audio === 'undefined') { resolve(); return; }
    let settled = false;
    let audio: HTMLAudioElement | null = null;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (audio) {
        audio.removeEventListener('canplay', finish);
        audio.removeEventListener('loadeddata', finish);
        audio.removeEventListener('error', finish);
        try { audio.pause(); audio.src = ''; } catch { /* noop */ }
      }
      resolve();
    };
    const timer = window.setTimeout(finish, timeoutMs);
    try {
      const created = createTrackAudio(track.id, {
        preload: 'auto',
        timeoutMs: Math.max(1500, timeoutMs - 500),
        ...(audioUrl ? { audioUrl } : {}),
      });
      audio = created.audio;
      try { audio.load(); } catch { /* noop */ }
      audio.addEventListener('canplay', finish, { once: true });
      audio.addEventListener('loadeddata', finish, { once: true });
      audio.addEventListener('error', finish, { once: true });
    } catch {
      finish();
    }
  });
}

/**
 * Precarga imágenes de fondos/eventos/elementos y el audio antes de iniciar
 * el gameplay. Devuelve cuando todo está listo o al agotar los timeouts para
 * no bloquear indefinidamente si un recurso externo falla.
 */
export async function preloadLevelAssets(
  level: LoadedLevel,
  track: Track,
  onProgress?: (percent: number, label: string) => void,
): Promise<void> {
  const urls = new Set<string>();
  const add = (value: unknown) => { if (isImageUrl(value)) urls.add(String(value).trim()); };
  const config = level.config;
  const chart = level.chart;
  add(track.cover_url);
  add(track.disc_url);
  add(config.files.banner);
  add(config.files.disc);
  add(config.backgroundUrl);
  for (const event of level.events?.events ?? []) {
    if (event.type === 'background_change') add(event.data);
  }
  for (const event of chart?.events ?? []) {
    if (event.type === 'background_change') add(event.data);
  }
  for (const element of chart?.elements ?? []) {
    add(element.imageUrl);
  }
  for (const layer of chart?.scene?.layers ?? []) {
    void layer;
  }
  // Solo URLs de imagen reales (evita intentar cargar audio como imagen).
  for (const candidate of [...urls]) {
    if (/\.(mp3|ogg|wav|m4a|aac|flac)(\?|$)/i.test(candidate)) urls.delete(candidate);
  }
  const list = Array.from(urls);
  const report = (percent: number, label: string) => onProgress?.(Math.max(0, Math.min(100, Math.round(percent))), label);
  report(4, 'Preparando recursos del nivel…');
  let loaded = 0;
  await Promise.all(list.map(async (url) => {
    await loadImage(url);
    loaded += 1;
    report(4 + (loaded / Math.max(1, list.length)) * 66, `Cargando recursos (${loaded}/${list.length})…`);
  }));
  report(74, 'Cargando pista de audio…');
  const audioUrl = config.files.audio || track.url || undefined;
  if (audioUrl || track.id) {
    await preloadAudio(track, audioUrl);
  }
  report(90, 'Preparando escenario e interfaz…');
  try {
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
    if (fonts?.ready) {
      await Promise.race([
        fonts.ready,
        new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
      ]);
    }
  } catch { /* fuentes opcionales */ }
  report(100, 'Nivel listo');
}
