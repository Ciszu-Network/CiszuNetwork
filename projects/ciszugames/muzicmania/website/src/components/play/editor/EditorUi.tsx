'use client';

import React, { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOverlayPortalTarget } from '@ciszu/ui';
import type { EditorTheme } from './editorTheme';
import { EditorIcon, type EditorIconName } from './EditorIcons';

/* ────────────────────────────── Modal base ────────────────────────────── */

export function EditorModal({
  open,
  onClose,
  title,
  eyebrow,
  icon,
  children,
  footer,
  maxWidth = 'max-w-2xl',
  theme,
  zIndex = 420,
  closeOnBackdrop = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  icon?: EditorIconName | string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  theme: EditorTheme;
  zIndex?: number;
  closeOnBackdrop?: boolean;
}) {
  const portalTarget = useOverlayPortalTarget();
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;
  const target = portalTarget ?? document.body;

  return createPortal(
    <div
      className="fixed inset-0 flex items-center justify-center bg-black/80 p-3 backdrop-blur-md sm:p-5"
      style={{ zIndex }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={() => { if (closeOnBackdrop) onClose(); }}
    >
      <div
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#080b14] text-slate-100 shadow-[0_0_90px_-25px_rgba(34,211,238,0.45)] ${maxWidth}`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {icon && (
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-cyan-300/25 bg-cyan-400/10 text-cyan-200">
                <EditorIcon name={icon} size={17} />
              </span>
            )}
            <div className="min-w-0">
              {eyebrow && <p className="text-[7px] font-black uppercase tracking-[0.3em] text-cyan-300/80">{eyebrow}</p>}
              <h3 className="truncate font-header text-lg font-black uppercase italic tracking-tight text-white sm:text-xl">{title}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 transition hover:bg-white/10 hover:text-white"
          >
            <EditorIcon name="close" size={14} />
          </button>
        </div>
        <div className={`custom-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-5 ${theme.text}`}>{children}</div>
        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-white/10 bg-black/25 px-4 py-3 sm:px-5">
            {footer}
          </div>
        )}
      </div>
    </div>,
    target,
  );
}

