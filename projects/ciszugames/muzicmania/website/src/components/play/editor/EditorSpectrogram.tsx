'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TRACKS_DATA } from '@/data/tracks';
import type { EditorSpectrumType } from '@/lib/editor/editorPrefs';
import { EditorIcon } from './EditorIcons';

interface EditorSpectrogramProps {
  audioUrl?: string | null;
  trackId: string;
  currentTime: number;
  duration: number;
  type?: EditorSpectrumType;
  compact?: boolean;
  onSeek: (time: number) => void;
  onClose?: () => void;
}

const SPECTRUM_LABEL: Record<EditorSpectrumType, string> = {
  heat: 'Espectrograma (frecuencias)',
  wave: 'Onda de volumen (RMS)',
  bars: 'Barras de energía',
};

function fftMagnitude(re: Float32Array, im: Float32Array): Float32Array {
  const n = re.length;
  let j = 0;
  for (let i = 1; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let curRe = 1;
      let curIm = 0;
      for (let k = 0; k < len / 2; k += 1) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + len / 2] * curRe - im[i + k + len / 2] * curIm;
        const vIm = re[i + k + len / 2] * curIm + im[i + k + len / 2] * curRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + len / 2] = uRe - vRe;
        im[i + k + len / 2] = uIm - vIm;
        const nextRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = nextRe;
      }
    }
  }
  const mag = new Float32Array(n / 2);
  for (let i = 0; i < n / 2; i += 1) mag[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]);
  return mag;
}

interface SpectrumData {
  data: Float32Array;
  duration: number;
}

const spectrumCache = new Map<string, Promise<SpectrumData>>();

export function spectrumSourceUrl(audioUrl?: string | null, trackId?: string | null): string {
  const explicit = (audioUrl || '').trim();
  if (explicit) return explicit;
  return TRACKS_DATA.find((track) => track.id === trackId)?.url || '';
}

