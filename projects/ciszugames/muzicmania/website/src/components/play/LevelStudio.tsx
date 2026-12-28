'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Icon, useDebugMode, useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { TRACKS_DATA, type Track } from '@/data/tracks';
import { getLevel } from '@/data/levels';
import { trackCover } from '@/utils/musicAssets';
import type { LevelDifficulty } from '@/types/level';
import { donateToCreator } from '@/lib/economy/client';
import {
  complexityForDifficulty,
  createEmptyProject,
  projectFromLevelDetail,
  type CustomLevelDetail,
  type CustomLevelSummary,
  type EditorProjectState,
} from '@/lib/editor/editorModel';
import LevelEditor from './editor/LevelEditor';
import AlbumPanel from './AlbumPanel';
import type { CommunityAlbumSummary } from '@/lib/communityTypes';

export type { CustomLevelDetail, CustomLevelSummary } from '@/lib/editor/editorModel';

interface LevelStudioProps {
  userId: string | null;
  initialTab?: Tab;
  onPlay: (level: CustomLevelDetail, options?: { playtest?: boolean }) => void;
  onBack: () => void;
  onEditorPreviewChange?: (playing: boolean) => void;
}

type Tab = 'mine' | 'albums' | 'explore' | 'official' | 'admin';

const DIFFICULTIES: LevelDifficulty[] = ['Easy', 'Normal', 'Hard', 'Expert'];
const STATUS_LABEL = { draft: 'BORRADOR', published: 'PUBLICADO' } as const;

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

function formatDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: 'numeric' });
}

