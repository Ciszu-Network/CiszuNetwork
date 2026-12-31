'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { preserveEmbedUrl } from '../launcherEntry';

export type SmartSaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

export interface SmartSaveOptions<T> {
  initial: T;
  /** Cambia cuando debas reiniciar el borrador (p. ej. id de usuario o apertura del modal). */
  resetToken?: string;
  save: (value: T, baseline: T) => Promise<void>;
  storageKey: string;
  autoSaveDefault?: boolean;
  debounceMs?: number;
  onSaved?: (value: T) => void | Promise<void>;
  /** Identificador opcional para el aviso de cambios pendientes. */
  guardLabel?: string;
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
  /** Reinicia con `next` (o descarta al baseline si se omite). */
  reset: (next?: T) => void;
  /** Sincroniza un cambio ya persistido por una acción directa (p. ej. subir avatar) sin perder el borrador. */
  syncServer: (patch: Partial<T>) => void;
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

// ─────────────────────────────────────────────────────────────────────────────
// Coordinación de guardias para cambios sin guardar (SettingsDashboard, etc.)
// ─────────────────────────────────────────────────────────────────────────────

interface SmartSaveGuardEntry {
  id: symbol;
  label?: string;
  isDirty: () => boolean;
  save: () => Promise<boolean>;
  discard: () => void;
}

interface SmartSaveLeaveContextValue {
  register: (entry: SmartSaveGuardEntry) => () => void;
  requestLeave: (action: () => void, options?: { title?: string; description?: string }) => void;
}

const SmartSaveLeaveContext = createContext<SmartSaveLeaveContextValue | null>(null);

export interface SmartSaveGuardProviderProps {
  children: ReactNode;
  title?: string;
  description?: string;
}

/**
 * Coordina todos los `useSmartSave` montados en su interior: antes de cambiar de
 * pestaña, cerrar sesión o navegar a otra página con cambios pendientes muestra
 * un modal con Seguir aquí / Descartar / Guardar y continuar.
 */
export function SmartSaveGuardProvider({ children, title, description }: SmartSaveGuardProviderProps) {
  const entriesRef = useRef(new Map<symbol, SmartSaveGuardEntry>());
  const pendingRef = useRef<{ action: () => void; title?: string; description?: string } | null>(null);
  const [pending, setPending] = useState<{ action: () => void; title?: string; description?: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const register = useCallback((entry: SmartSaveGuardEntry) => {
    entriesRef.current.set(entry.id, entry);
    return () => {
      entriesRef.current.delete(entry.id);
    };
  }, []);

  const requestLeave = useCallback((action: () => void, options?: { title?: string; description?: string }) => {
    if (pendingRef.current) return;
    const dirty = Array.from(entriesRef.current.values()).filter((entry) => entry.isDirty());
    if (dirty.length === 0) {
      action();
      return;
    }
    const next = { action, title: options?.title, description: options?.description };
    pendingRef.current = next;
    setError('');
    setPending(next);
  }, []);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as Element | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;
      if (anchor.dataset.smartSaveIgnore === 'true') return;
      const href = anchor.getAttribute('href') ?? '';
      if (!href || href.startsWith('#')) return;
      let url: URL;
      try {
        url = new URL(href, window.location.href);
      } catch {
        return;
      }
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      const dirty = Array.from(entriesRef.current.values()).some((entry) => entry.isDirty());
      if (!dirty) return;
      event.preventDefault();
      event.stopPropagation();
      requestLeave(() => {
        window.location.assign(preserveEmbedUrl(url));
      });
    };
    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, [requestLeave]);

  const stay = useCallback(() => {
    if (saving) return;
    pendingRef.current = null;
    setPending(null);
    setError('');
  }, [saving]);

  const discardAndLeave = useCallback(() => {
    const next = pendingRef.current;
    if (!next) return;
    for (const entry of Array.from(entriesRef.current.values())) {
      if (entry.isDirty()) entry.discard();
    }
    pendingRef.current = null;
    setPending(null);
    setError('');
    next.action();
  }, []);

