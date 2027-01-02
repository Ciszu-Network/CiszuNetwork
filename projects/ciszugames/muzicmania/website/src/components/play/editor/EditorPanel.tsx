'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ChartNote, EditorColumnConfig, EditorElement, EditorGroup, EditorKeyframe, EditorLayer, LevelEvent, NoteTriggerEvent, NoteTriggerType } from '@/types/level';
import type { Track } from '@/data/tracks';
import {
  BACKGROUND_THEMES,
  CHARACTER_OPTIONS,
  COMPLEXITY_LIST,
  COMPLEXITY_PRESETS,
  EASING_OPTIONS,
  ELEMENT_KIND_DEFS,
  EVENT_TYPE_DEFS,
  EVENT_TYPE_MAP,
  GAMEPLAY_GROUP_ID,
  GAMEPLAY_LAYER_ID,
  HUD_GROUP_ID,
  NOTE_TRIGGER_DEFS,
  NOTE_TRIGGER_MAP,
  makeId,
  type EditorProjectState,
} from '@/lib/editor/editorModel';
import type { PolicyScanResult } from '@/lib/contentPolicy';
import { policyCategoryLabel } from '@/lib/contentPolicy';
import { getSkinList } from '@/lib/arrowSkins';
import { clampChartSpeed, clampTrackSpeed, formatSpeedMultiplier } from '@/lib/levels/speed';
import { isValidImageUrl } from '@/lib/editor/imageUpload';
import type { EditorTheme } from './editorTheme';
import type { CommunityAlbumSummary } from '@/lib/communityTypes';
import { albumVisibilityMeta } from '@/lib/communityTypes';
import { trackCover } from '@/utils/musicAssets';
import {
  ColorField,
  Field,
  FileButton,
  NumberInput,
  SectionTitle,
  SegmentedControl,
  SelectMenu,
  type SelectOption,
} from './EditorUi';
import {
  DIFFICULTY_META,
  ELEMENT_KIND_ICON,
  EVENT_ICON,
  EditorIcon,
  type EditorIconName,
} from './EditorIcons';

export type RightPanelTab = 'inspector' | 'layers' | 'project';

interface EditorPanelProps {
  project: EditorProjectState;
  tracks: Track[];
  duration: number;
  currentTime: number;
  selectedElement: EditorElement | null;
  selectedElements?: EditorElement[];
  activeLayerId?: string | null;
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
  uploadingDisc: boolean;
  uploadingBackground: boolean;
  onUploadAudio: (file: File) => Promise<void>;
  onUploadCover: (file: File) => Promise<void>;
  onUploadDisc: (file: File) => Promise<void>;
  onUploadBackground: (file: File) => Promise<void>;
  onGenerateImageAsset: (kind: 'cover' | 'background' | 'disc') => void;
  onAutoDetectDifficulty: () => void;
  onUploadImage: (file: File) => Promise<string>;
  onOpenSongLibrary: () => void;
  onRefreshAlbums: () => Promise<void> | void;
  onManageAlbums: () => void;
  onTabChange: (tab: RightPanelTab) => void;
  onUpdateProject: (patch: Partial<EditorProjectState>, coalesceKey?: string) => void;
  onGenerateSkeleton: () => void;
  onApplyComplexity: (complexity: EditorProjectState['complexity']) => void;
  onCopyChartSlot: () => void;
  onPasteChartSlot: () => void;
  onResetChartSlot: () => void;
  hasChartSlotClipboard: boolean;
  onUpdateElement: (id: string, patch: Partial<EditorElement>, coalesceKey?: string) => void;
  onDeleteElement: (id: string) => void;
  onDuplicateElement: (id: string) => void;
  onMoveLayer: (id: string, direction: 1 | -1) => void;
  onSelectElement: (id: string | null, additive?: boolean) => void;
  onSelectLayer?: (id: string | null) => void;
  onGroupSelection?: () => void;
  onUngroupSelection?: () => void;
  onBooleanSelection?: (op: 'union' | 'subtract' | 'intersect') => void;
  onDeleteSelected?: () => void;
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
  onExplodeText?: (element: EditorElement) => void;
}

const inputBase = 'w-full rounded-lg border px-2.5 py-1.5 text-[10px] font-bold outline-none transition';

const TABS: Array<{ id: RightPanelTab; label: string; icon: EditorIconName }> = [
  { id: 'inspector', label: 'Inspector', icon: 'sliders' },
  { id: 'layers', label: 'Capas', icon: 'layers' },
  { id: 'project', label: 'Proyecto', icon: 'project' },
];

const LANE_OPTIONS: Array<SelectOption<string>> = [
  { value: '0', label: 'Carril 0 · ←', icon: 'arrow', color: '#ff33cc' },
  { value: '1', label: 'Carril 1 · ↓', icon: 'arrow', color: '#68cfff' },
  { value: '2', label: 'Carril 2 · ↑', icon: 'arrow', color: '#b400ff' },
  { value: '3', label: 'Carril 3 · →', icon: 'arrow', color: '#59b4ff' },
];

const NOTE_TYPE_OPTIONS: Array<SelectOption<'tap' | 'hold' | 'mine'>> = [
  { value: 'tap', label: 'Tap', description: 'Nota normal', icon: 'arrow', color: '#22d3ee' },
  { value: 'hold', label: 'Hold', description: 'Nota mantenida', icon: 'hold', color: '#facc15' },
  { value: 'mine', label: 'Mine', description: 'Mina a evitar', icon: 'mine', color: '#ff2244' },
];

const LICENSE_PRESETS = ['Original propia', 'CC0 1.0', 'CC BY 4.0', 'CC BY-SA 4.0', 'CC BY-ND 4.0', 'Dominio público'];

const SHADER_OPTIONS = ['neon', 'bloom', 'retro', 'scanlines', 'glitch'];
const PARTICLE_OPTIONS = ['aurora', 'confetti', 'ember', 'frost', 'galaxy', 'toxic', 'prism', 'void'];

const SHADER_LABELS: Record<string, string> = {
  neon: 'Neón', bloom: 'Bloom', retro: 'Retro', scanlines: 'Scanlines', glitch: 'Glitch',
};
const PARTICLE_LABELS: Record<string, string> = {
  aurora: 'Aurora', confetti: 'Confeti', ember: 'Brasas', frost: 'Escarcha', galaxy: 'Galaxia', toxic: 'Tóxico', prism: 'Prisma', void: 'Vacío',
};

function AudioPreviewButton({ src, theme }: { src: string; theme: EditorTheme }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    return () => {
      const audio = audioRef.current;
      if (audio) { try { audio.pause(); } catch { /* noop */ } }
    };
  }, []);
  useEffect(() => {
    setPlaying(false);
    const audio = audioRef.current;
    if (audio) { try { audio.pause(); audio.currentTime = 0; } catch { /* noop */ } }
  }, [src]);
  const toggle = () => {
    let audio = audioRef.current;
    if (!audio) {
      audio = new Audio(src);
      audioRef.current = audio;
      audio.addEventListener('ended', () => setPlaying(false));
      audio.addEventListener('pause', () => setPlaying(false));
    }
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      void audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  };
  return (
    <button
      type="button"
      onClick={toggle}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${theme.button}`}
    >
      <EditorIcon name={playing ? 'pause' : 'play'} size={10} />
      {playing ? 'Pausar audio' : 'Escuchar audio'}
    </button>
  );
}

function ImageSourceField({
  label,
  icon,
  value,
  onChange,
  onUpload,
  theme,
  hint,
  previewClass = 'h-20 w-28',
  allowUrl = true,
}: {
  label: string;
  icon?: EditorIconName;
  value: string;
  onChange: (value: string) => void;
  onUpload?: (file: File) => Promise<void>;
  theme: EditorTheme;
  hint?: string;
  previewClass?: string;
  allowUrl?: boolean;
}) {
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [urlDraft, setUrlDraft] = useState(value);
  const urlValid = isValidImageUrl(urlDraft);

  useEffect(() => { setUrlDraft(value); setPreviewFailed(false); }, [value]);

  const commitUrl = () => {
    if (!urlValid) {
      setError('La URL debe comenzar por https:// o ser una ruta local (/…).');
      return;
    }
    setError('');
    onChange(urlDraft.trim());
  };

  const handleFile = async (file: File) => {
    if (!onUpload) return;
    setError('');
    setUploading(true);
    try {
      await onUpload(file);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo subir la imagen.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <SectionTitle icon={icon ?? 'image'} title={label} theme={theme} hint={hint} />
      <div className="flex items-start gap-2.5">
        <div className={`relative ${previewClass} shrink-0 overflow-hidden rounded-xl border ${theme.borderSoft} bg-black/40`}>
          {value && !previewFailed ? (
            <img
              src={value}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
              onError={() => setPreviewFailed(true)}
            />
          ) : (
            <span className={`grid h-full w-full place-items-center ${theme.faint}`}>
              <EditorIcon name={previewFailed ? 'warning' : icon ?? 'image'} size={20} />
            </span>
          )}
          {uploading && (
            <span className="absolute inset-0 grid place-items-center bg-black/65 text-[7px] font-black uppercase tracking-widest text-cyan-200">
              Subiendo…
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {onUpload && (
              <FileButton accept="image/*" onFile={(file) => void handleFile(file)} theme={theme} disabled={uploading} variant="primary">
                <EditorIcon name="upload" size={11} /> {uploading ? 'Subiendo…' : 'Subir archivo'}
              </FileButton>
            )}
            {value && (
              <button
                type="button"
                onClick={() => { onChange(''); setUrlDraft(''); setError(''); }}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.buttonDanger}`}
              >
                <EditorIcon name="trash" size={11} /> Quitar
              </button>
            )}
            <span className={`text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>Cualquier formato de imagen</span>
          </div>
          {allowUrl && (
            <div className="flex items-center gap-1">
              <div className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border px-2 ${urlValid ? theme.input : 'border-rose-400/60 bg-rose-500/5'}`}>
                <EditorIcon name="external" size={10} className="shrink-0 opacity-45" />
                <input
                  type="text"
                  value={urlDraft}
                  onChange={(event) => setUrlDraft(event.target.value)}
                  onBlur={commitUrl}
                  onKeyDown={(event) => { if (event.key === 'Enter') commitUrl(); }}
                  placeholder="https://… o /ruta"
                  className="min-w-0 flex-1 bg-transparent py-1.5 text-[9px] font-bold outline-none placeholder:opacity-35"
                />
                {urlDraft.trim() !== value && (
                  <button type="button" onClick={commitUrl} className={`rounded border px-1.5 py-0.5 text-[7px] font-black uppercase ${theme.button}`}>Aplicar</button>
                )}
              </div>
            </div>
          )}
          {!urlValid && <p className="text-[8px] font-bold text-rose-400">URL inválida: usa https:// o una ruta local.</p>}
          {previewFailed && <p className="text-[8px] font-bold text-amber-400">No se pudo cargar la vista previa de la imagen.</p>}
          {error && <p className="text-[8px] font-bold text-rose-400">{error}</p>}
        </div>
      </div>
    </div>
  );
}

