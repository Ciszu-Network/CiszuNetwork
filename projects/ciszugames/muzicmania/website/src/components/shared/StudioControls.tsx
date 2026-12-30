'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon, useOverlayPortalTarget } from '@ciszu/ui';

/* ── Modal base (portal al layout de la app, sin diálogos nativos) ─────── */

export function StudioModal({
  open,
  onClose,
  title,
  eyebrow,
  description,
  icon = 'info',
  children,
  footer,
  maxWidth = 'max-w-lg',
  zIndex = 1400,
  tone = 'cyan',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  eyebrow?: string;
  description?: string;
  icon?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  zIndex?: number;
  tone?: 'cyan' | 'danger' | 'amber' | 'emerald' | 'purple';
}) {
  const portalTarget = useOverlayPortalTarget();
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const toneMap: Record<string, string> = {
    cyan: 'border-neon-cyan/35 bg-neon-cyan/10 text-neon-cyan',
    danger: 'border-rose-400/35 bg-rose-500/10 text-rose-300',
    amber: 'border-amber-400/35 bg-amber-400/10 text-amber-300',
    emerald: 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300',
    purple: 'border-neon-purple/35 bg-neon-purple/10 text-neon-purple',
  };
  const content = (
    <div
      className="fixed inset-0 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      style={{ zIndex }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-3xl border border-white/12 bg-[#080b12] p-5 text-white shadow-[0_40px_120px_-30px_rgba(0,0,0,0.95)]`}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl border ${toneMap[tone] ?? toneMap.cyan}`}>
            <Icon name={icon} size={18} />
          </span>
          <div className="min-w-0 flex-1">
            {eyebrow && <p className={`text-[8px] font-black uppercase tracking-[0.28em] ${tone === 'danger' ? 'text-rose-300/80' : 'text-neon-cyan/80'}`}>{eyebrow}</p>}
            <h3 className="font-header text-xl font-black uppercase italic tracking-tight text-white">{title}</h3>
            {description && <p className="mt-1 text-[11px] leading-relaxed text-white/55">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/45 transition hover:border-white/25 hover:text-white"
            aria-label="Cerrar"
          >
            <Icon name="close" size={13} />
          </button>
        </div>
        {children && <div className="mt-4">{children}</div>}
        {footer && <div className="mt-5 flex flex-wrap items-center justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
  return typeof document !== 'undefined' ? createPortal(content, portalTarget ?? document.body) : null;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'danger',
  icon = 'warning',
  busy = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'cyan' | 'danger' | 'amber' | 'emerald' | 'purple';
  icon?: string;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  const confirmClass = tone === 'danger'
    ? 'border-rose-400/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
    : tone === 'amber'
      ? 'border-amber-400/40 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20'
      : tone === 'emerald'
        ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20'
        : 'border-neon-cyan/40 bg-neon-cyan/10 text-neon-cyan hover:bg-neon-cyan/20';
  return (
    <StudioModal
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      icon={icon}
      tone={tone}
      maxWidth="max-w-md"
      zIndex={2100}
      footer={(
        <>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:text-white disabled:opacity-40"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            disabled={busy}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-[9px] font-black uppercase tracking-widest transition disabled:opacity-40 ${confirmClass}`}
          >
            <Icon name={tone === 'danger' ? 'delete' : 'check'} size={12} />
            {busy ? 'Procesando…' : confirmLabel}
          </button>
        </>
      )}
    >
      {children}
    </StudioModal>
  );
}

export function PromptDialog({
  open,
  title,
  description,
  label,
  initialValue = '',
  placeholder,
  confirmLabel = 'Guardar',
  cancelLabel = 'Cancelar',
  icon = 'edit',
  busy = false,
  tone = 'cyan',
  inputType = 'text',
  maxLength,
  validate,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: string;
  label?: string;
  initialValue?: string;
  placeholder?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  icon?: string;
  busy?: boolean;
  tone?: 'cyan' | 'danger' | 'amber' | 'emerald' | 'purple';
  inputType?: 'text' | 'number';
  maxLength?: number;
  validate?: (value: string) => string | null;
  onConfirm: (value: string) => void | Promise<void>;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState('');
  useEffect(() => {
    if (open) {
      setValue(initialValue);
      setError('');
    }
  }, [open, initialValue]);
  const submit = () => {
    const message = validate?.(value) ?? null;
    if (message) {
      setError(message);
      return;
    }
    setError('');
    void onConfirm(value);
  };
  return (
    <StudioModal
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      icon={icon}
      tone={tone}
      maxWidth="max-w-md"
      zIndex={2100}
      footer={(
        <>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:text-white disabled:opacity-40"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan/20 disabled:opacity-40"
          >
            <Icon name="check" size={12} />
            {busy ? 'Procesando…' : confirmLabel}
          </button>
        </>
      )}
    >
      <label className="block">
        {label && <span className="mb-1 block text-[8px] font-black uppercase tracking-widest text-white/45">{label}</span>}
        <input
          type={inputType}
          value={value}
          onChange={(event) => { setValue(event.target.value); setError(''); }}
          onKeyDown={(event) => { if (event.key === 'Enter') submit(); }}
          placeholder={placeholder}
          maxLength={maxLength}
          autoFocus
          className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-sm font-bold text-white outline-none placeholder:text-white/25 focus:border-neon-cyan/60"
        />
      </label>
      {error && <p className="mt-2 rounded-lg border border-rose-400/25 bg-rose-500/10 px-2.5 py-1.5 text-[9px] font-bold text-rose-300">{error}</p>}
    </StudioModal>
  );
}

/* ── Select / lista desplegable propia (nada de <select> nativo) ───────── */

export interface StudioOption {
  value: string;
  label: string;
  icon?: string | React.ReactNode;
  description?: string;
  color?: string;
}

export function StudioSelect({
  value,
  onChange,
  options,
  placeholder = 'Seleccionar…',
  searchable,
  ariaLabel,
  className = '',
  buttonClassName = '',
  align = 'left',
  zIndex = 130,
}: {
  value: string;
  onChange: (value: string) => void;
  options: StudioOption[];
  placeholder?: string;
  searchable?: boolean;
  ariaLabel?: string;
  className?: string;
  buttonClassName?: string;
  align?: 'left' | 'right';
  zIndex?: number;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef<HTMLDivElement | null>(null);
  const current = options.find((option) => option.value === value) ?? null;
  const showSearch = searchable ?? options.length > 4;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((option) => `${option.label} ${option.description ?? ''}`.toLowerCase().includes(q));
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const renderIcon = (icon: React.ReactNode) => {
    if (!icon) return null;
    if (typeof icon === 'string') return <Icon name={icon} size={12} className="shrink-0 opacity-75" />;
    return <span className="grid h-3.5 w-3.5 shrink-0 place-items-center opacity-80">{icon}</span>;
  };

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={buttonClassName || 'flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-left text-[9px] font-black uppercase tracking-widest text-white/70 outline-none transition hover:border-white/25 hover:text-white'}
      >
        <span className="flex min-w-0 items-center gap-2">
          {current ? renderIcon(current.icon) : <Icon name="sort" size={12} className="shrink-0 opacity-60" />}
          <span className="truncate">{current?.label ?? placeholder}</span>
        </span>
        <Icon name="chevronRight" size={10} className={`shrink-0 rotate-90 opacity-50 transition ${open ? '-rotate-90' : ''}`} />
      </button>
      {open && (
        <div
          className={`absolute top-full mt-1.5 w-full min-w-[13rem] overflow-hidden rounded-2xl border border-white/15 bg-[#080b12] p-1.5 shadow-[0_24px_70px_-18px_rgba(0,0,0,0.95)] ${align === 'right' ? 'right-0' : 'left-0'}`}
          style={{ zIndex }}
          role="listbox"
        >
          {showSearch && (
            <label className="mb-1 flex items-center gap-2 rounded-xl border border-white/10 bg-black/45 px-2.5 py-2">
              <Icon name="search" size={11} className="shrink-0 text-white/30" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar…"
                className="min-w-0 flex-1 bg-transparent text-[10px] font-bold text-white outline-none placeholder:text-white/25"
                autoFocus
              />
            </label>
          )}
          <div className="max-h-64 space-y-0.5 overflow-y-auto custom-scrollbar">
            {filtered.length === 0 ? (
              <p className="px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-white/30">Sin resultados</p>
            ) : filtered.map((option) => {
              const active = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => { onChange(option.value); setOpen(false); }}
                  className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[10px] font-bold transition ${active ? 'bg-neon-cyan/15 text-neon-cyan' : 'text-white/65 hover:bg-white/[0.06] hover:text-white'}`}
                >
                  {renderIcon(option.icon)}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate" style={option.color ? { color: option.color } : undefined}>{option.label}</span>
                    {option.description && <span className="block truncate text-[8px] font-bold uppercase tracking-widest text-white/30">{option.description}</span>}
                  </span>
                  {active && <Icon name="check" size={11} className="shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
