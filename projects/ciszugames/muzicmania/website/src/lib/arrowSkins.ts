import { ArrowSkinId } from '@/types/level';
import { getPaletteContext, resolvePaletteColor, type SkinPalette } from '@/lib/skinPalettes';
import catalogExpansion from '@/data/skinCatalogExpansion.json';

/**
 * ArrowSkin = skin exclusivo para las flechas/notas del juego.
 * No confundir con game-skins completos (UI, backgrounds, sonidos, etc).
 * En el futuro pueden existir otros sistemas de skins independientes.
 *
 * Sistema de skins:
 * - Cada skin tiene su carpeta en public/arrowskins/<id>/
 * - skin.json describe el skin (autor, version, estados, animaciones)
 * - Estados: normal, fail, press (cada flecha tiene su SVG/PNG)
 * - Hold trail: estela de notas mantenibles (head + body + tail)
 * - Animaciones: sprite sheet con JSON para animaciones en loop
 */

export interface ArrowSkinFileRefs {
  arrowUp: string;
  arrowDown: string;
  arrowLeft: string;
  arrowRight: string;
  arrowUpFail?: string;
  arrowDownFail?: string;
  arrowLeftFail?: string;
  arrowRightFail?: string;
  arrowUpPress?: string;
  arrowDownPress?: string;
  arrowLeftPress?: string;
  arrowRightPress?: string;
  holdTrail?: string;
  holdHead?: string;
  holdTail?: string;
  spriteSheet?: string | null;
  spriteJson?: string | null;
  arrowUpPng?: string;
  arrowDownPng?: string;
  arrowLeftPng?: string;
  arrowRightPng?: string;
  arrowUpFailPng?: string;
  arrowDownFailPng?: string;
  arrowLeftFailPng?: string;
  arrowRightFailPng?: string;
  arrowUpPressPng?: string;
  arrowDownPressPng?: string;
  arrowLeftPressPng?: string;
  arrowRightPressPng?: string;
  holdTrailPng?: string;
  holdHeadPng?: string;
  holdTailPng?: string;
}

export interface ArrowSkinDescriptor {
  id: ArrowSkinId;
  name: string;
  author: string;
  description: string;
  type: 'arrow';
  version: string;
  format: 'svg' | 'png' | ('svg' | 'png')[];
  colorType: ArrowSkinColorType;
  hasTrail: boolean;
  states: {
    normal: boolean;
    fail: boolean;
    press: boolean;
    holdTrail: boolean;
  };
  animations: boolean;
  hold: {
    tileMode: 'stretch' | 'repeat';
    parts: string[];
  };
  files: ArrowSkinFileRefs;
}

export type ArrowSkinColorType = 'direct' | 'hsv_mixed' | 'hsv_indirect';

export type ArrowState = 'normal' | 'fail' | 'press';

export interface ArrowSkinVisual {
  colors: string[];
  shape: StyledArrowShape;
  glow: string;
  doubleOutline?: boolean;
  innerGlow?: boolean;
}

export interface ArrowSkin {
  id: ArrowSkinId;
  name: string;
  author: string;
  description: string;
  colorType: ArrowSkinColorType;
  hasTrail: boolean;
  /** Paleta/forma real de la skin para previews fieles en tienda e inventario. */
  visual?: ArrowSkinVisual;
  drawArrow: (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    direction: number,
    color: string,
    state: ArrowState,
    palette?: SkinPalette | null
  ) => void;
  drawHoldTrail?: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    palette?: SkinPalette | null
  ) => void;
  descriptor?: ArrowSkinDescriptor;
}

