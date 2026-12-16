import { describe, expect, it } from 'vitest';
import { resolvePremiumEntitlement } from '../src/premiumAccess';

const future = new Date(Date.now() + 30 * 86_400_000).toISOString();
const past = new Date(Date.now() - 86_400_000).toISOString();

describe('resolvePremiumEntitlement', () => {
  it('otorga Beta Trial automático en beta sin plan pagado', () => {
    const muzic = resolvePremiumEntitlement({ site: 'muzicmania', betaActive: true });
    expect(muzic).toMatchObject({ plan: 'vip', source: 'beta_trial', hasPremium: true, trialActive: true });
    const bot = resolvePremiumEntitlement({ site: 'ciszubot', betaActive: true });
    expect(bot).toMatchObject({ plan: 'gold', source: 'beta_trial', hasPremium: true, trialActive: true });
  });

  it('sin beta y sin plan pagado no hay premium', () => {
    expect(resolvePremiumEntitlement({ site: 'muzicmania', betaActive: false })).toMatchObject({
      plan: 'free',
      hasPremium: false,
      source: 'free',
    });
    expect(resolvePremiumEntitlement({ site: 'ciszubot', betaActive: false })).toMatchObject({
      plan: 'free',
      hasPremium: false,
    });
  });

  it('un plan pagado reemplaza al trial y lo deja en pausa mientras sigue la beta', () => {
    const paid = { plan_id: 'business', status: 'active', current_period_end: future };
    const res = resolvePremiumEntitlement({ site: 'muzicmania', betaActive: true, paid });
    expect(res).toMatchObject({
      plan: 'business',
      source: 'paid',
      hasPremium: true,
      paidActive: true,
      trialActive: false,
      trialPaused: true,
      trialAvailable: true,
    });
  });

  it('si la beta termina con plan pagado activo conserva el plan', () => {
    const paid = { plan_id: 'vip', status: 'active', current_period_end: future };
    const res = resolvePremiumEntitlement({ site: 'muzicmania', betaActive: false, paid });
    expect(res).toMatchObject({ plan: 'vip', source: 'paid', hasPremium: true, trialAvailable: false });
  });

  it('si vence o cancela el plan con beta activa recupera el trial', () => {
    for (const paid of [
      { plan_id: 'vip', status: 'active', current_period_end: past },
      { plan_id: 'vip', status: 'canceled', current_period_end: past },
    ]) {
      const res = resolvePremiumEntitlement({ site: 'muzicmania', betaActive: true, paid });
      expect(res).toMatchObject({ plan: 'vip', source: 'beta_trial', hasPremium: true, paidActive: false });
    }
  });

  it('staff puede bloquear todo el premium, desactivar trial o conceder Business', () => {
    const blocked = resolvePremiumEntitlement({
      site: 'muzicmania',
      betaActive: true,
      paid: { plan_id: 'vip', status: 'active', current_period_end: future },
      staff: { premium_blocked: true },
    });
    expect(blocked).toMatchObject({ plan: 'free', hasPremium: false, staffBlocked: true });

    const trialOff = resolvePremiumEntitlement({
      site: 'ciszubot',
      betaActive: true,
      staff: { trial_disabled: true },
    });
    expect(trialOff).toMatchObject({ plan: 'free', hasPremium: false, trialAvailable: false });

    const business = resolvePremiumEntitlement({
      site: 'muzicmania',
      betaActive: true,
      staff: { granted_plan: 'business' },
    });
    expect(business).toMatchObject({ plan: 'business', source: 'staff', hasPremium: true });

    const staffBeatsVipTrial = resolvePremiumEntitlement({
      site: 'muzicmania',
      betaActive: true,
      paid: { plan_id: 'vip', status: 'active', current_period_end: future },
      staff: { granted_plan: 'business' },
    });
    expect(staffBeatsVipTrial).toMatchObject({ plan: 'business', source: 'staff', paidActive: true });
  });

  it('lifetime de CiszuBot no vence y conserva máximo cupo', () => {
    const res = resolvePremiumEntitlement({
      site: 'ciszubot',
      betaActive: false,
      paid: { plan_id: 'lifetime', status: 'active', current_period_end: null },
    });
    expect(res).toMatchObject({ plan: 'lifetime', source: 'paid', hasPremium: true });
  });
});
