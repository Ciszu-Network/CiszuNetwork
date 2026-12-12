'use client';

import { useEffect, useState } from 'react';
import { getRememberPreference, setRememberEnabled } from './rememberSession';

export interface RememberSessionCheckboxProps {
  /** Identificador del website (p. ej. "muzicmania"). */
  site: string;
  /** Texto visible. */
  label?: string;
  className?: string;
  /** Se dispara al cambiar; útil si el login necesita el valor al enviar. */
  onChange?: (checked: boolean) => void;
}

/**
 * Check opcional de "recordar sesión" para el login (incluido el stage de
 * captcha de OAuth). Sustituye al modal RememberSessionPrompt.
 */
export default function RememberSessionCheckbox({
  site,
  label = 'Recordarme en este dispositivo durante 30 días',
  className = '',
  onChange,
}: RememberSessionCheckboxProps) {
  const [checked, setChecked] = useState(true);

  useEffect(() => {
    const pref = getRememberPreference(site);
    const next = pref !== false;
    setChecked(next);
    // El check nace marcado: si el usuario nunca eligió, persistimos "on"
    // para que el adaptador de Supabase guarde la sesión en localStorage.
    if (pref === null) setRememberEnabled(site, true);
  }, [site]);

  return (
    <label className={`flex items-center gap-2 text-[10px] font-bold text-gray-500 cursor-pointer select-none ${className}`}>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => {
          const next = event.target.checked;
          setChecked(next);
          setRememberEnabled(site, next);
          onChange?.(next);
        }}
        className="h-3.5 w-3.5 accent-cyan-400"
      />
      <span>{label}</span>
    </label>
  );
}
