/**
 * Descuentos globales y particulares — reglas puras y mensajes compartidos.
 *
 * Un descuento puede aplicarse a cualquier artículo o servicio de compra
 * (planes premium, paquetes de Beatz, artículos, donaciones, productos,
 * servicios o custom). Se configura con alcance por websites, tipos/IDs de
 * destino, condiciones, vigencia, límites, filtros y autoría.
 *
 * Estado:
 *  - `global`: aplica a todos los usuarios del alcance; staff puede
 *    desactivarlo para una cuenta concreta (override en su panel).
 *  - `particular`: solo aplica a cuentas con una concesión activa (devcon,
 *    códigos de canjeo u otros).
 *
 * El porcentaje se aplica antes de la conversión de moneda; las interfaces
 * convierten el importe final con las tasas disponibles (CURRENCIES / tasas
 * en vivo) usando `formatMoney` o `convertUsdToCurrency`.
 */

import { CURRENCIES, normalizeCurrency } from './currency';

export type DiscountState = 'global' | 'particular';

export type DiscountTargetType =
  | 'all'
  | 'premium_plan'
  | 'points_package'
  | 'shop_item'
  | 'donation'
  | 'product'
  | 'service'
  | 'custom';

export type DiscountTargetTypeInput = Exclude<DiscountTargetType, 'all'> | (string & {});

export const DISCOUNT_TARGET_TYPES: DiscountTargetType[] = [
  'all',
  'premium_plan',
  'points_package',
  'shop_item',
  'donation',
  'product',
  'service',
  'custom',
];

export const DISCOUNT_STATE_LABELS: Record<DiscountState, string> = {
  global: 'Global (todos los usuarios)',
  particular: 'Particular (cuenta individual)',
};

export const DISCOUNT_TARGET_LABELS: Record<DiscountTargetType, string> = {
  all: 'Todo (cualquier compra)',
  premium_plan: 'Planes y suscripciones Premium',
  points_package: 'Paquetes de créditos / Beatz',
  shop_item: 'Artículos de tienda',
  donation: 'Donaciones',
  product: 'Productos',
  service: 'Servicios',
  custom: 'Personalizado',
};

export const DISCOUNT_ERROR_MESSAGES: Record<string, string> = {
  invalid_discount: 'Código de descuento inválido o inexistente.',
  not_approved: 'Este descuento está pendiente de aprobación por un supervisor.',
  wrong_scope: 'Este descuento no aplica en esta web (alcance restringido).',
  expired: 'Este descuento ya expiró.',
  not_started: 'Este descuento todavía no está vigente.',
  discount_disabled_user: 'El staff desactivó este descuento para tu cuenta.',
  discount_not_granted: 'Este descuento particular no está otorgado a tu cuenta.',
  discount_limit_reached: 'Se alcanzó el límite máximo de usos de este descuento.',
  discount_per_account_limit: 'Tu cuenta ya alcanzó el límite de usos de este descuento.',
  target_not_eligible: 'Este descuento no aplica al artículo o servicio seleccionado.',
  invalid_amount: 'Importe inválido para aplicar el descuento.',
  unauthorized: 'Inicia sesión para usar descuentos particulares.',
};

export function discountErrorMessage(code: string | null | undefined, fallback = 'No se pudo aplicar el descuento.'): string {
  if (!code) return fallback;
  return DISCOUNT_ERROR_MESSAGES[code] ?? fallback;
}

export function isValidDiscountCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,40}$/.test(code)) return null;
  return code;
}

export function normalizeDiscountCodeInput(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 40);
}

export function normalizeDiscountState(value: unknown): DiscountState | null {
  if (typeof value !== 'string') return null;
  const raw = value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (['global', 'general', 'todos', 'publico'].includes(raw)) return 'global';
  if (['particular', 'individual', 'privado', 'personal'].includes(raw)) return 'particular';
  return null;
}

export function normalizeDiscountPercent(value: unknown): number | null {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0 || n > 100) return null;
  return Math.round(n * 100) / 100;
}

export function normalizeDiscountTargetType(value: unknown): DiscountTargetType | null {
  if (typeof value !== 'string') return null;
  const raw = value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\s-]+/g, '_');
  if (['all', 'todo', 'todos', '*'].includes(raw)) return 'all';
  if (['premium_plan', 'premium', 'plan', 'planes', 'suscripcion', 'subscription', 'subscriptions'].includes(raw)) return 'premium_plan';
  if (['points_package', 'package', 'packages', 'paquete', 'paquetes', 'beatz', 'creditos', 'credits'].includes(raw)) return 'points_package';
  if (['shop_item', 'item', 'items', 'articulo', 'articulos', 'tienda'].includes(raw)) return 'shop_item';
  if (['donation', 'donacion', 'donaciones', 'donate'].includes(raw)) return 'donation';
  if (['product', 'producto', 'productos'].includes(raw)) return 'product';
  if (['service', 'servicio', 'servicios'].includes(raw)) return 'service';
  if (['custom', 'personalizado'].includes(raw)) return 'custom';
  return null;
}

