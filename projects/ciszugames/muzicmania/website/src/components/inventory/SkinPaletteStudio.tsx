'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useOverlayPortalTarget } from '@ciszu/ui';
import { getArrowSkin, getArrowSkinVisual } from '@/lib/arrowSkins';
import { getTailSkin, getTailSkinVisual } from '@/lib/tailSkins';
import { getParticleSkinVisual } from '@/lib/particleSkins';
import { usePremiumAccess } from '@/lib/premium/client';
import {
  createPaletteDraft,
  createTint,
  MAX_SKIN_PALETTES,
  MAX_TINTS_PER_PALETTE,
  maxPalettesPerScope,
  normalizeHexColor,
  paletteScope,
  parsePaletteScope,
  resolvePaletteColor,
  sanitizePalettes,
  tintTargetColor,
  type SkinPalette,
  type SkinTint,
} from '@/lib/skinPalettes';

interface SkinPaletteStudioProps {
  open: boolean;
  onClose: () => void;
  previewKind: 'arrow' | 'tail' | 'particle';
  previewAsset: string;
  palettes: SkinPalette[];
  onSave: (palettes: SkinPalette[]) => Promise<void> | void;
  title?: string;
  premium?: boolean;
}

const CANVAS_W = 360;
const CANVAS_H = 280;
const LOUPE_SIZE = 72;
const PALETTE_CLIPBOARD_KEY = 'muzic_skin_palette_clipboard';

interface PaletteClipboard {
  palette: SkinPalette;
  copiedAt: string;
}

