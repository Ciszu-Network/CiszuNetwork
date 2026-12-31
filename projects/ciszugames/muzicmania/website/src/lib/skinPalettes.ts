/**
 * Estilos de color de skins de flecha/estela (propuesta de paletas y tintes).
 *
 * Cada usuario puede guardar hasta 4 paletas. Una paleta contiene tintes de
 * detección: cada tinte elige un color fuente (con cuentagotas o selector),
 * cuánto se extrae/abarca alrededor de ese color (0 = exacto, 100 = amplio) y
 * cuánto se desplaza su hue/saturación/brillo. Al aplicar la paleta a una skin
 * se transforman solo los colores que caen dentro de cada tinte.
 */

export const MAX_SKIN_PALETTES = 4;
export const MAX_TINTS_PER_PALETTE = 24;
export const HOLD_RECORD_THRESHOLD_SECONDS = 0.5;

export interface SkinTint {
  id: string;
  source: string;
  hueShift: number;
  saturationShift: number;
  valueShift: number;
  extraction: number;
}

export interface SkinPalette {
  id: string;
  name: string;
  tints: SkinTint[];
}

export interface LaneSkinConfig {
  arrow: string;
  tail: string;
  arrowPaletteId: string | null;
  tailPaletteId: string | null;
  /** Skin de partículas ("splash") por tecla. Vacío = usar la equipada global. */
  particle?: string;
  particlePaletteId?: string | null;
}

export interface SkinLoadout {
  lanes: [LaneSkinConfig, LaneSkinConfig, LaneSkinConfig, LaneSkinConfig];
}

export const DEFAULT_TAIL_ASSET = 'default_tail';

export function tailAssetId(arrowId: string): string {
  return `${arrowId}_tail`;
}

export function arrowAssetFromTail(tailId: string): string | null {
  if (!tailId.endsWith('_tail')) return null;
  return tailId.slice(0, -'_tail'.length);
}

export function defaultLaneSkinConfig(): LaneSkinConfig {
  return {
    arrow: 'default',
    tail: DEFAULT_TAIL_ASSET,
    arrowPaletteId: null,
    tailPaletteId: null,
    particle: '',
    particlePaletteId: null,
  };
}

export function defaultSkinLoadout(): SkinLoadout {
  return {
    lanes: [
      defaultLaneSkinConfig(),
      defaultLaneSkinConfig(),
      defaultLaneSkinConfig(),
      defaultLaneSkinConfig(),
    ],
  };
}

export function normalizeHexColor(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  let value = raw.trim().toLowerCase();
  if (!value.startsWith('#')) return null;
  value = value.slice(1);
  if (value.length === 3) value = value.split('').map((c) => c + c).join('');
  if (value.length === 8) {
    if (!/^[0-9a-f]{8}$/.test(value)) return null;
    value = value.slice(0, 6);
  }
  if (!/^[0-9a-f]{6}$/.test(value)) return null;
  return `#${value}`;
}

export function sanitizeHexColor(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(trimmed) || /^#[0-9a-f]{6}$/.test(trimmed) || /^#[0-9a-f]{8}$/.test(trimmed)) {
    return normalizeHexColor(trimmed);
  }
  const rgb = parseColor(trimmed);
  if (!rgb) return null;
  return rgbToHex(rgb.r, rgb.g, rgb.b);
}

interface RGBA { r: number; g: number; b: number; a: number }

export function parseColor(raw: string): RGBA | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim().toLowerCase();
  if (value.startsWith('#')) {
    let hex = value.slice(1);
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    if (hex.length === 4) hex = hex.split('').map((c) => c + c).join('');
    if (hex.length === 6 || hex.length === 8) {
      if (!/^[0-9a-f]+$/.test(hex)) return null;
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
        a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1,
      };
    }
    return null;
  }
  const rgbMatch = value.match(/^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (!rgbMatch) return null;
  let a = 1;
  if (rgbMatch[4] !== undefined) {
    a = rgbMatch[4].endsWith('%') ? parseFloat(rgbMatch[4]) / 100 : parseFloat(rgbMatch[4]);
  }
  return {
    r: Math.max(0, Math.min(255, Number(rgbMatch[1]))),
    g: Math.max(0, Math.min(255, Number(rgbMatch[2]))),
    b: Math.max(0, Math.min(255, Number(rgbMatch[3]))),
    a: Number.isFinite(a) ? Math.max(0, Math.min(1, a)) : 1,
  };
}

