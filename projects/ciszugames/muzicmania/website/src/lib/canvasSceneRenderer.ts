import type { EditorElement, EditorScene, HudConfig } from '@/types/level';
import { resolveElementAt, type ResolvedElement } from '@/lib/editor/editorModel';
import { filterCssFrom } from '@/lib/sceneRuntime';

export interface SceneElementDrawOptions {
  images?: Map<string, HTMLImageElement | 'error'>;
  opacityMul?: number;
  scaleMul?: number;
  rotationAdd?: number;
  xAdd?: number;
  yAdd?: number;
  filterCss?: string;
  colorOverride?: string | null;
  blendMode?: string | null;
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.max(0, Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function drawPolygon(ctx: CanvasRenderingContext2D, sides: number, outerRadius = 1, innerRatio = 0, star = false) {
  const count = Math.max(3, Math.min(64, Math.round(sides)));
  const total = star ? count * 2 : count;
  ctx.beginPath();
  for (let i = 0; i < total; i += 1) {
    const angle = (Math.PI * 2 * i) / total - Math.PI / 2;
    const radius = star && i % 2 === 1 ? outerRadius * innerRatio : outerRadius;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  element: EditorElement,
  resolved: ResolvedElement,
  color: string,
  maxWidth: number,
) {
  const size = Math.max(6, resolved.scale * (element.fontSize ?? (element.kind === 'title' ? 58 : 34)));
  const family = element.fontFamily || 'Rajdhani';
  const weight = element.fontWeight ?? (element.kind === 'title' ? 900 : 700);
  const style = element.fontStyle === 'italic' ? 'italic' : 'normal';
  ctx.font = `${style} ${weight} ${size}px "${family.replace(/"/g, '')}", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (element.letterSpacing) {
    try { (ctx as unknown as { letterSpacing?: string }).letterSpacing = `${element.letterSpacing}px`; } catch { /* noop */ }
  }
  const lines = text.split('\n');
  const lineHeight = size * 1.08;
  const startY = -((lines.length - 1) * lineHeight) / 2;
  lines.forEach((line, index) => {
    const y = startY + index * lineHeight;
    const fill = element.fillEnabled !== false;
    const stroke = element.strokeEnabled === true || Boolean(element.stroke);
    if (stroke) {
      ctx.lineWidth = Math.max(1, (element.strokeWidth ?? 3) / Math.max(0.2, resolved.scale || 1));
      ctx.strokeStyle = element.stroke || color;
      ctx.strokeText(line, 0, y, maxWidth);
    }
    if (fill) {
      ctx.fillStyle = color;
      ctx.fillText(line, 0, y, maxWidth);
    }
    if (element.underline) {
      const width = Math.min(maxWidth, Math.max(2, (ctx.measureText(line).width || maxWidth * 0.4)));
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, size * 0.06);
      ctx.beginPath();
      ctx.moveTo(-width / 2, y + size * 0.55);
      ctx.lineTo(width / 2, y + size * 0.55);
      ctx.stroke();
    }
  });
  try { (ctx as unknown as { letterSpacing?: string }).letterSpacing = '0px'; } catch { /* noop */ }
}

export function drawSceneElement(
  ctx: CanvasRenderingContext2D,
  element: EditorElement,
  resolved: ResolvedElement,
  options: SceneElementDrawOptions = {},
) {
  if (!resolved.visible || resolved.opacity <= 0.001) return;
  const opacityMul = options.opacityMul ?? 1;
  if (opacityMul <= 0.001) return;
  const w = resolved.width * resolved.scale * (options.scaleMul ?? 1);
  const h = resolved.height * resolved.scale * (options.scaleMul ?? 1);
  const color = options.colorOverride || resolved.color;
  const filterCss = [filterCssFrom(element.filters), options.filterCss || ''].filter(Boolean).join(' ');
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, resolved.opacity * opacityMul));
  ctx.translate(resolved.x + (options.xAdd ?? 0), resolved.y + (options.yAdd ?? 0));
  ctx.rotate(((resolved.rotation + (options.rotationAdd ?? 0)) * Math.PI) / 180);
  if (element.blendMode) ctx.globalCompositeOperation = element.blendMode as GlobalCompositeOperation;
  else if (options.blendMode) ctx.globalCompositeOperation = options.blendMode as GlobalCompositeOperation;
  if (filterCss) ctx.filter = filterCss;
  const fillEnabled = element.fillEnabled !== false;
  const strokeEnabled = element.strokeEnabled === true || Boolean(element.stroke);
  const strokeColor = element.stroke || color;
  const strokeWidth = Math.max(0, element.strokeWidth ?? 3);
  const applyPaint = () => {
    if (fillEnabled) {
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (strokeEnabled && strokeWidth > 0) {
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeWidth;
      ctx.stroke();
    }
  };
  ctx.shadowColor = color;
  ctx.shadowBlur = element.kind === 'title' ? 22 : element.kind === 'text' ? 8 : 14;

  const kind = element.kind;
  if (kind === 'rect' || (kind === 'shape' && resolved.sides <= 4)) {
    roundedRectPath(ctx, -w / 2, -h / 2, w, h, 14);
    applyPaint();
  } else if (kind === 'circle') {
    ctx.beginPath();
    ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
    applyPaint();
  } else if (kind === 'triangle') {
    ctx.save();
    ctx.scale(w / 2, h / 2);
    drawPolygon(ctx, 3, 1);
    if (strokeEnabled && strokeWidth > 0) ctx.lineWidth = strokeWidth / Math.max(0.1, Math.min(w, h) / 2);
    applyPaint();
    ctx.restore();
  } else if (kind === 'diamond') {
    ctx.beginPath();
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(w / 2, 0);
    ctx.lineTo(0, h / 2);
    ctx.lineTo(-w / 2, 0);
    ctx.closePath();
    applyPaint();
  } else if (kind === 'star') {
    ctx.save();
    ctx.scale(w / 2, h / 2);
    drawPolygon(ctx, Math.max(3, resolved.sides), 1, 0.44, true);
    if (strokeEnabled && strokeWidth > 0) ctx.lineWidth = strokeWidth / Math.max(0.1, Math.min(w, h) / 2);
    applyPaint();
    ctx.restore();
  } else if (kind === 'polygon' || kind === 'shape') {
    ctx.save();
    ctx.scale(w / 2, h / 2);
    drawPolygon(ctx, Math.max(3, resolved.sides), 1, 0, false);
    if (strokeEnabled && strokeWidth > 0) ctx.lineWidth = strokeWidth / Math.max(0.1, Math.min(w, h) / 2);
    applyPaint();
    ctx.restore();
  } else if (kind === 'line') {
    ctx.beginPath();
    ctx.moveTo(-w / 2, 0);
    ctx.lineTo(w / 2, 0);
    ctx.strokeStyle = strokeEnabled ? strokeColor : color;
    ctx.lineWidth = Math.max(1, strokeWidth || 3);
    ctx.stroke();
  } else if (kind === 'path' || kind === 'brush' || (Array.isArray(element.points) && element.points.length > 0)) {
    const points = Array.isArray(element.points) ? element.points : [];
    if (points.length > 0) {
      ctx.beginPath();
      const scaleX = element.width > 0 ? w / element.width : resolved.scale;
      const scaleY = element.height > 0 ? h / element.height : resolved.scale;
      points.forEach((point, index) => {
        const px = point.x * scaleX;
        const py = point.y * scaleY;
        if (index === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      if (!element.openPath && kind !== 'brush') ctx.closePath();
      if (kind === 'brush') {
        ctx.strokeStyle = strokeEnabled ? strokeColor : color;
        ctx.lineWidth = Math.max(1, strokeWidth || 6);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
      } else {
        applyPaint();
      }
    } else {
      roundedRectPath(ctx, -w / 2, -h / 2, w, h, 8);
      applyPaint();
    }
  } else if (kind === 'ring') {
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(2, w / 2 - 4), Math.max(2, h / 2 - 4), 0, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(6, Math.min(w, h) * 0.13);
    ctx.strokeStyle = strokeEnabled ? strokeColor : color;
    ctx.stroke();
  } else if (kind === 'arrow') {
    const s = Math.min(w, h) / 2;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.78, s * 0.1);
    ctx.lineTo(s * 0.28, s * 0.02);
    ctx.lineTo(s * 0.28, s * 0.85);
    ctx.lineTo(-s * 0.28, s * 0.85);
    ctx.lineTo(-s * 0.28, s * 0.02);
    ctx.lineTo(-s * 0.78, s * 0.1);
    ctx.closePath();
    applyPaint();
  } else if (kind === 'text' || kind === 'title') {
    drawTextLines(ctx, element.text || (kind === 'title' ? 'TÍTULO' : 'Texto'), element, resolved, color, w);
  } else if (kind === 'image') {
    const url = element.imageUrl;
    if (!url) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(148,163,184,0.18)';
      roundedRectPath(ctx, -w / 2, -h / 2, w, h, 12);
      ctx.fill();
      if (strokeEnabled) {
        ctx.strokeStyle = strokeColor;
        ctx.setLineDash([8, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      drawTextLines(ctx, 'IMAGEN', { ...element, kind: 'text', fillEnabled: true, strokeEnabled: false, fontSize: 18, fontFamily: 'Rajdhani', fontWeight: 900 }, resolved, color, w);
    } else if (options.images) {
      let image = options.images.get(url);
      if (!image) {
        const img = new Image();
        img.referrerPolicy = 'no-referrer';
        img.onload = () => options.images!.set(url, img);
        img.onerror = () => options.images!.set(url, 'error');
        options.images.set(url, img);
        image = img;
      }
      if (image !== 'error' && image.complete && image.naturalWidth > 0) {
        const ratio = Math.min(w / image.naturalWidth, h / image.naturalHeight);
        const dw = image.naturalWidth * ratio;
        const dh = image.naturalHeight * ratio;
        ctx.shadowBlur = 0;
        ctx.drawImage(image, -dw / 2, -dh / 2, dw, dh);
        if (strokeEnabled && strokeWidth > 0) {
          ctx.strokeStyle = strokeColor;
          ctx.lineWidth = strokeWidth;
          ctx.strokeRect(-dw / 2, -dh / 2, dw, dh);
        }
      } else {
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(148,163,184,0.15)';
        roundedRectPath(ctx, -w / 2, -h / 2, w, h, 12);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export interface PreviewHudInfo {
  title: string;
  artist: string;
  score: number;
  combo: number;
  life: number;
  accuracy: number;
  progress: number;
  time: number;
  duration: number;
}

export function drawPreviewHud(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  hud: HudConfig | undefined,
  transform: { x: number; y: number; scale: number; rotation: number; opacity: number; visible: boolean; filterCss?: string },
  info: PreviewHudInfo,
) {
  if (hud && hud.visible === false) return;
  if (!transform.visible || transform.opacity <= 0.01) return;
  const scale = Math.max(0.1, transform.scale || 1);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, transform.opacity));
  ctx.translate(width / 2 + (transform.x || 0), height / 2 + (transform.y || 0));
  ctx.rotate(((transform.rotation || 0) * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.translate(-width / 2, -height / 2);
  if (transform.filterCss) ctx.filter = transform.filterCss;
  const showScore = hud?.showScore !== false;
  const showLife = hud?.showLife !== false;
  const showCombo = hud?.showCombo !== false;
  const showSong = hud?.showSongInfo !== false;

  // Panel izquierdo: info de canción, score y vida.
  if (showSong || showScore || showLife) {
    const panelW = Math.min(280, width * 0.24);
    const panelH = 190;
    ctx.save();
    ctx.fillStyle = 'rgba(3,6,15,0.72)';
    roundedRectPath(ctx, 22, 22, panelW, panelH, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.font = '800 10px "Rajdhani", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    if (showSong) {
      ctx.fillText('AHORA SUENA', 38, 36);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 15px "Rajdhani", sans-serif';
      const title = info.title.length > 22 ? `${info.title.slice(0, 22)}…` : info.title;
      ctx.fillText(title, 38, 52);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.font = '700 10px "Rajdhani", sans-serif';
      ctx.fillText(info.artist.slice(0, 26), 38, 72);
    }
    if (showScore) {
      ctx.fillStyle = '#67e8f9';
      ctx.font = '800 10px "Rajdhani", sans-serif';
      ctx.fillText('PUNTUACIÓN', 38, 94);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 24px "Rajdhani", sans-serif';
      ctx.fillText(Math.round(info.score).toLocaleString('es-VE'), 38, 108);
    }
    if (showLife) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '800 9px "Rajdhani", sans-serif';
      ctx.fillText(`VIDA ${Math.round(info.life)}%`, 38, 148);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      roundedRectPath(ctx, 38, 162, panelW - 32, 8, 4);
      ctx.fill();
      ctx.fillStyle = info.life > 50 ? '#34d399' : info.life > 25 ? '#fbbf24' : '#f43f5e';
      roundedRectPath(ctx, 38, 162, Math.max(4, (panelW - 32) * Math.max(0, Math.min(1, info.life / 100))), 8, 4);
      ctx.fill();
    }
    ctx.restore();
  }

  // Panel derecho: accuracy, combo y progreso.
  if (showScore || showCombo) {
    const panelW = Math.min(250, width * 0.21);
    const panelH = 170;
    ctx.save();
    const x = width - panelW - 22;
    ctx.fillStyle = 'rgba(3,6,15,0.72)';
    roundedRectPath(ctx, x, 22, panelW, panelH, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#67e8f9';
    ctx.font = '800 10px "Rajdhani", sans-serif';
    ctx.fillText('PRECISIÓN', x + 18, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px "Rajdhani", sans-serif';
    ctx.fillText(`${info.accuracy.toFixed(1)}%`, x + 18, 50);
    if (showCombo) {
      ctx.fillStyle = '#f472b6';
      ctx.font = '800 10px "Rajdhani", sans-serif';
      ctx.fillText('COMBO', x + 18, 86);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 22px "Rajdhani", sans-serif';
      ctx.fillText(`${info.combo}x`, x + 18, 100);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '800 9px "Rajdhani", sans-serif';
    ctx.fillText(`PROGRESO ${Math.round(info.progress)}%`, x + 18, 132);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    roundedRectPath(ctx, x + 18, 149, panelW - 36, 7, 4);
    ctx.fill();
    ctx.fillStyle = '#a855f7';
    roundedRectPath(ctx, x + 18, 149, Math.max(4, (panelW - 36) * Math.max(0, Math.min(1, info.progress / 100))), 7, 4);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export function sceneStorageUrl(scene: EditorScene | undefined): string[] {
  if (!scene) return [];
  return [];
}

function appendElementClipPath(ctx: CanvasRenderingContext2D, element: EditorElement, resolved: ResolvedElement) {
  const w = resolved.width * resolved.scale;
  const h = resolved.height * resolved.scale;
  ctx.save();
  ctx.translate(resolved.x, resolved.y);
  ctx.rotate((resolved.rotation * Math.PI) / 180);
  const kind = element.kind;
  if (kind === 'circle' || kind === 'ring') {
    ctx.moveTo(w / 2, 0);
    ctx.ellipse(0, 0, Math.max(1, Math.abs(w) / 2), Math.max(1, Math.abs(h) / 2), 0, 0, Math.PI * 2);
  } else if (kind === 'triangle') {
    ctx.save();
    ctx.scale(w / 2, h / 2);
    drawPolygon(ctx, 3, 1);
    ctx.restore();
  } else if (kind === 'diamond') {
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(w / 2, 0);
    ctx.lineTo(0, h / 2);
    ctx.lineTo(-w / 2, 0);
    ctx.closePath();
  } else if (kind === 'star' || kind === 'polygon' || kind === 'shape') {
    ctx.save();
    ctx.scale(w / 2, h / 2);
    drawPolygon(ctx, Math.max(3, resolved.sides), 1, 0.44, kind === 'star');
    ctx.restore();
  } else if ((kind === 'path' || kind === 'brush' || Array.isArray(element.points)) && Array.isArray(element.points) && element.points.length >= 3) {
    const scaleX = element.width > 0 ? w / element.width : resolved.scale;
    const scaleY = element.height > 0 ? h / element.height : resolved.scale;
    element.points.forEach((point, index) => {
      const px = point.x * scaleX;
      const py = point.y * scaleY;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
  } else {
    roundedRectPath(ctx, -w / 2, -h / 2, w, h, 0);
  }
  ctx.restore();
}

/**
 * Aplica el recorte de capas marcadas como máscara (`layer.mask`).
 * Los elementos de la capa máscara definen la silueta visible; el resto de
 * capas se dibuja debajo/encima recortado a esa silueta. Devuelve true si se
 * aplicó algún clip (el llamador debe hacer ctx.restore()).
 */
export function applySceneMaskClip(
  ctx: CanvasRenderingContext2D,
  scene: EditorScene | undefined,
  elements: EditorElement[],
  time: number,
): boolean {
  if (!scene) return false;
  const maskLayers = scene.layers.filter((layer) => layer.mask === true && layer.visible !== false);
  if (maskLayers.length === 0) return false;
  const maskElements = elements.filter((element) => element.layerId && maskLayers.some((layer) => layer.id === element.layerId) && element.visible);
  if (maskElements.length === 0) return false;
  ctx.save();
  ctx.beginPath();
  for (const element of maskElements) {
    const resolved = resolveElementAt(element, time);
    if (!resolved.visible) continue;
    appendElementClipPath(ctx, element, resolved);
  }
  try { ctx.clip('nonzero'); } catch { ctx.clip(); }
  return true;
}
