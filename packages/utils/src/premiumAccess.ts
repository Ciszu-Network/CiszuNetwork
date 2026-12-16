/**
 * Reglas puras de acceso Premium para MuzicMania y CiszuBot.
 *
 * Modelo (dic 2026):
 *  - Beta Trial: plan temporal automático mientras `premium_beta` esté activo.
 *    No es un plan distinto: equivale al tier 1 premium (VIP en MuzicMania,
 *    Dorado en CiszuBot) y desaparece al desactivar la beta.
 *  - Suscripción pagada: convive con el trial; si está activa reemplaza al trial
 *    en la práctica. Al vencer/cancelarse, si la beta sigue activa, se recupera
 *    automáticamente el trial. Si la beta termina y hay plan pagado activo, se
 *    mantiene el plan pagado.
 *  - Controles de staff: pueden bloquear todo el premium, desactivar el trial
 *    para un usuario o conceder un plan (p. ej. Business).
 */

export type PremiumSite = 'muzicmania' | 'ciszubot';

export type MuzicPremiumPlanId = 'free' | 'vip' | 'business';
export type CiszubotPremiumPlanId = 'free' | 'gold' | 'diamond' | 'platinum' | 'lifetime';

export type PremiumEntitlementSource = 'free' | 'paid' | 'beta_trial' | 'staff' | 'legacy';

export const BETA_TRIAL_PLAN: Record<PremiumSite, string> = {
  muzicmania: 'vip',
  ciszubot: 'gold',
};

export const PREMIUM_PLAN_RANK: Record<PremiumSite, Record<string, number>> = {
  muzicmania: { free: 0, vip: 1, business: 2 },
  ciszubot: { free: 0, gold: 1, diamond: 2, platinum: 3, lifetime: 3 },
};

export const BETA_TRIAL_PLAN_NAME: Record<PremiumSite, string> = {
  muzicmania: 'VIP (Beta Trial)',
  ciszubot: 'Dorado (Beta Trial)',
};

export interface PaidSubscriptionLike {
  id?: string;
  plan_id?: string | null;
  billing_cycle?: string | null;
  status?: string | null;
  provider?: string | null;
  current_period_end?: string | null;
  started_at?: string | null;
  canceled_at?: string | null;
  order_id?: string | null;
}

export interface StaffControlLike {
  trial_disabled?: boolean | null;
  premium_blocked?: boolean | null;
  granted_plan?: string | null;
  granted_by?: string | null;
  granted_at?: string | null;
  updated_at?: string | null;
}

export interface PremiumEntitlementInput {
  site: PremiumSite;
  betaActive: boolean;
  paid?: PaidSubscriptionLike | null;
  staff?: StaffControlLike | null;
  legacyPlan?: string | null;
  now?: number;
}

export interface PremiumEntitlement {
  site: PremiumSite;
  /** Plan efectivo (free | vip/business | gold/diamond/platinum/lifetime). */
  plan: string;
  /** De dónde sale el plan efectivo. */
  source: PremiumEntitlementSource;
  hasPremium: boolean;
  betaActive: boolean;
  /** El trial existe para este usuario ahora (beta activa y no desactivado por staff). */
  trialAvailable: boolean;
  /** El plan efectivo es el trial de beta. */
  trialActive: boolean;
  /** El trial está disponible pero otro plan (pagado/staff/legacy) lo reemplaza. */
  trialPaused: boolean;
  trialPlan: string;
  trialPlanName: string;
  paidActive: boolean;
  paidPlan: string | null;
  paid?: PaidSubscriptionLike | null;
  staffBlocked: boolean;
  trialDisabled: boolean;
  grantedPlan: string | null;
}

export function isValidPremiumPlan(site: PremiumSite, plan: unknown): plan is string {
  return typeof plan === 'string' && Object.prototype.hasOwnProperty.call(PREMIUM_PLAN_RANK[site], plan);
}

export function isPaidPlan(site: PremiumSite, plan: unknown): plan is string {
  return isValidPremiumPlan(site, plan) && plan !== 'free';
}

export function isSubscriptionActive(paid: PaidSubscriptionLike | null | undefined, now = Date.now()): boolean {
  if (!paid || paid.status !== 'active') return false;
  if (!paid.plan_id) return false;
  if (!paid.current_period_end) return true; // lifetime o sin fecha
  const end = Date.parse(paid.current_period_end);
  return Number.isFinite(end) && end > now;
}