function drawDefaultArrow(
  rawCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  direction: number,
  color: string,
  state: ArrowState,
  palette?: SkinPalette | null
) {
  const ctx = getPaletteContext(rawCtx, palette);
  ctx.save();
  ctx.translate(cx, cy);
  const rotations = [-Math.PI / 2, Math.PI, 0, Math.PI / 2];
  ctx.rotate(rotations[direction]);

  const isPress = state === 'press';
  const isFail = state === 'fail';

  if (isPress) {
    ctx.shadowBlur = 50;
    ctx.shadowColor = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.75, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
  } else if (isFail) {
    ctx.shadowBlur = 6;
    ctx.shadowColor = '#ff2244';
    ctx.globalAlpha = 0.5;
  } else {
    ctx.shadowBlur = 10;
    ctx.shadowColor = color;
  }

  const s = isPress ? size * 1.08 : size;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.6, s * 0.3);
  ctx.lineTo(s * 0.25, s * 0.15);
  ctx.lineTo(s * 0.25, s);
  ctx.lineTo(-s * 0.25, s);
  ctx.lineTo(-s * 0.25, s * 0.15);
  ctx.lineTo(-s * 0.6, s * 0.3);
  ctx.closePath();

  if (isFail) {
    ctx.fillStyle = `${color}33`;
    ctx.strokeStyle = `${color}44`;
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.35, -s * 0.35);
    ctx.lineTo(s * 0.35, s * 0.35);
    ctx.moveTo(-s * 0.35, s * 0.35);
    ctx.lineTo(s * 0.35, -s * 0.35);
    ctx.strokeStyle = '#ff2244';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.stroke();
  } else if (isPress) {
    const grad = ctx.createLinearGradient(-s, -s, s, s);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(1, '#e0e0ff');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
  } else {
    const grad = ctx.createLinearGradient(-s, -s, s, s);
    grad.addColorStop(0, `${color}dd`);
    grad.addColorStop(1, `${color}77`);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawShinyArrow(
  rawCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  direction: number,
  color: string,
  state: ArrowState,
  palette?: SkinPalette | null
) {
  const ctx = getPaletteContext(rawCtx, palette);
  ctx.save();
  ctx.translate(cx, cy);
  const rotations = [-Math.PI / 2, Math.PI, 0, Math.PI / 2];
  ctx.rotate(rotations[direction]);

  const s = size;
  const isPress = state === 'press';
  const isFail = state === 'fail';

  if (isPress) {
    ctx.shadowBlur = 40;
    ctx.shadowColor = '#ffffff';
  } else if (isFail) {
    ctx.globalAlpha = 0.4;
  }

  ctx.beginPath();
  ctx.moveTo(0, -s * 1.1);
  ctx.lineTo(s * 0.5, -s * 0.2);
  ctx.lineTo(s * 0.7, s * 0.1);
  ctx.lineTo(s * 0.2, s * 0.1);
  ctx.lineTo(s * 0.2, s * 0.9);
  ctx.lineTo(-s * 0.2, s * 0.9);
  ctx.lineTo(-s * 0.2, s * 0.1);
  ctx.lineTo(-s * 0.7, s * 0.1);
  ctx.lineTo(-s * 0.5, -s * 0.2);
  ctx.closePath();

  const baseColor = isPress ? '#ffffff' : isFail ? '#ff444488' : `${color}66`;
  ctx.fillStyle = baseColor;
  ctx.fill();

  if (!isFail) {
    const c = ctx.createLinearGradient(-s, -s, s, s);
    c.addColorStop(0, isPress ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.1)');
    c.addColorStop(0.5, 'rgba(255,255,255,0)');
    c.addColorStop(1, 'rgba(255,255,255,0.2)');
    ctx.fillStyle = c;
    ctx.fill();
  }

  if (isFail) {
    ctx.strokeStyle = '#ff444488';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, -s * 0.5);
    ctx.lineTo(s * 0.5, s * 0.5);
    ctx.moveTo(-s * 0.5, s * 0.5);
    ctx.lineTo(s * 0.5, -s * 0.5);
    ctx.stroke();
  } else {
    ctx.strokeStyle = isPress ? color : `${color}88`;
    ctx.lineWidth = isPress ? 3 : 1.5;
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawMinimalArrow(
  rawCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  direction: number,
  color: string,
  state: ArrowState,
  palette?: SkinPalette | null
) {
  const ctx = getPaletteContext(rawCtx, palette);
  ctx.save();
  ctx.translate(cx, cy);
  const rotations = [-Math.PI / 2, Math.PI, 0, Math.PI / 2];
  ctx.rotate(rotations[direction]);
  const s = size;
  const isPress = state === 'press';
  const isFail = state === 'fail';

  const strokeC = isPress ? '#ffffff' : isFail ? '#ff444466' : `${color}44`;
  const lw = isPress ? 5 : isFail ? 1.5 : 2;

  ctx.strokeStyle = strokeC;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(0, isFail ? -s * 0.5 : -s);
  ctx.lineTo(s * 0.5, 0);
  ctx.moveTo(0, isFail ? -s * 0.5 : -s);
  ctx.lineTo(-s * 0.5, 0);
  ctx.stroke();

  if (!isFail) {
    const stemAlpha = isPress ? 0.8 : 0.2;
    ctx.strokeStyle = isPress ? '#ffffff' : `${color}44`;
    ctx.globalAlpha = stemAlpha;
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.3);
    ctx.lineTo(0, s);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#ff444466';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-s * 0.4, -s * 0.4);
    ctx.lineTo(s * 0.4, s * 0.4);
    ctx.moveTo(-s * 0.4, s * 0.4);
    ctx.lineTo(s * 0.4, -s * 0.4);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawDefaultHoldTrail(
  rawCtx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  palette?: SkinPalette | null
) {
  const ctx = getPaletteContext(rawCtx, palette);
  ctx.save();
  const grad = ctx.createLinearGradient(0, y + h, 0, y);
  grad.addColorStop(0, `${color}cc`);
  grad.addColorStop(0.3, `${color}50`);
  grad.addColorStop(1, `${color}10`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, [4, 4, 0, 0]);
  ctx.fill();
  ctx.shadowBlur = 8;
  ctx.shadowColor = `${color}60`;
  ctx.strokeStyle = `${color}60`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, [4, 4, 0, 0]);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawShinyHoldTrail(
  rawCtx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  palette?: SkinPalette | null
) {
  const ctx = getPaletteContext(rawCtx, palette);
  ctx.save();
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, `${color}99`);
  grad.addColorStop(0.3, `${color}60`);
  grad.addColorStop(1, `${color}05`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, [0, 0, 6, 6]);
  ctx.fill();
  for (let i = 0; i < h; i += 12) {
    ctx.fillStyle = `${color}15`;
    ctx.fillRect(x, y + i, w, 2);
  }
  ctx.restore();
}

function drawStoreArrow(primary: string, secondary: string, glow: string) {
  return (ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, direction: number, _color: string, state: ArrowState) => {
    const rotations = [-Math.PI / 2, Math.PI, 0, Math.PI / 2];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotations[direction]);
    const alpha = state === 'fail' ? 0.35 : 1;
    ctx.globalAlpha = alpha;
    ctx.shadowBlur = state === 'press' ? 38 : 18;
    ctx.shadowColor = glow;
    const grad = ctx.createLinearGradient(-size, -size, size, size);
    grad.addColorStop(0, primary);
    grad.addColorStop(1, secondary);
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.62, size * 0.32);
    ctx.lineTo(size * 0.22, size * 0.16);
    ctx.lineTo(size * 0.22, size);
    ctx.lineTo(-size * 0.22, size);
    ctx.lineTo(-size * 0.22, size * 0.16);
    ctx.lineTo(-size * 0.62, size * 0.32);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.strokeStyle = state === 'press' ? '#ffffff' : glow;
    ctx.lineWidth = state === 'press' ? 3 : 2;
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };
}

