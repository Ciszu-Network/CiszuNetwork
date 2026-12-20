// Codifica la ruta relativa (espacios, acentos) sin tocar separadores '/' ni
// secuencias %XX ya codificadas. Las rutas del repo tienen espacios
// (ej: 'logos/images/not-outline/...') que rompen preload/img si no se
// codifican: el navegador no coincidía el preload con el src final.
export function encodePath(p: string): string {
  return p
    .split('/')
    .map((seg) => encodeURI(seg))
    .join('/');
}

export const DEFAULT_CDN_BASE =
  'https://obwzzmbvkrcscqwptlqo.supabase.co/storage/v1/object/public/ciszu-cdn';
export const DEFAULT_CDN_PUBLIC_BASE =
  'https://obwzzmbvkrcscqwptlqo.supabase.co/storage/v1/object/public';

function normalizeBase(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

function isLocalCdnBase(value: string): boolean {
  try {
    const host = new URL(value).hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  } catch {
    return /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?(?:\/|$)/i.test(value);
  }
}

/**
 * Base configurada para el CDN en runtime. En builds de producción se ignora
 * cualquier valor local (localhost/127.0.0.1) que pueda venir de `.env.local`
 * de desarrollo: los assets públicos siempre deben apuntar al CDN canónico.
 */
export function configuredCdnBase(): string | undefined {
  const raw = normalizeBase(process.env.NEXT_PUBLIC_CDN_URL || '');
  if (!raw) return undefined;
  if (process.env.NODE_ENV === 'production' && isLocalCdnBase(raw)) return undefined;
  return raw;
}

/** Base pública del CDN; en producción nunca cae a una ruta local. */
export function getCdnBase(): string {
  return configuredCdnBase() ?? DEFAULT_CDN_BASE;
}

/**
 * Base para resolver assets en componentes: en desarrollo sin CDN devuelve
 * undefined para usar rutas locales; en producción usa siempre el CDN.
 */
export function cdnBaseForRuntime(): string | undefined {
  return (
    configuredCdnBase() ??
    (process.env.NODE_ENV === 'production' ? DEFAULT_CDN_BASE : undefined)
  );
}

export function assetUrl(path: string): string {
  return `${getCdnBase()}/${encodePath(path.replace(/^\//, ''))}`;
}

export function getContentType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() as string;
  const map: Record<string, string> = {
    svg: 'image/svg+xml',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    avif: 'image/avif',
    gif: 'image/gif',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    opus: 'audio/opus',
    flac: 'audio/flac',
    m4a: 'audio/mp4',
    aac: 'audio/aac',
    pdf: 'application/pdf',
    json: 'application/json',
    ico: 'image/x-icon',
  };
  return map[ext] || 'application/octet-stream';
}