export function ConfirmModal({
  open,
  title,
  eyebrow = 'Confirmar acción',
  message,
  confirmLabel = 'Continuar',
  cancelLabel = 'Cancelar',
  danger = false,
  thirdLabel,
  onConfirm,
  onThird,
  onCancel,
  theme,
  icon = 'warning',
}: {
  open: boolean;
  title: string;
  eyebrow?: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  thirdLabel?: string;
  onConfirm: () => void;
  onThird?: () => void;
  onCancel: () => void;
  theme: EditorTheme;
  icon?: EditorIconName;
}) {
  return (
    <EditorModal
      open={open}
      onClose={onCancel}
      title={title}
      eyebrow={eyebrow}
      icon={icon}
      maxWidth="max-w-md"
      theme={theme}
      zIndex={460}
      footer={(
        <>
          <button type="button" onClick={onCancel} className={`rounded-xl border px-3.5 py-2 text-[8px] font-black uppercase tracking-widest transition ${theme.button}`}>
            {cancelLabel}
          </button>
          {thirdLabel && onThird && (
            <button type="button" onClick={onThird} className={`rounded-xl border px-3.5 py-2 text-[8px] font-black uppercase tracking-widest transition ${theme.buttonPrimary}`}>
              {thirdLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-xl border px-3.5 py-2 text-[8px] font-black uppercase tracking-widest transition ${danger ? theme.buttonDanger : theme.buttonPrimary}`}
          >
            {confirmLabel}
          </button>
        </>
      )}
    >
      <div className={`space-y-2 text-[10px] leading-relaxed ${theme.muted}`}>{message}</div>
    </EditorModal>
  );
}

/* ────────────────────────────── Select estilizado ────────────────────────────── */

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  description?: string;
  icon?: EditorIconName | string;
  color?: string;
  badge?: string;
  glyph?: string;
  disabled?: boolean;
}

export function SelectMenu<T extends string = string>({
  value,
  options,
  onChange,
  theme,
  placeholder = 'Seleccionar…',
  className = '',
  ariaLabel,
  disabled = false,
  searchable = false,
  compact = false,
  renderOption,
}: {
  value: T;
  options: Array<SelectOption<T>>;
  onChange: (value: T) => void;
  theme: EditorTheme;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  disabled?: boolean;
  searchable?: boolean;
  compact?: boolean;
  renderOption?: (option: SelectOption<T>, selected: boolean) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [rect, setRect] = useState<{ left: number; top: number; width: number; maxHeight: number; openUp: boolean } | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const portalTarget = useOverlayPortalTarget();
  const current = options.find((option) => option.value === value);
  const listId = useId();

  const updateRect = useCallback(() => {
    const el = buttonRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const width = Math.max(Math.min(r.width, viewportW - 16), Math.min(260, viewportW - 16));
    const left = Math.max(8, Math.min(r.left, viewportW - width - 8));
    const spaceBelow = viewportH - r.bottom - 12;
    const spaceAbove = r.top - 12;
    const openUp = spaceBelow < 200 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(140, Math.min(openUp ? spaceAbove : spaceBelow, 360));
    setRect({ left, top: openUp ? r.top - 6 : r.bottom + 6, width, maxHeight, openUp });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updateRect();
  }, [open, updateRect]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onScroll = () => updateRect();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onScroll);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [open, updateRect]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const filtered = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    const q = query.trim().toLowerCase();
    return options.filter((option) => `${option.label} ${option.description ?? ''} ${option.value}`.toLowerCase().includes(q));
  }, [options, query, searchable]);

  const selectedNode = current ? (
    <>
      {current.icon ? (
        <span className="grid h-5 w-5 shrink-0 place-items-center" style={{ color: current.color }}>
          <EditorIcon name={current.icon} size={compact ? 11 : 13} />
        </span>
      ) : current.glyph ? (
        <span className="grid h-5 w-5 shrink-0 place-items-center text-[11px]" style={{ color: current.color }}>{current.glyph}</span>
      ) : null}
      <span className="min-w-0 flex-1 truncate">{current.label}</span>
    </>
  ) : (
    <span className="min-w-0 flex-1 truncate opacity-60">{placeholder}</span>
  );

  return (
    <div className={`relative min-w-0 ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => { if (!disabled) setOpen((v) => !v); }}
        className={`flex w-full items-center gap-1.5 rounded-lg border text-left font-bold outline-none transition disabled:cursor-not-allowed disabled:opacity-45 ${compact ? 'px-2 py-1 text-[8px]' : 'px-2.5 py-1.5 text-[10px]'} ${theme.input}`}
      >
        {selectedNode}
        <EditorIcon name="chevronDown" size={11} className={`shrink-0 opacity-55 transition ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && rect && typeof document !== 'undefined' && createPortal(
        <div
          ref={panelRef}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          className="custom-scrollbar overflow-y-auto rounded-xl border border-white/10 bg-[#0b0e18] p-1 shadow-2xl"
          style={{
            position: 'fixed',
            left: rect.left,
            top: rect.top,
            width: rect.width,
            maxHeight: rect.maxHeight,
            zIndex: 520,
            transform: rect.openUp ? 'translateY(-100%)' : undefined,
          }}
        >
          {searchable && (
            <div className="sticky top-0 z-10 mb-1 flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#070a12] px-2 py-1.5">
              <EditorIcon name="search" size={11} className="text-white/35" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar…"
                className="min-w-0 flex-1 bg-transparent text-[9px] font-bold text-white outline-none placeholder:text-white/30"
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} className="text-white/40 hover:text-white" aria-label="Limpiar búsqueda">
                  <EditorIcon name="close" size={10} />
                </button>
              )}
            </div>
          )}
          {filtered.length === 0 && (
            <p className="px-2.5 py-2 text-[9px] font-bold text-white/40">Sin resultados.</p>
          )}
          {filtered.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                disabled={option.disabled}
                onClick={() => {
                  if (option.disabled) return;
                  onChange(option.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-[9px] font-bold transition disabled:cursor-not-allowed disabled:opacity-35 ${
                  selected
                    ? 'border-cyan-300/50 bg-cyan-400/15 text-cyan-100'
                    : 'border-transparent text-white/75 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {renderOption ? renderOption(option, selected) : (
                  <>
                    {option.glyph ? (
                      <span className="grid h-5 w-5 shrink-0 place-items-center text-[12px]" style={{ color: option.color ?? '#fff' }}>{option.glyph}</span>
                    ) : option.icon ? (
                      <span className="grid h-5 w-5 shrink-0 place-items-center" style={{ color: option.color ?? '#94a3b8' }}>
                        <EditorIcon name={option.icon} size={13} />
                      </span>
                    ) : null}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{option.label}</span>
                      {option.description && <span className="block truncate text-[7px] font-semibold text-white/35">{option.description}</span>}
                    </span>
                    {option.badge && <span className="shrink-0 rounded-full border border-white/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-white/45">{option.badge}</span>}
                    {selected && <EditorIcon name="check" size={11} className="shrink-0 text-cyan-300" />}
                  </>
                )}
              </button>
            );
          })}
        </div>,
        portalTarget ?? document.body,
      )}
    </div>
  );
}

/* ────────────────────────────── Input numérico sin spinners ────────────────────────────── */

export function NumberInput({
  value,
  onChange,
  theme,
  min,
  max,
  step = 1,
  suffix,
  precision = 3,
  className = '',
  disabled = false,
  ariaLabel,
}: {
  value: number;
  onChange: (value: number) => void;
  theme: EditorTheme;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  precision?: number;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const format = useCallback((raw: number) => {
    if (!Number.isFinite(raw)) return '0';
    const factor = 10 ** precision;
    return String(Math.round(raw * factor) / factor);
  }, [precision]);
  const [draft, setDraft] = useState(() => format(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) setDraft(format(value));
  }, [focused, format, value]);

  const clamp = useCallback((raw: number) => {
    let next = Number.isFinite(raw) ? raw : 0;
    if (min !== undefined) next = Math.max(min, next);
    if (max !== undefined) next = Math.min(max, next);
    return Math.round(next * 10 ** precision) / 10 ** precision;
  }, [max, min, precision]);

  const commit = useCallback((raw: string) => {
    const normalized = raw.replace(',', '.').trim();
    if (!normalized || normalized === '-' || normalized === '.') {
      setDraft(format(value));
      return;
    }
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) {
      setDraft(format(value));
      return;
    }
    const next = clamp(parsed);
    onChange(next);
    setDraft(format(next));
  }, [clamp, format, onChange, value]);

  const stepBy = (direction: 1 | -1) => {
    const base = Number(draft.replace(',', '.')) || 0;
    const next = clamp(Math.round((base + direction * step) * 10 ** precision) / 10 ** precision);
    onChange(next);
    setDraft(format(next));
  };

  return (
    <div className={`flex min-w-0 items-stretch overflow-hidden rounded-lg border transition ${theme.input} ${disabled ? 'opacity-50' : ''} ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => stepBy(-1)}
        aria-label="Disminuir"
        className={`grid w-6 shrink-0 place-items-center border-r border-white/10 text-white/45 transition hover:bg-white/10 hover:text-white ${theme.dark ? '' : 'border-slate-200'}`}
      >
        <EditorIcon name="minus" size={10} />
      </button>
      <input
        type="text"
        inputMode="decimal"
        value={draft}
        disabled={disabled}
        aria-label={ariaLabel}
        onFocus={(event) => { setFocused(true); event.currentTarget.select(); }}
        onBlur={(event) => { setFocused(false); commit(event.currentTarget.value); }}
        onChange={(event) => {
          const next = event.target.value;
          if (/^-?\d*[.,]?\d*$/.test(next)) setDraft(next);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') { event.currentTarget.blur(); }
          if (event.key === 'ArrowUp') { event.preventDefault(); stepBy(1); }
          if (event.key === 'ArrowDown') { event.preventDefault(); stepBy(-1); }
        }}
        className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-center text-[10px] font-bold tabular-nums outline-none"
      />
      {suffix && <span className="flex items-center pr-1.5 text-[7px] font-black uppercase tracking-widest opacity-45">{suffix}</span>}
      <button
        type="button"
        disabled={disabled}
        onClick={() => stepBy(1)}
        aria-label="Aumentar"
        className={`grid w-6 shrink-0 place-items-center border-l border-white/10 text-white/45 transition hover:bg-white/10 hover:text-white ${theme.dark ? '' : 'border-slate-200'}`}
      >
        <EditorIcon name="plus" size={10} />
      </button>
    </div>
  );
}


/* ────────────────────────────── Slider propio ────────────────────────────── */

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  theme,
  ariaLabel,
  className = '',
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  theme: EditorTheme;
  ariaLabel: string;
  className?: string;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const span = Math.max(0.0001, max - min);
  const ratio = Math.max(0, Math.min(1, (value - min) / span));

  const setFromClientX = useCallback((clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rawRatio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    const raw = min + rawRatio * span;
    const snapped = Math.round(raw / step) * step;
    onChange(Math.max(min, Math.min(max, Math.round(snapped * 1000) / 1000)));
  }, [max, min, onChange, span, step]);

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(value * 1000) / 1000}
      onPointerDown={(event) => {
        event.preventDefault();
        try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* noop */ }
        draggingRef.current = true;
        setFromClientX(event.clientX);
      }}
      onPointerMove={(event) => { if (draggingRef.current) setFromClientX(event.clientX); }}
      onPointerUp={(event) => {
        draggingRef.current = false;
        try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* noop */ }
      }}
      onPointerCancel={() => { draggingRef.current = false; }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
          event.preventDefault();
          onChange(Math.max(min, value - step));
        } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
          event.preventDefault();
          onChange(Math.min(max, value + step));
        }
      }}
      className={`relative flex h-4 w-20 cursor-pointer touch-none items-center outline-none ${className}`}
    >
      <span className={`h-1.5 w-full overflow-hidden rounded-full ${theme.dark ? 'bg-white/10' : 'bg-slate-200'}`}>
        <span className="block h-full rounded-full bg-gradient-to-r from-cyan-400 to-fuchsia-400" style={{ width: `${ratio * 100}%` }} />
      </span>
      <span
        className="absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border border-white bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.6)]"
        style={{ left: `calc(${ratio * 100}% - 6px)` }}
      />
    </div>
  );
}

