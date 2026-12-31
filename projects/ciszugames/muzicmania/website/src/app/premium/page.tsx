'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import { Icon, IconSelect, FlagIcon, currencyFlag, PaymentTrustBadges, PromoCodeCard } from '@ciszu/ui';
import {
  CURRENCIES,
  convertFromUsd,
  formatLocalMoney,
  getStoredCurrency,
  normalizeCurrency,
  setStoredCurrency,
  type CurrencyCode,
  type DiscountQuote,
} from '@ciszunetwork/utils';
import { usePageTitle } from '@/lib/usePageTitle';
import { useAppStore } from '@/store';
import { supabase } from '@/config/supabase';
import { MUZIC_PLANS, getMuzicPlan, type MuzicPlan } from '@/lib/premium/plans';
import { openExternalOrCheckout } from '@/lib/embedNav';

type PlanId = 'free' | 'vip' | 'business';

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
    canceled_at: string | null;
    active: boolean;
  } | null;
  staff: {
    blocked: boolean;
    trialDisabled: boolean;
    grantedPlan: string | null;
  } | null;
  legacyRole: string | null;
  canPurchase: boolean;
  flags: { crypto: boolean; card: boolean; paypal: boolean };
}

const COPY = {
  es: {
    kicker: 'MuzicMania Premium',
    title: 'Sube el nivel de tu experiencia',
    subtitle: 'Sin anuncios, más historial, skins exclusivas y acceso anticipado. El juego sigue siendo gratis.',
    beta: 'Beta abierta',
    betaNote: 'El checkout está activo con cripto (NOWPayments).',
    plans: 'Planes',
    monthly: 'Mensual',
    annual: 'Anual',
    perMonth: '/mes',
    perYear: '/año',
    oneTime: 'pago único',
    off: 'OFF',
    original: 'Antes',
    checkoutSoon: 'Elegir plan',
    activePlan: 'Plan activo',
    currentPlan: 'Plan actual',
    alreadyTitle: 'Tu suscripción',
    billing: 'Gestionar facturación',
    popular: 'Popular',
    free: 'Gratis',
    features: 'Incluye',
    trust: 'Pagos y confianza',
    refundTitle: 'Reembolsos y cancelación',
    refundBody: 'No existe un sistema de reembolsos. Los pagos son definitivos salvo obligación legal.',
    termsBody: 'Los planes mensuales y anuales son prepagos por el periodo indicado; el checkout cripto no renueva automáticamente. Puedes renovar cuando quieras y cancelar de inmediato desde tu cuenta.',
    terms: 'Leer términos',
    privacy: 'Privacidad',
    support: 'Soporte',
    back: 'Volver al inicio',
    stats: ['planes', 'pago seguro', 'soporte', 'sin permanencia'],
    promoTitle: '¿Tienes un promocode?',
    promoPlaceholder: 'Código (ej. VIP30)',
    promoApply: 'Aplicar',
    promoApplied: 'Aplicado: ahorra un',
    promoBadge: 'PROMO',
    promoInvalid: 'Código inválido o inactivo.',
    promoExpired: 'Ese código ya expiró.',
    promoExhausted: 'Ese código agotó sus usos.',
    promoWrongPlan: 'El código no aplica a este ciclo de pago.',
    // Dinamismo de cuenta / beta / checkout
    loginCta: 'Iniciar sesión',
    loginHint: 'Inicia sesión con CISZU ID para contratar o gestionar un plan.',
    trialActiveTitle: 'Beta Trial activo: VIP',
    trialActiveBody: 'Mientras la beta esté activa tienes el plan VIP (Beta Trial) de forma automática, sin reclamar nada. Si compras un plan pagado, este reemplaza al free trial mientras esté activo.',
    trialPausedTitle: 'Free Trial en pausa',
    trialPausedBody: 'Todavía conservas el free trial de beta (VIP), pero tu suscripción pagada lo reemplaza mientras esté activa. Si quieres volver a usar el free trial, cancela tu suscripción o espera a que venza.',
    trialDisabled: 'El free trial de beta de tu cuenta fue desactivado por staff. Puedes contratar un plan pagado si lo deseas.',
    betaEnded: 'La beta terminó: el free trial ya no está disponible. Solo conservas el premium si tienes una suscripción pagada activa.',
    staffBlocked: 'Un miembro del staff desactivó el premium de esta cuenta. Contacta a soporte si crees que es un error.',
    staffPlan: 'Plan otorgado por staff',
    noPremium: 'Ahora mismo no tienes un plan Premium activo.',
    paidUntil: 'Vigente hasta',
    switching: 'Redirigiendo al pago…',
    cancelCta: 'Cancelar suscripción',
    cancelConfirm: '¿Cancelar tu suscripción pagada? Se aplicará de inmediato y no hay reembolsos. Si la beta sigue activa, recuperarás el free trial.',
    canceledOk: 'Suscripción cancelada. Si la beta sigue activa, tu free trial vuelve automáticamente.',
    paymentSuccess: 'Pago recibido. Confirmando con NOWPayments; tu plan se activará en unos segundos.',
    paymentCancelMsg: 'Pago cancelado. No se realizó ningún cargo.',
    buyPlan: 'Comprar',
    switchPlan: 'Cambiar a este plan',
    switchWarn: 'El nuevo plan reemplaza al actual; el periodo se recalcula desde ahora y no hay reembolsos. ¿Continuar?',
    payWithCrypto: 'Pago con cripto vía NOWPayments. Tarjetas y PayPal siguen desactivados.',
    errCrypto: 'El pago cripto no está disponible ahora mismo.',
    errBlocked: 'Tu premium está deshabilitado por staff.',
    errLogin: 'Inicia sesión para continuar.',
    errGeneric: 'No se pudo iniciar el pago.',
    reload: 'Reintentar',
  },
  en: {
    kicker: 'MuzicMania Premium',
    title: 'Level up your experience',
    subtitle: 'No ads, more history, exclusive skins and early access. The game stays free.',
    beta: 'Open beta',
    betaNote: 'Checkout is live with crypto (NOWPayments).',
    plans: 'Plans',
    monthly: 'Monthly',
    annual: 'Annual',
    perMonth: '/month',
    perYear: '/year',
    oneTime: 'one-time',
    off: 'OFF',
    original: 'Was',
    checkoutSoon: 'Choose plan',
    activePlan: 'Active plan',
    currentPlan: 'Current plan',
    alreadyTitle: 'Your subscription',
    billing: 'Manage billing',
    popular: 'Popular',
    free: 'Free',
    features: 'Includes',
    trust: 'Payments and trust',
    refundTitle: 'Refunds and cancellation',
    refundBody: 'There is no refund system. Payments are final unless required by law.',
    termsBody: 'Monthly and annual plans are prepaid for the stated period; crypto checkout does not auto-renew. You can renew anytime and cancel immediately from your account.',
    terms: 'Read terms',
    privacy: 'Privacy',
    support: 'Support',
    back: 'Back home',
    stats: ['plans', 'secure payment', 'support', 'no lock-in'],
    promoTitle: 'Have a promo code?',
    promoPlaceholder: 'Code (e.g. VIP30)',
    promoApply: 'Apply',
    promoApplied: 'Applied: save',
    promoBadge: 'PROMO',
    promoInvalid: 'Invalid or inactive code.',
    promoExpired: 'That code has expired.',
    promoExhausted: 'That code is out of uses.',
    promoWrongPlan: 'The code does not apply to this billing cycle.',
    loginCta: 'Log in',
    loginHint: 'Log in with CISZU ID to purchase or manage a plan.',
    trialActiveTitle: 'Beta Trial active: VIP',
    trialActiveBody: 'While the beta is active you automatically get VIP (Beta Trial) with nothing to claim. If you buy a paid plan it replaces the free trial while active.',
    trialPausedTitle: 'Free Trial paused',
    trialPausedBody: 'You still keep the beta free trial (VIP), but your paid subscription replaces it while active. To use the free trial again, cancel your subscription or wait until it expires.',
    trialDisabled: 'Your beta free trial was disabled by staff. You can still buy a paid plan if you want.',
    betaEnded: 'The beta ended: the free trial is no longer available. You only keep premium with an active paid subscription.',
    staffBlocked: 'A staff member disabled premium on this account. Contact support if you think this is a mistake.',
    staffPlan: 'Plan granted by staff',
    noPremium: 'You do not have an active Premium plan right now.',
    paidUntil: 'Active until',
    switching: 'Redirecting to payment…',
    cancelCta: 'Cancel subscription',
    cancelConfirm: 'Cancel your paid subscription? It ends immediately with no refunds. If the beta is still active you will return to the free trial.',
    canceledOk: 'Subscription canceled. If the beta is still active, your free trial returns automatically.',
    paymentSuccess: 'Payment received. Confirming with NOWPayments; your plan will activate in a few seconds.',
    paymentCancelMsg: 'Payment canceled. No charge was made.',
    buyPlan: 'Buy',
    switchPlan: 'Switch to this plan',
    switchWarn: 'The new plan replaces the current one; its period starts now and there are no refunds. Continue?',
    payWithCrypto: 'Crypto payment via NOWPayments. Cards and PayPal remain disabled.',
    errCrypto: 'Crypto payment is not available right now.',
    errBlocked: 'Your premium is disabled by staff.',
    errLogin: 'Log in to continue.',
    errGeneric: 'Could not start checkout.',
    reload: 'Retry',
  },
} as const;

