'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CURRENCIES,
  formatLocalMoney,
  formatMoney,
  getStoredCurrency,
  normalizeCurrency,
  setStoredCurrency,
  type CurrencyCode,
} from '@ciszunetwork/utils/currency';
import { Icon } from './Icon';
import { PaymentTrustBadges } from './PaymentTrustBadges';
import { SmartSaveDock, useSmartSave } from './smartSave/SmartSave';

export interface BillingPanelProps {
  site: string;
  siteName: string;
  lang?: 'es' | 'en';
  premiumHref?: string;
  planName?: string;
  remaining?: number;
  accountApi?: string | null;
  /** Token Bearer opcional (webs con sesión CISZU ID, p. ej. MuzicMania). */
  bearerToken?: string | null;
  /** Algunas webs no usan el toggle "Premium en mi cuenta". */
  allowAccountToggle?: boolean;
  showRemaining?: boolean;
  showTrustBadges?: boolean;
}

interface AccountShape {
  plan: string;
  premiumEnabled: boolean;
  remaining: number;
  limit: number;
  used: number;
  status?: string;
  currentPeriodEnd?: string | null;
  source?: string;
}

interface PremiumShape {
  betaActive?: boolean;
  entitlement?: {
    plan?: string;
    source?: string;
    hasPremium?: boolean;
    staffBlocked?: boolean;
    trialDisabled?: boolean;
  };
  trial?: {
    available?: boolean;
    active?: boolean;
    paused?: boolean;
    disabled?: boolean;
    planName?: string;
  };
  paid?: {
    active?: boolean;
    plan_id?: string;
    billing_cycle?: string;
    current_period_end?: string | null;
  } | null;
  staff?: { blocked?: boolean; trialDisabled?: boolean; grantedPlan?: string | null } | null;
}

interface OrderShape {
  id: string;
  plan_id: string;
  billing_cycle: string;
  amount_cents: number;
  currency: string;
  status: string;
  created_at: string;
}

const COPY = {
  es: {
    title: 'Facturación y pagos',
    subtitle: 'Plan actual, métodos de pago, conexiones e historial de transacciones.',
    currentPlan: 'Plan actual',
    remaining: 'Premium restantes',
    beta: 'Beta trial',
    upgrade: 'Ver planes',
    currency: 'Divisa de visualización',
    methods: 'Métodos de pago',
    methodsEmpty: 'El pago disponible actualmente es cripto (NOWPayments). No hay tarjetas vinculadas.',
    connections: 'Conexiones',
    connectionsEmpty: 'Sin conexiones de pago.',
    history: 'Historial de transacciones',
    historyEmpty: 'Todavía no hay pagos registrados.',
    profile: 'Datos de facturación',
    name: 'Nombre fiscal',
    email: 'Email',
    tax: 'ID fiscal',
    save: 'Guardar',
    locked: 'Disponible al salir de beta',
    refund: 'No existe un sistema de reembolsos. Los pagos son definitivos salvo obligación legal.',
    secure: 'Pagos cifrados y procesados por proveedores externos.',
    date: 'Fecha',
    concept: 'Concepto',
    amount: 'Importe',
    status: 'Estado',
    noData: 'Sin datos',
    accountPremium: 'Premium en mi cuenta',
    accountPremiumHint: 'Activa el plan en tu cuenta antes de aplicarlo a un servidor.',
    enable: 'Activar',
    disable: 'Desactivar',
    plan: 'Plan',
    remainingShort: 'restantes',
    betaTrialActive: 'Beta Trial activo',
    betaTrialActiveBody: 'Mientras la beta esté activa tienes el plan Beta Trial automáticamente, sin reclamar nada.',
    trialPausedTitle: 'Free Trial en pausa',
    trialPausedBody: 'Aún conservas el free trial de beta, pero tu suscripción pagada lo reemplaza mientras esté activa. Si quieres volver a usar el free trial, cancela tu suscripción o espera a que venza.',
    trialDisabled: 'El free trial de beta fue desactivado por staff para tu cuenta.',
    staffBlocked: 'Un miembro del staff desactivó el premium de esta cuenta.',
    staffGranted: 'Plan otorgado por staff',
    freeTrialSuffix: ' · Beta Trial',
    orderStatus: 'Estado',
  },
  en: {
    title: 'Billing and payments',
    subtitle: 'Current plan, payment methods, connections and transaction history.',
    currentPlan: 'Current plan',
    remaining: 'Premium slots left',
    beta: 'Beta trial',
    upgrade: 'View plans',
    currency: 'Display currency',
    methods: 'Payment methods',
    methodsEmpty: 'Crypto (NOWPayments) is currently available. No linked cards.',
    connections: 'Connections',
    connectionsEmpty: 'No payment connections.',
    history: 'Transaction history',
    historyEmpty: 'No payments recorded yet.',
    profile: 'Billing details',
    name: 'Legal name',
    email: 'Email',
    tax: 'Tax ID',
    save: 'Save',
    locked: 'Available after beta',
    refund: 'There is no refund system. Payments are final unless required by law.',
    secure: 'Payments are encrypted and processed by external providers.',
    date: 'Date',
    concept: 'Concept',
    amount: 'Amount',
    status: 'Status',
    noData: 'No data',
    accountPremium: 'Premium on my account',
    accountPremiumHint: 'Enable the plan on your account before applying it to a server.',
    enable: 'Enable',
    disable: 'Disable',
    plan: 'Plan',
    remainingShort: 'left',
    betaTrialActive: 'Beta Trial active',
    betaTrialActiveBody: 'While the beta is active you get the Beta Trial plan automatically, with nothing to claim.',
    trialPausedTitle: 'Free Trial paused',
    trialPausedBody: 'You still keep the beta free trial, but your paid subscription replaces it while active. To use the free trial again, cancel your subscription or wait until it expires.',
    trialDisabled: 'The beta free trial was disabled by staff for this account.',
    staffBlocked: 'A staff member disabled premium on this account.',
    staffGranted: 'Plan granted by staff',
    freeTrialSuffix: ' · Beta Trial',
    orderStatus: 'Status',
  },
};