export function normalizeLegacyRole(role: string | null | undefined, site: PremiumSite): string | null {
  const value = (role ?? '').trim().toLowerCase();
  if (!value) return null;
  if (site === 'muzicmania') {
    if (value === 'business') return 'business';
    if (value === 'vip' || value === 'premium') return 'vip';
    return null;
  }
  return null;
}

export function resolvePremiumEntitlement(input: PremiumEntitlementInput): PremiumEntitlement {
  const { site, betaActive } = input;
  const now = input.now ?? Date.now();
  const staff = input.staff ?? null;
  const staffBlocked = Boolean(staff?.premium_blocked);
  const trialDisabled = Boolean(staff?.trial_disabled);
  const trialAvailable = betaActive && !trialDisabled;
  const trialPlan = BETA_TRIAL_PLAN[site];

  const paidActive = isSubscriptionActive(input.paid, now) && isValidPremiumPlan(site, input.paid?.plan_id)
    && input.paid?.plan_id !== 'free';
  const paidPlan = paidActive ? String(input.paid?.plan_id) : null;
  const grantedPlan = staff?.granted_plan && isValidPremiumPlan(site, staff.granted_plan) && staff.granted_plan !== 'free'
    ? staff.granted_plan
    : null;
  const legacyPlan = normalizeLegacyRole(input.legacyPlan, site);

  const base: PremiumEntitlement = {
    site,
    plan: 'free',
    source: 'free',
    hasPremium: false,
    betaActive,
    trialAvailable,
    trialActive: false,
    trialPaused: false,
    trialPlan,
    trialPlanName: BETA_TRIAL_PLAN_NAME[site],
    paidActive,
    paidPlan,
    paid: input.paid ?? null,
    staffBlocked,
    trialDisabled,
    grantedPlan,
  };

  if (staffBlocked) {
    return { ...base, trialPaused: trialAvailable };
  }

  const ranks = PREMIUM_PLAN_RANK[site];
  const candidates: Array<{ plan: string; source: PremiumEntitlementSource }> = [];
  if (paidPlan) candidates.push({ plan: paidPlan, source: 'paid' });
  if (grantedPlan) candidates.push({ plan: grantedPlan, source: 'staff' });
  if (legacyPlan) candidates.push({ plan: legacyPlan, source: 'legacy' });
  if (trialAvailable) candidates.push({ plan: trialPlan, source: 'beta_trial' });

  if (candidates.length === 0) {
    return base;
  }

  const priority: Record<PremiumEntitlementSource, number> = {
    paid: 4,
    staff: 3,
    legacy: 2,
    beta_trial: 1,
    free: 0,
  };
  candidates.sort((a, b) => {
    const diff = (ranks[b.plan] ?? 0) - (ranks[a.plan] ?? 0);
    if (diff !== 0) return diff;
    return priority[b.source] - priority[a.source];
  });
  const winner = candidates[0];
  const trialActive = winner.source === 'beta_trial';
  const trialPaused = trialAvailable && !trialActive;

  return {
    ...base,
    plan: winner.plan,
    source: winner.source,
    hasPremium: true,
    trialActive,
    trialPaused,
  };
}

export function premiumPlanLabel(site: PremiumSite, plan: string): string {
  if (site === 'muzicmania') {
    if (plan === 'business') return 'Empresarial';
    if (plan === 'vip') return 'VIP';
    return 'Free';
  }
  const labels: Record<string, string> = {
    free: 'Free',
    gold: 'Dorado',
    diamond: 'Diamante',
    platinum: 'Platino',
    lifetime: 'De por vida',
    beta: 'Dorado (Beta Trial)',
  };
  return labels[plan] ?? plan;
}

/** Precio en centavos para los planes de CiszuBot usando las rebajas vigentes. */
export function ciszubotPlanPriceCents(
  planId: string,
  cycle: 'monthly' | 'annual' | 'lifetime',
): number | null {
  const plans: Record<string, { monthly: number | null; annual: number | null; lifetime: number | null; discount: number }> = {
    gold: { monthly: 2.99, annual: 35.88, lifetime: null, discount: 15 },
    diamond: { monthly: 9.99, annual: 119.88, lifetime: null, discount: 20 },
    platinum: { monthly: 39.99, annual: 479.88, lifetime: null, discount: 30 },
    lifetime: { monthly: null, annual: null, lifetime: 100, discount: 0 },
  };
  const plan = plans[planId];
  if (!plan) return null;
  if (cycle === 'lifetime') return plan.lifetime === null ? null : Math.round(plan.lifetime * 100);
  const base = cycle === 'annual' ? plan.annual : plan.monthly;
  if (base === null) return null;
  return Math.round(base * (1 - plan.discount / 100) * 100);
}
