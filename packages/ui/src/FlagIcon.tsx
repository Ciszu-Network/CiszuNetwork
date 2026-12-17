import React from 'react';
import { Icon } from './Icon';

/**
 * Componente genérico para mostrar banderas desde el sistema de iconos unificado.
 * @param code Código del país (ISO 3166-1 alpha-2) en minúsculas (ej: 've', 'es', 'ar').
 */
/** Bandera asociada a cada moneda soportada en planes Premium. */
export const CURRENCY_FLAG: Record<string, string> = {
  USD: 'us',
  EUR: 'eu',
  GBP: 'gb',
  VES: 've',
  MXN: 'mx',
  COP: 'co',
  ARS: 'ar',
  BRL: 'br',
};

export function currencyFlag(code: string): string {
  return CURRENCY_FLAG[code.toUpperCase()] ?? 'us';
}

export function FlagIcon({ code, className = 'w-6 h-6' }: { code: string; className?: string }) {
  const safeCode = /^[a-z]{2}$/.test(code) ? code : 'xx';
  if (safeCode === 'xx') return null;
  return (
    <span className={`${className} flex-shrink-0 relative overflow-hidden rounded-sm inline-block`}>
      <Icon name={safeCode} style="flag" size={24} height={16} className="w-full h-full" />
    </span>
  );
}

export default FlagIcon;