export type StyledArrowShape = 'classic' | 'wing' | 'diamond' | 'shard' | 'rounded' | 'star';

interface StyledArrowOptions {
  primary: string;
  secondary: string;
  accent: string;
  glow: string;
  shape: StyledArrowShape;
  doubleOutline?: boolean;
  innerGlow?: boolean;
}

function traceStyledArrow(ctx: CanvasRenderingContext2D, s: number, shape: StyledArrowShape) {
  ctx.beginPath();
  if (shape === 'wing') {
    ctx.moveTo(0, -s * 1.08);
    ctx.lineTo(s * 0.72, -s * 0.08);
    ctx.lineTo(s * 0.5, s * 0.16);
    ctx.lineTo(s * 0.28, s * 0.12);
    ctx.lineTo(s * 0.28, s * 0.92);
    ctx.lineTo(-s * 0.28, s * 0.92);
    ctx.lineTo(-s * 0.28, s * 0.12);
    ctx.lineTo(-s * 0.5, s * 0.16);
    ctx.lineTo(-s * 0.72, -s * 0.08);
  } else if (shape === 'diamond') {
    ctx.moveTo(0, -s * 1.16);
    ctx.lineTo(s * 0.6, -s * 0.1);
    ctx.lineTo(s * 0.24, s * 0.96);
    ctx.lineTo(0, s * 0.72);
    ctx.lineTo(-s * 0.24, s * 0.96);
    ctx.lineTo(-s * 0.6, -s * 0.1);
  } else if (shape === 'shard') {
    ctx.moveTo(0, -s * 1.12);
    ctx.lineTo(s * 0.56, -s * 0.24);
    ctx.lineTo(s * 0.34, s * 0.02);
    ctx.lineTo(s * 0.46, s * 0.94);
    ctx.lineTo(s * 0.12, s * 0.7);
    ctx.lineTo(0, s * 0.98);
    ctx.lineTo(-s * 0.12, s * 0.7);
    ctx.lineTo(-s * 0.46, s * 0.94);
    ctx.lineTo(-s * 0.34, s * 0.02);
    ctx.lineTo(-s * 0.56, -s * 0.24);
  } else if (shape === 'rounded') {
    ctx.moveTo(0, -s * 1.08);
    ctx.quadraticCurveTo(s * 0.68, -s * 0.36, s * 0.6, s * 0.2);
    ctx.quadraticCurveTo(s * 0.56, s * 0.5, s * 0.26, s * 0.38);
    ctx.lineTo(s * 0.26, s * 0.94);
    ctx.quadraticCurveTo(0, s * 1.06, -s * 0.26, s * 0.94);
    ctx.lineTo(-s * 0.26, s * 0.38);
    ctx.quadraticCurveTo(-s * 0.56, s * 0.5, -s * 0.6, s * 0.2);
    ctx.quadraticCurveTo(-s * 0.68, -s * 0.36, 0, -s * 1.08);
  } else if (shape === 'star') {
    for (let i = 0; i < 8; i += 1) {
      const angle = (Math.PI / 4) * i - Math.PI / 2;
      const radius = i % 2 === 0 ? s * (i === 0 ? 1.14 : 0.72) : s * 0.42;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius + s * 0.08;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  } else {
    ctx.moveTo(0, -s * 1.06);
    ctx.lineTo(s * 0.62, s * 0.32);
    ctx.lineTo(s * 0.22, s * 0.16);
    ctx.lineTo(s * 0.22, s);
    ctx.lineTo(-s * 0.22, s);
    ctx.lineTo(-s * 0.22, s * 0.16);
    ctx.lineTo(-s * 0.62, s * 0.32);
  }
  ctx.closePath();
}

function createStyledArrow(options: StyledArrowOptions) {
  return (rawCtx: CanvasRenderingContext2D, cx: number, cy: number, size: number, direction: number, _color: string, state: ArrowState, palette?: SkinPalette | null) => {
    const ctx = getPaletteContext(rawCtx, palette);
    const rotations = [-Math.PI / 2, Math.PI, 0, Math.PI / 2];
    const isFail = state === 'fail';
    const isPress = state === 'press';
    const s = isPress ? size * 1.08 : size;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotations[direction] ?? 0);
    ctx.globalAlpha = isFail ? 0.32 : 1;
    ctx.shadowBlur = isPress ? 42 : 20;
    ctx.shadowColor = options.glow;

    // Aura exterior
    if (!isFail) {
      traceStyledArrow(ctx, s * 1.13, options.shape);
      ctx.fillStyle = `${options.glow}22`;
      ctx.fill();
    }

    traceStyledArrow(ctx, s, options.shape);
    const grad = ctx.createLinearGradient(-s, -s, s, s);
    grad.addColorStop(0, isPress ? '#ffffff' : options.primary);
    grad.addColorStop(0.58, isPress ? '#f8fbff' : options.secondary);
    grad.addColorStop(1, isPress ? options.primary : options.accent);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.shadowBlur = 0;
    if (options.doubleOutline) {
      traceStyledArrow(ctx, s * 1.14, options.shape);
      ctx.strokeStyle = `${options.accent}88`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    traceStyledArrow(ctx, s, options.shape);
    ctx.strokeStyle = isPress ? '#ffffff' : options.glow;
    ctx.lineWidth = isPress ? 3 : 2;
    ctx.stroke();

    if (!isFail) {
      // Núcleo luminoso / reflejo interior
      ctx.save();
      ctx.clip();
      const shine = ctx.createLinearGradient(-s, -s, s * 0.4, s * 0.4);
      shine.addColorStop(0, 'rgba(255,255,255,0.55)');
      shine.addColorStop(0.38, 'rgba(255,255,255,0.08)');
      shine.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = shine;
      ctx.fillRect(-s * 1.3, -s * 1.3, s * 2.6, s * 2.6);
      if (options.innerGlow) {
        ctx.strokeStyle = `${options.accent}bb`;
        ctx.lineWidth = 2.5;
        traceStyledArrow(ctx, s * 0.52, options.shape);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      ctx.strokeStyle = '#ff3b5c';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-s * 0.36, -s * 0.36);
      ctx.lineTo(s * 0.36, s * 0.36);
      ctx.moveTo(-s * 0.36, s * 0.36);
      ctx.lineTo(s * 0.36, -s * 0.36);
      ctx.stroke();
    }
    ctx.restore();
  };
}

function createTintedHoldTrail(primary: string, secondary: string, accent: string) {
  return (rawCtx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, _color: string, palette?: SkinPalette | null) => {
    const ctx = getPaletteContext(rawCtx, palette);
    ctx.save();
    const grad = ctx.createLinearGradient(0, y + h, 0, y);
    grad.addColorStop(0, `${primary}dd`);
    grad.addColorStop(0.4, `${secondary}66`);
    grad.addColorStop(1, `${accent}12`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, [4, 4, 0, 0]);
    ctx.fill();
    ctx.shadowBlur = 10;
    ctx.shadowColor = primary;
    ctx.strokeStyle = `${accent}88`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, [4, 4, 0, 0]);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
  };
}

