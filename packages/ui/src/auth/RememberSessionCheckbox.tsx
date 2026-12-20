'use client';

import { useEffect, useState } from 'react';
import CiszuCheckbox from './CiszuCheckbox';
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
    <CiszuCheckbox
      site={site}
      checked={checked}
      onChange={(event) => {
        const next = event.target.checked;
        setChecked(next);
        setRememberEnabled(site, next);
        onChange?.(next);
      }}
      label={label}
      className={className}
      labelClassName="text-[10px] font-bold text-gray-500"
    />
  );
}
