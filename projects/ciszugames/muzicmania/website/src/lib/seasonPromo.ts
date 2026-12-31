import 'server-only';
import { adminClient } from '@/app/api/auth/2fa/_lib';
import { isSeasonPromoFlagEnabled } from '@/lib/seasonServer';
import { matchSeasonPromoCode } from '@/lib/seasons';
import { resolveAgendaContext } from '@/lib/agendaServer';

export interface SeasonPromoOutcome {
  handled: boolean;
  status: number;
  body: Record<string, unknown>;
}

/**
 * Canjea un promo code automático de temporada (prefijo + año).
 * Si el código no pertenece al sistema de temporadas devuelve `handled: false`
 * para que el llamador continúe con el sistema legacy.
 */
export async function redeemSeasonPromoCode(userId: string, rawCode: string): Promise<SeasonPromoOutcome> {
  const resolved = await resolveAgendaContext(new Date(), userId);
  const current = resolved.season;
  const normalized = String(rawCode ?? '').trim().toUpperCase();
  let match = normalized && normalized === current.promoCode.toUpperCase()
    ? { season: current, isCurrent: true, expired: false }
    : matchSeasonPromoCode(rawCode);

  if (!match) return { handled: false, status: 200, body: {} };

  if (!(await isSeasonPromoFlagEnabled())) {
    return { handled: true, status: 409, body: { error: 'promo_disabled', message: 'Season promo codes are temporarily disabled.' } };
  }
  if (match.season.seasonKey !== current.seasonKey || match.expired) {
    match = { ...match, isCurrent: match.season.seasonKey === current.seasonKey, expired: true };
  }
  if (!match.isCurrent || match.expired) {
    return { handled: true, status: 409, body: { error: 'promo_expired', message: 'This seasonal promo code is not active.' } };
  }

  const season = current;
  const admin = adminClient() as any;
  const { data, error } = await admin.schema('muzicmania').rpc('redeem_season_promo', {
    p_user_id: userId,
    p_season_key: season.seasonKey,
    p_code: season.promoCode,
    p_xp: season.promoRewards.xp,
    p_beatz: season.promoRewards.beatz,
    p_coins: season.promoRewards.coins,
  });

  if (error) {
    const message = String(error.message ?? '');
    if (message.includes('promo_already_used')) {
      return { handled: true, status: 409, body: { error: 'promo_already_used', message: 'You already redeemed this season promo code.' } };
    }
    if (message.includes('promo_expired')) {
      return { handled: true, status: 409, body: { error: 'promo_expired', message: 'This seasonal promo code is not active.' } };
    }
    return { handled: true, status: 500, body: { error: 'promo_failed' } };
  }

  const row = Array.isArray(data) ? data[0] : data;
  return {
    handled: true,
    status: 200,
    body: {
      code: row?.code ?? season.promoCode,
      credited: Number(row?.rewards?.beatz ?? season.promoRewards.beatz),
      balance: Number(row?.beatz_balance ?? 0),
      xp: Number(row?.rewards?.xp ?? season.promoRewards.xp),
      coins: Number(row?.rewards?.coins ?? season.promoRewards.coins),
      season_balance: Number(row?.season_balance ?? 0),
      season_key: season.seasonKey,
      rewards: row?.rewards ?? season.promoRewards,
    },
  };
}