function makeStoreSkin(
  id: string,
  name: string,
  description: string,
  options: StyledArrowOptions,
): ArrowSkin {
  return {
    id,
    name,
    author: 'MuzicMania',
    description,
    colorType: 'direct',
    hasTrail: true,
    visual: {
      colors: [options.primary, options.secondary, options.accent],
      shape: options.shape,
      glow: options.glow,
      doubleOutline: options.doubleOutline,
      innerGlow: options.innerGlow,
    },
    drawArrow: createStyledArrow(options),
    drawHoldTrail: createTintedHoldTrail(options.primary, options.secondary, options.accent),
  };
}

interface SeasonalArrowSeed {
  slug: string; name: string; colors: [string, string, string]; shape: StyledArrowShape; doubleOutline?: boolean; innerGlow?: boolean;
}

const SEASONAL_ARROW_SEEDS: SeasonalArrowSeed[] = [
  { slug: 'new_year', name: 'New Year Spark', colors: ['#fde047', '#f59e0b', '#38bdf8'], shape: 'star', doubleOutline: true },
  { slug: 'valentine', name: 'Valentine Heart', colors: ['#fecdd3', '#fb7185', '#be123c'], shape: 'rounded', doubleOutline: true },
  { slug: 'spring', name: 'Spring Petal', colors: ['#dcfce7', '#86efac', '#f472b6'], shape: 'rounded' },
  { slug: 'easter', name: 'Easter Egg', colors: ['#fef08a', '#c4b5fd', '#86efac'], shape: 'diamond' },
  { slug: 'flowers', name: 'Flower Petal', colors: ['#fbcfe8', '#f472b6', '#fb923c'], shape: 'star' },
  { slug: 'summer', name: 'Summer Wave', colors: ['#bae6fd', '#38bdf8', '#fde047'], shape: 'wing' },
  { slug: 'beach', name: 'Starfish', colors: ['#cffafe', '#22d3ee', '#f9a8d4'], shape: 'star' },
  { slug: 'festival', name: 'Festival Laser', colors: ['#e9d5ff', '#c084fc', '#fb923c'], shape: 'shard', doubleOutline: true },
  { slug: 'school', name: 'Sharp Pencil', colors: ['#fef3c7', '#f59e0b', '#22d3ee'], shape: 'classic' },
  { slug: 'halloween', name: 'Halloween Flame', colors: ['#fdba74', '#fb923c', '#7e22ce'], shape: 'wing', doubleOutline: true },
  { slug: 'autumn', name: 'Autumn Leaf', colors: ['#fef3c7', '#f59e0b', '#b45309'], shape: 'diamond' },
  { slug: 'christmas', name: 'Christmas Icicle', colors: ['#fef2f2', '#ef4444', '#22c55e'], shape: 'shard', innerGlow: true },
];

