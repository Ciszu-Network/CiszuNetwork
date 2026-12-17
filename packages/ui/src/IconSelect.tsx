'use client';

import React, { useEffect, useRef, useState } from 'react';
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
}: IconSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const selected = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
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

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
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

      {open && (
        <ul
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute z-50 mt-2 min-w-[11rem] overflow-hidden rounded-2xl border border-white/10 bg-[#0a0a14] p-1.5 shadow-2xl ${align === 'right' ? 'right-0' : 'left-0'} ${menuClassName}`}
        >
          {options.map((option) => {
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
        </ul>
      )}
    </div>
  );
}

export default IconSelect;
