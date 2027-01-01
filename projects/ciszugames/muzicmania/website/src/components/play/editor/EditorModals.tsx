'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { TRACKS_DATA, type Track } from '@/data/tracks';
import { trackCover } from '@/utils/musicAssets';
import { getSkinList, getArrowSkin, getArrowSkinVisual } from '@/lib/arrowSkins';
import type { CustomLevelSummary } from '@/lib/editor/editorModel';
import type { EditorTheme } from './editorTheme';
import { EditorIcon } from './EditorIcons';
import { DIFFICULTY_META } from './EditorIcons';
import { EditorModal, FileButton } from './EditorUi';

/* ────────────────────────────── Proyectos ────────────────────────────── */

export function ProjectsModal({
  open,
  onClose,
  projects,
  currentId,
  currentTitle,
  busy,
  theme,
  onOpenProject,
  onNewProject,
}: {
  open: boolean;
  onClose: () => void;
  projects: CustomLevelSummary[];
  currentId: string | null;
  currentTitle: string;
  busy: boolean;
  theme: EditorTheme;
  onOpenProject: (id: string) => void;
  onNewProject: () => void;
}) {
  const [query, setQuery] = useState('');
  const [failedIds, setFailedIds] = useState<Set<string>>(new Set());
  useEffect(() => { if (!open) { setQuery(''); setFailedIds(new Set()); } }, [open]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((project) => `${project.title} ${project.track_id} ${project.artist ?? ''}`.toLowerCase().includes(q));
  }, [projects, query]);

  const projectCover = (level: CustomLevelSummary) => {
    if (failedIds.has(level.id)) return '';
    if (level.cover_url) return level.cover_url;
    const track = TRACKS_DATA.find((item) => item.id === level.track_id);
    return track ? trackCover(track.id) : '';
  };

  return (
    <EditorModal
      open={open}
      onClose={onClose}
      title="Proyectos"
      eyebrow="Biblioteca de Melodevyls"
      icon="folder"
      theme={theme}
      maxWidth="max-w-xl"
      zIndex={430}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className={`flex min-w-[180px] flex-1 items-center gap-2 rounded-xl border px-2.5 py-2 ${theme.input}`}>
            <EditorIcon name="search" size={13} className="opacity-40" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar proyecto por título o canción…"
              className="min-w-0 flex-1 bg-transparent text-[10px] font-bold outline-none placeholder:opacity-35"
            />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => { onNewProject(); }}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${theme.buttonPrimary}`}
          >
            <EditorIcon name="plus" size={12} /> Nuevo proyecto
          </button>
        </div>

        {currentId && (
          <div className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 ${theme.cardSoft}`}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-cyan-300/30 bg-cyan-400/10 text-cyan-300">
              <EditorIcon name="edit" size={13} />
            </span>
            <div className="min-w-0 flex-1">
              <p className={`truncate text-[9px] font-black uppercase tracking-wider ${theme.text}`}>{currentTitle || 'Proyecto actual'}</p>
              <p className={`text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>Abierto ahora</p>
            </div>
            <span className={`rounded-full border px-2 py-0.5 text-[6px] font-black uppercase tracking-widest ${theme.activeChip}`}>Actual</span>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className={`rounded-2xl border border-dashed p-6 text-center ${theme.border}`}>
            <EditorIcon name="folder" size={26} className={`mx-auto mb-2 opacity-30 ${theme.faint}`} />
            <p className={`text-[10px] font-black uppercase tracking-widest ${theme.muted}`}>
              {projects.length === 0 ? 'Todavía no tienes proyectos guardados.' : 'Sin resultados.'}
            </p>
          </div>
        ) : (
          <div className={`${theme.scrollbar} max-h-[52vh] space-y-1.5 overflow-y-auto pr-1`}>
            {filtered.map((level) => {
              const cover = projectCover(level);
              const current = level.id === currentId;
              const difficulty = DIFFICULTY_META[level.difficulty] ?? DIFFICULTY_META.Normal;
              return (
                <button
                  key={level.id}
                  type="button"
                  disabled={busy || current}
                  onClick={() => { onOpenProject(level.id); }}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition disabled:cursor-default ${
                    current
                      ? theme.activeChip
                      : `${theme.cardSoft} ${theme.cardHover} disabled:opacity-45`
                  }`}
                >
                  <span className="relative block h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/40">
                    {cover ? (
                      <img
                        src={cover}
                        alt=""
                        className="h-full w-full object-cover"
                        onError={() => setFailedIds((currentSet) => new Set(currentSet).add(level.id))}
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center text-white/30"><EditorIcon name="music" size={18} /></span>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-[10px] font-black uppercase tracking-wider ${theme.text}`}>{level.title}</p>
                    <p className={`truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>
                      {level.bpm} BPM · {level.difficulty} · {level.status === 'published' ? 'Publicado' : 'Borrador'}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      <span className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest" style={{ borderColor: `${difficulty.color}55`, color: difficulty.color }}>
                        <EditorIcon name={difficulty.icon} size={8} /> {difficulty.short}
                      </span>
                      {level.official && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-300/35 bg-fuchsia-400/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-fuchsia-200">
                          <EditorIcon name="star" size={8} /> Oficial
                        </span>
                      )}
                      {level.updated_at && (
                        <span className={`text-[6px] font-bold uppercase tracking-widest ${theme.faint}`}>
                          {new Date(level.updated_at).toLocaleDateString('es-VE', { day: '2-digit', month: 'short' })}
                        </span>
                      )}
                    </div>
                  </div>
                  <EditorIcon name={current ? 'check' : 'chevronRight'} size={13} className="shrink-0 opacity-50" />
                </button>
              );
            })}
          </div>
        )}
        <p className={`text-[8px] font-bold uppercase tracking-widest ${theme.faint}`}>
          {filtered.length} proyecto(s) · al abrir otro se pedirá confirmación si hay cambios sin guardar
        </p>
      </div>
    </EditorModal>
  );
}

/* ────────────────────────────── Canciones oficiales + subida ────────────────────────────── */

function TrackAudioButton({ track, theme }: { track: Track; theme: EditorTheme }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => {
    const audio = audioRef.current;
    if (audio) { try { audio.pause(); } catch { /* noop */ } }
  }, []);
  const toggle = (event: React.MouseEvent) => {
    event.stopPropagation();
    let audio = audioRef.current;
    if (!audio) {
      audio = new Audio(track.url);
      audio.volume = 0.65;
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
      title={playing ? 'Pausar música' : 'Escuchar música'}
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${theme.button}`}
    >
      <EditorIcon name={playing ? 'pause' : 'play'} size={10} /> {playing ? 'Pausar' : 'Música'}
    </button>
  );
}

