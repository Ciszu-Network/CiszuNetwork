'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@ciszu/ui';

interface LevelRow {
  id: string;
  title: string;
  description?: string;
  difficulty?: string;
  bpm?: number;
  cover_url?: string | null;
  disc_url?: string | null;
  plays?: number;
  likes?: number;
  artist?: string;
  album?: { name?: string; cover_url?: string | null } | null;
  publisher?: { username?: string | null; display_name?: string | null } | null;
  verified_publisher?: boolean;
  mention?: { status?: string; created_at?: string } | null;
}

interface ContentPayload {
  isOwner: boolean;
  showPublished: boolean;
  showArtist: boolean;
  publishedLevels: LevelRow[];
  artistLevels: LevelRow[];
  counts: { published: number; artist: number };
}

const DIFFICULTIES: Array<{ id: string; label: string; icon: string; color: string }> = [
  { id: 'all', label: 'Todas', icon: 'stack', color: '#94a3b8' },
  { id: 'Easy', label: 'Fácil', icon: 'sparkles', color: '#34d399' },
  { id: 'Normal', label: 'Normal', icon: 'target', color: '#38bdf8' },
  { id: 'Hard', label: 'Difícil', icon: 'flame', color: '#f97316' },
  { id: 'Convert', label: 'Muy difícil', icon: 'star', color: '#f472b6' },
  { id: 'Expert', label: 'Experto', icon: 'crown', color: '#f59e0b' },
  { id: 'Unclassified', label: 'Sin clasificar', icon: 'info', color: '#94a3b8' },
];

const SORTS: Array<{ id: 'recent' | 'popular' | 'likes' | 'name'; label: string; icon: string }> = [
  { id: 'recent', label: 'Recientes', icon: 'clock' },
  { id: 'popular', label: 'Populares', icon: 'play' },
  { id: 'likes', label: 'Me gusta', icon: 'heart' },
  { id: 'name', label: 'Nombre', icon: 'sort' },
];

