'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Icon, useDebugMode, useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { TRACKS_DATA, type Track } from '@/data/tracks';
import { getLevel } from '@/data/levels';
import { trackCover } from '@/utils/musicAssets';
import type { LevelDifficulty } from '@/types/level';
import { donateToCreator } from '@/lib/economy/client';
import {
  COMPLEXITY_PRESETS,
  complexityForDifficulty,
  createEmptyProject,
  projectFromLevelDetail,
  type CustomLevelDetail,
  type CustomLevelSummary,
  type EditorProjectState,
} from '@/lib/editor/editorModel';
import {
  LEVEL_TRASH_RETENTION_DAYS,
  UNDECLARED_ALBUM,
  UNDECLARED_DATA,
  UNDECLARED_UPLOADER,
  complexityForDifficultyName,
  complexityLabel,
  isUndeclaredAlbumName,
  resolveUploaderName,
} from '@/lib/levels/levelMeta';
import LevelEditor from './editor/LevelEditor';
import RhythmorConfigModal from './editor/RhythmorConfigModal';
import AlbumPanel from './AlbumPanel';
import SadFaceIcon from './AlbumFallbackIcon';
import { ConfirmDialog, PromptDialog, StudioSelect } from '@/components/shared/StudioControls';
import type { CommunityAlbumSummary } from '@/lib/communityTypes';
import {
  buildCreateLevelPayload,
  buildLevelClipboardSnapshot,
  clearStoredClipboard,
  describeLevelApiError,
  nextCopyTitle,
  readStoredClipboard,
  writeStoredClipboard,
  type LevelClipboardSnapshot,
} from './levelStudioClipboard';

export type { CustomLevelDetail, CustomLevelSummary } from '@/lib/editor/editorModel';

interface LevelStudioProps {
  userId: string | null;
  initialTab?: Tab;
  initialTrack?: Track | null;
  initialTrackNonce?: number;
  initialLevelId?: string | null;
  initialLevelNonce?: number;
  onPlay: (level: CustomLevelDetail, options?: { playtest?: boolean }) => void;
  onBack: () => void;
  onEditorPreviewChange?: (playing: boolean) => void;
  suspended?: boolean;
}

type Tab = 'mine' | 'albums' | 'explore' | 'official' | 'admin';

const DIFFICULTIES: LevelDifficulty[] = ['Easy', 'Normal', 'Hard', 'Convert', 'Expert', 'Unclassified'];
const DIFFICULTY_LABEL: Record<string, string> = { Easy: 'Fácil', Normal: 'Normal', Hard: 'Difícil', Convert: 'Muy difícil', Expert: 'Experto', Unclassified: 'Sin clasificar' };
const STATUS_LABEL = { draft: 'BORRADOR', published: 'PUBLICADO' } as const;

const TAB_META: Record<Tab, { label: string; icon: string }> = {
  mine: { label: 'MIS MELODEVYLS', icon: 'music' },
  albums: { label: 'ÁLBUMES', icon: 'stack' },
  explore: { label: 'EXPLORAR MELODEVYLS', icon: 'globe' },
  official: { label: 'MELODEVYLS OFICIALES', icon: 'shield' },
  admin: { label: 'ADMIN', icon: 'admin-panel-settings' },
};

async function getToken() {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function authedFetch(input: string, init: RequestInit = {}) {
  const token = await getToken();
  let elevation = '';
  try {
    elevation = typeof window !== 'undefined' ? window.sessionStorage.getItem('ciszu-staff-elevation:muzicmania') ?? '' : '';
  } catch { /* storage no disponible */ }
  return fetch(input, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(elevation ? { 'x-staff-elevation': elevation } : {}),
    },
  });
}

async function readError(response: Response) {
  try {
    const data = (await response.json()) as { error?: string; issue?: string; message?: string };
    return data.message ?? data.issue ?? data.error ?? 'Error';
  } catch {
    return 'Error';
  }
}

function trackOf(trackId: string): Track | undefined {
  return TRACKS_DATA.find((track) => track.id === trackId);
}

function PasteGlyph({ size = 10, className = '' }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} fill="currentColor" aria-hidden="true" className={`shrink-0 ${className}`.trim()}>
      <path d="M104.6 48H64C28.7 48 0 76.7 0 112V384c0 35.3 28.7 64 64 64h96V400H64c-8.8 0-16-7.2-16-16V112c0-8.8 7.2-16 16-16H80c0 17.7 14.3 32 32 32h72.4C202 108.4 227.6 96 256 96h62c-7.1-27.6-32.2-48-62-48H215.4C211.6 20.9 188.2 0 160 0s-51.6 20.9-55.4 48zM144 56a16 16 0 1 1 32 0 16 16 0 1 1 -32 0zM448 464H256c-8.8 0-16-7.2-16-16V192c0-8.8 7.2-16 16-16l140.1 0L464 243.9V448c0 8.8-7.2 16-16 16zM256 512H448c35.3 0 64-28.7 64-64V243.9c0-12.7-5.1-24.9-14.1-33.9l-67.9-67.9c-9-9-21.2-14.1-33.9-14.1H256c-35.3 0-64 28.7-64 64V448c0 35.3 28.7 64 64 64z" />
    </svg>
  );
}

function CloneGlyph({ size = 10, className = '' }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} fill="currentColor" aria-hidden="true" className={`shrink-0 ${className}`.trim()}>
      <path d="M64 464H288c8.8 0 16-7.2 16-16V384h48v64c0 35.3-28.7 64-64 64H64c-35.3 0-64-28.7-64-64V224c0-35.3 28.7-64 64-64h64v48H64c-8.8 0-16 7.2-16 16V448c0 8.8 7.2 16 16 16zM224 304H448c8.8 0 16-7.2 16-16V64c0-8.8-7.2-16-16-16H224c-8.8 0-16 7.2-16 16V288c0 8.8 7.2 16 16 16zm-64-16V64c0-35.3 28.7-64 64-64H448c35.3 0 64 28.7 64 64V288c0 35.3-28.7 64-64 64H224c-35.3 0-64-28.7-64-64z" />
    </svg>
  );
}

