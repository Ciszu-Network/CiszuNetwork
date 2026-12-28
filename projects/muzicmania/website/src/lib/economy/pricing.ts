/**
 * Precios de tienda con técnica del 9 y promoción visual.
 *
 * - `charmPrice` / migración SQL dejan todos los precios del catálogo en ...9
 *   (p. ej. 1500 → 1499, 850 → 799).
 * - Cuando un artículo NO tiene un descuento real activo, la tienda muestra
 *   un precio de lista tachado +35 % (también terminado en 9) solo como
 *   atractivo visual. El precio que se cobra sigue siendo el del catálogo.
 * - Si existe un descuento real, el precio tachado es el precio original del
 *   catálogo y el descuento se aplica sobre ese original, nunca sobre el falso.
 */
export const FAKE_PROMO_PERCENT = 35;

export function charmPrice(value: number): number {
  const price = Math.max(0, Math.trunc(Number(value) || 0));
  if (price <= 0) return price;
  if (price % 10 === 9) return price;
  if (price < 200) return Math.max(9, Math.floor(price / 10) * 10 - 1);
  const hundred = Math.floor(price / 100) * 100 - 1;
  if (hundred >= price * 0.75) return hundred;
  return Math.max(9, Math.floor(price / 10) * 10 - 1);
}

/** Precio de lista falso (+35 %) para artículos sin descuento real. Termina en 9. */
export function fakeListPrice(finalPrice: number): number {
  const price = Math.max(0, Math.trunc(Number(finalPrice) || 0));
  if (price <= 0) return price;
  const raw = price * (1 + FAKE_PROMO_PERCENT / 100);
  const charming = Math.ceil(raw / 10) * 10 - 1;
  return charming > price ? charming : price + 9;
}

export function displayPriceBreakdown(input: {
  basePrice: number;
  effectivePrice: number;
  hasRealDiscount: boolean;
}): {
  before: number;
  final: number;
  percent: number;
  fake: boolean;
  real: boolean;
} {
  const base = Math.max(0, Math.round(Number(input.basePrice) || 0));
  const final = Math.max(0, Math.round(Number(input.effectivePrice) || 0));
  if (input.hasRealDiscount && base > final) {
    return {
      before: base,
      final,
      percent: Math.max(1, Math.round(((base - final) / Math.max(base, 1)) * 100)),
      fake: false,
      real: true,
    };
  }
  return {
    before: fakeListPrice(base),
    final: base,
    percent: FAKE_PROMO_PERCENT,
    fake: true,
    real: false,
  };
}
