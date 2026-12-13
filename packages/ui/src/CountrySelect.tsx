'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { COUNTRIES } from './countries';

export interface CountrySelectProps {
  value: string;
  onChange: (code: string) => void;
  className?: string;
  buttonClassName?: string;
  placeholder?: string;
  disabled?: boolean;
}

/** Selector de país con banderas SVG locales y búsqueda. */
export function CountrySelect({
  value,
  onChange,
  className = '',
  buttonClassName = '',
  placeholder = 'País',
  disabled = false,
}: CountrySelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const boxRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [anchor, setAnchor] = useState<{ left: number; top: number; width: number } | null>(null);
  const options = useMemo(() => [{ code: 'global', name: 'Internacional', flag: '🌐' }, ...COUNTRIES], []);
  const selected = options.find((item) => item.code === value) ?? null;
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term ? options.filter((item) => item.name.toLowerCase().includes(term) || item.code.includes(term)) : options;
  }, [options, search]);

  useEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (rect) {
        const width = Math.min(Math.max(220, rect.width), window.innerWidth - 16);
        const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
        const top = Math.min(rect.bottom + 8, window.innerHeight - 120);
        setAnchor({ left, top, width });
      }
    };
    update();
    const onPointerDown = (event: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open]);

  return (
    <div ref={boxRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex w-full items-center gap-3 text-left disabled:opacity-50 ${buttonClassName}`}
      >
        <span className="flex h-5 w-7 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border border-white/10 bg-black/30">
          {!selected || selected.code === 'global'
            ? <span className="text-base leading-none">🌐</span>
            : <img src={`/flags/${selected.code}.png`} alt="" width={28} height={20} loading="eager" className="h-full w-full object-cover" />}
        </span>
        <span className="min-w-0 flex-1 truncate">{selected?.name ?? placeholder}</span>
        <svg viewBox="0 0 24 24" className={`h-4 w-4 shrink-0 opacity-50 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth={2}><path d="m6 9 6 6 6-6" /></svg>
      </button>

      {open && anchor && (
        <div
          className="fixed z-[9999] overflow-hidden rounded-2xl border border-white/15 bg-[#08080f] shadow-2xl"
          style={{ left: anchor.left, top: anchor.top, width: anchor.width }}
        >
          <div className="border-b border-white/10 p-2">
            <input
              autoFocus
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar país..."
              className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] font-bold text-white outline-none placeholder:text-gray-600 focus:border-cyan-400/50"
            />
          </div>
          <div role="listbox" className="max-h-64 overflow-y-auto p-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-6 text-center text-[9px] font-bold uppercase tracking-widest text-gray-600">Sin resultados</p>
            ) : filtered.map((item) => (
              <button
                key={item.code}
                type="button"
                role="option"
                aria-selected={value === item.code}
                onClick={() => { onChange(item.code); setOpen(false); setSearch(''); }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[11px] font-bold transition-colors ${value === item.code ? 'bg-cyan-400/15 text-cyan-200' : 'text-white/75 hover:bg-white/5 hover:text-white'}`}
              >
                <span className="flex h-5 w-7 shrink-0 items-center justify-center overflow-hidden rounded-[3px] border border-white/10 bg-black/30">
                  {item.code === 'global'
                    ? <span className="text-base leading-none">🌐</span>
                    : <img src={`/flags/${item.code}.png`} alt="" width={28} height={20} loading="eager" className="h-full w-full object-cover" />}
                </span>
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                <span className="text-[8px] font-black uppercase tracking-widest text-white/25">{item.code === 'global' ? 'INT' : item.code.toUpperCase()}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
