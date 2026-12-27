import sharp from 'sharp';

/**
 * Validación y saneado técnico de avatares/banners de MuzicMania (Automod de
 * imágenes). Verifica firma real del archivo, límites de dimensiones/píxeles,
 * decodifica la imagen con sharp y la re-codifica sin metadatos EXIF/adicionales
 * para evitar polyglots y archivos maliciosos. La moderación semántica de
 * desnudos/violencia se complementa con reportes y revisión staff.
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

export async function sanitizeUploadedImage(input: Buffer, declaredType: string, kind: 'avatar' | 'banner' | 'cover'): Promise<SanitizedImage | null> {
  const spec = FORMATS[declaredType];
  if (!spec || !hasValidMagic(input, declaredType)) return null;
  if (input.length <= 0 || input.length > (kind === 'avatar' ? 5 : kind === 'cover' ? 3 : 8) * 1024 * 1024) return null;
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
