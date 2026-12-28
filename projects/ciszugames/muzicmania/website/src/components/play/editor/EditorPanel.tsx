'use client';

import React from 'react';
import type { ChartNote, EditorElement, EditorKeyframe, LevelEvent, NoteTriggerEvent, NoteTriggerType } from '@/types/level';
import type { Track } from '@/data/tracks';
import {
  COMPLEXITY_LIST,
  COMPLEXITY_PRESETS,
  EASING_OPTIONS,
  ELEMENT_KIND_DEFS,
  EVENT_TYPE_DEFS,
  EVENT_TYPE_MAP,
  NOTE_TRIGGER_DEFS,
  NOTE_TRIGGER_MAP,
  type EditorProjectState,
} from '@/lib/editor/editorModel';
import type { PolicyScanResult } from '@/lib/contentPolicy';
import { policyCategoryLabel } from '@/lib/contentPolicy';
import { getSkinList } from '@/lib/arrowSkins';
import type { EditorTheme } from './editorTheme';
import type { CommunityAlbumSummary } from '@/lib/communityTypes';
import { albumVisibilityMeta } from '@/lib/communityTypes';
import { trackCover } from '@/utils/musicAssets';

export type RightPanelTab = 'inspector' | 'layers' | 'project';

interface EditorPanelProps {
  project: EditorProjectState;
  tracks: Track[];
  duration: number;
  currentTime: number;
  selectedElement: EditorElement | null;
  selectedEvent: LevelEvent | null;
  selectedNote: { note: ChartNote; index: number } | null;
  selectedKeyframeIndex: number | null;
  activeTab: RightPanelTab;
  theme: EditorTheme;
  policy: PolicyScanResult;
  canOfficial: boolean;
  dirty: boolean;
  albums: CommunityAlbumSummary[];
  uploadingAudio: boolean;
  uploadingCover: boolean;
  onUploadAudio: (file: File) => Promise<void>;
  onUploadCover: (file: File) => Promise<void>;
  onRefreshAlbums: () => Promise<void> | void;
  onManageAlbums: () => void;
  onTabChange: (tab: RightPanelTab) => void;
  onUpdateProject: (patch: Partial<EditorProjectState>, coalesceKey?: string) => void;
  onGenerateSkeleton: () => void;
  onApplyComplexity: (complexity: EditorProjectState['complexity']) => void;
  onUpdateElement: (id: string, patch: Partial<EditorElement>, coalesceKey?: string) => void;
  onDeleteElement: (id: string) => void;
  onDuplicateElement: (id: string) => void;
  onMoveLayer: (id: string, direction: 1 | -1) => void;
  onSelectElement: (id: string | null) => void;
  onSelectEvent: (id: string | null) => void;
  onSelectNote: (key: string | null) => void;
  onUpdateNote: (index: number, patch: Partial<ChartNote>, coalesceKey?: string) => void;
  onDeleteNote: (index: number) => void;
  onUpdateEvent: (id: string, patch: Partial<LevelEvent>, coalesceKey?: string) => void;
  onDeleteEvent: (id: string) => void;
  onSelectKeyframe: (index: number | null) => void;
  onAddKeyframe: () => void;
  onUpdateKeyframe: (index: number, patch: Partial<EditorKeyframe>, coalesceKey?: string) => void;
  onDeleteKeyframe: (index: number) => void;
}

