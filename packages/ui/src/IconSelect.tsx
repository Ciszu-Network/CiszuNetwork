'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

export interface IconSelectOption<T extends string = string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  hint?: string;
}

export interface IconSelectProps<T extends string = string> {
  value: T;
  options: IconSelectOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  align?: 'left' | 'right';
  disabled?: boolean;
  /** Muestra un buscador dentro del desplegable para filtrar opciones. */
  searchable?: boolean;
  searchPlaceholder?: string;
  portal?: boolean;
  menuWidth?: string;
}

/**
 * Selector desplegable accesible con icono por opción. Sustituye a los
 * `<select>` nativos cuando cada opción necesita un icono descriptivo
 * (periodos de facturación, monedas, etc.).
 */
export function IconSelect<T extends string = string>({
  value,
  options,
  onChange,
  ariaLabel,
  className = '',
  buttonClassName = '',
  menuClassName = '',
  align = 'right',
  disabled = false,
  searchable = false,
  searchPlaceholder = 'Buscar…',
  portal = false,
  menuWidth = 'min-w-[13rem]',
}: IconSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [anchor, setAnchor] = useState<{ left: number; top: number; width: number; openUp: boolean } | null>(null);
  const selected = options.find((option) => option.value === value) ?? options[0];
  const normalizedQuery = query.trim().toLowerCase();
  const visibleOptions = searchable && normalizedQuery
    ? options.filter((option) =>
        `${option.label} ${option.hint ?? ''} ${option.value}`.toLowerCase().includes(normalizedQuery),
      )
    : options;

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  useEffect(() => {
    if (!open || !portal) return;
    const update = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(Math.max(rect.width, 208), window.innerWidth - 16);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const openUp = rect.bottom + 280 > window.innerHeight;
      const top = openUp ? Math.max(8, rect.top - 6) : rect.bottom + 6;
      setAnchor({ left, top, width, openUp });
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, portal]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (portal) {
        if (!rootRef.current?.contains(target) && !target?.closest('[data-icon-select-menu]')) setOpen(false);
        return;
      }
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const menu = (
    <ul
      role="listbox"
      data-icon-select-menu="true"
      aria-label={ariaLabel}
      className={portal ? `fixed z-[420] max-h-[18rem] overflow-y-auto custom-scrollbar rounded-2xl border border-white/10 bg-[#0a0a14] p-1.5 shadow-2xl ${menuClassName}` : `absolute z-50 mt-2 min-w-[11rem] overflow-hidden rounded-2xl border border-white/10 bg-[#0a0a14] p-1.5 shadow-2xl ${align === 'right' ? 'right-0' : 'left-0'} ${menuClassName}`}
    >
      {searchable && (
        <li className="mb-1.5 px-1 pt-1">
          <div className="relative">
            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-white/35">
              <Icon name="search" size={12} />
            </span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && visibleOptions[0]) {
                  onChange(visibleOptions[0].value);
                  setOpen(false);
                }
                event.stopPropagation();
              }}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              autoFocus
              className="w-full rounded-xl border border-white/10 bg-black/50 py-1.5 pl-8 pr-2 text-[10px] font-bold text-white outline-none placeholder:text-white/25 focus:border-neon-blue/60"
            />
          </div>
        </li>
      )}
      {visibleOptions.map((option) => {
        const isSelected = option.value === value;
        return (
          <li key={option.value} role="option" aria-selected={isSelected}>
            <button
              type="button"
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[10px] font-black uppercase tracking-widest transition ${
                isSelected
                  ? 'bg-white/15 text-white'
                  : 'text-white/55 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {option.icon}
                <span>{option.label}</span>
              </span>
              {isSelected && <Icon name="check" size={12} className="text-emerald-300" />}
              {option.hint && !isSelected && (
                <span className="text-[8px] font-bold tracking-wide text-white/30">{option.hint}</span>
              )}
            </button>
          </li>
        );
      })}
      {searchable && visibleOptions.length === 0 && (
        <li className="px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-white/35">
          Sin resultados
        </li>
      )}
    </ul>
  );

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        title={ariaLabel}
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex min-h-9 items-center justify-between gap-2 rounded-full border border-white/10 bg-black/40 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-white/80 outline-none transition hover:border-white/25 focus-visible:border-neon-blue disabled:cursor-not-allowed disabled:opacity-40 ${buttonClassName}`}
      >
        <span className="inline-flex items-center gap-2">
          {selected?.icon}
          <span>{selected?.label}</span>
        </span>
        <Icon
          name="arrow-back"
          size={11}
          className={`text-white/45 transition-transform ${open ? 'rotate-90' : '-rotate-90'}`}
        />
      </button>


      {open && portal && anchor && typeof document !== 'undefined' && createPortal(
        React.cloneElement(menu, {
          style: {
            left: anchor.left,
            top: anchor.top,
            width: anchor.width,
            minWidth: anchor.width,
            transform: anchor.openUp ? 'translateY(-100%)' : undefined,
          },
        }),
        document.body,
      )}
      {open && !portal && menu}
    </div>
  );
}

export default IconSelect;
