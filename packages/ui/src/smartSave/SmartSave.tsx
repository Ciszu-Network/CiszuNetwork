'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type SmartSaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

export interface SmartSaveOptions<T> {
  initial: T;
  /** Cambia cuando debas reiniciar el borrador (p. ej. id de usuario o apertura del modal). */
  resetToken?: string;
  save: (value: T) => Promise<void>;
  storageKey: string;
  autoSaveDefault?: boolean;
  debounceMs?: number;
  onSaved?: (value: T) => void | Promise<void>;
}

export interface SmartSaveState<T> {
  value: T;
  baseline: T;
  dirty: boolean;
  changedKeys: string[];
  status: SmartSaveStatus;
  error: string;
  autoSave: boolean;
  canUndo: boolean;
  canRedo: boolean;
  history: T[];
  future: T[];
  savesTotal: number;
  savesSession: number;
  lastSavedAt: number | null;
  update: (updater: T | Partial<T> | ((prev: T) => T)) => void;
  set: (updater: T | Partial<T> | ((prev: T) => T)) => void;
  saveNow: () => Promise<boolean>;
  discard: () => void;
  undo: () => void;
  redo: () => void;
  setAutoSave: (value: boolean) => void;
  reset: (next?: T) => void;
}

function readStoredBool(key: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === '1') return true;
    if (raw === '0') return false;
  } catch {
    /* storage no disponible */
  }
  return fallback;
}

function same(a: unknown, b: unknown): boolean {
  try {
    return JSON.stringify(a) === JSON.stringify(b);
  } catch {
    return a === b;
  }
}

