'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { formatMzP } from '@/lib/economy/format';
import {
  CURRENCIES,
  convertFromUsd,
  formatLocalMoney,
  getStoredCurrency,
  normalizeCurrency,
  setStoredCurrency,
  type CurrencyCode,
} from '@ciszunetwork/utils';
import { FlagIcon, IconSelect, PromoRedeemCard, currencyFlag } from '@ciszu/ui';
import { createInvoice, equipItem, fetchOrder, fetchPackages, fetchShopItems, fetchTasks, giftPoints, purchaseItem } from '@/lib/economy/client';
import type { PointPackage, ShopItem } from '@/lib/economy/types';
import { dispatchWalletUpdate, requestEconomyRefresh, useWalletBalance } from '@/lib/economy/useEconomy';
import { isTauri } from '@/lib/isTauri';
import { AgeGateModal } from './AgeGateModal';
import { BeatzCounter } from '@/components/economy/BeatzCounter';
import { ExpModal } from '@/components/economy/ExpModal';
import { BeatzIcon, BeatBillIcon, BeatCoinIcon, IvoryExpIcon } from '@/components/icons/MuzicBrandIcons';
import { useAppStore } from '@/store/useAppStore';

type Tab = 'cosmetics' | 'packages' | 'boosters' | 'gifts';

const TERMINAL_ORDER_STATUSES = new Set(['fulfilled', 'failed', 'expired', 'refunded']);

const TAB_CONFIG: Array<{
  id: Tab;
  label: string;
  icon: ReactNode;
}> = [
  {
    id: 'cosmetics',
    label: 'Cosméticos',
    icon: (
      <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3l2.2 4.6L19 8.2l-3.5 3.4.8 4.9L12 14.2 7.7 16.5l.8-4.9L5 8.2l4.8-.6L12 3z" />
      </svg>
    ),
  },
  {
    id: 'packages',
    label: 'Comprar Beatz',
    icon: <BeatzIcon size={14} />,
  },
  {
    id: 'boosters',
    label: 'Potenciadores',
    icon: (
      <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
      </svg>
    ),
  },
  {
    id: 'gifts',
    label: 'Regalos',
    icon: (
      <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="8" width="18" height="13" rx="2" />
        <path d="M12 8v13M3 12h18M12 8c-2.2 0-4-1.2-4-2.8S9.6 2 12 4.6C14.4 2 16 3.6 16 5.2S14.2 8 12 8z" />
      </svg>
    ),
  },
];

function invoiceIdempotencyStorageKey(userId: string, packageId: string) {
  return `mz:invoice:${userId}:${packageId}`;
}

function getInvoiceIdempotencyKey(userId: string, packageId: string) {
  const storageKey = invoiceIdempotencyStorageKey(userId, packageId);
  const existing = window.sessionStorage.getItem(storageKey);
  if (existing) return existing;
  const generated = globalThis.crypto.randomUUID();
  window.sessionStorage.setItem(storageKey, generated);
  return generated;
}

function clearInvoiceIdempotencyKeys(userId: string) {
  const prefix = `mz:invoice:${userId}:`;
  for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
    const key = window.sessionStorage.key(index);
    if (key && key.startsWith(prefix)) window.sessionStorage.removeItem(key);
  }
}

function removeInvoiceIdempotencyKey(userId: string, productId: string | null | undefined) {
  if (!productId) return;
  window.sessionStorage.removeItem(invoiceIdempotencyStorageKey(userId, productId));
}

function shouldShowEmbeddedBeatzChip(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (isTauri()) return true;
  if (params.get('embed') === '1' || document.body.dataset.muzicEmbed === '1') return true;
  if (document.body.dataset.muzicPresentation === 'game') return true;
  if (params.get('header') === '0') return true;
  try {
    if (window.localStorage.getItem('ciszu_header_enabled') === '0') return true;
  } catch {
    /* storage no disponible */
  }
  return false;
}