export interface DiscountConditions {
  billing_cycles?: string[];
  currencies?: string[];
  websites?: string[];
  min_amount?: number;
  [key: string]: unknown;
}

export function normalizeDiscountConditions(value: unknown): DiscountConditions {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>;
  const out: DiscountConditions = {};
  const list = (input: unknown, lower = false): string[] | undefined => {
    const arr = Array.isArray(input) ? input : typeof input === 'string' ? input.split(/[,\n;]+/) : [];
    const cleaned = arr
      .filter((item): item is string => typeof item === 'string')
      .map((item) => {
        const trimmed = item.trim();
        return lower ? trimmed.toLowerCase() : trimmed;
      })
      .filter(Boolean);
    return cleaned.length > 0 ? cleaned : undefined;
  };
  const cycles = list(raw.billing_cycles ?? raw.billingCycles ?? raw.cycles, true);
  if (cycles) out.billing_cycles = cycles;
  const currencies = list(raw.currencies ?? raw.currency, false);
  if (currencies) out.currencies = currencies.map((c) => c.toUpperCase());
  const websites = list(raw.websites ?? raw.website, true);
  if (websites) out.websites = websites;
  if (raw.min_amount !== undefined || raw.minAmount !== undefined) {
    const n = Number(raw.min_amount ?? raw.minAmount);
    if (Number.isFinite(n) && n >= 0) out.min_amount = n;
  }
  return out;
}

export interface DiscountPublic {
  id: string;
  code: string;
  name: string;
  description: string;
  state: DiscountState;
  reason: string;
  percent: number;
  scope_websites: string[];
  target_types: DiscountTargetType[];
  target_ids: string[];
  conditions: DiscountConditions;
  starts_at: string;
  expires_at: string | null;
  validity_minutes: number | null;
  max_redemptions: number;
  per_account_limit: number;
  allowed_countries: string[];
  blocked_countries: string[];
  allowed_user_ids: string[];
  blocked_user_ids: string[];
  required_tags: string[];
  created_by: string | null;
  created_by_email: string | null;
  created_by_label: string;
  created_by_role: string;
  created_website: string;
  created_via: string;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
  approval_status: 'pending' | 'approved' | 'rejected';
  approved_by: string | null;
  approved_by_email: string | null;
  approved_at: string | null;
  approval_note: string | null;
  active: boolean;
  expired_at: string | null;
  expired_by: string | null;
  reactivated_at: string | null;
  reactivated_by: string | null;
  deleted_at: string | null;
  deleted_by: string | null;
  times_used: number;
}

export type DiscountStatus = 'pending' | 'rejected' | 'deleted' | 'expired' | 'scheduled' | 'active' | 'inactive';

export function discountStatus(
  row: Pick<DiscountPublic, 'approval_status' | 'deleted_at' | 'active' | 'expired_at' | 'expires_at' | 'starts_at'>,
  now = Date.now(),
): DiscountStatus {
  if (row.deleted_at) return 'deleted';
  if (row.approval_status === 'pending') return 'pending';
  if (row.approval_status === 'rejected') return 'rejected';
  if (!row.active || row.expired_at) return 'expired';
  if (row.expires_at && Date.parse(row.expires_at) <= now) return 'expired';
  if (row.starts_at && Date.parse(row.starts_at) > now) return 'scheduled';
  return 'active';
}

export interface DiscountTargetInput {
  target_type?: DiscountTargetTypeInput | null;
  target_id?: string | null;
  target_slug?: string | null;
  target_key?: string | null;
  identifiers?: string[] | null;
  metadata?: Record<string, unknown> | null;
  amount?: number;
  currency?: string | null;
}

/** Comprueba si el descuento aplica al tipo/ID/condiciones del artículo. */
export function discountMatchesTarget(discount: Pick<DiscountPublic, 'target_types' | 'target_ids' | 'conditions'>, target: DiscountTargetInput): boolean {
  const targetType = normalizeDiscountTargetType(target.target_type ?? 'custom') ?? 'custom';
  const types = Array.isArray(discount.target_types) ? discount.target_types : ['all'];
  if (!types.includes('all') && !types.includes(targetType)) return false;

  const wantedIds = (Array.isArray(discount.target_ids) ? discount.target_ids : []).map((v) => String(v).trim().toLowerCase()).filter(Boolean);
  if (wantedIds.length > 0) {
    const provided = new Set<string>();
    const add = (value: unknown) => {
      if (typeof value === 'string' && value.trim()) provided.add(value.trim().toLowerCase());
    };
    add(target.target_id);
    add(target.target_slug);
    add(target.target_key);
    for (const id of target.identifiers ?? []) add(id);
    const meta = target.metadata ?? {};
    for (const key of ['plan_id', 'package_id', 'package_slug', 'item_id', 'item_slug', 'slug', 'product_id', 'service_id', 'key']) {
      add(meta[key]);
    }
    if (!wantedIds.some((id) => provided.has(id))) return false;
  }

  const cond = normalizeDiscountConditions(discount.conditions);
  const meta = target.metadata ?? {};
  if (cond.billing_cycles && cond.billing_cycles.length > 0) {
    const cycle = String(meta.billing_cycle ?? meta.billingCycle ?? '').trim().toLowerCase();
    if (!cond.billing_cycles.includes(cycle)) return false;
  }
  if (cond.currencies && cond.currencies.length > 0) {
    const currency = String(target.currency ?? meta.currency ?? 'USD').trim().toUpperCase();
    if (!cond.currencies.includes(currency)) return false;
  }
  if (cond.websites && cond.websites.length > 0) {
    const website = String(meta.website ?? '').trim().toLowerCase();
    if (!cond.websites.includes(website)) return false;
  }
  if (typeof cond.min_amount === 'number' && Number.isFinite(cond.min_amount)) {
    const amount = Number(target.amount ?? 0);
    if (!Number.isFinite(amount) || amount < cond.min_amount) return false;
  }
  return true;
}