function TriggerEditor({
  title,
  triggers,
  onChange,
  theme,
  accent,
  icon,
  project,
}: {
  title: string;
  triggers: NoteTriggerEvent[];
  onChange: (next: NoteTriggerEvent[]) => void;
  theme: EditorTheme;
  accent: string;
  icon: EditorIconName;
  project: EditorProjectState;
}) {
  const add = () => onChange([...triggers, { type: 'pulse', data: 1, duration: 0.35 }]);
  const update = (index: number, patch: Partial<NoteTriggerEvent>) => {
    onChange(triggers.map((entry, i) => {
      if (i !== index) return entry;
      const next = { ...entry, ...patch };
      for (const key of Object.keys(patch) as Array<keyof NoteTriggerEvent>) {
        if (patch[key] === undefined) delete next[key];
      }
      return next;
    }));
  };
  const remove = (index: number) => onChange(triggers.filter((_, i) => i !== index));
  const typeOptions: Array<SelectOption<NoteTriggerType>> = NOTE_TRIGGER_DEFS.map((def) => ({
    value: def.type,
    label: def.label,
    icon: EVENT_ICON[def.type as keyof typeof EVENT_ICON] ?? 'sparkles',
    color: EVENT_TYPE_MAP[def.type as keyof typeof EVENT_TYPE_MAP]?.color ?? '#22d3ee',
  }));
  return (
    <div className={`rounded-xl border p-2.5 ${theme.cardSoft}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest" style={{ color: accent }}>
          <EditorIcon name={icon} size={12} /> {title} ({triggers.length})
        </span>
        <button type="button" onClick={add} className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.button}`}>
          <EditorIcon name="plus" size={10} /> Añadir
        </button>
      </div>
      {triggers.length === 0 && (
        <p className={`text-[8px] leading-relaxed ${theme.faint}`}>
          Sin efectos. Añade uno para que se dispare exactamente al {title.toLowerCase().includes('acierto') ? 'pulsar' : 'fallar'} esta flecha.
        </p>
      )}
      <div className="space-y-2">
        {triggers.map((trigger, index) => {
          const def = NOTE_TRIGGER_MAP[trigger.type] ?? NOTE_TRIGGER_DEFS[0];
          const numeric = ['pulse', 'bounce', 'camera_shake', 'camera_zoom', 'combo_bonus'].includes(trigger.type);
          return (
            <div key={index} className={`space-y-1.5 rounded-lg border p-2 ${theme.borderSoft}`}>
              <div className="flex items-center gap-1">
                <SelectMenu
                  value={trigger.type}
                  options={typeOptions}
                  onChange={(nextType) => {
                    const nextDef = NOTE_TRIGGER_MAP[nextType] ?? NOTE_TRIGGER_DEFS[0];
                    update(index, {
                      type: nextType,
                      data: nextDef.defaultData,
                      duration: nextDef.defaultDuration,
                      intensity: undefined,
                      target: undefined,
                      fadeIn: nextType === 'background_change' ? 0.6 : undefined,
                      fadeOut: nextType === 'background_change' ? 0.6 : undefined,
                      guide: undefined,
                      magnitude: undefined,
                      scope: undefined,
                    });
                  }}
                  theme={theme}
                  className="flex-1"
                  compact
                  ariaLabel="Tipo de efecto"
                />
                <button type="button" onClick={() => remove(index)} aria-label="Eliminar efecto" className={`grid h-7 w-7 place-items-center rounded-md border ${theme.buttonDanger}`}>
                  <EditorIcon name="trash" size={11} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {numeric ? (
                  <Field label={trigger.type === 'camera_zoom' ? 'Zoom' : trigger.type === 'camera_shake' ? 'Fuerza' : 'Intensidad'} theme={theme}>
                    <NumberInput
                      step={trigger.type === 'camera_zoom' ? 0.01 : 0.1}
                      value={Number(trigger.intensity ?? trigger.data ?? def.defaultData ?? 1)}
                      onChange={(value) => update(index, { intensity: value, data: value })}
                      theme={theme}
                    />
                  </Field>
                ) : trigger.type === 'flash' ? (
                  <Field label="Color" theme={theme}>
                    <ColorField value={String(trigger.data ?? def.defaultData ?? '#ffffff')} onChange={(value) => update(index, { data: value })} theme={theme} />
                  </Field>
                ) : trigger.type === 'particle_effect' ? (
                  <Field label="Partículas" theme={theme}>
                    <SelectMenu
                      value={String(trigger.data ?? def.defaultData ?? 'aurora')}
                      options={PARTICLE_OPTIONS.map((name) => ({ value: name, label: PARTICLE_LABELS[name] ?? name, icon: 'particles', color: '#facc15' }))}
                      onChange={(value) => update(index, { data: value })}
                      theme={theme}
                      compact
                    />
                  </Field>
                ) : trigger.type === 'shader' ? (
                  <Field label="Shader" theme={theme}>
                    <SelectMenu
                      value={String(trigger.data ?? def.defaultData ?? 'neon')}
                      options={SHADER_OPTIONS.map((name) => ({ value: name, label: SHADER_LABELS[name] ?? name, icon: 'shader', color: '#818cf8' }))}
                      onChange={(value) => update(index, { data: value })}
                      theme={theme}
                      compact
                    />
                  </Field>
                ) : trigger.type === 'character_change' ? (
                  <Field label="Personaje" theme={theme}>
                    <SelectMenu
                      value={String(trigger.target ?? trigger.data ?? 'Neon Dancer')}
                      options={CHARACTER_OPTIONS.map((entry) => ({ value: entry.id, label: entry.label, icon: 'person', color: entry.color, description: entry.description }))}
                      onChange={(value) => update(index, { data: value, target: undefined })}
                      theme={theme}
                      compact
                    />
                  </Field>
                ) : trigger.type === 'background_change' ? (
                  <Field label="Fondo" theme={theme}>
                    <div className="space-y-1">
                      <SelectMenu
                        value={String(trigger.data ?? trigger.target ?? 'aurora')}
                        options={[
                          ...BACKGROUND_THEMES.map((entry) => ({ value: entry.id, label: entry.label, icon: 'background', color: entry.from, description: 'Tema de escenario' })),
                          ...(BACKGROUND_THEMES.some((entry) => entry.id === String(trigger.data ?? trigger.target)) ? [] : [{ value: String(trigger.data ?? trigger.target ?? '#0b1026'), label: String(trigger.data ?? trigger.target ?? '#0b1026'), icon: 'palette' as EditorIconName, color: '#fb923c' }]),
                        ]}
                        onChange={(value) => update(index, { data: value, target: undefined })}
                        theme={theme}
                        compact
                      />
                      <input
                        type="text"
                        value={String(trigger.data ?? trigger.target ?? '')}
                        onChange={(event) => update(index, { data: event.target.value, target: undefined })}
                        placeholder="#hex o tema"
                        className={`w-full rounded-lg border px-2 py-1 text-[8px] font-bold outline-none ${theme.input}`}
                      />
                    </div>
                  </Field>
                ) : (
                  <Field label="Valor" theme={theme}>
                    <input
                      type="text"
                      value={String(trigger.data ?? trigger.target ?? def.defaultData ?? '')}
                      onChange={(event) => update(index, { data: event.target.value, target: undefined })}
                      placeholder="Valor"
                      className={`${inputBase} ${theme.input}`}
                    />
                  </Field>
                )}
                <Field label="Duración" theme={theme}>
                  <NumberInput
                    min={0}
                    max={30}
                    step={0.05}
                    value={Number(trigger.duration ?? 0)}
                    onChange={(value) => update(index, { duration: value })}
                    suffix="s"
                    theme={theme}
                  />
                </Field>
                {(trigger.type === 'pulse' || trigger.type === 'bounce' || trigger.type === 'flash') && (
                  <>
                    <Field label="Afecta a (legacy)" theme={theme}>
                      <SelectMenu
                        value={trigger.target ?? 'all'}
                        options={[
                          { value: 'all', label: 'Todo el juego', icon: 'layers', color: '#22d3ee' },
                          { value: 'background', label: 'Fondo', icon: 'background', color: '#fb923c' },
                          { value: 'arrows', label: 'Flechas / notas', icon: 'arrows', color: '#a855f7' },
                        ]}
                        onChange={(value) => update(index, { target: value })}
                        theme={theme}
                        compact
                      />
                    </Field>
                    <Field label="Guía" theme={theme}>
                      <SelectMenu
                        value={trigger.guide ?? 'musical'}
                        options={[
                          { value: 'musical', label: 'Musical', icon: 'bpm', color: '#e879f9' },
                          { value: 'generative', label: 'Generativa', icon: 'sparkles', color: '#22d3ee' },
                          { value: 'pattern', label: 'Patrón', icon: 'wave', color: '#fbbf24' },
                        ]}
                        onChange={(value) => update(index, { guide: value as NonNullable<NoteTriggerEvent['guide']> })}
                        theme={theme}
                        compact
                      />
                    </Field>
                    <Field label="Magnitud" theme={theme}>
                      <NumberInput value={Number(trigger.magnitude ?? 0)} min={0} max={5} step={0.05} theme={theme} onChange={(value) => update(index, { magnitude: Math.max(0, value) })} />
                    </Field>
                    <div className={`col-span-2 space-y-1 rounded-lg border p-1.5 ${theme.borderSoft}`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-[6px] font-black uppercase tracking-widest ${theme.faint}`}>Alcance</span>
                        <button
                          type="button"
                          onClick={() => update(index, { scope: undefined, target: 'all' })}
                          className={`rounded border px-1.5 py-0.5 text-[6px] font-black uppercase ${theme.button}`}
                        >
                          Todo (sin HUD)
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {([
                          ['background', 'Fondo'],
                          ['arrows', 'Flechas'],
                          ['hud', 'HUD / GUI'],
                        ] as const).map(([key, label]) => {
                          const active = Boolean(trigger.scope?.[key]);
                          return (
                            <button
                              key={key}
                              type="button"
                              onClick={() => update(index, { scope: { ...(trigger.scope ?? {}), [key]: active ? undefined : true } })}
                              className={`rounded border px-1.5 py-0.5 text-[6px] font-black uppercase ${active ? 'border-cyan-300/60 bg-cyan-400/20 text-cyan-100' : theme.chip}`}
                            >
                              {label}
                            </button>
                          );
                        })}
                        {[0, 1, 2, 3].map((lane) => {
                          const active = Boolean(trigger.scope?.columns?.includes(lane));
                          return (
                            <button
                              key={`lane-${lane}`}
                              type="button"
                              onClick={() => {
                                const current = Array.isArray(trigger.scope?.columns) ? trigger.scope!.columns! : [];
                                const next = current.includes(lane) ? current.filter((entry) => entry !== lane) : [...current, lane];
                                update(index, { scope: { ...(trigger.scope ?? {}), columns: next.length > 0 ? next : undefined } });
                              }}
                              className={`rounded border px-1.5 py-0.5 text-[6px] font-black uppercase ${active ? 'border-fuchsia-300/60 bg-fuchsia-400/20 text-fuchsia-100' : theme.chip}`}
                            >
                              C{lane + 1}
                            </button>
                          );
                        })}
                      </div>
                      <details className="text-[6px]">
                        <summary className={`cursor-pointer font-black uppercase tracking-widest ${theme.faint}`}>Grupos, capas y elementos</summary>
                        <div className="mt-1 max-h-28 space-y-1 overflow-y-auto">
                          {([
                            ['groups', 'Grupos', project.scene.groups.filter((group) => !group.root).map((group) => [group.id, group.name] as const)],
                            ['layers', 'Capas', project.scene.layers.filter((layer) => layer.kind === 'graphics' || layer.kind === 'vector' || layer.kind === 'raster').map((layer) => [layer.id, layer.name] as const)],
                            ['elements', 'Elementos', project.elements.slice(0, 30).map((element) => [element.id, element.name] as const)],
                          ] as const).map(([key, label, entries]) => (
                            <div key={key} className="flex flex-wrap items-center gap-1">
                              <span className={`mr-1 font-black uppercase ${theme.faint}`}>{label}:</span>
                              {entries.length === 0 ? <span className={theme.faint}>—</span> : entries.map(([entryId, name]) => {
                                const active = Boolean((trigger.scope?.[key] as Array<string> | undefined)?.includes(entryId));
                                return (
                                  <button
                                    key={entryId}
                                    type="button"
                                    onClick={() => {
                                      const current = Array.isArray(trigger.scope?.[key]) ? (trigger.scope![key] as string[]) : [];
                                      const next = current.includes(entryId) ? current.filter((entry) => entry !== entryId) : [...current, entryId];
                                      update(index, { scope: { ...(trigger.scope ?? {}), [key]: next.length > 0 ? next : undefined } });
                                    }}
                                    className={`rounded border px-1 py-0.5 text-[5px] font-black uppercase ${active ? 'border-cyan-300/60 bg-cyan-400/20 text-cyan-100' : theme.chip}`}
                                  >
                                    {name}
                                  </button>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      </details>
                    </div>
                  </>
                )}
                {trigger.type === 'background_change' && (
                  <>
                    <Field label="Fade in" theme={theme}>
                      <NumberInput
                        min={0}
                        max={10}
                        step={0.05}
                        value={Number(trigger.fadeIn ?? 0.6)}
                        onChange={(value) => update(index, { fadeIn: Math.max(0, Math.min(10, value)) })}
                        suffix="s"
                        theme={theme}
                      />
                    </Field>
                    <Field label="Fade out" theme={theme}>
                      <NumberInput
                        min={0}
                        max={10}
                        step={0.05}
                        value={Number(trigger.fadeOut ?? 0.6)}
                        onChange={(value) => update(index, { fadeOut: Math.max(0, Math.min(10, value)) })}
                        suffix="s"
                        theme={theme}
                      />
                    </Field>
                  </>
                )}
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
  const easingOptions: Array<SelectOption<NonNullable<EditorKeyframe['easing']>>> = EASING_OPTIONS.map((option) => ({
    value: option.id,
    label: option.label,
    icon: 'wave',
  }));
  return (
    <div className={`space-y-2 rounded-xl border p-2.5 ${theme.cardSoft}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest ${theme.accentText}`}>
          <EditorIcon name="keyframe" size={11} /> Keyframe #{index + 1}
        </span>
        <button type="button" onClick={onDelete} className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>
          <EditorIcon name="trash" size={10} /> Eliminar
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Tiempo" icon="clock" theme={theme}>
          <NumberInput value={frame.time} min={0} step={0.01} suffix="s" theme={theme} onChange={(value) => onUpdate({ time: Math.max(0, value) })} />
        </Field>
        <Field label="Easing" icon="wave" theme={theme}>
          <SelectMenu
            value={(frame.easing ?? 'linear') as NonNullable<EditorKeyframe['easing']>}
            options={easingOptions}
            onChange={(value) => onUpdate({ easing: value })}
            theme={theme}
          />
        </Field>
        <Field label="X" icon="move" theme={theme}>
          <NumberInput value={Number(frame.x ?? element.x)} theme={theme} onChange={(value) => onUpdate({ x: value })} />
        </Field>
        <Field label="Y" icon="move" theme={theme}>
          <NumberInput value={Number(frame.y ?? element.y)} theme={theme} onChange={(value) => onUpdate({ y: value })} />
        </Field>
        <Field label="Escala" icon="maximize" theme={theme}>
          <NumberInput value={Number(frame.scale ?? element.scale)} step={0.05} min={0.05} theme={theme} onChange={(value) => onUpdate({ scale: Math.max(0.05, value) })} />
        </Field>
        <Field label="Rotación" icon="refresh" theme={theme}>
          <NumberInput value={Number(frame.rotation ?? element.rotation)} suffix="°" theme={theme} onChange={(value) => onUpdate({ rotation: value })} />
        </Field>
        <Field label="Opacidad" icon="eye" theme={theme}>
          <NumberInput value={Number(frame.opacity ?? element.opacity)} min={0} max={1} step={0.05} theme={theme} onChange={(value) => onUpdate({ opacity: Math.max(0, Math.min(1, value)) })} />
        </Field>
        <Field label="Color" icon="palette" theme={theme}>
          <ColorField value={String(frame.color ?? element.color ?? '#22d3ee')} onChange={(value) => onUpdate({ color: value })} theme={theme} />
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
        <p className={`inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest ${policy.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
          <EditorIcon name={policy.ok ? 'check' : 'warning'} size={12} />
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
              <p className="mt-1 text-[8px] font-bold text-rose-400">{issue.categories.map(policyCategoryLabel).join(' · ')}</p>
              <p className={`text-[8px] ${theme.faint}`}>Coincidencias: {issue.terms.join(', ')}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ────────────────────────────── Inspector tab ────────────────────────────── */

function NoteInspector({
  selectedNote,
  project,
  theme,
  onUpdateNote,
  onDeleteNote,
}: {
  selectedNote: { note: ChartNote; index: number };
  project: EditorProjectState;
  theme: EditorTheme;
  onUpdateNote: EditorPanelProps['onUpdateNote'];
  onDeleteNote: EditorPanelProps['onDeleteNote'];
}) {
  const note = selectedNote.note;
  const index = selectedNote.index;
  const skinOptions: SelectOption<string>[] = [
    { value: '', label: 'Skin global / eventos', icon: 'skin' },
    ...getSkinList().map((skin) => ({ value: skin.id, label: skin.name, icon: 'skin' as EditorIconName, description: skin.description })),
  ];
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className={`flex items-center gap-1 text-[7px] font-black uppercase tracking-[0.25em] ${theme.faint}`}>
            <EditorIcon name={note.type === 'mine' ? 'mine' : note.type === 'hold' ? 'hold' : 'arrow'} size={10} /> Inspector de flecha
          </p>
          <h3 className={`truncate font-header text-lg font-black uppercase italic ${theme.text}`}>
            {note.type.toUpperCase()} · Carril {note.lane}
          </h3>
        </div>
        <button type="button" onClick={() => onDeleteNote(index)} className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>
          <EditorIcon name="trash" size={10} /> Eliminar
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Tiempo" icon="clock" theme={theme}>
          <NumberInput value={note.time} min={0} step={0.01} suffix="s" theme={theme} onChange={(value) => onUpdateNote(index, { time: Math.max(0, value) }, `note-${index}-time`)} />
        </Field>
        <Field label="Carril" icon="arrows" theme={theme}>
          <SelectMenu
            value={String(note.lane)}
            options={LANE_OPTIONS}
            onChange={(value) => onUpdateNote(index, { lane: Number(value) }, `note-${index}-lane`)}
            theme={theme}
          />
        </Field>
        <Field label="Tipo de nota" icon="sparkles" theme={theme}>
          <SelectMenu
            value={note.type}
            options={NOTE_TYPE_OPTIONS}
            onChange={(nextType) => {
              onUpdateNote(index, {
                type: nextType,
                ...(nextType === 'hold' ? { endTime: Math.max(note.time + 0.3, note.time + (60 / Math.max(40, project.bpm)) * 2) } : { endTime: undefined }),
              }, `note-${index}-type`);
            }}
            theme={theme}
          />
        </Field>
        {note.type === 'hold' ? (
          <Field label="Fin del hold" icon="clock" theme={theme}>
            <NumberInput
              value={Number(note.endTime ?? note.time + 0.5)}
              min={note.time + 0.05}
              step={0.01}
              suffix="s"
              theme={theme}
              onChange={(value) => onUpdateNote(index, { endTime: Math.max(note.time + 0.05, value) }, `note-${index}-end`)}
            />
          </Field>
        ) : (
          <Field label="Skin específica" icon="skin" theme={theme}>
            <SelectMenu
              value={note.skin ?? ''}
              options={skinOptions}
              searchable
              onChange={(value) => onUpdateNote(index, { skin: value || undefined }, `note-${index}-skin`)}
              theme={theme}
            />
          </Field>
        )}
      </div>
      {note.type === 'hold' && (
        <Field label="Skin específica (opcional)" icon="skin" theme={theme}>
          <SelectMenu
            value={note.skin ?? ''}
            options={skinOptions}
            searchable
            onChange={(value) => onUpdateNote(index, { skin: value || undefined }, `note-${index}-skin`)}
            theme={theme}
          />
        </Field>
      )}
      <div className={`rounded-xl border p-2.5 ${theme.cardSoft}`}>
        <p className={`flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest ${theme.faint}`}>
          <EditorIcon name="sparkles" size={11} /> Eventos exactos de esta flecha
        </p>
        <p className={`mt-1 text-[8px] leading-relaxed ${theme.muted}`}>
          Configura qué ocurre exactamente cuando el jugador pulsa esta flecha a tiempo o cuando la deja pasar. Se probará en el Playtest del editor.
        </p>
      </div>
      <TriggerEditor
        title="Eventos al acertar (hit)"
        icon="check"
        accent="#34d399"
        triggers={note.hitEvents ?? []}
        theme={theme}
        project={project}
        onChange={(next) => onUpdateNote(index, { hitEvents: next.length > 0 ? next : undefined }, `note-${index}-hit`)}
      />
      <TriggerEditor
        title="Eventos al fallar (miss)"
        icon="close"
        accent="#fb7185"
        triggers={note.missEvents ?? []}
        theme={theme}
        project={project}
        onChange={(next) => onUpdateNote(index, { missEvents: next.length > 0 ? next : undefined }, `note-${index}-miss`)}
      />
    </div>
  );
}

function EventInspector({
  selectedEvent,
  theme,
  project,
  onUpdateEvent,
  onDeleteEvent,
  onUploadImage,
}: {
  selectedEvent: LevelEvent;
  theme: EditorTheme;
  project: EditorProjectState;
  onUpdateEvent: EditorPanelProps['onUpdateEvent'];
  onDeleteEvent: EditorPanelProps['onDeleteEvent'];
  onUploadImage: EditorPanelProps['onUploadImage'];
}) {
  const [bgUploading, setBgUploading] = useState(false);
  const def = EVENT_TYPE_MAP[selectedEvent.type] ?? EVENT_TYPE_DEFS[0];
  const id = selectedEvent.id ?? '';
  const typeOptions: Array<SelectOption<LevelEvent['type']>> = EVENT_TYPE_DEFS.map((entry) => ({
    value: entry.type,
    label: entry.label,
    description: entry.hint,
    icon: EVENT_ICON[entry.type],
    color: entry.color,
    badge: entry.group,
  }));
  const easingOptions: Array<SelectOption<NonNullable<LevelEvent['easing']>>> = EASING_OPTIONS.map((option) => ({
    value: option.id,
    label: option.label,
    icon: 'wave',
  }));
  const characterOptions: SelectOption<string>[] = CHARACTER_OPTIONS.map((entry) => ({
    value: entry.id,
    label: entry.label,
    description: entry.description,
    icon: 'person',
    color: entry.color,
  }));
  const backgroundOptions: SelectOption<string>[] = [
    ...BACKGROUND_THEMES.map((entry) => ({ value: entry.id, label: entry.label, description: `Tema · ${entry.from}`, icon: 'background' as EditorIconName, color: entry.from })),
    ...(BACKGROUND_THEMES.some((entry) => entry.id === String(selectedEvent.data)) || !String(selectedEvent.data)
      ? []
      : [{ value: String(selectedEvent.data), label: String(selectedEvent.data), description: 'Valor actual', icon: 'palette' as EditorIconName, color: '#fb923c' }]),
  ];
  const targetOptions: Array<SelectOption<string>> = [
    { value: 'all', label: 'Todo el juego', description: 'Flechas, fondo y escenario', icon: 'layers', color: '#22d3ee' },
    { value: 'background', label: 'Fondo', description: 'Solo el fondo del escenario', icon: 'background', color: '#fb923c' },
    { value: 'arrows', label: 'Flechas / notas', description: 'Solo flechas y notas del chart', icon: 'arrows', color: '#a855f7' },
  ];
  const skinOptions: Array<SelectOption<string>> = getSkinList().map((skin) => ({
    value: skin.id,
    label: skin.name,
    description: skin.description,
    icon: 'skin',
  }));
  const shaderOptions: Array<SelectOption<string>> = SHADER_OPTIONS.map((name) => ({ value: name, label: SHADER_LABELS[name] ?? name, icon: 'shader', color: '#818cf8' }));
  const particleOptions: Array<SelectOption<string>> = PARTICLE_OPTIONS.map((name) => ({ value: name, label: PARTICLE_LABELS[name] ?? name, icon: 'particles', color: '#facc15' }));
  const scope = selectedEvent.scope ?? {};
  const toggleScopeList = (key: 'columns' | 'groups' | 'layers' | 'elements', value: number | string) => {
    const current = Array.isArray(scope[key]) ? (scope[key] as Array<number | string>) : [];
    const next = current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value];
    onUpdateEvent(id, { scope: { ...scope, [key]: next.length > 0 ? next : undefined } }, `event-${id}-scope-${key}`);
  };
  const setScopeFlag = (key: 'background' | 'arrows' | 'hud' | 'gui', value: boolean) => {
    onUpdateEvent(id, { scope: { ...scope, [key]: value ? true : undefined } }, `event-${id}-scope-${key}`);
  };
  const updateCondition = (index: number, patch: Partial<NonNullable<LevelEvent['conditions']>[number]>) => {
    const list = Array.isArray(selectedEvent.conditions) ? selectedEvent.conditions : [];
    onUpdateEvent(id, { conditions: list.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)) }, `event-${id}-cond-${index}`);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className={`flex items-center gap-1 text-[7px] font-black uppercase tracking-[0.25em] ${theme.faint}`}>
            <EditorIcon name={EVENT_ICON[selectedEvent.type] ?? 'events'} size={10} /> Inspector de evento
          </p>
          <h3 className={`flex items-center gap-2 truncate font-header text-lg font-black uppercase italic ${theme.text}`}>
            <span style={{ color: def.color }}><EditorIcon name={EVENT_ICON[selectedEvent.type] ?? 'events'} size={17} /></span>
            {def.label}
          </h3>
        </div>
        <button type="button" onClick={() => onDeleteEvent(id)} className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>
          <EditorIcon name="trash" size={10} /> Eliminar
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Tipo de evento" icon="events" theme={theme}>
          <SelectMenu
            value={selectedEvent.type}
            options={typeOptions}
            searchable
            onChange={(nextType) => {
              const nextDef = EVENT_TYPE_MAP[nextType] ?? EVENT_TYPE_DEFS[0];
              onUpdateEvent(id, { type: nextType, data: nextDef.defaultData, duration: nextDef.defaultDuration, label: nextDef.label }, `event-${id}-type`);
            }}
            theme={theme}
          />
        </Field>
        <Field label="Tiempo" icon="clock" theme={theme}>
          <NumberInput value={selectedEvent.time} min={0} step={0.01} suffix="s" theme={theme} onChange={(value) => onUpdateEvent(id, { time: Math.max(0, value) }, `event-${id}-time`)} />
        </Field>
        {def.dataKind === 'number' && (
          <Field label="Dato / intensidad" icon="sliders" theme={theme}>
            <NumberInput
              value={Number(selectedEvent.data)}
              step={selectedEvent.type === 'camera_zoom' || selectedEvent.type === 'speed_change' || selectedEvent.type === 'track_speed_change' || selectedEvent.type === 'volume_change' ? 0.01 : 0.1}
              theme={theme}
              onChange={(value) => onUpdateEvent(id, { data: value }, `event-${id}-data`)}
            />
          </Field>
        )}
        {def.dataKind === 'color' && (
          <Field label="Color" icon="palette" theme={theme}>
            <ColorField value={String(selectedEvent.data)} onChange={(value) => onUpdateEvent(id, { data: value }, `event-${id}-data`)} theme={theme} />
          </Field>
        )}
        {def.dataKind === 'shader' && (
          <Field label="Shader" icon="shader" theme={theme}>
            <SelectMenu value={String(selectedEvent.data)} options={shaderOptions} onChange={(value) => onUpdateEvent(id, { data: value }, `event-${id}-data`)} theme={theme} />
          </Field>
        )}
        {def.dataKind === 'particle' && (
          <Field label="Partículas" icon="particles" theme={theme}>
            <SelectMenu value={String(selectedEvent.data)} options={particleOptions} onChange={(value) => onUpdateEvent(id, { data: value }, `event-${id}-data`)} theme={theme} />
          </Field>
        )}
        {def.dataKind === 'skin' && (
          <Field label="Skin de flechas" icon="skin" theme={theme}>
            <SelectMenu value={String(selectedEvent.data)} options={skinOptions} searchable onChange={(value) => onUpdateEvent(id, { data: value }, `event-${id}-data`)} theme={theme} />
          </Field>
        )}
        {def.dataKind === 'character' && (
          <Field label="Personaje" icon="person" theme={theme}>
            <SelectMenu
              value={String(selectedEvent.data || 'Neon Dancer')}
              options={characterOptions}
              searchable
              onChange={(value) => onUpdateEvent(id, { data: value }, `event-${id}-data`)}
              theme={theme}
            />
          </Field>
        )}
        {def.dataKind === 'background' && (
          <Field label="Fondo" icon="background" theme={theme}>
            <div className="space-y-1.5">
              <SelectMenu
                value={String(selectedEvent.data || 'aurora')}
                options={backgroundOptions}
                onChange={(value) => onUpdateEvent(id, { data: value }, `event-${id}-data`)}
                theme={theme}
              />
              <ColorField
                value={/^#[0-9a-fA-F]{6}$/.test(String(selectedEvent.data)) ? String(selectedEvent.data) : '#0b1026'}
                onChange={(value) => onUpdateEvent(id, { data: value }, `event-${id}-data`)}
                theme={theme}
              />
              <div className="flex items-center gap-1.5">
                <input
                  type="url"
                  value={/^https?:\/\//i.test(String(selectedEvent.data)) ? String(selectedEvent.data) : ''}
                  onChange={(event) => onUpdateEvent(id, { data: event.target.value }, `event-${id}-data`)}
                  placeholder="URL de imagen https://… (fondo personalizado)"
                  className={`${inputBase} ${theme.input} min-w-0 flex-1`}
                />
                <FileButton
                  accept="image/*"
                  theme={theme}
                  disabled={bgUploading}
                  onFile={(file) => {
                    void (async () => {
                      setBgUploading(true);
                      try {
                        const url = await onUploadImage(file);
                        onUpdateEvent(id, { data: url }, `event-${id}-data`);
                      } catch { /* el error se refleja en el inspector de imagen */ }
                      setBgUploading(false);
                    })();
                  }}
                >
                  <EditorIcon name="upload" size={11} /> {bgUploading ? '…' : 'Subir'}
                </FileButton>
              </div>
              <p className={`text-[7px] leading-relaxed ${theme.faint}`}>Elige un tema, un color o una URL/imagen subida. El motor muestra fondos con degradado, viñeta y capas de imagen.</p>
            </div>
          </Field>
        )}
        {(def.dataKind === 'text' || (def.dataKind !== 'number' && def.dataKind !== 'color' && def.dataKind !== 'shader' && def.dataKind !== 'particle' && def.dataKind !== 'skin' && def.dataKind !== 'character' && def.dataKind !== 'background')) && (
          <Field label="Dato" icon="edit" theme={theme}>
            <input
              type="text"
              value={String(selectedEvent.data)}
              onChange={(event) => onUpdateEvent(id, { data: event.target.value }, `event-${id}-data`)}
              className={`${inputBase} ${theme.input}`}
            />
          </Field>
        )}
        <Field label="Duración" icon="clock" theme={theme}>
          <NumberInput value={Number(selectedEvent.duration ?? 0)} min={0} max={60} step={0.05} suffix="s" theme={theme} onChange={(value) => onUpdateEvent(id, { duration: Math.max(0, value) }, `event-${id}-dur`)} />
        </Field>
        {(selectedEvent.type === 'pulse' || selectedEvent.type === 'bounce' || selectedEvent.type === 'flash') && (
          <>
            <Field label="Guía del efecto" icon="wave" theme={theme} hint="Musical sigue el beat; generativa crea una onda propia; patrón repite un pulso configurable.">
              <SelectMenu
                value={selectedEvent.guide ?? 'musical'}
                options={[
                  { value: 'musical', label: 'Musical (beat)', icon: 'bpm', color: '#e879f9' },
                  { value: 'generative', label: 'Generativa', icon: 'sparkles', color: '#22d3ee' },
                  { value: 'pattern', label: 'Patrón', icon: 'wave', color: '#fbbf24' },
                ]}
                onChange={(value) => onUpdateEvent(id, { guide: value as NonNullable<LevelEvent['guide']> }, `event-${id}-guide`)}
                theme={theme}
              />
            </Field>
            <Field label="Magnitud extra" icon="bounce" theme={theme}>
              <NumberInput value={Number(selectedEvent.magnitude ?? 0)} min={0} max={5} step={0.05} theme={theme} onChange={(value) => onUpdateEvent(id, { magnitude: Math.max(0, value) }, `event-${id}-mag`)} />
            </Field>
            <Field label="Afecta a (legacy)" icon="layers" theme={theme}>
              <SelectMenu
                value={selectedEvent.target ?? 'all'}
                options={targetOptions}
                onChange={(value) => onUpdateEvent(id, { target: value }, `event-${id}-target`)}
                theme={theme}
              />
            </Field>
          </>
        )}
        {(selectedEvent.type === 'pulse' || selectedEvent.type === 'bounce' || selectedEvent.type === 'flash') && (
          <div className={`col-span-2 space-y-2 rounded-xl border p-2.5 ${theme.cardSoft}`}>
            <div className="flex items-center justify-between gap-2">
              <p className={`text-[7px] font-black uppercase tracking-[0.25em] ${theme.faint}`}>Alcance configurable (casillas)</p>
              <button
                type="button"
                onClick={() => onUpdateEvent(id, { scope: undefined, target: 'all' }, `event-${id}-scope-clear`)}
                className={`rounded-lg border px-2 py-0.5 text-[6px] font-black uppercase tracking-widest ${theme.button}`}
              >
                Todo el gameplay (sin HUD)
              </button>
            </div>
            <p className={`text-[6px] leading-relaxed ${theme.faint}`}>Sin alcance específico, el HUD nunca se ve afectado. Marca HUD/GUI para incluirlo.</p>
            <div className="flex flex-wrap gap-2">
              {([
                ['background', 'Fondo'],
                ['arrows', 'Flechas'],
                ['hud', 'HUD / GUI'],
                ['gui', 'GUI'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setScopeFlag(key, !scope[key])}
                  className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${scope[key] ? 'border-cyan-300/60 bg-cyan-400/20 text-cyan-100' : theme.chip}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[0, 1, 2, 3].map((lane) => {
                const active = Boolean(scope.columns?.includes(lane));
                return (
                  <button
                    key={`col-${lane}`}
                    type="button"
                    onClick={() => toggleScopeList('columns', lane)}
                    className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${active ? 'border-fuchsia-300/60 bg-fuchsia-400/20 text-fuchsia-100' : theme.chip}`}
                  >
                    Columna {lane + 1}
                  </button>
                );
              })}
            </div>
            <div className="grid gap-1.5 sm:grid-cols-3">
              {([
                ['groups', 'Grupos', project.scene.groups.filter((group) => !group.root).map((group) => [group.id, group.name] as const)],
                ['layers', 'Capas', project.scene.layers.filter((layer) => layer.kind === 'graphics' || layer.kind === 'vector' || layer.kind === 'raster').map((layer) => [layer.id, layer.name] as const)],
                ['elements', 'Elementos', project.elements.slice(0, 30).map((element) => [element.id, element.name] as const)],
              ] as const).map(([key, label, entries]) => (
                <div key={key} className={`max-h-24 overflow-y-auto rounded-lg border p-1.5 ${theme.borderSoft}`}>
                  <p className={`mb-1 text-[6px] font-black uppercase tracking-widest ${theme.faint}`}>{label}</p>
                  {entries.length === 0 ? <p className={`text-[7px] ${theme.faint}`}>—</p> : entries.map(([entryId, name]) => {
                    const active = Boolean((scope[key] as Array<string | number> | undefined)?.includes(entryId));
                    return (
                      <button
                        key={entryId}
                        type="button"
                        onClick={() => toggleScopeList(key, entryId)}
                        className={`block w-full truncate rounded px-1.5 py-1 text-left text-[7px] font-bold ${active ? 'bg-cyan-400/20 text-cyan-100' : `${theme.muted} hover:opacity-100`}`}
                      >
                        {active ? '✓ ' : ''}{name}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
        {selectedEvent.type === 'background_change' && (
          <>
            <Field label="Fade in" icon="clock" theme={theme} hint="Velocidad de entrada del nuevo fondo (segundos).">
              <NumberInput value={Number(selectedEvent.fadeIn ?? 0.6)} min={0} max={10} step={0.05} suffix="s" theme={theme} onChange={(value) => onUpdateEvent(id, { fadeIn: Math.max(0, Math.min(10, value)) }, `event-${id}-fadein`)} />
            </Field>
            <Field label="Fade out" icon="clock" theme={theme} hint="Velocidad de salida del fondo anterior (segundos).">
              <NumberInput value={Number(selectedEvent.fadeOut ?? 0.6)} min={0} max={10} step={0.05} suffix="s" theme={theme} onChange={(value) => onUpdateEvent(id, { fadeOut: Math.max(0, Math.min(10, value)) }, `event-${id}-fadeout`)} />
            </Field>
          </>
        )}
        <Field label="Easing" icon="wave" theme={theme}>
          <SelectMenu
            value={(selectedEvent.easing ?? 'linear') as NonNullable<LevelEvent['easing']>}
            options={easingOptions}
            onChange={(value) => onUpdateEvent(id, { easing: value }, `event-${id}-easing`)}
            theme={theme}
          />
        </Field>
        <Field label="Etiqueta" icon="edit" theme={theme}>
          <input
            type="text"
            value={selectedEvent.label ?? ''}
            maxLength={120}
            onChange={(event) => onUpdateEvent(id, { label: event.target.value }, `event-${id}-label`)}
            className={`${inputBase} ${theme.input}`}
          />
        </Field>
      </div>
      <div className={`space-y-2 rounded-xl border p-2.5 ${theme.cardSoft}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-cyan-300">
            <EditorIcon name="sparkles" size={11} /> Condiciones inteligentes
          </span>
          <div className="flex items-center gap-1">
            <SelectMenu
              value={selectedEvent.conditionLogic ?? 'and'}
              options={[
                { value: 'and', label: 'Y (AND)', icon: 'check' },
                { value: 'or', label: 'O (OR)', icon: 'refresh' },
              ]}
              onChange={(value) => onUpdateEvent(id, { conditionLogic: value as 'and' | 'or' }, `event-${id}-logic`)}
              theme={theme}
              compact
              className="w-24"
            />
            <button
              type="button"
              onClick={() => {
                const list = Array.isArray(selectedEvent.conditions) ? selectedEvent.conditions : [];
                onUpdateEvent(id, { conditions: [...list, { metric: 'misses', operator: '>=', value: 10 }] }, `event-${id}-cond-add`);
              }}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.button}`}
            >
              <EditorIcon name="plus" size={9} /> Añadir
            </button>
          </div>
        </div>
        {(selectedEvent.conditions ?? []).length === 0 ? (
          <p className={`text-[7px] leading-relaxed ${theme.faint}`}>Sin condiciones: el evento se ejecuta siempre al llegar a su tiempo. Añade condiciones para pausas, fallos, aciertos, combo, vida, precisión, puntuación o tiempo.</p>
        ) : (
          <div className="space-y-1.5">
            {(selectedEvent.conditions ?? []).map((condition, index) => (
              <div key={index} className="flex flex-wrap items-center gap-1">
                <SelectMenu
                  value={condition.metric}
                  options={[
                    { value: 'pauses', label: 'Pausas', icon: 'pause' },
                    { value: 'misses', label: 'Fallos', icon: 'mine' },
                    { value: 'hits', label: 'Aciertos', icon: 'check' },
                    { value: 'combo', label: 'Combo', icon: 'bounce' },
                    { value: 'life', label: 'Vida', icon: 'heart' },
                    { value: 'accuracy', label: 'Precisión', icon: 'target' },
                    { value: 'score', label: 'Puntuación', icon: 'star' },
                    { value: 'time', label: 'Tiempo', icon: 'clock' },
                    { value: 'fail_streak', label: 'Racha fallos', icon: 'warning' },
                    { value: 'hit_streak', label: 'Racha aciertos', icon: 'flame' },
                  ]}
                  onChange={(value) => updateCondition(index, { metric: value as typeof condition.metric })}
                  theme={theme}
                  compact
                  className="w-32"
                />
                <SelectMenu
                  value={condition.operator}
                  options={(['>=', '<=', '==', '>', '<', '!='] as const).map((op) => ({ value: op, label: op }))}
                  onChange={(value) => updateCondition(index, { operator: value as typeof condition.operator })}
                  theme={theme}
                  compact
                  className="w-16"
                />
                <NumberInput value={condition.value} theme={theme} onChange={(value) => updateCondition(index, { value })} className="w-20" />
                <button
                  type="button"
                  aria-label="Quitar condición"
                  onClick={() => {
                    const list = (selectedEvent.conditions ?? []).filter((_, i) => i !== index);
                    onUpdateEvent(id, { conditions: list.length > 0 ? list : undefined }, `event-${id}-cond-del`);
                  }}
                  className={`grid h-7 w-7 place-items-center rounded-lg border ${theme.buttonDanger}`}
                >
                  <EditorIcon name="trash" size={10} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className={`rounded-xl border p-2.5 ${theme.cardSoft}`}>
        <p className={`flex items-start gap-1.5 text-[8px] leading-relaxed ${theme.muted}`}>
          <EditorIcon name="info" size={11} className="mt-0.5 shrink-0" /> {def.hint}
        </p>
        <p className={`mt-1 text-[8px] ${theme.faint}`}>ID: {id}</p>
      </div>
    </div>
  );
}

function ElementInspector({
  selectedElement,
  selectedKeyframeIndex,
  currentTime,
  theme,
  project,
  onUploadImage,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  onAddKeyframe,
  onSelectKeyframe,
  onUpdateKeyframe,
  onDeleteKeyframe,
  onExplodeText,
}: {
  selectedElement: EditorElement;
  selectedKeyframeIndex: number | null;
  currentTime: number;
  theme: EditorTheme;
  project: EditorProjectState;
  onUploadImage: (file: File) => Promise<string>;
  onUpdateElement: EditorPanelProps['onUpdateElement'];
  onDeleteElement: EditorPanelProps['onDeleteElement'];
  onDuplicateElement: EditorPanelProps['onDuplicateElement'];
  onAddKeyframe: EditorPanelProps['onAddKeyframe'];
  onSelectKeyframe: EditorPanelProps['onSelectKeyframe'];
  onUpdateKeyframe: EditorPanelProps['onUpdateKeyframe'];
  onDeleteKeyframe: EditorPanelProps['onDeleteKeyframe'];
  onExplodeText?: (element: EditorElement) => void;
}) {
  const id = selectedElement.id;
  const kindOptions: Array<SelectOption<EditorElement['kind']>> = ELEMENT_KIND_DEFS.map((def) => ({
    value: def.kind,
    label: def.label,
    icon: ELEMENT_KIND_ICON[def.kind],
    color: def.defaultColor,
  }));
  const uploadImageValue = async (file: File) => {
    const url = await onUploadImage(file);
    onUpdateElement(id, { imageUrl: url }, `el-${id}-image`);
  };
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className={`flex items-center gap-1 text-[7px] font-black uppercase tracking-[0.25em] ${theme.faint}`}>
            <EditorIcon name={ELEMENT_KIND_ICON[selectedElement.kind] ?? 'shapes'} size={10} /> Inspector de capa
          </p>
          <h3 className={`flex items-center gap-2 truncate font-header text-lg font-black uppercase italic ${theme.text}`}>
            <span style={{ color: selectedElement.color }}><EditorIcon name={ELEMENT_KIND_ICON[selectedElement.kind] ?? 'shapes'} size={17} /></span>
            {selectedElement.name}
          </h3>
        </div>
        <div className="flex shrink-0 gap-1">
          <button type="button" onClick={() => onDuplicateElement(id)} title="Duplicar" className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.button}`}>
            <EditorIcon name="copy" size={10} /> Duplicar
          </button>
          <button type="button" onClick={() => onDeleteElement(id)} title="Eliminar" className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>
            <EditorIcon name="trash" size={10} /> Eliminar
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Nombre" icon="edit" theme={theme} className={selectedElement.kind === 'image' ? 'col-span-2' : ''}>
          <input
            type="text"
            value={selectedElement.name}
            maxLength={80}
            onChange={(event) => onUpdateElement(id, { name: event.target.value }, `el-${id}-name`)}
            className={`${inputBase} ${theme.input}`}
          />
        </Field>
        {selectedElement.kind !== 'image' && (
          <Field label="Tipo" icon="shapes" theme={theme}>
            <SelectMenu
              value={selectedElement.kind}
              options={kindOptions}
              onChange={(nextKind) => {
                const def = ELEMENT_KIND_DEFS.find((entry) => entry.kind === nextKind);
                onUpdateElement(id, {
                  kind: nextKind,
                  ...(def?.defaultText !== undefined && !selectedElement.text ? { text: def.defaultText } : {}),
                }, `el-${id}-kind`);
              }}
              theme={theme}
            />
          </Field>
        )}
        {(selectedElement.kind === 'text' || selectedElement.kind === 'title') && (
          <div className="col-span-2">
            <Field label="Texto" icon="text" theme={theme}>
              <textarea
                value={selectedElement.text ?? ''}
                rows={2}
                maxLength={160}
                onChange={(event) => onUpdateElement(id, { text: event.target.value }, `el-${id}-text`)}
                className={`${inputBase} resize-none ${theme.input}`}
              />
            </Field>
          </div>
        )}
        {selectedElement.kind === 'image' && (
          <div className="col-span-2">
            <ImageSourceField
              label="Imagen de la capa"
              icon="image"
              value={selectedElement.imageUrl ?? ''}
              onChange={(value) => onUpdateElement(id, { imageUrl: value }, `el-${id}-image`)}
              onUpload={uploadImageValue}
              theme={theme}
              hint="Elige una URL https o sube cualquier archivo de imagen (PNG, JPG, WebP, GIF, SVG, AVIF…)."
              previewClass="h-20 w-28"
            />
          </div>
        )}
        <Field label="Posición X" icon="move" theme={theme}>
          <NumberInput value={selectedElement.x} step={1} theme={theme} onChange={(value) => onUpdateElement(id, { x: value }, `el-${id}-x`)} />
        </Field>
        <Field label="Posición Y" icon="move" theme={theme}>
          <NumberInput value={selectedElement.y} step={1} theme={theme} onChange={(value) => onUpdateElement(id, { y: value }, `el-${id}-y`)} />
        </Field>
        <Field label="Ancho" icon="maximize" theme={theme}>
          <NumberInput value={selectedElement.width} min={1} step={1} theme={theme} onChange={(value) => onUpdateElement(id, { width: Math.max(1, value) }, `el-${id}-w`)} />
        </Field>
        <Field label="Alto" icon="maximize" theme={theme}>
          <NumberInput value={selectedElement.height} min={1} step={1} theme={theme} onChange={(value) => onUpdateElement(id, { height: Math.max(1, value) }, `el-${id}-h`)} />
        </Field>
        <Field label="Rotación" icon="refresh" theme={theme}>
          <NumberInput value={selectedElement.rotation} step={1} suffix="°" theme={theme} onChange={(value) => onUpdateElement(id, { rotation: value }, `el-${id}-rot`)} />
        </Field>
        <Field label="Escala" icon="zoom" theme={theme}>
          <NumberInput value={selectedElement.scale} min={0.05} step={0.05} theme={theme} onChange={(value) => onUpdateElement(id, { scale: Math.max(0.05, value) }, `el-${id}-scale`)} />
        </Field>
        <Field label="Opacidad" icon="eye" theme={theme}>
          <NumberInput value={selectedElement.opacity} min={0} max={1} step={0.05} theme={theme} onChange={(value) => onUpdateElement(id, { opacity: Math.max(0, Math.min(1, value)) }, `el-${id}-opacity`)} />
        </Field>
        <Field label="Z-index (capa)" icon="layers" theme={theme}>
          <NumberInput value={selectedElement.zIndex} step={1} theme={theme} onChange={(value) => onUpdateElement(id, { zIndex: Math.round(value) }, `el-${id}-z`)} />
        </Field>
        <Field label="Color" icon="palette" theme={theme}>
          <ColorField value={selectedElement.color} onChange={(value) => onUpdateElement(id, { color: value }, `el-${id}-color`)} theme={theme} />
        </Field>
        {(selectedElement.kind === 'text' || selectedElement.kind === 'title') && (
          <Field label="Tamaño de fuente" icon="text" theme={theme}>
            <NumberInput
              value={Number(selectedElement.fontSize ?? (selectedElement.kind === 'title' ? 58 : 34))}
              min={6}
              max={300}
              step={1}
              theme={theme}
              onChange={(value) => onUpdateElement(id, { fontSize: Math.max(6, value) }, `el-${id}-font`)}
            />
          </Field>
        )}
        <Field label="Aparece en" icon="clock" theme={theme}>
          <NumberInput
            value={selectedElement.startTime}
            min={0}
            step={0.1}
            suffix="s"
            theme={theme}
            onChange={(value) => onUpdateElement(id, { startTime: Math.max(0, Math.min(selectedElement.endTime, value || 0)) }, `el-${id}-start`)}
          />
        </Field>
        <Field label="Desaparece en" icon="clock" theme={theme}>
          <NumberInput
            value={selectedElement.endTime}
            min={selectedElement.startTime}
            step={0.1}
            suffix="s"
            theme={theme}
            onChange={(value) => onUpdateElement(id, { endTime: Math.max(selectedElement.startTime, value || 0) }, `el-${id}-end`)}
          />
        </Field>
      </div>

      <div className={`space-y-2.5 rounded-xl border p-2.5 ${theme.cardSoft}`}>
        <p className={`flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest ${theme.accentText}`}>
          <EditorIcon name="shapes" size={11} /> Figura, relleno, contorno y filtros
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Lados / figura" icon="shapes" theme={theme}>
            <NumberInput
              value={Number(selectedElement.sides ?? (selectedElement.kind === 'star' ? 5 : 4))}
              min={3}
              max={64}
              step={1}
              theme={theme}
              onChange={(value) => onUpdateElement(id, { sides: Math.max(3, Math.min(64, Math.round(value))), kind: selectedElement.kind === 'rect' ? 'polygon' : selectedElement.kind }, `el-${id}-sides`)}
            />
          </Field>
          <Field label="Grosor del contorno" icon="sliders" theme={theme}>
            <NumberInput
              value={Number(selectedElement.strokeWidth ?? 3)}
              min={0}
              max={100}
              step={0.5}
              theme={theme}
              onChange={(value) => onUpdateElement(id, { strokeWidth: Math.max(0, value) }, `el-${id}-stroke-width`)}
            />
          </Field>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onUpdateElement(id, { fillEnabled: selectedElement.fillEnabled === false }, `el-${id}-fill-toggle`)}
            className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${selectedElement.fillEnabled !== false ? 'border-cyan-300/60 bg-cyan-400/20 text-cyan-100' : theme.chip}`}
          >
            Relleno {selectedElement.fillEnabled !== false ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => onUpdateElement(id, { strokeEnabled: selectedElement.strokeEnabled !== true, stroke: selectedElement.stroke || selectedElement.color }, `el-${id}-stroke-toggle`)}
            className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${selectedElement.strokeEnabled === true ? 'border-fuchsia-300/60 bg-fuchsia-400/20 text-fuchsia-100' : theme.chip}`}
          >
            Contorno {selectedElement.strokeEnabled === true ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => onUpdateElement(id, { vector: !selectedElement.vector }, `el-${id}-vector`)}
            className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${selectedElement.vector ? 'border-emerald-300/60 bg-emerald-400/20 text-emerald-100' : theme.chip}`}
          >
            {selectedElement.vector ? 'Vectorial' : 'Raster'}
          </button>
          <button
            type="button"
            onClick={() => onUpdateElement(id, { mask: !selectedElement.mask }, `el-${id}-mask`)}
            className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${selectedElement.mask ? 'border-amber-300/60 bg-amber-400/20 text-amber-100' : theme.chip}`}
          >
            Máscara {selectedElement.mask ? 'ON' : 'OFF'}
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Color de relleno" icon="palette" theme={theme}>
            <ColorField value={selectedElement.color} onChange={(value) => onUpdateElement(id, { color: value }, `el-${id}-fill-color`)} theme={theme} />
          </Field>
          <Field label="Color de contorno" icon="palette" theme={theme}>
            <ColorField value={selectedElement.stroke || selectedElement.color} onChange={(value) => onUpdateElement(id, { stroke: value, strokeEnabled: true }, `el-${id}-stroke-color`)} theme={theme} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Grupo contenedor" icon="layers" theme={theme}>
            <SelectMenu
              value={selectedElement.groupId ?? ''}
              options={[
                { value: '', label: 'Sin grupo', icon: 'layers' },
                ...project.scene.groups.map((group) => ({ value: group.id, label: group.name, icon: 'layers' as EditorIconName })),
              ]}
              onChange={(value) => onUpdateElement(id, { groupId: value || null }, `el-${id}-group`)}
              theme={theme}
            />
          </Field>
          <Field label="Capa" icon="layers" theme={theme}>
            <SelectMenu
              value={selectedElement.layerId ?? ''}
              options={[
                { value: '', label: 'Capa gráfica por defecto', icon: 'layers' },
                ...project.scene.layers.map((layer) => ({ value: layer.id, label: layer.name, icon: 'layers' as EditorIconName })),
              ]}
              onChange={(value) => onUpdateElement(id, { layerId: value || null }, `el-${id}-layer`)}
              theme={theme}
            />
          </Field>
          <Field label="Modo de fusión" icon="shader" theme={theme}>
            <SelectMenu
              value={selectedElement.blendMode ?? 'source-over'}
              options={['source-over', 'multiply', 'screen', 'overlay', 'lighter', 'difference', 'hard-light', 'soft-light'].map((mode) => ({ value: mode, label: mode, icon: 'shader' as EditorIconName }))}
              onChange={(value) => onUpdateElement(id, { blendMode: value === 'source-over' ? undefined : value }, `el-${id}-blend`)}
              theme={theme}
            />
          </Field>
          <Field label="Desenfoque (blur)" icon="sparkles" theme={theme}>
            <NumberInput value={Number(selectedElement.filters?.blur ?? 0)} min={0} max={50} step={0.5} theme={theme} onChange={(value) => onUpdateElement(id, { filters: { ...(selectedElement.filters ?? {}), blur: value } }, `el-${id}-f-blur`)} />
          </Field>
          <Field label="Brillo" icon="sun" theme={theme}>
            <NumberInput value={Number(selectedElement.filters?.brightness ?? 1)} min={0} max={4} step={0.05} theme={theme} onChange={(value) => onUpdateElement(id, { filters: { ...(selectedElement.filters ?? {}), brightness: value } }, `el-${id}-f-bright`)} />
          </Field>
          <Field label="Contraste" icon="sliders" theme={theme}>
            <NumberInput value={Number(selectedElement.filters?.contrast ?? 1)} min={0} max={4} step={0.05} theme={theme} onChange={(value) => onUpdateElement(id, { filters: { ...(selectedElement.filters ?? {}), contrast: value } }, `el-${id}-f-contrast`)} />
          </Field>
          <Field label="Saturación" icon="palette" theme={theme}>
            <NumberInput value={Number(selectedElement.filters?.saturate ?? 1)} min={0} max={4} step={0.05} theme={theme} onChange={(value) => onUpdateElement(id, { filters: { ...(selectedElement.filters ?? {}), saturate: value } }, `el-${id}-f-saturate`)} />
          </Field>
          <Field label="Tonos (hue)" icon="palette" theme={theme}>
            <NumberInput value={Number(selectedElement.filters?.hueRotate ?? 0)} min={-360} max={360} step={1} suffix="°" theme={theme} onChange={(value) => onUpdateElement(id, { filters: { ...(selectedElement.filters ?? {}), hueRotate: value } }, `el-${id}-f-hue`)} />
          </Field>
        </div>
        {(selectedElement.kind === 'text' || selectedElement.kind === 'title') && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <Field label="Tipografía" icon="text" theme={theme}>
                <input
                  type="text"
                  list="editor-font-families"
                  value={selectedElement.fontFamily ?? 'Rajdhani'}
                  maxLength={80}
                  onChange={(event) => onUpdateElement(id, { fontFamily: event.target.value }, `el-${id}-font-family`)}
                  className={`${inputBase} ${theme.input}`}
                />
                <datalist id="editor-font-families">
                  <option value="Rajdhani" />
                  <option value="Exo 2" />
                  <option value="Orbitron" />
                  <option value="Arial" />
                  <option value="Georgia" />
                  <option value="Courier New" />
                  <option value="Impact" />
                  <option value="Trebuchet MS" />
                </datalist>
              </Field>
              <Field label="Espaciado de letras" icon="text" theme={theme}>
                <NumberInput value={Number(selectedElement.letterSpacing ?? 0)} min={-20} max={50} step={0.5} theme={theme} onChange={(value) => onUpdateElement(id, { letterSpacing: value }, `el-${id}-letter-spacing`)} />
              </Field>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => onUpdateElement(id, { fontWeight: (selectedElement.fontWeight ?? 700) >= 800 ? 500 : 800 }, `el-${id}-bold`)} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase ${(selectedElement.fontWeight ?? 700) >= 800 ? theme.activeChip : theme.chip}`}>Negrita</button>
              <button type="button" onClick={() => onUpdateElement(id, { fontStyle: selectedElement.fontStyle === 'italic' ? 'normal' : 'italic' }, `el-${id}-italic`)} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase ${selectedElement.fontStyle === 'italic' ? theme.activeChip : theme.chip}`}>Cursiva</button>
              <button type="button" onClick={() => onUpdateElement(id, { underline: !selectedElement.underline }, `el-${id}-underline`)} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase ${selectedElement.underline ? theme.activeChip : theme.chip}`}>Subrayado</button>
              {onExplodeText && (
                <button type="button" onClick={() => onExplodeText(selectedElement)} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.button}`}>
                  Convertir letras en grupo
                </button>
              )}
            </div>
          </div>
        )}
        {Array.isArray(selectedElement.points) && selectedElement.points.length > 0 && (
          <p className={`text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>
            Vector · {selectedElement.points.length} punto(s) · usa la pluma para añadir o el pincel para pintar.
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onUpdateElement(id, { visible: !selectedElement.visible })}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${selectedElement.visible ? theme.activeChip : theme.chip}`}
        >
          <EditorIcon name={selectedElement.visible ? 'eye' : 'eyeOff'} size={11} /> {selectedElement.visible ? 'Visible' : 'Oculta'}
        </button>
        <button
          type="button"
          onClick={() => onUpdateElement(id, { locked: !selectedElement.locked })}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${selectedElement.locked ? 'border-amber-400/50 bg-amber-400/15 text-amber-300' : theme.chip}`}
        >
          <EditorIcon name={selectedElement.locked ? 'lock' : 'unlock'} size={11} /> {selectedElement.locked ? 'Bloqueada' : 'Desbloqueada'}
        </button>
        <span className={`text-[8px] leading-6 ${theme.faint}`}>0 s en fin = visible siempre tras aparecer</span>
      </div>

      <div className={`space-y-2 rounded-xl border p-2.5 ${theme.cardSoft}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-400">
            <EditorIcon name="keyframe" size={11} /> Keyframes ({selectedElement.keyframes.length})
          </span>
          <button type="button" onClick={onAddKeyframe} className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.buttonPrimary}`}>
            <EditorIcon name="plus" size={10} /> En {currentTime.toFixed(2)}s
          </button>
        </div>
        {selectedElement.keyframes.length === 0 ? (
          <p className={`text-[8px] leading-relaxed ${theme.faint}`}>
            Añade un keyframe en el tiempo actual para animar posición, escala, rotación, opacidad o color. Se interpolan entre keyframes con el easing del keyframe anterior.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1">
            {selectedElement.keyframes.map((frame, index) => (
              <button
                key={`${index}-${frame.time}`}
                type="button"
                onClick={() => { onSelectKeyframe(index); }}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[8px] font-bold tabular-nums transition ${
                  selectedKeyframeIndex === index ? 'border-fuchsia-400/60 bg-fuchsia-400/15 text-fuchsia-200' : theme.chip
                }`}
              >
                <EditorIcon name="keyframe" size={9} /> {frame.time.toFixed(2)}s
              </button>
            ))}
          </div>
        )}
        {selectedKeyframeIndex !== null && selectedElement.keyframes[selectedKeyframeIndex] && (
          <KeyframeEditor
            element={selectedElement}
            index={selectedKeyframeIndex}
            theme={theme}
            onUpdate={(patch) => onUpdateKeyframe(selectedKeyframeIndex, patch, `kf-${id}-${selectedKeyframeIndex}`)}
            onDelete={() => onDeleteKeyframe(selectedKeyframeIndex)}
          />
        )}
      </div>
    </div>
  );
}

