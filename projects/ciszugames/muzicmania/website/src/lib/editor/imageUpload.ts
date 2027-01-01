import { supabase } from '@/config/supabase';

const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
const MAX_SIDE = 2048;

export interface EditorImageUploadResult {
  url: string;
  width: number;
  height: number;
}

async function loadImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
  if (typeof window === 'undefined') throw new Error('La subida de imágenes solo está disponible en el navegador.');
  if (file.size <= 0) throw new Error('El archivo está vacío.');
  if (file.size > MAX_SOURCE_BYTES) throw new Error('La imagen supera el límite de 20 MB.');
  const url = URL.createObjectURL(file);
  try {
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file);
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => { try { bitmap.close(); } catch { /* noop */ } URL.revokeObjectURL(url); },
        };
      } catch {
        /* probar con HTMLImageElement (SVG, ICO, formatos raros) */
      }
    }
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('El archivo no es una imagen válida o el formato no se puede decodificar.'));
      image.src = url;
    });
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    if (!width || !height) throw new Error('La imagen no tiene dimensiones válidas.');
    return { source: image, width, height, cleanup: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error instanceof Error ? error : new Error('No se pudo leer la imagen.');
  }
}

/** Convierte cualquier formato de imagen soportado por el navegador a PNG seguro para subir. */
export async function normalizeEditorImage(file: File): Promise<File> {
  const loaded = await loadImage(file);
  try {
    const ratio = Math.min(1, MAX_SIDE / Math.max(loaded.width, loaded.height));
    const targetW = Math.max(1, Math.round(loaded.width * ratio));
    const targetH = Math.max(1, Math.round(loaded.height * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('El navegador no permite procesar imágenes en este momento.');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(loaded.source, 0, 0, targetW, targetH);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('No se pudo convertir la imagen.');
    const baseName = (file.name || 'imagen').replace(/\.[^.]+$/, '').slice(0, 48) || 'imagen';
    return new File([blob], `${baseName}.png`, { type: 'image/png' });
  } finally {
    loaded.cleanup();
  }
}

async function editorToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function readUploadError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string; message?: string; issue?: string; detail?: string };
    const code = data.message ?? data.issue ?? data.error ?? '';
    const map: Record<string, string> = {
      unauthorized: 'Inicia sesión para subir archivos.',
      rate_limited: 'Demasiadas subidas seguidas. Espera un momento.',
      storage_unavailable: 'El almacenamiento de archivos no está disponible en este entorno.',
      file_required: 'No se recibió el archivo.',
      invalid_file_type: 'Tipo de archivo no permitido.',
      invalid_image: 'La imagen no es válida o supera el límite de 3 MB.',
      invalid_audio_file: 'El archivo no parece un audio válido.',
      file_too_large: `El archivo supera el tamaño máximo permitido${data.detail ? ` (${data.detail})` : ''}.`,
      upload_failed: 'No se pudo guardar el archivo en el almacenamiento.',
      bot_account_restricted: 'Las cuentas bot no pueden subir archivos.',
    };
    if (data.error && map[data.error]) return map[data.error];
    if (code && code !== 'Error del servidor') return code;
    if (data.detail) return data.detail.slice(0, 180);
  } catch {
    /* respuesta no JSON (p. ej. límite del servidor) */
  }
  if (response.status === 413) return 'El archivo es demasiado grande para el servidor (máximo 25 MB).';
  if (response.status === 401) return 'Inicia sesión para subir archivos.';
  if (response.status === 500 || response.status === 502) return 'El servidor de subidas falló. Inténtalo de nuevo.';
  return `No se pudo subir el archivo (HTTP ${response.status}).`;
}

/** Sube una imagen del editor (portada, fondo o capa de imagen) en cualquier formato. */
export async function uploadEditorImage(file: File, kindLabel: 'cover' | 'background' | 'image' | 'disc' = 'cover'): Promise<EditorImageUploadResult> {
  const normalized = await normalizeEditorImage(file);
  if (normalized.size > 3 * 1024 * 1024) {
    throw new Error(`La imagen ${kindLabel === 'background' ? 'de fondo' : kindLabel === 'image' ? 'de la capa' : kindLabel === 'disc' ? 'del disco' : 'de portada'} es demasiado pesada tras convertirla (máximo 3 MB). Usa una imagen más pequeña.`);
  }
  const form = new FormData();
  form.set('file', normalized);
  form.set('kind', 'cover');
  form.set('purpose', 'level');
  const token = await editorToken();
  let elevation = '';
  try {
    elevation = typeof window !== 'undefined' ? window.sessionStorage.getItem('ciszu-staff-elevation:muzicmania') ?? '' : '';
  } catch { /* storage no disponible */ }
  const response = await fetch('/api/community/upload?purpose=level', {
    method: 'POST',
    body: form,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(elevation ? { 'x-staff-elevation': elevation } : {}),
    },
  });
  if (!response.ok) throw new Error(await readUploadError(response));
  const data = (await response.json().catch(() => ({}))) as { url?: string };
  if (!data.url) throw new Error('El servidor no devolvió la URL de la imagen.');
  return { url: data.url, width: 0, height: 0 };
}

export function isValidImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}
