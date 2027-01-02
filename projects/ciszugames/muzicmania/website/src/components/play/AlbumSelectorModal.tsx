'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@ciszu/ui';
import type { AlbumEntry } from '@/lib/albums/albumMode';
import { albumEntryKey, albumStats } from '@/lib/albums/albumMode';

function formatDuration(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function AlbumSelectorModal({
  open,
  albums,
  selected,
  onSelectedChange,
  onClose,
  onOpenAlbum,
}: {
  open: boolean;
  albums: AlbumEntry[];
  selected: string[];
  onSelectedChange: (values: string[]) => void;
  onClose: () => void;
  onOpenAlbum?: (album: AlbumEntry) => void;
}) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'official' | 'community' | 'recent'>('all');
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!open) return;
    setQuery('');
    setTab('all');
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    let list = albums;
    if (tab === 'official') list = list.filter((album) => album.group === 'official');
    else if (tab === 'community') list = list.filter((album) => album.group === 'community');
    else if (tab === 'recent') {
      list = [...list].sort((a, b) => Date.parse(b.updatedAt || b.createdAt || '0') - Date.parse(a.updatedAt || a.createdAt || '0')).slice(0, 8);
    }
    if (!needle) return list;
    return list.filter((album) => {
      const stats = albumStats(album);
      return [
        album.name,
        album.description,
        album.ownerName || '',
        album.group,
        ...album.tracks.slice(0, 8).map((track) => `${track.name} ${track.artist}`),
      ].join(' ').toLowerCase().includes(needle);
    });
  }, [albums, query, tab]);

  if (!open || !mounted) return null;

  const keyOf = (album: AlbumEntry) => albumEntryKey(album);
  const toggle = (key: string) => {
    onSelectedChange(selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key]);
  };

  const content = (
    <div
      className="fixed inset-0 z-[260] flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Seleccionar Albumony"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border border-cyan-300/25 bg-[#080b14] shadow-[0_35px_120px_-30px_rgba(34,211,238,0.5)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-cyan-300/35 bg-cyan-400/15 text-cyan-200">
              <Icon name="stack" size={20} />
            </span>
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">Filtro de álbumes</p>
              <h3 className="font-header text-xl font-black uppercase italic tracking-tight text-white">Albumony</h3>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar selector de álbumes" className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 transition hover:text-white">
            <Icon name="close" size={14} />
          </button>
        </div>

        <div className="shrink-0 space-y-3 border-b border-white/10 px-5 py-4">
          <label className="relative block">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35"><Icon name="search" size={14} /></span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar Albumony, track, artista u owner…"
              autoFocus
              className="h-11 w-full rounded-xl border border-white/10 bg-black/50 pl-10 pr-3 text-[11px] font-bold text-white outline-none placeholder:text-white/25 focus:border-cyan-300/60"
            />
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              ['all', 'Todos', 'stack'],
              ['official', 'Oficiales', 'shield'],
              ['community', 'Comunidad', 'globe'],
              ['recent', 'Recientes', 'clock'],
            ] as Array<['all' | 'official' | 'community' | 'recent', string, string]>).map(([id, label, icon]) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                    active
                      ? id === 'official'
                        ? 'border-neon-purple/55 bg-neon-purple/15 text-neon-purple'
                        : id === 'community'
                          ? 'border-emerald-300/50 bg-emerald-400/10 text-emerald-200'
                          : 'border-cyan-300/55 bg-cyan-400/10 text-cyan-200'
                      : 'border-white/10 bg-white/[0.03] text-white/45 hover:text-white'
                  }`}
                >
                  <Icon name={icon} size={12} /> {label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => onSelectedChange([])}
              className={`ml-auto inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                selected.length === 0 ? 'border-cyan-300/55 bg-cyan-400/10 text-cyan-200' : 'border-white/10 bg-white/[0.03] text-white/45 hover:text-white'
              }`}
            >
              <Icon name="sort" size={12} /> Todos ({albums.length})
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 custom-scrollbar">
          {filtered.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-[10px] font-black uppercase tracking-widest text-white/35">
              Sin álbumes que coincidan con la búsqueda.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {filtered.map((album) => {
                const albumKey = keyOf(album);
                const active = selected.includes(albumKey);
                const stats = albumStats(album);
                return (
                  <div
                    key={`${album.group}:${album.id}`}
                    className={`group flex items-stretch gap-2 rounded-2xl border p-2 transition ${
                      active ? 'border-cyan-300/55 bg-cyan-400/[0.08]' : 'border-white/10 bg-black/40 hover:border-white/25'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggle(albumKey)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      aria-pressed={active}
                    >
                      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition ${active ? 'border-cyan-300 bg-cyan-300 text-black' : 'border-white/25 text-transparent'}`}>
                        <Icon name="check" size={11} />
                      </span>
                      <span className="relative block h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5">
                        {album.cover ? (
                          <img src={album.cover} alt="" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
                        ) : (
                          <span className="grid h-full w-full place-items-center text-white/35"><Icon name="stack" size={17} /></span>
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate font-header text-[11px] font-black uppercase italic tracking-tight text-white">{album.name}</span>
                          {album.explicitOrder && <Icon name="lock" size={10} className="shrink-0 text-amber-300" />}
                        </span>
                        <span className={`mt-0.5 inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest ${
                          album.group === 'official' ? 'border-neon-purple/35 bg-neon-purple/10 text-neon-purple' : 'border-emerald-300/30 bg-emerald-400/10 text-emerald-300'
                        }`}>
                          <Icon name={album.group === 'official' ? 'shield' : 'globe'} size={8} />
                          {album.group === 'official' ? 'Oficial' : 'Comunidad'}
                        </span>
                        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[7px] font-bold uppercase tracking-widest text-white/35">
                          <span className="inline-flex items-center gap-1"><Icon name="music" size={9} /> {stats.trackCount}</span>
                          <span className="inline-flex items-center gap-1"><Icon name="timer" size={9} /> {stats.avgBpm} BPM</span>
                          <span className="inline-flex items-center gap-1"><Icon name="clock" size={9} /> {formatDuration(stats.totalDuration)}</span>
                        </span>
                      </span>
                    </button>
                    {onOpenAlbum && (
                      <button
                        type="button"
                        onClick={() => { onClose(); onOpenAlbum(album); }}
                        title="Abrir detalle del álbum"
                        aria-label={`Abrir detalle de ${album.name}`}
                        className="grid w-8 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/45 transition hover:border-cyan-300/40 hover:text-cyan-200"
                      >
                        <Icon name="arrow-right" size={13} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 bg-black/30 px-5 py-3">
          <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-white/40">
            <Icon name="sort" size={11} className="text-cyan-300" />
            {selected.length === 0 ? 'Mostrando todos los álbumes' : `${selected.length} álbum(es) seleccionado(s)`}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-cyan-300/45 bg-cyan-400/15 px-4 py-2 text-[8px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/25"
          >
            Aplicar filtro
          </button>
        </div>
      </div>
    </div>
  );
  return createPortal(content, document.body);
}