const SEASONAL_ARROW_SKINS: Record<string, ArrowSkin> = Object.fromEntries(
  SEASONAL_ARROW_SEEDS.map((seed) => [
    `arrow_${seed.slug}`,
    makeStoreSkin(`arrow_${seed.slug}`, seed.name, `Seasonal ${seed.name} arrow skin.`, {
      primary: seed.colors[0], secondary: seed.colors[1], accent: seed.colors[2], glow: seed.colors[2], shape: seed.shape,
      doubleOutline: seed.doubleOutline, innerGlow: true,
    }),
  ]),
);

export const ARROW_SKINS: Record<ArrowSkinId, ArrowSkin> = {
  default: {
    id: 'default',
    name: 'Clásico',
    author: 'MuzicMania',
    description: 'Estilo clásico con brillo neón MuzicMania',
    colorType: 'hsv_indirect',
    hasTrail: true,
    visual: { colors: ['#68cfff', '#a855f7', '#ff33cc'], shape: 'classic', glow: '#22d3ee' },
    drawArrow: drawDefaultArrow,
    drawHoldTrail: drawDefaultHoldTrail,
    descriptor: {
      id: 'default',
      name: 'Clásico',
      author: 'MuzicMania',
      description: 'Estilo clásico con brillo neón MuzicMania',
      type: 'arrow',
      colorType: 'hsv_indirect',
      hasTrail: true,
      version: '1.0',
      format: ['svg', 'png'],
      states: { normal: true, fail: true, press: true, holdTrail: true },
      animations: false,
      hold: { tileMode: 'stretch', parts: ['head', 'body', 'tail'] },
      files: {
        arrowUp: '/projects/muzicmania/content/arrowskins/default/arrow-up.svg',
        arrowDown: '/projects/muzicmania/content/arrowskins/default/arrow-down.svg',
        arrowLeft: '/projects/muzicmania/content/arrowskins/default/arrow-left.svg',
        arrowRight: '/projects/muzicmania/content/arrowskins/default/arrow-right.svg',
        arrowUpFail: '/projects/muzicmania/content/arrowskins/default/arrow-up-fail.svg',
        arrowDownFail: '/projects/muzicmania/content/arrowskins/default/arrow-down-fail.svg',
        arrowLeftFail: '/projects/muzicmania/content/arrowskins/default/arrow-left-fail.svg',
        arrowRightFail: '/projects/muzicmania/content/arrowskins/default/arrow-right-fail.svg',
        arrowUpPress: '/projects/muzicmania/content/arrowskins/default/arrow-up-press.svg',
        arrowDownPress: '/projects/muzicmania/content/arrowskins/default/arrow-down-press.svg',
        arrowLeftPress: '/projects/muzicmania/content/arrowskins/default/arrow-left-press.svg',
        arrowRightPress: '/projects/muzicmania/content/arrowskins/default/arrow-right-press.svg',
        holdTrail: '/projects/muzicmania/content/arrowskins/default/hold-trail.svg',
        holdHead: '/projects/muzicmania/content/arrowskins/default/hold-head.svg',
        holdTail: '/projects/muzicmania/content/arrowskins/default/hold-tail.svg',
        spriteSheet: null,
        spriteJson: null,
        arrowUpPng: '/projects/muzicmania/content/arrowskins/default/arrow-up.png',
        arrowDownPng: '/projects/muzicmania/content/arrowskins/default/arrow-down.png',
        arrowLeftPng: '/projects/muzicmania/content/arrowskins/default/arrow-left.png',
        arrowRightPng: '/projects/muzicmania/content/arrowskins/default/arrow-right.png',
        arrowUpFailPng: '/projects/muzicmania/content/arrowskins/default/arrow-up-fail.png',
        arrowDownFailPng: '/projects/muzicmania/content/arrowskins/default/arrow-down-fail.png',
        arrowLeftFailPng: '/projects/muzicmania/content/arrowskins/default/arrow-left-fail.png',
        arrowRightFailPng: '/projects/muzicmania/content/arrowskins/default/arrow-right-fail.png',
        arrowUpPressPng: '/projects/muzicmania/content/arrowskins/default/arrow-up-press.png',
        arrowDownPressPng: '/projects/muzicmania/content/arrowskins/default/arrow-down-press.png',
        arrowLeftPressPng: '/projects/muzicmania/content/arrowskins/default/arrow-left-press.png',
        arrowRightPressPng: '/projects/muzicmania/content/arrowskins/default/arrow-right-press.png',
        holdTrailPng: '/projects/muzicmania/content/arrowskins/default/hold-trail.png',
        holdHeadPng: '/projects/muzicmania/content/arrowskins/default/hold-head.png',
        holdTailPng: '/projects/muzicmania/content/arrowskins/default/hold-tail.png',
      },
    },
  },
  shiny: {
    id: 'shiny',
    name: 'Brillante',
    author: 'MuzicMania',
    description: 'Flechas con acabado brillante y reflejos',
    colorType: 'hsv_indirect',
    hasTrail: true,
    visual: { colors: ['#e0f2fe', '#93c5fd', '#a855f7'], shape: 'wing', glow: '#ffffff' },
    drawArrow: drawShinyArrow,
    drawHoldTrail: drawShinyHoldTrail,
  },
  minimal: {
    id: 'minimal',
    name: 'Minimal',
    author: 'MuzicMania',
    description: 'Estilo minimalista de líneas',
    colorType: 'hsv_indirect',
    hasTrail: false,
    visual: { colors: ['#cbd5e1', '#94a3b8', '#64748b'], shape: 'rounded', glow: '#94a3b8' },
    drawArrow: drawMinimalArrow,
    drawHoldTrail: drawDefaultHoldTrail,
  },
  prism: makeStoreSkin('prism', 'Prisma', 'Estrella prismática con destellos cian, rosa y ámbar', {
    primary: '#67e8f9', secondary: '#f0abfc', accent: '#fef08a', glow: '#22d3ee', shape: 'star', doubleOutline: true, innerGlow: true,
  }),
  ember: makeStoreSkin('ember', 'Brasa', 'Flecha con alas de fuego y núcleo incandescente', {
    primary: '#fde047', secondary: '#fb923c', accent: '#ef4444', glow: '#f97316', shape: 'wing', innerGlow: true,
  }),
  void: makeStoreSkin('void', 'Vacío', 'Rombo oscuro con doble filo violeta', {
    primary: '#4c1d95', secondary: '#1e1b4b', accent: '#a855f7', glow: '#a855f7', shape: 'diamond', doubleOutline: true,
  }),
  sakura: makeStoreSkin('sakura', 'Sakura', 'Pétalos rosados con brillo suave', {
    primary: '#fbcfe8', secondary: '#f472b6', accent: '#be185d', glow: '#f9a8d4', shape: 'rounded', innerGlow: true,
  }),
  frost: makeStoreSkin('frost', 'Escarcha', 'Cristales de hielo afilados', {
    primary: '#f0f9ff', secondary: '#7dd3fc', accent: '#1d4ed8', glow: '#38bdf8', shape: 'diamond', doubleOutline: true,
  }),
  solar: makeStoreSkin('solar', 'Solar', 'Núcleo dorado incandescente', {
    primary: '#fff7cc', secondary: '#facc15', accent: '#fb923c', glow: '#f59e0b', shape: 'star', innerGlow: true,
  }),
  toxic: makeStoreSkin('toxic', 'Tóxico', 'Verde radiactivo con pulso ácido', {
    primary: '#ecfccb', secondary: '#84cc16', accent: '#166534', glow: '#a3e635', shape: 'shard',
  }),
  galaxy: makeStoreSkin('galaxy', 'Galaxia', 'Polvo estelar violeta y rosa', {
    primary: '#818cf8', secondary: '#a855f7', accent: '#f472b6', glow: '#c084fc', shape: 'wing', innerGlow: true,
  }),
  gold: makeStoreSkin('gold', 'Oro Real', 'Acabado de oro macizo', {
    primary: '#fff7cc', secondary: '#facc15', accent: '#b45309', glow: '#fbbf24', shape: 'classic', doubleOutline: true, innerGlow: true,
  }),
  cyber: makeStoreSkin('cyber', 'Ciber', 'Circuito cian con núcleo magenta', {
    primary: '#67e8f9', secondary: '#22d3ee', accent: '#ff33cc', glow: '#00e5ff', shape: 'shard', doubleOutline: true,
  }),
  crimson: makeStoreSkin('crimson', 'Carmesí', 'Filo rojo carmesí intenso', {
    primary: '#fecdd3', secondary: '#f43f5e', accent: '#7f1d1d', glow: '#fb7185', shape: 'wing',
  }),
  aqua: makeStoreSkin('aqua', 'Aqua', 'Onda turquesa luminosa', {
    primary: '#ccfbf1', secondary: '#2dd4bf', accent: '#0e7490', glow: '#5eead4', shape: 'rounded', innerGlow: true,
  }),
  spectrum: makeStoreSkin('spectrum', 'Espectro', 'Degradado arcoíris legendario', {
    primary: '#ff0040', secondary: '#ffe600', accent: '#7c3aed', glow: '#22d3ee', shape: 'star', doubleOutline: true, innerGlow: true,
  }),

  // Skins extra del catálogo (16 packs flecha + estela)
  "aurora_borealis": makeStoreSkin("aurora_borealis", "Aurora Boreal", "Skin de flecha Aurora Boreal con estela a juego.", { primary: "#a7f3d0", secondary: "#34d399", accent: "#6366f1", glow: "#a7f3d0", shape: "wing", innerGlow: true }),
  "magma_core": makeStoreSkin("magma_core", "N\u00facleo Magma", "Skin de flecha N\u00facleo Magma con estela a juego.", { primary: "#fff1a8", secondary: "#fb923c", accent: "#b91c1c", glow: "#fff1a8", shape: "shard", innerGlow: true }),
  "glacier_ice": makeStoreSkin("glacier_ice", "Hielo Glaciar", "Skin de flecha Hielo Glaciar con estela a juego.", { primary: "#f0f9ff", secondary: "#7dd3fc", accent: "#1e40af", glow: "#f0f9ff", shape: "diamond", innerGlow: true }),
  "cherry_blossom": makeStoreSkin("cherry_blossom", "Cerezo", "Skin de flecha Cerezo con estela a juego.", { primary: "#ffe4ef", secondary: "#f472b6", accent: "#be185d", glow: "#ffe4ef", shape: "rounded", innerGlow: true }),
  "midnight_sapphire": makeStoreSkin("midnight_sapphire", "Zafiro Nocturno", "Skin de flecha Zafiro Nocturno con estela a juego.", { primary: "#c7d2fe", secondary: "#4f46e5", accent: "#1e1b4b", glow: "#c7d2fe", shape: "classic", innerGlow: true }),
  "emerald_rush": makeStoreSkin("emerald_rush", "Esmeralda Veloz", "Skin de flecha Esmeralda Veloz con estela a juego.", { primary: "#d1fae5", secondary: "#10b981", accent: "#065f46", glow: "#d1fae5", shape: "wing", innerGlow: true }),
  "sunset_blaze": makeStoreSkin("sunset_blaze", "Atardecer \u00cdgneo", "Skin de flecha Atardecer \u00cdgneo con estela a juego.", { primary: "#fde68a", secondary: "#fb7185", accent: "#7c3aed", glow: "#fde68a", shape: "star", innerGlow: true }),
  "royal_violet": makeStoreSkin("royal_violet", "Violeta Real", "Skin de flecha Violeta Real con estela a juego.", { primary: "#f3e8ff", secondary: "#a855f7", accent: "#581c87", glow: "#f3e8ff", shape: "shard", innerGlow: true }),
  "neon_lime": makeStoreSkin("neon_lime", "Lima Ne\u00f3n", "Skin de flecha Lima Ne\u00f3n con estela a juego.", { primary: "#ecfccb", secondary: "#a3e635", accent: "#15803d", glow: "#ecfccb", shape: "rounded", innerGlow: true }),
  "rose_gold": makeStoreSkin("rose_gold", "Oro Rosa", "Skin de flecha Oro Rosa con estela a juego.", { primary: "#fff1f2", secondary: "#f9a8d4", accent: "#d97706", glow: "#fff1f2", shape: "classic", innerGlow: true }),
  "abyss_tide": makeStoreSkin("abyss_tide", "Marea Abisal", "Skin de flecha Marea Abisal con estela a juego.", { primary: "#cffafe", secondary: "#0891b2", accent: "#164e63", glow: "#cffafe", shape: "wing", innerGlow: true }),
  "starlight_crown": makeStoreSkin("starlight_crown", "Corona Estelar", "Skin de flecha Corona Estelar con estela a juego.", { primary: "#fef9c3", secondary: "#facc15", accent: "#7c3aed", glow: "#fef9c3", shape: "star", innerGlow: true }),
  "cotton_candy": makeStoreSkin("cotton_candy", "Algod\u00f3n Dulce", "Skin de flecha Algod\u00f3n Dulce con estela a juego.", { primary: "#fce7f3", secondary: "#c4b5fd", accent: "#60a5fa", glow: "#fce7f3", shape: "rounded", innerGlow: true }),
  "copper_forge": makeStoreSkin("copper_forge", "Forja Cobre", "Skin de flecha Forja Cobre con estela a juego.", { primary: "#ffedd5", secondary: "#fb923c", accent: "#7c2d12", glow: "#ffedd5", shape: "shard", innerGlow: true }),
  "phantom_ink": makeStoreSkin("phantom_ink", "Tinta Fantasma", "Skin de flecha Tinta Fantasma con estela a juego.", { primary: "#e2e8f0", secondary: "#64748b", accent: "#111827", glow: "#e2e8f0", shape: "diamond", innerGlow: true }),
  "prism_rain": makeStoreSkin("prism_rain", "Lluvia Prisma", "Skin de flecha Lluvia Prisma con estela a juego.", { primary: "#fef08a", secondary: "#67e8f9", accent: "#f472b6", glow: "#fef08a", shape: "star", innerGlow: true }),
  ...SEASONAL_ARROW_SKINS,
};