function channelHex(value: number): string {
  return Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, '0');
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${channelHex(r)}${channelHex(g)}${channelHex(b)}`;
}

export function rgbaToCss(color: RGBA): string {
  if (color.a >= 0.999) return rgbToHex(color.r, color.g, color.b);
  return `rgb(${Math.round(color.r)}, ${Math.round(color.g)}, ${Math.round(color.b)})`;
}

interface HSV { h: number; s: number; v: number }

export function rgbToHsv(r: number, g: number, b: number): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

export function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const val = Math.max(0, Math.min(1, v));
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r = 0, g = 0, b = 0;
  if (hue < 60) { r = c; g = x; }
  else if (hue < 120) { r = x; g = c; }
  else if (hue < 180) { g = c; b = x; }
  else if (hue < 240) { g = x; b = c; }
  else if (hue < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

export function shiftColor(source: RGBA, hueShift: number, saturationShift: number, valueShift: number): RGBA {
  const hsv = rgbToHsv(source.r, source.g, source.b);
  const shifted = hsvToRgb(
    hsv.h + hueShift,
    Math.max(0, Math.min(1, hsv.s + saturationShift / 100)),
    Math.max(0, Math.min(1, hsv.v + valueShift / 100)),
  );
  return { ...shifted, a: source.a };
}

function colorDistance(a: RGBA, b: RGBA): number {
  const dr = (a.r - b.r) / 255;
  const dg = (a.g - b.g) / 255;
  const db = (a.b - b.b) / 255;
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

export function tintTargetColor(tint: SkinTint): string {
  const source = parseColor(tint.source);
  if (!source) return normalizeHexColor(tint.source) ?? '#ffffff';
  const shifted = shiftColor(source, tint.hueShift, tint.saturationShift, tint.valueShift);
  return rgbToHex(shifted.r, shifted.g, shifted.b);
}

export function resolvePaletteColor(rawColor: string, palette?: SkinPalette | null): string {
  if (!palette || palette.tints.length === 0) return rawColor;
  const parsed = parseColor(rawColor);
  if (!parsed) return rawColor;

  let best: { tint: SkinTint; distance: number } | null = null;
  for (const tint of palette.tints) {
    const source = parseColor(tint.source);
    if (!source) continue;
    const distance = colorDistance(parsed, source);
    const extraction = Math.max(0, Math.min(100, Number(tint.extraction) || 0));
    const maxDistance = extraction <= 0 ? 0.0005 : (extraction / 100) * 1.1;
    if (distance <= maxDistance && (!best || distance < best.distance)) {
      best = { tint, distance };
    }
  }
  if (!best) return rawColor;
  const shifted = shiftColor(
    parsed,
    Math.max(-180, Math.min(180, Number(best.tint.hueShift) || 0)),
    Math.max(-100, Math.min(100, Number(best.tint.saturationShift) || 0)),
    Math.max(-100, Math.min(100, Number(best.tint.valueShift) || 0)),
  );
  const alpha = parsed.a;
  const hex = rgbToHex(shifted.r, shifted.g, shifted.b);
  if (alpha >= 0.999) return hex;
  const alphaHex = channelHex(alpha * 255);
  if (/^#[0-9a-f]{6}$/.test(rawColor.trim().toLowerCase()) && alphaHex === 'ff') return hex;
  return `${hex}${alphaHex}`;
}

const CONTEXT_CACHE = new WeakMap<CanvasRenderingContext2D, WeakMap<SkinPalette, CanvasRenderingContext2D>>();

function wrapGradient(gradient: CanvasGradient, palette: SkinPalette): CanvasGradient {
  try {
    const original = gradient.addColorStop.bind(gradient);
    Object.defineProperty(gradient, 'addColorStop', {
      configurable: true,
      value: (offset: number, color: string) => original(offset, resolvePaletteColor(String(color), palette)),
    });
  } catch {
    /* si el navegador no permite redefinir, el gradiente queda sin transformar */
  }
  return gradient;
}

/**
 * Devuelve un contexto de canvas que transforma automáticamente los colores
 * (fillStyle, strokeStyle, shadowColor y stops de gradientes) con la paleta.
 */
export function getPaletteContext(
  ctx: CanvasRenderingContext2D,
  palette?: SkinPalette | null,
): CanvasRenderingContext2D {
  if (!palette || palette.tints.length === 0) return ctx;
  let perPalette = CONTEXT_CACHE.get(ctx);
  if (!perPalette) {
    perPalette = new WeakMap<SkinPalette, CanvasRenderingContext2D>();
    CONTEXT_CACHE.set(ctx, perPalette);
  }
  const cached = perPalette.get(palette);
  if (cached) return cached;

  const wrapped = new Proxy(ctx, {
    get(target, prop) {
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient' || prop === 'createConicGradient') {
        const fn = (target as unknown as Record<string, (...args: number[]) => CanvasGradient>)[prop as string];
        return (...args: number[]) => wrapGradient(fn.apply(target, args), palette);
      }
      const value = Reflect.get(target, prop, target);
      if (typeof value === 'function') return value.bind(target);
      return value;
    },
    set(target, prop, value) {
      if (prop === 'fillStyle' || prop === 'strokeStyle' || prop === 'shadowColor') {
        if (typeof value === 'string') {
          target[prop as 'fillStyle'] = resolvePaletteColor(value, palette);
          return true;
        }
      }
      (target as unknown as Record<PropertyKey, unknown>)[prop] = value;
      return true;
    },
  });
  perPalette.set(palette, wrapped);
  return wrapped;
}

export function sanitizePalettes(raw: unknown): SkinPalette[] {
  if (!Array.isArray(raw)) return [];
  const palettes: SkinPalette[] = [];
  for (let index = 0; index < Math.min(MAX_SKIN_PALETTES, raw.length); index += 1) {
    const item = raw[index];
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const id = typeof record.id === 'string' && record.id.trim() ? record.id.trim().slice(0, 60) : `palette-${index + 1}`;
    const name = typeof record.name === 'string' && record.name.trim() ? record.name.trim().slice(0, 40) : `Paleta ${index + 1}`;
    const tintsRaw = Array.isArray(record.tints) ? record.tints : [];
    const tints: SkinTint[] = [];
    for (let tintIndex = 0; tintIndex < Math.min(MAX_TINTS_PER_PALETTE, tintsRaw.length); tintIndex += 1) {
      const tint = tintsRaw[tintIndex];
      if (!tint || typeof tint !== 'object') continue;
      const t = tint as Record<string, unknown>;
      const source = sanitizeHexColor(t.source);
      if (!source) continue;
      const clamp = (value: unknown, min: number, max: number) => {
        const num = Number(value);
        return Number.isFinite(num) ? Math.max(min, Math.min(max, num)) : 0;
      };
      tints.push({
        id: typeof t.id === 'string' && t.id.trim() ? t.id.trim().slice(0, 60) : `tint-${tintIndex + 1}`,
        source,
        hueShift: clamp(t.hueShift, -180, 180),
        saturationShift: clamp(t.saturationShift, -100, 100),
        valueShift: clamp(t.valueShift, -100, 100),
        extraction: clamp(t.extraction, 0, 100),
      });
    }
    palettes.push({ id, name, tints });
  }
  return palettes;
}

export function sanitizeLoadout(raw: unknown): SkinLoadout {
  const fallback = defaultSkinLoadout();
  if (!raw || typeof raw !== 'object') return fallback;
  const record = raw as Record<string, unknown>;
  const lanesRaw = Array.isArray(record.lanes) ? record.lanes : null;
  const lanes = fallback.lanes.map((base, lane) => {
    const entryRaw = lanesRaw ? lanesRaw[lane] : (record as Record<string, unknown>)[String(lane)];
    if (!entryRaw || typeof entryRaw !== 'object') return base;
    const entry = entryRaw as Record<string, unknown>;
    const arrow = typeof entry.arrow === 'string' && entry.arrow.trim() ? entry.arrow.trim().slice(0, 80) : base.arrow;
    const tail = typeof entry.tail === 'string' && entry.tail.trim() ? entry.tail.trim().slice(0, 80) : tailAssetId(arrow);
    const arrowPaletteId = typeof entry.arrowPaletteId === 'string' && entry.arrowPaletteId.trim()
      ? entry.arrowPaletteId.trim().slice(0, 60)
      : null;
    const tailPaletteId = typeof entry.tailPaletteId === 'string' && entry.tailPaletteId.trim()
      ? entry.tailPaletteId.trim().slice(0, 60)
      : null;
    const particle = typeof entry.particle === 'string' ? entry.particle.trim().slice(0, 80) : '';
    const particlePaletteId = typeof entry.particlePaletteId === 'string' && entry.particlePaletteId.trim()
      ? entry.particlePaletteId.trim().slice(0, 60)
      : null;
    return { arrow, tail, arrowPaletteId, tailPaletteId, particle, particlePaletteId };
  }) as SkinLoadout['lanes'];
  return { lanes };
}

export function paletteById(palettes: SkinPalette[], id?: string | null): SkinPalette | null {
  if (!id) return null;
  return palettes.find((palette) => palette.id === id) ?? null;
}

export function createPaletteDraft(index: number): SkinPalette {
  return {
    id: `palette-${Date.now()}-${index}`,
    name: `Paleta ${index + 1}`,
    tints: [],
  };
}

export function createTint(source = '#ff33cc'): SkinTint {
  return {
    id: `tint-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    source: normalizeHexColor(source) ?? '#ff33cc',
    hueShift: 0,
    saturationShift: 0,
    valueShift: 0,
    extraction: 25,
  };
}
