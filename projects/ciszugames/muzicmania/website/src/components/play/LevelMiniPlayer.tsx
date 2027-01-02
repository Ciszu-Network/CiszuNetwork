'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Icon } from '@ciszu/ui';
import type { Track } from '@/data/tracks';
import { createTrackAudio, trackCover } from '@/utils/musicAssets';

function fmt(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Mini reproductor del selector de niveles: permite escuchar la canción del
 * nivel seleccionado sin entrar a la partida.
 */
export default function LevelMiniPlayer({ track }: { track: Track | null }) {
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const previous = audioRef.current;
    if (previous) {
      previous.pause();
      previous.src = '';
      audioRef.current = null;
    }
    setPlaying(false);
    setLoading(false);
    setCurrent(0);
    setDuration(Number(track?.duration_sec ?? 0));
    setError('');
    if (!track) return;
    let audio: HTMLAudioElement | null = null;
    try {
      const rawUrl = String(track.url ?? '').trim();
      if (rawUrl && (rawUrl.startsWith('http://') || rawUrl.startsWith('https://') || rawUrl.startsWith('/'))) {
        audio = new Audio(rawUrl);
        audio.preload = 'metadata';
      } else if (!track.id.startsWith('community_')) {
        audio = createTrackAudio(track.id, { preload: 'metadata', timeoutMs: 6000 }).audio;
      } else {
        audio = createTrackAudio(track.id, { preload: 'metadata', timeoutMs: 6000 }).audio;
      }
    } catch {
      setError('Vista previa no disponible');
      return;
    }
    audioRef.current = audio;
    const onTime = () => setCurrent(audio?.currentTime ?? 0);
    const onMeta = () => {
      if (audio && Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
      setLoading(false);
    };
    const onEnded = () => { setPlaying(false); setCurrent(0); };
    const onError = () => { setError('Vista previa no disponible'); setPlaying(false); setLoading(false); };
    const onWaiting = () => setLoading(true);
    const onPlaying = () => { setLoading(false); setPlaying(true); };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onMeta);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('playing', onPlaying);
    return () => {
      audio?.pause();
      audio?.removeEventListener('timeupdate', onTime);
      audio?.removeEventListener('loadedmetadata', onMeta);
      audio?.removeEventListener('durationchange', onMeta);
      audio?.removeEventListener('ended', onEnded);
      audio?.removeEventListener('error', onError);
      audio?.removeEventListener('waiting', onWaiting);
      audio?.removeEventListener('playing', onPlaying);
      if (audio) audio.src = '';
      if (audioRef.current === audio) audioRef.current = null;
    };
  }, [track?.id, track?.url]);

  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio || error) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    try {
      setLoading(true);
      await audio.play();
      setPlaying(true);
    } catch {
      setError('Pulsa reproducir de nuevo para escuchar');
      setPlaying(false);
    } finally {
      setLoading(false);
    }
  };

  const seek = (value: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const next = Math.max(0, Math.min(duration || 0, value));
    audio.currentTime = next;
    setCurrent(next);
  };

  const cover = track ? (track.cover_url || trackCover(track.id.startsWith('community_') ? track.id.replace(/^community_/, '') : track.id)) : '';

  return (
    <div className="sticky bottom-2 z-20 mt-2 rounded-2xl border border-cyan-300/20 bg-[#07070d]/95 p-2.5 shadow-[0_18px_50px_-24px_rgba(34,211,238,0.65)] backdrop-blur-xl">
      <div className="flex items-center gap-2.5">
        <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-black/50">
          {cover ? <img src={cover} alt="" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : null}
          <span className="absolute inset-0 grid place-items-center text-white/35"><Icon name="music" size={16} /></span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[7px] font-black uppercase tracking-[0.25em] text-cyan-300">Mini reproductor · vista previa</p>
          <p className="truncate font-header text-[11px] font-black uppercase italic text-white">{track?.name ?? 'Selecciona un nivel'}</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="w-8 shrink-0 text-right text-[7px] font-bold tabular-nums text-white/45">{fmt(current)}</span>
            <input
              type="range"
              min={0}
              max={Math.max(1, duration || 1)}
              step={0.1}
              value={Math.min(current, duration || 1)}
              onChange={(event) => seek(Number(event.target.value))}
              aria-label="Progreso del mini reproductor"
              className="h-1.5 min-w-0 flex-1 cursor-pointer accent-cyan-300"
            />
            <span className="w-8 shrink-0 text-[7px] font-bold tabular-nums text-white/45">{fmt(duration)}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void toggle()}
          disabled={!track || Boolean(error)}
          aria-label={playing ? 'Pausar vista previa' : 'Reproducir vista previa'}
          title={error || (playing ? 'Pausar' : 'Escuchar sin entrar')}
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border transition disabled:opacity-35 ${playing ? 'border-cyan-300/60 bg-cyan-400/20 text-cyan-100' : 'border-white/15 bg-white/5 text-white/70 hover:border-cyan-300/50 hover:text-cyan-100'}`}
        >
          {loading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-cyan-300/30 border-t-cyan-300" />
          ) : (
            <svg viewBox="0 0 24 24" width={16} height={16} fill="currentColor" aria-hidden="true">
              {playing ? <><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></> : <path d="m7 4 13 8-13 8Z" />}
            </svg>
          )}
        </button>
      </div>
      {error && <p className="mt-1 text-[7px] font-bold uppercase tracking-widest text-amber-300/80">{error}</p>}
    </div>
  );
}
