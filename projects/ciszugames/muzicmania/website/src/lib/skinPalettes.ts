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
/** Tope técnico (no comercial) por ámbito para cuentas premium/VIP. */
export const PREMIUM_MAX_PALETTES_PER_SCOPE = 500;
export const MAX_SKIN_SETS = 2;
/** Tope técnico (no comercial) de conjuntos para cuentas premium/VIP. */
export const PREMIUM_MAX_SKIN_SETS = 100;
export const MAX_TINTS_PER_PALETTE = 24;
export const HOLD_RECORD_THRESHOLD_SECONDS = 0.5;
const MAX_PALETTE_ID_LENGTH = 100;
const MAX_ASSET_KEY_LENGTH = 80;

export type SkinSlotKind = 'arrow' | 'tail' | 'particle';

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
  /** Ámbito del ítem: `arrow:<asset>`, `tail:<asset>` o `particle:<asset>`. */
  scope?: string;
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

export interface BundleComponentSnapshot {
  arrow: string;
  tail: string;
}

export interface SkinLoadout {
  lanes: [LaneSkinConfig, LaneSkinConfig, LaneSkinConfig, LaneSkinConfig];
  /** IDs de paquetes/conjuntos de flecha+estela activados explícitamente. */
  bundles?: string[];
  /** Snapshot de flecha/estela por bundle activo, para restaurar al desequipar. */
  bundleComponents?: Record<string, BundleComponentSnapshot>;
}

export interface SkinSetPreferences {
  globalArrow?: string;
  globalParticle?: string;
}

export interface SkinSet {
  id: string;
  name: string;
  loadout: SkinLoadout;
  palettes: SkinPalette[];
  preferences?: SkinSetPreferences;
  createdAt?: string;
  updatedAt?: string;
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
    bundles: [],
    bundleComponents: {},
  };
}

export function paletteScope(kind: SkinSlotKind, assetKey: string): string {
  const asset = String(assetKey ?? '').trim().slice(0, MAX_ASSET_KEY_LENGTH) || 'default';
  return `${kind}:${asset}`;
}

export function parsePaletteScope(scope: unknown): { kind: SkinSlotKind; assetKey: string } | null {
  if (typeof scope !== 'string') return null;
  const trimmed = scope.trim();
  const separator = trimmed.indexOf(':');
  if (separator <= 0) return null;
  const kind = trimmed.slice(0, separator);
  const assetKey = trimmed.slice(separator + 1).trim();
  if ((kind !== 'arrow' && kind !== 'tail' && kind !== 'particle') || !assetKey) return null;
  return { kind, assetKey: assetKey.slice(0, MAX_ASSET_KEY_LENGTH) };
}

export function sanitizePaletteScope(raw: unknown): string | undefined {
  const parsed = parsePaletteScope(raw);
  return parsed ? paletteScope(parsed.kind, parsed.assetKey) : undefined;
}

export function maxPalettesPerScope(premium: boolean): number {
  return premium ? PREMIUM_MAX_PALETTES_PER_SCOPE : MAX_SKIN_PALETTES;
}

export function maxSkinSets(premium: boolean): number {
  return premium ? PREMIUM_MAX_SKIN_SETS : MAX_SKIN_SETS;
}

export function palettesByScope(palettes: SkinPalette[], scope: string): SkinPalette[] {
  return palettes.filter((palette) => palette.scope === scope);
}

export function legacyPalettes(palettes: SkinPalette[]): SkinPalette[] {
  return palettes.filter((palette) => !palette.scope);
}

