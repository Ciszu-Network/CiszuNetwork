'use client';

/* ------------------------------------------------------------------ *
 * Toast — sistema de notificación unificado (compartido entre las 4 webs).
 *
 * Reemplaza los sistemas divergentes de cada web (píldoras inline con
 * posición/estilo distinto, toasts "antiguos" abajo-derecha, etc.) por un
 * único ToastProvider con stack centrado inferior y colores por tipo.
 *
 * Uso:
 *   <ToastProvider>
 *     <App />
 *   </ToastProvider>
 *
 *   const { toast } = useToast();
 *   toast('Mensaje');                      // info (cyan)
 *   toast('Listo', 'success');             // verde
 *   toast('Ojo', 'warning');               // ámbar
 *   toast('Error', 'error');               // rojo
 *
 * El stack vive en `fixed bottom-10` centrado con z-[1000], por debajo del
 * GlobalAdvisor (bottom-14, z-[1100]) para no pisar los anuncios del admin.
 * ------------------------------------------------------------------ */

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { isPlayOverlayTarget, useOverlayPortalTarget } from './overlayRoot';

export type ToastType = 'info' | 'success' | 'warning' | 'error';

export interface ToastData {
  id: number;
  message: string;
  type: ToastType;
}

export interface ToastContextValue {
  /** Muestra un toast. `type` default 'info' (cyan). */
  toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TYPE_STYLES: Record<ToastType, { color: string; border: string; shadow: string }> = {
  info: { color: '#3b82f6', border: 'rgba(59,130,246,0.45)', shadow: 'rgba(59,130,246,0.35)' },
  success: { color: '#22c55e', border: 'rgba(34,197,94,0.45)', shadow: 'rgba(34,197,94,0.35)' },
  warning: { color: '#f59e0b', border: 'rgba(245,158,11,0.5)', shadow: 'rgba(245,158,11,0.35)' },
  error: { color: '#ef4444', border: 'rgba(239,68,68,0.5)', shadow: 'rgba(239,68,68,0.35)' },
};

export interface ToastProviderProps {
  children: React.ReactNode;
  /** Duración visible en ms (default 3500). */
  duration?: number;
  /** Máximo de toasts apilados visibles a la vez (default 3). */
  max?: number;
  /** Clases extra para el viewport (stack centrado inferior). */
  viewportClassName?: string;
}

export function ToastProvider({
  children,
  duration = 3500,
  max = 3,
  viewportClassName = '',
}: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastData[]>([]);
  const idRef = useRef(0);
  const portalTarget = useOverlayPortalTarget();
  const inPlayTree = isPlayOverlayTarget(portalTarget);

  const toast = useCallback(
    (message: string, type: ToastType = 'info') => {
      const id = ++idRef.current;
      setToasts((prev) => {
        const next = [...prev, { id, message, type }];
        return next.length > max ? next.slice(next.length - max) : next;
      });
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    },
    [duration, max],
  );

  const value = useMemo<ToastContextValue>(() => ({ toast }), [toast]);

  const stack = (
    <div
      aria-live="polite"
      {...(inPlayTree ? { 'data-ciszu-play-toast': '1' } : { 'data-ciszu-float': 'toast' })}
      className={`fixed bottom-24 sm:bottom-10 left-1/2 z-[1000] flex -translate-x-1/2 flex-col items-center gap-2 px-2 pointer-events-none ${viewportClassName}`}
    >
      {toasts.map((t) => {
        const style = TYPE_STYLES[t.type];
        return (
          <div
            key={t.id}
            className="animate-fade-in-up pointer-events-auto flex max-w-[94vw] items-start sm:items-center gap-2.5 sm:gap-3 rounded-2xl sm:rounded-full border bg-[#05050a]/95 px-4 py-2.5 shadow-[0_4px_30px_rgba(0,0,0,0.4)] backdrop-blur-md sm:px-6 sm:py-3"
            style={{ borderColor: style.border, boxShadow: `0 4px 30px ${style.shadow}` }}
          >
            <span
              className="h-2 w-2 shrink-0 animate-pulse rounded-full"
              style={{ background: style.color }}
            />
            <span
              className="text-[10px] font-bold uppercase tracking-wider sm:tracking-widest sm:text-xs [overflow-wrap:anywhere]"
              style={{ color: style.color }}
            >
              {t.message}
            </span>
            <button
              type="button"
              aria-label="Cerrar aviso"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="ml-1 shrink-0 rounded-full p-1 text-white/50 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        );
      })}
    </div>
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {portalTarget ? createPortal(stack, portalTarget) : stack}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast debe usarse dentro de <ToastProvider>');
  }
  return ctx;
}

/**
 * Variante segura de `useToast`: devuelve `null` si no hay `<ToastProvider>`
 * (tests, islas aisladas) en lugar de lanzar. Para componentes compartidos
 * que deben funcionar con o sin provider.
 */
export function useToastOptional(): ToastContextValue | null {
  return useContext(ToastContext);
}

export default ToastProvider;