'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Icon, Modal, BookPager, useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store/useAppStore';

export interface ProfileSongRecord {
  rank: number;
  trackId: string;
  levelId?: string | null;
  title: string;
  artist?: string;
  album?: string | null;
  difficulty: string;
  score: number;
  accuracy: number;
  maxCombo?: number;
  xpGained?: number;
  durationSeconds?: number;
  createdAt?: string | null;
  coverUrl?: string;
  levelHref?: string | null;
  libraryHref?: string | null;
  isCommunity?: boolean;
  playable?: boolean;
}

const DIFFICULTY_COLORS: Record<string, string> = {
  Easy: 'border-emerald-300/40 bg-emerald-400/10 text-emerald-200',
  Normal: 'border-cyan-300/40 bg-cyan-400/10 text-cyan-200',
  Hard: 'border-orange-300/40 bg-orange-400/10 text-orange-200',
  Expert: 'border-fuchsia-300/40 bg-fuchsia-400/10 text-fuchsia-200',
  Convert: 'border-violet-300/40 bg-violet-400/10 text-violet-200',
  Unclassified: 'border-white/20 bg-white/5 text-white/55',
};

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function CoverArt({ record, className = '' }: { record: ProfileSongRecord; className?: string }) {
  const [failed, setFailed] = useState(false);
  const src = record.coverUrl && !failed ? record.coverUrl : '';
  return (
    <div className={`relative overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-cyan-500/15 via-fuchsia-500/10 to-transparent ${className}`}>
      {src ? (
        <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <div className="grid h-full w-full place-items-center text-white/25"><Icon name="music" size={24} /></div>
      )}
    </div>
  );
}

