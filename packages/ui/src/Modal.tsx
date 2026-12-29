'use client';

import type { FC, ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useOverlayPortalTarget } from './overlayRoot';

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  trigger?: ReactNode;
  /** Ancho del panel: `md` (por defecto) o `lg` para contenido con pasos. */
  size?: 'md' | 'lg';
  className?: string;
}

const SIZE_CLASS: Record<NonNullable<ModalProps['size']>, string> = {
  md: 'max-w-md',
  lg: 'max-w-2xl',
};

/**
 * Modal accesible construido sobre Radix Dialog (focus trap, ESC, aria).
 * Estilo base oscuro neon, personalizable vía className.
 */
export const Modal: FC<ModalProps> = ({
  open,
  onOpenChange,
  title,
  description,
  children,
  trigger,
  size = 'md',
  className = '',
}) => {
  const portalTarget = useOverlayPortalTarget();
  const container = typeof HTMLElement !== 'undefined' && portalTarget instanceof HTMLElement ? portalTarget : undefined;
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      {trigger ? <Dialog.Trigger asChild>{trigger}</Dialog.Trigger> : null}
      <Dialog.Portal container={container}>
        <Dialog.Overlay
          style={{ zIndex: 900 }}
          className="fixed inset-0 z-[900] bg-black/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in"
        />
        <Dialog.Content
          style={{ zIndex: 900 }}
          className={`fixed left-1/2 top-1/2 z-[900] w-[92vw] ${SIZE_CLASS[size]} -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/10 bg-[#0a0a0f] p-6 shadow-2xl shadow-neon-blue/20 outline-none ${className}`}
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-header text-lg font-bold text-white">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-1 text-sm text-gray-400">{description}</Dialog.Description>
              ) : null}
            </div>
            <Dialog.Close asChild>
              <button
                aria-label="Cerrar"
                className="rounded-lg border border-white/10 p-1.5 text-gray-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2}>
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default Modal;