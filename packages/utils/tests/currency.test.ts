import { describe, expect, it } from 'vitest';
import {
  CURRENCIES,
  CURRENCY_RATES_UPDATED_AT,
  convertFromUsd,
  convertToUsd,
  currencyRate,
  formatLocalMoney,
  formatMoney,
  normalizeCurrency,
} from '../src/currency';

describe('currency conversion', () => {
  it('uses the updated VES reference rate', () => {
    expect(currencyRate('VES')).toBeGreaterThan(900);
    expect(convertFromUsd(38, 'VES')).toBe(35717);
    expect(formatMoney(38, 'VES')).toBe('Bs.35.717 VES');
    expect(CURRENCY_RATES_UPDATED_AT).toBe('2026-12-17');
  });

  it('round-trips USD amounts with the fixed rate', () => {
    expect(convertToUsd(convertFromUsd(10, 'EUR'), 'EUR')).toBeCloseTo(10, 1);
    expect(convertFromUsd(0, 'USD')).toBe(0);
    expect(convertFromUsd(Number.NaN, 'USD')).toBe(0);
  });

  it('normalizes unknown currencies to USD', () => {
    expect(normalizeCurrency('ves')).toBe('VES');
    expect(normalizeCurrency('XYZ')).toBe('USD');
    expect(CURRENCIES.some((entry) => entry.code === 'VES')).toBe(true);
  });

  it('formats local amounts using locale grouping', () => {
    expect(formatLocalMoney(12345.5, 'USD')).toBe('$12.345,50 USD');
    expect(formatLocalMoney(1234, 'USD')).toBe('$1234,00 USD');
  });
});
