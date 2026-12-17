'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import MainLayout from '@/components/templates/MainLayout';
import { useAppStore } from '@/store/useAppStore';
import { supabase } from '@/config/supabase';
import { usePageTitle } from '@/lib/usePageTitle';
import { useToast } from '@ciszu/ui';
import { BeatzCounter } from '@/components/economy/BeatzCounter';
import { requestEconomyRefresh, useWalletBalance } from '@/lib/economy/useEconomy';

interface Order {
  id: string;
  status: string;
  product_type: string;
  product_id: string;
  points_total: number;
  amount_cents: number;
  currency: string;
  created_at: string;
  fulfilled_at: string | null;
}

interface RefundRequest {
  id: string;
  order_id: string;
  amount_cents: number;
  currency: string;
  reason: string;
  status: string;
  admin_note: string;
  created_at: string;
}

interface Withdrawal {
  id: string;
  points_amount: number;
  method: string;
  destination: string;
  status: string;
  admin_note: string;
  created_at: string;
}

interface LedgerRow {
  id: number;
  delta: number;
  balance_after: number;
  reason: string;
  created_at: string;
}

async function apiFetch(input: string, init: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return fetch(input, {
    ...init,
    cache: 'no-store',
    headers: {
      ...(init.headers ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

function money(cents: number, currency = 'USD') {
  return new Intl.NumberFormat('es-VE', { style: 'currency', currency, maximumFractionDigits: 2 }).format(cents / 100);
}

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString('es-VE', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente',
  paid: 'Pagado',
  fulfilled: 'Completado',
  failed: 'Fallido',
  expired: 'Expirado',
  refunded: 'Reembolsado',
  review: 'En revisión',
  approved: 'Aprobado',
  rejected: 'Rechazado',
};

export default function BillingPage() {
  const { user, isHydrated } = useAppStore();
  const { toast } = useToast();
  usePageTitle('BILLING');
  const [orders, setOrders] = useState<Order[]>([]);
  const [refunds, setRefunds] = useState<RefundRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [points, setPoints] = useState(0);
  const { points: walletPoints, refresh: refreshWallet } = useWalletBalance(user?.id ?? null);
  const [loading, setLoading] = useState(true);
  const [premiumState, setPremiumState] = useState<{
    betaActive?: boolean;
    entitlement?: { plan?: string; source?: string; hasPremium?: boolean; staffBlocked?: boolean; trialActive?: boolean; trialAvailable?: boolean; trialDisabled?: boolean };
    trial?: { active?: boolean; available?: boolean; disabled?: boolean; planName?: string };
    paid?: { active?: boolean; plan_id?: string; billing_cycle?: string; current_period_end?: string | null } | null;
    staff?: { blocked?: boolean; grantedPlan?: string | null } | null;
    orders?: Array<{ id: string; plan_id: string; billing_cycle: string; amount_cents: number; currency: string; status: string; created_at: string }>;
  } | null>(null);
  const [busy, setBusy] = useState('');
  const [promo, setPromo] = useState('');
  const [promoMessage, setPromoMessage] = useState('');
  const [withdrawAmount, setWithdrawAmount] = useState('100');
  const [withdrawMethod, setWithdrawMethod] = useState<'bank' | 'paypal'>('paypal');
  const [withdrawDestination, setWithdrawDestination] = useState('');
  const [withdrawMessage, setWithdrawMessage] = useState('');

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [orderRes, withdrawRes, economyRes, premiumRes] = await Promise.all([
        apiFetch('/api/payments/orders'),
        apiFetch('/api/economy/withdraw'),
        apiFetch('/api/economy/me'),
        apiFetch('/api/premium/status'),
      ]);
      if (premiumRes.ok) {
        setPremiumState((await premiumRes.json().catch(() => null)) as typeof premiumState);
      }
      if (orderRes.ok) {
        const data = await orderRes.json();
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        setRefunds(Array.isArray(data.refunds) ? data.refunds : []);
      }
      if (withdrawRes.ok) {
        const data = await withdrawRes.json();
        setWithdrawals(Array.isArray(data.withdrawals) ? data.withdrawals : []);
      }
      if (economyRes.ok) {
        const data = await economyRes.json();
        setPoints(Number(data.wallet?.points ?? 0));
        setLedger(Array.isArray(data.ledger) ? data.ledger : []);
      }
    } catch {
      toast('No se pudo cargar la facturación.', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const refundedOrders = useMemo(() => new Set(refunds.map((item) => item.order_id)), [refunds]);

  async function redeemPromo() {
    if (!promo.trim() || busy) return;
    setBusy('promo');
    setPromoMessage('');
    try {
      const response = await apiFetch('/api/economy/promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: promo.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? 'promo_failed');
      setPoints(Number(data.balance ?? points));
      requestEconomyRefresh();
      await refreshWallet();
      setPromo('');
      setPromoMessage(`Código aplicado: +${data.credited} Beatz.`);
      toast(`Código aplicado: +${data.credited} Beatz`, 'success');
      await load();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'promo_failed';
      setPromoMessage(message === 'promo_already_used' ? 'Ya usaste este código.' : message);
    } finally {
      setBusy('');
    }
  }

  async function requestRefund(order: Order) {
    if (busy || refundedOrders.has(order.id)) return;
    const reason = window.prompt('Motivo del reembolso (mínimo 5 caracteres):');
    if (!reason || reason.trim().length < 5) return;
    setBusy(`refund:${order.id}`);
    try {
      const response = await apiFetch('/api/payments/refund', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order_id: order.id, reason: reason.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? 'refund_failed');
      toast('Solicitud de reembolso enviada. El equipo la revisará.', 'success');
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo solicitar el reembolso.', 'error');
    } finally {
      setBusy('');
    }
  }

  async function requestWithdrawal() {
    if (busy) return;
    const amount = Number(withdrawAmount);
    if (!Number.isFinite(amount) || amount < 100) {
      setWithdrawMessage('El mínimo para retirar es 100 Beatz.');
      return;
    }
    if (withdrawDestination.trim().length < 4) {
      setWithdrawMessage('Escribe la cuenta o correo de destino.');
      return;
    }
    setBusy('withdraw');
    setWithdrawMessage('');
    try {
      const response = await apiFetch('/api/economy/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          points: amount,
          method: withdrawMethod,
          destination: withdrawDestination.trim(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? 'withdrawal_failed');
      setWithdrawDestination('');
      setWithdrawMessage('Solicitud de retiro enviada. Queda pendiente de aprobación.');
      toast('Solicitud de retiro enviada.', 'success');
      requestEconomyRefresh();
      await refreshWallet();
      await load();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'withdrawal_failed';
      setWithdrawMessage(message === 'insufficient_points' ? 'No tienes suficientes Beatz.' : message);
    } finally {
      setBusy('');
    }
  }

  async function cancelPremiumSubscription() {
    if (busy) return;
    if (!window.confirm('¿Cancelar tu suscripción Premium? Se aplicará de inmediato y no hay reembolsos. Si la beta sigue activa, recuperarás el free trial.')) return;
    setBusy('premium-cancel');
    try {
      const response = await apiFetch('/api/premium/cancel', { method: 'POST' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error ?? 'No se pudo cancelar la suscripción.');
      setPremiumState(data as typeof premiumState);
      toast('Suscripción cancelada. Si la beta sigue activa, tu free trial vuelve automáticamente.', 'success');
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo cancelar la suscripción.', 'error');
    } finally {
      setBusy('');
    }
  }

  if (!isHydrated || loading) {
    return <MainLayout><div className="mx-auto max-w-4xl px-6 py-20 text-center text-[10px] font-black uppercase tracking-widest text-white/40">Cargando facturación…</div></MainLayout>;
  }

  if (!user) {
    return <MainLayout><div className="mx-auto max-w-4xl px-6 py-20 text-center text-white/60">Inicia sesión para ver tu facturación.</div></MainLayout>;
  }

  return (
    <MainLayout>
      <main className="mx-auto max-w-5xl space-y-8 px-4 pb-24 pt-10">
        <header className="space-y-3">
          <p className="text-[9px] font-black uppercase tracking-[0.35em] text-neon-cyan">MUZICMANIA · CUENTA</p>
          <h1 className="font-header text-4xl font-black uppercase tracking-tighter text-white md:text-6xl">Facturación</h1>
          <p className="max-w-2xl text-xs leading-relaxed text-white/40">Historial de compras, códigos promocionales, reembolsos y solicitudes de retiro. Los retiros quedan en revisión manual antes de cualquier pago.</p>
        </header>

        {premiumState && (() => {
          const ent = premiumState.entitlement;
          const planLabel = ent?.plan === 'business' ? 'Empresarial' : ent?.plan === 'vip' ? 'VIP' : 'Free';
          const paidActive = Boolean(premiumState.paid?.active);
          const trialAvailable = Boolean(premiumState.trial?.available);
          return (
            <section className={`rounded-3xl border p-5 ${ent?.staffBlocked ? 'border-rose-400/30 bg-rose-400/10' : ent?.hasPremium ? 'border-emerald-400/30 bg-emerald-400/10' : 'border-white/10 bg-white/[0.03]'}`}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[8px] font-black uppercase tracking-widest text-white/40">Suscripción Premium</p>
                  <h2 className="mt-1 font-header text-2xl font-black uppercase tracking-tight text-white">
                    {planLabel}
                    {ent?.source === 'beta_trial' && (
                      <span className="ml-2 rounded-full border border-amber-300/40 bg-amber-400/15 px-2 py-0.5 text-[9px] font-black tracking-widest text-amber-200">Beta Trial</span>
                    )}
                    {ent?.source === 'staff' && (
                      <span className="ml-2 rounded-full border border-fuchsia-300/40 bg-fuchsia-400/15 px-2 py-0.5 text-[9px] font-black tracking-widest text-fuchsia-200">Staff</span>
                    )}
                  </h2>
                  {ent?.staffBlocked && <p className="mt-2 text-xs text-rose-200">Un miembro del staff desactivó el premium de esta cuenta.</p>}
                  {!ent?.staffBlocked && ent?.source === 'beta_trial' && (
                    <p className="mt-2 max-w-2xl text-xs text-amber-100/80">Beta Trial activo automáticamente mientras dure la beta. Puedes comprar un plan pagado igualmente: reemplaza al free trial mientras esté activo.</p>
                  )}
                  {!ent?.staffBlocked && ent?.source === 'staff' && (
                    <p className="mt-2 text-xs text-fuchsia-100/80">Plan otorgado por staff: {planLabel}.</p>
                  )}
                  {!ent?.staffBlocked && paidActive && premiumState.paid && (
                    <p className="mt-2 text-xs text-white/65">
                      Plan pagado activo · {premiumState.paid.current_period_end ? `vence ${new Date(premiumState.paid.current_period_end).toLocaleDateString()}` : 'de por vida'}
                    </p>
                  )}
                  {!ent?.staffBlocked && !ent?.hasPremium && <p className="mt-2 text-xs text-white/55">Ahora mismo no tienes un plan Premium activo.</p>}
                  {!ent?.staffBlocked && paidActive && trialAvailable && (
                    <p className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs text-amber-100">
                      <strong className="font-black uppercase tracking-widest">Free Trial en pausa.</strong> Aún conservas el free trial de beta; tu suscripción pagada lo reemplaza mientras esté activa. Si quieres volver a usar el free trial, cancela tu suscripción o espera a que venza.
                    </p>
                  )}
                  {!ent?.staffBlocked && premiumState.betaActive && premiumState.trial?.disabled && !paidActive && (
                    <p className="mt-2 text-xs text-white/60">Tu free trial de beta fue desactivado por staff.</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href="/premium" className="rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-4 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-cyan-200 hover:bg-cyan-400/20">
                    Gestionar plan
                  </Link>
                  {paidActive && (
                    <button
                      type="button"
                      onClick={() => void cancelPremiumSubscription()}
                      disabled={busy !== ''}
                      className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-4 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-rose-200 disabled:opacity-50"
                    >
                      Cancelar suscripción
                    </button>
                  )}
                </div>
              </div>
              {premiumState.orders && premiumState.orders.length > 0 && (
                <div className="mt-4 space-y-1.5">
                  {premiumState.orders.slice(0, 5).map((order) => (
                    <div key={order.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-[10px]">
                      <span className="font-black uppercase tracking-widest text-white/70">{order.plan_id} · {order.billing_cycle}</span>
                      <span className="text-white/40">{new Date(order.created_at).toLocaleDateString()} · {money(order.amount_cents, order.currency)} · {STATUS_LABEL[order.status] ?? order.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          );
        })()}

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-[8px] font-black uppercase tracking-widest text-white/35">Saldo actual</p>
            <div className="mt-3">
              <BeatzCounter points={walletPoints ?? points} loading={walletPoints === null} size="lg" />
            </div>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-[8px] font-black uppercase tracking-widest text-white/35">Compras realizadas</p>
            <p className="mt-2 font-header text-3xl font-black text-white">{orders.length}</p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-[8px] font-black uppercase tracking-widest text-white/35">Retiros pendientes</p>
            <p className="mt-2 font-header text-3xl font-black text-white">{withdrawals.filter((item) => item.status === 'pending').length}</p>
          </div>
        </section>

        <section className="rounded-3xl border border-neon-purple/25 bg-neon-purple/[0.06] p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[8px] font-black uppercase tracking-widest text-neon-purple">Canjear código</p>
              <p className="mt-1 text-[10px] text-white/40">Códigos de puntos, evento o regalo. Un código puede tener límites de uso.</p>
            </div>
            <div className="flex w-full max-w-md gap-2">
              <input value={promo} onChange={(event) => setPromo(event.target.value.toUpperCase())} maxLength={40} placeholder="MZ-XXXXXX" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none placeholder:text-white/20" />
              <button type="button" onClick={() => void redeemPromo()} disabled={busy !== '' || promo.trim().length < 3} className="rounded-xl bg-neon-purple px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white disabled:opacity-40">Canjear</button>
            </div>
          </div>
          {promoMessage && <p className="mt-3 text-[10px] text-white/55">{promoMessage}</p>}
        </section>

        <section className="space-y-3">
          <h2 className="font-header text-xl font-black uppercase tracking-tight text-white">Historial de compras</h2>
          {orders.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-[10px] uppercase tracking-widest text-white/30">Aún no hay compras.</p>
          ) : (
            <div className="space-y-2">
              {orders.map((order) => {
                const refund = refunds.find((item) => item.order_id === order.id);
                return (
                  <article key={order.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/30 p-4">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-white">{order.points_total.toLocaleString()} Beatz · {money(order.amount_cents, order.currency)}</p>
                      <p className="mt-1 text-[9px] text-white/35">{dateLabel(order.created_at)} · {order.id.slice(0, 8)} · {STATUS_LABEL[order.status] ?? order.status}</p>
                      {refund && <p className="mt-1 text-[9px] text-amber-300">Reembolso: {STATUS_LABEL[refund.status] ?? refund.status}</p>}
                    </div>
                    {['fulfilled', 'paid'].includes(order.status) && !refund && (
                      <button type="button" onClick={() => void requestRefund(order)} disabled={busy !== ''} className="rounded-xl border border-amber-300/30 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-amber-200 disabled:opacity-40">Solicitar reembolso</button>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="font-header text-xl font-black uppercase tracking-tight text-white">Solicitar retiro</h2>
          <p className="mt-1 text-[10px] text-white/40">Mínimo 100 Beatz. Se descuentan al enviar la solicitud y el pago queda sujeto a revisión manual y disponibilidad de payout.</p>
          <div className="mt-4 grid gap-2 md:grid-cols-4">
            <input value={withdrawAmount} onChange={(event) => setWithdrawAmount(event.target.value)} type="number" min="100" placeholder="Beatz" className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none" />
            <select value={withdrawMethod} onChange={(event) => setWithdrawMethod(event.target.value as 'bank' | 'paypal')} className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none">
              <option value="paypal">PayPal</option>
              <option value="bank">Cuenta bancaria</option>
            </select>
            <input value={withdrawDestination} onChange={(event) => setWithdrawDestination(event.target.value)} maxLength={200} placeholder="Correo PayPal o cuenta bancaria" className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none md:col-span-2" />
          </div>
          <div className="mt-3 flex items-center gap-3">
            <button type="button" onClick={() => void requestWithdrawal()} disabled={busy !== ''} className="rounded-xl bg-neon-cyan px-4 py-2 text-[9px] font-black uppercase tracking-widest text-black disabled:opacity-40">Enviar solicitud</button>
            {withdrawMessage && <span className="text-[10px] text-white/55">{withdrawMessage}</span>}
          </div>
          {withdrawals.length > 0 && (
            <div className="mt-4 space-y-2">
              {withdrawals.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-black/25 p-3 text-[9px]">
                  <span className="font-black uppercase tracking-widest text-white/70">{item.points_amount.toLocaleString()} Beatz · {item.method}</span>
                  <span className="text-white/35">{dateLabel(item.created_at)} · {STATUS_LABEL[item.status] ?? item.status}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-header text-xl font-black uppercase tracking-tight text-white">Movimientos de puntos</h2>
          {ledger.length === 0 ? <p className="text-[10px] text-white/30">Sin movimientos.</p> : ledger.map((row) => (
            <div key={row.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/5 px-3 py-2 text-[10px]">
              <span className="uppercase tracking-widest text-white/45">{row.reason}</span>
              <span className={row.delta >= 0 ? 'font-black text-emerald-300' : 'font-black text-red-300'}>{row.delta >= 0 ? '+' : ''}{row.delta} Beatz</span>
              <span className="ml-auto text-white/25">{dateLabel(row.created_at)}</span>
            </div>
          ))}
        </section>
      </main>
    </MainLayout>
  );
}