function Field({ label, children, theme, hint }: { label: string; children: React.ReactNode; theme: EditorTheme; hint?: string }) {
  return (
    <label className="block">
      <span className={`mb-1 block text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>{label}</span>
      {children}
      {hint && <span className={`mt-1 block text-[8px] leading-relaxed ${theme.faint}`}>{hint}</span>}
    </label>
  );
}

const inputBase = 'w-full rounded-lg border px-2.5 py-1.5 text-[10px] font-bold outline-none transition';

function NumberField({
  label, value, onChange, theme, min, max, step = 1, suffix,
}: { label: string; value: number; onChange: (value: number) => void; theme: EditorTheme; min?: number; max?: number; step?: number; suffix?: string }) {
  return (
    <Field label={label} theme={theme}>
      <div className="flex items-center gap-1">
        <input
          type="number"
          value={Number.isFinite(value) ? Math.round(value * 1000) / 1000 : 0}
          min={min}
          max={max}
          step={step}
          onChange={(event) => onChange(Number(event.target.value))}
          className={`${inputBase} ${theme.input}`}
        />
        {suffix && <span className={`text-[8px] font-bold uppercase ${theme.faint}`}>{suffix}</span>}
      </div>
    </Field>
  );
}

function TriggerEditor({
  title,
  triggers,
  onChange,
  theme,
  accent,
}: {
  title: string;
  triggers: NoteTriggerEvent[];
  onChange: (next: NoteTriggerEvent[]) => void;
  theme: EditorTheme;
  accent: string;
}) {
  const add = () => {
    onChange([...triggers, { type: 'pulse', data: 1, duration: 0.35 }]);
  };
  const update = (index: number, patch: Partial<NoteTriggerEvent>) => {
    onChange(triggers.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)));
  };
  const remove = (index: number) => onChange(triggers.filter((_, i) => i !== index));
  return (
    <div className={`rounded-xl border p-2.5 ${theme.cardSoft}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: accent }}>{title} ({triggers.length})</span>
        <button type="button" onClick={add} className={`rounded-md border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${theme.button}`}>+ Añadir</button>
      </div>
      {triggers.length === 0 && <p className={`text-[8px] leading-relaxed ${theme.faint}`}>Sin efectos. Añade uno para que se dispare exactamente al {title.toLowerCase().includes('acierto') ? 'pulsar' : 'fallar'} esta flecha.</p>}
      <div className="space-y-2">
        {triggers.map((trigger, index) => {
          const def = NOTE_TRIGGER_MAP[trigger.type] ?? NOTE_TRIGGER_DEFS[0];
          const numeric = ['pulse', 'bounce', 'camera_shake', 'camera_zoom', 'combo_bonus'].includes(trigger.type);
          return (
            <div key={index} className={`space-y-1.5 rounded-lg border p-2 ${theme.borderSoft}`}>
              <div className="flex items-center gap-1">
                <select
                  value={trigger.type}
                  onChange={(event) => {
                    const nextType = event.target.value as NoteTriggerType;
                    const nextDef = NOTE_TRIGGER_MAP[nextType] ?? NOTE_TRIGGER_DEFS[0];
                    update(index, {
                      type: nextType,
                      data: nextDef.defaultData,
                      duration: nextDef.defaultDuration,
                      intensity: undefined,
                    });
                  }}
                  className={`${inputBase} flex-1 text-[9px] ${theme.input}`}
                >
                  {NOTE_TRIGGER_DEFS.map((entry) => <option key={entry.type} value={entry.type}>{entry.label}</option>)}
                </select>
                <button type="button" onClick={() => remove(index)} aria-label="Eliminar efecto" className={`grid h-7 w-7 place-items-center rounded-md border ${theme.buttonDanger}`}>✕</button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {numeric ? (
                  <label className="block">
                    <span className={`mb-0.5 block text-[6px] font-black uppercase tracking-widest ${theme.faint}`}>
                      {trigger.type === 'camera_zoom' ? 'Zoom' : trigger.type === 'camera_shake' ? 'Fuerza' : 'Intensidad'}
                    </span>
                    <input
                      type="number"
                      step={trigger.type === 'camera_zoom' ? 0.01 : 0.1}
                      value={Number(trigger.intensity ?? trigger.data ?? def.defaultData ?? 1)}
                      onChange={(event) => update(index, { intensity: Number(event.target.value), data: Number(event.target.value) })}
                      className={`${inputBase} ${theme.input}`}
                    />
                  </label>
                ) : trigger.type === 'flash' ? (
                  <label className="block">
                    <span className={`mb-0.5 block text-[6px] font-black uppercase tracking-widest ${theme.faint}`}>Color</span>
                    <input
                      type="text"
                      value={String(trigger.data ?? def.defaultData ?? '#ffffff')}
                      onChange={(event) => update(index, { data: event.target.value })}
                      placeholder="#ffffff"
                      className={`${inputBase} ${theme.input}`}
                    />
                  </label>
                ) : trigger.type === 'particle_effect' ? (
                  <label className="block">
                    <span className={`mb-0.5 block text-[6px] font-black uppercase tracking-widest ${theme.faint}`}>Partículas</span>
                    <select value={String(trigger.data ?? def.defaultData ?? 'aurora')} onChange={(event) => update(index, { data: event.target.value })} className={`${inputBase} ${theme.input}`}>
                      {['aurora', 'confetti', 'ember', 'frost', 'galaxy', 'toxic', 'prism'].map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </label>
                ) : trigger.type === 'shader' ? (
                  <label className="block">
                    <span className={`mb-0.5 block text-[6px] font-black uppercase tracking-widest ${theme.faint}`}>Shader</span>
                    <select value={String(trigger.data ?? def.defaultData ?? 'neon')} onChange={(event) => update(index, { data: event.target.value })} className={`${inputBase} ${theme.input}`}>
                      {['neon', 'bloom', 'retro', 'scanlines', 'glitch'].map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                  </label>
                ) : (
                  <label className="block">
                    <span className={`mb-0.5 block text-[6px] font-black uppercase tracking-widest ${theme.faint}`}>Valor</span>
                    <input
                      type="text"
                      value={String(trigger.data ?? trigger.target ?? def.defaultData ?? '')}
                      onChange={(event) => update(index, { data: event.target.value, target: undefined })}
                      placeholder={trigger.type === 'character_change' ? 'Personaje' : trigger.type === 'background_change' ? '#color o tema' : 'Valor'}
                      className={`${inputBase} ${theme.input}`}
                    />
                  </label>
                )}
                <label className="block">
                  <span className={`mb-0.5 block text-[6px] font-black uppercase tracking-widest ${theme.faint}`}>Duración (s)</span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step={0.05}
                    value={Number(trigger.duration ?? 0)}
                    onChange={(event) => update(index, { duration: Number(event.target.value) })}
                    className={`${inputBase} ${theme.input}`}
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function KeyframeEditor({
  element,
  index,
  theme,
  onUpdate,
  onDelete,
}: {
  element: EditorElement;
  index: number;
  theme: EditorTheme;
  onUpdate: (patch: Partial<EditorKeyframe>) => void;
  onDelete: () => void;
}) {
  const frame = element.keyframes[index];
  if (!frame) return null;
  return (
    <div className={`space-y-2 rounded-xl border p-2.5 ${theme.cardSoft}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`text-[8px] font-black uppercase tracking-widest ${theme.accentText}`}>Keyframe #{index + 1}</span>
        <button type="button" onClick={onDelete} className={`rounded-md border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>Eliminar</button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <NumberField label="Tiempo" value={frame.time} min={0} step={0.01} suffix="s" theme={theme} onChange={(value) => onUpdate({ time: Math.max(0, value) })} />
        <Field label="Easing" theme={theme}>
          <select value={frame.easing ?? 'linear'} onChange={(event) => onUpdate({ easing: event.target.value as NonNullable<EditorKeyframe['easing']> })} className={`${inputBase} ${theme.input}`}>
            {EASING_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
        </Field>
        <NumberField label="X" value={Number(frame.x ?? element.x)} theme={theme} onChange={(value) => onUpdate({ x: value })} />
        <NumberField label="Y" value={Number(frame.y ?? element.y)} theme={theme} onChange={(value) => onUpdate({ y: value })} />
        <NumberField label="Escala" value={Number(frame.scale ?? element.scale)} step={0.05} theme={theme} onChange={(value) => onUpdate({ scale: Math.max(0.05, value) })} />
        <NumberField label="Rotación (°)" value={Number(frame.rotation ?? element.rotation)} theme={theme} onChange={(value) => onUpdate({ rotation: value })} />
        <NumberField label="Opacidad (0-1)" value={Number(frame.opacity ?? element.opacity)} min={0} max={1} step={0.05} theme={theme} onChange={(value) => onUpdate({ opacity: Math.max(0, Math.min(1, value)) })} />
        <Field label="Color" theme={theme}>
          <div className="flex items-center gap-1">
            <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(String(frame.color ?? element.color)) ? String(frame.color ?? element.color) : '#22d3ee'} onChange={(event) => onUpdate({ color: event.target.value })} className="h-8 w-9 shrink-0 cursor-pointer rounded border border-white/10 bg-transparent" />
            <input type="text" value={String(frame.color ?? element.color ?? '#22d3ee')} onChange={(event) => onUpdate({ color: event.target.value })} className={`${inputBase} ${theme.input}`} />
          </div>
        </Field>
      </div>
      <p className={`text-[8px] leading-relaxed ${theme.faint}`}>
        Los valores mostrados son los efectivos (si el keyframe no define una propiedad, se usa el valor base del elemento). Al editarlos se fijan en este keyframe.
      </p>
      <div className="flex flex-wrap gap-1">
        {(['x', 'y', 'scale', 'rotation', 'opacity', 'color'] as const).map((key) => (
          <span key={key} className={`rounded-full border px-2 py-0.5 text-[7px] font-bold uppercase tracking-wider ${frame[key] !== undefined ? theme.activeChip : theme.chip}`}>
            {key}
          </span>
        ))}
      </div>
    </div>
  );
}

function ContentFilterSummary({ policy, theme }: { policy: PolicyScanResult; theme: EditorTheme }) {
  return (
    <div className={`rounded-xl border p-3 ${policy.ok ? 'border-emerald-400/25 bg-emerald-400/[0.06]' : 'border-rose-400/30 bg-rose-500/[0.08]'}`}>
      <div className="flex items-center justify-between gap-2">
        <p className={`text-[8px] font-black uppercase tracking-widest ${policy.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
          {policy.ok ? 'Filtro de contenido: permitido (SFW)' : `Filtro de contenido: ${policy.issues.length} bloqueo(s)`}
        </p>
        <span className={`text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>NSFW · Gore · Violencia</span>
      </div>
      {!policy.ok && (
        <div className="mt-2 space-y-1.5">
          {policy.issues.map((issue, index) => (
            <div key={`${issue.field}-${index}`} className="rounded-lg border border-rose-400/20 bg-black/20 p-2">
              <p className="text-[8px] font-black uppercase tracking-widest text-rose-300">{issue.field}</p>
              <p className={`mt-0.5 break-words text-[9px] ${theme.muted}`}>“{issue.text}”</p>
              <p className="mt-1 text-[8px] font-bold text-rose-400">
                {issue.categories.map(policyCategoryLabel).join(' · ')}
              </p>
              <p className={`text-[8px] ${theme.faint}`}>Coincidencias: {issue.terms.join(', ')}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function EditorPanel({
  project,
  tracks,
  duration,
  currentTime,
  selectedElement,
  selectedEvent,
  selectedNote,
  selectedKeyframeIndex,
  activeTab,
  theme,
  policy,
  canOfficial,
  dirty,
  albums,
  uploadingAudio,
  uploadingCover,
  onUploadAudio,
  onUploadCover,
  onRefreshAlbums,
  onManageAlbums,
  onTabChange,
  onUpdateProject,
  onGenerateSkeleton,
  onApplyComplexity,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  onMoveLayer,
  onSelectElement,
  onSelectEvent,
  onSelectNote,
  onUpdateNote,
  onDeleteNote,
  onUpdateEvent,
  onDeleteEvent,
  onSelectKeyframe,
  onAddKeyframe,
  onUpdateKeyframe,
  onDeleteKeyframe,
}: EditorPanelProps) {
  const track = tracks.find((item) => item.id === project.trackId);
  const preset = COMPLEXITY_PRESETS[project.complexity] ?? COMPLEXITY_PRESETS.normal;
  const countHolds = project.notes.filter((note) => note.type === 'hold').length;
  const countMines = project.notes.filter((note) => note.type === 'mine').length;
  const sortedElements = [...project.elements].sort((a, b) => b.zIndex - a.zIndex);

  const tabs: Array<{ id: RightPanelTab; label: string }> = [
    { id: 'inspector', label: 'Inspector' },
    { id: 'layers', label: `Capas (${project.elements.length})` },
    { id: 'project', label: 'Proyecto' },
  ];

  return (
    <aside className={`flex max-h-[calc(56vh+196px)] min-h-[420px] flex-col overflow-hidden rounded-2xl border ${theme.border} ${theme.card} shadow-xl`}>
      <div className={`flex shrink-0 items-center gap-1 border-b ${theme.borderSoft} p-1.5`}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={`flex-1 rounded-lg border px-2 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${activeTab === tab.id ? theme.activeChip : `border-transparent ${theme.muted} hover:opacity-100`}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className={`${theme.scrollbar} flex-1 space-y-3 overflow-y-auto p-3`}>
        {activeTab === 'inspector' && (
          <>
            {selectedNote && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className={`text-[7px] font-black uppercase tracking-[0.25em] ${theme.faint}`}>Inspector de flecha</p>
                    <h3 className={`font-header text-lg font-black uppercase italic ${theme.text}`}>
                      {selectedNote.note.type.toUpperCase()} · Carril {selectedNote.note.lane}
                    </h3>
                  </div>
                  <button type="button" onClick={() => onDeleteNote(selectedNote.index)} className={`rounded-lg border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>Eliminar</button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumberField label="Tiempo" value={selectedNote.note.time} min={0} step={0.01} suffix="s" theme={theme} onChange={(value) => onUpdateNote(selectedNote.index, { time: Math.max(0, value) }, `note-${selectedNote.index}-time`)} />
                  <Field label="Carril" theme={theme}>
                    <select value={selectedNote.note.lane} onChange={(event) => onUpdateNote(selectedNote.index, { lane: Number(event.target.value) }, `note-${selectedNote.index}-lane`)} className={`${inputBase} ${theme.input}`}>
                      {[0, 1, 2, 3].map((lane) => <option key={lane} value={lane}>Carril {lane} ({['←', '↓', '↑', '→'][lane]})</option>)}
                    </select>
                  </Field>
                  <Field label="Tipo" theme={theme}>
                    <select
                      value={selectedNote.note.type}
                      onChange={(event) => {
                        const nextType = event.target.value as ChartNote['type'];
                        onUpdateNote(selectedNote.index, {
                          type: nextType,
                          ...(nextType === 'hold' ? { endTime: Math.max(selectedNote.note.time + 0.3, selectedNote.note.time + (60 / Math.max(40, project.bpm)) * 2) } : { endTime: undefined }),
                        }, `note-${selectedNote.index}-type`);
                      }}
                      className={`${inputBase} ${theme.input}`}
                    >
                      <option value="tap">Tap</option>
                      <option value="hold">Hold</option>
                      <option value="mine">Mine</option>
                    </select>
                  </Field>
                  {selectedNote.note.type === 'hold' ? (
                    <NumberField label="Fin del hold" value={Number(selectedNote.note.endTime ?? selectedNote.note.time + 0.5)} min={selectedNote.note.time + 0.05} step={0.01} suffix="s" theme={theme} onChange={(value) => onUpdateNote(selectedNote.index, { endTime: Math.max(selectedNote.note.time + 0.05, value) }, `note-${selectedNote.index}-end`)} />
                  ) : (
                    <Field label="Skin específica (opcional)" theme={theme}>
                      <select value={selectedNote.note.skin ?? ''} onChange={(event) => onUpdateNote(selectedNote.index, { skin: event.target.value || undefined }, `note-${selectedNote.index}-skin`)} className={`${inputBase} ${theme.input}`}>
                        <option value="">Skin global / eventos</option>
                        {getSkinList().map((skin) => <option key={skin.id} value={skin.id}>{skin.name}</option>)}
                      </select>
                    </Field>
                  )}
                </div>
                {selectedNote.note.type === 'hold' && (
                  <Field label="Skin específica (opcional)" theme={theme}>
                    <select value={selectedNote.note.skin ?? ''} onChange={(event) => onUpdateNote(selectedNote.index, { skin: event.target.value || undefined }, `note-${selectedNote.index}-skin`)} className={`${inputBase} ${theme.input}`}>
                      <option value="">Skin global / eventos</option>
                      {getSkinList().map((skin) => <option key={skin.id} value={skin.id}>{skin.name}</option>)}
                    </select>
                  </Field>
                )}
                <div className={`rounded-xl border p-2.5 ${theme.cardSoft}`}>
                  <p className={`text-[8px] font-black uppercase tracking-widest ${theme.faint}`}>Eventos exactos de esta flecha</p>
                  <p className={`mt-1 text-[8px] leading-relaxed ${theme.muted}`}>
                    Configura qué ocurre exactamente cuando el jugador pulsa esta flecha a tiempo o cuando la deja pasar. Se probará en el Playtest del editor.
                  </p>
                </div>
                <TriggerEditor title="Eventos al acertar (hit)" accent="#34d399" triggers={selectedNote.note.hitEvents ?? []} theme={theme} onChange={(next) => onUpdateNote(selectedNote.index, { hitEvents: next.length > 0 ? next : undefined }, `note-${selectedNote.index}-hit`)} />
                <TriggerEditor title="Eventos al fallar (miss)" accent="#fb7185" triggers={selectedNote.note.missEvents ?? []} theme={theme} onChange={(next) => onUpdateNote(selectedNote.index, { missEvents: next.length > 0 ? next : undefined }, `note-${selectedNote.index}-miss`)} />
                <p className={`text-[8px] leading-relaxed ${theme.faint}`}>Atajos: Supr elimina la flecha seleccionada; arrástrala en la timeline para cambiar tiempo/carril.</p>
              </div>
            )}

            {!selectedNote && selectedEvent && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className={`text-[7px] font-black uppercase tracking-[0.25em] ${theme.faint}`}>Inspector de evento</p>
                    <h3 className={`font-header text-lg font-black uppercase italic ${theme.text}`}>{EVENT_TYPE_MAP[selectedEvent.type]?.label ?? selectedEvent.type}</h3>
                  </div>
                  <button type="button" onClick={() => onDeleteEvent(selectedEvent.id ?? '')} className={`rounded-lg border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>Eliminar</button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Tipo" theme={theme}>
                    <select
                      value={selectedEvent.type}
                      onChange={(event) => {
                        const nextType = event.target.value as LevelEvent['type'];
                        const def = EVENT_TYPE_MAP[nextType] ?? EVENT_TYPE_DEFS[0];
                        onUpdateEvent(selectedEvent.id ?? '', { type: nextType, data: def.defaultData, duration: def.defaultDuration, label: def.label }, `event-${selectedEvent.id}-type`);
                      }}
                      className={`${inputBase} ${theme.input}`}
                    >
                      {EVENT_TYPE_DEFS.map((def) => <option key={def.type} value={def.type}>{def.label}</option>)}
                    </select>
                  </Field>
                  <NumberField label="Tiempo" value={selectedEvent.time} min={0} step={0.01} suffix="s" theme={theme} onChange={(value) => onUpdateEvent(selectedEvent.id ?? '', { time: Math.max(0, value) }, `event-${selectedEvent.id}-time`)} />
                  {(() => {
                    const def = EVENT_TYPE_MAP[selectedEvent.type] ?? EVENT_TYPE_DEFS[0];
                    if (def.dataKind === 'number') {
                      return <NumberField label="Dato / intensidad" value={Number(selectedEvent.data)} step={selectedEvent.type === 'camera_zoom' || selectedEvent.type === 'speed_change' || selectedEvent.type === 'volume_change' ? 0.01 : 0.1} theme={theme} onChange={(value) => onUpdateEvent(selectedEvent.id ?? '', { data: value }, `event-${selectedEvent.id}-data`)} />;
                    }
                    if (def.dataKind === 'color') {
                      return (
                        <Field label="Color" theme={theme}>
                          <div className="flex items-center gap-1">
                            <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(String(selectedEvent.data)) ? String(selectedEvent.data) : '#ffffff'} onChange={(event) => onUpdateEvent(selectedEvent.id ?? '', { data: event.target.value }, `event-${selectedEvent.id}-data`)} className="h-8 w-9 shrink-0 cursor-pointer rounded border border-white/10 bg-transparent" />
                            <input type="text" value={String(selectedEvent.data)} onChange={(event) => onUpdateEvent(selectedEvent.id ?? '', { data: event.target.value }, `event-${selectedEvent.id}-data`)} className={`${inputBase} ${theme.input}`} />
                          </div>
                        </Field>
                      );
                    }
                    if (def.dataKind === 'shader') {
                      return (
                        <Field label="Shader" theme={theme}>
                          <select value={String(selectedEvent.data)} onChange={(event) => onUpdateEvent(selectedEvent.id ?? '', { data: event.target.value }, `event-${selectedEvent.id}-data`)} className={`${inputBase} ${theme.input}`}>
                            {['neon', 'bloom', 'retro', 'scanlines', 'glitch'].map((name) => <option key={name} value={name}>{name}</option>)}
                          </select>
                        </Field>
                      );
                    }
                    if (def.dataKind === 'particle') {
                      return (
                        <Field label="Partículas" theme={theme}>
                          <select value={String(selectedEvent.data)} onChange={(event) => onUpdateEvent(selectedEvent.id ?? '', { data: event.target.value }, `event-${selectedEvent.id}-data`)} className={`${inputBase} ${theme.input}`}>
                            {['aurora', 'confetti', 'ember', 'frost', 'galaxy', 'toxic', 'prism', 'void'].map((name) => <option key={name} value={name}>{name}</option>)}
                          </select>
                        </Field>
                      );
                    }
                    if (def.dataKind === 'skin') {
                      return (
                        <Field label="Skin de flechas" theme={theme}>
                          <select value={String(selectedEvent.data)} onChange={(event) => onUpdateEvent(selectedEvent.id ?? '', { data: event.target.value }, `event-${selectedEvent.id}-data`)} className={`${inputBase} ${theme.input}`}>
                            {getSkinList().map((skin) => <option key={skin.id} value={skin.id}>{skin.name}</option>)}
                          </select>
                        </Field>
                      );
                    }
                    return (
                      <Field label={def.dataKind === 'character' ? 'Personaje' : def.dataKind === 'background' ? 'Fondo (#hex o tema)' : 'Dato'} theme={theme}>
                        <input
                          type="text"
                          list={def.dataKind === 'character' ? 'editor-characters' : def.dataKind === 'background' ? 'editor-backgrounds' : undefined}
                          value={String(selectedEvent.data)}
                          onChange={(event) => onUpdateEvent(selectedEvent.id ?? '', { data: event.target.value }, `event-${selectedEvent.id}-data`)}
                          className={`${inputBase} ${theme.input}`}
                        />
                      </Field>
                    );
                  })()}
                  <NumberField label="Duración" value={Number(selectedEvent.duration ?? 0)} min={0} max={60} step={0.05} suffix="s" theme={theme} onChange={(value) => onUpdateEvent(selectedEvent.id ?? '', { duration: Math.max(0, value) }, `event-${selectedEvent.id}-dur`)} />
                  <Field label="Easing" theme={theme}>
                    <select value={selectedEvent.easing ?? 'linear'} onChange={(event) => onUpdateEvent(selectedEvent.id ?? '', { easing: event.target.value as LevelEvent['easing'] }, `event-${selectedEvent.id}-easing`)} className={`${inputBase} ${theme.input}`}>
                      {EASING_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                    </select>
                  </Field>
                  <Field label="Etiqueta" theme={theme}>
                    <input type="text" value={selectedEvent.label ?? ''} maxLength={120} onChange={(event) => onUpdateEvent(selectedEvent.id ?? '', { label: event.target.value }, `event-${selectedEvent.id}-label`)} className={`${inputBase} ${theme.input}`} />
                  </Field>
                </div>
                <datalist id="editor-characters">
                  <option value="Neon Dancer" /><option value="Prism Pilot" /><option value="Ciszubot" /><option value="MuzicMania" />
                </datalist>
                <datalist id="editor-backgrounds">
                  <option value="aurora" /><option value="sunset" /><option value="ocean" /><option value="galaxy" /><option value="toxic" /><option value="crimson" /><option value="neon" />
                </datalist>
                <div className={`rounded-xl border p-2.5 ${theme.cardSoft}`}>
                  <p className={`text-[8px] leading-relaxed ${theme.muted}`}>{EVENT_TYPE_MAP[selectedEvent.type]?.hint}</p>
                  <p className={`mt-1 text-[8px] ${theme.faint}`}>ID: {selectedEvent.id}</p>
                </div>
              </div>
            )}

            {!selectedNote && !selectedEvent && selectedElement && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className={`text-[7px] font-black uppercase tracking-[0.25em] ${theme.faint}`}>Inspector de capa</p>
                    <h3 className={`truncate font-header text-lg font-black uppercase italic ${theme.text}`}>{selectedElement.name}</h3>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button type="button" onClick={() => onDuplicateElement(selectedElement.id)} title="Duplicar" className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.button}`}>Duplicar</button>
                    <button type="button" onClick={() => onDeleteElement(selectedElement.id)} title="Eliminar" className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>Eliminar</button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Nombre" theme={theme}>
                    <input type="text" value={selectedElement.name} maxLength={80} onChange={(event) => onUpdateElement(selectedElement.id, { name: event.target.value }, `el-${selectedElement.id}-name`)} className={`${inputBase} ${theme.input}`} />
                  </Field>
                  <Field label="Tipo" theme={theme}>
                    <select
                      value={selectedElement.kind}
                      onChange={(event) => {
                        const nextKind = event.target.value as EditorElement['kind'];
                        const def = ELEMENT_KIND_DEFS.find((entry) => entry.kind === nextKind);
                        onUpdateElement(selectedElement.id, {
                          kind: nextKind,
                          ...(def?.defaultText !== undefined && !selectedElement.text ? { text: def.defaultText } : {}),
                        }, `el-${selectedElement.id}-kind`);
                      }}
                      className={`${inputBase} ${theme.input}`}
                    >
                      {ELEMENT_KIND_DEFS.map((def) => <option key={def.kind} value={def.kind}>{def.label}</option>)}
                    </select>
                  </Field>
                  {(selectedElement.kind === 'text' || selectedElement.kind === 'title') && (
                    <div className="col-span-2">
                      <Field label="Texto" theme={theme}>
                        <textarea value={selectedElement.text ?? ''} rows={2} maxLength={160} onChange={(event) => onUpdateElement(selectedElement.id, { text: event.target.value }, `el-${selectedElement.id}-text`)} className={`${inputBase} resize-none ${theme.input}`} />
                      </Field>
                    </div>
                  )}
                  {selectedElement.kind === 'image' && (
                    <div className="col-span-2">
                      <Field label="URL de imagen (https o /ruta)" theme={theme} hint="Solo URLs https o rutas locales. El servidor valida el dominio y bloquea enlaces prohibidos.">
                        <input type="url" value={selectedElement.imageUrl ?? ''} placeholder="https://…" onChange={(event) => onUpdateElement(selectedElement.id, { imageUrl: event.target.value }, `el-${selectedElement.id}-image`)} className={`${inputBase} ${theme.input}`} />
                      </Field>
                    </div>
                  )}
                  <NumberField label="Posición X" value={selectedElement.x} step={1} theme={theme} onChange={(value) => onUpdateElement(selectedElement.id, { x: value }, `el-${selectedElement.id}-x`)} />
                  <NumberField label="Posición Y" value={selectedElement.y} step={1} theme={theme} onChange={(value) => onUpdateElement(selectedElement.id, { y: value }, `el-${selectedElement.id}-y`)} />
                  <NumberField label="Ancho" value={selectedElement.width} min={1} step={1} theme={theme} onChange={(value) => onUpdateElement(selectedElement.id, { width: Math.max(1, value) }, `el-${selectedElement.id}-w`)} />
                  <NumberField label="Alto" value={selectedElement.height} min={1} step={1} theme={theme} onChange={(value) => onUpdateElement(selectedElement.id, { height: Math.max(1, value) }, `el-${selectedElement.id}-h`)} />
                  <NumberField label="Rotación (°)" value={selectedElement.rotation} step={1} theme={theme} onChange={(value) => onUpdateElement(selectedElement.id, { rotation: value }, `el-${selectedElement.id}-rot`)} />
                  <NumberField label="Escala" value={selectedElement.scale} min={0.05} step={0.05} theme={theme} onChange={(value) => onUpdateElement(selectedElement.id, { scale: Math.max(0.05, value) }, `el-${selectedElement.id}-scale`)} />
                  <NumberField label="Opacidad (0-1)" value={selectedElement.opacity} min={0} max={1} step={0.05} theme={theme} onChange={(value) => onUpdateElement(selectedElement.id, { opacity: Math.max(0, Math.min(1, value)) }, `el-${selectedElement.id}-opacity`)} />
                  <NumberField label="Z-index (capa)" value={selectedElement.zIndex} step={1} theme={theme} onChange={(value) => onUpdateElement(selectedElement.id, { zIndex: Math.round(value) }, `el-${selectedElement.id}-z`)} />
                  <Field label="Color" theme={theme}>
                    <div className="flex items-center gap-1">
                      <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(selectedElement.color) ? selectedElement.color : '#22d3ee'} onChange={(event) => onUpdateElement(selectedElement.id, { color: event.target.value }, `el-${selectedElement.id}-color`)} className="h-8 w-9 shrink-0 cursor-pointer rounded border border-white/10 bg-transparent" />
                      <input type="text" value={selectedElement.color} onChange={(event) => onUpdateElement(selectedElement.id, { color: event.target.value }, `el-${selectedElement.id}-color`)} className={`${inputBase} ${theme.input}`} />
                    </div>
                  </Field>
                  {(selectedElement.kind === 'text' || selectedElement.kind === 'title') && (
                    <NumberField label="Tamaño de fuente" value={Number(selectedElement.fontSize ?? (selectedElement.kind === 'title' ? 58 : 34))} min={6} max={300} step={1} theme={theme} onChange={(value) => onUpdateElement(selectedElement.id, { fontSize: Math.max(6, value) }, `el-${selectedElement.id}-font`)} />
                  )}
                  <NumberField label="Aparece en" value={selectedElement.startTime} min={0} step={0.1} suffix="s" theme={theme} onChange={(value) => onUpdateElement(selectedElement.id, { startTime: Math.max(0, Math.min(selectedElement.endTime, value || 0)) }, `el-${selectedElement.id}-start`)} />
                  <NumberField label="Desaparece en" value={selectedElement.endTime} min={selectedElement.startTime} step={0.1} suffix="s" theme={theme} onChange={(value) => onUpdateElement(selectedElement.id, { endTime: Math.max(selectedElement.startTime, value || 0) }, `el-${selectedElement.id}-end`)} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => onUpdateElement(selectedElement.id, { visible: !selectedElement.visible })} className={`rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${selectedElement.visible ? theme.activeChip : theme.chip}`}>
                    {selectedElement.visible ? 'Visible' : 'Oculta'}
                  </button>
                  <button type="button" onClick={() => onUpdateElement(selectedElement.id, { locked: !selectedElement.locked })} className={`rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${selectedElement.locked ? 'border-amber-400/50 bg-amber-400/15 text-amber-300' : theme.chip}`}>
                    {selectedElement.locked ? 'Bloqueada' : 'Desbloqueada'}
                  </button>
                  <span className={`text-[8px] leading-6 ${theme.faint}`}>0 s en fin = visible siempre tras aparecer</span>
                </div>

                {/* Keyframes del elemento */}
                <div className={`space-y-2 rounded-xl border p-2.5 ${theme.cardSoft}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: '#a855f7' }}>Keyframes ({selectedElement.keyframes.length})</span>
                    <button type="button" onClick={onAddKeyframe} className={`rounded-md border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${theme.buttonPrimary}`}>+ En {currentTime.toFixed(2)}s</button>
                  </div>
                  {selectedElement.keyframes.length === 0 ? (
                    <p className={`text-[8px] leading-relaxed ${theme.faint}`}>Añade un keyframe en el tiempo actual para animar posición, escala, rotación, opacidad o color. Se interpolan entre keyframes con el easing del keyframe anterior.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {selectedElement.keyframes.map((frame, index) => (
                        <button
                          key={`${index}-${frame.time}`}
                          type="button"
                          onClick={() => { onSelectKeyframe(index); onSelectElement(selectedElement.id); }}
                          className={`rounded-lg border px-2 py-1 text-[8px] font-bold tabular-nums transition ${selectedKeyframeIndex === index ? 'border-fuchsia-400/60 bg-fuchsia-400/15 text-fuchsia-200' : theme.chip}`}
                        >
                          ◆ {frame.time.toFixed(2)}s
                        </button>
                      ))}
                    </div>
                  )}
                  {selectedKeyframeIndex !== null && selectedElement.keyframes[selectedKeyframeIndex] && (
                    <KeyframeEditor
                      element={selectedElement}
                      index={selectedKeyframeIndex}
                      theme={theme}
                      onUpdate={(patch) => onUpdateKeyframe(selectedKeyframeIndex, patch, `kf-${selectedElement.id}-${selectedKeyframeIndex}`)}
                      onDelete={() => onDeleteKeyframe(selectedKeyframeIndex)}
                    />
                  )}
                </div>
              </div>
            )}

            {!selectedNote && !selectedEvent && !selectedElement && (
              <div className="space-y-3">
                <div>
                  <p className={`text-[7px] font-black uppercase tracking-[0.25em] ${theme.faint}`}>Inspector de proyecto</p>
                  <h3 className={`font-header text-lg font-black uppercase italic ${theme.text}`}>Ajustes del Melodevyl</h3>
                </div>
                <Field label="Título del nivel" theme={theme}>
                  <input type="text" value={project.title} maxLength={120} onChange={(event) => onUpdateProject({ title: event.target.value }, 'proj-title')} className={`${inputBase} ${theme.input}`} />
                </Field>
                <Field label="Descripción" theme={theme}>
                  <textarea value={project.description} rows={2} maxLength={600} onChange={(event) => onUpdateProject({ description: event.target.value }, 'proj-desc')} className={`${inputBase} resize-none ${theme.input}`} />
                </Field>
                <Field
                  label="Autor / artista real"
                  theme={theme}
                  hint={
                    !project.audioUrl
                      ? 'La canción base es de MuzicMania: el autor se fija como MuzicMania.'
                      : project.artistLocked
                        ? 'Autor detectado automáticamente desde los metadatos del audio; no se puede cambiar.'
                        : 'No se detectó autor en el audio: ingrésalo manualmente (obligatorio).'
                  }
                >
                  <input
                    type="text"
                    value={project.audioUrl ? project.artist : 'MuzicMania'}
                    maxLength={120}
                    disabled={!project.audioUrl || project.artistLocked}
                    onChange={(event) => onUpdateProject({ artist: event.target.value }, 'proj-artist')}
                    placeholder="Sin autor declarado"
                    className={`${inputBase} ${theme.input} disabled:cursor-not-allowed disabled:opacity-60`}
                  />
                  {project.audioUrl && project.artistLocked && (
                    <span className={`mt-1 inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.accentText}`}>
                      🔒 Detectado automáticamente
                    </span>
                  )}
                </Field>
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Canción base" theme={theme}>
                    <select
                      value={project.trackId}
                      disabled={project.official}
                      onChange={(event) => {
                        const next = tracks.find((item) => item.id === event.target.value);
                        onUpdateProject({
                          trackId: event.target.value,
                          ...(next ? { bpm: next.bpm, difficulty: next.difficulty } : {}),
                          ...(!project.audioUrl ? { artist: 'MuzicMania', artistLocked: true } : {}),
                        });
                      }}
                      className={`${inputBase} ${theme.input} disabled:opacity-50`}
                    >
                      {tracks.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.artist}</option>)}
                    </select>
                  </Field>
                  <Field label="Dificultad de juego" theme={theme}>
                    <select value={project.difficulty} onChange={(event) => onUpdateProject({ difficulty: event.target.value as EditorProjectState['difficulty'] })} className={`${inputBase} ${theme.input}`}>
                      {['Easy', 'Normal', 'Hard', 'Expert'].map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </Field>
                  <NumberField label="BPM" value={project.bpm} min={40} max={400} step={1} theme={theme} onChange={(value) => onUpdateProject({ bpm: Math.max(40, Math.min(400, value)) }, 'proj-bpm')} />
                  <NumberField label="Offset" value={project.chartOffset} min={-30} max={30} step={0.01} suffix="s" theme={theme} onChange={(value) => onUpdateProject({ chartOffset: Math.max(-30, Math.min(30, value)) }, 'proj-offset')} />
                </div>
                <Field label="Etiquetas (separadas por coma)" theme={theme} hint="Máximo 12 etiquetas. Se filtran contra NSFW/gore/contenido prohibido.">
                  <input
                    type="text"
                    value={project.tags.join(', ')}
                    onChange={(event) => onUpdateProject({ tags: event.target.value.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 12) }, 'proj-tags')}
                    placeholder="synthwave, colaborativo, verano"
                    className={`${inputBase} ${theme.input}`}
                  />
                </Field>
                <div className={`rounded-xl border p-2.5 ${theme.cardSoft}`}>
                  <p className={`text-[8px] font-black uppercase tracking-widest ${theme.faint}`}>Ayuda rápida</p>
                  <ul className={`mt-1.5 space-y-1 text-[8px] leading-relaxed ${theme.muted}`}>
                    <li>· Selecciona una capa en el lienzo para moverla arrastrando.</li>
                    <li>· Usa las herramientas de flecha para pintar notas en el lienzo o en la timeline.</li>
                    <li>· Clic derecho sobre nota/evento/keyframe los elimina.</li>
                    <li>· Playtest: pulsa Play y las flechas caen; acierta con ← ↓ ↑ → para disparar sus eventos hit/miss.</li>
                  </ul>
                </div>
                <button type="button" onClick={onGenerateSkeleton} className={`w-full rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}>
                  ✨ Generar notas base según complejidad ({preset.label})
                </button>
              </div>
            )}
          </>
        )}

        {activeTab === 'layers' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className={`text-[7px] font-black uppercase tracking-[0.25em] ${theme.faint}`}>Capas / Z-index</p>
                <h3 className={`font-header text-lg font-black uppercase italic ${theme.text}`}>Elementos gráficos</h3>
              </div>
              <span className={`rounded-full border px-2 py-0.5 text-[8px] font-black ${theme.chip}`}>{project.elements.length}</span>
            </div>
            {sortedElements.length === 0 ? (
              <div className={`rounded-xl border border-dashed p-4 text-center text-[9px] leading-relaxed ${theme.border} ${theme.faint}`}>
                Sin capas todavía. Usa las herramientas de la barra izquierda (rectángulo, círculo, texto, título, imagen…) y haz clic en el lienzo.
              </div>
            ) : (
              <div className="space-y-1.5">
                {sortedElements.map((element) => {
                  const def = ELEMENT_KIND_DEFS.find((entry) => entry.kind === element.kind);
                  const selected = selectedElement?.id === element.id;
                  return (
                    <div
                      key={element.id}
                      onClick={() => onSelectElement(element.id)}
                      className={`flex cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 transition ${selected ? theme.activeChip : `${theme.cardSoft} ${theme.cardHover}`}`}
                    >
                      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border text-[12px] ${theme.borderSoft}`} style={{ color: element.color }}>{def?.glyph ?? '◈'}</span>
                      <div className="min-w-0 flex-1">
                        <p className={`truncate text-[9px] font-black uppercase tracking-wider ${theme.text}`}>{element.name}</p>
                        <p className={`truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>
                          z {element.zIndex} · {def?.label ?? element.kind}{element.keyframes.length ? ` · ${element.keyframes.length} kf` : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-0.5" onClick={(event) => event.stopPropagation()}>
                        <button type="button" title="Subir capa" onClick={() => onMoveLayer(element.id, 1)} className={`grid h-6 w-6 place-items-center rounded border text-[9px] ${theme.button}`}>↑</button>
                        <button type="button" title="Bajar capa" onClick={() => onMoveLayer(element.id, -1)} className={`grid h-6 w-6 place-items-center rounded border text-[9px] ${theme.button}`}>↓</button>
                        <button type="button" title={element.visible ? 'Ocultar' : 'Mostrar'} onClick={() => onUpdateElement(element.id, { visible: !element.visible })} className={`grid h-6 w-6 place-items-center rounded border text-[9px] ${element.visible ? theme.button : theme.buttonDanger}`}>{element.visible ? '◉' : '○'}</button>
                        <button type="button" title={element.locked ? 'Desbloquear' : 'Bloquear'} onClick={() => onUpdateElement(element.id, { locked: !element.locked })} className={`grid h-6 w-6 place-items-center rounded border text-[9px] ${element.locked ? 'border-amber-400/50 bg-amber-400/15 text-amber-300' : theme.button}`}>{element.locked ? '🔒' : '🔓'}</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <p className={`text-[8px] leading-relaxed ${theme.faint}`}>El orden visual se dibuja de menor a mayor z-index. Usa ↑/↓ para cambiar la profundidad; también puedes editar el z-index exacto en el Inspector.</p>
          </div>
        )}

        {activeTab === 'project' && (
          <div className="space-y-3">
            <div>
              <p className={`text-[7px] font-black uppercase tracking-[0.25em] ${theme.faint}`}>Resumen del proyecto</p>
              <h3 className={`truncate font-header text-lg font-black uppercase italic ${theme.text}`}>{project.title || 'Sin título'}</h3>
              <p className={`text-[8px] font-bold uppercase tracking-widest ${theme.faint}`}>
                {project.audioUrl ? (project.artist || 'Sin autor declarado') : 'MuzicMania'} · {project.audioUrl ? 'Audio propio' : track?.name ?? 'Canción'} · {project.bpm} BPM · {preset.label} · {Math.floor(duration / 60)}:{String(Math.floor(duration % 60)).padStart(2, '0')}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                ['Notas', `${project.notes.length}`],
                ['Holds', `${countHolds}`],
                ['Minas', `${countMines}`],
                ['Eventos', `${project.events.length}`],
                ['Capas', `${project.elements.length}`],
                ['Keyframes', `${project.elements.reduce((sum, el) => sum + el.keyframes.length, 0)}`],
                ['Estado', project.id ? (project.status === 'published' ? 'Publicado' : 'Borrador') : 'Nuevo (sin guardar)'],
                ['Cambios', dirty ? 'Sin guardar' : 'Guardado'],
              ].map(([label, value]) => (
                <div key={label} className={`rounded-xl border px-2.5 py-2 ${theme.cardSoft}`}>
                  <p className={`text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>{label}</p>
                  <p className={`mt-0.5 truncate text-[10px] font-black ${theme.text}`}>{value}</p>
                </div>
              ))}
            </div>

            <div className={`rounded-xl border p-3 ${theme.cardSoft}`}>
              <p className={`mb-2 text-[8px] font-black uppercase tracking-widest ${theme.faint}`}>Complejidad del chart</p>
              <div className="grid grid-cols-2 gap-1.5">
                {COMPLEXITY_LIST.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onApplyComplexity(item.id)}
                    className={`rounded-xl border px-2.5 py-2 text-left transition ${project.complexity === item.id ? 'border-cyan-300/60 bg-cyan-400/10' : theme.chip}`}
                  >
                    <span className="block text-[9px] font-black uppercase tracking-widest" style={{ color: item.color }}>{item.label}</span>
                    <span className={`mt-0.5 block text-[7px] font-bold uppercase tracking-wider ${theme.faint}`}>Snap {item.snapBeats} pulso(s)</span>
                  </button>
                ))}
              </div>
              <p className={`mt-2 text-[8px] leading-relaxed ${theme.muted}`}>{preset.description}</p>
            </div>

            <div className={`space-y-3 rounded-xl border p-3 ${theme.cardSoft}`}>
              <div className="flex items-center justify-between gap-2">
                <p className={`text-[8px] font-black uppercase tracking-widest ${theme.faint}`}>Publicación comunitaria</p>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={onManageAlbums} className={`rounded-md border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${theme.buttonPrimary}`}>Gestionar álbumes</button>
                  <button type="button" onClick={() => void onRefreshAlbums()} className={`rounded-md border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${theme.button}`}>Actualizar</button>
                </div>
              </div>
              <Field label="Álbum" theme={theme} hint="Sin álbum queda como “Álbum no declarado”. Los álbumes se crean y configuran en la pestaña ÁLBUMES.">
                <select
                  value={project.albumId ?? ''}
                  onChange={(event) => onUpdateProject({ albumId: event.target.value || null })}
                  className={`${inputBase} ${theme.input}`}
                >
                  <option value="">Álbum no declarado</option>
                  {project.albumId && !albums.some((album) => album.id === project.albumId) && (
                    <option value={project.albumId}>Álbum actual</option>
                  )}
                  {albums.filter((album) => album.can_add || album.id === project.albumId).map((album) => (
                    <option key={album.id} value={album.id}>{album.name} · {albumVisibilityMeta(album.visibility).short}</option>
                  ))}
                </select>
              </Field>
              <Field label="Audio propio (opcional)" theme={theme} hint="MP3, OGG, OPUS, WAV, M4A o AAC · máximo 25 MB. Sin audio propio se usa la canción base seleccionada.">
                {project.audioUrl && (
                  <audio controls preload="metadata" src={project.audioUrl} className="mb-1.5 h-8 w-full" />
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="file"
                    accept="audio/mpeg,audio/mp3,audio/ogg,audio/opus,audio/wav,audio/x-wav,audio/mp4,audio/m4a,audio/x-m4a,audio/aac"
                    disabled={uploadingAudio}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void onUploadAudio(file);
                      event.target.value = '';
                    }}
                    className={`min-w-0 flex-1 text-[8px] ${theme.muted} file:mr-2 file:rounded-md file:border-0 file:bg-white/10 file:px-2 file:py-1 file:text-[7px] file:font-black file:uppercase file:tracking-widest`}
                  />
                  {project.audioUrl && (
                    <button type="button" onClick={() => onUpdateProject({ audioUrl: '', durationSec: track?.duration_sec ?? 0, artist: 'MuzicMania', artistLocked: true })} className={`rounded-md border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>Quitar</button>
                  )}
                </div>
                {uploadingAudio && <span className={`mt-1 block text-[8px] font-bold uppercase tracking-widest ${theme.accentText}`}>Subiendo audio…</span>}
                {Number(project.durationSec) > 0 && (
                  <span className={`mt-1 block text-[8px] font-bold uppercase tracking-widest ${theme.faint}`}>
                    Duración: {Math.floor(Number(project.durationSec) / 60)}:{String(Math.floor(Number(project.durationSec) % 60)).padStart(2, '0')}
                  </span>
                )}
              </Field>
              <Field label="Portada (opcional)" theme={theme} hint="PNG, JPG o WebP · máximo 3 MB.">
                <div className="flex items-center gap-2">
                  {(project.coverUrl || track) ? (
                    <img src={project.coverUrl || (track ? trackCover(track.id) : '')} alt="" className="h-12 w-12 shrink-0 rounded-lg border border-white/10 object-cover" />
                  ) : (
                    <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border text-[8px] ${theme.faint} ${theme.borderSoft}`}>IMG</span>
                  )}
                  <div className="min-w-0 flex-1">
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={uploadingCover}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void onUploadCover(file);
                        event.target.value = '';
                      }}
                      className={`block w-full text-[8px] ${theme.muted} file:mr-2 file:rounded-md file:border-0 file:bg-white/10 file:px-2 file:py-1 file:text-[7px] file:font-black file:uppercase file:tracking-widest`}
                    />
                    {project.coverUrl && (
                      <button type="button" onClick={() => onUpdateProject({ coverUrl: '' })} className={`mt-1 text-[7px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>Quitar portada</button>
                    )}
                    {uploadingCover && <span className={`mt-1 block text-[8px] font-bold uppercase tracking-widest ${theme.accentText}`}>Subiendo portada…</span>}
                  </div>
                </div>
              </Field>
              <Field label="Licencia *" theme={theme} hint="Solo se permite música libre o propia. No subas material con copyright (OST, rips de YouTube, etc.).">
                <input
                  type="text"
                  list="level-license-options"
                  value={project.license}
                  maxLength={120}
                  onChange={(event) => onUpdateProject({ license: event.target.value }, 'proj-license')}
                  placeholder="Ej. CC BY 4.0, CC0, Original propia"
                  className={`${inputBase} ${theme.input}`}
                />
                <datalist id="level-license-options">
                  <option value="Original propia" />
                  <option value="CC0 1.0" />
                  <option value="CC BY 4.0" />
                  <option value="CC BY-SA 4.0" />
                  <option value="CC BY-ND 4.0" />
                  <option value="Dominio público" />
                </datalist>
              </Field>
              <div className="grid grid-cols-1 gap-2">
                <Field label="URL de la fuente original (opcional)" theme={theme}>
                  <input type="url" value={project.sourceUrl} maxLength={500} onChange={(event) => onUpdateProject({ sourceUrl: event.target.value }, 'proj-source')} placeholder="https://…" className={`${inputBase} ${theme.input}`} />
                </Field>
                <Field label="URL de la licencia (opcional)" theme={theme}>
                  <input type="url" value={project.licenseUrl} maxLength={500} onChange={(event) => onUpdateProject({ licenseUrl: event.target.value }, 'proj-license-url')} placeholder="https://creativecommons.org/…" className={`${inputBase} ${theme.input}`} />
                </Field>
              </div>
            </div>

            <ContentFilterSummary policy={policy} theme={theme} />

            <div className={`rounded-xl border p-3 ${theme.cardSoft}`}>
              <p className={`text-[8px] font-black uppercase tracking-widest ${theme.faint}`}>Atajos de teclado</p>
              <div className={`mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[8px] ${theme.muted}`}>
                <kbd className="font-mono">Espacio</kbd><span>Reproducir / pausar</span>
                <kbd className="font-mono">Ctrl+Z / Ctrl+Y</kbd><span>Deshacer / rehacer</span>
                <kbd className="font-mono">Ctrl+S</kbd><span>Guardar</span>
                <kbd className="font-mono">Supr</kbd><span>Eliminar selección</span>
                <kbd className="font-mono">V</kbd><span>Herramienta seleccionar</span>
                <kbd className="font-mono">1 / 2 / 3</kbd><span>Tap / Hold / Mine</span>
                <kbd className="font-mono">K</kbd><span>Keyframe en el playhead</span>
              </div>
            </div>
            {!canOfficial && (
              <p className={`text-[8px] leading-relaxed ${theme.faint}`}>
                Los niveles oficiales requieren permisos de staff con editor oficial; tus proyectos se guardan como borradores/publicaciones de comunidad.
              </p>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