export default function ProfileBestSongs({ userId }: { userId: string }) {
  const { user } = useAppStore();
  const { toast } = useToast();
  const [songs, setSongs] = useState<ProfileSongRecord[]>([]);
  const [records, setRecords] = useState<ProfileSongRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState<Set<string>>(() => new Set());
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>({});
  const [likeBusy, setLikeBusy] = useState<string | null>(null);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [difficulty, setDifficulty] = useState('all');
  const [origin, setOrigin] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [sort, setSort] = useState<'rank' | 'score' | 'accuracy' | 'name' | 'recent'>('rank');
  const [page, setPage] = useState(1);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const hoverRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [songsResponse, statsResponse] = await Promise.all([
        fetch(`/api/profile/best-songs?userId=${encodeURIComponent(userId)}`, { cache: 'no-store' }),
        fetch('/api/tracks/stats', { cache: 'no-store', headers: await authHeaders() }).catch(() => null),
      ]);
      const songsData = (await songsResponse.json().catch(() => ({}))) as { songs?: ProfileSongRecord[]; records?: ProfileSongRecord[] };
      const nextRecords = Array.isArray(songsData.records) ? songsData.records : (Array.isArray(songsData.songs) ? songsData.songs : []);
      setRecords(nextRecords);
      setSongs(Array.isArray(songsData.songs) ? songsData.songs : nextRecords.slice(0, 10));
      if (statsResponse?.ok) {
        const statsData = (await statsResponse.json().catch(() => ({}))) as { liked?: string[]; stats?: Record<string, { likes?: number }> };
        setLiked(new Set(Array.isArray(statsData.liked) ? statsData.liked : []));
        const counts: Record<string, number> = {};
        for (const [key, value] of Object.entries(statsData.stats ?? {})) counts[key] = Number(value?.likes ?? 0);
        setLikeCounts(counts);
      }
    } catch {
      setSongs([]);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const node = trackRef.current;
    if (!node || hoverPaused || hoverRef.current || songs.length <= 1) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || hoverRef.current) return;
      const max = node.scrollWidth - node.clientWidth;
      if (max <= 4) return;
      const next = node.scrollLeft + Math.max(260, node.clientWidth * 0.72);
      node.scrollTo({ left: next >= max - 4 ? 0 : next, behavior: 'smooth' });
    }, 4200);
    return () => window.clearInterval(timer);
  }, [hoverPaused, songs.length]);

  const toggleLike = async (trackId: string) => {
    if (!user) {
      toast('Inicia sesión para dar favorito a una canción.', 'error');
      return;
    }
    if (likeBusy) return;
    setLikeBusy(trackId);
    const wasLiked = liked.has(trackId);
    const nextLiked = !wasLiked;
    setLiked((previous) => {
      const next = new Set(previous);
      if (nextLiked) next.add(trackId);
      else next.delete(trackId);
      return next;
    });
    setLikeCounts((previous) => ({ ...previous, [trackId]: Math.max(0, Number(previous[trackId] ?? 0) + (nextLiked ? 1 : -1)) }));
    try {
      const response = await fetch('/api/tracks/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
        body: JSON.stringify({ track_id: trackId, liked: nextLiked }),
      });
      const body = (await response.json().catch(() => ({}))) as { liked?: boolean; likes?: number; error?: string };
      if (!response.ok) throw new Error(body.error || 'like_failed');
      setLiked((previous) => {
        const next = new Set(previous);
        if (body.liked) next.add(trackId);
        else next.delete(trackId);
        return next;
      });
      if (typeof body.likes === 'number') setLikeCounts((previous) => ({ ...previous, [trackId]: body.likes as number }));
    } catch {
      setLiked((previous) => {
        const next = new Set(previous);
        if (wasLiked) next.add(trackId);
        else next.delete(trackId);
        return next;
      });
      setLikeCounts((previous) => ({ ...previous, [trackId]: Math.max(0, Number(previous[trackId] ?? 0) + (wasLiked ? 1 : -1)) }));
      toast('No se pudo guardar el favorito.', 'error');
    } finally {
      setLikeBusy(null);
    }
  };

  const scrollBy = (direction: number) => {
    const node = trackRef.current;
    if (!node) return;
    node.scrollBy({ left: direction * Math.max(280, node.clientWidth * 0.78), behavior: 'smooth' });
  };

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = records.filter((record) => {
      if (favoritesOnly && !liked.has(record.trackId)) return false;
      if (difficulty !== 'all' && record.difficulty !== difficulty) return false;
      if (origin === 'community' && !record.isCommunity) return false;
      if (origin === 'official' && record.isCommunity) return false;
      if (!needle) return true;
      return [record.title, record.artist ?? '', record.album ?? '', record.difficulty, record.trackId].join(' ').toLowerCase().includes(needle);
    });
    return [...list].sort((a, b) => {
      if (sort === 'score') return b.score - a.score;
      if (sort === 'accuracy') return b.accuracy - a.accuracy;
      if (sort === 'name') return a.title.localeCompare(b.title);
      if (sort === 'recent') return Date.parse(b.createdAt ?? '') - Date.parse(a.createdAt ?? '');
      return a.rank - b.rank;
    });
  }, [difficulty, favoritesOnly, liked, origin, query, records, sort]);

  useEffect(() => { setPage(1); }, [query, difficulty, origin, favoritesOnly, sort]);
  const pageSize = 8;
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.max(1, Math.min(pageCount, page));
  const modalItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const difficulties = useMemo(() => Array.from(new Set(records.map((record) => record.difficulty))), [records]);

  if (loading) {
    return (
      <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <p className="py-6 text-center text-[10px] font-black uppercase tracking-widest text-white/35">Cargando mejores canciones…</p>
      </section>
    );
  }

  return (
    <section className="space-y-4 rounded-3xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">Récords del perfil</p>
          <h3 className="mt-1 flex items-center gap-2 font-header text-2xl font-black uppercase italic tracking-tighter text-white">
            <Icon name="music" size={22} className="text-fuchsia-300" /> Mejores canciones
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-cyan-100 hover:bg-cyan-400/20">
            <Icon name="eye" size={12} /> Inspeccionar todos ({records.length})
          </button>
          <button type="button" onClick={() => scrollBy(-1)} aria-label="Anterior" className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-black/35 text-white/60 hover:border-cyan-300/40 hover:text-white">
            <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6" /></svg>
          </button>
          <button type="button" onClick={() => scrollBy(1)} aria-label="Siguiente" className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-black/35 text-white/60 hover:border-cyan-300/40 hover:text-white">
            <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6" /></svg>
          </button>
        </div>
      </div>

      {songs.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-[10px] font-black uppercase tracking-widest text-white/35">Aún no hay canciones jugadas.</p>
      ) : (
        <div
          ref={trackRef}
          onMouseEnter={() => { hoverRef.current = true; setHoverPaused(true); }}
          onMouseLeave={() => { hoverRef.current = false; setHoverPaused(false); }}
          onFocusCapture={() => { hoverRef.current = true; setHoverPaused(true); }}
          onBlurCapture={() => { hoverRef.current = false; setHoverPaused(false); }}
          className="flex snap-x gap-3 overflow-x-auto pb-2 custom-scrollbar"
        >
          {songs.map((record) => {
            const isLiked = liked.has(record.trackId);
            return (
              <article key={record.trackId} className="flex w-[260px] shrink-0 snap-start items-stretch gap-2 rounded-2xl border border-white/10 bg-black/35 p-2.5 transition hover:border-fuchsia-300/35 sm:w-[292px]">
                <div className="flex w-9 shrink-0 flex-col items-center justify-center rounded-xl border border-white/10 bg-white/[0.03]">
                  <span className="font-header text-lg font-black italic leading-none text-fuchsia-200">#{record.rank}</span>
                  <span className="mt-1 text-[6px] font-black uppercase tracking-widest text-white/30">Rank</span>
                </div>
                <CoverArt record={record} className="h-[88px] w-[88px] shrink-0" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-1">
                    <div className="min-w-0">
                      <p className="truncate font-header text-[12px] font-black uppercase leading-tight text-white">{record.title}</p>
                      <p className="mt-0.5 truncate text-[7px] font-black uppercase tracking-widest text-white/35">{record.artist || 'MuzicMania'}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleLike(record.trackId)}
                      disabled={likeBusy === record.trackId}
                      aria-pressed={isLiked}
                      title={isLiked ? 'Quitar favorito' : 'Dar favorito'}
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border transition disabled:opacity-50 ${isLiked ? 'border-rose-400/60 bg-rose-500/20 text-rose-200' : 'border-white/10 bg-black/30 text-white/40 hover:text-rose-200'}`}
                    >
                      <Icon name="heart" size={12} />
                    </button>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    <span className={`rounded-full border px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest ${DIFFICULTY_COLORS[record.difficulty] ?? DIFFICULTY_COLORS.Unclassified}`}>{record.difficulty}</span>
                    <span className="text-[7px] font-black text-neon-purple">{Number(record.score).toLocaleString('es-VE')}</span>
                    <span className="text-[7px] font-bold text-white/35">{Number(record.accuracy).toFixed(1)}%</span>
                  </div>
                  <div className="mt-auto flex flex-wrap items-center gap-1 pt-1.5">
                    {record.levelHref ? (
                      <Link href={record.levelHref} prefetch={false} className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/30 bg-cyan-400/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-cyan-100 hover:bg-cyan-400/20">
                        <Icon name="play" size={9} /> Ir al nivel
                      </Link>
                    ) : record.libraryHref ? (
                      <Link href={record.libraryHref} prefetch={false} className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/65 hover:text-white">
                        <Icon name="music" size={9} /> Biblioteca
                      </Link>
                    ) : null}
                    {record.libraryHref && record.levelHref && (
                      <Link href={record.libraryHref} prefetch={false} className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/45 hover:text-white">
                        Biblioteca
                      </Link>
                    )}
                    <span className="ml-auto text-[7px] font-black text-white/30">♥ {Number(likeCounts[record.trackId] ?? 0)}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onOpenChange={setModalOpen} title="Inspeccionar récords del perfil" size="lg">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex min-w-[180px] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
              <Icon name="search" size={13} className="text-white/35" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar canción, artista o dificultad…" className="min-w-0 flex-1 bg-transparent text-[11px] text-white outline-none placeholder:text-white/25" />
            </label>
            <select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="rounded-xl border border-white/10 bg-black/40 px-2.5 py-2 text-[9px] font-black uppercase tracking-widest text-white/70 outline-none">
              <option value="all">Dificultad: Todas</option>
              {difficulties.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <select value={origin} onChange={(event) => setOrigin(event.target.value)} className="rounded-xl border border-white/10 bg-black/40 px-2.5 py-2 text-[9px] font-black uppercase tracking-widest text-white/70 outline-none">
              <option value="all">Origen: Todos</option>
              <option value="official">Oficiales</option>
              <option value="community">Comunidad</option>
            </select>
            <select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} className="rounded-xl border border-white/10 bg-black/40 px-2.5 py-2 text-[9px] font-black uppercase tracking-widest text-white/70 outline-none">
              <option value="rank">Orden: Ranking</option>
              <option value="score">Puntuación</option>
              <option value="accuracy">Precisión</option>
              <option value="name">Nombre A-Z</option>
              <option value="recent">Recientes</option>
            </select>
            <button type="button" onClick={() => setFavoritesOnly((value) => !value)} className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${favoritesOnly ? 'border-rose-400/50 bg-rose-500/20 text-rose-100' : 'border-white/10 bg-black/30 text-white/45 hover:text-white'}`}>
              <Icon name="heart" size={11} /> Solo favoritos
            </button>
          </div>
          <p className="text-[8px] font-black uppercase tracking-widest text-white/35">{filtered.length} récord(s) · página {safePage} de {pageCount}</p>
          {modalItems.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-[10px] font-black uppercase tracking-widest text-white/35">Sin récords con esos filtros.</p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {modalItems.map((record) => {
                const isLiked = liked.has(record.trackId);
                return (
                  <article key={`modal-${record.trackId}`} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/35 p-2.5">
                    <CoverArt record={record} className="h-14 w-14 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-header text-[11px] font-black uppercase text-white">{record.title}</p>
                      <p className="mt-0.5 truncate text-[7px] font-black uppercase tracking-widest text-white/35">#{record.rank} · {record.difficulty} · {Number(record.score).toLocaleString('es-VE')} · {Number(record.accuracy).toFixed(1)}%</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <button type="button" onClick={() => void toggleLike(record.trackId)} disabled={likeBusy === record.trackId} className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${isLiked ? 'border-rose-400/50 bg-rose-500/20 text-rose-100' : 'border-white/10 text-white/45 hover:text-white'}`}>
                          <Icon name="heart" size={9} /> {isLiked ? 'Favorito' : 'Favorito'}
                        </button>
                        {record.levelHref && (
                          <Link href={record.levelHref} prefetch={false} onClick={() => setModalOpen(false)} className="inline-flex items-center gap-1 rounded-lg border border-cyan-300/30 bg-cyan-400/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-cyan-100 hover:bg-cyan-400/20">
                            <Icon name="play" size={9} /> Jugar
                          </Link>
                        )}
                        {record.libraryHref && (
                          <Link href={record.libraryHref} prefetch={false} onClick={() => setModalOpen(false)} className="rounded-lg border border-white/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/45 hover:text-white">
                            Biblioteca
                          </Link>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <BookPager page={safePage} pageCount={pageCount} onChange={setPage} label="Paginación de récords" compact />
        </div>
      </Modal>
    </section>
  );
}
