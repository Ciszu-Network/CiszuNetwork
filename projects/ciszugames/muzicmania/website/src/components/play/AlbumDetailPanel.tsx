'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Icon } from '@ciszu/ui';
import type { ChartComplexity } from '@/data/levels';
import {
  albumSanityStatus,
  albumStats,
  buildAlbumQueue,
  DEFAULT_ALBUM_GAUNTLET_CONFIG,
  loadAlbumConfig,
  normalizeUnlockRequirements,
  resolveTrackComplexity,
  saveAlbumConfig,
  sanitizeAlbumConfig,
  speedForAlbumTrack,
  type AlbumEntry,
  type AlbumGauntletConfig,
  type AlbumSortKey,
  type AlbumTrack,
  type UnlockCheck,
} from '@/lib/albums/albumMode';

const COMPLEXITIES: Array<{ id: ChartComplexity; label: string; icon: string; color: string }> = [
  { id: 'easy', label: 'Fácil', icon: 'sparkles', color: '#34d399' },
  { id: 'normal', label: 'Normal', icon: 'target', color: '#38bdf8' },
  { id: 'hard', label: 'Difícil', icon: 'flame', color: '#f97316' },
];

const SORT_OPTIONS: Array<{ id: AlbumSortKey; label: string; icon: string }> = [
  { id: 'difficulty', label: 'Dificultad', icon: 'star' },
  { id: 'speed', label: 'Velocidad', icon: 'timer' },
  { id: 'bpm', label: 'BPM', icon: 'music' },
  { id: 'alpha', label: 'Alfabético', icon: 'sort' },
];

const DIFFICULTY_LABEL: Record<string, string> = {
  Easy: 'Fácil', Normal: 'Normal', Hard: 'Difícil', Convert: 'Muy difícil', Expert: 'Experto', Unclassified: 'Sin clasificar',
};