function formatDate(value: string | null) {
  if (!value) return 'Sin declarar';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Sin declarar' : date.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDuration(seconds?: number | null) {
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) return 'Duración sin declarar';
  return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
}

function authorLabelOf(level: CustomLevelSummary): string {
  if (level.official) return 'MuzicMania';
  const author = (level.author ?? '').trim();
  if (author && author !== 'Sin autor declarado' && author !== 'MuzicMania') return author;
  const uploader = resolveUploaderName(level, '');
  if (uploader) return uploader;
  if (level.audio_url) {
    const declared = (level.artist ?? '').trim();
    if (declared) return declared;
  }
  return UNDECLARED_UPLOADER;
}

function uploaderLabelOf(level: CustomLevelSummary): string {
  if (level.official) return 'MuzicMania';
  return resolveUploaderName(level, UNDECLARED_UPLOADER);
}

function daysUntilPurge(deletedAt?: string | null): number | null {
  if (!deletedAt) return null;
  const stamp = Date.parse(deletedAt);
  if (!Number.isFinite(stamp)) return null;
  const elapsed = Date.now() - stamp;
  const remaining = LEVEL_TRASH_RETENTION_DAYS * 24 * 60 * 60 * 1000 - elapsed;
  if (remaining <= 0) return 0;
  return Math.ceil(remaining / (24 * 60 * 60 * 1000));
}

function StatusBadge({ level, deleted }: { level: CustomLevelSummary; deleted: boolean }) {
  const published = level.status === 'published';
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {deleted ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-rose-300">
          <Icon name="delete" size={8} /> BORRADO
        </span>
      ) : (
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${
          published
            ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-400'
            : 'border-amber-400/35 bg-amber-400/10 text-amber-300'
        }`}>
          <Icon name={published ? 'check' : 'edit'} size={8} />
          {STATUS_LABEL[level.status]}
        </span>
      )}
      {level.official && (
        <span className="inline-flex items-center gap-1 rounded-full border border-neon-purple/30 bg-neon-purple/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-neon-purple">
          <Icon name="shield" size={8} /> MUZICMANIA OFICIAL
        </span>
      )}
      {level.archived && !deleted && (
        <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/45">
          <Icon name="archive" size={8} /> ARCHIVADO
        </span>
      )}
    </div>
  );
}

function TrackThumb({ trackId, coverUrl, albumName, size = 'h-14 w-14' }: { trackId?: string; coverUrl?: string | null; albumName?: string | null; size?: string }) {
  const [failed, setFailed] = useState(false);
  const knownTrack = trackId ? trackOf(trackId) : undefined;
  const src = coverUrl || (knownTrack ? trackCover(knownTrack.id) : '');
  const undeclaredAlbum = isUndeclaredAlbumName(albumName);
  return (
    <span className={`relative block ${size} shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]`}>
      {src && !failed ? (
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : undeclaredAlbum ? (
        <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-500/10 via-black to-neon-pink/10 text-rose-300/70">
          <SadFaceIcon size={22} />
        </span>
      ) : (
        <span className="flex h-full w-full items-center justify-center text-white/25">
          <Icon name="music" size={18} />
        </span>
      )}
    </span>
  );
}

function DetailChip({ icon, label, value, tone = 'default', title }: { icon?: string; label: string; value: React.ReactNode; tone?: 'default' | 'muted' | 'amber' | 'rose' | 'emerald'; title?: string }) {
  const toneClass = tone === 'amber'
    ? 'border-amber-400/25 bg-amber-400/[0.06] text-amber-200/90'
    : tone === 'rose'
      ? 'border-rose-400/25 bg-rose-400/[0.05] text-rose-200/90'
      : tone === 'emerald'
        ? 'border-emerald-400/25 bg-emerald-400/[0.06] text-emerald-200/90'
        : tone === 'muted'
          ? 'border-white/10 bg-white/[0.02] text-white/35'
          : 'border-white/10 bg-black/35 text-white/60';
  return (
    <span title={title ?? `${label}: ${typeof value === 'string' || typeof value === 'number' ? value : label}`} className={`inline-flex min-w-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[8px] font-bold uppercase tracking-widest ${toneClass}`}>
      {icon ? <Icon name={icon} size={9} className="shrink-0 opacity-75" /> : null}
      <span className="shrink-0 opacity-55">{label}</span>
      <span className="truncate text-white/80 normal-case tracking-normal">{value}</span>
    </span>
  );
}

function AlbumChip({ level }: { level: CustomLevelSummary }) {
  const name = level.album?.name?.trim();
  const undeclared = isUndeclaredAlbumName(name);
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[8px] font-bold uppercase tracking-widest ${
      undeclared ? 'border-rose-400/25 bg-rose-400/[0.05] text-rose-200/90' : 'border-white/10 bg-black/35 text-white/60'
    }`} title={`Álbum: ${name || UNDECLARED_ALBUM}`}>
      {undeclared ? <SadFaceIcon size={10} className="shrink-0 text-rose-300/80" /> : <Icon name="stack" size={9} className="shrink-0 opacity-70" />}
      <span className="shrink-0 opacity-55">ÁLBUM</span>
      <span className="truncate text-white/80 normal-case tracking-normal">{name || UNDECLARED_ALBUM}</span>
    </span>
  );
}

