'use client';

import { useEffect, useRef, useState } from 'react';
import { formatMzP } from '@/lib/economy/format';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';

// Último saldo mostrado por el contador: sobrevive al desmontaje del header
// entre fases de /play para poder animar el ingreso al volver a montarlo.
let lastBeatzShown: number | null = null;

/**
 * Contador de Beatz unificado: mismo tag degradado morado en header, tienda,
 * facturación y play, con animación de conteo/ingreso en tiempo real.
 */
export function BeatzCounter({
  points,
  loading = false,
  size = 'md',
  showPlus = false,
  onPlusClick,
  plusHref,
  className = '',
}: {
  points: number | null;
  loading?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showPlus?: boolean;
  onPlusClick?: () => void;
  plusHref?: string;
  className?: string;
}) {
  const safePoints = typeof points === 'number' && Number.isFinite(points) ? points : 0;
  const [display, setDisplay] = useState(lastBeatzShown ?? safePoints);
  const [gain, setGain] = useState<{ id: number; amount: number } | null>(null);
  const previous = useRef(lastBeatzShown ?? safePoints);
  const initialized = useRef(lastBeatzShown !== null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (points === null || !Number.isFinite(points)) return;
    const to = safePoints;
    if (!initialized.current) {
      initialized.current = true;
      previous.current = to;
      lastBeatzShown = to;
      setDisplay(to);
      return;
    }
    const from = previous.current;
    previous.current = to;
    lastBeatzShown = to;
    if (to <= from) {
      setDisplay(to);
      return;
    }
    const diff = to - from;
    const started = performance.now();
    const duration = Math.min(1100, 280 + diff * 12);
    let current = from;
    setGain({ id: Date.now(), amount: diff });
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / duration);
      const target = from + Math.round(diff * progress);
      current = Math.min(to, Math.max(current, target));
      setDisplay(current);
      if (current < to) frame = requestAnimationFrame(tick);
      else setDisplay(to);
    };
    frame = requestAnimationFrame(tick);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setGain(null), 1400);
    return () => cancelAnimationFrame(frame);
  }, [points, safePoints]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const textSize = size === 'sm' ? 'text-[9px]' : size === 'lg' ? 'text-xs' : 'text-[10px]';
  const iconSize = size === 'sm' ? 12 : size === 'lg' ? 18 : 14;

  return (
    <span
      data-beatz-counter
      className={`relative inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/40 bg-gradient-to-r from-blue-500/15 via-purple-500/15 to-fuchsia-500/15 px-2.5 py-1.5 font-black uppercase tracking-widest text-fuchsia-100 shadow-[0_0_18px_-8px_rgba(168,85,247,0.8)] ${textSize} ${className}`}
    >
      <span
        className={`inline-flex shrink-0 items-center justify-center transition-transform duration-300 ${
          gain ? 'scale-125 drop-shadow-[0_0_10px_rgba(232,121,249,0.95)]' : 'scale-100'
        }`}
      >
        <BeatzIcon size={iconSize} />
      </span>
      <span className="tabular-nums">
        {points === null && loading ? '—' : `${formatMzP(display)}`}
      </span>
      {showPlus &&
        (plusHref ? (
          <a
            href={plusHref}
            aria-label="Comprar Beatz en Twangies"
            title="Comprar Beatz en Twangies"
            className="grid h-5 w-5 place-items-center rounded-full border border-fuchsia-300/40 bg-fuchsia-400/20 text-[11px] leading-none text-fuchsia-100 transition hover:bg-fuchsia-400/35"
          >
            +
          </a>
        ) : (
          <button
            type="button"
            onClick={onPlusClick}
            aria-label="Comprar Beatz en Twangies"
            title="Comprar Beatz en Twangies"
            className="grid h-5 w-5 place-items-center rounded-full border border-fuchsia-300/40 bg-fuchsia-400/20 text-[11px] leading-none text-fuchsia-100 transition hover:bg-fuchsia-400/35"
          >
            +
          </button>
        ))}
      {gain && (
        <span
          key={gain.id}
          className="pointer-events-none absolute -top-6 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap text-[11px] font-black text-fuchsia-200 drop-shadow-[0_0_8px_rgba(232,121,249,0.9)]"
          style={{ animation: 'beatzCounterPop 1.3s ease-out forwards' }}
        >
          +{formatMzP(gain.amount)}
        </span>
      )}
      <style>{`
        @keyframes beatzCounterPop {
          0% { opacity: 0; transform: translate(-50%, 8px) scale(0.7); }
          18% { opacity: 1; transform: translate(-50%, -2px) scale(1.15); }
          60% { opacity: 1; transform: translate(-50%, -10px) scale(1); }
          100% { opacity: 0; transform: translate(-50%, -24px) scale(0.9); }
        }
      `}</style>
    </span>
  );
}
