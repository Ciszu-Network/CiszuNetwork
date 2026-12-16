import type { BillingCycle, PremiumPlanId } from '@ciszunetwork/utils';

export type MuzicPlanId = 'free' | 'vip' | 'business';

export interface MuzicPlan {
  id: MuzicPlanId;
  name: string;
  tagline: string;
  monthly: number | null;
  annual: number | null;
  lifetime: number | null;
  discount: number;
  popular: boolean;
  badge: string;
  colorFrom: string;
  colorTo: string;
  features: string[];
}

export const MUZIC_PLANS: MuzicPlan[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'Juega sin pagar',
    monthly: 0,
    annual: 0,
    lifetime: null,
    discount: 0,
    popular: false,
    badge: 'Para siempre',
    colorFrom: '#64748b',
    colorTo: '#94a3b8',
    features: ['Juego completo', 'Ranking global', 'Perfil público', 'Anuncios no intrusivos'],
  },
  {
    id: 'vip',
    name: 'VIP',
    tagline: 'La experiencia completa',
    monthly: 3.99,
    annual: 38.3,
    lifetime: null,
    discount: 20,
    popular: true,
    badge: 'Más popular',
    colorFrom: '#0891b2',
    colorTo: '#67e8f9',
    features: [
      'Sin anuncios',
      'Historial ilimitado',
      'Skins y color de nombre exclusivos',
      'Acceso anticipado a charts',
      'Insignia VIP en perfil y juego',
    ],
  },
  {
    id: 'business',
    name: 'Empresarial',
    tagline: 'Para creadores y equipos',
    monthly: 9.99,
    annual: 95.9,
    lifetime: null,
    discount: 20,
    popular: false,
    badge: 'Soporte directo',
    colorFrom: '#7c3aed',
    colorTo: '#e879f9',
    features: [
      'Todo lo de VIP',
      'Soporte directo prioritario',
      'Sin rate limits para subir niveles',
      'Protección legal y revisión de contenido',
      'Insignia Empresarial y prioridad en torneos',
    ],
  },
];

export const MUZIC_PAID_PLANS = MUZIC_PLANS.filter((plan) => plan.id !== 'free');

export function getMuzicPlan(id: string): MuzicPlan | null {
  return MUZIC_PLANS.find((plan) => plan.id === id) ?? null;
}

export function isMuzicBillingCycle(cycle: unknown): cycle is Exclude<BillingCycle, 'lifetime'> {
  return cycle === 'monthly' || cycle === 'annual';
}

/** Precio base en centavos (los anuales ya incluyen el 20% de descuento). */
export function muzicBasePriceCents(planId: string, cycle: 'monthly' | 'annual'): number | null {
  const plan = getMuzicPlan(planId);
  if (!plan || plan.id === 'free') return null;
  const price = cycle === 'annual' ? plan.annual : plan.monthly;
  return price === null ? null : Math.round(price * 100);
}

export function muzicFinalPriceCents(
  planId: string,
  cycle: 'monthly' | 'annual',
  promoPercent = 0,
): number | null {
  const base = muzicBasePriceCents(planId, cycle);
  if (base === null) return null;
  const safePromo = Math.max(0, Math.min(90, Number(promoPercent) || 0));
  return Math.round(base * (1 - safePromo / 100));
}

export function isMuzicPlanId(value: unknown): value is Exclude<MuzicPlanId, 'free'> {
  return value === 'vip' || value === 'business';
}

export type { PremiumPlanId };
