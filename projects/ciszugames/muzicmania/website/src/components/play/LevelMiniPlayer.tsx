'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '@ciszu/ui';
import type { Track } from '@/data/tracks';
import { createTrackAudio } from '@/utils/musicAssets';

function fmt(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function fmtPrecise(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00.0';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${m}:${String(s).padStart(2, '0')}.${tenths}`;
}

/**
 * Reproductor de vista previa del selector de niveles.
 * Arranca automáticamente al seleccionar una pista, pausa la música master de
 * fondo (el padre coordina el fade) y permite descargar o abrir la pista en
 * Rhythmor para crear un proyecto nuevo.
 */
export default function LevelMiniPlayer({
  track,
  onPlayingChange,
  onUseInEditor,
}: {
  track: Track | null;
  onPlayingChange?: (playing: boolean) => void;
  onUseInEditor?: (track: Track) => void;
}) {
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState('');
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverRatio, setHoverRatio] = useState(0);
  const [dragging, setDragging] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);
  const accent = track?.hexColor || '#22d3ee';
  const accent2 = track?.hexColor2 || '#a855f7';
  const trackIdRef = useRef<string | null>(null);
  trackIdRef.current = track?.id ?? null;

  useEffect(() => {
    onPlayingChange?.(playing);
  }, [playing, onPlayingChange]);

  useEffect(() => {
    return () => { onPlayingChange?.(false); };
  }, [onPlayingChange]);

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
    setHoverTime(null);
    if (!track) return;
    let audio: HTMLAudioElement | null = null;
    try {
      const rawUrl = String(track.url ?? '').trim();
      if (rawUrl && (rawUrl.startsWith('http://') || rawUrl.startsWith('https://') || rawUrl.startsWith('/'))) {
        audio = new Audio(rawUrl);
        audio.preload = 'auto';
      } else {
        audio = createTrackAudio(track.id, { preload: 'auto', timeoutMs: 7000 }).audio;
      }
    } catch {
      setError('Vista previa no disponible');
      return;
    }
    audioRef.current = audio;
    const isCurrent = () => trackIdRef.current === track.id;
    const onTime = () => { if (isCurrent()) setCurrent(audio?.currentTime ?? 0); };
    const onMeta = () => {
      if (audio && Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
      if (isCurrent()) setLoading(false);
    };
    const onEnded = () => {
      if (!isCurrent()) return;
      setPlaying(false);
      setCurrent(0);
      try { audio!.currentTime = 0; } catch { /* noop */ }
    };
    const onError = () => {
      if (!isCurrent()) return;
      setError('Vista previa no disponible');
      setPlaying(false);
      setLoading(false);
    };
    const onWaiting = () => { if (isCurrent()) setLoading(true); };
    const onPlaying = () => { if (isCurrent()) { setLoading(false); setPlaying(true); } };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onMeta);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('playing', onPlaying);
    let cancelled = false;
    // Autoplay al seleccionar la pista: el clic de selección habilita el audio.
    setLoading(true);
    audio.play().then(() => {
      if (cancelled || !isCurrent()) return;
      setPlaying(true);
      setLoading(false);
    }).catch(() => {
      if (cancelled || !isCurrent()) return;
      setLoading(false);
      setPlaying(false);
    });
    return () => {
      cancelled = true;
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

  const toggle = useCallback(async () => {
    const audio = audioRef.current;
    if (!audio || error || !track) return;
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
  }, [error, playing, track]);

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const total = duration || 0;
    const next = Math.max(0, Math.min(total, seconds));
    audio.currentTime = next;
    setCurrent(next);
  }, [duration]);

  const ratioFromClientX = (clientX: number) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const ratio = ratioFromClientX(event.clientX);
    setHoverRatio(ratio);
    setHoverTime(ratio * (duration || 0));
    if (dragging) seekTo(ratio * (duration || 0));
  };

  const download = () => {
    if (!track) return;
    const raw = String(track.url || '');
    const url = raw.includes('.ogg') ? raw.replace('.ogg', '.mp3') : raw;
    if (!url) return;
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${track.id}.mp3`;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  const progress = duration > 0 ? Math.min(100, Math.max(0, (current / duration) * 100)) : 0;

  return (
    <div className="sticky bottom-2 z-20 mt-2 overflow-hidden rounded-2xl border bg-[#07070d]/95 shadow-[0_18px_50px_-24px_rgba(34,211,238,0.65)] backdrop-blur-xl" style={{ borderColor: `${accent}44` }}>
      <div className="pointer-events-none absolute inset-0 opacity-50" style={{ background: `linear-gradient(115deg, ${accent}1f, transparent 42%, ${accent2}16)` }} />
      <div className="relative flex items-center gap-3 p-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border" style={{ borderColor: `${accent}55`, backgroundColor: `${accent}18`, color: accent }}>
          {loading ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />
          ) : (
            <Icon name="music" size={15} />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-[7px] font-black uppercase tracking-[0.25em]" style={{ color: accent }}>
              <span className={`inline-flex h-2 w-2 rounded-full ${playing ? 'animate-pulse' : ''}`} style={{ backgroundColor: playing ? accent : '#64748b' }} />
              {playing ? 'Reproduciendo vista previa' : 'Mini reproductor'}
            </p>
            <div className="flex items-center gap-2 text-[7px] font-bold tabular-nums text-white/50">
              <span style={{ color: accent }}>{fmt(current)}</span>
              <span className="text-white/20">/</span>
              <span>{fmt(duration)}</span>
            </div>
          </div>
          <div
            ref={barRef}
            role="slider"
            tabIndex={0}
            aria-label="Progreso del mini reproductor"
            aria-valuemin={0}
            aria-valuemax={Math.max(1, Math.round(duration || 1))}
            aria-valuenow={Math.round(current)}
            onPointerMove={handlePointerMove}
            onPointerLeave={() => { setHoverTime(null); if (dragging) setDragging(false); }}
            onPointerDown={(event) => {
              if (!track) return;
              event.preventDefault();
              setDragging(true);
              try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* noop */ }
              const ratio = ratioFromClientX(event.clientX);
              setHoverTime(ratio * (duration || 0));
              seekTo(ratio * (duration || 0));
            }}
            onPointerUp={(event) => {
              setDragging(false);
              try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
            }}
            onPointerCancel={() => setDragging(false)}
            onKeyDown={(event) => {
              if (event.key === 'ArrowLeft') seekTo(current - 5);
              if (event.key === 'ArrowRight') seekTo(current + 5);
              if (event.key === ' ') { event.preventDefault(); void toggle(); }
            }}
            className="group/timeline relative h-4 cursor-pointer touch-none select-none py-1.5"
          >
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full shadow-[0_0_12px_currentColor]" style={{ width: `${progress}%`, backgroundColor: accent, color: accent }} />
            </div>
            {hoverTime !== null && duration > 0 && (
              <div
                className="pointer-events-none absolute -top-7 z-20 -translate-x-1/2 rounded-lg border border-white/15 bg-black/95 px-2 py-1 text-[8px] font-black tabular-nums text-white shadow-xl"
                style={{ left: `${Math.min(96, Math.max(4, hoverRatio * 100))}%`, borderColor: `${accent}55` }}
              >
                {fmtPrecise(hoverTime)}
                <span className="absolute left-1/2 top-full h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border-b border-r border-white/15 bg-black/95" />
              </div>
            )}
            {hoverTime !== null && duration > 0 && (
              <span className="pointer-events-none absolute top-1.5 h-1.5 w-1.5 -translate-x-1/2 rounded-full border border-white" style={{ left: `${hoverRatio * 100}%`, backgroundColor: accent }} />
            )}
            <span className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_10px_currentColor] transition-transform group-hover/timeline:scale-125" style={{ left: `${progress}%`, backgroundColor: accent, color: accent }} />
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={download}
            disabled={!track}
            title="Descargar canción"
            aria-label="Descargar canción"
            className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/60 transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-35"
            style={{ ['--accent' as string]: accent }}
          >
            <Icon name="download" size={14} />
          </button>
          <button
            type="button"
            onClick={() => { if (track) onUseInEditor?.(track); }}
            disabled={!track || !onUseInEditor}
            title="Usar para crear un proyecto nuevo en Rhythmor"
            aria-label="Usar en el editor para crear un proyecto nuevo"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 text-[8px] font-black uppercase tracking-widest text-white/60 transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-35"
            style={{ ['--accent' as string]: accent }}
          >
            <Icon name="edit" size={13} />
            <span className="hidden sm:inline">Crear nivel</span>
          </button>
          <button
            type="button"
            onClick={() => void toggle()}
            disabled={!track || Boolean(error)}
            aria-label={playing ? 'Pausar vista previa' : 'Reproducir vista previa'}
            title={error || (playing ? 'Pausar' : 'Escuchar sin entrar')}
            className="grid h-10 w-10 place-items-center rounded-full border-2 transition hover:scale-105 disabled:opacity-35"
            style={{
              borderColor: playing ? accent : `${accent}66`,
              backgroundColor: playing ? `${accent}28` : `${accent}10`,
              color: accent,
              boxShadow: playing ? `0 0 22px -6px ${accent}` : undefined,
            }}
          >
            {loading ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />
            ) : (
              <svg viewBox="0 0 24 24" width={16} height={16} fill="currentColor" aria-hidden="true">
                {playing ? <><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></> : <path d="m7 4 13 8-13 8Z" />}
              </svg>
            )}
          </button>
        </div>
      </div>
      {error && <p className="relative px-3 pb-2 text-[7px] font-bold uppercase tracking-widest text-amber-300/80">{error}</p>}
    </div>
  );
}