function LevelStatus({ level }: { level: CustomLevelSummary }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${
        level.status === 'published'
          ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-500'
          : 'border-amber-400/35 bg-amber-400/10 text-amber-500'
      }`}>
        {STATUS_LABEL[level.status]}
      </span>
      {level.official && (
        <span className="rounded-full border border-neon-purple/30 bg-neon-purple/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-neon-purple">
          MUZICMANIA OFICIAL
        </span>
      )}
      {level.archived && (
        <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/40">
          ARCHIVADO
        </span>
      )}
      <span className="rounded-full border border-white/10 bg-black/30 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/40">
        {level.difficulty}
      </span>
    </div>
  );
}

function TrackThumb({ trackId, coverUrl, size = 'h-12 w-12' }: { trackId?: string; coverUrl?: string | null; size?: string }) {
  const [failed, setFailed] = useState(false);
  const knownTrack = trackId ? trackOf(trackId) : undefined;
  const src = coverUrl || (knownTrack ? trackCover(knownTrack.id) : '');
  return (
    <span className={`relative ${size} shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5`}>
      {src && !failed ? (
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center text-white/25">
          <Icon name="music" size={18} />
        </span>
      )}
    </span>
  );
}

export default function LevelStudio({ userId, initialTab = 'mine', onPlay, onBack, onEditorPreviewChange }: LevelStudioProps) {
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
  const [showArchived, setShowArchived] = useState(false);
  const [likedLevels, setLikedLevels] = useState<Set<string>>(new Set());

  const [editorProject, setEditorProject] = useState<EditorProjectState | null>(null);
  const [editorKey, setEditorKey] = useState(0);
  const [saving, setSaving] = useState(false);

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

  const loadLevels = useCallback(async () => {
    if (tab === 'albums') {
      setLoading(false);
      return;
    }
    if ((tab === 'mine' && !userId) || (tab === 'official' && !canOfficial) || (tab === 'admin' && !canAdmin)) {
      setLevels([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ scope: tab });
      if (tab === 'explore' && query.trim()) params.set('q', query.trim());
      if (difficulty !== 'all') params.set('difficulty', difficulty);
      if ((tab === 'mine' || tab === 'admin') && showArchived) params.set('archived', '1');
      const response = await (tab === 'mine' ? authedFetch(`/api/levels?${params}`) : fetch(`/api/levels?${params}`));
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json()) as { levels?: CustomLevelSummary[] };
      setLevels(Array.isArray(data.levels) ? data.levels : []);
    } catch (cause) {
      setLevels([]);
      setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los niveles.');
    } finally {
      setLoading(false);
    }
  }, [tab, userId, canOfficial, canAdmin, query, difficulty, showArchived]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadLevels(); }, tab === 'explore' ? 300 : 0);
    return () => window.clearTimeout(timer);
  }, [loadLevels, tab]);

  useEffect(() => {
    void loadOwnedLevels();
  }, [loadOwnedLevels]);

  useEffect(() => {
    void loadAlbums();
  }, [loadAlbums]);

  const refreshLibrary = useCallback(async () => {
    await Promise.all([loadLevels(), loadOwnedLevels(), loadAlbums()]);
  }, [loadLevels, loadOwnedLevels, loadAlbums]);

  const fetchDetail = useCallback(async (id: string) => {
    const response = await authedFetch(`/api/levels/${id}`);
    if (!response.ok) throw new Error(await readError(response));
    const data = (await response.json()) as { level?: CustomLevelDetail };
    if (!data.level) throw new Error('Nivel no encontrado.');
    return data.level;
  }, []);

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

  // Carga el chart oficial REAL del track (archivo generado de MuzicMania) para
  // que owner/admin pueda editarlo tal cual, con su audio y notas originales.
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

  const deleteLevel = async (level: CustomLevelSummary) => {
    if (!window.confirm(`¿Eliminar "${level.title}"? Esta acción no se puede deshacer.`)) return;
    setSaving(true);
    try {
      const response = await authedFetch(`/api/levels/${level.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(await readError(response));
      toast('Nivel eliminado.', 'success');
      await refreshLibrary();
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo eliminar el nivel.', 'error');
    } finally {
      setSaving(false);
    }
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

  const donateLevel = async (level: CustomLevelSummary) => {
    if (!userId) {
      toast('Inicia sesión para apoyar al creador.', 'error');
      return;
    }
    const value = window.prompt('¿Cuántos Beatz quieres donar?', '50');
    if (!value) return;
    const amount = Number(value);
    if (!Number.isInteger(amount) || amount < 1) {
      toast('Cantidad inválida.', 'error');
      return;
    }
    try {
      await donateToCreator(level.id, amount);
      toast(`Donaste ${amount} Beatz al creador.`, 'success');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'donation_failed';
      toast(message === 'self_donation' ? 'No puedes donar a tu propio nivel.' : message === 'insufficient_points' ? 'No tienes Beatz suficientes.' : 'No se pudo completar la donación.', 'error');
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
        />
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onBack} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:bg-white/10 hover:text-white">
          <Icon name="chevronRight" size={13} className="rotate-180" /> Volver al menú
        </button>
        <button type="button" onClick={() => openNew()} className="flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-emerald-300 transition hover:bg-emerald-400/20">
          <Icon name="add" size={14} /> Crear nivel
        </button>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-header text-3xl font-black uppercase italic tracking-tighter text-white sm:text-4xl">RHYTHMOR</h2>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white/35">Editor profesional de Melodevyls: preview, timelines, capas, keyframes y eventos por flecha.</p>
        </div>
        <div className="flex flex-wrap rounded-xl border border-white/10 bg-black/35 p-1">
          {(['mine', 'albums', 'explore', ...(canOfficial ? ['official'] : []), ...(canAdmin ? ['admin'] : [])] as Tab[]).map((item) => (
            <button key={item} type="button" onClick={() => setTab(item)} className={`rounded-lg px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${tab === item ? 'bg-white/10 text-white' : 'text-white/35 hover:text-white'}`}>
              {item === 'mine' ? 'MIS MELODEVYLS' : item === 'albums' ? 'ÁLBUMES' : item === 'explore' ? 'EXPLORAR MELODEVYLS' : item === 'official' ? 'MELODEVYLS OFICIALES' : 'ADMIN'}
            </button>
          ))}
        </div>
      </div>

      <div className={`${tab === 'albums' ? 'hidden' : ''} mb-3 flex flex-wrap items-center gap-2`}>
        {tab === 'explore' && (
          <label className="flex min-w-[13rem] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2">
            <Icon name="search" size={13} className="text-white/30" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por título o descripción…" className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-white/25" />
          </label>
        )}
        {tab !== 'official' && (
          <select value={difficulty} onChange={(event) => setDifficulty(event.target.value as typeof difficulty)} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/60 outline-none">
            <option value="all">Todas las dificultades</option>
            {DIFFICULTIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        )}
        {(tab === 'mine' || tab === 'admin') && userId && (
          <button type="button" onClick={() => setShowArchived((value) => !value)} className={`rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${showArchived ? 'border-amber-400/40 bg-amber-400/10 text-amber-300' : 'border-white/10 bg-black/35 text-white/40 hover:text-white'}`}>
            {showArchived ? 'Ocultar archivados' : 'Ver archivados'}
          </button>
        )}
      </div>

      {error && <p className="mb-3 rounded-xl border border-red-400/20 bg-red-400/5 px-3 py-2 text-[10px] text-red-300">{error}</p>}

      {tab === 'albums' ? (
        <AlbumPanel userId={userId} albums={albums} loading={albumsLoading} onRefresh={loadAlbums} onCreateLevel={openNewForAlbum} />
      ) : tab === 'mine' && !userId ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center">
          <Icon name="lock" size={28} className="mx-auto mb-3 text-white/20" />
          <p className="text-sm font-bold text-white/60">Inicia sesión para crear y gestionar tus niveles.</p>
          <Link href="/login" className="mt-3 inline-flex rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-neon-cyan">Iniciar sesión</Link>
        </div>
      ) : loading ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />)}
        </div>
      ) : tab === 'official' ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {TRACKS_DATA.map((track) => {
            const level = levels.find((row) => row.official_slot === track.id);
            return (
              <article key={track.id} className="rounded-2xl border border-neon-purple/20 bg-black/40 p-3">
                <div className="flex gap-3">
                  <TrackThumb trackId={track.id} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate font-header text-sm font-black uppercase text-white">{track.name}</h3>
                        <p className="truncate text-[9px] font-bold uppercase tracking-widest text-white/35">Nivel oficial · {level ? `${level.bpm} BPM` : 'chart base'}</p>
                      </div>
                      <span className="rounded-full border border-neon-purple/30 bg-neon-purple/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-neon-purple">MUZICMANIA OFICIAL</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button type="button" disabled={saving} onClick={() => openOfficialReal(track)} className="rounded-lg border border-neon-purple/45 bg-neon-purple/20 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-neon-purple disabled:opacity-40">
                        Cargar chart oficial real (editable)
                      </button>
                      {level ? (
                        <>
                          <button type="button" disabled={saving} onClick={() => void openEdit(level.id)} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-white/60 hover:text-white disabled:opacity-40">Editar override guardado</button>
                          <button type="button" disabled={saving} onClick={() => void playLevel(level)} className="rounded-lg border border-neon-cyan/30 bg-neon-cyan/10 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-neon-cyan disabled:opacity-40">Probar</button>
                        </>
                      ) : (
                        <button type="button" onClick={() => openNewOfficial(track)} className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-white/55">Crear vacío</button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : levels.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center">
          <Icon name="music" size={28} className="mx-auto mb-3 text-white/20" />
          <p className="text-sm font-bold text-white/60">{tab === 'mine' ? (showArchived ? 'No tienes niveles archivados.' : 'Todavía no has creado un nivel.') : 'No hay niveles que coincidan con la búsqueda.'}</p>
          {tab === 'mine' && <button type="button" onClick={() => openNew()} className="mt-3 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-emerald-300">Crear el primero</button>}
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {levels.map((level) => {
            const track = trackOf(level.track_id);
            const artistLabel = level.author || (level.audio_url ? (level.artist || 'Sin autor declarado') : 'MuzicMania');
            const albumLabel = level.album?.name || 'Álbum no declarado';
            return (
              <article key={level.id} className="rounded-2xl border border-white/10 bg-black/40 p-3 transition hover:border-white/20">
                <div className="flex gap-3">
                  <TrackThumb trackId={level.track_id} coverUrl={level.cover_url || level.album?.cover_url} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate font-header text-sm font-black uppercase text-white">{level.title}</h3>
                        <p className="truncate text-[9px] font-bold uppercase tracking-widest text-white/35">{artistLabel} · {albumLabel} · {level.bpm} BPM · {level.plays} plays</p>
                      </div>
                      <LevelStatus level={level} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-white/40">{level.description || 'Sin descripción.'}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <button type="button" disabled={saving} onClick={() => void playLevel(level)} className="rounded-lg border border-neon-cyan/30 bg-neon-cyan/10 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-neon-cyan disabled:opacity-40">
                        <Icon name="play" size={9} className="mr-1 inline" /> Probar
                      </button>
                      {tab === 'explore' && (
                        <>
                          <button type="button" disabled={likedLevels.has(level.id)} onClick={() => void likeLevel(level)} className="rounded-lg border border-neon-pink/25 bg-neon-pink/10 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-neon-pink disabled:opacity-50">
                            <Icon name="heart" size={9} className="mr-1 inline" /> {level.likes} {likedLevels.has(level.id) ? 'GUSTADO' : 'LIKE'}
                          </button>
                          {level.user_id !== userId && (
                            <button type="button" disabled={saving} onClick={() => void donateLevel(level)} className="rounded-lg border border-yellow-400/25 bg-yellow-400/5 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-yellow-300 disabled:opacity-40">
                              Donar Beatz
                            </button>
                          )}
                        </>
                      )}
                      {(tab === 'mine' || tab === 'admin') && (
                        <>
                          <button type="button" disabled={saving} onClick={() => void openEdit(level.id)} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-white/55 hover:text-white disabled:opacity-40">Editar</button>
                          <button type="button" disabled={saving} onClick={() => void patchLevel(level.id, { status: level.status === 'published' ? 'draft' : 'published' }, level.status === 'published' ? 'Nivel despublicado.' : 'Nivel publicado.')} className="rounded-lg border border-emerald-400/25 bg-emerald-400/5 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-emerald-300/80 hover:bg-emerald-400/10 disabled:opacity-40">
                            {level.status === 'published' ? 'Despublicar' : 'Publicar'}
                          </button>
                          <button type="button" disabled={saving} onClick={() => void patchLevel(level.id, { archived: !level.archived }, level.archived ? 'Nivel restaurado.' : 'Nivel archivado.')} className="rounded-lg border border-amber-400/25 bg-amber-400/5 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-amber-300/80 hover:bg-amber-400/10 disabled:opacity-40">
                            {level.archived ? 'Restaurar' : 'Archivar'}
                          </button>
                          <button type="button" disabled={saving} onClick={() => void deleteLevel(level)} className="rounded-lg border border-red-400/20 bg-red-400/5 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-red-300/70 hover:bg-red-400/10 disabled:opacity-40">Eliminar</button>
                        </>
                      )}
                    </div>
                    {tab === 'mine' && <p className="mt-1.5 text-[7px] font-bold uppercase tracking-widest text-white/20">Actualizado {formatDate(level.updated_at)}</p>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