function fmtDuration(seconds: number) {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function fmtSpeed(value: number) {
  return `×${(Number(value) || 1).toFixed(2).replace(/0$/, '').replace(/\.0$/, '.0')}`;
}

function TrackDisc({ track, album, size = 'h-11 w-11', onClick }: { track: AlbumTrack; album: AlbumEntry; size?: string; onClick?: () => void }) {
  const cover = track.cover_url || album.cover;
  return (
    <button
      type="button"
      onClick={onClick}
      title={track.name}
      className={`relative block ${size} shrink-0 rounded-full border border-white/15 bg-black p-0.5 transition hover:scale-110 hover:border-cyan-300/60`}
    >
      <span className="absolute inset-1 rounded-full border border-white/10" />
      <span className="absolute inset-[30%] grid place-items-center overflow-hidden rounded-full border border-white/15 bg-black text-white/40">
        {cover ? <img src={cover} alt="" className="h-full w-full object-cover opacity-75" /> : <Icon name="music" size={10} />}
      </span>
      {track.cover_url && <img src={track.cover_url} alt="" className="absolute -right-1 -bottom-1 h-4 w-4 rounded-md border border-white/20 object-cover shadow" />}
    </button>
  );
}

export default function AlbumDetailPanel({
  album,
  accent,
  albumUnlock,
  trackUnlocks,
  albumLikes,
  favoriteAlbum,
  liked,
  onToggleFavorite,
  onSelectTrack,
  onPlayAlbum,
  getTrackRecord,
  onOpenAlbumInfo,
}: {
  album: AlbumEntry;
  accent: string;
  albumUnlock: UnlockCheck;
  trackUnlocks: Record<string, UnlockCheck>;
  albumLikes: number;
  favoriteAlbum: boolean;
  liked: Record<string, boolean>;
  onToggleFavorite: () => void;
  onSelectTrack: (track: AlbumTrack) => void;
  onPlayAlbum: (album: AlbumEntry, config: AlbumGauntletConfig) => void;
  getTrackRecord: (trackId: string) => string;
  onOpenAlbumInfo?: (album: AlbumEntry) => void;
}) {
  const stats = useMemo(() => albumStats(album), [album]);
  const [config, setConfig] = useState<AlbumGauntletConfig>(() => sanitizeAlbumConfig(album, loadAlbumConfig(album.id)));
  const [savedFlash, setSavedFlash] = useState(false);
  const [showDiscard, setShowDiscard] = useState(false);
  const [globalRecord, setGlobalRecord] = useState<{ score: number; user: string } | null>(null);
  const [complexityOpen, setComplexityOpen] = useState(false);

  useEffect(() => {
    setConfig(sanitizeAlbumConfig(album, loadAlbumConfig(album.id)));
    setSavedFlash(false);
    setShowDiscard(false);
  }, [album.id]);

  useEffect(() => {
    let alive = true;
    fetch(`/api/leaderboard?scope=album&values=${encodeURIComponent(album.name)}&pageSize=1&sortBy=highest_score`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { data?: Array<{ display_name?: string; username?: string; highest_score?: number }> } | null) => {
        if (!alive) return;
        const row = Array.isArray(data?.data) ? data!.data![0] : null;
        setGlobalRecord(row ? { score: Number(row.highest_score ?? 0), user: row.display_name || row.username || 'Leyenda' } : null);
      })
      .catch(() => { if (alive) setGlobalRecord(null); });
    return () => { alive = false; };
  }, [album.name]);

  const sanity = useMemo(() => albumSanityStatus(album, config), [album, config]);
  const queue = useMemo(() => buildAlbumQueue(album, config, { lap: 0 }), [album, config]);
  const lockedTrackCount = album.tracks.filter((track) => !(trackUnlocks[track.id]?.unlocked ?? true)).length;
  const personalAlbumRecord = useMemo(() => {
    const values = album.tracks.map((track) => Number(getTrackRecord(track.id) || 0)).filter((value) => value > 0);
    return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;
  }, [album.tracks, getTrackRecord]);

  const updateConfig = (patch: Partial<AlbumGauntletConfig>) => {
    setConfig((current) => sanitizeAlbumConfig(album, { ...current, ...patch }));
    setSavedFlash(false);
  };

  const save = () => {
    const clean = sanitizeAlbumConfig(album, config);
    saveAlbumConfig(album.id, clean);
    setConfig(clean);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1800);
  };

  return (
    <div className="flex min-h-0 flex-col overflow-hidden rounded-[2.5rem] border border-white/10 bg-black/80 backdrop-blur-2xl">
      <div className="min-h-0 flex-1 overflow-y-auto custom-scrollbar">
        {/* Portada / banner del álbum */}
        <div className="relative h-48 overflow-hidden">
          <img src={album.banner || album.cover} alt="" className="h-full w-full object-cover opacity-55" onError={(event) => { event.currentTarget.style.display = 'none'; }} />
          <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/35 to-black/95" />
          <div className="absolute inset-x-0 bottom-0 flex items-end gap-4 p-5">
            <span className="relative block h-28 w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-white/15 bg-black shadow-2xl">
              {album.cover ? <img src={album.cover} alt={`Portada de ${album.name}`} className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-white/35"><Icon name="stack" size={30} /></span>}
            </span>
            <div className="min-w-0 flex-1 pb-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${
                  album.group === 'official' ? 'border-neon-purple/40 bg-neon-purple/15 text-neon-purple' : 'border-emerald-300/35 bg-emerald-400/10 text-emerald-300'
                }`}>
                  <Icon name={album.group === 'official' ? 'shield' : 'globe'} size={9} /> {album.group === 'official' ? 'Álbum oficial' : 'Álbum de comunidad'}
                </span>
                {album.explicitOrder && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-amber-200">
                    <Icon name="lock" size={9} /> Orden explícito
                  </span>
                )}
                {!albumUnlock.unlocked && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-rose-200">
                    <Icon name="lock" size={9} /> Bloqueado
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 truncate font-header text-3xl font-black uppercase italic tracking-tight text-white" title={album.name}>{album.name}</h2>
              <p className="mt-0.5 text-[9px] font-black uppercase tracking-widest text-white/45">
                {album.ownerName || (album.group === 'official' ? 'MuzicMania' : 'Comunidad')} · {stats.trackCount} tracks · {stats.totalDurationLabel}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleFavorite}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                    favoriteAlbum ? 'border-neon-pink/55 bg-neon-pink/15 text-neon-pink' : 'border-white/15 bg-white/5 text-white/55 hover:text-white'
                  }`}
                >
                  <Icon name="heart" size={12} /> {favoriteAlbum ? 'Álbum favorito' : 'Marcar favorito'} · {albumLikes}
                </button>
                {onOpenAlbumInfo && (
                  <button type="button" onClick={() => onOpenAlbumInfo(album)} className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/55 transition hover:text-white">
                    <Icon name="info" size={12} /> Info del álbum
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5">
          {album.description && <p className="text-[11px] leading-relaxed text-white/60">{album.description}</p>}

          {/* Top 5 discos de tracks más populares */}
          <section>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/50">
                <Icon name="music" size={11} className="text-cyan-300" /> Top 5 · tracks más populares
              </p>
              <span className="text-[7px] font-black uppercase tracking-widest text-white/25">Toca un disco para seleccionarlo</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              {stats.mostPopular.map((track) => (
                <TrackDisc key={track.id} track={track} album={album} onClick={() => onSelectTrack(track)} />
              ))}
              {stats.mostPopular.length === 0 && <span className="text-[8px] font-bold uppercase tracking-widest text-white/30">Sin tracks</span>}
            </div>
          </section>

          {/* Métricas del álbum */}
          <section className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              { label: 'Reproducciones', value: stats.totalPlays.toLocaleString('es-VE'), icon: 'play', color: '#38bdf8' },
              { label: 'Likes del álbum', value: albumLikes.toLocaleString('es-VE'), icon: 'heart', color: '#f472b6' },
              { label: 'BPM promedio', value: stats.avgBpm, icon: 'music', color: '#a855f7' },
              { label: 'Duración total', value: stats.totalDurationLabel, icon: 'clock', color: '#facc15' },
              { label: 'Velocidad promedio', value: fmtSpeed(stats.avgSpeed), icon: 'timer', color: '#22d3ee' },
              { label: 'Dificultad promedio', value: DIFFICULTY_LABEL[stats.avgDifficulty] ?? stats.avgDifficulty, icon: 'star', color: '#fb923c' },
            ].map((metric) => (
              <div key={metric.label} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                <p className="flex items-center gap-1 text-[7px] font-black uppercase tracking-widest text-white/35">
                  <Icon name={metric.icon} size={10} className="shrink-0" /> {metric.label}
                </p>
                <p className="mt-1 font-header text-lg font-black text-white">{metric.value}</p>
              </div>
            ))}
          </section>

          {/* Récords del álbum (promedio) */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="mb-2 flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/50">
              <Icon name="trophy" size={11} className="text-amber-300" /> Récords del álbum
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border border-cyan-300/20 bg-cyan-400/[0.06] p-3">
                <p className="text-[7px] font-black uppercase tracking-widest text-cyan-200/70">Tu promedio en el álbum</p>
                <p className="mt-0.5 font-header text-2xl font-black text-cyan-100">{personalAlbumRecord.toLocaleString('es-VE')}</p>
                <p className="text-[7px] font-bold uppercase tracking-widest text-white/30">Promedio de tus récords por track</p>
              </div>
              <div className="rounded-xl border border-amber-300/20 bg-amber-400/[0.06] p-3">
                <p className="text-[7px] font-black uppercase tracking-widest text-amber-200/70">Récord global del álbum</p>
                <p className="mt-0.5 font-header text-2xl font-black text-amber-100">{(globalRecord?.score ?? 0).toLocaleString('es-VE')}</p>
                <p className="text-[7px] font-bold uppercase tracking-widest text-white/30">{globalRecord?.user || 'Sin récord · se usa para leaderboard por álbum'}</p>
              </div>
            </div>
          </section>

          {/* Tracks individuales */}
          <section className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/50">
                <Icon name="music" size={11} className="text-fuchsia-300" /> Tracks del álbum · {album.tracks.length}
              </p>
              {lockedTrackCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/30 bg-rose-500/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-rose-200">
                  <Icon name="lock" size={9} /> {lockedTrackCount} bloqueado(s)
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              {album.tracks.map((track, index) => {
                const unlock = trackUnlocks[track.id] ?? { unlocked: true, missingAlbums: [], missingTracks: [], missingInstructions: [], reasons: [] };
                const record = Number(getTrackRecord(track.id) || 0);
                const speed = speedForAlbumTrack(track, resolveTrackComplexity(track, 'normal'));
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => onSelectTrack(track)}
                    className={`flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left transition ${
                      unlock.unlocked ? 'border-white/10 bg-black/40 hover:border-cyan-300/35 hover:bg-white/[0.05]' : 'border-rose-400/15 bg-black/25 opacity-60 hover:border-rose-400/35'
                    }`}
                  >
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5 text-[8px] font-black text-white/45">
                      {unlock.unlocked ? String(index + 1).padStart(2, '0') : <Icon name="lock" size={11} className="text-rose-300" />}
                    </span>
                    <span className="relative block h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black">
                      {track.cover_url ? <img src={track.cover_url} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-white/25"><Icon name="music" size={15} /></span>}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate font-header text-[11px] font-black uppercase italic text-white">{track.name}</span>
                        {liked[track.id] && <Icon name="heart" size={9} className="text-neon-pink" />}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[7px] font-bold uppercase tracking-widest text-white/35">
                        <span className="inline-flex items-center gap-1"><Icon name="star" size={9} /> {DIFFICULTY_LABEL[track.difficulty] ?? track.difficulty}</span>
                        <span className="inline-flex items-center gap-1"><Icon name="music" size={9} /> {track.bpm} BPM</span>
                        <span className="inline-flex items-center gap-1"><Icon name="timer" size={9} /> {fmtSpeed(speed)}</span>
                        <span className="inline-flex items-center gap-1"><Icon name="clock" size={9} /> {fmtDuration(Number(track.duration_sec || 0))}</span>
                      </span>
                      {!unlock.unlocked && (
                        <span className="mt-1 block text-[7px] font-black uppercase tracking-widest text-rose-300/80">
                          Requiere: {unlock.reasons.slice(0, 2).join(' · ') || 'requisitos pendientes'}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[7px] font-black uppercase tracking-widest text-white/30">Tu récord</span>
                      <span className="font-header text-sm font-black text-white">{record.toLocaleString('es-VE')}</span>
                    </span>
                    <Icon name="chevronRight" size={13} className="shrink-0 text-white/25" />
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Configuración del álbum: Paciencia (sticky) → Complejidad → Jugar */}
      <div className="max-h-[54%] shrink-0 overflow-y-auto border-t border-white/10 bg-[#070a12] custom-scrollbar">
        {!albumUnlock.unlocked && (
          <div className="m-3 rounded-2xl border border-rose-400/35 bg-rose-500/10 p-3.5">
            <p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-widest text-rose-200">
              <Icon name="lock" size={13} /> Álbum bloqueado
            </p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-rose-100/60">Para jugar este álbum primero debes completar:</p>
            <div className="mt-2 space-y-1">
              {albumUnlock.missingAlbums.length > 0 && (
                <p className="text-[8px] font-black uppercase tracking-widest text-rose-100"><span className="text-rose-300">Álbumes:</span> {albumUnlock.missingAlbums.join(', ')}</p>
              )}
              {albumUnlock.missingTracks.length > 0 && (
                <p className="text-[8px] font-black uppercase tracking-widest text-rose-100"><span className="text-rose-300">Tracks:</span> {albumUnlock.missingTracks.join(', ')}</p>
              )}
              {albumUnlock.missingInstructions.length > 0 && (
                <p className="text-[8px] font-black uppercase tracking-widest text-rose-100"><span className="text-rose-300">Cuenta:</span> {albumUnlock.missingInstructions.join(' · ')}</p>
              )}
            </div>
          </div>
        )}

        {/* PACiencia sticky */}
        <div className="sticky top-0 z-10 border-b border-white/10 bg-[#070a12]/95 px-4 py-2.5 backdrop-blur-xl">
          <div className="flex items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 font-header text-sm font-black uppercase italic tracking-tight text-white">
              <Icon name="timer" size={14} className="shrink-0" /> Paciencia
            </p>
            <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${
              sanity.sane ? 'border-emerald-400/35 bg-emerald-400/10 text-emerald-200' : 'border-amber-300/35 bg-amber-400/10 text-amber-200'
            }`}>
              {sanity.sane ? 'Sana' : 'Con ventajas'}
            </span>
          </div>
          <p className="mt-0.5 text-[7px] font-bold uppercase tracking-widest text-white/35">Pedido, descarte, aleatorio y repetición del álbum.</p>
        </div>

        <div className="space-y-3 p-4">
          {album.explicitOrder ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-300/25 bg-amber-400/[0.06] p-2.5 text-[8px] font-bold uppercase tracking-widest text-amber-100/80">
              <Icon name="lock" size={12} className="mt-0.5 shrink-0 text-amber-300" />
              Este álbum usa orden explícito del publicador: no puedes cambiar el orden ni usar modo aleatorio.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => updateConfig({ order: 'sorted' })}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                    config.order === 'sorted' ? 'border-cyan-300/55 bg-cyan-400/15 text-cyan-100' : 'border-white/10 bg-white/[0.03] text-white/45 hover:text-white'
                  }`}
                >
                  <Icon name="sort" size={12} /> Ordenado
                </button>
                <button
                  type="button"
                  onClick={() => updateConfig({ order: 'random' })}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                    config.order === 'random' ? 'border-fuchsia-300/55 bg-fuchsia-400/15 text-fuchsia-100' : 'border-white/10 bg-white/[0.03] text-white/45 hover:text-white'
                  }`}
                >
                  <Icon name="dice" size={12} /> Aleatorio
                </button>
              </div>
              {config.order === 'sorted' && (
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {SORT_OPTIONS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => updateConfig({ sortBy: option.id })}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[7px] font-black uppercase tracking-widest transition ${
                        config.sortBy === option.id ? 'border-white/35 bg-white/10 text-white' : 'border-white/10 bg-black/30 text-white/40 hover:text-white'
                      }`}
                    >
                      <Icon name={option.icon} size={10} /> {option.label}
                    </button>
                  ))}
                </div>
              )}
              {config.order === 'random' && (
                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                  <label className="flex items-center justify-between gap-2 text-[8px] font-black uppercase tracking-widest text-white/65">
                    <span className="inline-flex items-center gap-1.5"><Icon name="shield" size={11} className="text-cyan-300" /> Track único en cada tanda</span>
                    <input type="checkbox" checked={config.randomUniqueTrack} onChange={(event) => updateConfig({ randomUniqueTrack: event.target.checked })} className="h-4 w-4 accent-cyan-400" />
                  </label>
                  <p className="mt-1 text-[7px] font-bold uppercase tracking-widest text-white/30">
                    Si lo desactivas, los tracks pueden repetirse dentro de la misma tanda y se desactiva XP/récords.
                  </p>
                  {!config.randomUniqueTrack && (
                    <label className="mt-2 block text-[8px] font-black uppercase tracking-widest text-white/55">
                      Multiplicador por track repetido · {fmtSpeed(config.uniqueMultiplier)}
                      <input type="range" min={1.1} max={3} step={0.05} value={config.uniqueMultiplier} onChange={(event) => updateConfig({ uniqueMultiplier: Number(event.target.value) })} className="mt-1 w-full accent-fuchsia-400" />
                    </label>
                  )}
                </div>
              )}
            </>
          )}

          <div className="rounded-xl border border-white/10 bg-black/30 p-2.5">
            <button
              type="button"
              onClick={() => setShowDiscard((value) => !value)}
              className="flex w-full items-center justify-between gap-2 text-[8px] font-black uppercase tracking-widest text-white/65"
            >
              <span className="inline-flex items-center gap-1.5"><Icon name="close" size={11} className="text-rose-300" /> Descartar tracks ({config.discardedTrackIds.length})</span>
              <Icon name={showDiscard ? 'chevronRight' : 'chevronRight'} size={11} className={`transition ${showDiscard ? 'rotate-90' : ''}`} />
            </button>
            {showDiscard && (
              <div className="mt-2 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {album.tracks.map((track) => {
                    const discarded = config.discardedTrackIds.includes(track.id);
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => updateConfig({ discardedTrackIds: discarded ? config.discardedTrackIds.filter((id) => id !== track.id) : [...config.discardedTrackIds, track.id] })}
                        className={`rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${
                          discarded ? 'border-rose-400/50 bg-rose-500/20 text-rose-100 line-through' : 'border-white/10 bg-white/5 text-white/45 hover:text-white'
                        }`}
                      >
                        {track.name}
                      </button>
                    );
                  })}
                </div>
                <p className="rounded-lg border border-amber-300/25 bg-amber-400/[0.06] px-2.5 py-2 text-[7px] font-bold uppercase tracking-widest text-amber-100/75">
                  Aviso: descartar un track desactiva los récords online del álbum. Los récords locales sí se conservan.
                </p>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-white/10 bg-black/30 p-3">
            <label className="flex items-center justify-between gap-2 text-[8px] font-black uppercase tracking-widest text-white/65">
              <span className="inline-flex items-center gap-1.5"><Icon name="refresh" size={11} className="text-fuchsia-300" /> Repetir tandas</span>
              <input type="checkbox" checked={config.repeat} onChange={(event) => updateConfig({ repeat: event.target.checked })} className="h-4 w-4 accent-fuchsia-400" />
            </label>
            {config.repeat && (
              <label className="mt-2 block text-[8px] font-black uppercase tracking-widest text-white/55">
                Multiplicador por tanda · {fmtSpeed(config.repeatMultiplier)} por vuelta
                <input type="range" min={1.1} max={4} step={0.1} value={config.repeatMultiplier} onChange={(event) => updateConfig({ repeatMultiplier: Number(event.target.value) })} className="mt-1 w-full accent-fuchsia-400" />
              </label>
            )}
          </div>

          <div className="rounded-xl border border-white/10 bg-black/30 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-white/65">
                <Icon name="target" size={11} className="text-cyan-300" /> Complejidad
              </p>
              <div className="flex rounded-lg border border-white/10 bg-black/40 p-0.5">
                {([
                  ['global', 'Global', 'globe'],
                  ['per-track', 'Selector', 'settings'],
                ] as const).map(([mode, label, icon]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateConfig({ complexityMode: mode })}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${
                      config.complexityMode === mode ? 'bg-cyan-400/20 text-cyan-100' : 'text-white/40 hover:text-white'
                    }`}
                  >
                    <Icon name={icon} size={10} /> {label}
                  </button>
                ))}
              </div>
            </div>
            {config.complexityMode === 'global' ? (
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {COMPLEXITIES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => updateConfig({ globalComplexity: item.id })}
                    className="flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-[8px] font-black uppercase tracking-widest transition"
                    style={{
                      borderColor: config.globalComplexity === item.id ? `${item.color}aa` : 'rgba(255,255,255,0.1)',
                      backgroundColor: config.globalComplexity === item.id ? `${item.color}22` : 'rgba(0,0,0,0.25)',
                      color: config.globalComplexity === item.id ? item.color : 'rgba(255,255,255,0.45)',
                    }}
                  >
                    <Icon name={item.icon} size={11} /> {item.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-2 space-y-1.5">
                <button type="button" onClick={() => setComplexityOpen((value) => !value)} className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-[8px] font-black uppercase tracking-widest text-white/60">
                  <span>Elegir complejidad por track ({album.tracks.length})</span>
                  <Icon name="chevronRight" size={11} className={complexityOpen ? 'rotate-90' : ''} />
                </button>
                {complexityOpen && (
                  <div className="max-h-52 space-y-1 overflow-y-auto pr-1 custom-scrollbar">
                    {album.tracks.map((track) => {
                      const selected = config.perTrackComplexity[track.id] ?? 'normal';
                      return (
                        <div key={track.id} className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-black/30 px-2 py-1.5">
                          <span className="min-w-0 flex-1 truncate text-[8px] font-bold uppercase tracking-wider text-white/60">{track.name}</span>
                          <div className="flex gap-1">
                            {COMPLEXITIES.map((item) => (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => updateConfig({ perTrackComplexity: { ...config.perTrackComplexity, [track.id]: item.id } })}
                                className="rounded-md border px-1.5 py-1 text-[7px] font-black uppercase tracking-widest transition"
                                style={{
                                  borderColor: selected === item.id ? `${item.color}aa` : 'rgba(255,255,255,0.08)',
                                  backgroundColor: selected === item.id ? `${item.color}22` : 'transparent',
                                  color: selected === item.id ? item.color : 'rgba(255,255,255,0.35)',
                                }}
                              >
                                {item.id === 'easy' ? 'F' : item.id === 'normal' ? 'N' : 'D'}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            <p className="mt-1.5 text-[7px] font-bold uppercase tracking-widest text-white/30">
              Si un track no tiene la complejidad elegida, se juega en Normal. Complejidad inicial: Normal.
            </p>
          </div>

          <div className={`rounded-xl border p-3 ${sanity.sane ? 'border-emerald-400/25 bg-emerald-400/[0.06]' : 'border-amber-300/30 bg-amber-400/[0.07]'}`}>
            <p className={`flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest ${sanity.sane ? 'text-emerald-200' : 'text-amber-200'}`}>
              <Icon name={sanity.sane ? 'shield' : 'warning'} size={12} /> Estado de sanidad: {sanity.label}
            </p>
            {sanity.reasons.length > 0 && (
              <ul className="mt-1 space-y-0.5">
                {sanity.reasons.map((reason) => <li key={reason} className="text-[7px] font-bold uppercase tracking-widest text-amber-100/65">• {reason}</li>)}
              </ul>
            )}
            <p className="mt-1 text-[7px] font-bold uppercase tracking-widest text-white/30">
              Solo se otorgan XP, logros y récords online en una tanda normal sin descarte, repetición ni ventajas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pb-1">
            <button
              type="button"
              onClick={save}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-[8px] font-black uppercase tracking-widest text-white/65 transition hover:border-cyan-300/40 hover:text-cyan-100"
            >
              <Icon name={savedFlash ? 'check' : 'edit'} size={12} /> {savedFlash ? 'Configuración guardada' : 'Guardar configuración'}
            </button>
            <button
              type="button"
              disabled={!albumUnlock.unlocked || queue.length === 0}
              onClick={() => onPlayAlbum(album, sanitizeAlbumConfig(album, config))}
              title={!albumUnlock.unlocked ? 'Completa los requisitos de desbloqueo' : queue.length === 0 ? 'No hay tracks disponibles' : 'Reproducir todos los tracks del álbum en orden'}
              className="inline-flex min-w-0 flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 font-header text-sm font-black uppercase italic tracking-wider text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35"
              style={{ backgroundImage: `linear-gradient(135deg, ${accent}, #ffffff)` }}
            >
              <span className="relative inline-flex h-4 w-4 items-center justify-center">
                <svg viewBox="0 0 24 24" className="absolute left-0 h-3.5 w-3.5" fill="currentColor"><polygon points="4 3 14 12 4 21" /></svg>
                <svg viewBox="0 0 24 24" className="absolute left-1.5 h-3.5 w-3.5" fill="currentColor"><polygon points="4 3 14 12 4 21" /></svg>
              </span>
              {albumUnlock.unlocked ? `Jugar álbum · ${queue.length} tracks` : 'Álbum bloqueado'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