export function useSmartSave<T extends object>(options: SmartSaveOptions<T>): SmartSaveState<T> {
  const { initial, resetToken = 'default', save, storageKey, autoSaveDefault = true, debounceMs = 1500, onSaved } = options;
  const [value, setValueState] = useState<T>(initial);
  const [baseline, setBaseline] = useState<T>(initial);
  const [history, setHistory] = useState<T[]>([]);
  const [future, setFuture] = useState<T[]>([]);
  const [status, setStatus] = useState<SmartSaveStatus>('idle');
  const [error, setError] = useState('');
  const [autoSave, setAutoSaveState] = useState<boolean>(autoSaveDefault);
  const [savesTotal, setSavesTotal] = useState(0);
  const [savesSession, setSavesSession] = useState(0);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const valueRef = useRef<T>(initial);
  const baselineRef = useRef<T>(initial);
  const saveRef = useRef(save);
  const onSavedRef = useRef(onSaved);
  const mountedRef = useRef(true);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  saveRef.current = save;
  onSavedRef.current = onSaved;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (savedTimer.current) clearTimeout(savedTimer.current);
    };
  }, []);

  useEffect(() => {
    setAutoSaveState(readStoredBool(`${storageKey}:autosave`, autoSaveDefault));
    try {
      setSavesTotal(Number(window.localStorage.getItem(`${storageKey}:saves-total`) ?? '0') || 0);
      setSavesSession(Number(window.sessionStorage.getItem(`${storageKey}:saves-session`) ?? '0') || 0);
    } catch {
      /* sin storage */
    }
  }, [autoSaveDefault, storageKey]);

  useEffect(() => {
    valueRef.current = initial;
    baselineRef.current = initial;
    setValueState(initial);
    setBaseline(initial);
    setHistory([]);
    setFuture([]);
    setStatus('idle');
    setError('');
    // Solo reinicia cuando cambia el token (carga inicial / apertura modal).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetToken]);

  const dirty = useMemo(() => !same(value, baseline), [value, baseline]);

  const changedKeys = useMemo(() => {
    if (!dirty) return [];
    const valueRecord = value as Record<string, unknown>;
    const baselineRecord = baseline as Record<string, unknown>;
    const keys = new Set<string>([...Object.keys(valueRecord), ...Object.keys(baselineRecord)]);
    return Array.from(keys).filter((key) => !same(valueRecord[key], baselineRecord[key]));
  }, [baseline, dirty, value]);

  const update = useCallback((updater: T | Partial<T> | ((prev: T) => T)) => {
    const prev = valueRef.current;
    const next =
      typeof updater === 'function'
        ? (updater as (prev: T) => T)(prev)
        : ({ ...prev, ...(updater as Partial<T>) } as T);
    if (same(prev, next)) return;
    valueRef.current = next;
    setValueState(next);
    setHistory((list) => [...list.slice(-29), prev]);
    setFuture([]);
    setStatus((current) => (current === 'saving' ? current : 'dirty'));
    setError('');
  }, []);

  const discard = useCallback(() => {
    const base = baselineRef.current;
    valueRef.current = base;
    setValueState(base);
    setHistory([]);
    setFuture([]);
    setStatus('idle');
    setError('');
  }, []);

  const undo = useCallback(() => {
    setHistory((list) => {
      if (list.length === 0) return list;
      const previous = list[list.length - 1];
      const current = valueRef.current;
      valueRef.current = previous;
      setValueState(previous);
      setFuture((stack) => [...stack.slice(-29), current]);
      return list.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setFuture((list) => {
      if (list.length === 0) return list;
      const next = list[list.length - 1];
      const current = valueRef.current;
      valueRef.current = next;
      setValueState(next);
      setHistory((stack) => [...stack.slice(-29), current]);
      return list.slice(0, -1);
    });
  }, []);

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (savingRef.current) return false;
    if (same(valueRef.current, baselineRef.current)) return true;
    savingRef.current = true;
    setStatus('saving');
    setError('');
    const snapshot = valueRef.current;
    try {
      await saveRef.current(snapshot);
      if (!mountedRef.current) return true;
      baselineRef.current = snapshot;
      setBaseline(snapshot);
      setStatus('saved');
      setLastSavedAt(Date.now());
      setSavesTotal((count) => {
        const next = count + 1;
        try { window.localStorage.setItem(`${storageKey}:saves-total`, String(next)); } catch { /* sin storage */ }
        return next;
      });
      setSavesSession((count) => {
        const next = count + 1;
        try { window.sessionStorage.setItem(`${storageKey}:saves-session`, String(next)); } catch { /* sin storage */ }
        return next;
      });
      await onSavedRef.current?.(snapshot);
      if (savedTimer.current) clearTimeout(savedTimer.current);
      savedTimer.current = setTimeout(() => {
        if (mountedRef.current) setStatus('idle');
      }, 1400);
      return true;
    } catch (cause) {
      if (mountedRef.current) {
        setStatus('error');
        setError(cause instanceof Error ? cause.message : 'No se pudo guardar.');
      }
      return false;
    } finally {
      savingRef.current = false;
    }
  }, [storageKey]);

  const setAutoSave = useCallback((next: boolean) => {
    setAutoSaveState(next);
    try {
      window.localStorage.setItem(`${storageKey}:autosave`, next ? '1' : '0');
    } catch {
      /* sin storage */
    }
  }, [storageKey]);

  useEffect(() => {
    if (!autoSave || !dirty || status === 'saving' || status === 'error') return;
    const timer = setTimeout(() => {
      void saveNow();
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [autoSave, baseline, debounceMs, dirty, saveNow, status, value]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  return {
    value,
    baseline,
    dirty,
    changedKeys,
    status,
    error,
    autoSave,
    canUndo: history.length > 0,
    canRedo: future.length > 0,
    history,
    future,
    savesTotal,
    savesSession,
    lastSavedAt,
    update,
    set: update,
    saveNow,
    discard,
    undo,
    redo,
    setAutoSave,
    reset: discard,
  };
}

export interface SmartSaveDockProps<T extends object> {
  state: SmartSaveState<T>;
  /** Texto opcional para el contexto (p. ej. nombre de la sección). */
  label?: string;
  saveLabel?: string;
  undoLabel?: string;
  redoLabel?: string;
  discardLabel?: string;
  autoSaveLabel?: string;
  dirtyLabel?: string;
  savingLabel?: string;
  savedLabel?: string;
  errorLabel?: string;
  className?: string;
}

/**
 * Barra de seguimiento inteligente: estado, historial (undo/redo), autoguardado,
 * guardar y descartar. Reutiliza el patrón del dashboard de CiszuBot para la
 * configuración de cuenta y del perfil.
 */
export function SmartSaveDock<T extends object>({
  state,
  label,
  saveLabel = 'Guardar cambios',
  undoLabel = 'Deshacer',
  redoLabel = 'Rehacer',
  discardLabel = 'Descartar',
  autoSaveLabel = 'Autoguardado',
  dirtyLabel = 'Cambios sin guardar',
  savingLabel = 'Guardando…',
  savedLabel = 'Guardado',
  errorLabel = 'No se pudo guardar',
  className = '',
}: SmartSaveDockProps<T>) {
  const { dirty, status, changedKeys, autoSave, canUndo, canRedo, savesSession, savesTotal, error } = state;
  if (!dirty && status === 'idle') return null;
  const tone =
    status === 'error'
      ? 'border-rose-400/45 bg-rose-950/70'
      : status === 'saved'
        ? 'border-emerald-400/45 bg-emerald-950/60'
        : status === 'saving'
          ? 'border-cyan-400/45 bg-cyan-950/60'
          : 'border-amber-400/45 bg-[#140f05]/90';
  const statusText =
    status === 'saving'
      ? savingLabel
      : status === 'saved'
        ? savedLabel
        : status === 'error'
          ? error || errorLabel
          : dirtyLabel;
  return (
    <div className={`fixed bottom-4 left-1/2 z-[210] w-[min(96vw,54rem)] -translate-x-1/2 ${className}`}>
      <div className={`flex flex-wrap items-center gap-2 rounded-2xl border px-3 py-2 text-white shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)] backdrop-blur-xl ${tone}`}>
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${
            status === 'error' ? 'border-rose-400/40 bg-rose-400/10 text-rose-300'
              : status === 'saved' ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                : status === 'saving' ? 'border-cyan-400/40 bg-cyan-400/10 text-cyan-300'
                  : 'border-amber-400/40 bg-amber-400/10 text-amber-300'
          }`}>
            {status === 'saving' ? (
              <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.4} className="animate-spin"><path d="M21 12a9 9 0 1 1-6.2-8.56" strokeLinecap="round" /></svg>
            ) : status === 'saved' ? (
              <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            ) : status === 'error' ? (
              <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.6 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0z" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[10px] font-black uppercase tracking-widest">{statusText}</p>
            <p className="truncate text-[8px] font-bold uppercase tracking-widest text-white/40">
              {label ? `${label} · ` : ''}
              {changedKeys.length > 0 ? `${changedKeys.length} campo(s): ${changedKeys.slice(0, 3).join(', ')}${changedKeys.length > 3 ? '…' : ''}` : `${savesSession} guardado(s) en sesión · ${savesTotal} total`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5" title={`Historial: ${state.history.length} paso(s)`}>
          <button
            type="button"
            onClick={state.undo}
            disabled={!canUndo || status === 'saving'}
            title={undoLabel}
            aria-label={undoLabel}
            className="grid h-8 w-8 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/60 transition hover:text-white disabled:opacity-30"
          >
            <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>
          </button>
          <button
            type="button"
            onClick={state.redo}
            disabled={!canRedo || status === 'saving'}
            title={redoLabel}
            aria-label={redoLabel}
            className="grid h-8 w-8 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/60 transition hover:text-white disabled:opacity-30"
          >
            <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></svg>
          </button>
          <span className="hidden items-center gap-1 sm:flex" title="Historial de cambios">
            {Array.from({ length: Math.min(5, Math.max(1, state.history.length + 1)) }).map((_, index) => (
              <span key={index} className={`h-1.5 w-1.5 rounded-full ${index < state.history.length ? 'bg-cyan-300' : 'bg-white/15'}`} />
            ))}
          </span>
        </div>

        <label className="hidden cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-black/30 px-2.5 py-1.5 md:flex" title={autoSaveLabel}>
          <input
            type="checkbox"
            checked={autoSave}
            onChange={(event) => state.setAutoSave(event.target.checked)}
            className="h-3.5 w-3.5 accent-cyan-400"
          />
          <span className="text-[8px] font-black uppercase tracking-widest text-white/55">{autoSaveLabel}</span>
        </label>

        <button
          type="button"
          onClick={state.discard}
          disabled={status === 'saving'}
          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/55 transition hover:text-white disabled:opacity-40"
        >
          {discardLabel}
        </button>
        <button
          type="button"
          onClick={() => void state.saveNow()}
          disabled={status === 'saving' || !dirty}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 px-3.5 py-2 text-[8px] font-black uppercase tracking-widest text-black shadow-[0_12px_28px_-14px_rgba(34,211,238,0.9)] transition hover:scale-[1.02] disabled:opacity-40"
        >
          <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><path d="M7 3v6h8V3M7 21v-7h10v7" /></svg>
          {status === 'saving' ? savingLabel : saveLabel}
        </button>
      </div>
    </div>
  );
}

export interface SmartSaveGuardModalProps {
  open: boolean;
  title?: string;
  description?: string;
  onStay: () => void;
  onDiscard: () => void;
  onSave: () => void;
  saving?: boolean;
}

export function SmartSaveGuardModal({
  open,
  title = 'Tienes cambios sin guardar',
  description = 'Si cambias de opción ahora, tus cambios pendientes se perderán. ¿Qué quieres hacer?',
  onStay,
  onDiscard,
  onSave,
  saving = false,
}: SmartSaveGuardModalProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[230] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-md rounded-3xl border border-amber-400/35 bg-[#0c0a14] p-6 text-white shadow-2xl">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-amber-400/40 bg-amber-400/15 text-amber-300">
            <svg viewBox="0 0 24 24" width={19} height={19} fill="none" stroke="currentColor" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.6 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0z" /></svg>
          </span>
          <div>
            <h3 className="font-header text-lg font-black uppercase italic tracking-tight">{title}</h3>
            <p className="mt-1.5 text-[11px] leading-relaxed text-white/55">{description}</p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onStay} className="rounded-xl border border-white/10 px-3.5 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/55 hover:text-white">
            Seguir aquí
          </button>
          <button type="button" onClick={onDiscard} className="rounded-xl border border-rose-400/35 bg-rose-400/10 px-3.5 py-2.5 text-[9px] font-black uppercase tracking-widest text-rose-200 hover:bg-rose-400/20">
            Descartar
          </button>
          <button type="button" onClick={onSave} disabled={saving} className="rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-black disabled:opacity-40">
            {saving ? 'Guardando…' : 'Guardar y continuar'}
          </button>
        </div>
      </div>
    </div>
  );
}