export const FREE_ARROW_SKINS = new Set<ArrowSkinId>(['default', 'shiny', 'minimal']);

export function isArrowSkinOwned(id: ArrowSkinId, owned: Iterable<string>): boolean {
  return FREE_ARROW_SKINS.has(id) || new Set(owned).has(id);
}

export const DEFAULT_ARROW_SKIN: ArrowSkinId = 'default';

export function getArrowSkin(id: ArrowSkinId): ArrowSkin {
  return ARROW_SKINS[id] || ARROW_SKINS[DEFAULT_ARROW_SKIN];
}

export function getSkinList(): ArrowSkin[] {
  return Object.values(ARROW_SKINS);
}

export function getArrowTrailSkin(skin: ArrowSkin): ArrowSkin {
  if (skin.hasTrail && skin.drawHoldTrail) return skin;
  return ARROW_SKINS[DEFAULT_ARROW_SKIN];
}

/** Visual real de cada skin para previews de tienda/inventario (sin canvas). */
export function getArrowSkinVisual(id: string, palette?: SkinPalette | null): ArrowSkinVisual {
  const skin = ARROW_SKINS[id as ArrowSkinId];
  const base = skin?.visual ?? { colors: ['#22d3ee', '#a855f7', '#ff33cc'], shape: 'classic' as StyledArrowShape, glow: '#22d3ee' };
  if (!palette || palette.tints.length === 0) return base;
  return {
    ...base,
    colors: base.colors.map((color) => resolvePaletteColor(color, palette)),
    glow: resolvePaletteColor(base.glow, palette),
  };
}
