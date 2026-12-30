import {
  ARROW_SKINS,
  DEFAULT_ARROW_SKIN,
  getArrowSkin,
  getArrowSkinVisual,
} from '@/lib/arrowSkins';
import { resolvePaletteColor, tailAssetId, type SkinPalette } from '@/lib/skinPalettes';
import type { StyledArrowShape } from '@/lib/arrowSkins';

export interface TailSkinVisual {
  colors: string[];
  glow: string;
  pattern: 'gradient' | 'stripes' | 'crystal' | 'crystal-glow' | 'ribbon' | 'stars';
  shape: StyledArrowShape;
}

export interface TailSkin {
  id: string;
  arrowId: string;
  name: string;
  description: string;
  author: string;
  colors: string[];
  hasTrail: true;
  visual: TailSkinVisual;
  drawHoldTrail: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    palette?: SkinPalette | null,
  ) => void;
}

function tailPatternForShape(shape: StyledArrowShape): TailSkinVisual['pattern'] {
  if (shape === 'star') return 'stars';
  if (shape === 'diamond' || shape === 'shard') return 'crystal';
  if (shape === 'wing') return 'ribbon';
  if (shape === 'rounded') return 'stripes';
  return 'gradient';
}

function createTailSkin(arrowId: string): TailSkin {
  const arrow = getArrowSkin(arrowId);
  const visual = getArrowSkinVisual(arrowId);
  const colors = visual.colors.length >= 3 ? visual.colors : [visual.colors[0] ?? '#22d3ee', visual.colors[1] ?? visual.colors[0] ?? '#a855f7', visual.colors[2] ?? visual.colors[0] ?? '#ff33cc'];
  return {
    id: tailAssetId(arrowId),
    arrowId,
    name: `${arrow.name} · Estela`,
    description: `Estela de arrastre para notas mantenidas combinada con ${arrow.name}.`,
    author: 'MuzicMania',
    colors,
    hasTrail: true,
    visual: {
      colors,
      glow: visual.glow,
      pattern: tailPatternForShape(visual.shape),
      shape: visual.shape,
    },
    drawHoldTrail: (rawCtx, x, y, w, h, color, palette) => {
      if (arrow.drawHoldTrail) {
        arrow.drawHoldTrail(rawCtx, x, y, w, h, color || colors[0], palette);
        return;
      }
      // Fallback mínimo si la flecha no tiene estela propia.
      rawCtx.save();
      const grad = rawCtx.createLinearGradient(0, y + h, 0, y);
      grad.addColorStop(0, resolvePaletteColor(`${colors[0]}dd`, palette));
      grad.addColorStop(0.45, resolvePaletteColor(`${colors[1]}66`, palette));
      grad.addColorStop(1, resolvePaletteColor(`${colors[2]}12`, palette));
      rawCtx.fillStyle = grad;
      rawCtx.beginPath();
      rawCtx.roundRect(x, y, w, h, 4);
      rawCtx.fill();
      rawCtx.restore();
    },
  };
}

export const TAIL_SKINS: Record<string, TailSkin> = Object.fromEntries(
  Object.keys(ARROW_SKINS).map((arrowId) => [tailAssetId(arrowId), createTailSkin(arrowId)]),
);

export const FREE_TAIL_SKINS = new Set<string>(['default_tail', 'shiny_tail', 'minimal_tail']);
export const DEFAULT_TAIL_SKIN = 'default_tail';

export function isTailSkinOwned(id: string, owned: Iterable<string>): boolean {
  return FREE_TAIL_SKINS.has(id) || new Set(owned).has(id);
}

export function getTailSkin(id: string): TailSkin {
  return TAIL_SKINS[id] ?? TAIL_SKINS[DEFAULT_TAIL_SKIN];
}

export function getTailSkinList(): TailSkin[] {
  return Object.values(TAIL_SKINS);
}

export function getTailSkinVisual(id: string, palette?: SkinPalette | null): TailSkinVisual {
  const tail = getTailSkin(id);
  if (!palette || palette.tints.length === 0) return tail.visual;
  return {
    ...tail.visual,
    colors: tail.visual.colors.map((color) => resolvePaletteColor(color, palette)),
    glow: resolvePaletteColor(tail.visual.glow, palette),
  };
}

export function arrowIdOfTail(tailId: string): string {
  return TAIL_SKINS[tailId]?.arrowId ?? DEFAULT_ARROW_SKIN;
}

export function getTailCatalogEntry(id: string): TailSkin | null {
  return TAIL_SKINS[id] ?? null;
}