export default function StorePanel({ userId, onBack, onEquipArrow }: { userId: string | null; onBack: () => void; onEquipArrow: (assetKey: string) => void }) {
  const { user: appUser } = useAppStore();
  const [tab, setTab] = useState<Tab>('cosmetics');
  const [packages, setPackages] = useState<PointPackage[]>([]);
  const [items, setItems] = useState<ShopItem[]>([]);
  const [flags, setFlags] = useState<{ crypto: boolean; card: boolean; paypal: boolean }>({ crypto: false, card: false, paypal: false });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [ageOpen, setAgeOpen] = useState(false);
  const [pendingPackage, setPendingPackage] = useState<string | null>(null);
  const [profile, setProfile] = useState<{ xp: number; level: number } | null>(null);
  const [creatorCode, setCreatorCode] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [expOpen, setExpOpen] = useState(false);
  const [showStoreChip, setShowStoreChip] = useState(false);
  const { points: walletPoints, refresh: refreshWallet } = useWalletBalance(userId);
  const [giftUser, setGiftUser] = useState('');
  const [giftAmount, setGiftAmount] = useState('10');
  const [giftMessage, setGiftMessage] = useState('');

  const displayPrice = (amountUsd: number) => formatLocalMoney(convertFromUsd(amountUsd, currency), currency);

  const load = useCallback(async () => {
    if (!userId) return;
    const [catalog, packageData, taskData] = await Promise.all([
      fetchShopItems(),
      fetchPackages(),
      fetchTasks().catch(() => ({ tasks: [], profile: null })),
    ]);
    setItems(catalog.items);
    setPackages(packageData.packages);
    setFlags(packageData.flags);
    setProfile(taskData.profile ?? null);
  }, [userId]);

  useEffect(() => {
    void load().catch(() => setError('No se pudo cargar la tienda.'));
  }, [load]);

  useEffect(() => {
    const applyStored = (code: string) => setCurrency(normalizeCurrency(code));
    applyStored(getStoredCurrency());
    setShowStoreChip(shouldShowEmbeddedBeatzChip());
    const onCurrency = (event: Event) => applyStored(String((event as CustomEvent).detail ?? 'USD'));
    window.addEventListener('ciszu:currency-changed', onCurrency);
    return () => window.removeEventListener('ciszu:currency-changed', onCurrency);
  }, []);

  const changeCurrency = (next: string) => {
    const code = normalizeCurrency(next);
    setCurrency(code);
    setStoredCurrency(code);
  };

  useEffect(() => {
    if (!userId || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const payment = params.get('payment');
    const orderId = params.get('order');
    if (payment === 'cancel') {
      setPaymentStatus('Pago cancelado. No se realizó ningún cargo.');
      return;
    }
    if (!orderId) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const deadline = Date.now() + 60_000;
    setPaymentStatus('Verificando el estado del pago...');

    const poll = async () => {
      try {
        const data = await fetchOrder(orderId);
        if (cancelled) return;
        const status = data?.order?.status as string | undefined;
        const productId = data?.order?.product_id as string | undefined;
        if (status === 'fulfilled') {
          if (productId) removeInvoiceIdempotencyKey(userId, productId);
          else clearInvoiceIdempotencyKeys(userId);
          setPaymentStatus('Pago confirmado. Beatz acreditados.');
          await load();
          await refreshWallet();
          return;
        }
        if (status === 'failed') {
          removeInvoiceIdempotencyKey(userId, productId);
          setPaymentStatus('El pago falló. No se realizó ningún cargo.');
          return;
        }
        if (status === 'expired') {
          removeInvoiceIdempotencyKey(userId, productId);
          setPaymentStatus('La factura expiró. Intenta de nuevo.');
          return;
        }
        if (status === 'refunded') {
          removeInvoiceIdempotencyKey(userId, productId);
          setPaymentStatus('El pago fue reembolsado.');
          return;
        }
        if (status === 'review') {
          setPaymentStatus('El pago está en revisión. Te avisaremos cuando se confirme.');
          return;
        }
        if (status && TERMINAL_ORDER_STATUSES.has(status)) return;
      } catch {
        if (cancelled) return;
      }
      if (cancelled) return;
      if (Date.now() >= deadline) {
        setPaymentStatus('El pago sigue pendiente. Revisa el estado más tarde.');
        return;
      }
      timer = setTimeout(() => { void poll(); }, 3000);
    };

    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [load, refreshWallet, userId]);

  const buyPackage = async (pkg: PointPackage) => {
    if (!userId) {
      setError('Inicia sesión para comprar Beatz.');
      return;
    }
    setPendingPackage(pkg.id);
    setBusy(`invoice:${pkg.id}`);
    setError('');
    setPaymentStatus('');
    try {
      const idempotencyKey = getInvoiceIdempotencyKey(userId, pkg.id);
      const invoice = await createInvoice(pkg.id, idempotencyKey, creatorCode.trim() || undefined, currency);
      if (!invoice.checkout_url) {
        setError('No se pudo iniciar el pago.');
        return;
      }
      window.location.href = invoice.checkout_url;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'invoice_failed';
      if (message === 'minor' || message === 'adult_required') {
        setAgeOpen(true);
        return;
      }
      if (message === 'email_unverified') {
        setError('Verifica tu email antes de comprar Beatz.');
        return;
      }
      if (message === 'terms_required') {
        setError('Debes aceptar los términos de compra 18+ antes de continuar.');
        return;
      }
      if (message === 'birth_date_locked') {
        setError('Tu fecha de nacimiento ya está bloqueada y no coincide.');
        return;
      }
      if (message === 'already_fulfilled') {
        removeInvoiceIdempotencyKey(userId, pkg.id);
        setPaymentStatus('Este pago ya se completó. Los Beatz ya están acreditados.');
        await load().catch(() => setError('No se pudo actualizar la tienda.'));
        await refreshWallet();
        return;
      }
      if (message === 'invoice_review') {
        setError('La factura anterior está en revisión. No puedes reintentar hasta que se resuelva.');
        return;
      }
      if (message === 'invoice_failed') {
        removeInvoiceIdempotencyKey(userId, pkg.id);
        setError('La factura anterior falló o expiró. Intenta de nuevo.');
        return;
      }
      if (message === 'invoice_pending') {
        setError('Ya existe una factura pendiente para este intento. Revisa el estado antes de reintentar.');
        return;
      }
      setError('No se pudo iniciar el pago.');
    } finally {
      setBusy(null);
    }
  };

  const buyItem = async (item: ShopItem) => {
    setBusy(item.id);
    setError('');
    try {
      const result = await purchaseItem(item.id);
      dispatchWalletUpdate(result.points);
      requestEconomyRefresh();
      await load();
      await refreshWallet();
      if (item.category === 'booster') {
        setPaymentStatus(`${item.name} añadido al inventario.`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo comprar.');
    } finally {
      setBusy(null);
    }
  };

  const equip = async (item: ShopItem) => {
    setBusy(item.id);
    try {
      await equipItem(item.id);
      if (item.category === 'arrow_skin') {
        try { window.localStorage.setItem('muzic_arrow_skin', item.asset_key); } catch { /* storage no disponible */ }
        window.dispatchEvent(new CustomEvent('muzic-arrow-skin', { detail: item.asset_key }));
        onEquipArrow(item.asset_key);
      } else if (item.category === 'particle_skin') {
        try { window.localStorage.setItem('muzic_particle_skin', item.asset_key); } catch { /* storage no disponible */ }
        window.dispatchEvent(new CustomEvent('muzic-particle-skin', { detail: item.asset_key }));
      }
      await load();
      requestEconomyRefresh();
    } catch {
      setError('No se pudo equipar.');
    } finally {
      setBusy(null);
    }
  };

  const handleGift = async () => {
    setBusy('gift');
    setError('');
    try {
      await giftPoints(giftUser, Number(giftAmount), giftMessage);
      setGiftMessage('');
      setGiftUser('');
      requestEconomyRefresh();
      await refreshWallet();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'gift_failed');
    } finally {
      setBusy(null);
    }
  };

  if (!userId) {
    return (
      <div className="flex min-h-[20rem] flex-col items-center justify-center gap-4">
        <p className="text-[11px] font-black uppercase tracking-widest text-white/40">Inicia sesión para abrir la tienda.</p>
        <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/60">
          <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
          Volver
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl">
      <AgeGateModal open={ageOpen} onClose={() => setAgeOpen(false)} onDeclared={() => { const pkg = packages.find((entry) => entry.id === pendingPackage); if (pkg) void buyPackage(pkg); }} />
      <ExpModal
        open={expOpen}
        onClose={() => setExpOpen(false)}
        name={appUser?.display_name}
        username={appUser?.username}
        level={profile?.level}
        xp={profile?.xp}
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/50 transition hover:border-white/25 hover:text-white"
        >
          <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
          Volver
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {showStoreChip && (
            <BeatzCounter points={walletPoints} loading={walletPoints === null} showPlus onPlusClick={() => setTab('packages')} />
          )}
          <IconSelect<CurrencyCode>
            value={currency}
            onChange={changeCurrency}
            ariaLabel="Moneda"
            className="[&_button]:border-white/10 [&_button]:bg-black/40"
            options={CURRENCIES.map((item) => ({
              value: item.code,
              label: item.code,
              hint: item.label,
              icon: <FlagIcon code={currencyFlag(item.code)} className="h-3.5 w-5" />,
            }))}
          />
          {profile && (
            <button
              type="button"
              onClick={() => setExpOpen(true)}
              className="inline-flex items-center gap-1 rounded-full border border-yellow-300/40 bg-yellow-400/15 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-yellow-200 transition hover:border-yellow-200 hover:bg-yellow-400/25"
              title="Ver experiencia y rango"
            >
              <IvoryExpIcon size={13} /> NIVEL {profile.level} · {profile.xp} Ivoryexps
            </button>
          )}
          <Link
            href="/profile/billing"
            className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-cyan-200 transition hover:bg-cyan-300/20"
          >
            <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 4h16v16H4z" /><path d="M4 9h16M8 14h4M8 17h6" />
            </svg>
            Facturación
          </Link>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {TAB_CONFIG.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => setTab(entry.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${
              tab === entry.id
                ? 'bg-gradient-to-r from-fuchsia-500/25 via-purple-500/20 to-yellow-400/15 text-yellow-200 ring-1 ring-yellow-300/30'
                : 'text-white/40 hover:bg-white/5 hover:text-white/70'
            }`}
          >
            {entry.icon}
            {entry.label}
          </button>
        ))}
      </div>

      {error && <p className="mb-2 text-[10px] text-red-300">{error}</p>}
      {paymentStatus && <p className="mb-2 text-[10px] text-cyan-300">{paymentStatus}</p>}

      {/* Barra de código de creador: sigue a cualquier tab */}
      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-2xl border border-white/5 bg-black/30 p-3">
        <label className="block min-w-[220px] flex-1 text-[8px] font-black uppercase tracking-widest text-white/35">
          Código de creador (opcional para compras de Beatz)
          <input
            value={creatorCode}
            onChange={(event) => setCreatorCode(event.target.value.toUpperCase())}
            maxLength={20}
            placeholder="BTZ..."
            className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[10px] font-normal normal-case tracking-normal text-white outline-none placeholder:text-white/20"
          />
        </label>
        <p className="text-[8px] font-bold uppercase tracking-widest text-white/25">
          Aplica a la compra de Beatz y se conserva en todas las pestañas.
        </p>
      </div>

      {tab === 'cosmetics' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.filter((item) => item.category !== 'booster').map((item) => {
            const basePoints = item.base_price_points ?? item.price_points;
            const effectivePoints = item.effective_price_points ?? item.price_points;
            const hasDiscount = effectivePoints < basePoints && item.discount;
            return (
              <div key={item.id} className="rounded-2xl border border-white/10 bg-black/40 p-4">
                <p className="font-header text-lg font-black text-white">{item.name}</p>
                <p className="mt-1 text-[10px] text-white/40">{item.description}</p>
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/35 bg-gradient-to-r from-blue-500/15 via-purple-500/15 to-fuchsia-500/15 px-2.5 py-1 text-[10px] font-black text-fuchsia-100">
                  {hasDiscount ? (
                    <>
                      <span className="mr-1 line-through opacity-50">{formatMzP(basePoints)}</span>
                      <span className="text-emerald-300">{formatMzP(effectivePoints)}</span>
                    </>
                  ) : (
                    formatMzP(effectivePoints)
                  )}
                </p>
                {hasDiscount && item.discount && (
                  <p className="mt-1 text-[8px] leading-relaxed text-emerald-300/70">
                    -{item.discount.percent}% · {item.discount.state_label ?? item.discount.state}: {item.discount.reason}
                  </p>
                )}
                <button type="button" disabled={busy !== null} onClick={() => item.owned ? void equip(item) : void buyItem(item)} className="mt-3 w-full rounded-xl border border-white/10 py-2 text-[9px] font-black uppercase tracking-widest text-white disabled:opacity-50">
                  {item.owned ? (item.equippedSlot ? 'EQUIPADO' : 'EQUIPAR') : 'COMPRAR'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'packages' && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {packages.map((pkg) => {
              const baseCents = pkg.base_price_cents ?? pkg.price_cents;
              const effectiveCents = pkg.effective_price_cents ?? pkg.price_cents;
              const hasDiscount = effectiveCents < baseCents && pkg.discount;
              const badgeLabel = pkg.badge ?? 'Beatz';
              return (
                <button key={pkg.id} type="button" disabled={!flags.crypto || busy !== null} onClick={() => void buyPackage(pkg)} className="rounded-2xl border border-white/10 bg-black/40 p-4 text-left transition hover:border-fuchsia-400/40 disabled:opacity-50">
                  <div className="flex items-start justify-between gap-3">
                    <p className="inline-flex items-center gap-1 rounded-full border border-fuchsia-400/40 bg-gradient-to-r from-blue-500/20 via-purple-500/20 to-fuchsia-500/20 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 shadow-[0_0_18px_-8px_rgba(168,85,247,0.8)]">
                      <BeatzIcon size={11} /> {badgeLabel}
                    </p>
                    {pkg.points_base >= 1000 ? <BeatBillIcon size={36} /> : <BeatCoinIcon size={26} />}
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 font-header text-xl font-black text-white">
                    <BeatzIcon size={18} />
                    {formatMzP(pkg.points_base + pkg.bonus_points)}
                  </p>
                  <p className="text-[10px] text-white/40">
                    {hasDiscount ? (
                      <>
                        <span className="line-through opacity-60">{displayPrice(baseCents / 100)}</span>{' '}
                        <span className="font-bold text-emerald-300">{displayPrice(effectiveCents / 100)}</span>
                      </>
                    ) : (
                      displayPrice(effectiveCents / 100)
                    )}
                  </p>
                  {hasDiscount && pkg.discount && (
                    <p className="mt-1 text-[8px] leading-relaxed text-emerald-300/70">
                      -{pkg.discount.percent}% · {pkg.discount.state_label ?? pkg.discount.state}: {pkg.discount.reason}
                    </p>
                  )}
                  {!flags.crypto && <p className="mt-2 text-[8px] uppercase tracking-widest text-white/30">Cripto desactivado</p>}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-[8px] font-black uppercase tracking-widest">
            <span className={`rounded-full border px-3 py-1 ${flags.crypto ? 'border-emerald-300/30 bg-emerald-300/10 text-emerald-300' : 'border-white/10 bg-white/5 text-white/30'}`}>{flags.crypto ? 'Cripto disponible' : 'Cripto desactivado'}</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/30">Tarjeta próximamente</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/30">PayPal próximamente</span>
          </div>
        </>
      )}

      {tab === 'boosters' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-orange-400/20 bg-gradient-to-r from-orange-500/10 via-black/40 to-fuchsia-500/5 p-4">
            <p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.25em] text-orange-300">
              <svg viewBox="0 0 24 24" width={14} height={14} fill="currentColor" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" /></svg>
              Potenciadores de racha
            </p>
            <p className="mt-1.5 text-[10px] leading-relaxed text-white/50">
              Son acumulables e infinitos, se compran con Beatz y se guardan en tu inventario. Desde el inventario
              puedes usarlos manualmente o activar el autouso para que se gasten solos cuando tu racha lo necesite.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.filter((item) => item.category === 'booster').map((item) => {
              const basePoints = item.base_price_points ?? item.price_points;
              const effectivePoints = item.effective_price_points ?? item.price_points;
              const hasDiscount = effectivePoints < basePoints && item.discount;
              const boosterType = String((item.metadata as Record<string, unknown> | null | undefined)?.booster_type ?? '');
              const isProtector = boosterType === 'protector';
              return (
                <div key={item.id} className={`rounded-2xl border p-4 ${isProtector ? 'border-sky-400/25 bg-sky-500/[0.06]' : 'border-orange-400/25 bg-orange-500/[0.06]'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${isProtector ? 'border-sky-400/40 bg-sky-500/15 text-sky-300' : 'border-orange-400/40 bg-orange-500/15 text-orange-300'}`}>
                      {isProtector ? (
                        <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M12 8v5M9.5 10.5h5" /></svg>
                      ) : (
                        <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" /><path d="M12 16v3M10.5 17.5h3" /></svg>
                      )}
                    </span>
                    {item.owned && (
                      <span className="rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-300">
                        En inventario: x{item.quantity ?? 1}
                      </span>
                    )}
                  </div>
                  <p className="mt-3 font-header text-lg font-black text-white">{item.name}</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-white/45">{item.description}</p>
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/35 bg-gradient-to-r from-blue-500/15 via-purple-500/15 to-fuchsia-500/15 px-2.5 py-1 text-[10px] font-black text-fuchsia-100">
                    {hasDiscount ? (
                      <>
                        <span className="mr-1 line-through opacity-50">{formatMzP(basePoints)}</span>
                        <span className="text-emerald-300">{formatMzP(effectivePoints)}</span>
                      </>
                    ) : (
                      formatMzP(effectivePoints)
                    )}
                  </p>
                  {hasDiscount && item.discount && (
                    <p className="mt-1 text-[8px] leading-relaxed text-emerald-300/70">
                      -{item.discount.percent}% · {item.discount.state_label ?? item.discount.state}: {item.discount.reason}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={busy !== null || walletPoints !== null && walletPoints < effectivePoints}
                    onClick={() => void buyItem(item)}
                    className="mt-3 w-full rounded-xl border border-orange-300/30 bg-orange-400/15 py-2 text-[9px] font-black uppercase tracking-widest text-orange-100 transition hover:bg-orange-400/25 disabled:opacity-40"
                  >
                    {busy === item.id ? 'Comprando…' : item.owned ? 'Comprar otro (+1)' : 'Comprar'}
                  </button>
                </div>
              );
            })}
            {items.filter((item) => item.category === 'booster').length === 0 && (
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/35">No hay potenciadores disponibles.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'gifts' && (
        <div className="max-w-xl space-y-3 rounded-2xl border border-white/10 bg-black/40 p-4">
          <p className="text-[8px] font-black uppercase tracking-widest text-neon-pink">Regalar Beatz</p>
          <p className="text-[10px] text-white/35">El emisor y el receptor deben ser mayores de 18 años y tener email verificado.</p>
          <input value={giftUser} onChange={(event) => setGiftUser(event.target.value)} placeholder="Usuario destino" className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] text-white outline-none placeholder:text-white/20" />
          <input value={giftAmount} onChange={(event) => setGiftAmount(event.target.value)} type="number" min="1" placeholder="Beatz" className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] text-white outline-none placeholder:text-white/20" />
          <input value={giftMessage} onChange={(event) => setGiftMessage(event.target.value)} maxLength={200} placeholder="Mensaje opcional" className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] text-white outline-none placeholder:text-white/20" />
          <button type="button" disabled={busy !== null || !giftUser || Number(giftAmount) < 1} onClick={() => void handleGift()} className="rounded-xl bg-neon-pink px-4 py-2 text-[9px] font-black uppercase tracking-widest text-black disabled:opacity-40">Enviar regalo</button>
        </div>
      )}

      <div className="mt-6 border-t border-white/5 pt-5">
        <PromoRedeemCard website="muzicmania" showHistory={false} storeMode className="mt-2" />
      </div>
    </div>
  );
}