export default function LevelStudio({ userId, initialTab = 'mine', initialTrack = null, initialTrackNonce = 0, initialLevelId = null, initialLevelNonce = 0, onPlay, onBack, onEditorPreviewChange, suspended = false }: LevelStudioProps) {
  const { toast } = useToast();
  const debug = useDebugMode();
  const canOfficial = debug.features.officialEditor && Boolean(userId);
  const canAdmin = canOfficial && (debug.staff?.role === 'owner' || debug.staff?.role === 'admin');
  const [tab, setTab] = useState<Tab>(initialTab);

  const [levels, setLevels] = useState<CustomLevelSummary[]>([]);
  const [ownedLevels, setOwnedLevels] = useState<CustomLevelSummary[]>([]);
  const [albums, setAlbums] = useState<CommunityAlbumSummary[]>([]);
  const [albumsLoading, setAlbumsLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [difficulty, setDifficulty] = useState<'all' | LevelDifficulty>('all');
  const [showPublished, setShowPublished] = useState(true);
  const [showDrafts, setShowDrafts] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);
  const [likedLevels, setLikedLevels] = useState<Set<string>>(new Set());
  const [albumCreateTick, setAlbumCreateTick] = useState(0);

  const [editorProject, setEditorProject] = useState<EditorProjectState | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [rhythmorConfigOpen, setRhythmorConfigOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CustomLevelSummary | null>(null);
  const [donateTarget, setDonateTarget] = useState<CustomLevelSummary | null>(null);
  const [donateBusy, setDonateBusy] = useState(false);
  const [clipboard, setClipboard] = useState<LevelClipboardSnapshot | null>(null);
  const [copyingId, setCopyingId] = useState<string | null>(null);
  const [cloningId, setCloningId] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);

  const loadOwnedLevels = useCallback(async () => {
    if (!userId) {
      setOwnedLevels([]);
      return;
    }
    try {
      const response = await authedFetch('/api/levels?scope=mine');
      if (!response.ok) return;
      const data = (await response.json()) as { levels?: CustomLevelSummary[] };
      setOwnedLevels(Array.isArray(data.levels) ? data.levels : []);
    } catch {
      /* el selector de proyectos sigue funcionando con lo ya cargado */
    }
  }, [userId]);

  const loadAlbums = useCallback(async () => {
    setAlbumsLoading(true);
    try {
      const response = await (userId ? authedFetch('/api/albums') : fetch('/api/albums'));
      if (!response.ok) return;
      const data = (await response.json()) as { albums?: CommunityAlbumSummary[] };
      setAlbums(Array.isArray(data.albums) ? data.albums : []);
    } catch {
      /* la lista de álbumes se reintenta al refrescar la biblioteca */
    } finally {
      setAlbumsLoading(false);
    }
  }, [userId]);

  const loadMineLevels = useCallback(async () => {
    if (!userId) {
      setLevels([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await authedFetch('/api/levels?scope=mine&state=all');
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json()) as { levels?: CustomLevelSummary[] };
      setLevels(Array.isArray(data.levels) ? data.levels : []);
    } catch (cause) {
      setLevels([]);
      setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los niveles.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const loadBrowseLevels = useCallback(async () => {
    if (tab === 'albums' || tab === 'mine') {
      setLoading(false);
      return;
    }
    if ((tab === 'official' && !canOfficial) || (tab === 'admin' && !canAdmin)) {
      setLevels([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ scope: tab });
      if (tab === 'explore' && query.trim()) params.set('q', query.trim());
      if (difficulty !== 'all') params.set('difficulty', difficulty);
      const response = await fetch(`/api/levels?${params}`);
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json()) as { levels?: CustomLevelSummary[] };
      setLevels(Array.isArray(data.levels) ? data.levels : []);
    } catch (cause) {
      setLevels([]);
      setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los niveles.');
    } finally {
      setLoading(false);
    }
  }, [tab, canOfficial, canAdmin, query, difficulty]);

  useEffect(() => {
    if (tab === 'mine') {
      void loadMineLevels();
      return;
    }
    const timer = window.setTimeout(() => { void loadBrowseLevels(); }, tab === 'explore' ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [tab, loadMineLevels, loadBrowseLevels]);

  useEffect(() => {
    void loadOwnedLevels();
  }, [loadOwnedLevels]);

  useEffect(() => {
    void loadAlbums();
  }, [loadAlbums]);

  useEffect(() => {
    setClipboard(readStoredClipboard(userId));
  }, [userId]);

  const refreshLibrary = useCallback(async () => {
    await Promise.all([
      tab === 'mine' ? loadMineLevels() : loadBrowseLevels(),
      loadOwnedLevels(),
      loadAlbums(),
    ]);
  }, [tab, loadMineLevels, loadBrowseLevels, loadOwnedLevels, loadAlbums]);

  const fetchDetail = useCallback(async (id: string) => {
    const response = await authedFetch(`/api/levels/${id}`);
    if (!response.ok) throw new Error(await readError(response));
    const data = (await response.json()) as { level?: CustomLevelDetail };
    if (!data.level) throw new Error('Nivel no encontrado.');
    return data.level;
  }, []);

  const refreshMineLibrary = useCallback(async () => {
    await Promise.all([loadMineLevels(), loadOwnedLevels(), loadAlbums()]);
  }, [loadMineLevels, loadOwnedLevels, loadAlbums]);

  const createCopyFromSnapshot = useCallback(async (snapshot: LevelClipboardSnapshot) => {
    const usedTitles = new Set(levels.map((item) => item.title.trim().toLowerCase()));
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const title = nextCopyTitle(snapshot.title, usedTitles);
      const response = await authedFetch('/api/levels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildCreateLevelPayload(snapshot, title)),
      });
      if (response.ok) {
        const data = (await response.json().catch(() => ({}))) as { id?: string };
        if (!data.id) throw new Error('No se pudo crear la copia del nivel.');
        return { id: data.id, title };
      }
      if (response.status === 409) {
        usedTitles.add(title.trim().toLowerCase());
        continue;
      }
      throw new Error(describeLevelApiError(await readError(response), 'No se pudo crear la copia del nivel.'));
    }
    throw new Error('Ya existen demasiadas copias con ese título. Renombra el nivel original o elimina una copia.');
  }, [levels]);

  const copyLevel = async (level: CustomLevelSummary) => {
    if (!userId) {
      toast('Inicia sesión para copiar niveles.', 'error');
      return;
    }
    setSaving(true);
    setCopyingId(level.id);
    try {
      const detail = await fetchDetail(level.id);
      const snapshot = buildLevelClipboardSnapshot(detail);
      const persisted = writeStoredClipboard(userId, snapshot);
      setClipboard(snapshot);
      toast(
        persisted
          ? `"${level.title}" copiado. Usa Pegar para crear un borrador.`
          : `"${level.title}" copiado solo en esta sesión (almacenamiento local no disponible).`,
        'success',
      );
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '';
      toast(describeLevelApiError(message, 'No se pudo copiar el nivel.'), 'error');
    } finally {
      setCopyingId(null);
      setSaving(false);
    }
  };

  const cloneLevel = async (level: CustomLevelSummary) => {
    if (!userId) {
      toast('Inicia sesión para clonar niveles.', 'error');
      return;
    }
    setSaving(true);
    setCloningId(level.id);
    try {
      const detail = await fetchDetail(level.id);
      const created = await createCopyFromSnapshot(buildLevelClipboardSnapshot(detail));
      setShowDrafts(true);
      await refreshMineLibrary();
      toast(`Nivel clonado como borrador: "${created.title}".`, 'success');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '';
      toast(describeLevelApiError(message, 'No se pudo clonar el nivel.'), 'error');
    } finally {
      setCloningId(null);
      setSaving(false);
    }
  };

  const pasteLevel = async () => {
    if (!userId) {
      toast('Inicia sesión para pegar niveles.', 'error');
      return;
    }
    if (!clipboard) {
      toast('No hay ningún nivel copiado.', 'error');
      return;
    }
    setSaving(true);
    setPasting(true);
    try {
      const created = await createCopyFromSnapshot(clipboard);
      setShowDrafts(true);
      setTab('mine');
      await refreshMineLibrary();
      toast(`Nivel pegado como borrador: "${created.title}".`, 'success');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '';
      toast(describeLevelApiError(message, 'No se pudo pegar el nivel.'), 'error');
    } finally {
      setPasting(false);
      setSaving(false);
    }
  };

  const discardClipboard = () => {
    clearStoredClipboard(userId);
    setClipboard(null);
    toast('Portapapeles de niveles vaciado.', 'info');
  };

  const openEditorWith = useCallback((project: EditorProjectState) => {
    setEditorProject(project);
    setEditorKey((value) => value + 1);
  }, []);

  const openNew = (albumId?: string) => {
    if (!userId) {
      toast('Inicia sesión para crear niveles.', 'error');
      return;
    }
    openEditorWith({ ...createEmptyProject(TRACKS_DATA[0]), ...(albumId ? { albumId } : {}) });
  };

  const openNewForAlbum = (albumId: string) => {
    setTab('mine');
    openNew(albumId);
  };

  useEffect(() => {
    if (!initialTrack || !initialTrackNonce) return;
    if (!userId) {
      toast('Inicia sesión para crear un proyecto con esta canción.', 'error');
      return;
    }
    setTab('mine');
    openEditorWith(createEmptyProject(initialTrack));
    // El nonce cambia solo cuando el reproductor envía una canción nueva.
  }, [initialTrackNonce]);

  const openNewOfficial = (track: Track) => {
    if (!canOfficial) return;
    openEditorWith({
      ...createEmptyProject(track),
      title: track.name,
      description: `Nivel oficial de ${track.name}.`,
      official: true,
      officialSlot: track.id,
      complexity: complexityForDifficulty(track.difficulty),
      difficulty: track.difficulty,
      bpm: track.bpm,
    });
  };

  const openOfficialReal = (track: Track) => {
    if (!canOfficial) return;
    const loaded = getLevel(track.id, 'normal') ?? getLevel(track.id, 'hard');
    if (!loaded) {
      toast('No se encontró el chart oficial real de este track.', 'error');
      return;
    }
    const existing = levels.find((row) => row.official_slot === track.id);
    const base = createEmptyProject(track);
    const notes = loaded.chart.notes.map((note) => ({ ...note }));
    const events = loaded.events.events.map((event, index) => ({
      ...event,
      id: event.id ?? `ev_${index}_${Math.random().toString(36).slice(2, 7)}`,
    }));
    openEditorWith({
      ...base,
      id: existing?.id ?? null,
      status: existing?.status ?? 'draft',
      title: existing?.title || track.name,
      description: loaded.config.description || existing?.description || `Nivel oficial de ${track.name}.`,
      official: true,
      officialSlot: track.id,
      trackId: track.id,
      complexity: complexityForDifficulty(loaded.config.difficulty),
      difficulty: loaded.config.difficulty,
      bpm: loaded.config.bpm,
      chartOffset: Number(loaded.chart.offset ?? loaded.config.offset ?? 0),
      durationSec: loaded.config.durationSec,
      artist: 'MuzicMania',
      artistLocked: true,
      audioUrl: '',
      coverUrl: '',
      notes,
      events,
      elements: [],
      recordings: [],
      publishedAt: existing?.published_at ?? null,
    });
    toast(`Chart oficial real de ${track.name} cargado (${notes.length} flechas).`, 'success');
  };

  const openEdit = async (id: string) => {
    setSaving(true);
    try {
      const level = await fetchDetail(id);
      openEditorWith(projectFromLevelDetail(level, TRACKS_DATA));
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo abrir el nivel.', 'error');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => {
    if (!initialLevelId || !initialLevelNonce) return;
    if (!userId) {
      toast('Inicia sesión para editar tus niveles.', 'error');
      return;
    }
    setTab('mine');
    void openEdit(initialLevelId);
    // El nonce cambia solo cuando otra vista solicita abrir un nivel concreto.
  }, [initialLevelNonce]);

  const patchLevel = async (id: string, body: Record<string, unknown>, success: string) => {
    setSaving(true);
    try {
      const response = await authedFetch(`/api/levels/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(await readError(response));
      toast(success, 'success');
      await refreshLibrary();
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo actualizar el nivel.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setSaving(true);
    try {
      const response = await authedFetch(`/api/levels/${target.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(await readError(response));
      toast(`"${target.title}" se movió a Borrados. Podrás recuperarlo durante ${LEVEL_TRASH_RETENTION_DAYS} días.`, 'success');
      setDeleteTarget(null);
      await refreshLibrary();
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo eliminar el nivel.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const restoreLevel = (level: CustomLevelSummary) => {
    void patchLevel(level.id, { restore: true }, 'Nivel recuperado.');
  };

  const likeLevel = async (level: CustomLevelSummary) => {
    if (!userId) {
      toast('Inicia sesión para dar like y ganar recompensas.', 'error');
      return;
    }
    if (likedLevels.has(level.id)) return;
    try {
      const response = await authedFetch(`/api/levels/${level.id}/like`, { method: 'POST' });
      const data = (await response.json().catch(() => ({}))) as { likes?: number; error?: string };
      if (!response.ok) {
        toast(data.error === 'self_like' ? 'No puedes dar like a tu propio nivel.' : 'No se pudo registrar el like.', 'error');
        return;
      }
      setLevels((current) => current.map((row) => row.id === level.id ? { ...row, likes: Number(data.likes ?? row.likes) } : row));
      setLikedLevels((current) => new Set(current).add(level.id));
      toast('Like registrado. El creador recibió su recompensa.', 'success');
    } catch {
      toast('No se pudo registrar el like.', 'error');
    }
  };

  const openDonate = (level: CustomLevelSummary) => {
    if (!userId) {
      toast('Inicia sesión para apoyar al creador.', 'error');
      return;
    }
    setDonateTarget(level);
  };

  const confirmDonate = async (rawValue: string) => {
    if (!donateTarget) return;
    const amount = Number(rawValue);
    if (!Number.isInteger(amount) || amount < 1) return;
    setDonateBusy(true);
    try {
      await donateToCreator(donateTarget.id, amount);
      toast(`Donaste ${amount} Beatz al creador.`, 'success');
      setDonateTarget(null);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'donation_failed';
      toast(message === 'self_donation' ? 'No puedes donar a tu propio nivel.' : message === 'insufficient_points' ? 'No tienes Beatz suficientes.' : 'No se pudo completar la donación.', 'error');
    } finally {
      setDonateBusy(false);
    }
  };

  const playLevel = async (level: CustomLevelSummary) => {
    setSaving(true);
    try {
      onPlay(await fetchDetail(level.id));
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo cargar el nivel.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const difficultyOptions = useMemo(() => [
    { value: 'all', label: 'Todas las dificultades', icon: 'sort', description: 'Sin filtrar por dificultad' },
    ...DIFFICULTIES.map((item) => ({
      value: item,
      label: DIFFICULTY_LABEL[item] ?? item,
      icon: 'star',
      description: item,
      color: item === 'Easy' ? '#34d399' : item === 'Normal' ? '#22d3ee' : item === 'Hard' ? '#a78bfa' : item === 'Convert' ? '#f472b6' : item === 'Expert' ? '#f59e0b' : '#94a3b8',
    })),
  ], []);

  const ownedStats = useMemo(() => {
    const counts = { published: 0, draft: 0, archived: 0, deleted: 0 };
    for (const level of levels) {
      if (level.deleted_at) counts.deleted += 1;
      else if (level.archived) counts.archived += 1;
      else if (level.status === 'published') counts.published += 1;
      else counts.draft += 1;
    }
    return counts;
  }, [levels]);

  const visibleLevels = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchesDifficulty = (level: CustomLevelSummary) => difficulty === 'all' || level.difficulty === difficulty;
    const matchesQuery = (level: CustomLevelSummary) => {
      if (!q) return true;
      return [level.title, level.description, level.author, level.artist, level.album?.name, level.publisher?.display_name, level.publisher?.username]
        .some((value) => String(value ?? '').toLowerCase().includes(q));
    };
    if (tab !== 'mine') {
      return levels.filter((level) => !level.deleted_at && matchesDifficulty(level));
    }
    return levels.filter((level) => {
      const deleted = Boolean(level.deleted_at);
      if (deleted ? !showDeleted : level.archived ? !showArchived : level.status === 'published' ? !showPublished : !showDrafts) return false;
      return matchesDifficulty(level) && matchesQuery(level);
    });
  }, [tab, levels, query, difficulty, showPublished, showDrafts, showArchived, showDeleted]);

  const tabs = useMemo<Tab[]>(
    () => ['mine', 'albums', 'explore', ...(canOfficial ? ['official' as Tab] : []), ...(canAdmin ? ['admin' as Tab] : [])],
    [canOfficial, canAdmin],
  );

  if (editorProject) {
    return (
      <div className="w-full max-w-[1540px]">
        <LevelEditor
          key={editorKey}
          userId={userId}
          canOfficial={canOfficial}
          initialProject={editorProject}
          ownedLevels={ownedLevels}
          albums={albums}
          onRefreshAlbums={loadAlbums}
          onClose={() => {
            setEditorProject(null);
            void refreshLibrary();
          }}
          onLoadProject={fetchDetail}
          onReloadProjects={refreshLibrary}
          onSaved={refreshLibrary}
          onPlaytest={(draft) => onPlay(draft, { playtest: true })}
          onPreviewPlaybackChange={onEditorPreviewChange}
          suspended={suspended}
        />
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:bg-white/10 hover:text-white">
          <Icon name="chevronRight" size={13} className="rotate-180" /> Volver al menú
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {userId && clipboard && tab !== 'mine' && (
            <button
              type="button"
              disabled={saving || pasting}
              onClick={() => void pasteLevel()}
              title={`Pegar copia de "${clipboard.title}" como borrador`}
              aria-label={`Pegar copia de ${clipboard.title} como borrador`}
              className="inline-flex items-center gap-2 rounded-xl border border-neon-pink/40 bg-neon-pink/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-neon-pink transition hover:bg-neon-pink/20 disabled:opacity-40"
            >
              {pasting ? <Icon name="refresh" size={13} className="animate-spin" /> : <PasteGlyph size={13} />}
              {pasting ? 'Pegando…' : 'Pegar'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setRhythmorConfigOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            <Icon name="settings" size={13} /> Config
          </button>
          {tab === 'albums' ? (
            <button type="button" onClick={() => setAlbumCreateTick((value) => value + 1)} className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-emerald-300 transition hover:bg-emerald-400/20">
              <Icon name="add" size={14} /> Crear álbum
            </button>
          ) : tab === 'explore' ? (
            <button type="button" onClick={() => setTab('mine')} className="inline-flex items-center gap-2 rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan/20">
              <Icon name="edit" size={14} /> Editar en Melodevyls
            </button>
          ) : (
            <button type="button" onClick={() => openNew()} className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-emerald-300 transition hover:bg-emerald-400/20">
              <Icon name="add" size={14} /> Crear Melodevyl
            </button>
          )}
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-header text-3xl font-black uppercase italic tracking-tighter text-white sm:text-4xl">RHYTHMOR</h2>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white/35">Editor profesional de Melodevyls: preview, timelines, capas, keyframes y eventos por flecha.</p>
        </div>
        <div className="flex flex-wrap rounded-xl border border-white/10 bg-black/35 p-1">
          {tabs.map((item) => {
            const meta = TAB_META[item];
            const active = tab === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${active ? 'bg-white/10 text-white' : 'text-white/35 hover:text-white'}`}
              >
                <Icon name={meta.icon} size={12} className={active ? 'text-neon-cyan' : 'opacity-70'} />
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={`${tab === 'albums' ? 'hidden' : ''} mb-3 flex flex-wrap items-center gap-2`}>
        {(tab === 'mine' || tab === 'explore') && (
          <label className="flex min-w-[13rem] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 focus-within:border-neon-cyan/50">
            <Icon name="search" size={13} className="shrink-0 text-white/30" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={tab === 'mine' ? 'Buscar mis Melodevyls por título, álbum o autor…' : 'Buscar por título o descripción…'}
              className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-white/25"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="shrink-0 text-white/35 hover:text-white" aria-label="Limpiar búsqueda">
                <Icon name="close" size={11} />
              </button>
            )}
          </label>
        )}
        {tab !== 'official' && (
          <StudioSelect
            value={difficulty}
            onChange={(value) => setDifficulty(value as typeof difficulty)}
            options={difficultyOptions}
            ariaLabel="Filtrar por dificultad"
            buttonClassName="flex min-w-[11.5rem] items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-left text-[8px] font-black uppercase tracking-widest text-white/60 outline-none transition hover:border-white/25 hover:text-white"
            zIndex={80}
          />
        )}
      </div>

      {tab === 'mine' && userId && clipboard && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neon-pink/25 bg-neon-pink/[0.04] px-3 py-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <PasteGlyph size={12} className="text-neon-pink" />
            <p className="min-w-0 truncate text-[8px] font-bold uppercase tracking-widest text-white/45">
              Nivel copiado: <span className="text-white/85 normal-case tracking-normal">{clipboard.title}</span>
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={saving || pasting}
              onClick={() => void pasteLevel()}
              title={`Pegar copia de "${clipboard.title}" como borrador`}
              aria-label={`Pegar copia de ${clipboard.title} como borrador`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neon-pink/35 bg-neon-pink/10 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-neon-pink transition hover:bg-neon-pink/20 disabled:opacity-40"
            >
              {pasting ? <Icon name="refresh" size={10} className="animate-spin" /> : <PasteGlyph size={10} />}
              {pasting ? 'Pegando…' : 'Pegar como borrador'}
            </button>
            <button
              type="button"
              disabled={saving || pasting}
              onClick={discardClipboard}
              title="Descartar nivel copiado"
              aria-label="Descartar nivel copiado"
              className="inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/5 p-1.5 text-white/45 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
            >
              <Icon name="close" size={10} />
            </button>
          </div>
        </div>
      )}

      {tab === 'mine' && userId && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {([
            { key: 'published', label: 'Ver publicados', icon: 'check', active: showPublished, set: setShowPublished, count: ownedStats.published, activeClass: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300' },
            { key: 'draft', label: 'Ver borradores', icon: 'edit', active: showDrafts, set: setShowDrafts, count: ownedStats.draft, activeClass: 'border-amber-400/40 bg-amber-400/10 text-amber-300' },
            { key: 'archived', label: 'Ver archivados', icon: 'archive', active: showArchived, set: setShowArchived, count: ownedStats.archived, activeClass: 'border-white/25 bg-white/10 text-white/75' },
            { key: 'deleted', label: 'Ver borrados', icon: 'delete', active: showDeleted, set: setShowDeleted, count: ownedStats.deleted, activeClass: 'border-rose-400/40 bg-rose-500/10 text-rose-300' },
          ] as Array<{ key: string; label: string; icon: string; active: boolean; set: (value: (current: boolean) => boolean) => void; count: number; activeClass: string }>).map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={item.active}
              onClick={() => item.set((value) => !value)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                item.active ? item.activeClass : 'border-white/10 bg-black/35 text-white/35 hover:text-white/70'
              }`}
            >
              <Icon name={item.icon} size={11} />
              {item.label}
              <span className={`rounded-full px-1.5 py-0.5 text-[7px] ${item.active ? 'bg-black/30' : 'bg-white/5'}`}>{item.count}</span>
            </button>
          ))}
        </div>
      )}

      {error && <p className="mb-3 rounded-xl border border-red-400/20 bg-red-400/5 px-3 py-2 text-[10px] text-red-300">{error}</p>}

      {tab === 'albums' ? (
        <AlbumPanel userId={userId} albums={albums} loading={albumsLoading} onRefresh={loadAlbums} onCreateLevel={openNewForAlbum} createSignal={albumCreateTick} />
      ) : tab === 'mine' && !userId ? (
        <div className="rounded-3xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center">
          <Icon name="lock" size={28} className="mx-auto mb-3 text-white/20" />
          <p className="text-sm font-bold text-white/60">Inicia sesión para crear y gestionar tus niveles.</p>
          <Link href="/login" className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-neon-cyan">
            <Icon name="key" size={11} /> Iniciar sesión
          </Link>
        </div>
      ) : loading ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-32 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />)}
        </div>
      ) : tab === 'official' ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {TRACKS_DATA.map((track) => {
            const level = levels.find((row) => row.official_slot === track.id);
            return (
              <article key={track.id} className="rounded-2xl border border-neon-purple/20 bg-black/40 p-3">
                <div className="flex gap-3">
                  <TrackThumb trackId={track.id} size="h-14 w-14" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate font-header text-sm font-black uppercase text-white">{track.name}</h3>
                        <p className="truncate text-[9px] font-bold uppercase tracking-widest text-white/35">Nivel oficial · {level ? `${level.bpm} BPM` : 'chart base'}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-neon-purple/30 bg-neon-purple/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-neon-purple">
                        <Icon name="shield" size={8} /> MUZICMANIA OFICIAL
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button type="button" disabled={saving} onClick={() => openOfficialReal(track)} className="inline-flex items-center gap-1.5 rounded-lg border border-neon-purple/45 bg-neon-purple/20 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-neon-purple disabled:opacity-40">
                        <Icon name="download" size={9} /> Cargar chart oficial real (editable)
                      </button>
                      {level ? (
                        <>
                          <button type="button" disabled={saving} onClick={() => void openEdit(level.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-white/60 hover:text-white disabled:opacity-40">
                            <Icon name="edit" size={9} /> Editar override guardado
                          </button>
                          <button type="button" disabled={saving} onClick={() => void playLevel(level)} className="inline-flex items-center gap-1.5 rounded-lg border border-neon-cyan/30 bg-neon-cyan/10 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-neon-cyan disabled:opacity-40">
                            <Icon name="play" size={9} /> Probar
                          </button>
                        </>
                      ) : (
                        <button type="button" onClick={() => openNewOfficial(track)} className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-white/55">
                          <Icon name="add" size={9} /> Crear vacío
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : visibleLevels.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center">
          <Icon name={tab === 'mine' && showDeleted && !showPublished && !showDrafts && !showArchived ? 'delete' : 'music'} size={28} className="mx-auto mb-3 text-white/20" />
          <p className="text-sm font-bold text-white/60">
            {tab === 'mine'
              ? (query.trim() || difficulty !== 'all'
                ? 'No hay Melodevyls que coincidan con la búsqueda o el filtro.'
                : showDeleted && !showPublished && !showDrafts && !showArchived
                  ? 'No tienes niveles borrados.'
                  : 'No tienes Melodevyls que mostrar con esos filtros.')
              : 'No hay niveles que coincidan con la búsqueda.'}
          </p>
          {tab === 'mine' && <button type="button" onClick={() => openNew()} className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-emerald-300"><Icon name="add" size={12} /> Crear el primero</button>}
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {visibleLevels.map((level) => {
            const deleted = Boolean(level.deleted_at);
            const uploaderLabel = uploaderLabelOf(level);
            const authorLabel = authorLabelOf(level);
            const albumName = level.album?.name?.trim();
            const undeclaredAlbum = isUndeclaredAlbumName(albumName);
            const complexityKey = (level.complexity && level.complexity in COMPLEXITY_PRESETS)
              ? level.complexity as keyof typeof COMPLEXITY_PRESETS
              : (level.difficulty ? complexityForDifficultyName(level.difficulty) : null);
            const complexityText = complexityKey
              ? (COMPLEXITY_PRESETS[complexityKey]?.label ?? complexityLabel(complexityKey, level.difficulty))
              : 'Complejidad no declarada';
            const bpmValue = Number(level.bpm) > 0 ? `${Number(level.bpm)} BPM` : 'BPM sin declarar';
            const difficultyValue = level.difficulty ? (DIFFICULTY_LABEL[level.difficulty] ?? level.difficulty) : 'Dificultad no declarada';
            const purgeDays = deleted ? daysUntilPurge(level.deleted_at) : null;
            return (
              <article key={level.id} className={`rounded-2xl border p-3 transition ${deleted ? 'border-rose-400/20 bg-rose-500/[0.03]' : 'border-white/10 bg-black/40 hover:border-white/20'}`}>
                <div className="flex gap-3">
                  <div className="relative">
                    <TrackThumb trackId={level.track_id} coverUrl={level.cover_url || level.album?.cover_url} albumName={albumName} size="h-16 w-16" />
                    {level.official && (
                      <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full border border-neon-purple/40 bg-black text-neon-purple" title="MuzicMania oficial">
                        <Icon name="shield" size={9} />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate font-header text-sm font-black uppercase text-white">{level.title}</h3>
                        <p className="mt-0.5 inline-flex flex-wrap items-center gap-1.5 text-[8px] font-bold uppercase tracking-widest text-white/35">
                          <span className="inline-flex items-center gap-1"><Icon name="person" size={9} /> {uploaderLabel}</span>
                          <span className="opacity-40">·</span>
                          <span className="inline-flex items-center gap-1"><Icon name="music" size={9} /> {authorLabel}</span>
                        </p>
                      </div>
                      <StatusBadge level={level} deleted={deleted} />
                    </div>

                    <p className="mt-1.5 line-clamp-2 text-[10px] leading-relaxed text-white/40">{level.description?.trim() || 'Sin descripción.'}</p>

                    <div className="mt-2 flex flex-wrap gap-1">
                      <DetailChip icon="timer" label="BPM" value={bpmValue} tone={Number(level.bpm) > 0 ? 'default' : 'muted'} />
                      <DetailChip icon="gamepad" label="Dificultad" value={difficultyValue} tone={level.difficulty ? 'default' : 'muted'} />
                      <DetailChip icon="chart-bar" label="Complejidad" value={complexityText} tone={complexityKey ? 'default' : 'muted'} />
                      <DetailChip icon="clock" label="Duración" value={formatDuration(level.duration_sec)} tone={Number(level.duration_sec) > 0 ? 'default' : 'muted'} />
                      <AlbumChip level={level} />
                      <DetailChip icon="person" label="Subido por" value={uploaderLabel} tone={uploaderLabel === UNDECLARED_UPLOADER ? 'muted' : 'default'} />
                      <DetailChip icon="music" label="Autor" value={authorLabel} tone={authorLabel === UNDECLARED_UPLOADER ? 'muted' : 'default'} />
                      <DetailChip icon="play" label="Plays" value={Number(level.plays ?? 0).toLocaleString('es-VE')} />
                      <DetailChip icon="heart" label="Likes" value={Number(level.likes ?? 0).toLocaleString('es-VE')} />
                      <DetailChip icon="file-text" label="Licencia" value={level.license?.trim() || 'Licencia no declarada'} tone={level.license?.trim() ? 'default' : 'muted'} />
                      <DetailChip icon="calendar" label="Publicado" value={level.published_at ? formatDate(level.published_at) : 'Sin declarar'} tone={level.published_at ? 'default' : 'muted'} />
                      <DetailChip icon="update" label="Actualizado" value={formatDate(level.updated_at)} tone={level.updated_at ? 'default' : 'muted'} />
                    </div>

                    {deleted && (
                      <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-rose-400/25 bg-rose-500/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-rose-200">
                        <Icon name="clock" size={10} />
                        {purgeDays === 0
                          ? 'Se eliminará permanentemente hoy'
                          : `Se eliminará permanentemente en ${purgeDays ?? LEVEL_TRASH_RETENTION_DAYS} día${(purgeDays ?? LEVEL_TRASH_RETENTION_DAYS) === 1 ? '' : 's'}`}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {deleted ? (
                        <button type="button" disabled={saving} onClick={() => restoreLevel(level)} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-400/10 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-emerald-300 transition hover:bg-emerald-400/20 disabled:opacity-40">
                          <Icon name="refresh" size={10} /> Recuperar
                        </button>
                      ) : (
                        <>
                          <button type="button" disabled={saving} onClick={() => void playLevel(level)} className="inline-flex items-center gap-1.5 rounded-lg border border-neon-cyan/30 bg-neon-cyan/10 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan/20 disabled:opacity-40">
                            <Icon name="play" size={10} /> Probar
                          </button>
                          {tab === 'explore' && (
                            <>
                              <button type="button" disabled={likedLevels.has(level.id)} onClick={() => void likeLevel(level)} className="inline-flex items-center gap-1.5 rounded-lg border border-neon-pink/25 bg-neon-pink/10 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-neon-pink transition hover:bg-neon-pink/20 disabled:opacity-50">
                                <Icon name="heart" size={10} /> {level.likes} {likedLevels.has(level.id) ? 'GUSTADO' : 'LIKE'}
                              </button>
                              {level.user_id !== userId && (
                                <button type="button" disabled={saving} onClick={() => openDonate(level)} className="inline-flex items-center gap-1.5 rounded-lg border border-yellow-400/25 bg-yellow-400/5 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-yellow-300 transition hover:bg-yellow-400/10 disabled:opacity-40">
                                  <Icon name="money" size={10} /> Donar Beatz
                                </button>
                              )}
                            </>
                          )}
                          {(tab === 'mine' || tab === 'admin') && (
                            <>
                              <button type="button" disabled={saving} onClick={() => void openEdit(level.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/60 transition hover:text-white disabled:opacity-40">
                                <Icon name="edit" size={10} /> Editar
                              </button>
                              {tab === 'mine' && (
                                <>
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => void copyLevel(level)}
                                    title={`Copiar "${level.title}" al portapapeles de niveles`}
                                    aria-label={`Copiar ${level.title}`}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/60 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                                  >
                                    {copyingId === level.id ? <Icon name="refresh" size={10} className="animate-spin" /> : <Icon name="copy" size={10} />}
                                    {copyingId === level.id ? 'Copiando…' : 'Copiar'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => void cloneLevel(level)}
                                    title={`Clonar "${level.title}" como nuevo borrador`}
                                    aria-label={`Clonar ${level.title}`}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-neon-cyan/30 bg-neon-cyan/10 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan/20 disabled:opacity-40"
                                  >
                                    {cloningId === level.id ? <Icon name="refresh" size={10} className="animate-spin" /> : <CloneGlyph size={10} />}
                                    {cloningId === level.id ? 'Clonando…' : 'Clonar'}
                                  </button>
                                </>
                              )}
                              {!level.archived && (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => void patchLevel(level.id, { status: level.status === 'published' ? 'draft' : 'published' }, level.status === 'published' ? 'Nivel despublicado.' : 'Nivel publicado.')}
                                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest transition disabled:opacity-40 ${
                                    level.status === 'published'
                                      ? 'border-amber-400/25 bg-amber-400/5 text-amber-300/80 hover:bg-amber-400/10'
                                      : 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20'
                                  }`}
                                >
                                  <Icon name={level.status === 'published' ? 'eye-off' : 'eye'} size={10} />
                                  {level.status === 'published' ? 'Despublicar' : 'Publicar'}
                                </button>
                              )}
                              <button type="button" disabled={saving} onClick={() => void patchLevel(level.id, { archived: !level.archived }, level.archived ? 'Nivel restaurado.' : 'Nivel archivado.')} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/25 bg-amber-400/5 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-amber-300/80 transition hover:bg-amber-400/10 disabled:opacity-40">
                                <Icon name={level.archived ? 'refresh' : 'archive'} size={10} />
                                {level.archived ? 'Restaurar' : 'Archivar'}
                              </button>
                              <button type="button" disabled={saving} onClick={() => setDeleteTarget(level)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/20 bg-red-400/5 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-red-300/70 transition hover:bg-red-400/10 disabled:opacity-40">
                                <Icon name="delete" size={10} /> Eliminar
                              </button>
                            </>
                          )}
                        </>
                      )}
                    </div>
                    {tab === 'mine' && !deleted && <p className="mt-1.5 text-[7px] font-bold uppercase tracking-widest text-white/20">Actualizado {formatDate(level.updated_at)}</p>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="¿Eliminar este Melodevyl?"
        description={deleteTarget ? `"${deleteTarget.title}" se moverá a Borrados. Podrás recuperarlo durante ${LEVEL_TRASH_RETENTION_DAYS} días; después se eliminará permanentemente.` : ''}
        confirmLabel="Sí, eliminar"
        cancelLabel="Cancelar"
        tone="danger"
        icon="delete"
        busy={saving}
        onCancel={() => { if (!saving) setDeleteTarget(null); }}
        onConfirm={confirmDelete}
      />

      <PromptDialog
        open={Boolean(donateTarget)}
        title="Donar Beatz al creador"
        description={donateTarget ? `Apoya "${donateTarget.title}". Indica cuántos Beatz quieres donar.` : ''}
        label="Cantidad de Beatz"
        initialValue="50"
        placeholder="50"
        inputType="number"
        confirmLabel="Donar"
        icon="money"
        tone="amber"
        busy={donateBusy}
        validate={(value) => {
          const amount = Number(value);
          if (!Number.isInteger(amount) || amount < 1) return 'Escribe una cantidad entera mayor que 0.';
          return null;
        }}
        onCancel={() => { if (!donateBusy) setDonateTarget(null); }}
        onConfirm={confirmDonate}
      />

      <RhythmorConfigModal
        open={rhythmorConfigOpen}
        onClose={() => setRhythmorConfigOpen(false)}
      />
    </div>
  );
}
