'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOverlayPortalTarget } from '@ciszu/ui';
import { getArrowSkin, getArrowSkinVisual } from '@/lib/arrowSkins';
import { getTailSkin, getTailSkinVisual } from '@/lib/tailSkins';
import {
  createPaletteDraft,
  createTint,
  MAX_SKIN_PALETTES,
  MAX_TINTS_PER_PALETTE,
  normalizeHexColor,
  resolvePaletteColor,
  sanitizePalettes,
  tintTargetColor,
  type SkinPalette,
  type SkinTint,
} from '@/lib/skinPalettes';

interface SkinPaletteStudioProps {
  open: boolean;
  onClose: () => void;
  previewKind: 'arrow' | 'tail';
  previewAsset: string;
  palettes: SkinPalette[];
  onSave: (palettes: SkinPalette[]) => Promise<void> | void;
  title?: string;
}

const CANVAS_W = 360;
const CANVAS_H = 280;

function clonePalettes(palettes: SkinPalette[]): SkinPalette[] {
  return sanitizePalettes(palettes);
}

function drawPreview(
  canvas: HTMLCanvasElement | null,
  kind: 'arrow' | 'tail',
  asset: string,
  palette: SkinPalette | null,
) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  const bg = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
  bg.addColorStop(0, '#0b1020');
  bg.addColorStop(1, '#05060c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Cuadrícula de referencia
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= CANVAS_W; x += 30) {
    ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, CANVAS_H); ctx.stroke();
  }
  for (let y = 0; y <= CANVAS_H; y += 30) {
    ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(CANVAS_W, y + 0.5); ctx.stroke();
  }

  if (kind === 'arrow') {
    const skin = getArrowSkin(asset);
    const visual = getArrowSkinVisual(asset);
    const colors = visual.colors;
    const directions = [0, 1, 2, 3];
    directions.forEach((direction, index) => {
      const cx = 66 + index * 76;
      const cy = 96;
      ctx.save();
      skin.drawArrow(ctx, cx, cy, 30, direction, colors[index % colors.length] ?? '#22d3ee', 'normal', palette);
      ctx.restore();
    });
    ctx.save();
    skin.drawArrow(ctx, CANVAS_W / 2, 200, 52, 2, colors[0] ?? '#22d3ee', 'normal', palette);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '700 11px Rajdhani, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Vista previa · usa el cuentagotas para detectar un color', CANVAS_W / 2, CANVAS_H - 12);
  } else {
    const tail = getTailSkin(asset);
    const visual = getTailSkinVisual(asset);
    const colors = visual.colors;
    [92, 180, 268].forEach((cx, index) => {
      ctx.save();
      tail.drawHoldTrail(ctx, cx - 19, 26, 38, 204, colors[index % colors.length] ?? '#22d3ee', palette);
      ctx.restore();
    });
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '700 11px Rajdhani, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Vista previa de la estela · cuentagotas disponible', CANVAS_W / 2, CANVAS_H - 12);
  }
}

