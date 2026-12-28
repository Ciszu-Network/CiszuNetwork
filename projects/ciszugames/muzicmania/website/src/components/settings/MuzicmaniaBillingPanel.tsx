'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/store/useAppStore';
import { supabase } from '@/config/supabase';
import { SmartSaveConfirmModal, SmartSaveDock, useSmartSave, useToast } from '@ciszu/ui';
import { BeatzCounter } from '@/components/economy/BeatzCounter';
import { requestEconomyRefresh, useWalletBalance } from '@/lib/economy/useEconomy';
import { SEASON_BY_MONTH, localized } from '@/lib/seasons';
import { useSeasonT } from '@/lib/seasonI18n';
import { SeasonCurrencyGlyph } from '@/components/season/SeasonUi';
import { clearShopCart, fetchShopCart, fetchShopOrders, fetchShopPreferences, updateShopPreferences } from '@/lib/economy/client';
import type { ShopOrder, ShopPreferences } from '@/lib/economy/types';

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

interface SeasonWalletRow {
  season_key: string;
  currency_key: string;
  balance: number;
  lifetime_earned: number;
  lifetime_spent: number;
  updated_at?: string | null;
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

export default function MuzicmaniaBillingPanel() {
  const { user, isHydrated } = useAppStore();
  const { toast } = useToast();
  const { lang } = useSeasonT();
  const [orders, setOrders] = useState<Order[]>([]);
  const [refunds, setRefunds] = useState<RefundRequest[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [points, setPoints] = useState(0);
  const [seasonWallets, setSeasonWallets] = useState<SeasonWalletRow[]>([]);
  const [seasonKey, setSeasonKey] = useState('');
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
  const [shopPrefs, setShopPrefs] = useState<ShopPreferences>({ auto_cart_pay: true, cart_persist: true, show_favorites_public: true, show_saved_public: true });
  const [shopPrefsLoaded, setShopPrefsLoaded] = useState(false);
  const [shopOrders, setShopOrders] = useState<ShopOrder[]>([]);
  const [cartCount, setCartCount] = useState(0);
  const [persistConfirmOpen, setPersistConfirmOpen] = useState(false);
  const [confirmCancelPremium, setConfirmCancelPremium] = useState(false);
  const [refundTarget, setRefundTarget] = useState<Order | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [confirmWithdrawal, setConfirmWithdrawal] = useState(false);
  const [orderFilter, setOrderFilter] = useState({ source: 'all', currency: 'all', q: '', from: '', to: '', sort: 'date_desc' });

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [orderRes, withdrawRes, economyRes, premiumRes, seasonRes, shopPrefsData, shopOrdersData, shopCartData] = await Promise.all([
        apiFetch('/api/payments/orders'),
        apiFetch('/api/economy/withdraw'),
        apiFetch('/api/economy/me'),
        apiFetch('/api/premium/status'),
        apiFetch('/api/season/context'),
        fetchShopPreferences().catch(() => null),
        fetchShopOrders().catch(() => ({ orders: [] })),
        fetchShopCart().catch(() => ({ items: [], persist: true })),
      ]);
      if (shopPrefsData) setShopPrefs(shopPrefsData);
      setCartCount(Array.isArray(shopCartData?.items) ? shopCartData.items.length : 0);
      if (shopOrdersData?.orders) setShopOrders(shopOrdersData.orders);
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
      if (seasonRes.ok) {
        const data = await seasonRes.json().catch(() => null);
        setSeasonWallets(Array.isArray(data?.viewer?.wallets) ? data.viewer.wallets as SeasonWalletRow[] : []);
        setSeasonKey(String(data?.season?.seasonKey ?? ''));
      }
    } catch {
      toast('No se pudo cargar la facturación.', 'error');
    } finally {
      setLoading(false);
      setShopPrefsLoaded(true);
    }
  }, [toast, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const initialShopDraft = useMemo(
    () => ({ autoCartPay: shopPrefs.auto_cart_pay, cartPersist: shopPrefs.cart_persist }),
    [shopPrefs.auto_cart_pay, shopPrefs.cart_persist],
  );

  const smartSave = useSmartSave<{ autoCartPay: boolean; cartPersist: boolean }>({
    initial: initialShopDraft,
    resetToken: `${user?.id ?? ''}:${shopPrefsLoaded ? '1' : '0'}`,
    storageKey: 'muzic-shop-prefs',
    autoSaveDefault: true,
    guardLabel: 'Opciones de compra · Twangies',
    save: async (draft) => {
      if (!user) throw new Error('Inicia sesión para guardar las preferencias de la tienda.');
      const next = await updateShopPreferences({
        auto_cart_pay: draft.autoCartPay,
        cart_persist: draft.cartPersist,
      });
      if (!draft.cartPersist) {
        await clearShopCart().catch(() => undefined);
        setCartCount(0);
      }
      setShopPrefs(next);
    },
  });

  const refundedOrders = useMemo(() => new Set(refunds.map((item) => item.order_id)), [refunds]);

  const filteredShopOrders = useMemo(() => {
    const needle = orderFilter.q.trim().toLowerCase();
    const list = shopOrders.filter((order) => {
      if (orderFilter.source !== 'all' && order.source !== orderFilter.source) return false;
      if (orderFilter.currency !== 'all' && order.currency !== orderFilter.currency) return false;
      if (needle && !order.items.some((item) =>
        item.item_name.toLowerCase().includes(needle) ||
        item.item_slug.toLowerCase().includes(needle) ||
        item.category.toLowerCase().includes(needle) ||
        item.rarity.toLowerCase().includes(needle)
      )) return false;
      if (orderFilter.from && new Date(order.created_at).getTime() < new Date(orderFilter.from).getTime()) return false;
      if (orderFilter.to && new Date(order.created_at).getTime() > new Date(orderFilter.to).getTime() + 86_400_000 - 1) return false;
      return true;
    });
    const amount = (order: ShopOrder) => Number(order.total_points || 0) + Number(order.total_coins || 0);
    return [...list].sort((a, b) => {
      if (orderFilter.sort === 'date_asc') return Date.parse(a.created_at) - Date.parse(b.created_at);
      if (orderFilter.sort === 'total_desc') return amount(b) - amount(a);
      if (orderFilter.sort === 'total_asc') return amount(a) - amount(b);
      return Date.parse(b.created_at) - Date.parse(a.created_at);
    });
  }, [orderFilter, shopOrders]);

  async function handleCartPersistToggle(value: boolean) {
    if (value) {
      smartSave.update({ cartPersist: true });
      return;
    }
    const cart = await fetchShopCart().catch(() => ({ items: [] }));
    if (cart.items.length > 0) {
      setCartCount(cart.items.length);
      setPersistConfirmOpen(true);
      return;
    }
    smartSave.update({ cartPersist: false });
  }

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

  async function requestRefund(order: Order, reason: string) {
    if (busy || refundedOrders.has(order.id)) return;
    if (reason.trim().length < 5) return;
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

  function openWithdrawalConfirm() {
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
    setWithdrawMessage('');
    setConfirmWithdrawal(true);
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
    return <div className="rounded-2xl border border-border bg-card p-10 text-center text-[10px] font-black uppercase tracking-widest text-muted">Cargando facturación…</div>;
  }

  if (!user) {
    return <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">Inicia sesión para ver tu facturación.</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[9px] font-black uppercase tracking-[0.35em] text-neon-cyan">MUZICMANIA · CUENTA</p>
        <h2 className="mt-1 font-header text-2xl font-black uppercase italic tracking-tighter text-white">Facturación</h2>
        <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted">Historial de compras, códigos promocionales, reembolsos y solicitudes de retiro. Los retiros quedan en revisión manual antes de cualquier pago.</p>
      </div>

        <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[8px] font-black uppercase tracking-widest text-cyan-300">Twangies · Opciones de compra</p>
              <h2 className="mt-1 font-header text-xl font-black uppercase tracking-tight text-white">Carrito y AutoCartPay</h2>
              <p className="mt-1 max-w-2xl text-[11px] leading-relaxed text-white/45">Configura cómo se comporta la tienda en tu cuenta. AutoCartPay permite comprar al instante; si lo desactivas, los artículos primero se añaden al carrito y luego se confirman.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/cart"
                className="inline-flex items-center gap-2 rounded-xl border border-fuchsia-300/40 bg-gradient-to-r from-cyan-400/20 via-fuchsia-500/20 to-amber-300/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-200"
              >
                <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" />
                  <path d="M2.5 3.5h2.8l2.2 11.2h10.6l1.9-8.2H6.2" />
                </svg>
                Abrir carrito{cartCount > 0 ? ` (${cartCount})` : ''}
              </Link>
              <Link
                href="/shop"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/65 transition hover:border-cyan-300/40 hover:text-cyan-100"
              >
                Ir a Twangies
              </Link>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-4">
              <span>
                <span className="block text-[10px] font-black uppercase tracking-widest text-white">AutoCartPay</span>
                <span className="mt-1 block text-[10px] leading-relaxed text-white/45">{smartSave.value.autoCartPay ? 'Activo: el botón Comprar paga directamente.' : 'Desactivado: el botón Comprar añade al carrito y se paga desde el carrito.'}</span>
              </span>
              <input type="checkbox" checked={smartSave.value.autoCartPay} disabled={smartSave.status === 'saving'} onChange={(event) => smartSave.update({ autoCartPay: event.target.checked })} className="mt-1 h-5 w-5 accent-neon-cyan" aria-label="AutoCartPay" />
            </label>
            <label className="flex cursor-pointer items-start justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-4">
              <span>
                <span className="block text-[10px] font-black uppercase tracking-widest text-white">Memoria del carrito</span>
                <span className="mt-1 block text-[10px] leading-relaxed text-white/45">{smartSave.value.cartPersist ? 'Los artículos pendientes se conservan al recargar o cambiar de página.' : 'El carrito se pierde al recargar o salir de la tienda.'}</span>
              </span>
              <input type="checkbox" checked={smartSave.value.cartPersist} disabled={smartSave.status === 'saving'} onChange={(event) => void handleCartPersistToggle(event.target.checked)} className="mt-1 h-5 w-5 accent-neon-cyan" aria-label="Memoria del carrito" />
            </label>
            <p className="text-[9px] font-bold uppercase tracking-widest text-white/35 md:col-span-2">Los cambios se confirman con la barra de guardado inteligente (autoguardado, deshacer/rehacer y cancelar).</p>
          </div>
        </section>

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
                      onClick={() => setConfirmCancelPremium(true)}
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

        <section className="grid gap-4 md:grid-cols-4">
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-[8px] font-black uppercase tracking-widest text-white/35">Saldo actual</p>
            <div className="mt-3">
              <BeatzCounter points={walletPoints ?? points} loading={walletPoints === null} size="lg" />
            </div>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-[8px] font-black uppercase tracking-widest text-white/35">Compras de Beatz</p>
            <p className="mt-2 font-header text-3xl font-black text-white">{orders.length}</p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-[8px] font-black uppercase tracking-widest text-white/35">Pedidos de tienda</p>
            <p className="mt-2 font-header text-3xl font-black text-white">{shopOrders.length}</p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-[8px] font-black uppercase tracking-widest text-white/35">Retiros pendientes</p>
            <p className="mt-2 font-header text-3xl font-black text-white">{withdrawals.filter((item) => item.status === 'pending').length}</p>
          </div>
        </section>

        <section className="space-y-4 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[8px] font-black uppercase tracking-widest" style={{ color: '#fbbf24' }}>Monedas de temporada</p>
              <h2 className="mt-1 font-header text-xl font-black uppercase tracking-tight text-white">Monedas actuales e históricas</h2>
              <p className="mt-1 max-w-2xl text-[10px] leading-relaxed text-white/45">
                Todos los saldos de monedas de tempo de tus temporadas: la actual y las anteriores. Las monedas históricas se conservan como registro de cada temporada.
              </p>
            </div>
            <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-white/45">
              {(() => {
                const keys = new Set(seasonWallets.map((row) => row.season_key));
                if (seasonKey) keys.add(seasonKey);
                return `${keys.size} temporada(s)`;
              })()}
            </span>
          </div>
          {(() => {
            const map = new Map<string, SeasonWalletRow>();
            for (const row of seasonWallets) map.set(row.season_key, row);
            if (seasonKey && !map.has(seasonKey)) {
              map.set(seasonKey, { season_key: seasonKey, currency_key: '', balance: 0, lifetime_earned: 0, lifetime_spent: 0, updated_at: null });
            }
            const rows = Array.from(map.values()).sort((a, b) => {
              if (a.season_key === seasonKey) return -1;
              if (b.season_key === seasonKey) return 1;
              return b.season_key.localeCompare(a.season_key);
            });
            if (rows.length === 0) {
              return <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-[10px] font-black uppercase tracking-widest text-white/30">Aún no hay monedas de temporada registradas.</p>;
            }
            return (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {rows.map((row) => {
                  const month = Number(row.season_key.slice(5, 7));
                  const cfg = SEASON_BY_MONTH.get(month);
                  const color = cfg?.currency.color ?? '#94a3b8';
                  const icon = cfg?.currency.icon ?? 'bell';
                  const name = cfg ? localized(cfg.currency.name, lang) : (row.currency_key || row.season_key);
                  const isCurrent = row.season_key === seasonKey;
                  return (
                    <article
                      key={`${row.season_key}:${row.currency_key}`}
                      className="rounded-2xl border p-4"
                      style={{ borderColor: `${color}44`, backgroundColor: isCurrent ? `${color}12` : 'rgba(0,0,0,0.25)' }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border" style={{ borderColor: `${color}55`, color, backgroundColor: `${color}18` }}>
                            <SeasonCurrencyGlyph icon={icon} size={18} />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[10px] font-black uppercase tracking-widest text-white">{name}</p>
                            <p className="text-[8px] font-bold uppercase tracking-widest text-white/35">{row.season_key} · {row.currency_key || 'moneda'}</p>
                          </div>
                        </div>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${isCurrent ? 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300' : 'border-white/10 bg-white/5 text-white/40'}`}>
                          {isCurrent ? 'Actual' : 'Histórica'}
                        </span>
                      </div>
                      <p className="mt-3 font-header text-2xl font-black leading-none" style={{ color }}>
                        {Number(row.balance ?? 0).toLocaleString()} <span className="text-[10px] font-bold uppercase tracking-widest text-white/35">saldo</span>
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[8px] font-bold uppercase tracking-widest text-white/35">
                        <span>Ganado: {Number(row.lifetime_earned ?? 0).toLocaleString()}</span>
                        <span>Gastado: {Number(row.lifetime_spent ?? 0).toLocaleString()}</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          })()}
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

        <section className="space-y-4 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[8px] font-black uppercase tracking-widest text-fuchsia-300">Twangies</p>
              <h2 className="mt-1 font-header text-xl font-black uppercase tracking-tight text-white">Compras de la tienda</h2>
              <p className="mt-1 text-[10px] text-white/40">Pedidos directos y por carrito con sus artículos, cantidades, precios, moneda, fecha y hora.</p>
            </div>
            <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-white/45">{filteredShopOrders.length} de {shopOrders.length}</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <input value={orderFilter.q} onChange={(event) => setOrderFilter((current) => ({ ...current, q: event.target.value }))} placeholder="Buscar artículo, rareza…" className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[10px] text-white outline-none placeholder:text-white/20 sm:col-span-2" />
            <select value={orderFilter.source} onChange={(event) => setOrderFilter((current) => ({ ...current, source: event.target.value }))} className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[10px] text-white outline-none" aria-label="Filtrar por origen">
              <option value="all">Todos los orígenes</option>
              <option value="direct">Compra directa</option>
              <option value="cart">Por carrito</option>
            </select>
            <select value={orderFilter.currency} onChange={(event) => setOrderFilter((current) => ({ ...current, currency: event.target.value }))} className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[10px] text-white outline-none" aria-label="Filtrar por moneda">
              <option value="all">Todas las monedas</option>
              <option value="BEATZ">Beatz</option>
              <option value="COINS">Moneda de temporada</option>
              <option value="MIXED">Mixta</option>
            </select>
            <select value={orderFilter.sort} onChange={(event) => setOrderFilter((current) => ({ ...current, sort: event.target.value }))} className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[10px] text-white outline-none" aria-label="Ordenar compras">
              <option value="date_desc">Más recientes</option>
              <option value="date_asc">Más antiguas</option>
              <option value="total_desc">Mayor total</option>
              <option value="total_asc">Menor total</option>
            </select>
            <input value={orderFilter.from} onChange={(event) => setOrderFilter((current) => ({ ...current, from: event.target.value }))} type="date" className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[10px] text-white outline-none" aria-label="Desde fecha" />
            <input value={orderFilter.to} onChange={(event) => setOrderFilter((current) => ({ ...current, to: event.target.value }))} type="date" className="rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[10px] text-white outline-none" aria-label="Hasta fecha" />
          </div>
          {filteredShopOrders.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 p-6 text-center text-[10px] font-black uppercase tracking-widest text-white/30">{shopOrders.length === 0 ? 'Aún no hay compras en Twangies.' : 'No hay pedidos con esos filtros.'}</p>
          ) : (
            <div className="space-y-2.5">
              {filteredShopOrders.map((order) => (
                <article key={order.id} className="rounded-2xl border border-white/10 bg-black/30 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${order.source === 'cart' ? 'border-fuchsia-300/40 bg-fuchsia-400/15 text-fuchsia-100' : 'border-cyan-300/40 bg-cyan-400/15 text-cyan-100'}`}>{order.source === 'cart' ? 'Carrito' : 'Directa'}</span>
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/55">{order.currency === 'COINS' ? 'Moneda de temporada' : order.currency === 'MIXED' ? 'Beatz + temporada' : 'Beatz'}</span>
                      <span className="font-mono text-[9px] text-white/30">#{order.id.slice(0, 8)}</span>
                    </div>
                    <p className="text-[9px] font-bold uppercase tracking-widest text-white/35">{dateLabel(order.created_at)}</p>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2 text-[10px]">
                        <span className="min-w-0 flex-1 truncate font-bold text-white/80">{item.item_name} <span className="text-white/35">×{item.quantity}</span></span>
                        <span className="text-white/35">{item.category.replace('_', ' ')} · {item.rarity}</span>
                        <span className="font-black text-white/75">
                          {item.currency === 'COINS'
                            ? `${(Number(item.unit_price_coins) * item.quantity).toLocaleString()} monedas`
                            : `${(Number(item.unit_price_points) * item.quantity).toLocaleString()} Beatz`}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-2 text-[10px] font-black uppercase tracking-widest">
                    <span className="text-white/35">{order.items.length} artículo(s) · {order.items.reduce((sum, item) => sum + Number(item.quantity || 0), 0)} unidad(es)</span>
                    <span className="text-white">
                      {Number(order.total_points) > 0 ? `${Number(order.total_points).toLocaleString()} Beatz` : ''}
                      {Number(order.total_points) > 0 && Number(order.total_coins) > 0 ? ' + ' : ''}
                      {Number(order.total_coins) > 0 ? `${Number(order.total_coins).toLocaleString()} monedas` : ''}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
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
                      <button type="button" onClick={() => { setRefundReason(''); setRefundTarget(order); }} disabled={busy !== ''} className="rounded-xl border border-amber-300/30 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-amber-200 disabled:opacity-40">Solicitar reembolso</button>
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
            <button type="button" onClick={openWithdrawalConfirm} disabled={busy !== ''} className="rounded-xl bg-neon-cyan px-4 py-2 text-[9px] font-black uppercase tracking-widest text-black disabled:opacity-40">Enviar solicitud</button>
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

        <SmartSaveDock state={smartSave} label="Opciones de compra · MuzicMania" />

        <SmartSaveConfirmModal
          open={persistConfirmOpen}
          title="Desactivar la memoria del carrito"
          description="Tienes artículos pendientes en el carrito. Si desactivas la memoria del carrito, se perderán al salir o recargar la página. ¿Quieres desactivarla y vaciar el carrito ahora?"
          confirmLabel="Desactivar y vaciar"
          danger
          onCancel={() => setPersistConfirmOpen(false)}
          onConfirm={() => {
            setPersistConfirmOpen(false);
            smartSave.update({ cartPersist: false });
          }}
        />

        <SmartSaveConfirmModal
          open={confirmCancelPremium}
          title="Cancelar suscripción Premium"
          description="Se aplicará de inmediato y no hay reembolsos. Si la beta sigue activa, recuperarás el free trial automáticamente."
          confirmLabel="Cancelar suscripción"
          danger
          busy={busy === 'premium-cancel'}
          onCancel={() => setConfirmCancelPremium(false)}
          onConfirm={() => {
            setConfirmCancelPremium(false);
            void cancelPremiumSubscription();
          }}
        />

        <SmartSaveConfirmModal
          open={Boolean(refundTarget)}
          title={`Solicitar reembolso · ${refundTarget ? refundTarget.id.slice(0, 8) : ''}`}
          description="Indica el motivo del reembolso (mínimo 5 caracteres). El equipo revisará la solicitud antes de aprobarla."
          confirmLabel="Enviar solicitud"
          busy={Boolean(refundTarget && busy === `refund:${refundTarget.id}`)}
          confirmDisabled={refundReason.trim().length < 5}
          onCancel={() => { setRefundTarget(null); setRefundReason(''); }}
          onConfirm={() => {
            const order = refundTarget;
            const reason = refundReason;
            setRefundTarget(null);
            setRefundReason('');
            if (order) void requestRefund(order, reason);
          }}
        >
          <textarea
            value={refundReason}
            onChange={(event) => setRefundReason(event.target.value)}
            rows={3}
            maxLength={400}
            placeholder="Motivo del reembolso…"
            className="w-full resize-none rounded-xl border border-white/15 bg-black/50 px-3 py-2.5 text-sm text-white outline-none placeholder:text-white/25 focus:border-cyan-400/60"
          />
        </SmartSaveConfirmModal>

        <SmartSaveConfirmModal
          open={confirmWithdrawal}
          title="Confirmar solicitud de retiro"
          description={`Se descontarán ${Number(withdrawAmount) || 0} Beatz y se enviará la solicitud por ${withdrawMethod === 'bank' ? 'cuenta bancaria' : 'PayPal'} a ${withdrawDestination.trim() || '—'}. El pago queda sujeto a revisión manual.`}
          confirmLabel="Enviar solicitud"
          busy={busy === 'withdraw'}
          onCancel={() => setConfirmWithdrawal(false)}
          onConfirm={() => {
            setConfirmWithdrawal(false);
            void requestWithdrawal();
          }}
        />
    </div>
  );
}
