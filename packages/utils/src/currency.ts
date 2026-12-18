/**
 * Monedas y conversión fija del ecosistema.
 *
 * Las tasas son FIJAS (constantes versionadas en código) y se actualizan a
 * partir de la referencia de mercado de open.er-api.com. La misma tasa se usa
 * en la interfaz, en la preferencia de cuenta y en los backends de checkout
 * para que el importe mostrado y el cobrado coincidan exactamente.
 *
 * Base: USD. `rate` = unidades de la moneda local por 1 USD.
 */

export const CURRENCY_RATES_UPDATED_AT = '2026-12-17';
export const CURRENCY_RATES_SOURCE = 'open.er-api.com';

export const CURRENCIES = [
  { code: 'USD', symbol: '$', label: 'Dólar estadounidense', rate: 1 },
  { code: 'EUR', symbol: '€', label: 'Euro', rate: 0.9353 },
  { code: 'GBP', symbol: '£', label: 'Libra esterlina', rate: 0.7834 },
  { code: 'VES', symbol: 'Bs.', label: 'Bolívar venezolano', rate: 939.92 },
  { code: 'MXN', symbol: '$', label: 'Peso mexicano', rate: 19.9577 },
  { code: 'COP', symbol: '$', label: 'Peso colombiano', rate: 3510.14 },
  { code: 'ARS', symbol: '$', label: 'Peso argentino', rate: 1620.61 },
  { code: 'BRL', symbol: 'R$', label: 'Real brasileño', rate: 5.7658 },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]['code'];

export const CURRENCY_CODES: CurrencyCode[] = CURRENCIES.map((item) => item.code);

const ZERO_DECIMAL: ReadonlySet<string> = new Set(['COP', 'ARS', 'VES']);

export function normalizeCurrency(value: unknown, fallback: CurrencyCode = 'USD'): CurrencyCode {
  const code = String(value ?? '').trim().toUpperCase();
  return (CURRENCY_CODES as string[]).includes(code) ? (code as CurrencyCode) : fallback;
}

export function currencyInfo(code: string): (typeof CURRENCIES)[number] {
  const normalized = normalizeCurrency(code);
  return CURRENCIES.find((item) => item.code === normalized) ?? CURRENCIES[0];
}

export function currencyRate(code: string): number {
  return currencyInfo(code).rate;
}

/** Convierte un importe en USD a la moneda local usando la tasa fija. */
export function convertFromUsd(amountUsd: number, currency: string): number {
  const amount = Number.isFinite(amountUsd) ? amountUsd : 0;
  const code = normalizeCurrency(currency);
  if (code === 'USD') return roundMoney(amount);
  const factor = 10 ** currencyDecimals(code);
  return Math.round(amount * currencyRate(code) * factor) / factor;
}

/** Convierte un importe local a USD usando la tasa fija (para validaciones). */
export function convertToUsd(amountLocal: number, currency: string): number {
  const amount = Number.isFinite(amountLocal) ? amountLocal : 0;
  const code = normalizeCurrency(currency);
  if (code === 'USD') return roundMoney(amount);
  return roundMoney(amount / currencyRate(code));
}

/** Convierte directamente entre dos monedas usando las tasas fijas USD. */
export function convertCurrency(amount: number, from: string, to: string): number {
  const source = normalizeCurrency(from);
  const target = normalizeCurrency(to);
  if (source === target) return roundMoney(amount);
  return convertFromUsd(convertToUsd(amount, source), target);
}

/** Redondeo monetario estable (2 decimales) para importes y cargos. */
export function roundMoney(amount: number): number {
  return Math.round((Number.isFinite(amount) ? amount : 0) * 100) / 100;
}

export function currencyDecimals(currency: string): number {
  return ZERO_DECIMAL.has(normalizeCurrency(currency)) ? 0 : 2;
}

/** Formatea un importe YA expresado en la moneda local (sin convertir). */
export function formatLocalMoney(amountLocal: number, currency: string): string {
  const item = currencyInfo(currency);
  const digits = currencyDecimals(item.code);
  const value = Number.isFinite(amountLocal) ? amountLocal : 0;
  return `${item.symbol}${value.toLocaleString('es-ES', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} ${item.code}`;
}

/**
 * Formatea un importe base en USD convirtiéndolo con la tasa fija.
 * Se mantiene el tercer parámetro por compatibilidad, pero si se pasa una tasa
 * solo se acepta la tasa fija (se ignora cualquier tasa volátil externa).
 */
export function formatMoney(amountUsd: number, currency: CurrencyCode, _rate?: number): string {
  return formatLocalMoney(convertFromUsd(amountUsd, currency), currency);
}

/* -------------------------------------------------------------------------- */
/* Preferencia de moneda en cliente (sincronizada con la configuración)        */
/* -------------------------------------------------------------------------- */

export const CURRENCY_STORAGE_KEY = 'ciszu_currency';
export const CURRENCY_CHANGE_EVENT = 'ciszu:currency-changed';

export function getStoredCurrency(fallback: CurrencyCode = 'USD'): CurrencyCode {
  if (typeof window === 'undefined') return fallback;
  try {
    return normalizeCurrency(window.localStorage.getItem(CURRENCY_STORAGE_KEY), fallback);
  } catch {
    return fallback;
  }
}

export function setStoredCurrency(currency: string, opts: { silent?: boolean } = {}): CurrencyCode {
  const code = normalizeCurrency(currency);
  if (typeof window === 'undefined') return code;
  try {
    window.localStorage.setItem(CURRENCY_STORAGE_KEY, code);
  } catch {
    /* almacenamiento no disponible */
  }
  if (!opts.silent) {
    try {
      window.dispatchEvent(new CustomEvent(CURRENCY_CHANGE_EVENT, { detail: code }));
    } catch {
      /* SSR */
    }
  }
  return code;
}