/* ────────────────────────────── Toggle / Segmented / títulos ────────────────────────────── */

export function ToggleSwitch({
  checked,
  onChange,
  label,
  description,
  icon,
  theme,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  icon?: EditorIconName | string;
  theme: EditorTheme;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition disabled:opacity-45 ${
        checked
          ? 'border-cyan-300/45 bg-cyan-400/10'
          : `${theme.cardSoft} ${theme.cardHover}`
      }`}
    >
      {icon && (
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border ${checked ? 'border-cyan-300/40 bg-cyan-400/15 text-cyan-200' : `${theme.borderSoft} ${theme.muted}`}`}>
          <EditorIcon name={icon} size={13} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className={`block truncate text-[9px] font-black uppercase tracking-wider ${theme.text}`}>{label}</span>
        {description && <span className={`block truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>{description}</span>}
      </span>
      <span className={`relative h-5 w-9 shrink-0 rounded-full border transition ${checked ? 'border-cyan-300/60 bg-cyan-400/70' : theme.dark ? 'border-white/15 bg-white/10' : 'border-slate-300 bg-slate-200'}`}>
        <span
          className={`absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-white shadow transition-all ${checked ? 'left-[18px]' : 'left-[3px]'}`}
        />
      </span>
    </button>
  );
}

export function SegmentedControl<T extends string>({
  value,
  options,
  onChange,
  theme,
  size = 'md',
  className = '',
}: {
  value: T;
  options: Array<{ value: T; label: string; icon?: EditorIconName | string; color?: string; badge?: string }>;
  onChange: (value: T) => void;
  theme: EditorTheme;
  size?: 'sm' | 'md';
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap items-center gap-1 rounded-xl border p-0.5 ${theme.border} ${theme.cardSoft} ${className}`}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            style={active && option.color ? { borderColor: `${option.color}88`, backgroundColor: `${option.color}1f`, color: option.color } : undefined}
            className={`inline-flex items-center gap-1 rounded-lg border transition ${size === 'sm' ? 'px-2 py-1 text-[7px]' : 'px-2.5 py-1.5 text-[8px]'} font-black uppercase tracking-widest ${
              active
                ? option.color ? '' : theme.activeChip
                : `border-transparent ${theme.muted} hover:opacity-100`
            }`}
          >
            {option.icon && <EditorIcon name={option.icon} size={size === 'sm' ? 10 : 12} />}
            {option.label}
            {option.badge && <span className="rounded-full border border-current/25 px-1 text-[6px] opacity-70">{option.badge}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function SectionTitle({
  icon,
  title,
  hint,
  action,
  theme,
  color,
}: {
  icon: EditorIconName | string;
  title: string;
  hint?: string;
  action?: React.ReactNode;
  theme: EditorTheme;
  color?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        <span
          className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-current/20 bg-current/10"
          style={{ color: color ?? (theme.dark ? '#67e8f9' : '#0284c7') }}
        >
          <EditorIcon name={icon} size={13} />
        </span>
        <div className="min-w-0">
          <p className={`truncate text-[9px] font-black uppercase tracking-[0.16em] ${theme.text}`}>{title}</p>
          {hint && <p className={`truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>{hint}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}

export function Field({
  label,
  icon,
  children,
  hint,
  theme,
  className = '',
}: {
  label: string;
  icon?: EditorIconName | string;
  children: React.ReactNode;
  hint?: string;
  theme: EditorTheme;
  className?: string;
}) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className={`mb-1 flex items-center gap-1 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>
        {icon && <EditorIcon name={icon} size={10} />}
        {label}
      </span>
      {children}
      {hint && <span className={`mt-1 block text-[8px] leading-relaxed ${theme.faint}`}>{hint}</span>}
    </label>
  );
}

export function FileButton({
  accept,
  onFile,
  children,
  theme,
  disabled = false,
  className = '',
  variant = 'default',
  multiple = false,
}: {
  accept?: string;
  onFile: (file: File) => void;
  children: React.ReactNode;
  theme: EditorTheme;
  disabled?: boolean;
  className?: string;
  variant?: 'default' | 'primary' | 'danger';
  multiple?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        aria-hidden="true"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = '';
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:cursor-not-allowed disabled:opacity-45 ${
          variant === 'primary' ? theme.buttonPrimary : variant === 'danger' ? theme.buttonDanger : theme.button
        } ${className}`}
      >
        {children}
      </button>
    </>
  );
}

const EDITOR_PALETTE = ['#ffffff', '#0b1026', '#22d3ee', '#68cfff', '#a855f7', '#ff33cc', '#f472b6', '#facc15', '#fb923c', '#34d399', '#ef4444', '#94a3b8'];

export function ColorField({
  value,
  onChange,
  theme,
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  theme: EditorTheme;
  className?: string;
}) {
  const safe = /^#[0-9a-fA-F]{6}$/.test(value) ? value : '#22d3ee';
  return (
    <div className={`space-y-1 ${className}`}>
      <div className="flex items-center gap-1">
        <span className="relative h-8 w-9 shrink-0 overflow-hidden rounded-lg border border-white/15" style={{ backgroundColor: safe }}>
          <input
            type="color"
            value={safe}
            onChange={(event) => onChange(event.target.value)}
            aria-label="Elegir color"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </span>
        <input
          type="text"
          value={value}
          maxLength={40}
          onChange={(event) => onChange(event.target.value)}
          className={`${'min-w-0 flex-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold outline-none transition'} ${theme.input}`}
        />
      </div>
      <div className="flex flex-wrap gap-1">
        {EDITOR_PALETTE.map((swatch) => (
          <button
            key={swatch}
            type="button"
            title={swatch}
            aria-label={`Usar color ${swatch}`}
            onClick={() => onChange(swatch)}
            className={`h-3 w-3 rounded-sm border transition hover:scale-110 ${value.toLowerCase() === swatch ? 'border-white ring-1 ring-white/70' : 'border-white/20'}`}
            style={{ backgroundColor: swatch }}
          />
        ))}
      </div>
    </div>
  );
}

export function IconButton({
  icon,
  title,
  onClick,
  theme,
  disabled = false,
  active = false,
  danger = false,
  className = '',
  size = 14,
}: {
  icon: EditorIconName | string;
  title: string;
  onClick: () => void;
  theme: EditorTheme;
  disabled?: boolean;
  active?: boolean;
  danger?: boolean;
  className?: string;
  size?: number;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`grid h-8 w-8 place-items-center rounded-xl border transition disabled:cursor-not-allowed disabled:opacity-30 ${
        active ? theme.activeChip : danger ? theme.buttonDanger : theme.button
      } ${className}`}
    >
      <EditorIcon name={icon} size={size} />
    </button>
  );
}
