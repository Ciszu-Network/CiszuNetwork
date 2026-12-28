import 'server-only';
import { adminClient } from '@/app/api/auth/2fa/_lib';
import {
  resolvePremiumEntitlement,
  type PremiumEntitlement,
  type StaffControlLike,
} from '@ciszunetwork/utils';
import { readPaymentFlags } from '@/lib/economy/server';

export interface MuzicPaidRow {
  id: string;
  plan_id: string;
  billing_cycle: string;
  status: string;
  provider: string | null;
  amount_cents: number | null;
  currency: string | null;
  started_at: string | null;
  current_period_end: string | null;
  canceled_at: string | null;
  order_id: string | null;
  provider_payment_id: string | null;
}

export interface MuzicStaffRow extends StaffControlLike {
  user_ref?: string;
  premium_blocked?: boolean;
  trial_disabled?: boolean;
  granted_plan?: string | null;
  granted_by?: string | null;
  granted_at?: string | null;
  updated_at?: string | null;
}

export interface MuzicPremiumState {
  loggedIn: boolean;
  userId: string | null;
  betaActive: boolean;
  entitlement: PremiumEntitlement;
  trial: {
    available: boolean;
    active: boolean;
    paused: boolean;
    disabled: boolean;
    plan: string;
    planName: string;
  };
  paid: (MuzicPaidRow & { active: boolean }) | null;
  staff: {
    blocked: boolean;
    trialDisabled: boolean;
    grantedPlan: string | null;
    grantedBy: string | null;
    grantedAt: string | null;
  } | null;
  legacyRole: string | null;
  canPurchase: boolean;
  flags: { crypto: boolean; card: boolean; paypal: boolean };
}

function admin(): any {
  return adminClient() as any;
}

export async function isMuzicPremiumBeta(): Promise<boolean> {
  try {
    const { data, error } = await admin()
      .schema('muzicmania')
      .from('feature_flags')
      .select('enabled')
      .eq('feature', 'premium_beta')
      .maybeSingle();
    if (error) return true;
    return data?.enabled !== false;
  } catch {
    return true;
  }
}

export async function getMuzicPaidSubscription(userId: string): Promise<MuzicPaidRow | null> {
  const { data, error } = await admin()
    .schema('pagos')
    .from('premium_subscriptions')
    .select('id,plan_id,billing_cycle,status,provider,amount_cents,currency,started_at,current_period_end,canceled_at,order_id,provider_payment_id')
    .eq('website', 'muzicmania')
    .eq('user_ref', userId)
    .maybeSingle();
  if (error || !data) return null;
  return data as MuzicPaidRow;
}

export async function getMuzicStaffControls(userId: string): Promise<MuzicStaffRow | null> {
  const { data, error } = await admin()
    .schema('pagos')
    .from('premium_staff_controls')
    .select('user_ref,trial_disabled,premium_blocked,granted_plan,granted_by,granted_at,updated_at')
    .eq('website', 'muzicmania')
    .eq('user_ref', userId)
    .maybeSingle();
  if (error || !data) return null;
  return data as MuzicStaffRow;
}

export async function getMuzicLegacyRole(userId: string): Promise<string | null> {
  const { data, error } = await admin()
    .schema('public')
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .eq('website', 'muzicmania')
    .maybeSingle();
  if (error || !data) return null;
  return typeof (data as { role?: string }).role === 'string' ? (data as { role: string }).role : null;
}

export async function getMuzicPremiumState(userId: string | null): Promise<MuzicPremiumState> {
  const betaActive = await isMuzicPremiumBeta();
  const flags = readPaymentFlags();
  if (!userId) {
    const entitlement = resolvePremiumEntitlement({ site: 'muzicmania', betaActive });
    return {
      loggedIn: false,
      userId: null,
      betaActive,
      entitlement,
      trial: {
        available: entitlement.trialAvailable,
        active: entitlement.trialActive,
        paused: entitlement.trialPaused,
        disabled: entitlement.trialDisabled,
        plan: entitlement.trialPlan,
        planName: entitlement.trialPlanName,
      },
      paid: null,
      staff: null,
      legacyRole: null,
      canPurchase: false,
      flags,
    };
  }

  const [paidRow, staffRow, legacyRole] = await Promise.all([
    getMuzicPaidSubscription(userId),
    getMuzicStaffControls(userId),
    getMuzicLegacyRole(userId),
  ]);
  const entitlement = resolvePremiumEntitlement({
    site: 'muzicmania',
    betaActive,
    paid: paidRow,
    staff: staffRow,
    legacyPlan: legacyRole,
  });
  return {
    loggedIn: true,
    userId,
    betaActive,
    entitlement,
    trial: {
      available: entitlement.trialAvailable,
      active: entitlement.trialActive,
      paused: entitlement.trialPaused,
      disabled: entitlement.trialDisabled,
      plan: entitlement.trialPlan,
      planName: entitlement.trialPlanName,
    },
    paid: paidRow ? { ...paidRow, active: entitlement.paidActive } : null,
    staff: staffRow
      ? {
          blocked: Boolean(staffRow.premium_blocked),
          trialDisabled: Boolean(staffRow.trial_disabled),
          grantedPlan: staffRow.granted_plan ?? null,
          grantedBy: staffRow.granted_by ?? null,
          grantedAt: staffRow.granted_at ?? null,
        }
      : null,
    legacyRole,
    canPurchase: !entitlement.staffBlocked,
    flags,
  };
}

export async function listMuzicPremiumOrders(userId: string, limit = 20) {
  const { data, error } = await admin()
    .schema('pagos')
    .from('premium_orders')
    .select('id,plan_id,billing_cycle,amount_cents,currency,status,provider,checkout_url,promo_code,created_at,updated_at,fulfilled_at')
    .eq('website', 'muzicmania')
    .eq('user_ref', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return [];
  return data ?? [];
}

export async function getMuzicStatusPayload(userId: string | null) {
  const state = await getMuzicPremiumState(userId);
  const orders = userId ? await listMuzicPremiumOrders(userId) : [];
  return {
    ...state,
    orders,
    account: {
      plan: state.entitlement.plan,
      status: state.entitlement.hasPremium ? 'active' : 'free',
      premiumEnabled: state.entitlement.hasPremium,
      currentPeriodEnd: state.paid?.current_period_end ?? null,
      limit: 0,
      used: 0,
      remaining: 0,
      activeGuilds: [],
    },
  };
}
