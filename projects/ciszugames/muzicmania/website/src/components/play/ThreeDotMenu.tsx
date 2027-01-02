'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@ciszu/ui';

export interface MenuAction {
  id: string;
  label: string;
  description?: string;
  icon: string;
  color?: string;
  danger?: boolean;
  disabled?: boolean;
  hidden?: boolean;
  onSelect: () => void | Promise<void>;
}

/** Botón de 3 puntos reutilizable con menú estilizado y accesible. */
export default function ThreeDotMenu({
  actions,
  title = 'Más opciones',
  align = 'right',
  size = 'md',
  stopPropagation = true,
  className = '',
}: {
  actions: MenuAction[];
  title?: string;
  align?: 'left' | 'right';
  size?: 'sm' | 'md';
  stopPropagation?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const [mounted, setMounted] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const menuWidth = 248;
      const estimatedHeight = Math.min(420, actions.filter((action) => !action.hidden).length * 46 + 20);
      const left = align === 'right'
        ? Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.right - menuWidth))
        : Math.max(8, Math.min(window.innerWidth - menuWidth - 8, rect.left));
      const top = rect.bottom + estimatedHeight + 8 > window.innerHeight
        ? Math.max(8, rect.top - estimatedHeight - 6)
        : rect.bottom + 6;
      setPos({ top, left });
    };
    update();
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, align, actions]);

  const visible = actions.filter((action) => !action.hidden);
  if (visible.length === 0) return null;

  const buttonSize = size === 'sm' ? 'h-7 w-7' : 'h-9 w-9';

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={title}
        aria-haspopup="menu"
        aria-expanded={open}
        title={title}
        onClick={(event) => {
          if (stopPropagation) event.stopPropagation();
          setOpen((value) => !value);
        }}
        className={`${buttonSize} inline-flex shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white/55 transition hover:border-white/30 hover:bg-white/10 hover:text-white active:scale-95 ${className}`}
      >
        <svg viewBox="0 0 24 24" width={size === 'sm' ? 13 : 16} height={size === 'sm' ? 13 : 16} fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {open && mounted && createPortal(
        <div
          ref={menuRef}
          role="menu"
          className="fixed z-[280] w-[15rem] overflow-hidden rounded-2xl border border-white/12 bg-[#080b13]/98 p-1.5 shadow-[0_24px_70px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl"
          style={{ top: pos.top, left: pos.left }}
          onClick={(event) => event.stopPropagation()}
        >
          <p className="px-2.5 pb-1 pt-1.5 text-[6px] font-black uppercase tracking-[0.25em] text-white/25">{title}</p>
          <div className="max-h-[24rem] overflow-y-auto custom-scrollbar">
            {visible.map((action) => (
              <button
                key={action.id}
                type="button"
                role="menuitem"
                disabled={action.disabled}
                onClick={() => {
                  setOpen(false);
                  void action.onSelect();
                }}
                className={`flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-35 ${
                  action.danger ? 'text-rose-200 hover:bg-rose-500/15' : 'text-white/70 hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5`} style={action.color ? { color: action.color, borderColor: `${action.color}44`, backgroundColor: `${action.color}14` } : undefined}>
                  <Icon name={action.icon} size={12} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[9px] font-black uppercase tracking-wider">{action.label}</span>
                  {action.description && <span className="mt-0.5 block text-[7px] font-bold normal-case tracking-normal text-white/35">{action.description}</span>}
                </span>
              </button>
            ))}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
