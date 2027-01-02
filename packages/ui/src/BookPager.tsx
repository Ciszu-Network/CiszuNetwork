'use client';

import React from 'react';

export interface BookPagerProps {
  page: number;
  pageCount: number;
  onChange: (next: number) => void;
  label?: string;
  compact?: boolean;
  className?: string;
  /** Máximo de puntos de navegación visibles antes de comprimir con extremos. */
  maxDots?: number;
  /** Muestra el contador "Página X de Y". */
  showCounter?: boolean;
}

function clampPage(page: number, pageCount: number) {
  return Math.max(1, Math.min(Math.max(1, pageCount), Math.trunc(page) || 1));
}

function pageWindow(current: number, total: number, maxDots: number): Array<number | 'edge-start' | 'edge-end' | 'dots-left' | 'dots-right'> {
  if (total <= maxDots) return Array.from({ length: total }, (_, index) => index + 1);
  const side = Math.max(1, Math.floor((maxDots - 3) / 2));
  const start = Math.max(2, current - side);
  const end = Math.min(total - 1, current + side);
  const items: Array<number | 'edge-start' | 'edge-end' | 'dots-left' | 'dots-right'> = [1];
  if (start > 2) items.push(start === 3 ? 2 : 'dots-left');
  for (let p = start; p <= end; p += 1) items.push(p);
  if (end < total - 1) items.push(end === total - 2 ? total - 1 : 'dots-right');
  items.push(total);
  return items;
}

function dotWindow(current: number, total: number, maxDots: number): number[] {
  if (total <= maxDots) return Array.from({ length: total }, (_, index) => index + 1);
  const half = Math.floor(maxDots / 2);
  const start = Math.max(1, Math.min(total - maxDots + 1, current - half));
  return Array.from({ length: maxDots }, (_, index) => start + index);
}

/**
 * Paginación tipo libro/pasarela reutilizable en perfiles, logros, inventario,
 * tiendas y catálogos extensos: flechas dobles al inicio/fin, flechas simples,
 * números de página, puntos limitados y contador.
 */
export function BookPager({
  page,
  pageCount,
  onChange,
  label = 'Paginación',
  compact = false,
  className = '',
  maxDots = 7,
  showCounter = true,
}: BookPagerProps) {
  if (!Number.isFinite(pageCount) || pageCount <= 1) return null;
  const safePage = clampPage(page, pageCount);
  const items = pageWindow(safePage, pageCount, Math.max(5, maxDots));
  const dots = dotWindow(safePage, pageCount, Math.min(12, Math.max(3, maxDots)));
  const iconSize = compact ? 11 : 13;
  const arrow = compact ? 'h-7 w-7' : 'h-8 w-8';
  const num = compact ? 'h-7 min-w-7 px-1 text-[8px]' : 'h-8 min-w-8 px-1.5 text-[9px]';
  const baseBtn = 'grid place-items-center rounded-full border border-white/10 bg-black/35 text-white/55 transition hover:border-cyan-300/50 hover:text-white disabled:cursor-default disabled:opacity-25 disabled:hover:border-white/10 disabled:hover:text-white/55';

  return (
    <nav aria-label={label} className={`mt-4 flex flex-col items-center gap-2 ${className}`}>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button type="button" onClick={() => onChange(1)} disabled={safePage <= 1} className={`${baseBtn} ${arrow}`} title="Primera página" aria-label="Primera página">
          <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m11 17-5-5 5-5M18 17l-5-5 5-5" /></svg>
        </button>
        <button type="button" onClick={() => onChange(safePage - 1)} disabled={safePage <= 1} className={`${baseBtn} ${arrow}`} title="Página anterior" aria-label="Página anterior">
          <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
        </button>
        {items.map((item) => {
          if (typeof item !== 'number') {
            const target = item === 'dots-left' || item === 'edge-start' ? Math.max(1, safePage - Math.max(2, Math.floor(maxDots / 2))) : Math.min(pageCount, safePage + Math.max(2, Math.floor(maxDots / 2)));
            return (
              <button key={item} type="button" onClick={() => onChange(target)} className={`${baseBtn} ${num} tracking-widest`} title="Saltar páginas" aria-label="Saltar páginas">
                …
              </button>
            );
          }
          return (
            <button
              key={item}
              type="button"
              onClick={() => onChange(item)}
              aria-current={item === safePage ? 'page' : undefined}
              aria-label={`Página ${item}`}
              className={`grid ${num} place-items-center rounded-full border font-black tabular-nums transition ${
                item === safePage
                  ? 'border-cyan-300/70 bg-gradient-to-r from-cyan-400/30 via-fuchsia-500/30 to-amber-300/25 text-white shadow-[0_0_16px_-5px_rgba(34,211,238,0.85)]'
                  : 'border-white/10 bg-black/35 text-white/45 hover:border-white/25 hover:text-white'
              }`}
            >
              {item}
            </button>
          );
        })}
        <button type="button" onClick={() => onChange(safePage + 1)} disabled={safePage >= pageCount} className={`${baseBtn} ${arrow}`} title="Página siguiente" aria-label="Página siguiente">
          <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
        </button>
        <button type="button" onClick={() => onChange(pageCount)} disabled={safePage >= pageCount} className={`${baseBtn} ${arrow}`} title="Última página" aria-label="Última página">
          <svg viewBox="0 0 24 24" width={iconSize} height={iconSize} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m13 17 5-5-5-5M6 17l5-5-5-5" /></svg>
        </button>
        {showCounter && (
          <span className="ml-1 rounded-full border border-white/10 bg-black/30 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/45 tabular-nums">
            Página {safePage} de {pageCount}
          </span>
        )}
      </div>
      {pageCount > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-1" aria-label="Puntos de página">
          {dots[0] > 1 && <span className="px-0.5 text-[8px] text-white/25">…</span>}
          {dots.map((dot) => (
            <button
              key={`dot-${dot}`}
              type="button"
              onClick={() => onChange(dot)}
              aria-label={`Ir a la página ${dot}`}
              aria-current={dot === safePage ? 'page' : undefined}
              title={`Página ${dot}`}
              className={`rounded-full border transition ${
                dot === safePage
                  ? 'h-2 w-5 border-cyan-300/70 bg-cyan-300'
                  : 'h-2 w-2 border-white/15 bg-white/15 hover:bg-white/40'
              }`}
            />
          ))}
          {dots[dots.length - 1] < pageCount && <span className="px-0.5 text-[8px] text-white/25">…</span>}
        </div>
      )}
    </nav>
  );
}

export default BookPager;