function readPaletteClipboard(): PaletteClipboard | null {
  try {
    const raw = window.localStorage.getItem(PALETTE_CLIPBOARD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PaletteClipboard>;
    if (!parsed || typeof parsed !== 'object' || !parsed.palette) return null;
    const sanitized = sanitizePalettes([parsed.palette])[0];
    if (!sanitized) return null;
    return { palette: sanitized, copiedAt: typeof parsed.copiedAt === 'string' ? parsed.copiedAt : '' };
  } catch {
    return null;
  }
}

function writePaletteClipboard(palette: SkinPalette): PaletteClipboard | null {
  try {
    const sanitized = sanitizePalettes([palette])[0];
    if (!sanitized) return null;
    const payload: PaletteClipboard = { palette: sanitized, copiedAt: new Date().toISOString() };
    window.localStorage.setItem(PALETTE_CLIPBOARD_KEY, JSON.stringify(payload));
    return payload;
  } catch {
    return null;
  }
}

function scopePalettes(palettes: SkinPalette[], scope: string): SkinPalette[] {
  return sanitizePalettes(palettes)
    .filter((palette) => palette.scope === scope)
    .map((palette) => ({ ...palette, scope }));
}

type StudioIconName =
  | 'palette'
  | 'tag'
  | 'eyedropper'
  | 'plus'
  | 'trash'
  | 'close'
  | 'save'
  | 'undo'
  | 'sliders'
  | 'x'
  | 'check'
  | 'sparkles'
  | 'droplet'
  | 'search'
  | 'filter'
  | 'sort'
  | 'copy'
  | 'clone'
  | 'paste'
  | 'crown';

function StudioIcon({ name, size = 13, className = '' }: { name: StudioIconName; size?: number; className?: string }) {
  const common = {
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  };
  switch (name) {
    case 'palette':
      return (
        <svg {...common}>
          <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.5-.5 1.5-1.5 0-.4-.15-.75-.4-1.02-.25-.27-.4-.62-.4-1.02 0-.93.62-1.5 1.5-1.5H17c3.31 0 6-2.69 6-6 0-5.5-4.5-10-11-10Z" />
          <circle cx="7.5" cy="10.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="10.5" cy="6.8" r="1" fill="currentColor" stroke="none" />
          <circle cx="15" cy="7.5" r="1" fill="currentColor" stroke="none" />
          <circle cx="17.8" cy="11.6" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'tag':
      return (
        <svg {...common}>
          <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" />
          <circle cx="7.5" cy="7.5" r="1.4" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'eyedropper':
      return (
        <svg {...common}>
          <path d="m14 5 5 5" />
          <path d="M17.5 2.5a2.1 2.1 0 0 1 3 3L18 8l-3-3 2.5-2.5Z" />
          <path d="m14 5-9.5 9.5a2 2 0 0 0-.5.9L3 20l4.6-1a2 2 0 0 0 .9-.5L18 9" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...common}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case 'trash':
      return (
        <svg {...common}>
          <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
        </svg>
      );
    case 'close':
    case 'x':
      return (
        <svg {...common}>
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      );
    case 'save':
      return (
        <svg {...common}>
          <path d="M5 3h11l3 3v15H5V3Z" />
          <path d="M8 3v6h7V3M8 21v-7h8v7" />
        </svg>
      );
    case 'undo':
      return (
        <svg {...common}>
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
        </svg>
      );
    case 'sliders':
      return (
        <svg {...common}>
          <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <path d="m5 12 4.5 4.5L19 7" />
        </svg>
      );
    case 'droplet':
      return (
        <svg {...common}>
          <path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11Z" />
        </svg>
      );
    case 'search':
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      );
    case 'filter':
      return (
        <svg {...common}>
          <path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z" />
        </svg>
      );
    case 'sort':
      return (
        <svg {...common}>
          <path d="M8 6h12M8 12h8M8 18h4" />
          <path d="M4 4v16M2 18l2 2 2-2" />
        </svg>
      );
    case 'copy':
      return (
        <svg {...common}>
          <rect x="8" y="8" width="12" height="12" rx="2" />
          <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
        </svg>
      );
    case 'clone':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="11" height="11" rx="2" />
          <rect x="10" y="10" width="11" height="11" rx="2" />
        </svg>
      );
    case 'paste':
      return (
        <svg {...common}>
          <path d="M9 4h6v3H9z" />
          <path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
          <path d="M8 12h8M8 16h5" />
        </svg>
      );
    case 'crown':
      return (
        <svg {...common}>
          <path d="m3 7 4 4 5-7 5 7 4-4-2 12H5L3 7Z" />
        </svg>
      );
    case 'sparkles':
    default:
      return (
        <svg {...common}>
          <path d="M12 2l1.5 4.5L18 8l-4.5 1.5L12 14l-1.5-4.5L6 8l4.5-1.5L12 2Z" />
          <path d="M18 14l1 2.5L21.5 18l-2.5 1L18 21.5l-1-2.5L14.5 18l2.5-1.5L18 14Z" />
          <path d="M5 15l.8 2L8 17.8 5.8 18.8 5 21l-.8-2.2L2 17.8 4.2 17 5 15Z" />
        </svg>
      );
  }
}

function drawParticleShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  shape: string,
  color: string,
  rotation = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  if (shape === 'star' || shape === 'spark') {
    const points = shape === 'star' ? 5 : 4;
    const outer = shape === 'star' ? size * 1.45 : size * 1.8;
    const inner = shape === 'star' ? size * 0.62 : size * 0.36;
    for (let i = 0; i < points * 2; i += 1) {
      const angle = (Math.PI / points) * i - Math.PI / 2;
      const radius = i % 2 === 0 ? outer : inner;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'diamond') {
    ctx.moveTo(0, -size * 1.6);
    ctx.lineTo(size * 0.85, 0);
    ctx.lineTo(0, size * 1.6);
    ctx.lineTo(-size * 0.85, 0);
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'confetti') {
    ctx.fillRect(-size * 1.2, -size * 0.45, size * 2.4, size * 0.9);
  } else {
    ctx.arc(0, 0, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPreview(
  canvas: HTMLCanvasElement | null,
  kind: 'arrow' | 'tail' | 'particle',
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
    const visual = getArrowSkinVisual(asset, palette);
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
  } else if (kind === 'tail') {
    const tail = getTailSkin(asset);
    const visual = getTailSkinVisual(asset, palette);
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
  } else {
    const visual = getParticleSkinVisual(asset, palette);
    const colors = visual.colors.length ? visual.colors : ['#a855f7', '#22d3ee', '#ff33cc'];
    const bursts = [
      { x: 84, y: 104, count: 9, scale: 1 },
      { x: 238, y: 92, count: 10, scale: 0.92 },
      { x: 176, y: 194, count: 12, scale: 1.12 },
    ];
    bursts.forEach((burst, burstIndex) => {
      for (let i = 0; i < burst.count; i += 1) {
        const angle = (Math.PI * 2 * i) / burst.count + burstIndex * 0.7;
        const distance = 26 + ((i * 37 + burstIndex * 17) % 1 ? ((i * 13 + burstIndex * 7) % 31) : 12);
        const px = burst.x + Math.cos(angle) * distance * burst.scale;
        const py = burst.y + Math.sin(angle) * distance * burst.scale;
        const size = (4.5 + ((i * 7 + burstIndex * 3) % 5)) * burst.scale;
        drawParticleShape(
          ctx,
          Math.max(8, Math.min(CANVAS_W - 8, px)),
          Math.max(8, Math.min(CANVAS_H - 24, py)),
          size,
          visual.shape,
          colors[(i + burstIndex) % colors.length],
          i * 0.6,
        );
      }
    });
    // Punto central de cada estallido para que el cuentagotas pueda detectar un color puro.
    bursts.forEach((burst, index) => {
      ctx.save();
      ctx.fillStyle = colors[index % colors.length];
      ctx.shadowColor = colors[index % colors.length];
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(burst.x, burst.y, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '700 11px Rajdhani, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Vista previa de partículas · cuentagotas disponible', CANVAS_W / 2, CANVAS_H - 12);
  }
}

function TintSlider({
  label,
  icon,
  value,
  display,
  min,
  max,
  accent,
  track,
  onChange,
}: {
  label: string;
  icon: React.ReactNode;
  value: number;
  display: string;
  min: number;
  max: number;
  accent: string;
  track?: string;
  onChange: (value: number) => void;
}) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  const style = {
    '--skin-accent': accent,
    '--skin-pct': `${pct}%`,
    ...(track ? { '--skin-track': track } : {}),
  } as React.CSSProperties;
  return (
    <label className="group block rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5 transition hover:border-white/15">
      <span className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-white/45">
          <span className="text-white/55">{icon}</span>
          {label}
        </span>
        <span
          className="rounded-md border px-1.5 py-0.5 font-mono text-[8px] font-black tabular-nums"
          style={{ borderColor: `${accent}55`, color: accent, background: `${accent}14` }}
        >
          {display}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="skin-range mt-2.5 w-full"
        style={style}
      />
    </label>
  );
}

type TintFilterMode = 'all' | 'with' | 'without';
type PaletteSortMode = 'recent' | 'name-asc' | 'name-desc' | 'tints-desc' | 'tints-asc';

export default function SkinPaletteStudio({
  open,
  onClose,
  previewKind,
  previewAsset,
  palettes,
  onSave,
  title,
  premium: premiumProp,
}: SkinPaletteStudioProps) {
  const portalTarget = useOverlayPortalTarget();
  const { hasPremium: hookPremium } = usePremiumAccess();
  const hasPremium = Boolean(premiumProp || hookPremium);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loupeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [draft, setDraft] = useState<SkinPalette[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [eyedropper, setEyedropper] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [tintFilter, setTintFilter] = useState<TintFilterMode>('all');
  const [sortBy, setSortBy] = useState<PaletteSortMode>('recent');
  const [clipboard, setClipboard] = useState<PaletteClipboard | null>(null);
  const [loupe, setLoupe] = useState<{ clientX: number; clientY: number; x: number; y: number; color: string | null } | null>(null);
  const openedScopeRef = useRef<string | null>(null);

  const itemScope = useMemo(() => paletteScope(previewKind, previewAsset), [previewKind, previewAsset]);
  const scopeLimit = maxPalettesPerScope(hasPremium);
  const initialScoped = useMemo(() => scopePalettes(palettes, itemScope), [palettes, itemScope]);

  useEffect(() => {
    if (!open) {
      openedScopeRef.current = null;
      return;
    }
    if (openedScopeRef.current === itemScope) return;
    openedScopeRef.current = itemScope;
    setDraft(initialScoped);
    setActiveIndex(0);
    setEyedropper(false);
    setMessage('');
    setLoupe(null);
    setSearchQuery('');
    setTintFilter('all');
    setSortBy('recent');
    setClipboard(readPaletteClipboard());
  }, [open, itemScope, initialScoped]);

  const activePalette = draft[activeIndex] ?? null;
  const previewPalette = activePalette;
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(initialScoped), [draft, initialScoped]);

  const paletteEntries = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    const entries = draft
      .map((palette, index) => ({ palette, index }))
      .filter(({ palette }) => {
        if (tintFilter === 'with' && palette.tints.length === 0) return false;
        if (tintFilter === 'without' && palette.tints.length > 0) return false;
        if (!needle) return true;
        const haystack = [
          palette.name,
          ...palette.tints.map((tint) => tint.source),
        ].join(' ').toLowerCase();
        return haystack.includes(needle);
      });
    entries.sort((a, b) => {
      if (sortBy === 'name-asc') return a.palette.name.localeCompare(b.palette.name, 'es');
      if (sortBy === 'name-desc') return b.palette.name.localeCompare(a.palette.name, 'es');
      if (sortBy === 'tints-desc') return b.palette.tints.length - a.palette.tints.length || a.palette.name.localeCompare(b.palette.name, 'es');
      if (sortBy === 'tints-asc') return a.palette.tints.length - b.palette.tints.length || a.palette.name.localeCompare(b.palette.name, 'es');
      return b.index - a.index;
    });
    return entries;
  }, [draft, searchQuery, tintFilter, sortBy]);

  useEffect(() => {
    if (!open) return;
    drawPreview(canvasRef.current, previewKind, previewAsset, previewPalette);
  }, [open, previewKind, previewAsset, previewPalette]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        if (eyedropper) {
          setEyedropper(false);
          setLoupe(null);
        } else onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, eyedropper, onClose]);

  useEffect(() => {
    if (!eyedropper) {
      setLoupe(null);
      return;
    }
    const onLeave = () => setLoupe(null);
    window.addEventListener('blur', onLeave);
    return () => window.removeEventListener('blur', onLeave);
  }, [eyedropper]);

  // Dibuja la lupa (7×7 píxeles ampliados) sobre el canvas de muestra.
  useEffect(() => {
    if (!loupe || !eyedropper) return;
    const source = canvasRef.current;
    const loupeCanvas = loupeCanvasRef.current;
    if (!source || !loupeCanvas) return;
    const ctx = loupeCanvas.getContext('2d');
    if (!ctx) return;
    const sample = 7;
    const sx = Math.max(0, Math.min(CANVAS_W - sample, loupe.x - Math.floor(sample / 2)));
    const sy = Math.max(0, Math.min(CANVAS_H - sample, loupe.y - Math.floor(sample / 2)));
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, LOUPE_SIZE, LOUPE_SIZE);
    ctx.drawImage(source, sx, sy, sample, sample, 0, 0, LOUPE_SIZE, LOUPE_SIZE);
  }, [loupe, eyedropper]);

  const defaultSource = useMemo(() => {
    const visual = previewKind === 'arrow'
      ? getArrowSkinVisual(previewAsset)
      : previewKind === 'tail'
        ? getTailSkinVisual(previewAsset)
        : getParticleSkinVisual(previewAsset);
    const raw = visual.colors[0] ?? '#22d3ee';
    return normalizeHexColor(raw) ?? '#22d3ee';
  }, [previewAsset, previewKind]);

  if (!open || typeof document === 'undefined') return null;

  const limitMessage = hasPremium
    ? `Se alcanzó el tope técnico de ${maxPalettesPerScope(true)} paletas para esta skin.`
    : `Límite del plan gratuito: ${MAX_SKIN_PALETTES} paletas por skin. Hazte Premium o compra Twangies para desbloquear más capacidad.`;

  const updatePalette = (index: number, patch: Partial<SkinPalette>) => {
    setDraft((current) => current.map((palette, i) => (i === index ? { ...palette, ...patch, scope: itemScope } : palette)));
  };

  const updateTint = (tintId: string, patch: Partial<SkinTint>) => {
    if (!activePalette) return;
    updatePalette(activeIndex, {
      tints: activePalette.tints.map((tint) => (tint.id === tintId ? { ...tint, ...patch } : tint)),
    });
  };

  const addPalette = () => {
    if (draft.length >= scopeLimit) {
      setMessage(limitMessage);
      return;
    }
    const next = createPaletteDraft(draft.length, itemScope);
    setDraft((current) => [...current, next]);
    setActiveIndex(draft.length);
    setSearchQuery('');
    setTintFilter('all');
    setMessage('Paleta vacía creada. Añade tintes con el cuentagotas o el selector de color.');
  };

  const deletePalette = (index: number) => {
    setDraft((current) => current.filter((_, i) => i !== index));
    setActiveIndex((current) => Math.max(0, Math.min(current > index ? current - 1 : current, draft.length - 2)));
    setEyedropper(false);
    setLoupe(null);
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
    setLoupe(null);
    setMessage('Tinte añadido. Ajusta su hue, saturación, brillo o extracción.');
  };

  const copyPalette = (palette: SkinPalette) => {
    const scoped: SkinPalette = { ...palette, scope: itemScope };
    const saved = writePaletteClipboard(scoped);
    if (!saved) {
      setMessage('No se pudo copiar la paleta.');
      return;
    }
    setClipboard(saved);
    setMessage(`Paleta «${palette.name || 'Sin nombre'}» copiada. Puedes pegarla en cualquier flecha, estela o partícula.`);
  };

  const pastePalette = () => {
    if (draft.length >= scopeLimit) {
      setMessage(limitMessage);
      return;
    }
    const source = clipboard ?? readPaletteClipboard();
    if (!source) {
      setMessage('El portapapeles de paletas está vacío. Copia una paleta primero.');
      return;
    }
    const sanitizedTints = sanitizePalettes([{ ...source.palette, id: 'tmp', scope: itemScope }])[0]?.tints ?? [];
    const draftPalette = createPaletteDraft(draft.length, itemScope);
    const pasted: SkinPalette = {
      ...draftPalette,
      name: `${source.palette.name || 'Paleta'} (pegada)`.slice(0, 40),
      tints: sanitizedTints.map((tint) => ({ ...tint, id: `${tint.id}-${Math.random().toString(36).slice(2, 5)}`.slice(0, 60) })),
      scope: itemScope,
    };
    setDraft((current) => [...current, pasted]);
    setActiveIndex(draft.length);
    const origin = parsePaletteScope(source.palette.scope);
    const originLabel = origin ? `${origin.kind}:${origin.assetKey}` : 'sin ámbito';
    setMessage(`Paleta pegada desde ${originLabel}. Revisa sus tintes y guarda.`);
  };

  const clonePalette = (palette: SkinPalette) => {
    if (draft.length >= scopeLimit) {
      setMessage(limitMessage);
      return;
    }
    const draftPalette = createPaletteDraft(draft.length, itemScope);
    const cloned: SkinPalette = {
      ...draftPalette,
      name: `${palette.name || 'Paleta'} (copia)`.slice(0, 40),
      tints: palette.tints.map((tint) => ({ ...tint, id: `${tint.id}-${Math.random().toString(36).slice(2, 5)}`.slice(0, 60) })),
      scope: itemScope,
    };
    setDraft((current) => [...current, cloned]);
    setActiveIndex(draft.length);
    setMessage('Paleta clonada. Se guardará al pulsar «Guardar paletas».');
  };

  const samplePixel = (canvas: HTMLCanvasElement, clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(CANVAS_W - 1, Math.floor(((clientX - rect.left) / rect.width) * CANVAS_W)));
    const y = Math.max(0, Math.min(CANVAS_H - 1, Math.floor(((clientY - rect.top) / rect.height) * CANVAS_H)));
    const ctx = canvas.getContext('2d');
    if (!ctx) return { x, y, color: null as string | null };
    const data = ctx.getImageData(x, y, 1, 1).data;
    if (data[3] < 8) return { x, y, color: null as string | null };
    const hex = `#${[data[0], data[1], data[2]].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
    return { x, y, color: hex };
  };

  const onCanvasMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!eyedropper) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const sample = samplePixel(canvas, event.clientX, event.clientY);
    setLoupe({ clientX: event.clientX, clientY: event.clientY, x: sample.x, y: sample.y, color: sample.color });
  };

  const onCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!eyedropper) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const sample = samplePixel(canvas, event.clientX, event.clientY);
    if (!sample.color) {
      setMessage('Ese píxel es transparente. Prueba sobre la flecha, estela o partícula.');
      return;
    }
    addTint(sample.color);
  };

  const discardChanges = () => {
    setDraft(initialScoped);
    setActiveIndex((current) => Math.min(current, Math.max(0, initialScoped.length - 1)));
    setEyedropper(false);
    setLoupe(null);
    setMessage('Cambios descartados.');
  };

  const save = async () => {
    setBusy(true);
    setMessage('');
    try {
      const otherScopes = sanitizePalettes(palettes).filter((palette) => palette.scope !== itemScope);
      const merged = [...otherScopes, ...draft.map((palette) => ({ ...palette, scope: itemScope }))];
      await onSave(merged);
      setMessage('Paletas guardadas. Ya puedes usarlas en tus skins.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudieron guardar las paletas.');
    } finally {
      setBusy(false);
    }
  };

  const kindLabel = previewKind === 'arrow' ? 'flecha' : previewKind === 'tail' ? 'estela' : 'partículas';
  const kindTitle = previewKind === 'arrow' ? 'Personalizar flecha' : previewKind === 'tail' ? 'Personalizar estela' : 'Personalizar partículas';
  const clipboardLabel = clipboard ? clipboard.palette.name || 'Sin nombre' : '';
  const capacityLabel = hasPremium ? '∞' : String(MAX_SKIN_PALETTES);

  return createPortal(
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={title ?? 'Editor de paletas de skin'}
    >
      <style>{`
        .skin-range {
          -webkit-appearance: none;
          appearance: none;
          height: 10px;
          border-radius: 999px;
          background: var(--skin-track, linear-gradient(90deg, var(--skin-accent) 0%, var(--skin-accent) var(--skin-pct), rgba(255,255,255,0.08) var(--skin-pct), rgba(255,255,255,0.08) 100%));
          outline: none;
          cursor: pointer;
          box-shadow: inset 0 1px 2px rgba(0,0,0,0.45), 0 0 0 1px rgba(255,255,255,0.04);
        }
        .skin-range::-webkit-slider-runnable-track {
          height: 10px;
          border-radius: 999px;
          background: transparent;
        }
        .skin-range::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 20px;
          height: 20px;
          margin-top: -5px;
          border-radius: 50%;
          border: 2px solid rgba(255,255,255,0.85);
          background: radial-gradient(circle at 35% 28%, #ffffff 0%, var(--skin-accent) 55%, #0b0f1a 130%);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--skin-accent) 22%, transparent), 0 0 14px var(--skin-accent);
          cursor: grab;
          transition: transform .12s ease, box-shadow .12s ease;
        }
        .skin-range::-webkit-slider-thumb:active { cursor: grabbing; transform: scale(1.12); }
        .skin-range::-moz-range-track {
          height: 10px;
          border-radius: 999px;
          background: transparent;
        }
        .skin-range::-moz-range-progress {
          height: 10px;
          border-radius: 999px;
          background: var(--skin-accent);
        }
        .skin-range::-moz-range-thumb {
          width: 18px;
          height: 18px;
          border-radius: 50%;
          border: 2px solid rgba(255,255,255,0.85);
          background: radial-gradient(circle at 35% 28%, #ffffff 0%, var(--skin-accent) 55%, #0b0f1a 130%);
          box-shadow: 0 0 0 3px color-mix(in srgb, var(--skin-accent) 22%, transparent), 0 0 14px var(--skin-accent);
          cursor: grab;
        }
        .skin-range:focus-visible {
          box-shadow: 0 0 0 2px rgba(34,211,238,0.55), 0 0 18px rgba(34,211,238,0.35);
        }
      `}</style>
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#070a14] shadow-2xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">
              <StudioIcon name="palette" size={12} /> Estudio de color · paletas y tintes
            </p>
            <h3 className="mt-0.5 flex items-center gap-2 font-header text-xl font-black uppercase italic tracking-tight text-white">
              <StudioIcon name={previewKind === 'particle' ? 'sparkles' : 'sliders'} size={17} className="text-fuchsia-300" />
              {title ?? kindTitle}
            </h3>
            <p className="mt-0.5 text-[9px] text-white/40">
              Paletas exclusivas de esta {kindLabel} · ámbito <span className="font-mono text-cyan-200/70">{itemScope}</span>. {hasPremium ? 'Premium activo · paletas ilimitadas.' : `Plan gratuito: hasta ${MAX_SKIN_PALETTES} paletas por skin.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-white/10 px-2.5 text-[8px] font-black uppercase tracking-widest text-white/55 transition hover:bg-white/10 hover:text-white"
            aria-label="Cerrar editor"
          >
            <StudioIcon name="close" size={12} /> Cerrar
          </button>
        </div>

        <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-3">
            {hasPremium ? (
              <div className="flex items-center gap-2 rounded-xl border border-amber-300/35 bg-gradient-to-r from-amber-400/15 via-fuchsia-400/10 to-cyan-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-amber-100">
                <StudioIcon name="crown" size={13} className="text-amber-300" />
                Premium activo · paletas ilimitadas
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[8px] font-bold uppercase tracking-widest text-white/45">
                <StudioIcon name="palette" size={12} className="text-fuchsia-300" />
                <span>Plan gratuito: {draft.length}/{MAX_SKIN_PALETTES} paletas en esta skin. Hazte Premium o compra Twangies para desbloquear más capacidad.</span>
                <Link href="/premium" className="ml-auto shrink-0 rounded-lg border border-amber-300/35 bg-amber-400/10 px-2 py-1 text-[8px] font-black text-amber-100 transition hover:bg-amber-400/20">
                  Ver Premium
                </Link>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/25 p-2.5">
              <label className="relative min-w-[150px] flex-1">
                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-white/35">
                  <StudioIcon name="search" size={12} />
                </span>
                <input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Buscar paleta o tinte…"
                  aria-label="Buscar paletas por nombre o tinte"
                  className="h-8 w-full rounded-lg border border-white/10 bg-black/45 pl-8 pr-2.5 text-[10px] font-bold text-white outline-none placeholder:text-white/25 focus:border-cyan-300/60"
                />
              </label>
              <div className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-black/35 p-0.5" role="group" aria-label="Filtrar por tintes">
                <span className="px-1.5 text-white/30"><StudioIcon name="filter" size={11} /></span>
                {([
                  { id: 'all' as const, label: 'Todas' },
                  { id: 'with' as const, label: 'Con tintes' },
                  { id: 'without' as const, label: 'Sin tintes' },
                ]).map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    onClick={() => setTintFilter(filter.id)}
                    aria-pressed={tintFilter === filter.id}
                    className={`rounded-md px-2 py-1 text-[8px] font-black uppercase tracking-widest transition ${
                      tintFilter === filter.id
                        ? 'bg-cyan-400/20 text-cyan-100'
                        : 'text-white/40 hover:bg-white/5 hover:text-white/75'
                    }`}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/35 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-white/45">
                <StudioIcon name="sort" size={11} className="text-white/40" />
                <span className="sr-only">Ordenar paletas</span>
                <select
                  value={sortBy}
                  onChange={(event) => setSortBy(event.target.value as PaletteSortMode)}
                  aria-label="Ordenar paletas"
                  className="bg-transparent text-[8px] font-black uppercase tracking-widest text-white/70 outline-none"
                >
                  <option value="recent" className="bg-[#0a0d18]">Más recientes</option>
                  <option value="name-asc" className="bg-[#0a0d18]">Nombre A-Z</option>
                  <option value="name-desc" className="bg-[#0a0d18]">Nombre Z-A</option>
                  <option value="tints-desc" className="bg-[#0a0d18]">Más tintes</option>
                  <option value="tints-asc" className="bg-[#0a0d18]">Menos tintes</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {paletteEntries.map(({ palette, index }) => {
                const swatches = palette.tints.slice(0, 4).map((tint) => tintTargetColor(tint));
                return (
                  <button
                    key={palette.id}
                    type="button"
                    onClick={() => { setActiveIndex(index); setEyedropper(false); setLoupe(null); }}
                    className={`group inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-[9px] font-black uppercase tracking-widest transition ${
                      index === activeIndex
                        ? 'border-cyan-300/60 bg-cyan-400/15 text-cyan-100 shadow-[0_0_18px_-8px_rgba(34,211,238,0.9)]'
                        : 'border-white/10 bg-white/[0.03] text-white/50 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    <span className="flex -space-x-1">
                      {swatches.length > 0 ? swatches.map((color, i) => (
                        <i key={i} className="block h-3.5 w-3.5 rounded-full border border-black/50" style={{ background: color }} />
                      )) : (
                        <i className="block h-3.5 w-3.5 rounded-full border border-dashed border-white/25" />
                      )}
                    </span>
                    <span className="max-w-[130px] truncate">{palette.name || `Paleta ${index + 1}`}</span>
                    <span className={`rounded-full px-1.5 py-0.5 text-[7px] ${index === activeIndex ? 'bg-cyan-300/20 text-cyan-100' : 'bg-black/35 text-white/40'}`}>{palette.tints.length}</span>
                  </button>
                );
              })}
              {paletteEntries.length === 0 && draft.length > 0 && (
                <span className="rounded-lg border border-dashed border-white/10 px-3 py-2 text-[8px] font-bold uppercase tracking-widest text-white/35">
                  Ninguna paleta coincide con el filtro.
                </span>
              )}
              <button
                type="button"
                onClick={addPalette}
                disabled={draft.length >= scopeLimit}
                className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20 disabled:opacity-35"
              >
                <StudioIcon name="plus" size={12} /> Nueva paleta ({draft.length}/{capacityLabel})
              </button>
              <button
                type="button"
                onClick={pastePalette}
                disabled={draft.length >= scopeLimit}
                title={clipboard ? `Pegar paleta copiada: ${clipboardLabel}` : 'No hay paleta copiada'}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20 disabled:opacity-35"
              >
                <StudioIcon name="paste" size={12} /> Pegar{clipboard ? ` · ${clipboardLabel}` : ''}
              </button>
            </div>

            {activePalette ? (
              <>
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/30 p-3">
                  <label className="flex min-w-[190px] flex-1 items-center gap-2 text-[9px] font-black uppercase tracking-widest text-white/50">
                    <span className="inline-flex items-center gap-1.5 text-white/45"><StudioIcon name="tag" size={13} /> Nombre</span>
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
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[9px] font-black uppercase tracking-widest transition ${
                      eyedropper
                        ? 'border-amber-300/60 bg-amber-400/20 text-amber-100 shadow-[0_0_18px_-8px_rgba(251,191,36,0.9)]'
                        : 'border-white/10 bg-white/5 text-white/65 hover:border-cyan-300/40 hover:text-cyan-200'
                    }`}
                    title="Selecciona un píxel de la vista previa para crear un tinte"
                  >
                    <StudioIcon name="eyedropper" size={13} />
                    {eyedropper ? 'Cuentagotas activo' : 'Cuentagotas'}
                  </button>
                  <button
                    type="button"
                    onClick={() => addTint(defaultSource)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/65 transition hover:border-cyan-300/40 hover:text-cyan-200"
                  >
                    <StudioIcon name="plus" size={12} /> Añadir tinte
                  </button>
                  <button
                    type="button"
                    onClick={() => copyPalette(activePalette)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/30 bg-cyan-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20"
                    title="Copiar paleta para pegarla en otra skin"
                  >
                    <StudioIcon name="copy" size={12} /> Copiar
                  </button>
                  <button
                    type="button"
                    onClick={() => clonePalette(activePalette)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-300/30 bg-fuchsia-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20"
                    title="Clonar paleta dentro de esta skin"
                  >
                    <StudioIcon name="clone" size={12} /> Clonar
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePalette(activeIndex)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-rose-200 transition hover:bg-rose-400/20"
                  >
                    <StudioIcon name="trash" size={12} /> Eliminar paleta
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
                            <StudioIcon name="droplet" size={11} className="text-white/35" /> Origen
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
                            <StudioIcon name="palette" size={11} className="text-white/35" /> Resultado
                            <i className="block h-4 w-6 rounded" style={{ background: tintTargetColor(tint) }} />
                          </span>
                          <span className="rounded-full border border-cyan-300/20 bg-cyan-400/10 px-2 py-0.5 font-mono text-[7px] font-black uppercase tracking-widest text-cyan-200">
                            {tint.source}
                          </span>
                          <button
                            type="button"
                            onClick={() => updatePalette(activeIndex, { tints: activePalette.tints.filter((entry) => entry.id !== tint.id) })}
                            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-400/25 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-rose-300 transition hover:bg-rose-400/15"
                          >
                            <StudioIcon name="x" size={10} /> Quitar
                          </button>
                        </div>
                        <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                          <TintSlider
                            label="Hue"
                            icon={<StudioIcon name="palette" size={11} />}
                            value={tint.hueShift}
                            display={`${tint.hueShift > 0 ? '+' : ''}${tint.hueShift}°`}
                            min={-180}
                            max={180}
                            accent="#22d3ee"
                            track="linear-gradient(90deg, #ff3b5c 0%, #ffd93b 20%, #5dff6e 40%, #3bd9ff 60%, #6b5bff 80%, #ff4bd8 100%)"
                            onChange={(value) => updateTint(tint.id, { hueShift: value })}
                          />
                          <TintSlider
                            label="Extracción / alcance"
                            icon={<StudioIcon name="sliders" size={11} />}
                            value={tint.extraction}
                            display={`${tint.extraction}%`}
                            min={0}
                            max={100}
                            accent="#e879f9"
                            onChange={(value) => updateTint(tint.id, { extraction: value })}
                          />
                          <TintSlider
                            label="Saturación"
                            icon={<StudioIcon name="droplet" size={11} />}
                            value={tint.saturationShift}
                            display={`${tint.saturationShift > 0 ? '+' : ''}${tint.saturationShift}%`}
                            min={-100}
                            max={100}
                            accent="#34d399"
                            onChange={(value) => updateTint(tint.id, { saturationShift: value })}
                          />
                          <TintSlider
                            label="Brillo"
                            icon={<StudioIcon name="sparkles" size={11} />}
                            value={tint.valueShift}
                            display={`${tint.valueShift > 0 ? '+' : ''}${tint.valueShift}%`}
                            min={-100}
                            max={100}
                            accent="#fbbf24"
                            onChange={(value) => updateTint(tint.id, { valueShift: value })}
                          />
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
                <p className="text-[10px] font-black uppercase tracking-widest text-white/45">No tienes paletas guardadas para esta skin.</p>
                <button type="button" onClick={addPalette} className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/40 bg-cyan-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-cyan-100 hover:bg-cyan-400/20">
                  <StudioIcon name="plus" size={12} /> Crear mi primera paleta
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
                onMouseMove={onCanvasMove}
                onMouseLeave={() => setLoupe(null)}
                className="block h-auto w-full"
                style={{ cursor: eyedropper ? 'crosshair' : 'default', touchAction: 'manipulation' }}
                aria-label="Vista previa de la skin para cuentagotas"
              />
              {eyedropper && (
                <span className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full border border-amber-300/50 bg-black/80 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-amber-200">
                  <StudioIcon name="eyedropper" size={11} /> Cuentagotas: haz clic en un color
                </span>
              )}
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-3 text-[9px] leading-relaxed text-white/45">
              <p className="inline-flex items-center gap-1.5 font-black uppercase tracking-widest text-white/65">
                <StudioIcon name="sparkles" size={12} /> Cómo funciona
              </p>
              <p className="mt-1">1. Cada skin tiene sus propias paletas: crea o edita solo las de esta {kindLabel}.</p>
              <p>2. Con el cuentagotas haz clic en un color de la skin; la lupa muestra el píxel y crea un tinte con ese color exacto.</p>
              <p>3. Mueve Hue/Saturación/Brillo para cambiarlo sin afectar otros colores y ajusta la extracción si quieres incluir tonos cercanos.</p>
              <p>4. Copia una paleta y pégala en otra flecha, estela o partícula, o clónala dentro de esta skin. Luego guarda y asígnala en el inventario.</p>
            </div>
            {message && (
              <p className="inline-flex items-start gap-1.5 rounded-xl border border-cyan-300/25 bg-cyan-400/10 px-3 py-2 text-[9px] font-bold text-cyan-100">
                <StudioIcon name="check" size={12} className="mt-0.5 shrink-0" /> {message}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[8px] font-black uppercase tracking-widest text-white/35">
                {draft.length}/{capacityLabel} paletas · {activePalette?.tints.length ?? 0} tintes
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!dirty}
                  onClick={discardChanges}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/30 bg-amber-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-400/20 disabled:opacity-35"
                  title="Descartar cambios del borrador"
                >
                  <StudioIcon name="undo" size={12} /> Descartar cambios
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white"
                >
                  <StudioIcon name="close" size={12} /> Cerrar
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void save()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/45 bg-gradient-to-r from-cyan-400/20 via-fuchsia-500/20 to-amber-300/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-300/60 disabled:opacity-40"
                >
                  <StudioIcon name="save" size={12} /> {busy ? 'Guardando…' : 'Guardar paletas'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {eyedropper && loupe && (
        <div
          className="pointer-events-none fixed z-[1220] flex items-center gap-2 rounded-2xl border border-amber-300/50 bg-[#080b14]/95 p-1.5 pr-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.8),0_0_24px_-6px_rgba(251,191,36,0.7)]"
          style={{
            left: Math.min(typeof window !== 'undefined' ? window.innerWidth - 180 : loupe.clientX, loupe.clientX + 14),
            top: Math.min(typeof window !== 'undefined' ? window.innerHeight - 100 : loupe.clientY, loupe.clientY + 14),
          }}
          aria-hidden="true"
        >
          <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-full border-2 border-white/70 shadow-[0_0_18px_rgba(251,191,36,0.45)]">
            <canvas ref={loupeCanvasRef} width={LOUPE_SIZE} height={LOUPE_SIZE} className="block h-full w-full" />
            <span className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-black/60 ring-inset" />
          </div>
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest text-amber-200">
              <StudioIcon name="eyedropper" size={10} /> Lupa
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-white">
              <i
                className="block h-4 w-4 rounded-md border border-white/30"
                style={{ background: loupe.color ?? 'transparent' }}
              />
              <span className="font-mono">{loupe.color ?? 'transparente'}</span>
            </p>
          </div>
        </div>
      )}
    </div>,
    portalTarget ?? document.body,
  );
}

// Evita que el bundler elimine el helper de resolución de paleta en previews.
void resolvePaletteColor;
