'use client';

import React from 'react';
import { cn } from '@/lib/cn';

/**
 * Botón propio de Ciszunetwork con estilos Tailwind explícitos.
 *
 * Reemplaza al Button de HeroUI (cuyo CSS no se cargaba en esta web y dejaba
 * los botones como texto plano). Mantiene la API que usaban los componentes
 * (`onPress`, `isDisabled`, `variant`, `size`, `fullWidth`) para no cambiar
 * cada llamada, pero renderiza un <button> nativo con clases reales.
 */
type Variant = 'primary' | 'outline' | 'secondary' | 'ghost' | 'danger' | 'neon';
type Size = 'sm' | 'md' | 'lg';

export interface AppButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  onPress?: () => void;
  isDisabled?: boolean;
  fullWidth?: boolean;
}

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-gradient-to-r from-brand-light to-brand-accent text-black border border-brand-light/40 shadow-[0_0_20px_rgba(58,107,240,0.35)] hover:brightness-110 hover:scale-[1.01]',
  outline:
    'bg-white/5 border border-white/15 text-white hover:bg-white/10 hover:border-brand-light/60 hover:text-white',
  secondary:
    'bg-white/5 border border-white/10 text-white/85 hover:bg-white/10 hover:text-white',
  ghost: 'bg-transparent text-white/70 hover:bg-white/5 hover:text-white',
  danger: 'bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20',
  neon:
    'bg-gradient-to-r from-neon-cyan via-neon-blue to-neon-purple text-black border border-neon-cyan/40 shadow-[0_0_25px_rgba(0,212,255,0.45)] hover:brightness-110 hover:scale-[1.01]',
};

const SIZES: Record<Size, string> = {
  sm: 'px-3 py-2 text-[11px]',
  md: 'px-4 py-2.5 text-xs',
  lg: 'px-5 py-3.5 text-sm',
};

export function Button({
  variant = 'primary',
  size = 'md',
  onPress,
  onClick,
  isDisabled = false,
  disabled,
  fullWidth = false,
  type = 'button',
  className,
  children,
  ...rest
}: AppButtonProps) {
  return (
    <button
      type={type}
      disabled={isDisabled || disabled}
      onClick={(event) => {
        if (isDisabled || disabled) return;
        onClick?.(event);
        onPress?.();
      }}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl font-header font-black uppercase tracking-widest transition-all duration-200 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50',
        SIZES[size],
        VARIANTS[variant],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export default Button;
