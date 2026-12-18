'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Icon, IconSelect, FlagIcon, currencyFlag, PaymentTrustBadges, PromoCodeCard } from '@ciszu/ui';
import {
  CURRENCIES,
  PREMIUM_PLANS,
  convertFromUsd,
  formatLocalMoney,
  getStoredCurrency,
  listPrice,
  normalizeCurrency,
  setStoredCurrency,
  type BillingCycle,
  type CurrencyCode,
  type DiscountQuote,
  type PremiumPlan,
  type PremiumPlanId,
} from '@ciszunetwork/utils';
import { supabase } from '@/config/supabase';
import { useClientI18n } from '@/hooks/useClientI18n';
import { usePageTitle } from '@/lib/usePageTitle';
import { INVITE_URL } from '@/lib/i18n';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';
import { INFO_THEME as THEME } from '@/components/layout/pageTheme';
import { PLAN_AUDIENCE_EN, PLAN_FEATURES_EN, PLAN_TAGLINE_EN, PREMIUM_COPY } from '@/lib/premiumContent';

interface PremiumPayload {
  loggedIn: boolean;
  userId: string | null;
  betaActive: boolean;
  entitlement: {
    plan: string;
    source: 'free' | 'paid' | 'beta_trial' | 'staff' | 'legacy';
    hasPremium: boolean;
    trialAvailable: boolean;
    trialActive: boolean;
    trialPaused: boolean;
    trialPlan: string;
    trialPlanName: string;
    paidActive: boolean;
    paidPlan: string | null;
    staffBlocked: boolean;
    trialDisabled: boolean;
    grantedPlan: string | null;
  };
  trial: {
    available: boolean;
    active: boolean;
    paused: boolean;
    disabled: boolean;
    plan: string;
    planName: string;
  };
  paid: {
    plan_id: string;
    billing_cycle: string;
    status: string;
    current_period_end: string | null;
    active: boolean;
  } | null;
  staff: { blocked: boolean; trialDisabled: boolean; grantedPlan: string | null } | null;
  premiumEnabled: boolean;
  limit: number;
  canPurchase: boolean;
  flags: { crypto: boolean; card: boolean; paypal: boolean };
  orders?: Array<{
    id: string;
    plan_id: string;
    billing_cycle: string;
    amount_cents: number;
    currency: string;
    status: string;
    created_at: string;
    fulfilled_at: string | null;
  }>;
}

interface PremiumClientProps {
  initial: PremiumPayload;
  discordLoggedIn: boolean;
  hasBotInServer: boolean;
}

const CARD_PLANS: PremiumPlanId[] = ['gold', 'diamond', 'platinum'];
const COMPARE_PLANS: PremiumPlanId[] = ['free', 'beta', 'gold', 'diamond', 'platinum', 'lifetime'];

