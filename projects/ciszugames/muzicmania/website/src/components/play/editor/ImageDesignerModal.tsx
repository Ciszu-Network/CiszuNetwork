'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EditorTheme } from './editorTheme';
import { EditorModal, FileButton } from './EditorUi';
import { EditorIcon } from './EditorIcons';

export type DesignerAssetKind = 'disc' | 'cover' | 'background';

interface ImageDesignerModalProps {
  open: boolean;
  kind: DesignerAssetKind;
  theme: EditorTheme;
  initialTitle?: string;
  initialSubtitle?: string;
  defaultPrimary?: string;
  defaultSecondary?: string;
  initialImageUrl?: string;
  onClose: () => void;
  onApply: (file: File) => Promise<void>;
}

const SIZES: Record<DesignerAssetKind, { w: number; h: number }> = {
  disc: { w: 1024, h: 1024 },
  cover: { w: 1024, h: 1024 },
  background: { w: 1280, h: 720 },
};

const KIND_COPY: Record<DesignerAssetKind, { title: string; eyebrow: string; hint: string }> = {
  disc: { title: 'Generador de disco', eyebrow: 'Mini editor · Disco', hint: 'Disco circular transparente con surcos, portada central y textos. Descárgalo o úsalo en el nivel.' },
  cover: { title: 'Generador de portada', eyebrow: 'Mini editor · Portada', hint: 'Portada cuadrada con color, imagen recortada, redondez y textos.' },
  background: { title: 'Generador de banner / fondo', eyebrow: 'Mini editor · Fondo', hint: 'Banner 16:9 para el fondo del nivel y eventos de cambio de fondo.' },
};

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.max(0, Math.min(Math.min(w, h) / 2, r));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = String(text ?? '').split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) current = test;
    else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines.length ? lines : [''];
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxSize: number, minSize: number, weight = 900, italic = true): number {
  let size = maxSize;
  while (size > minSize) {
    ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px Poppins, Montserrat, system-ui, sans-serif`;
    const lines = String(text ?? '').split(/\s+/).filter(Boolean);
    const widest = lines.reduce((max, word) => Math.max(max, ctx.measureText(word).width), 0);
    if (widest <= maxWidth) break;
    size -= 4;
  }
  return size;
}

export default function ImageDesignerModal({
  open,
  kind,
  theme,
  initialTitle = '',
  initialSubtitle = '',
  defaultPrimary = '#22d3ee',
  defaultSecondary = '#a855f7',
  initialImageUrl = '',
  onClose,
  onApply,
}: ImageDesignerModalProps) {
  const size = SIZES[kind];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [title, setTitle] = useState(initialTitle);
  const [subtitle, setSubtitle] = useState(initialSubtitle);
  const [primary, setPrimary] = useState(defaultPrimary);
  const [secondary, setSecondary] = useState(defaultSecondary);
  const [accent, setAccent] = useState('#ffffff');
  const [textColor, setTextColor] = useState('#ffffff');
  const [imageData, setImageData] = useState('');
  const [imageScale, setImageScale] = useState(1.15);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [roundness, setRoundness] = useState(36);
  const [imageOpacity, setImageOpacity] = useState(1);
  const [overlay, setOverlay] = useState(42);
  const [fontScale, setFontScale] = useState(1);
  const [useImage, setUseImage] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [imageVersion, setImageVersion] = useState(0);
  const imageRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(initialTitle || 'Melodevyl');
    setSubtitle(initialSubtitle || 'MuzicMania');
    setPrimary(defaultPrimary || '#22d3ee');
    setSecondary(defaultSecondary || '#a855f7');
    setImageData('');
    setError('');
    setBusy(false);
    if (initialImageUrl && /^https?:\/\//i.test(initialImageUrl)) {
      let alive = true;
      fetch(initialImageUrl, { mode: 'cors', cache: 'force-cache' })
        .then((res) => (res.ok ? res.blob() : null))
        .then((blob) => {
          if (!alive || !blob) return;
          const reader = new FileReader();
          reader.onload = () => { if (alive) setImageData(String(reader.result || '')); };
          reader.readAsDataURL(blob);
        })
        .catch(() => undefined);
      return () => { alive = false; };
    }
  }, [open, kind, initialTitle, initialSubtitle, defaultPrimary, defaultSecondary, initialImageUrl]);

  useEffect(() => {
    if (!imageData) {
      imageRef.current = null;
      setImageVersion((v) => v + 1);
      return;
    }
    const img = new Image();
    img.onload = () => {
      imageRef.current = img;
      setImageVersion((v) => v + 1);
    };
    img.onerror = () => {
      imageRef.current = null;
      setImageVersion((v) => v + 1);
    };
    img.src = imageData;
  }, [imageData]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const img = useImage ? imageRef.current : null;

    const backgroundGradient = (x0: number, y0: number, x1: number, y1: number) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, primary);
      g.addColorStop(1, secondary);
      return g;
    };
    const drawShapes = (alpha = 0.12) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(W * 0.82, H * 0.18, W * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = primary;
      ctx.beginPath(); ctx.arc(W * 0.14, H * 0.82, W * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = alpha * 0.8;
      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(2, W * 0.004);
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(W * (0.05 + i * 0.04), H * 0.1);
        ctx.lineTo(W * (0.45 + i * 0.04), H * 0.9);
        ctx.stroke();
      }
      ctx.restore();
    };
    const drawTitleBlock = (x: number, y: number, maxW: number, maxH: number, align: CanvasTextAlign = 'left') => {
      ctx.save();
      ctx.textAlign = align;
      ctx.textBaseline = 'top';
      ctx.fillStyle = textColor;
      const titleSize = fitFont(ctx, title, maxW, Math.round((kind === 'background' ? 92 : 72) * fontScale), 26);
      ctx.font = `italic 900 ${titleSize}px Poppins, Montserrat, system-ui, sans-serif`;
      const lines = wrapLines(ctx, title || 'Melodevyl', maxW, 3);
      let cy = y;
      for (const line of lines) {
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 14;
        ctx.fillText(line, x, cy);
        cy += titleSize * 0.95;
      }
      ctx.shadowBlur = 0;
      const subSize = Math.max(16, Math.round((kind === 'background' ? 30 : 24) * fontScale));
      ctx.font = `700 ${subSize}px Montserrat, system-ui, sans-serif`;
      ctx.globalAlpha = 0.88;
      ctx.fillText((subtitle || '').slice(0, 70), x, Math.min(y + maxH - subSize, cy + 8));
      ctx.restore();
    };

    if (kind === 'disc') {
      const cx = W / 2;
      const cy = H / 2;
      const R = W * 0.47;
      // Sombra
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 34;
      ctx.fillStyle = '#05060b';
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      // Vinilo con brillo radial
      const vinyl = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.08, cx, cy, R);
      vinyl.addColorStop(0, '#3b3f4c');
      vinyl.addColorStop(0.35, '#151822');
      vinyl.addColorStop(0.72, '#0a0c12');
      vinyl.addColorStop(1, '#04050a');
      ctx.fillStyle = vinyl;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      // Surcos
      const grooveAlpha = 0.22 + (roundness / 100) * 0.16;
      for (let i = 0; i < 28; i += 1) {
        const r = R * (0.42 + i * 0.0185);
        ctx.strokeStyle = i % 4 === 0 ? `rgba(255,255,255,${grooveAlpha * 0.9})` : `rgba(255,255,255,${grooveAlpha * 0.35})`;
        ctx.lineWidth = i % 4 === 0 ? 2 : 1;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      }
      // Reflejo diagonal
      const shine = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
      shine.addColorStop(0, 'rgba(255,255,255,0.16)');
      shine.addColorStop(0.22, 'rgba(255,255,255,0.02)');
      shine.addColorStop(0.5, 'rgba(255,255,255,0)');
      shine.addColorStop(0.78, 'rgba(255,255,255,0.05)');
      shine.addColorStop(1, 'rgba(255,255,255,0.12)');
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = shine; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.restore();
      // Aro exterior
      ctx.strokeStyle = primary;
      ctx.lineWidth = Math.max(4, R * 0.028);
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.985, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.955, 0, Math.PI * 2); ctx.stroke();
      // Etiqueta central
      const labelR = R * 0.345;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, labelR, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = backgroundGradient(cx - labelR, cy - labelR, cx + labelR, cy + labelR);
      ctx.fillRect(cx - labelR, cy - labelR, labelR * 2, labelR * 2);
      drawShapes(0.16);
      if (img) {
        const imgRatio = img.width / img.height;
        const baseW = labelR * 2 * imageScale;
        const baseH = baseW / imgRatio;
        ctx.globalAlpha = Math.max(0.1, Math.min(1, imageOpacity));
        ctx.drawImage(img, cx - baseW / 2 + (offsetX / 100) * labelR * 0.7, cy - baseH / 2 + (offsetY / 100) * labelR * 0.7, baseW, baseH);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      // Texto de etiqueta (si no hay imagen o como sello)
      if (!img) {
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = textColor;
        const titleSize = fitFont(ctx, title || 'MuzicMania', labelR * 1.7, Math.round(74 * fontScale), 22);
        ctx.font = `italic 900 ${titleSize}px Poppins, Montserrat, system-ui, sans-serif`;
        const lines = wrapLines(ctx, title || 'MuzicMania', labelR * 1.7, 3);
        let ty = cy - (lines.length - 1) * titleSize * 0.48;
        for (const line of lines) { ctx.fillText(line, cx, ty); ty += titleSize * 0.96; }
        if (subtitle) {
          ctx.font = `700 ${Math.max(16, Math.round(22 * fontScale))}px Montserrat, system-ui, sans-serif`;
          ctx.globalAlpha = 0.9;
          ctx.fillText(subtitle.slice(0, 42), cx, cy + labelR * 0.62);
        }
        ctx.restore();
      } else if (title.trim()) {
        ctx.save();
        const pillW = Math.min(R * 1.45, W * 0.72);
        const pillH = Math.max(42, Math.round(54 * fontScale));
        roundRect(ctx, cx - pillW / 2, H - pillH - 26, pillW, pillH, pillH / 2);
        ctx.fillStyle = 'rgba(4,6,14,0.86)';
        ctx.fill();
        ctx.strokeStyle = `${primary}aa`;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const titleSize = fitFont(ctx, title, pillW - 40, Math.round(30 * fontScale), 15);
        ctx.font = `italic 900 ${titleSize}px Poppins, Montserrat, system-ui, sans-serif`;
        ctx.fillText(title.slice(0, 30), cx, H - pillH / 2 - 25);
        ctx.restore();
      }
      // Agujero central
      ctx.fillStyle = '#03040a';
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.045, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.045, 0, Math.PI * 2); ctx.stroke();
      return;
    }

    if (kind === 'cover') {
      ctx.fillStyle = backgroundGradient(0, 0, W, H);
      ctx.fillRect(0, 0, W, H);
      drawShapes(0.14);
      const shade = ctx.createLinearGradient(0, H * 0.25, 0, H);
      shade.addColorStop(0, 'rgba(3,5,12,0)');
      shade.addColorStop(1, `rgba(3,5,12,${Math.min(0.95, 0.45 + overlay / 160)})`);
      ctx.fillStyle = shade; ctx.fillRect(0, 0, W, H);
      if (img) {
        const areaW = W * 0.72;
        const areaH = H * 0.52;
        const areaX = (W - areaW) / 2;
        const areaY = H * 0.08;
        const imgRatio = img.width / img.height;
        const baseW = areaW * imageScale;
        const baseH = baseW / imgRatio;
        ctx.save();
        roundRect(ctx, areaX, areaY, areaW, areaH, (roundness / 100) * Math.min(areaW, areaH) * 0.45);
        ctx.clip();
        ctx.globalAlpha = Math.max(0.08, Math.min(1, imageOpacity));
        ctx.drawImage(img, areaX + areaW / 2 - baseW / 2 + (offsetX / 100) * areaW * 0.5, areaY + areaH / 2 - baseH / 2 + (offsetY / 100) * areaH * 0.5, baseW, baseH);
        ctx.restore();
      }
      drawTitleBlock(64, H - (kind === 'cover' ? 245 : 200), W - 128, 220, 'left');
      ctx.strokeStyle = `${primary}cc`; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(64, H - 262); ctx.lineTo(190, H - 262); ctx.stroke();
      return;
    }

    // background / banner
    ctx.fillStyle = backgroundGradient(0, 0, W, H);
    ctx.fillRect(0, 0, W, H);
    if (img) {
      const imgRatio = img.width / img.height;
      const baseW = W * imageScale;
      const baseH = baseW / imgRatio;
      ctx.save();
      if (roundness > 0) {
        roundRect(ctx, 24, 24, W - 48, H - 48, (roundness / 100) * 60);
        ctx.clip();
      }
      ctx.globalAlpha = Math.max(0.1, Math.min(1, imageOpacity));
      ctx.drawImage(img, W / 2 - baseW / 2 + (offsetX / 100) * W * 0.35, H / 2 - baseH / 2 + (offsetY / 100) * H * 0.35, baseW, baseH);
      ctx.restore();
    }
    drawShapes(0.12);
    const bannerWash = ctx.createLinearGradient(0, 0, W * 0.72, 0);
    bannerWash.addColorStop(0, `rgba(3,5,12,${Math.min(0.95, 0.35 + overlay / 120)})`);
    bannerWash.addColorStop(1, 'rgba(3,5,12,0.08)');
    ctx.fillStyle = bannerWash; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2;
    roundRect(ctx, 24, 24, W - 48, H - 48, 44); ctx.stroke();
    ctx.fillStyle = primary;
    ctx.font = '700 22px Montserrat, system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText((subtitle || initialSubtitle || 'MuzicMania').toUpperCase().slice(0, 40), 68, 94);
    drawTitleBlock(64, 180, W * 0.58, H * 0.55, 'left');
  }, [kind, title, subtitle, primary, secondary, accent, textColor, useImage, imageScale, offsetX, offsetY, roundness, imageOpacity, overlay, fontScale, initialSubtitle]);

  useEffect(() => {
    if (!open) return;
    draw();
  }, [draw, open, imageVersion]);

  const exportBlob = useCallback(async (): Promise<File> => {
    const canvas = canvasRef.current;
    if (!canvas) throw new Error('No se pudo preparar el lienzo.');
    draw();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('No se pudo generar la imagen.');
    return new File([blob], `${kind}-${Date.now()}.png`, { type: 'image/png' });
  }, [draw, kind]);

  const download = useCallback(async () => {
    try {
      setError('');
      const canvas = canvasRef.current;
      if (!canvas) return;
      draw();
      const link = document.createElement('a');
      link.download = `${kind}-${(title || 'muzicmania').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 36) || 'design'}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo descargar la imagen.');
    }
  }, [draw, kind, title]);

  const apply = useCallback(async () => {
    setError('');
    setBusy(true);
    try {
      const file = await exportBlob();
      await onApply(file);
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo usar la imagen.');
    } finally {
      setBusy(false);
    }
  }, [exportBlob, onApply, onClose]);

  const uploadImageFile = useCallback((file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImageData(String(reader.result || ''));
      setUseImage(true);
    };
    reader.onerror = () => setError('No se pudo leer la imagen.');
    reader.readAsDataURL(file);
  }, []);

  const copy = KIND_COPY[kind];
  const labelClass = `mb-1 flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest ${theme.faint}`;
  const inputClass = `w-full rounded-lg border px-2 py-1.5 text-[10px] font-bold outline-none ${theme.input}`;
  const rangeClass = 'w-full accent-cyan-400';

  const footer = (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <button type="button" onClick={onClose} className={`rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest ${theme.button}`}>Cancelar</button>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy} onClick={() => void download()} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest disabled:opacity-40 ${theme.button}`}>
          <EditorIcon name="download" size={12} /> Descargar PNG
        </button>
        <button type="button" disabled={busy} onClick={() => void apply()} className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-[8px] font-black uppercase tracking-widest disabled:opacity-40 ${theme.buttonPrimary}`}>
          <EditorIcon name="check" size={12} /> {busy ? 'Subiendo…' : 'Usar en el nivel'}
        </button>
      </div>
    </div>
  );

  return (
    <EditorModal
      open={open}
      onClose={onClose}
      title={copy.title}
      eyebrow={copy.eyebrow}
      icon="image"
      theme={theme}
      maxWidth="max-w-5xl"
      zIndex={470}
      footer={footer}
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="space-y-2">
          <div className={`flex min-h-[260px] items-center justify-center rounded-2xl border p-3 ${theme.cardSoft}`} style={{ backgroundImage: 'repeating-conic-gradient(rgba(255,255,255,0.05) 0% 25%, transparent 0% 50%)', backgroundSize: '18px 18px' }}>
            <canvas
              ref={canvasRef}
              width={size.w}
              height={size.h}
              className={`max-h-[380px] w-auto max-w-full rounded-xl object-contain shadow-2xl ${kind === 'disc' ? 'aspect-square' : ''}`}
              style={{ aspectRatio: `${size.w} / ${size.h}` }}
            />
          </div>
          <p className={`text-[8px] leading-relaxed ${theme.faint}`}>{copy.hint}</p>
          {error && <p className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-2 py-1.5 text-[8px] font-bold text-rose-300">{error}</p>}
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <label><span className={labelClass}>Color 1</span><input type="color" value={primary} onChange={(e) => setPrimary(e.target.value)} className="h-9 w-full cursor-pointer rounded-lg border border-white/10 bg-transparent" /></label>
            <label><span className={labelClass}>Color 2</span><input type="color" value={secondary} onChange={(e) => setSecondary(e.target.value)} className="h-9 w-full cursor-pointer rounded-lg border border-white/10 bg-transparent" /></label>
            <label><span className={labelClass}>Acento/Texto</span><input type="color" value={accent} onChange={(e) => setAccent(e.target.value)} className="h-9 w-full cursor-pointer rounded-lg border border-white/10 bg-transparent" /></label>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label><span className={labelClass}>Texto principal</span><input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="Título" /></label>
            <label><span className={labelClass}>Texto secundario</span><input value={subtitle} maxLength={60} onChange={(e) => setSubtitle(e.target.value)} className={inputClass} placeholder="Autor / álbum" /></label>
          </div>
          <label><span className={labelClass}>Color de texto</span><input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} className="h-9 w-full cursor-pointer rounded-lg border border-white/10 bg-transparent" /></label>

          <div className={`rounded-xl border p-3 ${theme.cardSoft}`}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className={labelClass}>Imagen ({useImage ? (imageData ? 'cargada' : 'sin archivo') : 'oculta'})</span>
              <div className="flex items-center gap-1.5">
                <FileButton accept="image/*" onFile={uploadImageFile} theme={theme} variant="primary">
                  <EditorIcon name="upload" size={11} /> Subir imagen
                </FileButton>
                {imageData && (
                  <button type="button" onClick={() => setUseImage((v) => !v)} className={`rounded-lg border px-2 py-1.5 text-[7px] font-black uppercase tracking-widest ${theme.button}`}>
                    {useImage ? 'Ocultar' : 'Mostrar'}
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label><span className={labelClass}>Zoom imagen · {imageScale.toFixed(2)}x</span><input type="range" min={0.5} max={2.5} step={0.05} value={imageScale} onChange={(e) => setImageScale(Number(e.target.value))} className={rangeClass} /></label>
              <label><span className={labelClass}>Redondez · {roundness}%</span><input type="range" min={0} max={100} step={1} value={roundness} onChange={(e) => setRoundness(Number(e.target.value))} className={rangeClass} /></label>
              <label><span className={labelClass}>Recorte X · {offsetX}%</span><input type="range" min={-100} max={100} step={1} value={offsetX} onChange={(e) => setOffsetX(Number(e.target.value))} className={rangeClass} /></label>
              <label><span className={labelClass}>Recorte Y · {offsetY}%</span><input type="range" min={-100} max={100} step={1} value={offsetY} onChange={(e) => setOffsetY(Number(e.target.value))} className={rangeClass} /></label>
              <label><span className={labelClass}>Opacidad · {Math.round(imageOpacity * 100)}%</span><input type="range" min={0.1} max={1} step={0.02} value={imageOpacity} onChange={(e) => setImageOpacity(Number(e.target.value))} className={rangeClass} /></label>
              <label><span className={labelClass}>Sombra/overlay · {overlay}%</span><input type="range" min={0} max={90} step={1} value={overlay} onChange={(e) => setOverlay(Number(e.target.value))} className={rangeClass} /></label>
              <label className="col-span-2"><span className={labelClass}>Tamaño de texto · {fontScale.toFixed(2)}x</span><input type="range" min={0.6} max={1.5} step={0.05} value={fontScale} onChange={(e) => setFontScale(Number(e.target.value))} className={rangeClass} /></label>
            </div>
          </div>
        </div>
      </div>
    </EditorModal>
  );
}