/* ────────────────────────────── Main panel ────────────────────────────── */

function MultiElementInspector({
  elements,
  theme,
  onGroupSelection,
  onUngroupSelection,
  onBooleanSelection,
  onDeleteSelected,
  onSelectElement,
  onUpdateElement,
}: {
  elements: EditorElement[];
  theme: EditorTheme;
  onGroupSelection?: () => void;
  onUngroupSelection?: () => void;
  onBooleanSelection?: (op: 'union' | 'subtract' | 'intersect') => void;
  onDeleteSelected?: () => void;
  onSelectElement: EditorPanelProps['onSelectElement'];
  onUpdateElement: EditorPanelProps['onUpdateElement'];
}) {
  const [batchColor, setBatchColor] = useState(elements[0]?.color ?? '#22d3ee');
  const [batchOpacity, setBatchOpacity] = useState(elements[0]?.opacity ?? 1);
  const applyAll = (patch: Partial<EditorElement>) => {
    for (const element of elements) onUpdateElement(element.id, patch, `multi-${Object.keys(patch).join('-')}`);
  };
  const sorted = [...elements].sort((a, b) => b.zIndex - a.zIndex);
  return (
    <div className="space-y-3">
      <div>
        <p className={`flex items-center gap-1 text-[7px] font-black uppercase tracking-[0.25em] ${theme.faint}`}>
          <EditorIcon name="layers" size={10} /> Selección múltiple
        </p>
        <h3 className={`font-header text-lg font-black uppercase italic ${theme.text}`}>{elements.length} elementos</h3>
        <p className={`text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>Shift/Ctrl + clic o lazo en el lienzo</p>
      </div>
      <div className={`space-y-1 rounded-xl border p-2 ${theme.cardSoft}`}>
        {sorted.map((element) => (
          <button
            key={element.id}
            type="button"
            onClick={() => onSelectElement(element.id)}
            className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1 text-left text-[8px] font-black uppercase ${theme.chip}`}
          >
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: element.color }} />
            <span className="min-w-0 flex-1 truncate">{element.name}</span>
            <span className={`text-[6px] ${theme.faint}`}>z {element.zIndex}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" onClick={onGroupSelection} className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[7px] font-black uppercase tracking-widest ${theme.buttonPrimary}`}>
          <EditorIcon name="layers" size={10} /> Agrupar
        </button>
        <button type="button" onClick={onUngroupSelection} className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[7px] font-black uppercase tracking-widest ${theme.button}`}>
          <EditorIcon name="unlock" size={10} /> Desagrupar
        </button>
      </div>
      <div className={`space-y-2 rounded-xl border p-2.5 ${theme.cardSoft}`}>
        <p className={`flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest ${theme.accentText}`}>
          <EditorIcon name="shapes" size={11} /> Operaciones booleanas de vectores
        </p>
        <p className={`text-[7px] leading-relaxed ${theme.faint}`}>Combina las dos figuras superiores de la selección (la de mayor z es A). Se aproxima el contorno vectorial.</p>
        <div className="grid grid-cols-3 gap-1.5">
          {([
            ['union', 'Unir ∪'],
            ['intersect', 'Intersecar ∩'],
            ['subtract', 'Restar A−B'],
          ] as const).map(([op, label]) => (
            <button key={op} type="button" onClick={() => onBooleanSelection?.(op)} className={`rounded-lg border px-1.5 py-1.5 text-[7px] font-black uppercase tracking-widest ${theme.button}`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className={`space-y-2 rounded-xl border p-2.5 ${theme.cardSoft}`}>
        <p className={`text-[8px] font-black uppercase tracking-widest ${theme.accentText}`}>Edición en lote</p>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Color" icon="palette" theme={theme}>
            <ColorField value={batchColor} theme={theme} onChange={(value) => { setBatchColor(value); applyAll({ color: value }); }} />
          </Field>
          <Field label="Opacidad" icon="eye" theme={theme}>
            <NumberInput value={batchOpacity} min={0} max={1} step={0.05} theme={theme} onChange={(value) => { const next = Math.max(0, Math.min(1, value)); setBatchOpacity(next); applyAll({ opacity: next }); }} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => applyAll({ visible: true })} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase ${theme.chip}`}>Mostrar</button>
          <button type="button" onClick={() => applyAll({ visible: false })} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase ${theme.chip}`}>Ocultar</button>
          <button type="button" onClick={() => applyAll({ locked: true })} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase ${theme.chip}`}>Bloquear</button>
          <button type="button" onClick={() => applyAll({ locked: false })} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase ${theme.chip}`}>Desbloquear</button>
        </div>
      </div>
      <button type="button" onClick={onDeleteSelected} className={`inline-flex w-full items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[7px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>
        <EditorIcon name="trash" size={10} /> Eliminar seleccionados
      </button>
    </div>
  );
}

