'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@ciszu/ui';
import { MAX_SKIN_SETS, paletteById, tintTargetColor, type SkinSet } from '@/lib/skinPalettes';
import { InventoryIcon } from '@/components/inventory/InventoryIcons';
import { CosmeticVisual } from '@/components/cosmetics/CosmeticVisual';

const SET_CLIPBOARD_KEY = 'muzic_skin_set_clipboard';

interface SetClipboardPayload {
  set: SkinSet;
  copiedAt: string;
}

function readSetClipboard(): SetClipboardPayload | null {
  try {
    const raw = window.localStorage.getItem(SET_CLIPBOARD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SetClipboardPayload>;
    if (!parsed || typeof parsed !== 'object' || !parsed.set || typeof parsed.set !== 'object') return null;
    return {
      set: parsed.set,
      copiedAt: typeof parsed.copiedAt === 'string' ? parsed.copiedAt : '',
    };
  } catch {
    return null;
  }
}

export default function SkinSetsPanel({
  sets,
  activeSetId,
  dirty,
  premium,
  saving = false,
  onApply,
  onSaveCurrent,
  onCreate,
  onRename,
  onDelete,
  onClone,
  onPaste,
  onUndo,
  onRedo,
  onCancelChanges,
  canUndo,
  canRedo,
  readOnly = false,
}: {
  sets: SkinSet[];
  activeSetId: string;
  dirty: boolean;
  premium: boolean;
  saving?: boolean;
  readOnly?: boolean;
  onApply: (set: SkinSet) => void;
  onSaveCurrent: () => void;
  onCreate: () => void;
  onRename: (setId: string, name: string) => void;
  onDelete: (setId: string) => void;
  onClone: (set: SkinSet) => void;
  onPaste: (snapshot: SkinSet) => void;
  onUndo: () => void;
  onRedo: () => void;
  onCancelChanges: () => void;
  canUndo: boolean;
  canRedo: boolean;
}) {
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [clipboard, setClipboard] = useState<SetClipboardPayload | null>(null);
  const [previewMode, setPreviewMode] = useState(readOnly);
  useEffect(() => {
    setPreviewMode(readOnly);
  }, [readOnly]);

  useEffect(() => {
    setClipboard(readSetClipboard());
  }, []);

  const activeSet = useMemo(
    () => sets.find((set) => set.id === activeSetId) ?? sets[0] ?? null,
    [activeSetId, sets],
  );

  const limitReached = !premium && sets.length >= MAX_SKIN_SETS;

  const filteredSets = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return sets;
    return sets.filter((set) => {
      const haystack = [set.name, set.id].join(' ').toLowerCase();
      return haystack.includes(needle);
    });
  }, [query, sets]);

  const startRename = (set: SkinSet) => {
    setEditingId(set.id);
    setNameDraft(set.name);
  };

  const commitRename = (set: SkinSet) => {
    const nextName = nameDraft.trim().slice(0, 40);
    setEditingId(null);
    if (!nextName || nextName === set.name) {
      setNameDraft('');
      return;
    }
    onRename(set.id, nextName);
  };

  const handleCopy = (set: SkinSet) => {
    try {
      const payload: SetClipboardPayload = {
        set: {
          ...set,
          loadout: { ...set.loadout },
          palettes: set.palettes.map((palette) => ({ ...palette, tints: palette.tints.map((tint) => ({ ...tint })) })),
          preferences: { ...(set.preferences ?? {}) },
        },
        copiedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(SET_CLIPBOARD_KEY, JSON.stringify(payload));
      setClipboard(payload);
      toast(`Conjunto «${set.name}» copiado.`, 'success');
    } catch {
      toast('No se pudo copiar el conjunto.', 'error');
    }
  };

  const handlePaste = () => {
    if (limitReached) {
      toast(`Límite de ${MAX_SKIN_SETS} conjuntos del plan gratuito alcanzado. Hazte Premium o compra Twangies para desbloquear conjuntos ilimitados.`, 'error');
      return;
    }
    const payload = readSetClipboard();
    if (!payload) {
      toast('El portapapeles de conjuntos está vacío. Copia un conjunto primero.', 'error');
      return;
    }
    onPaste(payload.set);
  };

  const activeDirty = Boolean(dirty && activeSet && activeSet.id === activeSetId);
  const laneVisual = (set: SkinSet, laneIndex: number) => {
    const lane = set.loadout.lanes[laneIndex];
    const arrowPalette = paletteById(set.palettes, lane.arrowPaletteId);
    const tailPalette = paletteById(set.palettes, lane.tailPaletteId);
    const particlePalette = paletteById(set.palettes, lane.particlePaletteId);
    const arrowColor = arrowPalette?.tints?.[0] ? tintTargetColor(arrowPalette.tints[0]) : '#38bdf8';
    const tailColor = tailPalette?.tints?.[0] ? tintTargetColor(tailPalette.tints[0]) : '#a855f7';
    const particleColor = particlePalette?.tints?.[0] ? tintTargetColor(particlePalette.tints[0]) : '#f472b6';
    return { lane, arrowPalette, tailPalette, particlePalette, arrowColor, tailColor, particleColor };
  };
  const isPreview = readOnly || previewMode;

  return (
    <div className="flex max-h-[80vh] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#070a14]/90 shadow-[0_24px_60px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl">
      <div className="shrink-0 border-b border-white/10 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-cyan-300">
              <InventoryIcon name="layers" size={11} /> Presets de equipamiento
            </p>
            <h3 className="mt-0.5 flex items-center gap-1.5 font-header text-base font-black uppercase italic tracking-tight text-white">
              <InventoryIcon name="layers" size={15} className="text-fuchsia-300" /> Conjuntos
            </h3>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${
              premium
                ? 'border-amber-300/45 bg-amber-400/15 text-amber-100'
                : 'border-white/15 bg-white/5 text-white/50'
            }`}>
              {premium ? 'Premium · ilimitados' : `${sets.length}/${MAX_SKIN_SETS}`}
            </span>
            {readOnly ? (
              <span className="rounded-full border border-cyan-300/30 bg-cyan-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-100">
                Vista previa · solo lectura
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setPreviewMode((value) => !value)}
                className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${previewMode ? 'border-fuchsia-300/45 bg-fuchsia-400/15 text-fuchsia-100' : 'border-white/15 bg-white/5 text-white/55 hover:text-white'}`}
              >
                {previewMode ? 'Volver a editar' : 'Vista previa'}
              </button>
            )}
          </div>
        </div>
        {!isPreview && (premium ? (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-300/30 bg-gradient-to-r from-amber-400/15 via-fuchsia-400/10 to-cyan-400/10 px-2 py-1.5 text-[8px] font-black uppercase tracking-widest text-amber-100">
            <InventoryIcon name="crown" size={11} className="text-amber-300" />
            Premium activo · conjuntos ilimitados
          </p>
        ) : (
          <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1.5 text-[8px] font-bold leading-relaxed text-white/45">
            Plan gratuito: hasta {MAX_SKIN_SETS} conjuntos.{' '}
            <Link href="/premium" className="font-black uppercase tracking-widest text-fuchsia-300 underline decoration-fuchsia-300/30 underline-offset-2 hover:text-white">
              Hazte Premium
            </Link>{' '}
            o compra Twangies para desbloquear conjuntos ilimitados.
          </div>
        ))}
        {!isPreview && activeDirty && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-300/35 bg-amber-400/10 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-amber-100">
            <InventoryIcon name="warning" size={11} /> Cambios sin guardar en este conjunto
          </p>
        )}
      </div>

      <div className="shrink-0 space-y-2 border-b border-white/10 p-3">
        <label className="relative block">
          <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-white/35">
            <InventoryIcon name="search" size={12} />
          </span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar conjunto…"
            aria-label="Buscar conjuntos"
            className="h-8 w-full rounded-lg border border-white/10 bg-black/45 pl-8 pr-2.5 text-[10px] font-bold text-white outline-none placeholder:text-white/25 focus:border-cyan-300/60"
          />
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          {!isPreview && (
            <>
          <button
            type="button"
            onClick={onCreate}
            disabled={limitReached}
            className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-300/35 bg-fuchsia-400/10 px-2 py-1.5 text-[7px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20 disabled:opacity-35"
            title={limitReached ? 'Límite del plan gratuito alcanzado' : 'Crear un conjunto con tu equipamiento actual'}
          >
            <InventoryIcon name="plus" size={10} /> Nuevo
          </button>
          <button
            type="button"
            onClick={onSaveCurrent}
            disabled={saving}
            className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/35 bg-cyan-400/10 px-2 py-1.5 text-[7px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20 disabled:opacity-35"
            title="Guardar el equipamiento actual en el conjunto seleccionado"
          >
            <InventoryIcon name="save" size={10} /> {saving ? 'Guardando…' : 'Guardar actual'}
          </button>
          <button
            type="button"
            onClick={handlePaste}
            disabled={!clipboard || limitReached}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/60 transition hover:border-cyan-300/35 hover:text-cyan-100 disabled:opacity-35"
            title={clipboard ? `Pegar conjunto copiado: ${clipboard.set.name}` : 'No hay conjunto copiado'}
          >
            <InventoryIcon name="paste" size={10} /> Pegar
          </button>
          <span className="mx-0.5 h-4 w-px bg-white/10" />
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/55 transition hover:text-white disabled:opacity-25"
            title="Deshacer último cambio de estilo"
            aria-label="Deshacer"
          >
            <InventoryIcon name="undo" size={11} />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/55 transition hover:text-white disabled:opacity-25"
            title="Rehacer cambio de estilo"
            aria-label="Rehacer"
          >
            <InventoryIcon name="redo" size={11} />
          </button>
          <button
            type="button"
            onClick={onCancelChanges}
            disabled={!activeDirty}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-amber-300/30 bg-amber-400/10 px-2 text-[7px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-400/20 disabled:opacity-25"
            title="Descartar los cambios sin guardar del conjunto activo"
          >
            <InventoryIcon name="refresh" size={10} /> Descartar
          </button>
            </>
          )}
          {isPreview && (
            <p className="text-[8px] font-bold uppercase tracking-widest text-white/35">
              {readOnly ? 'Los conjuntos se muestran tal como los guardó el usuario.' : 'Vista previa de lo que posee cada conjunto; vuelve a editar para modificarlos.'}
            </p>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3 custom-scrollbar">
        {filteredSets.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-[8px] font-black uppercase tracking-widest text-white/35">
            Ningún conjunto coincide con la búsqueda.
          </p>
        ) : filteredSets.map((set) => {
          const active = set.id === activeSetId;
          const editing = editingId === set.id && !isPreview;
          const isDefault = set.id === 'default';
          const confirmingDelete = confirmDeleteId === set.id;
          return (
            <article
              key={set.id}
              className={`rounded-xl border p-2.5 transition ${
                active
                  ? 'border-cyan-300/50 bg-cyan-400/[0.08] shadow-[0_0_24px_-16px_rgba(34,211,238,0.9)]'
                  : 'border-white/10 bg-white/[0.025] hover:border-white/20'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  {editing ? (
                    <div className="flex items-center gap-1">
                      <input
                        value={nameDraft}
                        maxLength={40}
                        autoFocus
                        onChange={(event) => setNameDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') commitRename(set);
                          if (event.key === 'Escape') { setEditingId(null); setNameDraft(''); }
                        }}
                        aria-label="Nombre del conjunto"
                        className="h-7 min-w-0 flex-1 rounded-lg border border-cyan-300/50 bg-black/50 px-2 text-[10px] font-bold text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitRename(set)}
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-emerald-300/35 bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/20"
                        aria-label="Guardar nombre"
                      >
                        <InventoryIcon name="check" size={11} />
                      </button>
                      <button
                        type="button"
                        onClick={() => { setEditingId(null); setNameDraft(''); }}
                        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 hover:text-white"
                        aria-label="Cancelar edición de nombre"
                      >
                        <InventoryIcon name="x" size={11} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-[10px] font-black uppercase tracking-wider text-white">{set.name}</p>
                      {active && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/45 bg-cyan-400/15 px-1.5 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-100">
                          <InventoryIcon name="check" size={8} /> Activo
                        </span>
                      )}
                      {active && activeDirty && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/15 px-1.5 py-0.5 text-[7px] font-black uppercase tracking-widest text-amber-100">
                          <InventoryIcon name="warning" size={8} /> Sin guardar
                        </span>
                      )}
                      {isDefault && (
                        <span className="rounded-full border border-white/15 bg-white/5 px-1.5 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/40">
                          Base
                        </span>
                      )}
                    </div>
                  )}
                  <p className="mt-1 text-[7px] font-bold uppercase tracking-widest text-white/35">
                    {set.palettes.length === 1 ? '1 paleta' : `${set.palettes.length} paletas`} · {set.loadout.lanes.filter((lane) => lane.arrow !== 'default' || lane.tail !== 'default_tail' || Boolean(lane.particle)).length}/4 teclas personalizadas
                    {set.loadout.bundles && set.loadout.bundles.length > 0 ? ` · ${set.loadout.bundles.length === 1 ? '1 bundle' : `${set.loadout.bundles.length} bundles`}` : ''}
                  </p>
                  {isPreview && (
                    <div className="mt-2 grid grid-cols-4 gap-1.5" aria-label={`Vista previa del conjunto ${set.name}`}>
                      {[0, 1, 2, 3].map((laneIndex) => {
                        const visual = laneVisual(set, laneIndex);
                        const hasParticle = Boolean(visual.lane.particle);
                        return (
                          <div key={laneIndex} className="relative overflow-hidden rounded-lg border border-white/10 bg-black/45 p-1.5">
                            <div className="absolute inset-0 opacity-25" style={{ background: `linear-gradient(135deg, ${visual.arrowColor}, ${visual.tailColor})` }} />
                            <div className="relative flex flex-col items-center gap-1">
                              <span className="text-[7px] font-black uppercase tracking-widest text-white/45">{['←', '↓', '↑', '→'][laneIndex]}</span>
                              <div className="h-10 w-full overflow-hidden rounded-md border border-white/10 bg-black/45">
                                <CosmeticVisual
                                  item={{ id: `set-arrow-${set.id}-${laneIndex}`, name: visual.lane.arrow, category: 'arrow_skin', asset_key: visual.lane.arrow, metadata: null }}
                                  compact
                                  palette={visual.arrowPalette}
                                />
                              </div>
                              <div className="h-7 w-full overflow-hidden rounded-md border border-white/10 bg-black/45">
                                <CosmeticVisual
                                  item={{ id: `set-tail-${set.id}-${laneIndex}`, name: visual.lane.tail, category: 'tail_skin', asset_key: visual.lane.tail, metadata: null }}
                                  compact
                                  palette={visual.tailPalette}
                                />
                              </div>
                              <span className="max-w-full truncate text-[6px] font-black uppercase tracking-wider text-white/60" title={visual.lane.arrow}>{visual.lane.arrow.replace(/_/g, ' ')}</span>
                              {hasParticle && (
                                <div className="h-5 w-full overflow-hidden rounded-md border border-white/10 bg-black/45">
                                  <CosmeticVisual
                                    item={{ id: `set-particle-${set.id}-${laneIndex}`, name: visual.lane.particle ?? 'particle', category: 'particle_skin', asset_key: visual.lane.particle ?? 'default', metadata: null }}
                                    compact
                                    palette={visual.particlePalette}
                                  />
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {isPreview && set.palettes.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {set.palettes.slice(0, 6).map((palette) => {
                        const color = palette.tints?.[0] ? tintTargetColor(palette.tints[0]) : '#64748b';
                        return (
                          <span key={palette.id} className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/30 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-wider text-white/50">
                            <span className="h-2 w-2 rounded-full border border-white/20" style={{ backgroundColor: color }} /> {palette.name}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
                {!editing && !isPreview && (
                  <button
                    type="button"
                    onClick={() => startRename(set)}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/50 transition hover:border-cyan-300/35 hover:text-white"
                    title="Renombrar conjunto"
                    aria-label={`Renombrar ${set.name}`}
                  >
                    <InventoryIcon name="edit" size={11} />
                  </button>
                )}
              </div>

              {isPreview ? null : confirmingDelete ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg border border-rose-400/30 bg-rose-400/10 p-2">
                  <span className="text-[8px] font-black uppercase tracking-widest text-rose-100">¿Eliminar «{set.name}»?</span>
                  <button
                    type="button"
                    onClick={() => { onDelete(set.id); setConfirmDeleteId(null); }}
                    className="ml-auto rounded-md border border-rose-300/50 bg-rose-500/25 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-rose-50 hover:bg-rose-500/40"
                  >
                    Eliminar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="rounded-md border border-white/10 bg-white/5 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/60 hover:text-white"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onApply(set)}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/35 bg-cyan-400/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20"
                    title="Aplicar este conjunto; si es el activo con cambios sin guardar, restablece el último guardado"
                  >
                    <InventoryIcon name="arrowRight" size={10} /> {active && !activeDirty ? 'Aplicado' : 'Aplicar'}
                  </button>
                  {active && activeDirty && (
                    <button
                      type="button"
                      onClick={onCancelChanges}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300/35 bg-amber-400/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-400/20"
                      title="Descartar los cambios sin guardar y volver al último guardado del conjunto"
                    >
                      <InventoryIcon name="refresh" size={10} /> Descartar
                    </button>
                  )}
                  {active && (
                    <button
                      type="button"
                      onClick={onSaveCurrent}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/35 bg-emerald-400/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-emerald-100 transition hover:bg-emerald-400/20"
                      title="Guardar el estado actual en este conjunto"
                    >
                      <InventoryIcon name="save" size={10} /> Guardar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onClone(set)}
                    disabled={limitReached}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/55 transition hover:border-fuchsia-300/35 hover:text-fuchsia-100 disabled:opacity-30"
                    title={limitReached ? 'Límite del plan gratuito alcanzado' : 'Clonar conjunto'}
                  >
                    <InventoryIcon name="clone" size={10} /> Clonar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(set)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/55 transition hover:border-cyan-300/35 hover:text-cyan-100"
                    title="Copiar conjunto al portapapeles interno"
                  >
                    <InventoryIcon name="copy" size={10} /> Copiar
                  </button>
                  {!isDefault && (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(set.id)}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-300/25 bg-rose-400/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-rose-200 transition hover:bg-rose-400/20"
                      title="Eliminar conjunto"
                    >
                      <InventoryIcon name="trash" size={10} />
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