const PLAN_LABEL: Record<string, { es: string; en: string }> = {
  free: { es: 'Free', en: 'Free' },
  vip: { es: 'VIP', en: 'VIP' },
  business: { es: 'Empresarial', en: 'Business' },
};

export default function PremiumPage() {
  usePageTitle('PREMIUM');
  const lang = useAppStore((state: { lang: string }) => state.lang);
  const user = useAppStore((state: { user?: { id?: string; role?: string } | null }) => state.user ?? null);
  const isEn = lang.startsWith('en');
  const t = COPY[isEn ? 'en' : 'es'];
  const [cycle, setCycle] = useState<'monthly' | 'annual'>('annual');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const displayMoney = (value: number) => formatLocalMoney(convertFromUsd(value, currency), currency);
  const changeCurrency = (next: string) => {
    const code = normalizeCurrency(next);
    setCurrency(code);
    setStoredCurrency(code);
  };
  const [quotes, setQuotes] = useState<Record<string, DiscountQuote>>({});
  const [premium, setPremium] = useState<PremiumPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const applyStored = (code: string) => setCurrency(normalizeCurrency(code));
    applyStored(getStoredCurrency());
    const onCurrency = (event: Event) => applyStored(String((event as CustomEvent).detail ?? 'USD'));
    window.addEventListener('ciszu:currency-changed', onCurrency);
    let active = true;
    supabase.auth
      .getSession()
      .then((result: { data: { session: { access_token?: string | null } | null } }) => {
        const token = result.data.session?.access_token;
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

  const loadStatus = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const res = await fetch('/api/premium/status', {
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (res.ok) setPremium((await res.json()) as PremiumPayload);
    } catch {
      /* conserva último estado */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    void loadStatus();
  }, [loadStatus, user?.id]);

  useEffect(() => {
    let active = true;
    const items = ['vip', 'business'].flatMap((planId) =>
      (['monthly', 'annual'] as const).map((planCycle) => {
        const plan = getMuzicPlan(planId);
        const amount = plan ? (planCycle === 'annual' ? plan.annual ?? 0 : plan.monthly ?? 0) : 0;
        return {
          key: `${planId}:${planCycle}`,
          target_type: 'premium_plan',
          target_id: planId,
          target_slug: planId,
          identifiers: [planId, `${planId}:${planCycle}`],
          amount,
          currency: 'USD',
          metadata: { plan_id: planId, billing_cycle: planCycle, website: 'muzicmania' },
        };
      }),
    );
    const loadQuotes = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        const res = await fetch('/api/discounts/quote', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ items }),
        });
        if (!res.ok) return;
        const payload = (await res.json().catch(() => null)) as { quotes?: DiscountQuote[] } | null;
        if (!active || !Array.isArray(payload?.quotes)) return;
        const next: Record<string, DiscountQuote> = {};
        for (const quote of payload.quotes) {
          if (quote.key) next[quote.key] = quote;
        }
        setQuotes(next);
      } catch {
        /* sin cotización: se muestra el precio base */
      }
    };
    void loadQuotes();
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment');
    if (payment === 'cancel') {
      setMessage(t.paymentCancelMsg);
    } else if (payment === 'success') {
      setMessage(t.paymentSuccess);
      void loadStatus();
      const t1 = window.setTimeout(() => void loadStatus(), 3000);
      const t2 = window.setTimeout(() => void loadStatus(), 8000);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
  }, [loadStatus, t.paymentCancelMsg, t.paymentSuccess]);

  const plans = MUZIC_PLANS;
  const paidPlans = useMemo(() => plans.filter((plan) => plan.id !== 'free'), [plans]);
  const loggedIn = Boolean(user && premium?.loggedIn);
  const entity = premium?.entitlement;
  const blocked = Boolean(entity?.staffBlocked);
  const paidActive = Boolean(premium?.paid?.active);
  const paidPlan = paidActive ? premium?.paid?.plan_id ?? null : null;
  const trialActive = Boolean(entity?.trialActive);
  const trialAvailable = Boolean(entity?.trialAvailable);
  const planLabel = (plan: string) => (PLAN_LABEL[plan] ?? { es: plan, en: plan })[isEn ? 'en' : 'es'];

  const handleCheckout = async (planId: 'vip' | 'business') => {
    if (!user || !loggedIn) {
      setError(t.errLogin);
      return;
    }
    if (blocked) {
      setError(t.errBlocked);
      return;
    }
    if (!premium?.flags.crypto) {
      setError(t.errCrypto);
      return;
    }
    if (paidActive && paidPlan !== planId) {
      if (!window.confirm(t.switchWarn)) return;
    }
    setBusyPlan(planId);
    setError('');
    setMessage(t.switching);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error(t.errLogin);
      const idempotencyKey =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `mz-${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
      const res = await fetch('/api/premium/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          plan_id: planId,
          billing_cycle: cycle,
          idempotency_key: idempotencyKey,
          currency,
        }),
      });
      const result = (await res.json().catch(() => ({}))) as { checkout_url?: string; error?: string };
      if (!res.ok || !result.checkout_url) {
        const code = result.error ?? String(res.status);
        const friendly =
          code === 'crypto_disabled'
            ? t.errCrypto
            : code === 'premium_blocked'
              ? t.errBlocked
              : code === 'promo_invalid' || code === 'promo_expired' || code === 'promo_exhausted' || code === 'promo_wrong_plan'
                ? t.promoWrongPlan
                : `${t.errGeneric} (${code})`;
        throw new Error(friendly);
      }
      openExternalOrCheckout(result.checkout_url);
    } catch (err) {
      setBusyPlan(null);
      setMessage('');
      setError(err instanceof Error ? err.message : t.errGeneric);
    }
  };

  const cancelSubscription = async () => {
    if (busyPlan) return;
    if (!window.confirm(t.cancelConfirm)) return;
    setBusyPlan('cancel');
    setError('');
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error(t.errLogin);
      const res = await fetch('/api/premium/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      });
      const payload = (await res.json().catch(() => ({}))) as Partial<PremiumPayload> & { error?: string };
      if (!res.ok) throw new Error(payload.error || t.errGeneric);
      setPremium((prev) => (prev ? ({ ...prev, ...payload } as PremiumPayload) : prev));
      setMessage(t.canceledOk);
      void loadStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.errGeneric);
    } finally {
      setBusyPlan(null);
    }
  };

  const statusCard = (() => {
    if (!user || (!loggedIn && !loading)) {
      return (
        <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-fuchsia-400/30 bg-fuchsia-400/10 px-5 py-4 text-center">
          <p className="text-[10px] font-black uppercase tracking-[0.25em] text-fuchsia-300">{t.loginHint}</p>
          <Link
            href="/login?next=/premium"
            className="mt-3 inline-flex rounded-xl bg-fuchsia-500 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white hover:bg-fuchsia-400"
          >
            {t.loginCta}
          </Link>
        </div>
      );
    }
    if (!premium) return null;
    if (blocked) {
      return (
        <div className="mx-auto mt-8 max-w-3xl rounded-3xl border border-rose-400/35 bg-rose-400/10 px-6 py-5 text-center">
          <p className="text-[10px] font-black uppercase tracking-[0.25em] text-rose-300">{t.currentPlan}</p>
          <p className="mt-2 font-header text-2xl font-black uppercase tracking-tight text-white">Free</p>
          <p className="mt-2 text-xs text-rose-100/80">{t.staffBlocked}</p>
        </div>
      );
    }
    if (entity?.hasPremium) {
      const isTrial = entity.source === 'beta_trial';
      const isPaid = entity.source === 'paid';
      const isStaff = entity.source === 'staff';
      const isLegacy = entity.source === 'legacy';
      return (
        <div className="mx-auto mt-8 max-w-4xl space-y-3">
          <div className={`rounded-3xl border px-6 py-5 ${isTrial ? 'border-amber-400/30 bg-amber-400/10' : 'border-emerald-400/30 bg-emerald-400/10'}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-left">
                <p className={`text-[10px] font-black uppercase tracking-[0.25em] ${isTrial ? 'text-amber-300' : 'text-emerald-300'}`}>{t.currentPlan}</p>
                <p className="mt-2 font-header text-2xl font-black uppercase tracking-tight text-white">
                  {planLabel(entity.plan)}
                  {isTrial && <span className="ml-2 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-amber-200">Beta Trial</span>}
                  {isStaff && <span className="ml-2 rounded-full border border-fuchsia-300/40 bg-fuchsia-400/15 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-fuchsia-200">{t.staffPlan}</span>}
                </p>
                <p className="mt-1 text-[12px] font-bold leading-relaxed text-white/75">
                  {isTrial
                    ? t.trialActiveBody
                    : isPaid && premium.paid
                      ? `${t.paidUntil}: ${premium.paid.current_period_end ? new Date(premium.paid.current_period_end).toLocaleDateString() : t.oneTime}`
                      : isStaff
                        ? `${t.staffPlan}: ${planLabel(entity.plan)}`
                        : isLegacy
                          ? `${t.currentPlan}: ${planLabel(entity.plan)}`
                          : ''}
                </p>
              </div>
              {isPaid && (
                <button
                  type="button"
                  onClick={() => void cancelSubscription()}
                  disabled={busyPlan !== null}
                  className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-rose-200 disabled:opacity-50"
                >
                  {t.cancelCta}
                </button>
              )}
            </div>
            {isPaid && trialAvailable && (
              <p className="mt-4 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-xs text-amber-100">
                <strong className="font-black uppercase tracking-widest">{t.trialPausedTitle}.</strong> {t.trialPausedBody}
              </p>
            )}
            {premium.betaActive && Boolean(premium.trial.disabled) && !isPaid && (
              <p className="mt-3 text-xs text-white/65">{t.trialDisabled}</p>
            )}
          </div>
        </div>
      );
    }
    return (
      <div className="mx-auto mt-8 max-w-3xl rounded-3xl border border-white/10 bg-black/30 px-6 py-5 text-center">
        <p className="text-[10px] font-black uppercase tracking-[0.25em] text-white/45">{t.currentPlan}</p>
        <p className="mt-2 font-header text-2xl font-black uppercase tracking-tight text-white">Free</p>
        <p className="mt-1 text-xs text-white/55">{t.noPremium}</p>
        {!premium.betaActive && <p className="mt-2 text-xs text-white/55">{t.betaEnded}</p>}
        {premium.betaActive && Boolean(premium.trial.disabled) && <p className="mt-2 text-xs text-amber-200/80">{t.trialDisabled}</p>}
      </div>
    );
  })();

  return (
    <MainLayout>
      <div className="relative min-h-screen px-4 pb-24 pt-24">
        <div
          className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[520px] w-[1000px] -translate-x-1/2 rounded-full blur-[220px]"
          style={{ background: '#7c3aed18' }}
        />

        <div className="mx-auto max-w-6xl">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-neon-cyan hover:underline">
            <Icon name="arrow-back" size={16} /> {t.back}
          </Link>

          <header className="mx-auto mt-8 max-w-3xl text-center">
            <p className="text-[11px] font-black uppercase tracking-[0.35em] text-neon-purple">{t.kicker}</p>
            <h1 className="mt-3 font-header text-4xl font-black tracking-tight text-white md:text-6xl">{t.title}</h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-white/55">{t.subtitle}</p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              {premium?.betaActive ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/10 px-4 py-1.5 text-[10px] font-black uppercase tracking-widest text-amber-300">
                  <Icon name="clock" size={12} /> {t.beta} · {t.betaNote}
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-[10px] font-black uppercase tracking-widest text-white/55">
                  <Icon name="clock" size={12} /> {isEn ? 'Beta ended' : 'Beta finalizada'}
                </span>
              )}
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-300">
                <Icon name="shield" size={12} /> {t.betaNote}
              </span>
            </div>
          </header>

          {statusCard}

          {message && (
            <div className="mx-auto mt-4 max-w-3xl rounded-xl border border-cyan-400/25 bg-cyan-400/10 px-4 py-3 text-center text-xs text-cyan-100">{message}</div>
          )}
          {error && (
            <div className="mx-auto mt-4 max-w-3xl rounded-xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 text-center text-xs text-rose-200">{error}</div>
          )}

          <div className="mx-auto mt-8 grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { value: '4', label: t.stats[0] },
              { value: 'PCI', label: t.stats[1] },
              { value: '24/7', label: t.stats[2] },
              { value: '0', label: t.stats[3] },
            ].map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-white/10 bg-black/30 p-4 text-center">
                <p className="font-header text-xl font-black text-white">{stat.value}</p>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-white/40">{stat.label}</p>
              </div>
            ))}
          </div>

          <div className="mx-auto mt-6 max-w-2xl">
            <PromoCodeCard website="muzicmania" showHistory={false} />
          </div>

          {premium?.betaActive && (
            <section className="mx-auto mt-10 max-w-5xl rounded-3xl border border-amber-400/25 bg-gradient-to-br from-amber-400/10 via-amber-300/5 to-transparent p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-300">Beta Trial</p>
                  <h2 className="mt-1 font-header text-2xl font-black text-white">{t.trialActiveTitle}</h2>
                  <p className="mt-2 max-w-3xl text-sm text-white/60">{t.trialActiveBody}</p>
                  <p className="mt-2 text-xs text-white/45">{t.payWithCrypto}</p>
                </div>
                <div className="rounded-2xl border border-amber-400/30 bg-black/20 px-5 py-4 text-center">
                  <p className="font-header text-2xl font-black text-amber-300">$0</p>
                  <p className="text-[9px] font-bold uppercase tracking-widest text-white/40">VIP</p>
                </div>
              </div>
            </section>
          )}

          <section className="mt-12">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-neon-cyan">{t.plans}</h2>
                <p className="mt-1 text-sm text-white/45">{t.payWithCrypto}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <IconSelect<'monthly' | 'annual'>
                  value={cycle}
                  onChange={setCycle}
                  ariaLabel={isEn ? 'Billing period' : 'Periodo de facturación'}
                  options={[
                    {
                      value: 'monthly',
                      label: t.monthly,
                      icon: <Icon name="clock" size={14} className="text-neon-cyan" />,
                    },
                    {
                      value: 'annual',
                      label: t.annual,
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
            <p className="mt-2 text-[10px] text-white/30">
              {isEn
                ? 'Reference rates updated on 2026-12-17 (open.er-api.com). Checkout charges the shown amount in the selected currency.'
                : 'Tasas de referencia actualizadas el 17 dic 2026 (open.er-api.com). El cobro se procesa en la moneda seleccionada por el importe mostrado.'}
            </p>

            <div className="mt-6 grid gap-5 lg:grid-cols-3">
              {plans.map((plan: MuzicPlan) => {
                const isActivePaid = paidActive && paidPlan === plan.id;
                const isIncludedTrial = trialActive && plan.id === 'vip';
                const basePrice = cycle === 'annual' ? plan.annual : plan.monthly;
                const quote = quotes[`${plan.id}:${cycle}`];
                const price = quote ? quote.final_amount : basePrice;
                const original = quote?.applied && basePrice !== null ? basePrice : null;
                const disabled =
                  !loggedIn ||
                  blocked ||
                  !premium?.flags.crypto ||
                  Boolean(busyPlan) ||
                  isActivePaid ||
                  plan.id === 'free';
                const label = !loggedIn
                  ? t.loginCta
                  : blocked
                    ? t.errBlocked
                    : isActivePaid
                      ? t.activePlan
                      : plan.id === 'free'
                        ? t.currentPlan
                        : paidActive
                          ? `${t.switchPlan}: ${planLabel(plan.id)}`
                          : `${t.buyPlan} ${plan.name}`;
                return (
                  <article
                    key={plan.id}
                    className={`relative overflow-hidden rounded-3xl border p-6 transition hover:-translate-y-1 ${
                      plan.popular ? 'border-cyan-400/50 shadow-[0_0_50px_-20px_rgba(34,211,238,0.6)]' : 'border-white/10'
                    } bg-black/40`}
                    style={{ backgroundImage: `linear-gradient(145deg, ${plan.colorFrom}22, transparent 55%)` }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-white"
                        style={{ background: `linear-gradient(90deg, ${plan.colorFrom}, ${plan.colorTo})` }}
                      >
                        {plan.name}
                      </span>
                      {plan.popular && <span className="text-[9px] font-black uppercase tracking-widest text-cyan-300">{t.popular}</span>}
                    </div>
                    <h3 className="mt-4 font-header text-lg font-black text-white">{plan.tagline}</h3>
                    <div className="mt-5 flex items-end gap-2">
                      <span className="font-header text-4xl font-black text-white">
                        {price === 0 ? t.free : price !== null ? displayMoney(price) : '—'}
                      </span>
                      {price !== null && price > 0 && (
                        <span className="pb-1 text-[10px] uppercase tracking-widest text-white/40">
                          {cycle === 'annual' ? t.perYear : t.perMonth}
                        </span>
                      )}
                    </div>
                    {quote?.applied && original !== null && (
                      <p className="mt-1 text-xs text-white/35">
                        {t.original}: <span className="line-through">{displayMoney(original)}</span>{' '}
                        <span className="ml-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-[9px] font-black text-emerald-300">
                          -{quote.applied.percent}% {t.off}
                        </span>
                      </p>
                    )}
                    {quote?.applied && quote.reason && (
                      <p className="mt-1 text-[10px] leading-relaxed text-emerald-200/70">
                        {quote.state_label ? `${quote.state_label}: ` : ''}{quote.reason}
                      </p>
                    )}
                    {plan.id === 'free' && <p className="mt-1 text-[10px] uppercase tracking-widest text-white/40">{t.free}</p>}
                    {isActivePaid && (
                      <p className="mt-2 inline-flex rounded-full border border-emerald-400/40 bg-emerald-400/15 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-emerald-200">
                        {t.activePlan}
                      </p>
                    )}
                    {isIncludedTrial && !isActivePaid && (
                      <p className="mt-2 inline-flex rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-amber-200">
                        Beta Trial
                      </p>
                    )}
                    <p className="mt-4 text-[10px] font-black uppercase tracking-widest text-white/45">{t.features}</p>
                    <ul className="mt-3 space-y-2 text-sm text-white/65">
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex items-start gap-2">
                          <Icon name="check" size={14} className="mt-0.5 shrink-0 text-emerald-300" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                    {!user ? (
                      <Link
                        href="/login?next=/premium"
                        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-fuchsia-400/40 bg-fuchsia-400/15 px-4 py-3 font-header text-[10px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/25"
                      >
                        {t.loginCta}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (plan.id === 'vip' || plan.id === 'business') void handleCheckout(plan.id);
                        }}
                        disabled={disabled}
                        className="mt-6 w-full rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-3 font-header text-[10px] font-black uppercase tracking-widest text-white transition enabled:hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {busyPlan === plan.id ? t.switching : label}
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          <section className="mt-12 grid gap-5 lg:grid-cols-2">
            <div className="rounded-3xl border border-white/10 bg-black/30 p-6">
              <h2 className="text-[11px] font-black uppercase tracking-[0.3em] text-neon-cyan">{t.trust}</h2>
              <PaymentTrustBadges lang={isEn ? 'en' : 'es'} showHeader={false} className="mt-4" />
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <Link href="/terms" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-bold text-white/60 transition hover:border-white/25 hover:text-white">
                  <Icon name="file-text" size={12} /> {t.terms}
                </Link>
                <Link href="/policy" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-bold text-white/60 transition hover:border-white/25 hover:text-white">
                  <Icon name="lock" size={12} /> {t.privacy}
                </Link>
                <Link href="/support" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-bold text-white/60 transition hover:border-white/25 hover:text-white">
                  <Icon name="life-ring" size={12} /> {t.support}
                </Link>
                <Link href="/settings?tab=billing" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-bold text-white/60 transition hover:border-white/25 hover:text-white">
                  <Icon name="credit-card" size={12} /> {t.billing}
                </Link>
                <Link href="/settings?tab=billing" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-bold text-white/60 transition hover:border-white/25 hover:text-white">
                  <Icon name="history" size={12} /> {isEn ? 'Billing history' : 'Historial de facturación'}
                </Link>
              </div>
            </div>

            <div className="rounded-3xl border border-rose-400/20 bg-rose-400/5 p-6 text-xs text-white/55">
              <p className="font-bold uppercase tracking-widest text-rose-300">{t.refundTitle}</p>
              <p className="mt-2">{t.refundBody}</p>
              <p className="mt-2">{t.termsBody}</p>
              <Link href="/terms" className="mt-3 inline-flex text-xs font-bold text-rose-200 underline">
                {t.terms}
              </Link>
            </div>
          </section>
        </div>

        <QuickDocks />
      </div>
    </MainLayout>
  );
}