  const saveAndLeave = useCallback(async () => {
    const next = pendingRef.current;
    if (!next || saving) return;
    setSaving(true);
    setError('');
    let failed = false;
    for (const entry of Array.from(entriesRef.current.values())) {
      if (!entry.isDirty()) continue;
      let attempts = 0;
      while (entry.isDirty() && attempts < 3) {
        const ok = await entry.save();
        attempts += 1;
        if (!ok) {
          failed = true;
          break;
        }
      }
      if (failed) break;
      if (entry.isDirty()) {
        failed = true;
        break;
      }
    }
    setSaving(false);
    if (failed) {
      setError('No se pudieron guardar todos los cambios. Revisa el error en la barra de guardado e inténtalo de nuevo.');
      return;
    }
    pendingRef.current = null;
    setPending(null);
    next.action();
  }, [saving]);

  const value = useMemo<SmartSaveLeaveContextValue>(
    () => ({ register, requestLeave }),
    [register, requestLeave],
  );

  return (
    <SmartSaveLeaveContext.Provider value={value}>
      {children}
      <SmartSaveGuardModal
        open={Boolean(pending)}
        title={pending?.title || title}
        description={pending?.description || description}
        error={error}
        saving={saving}
        onStay={stay}
        onDiscard={discardAndLeave}
        onSave={() => void saveAndLeave()}
      />
    </SmartSaveLeaveContext.Provider>
  );
}