export default function SkinPaletteStudio({
  open,
  onClose,
  previewKind,
  previewAsset,
  palettes,
  onSave,
  title,
}: SkinPaletteStudioProps) {
  const portalTarget = useOverlayPortalTarget();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [draft, setDraft] = useState<SkinPalette[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [eyedropper, setEyedropper] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!open) return;
    const copy = clonePalettes(palettes);
    setDraft(copy);
    setActiveIndex(0);
    setEyedropper(false);
    setMessage('');
  }, [open, palettes]);

  const activePalette = draft[activeIndex] ?? null;
  const previewPalette = activePalette;

  useEffect(() => {
    if (!open) return;
    drawPreview(canvasRef.current, previewKind, previewAsset, previewPalette);
  }, [open, previewKind, previewAsset, previewPalette]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        if (eyedropper) setEyedropper(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, eyedropper, onClose]);

  const defaultSource = useMemo(() => {
    const visual = previewKind === 'arrow' ? getArrowSkinVisual(previewAsset) : getTailSkinVisual(previewAsset);
    const raw = visual.colors[0] ?? '#22d3ee';
    return normalizeHexColor(raw) ?? '#22d3ee';
  }, [previewAsset, previewKind]);

  if (!open || typeof document === 'undefined') return null;

  const updatePalette = (index: number, patch: Partial<SkinPalette>) => {
    setDraft((current) => current.map((palette, i) => (i === index ? { ...palette, ...patch } : palette)));
  };

  const updateTint = (tintId: string, patch: Partial<SkinTint>) => {
    if (!activePalette) return;
    updatePalette(activeIndex, {
      tints: activePalette.tints.map((tint) => (tint.id === tintId ? { ...tint, ...patch } : tint)),
    });
  };

  const addPalette = () => {
    if (draft.length >= MAX_SKIN_PALETTES) {
      setMessage(`Máximo ${MAX_SKIN_PALETTES} paletas por usuario.`);
      return;
    }
    const next = createPaletteDraft(draft.length);
    setDraft((current) => [...current, next]);
    setActiveIndex(draft.length);
    setMessage('Paleta vacía creada. Añade tintes con el cuentagotas o el selector de color.');
  };

  const deletePalette = (index: number) => {
    setDraft((current) => current.filter((_, i) => i !== index));
    setActiveIndex((current) => Math.max(0, Math.min(current, draft.length - 2)));
    setMessage('Paleta eliminada del borrador.');
  };

  const addTint = (source = defaultSource) => {
    if (!activePalette) {
      setMessage('Crea una paleta primero.');
      return;
    }
    if (activePalette.tints.length >= MAX_TINTS_PER_PALETTE) {
      setMessage(`Máximo ${MAX_TINTS_PER_PALETTE} tintes por paleta.`);
      return;
    }
    const tint = createTint(source);
    updatePalette(activeIndex, { tints: [...activePalette.tints, tint] });
    setEyedropper(false);
    setMessage('Tinte añadido. Ajusta su hue, saturación, brillo o extracción.');
  };

  const onCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!eyedropper) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(CANVAS_W - 1, Math.floor(((event.clientX - rect.left) / rect.width) * CANVAS_W)));
    const y = Math.max(0, Math.min(CANVAS_H - 1, Math.floor(((event.clientY - rect.top) / rect.height) * CANVAS_H)));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const data = ctx.getImageData(x, y, 1, 1).data;
    if (data[3] < 8) {
      setMessage('Ese píxel es transparente. Prueba sobre la flecha o la estela.');
      return;
    }
    const hex = `#${[data[0], data[1], data[2]].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
    addTint(hex);
  };

  const save = async () => {
    setBusy(true);
    setMessage('');
    try {
      await onSave(draft);
      setMessage('Paletas guardadas. Ya puedes usarlas en tus skins.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudieron guardar las paletas.');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[360] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md" role="dialog" aria-modal="true" aria-label={title ?? 'Editor de paletas de skin'}>
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#070a14] shadow-2xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div>
            <p className="text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">Estudio de color · paletas y tintes</p>
            <h3 className="mt-0.5 font-header text-xl font-black uppercase italic tracking-tight text-white">
              {title ?? (previewKind === 'arrow' ? 'Personalizar flecha' : 'Personalizar estela')}
            </h3>
            <p className="mt-0.5 text-[9px] text-white/40">
              Hasta {MAX_SKIN_PALETTES} paletas por usuario. Cada tinte cambia solo los colores que caen dentro de su extracción.
            </p>
          </div>
          <button type="button" onClick={onClose} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar editor">✕</button>
        </div>

        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {draft.map((palette, index) => (
                <button
                  key={palette.id}
                  type="button"
                  onClick={() => { setActiveIndex(index); setEyedropper(false); }}
                  className={`rounded-xl border px-3 py-1.5 text-[9px] font-black uppercase tracking-widest transition ${
                    index === activeIndex
                      ? 'border-cyan-300/60 bg-cyan-400/15 text-cyan-100'
                      : 'border-white/10 bg-white/[0.03] text-white/50 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {palette.name || `Paleta ${index + 1}`} · {palette.tints.length}
                </button>
              ))}
              <button
                type="button"
                onClick={addPalette}
                disabled={draft.length >= MAX_SKIN_PALETTES}
                className="rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20 disabled:opacity-35"
              >
                + Nueva paleta ({draft.length}/{MAX_SKIN_PALETTES})
              </button>
            </div>

            {activePalette ? (
              <>
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/30 p-3">
                  <label className="flex min-w-[180px] flex-1 items-center gap-2 text-[9px] font-black uppercase tracking-widest text-white/50">
                    Nombre
                    <input
                      value={activePalette.name}
                      maxLength={40}
                      onChange={(event) => updatePalette(activeIndex, { name: event.target.value })}
                      className="h-8 min-w-0 flex-1 rounded-lg border border-white/10 bg-black/40 px-2 text-[11px] font-bold text-white outline-none focus:border-cyan-300/60"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setEyedropper((value) => !value)}
                    className={`rounded-xl border px-3 py-2 text-[9px] font-black uppercase tracking-widest transition ${
                      eyedropper
                        ? 'border-amber-300/60 bg-amber-400/20 text-amber-100'
                        : 'border-white/10 bg-white/5 text-white/65 hover:border-cyan-300/40 hover:text-cyan-200'
                    }`}
                    title="Selecciona un píxel de la vista previa para crear un tinte"
                  >
                    {eyedropper ? 'Cuentagotas activo · clic en la vista' : 'Cuentagotas'}
                  </button>
                  <button
                    type="button"
                    onClick={() => addTint(defaultSource)}
                    className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/65 transition hover:border-cyan-300/40 hover:text-cyan-200"
                  >
                    + Añadir tinte
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePalette(activeIndex)}
                    className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-rose-200 transition hover:bg-rose-400/20"
                  >
                    Eliminar paleta
                  </button>
                </div>

                {activePalette.tints.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-[10px] font-bold uppercase tracking-widest text-white/35">
                    Sin tintes todavía. Pulsa «Cuentagotas» y haz clic sobre un color de la vista previa, o añade uno manual.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {activePalette.tints.map((tint, index) => (
                      <div key={tint.id} className="rounded-2xl border border-white/10 bg-black/30 p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="grid h-5 w-5 place-items-center rounded-full bg-white/5 text-[8px] font-black text-white/50">{index + 1}</span>
                          <label className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-white/45">
                            Origen
                            <input
                              type="color"
                              value={tint.source}
                              onChange={(event) => updateTint(tint.id, { source: event.target.value })}
                              className="h-7 w-9 cursor-pointer rounded-lg border border-white/10 bg-transparent"
                              aria-label="Color origen del tinte"
                            />
                          </label>
                          <span
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-[8px] font-black uppercase tracking-widest text-white/50"
                            title="Color resultante con los deslizadores actuales"
                          >
                            Resultado
                            <i className="block h-4 w-6 rounded" style={{ background: tintTargetColor(tint) }} />
                          </span>
                          <span className="rounded-full border border-cyan-300/20 bg-cyan-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200">
                            {tint.source}
                          </span>
                          <button
                            type="button"
                            onClick={() => updatePalette(activeIndex, { tints: activePalette.tints.filter((entry) => entry.id !== tint.id) })}
                            className="ml-auto rounded-lg border border-rose-400/25 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-rose-300 hover:bg-rose-400/15"
                          >
                            Quitar
                          </button>
                        </div>
                        <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                          <label className="text-[8px] font-black uppercase tracking-widest text-white/40">
                            Hue <span className="text-white/70">{tint.hueShift > 0 ? '+' : ''}{tint.hueShift}°</span>
                            <input type="range" min={-180} max={180} step={1} value={tint.hueShift} onChange={(event) => updateTint(tint.id, { hueShift: Number(event.target.value) })} className="mt-1 w-full accent-cyan-300" />
                          </label>
                          <label className="text-[8px] font-black uppercase tracking-widest text-white/40">
                            Extracción / alcance <span className="text-white/70">{tint.extraction}%</span>
                            <input type="range" min={0} max={100} step={1} value={tint.extraction} onChange={(event) => updateTint(tint.id, { extraction: Number(event.target.value) })} className="mt-1 w-full accent-fuchsia-300" />
                          </label>
                          <label className="text-[8px] font-black uppercase tracking-widest text-white/40">
                            Saturación <span className="text-white/70">{tint.saturationShift > 0 ? '+' : ''}{tint.saturationShift}%</span>
                            <input type="range" min={-100} max={100} step={1} value={tint.saturationShift} onChange={(event) => updateTint(tint.id, { saturationShift: Number(event.target.value) })} className="mt-1 w-full accent-emerald-300" />
                          </label>
                          <label className="text-[8px] font-black uppercase tracking-widest text-white/40">
                            Brillo <span className="text-white/70">{tint.valueShift > 0 ? '+' : ''}{tint.valueShift}%</span>
                            <input type="range" min={-100} max={100} step={1} value={tint.valueShift} onChange={(event) => updateTint(tint.id, { valueShift: Number(event.target.value) })} className="mt-1 w-full accent-amber-300" />
                          </label>
                        </div>
                        <p className="mt-1.5 text-[8px] leading-relaxed text-white/30">
                          Extracción 0 cambia solo el color exacto detectado; al subirla también cambia los colores cercanos (útil para degradados y brillos). Los demás colores de la skin no se tocan.
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center">
                <p className="text-[10px] font-black uppercase tracking-widest text-white/45">No tienes paletas guardadas.</p>
                <button type="button" onClick={addPalette} className="mt-3 rounded-xl border border-cyan-300/40 bg-cyan-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-cyan-100 hover:bg-cyan-400/20">
                  Crear mi primera paleta
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black/50">
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                onClick={onCanvasClick}
                className="block h-auto w-full"
                style={{ cursor: eyedropper ? 'crosshair' : 'default', touchAction: 'manipulation' }}
                aria-label="Vista previa de la skin para cuentagotas"
              />
              {eyedropper && (
                <span className="pointer-events-none absolute left-2 top-2 rounded-full border border-amber-300/50 bg-black/75 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-amber-200">
                  Cuentagotas: haz clic en un color
                </span>
              )}
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3 text-[9px] leading-relaxed text-white/45">
              <p className="font-black uppercase tracking-widest text-white/65">Cómo funciona</p>
              <p className="mt-1">1. Elige o crea una paleta (máx. {MAX_SKIN_PALETTES}).</p>
              <p>2. Con el cuentagotas haz clic en un color de la skin; se crea un tinte con ese color exacto.</p>
              <p>3. Mueve Hue/Saturación/Brillo para cambiarlo sin afectar otros colores y ajusta la extracción si quieres incluir tonos cercanos.</p>
              <p>4. Guarda y luego asígnala en el inventario a las teclas donde uses esta flecha o estela.</p>
            </div>
            {message && <p className="rounded-xl border border-cyan-300/25 bg-cyan-400/10 px-3 py-2 text-[9px] font-bold text-cyan-100">{message}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[8px] font-black uppercase tracking-widest text-white/35">
                {draft.length}/{MAX_SKIN_PALETTES} paletas · {activePalette?.tints.length ?? 0} tintes
              </span>
              <div className="flex gap-2">
                <button type="button" onClick={onClose} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
                  Cerrar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void save()}
                  className="rounded-xl border border-cyan-300/45 bg-gradient-to-r from-cyan-400/20 via-fuchsia-500/20 to-amber-300/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-300/60 disabled:opacity-40"
                >
                  {busy ? 'Guardando…' : 'Guardar paletas'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    portalTarget ?? document.body,
  );
}

// Evita que el bundler elimine el helper de resolución de paleta en previews.
void resolvePaletteColor;
