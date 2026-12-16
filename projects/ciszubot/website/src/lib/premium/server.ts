import 'server-only';
import { adminClient } from '@/app/api/auth/2fa/_lib';
import {
  resolvePremiumEntitlement,
  type PremiumEntitlement,
  type StaffControlLike,
} from '@ciszunetwork/utils';

export interface CiszubotPaidRow {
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

export interface CiszubotStaffRow extends StaffControlLike {
  user_ref?: string;
  premium_blocked?: boolean;
  trial_disabled?: boolean;
  granted_plan?: string | null;
  granted_by?: string | null;
  granted_at?: string | null;
  updated_at?: string | null;
}

export interface CiszubotPremiumState {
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
    serverLimit: number;
  };
  paid: (CiszubotPaidRow & { active: boolean }) | null;
  staff: {
    blocked: boolean;
    trialDisabled: boolean;
    grantedPlan: string | null;
    grantedBy: string | null;
    grantedAt: string | null;
  } | null;
  premiumEnabled: boolean;
  limit: number;
  canPurchase: boolean;
  flags: { crypto: boolean; card: boolean; paypal: boolean };
}

export const CISZUBOT_SERVER_LIMIT: Record<string, number> = {
  free: 0,
  beta: 3,
  gold: 3,
  diamond: 8,
  platinum: 20,
  lifetime: 20,
};

function admin(): any {
  return adminClient() as any;
}

export async function isCiszubotPremiumBeta(): Promise<boolean> {
  try {
    const { data, error } = await admin()
      .schema('ciszubot')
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

export async function getCiszubotPaidSubscription(userId: string): Promise<CiszubotPaidRow | null> {
  const { data, error } = await admin()
    .schema('pagos')
    .from('premium_subscriptions')
    .select('id,plan_id,billing_cycle,status,provider,amount_cents,currency,started_at,current_period_end,canceled_at,order_id,provider_payment_id')
    .eq('website', 'ciszubot')
    .eq('user_ref', userId)
    .maybeSingle();
  if (error || !data) return null;
  return data as CiszubotPaidRow;
}

export async function getCiszubotStaffControls(userId: string): Promise<CiszubotStaffRow | null> {
  const { data, error } = await admin()
    .schema('pagos')
    .from('premium_staff_controls')
    .select('user_ref,trial_disabled,premium_blocked,granted_plan,granted_by,granted_at,updated_at')
    .eq('website', 'ciszubot')
    .eq('user_ref', userId)
    .maybeSingle();
  if (error || !data) return null;
  return data as CiszubotStaffRow;
}

export async function getCiszubotAccountRow(userId: string) {
  const { data, error } = await admin()
    .schema('ciszubot')
    .from('premium_accounts')
    .select('user_id,plan,status,premium_enabled,current_period_end,provider,updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) return null;
  return data as {
    user_id: string;
    plan: string;
    status: string;
    premium_enabled: boolean;
    current_period_end: string | null;
    provider: string | null;
  } | null;
}

export function readCiszubotPaymentFlags(env: NodeJS.ProcessEnv = process.env) {
  return {
    crypto: env.PAYMENTS_CRYPTO_ENABLED === 'true',
    card: env.PAYMENTS_CARD_ENABLED === 'true',
    paypal: env.PAYMENTS_PAYPAL_ENABLED === 'true',
  };
}

export async function getCiszubotPremiumState(userId: string | null): Promise<CiszubotPremiumState> {
  const betaActive = await isCiszubotPremiumBeta();
  const flags = readCiszubotPaymentFlags();
  if (!userId) {
    const entitlement = resolvePremiumEntitlement({ site: 'ciszubot', betaActive });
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
        serverLimit: CISZUBOT_SERVER_LIMIT[entitlement.trialPlan] ?? 0,
      },
      paid: null,
      staff: null,
      premiumEnabled: false,
      limit: 0,
      canPurchase: false,
      flags,
    };
  }

  const [paidRow, staffRow, accountRow] = await Promise.all([
    getCiszubotPaidSubscription(userId),
    getCiszubotStaffControls(userId),
    getCiszubotAccountRow(userId),
  ]);
  const entitlement = resolvePremiumEntitlement({
    site: 'ciszubot',
    betaActive,
    paid: paidRow,
    staff: staffRow,
  });
  const premiumEnabled = entitlement.hasPremium
    ? (accountRow ? accountRow.premium_enabled !== false : true)
    : false;
  const limit = entitlement.hasPremium ? (CISZUBOT_SERVER_LIMIT[entitlement.plan] ?? 0) : 0;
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
      serverLimit: CISZUBOT_SERVER_LIMIT[entitlement.trialPlan] ?? 0,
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
    premiumEnabled,
    limit,
    canPurchase: !entitlement.staffBlocked,
    flags,
  };
}

export async function listCiszubotPremiumOrders(userId: string, limit = 20) {
  const { data, error } = await admin()
    .schema('pagos')
    .from('premium_orders')
    .select('id,plan_id,billing_cycle,amount_cents,currency,status,provider,checkout_url,promo_code,created_at,updated_at,fulfilled_at')
    .eq('website', 'ciszubot')
    .eq('user_ref', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return [];
  return data ?? [];
}

export async function getCiszubotStatusPayload(userId: string | null) {
  const state = await getCiszubotPremiumState(userId);
  const orders = userId ? await listCiszubotPremiumOrders(userId) : [];
  let activeGuilds: string[] = [];
  if (userId) {
    try {
      const { data } = await admin()
        .schema('ciszubot')
        .from('premium_guilds')
        .select('guild_id')
        .eq('user_id', userId)
        .eq('status', 'active');
      activeGuilds = ((data ?? []) as Array<{ guild_id: string }>).map((row) => row.guild_id);
    } catch {
      activeGuilds = [];
    }
  }
  const used = activeGuilds.length;
  const limit = state.entitlement.hasPremium ? state.limit : 0;
  return {
    ...state,
    orders,
    account: {
      plan: state.entitlement.plan,
      status: state.entitlement.hasPremium ? 'active' : 'free',
      premiumEnabled: state.premiumEnabled,
      currentPeriodEnd: state.paid?.current_period_end ?? null,
      limit,
      used,
      remaining: Math.max(0, limit - used),
      activeGuilds,
    },
  };
}