export function SongLibraryModal({
  open,
  onClose,
  theme,
  currentTrackId,
  hasOwnAudio,
  uploadingAudio,
  onSelectTrack,
  onUploadAudio,
}: {
  open: boolean;
  onClose: () => void;
  theme: EditorTheme;
  currentTrackId: string;
  hasOwnAudio: boolean;
  uploadingAudio: boolean;
  onSelectTrack: (track: Track) => void;
  onUploadAudio: (file: File) => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'Easy' | 'Normal' | 'Hard' | 'Convert' | 'Expert' | 'Unclassified'>('all');
  const [dragOver, setDragOver] = useState(false);
  useEffect(() => { if (!open) { setQuery(''); setFilter('all'); setDragOver(false); } }, [open]);
  const tracks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TRACKS_DATA.filter((track) => {
      if (filter !== 'all' && track.difficulty !== filter) return false;
      if (!q) return true;
      return `${track.name} ${track.artist} ${track.album} ${track.description}`.toLowerCase().includes(q);
    });
  }, [filter, query]);

  return (
    <EditorModal
      open={open}
      onClose={onClose}
      title="Canciones oficiales"
      eyebrow="Inventario musical de MuzicMania"
      icon="music"
      theme={theme}
      maxWidth="max-w-5xl"
      zIndex={440}
    >
      <div className="space-y-3">
        <div
          className={`relative rounded-2xl border border-dashed p-3 transition ${dragOver ? 'border-cyan-300 bg-cyan-400/10' : 'border-white/15 bg-white/[0.025]'}`}
          onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragOver(false);
            const file = event.dataTransfer.files?.[0];
            if (file) void onUploadAudio(file);
          }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-cyan-300/30 bg-cyan-400/10 text-cyan-300">
              <EditorIcon name="upload" size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className={`text-[10px] font-black uppercase tracking-wider ${theme.text}`}>Sube tu propia canción</p>
              <p className={`text-[8px] font-bold uppercase tracking-widest ${theme.faint}`}>
                MP3, OGG, OPUS, WAV, M4A o AAC · máximo 25 MB · arrastra el archivo o usa el botón
              </p>
            </div>
            <FileButton
              accept="audio/mpeg,audio/mp3,audio/ogg,audio/opus,audio/wav,audio/x-wav,audio/mp4,audio/m4a,audio/x-m4a,audio/aac"
              onFile={(file) => { void onUploadAudio(file); }}
              theme={theme}
              disabled={uploadingAudio}
              variant="primary"
            >
              <EditorIcon name="upload" size={12} /> {uploadingAudio ? 'Subiendo audio…' : 'Subir audio propio'}
            </FileButton>
          </div>
          {hasOwnAudio && (
            <p className={`mt-2 flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest ${theme.accentText}`}>
              <EditorIcon name="check" size={11} /> Este proyecto ya usa un audio propio.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className={`flex min-w-[190px] flex-1 items-center gap-2 rounded-xl border px-2.5 py-2 ${theme.input}`}>
            <EditorIcon name="search" size={13} className="opacity-40" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar canción, artista, álbum…"
              className="min-w-0 flex-1 bg-transparent text-[10px] font-bold outline-none placeholder:opacity-35"
            />
          </div>
          <div className={`flex flex-wrap items-center gap-0.5 rounded-xl border p-0.5 ${theme.border} ${theme.cardSoft}`}>
            {(['all', 'Easy', 'Normal', 'Hard', 'Convert', 'Expert', 'Unclassified'] as const).map((entry) => {
              const meta = entry === 'all' ? null : DIFFICULTY_META[entry];
              return (
                <button
                  key={entry}
                  type="button"
                  onClick={() => setFilter(entry)}
                  style={filter === entry && meta ? { borderColor: `${meta.color}88`, backgroundColor: `${meta.color}1f`, color: meta.color } : undefined}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${
                    filter === entry ? (meta ? '' : theme.activeChip) : 'border-transparent text-white/50 hover:text-white'
                  }`}
                >
                  {meta && <EditorIcon name={meta.icon} size={10} />}
                  {entry === 'all' ? 'Todas' : meta?.label}
                </button>
              );
            })}
          </div>
        </div>

        {tracks.length === 0 ? (
          <div className={`rounded-2xl border border-dashed p-8 text-center ${theme.border}`}>
            <EditorIcon name="music" size={26} className="mx-auto mb-2 opacity-30" />
            <p className={`text-[10px] font-black uppercase tracking-widest ${theme.muted}`}>No hay canciones que coincidan.</p>
          </div>
        ) : (
          <div className={`${theme.scrollbar} grid max-h-[52vh] gap-2 overflow-y-auto pr-1 sm:grid-cols-2`}>
            {tracks.map((track) => {
              const difficulty = DIFFICULTY_META[track.difficulty] ?? DIFFICULTY_META.Normal;
              const selected = !hasOwnAudio && currentTrackId === track.id;
              return (
                <article
                  key={track.id}
                  className={`relative overflow-hidden rounded-2xl border transition ${
                    selected ? 'border-cyan-300/60 bg-cyan-400/10' : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.055]'
                  }`}
                >
                  <div
                    className="relative h-20 overflow-hidden"
                    style={{ background: `linear-gradient(135deg, ${track.bgColor}, ${track.hexColor}55, ${track.hexColor2}66)` }}
                  >
                    <img
                      src={track.cover_url || trackCover(track.id)}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover opacity-60"
                      onError={(event) => { event.currentTarget.style.display = 'none'; }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                    <div className="absolute left-2 top-2 flex items-center gap-1">
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/50 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-white/80">
                        <EditorIcon name="music" size={8} /> Oficial
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest" style={{ borderColor: `${difficulty.color}66`, backgroundColor: `${difficulty.color}22`, color: difficulty.color }}>
                        <EditorIcon name={difficulty.icon} size={8} /> {difficulty.short}
                      </span>
                    </div>
                    <div className="absolute right-2 top-2">
                      <TrackAudioButton track={track} theme={theme} />
                    </div>
                    <div className="absolute inset-x-2 bottom-1.5">
                      <p className="truncate font-header text-[13px] font-black uppercase italic leading-tight text-white">{track.name}</p>
                      <p className="truncate text-[7px] font-bold uppercase tracking-widest text-white/55">{track.artist} · {track.album}</p>
                    </div>
                  </div>
                  <div className="space-y-1.5 p-2">
                    <p className={`line-clamp-2 text-[8px] leading-relaxed ${theme.muted}`}>{track.description}</p>
                    <div className="flex flex-wrap items-center gap-1 text-[7px] font-bold uppercase tracking-widest">
                      <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 ${theme.chip}`}><EditorIcon name="bpm" size={8} /> {track.bpm} BPM</span>
                      <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 ${theme.chip}`}><EditorIcon name="clock" size={8} /> {track.duration}</span>
                      <span className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 ${theme.chip}`}><EditorIcon name="background" size={8} /> {track.bgColor}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => { onSelectTrack(track); onClose(); }}
                      className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                        selected ? theme.activeChip : theme.buttonPrimary
                      }`}
                    >
                      <EditorIcon name={selected ? 'check' : 'music'} size={11} /> {selected ? 'Canción seleccionada' : 'Usar esta canción'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <p className={`text-[8px] font-bold uppercase tracking-widest ${theme.faint}`}>
          {tracks.length} canción(es) oficial(es) · al elegir una se ajustan BPM, duración y dificultad base
        </p>
      </div>
    </EditorModal>
  );
}

/* ────────────────────────────── Inventario de flechas preview ────────────────────────────── */

function SkinCanvasPreview({ skinId, color }: { skinId: string; color: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const size = 72;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const skin = getArrowSkin(skinId);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    skin.drawArrow(ctx, 0, 0, 21, 2, color, 'normal');
    ctx.restore();
  }, [color, skinId]);
  return <canvas ref={canvasRef} style={{ width: 72, height: 72 }} className="mx-auto block" aria-hidden="true" />;
}

export function SkinPickerModal({
  open,
  onClose,
  theme,
  selectedSkin,
  onSelectSkin,
}: {
  open: boolean;
  onClose: () => void;
  theme: EditorTheme;
  selectedSkin: string;
  onSelectSkin: (skinId: string) => void;
}) {
  const [query, setQuery] = useState('');
  useEffect(() => { if (!open) setQuery(''); }, [open]);
  const skins = useMemo(() => {
    const q = query.trim().toLowerCase();
    return getSkinList().filter((skin) => !q || `${skin.name} ${skin.id} ${skin.description}`.toLowerCase().includes(q));
  }, [query]);
  return (
    <EditorModal
      open={open}
      onClose={onClose}
      title="Inventario de flechas preview"
      eyebrow="Solo aplica a la vista previa del editor"
      icon="skin"
      theme={theme}
      maxWidth="max-w-3xl"
      zIndex={450}
    >
      <div className="space-y-3">
        <div className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 ${theme.input}`}>
          <EditorIcon name="search" size={13} className="opacity-40" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar skin de flecha…"
            className="min-w-0 flex-1 bg-transparent text-[10px] font-bold outline-none placeholder:opacity-35"
          />
        </div>
        <div className={`${theme.scrollbar} grid max-h-[56vh] gap-2 overflow-y-auto pr-1 sm:grid-cols-2 md:grid-cols-3`}>
          {skins.map((skin) => {
            const visual = getArrowSkinVisual(skin.id);
            const active = selectedSkin === skin.id;
            return (
              <button
                key={skin.id}
                type="button"
                onClick={() => { onSelectSkin(skin.id); onClose(); }}
                className={`group relative overflow-hidden rounded-2xl border p-3 text-left transition ${
                  active ? 'border-cyan-300/60 bg-cyan-400/10' : `${theme.cardSoft} hover:border-white/25 hover:bg-white/[0.06]`
                }`}
              >
                <div
                  className="mb-2 grid h-24 place-items-center rounded-xl border border-white/10"
                  style={{ background: `radial-gradient(circle at 50% 35%, ${visual.glow}33, rgba(3,6,15,0.9) 70%)` }}
                >
                  <SkinCanvasPreview skinId={skin.id} color={visual.colors[0] ?? '#22d3ee'} />
                </div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className={`truncate text-[10px] font-black uppercase tracking-wider ${theme.text}`}>{skin.name}</p>
                    <p className={`truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>{skin.author} · {skin.id}</p>
                  </div>
                  <span className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest ${active ? theme.activeChip : theme.chip}`}>
                    {active ? 'Equipada' : 'Elegir'}
                  </span>
                </div>
                <p className={`mt-1 line-clamp-2 text-[8px] leading-relaxed ${theme.muted}`}>{skin.description}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  {skin.hasTrail && (
                    <span className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest ${theme.chip}`}>
                      <EditorIcon name="hold" size={8} /> Estela
                    </span>
                  )}
                  <span className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest ${theme.chip}`}>
                    <EditorIcon name="palette" size={8} /> {visual.shape}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
        <p className={`text-[8px] font-bold uppercase tracking-widest ${theme.faint}`}>
          La skin elegida solo se usa para previsualizar en el editor; no cambia el equipamiento de tu cuenta.
        </p>
      </div>
    </EditorModal>
  );
}
