'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@ciszu/ui';
import {
  albumSanityStatus,
  albumStats,
  DEFAULT_ALBUM_GAUNTLET_CONFIG,
  loadAlbumConfig,
  sanitizeAlbumConfig,
  type AlbumEntry,
  type AlbumGauntletConfig,
  type UnlockCheck,
} from '@/lib/albums/albumMode';

export default function AlbumInfoModal({
  open,
  album,
  accent,
  albumLikes,
  favorite,
  albumUnlock,
  onToggleFavorite,
  onFilterAlbum,
  onPlayAlbum,
  onOpenAlbumMode,
  onClose,
}: {
  open: boolean;
  album: AlbumEntry | null;
  accent: string;
  albumLikes: number;
  favorite: boolean;
  albumUnlock: UnlockCheck;
  onToggleFavorite: (album: AlbumEntry) => void;
  onFilterAlbum: (album: AlbumEntry) => void;
  onPlayAlbum: (album: AlbumEntry, config: AlbumGauntletConfig) => void;
  onOpenAlbumMode: (album: AlbumEntry) => void;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  const stats = useMemo(() => (album ? albumStats(album) : null), [album]);
  if (!open || !album || !stats || !mounted) return null;

  const config = sanitizeAlbumConfig(album, loadAlbumConfig(album.id) ?? DEFAULT_ALBUM_GAUNTLET_CONFIG);
  const sanity = albumSanityStatus(album, config);

  const content = (
    <div
      className="fixed inset-0 z-[255] flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Información del álbum ${album.name}`}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[2rem] border bg-[#080b14] shadow-2xl"
        style={{ borderColor: `${accent}55` }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative h-36 shrink-0 overflow-hidden">
          <img src={album.banner || album.cover} alt="" className="h-full w-full object-cover opacity-50" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
          <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/30 to-[#080b14]" />
          <button type="button" onClick={onClose} aria-label="Cerrar info del álbum" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-black/50 text-white/60 hover:text-white">
            <Icon name="close" size={13} />
          </button>
          <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 p-4">
            <span className="relative block h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-white/15 bg-black shadow-2xl">
              {album.cover ? <img src={album.cover} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-white/35"><Icon name="stack" size={26} /></span>}
            </span>
            <div className="min-w-0 flex-1 pb-0.5">
              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${
                album.group === 'official' ? 'border-neon-purple/40 bg-neon-purple/15 text-neon-purple' : 'border-emerald-300/35 bg-emerald-400/10 text-emerald-300'
              }`}>
                <Icon name={album.group === 'official' ? 'shield' : 'globe'} size={9} /> {album.group === 'official' ? 'Álbum oficial' : 'Álbum de comunidad'}
              </span>
              <h3 className="mt-1 truncate font-header text-2xl font-black uppercase italic tracking-tight text-white">{album.name}</h3>
              <p className="text-[8px] font-black uppercase tracking-widest text-white/45">{album.ownerName || 'MuzicMania'} · {stats.trackCount} tracks · {stats.totalDurationLabel}</p>
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 custom-scrollbar">
          {album.description && <p className="text-[10px] leading-relaxed text-white/55">{album.description}</p>}
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Reproducciones', value: stats.totalPlays.toLocaleString('es-VE'), icon: 'play' },
              { label: 'Likes', value: albumLikes.toLocaleString('es-VE'), icon: 'heart' },
              { label: 'BPM prom.', value: stats.avgBpm, icon: 'music' },
              { label: 'Duración', value: stats.totalDurationLabel, icon: 'clock' },
              { label: 'Velocidad', value: `×${stats.avgSpeed.toFixed(2)}`, icon: 'timer' },
              { label: 'Dificultad', value: stats.avgDifficulty, icon: 'star' },
            ].map((metric) => (
              <div key={metric.label} className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                <p className="flex items-center gap-1 text-[7px] font-black uppercase tracking-widest text-white/35"><Icon name={metric.icon} size={9} /> {metric.label}</p>
                <p className="mt-0.5 font-header text-sm font-black text-white">{metric.value}</p>
              </div>
            ))}
          </div>
          <section>
            <p className="mb-2 text-[8px] font-black uppercase tracking-widest text-white/45">Tracks más populares</p>
            <div className="flex flex-wrap gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              {stats.mostPopular.map((track) => (
                <span key={track.id} className="flex flex-col items-center gap-1" title={track.name}>
                  <span className="grid h-11 w-11 place-items-center overflow-hidden rounded-full border-2 border-white/20 bg-black">
                    {track.cover_url ? <img src={track.cover_url} alt="" className="h-full w-full object-cover" /> : <Icon name="music" size={15} className="text-white/35" />}
                  </span>
                  <span className="max-w-[64px] truncate text-[6px] font-black uppercase tracking-widest text-white/45">{track.name}</span>
                </span>
              ))}
            </div>
          </section>
          {!albumUnlock.unlocked && (
            <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-3 text-[8px] font-bold uppercase tracking-widest text-rose-200">
              <span className="flex items-center gap-1.5 font-black"><Icon name="lock" size={12} /> Álbum bloqueado</span>
              <p className="mt-1 text-rose-100/70">{albumUnlock.reasons.join(' · ')}</p>
            </div>
          )}
          <div className={`rounded-xl border p-2.5 text-[7px] font-bold uppercase tracking-widest ${sanity.sane ? 'border-emerald-400/25 bg-emerald-400/[0.05] text-emerald-200' : 'border-amber-300/30 bg-amber-400/[0.06] text-amber-200'}`}>
            <Icon name={sanity.sane ? 'shield' : 'warning'} size={11} className="mr-1 inline" /> {sanity.label}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-white/10 bg-black/30 p-4">
          <button
            type="button"
            onClick={() => onToggleFavorite(album)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-[8px] font-black uppercase tracking-widest transition ${
              favorite ? 'border-neon-pink/50 bg-neon-pink/15 text-neon-pink' : 'border-white/10 bg-white/5 text-white/55 hover:text-white'
            }`}
          >
            <Icon name="heart" size={12} /> {favorite ? 'Favorito' : 'Favorito'}
          </button>
          <button
            type="button"
            onClick={() => { onFilterAlbum(album); onClose(); }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[8px] font-black uppercase tracking-widest text-white/55 transition hover:border-cyan-300/40 hover:text-cyan-100"
          >
            <Icon name="sort" size={12} /> Filtrar por álbum
          </button>
          <button
            type="button"
            onClick={() => { onOpenAlbumMode(album); onClose(); }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[8px] font-black uppercase tracking-widest text-white/55 transition hover:border-fuchsia-300/40 hover:text-fuchsia-100"
          >
            <Icon name="stack" size={12} /> Ver álbum
          </button>
          <button
            type="button"
            disabled={!albumUnlock.unlocked}
            onClick={() => { onPlayAlbum(album, config); onClose(); }}
            className="inline-flex min-w-[9rem] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-[8px] font-black uppercase tracking-widest text-black transition hover:brightness-110 disabled:opacity-35"
            style={{ backgroundImage: `linear-gradient(135deg, ${accent}, #ffffff)` }}
          >
            <Icon name="play" size={12} /> Jugar álbum
          </button>
        </div>
      </div>
    </div>
  );
  return createPortal(content, document.body);
}