export function useSmartSaveLeaveGuard(): (action: () => void, options?: { title?: string; description?: string }) => void {
  const ctx = useContext(SmartSaveLeaveContext);
  return useCallback(
    (action: () => void, options?: { title?: string; description?: string }) => {
      if (ctx) ctx.requestLeave(action, options);
      else action();
    },
    [ctx],
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Hook principal
// ─────────────────────────────────────────────────────────────────────────────

export function useSmartSave<T extends object>(options: SmartSaveOptions<T>): SmartSaveState<T> {
  const {
    initial,
    resetToken = 'default',
    save,
    storageKey,
    autoSaveDefault = true,
    debounceMs = 1500,
    onSaved,
    guardLabel,
  } = options;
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
  const historyRef = useRef<T[]>([]);
  const futureRef = useRef<T[]>([]);
  const saveRef = useRef(save);
  const onSavedRef = useRef(onSaved);
  const mountedRef = useRef(true);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  const savePromiseRef = useRef<Promise<boolean> | null>(null);
  const resetGenerationRef = useRef(0);
  saveRef.current = save;
  onSavedRef.current = onSaved;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (savedTimer.current) clearTimeout(savedTimer.current);
      savedTimer.current = null;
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

  const applyReset = useCallback((next: T) => {
    resetGenerationRef.current += 1;
    if (savedTimer.current) {
      clearTimeout(savedTimer.current);
      savedTimer.current = null;
    }
    valueRef.current = next;
    baselineRef.current = next;
    historyRef.current = [];
    futureRef.current = [];
    setValueState(next);
    setBaseline(next);
    setHistory([]);
    setFuture([]);
    setStatus('idle');
    setError('');
  }, []);

  useEffect(() => {
    // Solo reinicia cuando cambia el token (carga inicial / apertura modal).
    // No debe reaccionar a cambios de `initial` provocados por un guardado.
    applyReset(initial);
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
    const nextHistory = [...historyRef.current.slice(-29), prev];
    historyRef.current = nextHistory;
    futureRef.current = [];
    setValueState(next);
    setHistory(nextHistory);
    setFuture([]);
    const nextDirty = !same(next, baselineRef.current);
    setStatus((current) => (current === 'saving' ? current : nextDirty ? 'dirty' : 'idle'));
    setError('');
  }, []);

  const discard = useCallback(() => {
    applyReset(baselineRef.current);
  }, [applyReset]);

  const reset = useCallback((next?: T) => {
    applyReset(next ?? baselineRef.current);
  }, [applyReset]);

  const syncServer = useCallback((patch: Partial<T>) => {
    const nextBaseline = { ...baselineRef.current, ...patch } as T;
    const nextValue = { ...valueRef.current, ...patch } as T;
    baselineRef.current = nextBaseline;
    valueRef.current = nextValue;
    setBaseline(nextBaseline);
    setValueState(nextValue);
  }, []);

  const undo = useCallback(() => {
    const list = historyRef.current;
    if (list.length === 0) return;
    const previous = list[list.length - 1];
    const current = valueRef.current;
    const nextHistory = list.slice(0, -1);
    const nextFuture = [...futureRef.current.slice(-29), current];
    historyRef.current = nextHistory;
    futureRef.current = nextFuture;
    valueRef.current = previous;
    setValueState(previous);
    setHistory(nextHistory);
    setFuture(nextFuture);
    const nextDirty = !same(previous, baselineRef.current);
    setStatus((currentStatus) => (currentStatus === 'saving' ? currentStatus : nextDirty ? 'dirty' : 'idle'));
    setError('');
  }, []);

  const redo = useCallback(() => {
    const list = futureRef.current;
    if (list.length === 0) return;
    const next = list[list.length - 1];
    const current = valueRef.current;
    const nextFuture = list.slice(0, -1);
    const nextHistory = [...historyRef.current.slice(-29), current];
    futureRef.current = nextFuture;
    historyRef.current = nextHistory;
    valueRef.current = next;
    setValueState(next);
    setHistory(nextHistory);
    setFuture(nextFuture);
    const nextDirty = !same(next, baselineRef.current);
    setStatus((currentStatus) => (currentStatus === 'saving' ? currentStatus : nextDirty ? 'dirty' : 'idle'));
    setError('');
  }, []);

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (savePromiseRef.current) return savePromiseRef.current;
    if (same(valueRef.current, baselineRef.current)) return true;
    savingRef.current = true;
    if (savedTimer.current) {
      clearTimeout(savedTimer.current);
      savedTimer.current = null;
    }
    setStatus('saving');
    setError('');
    const snapshot = valueRef.current;
    const baselineBefore = baselineRef.current;
    const generation = resetGenerationRef.current;
    const task = (async (): Promise<boolean> => {
      try {
        await saveRef.current(snapshot, baselineBefore);
        if (!mountedRef.current || generation !== resetGenerationRef.current) return true;
        baselineRef.current = snapshot;
        setBaseline(snapshot);
        const stillDirty = !same(valueRef.current, snapshot);
        setStatus(stillDirty ? 'dirty' : 'saved');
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
        try {
          await onSavedRef.current?.(snapshot);
        } catch {
          /* el guardado ya fue confirmado; un fallo de UI secundaria no lo invalida */
        }
        if (!stillDirty) {
          if (savedTimer.current) clearTimeout(savedTimer.current);
          savedTimer.current = setTimeout(() => {
            savedTimer.current = null;
            if (mountedRef.current) setStatus((current) => (current === 'saved' ? 'idle' : current));
          }, 1800);
        }
        return true;
      } catch (cause) {
        if (mountedRef.current) {
          setStatus('error');
          setError(cause instanceof Error ? cause.message : 'No se pudo guardar.');
        }
        return false;
      }
    })();
    const wrapped = task.finally(() => {
      savingRef.current = false;
      savePromiseRef.current = null;
    });
    savePromiseRef.current = wrapped;
    return wrapped;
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

  // Registro opcional para el guardia de navegación/pestañas.
  const leaveContext = useContext(SmartSaveLeaveContext);
  const register = leaveContext?.register;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const saveNowRef = useRef(saveNow);
  saveNowRef.current = saveNow;
  const discardRef = useRef(discard);
  discardRef.current = discard;

  useEffect(() => {
    if (!register) return;
    const id = Symbol('smart-save');
    return register({
      id,
      label: guardLabel,
      isDirty: () => dirtyRef.current,
      save: () => saveNowRef.current(),
      discard: () => discardRef.current(),
    });
  }, [guardLabel, register]);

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
    reset,
    syncServer,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Apilado de docks (varios useSmartSave montados a la vez)
// ─────────────────────────────────────────────────────────────────────────────

interface DockEntry {
  id: symbol;
  el: HTMLElement | null;
  notify: (offset: number) => void;
}

const dockEntries: DockEntry[] = [];

function notifyDockLayout(): void {
  let offset = 0;
  for (const entry of [...dockEntries]) {
    entry.notify(offset);
    const height = entry.el?.offsetHeight ?? 0;
    if (height > 0) offset += height + 12;
  }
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
  cleanLabel?: string;
  savingLabel?: string;
  savedLabel?: string;
  errorLabel?: string;
  className?: string;
}

/**
 * Barra de seguimiento inteligente: estado, historial (undo/redo), autoguardado,
 * guardar y descartar. Se renderiza con portal en `document.body` para que
 * ningún ancestro con `transform`, `backdrop-filter` o `overflow: hidden` la
 * recorte o la haga relativa al contenedor; así queda siempre fija al viewport.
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
  cleanLabel = 'Sin cambios pendientes',
  savingLabel = 'Guardando…',
  savedLabel = 'Guardado',
  errorLabel = 'No se pudo guardar',
  className = '',
}: SmartSaveDockProps<T>) {
  const { dirty, status, changedKeys, autoSave, canUndo, canRedo, savesSession, savesTotal, error } = state;
  // Mantiene visible el dock mientras haya redo pendiente (p. ej. tras deshacer hasta el baseline).
  const visible = dirty || status !== 'idle' || canRedo;
  const [mounted, setMounted] = useState(false);
  const dockId = useMemo(() => Symbol('smart-save-dock'), []);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [stackOffset, setStackOffset] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted || !visible) return;
    const entry: DockEntry = { id: dockId, el: cardRef.current, notify: setStackOffset };
    dockEntries.push(entry);
    const sync = () => {
      entry.el = cardRef.current;
      notifyDockLayout();
    };
    sync();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && cardRef.current) {
      observer = new ResizeObserver(sync);
      observer.observe(cardRef.current);
    }
    window.addEventListener('resize', sync);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', sync);
      const index = dockEntries.findIndex((item) => item.id === dockId);
      if (index >= 0) dockEntries.splice(index, 1);
      notifyDockLayout();
    };
  }, [dockId, mounted, visible]);

  if (!mounted || !visible) return null;

  const tone =
    status === 'error'
      ? 'border-rose-400/50 bg-rose-950/95'
      : status === 'saved'
        ? 'border-emerald-400/50 bg-emerald-950/95'
        : status === 'saving'
          ? 'border-cyan-400/50 bg-cyan-950/95'
          : dirty
            ? 'border-amber-400/50 bg-[#140f05]/95'
            : 'border-white/15 bg-[#0a0a14]/95';
  const statusText =
    status === 'saving'
      ? savingLabel
      : status === 'saved'
        ? savedLabel
        : status === 'error'
          ? error || errorLabel
          : dirty
            ? dirtyLabel
            : cleanLabel;

  const dock = (
    <div
      className="pointer-events-none fixed inset-x-0 z-[900] flex justify-center px-3 sm:px-4"
      style={{ bottom: `calc(0.75rem + env(safe-area-inset-bottom, 0px) + ${stackOffset}px)` }}
    >
      <div
        ref={cardRef}
        data-smart-save-dock=""
        aria-live="polite"
        role="status"
        className={`pointer-events-auto flex w-full max-w-[min(96vw,54rem)] flex-wrap items-center gap-2 rounded-2xl border px-3 py-2.5 text-white shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)] backdrop-blur-xl ${tone} ${className}`}
      >
        <div className="flex min-w-0 flex-1 basis-[13rem] items-center gap-2.5">
          <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${
            status === 'error' ? 'border-rose-400/40 bg-rose-400/10 text-rose-300'
              : status === 'saved' ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'
                : status === 'saving' ? 'border-cyan-400/40 bg-cyan-400/10 text-cyan-300'
                  : dirty ? 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                    : 'border-white/15 bg-white/5 text-white/50'
          }`}>
            {status === 'saving' ? (
              <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.4} className="animate-spin"><path d="M21 12a9 9 0 1 1-6.2-8.56" strokeLinecap="round" /></svg>
            ) : status === 'saved' ? (
              <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            ) : status === 'error' ? (
              <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.6 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0z" /></svg>
            ) : dirty ? (
              <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" width={15} height={15} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[10px] font-black uppercase tracking-widest" title={statusText}>{statusText}</p>
            <p className="truncate text-[8px] font-bold uppercase tracking-widest text-white/45">
              {label ? `${label} · ` : ''}
              {changedKeys.length > 0
                ? `${changedKeys.length} campo(s): ${changedKeys.slice(0, 3).join(', ')}${changedKeys.length > 3 ? '…' : ''}`
                : `${savesSession} guardado(s) en sesión · ${savesTotal} total`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={state.undo}
            disabled={!canUndo || status === 'saving'}
            title={undoLabel}
            aria-label={undoLabel}
            className="inline-flex h-8 items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 text-white/65 transition hover:text-white disabled:opacity-30"
          >
            <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></svg>
            <span className="hidden text-[8px] font-black uppercase tracking-widest sm:inline">{undoLabel}</span>
          </button>
          <button
            type="button"
            onClick={state.redo}
            disabled={!canRedo || status === 'saving'}
            title={redoLabel}
            aria-label={redoLabel}
            className="inline-flex h-8 items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 text-white/65 transition hover:text-white disabled:opacity-30"
          >
            <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></svg>
            <span className="hidden text-[8px] font-black uppercase tracking-widest sm:inline">{redoLabel}</span>
          </button>
          <span className="hidden items-center gap-1 xl:flex" title={`Historial: ${state.history.length} paso(s)`}>
            {Array.from({ length: Math.min(5, Math.max(1, state.history.length + 1)) }).map((_, index) => (
              <span key={index} className={`h-1.5 w-1.5 rounded-full ${index < state.history.length ? 'bg-cyan-300' : 'bg-white/15'}`} />
            ))}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-black/30 px-2.5 py-1.5" title={autoSaveLabel}>
            <input
              type="checkbox"
              checked={autoSave}
              onChange={(event) => state.setAutoSave(event.target.checked)}
              className="h-3.5 w-3.5 accent-cyan-400"
              aria-label={autoSaveLabel}
            />
            <span className="hidden text-[8px] font-black uppercase tracking-widest text-white/55 sm:inline">{autoSaveLabel}</span>
          </label>

          <button
            type="button"
            onClick={state.discard}
            disabled={status === 'saving' || !dirty}
            title="Descartar cambios y restaurar el último guardado"
            className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/60 transition hover:text-white disabled:opacity-40"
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
    </div>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(dock, document.body);
}

export interface SmartSaveGuardModalProps {
  open: boolean;
  title?: string;
  description?: string;
  onStay: () => void;
  onDiscard: () => void;
  onSave: () => void;
  saving?: boolean;
  error?: string;
  stayLabel?: string;
  discardLabel?: string;
  saveLabel?: string;
  tone?: 'warning' | 'danger';
}

function PortalModal({
  open,
  children,
  onBackdrop,
  busy = false,
}: {
  open: boolean;
  children: ReactNode;
  onBackdrop: () => void;
  busy?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  useEffect(() => {
    if (!open || !mounted) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault();
        onBackdrop();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, mounted, busy, onBackdrop]);
  if (!open || !mounted || typeof document === 'undefined') return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[1450] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="alertdialog"
      aria-modal="true"
      onClick={() => { if (!busy) onBackdrop(); }}
    >
      {children}
    </div>,
    document.body,
  );
}

export function SmartSaveGuardModal({
  open,
  title = 'Tienes cambios sin guardar',
  description = 'Si cambias de opción ahora, tus cambios pendientes se perderán. ¿Qué quieres hacer?',
  onStay,
  onDiscard,
  onSave,
  saving = false,
  error,
  stayLabel = 'Seguir aquí',
  discardLabel = 'Descartar',
  saveLabel = 'Guardar y continuar',
  tone = 'warning',
}: SmartSaveGuardModalProps) {
  return (
    <PortalModal open={open} onBackdrop={onStay} busy={saving}>
      <div
        className={`max-h-[min(88vh,44rem)] w-full max-w-md overflow-y-auto rounded-3xl border bg-[#0c0a14] p-6 text-white shadow-2xl ${
          tone === 'danger' ? 'border-rose-400/40' : 'border-amber-400/35'
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl border ${
            tone === 'danger' ? 'border-rose-400/40 bg-rose-400/15 text-rose-300' : 'border-amber-400/40 bg-amber-400/15 text-amber-300'
          }`}>
            <svg viewBox="0 0 24 24" width={19} height={19} fill="none" stroke="currentColor" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round"><path d="M12 9v4M12 17h.01" /><path d="M10.3 3.6 2.2 18a2 2 0 0 0 1.7 3h16.2a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0z" /></svg>
          </span>
          <div className="min-w-0">
            <h3 className="font-header text-lg font-black uppercase italic tracking-tight">{title}</h3>
            <p className="mt-1.5 text-[11px] leading-relaxed text-white/55">{description}</p>
          </div>
        </div>
        {error && (
          <p className="mt-4 rounded-xl border border-rose-400/35 bg-rose-400/10 px-3 py-2 text-[10px] font-bold leading-relaxed text-rose-200">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onStay}
            disabled={saving}
            className="rounded-xl border border-white/10 px-3.5 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/55 hover:text-white disabled:opacity-40"
          >
            {stayLabel}
          </button>
          <button
            type="button"
            onClick={onDiscard}
            disabled={saving}
            className="rounded-xl border border-rose-400/35 bg-rose-400/10 px-3.5 py-2.5 text-[9px] font-black uppercase tracking-widest text-rose-200 hover:bg-rose-400/20 disabled:opacity-40"
          >
            {discardLabel}
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-black disabled:opacity-40"
          >
            {saving ? 'Guardando…' : saveLabel}
          </button>
        </div>
      </div>
    </PortalModal>
  );
}

export interface SmartSaveConfirmModalProps {
  open: boolean;
  title: string;
  description?: string;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  confirmDisabled?: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Modal de confirmación reutilizable (portal + z-index alto) para acciones
 * destructivas o incompletas: cerrar sesiones, eliminar recursos, cancelar
 * suscripciones, etc.
 */
export function SmartSaveConfirmModal({
  open,
  title,
  description,
  children,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  danger = false,
  busy = false,
  confirmDisabled = false,
  error,
  onConfirm,
  onCancel,
}: SmartSaveConfirmModalProps) {
  return (
    <PortalModal open={open} onBackdrop={onCancel} busy={busy}>
      <div
        className={`max-h-[min(88vh,44rem)] w-full max-w-md overflow-y-auto rounded-3xl border bg-[#0c0a14] p-6 text-white shadow-2xl ${
          danger ? 'border-rose-400/40' : 'border-white/15'
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        <h3 className="font-header text-lg font-black uppercase italic tracking-tight">{title}</h3>
        {description && <p className="mt-2 text-[11px] leading-relaxed text-white/55">{description}</p>}
        {children && <div className="mt-4">{children}</div>}
        {error && (
          <p className="mt-3 rounded-xl border border-rose-400/35 bg-rose-400/10 px-3 py-2 text-[10px] font-bold leading-relaxed text-rose-200">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-xl border border-white/10 px-3.5 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white disabled:opacity-40"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy || confirmDisabled}
            className={`rounded-xl border px-4 py-2.5 text-[9px] font-black uppercase tracking-widest disabled:opacity-40 ${
              danger
                ? 'border-rose-400/50 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30'
                : 'border-cyan-300/40 bg-gradient-to-r from-cyan-400 to-fuchsia-500 text-black hover:scale-[1.02]'
            }`}
          >
            {busy ? 'Procesando…' : confirmLabel}
          </button>
        </div>
      </div>
    </PortalModal>
  );
}
