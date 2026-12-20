'use client';

import React, { useState } from 'react';

/**
 * CiszuCheckbox — casilla/radio compartida con el acento visual de cada web.
 *
 * Usa un input nativo (accesible, teclado y formularios) visualmente oculto y
 * pinta la casilla con el degradado de marca del website. El estado checked es
 * controlado o no controlado, igual que un input normal.
 */
export interface CiszuCheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'className'> {
  type?: 'checkbox' | 'radio';
  /** Website del ecosistema (`ciszunetwork`, `ciszukoantony`, `ciszubot`, `muzicmania`). */
  site?: string;
  label?: React.ReactNode;
  description?: React.ReactNode;
  /** Alineación vertical de la casilla respecto al texto. */
  align?: 'center' | 'start';
  className?: string;
  labelClassName?: string;
  boxClassName?: string;
}

export interface CheckboxTheme {
  from: string;
  to: string;
  border: string;
  glow: string;
}

const DEFAULT_THEME: CheckboxTheme = {
  from: '#22d3ee',
  to: '#a855f7',
  border: '#22d3ee',
  glow: 'rgba(34,211,238,0.45)',
};

export const SITE_CHECKBOX_THEMES: Record<string, CheckboxTheme> = {
  ciszunetwork: {
    from: '#68cfff',
    to: '#ff33cc',
    border: '#68cfff',
    glow: 'rgba(104,207,255,0.5)',
  },
  ciszu: {
    from: '#68cfff',
    to: '#ff33cc',
    border: '#68cfff',
    glow: 'rgba(104,207,255,0.5)',
  },
  ciszukoantony: {
    from: '#5a82e8',
    to: '#4800ff',
    border: '#7c9cff',
    glow: 'rgba(90,130,232,0.5)',
  },
  ciszubot: {
    from: '#00d4ff',
    to: '#a855f7',
    border: '#22d3ee',
    glow: 'rgba(0,212,255,0.45)',
  },
  muzicmania: {
    from: '#ff33cc',
    to: '#00f0ff',
    border: '#ff33cc',
    glow: 'rgba(255,51,204,0.5)',
  },
};

function themeFor(site?: string): CheckboxTheme {
  return (site && SITE_CHECKBOX_THEMES[site.toLowerCase()]) || DEFAULT_THEME;
}

export default function CiszuCheckbox({
  type = 'checkbox',
  site,
  label,
  description,
  align = 'center',
  className = '',
  labelClassName = '',
  boxClassName = '',
  checked,
  defaultChecked,
  onChange,
  disabled,
  ...inputProps
}: CiszuCheckboxProps) {
  const isControlled = checked !== undefined;
  const [uncontrolled, setUncontrolled] = useState(Boolean(defaultChecked));
  const isChecked = isControlled ? Boolean(checked) : uncontrolled;
  const theme = themeFor(site);
  const radius = type === 'radio' ? 'rounded-full' : 'rounded-[7px]';

  return (
    <label
      className={`inline-flex select-none gap-3 ${
        align === 'start' ? 'items-start' : 'items-center'
      } ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${className}`}
      data-site={site}
    >
      <input
        {...inputProps}
        type={type}
        checked={isControlled ? Boolean(checked) : undefined}
        defaultChecked={isControlled ? undefined : defaultChecked}
        disabled={disabled}
        className="peer sr-only"
        onChange={(event) => {
          if (!isControlled) setUncontrolled(event.target.checked);
          onChange?.(event);
        }}
      />
      <span
        aria-hidden="true"
        className={`relative flex h-[18px] w-[18px] shrink-0 items-center justify-center border-2 transition-all duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-white/70 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-transparent ${radius} ${
          align === 'start' ? 'mt-0.5' : ''
        } ${boxClassName}`}
        style={
          isChecked
            ? {
                backgroundImage: `linear-gradient(135deg, ${theme.from}, ${theme.to})`,
                borderColor: theme.border,
                boxShadow: `0 0 12px ${theme.glow}`,
              }
            : {
                backgroundColor: 'var(--surface, #111118)',
                borderColor: 'var(--border, rgba(255,255,255,0.22))',
              }
        }
      >
        {type === 'radio' ? (
          <span
            className={`h-2 w-2 rounded-full bg-white transition-all duration-150 ${
              isChecked ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
            }`}
          />
        ) : (
          <svg
            viewBox="0 0 24 24"
            className={`h-3 w-3 text-white transition-all duration-150 ${
              isChecked ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
            }`}
            fill="none"
            stroke="currentColor"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </span>
      {(label !== undefined && label !== null) || description ? (
        <span className={`min-w-0 ${labelClassName}`}>
          {label}
          {description ? <span className="mt-0.5 block text-[10px] font-medium opacity-70">{description}</span> : null}
        </span>
      ) : null}
    </label>
  );
}