export function loadSpectrumData(audioUrl?: string | null, trackId?: string | null): Promise<SpectrumData> {
  const url = spectrumSourceUrl(audioUrl, trackId);
  if (!url) return Promise.reject(new Error('No hay audio disponible para este proyecto.'));
  const cached = spectrumCache.get(url);
  if (cached) return cached;
  const promise = (async () => {
    const response = await fetch(url, { cache: 'force-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const arrayBuffer = await response.arrayBuffer();
    const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) throw new Error('Web Audio no disponible');
    const audioCtx = new AudioCtor();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    await audioCtx.close().catch(() => undefined);
    return { data: audioBuffer.getChannelData(0), duration: audioBuffer.duration };
  })();
  spectrumCache.set(url, promise);
  promise.catch(() => spectrumCache.delete(url));
  return promise;
}

/** Precarga el análisis de audio en segundo plano mientras se usa el editor. */
export function preloadEditorSpectrum(audioUrl?: string | null, trackId?: string | null): void {
  if (typeof window === 'undefined') return;
  const url = spectrumSourceUrl(audioUrl, trackId);
  if (!url) return;
  void loadSpectrumData(audioUrl, trackId).catch(() => undefined);
}

export default function EditorSpectrogram({
  audioUrl,
  trackId,
  currentTime,
  duration,
  type = 'heat',
  compact = false,
  onSeek,
  onClose,
}: EditorSpectrogramProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<SpectrumData | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const width = compact ? 960 : 980;
  const height = compact ? 124 : 190;

  const draw = useCallback((nextType: EditorSpectrumType) => {
    const canvas = canvasRef.current;
    const buffer = audioRef.current;
    if (!canvas || !buffer) return;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const data = buffer.data;
    const total = Math.max(1, data.length);

    if (nextType === 'heat') {
      const columns = 220;
      const fftSize = 256;
      const bands = 56;
      const image = ctx.createImageData(width, height);
      for (let x = 0; x < width; x += 1) {
        const column = Math.floor((x / width) * columns);
        const center = Math.floor((column / columns) * total);
        const re = new Float32Array(fftSize);
        const im = new Float32Array(fftSize);
        for (let i = 0; i < fftSize; i += 1) {
          const idx = Math.min(total - 1, Math.max(0, center + i));
          const windowValue = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (fftSize - 1));
          re[i] = (data[idx] || 0) * windowValue;
        }
        const mag = fftMagnitude(re, im);
        for (let y = 0; y < height; y += 1) {
          const bandIndex = Math.floor(((height - 1 - y) / height) * bands);
          const freqIndex = Math.min(mag.length - 1, Math.floor((bandIndex / bands) * (mag.length * 0.72)));
          const value = Math.min(1, Math.log10(1 + mag[freqIndex] * 40) / 2.6);
          const p = (y * width + x) * 4;
          image.data[p] = Math.round(8 + value * 230);
          image.data[p + 1] = Math.round(18 + value * value * 190);
          image.data[p + 2] = Math.round(40 + value * 200);
          image.data[p + 3] = 255;
        }
      }
      ctx.putImageData(image, 0, 0);
      // Línea de volumen RMS superpuesta.
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(250,204,21,0.9)';
      ctx.lineWidth = 1.4;
      for (let x = 0; x < width; x += 1) {
        const column = Math.floor((x / width) * 220);
        const start = Math.floor((column / 220) * total);
        const span = Math.max(1, Math.floor(total / 220));
        let sum = 0;
        let count = 0;
        for (let i = 0; i < span; i += Math.max(1, Math.floor(span / 90))) {
          const sample = data[Math.min(total - 1, start + i)] || 0;
          sum += sample * sample;
          count += 1;
        }
        const rms = Math.sqrt(sum / Math.max(1, count));
        const y = height - 8 - Math.min(1, rms * 3.2) * (height - 20);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      return;
    }

    ctx.clearRect(0, 0, width, height);
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#070b15');
    bg.addColorStop(1, '#05060d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    if (nextType === 'wave') {
      const mid = height / 2;
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, mid);
      ctx.lineTo(width, mid);
      ctx.stroke();
      const grad = ctx.createLinearGradient(0, 0, width, 0);
      grad.addColorStop(0, '#22d3ee');
      grad.addColorStop(0.5, '#a855f7');
      grad.addColorStop(1, '#f472b6');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 0; x < width; x += 1) {
        const start = Math.floor((x / width) * total);
        const span = Math.max(1, Math.floor(total / width));
        let sum = 0;
        let count = 0;
        for (let i = 0; i < span; i += Math.max(1, Math.floor(span / 24))) {
          const sample = data[Math.min(total - 1, start + i)] || 0;
          sum += sample * sample;
          count += 1;
        }
        const rms = Math.sqrt(sum / Math.max(1, count));
        const amp = Math.min(1, rms * 3.4) * (height / 2 - 8);
        if (x === 0) ctx.moveTo(x, mid - amp);
        else ctx.lineTo(x, mid - amp);
      }
      for (let x = width - 1; x >= 0; x -= 1) {
        const start = Math.floor((x / width) * total);
        const span = Math.max(1, Math.floor(total / width));
        let sum = 0;
        let count = 0;
        for (let i = 0; i < span; i += Math.max(1, Math.floor(span / 24))) {
          const sample = data[Math.min(total - 1, start + i)] || 0;
          sum += sample * sample;
          count += 1;
        }
        const rms = Math.sqrt(sum / Math.max(1, count));
        const amp = Math.min(1, rms * 3.4) * (height / 2 - 8);
        ctx.lineTo(x, mid + amp);
      }
      ctx.closePath();
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
      return;
    }

    // Barras de energía
    const barCount = Math.max(32, Math.floor(width / 10));
    const gap = 3;
    const barW = Math.max(2, width / barCount - gap);
    for (let i = 0; i < barCount; i += 1) {
      const start = Math.floor((i / barCount) * total);
      const span = Math.max(1, Math.floor(total / barCount));
      let sum = 0;
      let count = 0;
      for (let j = 0; j < span; j += Math.max(1, Math.floor(span / 32))) {
        const sample = data[Math.min(total - 1, start + j)] || 0;
        sum += sample * sample;
        count += 1;
      }
      const rms = Math.sqrt(sum / Math.max(1, count));
      const level = Math.min(1, rms * 4.2);
      const barH = Math.max(3, level * (height - 14));
      const x = i * (width / barCount) + gap / 2;
      const grad = ctx.createLinearGradient(0, height - barH, 0, height);
      grad.addColorStop(0, '#22d3ee');
      grad.addColorStop(0.55, '#a855f7');
      grad.addColorStop(1, '#ff33cc');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, height - barH - 2, barW, barH, 2);
      ctx.fill();
    }
  }, [height, width]);

  useEffect(() => {
    let alive = true;
    const url = spectrumSourceUrl(audioUrl, trackId);
    if (!url) {
      setStatus('error');
      setMessage('No hay audio disponible para este proyecto.');
      return;
    }
    setStatus('loading');
    setMessage('Analizando audio…');
    audioRef.current = null;
    loadSpectrumData(audioUrl, trackId)
      .then((data) => {
        if (!alive) return;
        audioRef.current = data;
        setStatus('ready');
        setMessage('');
      })
      .catch((error: unknown) => {
        if (!alive) return;
        setStatus('error');
        setMessage(error instanceof Error ? `No se pudo analizar el audio: ${error.message}` : 'No se pudo analizar el audio.');
      });
    return () => { alive = false; };
  }, [audioUrl, trackId]);

  useEffect(() => {
    if (status === 'ready') draw(type);
  }, [draw, status, type]);

  const handleClick = useCallback((event: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    onSeek(ratio * Math.max(0.1, duration));
  }, [duration, onSeek]);

  const playheadLeft = `${Math.max(0, Math.min(100, (currentTime / Math.max(0.1, duration)) * 100))}%`;

  return (
    <section className={`rounded-xl border border-cyan-400/20 bg-[#050711] ${compact ? 'p-2' : 'p-3'}`}>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <EditorIcon name={type === 'heat' ? 'spectrum' : type === 'wave' ? 'wave' : 'bars'} size={12} className="text-cyan-300" />
          <p className="truncate text-[7px] font-black uppercase tracking-[0.22em] text-cyan-300">{SPECTRUM_LABEL[type]}</p>
          <span className="hidden truncate text-[7px] font-bold uppercase tracking-widest text-white/30 sm:inline">
            · clic para mover el cursor
          </span>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/60 hover:text-white">
            <EditorIcon name="close" size={9} /> Ocultar
          </button>
        )}
      </div>
      <div className="relative overflow-hidden rounded-lg border border-white/10 bg-black/60">
        <canvas
          ref={canvasRef}
          onClick={handleClick}
          className="block w-full cursor-crosshair"
          style={{ height: compact ? 112 : 190 }}
        />
        {status === 'ready' && (
          <div className="pointer-events-none absolute inset-y-0 w-[2px] bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.9)]" style={{ left: playheadLeft }} />
        )}
        {status !== 'ready' && (
          <div className="absolute inset-0 grid place-items-center bg-black/60 p-4 text-center text-[8px] font-black uppercase tracking-widest text-white/60">
            {message}
          </div>
        )}
      </div>
    </section>
  );
}
