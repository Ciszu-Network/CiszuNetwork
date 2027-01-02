'use client';

import React from 'react';
import { Icon } from '@ciszu/ui';

export type ProfileMediaKind = 'avatar' | 'banner';

export function ProfileMediaChoiceModal({
  open,
  kind,
  hasCurrent,
  onClose,
  onChange,
  onAdjust,
}: {
  open: boolean;
  kind: ProfileMediaKind;
  hasCurrent: boolean;
  onClose: () => void;
  onChange: () => void;
  onAdjust: () => void;
}) {
  if (!open) return null;
  const isBanner = kind === 'banner';
  const noun = isBanner ? 'banner' : 'foto de perfil';
  return (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={`Cambiar o ajustar ${noun}`}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-md rounded-[1.75rem] border border-white/10 bg-[#080b12] p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[8px] font-black uppercase tracking-[0.3em] text-neon-cyan">Personalización</p>
            <h3 className="mt-1 font-header text-xl font-black uppercase italic tracking-tight text-white">
              ¿Qué quieres hacer con tu {noun}?
            </h3>
            <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-white/35">
              Elige cambiar la imagen o ajustar la que ya tienes.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full border border-white/10 p-2 text-white/50 hover:text-white" aria-label="Cerrar">
            <Icon name="close" size={15} />
          </button>
        </div>
        <div className="mt-5 grid gap-2.5">
          <button
            type="button"
            onClick={onChange}
            className="flex items-center gap-3 rounded-2xl border border-cyan-300/35 bg-gradient-to-r from-cyan-400/15 to-blue-500/10 p-3.5 text-left transition hover:border-cyan-300/60 hover:from-cyan-400/25"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-cyan-300/35 bg-cyan-400/10 text-cyan-200">
              <Icon name={isBanner ? 'image' : 'camera'} size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-black uppercase tracking-widest text-white">{isBanner ? 'Cambiar banner' : 'Cambiar foto'}</span>
              <span className="mt-0.5 block text-[9px] font-bold text-white/40">Sube una imagen nueva, elige una guardada o usa un enlace.</span>
            </span>
            <Icon name="chevronRight" size={15} className="text-cyan-200/60" />
          </button>
          <button
            type="button"
            disabled={!hasCurrent}
            onClick={onAdjust}
            className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 text-left transition hover:border-white/25 hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-fuchsia-300/30 bg-fuchsia-400/10 text-fuchsia-200">
              <Icon name="settings" size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-black uppercase tracking-widest text-white">
                {isBanner ? 'Ajustar banner actual' : 'Ajustar foto actual'}
              </span>
              <span className="mt-0.5 block text-[9px] font-bold text-white/40">
                {!hasCurrent
                  ? `Todavía no tienes ${noun}.`
                  : isBanner
                    ? 'Cambia el zoom y la opacidad del banner sin subir otra imagen.'
                    : 'Recorta, gira y ajusta el zoom de tu foto actual.'}
              </span>
            </span>
            <Icon name="chevronRight" size={15} className="text-white/30" />
          </button>
        </div>
        <button type="button" onClick={onClose} className="mt-4 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/55 transition hover:text-white">
          Cancelar
        </button>
      </div>
    </div>
  );
}

export function ProfileBannerAdjustModal({
  open,
  imageUrl,
  zoom,
  opacity,
  onClose,
  onSave,
}: {
  open: boolean;
  imageUrl: string | null;
  zoom: number;
  opacity: number;
  onClose: () => void;
  onSave: (values: { zoom: number; opacity: number }) => void;
}) {
  const [draftZoom, setDraftZoom] = React.useState(zoom);
  const [draftOpacity, setDraftOpacity] = React.useState(opacity);

  React.useEffect(() => {
    if (!open) return;
    setDraftZoom(Math.max(1, Math.min(3, Number(zoom) || 1)));
    setDraftOpacity(Math.max(0, Math.min(1, Number(opacity ?? 0.3))));
  }, [open, opacity, zoom]);

  if (!open || !imageUrl) return null;
  return (
    <div
      className="fixed inset-0 z-[270] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Ajustar banner actual"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#080b12] p-5 shadow-2xl sm:p-6" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[8px] font-black uppercase tracking-[0.3em] text-neon-cyan">Ajustar banner actual</p>
            <h3 className="mt-1 font-header text-xl font-black uppercase italic tracking-tight text-white">Zoom y opacidad</h3>
            <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-white/35">Previsualiza cómo se verá tu banner en el perfil.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full border border-white/10 p-2 text-white/50 hover:text-white" aria-label="Cerrar">
            <Icon name="close" size={15} />
          </button>
        </div>

        <div className="relative mt-4 h-44 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-neon-cyan/15 via-neon-blue/10 to-neon-purple/20">
          <img
            src={imageUrl}
            alt="Banner"
            className="h-full w-full object-cover"
            style={{ opacity: draftOpacity, transform: `scale(${draftZoom})` }}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
          <div className="pointer-events-none absolute bottom-2 left-3 text-[8px] font-black uppercase tracking-widest text-white/60">
            Vista previa · {Math.round(draftOpacity * 100)}% opacidad · {draftZoom.toFixed(2)}x zoom
          </div>
        </div>

        <div className="mt-4 space-y-4">
          <label className="block">
            <span className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-white/55">
              <span className="inline-flex items-center gap-1.5"><Icon name="search" size={12} className="text-cyan-300" /> Zoom</span>
              <span className="font-mono text-cyan-200">{draftZoom.toFixed(2)}x</span>
            </span>
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={draftZoom}
              onChange={(event) => setDraftZoom(Number(event.target.value))}
              className="mt-2 w-full cursor-pointer accent-cyan-400"
            />
          </label>
          <label className="block">
            <span className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-white/55">
              <span className="inline-flex items-center gap-1.5"><Icon name="eye" size={12} className="text-fuchsia-300" /> Opacidad del banner</span>
              <span className="font-mono text-fuchsia-200">{Math.round(draftOpacity * 100)}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={draftOpacity}
              onChange={(event) => setDraftOpacity(Number(event.target.value))}
              className="mt-2 w-full cursor-pointer accent-fuchsia-400"
            />
          </label>
        </div>

        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onClose} className="flex-1 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/65 transition hover:text-white">
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onSave({ zoom: Math.max(1, Math.min(3, draftZoom)), opacity: Math.max(0, Math.min(1, draftOpacity)) })}
            className="flex-1 rounded-xl border border-cyan-300/50 bg-cyan-400/20 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/30"
          >
            Guardar ajustes
          </button>
        </div>
      </div>
    </div>
  );
}
