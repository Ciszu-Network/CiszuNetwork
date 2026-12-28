'use client';

import { useEffect, useRef, useState } from 'react';
import { formatMzP } from '@/lib/economy/format';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';

export function WalletChip({ points }: { points: number }) {
  const [display, setDisplay] = useState(points);
  const [gain, setGain] = useState<{ id: number; amount: number } | null>(null);
  const previous = useRef(points);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const from = previous.current;
    const to = Number.isFinite(points) ? points : 0;
    previous.current = to;
    if (to <= from) {
      setDisplay(to);
      return;
    }

    const diff = to - from;
    const started = performance.now();
    const duration = Math.min(1100, 280 + diff * 14);
    const step = Math.max(1, Math.ceil(diff / 48));
    let current = from;
    setGain({ id: Date.now(), amount: diff });

    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / duration);
      const target = from + Math.round(diff * progress);
      current = Math.min(to, Math.max(current + step, target));
      setDisplay(current);
      if (current < to) {
        requestAnimationFrame(tick);
      } else {
        setDisplay(to);
      }
    };
    const frame = requestAnimationFrame(tick);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setGain(null), 1300);
    return () => cancelAnimationFrame(frame);
  }, [points]);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return (
    <span className="relative inline-flex items-center gap-1.5 rounded-full border border-yellow-400/30 bg-yellow-400/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-yellow-300">
      <span className={`transition-transform duration-300 ${gain ? 'scale-125 drop-shadow-[0_0_8px_rgba(253,224,71,0.9)]' : 'scale-100'}`}>
        <BeatzIcon size={13} />
      </span>
      <span className="tabular-nums">{formatMzP(display)}</span>
      {gain && (
        <span
          key={gain.id}
          className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 animate-[beatzPop_1.25s_ease-out_forwards] text-[11px] font-black text-yellow-200"
        >
          +{formatMzP(gain.amount)}
        </span>
      )}
      <style jsx>{`
        @keyframes beatzPop {
          0% { opacity: 0; transform: translate(-50%, 6px) scale(0.7); }
          20% { opacity: 1; transform: translate(-50%, -2px) scale(1.15); }
          60% { opacity: 1; transform: translate(-50%, -10px) scale(1); }
          100% { opacity: 0; transform: translate(-50%, -22px) scale(0.9); }
        }
      `}</style>
    </span>
  );
}
