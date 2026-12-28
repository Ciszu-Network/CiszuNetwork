'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { TRACKS_DATA } from '@/data/tracks';

interface EditorSpectrogramProps {
  audioUrl?: string | null;
  trackId: string;
  currentTime: number;
  duration: number;
  onSeek: (time: number) => void;
  onClose: () => void;
}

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

export default function EditorSpectrogram({ audioUrl, trackId, currentTime, duration, onSeek, onClose }: EditorSpectrogramProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const width = 980;
  const height = 190;

  useEffect(() => {
    let alive = true;
    const url = (audioUrl || '').trim() || TRACKS_DATA.find((track) => track.id === trackId)?.url || '';
    if (!url) {
      setStatus('error');
      setMessage('No hay audio disponible para este proyecto.');
      return;
    }
    setStatus('loading');
    setMessage('Analizando espectrograma del audio real…');
    (async () => {
      try {
        const response = await fetch(url, { cache: 'force-cache' });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const arrayBuffer = await response.arrayBuffer();
        const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) throw new Error('Web Audio no disponible');
        const audioCtx = new AudioCtor();
        const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
        await audioCtx.close().catch(() => undefined);
        if (!alive) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const data = audioBuffer.getChannelData(0);
        const columns = 220;
        const bands = 56;
        const fftSize = 256;
        const image = ctx.createImageData(width, height);
        const maxSample = Math.max(1, Math.floor(data.length / columns));
        for (let x = 0; x < width; x += 1) {
          const column = Math.floor((x / width) * columns);
          const center = Math.floor((column / columns) * data.length);
          const re = new Float32Array(fftSize);
          const im = new Float32Array(fftSize);
          for (let i = 0; i < fftSize; i += 1) {
            const idx = Math.min(data.length - 1, Math.max(0, center + i));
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
        // Línea de volumen (RMS) superpuesta para leer los golpes con exactitud.
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(250,204,21,0.9)';
        ctx.lineWidth = 1.4;
        for (let x = 0; x < width; x += 1) {
          const column = Math.floor((x / width) * columns);
          const start = Math.floor((column / columns) * data.length);
          let sum = 0;
          let count = 0;
          for (let i = 0; i < maxSample; i += Math.max(1, Math.floor(maxSample / 90))) {
            const sample = data[start + i] || 0;
            sum += sample * sample;
            count += 1;
          }
          const rms = Math.sqrt(sum / Math.max(1, count));
          const y = height - 8 - Math.min(1, rms * 3.2) * (height - 20);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        setStatus('ready');
        setMessage('');
      } catch (error) {
        if (!alive) return;
        setStatus('error');
        setMessage(error instanceof Error ? `No se pudo analizar el audio: ${error.message}` : 'No se pudo analizar el audio.');
      }
    })();
    return () => { alive = false; };
  }, [audioUrl, trackId]);

  const handleClick = useCallback((event: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    onSeek(ratio * Math.max(0.1, duration));
  }, [duration, onSeek]);

  const playheadLeft = `${Math.max(0, Math.min(100, (currentTime / Math.max(0.1, duration)) * 100))}%`;

  return (
    <section className="rounded-2xl border border-cyan-400/25 bg-[#050711] p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.25em] text-cyan-300">Espectrograma del audio real</p>
          <p className="text-[7px] font-bold uppercase tracking-widest text-white/35">
            Frecuencias (color) y volumen RMS (línea amarilla) · clic para mover el cursor
          </p>
        </div>
        <button type="button" onClick={onClose} className="rounded-lg border border-white/15 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/60 hover:text-white">
          Cerrar espectro
        </button>
      </div>
      <div className="relative overflow-hidden rounded-xl border border-white/10 bg-black/60">
        <canvas ref={canvasRef} onClick={handleClick} className="block h-[190px] w-full cursor-crosshair" />
        {status === 'ready' && (
          <div className="pointer-events-none absolute inset-y-0 w-[2px] bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.9)]" style={{ left: playheadLeft }} />
        )}
        {status !== 'ready' && (
          <div className="absolute inset-0 grid place-items-center bg-black/60 p-4 text-center text-[9px] font-black uppercase tracking-widest text-white/60">
            {message}
          </div>
        )}
      </div>
    </section>
  );
}