function planLabel(plan: string, lang: 'es' | 'en'): string {
  if (lang === 'es') {
    const labels: Record<string, string> = {
      free: 'Free',
      beta: 'Dorado',
      gold: 'Dorado',
      diamond: 'Diamante',
      platinum: 'Platino',
      lifetime: 'De por vida',
      vip: 'VIP',
      business: 'Empresarial',
    };
    return labels[plan] ?? plan;
  }
  const labels: Record<string, string> = {
    free: 'Free',
    beta: 'Gold',
    gold: 'Gold',
    diamond: 'Diamond',
    platinum: 'Platinum',
    lifetime: 'Lifetime',
    vip: 'VIP',
    business: 'Business',
  };
  return labels[plan] ?? plan;
}

export function BillingPanel({
  site,
  siteName,
  lang = 'es',
  premiumHref = '/premium',
  planName,
  remaining = 0,
  accountApi = '/api/premium/account',
  bearerToken = null,
  allowAccountToggle = true,
  showRemaining = true,
  showTrustBadges = true,
}: BillingPanelProps) {
  const t = COPY[lang];
  const [initialCurrency, setInitialCurrency] = useState<CurrencyCode>('USD');
  const [currencyLoaded, setCurrencyLoaded] = useState(false);
  const [account, setAccount] = useState<AccountShape | null>(null);
  const [premium, setPremium] = useState<PremiumShape | null>(null);
  const [orders, setOrders] = useState<OrderShape[]>([]);
  const [busy, setBusy] = useState(false);

  const initialDraft = useMemo<{ currency: CurrencyCode }>(() => ({ currency: initialCurrency }), [initialCurrency]);

  const readAuthToken = useCallback(() => {
    let token = bearerToken;
    if (!token && typeof window !== 'undefined') {
      for (const storage of [window.localStorage, window.sessionStorage]) {
        try {
          for (let index = 0; index < storage.length; index += 1) {
            const key = storage.key(index) ?? '';
            if (!key.startsWith('sb-') || !/(^|-)auth-token$/.test(key)) continue;
            const parsed = JSON.parse(storage.getItem(key) ?? '{}') as {
              access_token?: string;
              currentSession?: { access_token?: string };
            };
            token = parsed.access_token ?? parsed.currentSession?.access_token ?? null;
            if (token) break;
          }
        } catch {
          /* almacenamiento no disponible */
        }
        if (token) break;
      }
    }
    return token;
  }, [bearerToken]);

  const smartSave = useSmartSave<{ currency: CurrencyCode }>({
    initial: initialDraft,
    resetToken: currencyLoaded ? `1:${site}` : `0:${site}`,
    storageKey: `ciszu-billing-save:${site}`,
    autoSaveDefault: true,
    guardLabel: `Facturación · ${siteName}`,
    save: async (draft) => {
      const token = readAuthToken();
      if (token) {
        const res = await fetch('/api/auth/account/preferences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ currency: draft.currency }),
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || 'No se pudo guardar la moneda.');
        }
      }
    },
    onSaved: async (draft) => {
      setInitialCurrency(draft.currency);
      setStoredCurrency(draft.currency);
    },
  });

  const syncCurrencyDraft = smartSave.syncServer;

  useEffect(() => {
    const applyStored = (code: string) => setInitialCurrency(normalizeCurrency(code));
    applyStored(getStoredCurrency());
    setCurrencyLoaded(true);
    const onCurrency = (event: Event) => {
      const code = normalizeCurrency(String((event as CustomEvent).detail ?? 'USD'));
      setInitialCurrency(code);
      syncCurrencyDraft({ currency: code });
    };
    window.addEventListener('ciszu:currency-changed', onCurrency);
    return () => window.removeEventListener('ciszu:currency-changed', onCurrency);
  }, [syncCurrencyDraft]);

  const currency = smartSave.value.currency;

  const applyPayload = useCallback((data: unknown) => {
    const payload = data as {
      account?: AccountShape;
      entitlement?: PremiumShape['entitlement'];
      trial?: PremiumShape['trial'];
      paid?: PremiumShape['paid'];
      staff?: PremiumShape['staff'];
      betaActive?: boolean;
      orders?: OrderShape[];
    } | null;
    if (!payload) return;
    if (payload.account) setAccount(payload.account);
    if (payload.entitlement) {
      setPremium({
        betaActive: payload.betaActive,
        entitlement: payload.entitlement,
        trial: payload.trial,
        paid: payload.paid,
        staff: payload.staff,
      });
    }
    if (Array.isArray(payload.orders)) setOrders(payload.orders);
  }, []);

  const load = useCallback(async () => {
    if (!accountApi) return;
    try {
      const res = await fetch(accountApi, {
        cache: 'no-store',
        headers: bearerToken ? { Authorization: `Bearer ${bearerToken}` } : undefined,
      });
      if (!res.ok) return;
      applyPayload(await res.json().catch(() => null));
    } catch {
      /* sin datos */
    }
  }, [accountApi, applyPayload, bearerToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleAccount = async () => {
    if (!accountApi || busy) return;
    setBusy(true);
    try {
      const res = await fetch(accountApi, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
        },
        body: JSON.stringify({ premium_enabled: !(account?.premiumEnabled ?? false) }),
      });
      const data = (await res.json().catch(() => null)) as { account?: AccountShape } | null;
      if (res.ok && data?.account) setAccount(data.account);
      if (res.ok && data) applyPayload(data);
    } finally {
      setBusy(false);
    }
  };

  const effectivePlan = account?.plan ?? premium?.entitlement?.plan ?? planName;
  const source = premium?.entitlement?.source ?? account?.source;
  const effectiveRemaining = account?.remaining ?? remaining;
  const paidActive = Boolean(premium?.paid?.active);
  const trialAvailable = Boolean(premium?.trial?.available);

  return (
    <section className="space-y-5">
      <header>
        <h2 className="font-header text-xl font-black uppercase tracking-widest text-ink">{t.title}</h2>
        <p className="mt-1 text-sm text-muted">{t.subtitle}</p>
      </header>

      {premium?.entitlement?.staffBlocked && (
        <div className="rounded-2xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm font-bold text-rose-200">
          {t.staffBlocked}
        </div>
      )}
      {!premium?.entitlement?.staffBlocked && premium?.trial?.active && (
        <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">
          <p className="font-black uppercase tracking-widest text-amber-300">{t.betaTrialActive} · {planLabel(premium.entitlement?.plan ?? 'gold', lang)}</p>
          <p className="mt-1 text-xs text-white/70">{t.betaTrialActiveBody}</p>
        </div>
      )}
      {!premium?.entitlement?.staffBlocked && paidActive && trialAvailable && (
        <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">
          <p className="font-black uppercase tracking-widest text-amber-300">{t.trialPausedTitle}</p>
          <p className="mt-1 text-xs text-white/75">{t.trialPausedBody}</p>
        </div>
      )}
      {premium?.betaActive && premium?.trial?.disabled && !paidActive && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-xs text-ink/70">{t.trialDisabled}</div>
      )}
      {source === 'staff' && (
        <div className="rounded-2xl border border-fuchsia-400/30 bg-fuchsia-400/10 p-4 text-xs font-bold text-fuchsia-200">
          {t.staffGranted}: {planLabel(effectivePlan ?? 'free', lang)}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted">{t.currentPlan}</p>
          <p className="mt-2 font-header text-2xl font-black text-ink">
            {effectivePlan ? planLabel(effectivePlan, lang) : t.beta}
            {source === 'beta_trial' && (
              <span className="ml-2 align-middle rounded-full border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-amber-300">
                Beta Trial
              </span>
            )}
          </p>
          <p className="mt-1 text-xs text-muted">{siteName} · {site}</p>
          {premium?.paid?.active && (
            <p className="mt-2 text-xs text-muted">
              {premium.paid.current_period_end
                ? new Date(premium.paid.current_period_end).toLocaleDateString()
                : lang === 'es' ? 'Pago único / de por vida' : 'One-time / lifetime'}
            </p>
          )}
          {showRemaining && (
            <p className="mt-4 text-sm font-bold text-ink">{effectiveRemaining} {t.remaining}</p>
          )}
          <Link
            href={premiumHref}
            className="mt-4 inline-flex rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-white"
          >
            {t.upgrade}
          </Link>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted">{t.currency}</p>
          <select
            value={currency}
            onChange={(event) => smartSave.update({ currency: normalizeCurrency(event.target.value) })}
            className="mt-2 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none"
          >
            {CURRENCIES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.code} · {item.label}
              </option>
            ))}
          </select>
          <p className="mt-3 text-xs text-muted">
            {formatMoney(1, currency)} = $1.00 USD · {t.secure}
          </p>
          <p className="mt-1 text-[10px] text-muted">
            {lang === 'es'
              ? 'Conversión fija usada en la tienda y el checkout.'
              : 'Fixed conversion used in the store and checkout.'}
          </p>
        </div>
      </div>

      {accountApi && allowAccountToggle && account && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-muted">{t.accountPremium}</p>
            <p className="mt-1 text-xs text-muted">{t.accountPremiumHint}</p>
            <p className="mt-2 text-xs font-bold text-ink">
              {t.plan}: {planLabel(account.plan, lang)}
              {showRemaining ? ` · ${account.remaining ?? 0} ${t.remainingShort}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void toggleAccount()}
            disabled={busy}
            className={`rounded-xl px-4 py-2.5 font-header text-[10px] font-black uppercase tracking-widest transition disabled:opacity-50 ${
              account.premiumEnabled
                ? 'border border-rose-400/40 bg-rose-400/10 text-rose-200'
                : 'bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink text-white'
            }`}
          >
            {account.premiumEnabled ? t.disable : t.enable}
          </button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-muted">{t.methods}</h3>
          <div className="mt-3 rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted">
            <Icon name="credit-card" size={20} className="mx-auto mb-2 opacity-40" />
            {t.methodsEmpty}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <h3 className="text-[10px] font-black uppercase tracking-widest text-muted">{t.connections}</h3>
          <div className="mt-3 rounded-xl border border-dashed border-border px-4 py-6 text-center text-xs text-muted">
            <Icon name="link" size={20} className="mx-auto mb-2 opacity-40" />
            {t.connectionsEmpty}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5">
        <h3 className="text-[10px] font-black uppercase tracking-widest text-muted">{t.history}</h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[9px] uppercase tracking-widest text-muted">
                <th className="py-2 pr-3">{t.date}</th>
                <th className="py-2 pr-3">{t.concept}</th>
                <th className="py-2 pr-3">{t.amount}</th>
                <th className="py-2">{t.status}</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td className="py-6 text-center text-muted" colSpan={4}>{t.historyEmpty}</td>
                </tr>
              ) : (
                orders.slice(0, 12).map((order) => (
                  <tr key={order.id} className="border-b border-border/50 last:border-0">
                    <td className="py-3 pr-3 text-muted">{new Date(order.created_at).toLocaleDateString()}</td>
                    <td className="py-3 pr-3 font-bold text-ink">
                      {planLabel(order.plan_id, lang)} · {order.billing_cycle}
                    </td>
                    <td className="py-3 pr-3 text-ink">
                      {formatLocalMoney(order.amount_cents / 100, order.currency || 'USD')}
                    </td>
                    <td className="py-3 uppercase tracking-widest text-muted">{order.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5">
        <h3 className="text-[10px] font-black uppercase tracking-widest text-muted">{t.profile}</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-muted">
            {t.name}
            <input disabled className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink opacity-60" />
          </label>
          <label className="block text-xs text-muted">
            {t.email}
            <input disabled className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink opacity-60" />
          </label>
          <label className="block text-xs text-muted sm:col-span-2">
            {t.tax}
            <input disabled className="mt-1 w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink opacity-60" />
          </label>
        </div>
        <button
          type="button"
          disabled
          className="mt-4 rounded-xl border border-border px-4 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-muted opacity-50"
        >
          {t.locked}
        </button>
      </div>

      <p className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-xs text-amber-200">
        {t.refund}
      </p>

      {showTrustBadges && <PaymentTrustBadges lang={lang} compact />}
      <SmartSaveDock state={smartSave} label={`Facturación · ${siteName}`} />
    </section>
  );
}

export default BillingPanel;