function LevelListCard({ level, artistMode }: { level: LevelRow; artistMode?: boolean }) {
  const [coverFailed, setCoverFailed] = useState(false);
  const cover = level.cover_url || level.album?.cover_url || level.disc_url || '';
  const diffMeta = DIFFICULTIES.find((entry) => entry.id === level.difficulty) ?? DIFFICULTIES[6];
  return (
    <article className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-black/40 p-3 transition hover:border-cyan-300/35 hover:bg-white/[0.04]">
      <span className="relative block h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5">
        {cover && !coverFailed ? (
          <img src={cover} alt="" className="h-full w-full object-cover" onError={() => setCoverFailed(true)} />
        ) : (
          <span className="grid h-full w-full place-items-center text-white/30"><Icon name="music" size={20} /></span>
        )}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <h4 className="truncate font-header text-sm font-black uppercase italic tracking-tight text-white">{level.title}</h4>
          {artistMode && (
            <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-300/35 bg-fuchsia-400/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-fuchsia-200">
              <Icon name="verified" size={8} /> Artista · mención aceptada
            </span>
          )}
          {level.verified_publisher && (
            <span className="inline-flex items-center gap-1 rounded-full border border-cyan-300/35 bg-cyan-400/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-cyan-200">
              <Icon name="shield" size={8} /> Publicador verificado
            </span>
          )}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[8px] font-bold uppercase tracking-wider text-white/40">
          <span className="inline-flex items-center gap-1" style={{ color: diffMeta.color }}><Icon name={diffMeta.icon} size={9} /> {diffMeta.label}</span>
          <span className="inline-flex items-center gap-1"><Icon name="timer" size={9} /> {Number(level.bpm) > 0 ? `${level.bpm} BPM` : 'BPM —'}</span>
          <span className="inline-flex items-center gap-1"><Icon name="stack" size={9} /> {level.album?.name || 'Sin álbum'}</span>
          {level.artist && <span className="inline-flex items-center gap-1"><Icon name="user" size={9} /> {level.artist}</span>}
          {artistMode && (
            <span className="inline-flex items-center gap-1 text-white/55">
              <Icon name="arrow-right" size={9} /> {level.publisher?.display_name || level.publisher?.username || 'Publicador'}
            </span>
          )}
        </div>
        {level.description && <p className="mt-1 line-clamp-1 text-[8px] font-medium text-white/35">{level.description}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[7px] font-black uppercase tracking-widest text-white/35">
          <span className="inline-flex items-center gap-1 text-sky-300/80"><Icon name="play" size={9} /> {(level.plays ?? 0).toLocaleString('es-VE')}</span>
          <span className="inline-flex items-center gap-1 text-pink-300/80"><Icon name="heart" size={9} /> {(level.likes ?? 0).toLocaleString('es-VE')}</span>
        </div>
      </div>
      <Link
        href={`/play?level=${encodeURIComponent(level.id)}`}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-3 py-2 text-[7px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20"
      >
        <Icon name="play" size={10} /> Jugar
      </Link>
    </article>
  );
}

export default function ProfileLevelsSections({ userId, isOwnProfile }: { userId: string; isOwnProfile: boolean }) {
  const [data, setData] = useState<ContentPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'published' | 'artist'>('published');
  const [query, setQuery] = useState('');
  const [difficulty, setDifficulty] = useState('all');
  const [sort, setSort] = useState<'recent' | 'popular' | 'likes' | 'name'>('recent');

  useEffect(() => {
    let alive = true;
    void (async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/profile/content?userId=${encodeURIComponent(userId)}`, { cache: 'no-store' });
        if (!response.ok) { if (alive) setData(null); return; }
        const body = await response.json() as ContentPayload;
        if (alive) setData(body);
      } catch {
        if (alive) setData(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [userId]);

  const rows = useMemo(() => {
    if (!data) return [];
    const source = tab === 'published' ? data.publishedLevels : data.artistLevels;
    const needle = query.trim().toLowerCase();
    const list = source.filter((row) => {
      if (difficulty !== 'all' && row.difficulty !== difficulty) return false;
      if (!needle) return true;
      return [row.title, row.description, row.artist, row.album?.name, row.publisher?.display_name, row.publisher?.username]
        .join(' ').toLowerCase().includes(needle);
    });
    return [...list].sort((a, b) => {
      if (sort === 'popular') return Number(b.plays ?? 0) - Number(a.plays ?? 0);
      if (sort === 'likes') return Number(b.likes ?? 0) - Number(a.likes ?? 0);
      if (sort === 'name') return a.title.localeCompare(b.title, 'es');
      return String(b.mention?.created_at ?? '') > String(a.mention?.created_at ?? '')
        ? String(b.mention?.created_at ?? '').localeCompare(String(a.mention?.created_at ?? ''))
        : Number(b.plays ?? 0) - Number(a.plays ?? 0);
    });
  }, [data, tab, query, difficulty, sort]);

  if (loading) return <div className="h-44 animate-pulse rounded-[2rem] border border-white/10 bg-white/[0.03]" />;
  if (!data) return null;
  const publishedAvailable = data.showPublished || isOwnProfile;
  const artistAvailable = data.showArtist || isOwnProfile;
  if (!publishedAvailable && !artistAvailable && !isOwnProfile) return null;

  const activeRows = data ? (tab === 'published' ? data.publishedLevels : data.artistLevels) : [];

  return (
    <section className="rounded-[2rem] border border-white/10 bg-black/40 p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-emerald-300/80">Categorías del perfil</p>
          <h3 className="font-header text-2xl font-black uppercase italic tracking-tight text-white">Niveles y créditos de artista</h3>
          <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-white/35">Los niveles como artista solo cuentan menciones aceptadas de publicadores verificados.</p>
        </div>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setTab('published')}
          className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${tab === 'published' ? 'border-emerald-300/55 bg-emerald-400/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'}`}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-emerald-300/30 bg-emerald-400/10 text-emerald-200"><Icon name="arrow-right" size={17} /></span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 font-header text-sm font-black uppercase italic text-white"><Icon name="stack" size={12} /> Niveles publicados</span>
            <span className="mt-0.5 block text-[7px] font-black uppercase tracking-widest text-white/35">Publicados por esta cuenta · {data.counts.published}</span>
          </span>
          {!publishedAvailable ? <Icon name="lock" size={13} className="text-white/35" /> : <span className="rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2 py-0.5 text-[8px] font-black text-emerald-200">{data.counts.published}</span>}
        </button>
        <button
          type="button"
          onClick={() => setTab('artist')}
          className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${tab === 'artist' ? 'border-fuchsia-300/55 bg-fuchsia-400/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'}`}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-fuchsia-300/30 bg-fuchsia-400/10 text-fuchsia-200"><Icon name="music" size={17} /></span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 font-header text-sm font-black uppercase italic text-white"><Icon name="verified" size={12} /> Niveles como artista</span>
            <span className="mt-0.5 block text-[7px] font-black uppercase tracking-widest text-white/35">Créditos verificados · {data.counts.artist}</span>
          </span>
          {!artistAvailable ? <Icon name="lock" size={13} className="text-white/35" /> : <span className="rounded-full border border-fuchsia-300/30 bg-fuchsia-400/10 px-2 py-0.5 text-[8px] font-black text-fuchsia-200">{data.counts.artist}</span>}
        </button>
      </div>

      {((tab === 'published' && !publishedAvailable) || (tab === 'artist' && !artistAvailable)) ? (
        <div className="mt-4 rounded-2xl border border-dashed border-white/10 p-6 text-center">
          <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/35"><Icon name="lock" size={17} /></span>
          <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-white/45">
            {tab === 'published' ? 'Los niveles publicados están ocultos por privacidad.' : 'Los niveles como artista están ocultos por privacidad.'}
          </p>
          {isOwnProfile && <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-white/25">Actívalo en Ajustes → Privacidad del perfil.</p>}
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label className="flex min-w-[12rem] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2 focus-within:border-cyan-300/50">
              <Icon name="search" size={12} className="shrink-0 text-white/30" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar por título, álbum, artista o publicador…"
                className="min-w-0 flex-1 bg-transparent text-[10px] font-bold text-white outline-none placeholder:text-white/25"
              />
              {query && <button type="button" onClick={() => setQuery('')} aria-label="Limpiar búsqueda" className="text-white/35 hover:text-white"><Icon name="close" size={10} /></button>}
            </label>
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-black/35 p-1">
              {SORTS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSort(option.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[7px] font-black uppercase tracking-widest transition ${sort === option.id ? 'bg-white/10 text-white' : 'text-white/35 hover:text-white'}`}
                >
                  <Icon name={option.icon} size={9} /> {option.label}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {DIFFICULTIES.map((option) => {
              const active = difficulty === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setDifficulty(option.id)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${active ? 'bg-white/10 text-white' : 'border-white/10 bg-white/[0.02] text-white/40 hover:text-white'}`}
                  style={active ? { borderColor: `${option.color}88`, color: option.color } : undefined}
                >
                  <Icon name={option.icon} size={9} /> {option.label}
                </button>
              );
            })}
          </div>

          <div className="mt-3 max-h-[28rem] space-y-2 overflow-y-auto pr-1 custom-scrollbar">
            {rows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 p-6 text-center">
                <Icon name={activeRows.length === 0 ? (tab === 'artist' ? 'verified' : 'stack') : 'search'} size={22} className="mx-auto mb-2 text-white/20" />
                <p className="text-[9px] font-bold uppercase tracking-widest text-white/35">
                  {activeRows.length === 0
                    ? tab === 'published'
                      ? 'Todavía no hay niveles publicados.'
                      : 'Aún no hay créditos de artista aceptados de publicadores verificados.'
                    : 'No hay niveles que coincidan con el filtro.'}
                </p>
              </div>
            ) : rows.map((row) => <LevelListCard key={`${tab}:${row.id}`} level={row} artistMode={tab === 'artist'} />)}
            {rows.length > 0 && (
              <p className="pt-1 text-center text-[7px] font-bold uppercase tracking-widest text-white/25">
                Mostrando {rows.length} de {activeRows.length} nivel(es) · {tab === 'artist' ? 'solo menciones verificadas' : 'niveles publicados'}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
