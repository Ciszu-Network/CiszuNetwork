'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
} from '@ciszunetwork/utils/currency';
import { FlagIcon, IconSelect, PromoRedeemCard, currencyFlag, useToast } from '@ciszu/ui';
import {
  checkoutShopCart,
  clearShopCart,
  createInvoice,
  equipItem,
  fetchOrder,
  fetchPackages,
  fetchShopCart,
  fetchShopItems,
  fetchShopPreferences,
  fetchTasks,
  giftPoints,
  purchaseItem,
  saveShopCart,
  toggleShopInteraction,
  updateShopPreferences,
} from '@/lib/economy/client';
import type { PointPackage, ShopCartLine, ShopCurrency, ShopItem, ShopPreferences } from '@/lib/economy/types';
import { dispatchWalletUpdate, requestEconomyRefresh, useWalletBalance } from '@/lib/economy/useEconomy';
import { announceItemsGranted } from '@/lib/economy/itemGrantEvents';
import { isTauri } from '@/lib/isTauri';
import { AgeGateModal } from './AgeGateModal';
import { BeatzCounter } from '@/components/economy/BeatzCounter';
import { ExpModal } from '@/components/economy/ExpModal';
import { BeatzIcon, BeatBillIcon, BeatCoinIcon, IvoryExpIcon } from '@/components/icons/MuzicBrandIcons';
import { CosmeticVisual, COSMETIC_CATEGORY_META, COSMETIC_CATEGORY_ORDER, COSMETIC_RARITY_META, isXpBooster } from '@/components/cosmetics/CosmeticVisual';
import { useAppStore } from '@/store/useAppStore';
import { useSeason } from '@/components/season/SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import SeasonShopSection from './SeasonShopSection';
import SeasonConvertSection from './SeasonConvertSection';
import { SeasonCurrencyCounter, SeasonCurrencyGlyph } from '@/components/season/SeasonUi';
import { localized } from '@/lib/seasons';
import { CartIcon, CreatorLine, InfoIcon, InteractionButtons, PriceDisplay, RarityBadge, type InteractionKind } from './ShopBits';
import CartDrawer, { type CartEntry } from './CartDrawer';
import { ConfirmModal, InsufficientModal, ItemDetailModal, ListsModal, QuantityModal, type InsufficientNeed } from './ShopModals';

type Tab = 'cosmetics' | 'seasonal' | 'convert' | 'packages' | 'boosters' | 'gifts';

const TERMINAL_ORDER_STATUSES = new Set(['fulfilled', 'failed', 'expired', 'refunded']);
const DEFAULT_PREFS: ShopPreferences = {
  auto_cart_pay: true,
  cart_persist: true,
  show_favorites_public: true,
  show_saved_public: true,
};
const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'] as const;