export interface DiscountApplied {
  id: string;
  code: string;
  name: string;
  percent: number;
  state: DiscountState;
  state_label: string;
  reason: string;
  expires_at: string | null;
}

export interface DiscountQuote {
  key?: string;
  target_type: string;
  target_id: string | null;
  base_amount: number;
  discount_amount: number;
  final_amount: number;
  currency: string;
  percent: number;
  applied: DiscountApplied | null;
  reason: string | null;
  state: DiscountState | null;
  state_label: string | null;
  error?: string | null;
}

export function calculateDiscountedAmounts(amount: number, percent: number): { base: number; discount: number; final: number } {
  const base = Math.round((Number.isFinite(amount) ? amount : 0) * 100) / 100;
  const safePercent = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const final = Math.round(base * (1 - safePercent / 100) * 100) / 100;
  return {
    base,
    discount: Math.round(Math.max(0, base - final) * 100) / 100,
    final: Math.max(0, final),
  };
}

export function buildDiscountQuote(
  target: DiscountTargetInput & { key?: string },
  discount: DiscountPublic | null,
  percentOverride?: number | null,
): DiscountQuote {
  const type = normalizeDiscountTargetType(target.target_type ?? 'custom') ?? 'custom';
  const currency = String(target.currency ?? 'USD').trim().toUpperCase() || 'USD';
  const rawAmount = Number(target.amount ?? 0);
  if (!Number.isFinite(rawAmount) || rawAmount < 0) {
    return {
      key: target.key,
      target_type: type,
      target_id: target.target_id ?? target.target_key ?? target.target_slug ?? null,
      base_amount: 0,
      discount_amount: 0,
      final_amount: 0,
      currency,
      percent: 0,
      applied: null,
      reason: null,
      state: null,
      state_label: null,
      error: 'invalid_amount',
    };
  }
  const percent = discount ? Math.max(0, Math.min(100, Number(percentOverride ?? discount.percent))) : 0;
  const amounts = calculateDiscountedAmounts(rawAmount, discount ? percent : 0);
  const applied: DiscountApplied | null = discount
    ? {
        id: discount.id,
        code: discount.code,
        name: discount.name || discount.code,
        percent,
        state: discount.state,
        state_label: DISCOUNT_STATE_LABELS[discount.state],
        reason: discount.reason,
        expires_at: discount.expires_at ?? null,
      }
    : null;
  return {
    key: target.key,
    target_type: type,
    target_id: target.target_id ?? target.target_key ?? target.target_slug ?? null,
    base_amount: amounts.base,
    discount_amount: amounts.discount,
    final_amount: amounts.final,
    currency,
    percent: discount ? percent : 0,
    applied,
    reason: applied?.reason ?? null,
    state: applied?.state ?? null,
    state_label: applied?.state_label ?? null,
  };
}

export function convertUsdToCurrency(amountUsd: number, currency: string, rates?: Record<string, number> | null): number {
  // Conversión fija del ecosistema. `rates` se conserva por compatibilidad de
  // firma, pero nunca sustituye la tasa fija versionada.
  void rates;
  const code = normalizeCurrency(currency);
  if (code === 'USD') return amountUsd;
  const fixed = CURRENCIES.find((item) => item.code === code)?.rate ?? 1;
  return Math.round(amountUsd * fixed * 100) / 100;
}

export function describeDiscountScope(scope: string[] | null | undefined): string {
  if (!scope || scope.length === 0) return '—';
  if (scope.includes('all')) return 'Global (todas las webs)';
  return scope.join(', ');
}

export function describeDiscountTargets(targetTypes: string[] | null | undefined, targetIds: string[] | null | undefined): string {
  const types = (targetTypes ?? []).join(', ') || 'all';
  const ids = (targetIds ?? []).filter(Boolean);
  return ids.length > 0 ? `${types} · IDs: ${ids.join(', ')}` : types;
}