export function assignPaletteScope(palettes: SkinPalette[], paletteId: string, scope: string): SkinPalette[] {
  const normalized = sanitizePaletteScope(scope);
  if (!normalized) return palettes;
  let changed = false;
  const next = palettes.map((palette) => {
    if (palette.id !== paletteId || palette.scope === normalized) return palette;
    changed = true;
    return { ...palette, scope: normalized };
  });
  return changed ? next : palettes;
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

/**
 * Normaliza paletas y sus ámbitos. Por defecto es permisivo (para que el
 * cliente/engine no recorte paletas premium al leer); el servidor debe llamar
 * con `{ premium: false }` para aplicar el límite real de 4 por ámbito.
 */
export function sanitizePalettes(raw: unknown, options: { premium?: boolean } = {}): SkinPalette[] {
  if (!Array.isArray(raw)) return [];
  const premium = options.premium !== false;
  const limit = maxPalettesPerScope(premium);
  const perScope = new Map<string, number>();
  const usedIds = new Set<string>();
  const palettes: SkinPalette[] = [];
  for (let index = 0; index < raw.length; index += 1) {
    const item = raw[index];
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const scope = sanitizePaletteScope(record.scope);
    const scopeKey = scope ?? '__legacy__';
    const count = perScope.get(scopeKey) ?? 0;
    if (count >= limit) continue;
    let id = typeof record.id === 'string' && record.id.trim() ? record.id.trim().slice(0, MAX_PALETTE_ID_LENGTH) : `palette-${index + 1}`;
    if (usedIds.has(id)) {
      const base = id;
      let suffix = 2;
      while (usedIds.has(`${base}-${suffix}`)) suffix += 1;
      id = `${base}-${suffix}`.slice(0, MAX_PALETTE_ID_LENGTH);
    }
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
    usedIds.add(id);
    perScope.set(scopeKey, count + 1);
    palettes.push(scope ? { id, name, tints, scope } : { id, name, tints });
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
    const arrow = typeof entry.arrow === 'string' && entry.arrow.trim() ? entry.arrow.trim().slice(0, MAX_ASSET_KEY_LENGTH) : base.arrow;
    const tail = typeof entry.tail === 'string' && entry.tail.trim() ? entry.tail.trim().slice(0, MAX_ASSET_KEY_LENGTH) : tailAssetId(arrow);
    const arrowPaletteId = typeof entry.arrowPaletteId === 'string' && entry.arrowPaletteId.trim()
      ? entry.arrowPaletteId.trim().slice(0, MAX_PALETTE_ID_LENGTH)
      : null;
    const tailPaletteId = typeof entry.tailPaletteId === 'string' && entry.tailPaletteId.trim()
      ? entry.tailPaletteId.trim().slice(0, MAX_PALETTE_ID_LENGTH)
      : null;
    const particle = typeof entry.particle === 'string' ? entry.particle.trim().slice(0, MAX_ASSET_KEY_LENGTH) : '';
    const particlePaletteId = typeof entry.particlePaletteId === 'string' && entry.particlePaletteId.trim()
      ? entry.particlePaletteId.trim().slice(0, MAX_PALETTE_ID_LENGTH)
      : null;
    return { arrow, tail, arrowPaletteId, tailPaletteId, particle, particlePaletteId };
  }) as SkinLoadout['lanes'];

  const bundles: string[] = [];
  if (Array.isArray(record.bundles)) {
    for (const entry of record.bundles) {
      if (typeof entry !== 'string') continue;
      const id = entry.trim().slice(0, 100);
      if (!id || bundles.includes(id)) continue;
      bundles.push(id);
      if (bundles.length >= 100) break;
    }
  }
  const bundleComponents: Record<string, BundleComponentSnapshot> = {};
  if (record.bundleComponents && typeof record.bundleComponents === 'object') {
    for (const [rawKey, rawValue] of Object.entries(record.bundleComponents as Record<string, unknown>)) {
      const bundleId = rawKey.trim().slice(0, 100);
      if (!bundleId || !rawValue || typeof rawValue !== 'object') continue;
      const value = rawValue as Record<string, unknown>;
      const arrow = typeof value.arrow === 'string' && value.arrow.trim()
        ? value.arrow.trim().slice(0, MAX_ASSET_KEY_LENGTH)
        : 'default';
      const tail = typeof value.tail === 'string' && value.tail.trim()
        ? value.tail.trim().slice(0, MAX_ASSET_KEY_LENGTH)
        : tailAssetId(arrow);
      bundleComponents[bundleId] = { arrow, tail };
    }
  }
  return pruneInactiveBundles({ lanes, bundles, bundleComponents });
}

export function paletteById(palettes: SkinPalette[], id?: string | null): SkinPalette | null {
  if (!id) return null;
  return palettes.find((palette) => palette.id === id) ?? null;
}