const TAB_CONFIG: Array<{ id: Tab; label: string; icon: ReactNode }> = [
  {
    id: 'cosmetics',
    label: 'Cosméticos',
    icon: (
      <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3l2.2 4.6L19 8.2l-3.5 3.4.8 4.9L12 14.2 7.7 16.5l.8-4.9L5 8.2l4.8-.6L12 3z" />
      </svg>
    ),
  },
  { id: 'seasonal', label: 'Temporada', icon: <span aria-hidden="true">🎁</span> },
  { id: 'convert', label: 'Convertir', icon: <span aria-hidden="true">🔄</span> },
  { id: 'packages', label: 'Comprar Beatz', icon: <BeatzIcon size={14} /> },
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
  } catch { /* storage no disponible */ }
  return false;
}
function cartLineKey(line: Pick<ShopCartLine, 'item_id' | 'currency'>) {
  return `${line.item_id}:${line.currency}`;
}
function HeaderListIcon({ kind }: { kind: InteractionKind }) {
  if (kind === 'favorite') {
    return (
      <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z" />
      </svg>
    );
  }
  if (kind === 'save') {
    return (
      <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2Z" />
    </svg>
  );
}

export default function StorePanel({ userId, onBack, onEquipArrow }: { userId: string | null; onBack: () => void; onEquipArrow: (assetKey: string) => void }) {
  const { user: appUser } = useAppStore();
  const { toast } = useToast();
  const seasonCtx = useSeason();
  const { t: st, lang } = useSeasonT();
  const activeSeason = seasonCtx.data?.season;
  const coinName = activeSeason ? localized(activeSeason.currency.name, lang) : 'monedas de temporada';
  const seasonBalance = Number(seasonCtx.data?.viewer?.wallet?.balance ?? 0);
  const seasonWalletKnown = Boolean(seasonCtx.data?.viewer);
  const [tab, setTab] = useState<Tab>('cosmetics');
  const [cosmeticCategory, setCosmeticCategory] = useState<string>('all');
  const [rarityFilter, setRarityFilter] = useState<string>('all');
  const [groupBy, setGroupBy] = useState<'type' | 'rarity'>('type');
  const [packages, setPackages] = useState<PointPackage[]>([]);
  const [items, setItems] = useState<ShopItem[]>([]);
  const [flags, setFlags] = useState<{ crypto: boolean; card: boolean; paypal: boolean }>({ crypto: false, card: false, paypal: false });
  const [busy, setBusy] = useState<string | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [interactionBusy, setInteractionBusy] = useState<string | null>(null);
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

  const [prefs, setPrefs] = useState<ShopPreferences>(DEFAULT_PREFS);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [cart, setCart] = useState<ShopCartLine[]>([]);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [listsKind, setListsKind] = useState<InteractionKind | null>(null);
  const [selectedItem, setSelectedItem] = useState<ShopItem | null>(null);
  const [highlightItemId, setHighlightItemId] = useState<string | null>(null);
  const [quantityState, setQuantityState] = useState<{ item: ShopItem; mode: 'buy' | 'cart'; currency: ShopCurrency } | null>(null);
  const [insufficient, setInsufficient] = useState<{ needs: InsufficientNeed[]; itemName?: string } | null>(null);
  const [persistConfirmOpen, setPersistConfirmOpen] = useState(false);
  const [pendingNavHref, setPendingNavHref] = useState<string | null>(null);
  const [selectedForWish, setSelectedForWish] = useState<Set<string>>(new Set());
  const queryHandledRef = useRef(false);

  const displayPrice = (amountUsd: number) => formatLocalMoney(convertFromUsd(amountUsd, currency), currency);
  const balances = useMemo(
    () => ({ points: walletPoints, coins: seasonWalletKnown ? seasonBalance : null }),
    [seasonBalance, seasonWalletKnown, walletPoints],
  );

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
    if (!userId) {
      setPrefs(DEFAULT_PREFS);
      setPrefsLoaded(true);
      setCart([]);
      setCartLoaded(true);
      return;
    }
    let alive = true;
    setPrefsLoaded(false);
    setCartLoaded(false);
    (async () => {
      const loadedPrefs = await fetchShopPreferences().catch(() => null);
      if (!alive) return;
      const next = loadedPrefs ?? DEFAULT_PREFS;
      setPrefs(next);
      setPrefsLoaded(true);
      if (next.cart_persist) {
        const data = await fetchShopCart().catch(() => ({ items: [], persist: true }));
        if (alive) setCart(Array.isArray(data.items) ? data.items : []);
      } else if (alive) {
        setCart([]);
      }
      if (alive) setCartLoaded(true);
    })();
    return () => { alive = false; };
  }, [userId]);

  useEffect(() => {
    if (!userId || !prefsLoaded || !cartLoaded || !prefs.cart_persist) return;
    const timer = setTimeout(() => { void saveShopCart(cart); }, 500);
    return () => clearTimeout(timer);
  }, [cart, cartLoaded, prefs.cart_persist, prefsLoaded, userId]);

  useEffect(() => {
    if (prefs.cart_persist || cart.length === 0) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [cart.length, prefs.cart_persist]);

  useEffect(() => {
    if (items.length === 0) return;
    setSelectedItem((current) => {
      if (!current) return current;
      return items.find((item) => item.id === current.id) ?? current;
    });
  }, [items]);

  useEffect(() => {
    if (queryHandledRef.current || items.length === 0 || typeof window === 'undefined') return;
    queryHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('item');
    if (!slug) return;
    const found = items.find((item) => item.slug === slug);
    if (!found) return;
    setTab(found.seasonal ? 'seasonal' : found.category === 'booster' ? 'boosters' : 'cosmetics');
    setSelectedItem(found);
    params.delete('item');
    const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
    window.history.replaceState(null, '', nextUrl);
  }, [items]);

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
          const paidPkg = packages.find((entry) => entry.id === productId);
          setPaymentStatus(paidPkg?.kind === 'season_coins' ? 'Pago confirmado. Monedas de temporada acreditadas.' : 'Pago confirmado. Beatz acreditados.');
          await load();
          await refreshWallet();
          if (paidPkg?.kind === 'season_coins') await seasonCtx.refresh();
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
  }, [load, packages, refreshWallet, seasonCtx, userId]);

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

  const equip = async (item: ShopItem) => {
    setBusy(item.id);
    setError('');
    try {
      const result = await equipItem(item.id);
      if (item.category === 'arrow_skin') {
        try { window.localStorage.setItem('muzic_arrow_skin', item.asset_key); } catch { /* storage no disponible */ }
        window.dispatchEvent(new CustomEvent('muzic-arrow-skin', { detail: item.asset_key }));
        onEquipArrow(item.asset_key);
      } else if (item.category === 'particle_skin') {
        try { window.localStorage.setItem('muzic_particle_skin', item.asset_key); } catch { /* storage no disponible */ }
        window.dispatchEvent(new CustomEvent('muzic-particle-skin', { detail: item.asset_key }));
      } else if (item.category === 'profile_frame') {
        window.dispatchEvent(new CustomEvent('muzic-profile-cosmetic', {
          detail: { category: 'profile_frame', profile_frame: result.profile_frame ?? item.asset_key, asset_key: item.asset_key },
        }));
      } else if (item.category === 'title') {
        window.dispatchEvent(new CustomEvent('muzic-profile-cosmetic', {
          detail: { category: 'title', equipped_title: result.equipped_title ?? item.asset_key, asset_key: item.asset_key },
        }));
      }
      setPaymentStatus(`${item.name} equipado.`);
      await load();
      requestEconomyRefresh();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'equip_failed';
      setError(message === 'not_owned' ? 'Aún no posees ese objeto.' : 'No se pudo equipar.');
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

  // ── Carrito, interacciones y preferencias ────────────────────────────────
  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const cartEntries: CartEntry[] = useMemo(
    () => cart
      .map((line) => ({ line, item: itemsById.get(line.item_id) }))
      .filter((entry): entry is CartEntry => Boolean(entry.item)),
    [cart, itemsById],
  );
  const cartTotals = useMemo(() => cartEntries.reduce((acc, entry) => {
    const unit = entry.line.currency === 'COINS'
      ? Number(entry.item.price_coins ?? 0)
      : Number(entry.item.effective_price_points ?? entry.item.price_points);
    if (entry.line.currency === 'COINS') acc.coins += unit * entry.line.quantity;
    else acc.points += unit * entry.line.quantity;
    acc.count += 1;
    acc.units += entry.line.quantity;
    return acc;
  }, { points: 0, coins: 0, count: 0, units: 0 }), [cartEntries]);

  useEffect(() => {
    if (prefs.cart_persist || cartEntries.length === 0) return;
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as Element | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      setPendingNavHref(url.href);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [cartEntries.length, prefs.cart_persist]);

  const updateItemFlags = useCallback((itemId: string, patch: Partial<ShopItem>) => {
    setItems((previous) => previous.map((item) => (item.id === itemId ? { ...item, ...patch } : item)));
    setSelectedItem((current) => (current && current.id === itemId ? { ...current, ...patch } : current));
  }, []);

  const toggleInteraction = async (item: ShopItem, kind: InteractionKind) => {
    if (interactionBusy) return;
    if (kind === 'favorite' && !item.owned) {
      toast('Solo puedes dar favorito a artículos que ya posees.', 'error');
      return;
    }
    if (kind === 'wish' && item.owned) {
      toast('Este artículo ya está en tu inventario.', 'error');
      return;
    }
    setInteractionBusy(`${item.id}:${kind}`);
    try {
      const res = await toggleShopInteraction(item.id, kind);
      const patch: Partial<ShopItem> = {
        favorite_count: res.counts.favorite_count,
        save_count: res.counts.save_count,
        wish_count: res.counts.wish_count,
        ...(kind === 'favorite' ? { is_favorite: res.enabled } : {}),
        ...(kind === 'save' ? { is_saved: res.enabled } : {}),
        ...(kind === 'wish' ? { is_wished: res.enabled } : {}),
      };
      updateItemFlags(item.id, patch);
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      const message = code === 'favorite_requires_ownership'
        ? 'Solo puedes dar favorito a artículos que ya posees.'
        : code === 'wish_requires_not_owned'
          ? 'Este artículo ya está en tu inventario.'
          : 'No se pudo guardar la interacción.';
      toast(message, 'error');
    } finally {
      setInteractionBusy(null);
    }
  };

  const updatePref = async (patch: Partial<ShopPreferences>) => {
    try {
      const next = await updateShopPreferences(patch);
      setPrefs(next);
      return true;
    } catch {
      toast('No se pudo guardar la preferencia.', 'error');
      return false;
    }
  };

  const togglePref = (key: 'auto_cart_pay' | 'cart_persist', value: boolean) => {
    if (key === 'cart_persist' && !value && cartEntries.length > 0) {
      setPersistConfirmOpen(true);
      return;
    }
    void (async () => {
      const ok = await updatePref({ [key]: value });
      if (!ok) return;
      if (key === 'cart_persist' && !value) {
        setCart([]);
        setSelectedForWish(new Set());
        await clearShopCart();
      }
      toast(key === 'auto_cart_pay'
        ? (value ? 'AutoCartPay activado: compra directa.' : 'AutoCartPay desactivado: usa el carrito para pagar.')
        : (value ? 'Memoria del carrito activada.' : 'Memoria del carrito desactivada.'), 'success');
    })();
  };

  const confirmPersistOff = async () => {
    setPersistConfirmOpen(false);
    const ok = await updatePref({ cart_persist: false });
    if (!ok) return;
    setCart([]);
    setSelectedForWish(new Set());
    await clearShopCart();
    toast('Memoria del carrito desactivada. Los artículos pendientes se vaciaron.', 'success');
  };

  const currencyAllowed = (item: ShopItem, value: ShopCurrency): ShopCurrency =>
    value === 'COINS' && Number(item.price_coins ?? 0) > 0 ? 'COINS' : 'BEATZ';

  const addToCart = (item: ShopItem, quantity = 1, currencyValue: ShopCurrency = 'BEATZ', openCart = false) => {
    if (item.owned && !item.is_stackable) return;
    const safeCurrency = currencyAllowed(item, currencyValue);
    const safeQty = item.is_stackable ? Math.max(1, Math.min(999, Math.trunc(quantity) || 1)) : 1;
    setCart((previous) => {
      const index = previous.findIndex((line) => line.item_id === item.id && line.currency === safeCurrency);
      if (index >= 0) {
        const next = [...previous];
        const current = next[index];
        next[index] = {
          ...current,
          quantity: item.is_stackable ? Math.min(999, current.quantity + safeQty) : 1,
        };
        return next;
      }
      return [...previous, {
        item_id: item.id,
        quantity: safeQty,
        currency: safeCurrency,
        added_at: new Date().toISOString(),
      }];
    });
    toast(`${item.name}${safeQty > 1 ? ` x${safeQty}` : ''} añadido al carrito.`, 'success');
    if (openCart) setCartOpen(true);
  };

  const purchaseDirect = async (item: ShopItem, quantity: number, currencyValue: ShopCurrency) => {
    const safeCurrency = currencyAllowed(item, currencyValue);
    const unit = safeCurrency === 'COINS' ? Number(item.price_coins ?? 0) : Number(item.effective_price_points ?? item.price_points);
    const required = unit * quantity;
    const knownBalance = safeCurrency === 'COINS' ? balances.coins : balances.points;
    if (knownBalance !== null && knownBalance < required) {
      setQuantityState(null);
      setInsufficient({
        itemName: `${item.name}${quantity > 1 ? ` x${quantity}` : ''}`,
        needs: [{ currency: safeCurrency, missing: required - knownBalance, required, balance: knownBalance }],
      });
      return;
    }
    setCheckoutBusy(true);
    setBusy(item.id);
    setError('');
    setPaymentStatus('');
    try {
      const result = await purchaseItem(item.id, undefined, { quantity, currency: safeCurrency, source: 'direct' });
      dispatchWalletUpdate(result.points);
      if (safeCurrency === 'COINS' || Number(result.total_coins ?? 0) > 0) await seasonCtx.refresh();
      requestEconomyRefresh();
      await refreshWallet();
      setPaymentStatus(`${item.name}${quantity > 1 ? ` x${quantity}` : ''} añadido ${item.category === 'booster' ? 'al inventario' : 'a tu cuenta'}.`);
      toast(`${item.name}${quantity > 1 ? ` x${quantity}` : ''} ✓`, 'success');
      announceItemsGranted({
        id: item.id,
        slug: item.slug,
        name: item.name,
        description: item.description,
        category: item.category,
        rarity: item.rarity,
        asset_key: item.asset_key,
        metadata: item.metadata ?? null,
        quantity,
      });
      if (!item.is_stackable) {
        setCart((previous) => previous.filter((line) => line.item_id !== item.id));
      }
      setQuantityState(null);
      await load();
    } catch (cause) {
      const err = cause as Error & { payload?: Record<string, unknown> };
      const payload = err.payload ?? {};
      if (err.message === 'insufficient_points' || err.message === 'insufficient_coins') {
        const needCurrency: ShopCurrency = err.message === 'insufficient_coins' ? 'COINS' : 'BEATZ';
        const missing = Number(payload.missing ?? payload.missing_points ?? payload.missing_coins ?? 0);
        const totalRequired = Number(payload.required ?? payload.required_points ?? payload.required_coins ?? required);
        const balanceNow = Number(payload.balance ?? payload.balance_points ?? payload.balance_coins ?? 0);
        setQuantityState(null);
        setInsufficient({
          itemName: `${item.name}${quantity > 1 ? ` x${quantity}` : ''}`,
          needs: [{ currency: needCurrency, missing, required: totalRequired, balance: balanceNow }],
        });
      } else if (err.message === 'already_owned') {
        toast('Ya posees este artículo.', 'error');
        await load();
      } else if (err.message === 'feature_locked_beta') {
        setError('Los personajes están bloqueados durante la beta.');
      } else {
        setError('No se pudo completar la compra.');
      }
    } finally {
      setCheckoutBusy(false);
      setBusy(null);
    }
  };

  const handleBuyClick = (item: ShopItem, currencyValue: ShopCurrency = 'BEATZ') => {
    if (item.owned && !item.is_stackable) return;
    const safeCurrency = currencyAllowed(item, currencyValue);
    if (prefs.auto_cart_pay) {
      const unit = safeCurrency === 'COINS' ? Number(item.price_coins ?? 0) : Number(item.effective_price_points ?? item.price_points);
      const knownBalance = safeCurrency === 'COINS' ? balances.coins : balances.points;
      if (knownBalance !== null && knownBalance < unit) {
        setQuantityState(null);
        setInsufficient({
          itemName: item.name,
          needs: [{ currency: safeCurrency, missing: unit - knownBalance, required: unit, balance: knownBalance }],
        });
        return;
      }
    }
    if (item.is_stackable) {
      setQuantityState({ item, mode: prefs.auto_cart_pay ? 'buy' : 'cart', currency: safeCurrency });
      return;
    }
    if (!prefs.auto_cart_pay) {
      addToCart(item, 1, safeCurrency, true);
      return;
    }
    void purchaseDirect(item, 1, safeCurrency);
  };

  const handleCartClick = (item: ShopItem, currencyValue: ShopCurrency = 'BEATZ', openCart = false) => {
    if (item.owned && !item.is_stackable) return;
    const safeCurrency = currencyAllowed(item, currencyValue);
    if (item.is_stackable) {
      setQuantityState({ item, mode: 'cart', currency: safeCurrency });
      return;
    }
    addToCart(item, 1, safeCurrency, openCart);
  };

  const handleQuantityConfirm = (quantity: number, currencyValue: ShopCurrency) => {
    if (!quantityState) return;
    const { item, mode } = quantityState;
    if (mode === 'cart') {
      addToCart(item, quantity, currencyValue, true);
      setQuantityState(null);
    } else {
      void purchaseDirect(item, quantity, currencyValue);
    }
  };

  const updateCartQuantity = (entry: CartEntry, quantity: number) => {
    const nextQty = entry.item.is_stackable ? Math.max(1, Math.min(999, Math.trunc(quantity) || 1)) : 1;
    setCart((previous) => previous.map((line) => (
      cartLineKey(line) === cartLineKey(entry.line) ? { ...line, quantity: nextQty } : line
    )));
  };

  const removeCartEntry = (entry: CartEntry) => {
    const key = cartLineKey(entry.line);
    setCart((previous) => previous.filter((line) => cartLineKey(line) !== key));
    setSelectedForWish((previous) => {
      if (!previous.has(key)) return previous;
      const next = new Set(previous);
      next.delete(key);
      return next;
    });
  };

  const changeCartCurrency = (entry: CartEntry, nextCurrency: ShopCurrency) => {
    if (nextCurrency === 'COINS' && Number(entry.item.price_coins ?? 0) <= 0) return;
    const oldKey = cartLineKey(entry.line);
    setCart((previous) => {
      const targetKey = `${entry.line.item_id}:${nextCurrency}`;
      const existing = previous.find((line) => cartLineKey(line) === targetKey);
      const next: ShopCartLine[] = [];
      for (const line of previous) {
        if (cartLineKey(line) === oldKey) continue;
        if (existing && cartLineKey(line) === targetKey) {
          next.push({ ...line, quantity: entry.item.is_stackable ? Math.min(999, line.quantity + entry.line.quantity) : 1 });
        } else {
          next.push(line);
        }
      }
      if (!existing) next.push({ ...entry.line, currency: nextCurrency });
      return next;
    });
    setSelectedForWish((previous) => {
      if (!previous.has(oldKey)) return previous;
      const next = new Set(previous);
      next.delete(oldKey);
      next.add(`${entry.line.item_id}:${nextCurrency}`);
      return next;
    });
  };

  const toggleSelectWish = (entry: CartEntry) => {
    if (entry.item.owned) return;
    const key = cartLineKey(entry.line);
    setSelectedForWish((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllWish = () => {
    const eligible = cartEntries.filter((entry) => !entry.item.owned);
    setSelectedForWish((previous) => {
      const allSelected = eligible.length > 0 && eligible.every((entry) => previous.has(cartLineKey(entry.line)));
      if (allSelected) return new Set();
      return new Set(eligible.map((entry) => cartLineKey(entry.line)));
    });
  };

  const addSelectedToWishes = async () => {
    const selected = cartEntries.filter((entry) => !entry.item.owned && selectedForWish.has(cartLineKey(entry.line)));
    if (selected.length === 0 || interactionBusy) return;
    setInteractionBusy('wish-batch');
    let added = 0;
    for (const entry of selected) {
      try {
        const res = await toggleShopInteraction(entry.item.id, 'wish', true);
        added += 1;
        updateItemFlags(entry.item.id, {
          is_wished: res.enabled,
          wish_count: res.counts.wish_count,
        });
      } catch {
        /* continúa con el resto */
      }
    }
    setSelectedForWish(new Set());
    setInteractionBusy(null);
    toast(added > 0 ? `${added} artículo(s) añadidos a deseados.` : 'No se pudieron añadir los deseados.', added > 0 ? 'success' : 'error');
  };

  const checkoutCart = async () => {
    if (cartEntries.length === 0 || checkoutBusy) return;
    const needs: InsufficientNeed[] = [];
    if (cartTotals.points > 0 && walletPoints !== null && walletPoints < cartTotals.points) {
      needs.push({ currency: 'BEATZ', missing: cartTotals.points - walletPoints, required: cartTotals.points, balance: walletPoints });
    }
    if (cartTotals.coins > 0 && balances.coins !== null && balances.coins < cartTotals.coins) {
      needs.push({ currency: 'COINS', missing: cartTotals.coins - balances.coins, required: cartTotals.coins, balance: balances.coins });
    }
    if (needs.length > 0) {
      setInsufficient({ needs });
      return;
    }
    setCheckoutBusy(true);
    setError('');
    setPaymentStatus('');
    try {
      const lines = cartEntries.map((entry) => ({
        item_id: entry.item.id,
        quantity: entry.line.quantity,
        currency: entry.line.currency,
      }));
      const result = await checkoutShopCart(lines);
      dispatchWalletUpdate(result.points);
      if (Number(result.total_coins ?? 0) > 0 || result.currency === 'COINS' || result.currency === 'MIXED') {
        await seasonCtx.refresh();
      }
      requestEconomyRefresh();
      await refreshWallet();
      setCart([]);
      setSelectedForWish(new Set());
      await clearShopCart();
      const parts: string[] = [];
      if (Number(result.total_points ?? 0) > 0) parts.push(`${Number(result.total_points).toLocaleString()} Beatz`);
      if (Number(result.total_coins ?? 0) > 0) parts.push(`${Number(result.total_coins).toLocaleString()} ${coinName}`);
      setPaymentStatus(`Compra completada · ${result.unit_count ?? cartTotals.units} unidad(es)${parts.length ? ` · ${parts.join(' + ')}` : ''}.`);
      toast('Compra completada.', 'success');
      announceItemsGranted(cartEntries.map((entry) => ({
        id: entry.item.id,
        slug: entry.item.slug,
        name: entry.item.name,
        description: entry.item.description,
        category: entry.item.category,
        rarity: entry.item.rarity,
        asset_key: entry.item.asset_key,
        metadata: entry.item.metadata ?? null,
        quantity: entry.line.quantity,
      })));
      setCartOpen(false);
      await load();
    } catch (cause) {
      const err = cause as Error & { payload?: Record<string, unknown> };
      const payload = err.payload ?? {};
      if (err.message === 'insufficient_points' || err.message === 'insufficient_coins') {
        const needCurrency: ShopCurrency = err.message === 'insufficient_coins' ? 'COINS' : 'BEATZ';
        const totalRequired = Number(payload.required ?? payload.required_coins ?? payload.required_points ?? (needCurrency === 'COINS' ? cartTotals.coins : cartTotals.points));
        const balanceNow = Number(payload.balance ?? payload.balance_coins ?? payload.balance_points ?? (needCurrency === 'COINS' ? balances.coins ?? 0 : walletPoints ?? 0));
        setInsufficient({
          needs: [{ currency: needCurrency, missing: Math.max(0, totalRequired - balanceNow), required: totalRequired, balance: balanceNow }],
        });
      } else if (err.message === 'already_owned') {
        toast('Algún artículo ya está en tu inventario; actualizamos el carrito.', 'error');
        await load();
      } else {
        setError('No se pudo completar la compra.');
      }
    } finally {
      setCheckoutBusy(false);
    }
  };

  const viewItemInStore = (item: ShopItem) => {
    setCartOpen(false);
    setListsKind(null);
    setTab(item.seasonal ? 'seasonal' : item.category === 'booster' ? 'boosters' : 'cosmetics');
    setSelectedItem(item);
    setHighlightItemId(item.id);
    setTimeout(() => {
      setHighlightItemId((current) => (current === item.id ? null : current));
    }, 2400);
    setTimeout(() => {
      document.querySelector(`[data-shop-item="${item.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const openInsufficientForCurrency = (currencyValue: ShopCurrency) => {
    const balanceNow = currencyValue === 'COINS' ? (balances.coins ?? 0) : (balances.points ?? 0);
    const unit = quantityState
      ? (currencyValue === 'COINS' ? Number(quantityState.item.price_coins ?? 0) : Number(quantityState.item.effective_price_points ?? quantityState.item.price_points))
      : 1;
    const required = Math.max(unit, 1);
    setQuantityState(null);
    setInsufficient({
      itemName: quantityState?.item.name,
      needs: [{ currency: currencyValue, missing: Math.max(1, required - balanceNow), required, balance: balanceNow }],
    });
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

  const listItems = (kind: InteractionKind) => items.filter((item) => (
    kind === 'favorite' ? item.is_favorite : kind === 'save' ? item.is_saved : item.is_wished
  ));
  const listCounts = {
    favorite: items.filter((item) => item.is_favorite).length,
    save: items.filter((item) => item.is_saved).length,
    wish: items.filter((item) => item.is_wished).length,
  };

  const cosmeticItems = items.filter((item) => item.category !== 'booster' && item.category !== 'character_skin' && !item.seasonal);
  const presentCategories = COSMETIC_CATEGORY_ORDER.filter((category) => cosmeticItems.some((item) => item.category === category));
  const visibleCosmeticItems = cosmeticItems.filter((item) => (
    (cosmeticCategory === 'all' || item.category === cosmeticCategory) &&
    (rarityFilter === 'all' || item.rarity === rarityFilter)
  ));

  const renderCosmeticCard = (item: ShopItem) => {
    const busyItem = busy === item.id || checkoutBusy;
    const disabledInteractions = interactionBusy !== null;
    const highlighted = highlightItemId === item.id;
    const categoryMeta = COSMETIC_CATEGORY_META[item.category] ?? { label: item.category, color: '#94a3b8' };
    return (
      <div
        key={item.id}
        data-shop-item={item.id}
        className={`flex flex-col overflow-hidden rounded-2xl border bg-black/40 transition ${highlighted ? 'border-cyan-300/70 shadow-[0_0_35px_-8px_rgba(34,211,238,0.8)]' : 'border-white/10 hover:border-white/25'}`}
      >
        <button type="button" onClick={() => setSelectedItem(item)} className="relative h-28 overflow-hidden border-b border-white/5 bg-gradient-to-br from-white/[0.05] via-transparent to-white/[0.02] text-left">
          <div className="absolute inset-0 opacity-60" style={{ background: `radial-gradient(circle at 70% 20%, ${categoryMeta.color}22, transparent 55%)` }} />
          <div className="relative h-full p-2">
            <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} />
          </div>
          <span
            className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest backdrop-blur-md"
            style={{ color: categoryMeta.color, borderColor: `${categoryMeta.color}66`, backgroundColor: `${categoryMeta.color}1a` }}
          >
            {categoryMeta.label}
          </span>
          <span className="absolute right-2 top-2">
            <RarityBadge rarity={item.rarity} />
          </span>
          {item.owned && (
            <span className="absolute bottom-2 right-2 rounded-full border border-emerald-300/35 bg-black/70 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-300 backdrop-blur-md">
              En inventario{item.quantity && item.quantity > 1 ? ` x${item.quantity}` : ''}
            </span>
          )}
          {item.is_stackable && (
            <span className="absolute bottom-2 left-2 rounded-full border border-cyan-300/35 bg-black/70 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200 backdrop-blur-md">
              Acumulable
            </span>
          )}
        </button>
        <div className="flex flex-1 flex-col p-4">
          <button type="button" onClick={() => setSelectedItem(item)} className="text-left">
            <p className="font-header text-lg font-black leading-tight text-white hover:text-cyan-200">{item.name}</p>
          </button>
          <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-white/40">{item.description}</p>
          <CreatorLine item={item} />
          <div className="mt-2">
            <PriceDisplay item={item} />
          </div>
          {item.owned && item.equippedSlot && (
            <span className="mt-2 inline-flex w-fit rounded-full border border-yellow-300/35 bg-yellow-300/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-yellow-200">Equipado</span>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <InteractionButtons item={item} onToggle={(target, kind) => void toggleInteraction(target, kind)} disabled={disabledInteractions} compact />
            <button type="button" onClick={() => setSelectedItem(item)} className="rounded-lg border border-white/10 p-1.5 text-white/40 transition hover:border-white/25 hover:text-white" title="Ver información" aria-label={`Ver información de ${item.name}`}>
              <InfoIcon size={13} />
            </button>
          </div>
          <div className="mt-auto pt-3">
            {item.owned && !item.is_stackable ? (
              <button
                type="button"
                disabled={busy !== null || Boolean(item.equippedSlot)}
                onClick={() => void equip(item)}
                className="w-full rounded-xl border border-white/10 bg-white/5 py-2 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-cyan-300/45 hover:bg-cyan-300/10 disabled:cursor-default disabled:opacity-60"
              >
                {busyItem ? 'Equipando…' : item.equippedSlot ? 'EQUIPADO' : 'EQUIPAR'}
              </button>
            ) : (
              <div className="flex gap-1.5">
                <button
                  type="button"
                  disabled={busy !== null || checkoutBusy}
                  onClick={() => handleBuyClick(item)}
                  className="min-w-0 flex-1 rounded-xl border border-fuchsia-400/25 bg-gradient-to-r from-cyan-400/15 via-fuchsia-500/15 to-amber-300/10 py-2 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-300/50 disabled:opacity-40"
                >
                  {busyItem ? 'Comprando…' : prefs.auto_cart_pay ? 'COMPRAR' : 'AÑADIR AL CARRITO'}
                </button>
                <button
                  type="button"
                  disabled={busy !== null || checkoutBusy}
                  onClick={() => handleCartClick(item)}
                  className="grid w-9 place-items-center rounded-xl border border-cyan-300/25 bg-cyan-400/10 text-cyan-200 transition hover:border-cyan-300/50 hover:bg-cyan-400/20 disabled:opacity-40"
                  title="Añadir al carrito"
                  aria-label={`Añadir ${item.name} al carrito`}
                >
                  <CartIcon size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderBoosterCard = (item: ShopItem) => {
    const busyItem = busy === item.id || checkoutBusy;
    const highlighted = highlightItemId === item.id;
    const xp = isXpBooster(item);
    const meta = COSMETIC_CATEGORY_META.booster;
    return (
      <div key={item.id} data-shop-item={item.id} className={`flex flex-col overflow-hidden rounded-2xl border ${highlighted ? 'border-cyan-300/70 shadow-[0_0_35px_-8px_rgba(34,211,238,0.8)]' : xp ? 'border-amber-300/25 bg-amber-400/[0.05]' : 'border-orange-400/25 bg-orange-500/[0.06]'}`}>
        <button type="button" onClick={() => setSelectedItem(item)} className="relative h-28 overflow-hidden border-b border-white/5 text-left">
          <div className="absolute inset-0 opacity-70" style={{ background: `radial-gradient(circle at 70% 20%, ${xp ? '#fbbf24' : meta.color}28, transparent 55%)` }} />
          <div className="relative h-full p-2">
            <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} />
          </div>
          <span className="absolute left-2 top-2 rounded-full border border-cyan-300/35 bg-black/70 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200 backdrop-blur-md">
            Acumulable
          </span>
          <span className="absolute right-2 top-2">
            <RarityBadge rarity={item.rarity} />
          </span>
          {item.owned && (
            <span className="absolute bottom-2 right-2 rounded-full border border-emerald-300/30 bg-black/70 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-emerald-300 backdrop-blur-md">
              En inventario: x{item.quantity ?? 1}
            </span>
          )}
        </button>
        <div className="flex flex-1 flex-col p-4">
          <button type="button" onClick={() => setSelectedItem(item)} className="text-left font-header text-lg font-black leading-tight text-white hover:text-amber-100">{item.name}</button>
          <p className="mt-1 text-[10px] leading-relaxed text-white/45">{item.description}</p>
          <CreatorLine item={item} />
          <div className="mt-2">
            <PriceDisplay item={item} />
          </div>
          <div className="mt-3">
            <InteractionButtons item={item} onToggle={(target, kind) => void toggleInteraction(target, kind)} disabled={interactionBusy !== null} compact />
          </div>
          <div className="mt-3 flex gap-1.5">
            <button
              type="button"
              disabled={busy !== null || checkoutBusy}
              onClick={() => handleBuyClick(item)}
              className={`min-w-0 flex-1 rounded-xl border py-2 text-[9px] font-black uppercase tracking-widest transition disabled:opacity-40 ${xp ? 'border-amber-300/35 bg-amber-400/15 text-amber-100 hover:bg-amber-400/25' : 'border-orange-300/30 bg-orange-400/15 text-orange-100 hover:bg-orange-400/25'}`}
            >
              {busyItem ? 'Comprando…' : prefs.auto_cart_pay ? (item.owned ? 'Comprar más' : 'Comprar') : 'Añadir al carrito'}
            </button>
            <button
              type="button"
              disabled={busy !== null || checkoutBusy}
              onClick={() => handleCartClick(item)}
              className="grid w-9 place-items-center rounded-xl border border-cyan-300/25 bg-cyan-400/10 text-cyan-200 transition hover:border-cyan-300/50 hover:bg-cyan-400/20 disabled:opacity-40"
              title="Añadir al carrito"
              aria-label={`Añadir ${item.name} al carrito`}
            >
              <CartIcon size={14} />
            </button>
            <button type="button" onClick={() => setSelectedItem(item)} className="grid w-9 place-items-center rounded-xl border border-white/10 text-white/40 transition hover:border-white/25 hover:text-white" title="Ver información" aria-label={`Ver información de ${item.name}`}>
              <InfoIcon size={13} />
            </button>
          </div>
        </div>
      </div>
    );
  };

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
          <SeasonCurrencyCounter compact />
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
          <div className="flex items-center gap-1 rounded-2xl border border-white/10 bg-black/45 p-1">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="relative grid h-8 w-8 place-items-center rounded-xl border border-fuchsia-300/30 bg-fuchsia-400/15 text-fuchsia-100 transition hover:border-fuchsia-200 hover:bg-fuchsia-400/25"
              title="Abrir carrito"
              aria-label={`Abrir carrito (${cartEntries.length} artículos)`}
            >
              <CartIcon size={15} />
              {cartEntries.length > 0 && (
                <span className="absolute -right-1.5 -top-1.5 grid min-h-4 min-w-4 place-items-center rounded-full border border-black bg-fuchsia-400 px-0.5 text-[7px] font-black leading-none text-black">
                  {cartEntries.length > 99 ? '99+' : cartEntries.length}
                </span>
              )}
            </button>
            {(['favorite', 'save', 'wish'] as InteractionKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setListsKind(kind)}
                title={kind === 'favorite' ? 'Favoritos (solo poseídos)' : kind === 'save' ? 'Guardados' : 'Deseados'}
                aria-label={kind === 'favorite' ? 'Abrir favoritos' : kind === 'save' ? 'Abrir guardados' : 'Abrir deseados'}
                className={`relative grid h-8 w-8 place-items-center rounded-xl border transition ${
                  kind === 'favorite'
                    ? 'border-rose-300/25 bg-rose-400/10 text-rose-200 hover:bg-rose-400/20'
                    : kind === 'save'
                      ? 'border-amber-300/25 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20'
                      : 'border-violet-300/25 bg-violet-400/10 text-violet-200 hover:bg-violet-400/20'
                }`}
              >
                <HeaderListIcon kind={kind} />
                {listCounts[kind] > 0 && (
                  <span className="absolute -right-1 -top-1 grid min-h-3.5 min-w-3.5 place-items-center rounded-full border border-black bg-white px-0.5 text-[6px] font-black leading-none text-black">
                    {listCounts[kind] > 99 ? '99+' : listCounts[kind]}
                  </span>
                )}
              </button>
            ))}
          </div>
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
            href="/settings?tab=billing"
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
            {entry.id === 'seasonal' ? st('seasonshop') : entry.id === 'convert' ? st('conversion') : entry.label}
            {entry.id === 'seasonal' && activeSeason?.isNew.store ? <span className="season-new-badge ml-1">{st('new')}</span> : null}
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
        <div className="space-y-4">
          <div className="space-y-2 rounded-2xl border border-white/10 bg-black/30 p-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCosmeticCategory('all')}
                className={`rounded-xl px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                  cosmeticCategory === 'all'
                    ? 'bg-gradient-to-r from-cyan-400/25 via-fuchsia-500/20 to-amber-300/15 text-white ring-1 ring-cyan-300/35'
                    : 'text-white/40 hover:bg-white/5 hover:text-white/75'
                }`}
              >
                Todos ({cosmeticItems.length})
              </button>
              <span className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/30" title="Los personajes estarán disponibles cuando termine la beta">
                🔒 Personajes · beta
              </span>
              {presentCategories.map((category) => {
                const meta = COSMETIC_CATEGORY_META[category] ?? { label: category, color: '#94a3b8' };
                const count = cosmeticItems.filter((item) => item.category === category).length;
                const active = cosmeticCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => setCosmeticCategory(category)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                      active
                        ? 'border-white/25 bg-white/10 text-white'
                        : 'border-transparent text-white/40 hover:border-white/10 hover:bg-white/5 hover:text-white/75'
                    }`}
                    style={active ? { borderColor: `${meta.color}88`, backgroundColor: `${meta.color}1f`, color: meta.color } : undefined}
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
                    {meta.label} ({count})
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 border-t border-white/5 pt-2">
              <span className="px-1 text-[7px] font-black uppercase tracking-[0.25em] text-white/30">Rareza</span>
              <button
                type="button"
                onClick={() => setRarityFilter('all')}
                className={`rounded-lg border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest transition ${rarityFilter === 'all' ? 'border-white/25 bg-white/10 text-white' : 'border-transparent text-white/40 hover:text-white'}`}
              >
                Todas
              </button>
              {RARITY_ORDER.map((rarity) => {
                const meta = COSMETIC_RARITY_META[rarity];
                const count = cosmeticItems.filter((item) => item.rarity === rarity).length;
                const active = rarityFilter === rarity;
                return (
                  <button
                    key={rarity}
                    type="button"
                    onClick={() => setRarityFilter(rarity)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest transition ${active ? 'text-white' : 'border-transparent text-white/40 hover:text-white'}`}
                    style={active ? { borderColor: `${meta.color}99`, backgroundColor: `${meta.color}24`, boxShadow: `0 0 14px ${meta.color}33` } : undefined}
                  >
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
                    {meta.label} ({count})
                  </button>
                );
              })}
              <span className="mx-1 hidden h-4 w-px bg-white/10 sm:block" />
              <span className="px-1 text-[7px] font-black uppercase tracking-[0.25em] text-white/30">Secciones</span>
              <select
                value={groupBy}
                onChange={(event) => setGroupBy(event.target.value as 'type' | 'rarity')}
                className="rounded-lg border border-white/10 bg-black/50 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/65 outline-none"
                aria-label="Agrupar secciones de la tienda"
              >
                <option value="type">Por tipo de accesorio</option>
                <option value="rarity">Por rareza</option>
              </select>
            </div>
          </div>

          {(() => {
            if (visibleCosmeticItems.length === 0) {
              return <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-[10px] font-black uppercase tracking-widest text-white/35">No hay artículos con esos filtros.</p>;
            }
            const groups = new Map<string, ShopItem[]>();
            for (const item of visibleCosmeticItems) {
              const key = groupBy === 'rarity' ? item.rarity : item.category;
              const list = groups.get(key) ?? [];
              list.push(item);
              groups.set(key, list);
            }
            const orderedKeys = groupBy === 'rarity'
              ? [...RARITY_ORDER]
              : COSMETIC_CATEGORY_ORDER.filter((category) => groups.has(category));
            return orderedKeys.filter((key) => groups.has(key)).map((key) => {
              const groupItems = groups.get(key) ?? [];
              const meta = groupBy === 'rarity'
                ? COSMETIC_RARITY_META[key] ?? { label: key, color: '#94a3b8' }
                : COSMETIC_CATEGORY_META[key] ?? { label: key, color: '#94a3b8' };
              return (
                <section key={key} className="space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.2em]" style={{ borderColor: `${meta.color}55`, backgroundColor: `${meta.color}14`, color: meta.color }}>
                      {groupBy === 'rarity' && <span>{RARITY_STYLES_ICON[key] ?? '◆'}</span>}
                      {meta.label}
                      <span className="rounded-full bg-black/35 px-1.5 py-0.5 text-[7px] text-white/60">{groupItems.length}</span>
                    </span>
                    <span className="h-px flex-1 bg-gradient-to-r from-white/15 via-white/5 to-transparent" />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {groupItems.map(renderCosmeticCard)}
                  </div>
                </section>
              );
            });
          })()}
        </div>
      )}

      {tab === 'seasonal' && (
        <SeasonShopSection
          items={items.filter((item) => item.seasonal)}
          autoCartPay={prefs.auto_cart_pay}
          onBuyNow={async (item, currencyValue, quantity) => {
            if (quantity > 1 || item.is_stackable) {
              await purchaseDirect(item, quantity, currencyValue);
            } else {
              await purchaseDirect(item, 1, currencyValue);
            }
          }}
          onAddToCart={(item, currencyValue, quantity) => addToCart(item, quantity, currencyValue, !prefs.auto_cart_pay)}
          onOpenItem={(item) => setSelectedItem(item)}
          onToggleInteraction={(item, kind) => void toggleInteraction(item, kind)}
          onInsufficient={(need) => setInsufficient({ needs: [need] })}
          balances={balances}
        />
      )}

      {tab === 'convert' && <SeasonConvertSection />}

      {tab === 'packages' && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {packages.filter((pkg) => pkg.kind !== 'season_coins').map((pkg) => {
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
          {activeSeason && packages.some((pkg) => pkg.kind === 'season_coins') && (
            <div className="mt-6" data-season-packages>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-header text-base font-black uppercase italic tracking-tight text-white">
                    {st('seasonalPackages')} · {coinName}
                  </h3>
                  <p className="text-[9px] font-bold text-white/45">{st('seasonalPackagesDesc')}</p>
                </div>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9px] font-black uppercase tracking-widest"
                  style={{ borderColor: `${activeSeason.currency.color}55`, color: activeSeason.currency.color, backgroundColor: `${activeSeason.currency.color}14` }}
                >
                  <SeasonCurrencyGlyph icon={activeSeason.currency.icon} size={13} /> {localized(activeSeason.name, lang)} {activeSeason.year}
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {packages.filter((pkg) => pkg.kind === 'season_coins').map((pkg) => {
                  const baseCents = pkg.base_price_cents ?? pkg.price_cents;
                  const effectiveCents = pkg.effective_price_cents ?? pkg.price_cents;
                  const hasDiscount = effectiveCents < baseCents && pkg.discount;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      disabled={!flags.crypto || busy !== null}
                      onClick={() => void buyPackage(pkg)}
                      className="rounded-2xl border border-white/10 bg-black/40 p-4 text-left transition hover:border-cyan-300/40 disabled:opacity-50"
                      style={{ borderColor: `${activeSeason.currency.color}33` }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p
                          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest"
                          style={{ borderColor: `${activeSeason.currency.color}55`, color: activeSeason.currency.color, backgroundColor: `${activeSeason.currency.color}14` }}
                        >
                          <SeasonCurrencyGlyph icon={activeSeason.currency.icon} size={11} /> {pkg.badge ?? 'Season'}
                        </p>
                        <SeasonCurrencyGlyph icon={activeSeason.currency.icon} size={26} />
                      </div>
                      <p className="mt-1 flex items-center gap-1.5 font-header text-xl font-black text-white">
                        <SeasonCurrencyGlyph icon={activeSeason.currency.icon} size={18} />
                        {(pkg.points_base + pkg.bonus_points).toLocaleString()}
                        {pkg.bonus_points > 0 ? <span className="text-[9px] font-black text-emerald-300">+{pkg.bonus_points} bonus</span> : null}
                      </p>
                      <p className="text-[10px] text-white/40">
                        {hasDiscount ? (
                          <>
                            <span className="line-through opacity-60">{displayPrice(baseCents / 100)}</span>{' '}
                            <span className="font-bold text-emerald-300">{displayPrice(effectiveCents / 100)}</span>
                          </>
                        ) : displayPrice(effectiveCents / 100)}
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
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2 text-[8px] font-black uppercase tracking-widest">
            <span className={`rounded-full border px-3 py-1 ${flags.crypto ? 'border-emerald-300/30 bg-emerald-300/10 text-emerald-300' : 'border-white/10 bg-white/5 text-white/30'}`}>{flags.crypto ? 'Cripto disponible' : 'Cripto desactivado'}</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/30">Tarjeta próximamente</span>
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-white/30">PayPal próximamente</span>
          </div>
        </>
      )}

      {tab === 'boosters' && (() => {
        const boosterItems = items.filter((item) => item.category === 'booster');
        const xpBoosters = boosterItems.filter((item) => isXpBooster(item));
        const streakBoosters = boosterItems.filter((item) => !isXpBooster(item));
        const rarityFiltered = (list: ShopItem[]) => rarityFilter === 'all' ? list : list.filter((item) => item.rarity === rarityFilter);
        const xpList = rarityFiltered(xpBoosters);
        const streakList = rarityFiltered(streakBoosters);
        return (
          <div className="space-y-6">
            <div className="rounded-2xl border border-amber-300/25 bg-gradient-to-r from-amber-400/10 via-black/40 to-orange-500/10 p-4">
              <p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.25em] text-amber-200">
                <svg viewBox="0 0 24 24" width={14} height={14} fill="currentColor" aria-hidden="true"><path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2z" /></svg>
                Potenciadores acumulables
              </p>
              <p className="mt-1.5 text-[10px] leading-relaxed text-white/50">
                Elige la cantidad máxima según tu saldo con los botones +/−, el deslizador o el botón «Máximo». Se guardan en tu inventario y puedes activarlos cuando quieras.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(['all', ...RARITY_ORDER] as const).map((rarity) => (
                  <button
                    key={rarity}
                    type="button"
                    onClick={() => setRarityFilter(rarity)}
                    className={`rounded-lg border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest transition ${rarityFilter === rarity ? 'border-amber-300/50 bg-amber-400/20 text-amber-100' : 'border-white/10 text-white/40 hover:text-white'}`}
                  >
                    {rarity === 'all' ? 'Todas las rarezas' : COSMETIC_RARITY_META[rarity].label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <h3 className="mb-2 font-header text-sm font-black uppercase tracking-widest text-amber-200">x2 EXP</h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {xpList.map(renderBoosterCard)}
              </div>
            </div>
            <div>
              <h3 className="mb-2 font-header text-sm font-black uppercase tracking-widest text-orange-200">Racha</h3>
              <div className="rounded-2xl border border-orange-400/15 bg-black/25 p-3 text-[9px] leading-relaxed text-white/45">
                Los potenciadores de racha son acumulables e infinitos. Se guardan en tu inventario y puedes usarlos manualmente o activar el autouso.
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {streakList.map(renderBoosterCard)}
              </div>
            </div>
            {boosterItems.length === 0 && (
              <p className="text-[10px] font-bold uppercase tracking-widest text-white/35">No hay potenciadores disponibles.</p>
            )}
          </div>
        );
      })()}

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

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        entries={cartEntries}
        prefs={prefs}
        totals={cartTotals}
        coinName={coinName}
        selectedForWish={selectedForWish}
        onToggleSelect={toggleSelectWish}
        onSelectAll={selectAllWish}
        onAddWishes={() => void addSelectedToWishes()}
        onTogglePref={togglePref}
        onQuantity={updateCartQuantity}
        onRemove={removeCartEntry}
        onCurrencyChange={changeCartCurrency}
        onViewItem={viewItemInStore}
        onCheckout={() => void checkoutCart()}
        busy={checkoutBusy}
      />

      {quantityState && (
        <QuantityModal
          item={quantityState.item}
          mode={quantityState.mode}
          initialCurrency={quantityState.currency}
          balances={balances}
          coinName={coinName}
          onClose={() => setQuantityState(null)}
          onConfirm={handleQuantityConfirm}
          onInsufficient={openInsufficientForCurrency}
        />
      )}

      {insufficient && (
        <InsufficientModal
          needs={insufficient.needs}
          itemName={insufficient.itemName}
          coinName={coinName}
          onClose={() => setInsufficient(null)}
          onBuyPackages={(currencyValue) => {
            setInsufficient(null);
            setTab('packages');
            if (currencyValue === 'COINS') {
              setTimeout(() => {
                document.querySelector('[data-season-packages]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }, 120);
            }
          }}
          onConvert={() => {
            setInsufficient(null);
            setTab('convert');
          }}
        />
      )}

      {selectedItem && (
        <ItemDetailModal
          item={selectedItem}
          balances={balances}
          coinName={coinName}
          busy={busy !== null || checkoutBusy}
          onClose={() => setSelectedItem(null)}
          onBuy={(item, currencyValue) => {
            setSelectedItem(null);
            handleBuyClick(item, currencyValue);
          }}
          onAddToCart={(item, currencyValue) => {
            setSelectedItem(null);
            handleCartClick(item, currencyValue, true);
          }}
          onEquip={(item) => { setSelectedItem(null); void equip(item); }}
          onToggleInteraction={(item, kind) => void toggleInteraction(item, kind)}
        />
      )}

      {listsKind && (
        <ListsModal
          kind={listsKind}
          items={listItems(listsKind)}
          onClose={() => setListsKind(null)}
          onOpenItem={(item) => {
            setListsKind(null);
            viewItemInStore(item);
          }}
          onRemove={(item, kind) => void toggleInteraction(item, kind)}
        />
      )}

      {persistConfirmOpen && (
        <ConfirmModal
          title="Desactivar la memoria del carrito"
          description="Si desactivas la memoria del carrito, los artículos pendientes se perderán al salir o recargar la página. ¿Quieres desactivarla y vaciar el carrito ahora?"
          confirmLabel="Desactivar y vaciar"
          danger
          onClose={() => setPersistConfirmOpen(false)}
          onConfirm={() => void confirmPersistOff()}
        />
      )}

      {pendingNavHref && (
        <ConfirmModal
          title="Vas a salir de la tienda"
          description="La memoria del carrito está desactivada. Si sales ahora, los artículos pendientes se perderán y tendrás que añadirlos de nuevo."
          confirmLabel="Salir y vaciar carrito"
          danger
          onClose={() => setPendingNavHref(null)}
          onConfirm={() => {
            const target = pendingNavHref;
            setPendingNavHref(null);
            setCart([]);
            setSelectedForWish(new Set());
            window.location.href = target;
          }}
        />
      )}
    </div>
  );
}

const RARITY_STYLES_ICON: Record<string, string> = {
  common: '◆',
  rare: '★',
  epic: '✦',
  legendary: '♛',
};