const TX = {
  es: {
    loginRequired: 'Inicia sesión con Discord para contratar',
    blocked: 'Premium suspendido por staff',
    cryptoOff: 'Pago cripto no disponible ahora',
    activePlan: 'Plan activo',
    switchPlan: 'Cambiar a este plan',
    buyWithTrial: 'Suscribirme',
    cta: 'Elegir plan',
    cancel: 'Cancelar suscripción',
    cancelConfirm: '¿Cancelar tu suscripción pagada? Se aplicará de inmediato y no hay reembolsos. Si la beta sigue activa, recuperarás el free trial.',
    canceled: 'Suscripción cancelada. Si la beta sigue activa, tu free trial vuelve automáticamente.',
    processing: 'Redirigiendo al pago…',
    loginDiscord: 'Inicia sesión con Discord',
    current: 'Tu estado actual',
    betaActiveTitle: 'Beta abierta · Free Trial automático',
    betaActiveBody: 'Mientras la beta esté activa tienes Dorado (Beta Trial) sin reclamar nada. Puedes comprar cualquier plan pagado igualmente: tu suscripción reemplaza al free trial mientras esté activa.',
    betaPausedTitle: 'Free Trial en pausa',
    betaPausedBody: 'Todavía tienes el free trial de beta disponible, pero tu suscripción pagada lo reemplaza mientras esté activa. Si quieres volver a usar el free trial, cancela tu suscripción o espera a que venza.',
    betaTrialDisabled: 'Tu free trial de beta fue desactivado por staff. Puedes contratar un plan pagado si lo deseas.',
    betaEnded: 'La beta terminó: el free trial ya no está disponible. Solo conservas el premium si tienes una suscripción pagada activa.',
    staffBlocked: 'Un miembro del staff desactivó el premium de esta cuenta. Contacta a soporte si crees que es un error.',
    staffPlan: 'Plan otorgado por staff',
    noPremium: 'Ahora mismo no tienes un plan Premium activo.',
    paidUntil: 'Vigente hasta',
    lifetime: 'De por vida',
    payWithCrypto: 'Pago con cripto vía NOWPayments. Tarjetas y PayPal siguen desactivados.',
    paymentSuccessTitle: 'Pago recibido',
    paymentSuccessBody: 'Estamos confirmando el pago con NOWPayments. Tu plan se activará automáticamente en unos segundos.',
    paymentCancel: 'Pago cancelado. No se realizó ningún cargo.',
    checkoutError: 'No se pudo iniciar el pago',
    errBlocked: 'Tu premium está deshabilitado por staff.',
    errCrypto: 'El pago cripto no está habilitado.',
    errNotLogged: 'Inicia sesión con Discord primero.',
    errGeneric: 'Inténtalo de nuevo en unos instantes.',
    switchWarn: 'El nuevo plan reemplaza al actual; el periodo se recalcula desde ahora y no hay reembolsos. ¿Continuar?',
  },
  en: {
    loginRequired: 'Log in with Discord to subscribe',
    blocked: 'Premium suspended by staff',
    cryptoOff: 'Crypto payment unavailable right now',
    activePlan: 'Active plan',
    switchPlan: 'Switch to this plan',
    buyWithTrial: 'Subscribe',
    cta: 'Choose plan',
    cancel: 'Cancel subscription',
    cancelConfirm: 'Cancel your paid subscription? It ends immediately with no refunds. If the beta is still active you will return to the free trial.',
    canceled: 'Subscription canceled. If the beta is still active, your free trial returns automatically.',
    processing: 'Redirecting to payment…',
    loginDiscord: 'Log in with Discord',
    current: 'Your current status',
    betaActiveTitle: 'Open beta · automatic Free Trial',
    betaActiveBody: 'While the beta is active you get Gold (Beta Trial) automatically, with nothing to claim. You can still buy any paid plan: your subscription replaces the free trial while active.',
    betaPausedTitle: 'Free Trial paused',
    betaPausedBody: 'You still have the beta free trial available, but your paid subscription replaces it while active. To use the free trial again, cancel your subscription or wait until it expires.',
    betaTrialDisabled: 'Your beta free trial was disabled by staff. You can still buy a paid plan if you want.',
    betaEnded: 'The beta ended: the free trial is no longer available. You only keep premium with an active paid subscription.',
    staffBlocked: 'A staff member disabled premium on this account. Contact support if you think this is a mistake.',
    staffPlan: 'Plan granted by staff',
    noPremium: 'You do not have an active Premium plan right now.',
    paidUntil: 'Active until',
    lifetime: 'Lifetime',
    payWithCrypto: 'Crypto payment via NOWPayments. Cards and PayPal remain disabled.',
    paymentSuccessTitle: 'Payment received',
    paymentSuccessBody: 'We are confirming the payment with NOWPayments. Your plan will activate automatically in a few seconds.',
    paymentCancel: 'Payment canceled. No charge was made.',
    checkoutError: 'Could not start checkout',
    errBlocked: 'Your premium is disabled by staff.',
    errCrypto: 'Crypto payment is not enabled.',
    errNotLogged: 'Log in with Discord first.',
    errGeneric: 'Try again in a few moments.',
    switchWarn: 'The new plan replaces the current one; its period starts now and there are no refunds. Continue?',
  },
} as const;

function planCopy(plan: PremiumPlan, lang: 'es' | 'en') {
  if (lang === 'en') {
    return {
      tagline: PLAN_TAGLINE_EN[plan.id],
      audience: PLAN_AUDIENCE_EN[plan.id],
      features: PLAN_FEATURES_EN[plan.id],
    };
  }
  return { tagline: plan.tagline, audience: plan.audience, features: plan.features };
}

const PLAN_LABEL: Record<string, { es: string; en: string }> = {
  free: { es: 'Free', en: 'Free' },
  gold: { es: 'Dorado', en: 'Gold' },
  diamond: { es: 'Diamante', en: 'Diamond' },
  platinum: { es: 'Platino', en: 'Platinum' },
  lifetime: { es: 'De por vida', en: 'Lifetime' },
};

