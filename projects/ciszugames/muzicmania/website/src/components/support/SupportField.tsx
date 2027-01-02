'use client';

import React from 'react';
import { Icon } from '@ciszu/ui';

export const inputClass =
  'w-full rounded-2xl border border-white/10 bg-black/60 px-5 py-3.5 text-sm font-bold text-white outline-none transition-all placeholder:text-gray-700 focus:border-neon-cyan/50';

export function RequiredMark() {
  return <span className="ml-1 text-neon-pink" aria-hidden>*</span>;
}

export function Hint({ text }: { text: string }) {
  return (
    <span className="group relative ml-1 inline-flex align-middle">
      <span
        tabIndex={0}
        role="button"
        aria-label={`Ayuda: ${text}`}
        className="inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-white/25 text-[8px] font-black text-white/50 outline-none transition-colors hover:border-neon-cyan hover:text-neon-cyan focus:border-neon-cyan focus:text-neon-cyan"
      >
        ?
      </span>
      <span className="pointer-events-none absolute bottom-full left-1/2 z-[120] mb-2 w-56 -translate-x-1/2 rounded-xl border border-white/15 bg-[#08080f] px-3 py-2 text-[9px] font-bold normal-case leading-relaxed tracking-normal text-white/80 opacity-0 shadow-2xl transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        {text}
      </span>
    </span>
  );
}

export function FieldLabel({
  children,
  required = false,
  hint,
  icon,
}: {
  children: React.ReactNode;
  required?: boolean;
  hint?: string;
  icon?: string;
}) {
  return (
    <label className="ml-2 flex items-center text-[9px] font-black uppercase tracking-widest text-gray-400">
      {icon && (
        <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-md border border-white/10 bg-white/[0.04] text-neon-cyan">
          <Icon name={icon} size={11} />
        </span>
      )}
      <span>{children}</span>
      {required && <RequiredMark />}
      {hint && <Hint text={hint} />}
    </label>
  );
}

export function FormField({
  label,
  required,
  hint,
  children,
  className = '',
  icon,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
  className?: string;
  icon?: string;
}) {
  return (
    <div className={`space-y-2 ${className}`}>
      <FieldLabel required={required} hint={hint} icon={icon}>{label}</FieldLabel>
      {children}
    </div>
  );
}
