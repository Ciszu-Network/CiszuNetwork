import {
  resolvePremiumEntitlement,
  type PaidSubscriptionLike,
  type PremiumEntitlement,
  type StaffControlLike,
} from '@ciszunetwork/utils';
import { db, sql } from './supabase';

/**
 * Acceso Premium efectivo del bot (CiszuBot):
 *  - lee la suscripción pagada y controles de staff desde `pagos.*` (rol ciszubot_app
 *    con SELECT otorgado en la migración de premium);
 *  - el free trial beta se deriva del flag `premium_beta` que ya lee featureFlags.ts;
 *  - `premium_accounts.premium_enabled` sigue siendo la preferencia del usuario (por
 *    defecto true cuando hay plan, para que el beta trial se aplique sin reclamar nada).
 */

async function queryRows<T>(query: unknown): Promise<T[]> {
  try {
    const result = (await db.execute(query as never)) as unknown as
      | { rows?: T[] }
      | T[];
    if (Array.isArray(result)) return result;
    return result?.rows ?? [];
  } catch {
    return [];
  }
}

export const BOT_SERVER_LIMIT: Record<string, number> = {
  free: 0,
  beta: 3,
  gold: 3,
  diamond: 8,
  platinum: 20,
  lifetime: 20,
};

export async function getBotPremiumEntitlement(
  userId: string,
  betaActive: boolean,
): Promise<PremiumEntitlement> {
  if (!userId) {
    return resolvePremiumEntitlement({ site: 'ciszubot', betaActive });
  }
  const [paidRows, staffRows] = await Promise.all([
    queryRows<PaidSubscriptionLike>(
      sql`select plan_id, billing_cycle, status, provider, current_period_end, started_at, canceled_at, order_id
          from pagos.premium_subscriptions
          where website = 'ciszubot' and user_ref = ${userId}
          limit 1`,
    ),
    queryRows<StaffControlLike>(
      sql`select trial_disabled, premium_blocked, granted_plan, granted_by, granted_at, updated_at
          from pagos.premium_staff_controls
          where website = 'ciszubot' and user_ref = ${userId}
          limit 1`,
    ),
  ]);
  return resolvePremiumEntitlement({
    site: 'ciszubot',
    betaActive,
    paid: paidRows[0] ?? null,
    staff: staffRows[0] ?? null,
  });
}

export async function getBotPremiumEnabled(userId: string): Promise<boolean> {
  if (!userId) return false;
  const rows = await queryRows<{ premium_enabled?: boolean }>(
    sql`select premium_enabled from ciszubot.premium_accounts where user_id = ${userId} limit 1`,
  );
  const row = rows[0];
  if (!row) return true;
  return row.premium_enabled !== false;
}

export async function getBotEffectivePremium(
  userId: string,
  betaActive: boolean,
): Promise<{ entitlement: PremiumEntitlement; premiumEnabled: boolean; limit: number }> {
  const [entitlement, premiumEnabled] = await Promise.all([
    getBotPremiumEntitlement(userId, betaActive),
    getBotPremiumEnabled(userId),
  ]);
  const limit = entitlement.hasPremium ? (BOT_SERVER_LIMIT[entitlement.plan] ?? 0) : 0;
  return { entitlement, premiumEnabled, limit };
}