export default function PremiumClient({ initial, discordLoggedIn, hasBotInServer }: PremiumClientProps) {
  usePageTitle('PREMIUM');
  const { lang, dict } = useClientI18n();
  const isEn = lang.startsWith('en');
  const c = PREMIUM_COPY[isEn ? 'en' : 'es'];
  const tx = TX[isEn ? 'en' : 'es'];
  const [premium, setPremium] = useState<PremiumPayload>(initial);
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [ciszuToken, setCiszuToken] = useState<string | null>(null);
  const [quotes, setQuotes] = useState<Record<string, DiscountQuote>>({});

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/premium/status', { cache: 'no-store' });
      if (res.ok) setPremium((await res.json()) as PremiumPayload);
    } catch {
      /* se conserva el estado actual */
    }
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setCiszuToken(data.session?.access_token ?? null);
      })
      .catch(() => undefined);
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setCiszuToken(session?.access_token ?? null);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const quotesTargets = (['gold', 'diamond', 'platinum', 'lifetime'] as const)
      .map((planId) => {
        const plan = PREMIUM_PLANS.find((item) => item.id === planId);
        if (!plan) return null;
        const planCycle = planId === 'lifetime' ? 'lifetime' : cycle;
        const amount = planId === 'lifetime' ? (plan.lifetimeUsd ?? 100) : cycle === 'annual' ? plan.annualUsd ?? 0 : plan.monthlyUsd ?? 0;
        return {
          key: `${planId}:${planCycle}`,
          target_type: 'premium_plan',
          target_id: planId,
          target_slug: planId,
          identifiers: [planId, `${planId}:${planCycle}`],
          amount,
          currency: 'USD',
          metadata: { plan_id: planId, billing_cycle: planCycle, website: 'ciszubot' },
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
    fetch('/api/discounts/quote', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(ciszuToken ? { Authorization: `Bearer ${ciszuToken}` } : {}),
      },
      body: JSON.stringify({ items: quotesTargets }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        const payload = data as { quotes?: DiscountQuote[] } | null;
        if (!active || !Array.isArray(payload?.quotes)) return;
        const next: Record<string, DiscountQuote> = {};
        for (const quote of payload.quotes) {
          if (quote.key) next[quote.key] = quote;
        }
        setQuotes(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [cycle, ciszuToken]);

  useEffect(() => {
    const applyStored = (code: string) => setCurrency(normalizeCurrency(code));
    applyStored(getStoredCurrency());
    const onCurrency = (event: Event) => applyStored(String((event as CustomEvent).detail ?? 'USD'));
    window.addEventListener('ciszu:currency-changed', onCurrency);
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        const token = data.session?.access_token;
        if (!token) return null;
        return fetch('/api/auth/account/preferences', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        }).then((res) => (res.ok ? res.json() : null));
      })
      .then((payload: unknown) => {
        const pref = (payload as { preferences?: { currency?: string } } | null)?.preferences?.currency;
        if (active && pref) {
          const code = setStoredCurrency(pref, { silent: true });
          setCurrency(code);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
      window.removeEventListener('ciszu:currency-changed', onCurrency);
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment');
    if (payment === 'cancel') {
      setMessage(tx.paymentCancel);
    } else if (payment === 'success') {
      setMessage(tx.paymentSuccessBody);
      void refresh();
      const t1 = window.setTimeout(() => void refresh(), 3000);
      const t2 = window.setTimeout(() => void refresh(), 8000);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
  }, [refresh, tx.paymentCancel, tx.paymentSuccessBody]);

  const displayMoney = (amountUsd: number) => formatLocalMoney(convertFromUsd(amountUsd, currency), currency);
  const changeCurrency = (next: string) => {
    const code = normalizeCurrency(next);
    setCurrency(code);
    setStoredCurrency(code);
  };
  const paidPlans = useMemo(() => PREMIUM_PLANS.filter((plan) => CARD_PLANS.includes(plan.id)), []);
  const lifetime = PREMIUM_PLANS.find((plan) => plan.id === 'lifetime')!;
  const free = PREMIUM_PLANS.find((plan) => plan.id === 'free')!;
  const betaPlan = PREMIUM_PLANS.find((plan) => plan.id === 'beta')!;
  const lifetimeQuote = quotes['lifetime:lifetime'];
  const lifetimeBase = lifetime.lifetimeUsd ?? 100;
  const lifetimeFinal = lifetimeQuote ? lifetimeQuote.final_amount : lifetimeBase;

  const loggedIn = Boolean(discordLoggedIn && premium.loggedIn);
  const blocked = premium.entitlement.staffBlocked;
  const paidActive = Boolean(premium.paid?.active);
  const paidPlan = premium.paid?.active ? premium.paid.plan_id : null;
  const entity = premium.entitlement;
  const planLabel = (plan: string) => (PLAN_LABEL[plan] ?? { es: plan, en: plan })[isEn ? 'en' : 'es'];

  const comparison: { label: string; values: Record<PremiumPlanId, string | boolean> }[] = [
    {
      label: c.compareServers,
      values: { free: '0', beta: '3', gold: '3', diamond: '8', platinum: '20', lifetime: '20' },
    },
    { label: c.compareMusic, values: { free: false, beta: true, gold: true, diamond: true, platinum: true, lifetime: true } },
    { label: c.compareSearch, values: { free: false, beta: true, gold: true, diamond: true, platinum: true, lifetime: true } },
    { label: c.compareEmbeds, values: { free: false, beta: true, gold: true, diamond: true, platinum: true, lifetime: true } },
    { label: c.compareDrops, values: { free: false, beta: true, gold: true, diamond: true, platinum: true, lifetime: true } },
    { label: c.compareAnalytics, values: { free: false, beta: false, gold: false, diamond: true, platinum: true, lifetime: true } },
    { label: c.compareSupport, values: { free: false, beta: false, gold: false, diamond: true, platinum: true, lifetime: true } },
    { label: c.compareLifetime, values: { free: false, beta: false, gold: false, diamond: false, platinum: false, lifetime: true } },
  ];

  const handleCheckout = async (planId: string, selectedCycle: BillingCycle) => {
    if (busyPlan) return;
    if (!loggedIn) {
      setError(tx.errNotLogged);
      return;
    }
    if (blocked) {
      setError(tx.errBlocked);
      return;
    }
    if (!premium.flags.crypto) {
      setError(tx.errCrypto);
      return;
    }
    if (paidActive && paidPlan !== planId) {
      if (!window.confirm(tx.switchWarn)) return;
    }
    setBusyPlan(planId);
    setError('');
    setMessage(tx.processing);
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `cz-${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
      const res = await fetch('/api/premium/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(ciszuToken ? { Authorization: `Bearer ${ciszuToken}` } : {}),
        },
        body: JSON.stringify({ plan_id: planId, billing_cycle: selectedCycle, idempotency_key: idempotencyKey, currency }),
      });
      const data = (await res.json().catch(() => ({}))) as { checkout_url?: string; error?: string };
      if (!res.ok || !data.checkout_url) {
        const friendly =
          data.error === 'premium_blocked'
            ? tx.errBlocked
            : data.error === 'crypto_disabled'
              ? tx.errCrypto
              : data.error === 'no_auth'
                ? tx.errNotLogged
                : `${tx.checkoutError} (${data.error ?? res.status})`;
        throw new Error(friendly);
      }
      window.location.assign(data.checkout_url);
    } catch (err) {
      setBusyPlan(null);
      setMessage('');
      setError(err instanceof Error ? err.message : tx.errGeneric);
    }
  };

  const cancelSubscription = async () => {
    if (busyPlan) return;
    if (!window.confirm(tx.cancelConfirm)) return;
    setBusyPlan('cancel');
    setError('');
    try {
      const res = await fetch('/api/premium/cancel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(ciszuToken ? { Authorization: `Bearer ${ciszuToken}` } : {}),
        },
      });
      const data = (await res.json().catch(() => ({}))) as Partial<PremiumPayload> & { error?: string };
      if (!res.ok) throw new Error(data.error || tx.errGeneric);
      setPremium(data as PremiumPayload);
      setMessage(tx.canceled);
      void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : tx.errGeneric);
    } finally {
      setBusyPlan(null);
    }
  };

  const planAction = (planId: string) => {
    if (!loggedIn) return { label: tx.loginRequired, disabled: true, action: 'login' as const };
    if (blocked) return { label: tx.blocked, disabled: true, action: 'blocked' as const };
    if (!premium.flags.crypto) return { label: tx.cryptoOff, disabled: true, action: 'none' as const };
    if (paidActive && paidPlan === planId) return { label: tx.activePlan, disabled: true, action: 'active' as const };
    return {
      label: paidActive ? tx.switchPlan : entity.trialActive || premium.betaActive ? tx.buyWithTrial : tx.cta,
      disabled: Boolean(busyPlan),
      action: 'checkout' as const,
    };
  };

  const statusBanner = (() => {
    if (!loggedIn) {
      return (
        <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-amber-400/40 bg-amber-400/10 px-5 py-4 text-sm text-amber-100">
          <p className="font-bold">{tx.current}: {dict.premiumPage.loginCta}</p>
          <p className="mt-1 text-white/70">{c.login}</p>
          <Link href="/login?next=/premium" className="mt-3 inline-flex rounded-xl bg-amber-400/20 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-amber-200 hover:bg-amber-400/30">
            {tx.loginDiscord}
          </Link>
        </div>
      );
    }
    if (blocked) {
      return (
        <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-rose-400/40 bg-rose-400/10 px-5 py-4 text-sm text-rose-100">
          <p className="font-bold">{tx.blocked}</p>
          <p className="mt-1 text-white/65">{tx.staffBlocked}</p>
        </div>
      );
    }
    return (
      <div className="mx-auto mt-6 max-w-4xl space-y-3">
        <div className={`rounded-2xl border px-5 py-4 ${entity.hasPremium ? 'border-emerald-400/35 bg-emerald-400/10' : 'border-white/10 bg-white/[0.04]'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.25em] text-white/45">{tx.current}</p>
              <p className="mt-1 font-header text-2xl font-black text-white">
                {entity.hasPremium ? planLabel(entity.plan) : 'Free'}
                {entity.source === 'beta_trial' && (
                  <span className="ml-2 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-amber-200">Beta Trial</span>
                )}
                {entity.source === 'staff' && (
                  <span className="ml-2 rounded-full border border-fuchsia-300/40 bg-fuchsia-400/15 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-fuchsia-200">{tx.staffPlan}</span>
                )}
                {entity.source === 'paid' && (
                  <span className="ml-2 rounded-full border border-emerald-300/40 bg-emerald-400/15 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-emerald-200">Premium</span>
                )}
              </p>
              <p className="mt-1 text-xs text-white/55">
                {entity.hasPremium
                  ? entity.source === 'beta_trial'
                    ? (isEn ? 'Automatic free trial during beta · 3 premium servers' : 'Free trial automático durante la beta · 3 servidores premium')
                    : entity.source === 'paid' && premium.paid
                      ? `${tx.paidUntil}: ${premium.paid.current_period_end ? new Date(premium.paid.current_period_end).toLocaleDateString() : tx.lifetime}`
                      : entity.source === 'staff'
                        ? `${tx.staffPlan}: ${planLabel(entity.plan)}`
                        : ''
                  : tx.noPremium}
              </p>
            </div>
            {paidActive && (
              <button
                type="button"
                onClick={() => void cancelSubscription()}
                disabled={busyPlan !== null}
                className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-rose-200 disabled:opacity-50"
              >
                {tx.cancel}
              </button>
            )}
          </div>
          {premium.betaActive && premium.trial.available && paidActive && (
            <p className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs text-amber-100">
              <strong className="font-black uppercase tracking-widest">{tx.betaPausedTitle}.</strong> {tx.betaPausedBody}
            </p>
          )}
          {premium.betaActive && premium.trial.disabled && (
            <p className="mt-3 text-xs text-white/60">{tx.betaTrialDisabled}</p>
          )}
          {!premium.betaActive && !entity.hasPremium && (
            <p className="mt-3 text-xs text-white/60">{tx.betaEnded}</p>
          )}
        </div>
        {message && (
          <div className="rounded-xl border border-cyan-400/25 bg-cyan-400/10 px-4 py-3 text-xs text-cyan-100">{message}</div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 text-xs text-rose-200">{error}</div>
        )}
      </div>
    );
  })();

  return (
    <div className="relative min-h-screen overflow-hidden pt-24 pb-20">
      <PageAmbience />
      <div className="relative mx-auto max-w-screen-xl px-4">
        <Link href="/" className={`inline-flex items-center gap-2 text-sm font-semibold ${THEME.accent} hover:underline`}>
          <Icon name="arrow-back" size={16} /> {dict.premiumPage.modalBack}
        </Link>

        <PageReveal>
          <header className="mx-auto mt-8 max-w-4xl text-center">
            <p className={`text-[11px] font-black uppercase tracking-[0.35em] ${THEME.accent}`}>{c.kicker}</p>
            <h1 className="mt-3 font-header text-4xl font-black tracking-tight text-white md:text-6xl">{c.title}</h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-white/60">{c.subtitle}</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {premium.betaActive ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/10 px-4 py-1.5 text-[10px] font-black uppercase tracking-widest text-amber-300">
                  <Icon name="clock" size={12} /> {c.beta} · {c.betaNote}
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-[10px] font-black uppercase tracking-widest text-white/55">
                  <Icon name="clock" size={12} /> {isEn ? 'Beta ended' : 'Beta finalizada'}
                </span>
              )}
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-300">
                <Icon name="shield" size={12} /> {c.secure}
              </span>
            </div>
          </header>
        </PageReveal>

        <div className="mx-auto mt-8 grid max-w-5xl grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { value: '20', label: c.statsServers },
            { value: '99.9%', label: c.statsUptime },
            { value: '24/7', label: c.statsSupport },
            { value: 'PCI', label: c.statsSecure },
          ].map((stat) => (
            <div key={stat.label} className={`rounded-2xl border p-4 text-center ${THEME.border} ${THEME.card}`}>
              <p className="font-header text-xl font-black text-white">{stat.value}</p>
              <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-white/40">{stat.label}</p>
            </div>
          ))}
        </div>

        {statusBanner}

        <div className="mx-auto mt-6 max-w-2xl">
          <PromoCodeCard website="ciszubot" showHistory={false} />
        </div>

        {loggedIn && !hasBotInServer && (
          <div className="mx-auto mt-4 max-w-3xl rounded-2xl border border-amber-400/40 bg-amber-400/10 px-5 py-4 text-sm text-amber-200">
            {c.bot}{' '}
            <a href={INVITE_URL} target="_blank" rel="noopener noreferrer" className="font-bold underline">
              {dict.premiumPage.inviteCta}
            </a>
          </div>
        )}

        {premium.betaActive && (
          <section className="mx-auto mt-10 max-w-5xl rounded-3xl border border-amber-400/30 bg-gradient-to-br from-amber-400/10 via-amber-300/5 to-transparent p-6 md:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-300">{c.trialBadge}</p>
                <h2 className="mt-1 font-header text-2xl font-black text-white">{tx.betaActiveTitle}</h2>
                <p className="mt-2 max-w-2xl text-sm text-white/55">{tx.betaActiveBody}</p>
                {entity.trialActive && (
                  <p className="mt-2 text-xs font-bold text-emerald-200">
                    {isEn ? 'Active right now: Gold (Beta Trial) · 3 premium servers' : 'Activo ahora: Dorado (Beta Trial) · 3 servidores premium'}
                  </p>
                )}
              </div>
              <div className="rounded-2xl border border-amber-400/30 bg-black/20 px-5 py-4 text-center">
                <p className="font-header text-2xl font-black text-amber-300">$0</p>
                <p className="text-[9px] font-bold uppercase tracking-widest text-white/40">{c.trialServers}</p>
                {betaPlan && <p className="mt-1 text-[8px] uppercase tracking-widest text-white/35">{betaPlan.name}</p>}
              </div>
            </div>
          </section>
        )}

        <section className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className={`text-[11px] font-black uppercase tracking-[0.3em] ${THEME.accent}`}>{c.plans}</h2>
              <p className="mt-1 text-sm text-white/45">{c.billedBy}</p>
              <p className="mt-1 text-[10px] text-white/35">{tx.payWithCrypto}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <IconSelect<BillingCycle>
                value={cycle}
                onChange={setCycle}
                ariaLabel={isEn ? 'Billing period' : 'Periodo de facturación'}
                options={[
                  {
                    value: 'monthly',
                    label: c.monthly,
                    icon: <Icon name="clock" size={14} className="text-neon-blue" />,
                  },
                  {
                    value: 'annual',
                    label: c.annual,
                    icon: <Icon name="calendar" size={14} className="text-emerald-300" />,
                  },
                ]}
              />
              <IconSelect<CurrencyCode>
                value={currency}
                onChange={changeCurrency}
                ariaLabel={isEn ? 'Currency' : 'Moneda'}
                options={CURRENCIES.map((item) => ({
                  value: item.code,
                  label: item.code,
                  hint: item.label,
                  icon: <FlagIcon code={currencyFlag(item.code)} className="w-5 h-3.5" />,
                }))}
              />
            </div>
          </div>
          <p className="mt-2 text-[10px] text-white/30">{c.rateNote}</p>

          <div className="mt-6 grid gap-5 lg:grid-cols-3">
            {paidPlans.map((plan) => {
              const copy = planCopy(plan, isEn ? 'en' : 'es');
              const original = listPrice(plan, cycle);
              const quote = quotes[`${plan.id}:${cycle}`];
              const final = quote ? quote.final_amount : original;
              const activeDiscount = Boolean(quote?.applied);
              const discountPercent = quote?.applied?.percent ?? 0;
              const action = planAction(plan.id);
              const includedByTrial = entity.trialActive && plan.id === 'gold';
              return (
                <article
                  key={plan.id}
                  className={`relative overflow-hidden rounded-3xl border p-6 transition hover:-translate-y-1 ${
                    plan.popular ? 'border-cyan-400/50 shadow-[0_0_50px_-20px_rgba(34,211,238,0.6)]' : THEME.border
                  } ${THEME.card}`}
                  style={{ backgroundImage: `linear-gradient(145deg, ${plan.colorFrom}22, transparent 55%)` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-white" style={{ background: `linear-gradient(90deg, ${plan.colorFrom}, ${plan.colorTo})` }}>
                      {plan.name}
                    </span>
                    {plan.popular && <span className="text-[9px] font-black uppercase tracking-widest text-cyan-300">{c.popularBadge}</span>}
                  </div>
                  <h3 className="mt-4 font-header text-xl font-black text-white">{copy.tagline}</h3>
                  <p className="mt-1 text-xs text-white/45">{copy.audience}</p>
                  <div className="mt-5 flex items-end gap-2">
                    {final !== null && (
                      <span className="font-header text-4xl font-black text-white">
                        {displayMoney(final)}
                      </span>
                    )}
                    <span className="pb-1 text-[10px] uppercase tracking-widest text-white/40">
                      {cycle === 'monthly' ? c.perMonth : c.perYear}
                    </span>
                  </div>
                  {activeDiscount && original !== null && final !== null && (
                    <p className="mt-1 text-xs text-white/35">
                      {c.original}: <span className="line-through">{displayMoney(original)}</span>{' '}
                      <span className="ml-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[9px] font-black text-emerald-300">
                        {c.discountBadge} -{discountPercent}%
                      </span>
                    </p>
                  )}
                  {activeDiscount && quote?.reason && (
                    <p className="mt-1 text-[10px] leading-relaxed text-emerald-200/70">
                      {quote.state_label ? `${quote.state_label}: ` : ''}{quote.reason}
                    </p>
                  )}
                  <p className="mt-3 text-xs font-bold uppercase tracking-widest text-white/50">
                    {plan.serverLimit} {c.servers}
                  </p>
                  {includedByTrial && (
                    <p className="mt-2 inline-flex rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-amber-200">
                      {isEn ? 'Included in Beta Trial' : 'Incluido en Beta Trial'}
                    </p>
                  )}
                  <ul className="mt-4 space-y-2 text-sm text-white/65">
                    {copy.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2">
                        <Icon name="check" size={14} className="mt-0.5 shrink-0 text-emerald-300" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                  {action.action === 'login' ? (
                    <Link
                      href="/login?next=/premium"
                      className="mt-6 block w-full rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-5 py-3 text-center font-header text-[10px] font-black uppercase tracking-widest text-white"
                    >
                      {action.label}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={action.disabled}
                      onClick={() => void handleCheckout(plan.id, plan.id === 'lifetime' ? 'lifetime' : cycle)}
                      className="mt-6 w-full rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-5 py-3 font-header text-[10px] font-black uppercase tracking-widest text-white transition enabled:hover:scale-[1.02] enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {busyPlan === plan.id ? tx.processing : action.label}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </section>

        <section className="mt-12 grid gap-5 lg:grid-cols-2">
          <article className={`rounded-3xl border p-6 ${THEME.border} ${THEME.card}`}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-header text-xl font-black text-white">{c.lifetimeCard}</h2>
              <span className="rounded-full border border-teal-400/30 bg-teal-400/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-teal-300">
                {lifetime.badge}
              </span>
            </div>
            <p className="mt-2 text-sm text-white/50">{c.lifetimePriceNote}</p>
            <p className="mt-5 font-header text-4xl font-black text-white">{displayMoney(lifetimeFinal)}</p>
            {lifetimeQuote?.applied && (
              <p className="mt-1 text-xs text-white/35">
                {c.original}: <span className="line-through">{displayMoney(lifetimeBase)}</span>{' '}
                <span className="ml-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[9px] font-black text-emerald-300">
                  {c.discountBadge} -{lifetimeQuote.applied.percent}%
                </span>
              </p>
            )}
            {lifetimeQuote?.applied && lifetimeQuote.reason && (
              <p className="mt-1 text-[10px] leading-relaxed text-emerald-200/70">
                {lifetimeQuote.state_label ? `${lifetimeQuote.state_label}: ` : ''}{lifetimeQuote.reason}
              </p>
            )}
            <p className="text-[10px] uppercase tracking-widest text-white/40">{c.oneTime}</p>
            <ul className="mt-4 space-y-2 text-sm text-white/65">
              {planCopy(lifetime, isEn ? 'en' : 'es').features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <Icon name="check" size={14} className="mt-0.5 shrink-0 text-emerald-300" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            {(() => {
              const action = planAction(lifetime.id);
              return action.action === 'login' ? (
                <Link
                  href="/login?next=/premium"
                  className="mt-6 block w-full rounded-xl border border-teal-400/40 bg-teal-400/10 px-5 py-3 text-center font-header text-[10px] font-black uppercase tracking-widest text-teal-200"
                >
                  {action.label}
                </Link>
              ) : (
                <button
                  type="button"
                  disabled={action.disabled}
                  onClick={() => void handleCheckout(lifetime.id, 'lifetime')}
                  className="mt-6 w-full rounded-xl border border-teal-400/40 bg-teal-400/10 px-5 py-3 font-header text-[10px] font-black uppercase tracking-widest text-teal-200 transition enabled:hover:bg-teal-400/20 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {busyPlan === lifetime.id ? tx.processing : action.label}
                </button>
              );
            })()}
          </article>

          <article className={`rounded-3xl border p-6 ${THEME.border} ${THEME.card}`}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-header text-xl font-black text-white">{c.freeCard}</h2>
              <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-white/50">
                {free.badge}
              </span>
            </div>
            <p className="mt-2 text-sm text-white/50">{c.freePriceNote}</p>
            <p className="mt-5 font-header text-4xl font-black text-white">$0</p>
            <ul className="mt-4 space-y-2 text-sm text-white/65">
              {planCopy(free, isEn ? 'en' : 'es').features.map((feature) => (
                <li key={feature} className="flex items-start gap-2">
                  <Icon name="check" size={14} className="mt-0.5 shrink-0 text-white/40" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[10px] uppercase tracking-widest text-white/30">{c.freeNote}</p>
          </article>
        </section>

        <section className="mt-12">
          <h2 className={`text-[11px] font-black uppercase tracking-[0.3em] ${THEME.accent}`}>{c.compare}</h2>
          <div className={`mt-4 overflow-x-auto rounded-2xl border ${THEME.border} ${THEME.card}`}>
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[9px] uppercase tracking-widest text-white/40">
                  <th className="p-4">{c.comparisonFeature}</th>
                  {COMPARE_PLANS.map((id) => (
                    <th key={id} className="p-4 text-center">{PREMIUM_PLANS.find((plan) => plan.id === id)?.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {comparison.map((row) => (
                  <tr key={row.label} className="border-b border-white/5 last:border-0">
                    <td className="p-4 text-white/65">{row.label}</td>
                    {COMPARE_PLANS.map((id) => {
                      const value = row.values[id];
                      return (
                        <td key={id} className="p-4 text-center">
                          {typeof value === 'boolean' ? (
                            <Icon name={value ? 'check' : 'x'} size={14} className={value ? 'mx-auto text-emerald-300' : 'mx-auto text-white/20'} />
                          ) : (
                            <span className="font-bold text-white/75">{value}</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {premium.orders && premium.orders.length > 0 && (
          <section className="mx-auto mt-12 max-w-5xl">
            <h2 className={`text-[11px] font-black uppercase tracking-[0.3em] ${THEME.accent}`}>
              {isEn ? 'Premium orders' : 'Órdenes Premium'}
            </h2>
            <div className={`mt-4 overflow-x-auto rounded-2xl border ${THEME.border} ${THEME.card}`}>
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[9px] uppercase tracking-widest text-white/40">
                    <th className="p-4">{isEn ? 'Date' : 'Fecha'}</th>
                    <th className="p-4">{isEn ? 'Plan' : 'Plan'}</th>
                    <th className="p-4">{isEn ? 'Amount' : 'Importe'}</th>
                    <th className="p-4">{isEn ? 'Status' : 'Estado'}</th>
                  </tr>
                </thead>
                <tbody>
                  {premium.orders.slice(0, 8).map((order) => (
                    <tr key={order.id} className="border-b border-white/5 last:border-0">
                      <td className="p-4 text-white/45">{new Date(order.created_at).toLocaleDateString()}</td>
                      <td className="p-4 font-bold text-white/75">{planLabel(order.plan_id)} · {order.billing_cycle}</td>
                      <td className="p-4 text-white/65">{formatLocalMoney(order.amount_cents / 100, order.currency || 'USD')}</td>
                      <td className="p-4 uppercase tracking-widest text-white/45">{order.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="mt-12 grid gap-5 lg:grid-cols-2">
          <div className={`rounded-3xl border p-6 ${THEME.border} ${THEME.card}`}>
            <h2 className={`text-[11px] font-black uppercase tracking-[0.3em] ${THEME.accent}`}>{c.discountHistory}</h2>
            <div className="mt-4 space-y-2">
              {PREMIUM_PLANS.filter((plan) => Boolean(quotes[`${plan.id}:${plan.id === 'lifetime' ? 'lifetime' : cycle}`]?.applied)).map((plan) => {
                const planCycle = plan.id === 'lifetime' ? 'lifetime' : cycle;
                const quote = quotes[`${plan.id}:${planCycle}`];
                if (!quote?.applied) return null;
                return (
                  <div key={plan.id} className="rounded-xl border border-white/10 bg-black/20 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-white">{plan.name}</p>
                        <p className="text-[10px] uppercase tracking-widest text-white/35">
                          {c.discountExpires}: {quote.applied.expires_at ? new Date(quote.applied.expires_at).toLocaleDateString('es-VE') : c.indefinite}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-emerald-400/15 px-3 py-1 text-[10px] font-black text-emerald-300">-{quote.applied.percent}% {c.active}</span>
                    </div>
                    <p className="mt-1.5 text-[10px] leading-relaxed text-white/45">
                      {quote.applied.state_label}: {quote.applied.reason}
                    </p>
                  </div>
                );
              })}
              {!PREMIUM_PLANS.some((plan) => Boolean(quotes[`${plan.id}:${plan.id === 'lifetime' ? 'lifetime' : cycle}`]?.applied)) && (
                <p className="text-xs text-white/35">{isEn ? 'No active discounts for this billing period.' : 'No hay descuentos activos para este periodo.'}</p>
              )}
              <p className="text-[10px] text-white/30">{c.lifetimeNote} {c.freeNote}</p>
            </div>
          </div>

          <div className={`rounded-3xl border p-6 ${THEME.border} ${THEME.card}`}>
            <h2 className={`text-[11px] font-black uppercase tracking-[0.3em] ${THEME.accent}`}>{c.trust}</h2>
            <p className="mt-2 text-sm text-white/50">{c.trustBody}</p>
            <PaymentTrustBadges lang={isEn ? 'en' : 'es'} showHeader={false} className="mt-4" />
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Link href="/terms" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-bold text-white/60 transition hover:border-white/25 hover:text-white">
                <Icon name="file-text" size={12} /> {c.viewTerms}
              </Link>
              <Link href="/privacy" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-bold text-white/60 transition hover:border-white/25 hover:text-white">
                <Icon name="lock" size={12} /> {c.viewPrivacy}
              </Link>
              <Link href="/guidelines" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-bold text-white/60 transition hover:border-white/25 hover:text-white">
                <Icon name="shield" size={12} /> {c.viewGuidelines}
              </Link>
              <Link href="/settings" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-bold text-white/60 transition hover:border-white/25 hover:text-white">
                <Icon name="credit-card" size={12} /> {c.billingCta}
              </Link>
            </div>
          </div>
        </section>

        <section className="mx-auto mt-12 max-w-3xl rounded-2xl border border-rose-400/20 bg-rose-400/5 p-5 text-xs text-white/55">
          <p className="font-bold uppercase tracking-widest text-rose-300">{c.refundTitle}</p>
          <p className="mt-2">{c.refundBody}</p>
          <p className="mt-2">{c.termsBody}</p>
          <Link href="/terms" className="mt-3 inline-flex text-xs font-bold text-rose-200 underline">{c.termsLink}</Link>
        </section>

        <p className="mt-6 text-center text-[10px] text-white/30">
          {isEn
            ? 'Beta Trial is automatic while the project is in beta. Paid subscriptions are stored separately and survive the end of beta.'
            : 'El Beta Trial es automático mientras el proyecto esté en beta. Las suscripciones pagadas se guardan aparte y sobreviven al fin de la beta.'}
        </p>
      </div>
    </div>
  );
}
