'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon, useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import {
  ALBUM_VISIBILITY_OPTIONS,
  albumVisibilityMeta,
  communityProfileName,
  type AlbumVisibility,
  type CommunityAlbumMember,
  type CommunityAlbumSummary,
} from '@/lib/communityTypes';
import type { CustomLevelSummary } from '@/lib/editor/editorModel';
import { TRACKS_DATA } from '@/data/tracks';
import { normalizeUnlockInstruction, normalizeUnlockRequirements } from '@/lib/albums/albumMode';
import { trackCover } from '@/utils/musicAssets';
import {
  UNDECLARED_UPLOADER,
  complexityForDifficultyName,
  complexityLabel,
  isUndeclaredAlbumName,
  resolveUploaderName,
} from '@/lib/levels/levelMeta';
import SadFaceIcon from './AlbumFallbackIcon';
import { ConfirmDialog } from '@/components/shared/StudioControls';
import { normalizeEditorImage } from '@/lib/editor/imageUpload';
import ImageDesignerModal from './editor/ImageDesignerModal';
import { editorTheme } from './editor/editorTheme';

interface AlbumPanelProps {
  userId: string | null;
  albums: CommunityAlbumSummary[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onCreateLevel?: (albumId: string) => void;
  createSignal?: number;
}

const VISIBILITY_ICON: Record<AlbumVisibility, string> = {
  open_public: 'globe',
  closed_public: 'lock',
  private: 'eye-off',
};

function levelAuthorOf(level: CustomLevelSummary): string {
  if (level.official) return 'MuzicMania';
  const author = (level.author ?? '').trim();
  if (author && author !== 'Sin autor declarado' && author !== 'MuzicMania') return author;
  return resolveUploaderName(level, UNDECLARED_UPLOADER);
}

function levelUploaderOf(level: CustomLevelSummary): string {
  if (level.official) return 'MuzicMania';
  return resolveUploaderName(level, UNDECLARED_UPLOADER);
}

async function authToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function apiFetch(url: string, init: RequestInit = {}) {
  const token = await authToken();
  return fetch(url, {
    ...init,
    headers: {
      ...(init.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

async function errorText(response: Response) {
  try {
    const data = (await response.json()) as { error?: string; message?: string; issue?: string };
    const code = data.message ?? data.error ?? data.issue ?? 'Error';
    const map: Record<string, string> = {
      album_limit_reached: 'Llegaste al límite de 100 álbumes.',
      album_not_allowed: 'No puedes añadir niveles a este álbum.',
      bot_account_restricted: 'Las cuentas bot no pueden crear álbumes.',
      user_not_found: 'No se encontró ese usuario.',
      already_owner: 'Ese usuario ya es el creador del álbum.',
      file_too_large: 'El archivo es demasiado grande.',
      invalid_file_type: 'Tipo de archivo no permitido.',
      unlock_inconsistency: data.message ?? 'Inconsistencia grave: dependencia circular de desbloqueo.',
      forbidden: 'No tienes permiso para hacer esto.',
      unauthorized: 'Inicia sesión para continuar.',
    };
    return map[code] ?? code;
  } catch {
    return 'Error del servidor';
  }
}

function AlbumCover({ album, size = 'h-24 w-24' }: { album: CommunityAlbumSummary; size?: string }) {
  const [failed, setFailed] = useState(false);
  const hasCover = Boolean(album.cover_url) && !failed;
  return (
    <span className={`relative block ${size} shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]`}>
      {hasCover ? (
        <img src={album.cover_url || ''} alt="" className="h-full w-full object-cover" onError={() => setFailed(true)} />
      ) : (
        <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-neon-cyan/20 via-black to-neon-pink/20 text-white/35">
          <Icon name="music" size={26} />
        </span>
      )}
    </span>
  );
}

function LevelCover({ level, size = 'h-10 w-10' }: { level: CustomLevelSummary; size?: string }) {
  const [failed, setFailed] = useState(false);
  const cover = level.cover_url || level.album?.cover_url || (TRACKS_DATA.some((track) => track.id === level.track_id) ? trackCover(level.track_id) : '');
  const undeclaredAlbum = isUndeclaredAlbumName(level.album?.name);
  return (
    <span className={`relative ${size} shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/[0.04]`}>
      {cover && !failed ? (
        <img src={cover} alt="" className="h-full w-full object-cover" onError={() => setFailed(true)} />
      ) : undeclaredAlbum ? (
        <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-500/10 via-black to-neon-pink/10 text-rose-300/70">
          <SadFaceIcon size={16} />
        </span>
      ) : (
        <span className="flex h-full w-full items-center justify-center text-white/25">
          <Icon name="music" size={16} />
        </span>
      )}
    </span>
  );
}

export default function AlbumPanel({ userId, albums, loading, onRefresh, onCreateLevel, createSignal }: AlbumPanelProps) {
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CommunityAlbumSummary | null>(null);

  const [detailAlbum, setDetailAlbum] = useState<CommunityAlbumSummary | null>(null);
  const [detailLevels, setDetailLevels] = useState<CustomLevelSummary[]>([]);
  const [detailMembers, setDetailMembers] = useState<CommunityAlbumMember[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [memberQuery, setMemberQuery] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CommunityAlbumSummary | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<AlbumVisibility>('closed_public');
  const [coverUrl, setCoverUrl] = useState('');
  const [explicitOrder, setExplicitOrder] = useState(false);
  const [unlockByOrder, setUnlockByOrder] = useState(false);
  const [unlockAlbums, setUnlockAlbums] = useState<string[]>([]);
  const [unlockTracks, setUnlockTracks] = useState<string[]>([]);
  const [unlockPremium, setUnlockPremium] = useState(false);
  const [unlockMinXp, setUnlockMinXp] = useState('');
  const [unlockMinLevel, setUnlockMinLevel] = useState('');
  const [unlockTags, setUnlockTags] = useState('');
  const [coverUploading, setCoverUploading] = useState(false);
  const [coverDesignerOpen, setCoverDesignerOpen] = useState(false);
  const [formError, setFormError] = useState('');

  const filteredAlbums = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return albums;
    return albums.filter((album) => [album.name, album.description, album.owner?.display_name, album.owner?.username]
      .some((value) => String(value ?? '').toLowerCase().includes(q)));
  }, [albums, query]);
  const mine = useMemo(
    () => filteredAlbums.filter((album) => userId && (album.user_id === userId || album.is_member)),
    [filteredAlbums, userId],
  );
  const others = useMemo(
    () => filteredAlbums.filter((album) => !userId || (album.user_id !== userId && !album.is_member)),
    [filteredAlbums, userId],
  );

  const loadDetail = useCallback(async (album: CommunityAlbumSummary) => {
    setDetailAlbum(album);
    setDetailLevels([]);
    setDetailMembers([]);
    setDetailLoading(true);
    try {
      const response = await apiFetch(`/api/albums/${album.id}`);
      if (!response.ok) throw new Error(await errorText(response));
      const data = (await response.json()) as {
        album?: CommunityAlbumSummary;
        levels?: CustomLevelSummary[];
        members?: CommunityAlbumMember[];
      };
      if (data.album) setDetailAlbum(data.album);
      setDetailLevels(Array.isArray(data.levels) ? data.levels : []);
      setDetailMembers(Array.isArray(data.members) ? data.members : []);
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo abrir el álbum.', 'error');
    } finally {
      setDetailLoading(false);
    }
  }, [toast]);

  const openCreate = useCallback(() => {
    if (!userId) {
      toast('Inicia sesión para crear álbumes.', 'error');
      return;
    }
    setEditing(null);
    setName('');
    setDescription('');
    setVisibility('closed_public');
    setCoverUrl('');
    setExplicitOrder(false);
    setUnlockByOrder(false);
    setUnlockAlbums([]);
    setUnlockTracks([]);
    setUnlockPremium(false);
    setUnlockMinXp('');
    setUnlockMinLevel('');
    setUnlockTags('');
    setFormError('');
    setFormOpen(true);
  }, [toast, userId]);

  useEffect(() => {
    if (!createSignal) return;
    openCreate();
  }, [createSignal, openCreate]);

  const openEdit = (album: CommunityAlbumSummary) => {
    setEditing(album);
    setName(album.name);
    setDescription(album.description ?? '');
    setVisibility(album.visibility);
    setCoverUrl(album.cover_url ?? '');
    setExplicitOrder(album.explicit_order === true);
    setUnlockByOrder(album.unlock_by_order === true);
    const reqs = normalizeUnlockRequirements(album.unlock_requirements);
    setUnlockAlbums(reqs.albums ?? []);
    setUnlockTracks(reqs.tracks ?? []);
    const instruction = normalizeUnlockInstruction(album.unlock_by_instruction);
    setUnlockPremium(instruction.requirePremium === true);
    setUnlockMinXp(instruction.minXp ? String(instruction.minXp) : '');
    setUnlockMinLevel(instruction.minLevel ? String(instruction.minLevel) : '');
    setUnlockTags((instruction.tags ?? []).join(', '));
    setFormError('');
    setFormOpen(true);
  };

  const uploadCover = async (file: File) => {
    setCoverUploading(true);
    setFormError('');
    try {
      if (file.size > 3 * 1024 * 1024) throw new Error('La portada supera 3 MB.');
      const normalized = await normalizeEditorImage(file);
      if (normalized.size > 3 * 1024 * 1024) throw new Error('La portada supera 3 MB tras convertirla.');
      const body = new FormData();
      body.set('file', normalized);
      body.set('kind', 'cover');
      body.set('purpose', 'album');
      const response = await apiFetch('/api/community/upload?purpose=album', { method: 'POST', body });
      if (!response.ok) throw new Error(await errorText(response));
      const data = (await response.json()) as { url?: string };
      if (!data.url) throw new Error('No se recibió la URL de la portada.');
      setCoverUrl(data.url);
      toast('Portada subida.', 'success');
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'No se pudo subir la portada.');
    } finally {
      setCoverUploading(false);
    }
  };

  const submitForm = async () => {
    setFormError('');
    if (!name.trim()) {
      setFormError('El álbum necesita un nombre.');
      return;
    }
    setBusy('form');
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        visibility,
        cover_url: coverUrl.trim() || null,
        explicit_order: explicitOrder,
        unlock_by_order: explicitOrder ? true : unlockByOrder,
        unlock_requirements: normalizeUnlockRequirements({ albums: unlockAlbums, tracks: unlockTracks }),
        unlock_by_instruction: normalizeUnlockInstruction({
          requirePremium: unlockPremium || undefined,
          minXp: Number(unlockMinXp) > 0 ? Number(unlockMinXp) : undefined,
          minLevel: Number(unlockMinLevel) > 0 ? Number(unlockMinLevel) : undefined,
          tags: unlockTags.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean),
        }),
      };
      const response = await apiFetch(editing ? `/api/albums/${editing.id}` : '/api/albums', {
        method: editing ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error(await errorText(response));
      toast(editing ? 'Álbum actualizado.' : 'Álbum creado.', 'success');
      setFormOpen(false);
      setEditing(null);
      await onRefresh();
      if (editing && detailAlbum?.id === editing.id) {
        const updated = (await response.json().catch(() => ({}))) as { album?: CommunityAlbumSummary };
        if (updated.album) setDetailAlbum(updated.album);
      }
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'No se pudo guardar el álbum.');
    } finally {
      setBusy(null);
    }
  };

  const removeAlbum = async (album: CommunityAlbumSummary) => {
    setBusy(`delete:${album.id}`);
    try {
      const response = await apiFetch(`/api/albums/${album.id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(await errorText(response));
      toast('Álbum eliminado.', 'success');
      setDeleteTarget(null);
      if (detailAlbum?.id === album.id) setDetailAlbum(null);
      await onRefresh();
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo eliminar el álbum.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const addMember = async () => {
    if (!detailAlbum || !memberQuery.trim()) return;
    setBusy('member-add');
    try {
      const response = await apiFetch(`/api/albums/${detailAlbum.id}/members`, {
        method: 'POST',
        body: JSON.stringify({ username: memberQuery.trim() }),
      });
      if (!response.ok) throw new Error(await errorText(response));
      const data = (await response.json()) as { members?: CommunityAlbumMember[] };
      setDetailMembers(Array.isArray(data.members) ? data.members : []);
      setMemberQuery('');
      toast('Invitado añadido al álbum.', 'success');
      await onRefresh();
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo invitar al usuario.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const removeMember = async (member: CommunityAlbumMember) => {
    if (!detailAlbum) return;
    setBusy(`member-remove:${member.id}`);
    try {
      const response = await apiFetch(`/api/albums/${detailAlbum.id}/members`, {
        method: 'DELETE',
        body: JSON.stringify({ user_id: member.id }),
      });
      if (!response.ok) throw new Error(await errorText(response));
      const data = (await response.json()) as { members?: CommunityAlbumMember[] };
      setDetailMembers(Array.isArray(data.members) ? data.members : []);
      toast('Invitado retirado.', 'success');
      await onRefresh();
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo retirar al invitado.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const renderCard = (album: CommunityAlbumSummary) => {
    const meta = albumVisibilityMeta(album.visibility);
    return (
      <article key={album.id} className="rounded-2xl border border-white/10 bg-black/40 p-3 transition hover:border-white/20">
        <div className="flex gap-3">
          <AlbumCover album={album} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate font-header text-base font-black uppercase text-white">{album.name}</h3>
                <p className="truncate text-[9px] font-bold uppercase tracking-widest text-white/35">
                  {communityProfileName(album.owner)} · {album.level_count} nivel{album.level_count === 1 ? '' : 'es'} · {album.member_count} invitado{album.member_count === 1 ? '' : 's'}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${meta.style}`}>{meta.short}</span>
                {album.explicit_order && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-amber-200">
                    <Icon name="lock" size={9} /> Orden explícito
                  </span>
                )}
                {album.unlock_by_order && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/35 bg-cyan-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200">
                    <Icon name="lock" size={9} /> Desbloqueo por orden
                  </span>
                )}
              </div>
            </div>
            <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-white/45">{album.description || 'Sin descripción.'}</p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-white/25">{meta.description}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => void loadDetail(album)} className="inline-flex items-center gap-1.5 rounded-lg border border-neon-cyan/30 bg-neon-cyan/10 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan/20">
                <Icon name="eye" size={9} /> Abrir álbum
              </button>
              {album.can_add && onCreateLevel && (
                <button type="button" onClick={() => onCreateLevel(album.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-emerald-300 transition hover:bg-emerald-400/20">
                  <Icon name="add" size={9} /> Crear nivel aquí
                </button>
              )}
              {album.can_edit && (
                <>
                  <button type="button" onClick={() => openEdit(album)} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/60 transition hover:text-white">
                    <Icon name="edit" size={9} /> Editar
                  </button>
                  <button type="button" onClick={() => { setDetailAlbum(album); setMembersOpen(true); void loadDetail(album); }} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/60 transition hover:text-white">
                    <Icon name="people" size={9} /> Invitados
                  </button>
                  <button type="button" disabled={busy !== null} onClick={() => setDeleteTarget(album)} className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/20 bg-red-400/5 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-red-300/70 transition hover:bg-red-400/10 disabled:opacity-40">
                    <Icon name="delete" size={9} /> Eliminar
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-header text-2xl font-black uppercase italic tracking-tight text-white sm:text-3xl">ÁLBUMES COMUNITARIOS</h2>
          <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.18em] text-white/35">
            Grupos y playlists reales: abiertos, cerrados con invitados o privados. Crea un álbum y añade tus niveles.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-emerald-300 transition hover:bg-emerald-400/20">
          <Icon name="add" size={14} /> Crear álbum
        </button>
      </div>

      <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 focus-within:border-neon-cyan/50">
        <Icon name="search" size={13} className="shrink-0 text-white/30" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar álbumes por nombre, descripción o creador…"
          className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-white/25"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} className="shrink-0 text-white/35 hover:text-white" aria-label="Limpiar búsqueda">
            <Icon name="close" size={11} />
          </button>
        )}
      </label>

      {!userId && (
        <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-6 text-center">
          <Icon name="music" size={26} className="mx-auto mb-2 text-white/20" />
          <p className="text-xs font-bold text-white/55">Inicia sesión para crear álbumes y añadir tus niveles.</p>
        </div>
      )}

      {loading ? (
        <div className="grid gap-2 lg:grid-cols-2">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-32 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />)}
        </div>
      ) : filteredAlbums.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-8 text-center">
          <Icon name={query.trim() ? 'search' : 'music'} size={28} className="mx-auto mb-3 text-white/20" />
          <p className="text-sm font-bold text-white/60">{query.trim() ? 'No hay álbumes que coincidan con la búsqueda.' : 'Todavía no hay álbumes comunitarios. Crea el primero.'}</p>
          {userId && !query.trim() && <button type="button" onClick={openCreate} className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-emerald-300"><Icon name="add" size={12} /> Crear álbum</button>}
        </div>
      ) : (
        <div className="space-y-5">
          {mine.length > 0 && (
            <section>
              <h3 className="mb-2 text-[9px] font-black uppercase tracking-[0.25em] text-white/35">Mis álbumes / invitaciones ({mine.length})</h3>
              <div className="grid gap-2 lg:grid-cols-2">{mine.map(renderCard)}</div>
            </section>
          )}
          <section>
            <h3 className="mb-2 text-[9px] font-black uppercase tracking-[0.25em] text-white/35">Álbumes públicos de la comunidad ({others.length})</h3>
            {others.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-[10px] font-bold uppercase tracking-widest text-white/25">No hay más álbumes públicos.</p>
            ) : (
              <div className="grid gap-2 lg:grid-cols-2">{others.map(renderCard)}</div>
            )}
          </section>
        </div>
      )}

      {/* Modal detalle de álbum */}
      {detailAlbum && !formOpen && (
        <div className="fixed inset-0 z-[240] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md" role="dialog" aria-modal="true" onClick={() => { setDetailAlbum(null); setMembersOpen(false); }}>
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-white/10 bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex flex-wrap items-start gap-4">
              <AlbumCover album={detailAlbum} size="h-28 w-28" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-header text-2xl font-black uppercase text-white">{detailAlbum.name}</h3>
                  <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${albumVisibilityMeta(detailAlbum.visibility).style}`}>{albumVisibilityMeta(detailAlbum.visibility).label}</span>
                  {detailAlbum.explicit_order && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-amber-200">
                      <Icon name="lock" size={9} /> Orden explícito
                    </span>
                  )}
                  {detailAlbum.unlock_by_order && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/35 bg-cyan-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200">
                      <Icon name="lock" size={9} /> Desbloqueo por orden
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-white/35">Creador: {communityProfileName(detailAlbum.owner)} · {detailAlbum.level_count} niveles · {detailAlbum.member_count} invitados</p>
                <p className="mt-2 text-xs leading-relaxed text-white/60">{detailAlbum.description || 'Sin descripción.'}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {detailAlbum.can_add && onCreateLevel && (
                    <button type="button" onClick={() => { const id = detailAlbum.id; setDetailAlbum(null); onCreateLevel(id); }} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-emerald-300 transition hover:bg-emerald-400/20">
                      <Icon name="add" size={9} /> Crear nivel en este álbum
                    </button>
                  )}
                  {detailAlbum.can_edit && (
                    <>
                      <button type="button" onClick={() => openEdit(detailAlbum)} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/65 transition hover:text-white">
                        <Icon name="edit" size={9} /> Editar álbum
                      </button>
                      <button type="button" onClick={() => setMembersOpen((value) => !value)} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/65 transition hover:text-white">
                        <Icon name="people" size={9} /> Invitados ({detailMembers.length})
                      </button>
                    </>
                  )}
                  <button type="button" onClick={() => { setDetailAlbum(null); setMembersOpen(false); }} className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest text-white/55 transition hover:text-white">
                    <Icon name="close" size={9} /> Cerrar
                  </button>
                </div>
              </div>
            </div>

            {membersOpen && detailAlbum.can_edit && (
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-[9px] font-black uppercase tracking-widest text-white/60">Invitados con permiso para añadir niveles</p>
                <div className="mt-2 flex gap-2">
                  <input value={memberQuery} onChange={(event) => setMemberQuery(event.target.value)} placeholder="@usuario" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none placeholder:text-white/25" />
                  <button type="button" disabled={busy === 'member-add' || !memberQuery.trim()} onClick={() => void addMember()} className="inline-flex items-center gap-1.5 rounded-xl border border-neon-cyan/35 bg-neon-cyan/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-neon-cyan disabled:opacity-40">
                    <Icon name="add" size={11} /> {busy === 'member-add' ? 'Invitando…' : 'Invitar'}
                  </button>
                </div>
                <div className="mt-2 space-y-1.5">
                  {detailMembers.length === 0 ? (
                    <p className="text-[10px] text-white/35">Sin invitados todavía.</p>
                  ) : detailMembers.map((member) => (
                    <div key={member.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/10 px-2.5 py-1.5">
                      <span className="truncate text-[10px] font-bold text-white/70">{communityProfileName(member)} <span className="text-white/30">· @{member.username || 'usuario'}</span></span>
                      <button type="button" disabled={busy === `member-remove:${member.id}`} onClick={() => void removeMember(member)} className="inline-flex items-center gap-1 rounded-md border border-red-400/25 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-red-300/80 disabled:opacity-40"><Icon name="remove" size={8} /> Quitar</button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4">
              <p className="mb-2 text-[9px] font-black uppercase tracking-[0.25em] text-white/35">Niveles en el álbum ({detailLevels.length})</p>
              {detailLoading ? (
                <p className="text-xs text-white/45">Cargando niveles…</p>
              ) : detailLevels.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-[10px] font-bold uppercase tracking-widest text-white/25">Este álbum aún no tiene niveles.</p>
              ) : (
                <div className="space-y-1.5">
                  {detailLevels.map((level) => (
                    <div key={level.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/30 p-2">
                      <LevelCover level={level} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-[11px] font-black uppercase text-white">{level.title}</p>
                          {level.official && (
                            <span className="rounded-full border border-neon-purple/35 bg-neon-purple/15 px-2 py-0.5 text-[6px] font-black uppercase tracking-widest text-neon-purple">
                              Muzicmania oficial
                            </span>
                          )}
                        </div>
                        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[8px] font-bold uppercase tracking-widest text-white/35">
                          <span className="inline-flex items-center gap-1"><Icon name="music" size={8} /> {levelAuthorOf(level)}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1"><Icon name="person" size={8} /> {levelUploaderOf(level)}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1"><Icon name="gamepad" size={8} /> {level.difficulty || 'No declarado'}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1"><Icon name="timer" size={8} /> {Number(level.bpm) > 0 ? `${level.bpm} BPM` : 'BPM sin declarar'}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1"><Icon name="chart-bar" size={8} /> {complexityLabel(level.complexity ?? complexityForDifficultyName(level.difficulty), level.difficulty)}</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1"><Icon name="play" size={8} /> {level.plays}</span>
                        </p>
                      </div>
                      <p className="inline-flex shrink-0 items-center gap-1 text-[7px] font-bold uppercase tracking-widest text-white/25 sm:flex">
                        <Icon name="clock" size={8} />
                        {Number(level.duration_sec || 0) > 0 ? `${Math.floor(Number(level.duration_sec) / 60)}:${String(Math.floor(Number(level.duration_sec) % 60)).padStart(2, '0')}` : 'Sin declarar'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal crear/editar álbum */}
      {formOpen && (
        <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md" role="dialog" aria-modal="true" onClick={() => { setFormOpen(false); setEditing(null); }}>
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/10 bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <p className="text-[8px] font-black uppercase tracking-[0.25em] text-neon-cyan/80">Álbum comunitario</p>
            <h3 className="font-header text-xl font-black uppercase text-white">{editing ? 'Editar álbum' : 'Crear álbum'}</h3>

            <div className="mt-4 space-y-3">
              <label className="block">
                <span className="mb-1 block text-[8px] font-black uppercase tracking-widest text-white/45">Nombre *</span>
                <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-neon-cyan/60" placeholder="Ej. Madrugadas synthwave" />
              </label>
              <label className="block">
                <span className="mb-1 block text-[8px] font-black uppercase tracking-widest text-white/45">Descripción</span>
                <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={3} maxLength={500} className="w-full resize-none rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-neon-cyan/60" placeholder="¿De qué trata este álbum?" />
              </label>

              <div>
                <span className="mb-1 block text-[8px] font-black uppercase tracking-widest text-white/45">Privacidad del álbum</span>
                <div className="grid gap-1.5 sm:grid-cols-3">
                  {ALBUM_VISIBILITY_OPTIONS.map((option) => (
                    <button key={option.id} type="button" onClick={() => setVisibility(option.id)} className={`rounded-xl border p-2.5 text-left transition ${visibility === option.id ? option.style : 'border-white/10 bg-white/[0.02] text-white/50 hover:border-white/20'}`}>
                      <span className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest">
                        <Icon name={VISIBILITY_ICON[option.id]} size={11} /> {option.label}
                      </span>
                      <span className="mt-1 block text-[8px] leading-snug text-white/40">{option.description}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 space-y-2.5">
                <label className="flex items-start justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-[8px] font-black uppercase tracking-widest text-white/65">
                  <span className="flex items-start gap-2">
                    <Icon name="lock" size={12} className="mt-0.5 shrink-0 text-amber-300" />
                    <span>
                      Orden explícito
                      <span className="mt-0.5 block text-[7px] font-bold normal-case tracking-normal text-white/35">El publicador fija el orden de los tracks y el jugador no puede reordenarlos ni usar aleatorio.</span>
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={explicitOrder}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      setExplicitOrder(checked);
                      if (checked) setUnlockByOrder(true);
                    }}
                    className="mt-0.5 h-4 w-4 accent-amber-400"
                  />
                </label>
                {explicitOrder && (
                  <div className="rounded-lg border border-cyan-300/25 bg-cyan-400/[0.05] p-2.5 space-y-2">
                    <label className="flex items-center justify-between gap-2 text-[8px] font-black uppercase tracking-widest text-cyan-100/80">
                      <span className="inline-flex items-center gap-1.5"><Icon name="lock" size={11} /> Desbloqueo por orden</span>
                      <input type="checkbox" checked={unlockByOrder} onChange={(event) => setUnlockByOrder(event.target.checked)} className="h-3.5 w-3.5 accent-cyan-400" />
                    </label>
                    <p className="text-[7px] font-bold uppercase tracking-widest text-cyan-100/45">El jugador debe completar los requisitos seleccionados para terminar este álbum.</p>
                  </div>
                )}
                {!explicitOrder && (
                  <label className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-[8px] font-black uppercase tracking-widest text-white/55">
                    <span className="inline-flex items-center gap-1.5"><Icon name="lock" size={11} /> Desbloqueo por orden</span>
                    <input type="checkbox" checked={unlockByOrder} onChange={(event) => setUnlockByOrder(event.target.checked)} className="h-3.5 w-3.5 accent-cyan-400" />
                  </label>
                )}
                {unlockByOrder && (
                  <div className="space-y-2 rounded-lg border border-white/10 bg-black/25 p-2.5">
                    <p className="text-[7px] font-black uppercase tracking-widest text-white/45">Álbumes requisito · multiselección</p>
                    <div className="max-h-28 space-y-1 overflow-y-auto custom-scrollbar">
                      {[
                        ...albums.map((album) => ({ value: `community:${album.id}`, label: album.name })),
                        ...Array.from(new Set(TRACKS_DATA.map((track) => track.album).filter(Boolean))).map((albumName) => ({ value: `official:${albumName}`, label: albumName })),
                      ].map((option) => {
                        const checked = unlockAlbums.includes(option.value);
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setUnlockAlbums((current) => checked ? current.filter((item) => item !== option.value) : [...current, option.value])}
                            className={`flex w-full items-center gap-2 rounded-md border px-2 py-1 text-left text-[8px] font-bold transition ${checked ? 'border-cyan-300/45 bg-cyan-400/10 text-cyan-100' : 'border-white/5 bg-black/20 text-white/45 hover:text-white'}`}
                          >
                            <span className={`grid h-3 w-3 shrink-0 place-items-center rounded border ${checked ? 'border-cyan-300 bg-cyan-300 text-black' : 'border-white/25'}`}>{checked && <Icon name="check" size={8} />}</span>
                            <Icon name="stack" size={10} />
                            <span className="min-w-0 flex-1 truncate">{option.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[7px] font-black uppercase tracking-widest text-white/45">Tracks requisito · multiselección</p>
                    <div className="max-h-28 space-y-1 overflow-y-auto custom-scrollbar">
                      {[
                        ...TRACKS_DATA.map((track) => ({ value: track.id, label: `${track.name} · Oficial` })),
                        ...detailLevels.map((level) => ({ value: `community_${level.id}`, label: `${level.title} · Comunidad` })),
                        ...unlockTracks.filter((value) => !TRACKS_DATA.some((track) => track.id === value) && !detailLevels.some((level) => `community_${level.id}` === value)).map((value) => ({ value, label: value })),
                      ].map((option) => {
                        const checked = unlockTracks.includes(option.value);
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => setUnlockTracks((current) => checked ? current.filter((item) => item !== option.value) : [...current, option.value])}
                            className={`flex w-full items-center gap-2 rounded-md border px-2 py-1 text-left text-[8px] font-bold transition ${checked ? 'border-fuchsia-300/45 bg-fuchsia-400/10 text-fuchsia-100' : 'border-white/5 bg-black/20 text-white/45 hover:text-white'}`}
                          >
                            <span className={`grid h-3 w-3 shrink-0 place-items-center rounded border ${checked ? 'border-fuchsia-300 bg-fuchsia-300 text-black' : 'border-white/25'}`}>{checked && <Icon name="check" size={8} />}</span>
                            <Icon name="music" size={10} />
                            <span className="min-w-0 flex-1 truncate">{option.label}</span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[7px] leading-relaxed text-rose-300/70">Si los requisitos crean una dependencia circular con este álbum u otros niveles, se mostrará una inconsistencia grave y no se permitirá guardar.</p>
                  </div>
                )}
                <div className="space-y-2 rounded-lg border border-white/10 bg-black/25 p-2.5">
                  <p className="inline-flex items-center gap-1.5 text-[7px] font-black uppercase tracking-widest text-white/50"><Icon name="sparkles" size={10} /> Desbloqueo por instrucción (cualquiera puede configurarlo)</p>
                  <label className="flex items-center justify-between gap-2 text-[8px] font-bold uppercase tracking-widest text-white/55">
                    <span>Requiere cuenta Premium</span>
                    <input type="checkbox" checked={unlockPremium} onChange={(event) => setUnlockPremium(event.target.checked)} className="h-3.5 w-3.5 accent-amber-400" />
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <label className="block text-[7px] font-black uppercase tracking-widest text-white/45">
                      XP mínima
                      <input type="number" min={0} value={unlockMinXp} onChange={(event) => setUnlockMinXp(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 text-[10px] font-bold text-white outline-none focus:border-cyan-300/50" placeholder="0" />
                    </label>
                    <label className="block text-[7px] font-black uppercase tracking-widest text-white/45">
                      Nivel mínimo
                      <input type="number" min={0} value={unlockMinLevel} onChange={(event) => setUnlockMinLevel(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 text-[10px] font-bold text-white outline-none focus:border-cyan-300/50" placeholder="0" />
                    </label>
                  </div>
                  <label className="block text-[7px] font-black uppercase tracking-widest text-white/45">
                    Etiquetas de cuenta requeridas (coma)
                    <input type="text" value={unlockTags} onChange={(event) => setUnlockTags(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/40 px-2 py-1.5 text-[10px] font-bold text-white outline-none focus:border-cyan-300/50" placeholder="premium, verificado" />
                  </label>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                <span className="mb-2 block text-[8px] font-black uppercase tracking-widest text-white/45">Portada del álbum (opcional)</span>
                <div className="flex items-center gap-3">
                  {coverUrl ? (
                    <img src={coverUrl} alt="" className="h-16 w-16 rounded-xl border border-white/10 object-cover" />
                  ) : (
                    <span className="flex h-16 w-16 items-center justify-center rounded-xl border border-white/10 bg-black/40 text-white/25"><Icon name="music" size={20} /></span>
                  )}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={coverUploading}
                        onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadCover(file); event.target.value = ''; }}
                        className="min-w-0 flex-1 text-[9px] text-white/50 file:mr-2 file:rounded-lg file:border-0 file:bg-white/10 file:px-2.5 file:py-1.5 file:text-[8px] file:font-black file:uppercase file:tracking-widest file:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setCoverDesignerOpen(true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-neon-cyan/35 bg-neon-cyan/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan/20"
                      >
                        <Icon name="edit" size={10} /> Generar portada
                      </button>
                    </div>
                    {coverUrl && (
                      <button type="button" onClick={() => setCoverUrl('')} className="inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest text-red-300/70"><Icon name="delete" size={9} /> Quitar portada</button>
                    )}
                  </div>
                </div>
                {coverUploading && <p className="mt-1 text-[9px] font-bold text-neon-cyan">Subiendo portada…</p>}
              </div>
            </div>

            {formError && <p className="mt-3 rounded-xl border border-rose-400/25 bg-rose-400/5 px-3 py-2 text-[10px] font-bold text-rose-300">{formError}</p>}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => { setFormOpen(false); setEditing(null); }} className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/55 transition hover:text-white">
                <Icon name="close" size={11} /> Cancelar
              </button>
              <button type="button" disabled={busy === 'form' || coverUploading} onClick={() => void submitForm()} className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-emerald-300 transition hover:bg-emerald-400/20 disabled:opacity-40">
                <Icon name="check" size={11} />
                {busy === 'form' ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear álbum'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="¿Eliminar este álbum?"
        description={deleteTarget ? `«${deleteTarget.name}» se eliminará. Los niveles que contiene quedarán sin álbum.` : ''}
        confirmLabel="Sí, eliminar álbum"
        cancelLabel="Cancelar"
        tone="danger"
        icon="delete"
        busy={busy === `delete:${deleteTarget?.id ?? ''}`}
        onCancel={() => { if (!busy) setDeleteTarget(null); }}
        onConfirm={() => { if (deleteTarget) void removeAlbum(deleteTarget); }}
      />
      <ImageDesignerModal
        open={coverDesignerOpen}
        kind="cover"
        theme={editorTheme(true)}
        initialTitle={name || 'Álbum'}
        initialSubtitle="MuzicMania · Albumony"
        defaultPrimary="#22d3ee"
        defaultSecondary="#a855f7"
        initialImageUrl={coverUrl}
        onClose={() => setCoverDesignerOpen(false)}
        onApply={async (file) => { await uploadCover(file); }}
      />

    </div>
  );
}