function SceneLayersPanel({
  project,
  selectedElement,
  theme,
  currentTime,
  activeLayerId,
  onSelectLayer,
  onSelectElement,
  onUpdateProject,
  onUpdateElement,
  onDeleteElement,
}: {
  project: EditorProjectState;
  selectedElement: EditorElement | null;
  theme: EditorTheme;
  currentTime: number;
  activeLayerId?: string | null;
  onSelectLayer?: (id: string | null) => void;
  onSelectElement: (id: string | null) => void;
  onUpdateProject: EditorPanelProps['onUpdateProject'];
  onUpdateElement: EditorPanelProps['onUpdateElement'];
  onDeleteElement: EditorPanelProps['onDeleteElement'];
}) {
  const [selectedColumnFrame, setSelectedColumnFrame] = useState<{ lane: number; index: number } | null>(null);
  const scene = project.scene;
  const updateScene = (patch: Partial<EditorProjectState['scene']>, coalesceKey?: string) => {
    onUpdateProject({ scene: { ...scene, ...patch } }, coalesceKey);
  };
  const updateGroup = (id: string, patch: Partial<EditorGroup>, coalesceKey?: string) => {
    updateScene({ groups: scene.groups.map((group) => (group.id === id ? { ...group, ...patch } : group)) }, coalesceKey);
  };
  const updateLayer = (id: string, patch: Partial<EditorLayer>, coalesceKey?: string) => {
    updateScene({ layers: scene.layers.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)) }, coalesceKey);
  };
  const addGroup = () => {
    const group: EditorGroup = {
      id: makeId('grp'),
      name: selectedElement ? `Grupo de ${selectedElement.name}` : `Grupo ${scene.groups.filter((entry) => !entry.system).length + 1}`,
      parentId: GAMEPLAY_GROUP_ID,
      layerId: selectedElement?.layerId || scene.layers.find((layer) => !layer.system)?.id || GAMEPLAY_LAYER_ID,
      x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, keyframes: [],
    };
    updateScene({ groups: [...scene.groups, group] });
    if (selectedElement) onUpdateElement(selectedElement.id, { groupId: group.id }, `el-${selectedElement.id}-group`);
  };
  const deleteGroup = (id: string) => {
    const target = scene.groups.find((group) => group.id === id);
    if (!target || target.system || target.root) return;
    onUpdateProject({
      scene: {
        ...scene,
        groups: scene.groups
          .filter((group) => group.id !== id)
          .map((group) => (group.parentId === id ? { ...group, parentId: target.parentId ?? GAMEPLAY_GROUP_ID } : group)),
      },
      elements: project.elements.map((element) => (element.groupId === id ? { ...element, groupId: target.parentId && target.parentId !== GAMEPLAY_GROUP_ID ? target.parentId : null } : element)),
    });
  };
  const addLayer = (kind: EditorLayer['kind']) => {
    const maxOrder = scene.layers.reduce((max, layer) => Math.max(max, layer.order), 0);
    const layer: EditorLayer = {
      id: makeId('layer'),
      name: `${kind === 'vector' ? 'Vector' : kind === 'raster' ? 'Raster' : 'Capa'} ${scene.layers.filter((entry) => !entry.system).length + 1}`,
      kind,
      parentId: GAMEPLAY_LAYER_ID,
      order: maxOrder + 10,
      opacity: 1,
      visible: true,
      vector: kind === 'vector',
    };
    updateScene({ layers: [...scene.layers, layer] });
  };
  const deleteLayer = (id: string) => {
    const layer = scene.layers.find((entry) => entry.id === id);
    if (!layer || layer.system) return;
    updateScene({ layers: scene.layers.filter((entry) => entry.id !== id) });
    onUpdateProject({ elements: project.elements.map((element) => (element.layerId === id ? { ...element, layerId: null } : element)) });
  };
  const updateColumn = (lane: number, patch: Partial<EditorColumnConfig>, coalesceKey?: string) => {
    updateScene({ columns: scene.columns.map((col) => (col.lane === lane ? { ...col, ...patch } : col)) }, coalesceKey);
  };
  const updateHud = (patch: Partial<EditorProjectState['scene']['hud']>, coalesceKey?: string) => {
    updateScene({ hud: { ...scene.hud, ...patch } }, coalesceKey);
  };
  const groupTree = (parentId: string | null, depth = 0): React.ReactNode => scene.groups
    .filter((group) => (group.parentId ?? null) === parentId)
    .map((group) => {
      const childrenGroups = scene.groups.filter((entry) => entry.parentId === group.id);
      const elementChildren = project.elements.filter((element) => element.groupId === group.id);
      return (
        <div key={group.id} className={`space-y-1.5 rounded-xl border p-2 ${group.system ? 'border-cyan-300/20 bg-cyan-400/[0.03]' : theme.cardSoft}`} style={{ marginLeft: depth * 10 }}>
          <div className="flex items-center gap-1.5">
            <EditorIcon name="layers" size={11} className={group.system ? 'text-cyan-300' : theme.accentText} />
            <input
              type="text"
              value={group.name}
              disabled={group.system || group.root}
              onChange={(event) => updateGroup(group.id, { name: event.target.value.slice(0, 80) }, `grp-${group.id}-name`)}
              className={`min-w-0 flex-1 bg-transparent text-[9px] font-black uppercase tracking-wider outline-none disabled:opacity-70 ${theme.text}`}
            />
            {group.system && <span className="rounded border border-cyan-300/30 px-1 py-0.5 text-[6px] font-black uppercase text-cyan-300">Fijo</span>}
            <button type="button" title="Visibilidad del grupo" onClick={() => updateGroup(group.id, { visible: group.visible === false })} className={`grid h-6 w-6 place-items-center rounded border ${theme.button}`}>
              <EditorIcon name={group.visible === false ? 'eyeOff' : 'eye'} size={10} />
            </button>
            <button type="button" title="Bloquear grupo" onClick={() => updateGroup(group.id, { locked: !group.locked })} className={`grid h-6 w-6 place-items-center rounded border ${group.locked ? 'border-amber-400/50 bg-amber-400/15 text-amber-300' : theme.button}`}>
              <EditorIcon name={group.locked ? 'lock' : 'unlock'} size={10} />
            </button>
            {!group.system && !group.root && (
              <button type="button" title="Desagrupar / eliminar grupo" onClick={() => deleteGroup(group.id)} className={`grid h-6 w-6 place-items-center rounded border ${theme.buttonDanger}`}>
                <EditorIcon name="trash" size={10} />
              </button>
            )}
          </div>
          {!group.system && !group.root && (() => {
            const descendants = new Set<string>([group.id]);
            let changed = true;
            while (changed) {
              changed = false;
              for (const entry of scene.groups) {
                if (entry.parentId && descendants.has(entry.parentId) && !descendants.has(entry.id)) {
                  descendants.add(entry.id);
                  changed = true;
                }
              }
            }
            return (
              <label className={`flex items-center gap-1.5 text-[6px] font-black uppercase ${theme.faint}`}>
                Grupo padre
                <select
                  value={group.parentId ?? GAMEPLAY_GROUP_ID}
                  onChange={(event) => updateGroup(group.id, { parentId: event.target.value }, `grp-${group.id}-parent`)}
                  className={`min-w-0 flex-1 rounded border px-1 py-0.5 text-[7px] ${theme.input}`}
                >
                  {scene.groups.filter((entry) => !descendants.has(entry.id)).map((entry) => (
                    <option key={entry.id} value={entry.id}>{entry.name}</option>
                  ))}
                </select>
              </label>
            );
          })()}
          {!group.root && <div className={`grid grid-cols-5 gap-1 ${theme.faint}`}>
            <label className="text-[6px] font-black uppercase">X<input type="number" value={group.x} onChange={(e) => updateGroup(group.id, { x: Number(e.target.value) || 0 }, `grp-${group.id}-x`)} className={`mt-0.5 w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
            <label className="text-[6px] font-black uppercase">Y<input type="number" value={group.y} onChange={(e) => updateGroup(group.id, { y: Number(e.target.value) || 0 }, `grp-${group.id}-y`)} className={`mt-0.5 w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
            <label className="text-[6px] font-black uppercase">Esc<input type="number" step={0.05} value={group.scale} onChange={(e) => updateGroup(group.id, { scale: Math.max(0.05, Number(e.target.value) || 1) }, `grp-${group.id}-scale`)} className={`mt-0.5 w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
            <label className="text-[6px] font-black uppercase">Rot<input type="number" value={group.rotation} onChange={(e) => updateGroup(group.id, { rotation: Number(e.target.value) || 0 }, `grp-${group.id}-rot`)} className={`mt-0.5 w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
            <label className="text-[6px] font-black uppercase">Opac<input type="number" min={0} max={1} step={0.05} value={group.opacity} onChange={(e) => updateGroup(group.id, { opacity: Math.max(0, Math.min(1, Number(e.target.value) || 0)) }, `grp-${group.id}-op`)} className={`mt-0.5 w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
          </div>}
          {elementChildren.length > 0 && (
            <div className="space-y-1">
              {elementChildren.sort((a, b) => b.zIndex - a.zIndex).map((element) => (
                <div key={element.id} className={`flex items-center gap-1 rounded-lg border px-1.5 py-1 text-[8px] ${selectedElement?.id === element.id ? theme.activeChip : theme.chip}`} onClick={() => onSelectElement(element.id)}>
                  <span className="truncate flex-1 font-black uppercase">{element.name}</span>
                  <button type="button" onClick={(e) => { e.stopPropagation(); onUpdateElement(element.id, { groupId: null }, `el-${element.id}-ungroup`); }} className="rounded border border-white/10 px-1 py-0.5 text-[6px] uppercase">Desagrupar</button>
                </div>
              ))}
            </div>
          )}
          {childrenGroups.length > 0 && groupTree(group.id, depth + 1)}
          {!group.system && (
            <button
              type="button"
              onClick={() => updateScene({ groups: [...scene.groups, { id: makeId('grp'), name: 'Subgrupo', parentId: group.id, layerId: group.layerId, x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, keyframes: [] }] })}
              className={`text-[7px] font-black uppercase tracking-widest ${theme.faint} hover:opacity-100`}
            >
              + Añadir subgrupo
            </button>
          )}
        </div>
      );
    });

  return (
    <div className="space-y-3">
      <SectionTitle icon="layers" title="Capas, grupos y flechas" hint="Gameplay contiene todo; Chart y HUD son obligatorias" theme={theme} />
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => addLayer('graphics')} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.button}`}>+ Capa gráfica</button>
        <button type="button" onClick={() => addLayer('vector')} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.button}`}>+ Capa vectorial</button>
        <button type="button" onClick={() => addLayer('raster')} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.button}`}>+ Capa raster</button>
        <button type="button" onClick={addGroup} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.buttonPrimary}`}>+ Grupo</button>
        {selectedElement?.groupId && (
          <button type="button" onClick={() => onUpdateElement(selectedElement.id, { groupId: null }, `el-${selectedElement.id}-ungroup`)} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.buttonDanger}`}>Desagrupar seleccionado</button>
        )}
      </div>

      {[...scene.layers].sort((a, b) => a.order - b.order).map((layer) => (
        <div key={layer.id} className="space-y-2">
          <div className={`flex flex-wrap items-center gap-1.5 rounded-xl border px-2.5 py-2 ${layer.system ? 'border-cyan-300/25 bg-cyan-400/[0.04]' : theme.cardSoft}`}>
            <EditorIcon name="layers" size={12} className={layer.system ? 'text-cyan-300' : theme.accentText} />
            <input
              type="text"
              value={layer.name}
              disabled={layer.system}
              onChange={(e) => updateLayer(layer.id, { name: e.target.value.slice(0, 80) }, `layer-${layer.id}-name`)}
              className={`min-w-[80px] flex-1 bg-transparent text-[9px] font-black uppercase tracking-wider outline-none disabled:opacity-70 ${theme.text}`}
            />
            {layer.system ? (
              <span className="rounded border border-cyan-300/30 px-1 py-0.5 text-[6px] font-black uppercase text-cyan-300">Obligatoria</span>
            ) : (
              <>
                <select value={layer.kind} onChange={(e) => updateLayer(layer.id, { kind: e.target.value as EditorLayer['kind'], vector: e.target.value === 'vector' })} className={`rounded border px-1 py-0.5 text-[7px] ${theme.input}`}>
                  <option value="graphics">Gráfica</option>
                  <option value="vector">Vectorial</option>
                  <option value="raster">Raster</option>
                </select>
                <button type="button" title="Borrar capa" onClick={() => deleteLayer(layer.id)} className={`grid h-6 w-6 place-items-center rounded border ${theme.buttonDanger}`}><EditorIcon name="trash" size={10} /></button>
              </>
            )}
            <button type="button" onClick={() => updateLayer(layer.id, { visible: layer.visible === false })} className={`grid h-6 w-6 place-items-center rounded border ${theme.button}`}><EditorIcon name={layer.visible === false ? 'eyeOff' : 'eye'} size={10} /></button>
            <button type="button" onClick={() => updateLayer(layer.id, { locked: !layer.locked })} className={`grid h-6 w-6 place-items-center rounded border ${layer.locked ? 'border-amber-400/50 bg-amber-400/15 text-amber-300' : theme.button}`}><EditorIcon name={layer.locked ? 'lock' : 'unlock'} size={10} /></button>
            {!layer.system && (
              <button
                type="button"
                title="Usar esta capa para nuevas figuras y trazos"
                onClick={() => onSelectLayer?.(activeLayerId === layer.id ? null : layer.id)}
                className={`rounded border px-1.5 py-0.5 text-[6px] font-black uppercase ${activeLayerId === layer.id ? 'border-emerald-300/60 bg-emerald-400/20 text-emerald-100' : theme.button}`}
              >
                {activeLayerId === layer.id ? 'Activa' : 'Usar'}
              </button>
            )}
            {!layer.system && (
              <>
                <label className={`inline-flex items-center gap-1 text-[6px] font-black uppercase ${theme.faint}`}>Opac<input type="number" min={0} max={1} step={0.05} value={layer.opacity} onChange={(e) => updateLayer(layer.id, { opacity: Math.max(0, Math.min(1, Number(e.target.value) || 0)) }, `layer-${layer.id}-op`)} className={`w-12 rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
                <label className={`inline-flex items-center gap-1 text-[6px] font-black uppercase ${theme.faint}`}>Orden<input type="number" step={1} value={layer.order} onChange={(e) => updateLayer(layer.id, { order: Number(e.target.value) || 0 }, `layer-${layer.id}-order`)} className={`w-12 rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
                <select value={layer.blendMode ?? 'source-over'} onChange={(e) => updateLayer(layer.id, { blendMode: e.target.value })} className={`rounded border px-1 py-0.5 text-[7px] ${theme.input}`}>
                  {['source-over', 'multiply', 'screen', 'overlay', 'lighter', 'difference'].map((mode) => <option key={mode} value={mode}>{mode}</option>)}
                </select>
                <button type="button" onClick={() => updateLayer(layer.id, { mask: !layer.mask })} className={`rounded border px-1.5 py-0.5 text-[6px] font-black uppercase ${layer.mask ? 'border-amber-300/50 bg-amber-400/15 text-amber-200' : theme.button}`}>Máscara</button>
                <label className={`inline-flex items-center gap-1 text-[6px] font-black uppercase ${theme.faint}`}>Blur<input type="number" min={0} max={50} step={0.5} value={Number(layer.filters?.blur ?? 0)} onChange={(e) => updateLayer(layer.id, { filters: { ...(layer.filters ?? {}), blur: Math.max(0, Number(e.target.value) || 0) } }, `layer-${layer.id}-blur`)} className={`w-12 rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
                <label className={`inline-flex items-center gap-1 text-[6px] font-black uppercase ${theme.faint}`}>Brillo<input type="number" min={0} max={4} step={0.05} value={Number(layer.filters?.brightness ?? 1)} onChange={(e) => updateLayer(layer.id, { filters: { ...(layer.filters ?? {}), brightness: Math.max(0, Number(e.target.value) || 0) } }, `layer-${layer.id}-bright`)} className={`w-12 rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
              </>
            )}
          </div>
          {project.elements.filter((element) => !element.groupId && (element.layerId === layer.id || (!element.layerId && layer.id === GAMEPLAY_LAYER_ID || (!element.layerId && layer.kind === 'graphics')))).slice(0, layer.id === GAMEPLAY_LAYER_ID ? 0 : 50).map((element) => (
            <div key={element.id} onClick={() => onSelectElement(element.id)} className={`ml-4 flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 ${selectedElement?.id === element.id ? theme.activeChip : theme.chip}`}>
              <span className="truncate flex-1 text-[8px] font-black uppercase">{element.name}</span>
              <span className={`text-[6px] ${theme.faint}`}>z {element.zIndex}</span>
              <button type="button" onClick={(e) => { e.stopPropagation(); onUpdateElement(element.id, { visible: !element.visible }); }} className="opacity-70"><EditorIcon name={element.visible ? 'eye' : 'eyeOff'} size={9} /></button>
              <button type="button" onClick={(e) => { e.stopPropagation(); onDeleteElement(element.id); }} className="text-rose-400 opacity-70"><EditorIcon name="trash" size={9} /></button>
            </div>
          ))}
          {(layer.id === GAMEPLAY_LAYER_ID || layer.id === 'layer_chart' || layer.id === 'layer_hud') && groupTree(layer.id === GAMEPLAY_LAYER_ID ? null : layer.id)}
        </div>
      ))}

      {project.elements.filter((element) => !element.groupId && !element.layerId).length > 0 && (
        <div className={`space-y-1 rounded-xl border p-2.5 ${theme.cardSoft}`}>
          <p className={`text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>Elementos sueltos (capa por defecto)</p>
          {project.elements.filter((element) => !element.groupId && !element.layerId).sort((a, b) => b.zIndex - a.zIndex).map((element) => (
            <div key={element.id} onClick={() => onSelectElement(element.id)} className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-1 ${selectedElement?.id === element.id ? theme.activeChip : theme.chip}`}>
              <span className="truncate flex-1 text-[8px] font-black uppercase">{element.name}</span>
              <span className={`text-[6px] ${theme.faint}`}>z {element.zIndex}</span>
              <button type="button" onClick={(e) => { e.stopPropagation(); onUpdateElement(element.id, { visible: !element.visible }); }} className="opacity-70"><EditorIcon name={element.visible ? 'eye' : 'eyeOff'} size={9} /></button>
              <button type="button" onClick={(e) => { e.stopPropagation(); onDeleteElement(element.id); }} className="text-rose-400 opacity-70"><EditorIcon name="trash" size={9} /></button>
            </div>
          ))}
        </div>
      )}

      {/* Columnas del espectro de flechas */}
      <div className={`space-y-2 rounded-xl border p-2.5 ${theme.cardSoft}`}>
        <p className={`flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-300`}>
          <EditorIcon name="arrows" size={11} /> Columnas del espectro (individuales)
        </p>
        {scene.columns.slice().sort((a, b) => a.lane - b.lane).map((column) => (
          <div key={column.lane} className={`rounded-lg border p-2 ${theme.borderSoft}`}>
            <div className="flex items-center gap-1.5">
              <span className="text-[8px] font-black uppercase tracking-widest text-fuchsia-200">Columna {column.lane + 1}</span>
              <input type="text" value={column.name} onChange={(e) => updateColumn(column.lane, { name: e.target.value.slice(0, 60) }, `col-${column.lane}-name`)} className={`min-w-0 flex-1 rounded border px-1 py-0.5 text-[7px] ${theme.input}`} />
              <button type="button" onClick={() => updateColumn(column.lane, { visible: !column.visible })} className={`grid h-6 w-6 place-items-center rounded border ${theme.button}`}><EditorIcon name={column.visible ? 'eye' : 'eyeOff'} size={9} /></button>
              <button
                type="button"
                title="Añadir keyframe de columna en el tiempo actual"
                onClick={() => updateColumn(column.lane, { keyframes: [...column.keyframes, { time: currentTime, opacity: column.opacity, rotation: column.rotation, offsetX: column.offsetX, offsetY: column.offsetY, scale: column.scale, speed: column.speed, easing: 'linear' as const }].sort((a, b) => a.time - b.time) })}
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-1 text-[6px] font-black uppercase ${theme.buttonPrimary}`}
              >
                <EditorIcon name="keyframe" size={8} /> +KF {column.keyframes.length}
              </button>
            </div>
            <div className={`mt-1 grid grid-cols-6 gap-1 ${theme.faint}`}>
              <label className="text-[6px] font-black uppercase">Opac<input type="number" min={0} max={1} step={0.05} value={column.opacity} onChange={(e) => updateColumn(column.lane, { opacity: Math.max(0, Math.min(1, Number(e.target.value) || 0)) }, `col-${column.lane}-op`)} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
              <label className="text-[6px] font-black uppercase">Rot<input type="number" value={column.rotation} onChange={(e) => updateColumn(column.lane, { rotation: Number(e.target.value) || 0 }, `col-${column.lane}-rot`)} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
              <label className="text-[6px] font-black uppercase">X<input type="number" value={column.offsetX} onChange={(e) => updateColumn(column.lane, { offsetX: Number(e.target.value) || 0 }, `col-${column.lane}-x`)} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
              <label className="text-[6px] font-black uppercase">Y<input type="number" value={column.offsetY} onChange={(e) => updateColumn(column.lane, { offsetY: Number(e.target.value) || 0 }, `col-${column.lane}-y`)} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
              <label className="text-[6px] font-black uppercase">Esc<input type="number" step={0.05} value={column.scale} onChange={(e) => updateColumn(column.lane, { scale: Math.max(0.05, Number(e.target.value) || 1) }, `col-${column.lane}-scale`)} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
              <label className="text-[6px] font-black uppercase">Vel<input type="number" step={0.05} value={column.speed} onChange={(e) => updateColumn(column.lane, { speed: Math.max(0.25, Number(e.target.value) || 1) }, `col-${column.lane}-speed`)} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <span className={`text-[6px] font-black uppercase ${theme.faint}`}>Color de columna</span>
              <ColorField value={column.color || '#22d3ee'} theme={theme} onChange={(value) => updateColumn(column.lane, { color: value }, `col-${column.lane}-color`)} />
            </div>
            {column.keyframes.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1">
                {column.keyframes.map((frame, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => setSelectedColumnFrame({ lane: column.lane, index })}
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[6px] ${selectedColumnFrame?.lane === column.lane && selectedColumnFrame?.index === index ? theme.activeChip : theme.chip}`}
                  >
                    {frame.time.toFixed(2)}s
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(event) => {
                        event.stopPropagation();
                        updateColumn(column.lane, { keyframes: column.keyframes.filter((_, i) => i !== index) });
                        if (selectedColumnFrame?.lane === column.lane && selectedColumnFrame?.index === index) setSelectedColumnFrame(null);
                      }}
                      onKeyDown={(event) => { if (event.key === 'Enter') { event.stopPropagation(); updateColumn(column.lane, { keyframes: column.keyframes.filter((_, i) => i !== index) }); } }}
                      className="text-rose-400"
                    >
                      ×
                    </span>
                  </button>
                ))}
              </div>
            )}
            {selectedColumnFrame?.lane === column.lane && column.keyframes[selectedColumnFrame.index] && (() => {
              const frame = column.keyframes[selectedColumnFrame.index];
              const patchFrame = (patch: Partial<typeof frame>) => updateColumn(column.lane, {
                keyframes: column.keyframes.map((entry, i) => (i === selectedColumnFrame.index ? { ...entry, ...patch } : entry)),
              }, `col-${column.lane}-kf-${selectedColumnFrame.index}`);
              return (
                <div className={`mt-1.5 grid grid-cols-4 gap-1 rounded-lg border p-1.5 ${theme.borderSoft}`}>
                  <label className={`text-[6px] font-black uppercase ${theme.faint}`}>Tiempo<input type="number" min={0} step={0.05} value={frame.time} onChange={(e) => patchFrame({ time: Math.max(0, Number(e.target.value) || 0) })} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
                  <label className={`text-[6px] font-black uppercase ${theme.faint}`}>Opac<input type="number" min={0} max={1} step={0.05} value={Number(frame.opacity ?? column.opacity)} onChange={(e) => patchFrame({ opacity: Math.max(0, Math.min(1, Number(e.target.value) || 0)) })} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
                  <label className={`text-[6px] font-black uppercase ${theme.faint}`}>Esc<input type="number" step={0.05} value={Number(frame.scale ?? column.scale)} onChange={(e) => patchFrame({ scale: Math.max(0.05, Number(e.target.value) || 1) })} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
                  <label className={`text-[6px] font-black uppercase ${theme.faint}`}>Vel<input type="number" step={0.05} value={Number(frame.speed ?? column.speed)} onChange={(e) => patchFrame({ speed: Math.max(0.25, Number(e.target.value) || 1) })} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
                  <label className={`text-[6px] font-black uppercase ${theme.faint}`}>X<input type="number" value={Number(frame.offsetX ?? column.offsetX)} onChange={(e) => patchFrame({ offsetX: Number(e.target.value) || 0 })} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
                  <label className={`text-[6px] font-black uppercase ${theme.faint}`}>Y<input type="number" value={Number(frame.offsetY ?? column.offsetY)} onChange={(e) => patchFrame({ offsetY: Number(e.target.value) || 0 })} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
                  <label className={`text-[6px] font-black uppercase ${theme.faint}`}>Rot<input type="number" value={Number(frame.rotation ?? column.rotation)} onChange={(e) => patchFrame({ rotation: Number(e.target.value) || 0 })} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
                  <label className={`text-[6px] font-black uppercase ${theme.faint}`}>Color<input type="color" value={/^#[0-9a-fA-F]{6}$/.test(String(frame.color || column.color || '#22d3ee')) ? String(frame.color || column.color || '#22d3ee') : '#22d3ee'} onChange={(e) => patchFrame({ color: e.target.value })} className={`h-6 w-full rounded border ${theme.input}`} /></label>
                </div>
              );
            })()}
          </div>
        ))}
      </div>

      {/* HUD config */}
      <div className={`space-y-2 rounded-xl border p-2.5 ${theme.cardSoft}`}>
        <p className={`flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-cyan-300`}>
          <EditorIcon name="monitor" size={11} /> HUD / GUI (obligatorio)
        </p>
        <div className="flex flex-wrap gap-1.5">
          {([
            ['visible', 'Visible'],
            ['showScore', 'Puntuación'],
            ['showLife', 'Vida'],
            ['showCombo', 'Combo'],
            ['showSongInfo', 'Info canción'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => updateHud({ [key]: !scene.hud[key] })}
              className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${scene.hud[key] ? 'border-cyan-300/50 bg-cyan-400/15 text-cyan-100' : theme.chip}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-5 gap-1">
          <label className={`text-[6px] font-black uppercase ${theme.faint}`}>X<input type="number" value={scene.hud.x} onChange={(e) => updateHud({ x: Number(e.target.value) || 0 }, 'hud-x')} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
          <label className={`text-[6px] font-black uppercase ${theme.faint}`}>Y<input type="number" value={scene.hud.y} onChange={(e) => updateHud({ y: Number(e.target.value) || 0 }, 'hud-y')} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
          <label className={`text-[6px] font-black uppercase ${theme.faint}`}>Esc<input type="number" step={0.05} value={scene.hud.scale} onChange={(e) => updateHud({ scale: Math.max(0.1, Number(e.target.value) || 1) }, 'hud-scale')} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
          <label className={`text-[6px] font-black uppercase ${theme.faint}`}>Rot<input type="number" value={scene.hud.rotation} onChange={(e) => updateHud({ rotation: Number(e.target.value) || 0 }, 'hud-rot')} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
          <label className={`text-[6px] font-black uppercase ${theme.faint}`}>Opac<input type="number" min={0} max={1} step={0.05} value={scene.hud.opacity} onChange={(e) => updateHud({ opacity: Math.max(0, Math.min(1, Number(e.target.value) || 0)) }, 'hud-op')} className={`w-full rounded border px-1 py-0.5 text-[7px] ${theme.input}`} /></label>
        </div>
      </div>
    </div>
  );
}

function ProjectAutomationPanel({
  project,
  theme,
  onUpdateProject,
}: {
  project: EditorProjectState;
  theme: EditorTheme;
  onUpdateProject: EditorPanelProps['onUpdateProject'];
}) {
  const automation = project.scene.automation;
  const updateAuto = (key: 'bounce' | 'pulse' | 'flash' | 'autoWait', patch: Partial<EditorProjectState['scene']['automation']['bounce']>) => {
    onUpdateProject({ scene: { ...project.scene, automation: { ...automation, [key]: { ...automation[key], ...patch } } } }, `auto-${key}`);
  };
  const rows: Array<{ key: 'bounce' | 'pulse' | 'flash' | 'autoWait'; label: string; icon: EditorIconName; hint: string }> = [
    { key: 'bounce', label: 'Bounce global automático', icon: 'bounce', hint: 'Aplica bounce en toda la timeline a todo el gameplay excepto el HUD.' },
    { key: 'pulse', label: 'Pulse global automático', icon: 'pulse', hint: 'Pulso continuo según música/guía en todo el nivel.' },
    { key: 'flash', label: 'Flash global automático', icon: 'flash', hint: 'Destellos automáticos en toda la timeline.' },
    { key: 'autoWait', label: 'Autoespera del espectro', icon: 'clock', hint: 'Oculta el espectro en silencios y lo reaparece antes del próximo chart.' },
  ];
  return (
    <div className={`space-y-2.5 rounded-xl border p-3 ${theme.cardSoft}`}>
      <SectionTitle icon="auto" title="Eventos automáticos del proyecto" hint="No se eliminan desde el timeline; puedes añadir eventos extra" theme={theme} />
      {rows.map((row) => {
        const config = automation[row.key];
        return (
          <div key={row.key} className={`space-y-2 rounded-xl border p-2 ${row.key === 'autoWait' ? theme.cardSoft : theme.cardSoft}`}>
            <div className="flex items-center justify-between gap-2">
              <p className={`flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest ${config.enabled ? 'text-cyan-300' : theme.muted}`}>
                <EditorIcon name={row.icon} size={11} /> {row.label}
              </p>
              <button
                type="button"
                onClick={() => updateAuto(row.key, { enabled: !config.enabled })}
                className={`rounded-full border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest ${config.enabled ? 'border-emerald-300/60 bg-emerald-400/20 text-emerald-100' : theme.chip}`}
              >
                {config.enabled ? 'Activo' : 'Inactivo'}
              </button>
            </div>
            <p className={`text-[7px] leading-relaxed ${theme.faint}`}>{row.hint}</p>
            {config.enabled && (
              <div className="grid grid-cols-3 gap-1.5">
                <Field label="Guía" theme={theme}>
                  <SelectMenu
                    value={config.guide}
                    options={[
                      { value: 'musical', label: 'Musical', icon: 'bpm' },
                      { value: 'generative', label: 'Generativa', icon: 'sparkles' },
                      { value: 'pattern', label: 'Patrón', icon: 'wave' },
                    ]}
                    onChange={(value) => updateAuto(row.key, { guide: value as typeof config.guide })}
                    theme={theme}
                    compact
                  />
                </Field>
                <Field label="Intensidad" theme={theme}>
                  <NumberInput value={config.intensity} min={0} max={4} step={0.05} theme={theme} onChange={(value) => updateAuto(row.key, { intensity: Math.max(0, value) })} />
                </Field>
                <Field label="Duración" theme={theme}>
                  <NumberInput value={config.duration} min={0.05} max={10} step={0.05} suffix="s" theme={theme} onChange={(value) => updateAuto(row.key, { duration: Math.max(0.05, value) })} />
                </Field>
                {row.key === 'flash' && (
                  <Field label="Color" theme={theme}>
                    <ColorField value={config.color || '#ffffff'} onChange={(value) => updateAuto(row.key, { color: value })} theme={theme} />
                  </Field>
                )}
                {row.key !== 'autoWait' && (
                  <Field label="Magnitud" theme={theme}>
                    <NumberInput value={Number(config.magnitude ?? 0)} min={0} max={2} step={0.05} theme={theme} onChange={(value) => updateAuto(row.key, { magnitude: Math.max(0, value) })} />
                  </Field>
                )}
                {row.key === 'autoWait' && (
                  <>
                    <Field label="Fade in (in)" theme={theme} hint="Duración del fundido de entrada del espectro.">
                      <NumberInput value={Number(config.inSec ?? 0.4)} min={0.05} max={10} step={0.05} suffix="s" theme={theme} onChange={(value) => updateAuto(row.key, { inSec: Math.max(0.05, value) })} />
                    </Field>
                    <Field label="Fade out (out)" theme={theme} hint="Duración del fundido de salida al quedarse sin chart.">
                      <NumberInput value={Number(config.outSec ?? 0.5)} min={0.05} max={10} step={0.05} suffix="s" theme={theme} onChange={(value) => updateAuto(row.key, { outSec: Math.max(0.05, value) })} />
                    </Field>
                    <Field label="Antelación" theme={theme} hint="Segundos antes del próximo chart en los que reaparece el espectro.">
                      <NumberInput value={Number(config.lookaheadSec ?? 3)} min={0.5} max={20} step={0.1} suffix="s" theme={theme} onChange={(value) => updateAuto(row.key, { lookaheadSec: Math.max(0.5, value) })} />
                    </Field>
                    <Field label="Velocidad fade" theme={theme} hint="Tiempo de referencia del fade (menor = más rápido).">
                      <NumberInput value={Number(config.fadeSec ?? 0.35)} min={0.05} max={5} step={0.05} suffix="s" theme={theme} onChange={(value) => updateAuto(row.key, { fadeSec: Math.max(0.05, value) })} />
                    </Field>
                  </>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function EditorPanel({
  project,
  tracks,
  duration,
  currentTime,
  selectedElement,
  selectedElements,
  activeLayerId,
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
  uploadingDisc,
  uploadingBackground,
  onUploadAudio,
  onUploadCover,
  onUploadDisc,
  onUploadBackground,
  onGenerateImageAsset,
  onAutoDetectDifficulty,
  onUploadImage,
  onOpenSongLibrary,
  onRefreshAlbums,
  onManageAlbums,
  onTabChange,
  onUpdateProject,
  onGenerateSkeleton,
  onApplyComplexity,
  onCopyChartSlot,
  onPasteChartSlot,
  onResetChartSlot,
  hasChartSlotClipboard,
  onUpdateElement,
  onDeleteElement,
  onDuplicateElement,
  onMoveLayer,
  onSelectElement,
  onSelectLayer,
  onGroupSelection,
  onUngroupSelection,
  onBooleanSelection,
  onDeleteSelected,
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
  onExplodeText,
}: EditorPanelProps) {
  const track = tracks.find((item) => item.id === project.trackId);
  const preset = COMPLEXITY_PRESETS[project.complexity] ?? COMPLEXITY_PRESETS.normal;
  const countHolds = project.notes.filter((note) => note.type === 'hold').length;
  const countMines = project.notes.filter((note) => note.type === 'mine').length;
  const sortedElements = useMemo(() => [...project.elements].sort((a, b) => b.zIndex - a.zIndex), [project.elements]);
  const difficulty = DIFFICULTY_META[project.difficulty] ?? DIFFICULTY_META.Normal;
  const [artistMode, setArtistMode] = useState<'profile' | 'generic'>(project.artistUserId ? 'profile' : 'generic');
  const [artistQuery, setArtistQuery] = useState('');
  const [artistLookupBusy, setArtistLookupBusy] = useState(false);
  const [artistError, setArtistError] = useState('');
  const [artistResult, setArtistResult] = useState<{ id: string; username?: string | null; display_name?: string | null; verified?: boolean } | null>(null);
  useEffect(() => {
    if (project.artistUserId) setArtistMode('profile');
  }, [project.id, project.artistUserId]);
  const lookupArtistProfile = async () => {
    const term = artistQuery.trim().replace(/^@+/, '');
    if (term.length < 2) return;
    setArtistLookupBusy(true);
    setArtistError('');
    setArtistResult(null);
    try {
      const response = await fetch(`/api/profile/lookup?q=${encodeURIComponent(term)}`, { cache: 'no-store' });
      const data = (await response.json().catch(() => ({}))) as { profile?: { id: string; username?: string | null; display_name?: string | null; verified?: boolean } | null };
      if (!response.ok) throw new Error('lookup_failed');
      if (!data.profile) {
        setArtistError('No existe una cuenta de MuzicMania con ese usuario. Usa la opción Genérico.');
        return;
      }
      setArtistResult(data.profile);
    } catch {
      setArtistError('No se pudo buscar el perfil. Intenta de nuevo.');
    } finally {
      setArtistLookupBusy(false);
    }
  };

  const albumOptions: SelectOption<string>[] = useMemo(() => {
    const options: SelectOption<string>[] = [
      { value: '', label: 'Álbum no declarado', description: 'El nivel queda sin álbum', icon: 'folder' },
    ];
    if (project.albumId && !albums.some((album) => album.id === project.albumId)) {
      options.push({ value: project.albumId, label: 'Álbum actual', icon: 'folder' });
    }
    for (const album of albums.filter((entry) => entry.can_add || entry.id === project.albumId)) {
      options.push({
        value: album.id,
        label: album.name,
        description: albumVisibilityMeta(album.visibility).label,
        icon: album.visibility === 'private' ? 'lock' : 'folder',
      });
    }
    return options;
  }, [albums, project.albumId]);

  const licenseOptions: SelectOption<string>[] = LICENSE_PRESETS.map((item) => ({
    value: item,
    label: item,
    icon: 'file',
    color: '#94a3b8',
  }));

  const coverSrc = project.coverUrl || (track ? trackCover(track.id) : '');

  return (
    <aside className={`flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border ${theme.border} ${theme.card} shadow-xl`}>
      <div className={`flex shrink-0 items-center gap-1 border-b ${theme.borderSoft} p-1.5`}>
        {TABS.map((tab) => {
          const count = tab.id === 'layers' ? project.elements.length : null;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                activeTab === tab.id ? theme.activeChip : `border-transparent ${theme.muted} hover:opacity-100`
              }`}
            >
              <EditorIcon name={tab.icon} size={12} />
              <span className="truncate">{tab.label}{count !== null ? ` (${count})` : ''}</span>
            </button>
          );
        })}
      </div>

      <div className={`${theme.scrollbar} min-h-0 flex-1 space-y-3 overflow-y-auto p-3`}>
        {activeTab === 'inspector' && (
          <>
            {selectedNote && (
              <NoteInspector
                selectedNote={selectedNote}
                project={project}
                theme={theme}
                onUpdateNote={onUpdateNote}
                onDeleteNote={onDeleteNote}
              />
            )}
            {!selectedNote && selectedEvent && (
              <EventInspector selectedEvent={selectedEvent} theme={theme} project={project} onUpdateEvent={onUpdateEvent} onDeleteEvent={onDeleteEvent} onUploadImage={onUploadImage} />
            )}
            {!selectedNote && !selectedEvent && (selectedElements?.length ?? 0) > 1 && (
              <MultiElementInspector
                elements={selectedElements ?? []}
                theme={theme}
                onGroupSelection={onGroupSelection}
                onUngroupSelection={onUngroupSelection}
                onBooleanSelection={onBooleanSelection}
                onDeleteSelected={onDeleteSelected}
                onSelectElement={onSelectElement}
                onUpdateElement={onUpdateElement}
              />
            )}
            {!selectedNote && !selectedEvent && (selectedElements?.length ?? 0) <= 1 && selectedElement && (
              <ElementInspector
                selectedElement={selectedElement}
                selectedKeyframeIndex={selectedKeyframeIndex}
                currentTime={currentTime}
                theme={theme}
                project={project}
                onUploadImage={onUploadImage}
                onUpdateElement={onUpdateElement}
                onDeleteElement={onDeleteElement}
                onDuplicateElement={onDuplicateElement}
                onAddKeyframe={onAddKeyframe}
                onSelectKeyframe={(index) => { onSelectKeyframe(index); if (index !== null) onSelectElement(selectedElement.id); }}
                onUpdateKeyframe={onUpdateKeyframe}
                onDeleteKeyframe={onDeleteKeyframe}
                onExplodeText={onExplodeText}
              />
            )}
            {!selectedNote && !selectedEvent && !selectedElement && (selectedElements?.length ?? 0) === 0 && (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-6 text-center">
                <span className="grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.04] text-white/30">
                  <EditorIcon name="cursor" size={22} />
                </span>
                <p className={`text-[11px] font-black uppercase tracking-[0.2em] ${theme.muted}`}>No hay nada seleccionado</p>
              </div>
            )}
          </>
        )}

        {activeTab === 'layers' && (
          <SceneLayersPanel
            project={project}
            selectedElement={selectedElement}
            theme={theme}
            currentTime={currentTime}
            activeLayerId={activeLayerId}
            onSelectLayer={onSelectLayer}
            onSelectElement={onSelectElement}
            onUpdateProject={onUpdateProject}
            onUpdateElement={onUpdateElement}
            onDeleteElement={onDeleteElement}
          />
        )}

        {activeTab === 'project' && (
          <div className="space-y-4">
            <div>
              <p className={`flex items-center gap-1.5 text-[7px] font-black uppercase tracking-[0.25em] ${theme.faint}`}>
                <EditorIcon name="project" size={10} /> Proyecto musical
              </p>
              <h3 className={`truncate font-header text-lg font-black uppercase italic ${theme.text}`}>{project.title || 'Sin título'}</h3>
              <p className={`text-[8px] font-bold uppercase tracking-widest ${theme.faint}`}>
                {project.audioUrl ? (project.artist || 'Sin autor declarado') : 'MuzicMania'} · {project.audioUrl ? 'Audio propio' : track?.name ?? 'Canción'} · {project.bpm} BPM · {preset.label}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {[
                { label: 'Notas', value: `${project.notes.length}`, icon: 'arrows' as EditorIconName },
                { label: 'Holds', value: `${countHolds}`, icon: 'hold' as EditorIconName },
                { label: 'Minas', value: `${countMines}`, icon: 'mine' as EditorIconName },
                { label: 'Eventos', value: `${project.events.length}`, icon: 'events' as EditorIconName },
                { label: 'Capas', value: `${project.elements.length}`, icon: 'layers' as EditorIconName },
                { label: 'Keyframes', value: `${project.elements.reduce((sum, el) => sum + el.keyframes.length, 0)}`, icon: 'keyframe' as EditorIconName },
                { label: 'Estado', value: project.id ? (project.status === 'published' ? 'Publicado' : 'Borrador') : 'Nuevo', icon: project.status === 'published' ? 'flag' as EditorIconName : 'file' as EditorIconName },
                { label: 'Cambios', value: dirty ? 'Sin guardar' : 'Guardado', icon: dirty ? 'warning' as EditorIconName : 'check' as EditorIconName },
              ].map((item) => (
                <div key={item.label} className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 ${theme.cardSoft}`}>
                  <span className={theme.accentText}><EditorIcon name={item.icon} size={12} /></span>
                  <div className="min-w-0">
                    <p className={`truncate text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>{item.label}</p>
                    <p className={`truncate text-[10px] font-black ${theme.text}`}>{item.value}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className={`space-y-2.5 rounded-xl border p-3 ${theme.cardSoft}`}>
              <SectionTitle icon="edit" title="Identidad del nivel" hint="Título, descripción y autor" theme={theme} />
              <Field label="Título del nivel" icon="title" theme={theme}>
                <input type="text" value={project.title} maxLength={120} onChange={(event) => onUpdateProject({ title: event.target.value }, 'proj-title')} className={`${inputBase} ${theme.input}`} />
              </Field>
              <Field label="Descripción" icon="text" theme={theme}>
                <textarea value={project.description} rows={2} maxLength={600} onChange={(event) => onUpdateProject({ description: event.target.value }, 'proj-desc')} className={`${inputBase} resize-none ${theme.input}`} />
              </Field>
              <Field
                label="Autor / artista del track"
                icon="person"
                theme={theme}
                hint={
                  !project.audioUrl
                    ? 'La canción base es de MuzicMania: el autor se fija como MuzicMania.'
                    : 'Enlaza una cuenta oficial de MuzicMania (logro Artista/Autor) o escribe un autor genérico sin cuenta.'
                }
              >
                {!project.audioUrl ? (
                  <div className="flex items-center gap-1">
                    <input type="text" value="MuzicMania" disabled className={`${inputBase} ${theme.input} disabled:cursor-not-allowed disabled:opacity-60`} />
                    <span className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1.5 text-[7px] font-black uppercase tracking-widest ${theme.activeChip}`}>
                      <EditorIcon name="lock" size={10} /> Catálogo
                    </span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => { setArtistMode('profile'); setArtistError(''); }}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${artistMode === 'profile' ? theme.activeChip : theme.button}`}
                      >
                        <EditorIcon name="person" size={11} /> Cuenta oficial
                      </button>
                      <button
                        type="button"
                        onClick={() => { setArtistMode('generic'); setArtistError(''); }}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${artistMode === 'generic' ? theme.activeChip : theme.button}`}
                      >
                        <EditorIcon name="edit" size={11} /> Genérico
                      </button>
                    </div>
                    {artistMode === 'profile' ? (
                      project.artistUserId ? (
                        <div className={`flex items-center gap-2 rounded-xl border p-2 ${theme.borderSoft}`}>
                          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border ${theme.borderSoft} ${theme.accentText}`}>
                            <EditorIcon name="person" size={15} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className={`truncate text-[10px] font-black uppercase ${theme.text}`}>{project.artist || 'Artista'}</p>
                            <p className={`text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>Cuenta oficial enlazada · recibe mención Artista/Autor</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onUpdateProject({ artistUserId: null, artist: '' }, 'proj-artist-profile')}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.buttonDanger}`}
                          >
                            <EditorIcon name="trash" size={10} /> Quitar
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={artistQuery}
                              onChange={(event) => { setArtistQuery(event.target.value); setArtistError(''); }}
                              placeholder="@usuario o nombre de perfil"
                              className={`${inputBase} ${theme.input}`}
                            />
                            <button
                              type="button"
                              disabled={artistLookupBusy || artistQuery.trim().length < 2}
                              onClick={() => void lookupArtistProfile()}
                              className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest disabled:opacity-40 ${theme.buttonPrimary}`}
                            >
                              <EditorIcon name={artistLookupBusy ? 'refresh' : 'search'} size={11} /> {artistLookupBusy ? 'Buscando…' : 'Buscar'}
                            </button>
                          </div>
                          {artistError && <p className="text-[8px] font-bold text-rose-300">{artistError}</p>}
                          {artistResult && (
                            <button
                              type="button"
                              onClick={() => {
                                const name = artistResult.display_name || artistResult.username || 'Artista';
                                onUpdateProject({ artistUserId: artistResult.id, artist: name, artistLocked: false }, 'proj-artist-profile');
                                setArtistResult(null);
                                setArtistQuery('');
                              }}
                              className={`flex w-full items-center gap-2 rounded-xl border p-2 text-left transition hover:border-cyan-300/50 ${theme.borderSoft}`}
                            >
                              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border ${theme.borderSoft} ${theme.accentText}`}>
                                <EditorIcon name="person" size={14} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className={`block truncate text-[10px] font-black uppercase ${theme.text}`}>{artistResult.display_name || artistResult.username}</span>
                                <span className={`block truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>
                                  @{artistResult.username || artistResult.id.slice(0, 8)}{artistResult.verified ? ' · verificado' : ''}
                                </span>
                              </span>
                              <span className={`shrink-0 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.activeChip}`}>Vincular</span>
                            </button>
                          )}
                          <p className={`text-[8px] leading-relaxed ${theme.faint}`}>
                            Solo se permiten perfiles reales de MuzicMania. Si el artista no tiene cuenta, usa la pestaña Genérico.
                          </p>
                        </div>
                      )
                    ) : (
                      <input
                        type="text"
                        value={project.artist}
                        maxLength={120}
                        onChange={(event) => onUpdateProject({ artist: event.target.value, artistUserId: null }, 'proj-artist')}
                        placeholder="Nombre del autor o artista sin cuenta"
                        className={`${inputBase} ${theme.input}`}
                      />
                    )}
                    {project.artistLocked && artistMode === 'generic' && (
                      <p className={`text-[8px] leading-relaxed ${theme.faint}`}>
                        Autor detectado automáticamente desde los metadatos del audio. Puedes editarlo o enlazar una cuenta oficial.
                      </p>
                    )}
                  </div>
                )}
              </Field>
            </div>

            <div className={`space-y-2.5 rounded-xl border p-3 ${theme.cardSoft}`}>
              <SectionTitle icon="music" title="Canción base" hint="Oficial de MuzicMania o audio propio" theme={theme} />
              <div className={`flex items-center gap-2.5 rounded-xl border p-2 ${theme.borderSoft} ${theme.dark ? 'bg-white/[0.02]' : 'bg-white'}`}>
                <span className="relative block h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/40">
                  {coverSrc ? (
                    <img src={coverSrc} alt="" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
                  ) : (
                    <span className="grid h-full w-full place-items-center text-white/30"><EditorIcon name="music" size={20} /></span>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-[10px] font-black uppercase tracking-wider ${theme.text}`}>{project.audioUrl ? (project.title || 'Audio propio') : track?.name ?? 'Sin canción'}</p>
                  <p className={`truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>
                    {project.audioUrl ? `${project.artist || 'Sin autor'} · Audio propio · ${project.durationSec || 0}s` : track ? `${track.artist} · ${track.album} · ${track.bpm} BPM` : 'Selecciona una canción oficial'}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest ${theme.chip}`}>
                      <EditorIcon name={DIFFICULTY_META[track?.difficulty ?? 'Normal'].icon} size={9} /> {track?.difficulty ?? project.difficulty}
                    </span>
                    {project.audioUrl && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-cyan-300">
                        <EditorIcon name="upload" size={9} /> Propia
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={onOpenSongLibrary}
                  disabled={project.official}
                  title={project.official ? 'El track de un nivel oficial está fijado a su slot' : 'Abrir catálogo de canciones oficiales y subir audio propio'}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${theme.buttonPrimary}`}
                >
                  <EditorIcon name="music" size={12} /> Cambiar canción
                </button>
                <FileButton
                  accept="audio/mpeg,audio/mp3,audio/ogg,audio/opus,audio/wav,audio/x-wav,audio/mp4,audio/m4a,audio/x-m4a,audio/aac"
                  onFile={(file) => { void onUploadAudio(file); }}
                  theme={theme}
                  disabled={uploadingAudio}
                >
                  <EditorIcon name="upload" size={12} /> {uploadingAudio ? 'Subiendo audio…' : 'Subir mi canción'}
                </FileButton>
                {project.audioUrl && (
                  <button
                    type="button"
                    onClick={() => onUpdateProject({ audioUrl: '', durationSec: track?.duration_sec ?? 0, artist: 'MuzicMania', artistUserId: null, artistLocked: true })}
                    className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest ${theme.buttonDanger}`}
                  >
                    <EditorIcon name="trash" size={11} /> Quitar audio propio
                  </button>
                )}
              </div>
              {project.audioUrl && (
                <div className="flex flex-wrap items-center gap-2">
                  <AudioPreviewButton src={project.audioUrl} theme={theme} />
                  <span className={`text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>
                    Formato: MP3, OGG, OPUS, WAV, M4A o AAC · máx. 25 MB
                  </span>
                </div>
              )}
              {!project.audioUrl && project.official && (
                <p className={`text-[8px] leading-relaxed ${theme.faint}`}>Nivel oficial: la canción se corresponde con el slot oficial {project.officialSlot ?? project.trackId}.</p>
              )}
            </div>

            <div className={`space-y-2.5 rounded-xl border p-3 ${theme.cardSoft}`}>
              <SectionTitle icon="sliders" title="Dificultad y complejidad" hint="Dificultad general (estrellas) vs slots de charteo" theme={theme} />
              <div>
                <p className={`mb-1.5 flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
                  <EditorIcon name="star" size={10} /> Dificultad del nivel (general para todas las complejidades)
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['Easy', 'Normal', 'Hard', 'Convert', 'Expert', 'Unclassified'] as const).map((diff) => {
                    const meta = DIFFICULTY_META[diff];
                    const active = project.difficulty === diff;
                    return (
                      <button
                        key={diff}
                        type="button"
                        title={`${meta.label} (${meta.tier})`}
                        onClick={() => onUpdateProject({ difficulty: diff, ...(diff === 'Unclassified' ? { difficultyRating: 0 } : {}) })}
                        style={active ? { borderColor: `${meta.color}88`, backgroundColor: `${meta.color}1a`, color: meta.color } : undefined}
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${active ? '' : theme.chip}`}
                      >
                        <EditorIcon name={meta.icon} size={15} />
                        <span className="min-w-0">
                          <span className="block truncate text-[9px] font-black uppercase tracking-widest">{meta.label}</span>
                          <span className="block text-[7px] font-bold uppercase tracking-wider opacity-60">{meta.tier} · {diff}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-2.5">
                  <p className="flex items-start gap-1.5 text-[8px] font-bold leading-relaxed text-amber-200/90">
                    <span className="mt-0.5 shrink-0"><EditorIcon name="warning" size={11} /></span>
                    Declarar una dificultad que no corresponde con el nivel real puede causar sanciones o baneo en la cuenta. Si no la declaras, el nivel queda como <strong>Sin clasificar</strong> (sin estrellas).
                  </p>
                  <button
                    type="button"
                    onClick={onAutoDetectDifficulty}
                    className={`mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.buttonPrimary}`}
                  >
                    <EditorIcon name="sparkles" size={12} /> Colocar dificultad automáticamente
                  </button>
                  <p className={`mt-1 text-[7px] leading-relaxed ${theme.faint}`}>
                    La detección automática pondera flechas, velocidad, eventos y duración en conjunto. Esta opción no muestra disclaimer ni puede sancionarte.
                  </p>
                </div>
              </div>
              <div>
                <p className={`mb-1.5 flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
                  <EditorIcon name="layers" size={10} /> Complejidad del chart (slot de charteo del jugador)
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {COMPLEXITY_LIST.filter((item) => item.id !== 'expert').map((item) => {
                    const meta = DIFFICULTY_META[item.id === 'easy' ? 'Easy' : item.id === 'normal' ? 'Normal' : 'Hard'];
                    const active = project.complexity === item.id;
                    const hasSlot = Boolean(project.variants?.[item.id]?.notes?.length) || (active && project.notes.length > 0);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onApplyComplexity(item.id)}
                        style={active ? { borderColor: `${meta.color}88`, backgroundColor: `${meta.color}1a` } : undefined}
                        className={`rounded-xl border px-2.5 py-2 text-left transition ${active ? '' : theme.chip}`}
                      >
                        <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest" style={{ color: item.color }}>
                          <EditorIcon name={meta.icon} size={13} /> {item.label}
                        </span>
                        <span className={`mt-0.5 block text-[7px] font-bold uppercase tracking-wider ${theme.faint}`}>Snap {item.snapBeats} · densidad {item.densityBeats} · vel. {formatSpeedMultiplier(item.speed)}</span>
                        <span className={`mt-0.5 block text-[7px] font-black uppercase tracking-wider ${hasSlot ? 'text-emerald-300' : 'opacity-45'}`}>{hasSlot ? `Slot con ${active ? project.notes.length : project.variants?.[item.id]?.notes?.length ?? 0} flechas` : 'Slot vacío'}</span>
                      </button>
                    );
                  })}
                </div>
                <p className={`mt-1.5 text-[8px] leading-relaxed ${theme.muted}`}>{preset.description}</p>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <button type="button" onClick={onCopyChartSlot} className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[7px] font-black uppercase tracking-widest transition ${theme.button}`}>
                    <EditorIcon name="copy" size={11} /> Copiar slot {preset.label}
                  </button>
                  <button type="button" onClick={onPasteChartSlot} disabled={!hasChartSlotClipboard} className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[7px] font-black uppercase tracking-widest transition disabled:opacity-40 ${theme.buttonPrimary}`}>
                    <EditorIcon name="download" size={11} /> Pegar slot
                  </button>
                  <button type="button" onClick={onResetChartSlot} className={`col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1.5 text-[7px] font-black uppercase tracking-widest text-rose-300 transition hover:bg-rose-500/20`}>
                    <EditorIcon name="trash" size={11} /> Resetear charteo de este slot
                  </button>
                </div>
              </div>
              {project.difficulty !== 'Unclassified' ? (
                <div>
                  <p className={`mb-1.5 flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
                    <EditorIcon name="star" size={10} /> Estrellas de dificultad (perspectiva general)
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {[4, 8, 12, 16, 20].map((stars, index) => {
                      const active = (project.difficultyRating ?? 5) <= stars && (project.difficultyRating ?? 5) > (index === 0 ? 0 : [4, 8, 12, 16, 20][index - 1]);
                      return (
                        <button
                          key={stars}
                          type="button"
                          onClick={() => onUpdateProject({ difficultyRating: stars })}
                          className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[8px] font-black transition ${active ? 'border-amber-400/60 bg-amber-400/15 text-amber-200' : theme.chip}`}
                          title={`${index + 1} estrella(s)`}
                        >
                          <EditorIcon name="star" size={11} /> {index + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className={`rounded-xl border border-dashed px-3 py-2 text-[8px] font-bold leading-relaxed ${theme.border} ${theme.faint}`}>
                  Nivel sin clasificar: no tiene dificultad ni estrellas. Puedes declararla manualmente o usar la detección automática.
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Field label="BPM" icon="bpm" theme={theme}>
                  <NumberInput value={project.bpm} min={40} max={400} step={1} theme={theme} onChange={(value) => onUpdateProject({ bpm: Math.max(40, Math.min(400, value)) }, 'proj-bpm')} />
                </Field>
                <Field label="Offset" icon="clock" theme={theme}>
                  <NumberInput value={project.chartOffset} min={-30} max={30} step={0.01} suffix="s" theme={theme} onChange={(value) => onUpdateProject({ chartOffset: Math.max(-30, Math.min(30, value)) }, 'proj-offset')} />
                </Field>
                <Field label="Velocidad de caída (chart)" icon="speed" theme={theme} hint="Multiplicador de la complejidad actual. No cambia la canción.">
                  <NumberInput
                    value={project.chartSpeed ?? preset.speed ?? 1}
                    min={0.25}
                    max={3}
                    step={0.05}
                    suffix="x"
                    theme={theme}
                    onChange={(value) => onUpdateProject({ chartSpeed: clampChartSpeed(value, preset.speed ?? 1) }, 'proj-chart-speed')}
                  />
                </Field>
                <Field label="Velocidad del track (audio)" icon="music" theme={theme} hint="Multiplicador de reproducción de la canción (0.5x–2x). Los eventos track_speed_change pueden cambiarla.">
                  <NumberInput
                    value={project.trackSpeed ?? 1}
                    min={0.5}
                    max={2}
                    step={0.05}
                    suffix="x"
                    theme={theme}
                    onChange={(value) => onUpdateProject({ trackSpeed: clampTrackSpeed(value, 1) }, 'proj-track-speed')}
                  />
                </Field>
              </div>
              <div>
                <p className={`mb-1.5 flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
                  <EditorIcon name="keyframe" size={10} /> Keyframes de velocidad (chart y track)
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const time = Math.round(currentTime * 1000) / 1000;
                    const next = [...(project.speedKeyframes ?? []), {
                      time,
                      speed: clampChartSpeed(project.chartSpeed ?? preset.speed ?? 1),
                      trackSpeed: clampTrackSpeed(project.trackSpeed ?? 1),
                      easing: 'ease_in_out' as const,
                    }].sort((a, b) => a.time - b.time);
                    onUpdateProject({ speedKeyframes: next }, 'proj-speed-kf');
                  }}
                  className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}
                >
                  <EditorIcon name="plus" size={11} /> Añadir keyframe en {currentTime.toFixed(2)}s
                </button>
                {(project.speedKeyframes ?? []).length > 0 && (
                  <div className="mt-1.5 space-y-1">
                    {(project.speedKeyframes ?? []).map((frame, index) => (
                      <div key={`${frame.time}-${index}`} className={`flex items-center justify-between gap-2 rounded-lg border px-2 py-1.5 ${theme.cardSoft}`}>
                        <span className={`text-[8px] font-black tabular-nums ${theme.text}`}>{frame.time.toFixed(2)}s · chart {formatSpeedMultiplier(frame.speed ?? 1)} · track {formatSpeedMultiplier(frame.trackSpeed ?? 1)}</span>
                        <button
                          type="button"
                          title="Eliminar keyframe de velocidad"
                          onClick={() => onUpdateProject({ speedKeyframes: (project.speedKeyframes ?? []).filter((_, i) => i !== index) }, 'proj-speed-kf')}
                          className={`grid h-6 w-6 place-items-center rounded-lg border ${theme.buttonDanger}`}
                        >
                          <EditorIcon name="trash" size={10} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <p className={`mt-1 text-[7px] leading-relaxed ${theme.faint}`}>
                  Los keyframes fijan velocidad de caída (chart) y del audio (track) en su tiempo. Los eventos Velocidad de caída y Velocidad del track permiten lo mismo en el timeline.
                </p>
              </div>
              <button type="button" onClick={onGenerateSkeleton} className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}>
                <EditorIcon name="wand" size={12} /> Generar notas auto según complejidad ({preset.label})
              </button>
            </div>

            <div className={`space-y-2.5 rounded-xl border p-3 ${theme.cardSoft}`}>
              <SectionTitle icon="flag" title="Etiquetas" hint="Máximo 12, separadas por coma" theme={theme} />
              <Field label="Tags del nivel" icon="list" theme={theme} hint="Se filtran contra NSFW/gore/contenido prohibido.">
                <input
                  type="text"
                  value={project.tags.join(', ')}
                  onChange={(event) => onUpdateProject({ tags: event.target.value.split(',').map((tag) => tag.trim()).filter(Boolean).slice(0, 12) }, 'proj-tags')}
                  placeholder="synthwave, colaborativo, verano"
                  className={`${inputBase} ${theme.input}`}
                />
              </Field>
              {project.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {project.tags.map((tag, index) => (
                    <span key={`${tag}-${index}`} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${theme.chip}`}>
                      <EditorIcon name="flag" size={9} /> {tag}
                      <button type="button" aria-label={`Quitar etiqueta ${tag}`} onClick={() => onUpdateProject({ tags: project.tags.filter((_, i) => i !== index) }, 'proj-tags')} className="ml-0.5 hover:text-rose-400">
                        <EditorIcon name="close" size={8} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className={`space-y-2.5 rounded-xl border p-3 ${theme.cardSoft}`}>
              <SectionTitle
                icon="folder"
                title="Álbum y publicación"
                hint="Álbumes comunitarios"
                theme={theme}
                action={(
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={onManageAlbums} className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.buttonPrimary}`}>Gestionar</button>
                    <button type="button" onClick={() => void onRefreshAlbums()} className={`grid h-7 w-7 place-items-center rounded-lg border ${theme.button}`} title="Actualizar álbumes">
                      <EditorIcon name="refresh" size={11} />
                    </button>
                  </div>
                )}
              />
              <Field label="Álbum" icon="folder" theme={theme} hint="Sin álbum queda como “Álbum no declarado”.">
                <SelectMenu
                  value={project.albumId ?? ''}
                  options={albumOptions}
                  onChange={(value) => onUpdateProject({ albumId: value || null })}
                  theme={theme}
                />
              </Field>
              {!canOfficial && (
                <p className={`text-[8px] leading-relaxed ${theme.faint}`}>
                  Los niveles oficiales requieren permisos de staff con editor oficial; tus proyectos se guardan como borradores/publicaciones de comunidad.
                </p>
              )}
            </div>

            <div className={`space-y-3 rounded-xl border p-3 ${theme.cardSoft}`}>
              <SectionTitle icon="image" title="Portada" hint="Imagen del nivel" theme={theme} />
              <ImageSourceField
                label="Portada del nivel"
                icon="image"
                value={project.coverUrl}
                onChange={(value) => onUpdateProject({ coverUrl: value }, 'proj-cover')}
                onUpload={onUploadCover}
                theme={theme}
                hint="PNG, JPG, WebP, GIF, SVG, AVIF… máximo 3 MB tras procesar."
                previewClass="h-20 w-20"
              />
              <button
                type="button"
                onClick={() => onGenerateImageAsset('cover')}
                className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}
              >
                <EditorIcon name="sparkles" size={11} /> Generar portada con mini editor
              </button>
              {uploadingCover && <p className={`text-[8px] font-bold uppercase tracking-widest ${theme.accentText}`}>Subiendo portada…</p>}
            </div>

            <div className={`space-y-3 rounded-xl border p-3 ${theme.cardSoft}`}>
              <SectionTitle icon="image" title="Disco propio" hint="Independiente de la portada" theme={theme} />
              <ImageSourceField
                label="Disco del nivel"
                icon="image"
                value={project.discUrl}
                onChange={(value) => onUpdateProject({ discUrl: value }, 'proj-disc')}
                onUpload={onUploadDisc}
                theme={theme}
                hint="PNG/JPG/WebP con transparencia o fondo: se muestra como disco giratorio del nivel."
                previewClass="h-20 w-20 rounded-full"
              />
              <button
                type="button"
                onClick={() => onGenerateImageAsset('disc')}
                className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.buttonPrimary}`}
              >
                <EditorIcon name="sparkles" size={11} /> Generar disco con mini editor
              </button>
              {uploadingDisc && <p className={`text-[8px] font-bold uppercase tracking-widest ${theme.accentText}`}>Subiendo disco…</p>}
            </div>

            <div className={`space-y-3 rounded-xl border p-3 ${theme.cardSoft}`}>
              <ImageSourceField
                label="Fondo del nivel"
                icon="background"
                value={project.backgroundUrl}
                onChange={(value) => onUpdateProject({ backgroundUrl: value }, 'proj-background')}
                onUpload={onUploadBackground}
                theme={theme}
                hint="Fondo propio para el escenario del nivel/editor: súbelo o pega una URL https con vista previa."
                previewClass="h-20 w-36"
              />
              <button
                type="button"
                onClick={() => onGenerateImageAsset('background')}
                className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}
              >
                <EditorIcon name="sparkles" size={11} /> Generar banner/fondo con mini editor
              </button>
              {uploadingBackground && <p className={`text-[8px] font-bold uppercase tracking-widest ${theme.accentText}`}>Subiendo fondo…</p>}
            </div>

            <div className={`space-y-2.5 rounded-xl border p-3 ${theme.cardSoft}`}>
              <SectionTitle icon="clock" title="Espera de fin del nivel" hint="Tras el último chart antes de terminar" theme={theme} />
              <Field label="Segundos de espera" icon="clock" theme={theme} hint="Da tiempo a pulsar el último chart aunque el audio haya terminado. Mínimo 1 s, máximo 8 s.">
                <NumberInput
                  value={Math.max(1, Math.min(8, Number(project.endDelaySec) || 2.3))}
                  min={1}
                  max={8}
                  step={0.1}
                  suffix="s"
                  theme={theme}
                  onChange={(value) => onUpdateProject({ endDelaySec: Math.max(1, Math.min(8, value || 2.3)) }, 'proj-end-delay')}
                />
              </Field>
            </div>

            <div className={`space-y-2.5 rounded-xl border p-3 ${theme.cardSoft}`}>
              <SectionTitle icon="file" title="Licencia y fuentes" hint="Solo música libre o propia" theme={theme} />
              <Field label="Licencia" icon="file" theme={theme} hint="Solo se permite música libre o propia. No subas material con copyright.">
                <div className="space-y-1.5">
                  <SelectMenu
                    value={LICENSE_PRESETS.includes(project.license) ? project.license : ''}
                    options={licenseOptions}
                    onChange={(value) => { if (value) onUpdateProject({ license: value }, 'proj-license'); }}
                    placeholder={project.license || 'Elegir licencia predefinida…'}
                    theme={theme}
                  />
                  <input
                    type="text"
                    value={project.license}
                    maxLength={120}
                    onChange={(event) => onUpdateProject({ license: event.target.value }, 'proj-license')}
                    placeholder="Ej. CC BY 4.0, CC0, Original propia"
                    className={`${inputBase} ${theme.input}`}
                  />
                </div>
              </Field>
              <Field label="URL de la fuente original (opcional)" icon="external" theme={theme}>
                <input type="text" value={project.sourceUrl} maxLength={500} onChange={(event) => onUpdateProject({ sourceUrl: event.target.value }, 'proj-source')} placeholder="https://…" className={`${inputBase} ${theme.input}`} />
              </Field>
              <Field label="URL de la licencia (opcional)" icon="external" theme={theme}>
                <input type="text" value={project.licenseUrl} maxLength={500} onChange={(event) => onUpdateProject({ licenseUrl: event.target.value }, 'proj-license-url')} placeholder="https://creativecommons.org/…" className={`${inputBase} ${theme.input}`} />
              </Field>
            </div>

            <ProjectAutomationPanel project={project} theme={theme} onUpdateProject={onUpdateProject} />

            <ContentFilterSummary policy={policy} theme={theme} />

            <div className={`rounded-xl border p-3 ${theme.cardSoft}`}>
              <SectionTitle icon="sparkles" title="Ayuda rápida" hint="Consejos del editor" theme={theme} />
              <ul className={`mt-2 space-y-1.5 text-[8px] leading-relaxed ${theme.muted}`}>
                <li className="flex items-start gap-1.5"><EditorIcon name="cursor" size={10} className="mt-0.5 shrink-0" /> Selecciona una capa en el lienzo para moverla arrastrando.</li>
                <li className="flex items-start gap-1.5"><EditorIcon name="arrow" size={10} className="mt-0.5 shrink-0" /> Usa las herramientas de flecha para pintar notas en el lienzo o en la timeline.</li>
                <li className="flex items-start gap-1.5"><EditorIcon name="trash" size={10} className="mt-0.5 shrink-0" /> Clic derecho sobre nota/evento/keyframe los elimina.</li>
                <li className="flex items-start gap-1.5"><EditorIcon name="play" size={10} className="mt-0.5 shrink-0" /> Playtest: pulsa Play y las flechas caen; acierta con las teclas configuradas para disparar sus eventos hit/miss.</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
