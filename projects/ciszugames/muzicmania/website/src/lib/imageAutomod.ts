/**
 * Validación y saneado técnico de imágenes de MuzicMania (Automod de
 * imágenes). Verifica firma real del archivo, límites de dimensiones/píxeles,
 * decodifica la imagen con sharp y la re-codifica sin metadatos EXIF/adicionales
 * para evitar polyglots y archivos maliciosos.
 *
 * En runtimes sin binarios nativos (Cloudflare Workers) sharp no se puede
 * cargar: se usa un validador puro en JS que comprueba magic bytes, formato y
 * dimensiones, y devuelve la imagen ya normalizada por el cliente (canvas PNG).
 */

export interface SanitizedImage {
  buffer: Buffer;
  contentType: string;
  ext: string;
  width: number;
  height: number;
}

const FORMATS: Record<string, { format: 'jpeg' | 'png' | 'webp'; ext: string; contentType: string }> = {
  'image/jpeg': { format: 'jpeg', ext: 'jpg', contentType: 'image/jpeg' },
  'image/png': { format: 'png', ext: 'png', contentType: 'image/png' },
  'image/webp': { format: 'webp', ext: 'webp', contentType: 'image/webp' },
};

function hasValidMagic(buffer: Buffer, mime: string): boolean {
  if (buffer.length < 12) return false;
  if (mime === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mime === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47
      && buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a;
  }
  if (mime === 'image/webp') {
    return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  }
  return false;
}

function pngDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 24) return null;
  if (buffer.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function jpegDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 4) return null;
  let index = 2;
  while (index + 4 < buffer.length) {
    if (buffer[index] !== 0xff) return null;
    while (index < buffer.length && buffer[index] === 0xff) index += 1;
    if (index >= buffer.length) return null;
    const marker = buffer[index];
    index += 1;
    if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (index + 2 > buffer.length) return null;
    const length = buffer.readUInt16BE(index);
    if (length < 2 || index + length > buffer.length) return null;
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isSof) {
      if (index + 7 > buffer.length) return null;
      return { height: buffer.readUInt16BE(index + 3), width: buffer.readUInt16BE(index + 5) };
    }
    index += length;
  }
  return null;
}

function webpDimensions(buffer: Buffer): { width: number; height: number } | null {
  if (buffer.length < 30) return null;
  const fourcc = buffer.toString('ascii', 12, 16);
  if (fourcc === 'VP8X') {
    const width = 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16));
    const height = 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16));
    return { width, height };
  }
  if (fourcc === 'VP8 ') {
    if (buffer[23] !== 0x9d || buffer[24] !== 0x01 || buffer[25] !== 0x2a) return null;
    const width = (buffer[26] | (buffer[27] << 8)) & 0x3fff;
    const height = (buffer[28] | (buffer[29] << 8)) & 0x3fff;
    return { width, height };
  }
  if (fourcc === 'VP8L') {
    if (buffer[20] !== 0x2f) return null;
    const b0 = buffer[21];
    const b1 = buffer[22];
    const b2 = buffer[23];
    const b3 = buffer[24];
    const width = 1 + (((b0 | (b1 << 8)) & 0x3fff));
    const height = 1 + ((((b1 >> 6) | (b2 << 2) | (b3 << 10)) & 0x3fff));
    return { width, height };
  }
  return null;
}

function imageDimensions(buffer: Buffer, mime: string): { width: number; height: number } | null {
  if (mime === 'image/png') return pngDimensions(buffer);
  if (mime === 'image/jpeg') return jpegDimensions(buffer);
  if (mime === 'image/webp') return webpDimensions(buffer);
  return null;
}

/**
 * Fallback sin native addons (Cloudflare Workers): valida firma, límites y
 * dimensiones reales. El editor ya convierte a PNG con canvas antes de subir,
 * por lo que no conserva metadatos EXIF/XMP.
 */
function sanitizeWithoutSharp(input: Buffer, declaredType: string, kind: 'avatar' | 'banner' | 'cover'): SanitizedImage | null {
  const spec = FORMATS[declaredType];
  if (!spec || !hasValidMagic(input, declaredType)) return null;
  const maxBytes = (kind === 'avatar' ? 5 : kind === 'cover' ? 3 : 8) * 1024 * 1024;
  if (input.length <= 0 || input.length > maxBytes) return null;
  const dims = imageDimensions(input, declaredType);
  if (!dims) return null;
  if (!dims.width || !dims.height) return null;
  const minSide = kind === 'cover' ? 1 : 32;
  if (dims.width < minSide || dims.height < minSide) return null;
  if (dims.width > 8192 || dims.height > 8192) return null;
  if (dims.width * dims.height > 40_000_000) return null;
  return {
    buffer: input,
    contentType: spec.contentType,
    ext: spec.ext,
    width: dims.width,
    height: dims.height,
  };
}

export async function sanitizeUploadedImage(input: Buffer, declaredType: string, kind: 'avatar' | 'banner' | 'cover'): Promise<SanitizedImage | null> {
  const spec = FORMATS[declaredType];
  if (!spec || !hasValidMagic(input, declaredType)) return null;
  if (input.length <= 0 || input.length > (kind === 'avatar' ? 5 : kind === 'cover' ? 3 : 8) * 1024 * 1024) return null;

  let sharp: typeof import('sharp').default | null = null;
  try {
    const mod = await import('sharp');
    sharp = (mod.default ?? mod) as typeof import('sharp').default;
  } catch {
    return sanitizeWithoutSharp(input, declaredType, kind);
  }

  const maxWidth = kind === 'avatar' ? 1024 : 2048;
  const maxHeight = kind === 'avatar' ? 1024 : kind === 'cover' ? 2048 : 1024;
  try {
    const pipeline = sharp(input, { failOn: 'error', limitInputPixels: 40_000_000 }).rotate();
    const metadata = await pipeline.metadata();
    if (!metadata.width || !metadata.height) return null;
    if (metadata.width < (kind === 'cover' ? 1 : 32) || metadata.height < (kind === 'cover' ? 1 : 32)) return null;
    if (metadata.width > 8192 || metadata.height > 8192) return null;
    const resized = sharp(input, { failOn: 'error', limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: maxWidth, height: maxHeight, fit: 'inside', withoutEnlargement: true });
    const output = await (spec.format === 'jpeg'
      ? resized.jpeg({ quality: 86, mozjpeg: true })
      : spec.format === 'webp'
        ? resized.webp({ quality: 86 })
        : resized.png({ compressionLevel: 9 })
    ).toBuffer();
    const outMeta = await sharp(output).metadata();
    if (!outMeta.width || !outMeta.height) return null;
    return { buffer: output, contentType: spec.contentType, ext: spec.ext, width: outMeta.width, height: outMeta.height };
  } catch {
    return null;
  }
}