export function createPaletteDraft(index: number, scope?: string): SkinPalette {
  const normalizedScope = sanitizePaletteScope(scope);
  const kind = normalizedScope ? parsePaletteScope(normalizedScope)?.kind : 'palette';
  const unique = `${kind ?? 'palette'}-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 7)}`;
  return {
    id: unique.slice(0, MAX_PALETTE_ID_LENGTH),
    name: `Paleta ${index + 1}`,
    tints: [],
    ...(normalizedScope ? { scope: normalizedScope } : {}),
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

/* ───────────────────────────── Loadout inteligente ───────────────────────── */

export function defaultSlotAsset(slot: SkinSlotKind): string {
  if (slot === 'arrow') return 'default';
  if (slot === 'tail') return DEFAULT_TAIL_ASSET;
  return '';
}

export function laneSlotAsset(lane: LaneSkinConfig, slot: SkinSlotKind): string {
  if (slot === 'arrow') return lane.arrow;
  if (slot === 'tail') return lane.tail;
  return lane.particle ?? '';
}

function setLaneSlotAsset(lane: LaneSkinConfig, slot: SkinSlotKind, assetKey: string): LaneSkinConfig {
  if (slot === 'arrow') {
    if (lane.arrow === assetKey) return lane;
    return { ...lane, arrow: assetKey, arrowPaletteId: null };
  }
  if (slot === 'tail') {
    if (lane.tail === assetKey) return lane;
    return { ...lane, tail: assetKey, tailPaletteId: null };
  }
  if ((lane.particle ?? '') === assetKey) return lane;
  return { ...lane, particle: assetKey, particlePaletteId: null };
}

export function equippedLaneIndexes(loadout: SkinLoadout, slot: SkinSlotKind, assetKey: string): number[] {
  const lanes: number[] = [];
  loadout.lanes.forEach((lane, index) => {
    if (slot === 'particle') {
      if ((lane.particle ?? '') === assetKey) lanes.push(index);
    } else if (lane[slot] === assetKey) {
      lanes.push(index);
    }
  });
  return lanes;
}

export function pruneInactiveBundles(
  loadout: SkinLoadout,
  fallbackComponents?: Record<string, BundleComponentSnapshot>,
): SkinLoadout {
  const bundles = loadout.bundles ?? [];
  if (bundles.length === 0) return loadout;
  const currentComponents = loadout.bundleComponents ?? {};
  const kept: string[] = [];
  const nextComponents: Record<string, BundleComponentSnapshot> = {};
  for (const bundleId of bundles) {
    const components = currentComponents[bundleId] ?? fallbackComponents?.[bundleId];
    if (!components) {
      kept.push(bundleId);
      continue;
    }
    const used = loadout.lanes.some((lane) => (
      lane.arrow === components.arrow || lane.tail === components.tail
    ));
    if (!used) continue;
    kept.push(bundleId);
    nextComponents[bundleId] = components;
  }
  const unchanged = kept.length === bundles.length
    && Object.keys(nextComponents).length === Object.keys(currentComponents).length;
  if (unchanged) return loadout;
  return { ...loadout, bundles: kept, bundleComponents: nextComponents };
}

export function equipAssetEverywhere(
  loadout: SkinLoadout,
  slot: SkinSlotKind,
  assetKey: string,
  fallbackComponents?: Record<string, BundleComponentSnapshot>,
): SkinLoadout {
  const lanes = loadout.lanes.map((lane) => setLaneSlotAsset(lane, slot, assetKey)) as SkinLoadout['lanes'];
  return pruneInactiveBundles({ ...loadout, lanes }, fallbackComponents);
}

export function toggleLaneSlotAsset(
  loadout: SkinLoadout,
  slot: SkinSlotKind,
  assetKey: string,
  laneIndex: number,
  fallbackComponents?: Record<string, BundleComponentSnapshot>,
): SkinLoadout {
  if (laneIndex < 0 || laneIndex > 3) return loadout;
  const lane = loadout.lanes[laneIndex];
  if (laneSlotAsset(lane, slot) === assetKey) {
    const restore = resolveBundleRestoreAsset(loadout, slot, assetKey, fallbackComponents);
    const lanes = loadout.lanes.map((entry, index) => (
      index === laneIndex ? setLaneSlotAsset(entry, slot, restore) : entry
    )) as SkinLoadout['lanes'];
    return pruneInactiveBundles({ ...loadout, lanes }, fallbackComponents);
  }
  const lanes = loadout.lanes.map((entry, index) => (
    index === laneIndex ? setLaneSlotAsset(entry, slot, assetKey) : entry
  )) as SkinLoadout['lanes'];
  return pruneInactiveBundles({ ...loadout, lanes }, fallbackComponents);
}

function resolveBundleRestoreAsset(
  loadout: SkinLoadout,
  slot: SkinSlotKind,
  removedAsset: string,
  fallbackComponents?: Record<string, BundleComponentSnapshot>,
): string {
  if (slot === 'particle') return defaultSlotAsset('particle');
  const activeBundles = loadout.bundles ?? [];
  for (const bundleId of activeBundles) {
    const components = loadout.bundleComponents?.[bundleId] ?? fallbackComponents?.[bundleId];
    if (!components) continue;
    const candidate = slot === 'arrow' ? components.arrow : components.tail;
    if (candidate && candidate !== removedAsset) return candidate;
  }
  return defaultSlotAsset(slot);
}

export function unequipAssetFromLanes(
  loadout: SkinLoadout,
  slot: SkinSlotKind,
  assetKey: string,
  fallbackComponents?: Record<string, BundleComponentSnapshot>,
): SkinLoadout {
  const restore = resolveBundleRestoreAsset(loadout, slot, assetKey, fallbackComponents);
  let changed = false;
  const lanes = loadout.lanes.map((lane) => {
    if (laneSlotAsset(lane, slot) !== assetKey) return lane;
    changed = true;
    return setLaneSlotAsset(lane, slot, restore);
  }) as SkinLoadout['lanes'];
  if (!changed) return loadout;
  return pruneInactiveBundles({ ...loadout, lanes }, fallbackComponents);
}

export function equipBundleLoadout(
  loadout: SkinLoadout,
  bundleId: string,
  components: BundleComponentSnapshot,
  fallbackComponents?: Record<string, BundleComponentSnapshot>,
): SkinLoadout {
  const lanes = loadout.lanes.map((lane) => {
    const withArrow = setLaneSlotAsset(lane, 'arrow', components.arrow);
    return setLaneSlotAsset(withArrow, 'tail', components.tail);
  }) as SkinLoadout['lanes'];
  const bundles = Array.from(new Set([...(loadout.bundles ?? []), bundleId]));
  const bundleComponents = { ...(loadout.bundleComponents ?? {}), [bundleId]: components };
  return pruneInactiveBundles({ ...loadout, lanes, bundles, bundleComponents }, fallbackComponents);
}

export function deactivateBundleLoadout(loadout: SkinLoadout, bundleId: string): SkinLoadout {
  const bundles = (loadout.bundles ?? []).filter((id) => id !== bundleId);
  const bundleComponents = { ...(loadout.bundleComponents ?? {}) };
  delete bundleComponents[bundleId];
  return { ...loadout, bundles, bundleComponents };
}

export interface BundleEquipState {
  activated: boolean;
  usedArrow: number;
  usedTail: number;
  equipped: boolean;
  changes: number;
}

export function bundleEquipState(
  loadout: SkinLoadout,
  bundleId: string,
  components: BundleComponentSnapshot,
): BundleEquipState {
  const activated = (loadout.bundles ?? []).includes(bundleId);
  let usedArrow = 0;
  let usedTail = 0;
  let changes = 0;
  for (const lane of loadout.lanes) {
    if (lane.arrow === components.arrow) usedArrow += 1;
    else changes += 1;
    if (lane.tail === components.tail) usedTail += 1;
    else changes += 1;
  }
  return {
    activated,
    usedArrow,
    usedTail,
    equipped: activated && (usedArrow + usedTail > 0),
    changes,
  };
}

export function clearMissingPaletteRefs(loadout: SkinLoadout, palettes: SkinPalette[]): SkinLoadout {
  const byId = new Map(palettes.map((palette) => [palette.id, palette]));
  const isValid = (paletteId: string, kind: SkinSlotKind, assetKey: string) => {
    const palette = byId.get(paletteId);
    if (!palette) return false;
    if (!palette.scope) return true; // paletas legacy sin ámbito: compatibles
    if (kind === 'particle' && !assetKey) return false;
    return palette.scope === paletteScope(kind, assetKey);
  };
  let changed = false;
  const lanes = loadout.lanes.map((lane) => {
    let next = lane;
    if (next.arrowPaletteId && !isValid(next.arrowPaletteId, 'arrow', next.arrow)) {
      next = { ...next, arrowPaletteId: null };
      changed = true;
    }
    if (next.tailPaletteId && !isValid(next.tailPaletteId, 'tail', next.tail)) {
      next = { ...next, tailPaletteId: null };
      changed = true;
    }
    if (next.particlePaletteId && !isValid(next.particlePaletteId, 'particle', next.particle ?? '')) {
      next = { ...next, particlePaletteId: null };
      changed = true;
    }
    return next;
  }) as SkinLoadout['lanes'];
  return changed ? { ...loadout, lanes } : loadout;
}

/* ─────────────────────────────── Conjuntos ──────────────────────────────── */

export function defaultSkinSet(): SkinSet {
  return {
    id: 'default',
    name: 'Default',
    loadout: defaultSkinLoadout(),
    palettes: [],
    preferences: {},
  };
}

export function sanitizeSkinSetPreferences(raw: unknown): SkinSetPreferences {
  if (!raw || typeof raw !== 'object') return {};
  const record = raw as Record<string, unknown>;
  const preferences: SkinSetPreferences = {};
  if (typeof record.globalArrow === 'string' && record.globalArrow.trim()) {
    preferences.globalArrow = record.globalArrow.trim().slice(0, MAX_ASSET_KEY_LENGTH);
  }
  if (typeof record.globalParticle === 'string' && record.globalParticle.trim()) {
    preferences.globalParticle = record.globalParticle.trim().slice(0, MAX_ASSET_KEY_LENGTH);
  }
  return preferences;
}

/**
 * Normaliza conjuntos. Igual que las paletas: por defecto permisivo para
 * cliente/engine; el servidor pasa `{ premium }` para aplicar el límite real.
 */
export function sanitizeSkinSets(raw: unknown, options: { premium?: boolean } = {}): SkinSet[] {
  const premium = options.premium !== false;
  const limit = maxSkinSets(premium);
  const sets: SkinSet[] = [];
  const usedIds = new Set<string>();
  if (Array.isArray(raw)) {
    for (let index = 0; index < raw.length; index += 1) {
      const entry = raw[index];
      if (!entry || typeof entry !== 'object') continue;
      const record = entry as Record<string, unknown>;
      let id = typeof record.id === 'string' && record.id.trim() ? record.id.trim().slice(0, 80) : `set-${index + 1}`;
      if (usedIds.has(id)) {
        const base = id;
        let suffix = 2;
        while (usedIds.has(`${base}-${suffix}`)) suffix += 1;
        id = `${base}-${suffix}`.slice(0, 80);
      }
      usedIds.add(id);
      const name = typeof record.name === 'string' && record.name.trim()
        ? record.name.trim().slice(0, 40)
        : id === 'default' ? 'Default' : `Conjunto ${index + 1}`;
      const palettes = sanitizePalettes(record.palettes, { premium });
      const loadout = clearMissingPaletteRefs(sanitizeLoadout(record.loadout), palettes);
      const preferences = sanitizeSkinSetPreferences(record.preferences);
      const set: SkinSet = { id, name, loadout, palettes, preferences };
      if (typeof record.createdAt === 'string' && record.createdAt.trim()) set.createdAt = record.createdAt.trim().slice(0, 40);
      if (typeof record.updatedAt === 'string' && record.updatedAt.trim()) set.updatedAt = record.updatedAt.trim().slice(0, 40);
      sets.push(set);
      if (sets.length >= limit) break;
    }
  }
  if (!sets.some((set) => set.id === 'default')) {
    if (sets.length >= limit) sets.pop();
    sets.unshift(defaultSkinSet());
  }
  return sets;
}
