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
import { FlagIcon, PromoRedeemCard, currencyFlag, useToast, useDebugMode } from '@ciszu/ui';
import {
  activateXpBooster,
  checkoutShopCart,
  clearShopCart,
  claimShopTrial,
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
  purchaseSkinPackage,
  fetchSkinPackages,
  saveSkinStyle,
  saveShopCart,
  toggleShopInteraction,
  updateShopPreferences,
} from '@/lib/economy/client';
import type { PointPackage, ShopCartLine, ShopCurrency, ShopItem, ShopPreferences, SkinPackage } from '@/lib/economy/types';
import { packageAsShopItem, packageComponentKeys } from '@/lib/skinPackages';
import SkinPackagesStore from './SkinPackagesStore';
import { dispatchWalletUpdate, requestEconomyRefresh, useWalletBalance } from '@/lib/economy/useEconomy';
import { announceItemsGranted } from '@/lib/economy/itemGrantEvents';
import { isTauri } from '@/lib/isTauri';
import { AgeGateModal } from './AgeGateModal';
import { BeatzCounter } from '@/components/economy/BeatzCounter';
import { ExpModal } from '@/components/economy/ExpModal';
import { BeatzIcon, BeatBillIcon, BeatCoinIcon } from '@/components/icons/MuzicBrandIcons';
import {
  CosmeticVisual,
  boosterTypeOf,
  COSMETIC_CATEGORY_META,
  COSMETIC_CATEGORY_ORDER,
  COSMETIC_RARITY_META,
  isXpBooster,
} from '@/components/cosmetics/CosmeticVisual';
import { useAppStore } from '@/store/useAppStore';
import { emitProfileCosmetic } from '@/lib/profileCosmeticSync';
import { useSeason } from '@/components/season/SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import SeasonConvertSection from './SeasonConvertSection';
import SeasonItemCard, { SeasonInfoBanner } from './SeasonItemCard';
import TrialPreviewModal from './TrialPreviewModal';
import { SeasonCurrencyCounter, SeasonCurrencyGlyph } from '@/components/season/SeasonUi';
import { localized } from '@/lib/seasons';
import { CartIcon, CreatorLine, InteractionButtons, PriceDisplay, RarityBadge, type InteractionKind } from './ShopBits';
import CartDrawer, { type CartEntry } from './CartDrawer';
import { ConfirmModal, InsufficientModal, ItemDetailModal, ListsModal, QuantityModal, type InsufficientNeed } from './ShopModals';
import {
  BoosterTypeIcon,
  CategoryIcon,
  ChevronLeftIcon,
  CurrencyIcon,
  DiscountIcon,
  LimitedTimeTag,
  Pagination,
  PlayIcon,
  RarityIcon,
  SearchIcon,
  ShopGroupDropdown,
  ShopItemActionsMenu,
  ShopModalShell,
  ShopMultiFilterDropdown,
  ShopOptionSelect,
  ShopSortDropdown,
  TrialCountdown,
  useSeasonMeta,
  type GroupByMode,
  type SeasonMeta,
} from './ShopUi';
import { navigateInternal, openExternalOrCheckout } from '@/lib/embedNav';

type Tab = 'cosmetics' | 'seasonal' | 'packages' | 'boosters';
type QuickModal = 'convert' | 'gifts' | null;

const TERMINAL_ORDER_STATUSES = new Set(['fulfilled', 'failed', 'expired', 'refunded']);
const DEFAULT_PREFS: ShopPreferences = {
  auto_cart_pay: true,
  cart_persist: true,
  show_favorites_public: true,
  show_saved_public: true,
  wish_ticket_item_id: null,
};
const RARITY_ORDER = ['common', 'rare', 'epic', 'legendary'] as const;
const BOOSTER_TYPE_ORDER = ['xp_booster', 'protector', 'reactivator', 'wish_ticket', 'trial_ticket', 'booster'] as const;
const BOOSTER_TYPE_META: Record<string, { label: string; color: string }> = {
  xp_booster: { label: 'x2 EXP', color: '#fbbf24' },
  protector: { label: 'Protector de racha', color: '#fb923c' },
  reactivator: { label: 'Reactivador de racha', color: '#38bdf8' },
  wish_ticket: { label: 'Ticket Deseado', color: '#f0abfc' },
  trial_ticket: { label: 'Ticket de Prueba', color: '#22d3ee' },
  booster: { label: 'Potenciador', color: '#fb923c' },
};
const EQUIPPABLE_CATEGORIES = new Set(['arrow_skin', 'tail_skin', 'particle_skin', 'profile_frame', 'title', 'profile_banner', 'character_skin']);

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
function cartLineKey(line: Pick<ShopCartLine, 'item_id' | 'currency'>) {
  return `${line.item_id}:${line.currency}`;
}
type InteractionFlagPatch = Pick<Partial<ShopItem>, 'favorite_count' | 'save_count' | 'wish_count' | 'is_favorite' | 'is_saved' | 'is_wished'>;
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

function ConvertIcon({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h14l-3-3M20 16H6l3 3" />
    </svg>
  );
}
function GiftIcon({ size = 14 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="8" width="18" height="13" rx="2" />
      <path d="M12 8v13M3 12h18M12 8c-2.2 0-4-1.2-4-2.8S9.6 2 12 4.6C14.4 2 16 3.6 16 5.2S14.2 8 12 8z" />
    </svg>
  );
}
function BillingIcon({ size = 13 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 4h16v16H4z" /><path d="M4 9h16M8 14h4M8 17h6" />
    </svg>
  );
}
function ClearIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden="true">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export default function StorePanel({ userId, onBack, onEquipArrow }: { userId: string | null; onBack: () => void; onEquipArrow: (assetKey: string) => void }) {
  const { user: appUser } = useAppStore();
  const debug = useDebugMode();
  const showIds = debug.features.showIds;
  const { toast } = useToast();
  const seasonCtx = useSeason();
  const { t: st, lang } = useSeasonT();
  const seasonMeta = useSeasonMeta();
  const activeSeason = seasonCtx.data?.season;
  const coinName = seasonMeta?.currencyName ?? (activeSeason ? localized(activeSeason.currency.name, lang) : 'monedas de temporada');
  const seasonBalance = Number(seasonCtx.data?.viewer?.wallet?.balance ?? 0);
  const seasonWalletKnown = Boolean(seasonCtx.data?.viewer);

  const [tab, setTab] = useState<Tab>('cosmetics');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string[]>([]);
  const [rarityFilter, setRarityFilter] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState('category');
  const [groupBy, setGroupBy] = useState<GroupByMode>('type');
  const [pageByGroup, setPageByGroup] = useState<Record<string, number>>({});
  const [packages, setPackages] = useState<PointPackage[]>([]);
  const [items, setItems] = useState<ShopItem[]>([]);
  const [skinPackages, setSkinPackages] = useState<SkinPackage[]>([]);
  const [openPackageSlug, setOpenPackageSlug] = useState<string | null>(null);
  const [flags, setFlags] = useState<{ crypto: boolean; card: boolean; paypal: boolean }>({ crypto: false, card: false, paypal: false });
  const [busy, setBusy] = useState<string | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [purchaseBusy, setPurchaseBusy] = useState(false);
  const [purchaseError, setPurchaseError] = useState('');
  const purchaseAttemptRef = useRef<{ signature: string; key: string } | null>(null);
  const purchaseLockRef = useRef(false);
  const checkoutLockRef = useRef(false);
  const [interactionBusy, setInteractionBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [ageOpen, setAgeOpen] = useState(false);
  const [pendingPackage, setPendingPackage] = useState<string | null>(null);
  const [profile, setProfile] = useState<{ xp: number; level: number } | null>(null);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [expOpen, setExpOpen] = useState(false);
  const [showStoreChip, setShowStoreChip] = useState(false);
  const [stickyTop, setStickyTop] = useState(68);
  const [topBarHeight, setTopBarHeight] = useState(52);
  const topBarRef = useRef<HTMLDivElement | null>(null);
  const { points: walletPoints, refresh: refreshWallet } = useWalletBalance(userId);
  const [giftUser, setGiftUser] = useState('');
  const [giftAmount, setGiftAmount] = useState('10');
  const [giftMessage, setGiftMessage] = useState('');

  const [quickModal, setQuickModal] = useState<QuickModal>(null);
  const copyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      toast(`ID copiado: ${id}`, 'success');
    } catch {
      toast(`ID: ${id}`, 'success');
    }
  };
  const [prefs, setPrefs] = useState<ShopPreferences>(DEFAULT_PREFS);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [cart, setCart] = useState<ShopCartLine[]>([]);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [listsKind, setListsKind] = useState<InteractionKind | null>(null);
  const [selectedItem, setSelectedItem] = useState<ShopItem | null>(null);
  const [trialItemId, setTrialItemId] = useState<string | null>(null);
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

  const load = useCallback(async (): Promise<ShopItem[]> => {
    if (!userId) return [];
    const [catalog, packageData, taskData, skinPackageData] = await Promise.all([
      fetchShopItems(),
      fetchPackages(),
      fetchTasks().catch(() => ({ tasks: [], profile: null })),
      fetchSkinPackages().catch(() => ({ packages: [] as SkinPackage[] })),
    ]);
    setItems(catalog.items);
    setPackages(packageData.packages);
    setFlags(packageData.flags);
    setProfile(taskData.profile ?? null);
    setSkinPackages(skinPackageData.packages ?? []);
    return catalog.items;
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
    if (items.length === 0 && skinPackages.length === 0) return;
    setSelectedItem((current) => {
      if (!current) return current;
      return items.find((item) => item.id === current.id)
        ?? skinPackages.flatMap((pkg) => pkg.components).find((component) => component.id === current.id)
        ?? current;
    });
    setTrialItemId((current) => {
      if (!current) return current;
      const foundInItems = items.some((item) => item.id === current);
      const foundInPackages = skinPackages.some((pkg) => pkg.components.some((component) => component.id === current));
      return foundInItems || foundInPackages ? current : null;
    });
  }, [items, skinPackages]);

  useEffect(() => {
    if (queryHandledRef.current || typeof window === 'undefined') return;
    if (items.length === 0 && skinPackages.length === 0) return;
    queryHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const slug = params.get('item');
    if (!slug) return;
    const foundPackage = skinPackages.find((pkg) => pkg.slug === slug);
    if (foundPackage) {
      setTab(foundPackage.seasonal ? 'seasonal' : 'cosmetics');
      setOpenPackageSlug(foundPackage.slug);
      params.delete('item');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
      window.history.replaceState(null, '', nextUrl);
      return;
    }
    const found = items.find((item) => item.slug === slug);
    if (!found) return;
    setTab(found.seasonal ? 'seasonal' : found.category === 'booster' ? 'boosters' : 'cosmetics');
    setSelectedItem(found);
    params.delete('item');
    const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
    window.history.replaceState(null, '', nextUrl);
  }, [items, skinPackages]);

  useEffect(() => {
    const applyStored = (code: string) => setCurrency(normalizeCurrency(code));
    applyStored(getStoredCurrency());
    const onCurrency = (event: Event) => applyStored(String((event as CustomEvent).detail ?? 'USD'));
    window.addEventListener('ciszu:currency-changed', onCurrency);
    return () => window.removeEventListener('ciszu:currency-changed', onCurrency);
  }, []);

  // Monedas en la barra de la tienda: mostrar siempre que el header global no
  // esté visible (modo juego, launcher/Tauri, embebido, header desactivado) y
  // reaccionar cuando el modo de presentación o el header cambian.
  useEffect(() => {
    const check = () => {
      const params = new URLSearchParams(window.location.search);
      const nav = document.querySelector('nav[data-muzic-chrome="navbar"]') as HTMLElement | null;
      const style = nav ? window.getComputedStyle(nav) : null;
      const rect = nav?.getBoundingClientRect();
      const fullscreen = document.fullscreenElement;
      const navOutsideFullscreen = Boolean(fullscreen && (!nav || !fullscreen.contains(nav)));
      const navHidden = Boolean(
        !nav
        || !style
        || style.display === 'none'
        || style.visibility === 'hidden'
        || !rect
        || rect.width === 0
        || rect.height === 0
        || navOutsideFullscreen,
      );
      let forced = false;
      try {
        forced = Boolean(
          isTauri()
          || params.get('embed') === '1'
          || params.get('header') === '0'
          || document.body.dataset.muzicEmbed === '1'
          || document.body.dataset.muzicPresentation === 'game'
          || document.body.classList.contains('mobile-app-mode')
          || document.body.classList.contains('is-fullscreen')
          || window.localStorage.getItem('ciszu_header_enabled') === '0',
        );
      } catch {
        forced = Boolean(
          isTauri()
          || document.body.dataset.muzicPresentation === 'game'
          || document.body.classList.contains('mobile-app-mode'),
        );
      }
      const next = Boolean(navHidden || forced);
      setShowStoreChip((previous) => (previous === next ? previous : next));
    };
    check();
    const observer = typeof MutationObserver !== 'undefined'
      ? new MutationObserver(check)
      : null;
    observer?.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-muzic-embed', 'data-muzic-presentation', 'data-muzic-play-phase'] });
    document.addEventListener('fullscreenchange', check);
    window.addEventListener('resize', check);
    const timer = window.setInterval(check, 900);
    return () => {
      observer?.disconnect();
      document.removeEventListener('fullscreenchange', check);
      window.removeEventListener('resize', check);
      window.clearInterval(timer);
    };
  }, []);

  // Alto real de la barra superior para apilar la segunda barra sticky debajo.
  useEffect(() => {
    const element = topBarRef.current;
    if (!element) return;
    const measure = () => setTopBarHeight(Math.max(1, Math.round(element.getBoundingClientRect().height)));
    measure();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(measure);
      observer.observe(element);
    }
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  // La barra island queda debajo de los disclaimers sticky cuando el header está activo.
  // Sin header (play fullscreen, launcher, móvil, embebido) se pega arriba.
  useEffect(() => {
    const measure = () => {
      const headerHidden = showStoreChip || document.body.dataset.muzicPresentation === 'game';
      if (headerHidden) {
        setStickyTop(6);
        return;
      }
      const stack = document.querySelector('.disclaimer-stack') as HTMLElement | null;
      const stackHeight = stack ? Math.max(0, stack.getBoundingClientRect().height) : 0;
      setStickyTop(Math.max(68, 60 + 14 + stackHeight + 10));
    };
    measure();
    let resizeObserver: ResizeObserver | null = null;
    let observedStack: HTMLElement | null = null;
    const attach = () => {
      const stack = document.querySelector('.disclaimer-stack') as HTMLElement | null;
      if (stack === observedStack) return;
      observedStack = stack;
      if (resizeObserver) resizeObserver.disconnect();
      resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
      if (stack && resizeObserver) resizeObserver.observe(stack);
    };
    attach();
    const mutation = typeof MutationObserver !== 'undefined'
      ? new MutationObserver(() => {
          attach();
          measure();
        })
      : null;
    mutation?.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', measure);
    return () => {
      mutation?.disconnect();
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [showStoreChip, tab]);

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
      const invoice = await createInvoice(pkg.id, idempotencyKey, undefined, currency);
      if (!invoice.checkout_url) {
        setError('No se pudo iniciar el pago.');
        return;
      }
      openExternalOrCheckout(invoice.checkout_url);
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
        const frame = result.profile_frame ?? item.asset_key;
        emitProfileCosmetic({ profile_frame: frame }, userId);
      } else if (item.category === 'title') {
        const title = result.equipped_title ?? item.asset_key;
        emitProfileCosmetic({
          equipped_title: title,
          label_skin: null,
          label_skin_animated: Boolean(result.label_skin_animated ?? (result.metadata?.animated === true)),
        }, userId);
      }
      setPaymentStatus(`${item.name} equipado.`);
      toast(`${item.name} equipado.`, 'success');
      await load();
      requestEconomyRefresh();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'equip_failed';
      const text = message === 'not_owned' ? 'Aún no posees ese objeto.'
        : message === 'not_equippable' ? 'Ese objeto no se puede equipar.'
          : 'No se pudo equipar.';
      setError(text);
      toast(text, 'error');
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
      toast('Regalo enviado.', 'success');
      setQuickModal(null);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'gift_failed';
      toast(
        message === 'minor' || message === 'adult_required' ? 'Debes ser mayor de 18 años para regalar.'
          : message === 'email_unverified' ? 'Verifica tu email antes de regalar.'
            : message === 'insufficient_points' ? 'No tienes Beatz suficientes.'
              : 'No se pudo enviar el regalo.',
        'error',
      );
    } finally {
      setBusy(null);
    }
  };

  // ── Carrito, interacciones y preferencias ────────────────────────────────
  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const skinPackagesById = useMemo(() => new Map(skinPackages.map((pkg) => [pkg.id, pkg])), [skinPackages]);
  const packageComponentsById = useMemo(
    () => new Map(skinPackages.flatMap((pkg) => pkg.components.map((component) => [component.id, component] as const))),
    [skinPackages],
  );
  const wishTicketBooster = useMemo(() => items.find((item) => boosterTypeOf(item) === 'wish_ticket'), [items]);
  const wishTicketCount = Number(wishTicketBooster?.quantity ?? 0);

  const cartEntries: CartEntry[] = useMemo(
    () => cart
      .map((line) => {
        const item = itemsById.get(line.item_id);
        if (item) return { line, item };
        const pkg = skinPackagesById.get(line.item_id);
        if (pkg) return { line, item: packageAsShopItem(pkg), package: pkg };
        const component = packageComponentsById.get(line.item_id);
        if (component) return { line, item: component };
        return null;
      })
      .filter((entry): entry is CartEntry => Boolean(entry)),
    [cart, itemsById, skinPackagesById, packageComponentsById],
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

  const updateInteractionFlags = useCallback((id: string, patch: InteractionFlagPatch) => {
    setItems((previous) => previous.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    setSelectedItem((current) => (current && current.id === id ? { ...current, ...patch } : current));
    setSkinPackages((previous) => previous.map((pkg) => {
      const isPkg = pkg.id === id;
      const hasComponent = pkg.components.some((component) => component.id === id);
      if (!isPkg && !hasComponent) return pkg;
      return {
        ...(isPkg ? { ...pkg, ...patch } : pkg),
        ...(hasComponent
          ? { components: pkg.components.map((component) => (component.id === id ? { ...component, ...patch } : component)) }
          : {}),
      };
    }));
  }, []);

  const toggleInteraction = async (item: ShopItem, kind: InteractionKind) => {
    if (interactionBusy) return;
    const permanentOwned = Boolean(item.permanent_owned ?? (item.owned && !item.is_trial));
    if (kind === 'favorite' && !item.owned) {
      toast(
        item.is_favorite
          ? 'El favorito se conserva hasta que vuelvas a poseer el artículo.'
          : 'Solo puedes dar favorito a artículos que ya posees.',
        'error',
      );
      if (item.is_favorite) await load().catch(() => undefined);
      return;
    }
    if (kind === 'wish' && permanentOwned) {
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
      updateInteractionFlags(item.id, patch);
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      const message = code === 'favorite_requires_ownership'
        ? 'Solo puedes dar favorito a artículos que ya posees.'
        : code === 'favorite_locked_until_owned'
          ? 'El favorito se conserva hasta que vuelvas a poseer el artículo.'
          : code === 'wish_requires_not_owned'
            ? 'Este artículo ya está en tu inventario.'
            : 'No se pudo guardar la interacción.';
      toast(message, 'error');
      if (code === 'favorite_locked_until_owned' || code === 'favorite_requires_ownership') {
        await load().catch(() => undefined);
      }
    } finally {
      setInteractionBusy(null);
    }
  };

  const togglePackageInteraction = async (pkg: SkinPackage, kind: InteractionKind) => {
    if (interactionBusy) return;
    const owned = Boolean(pkg.owned);
    if (kind === 'favorite' && !owned) {
      toast(
        pkg.is_favorite
          ? 'El favorito se conserva hasta que vuelvas a poseer el paquete completo.'
          : 'Solo puedes dar favorito a paquetes que ya posees completos.',
        'error',
      );
      if (pkg.is_favorite) await load().catch(() => undefined);
      return;
    }
    if (kind === 'wish' && owned) {
      toast('Este paquete ya está en tu inventario.', 'error');
      return;
    }
    setInteractionBusy(`${pkg.id}:${kind}`);
    try {
      const res = await toggleShopInteraction(pkg.id, kind);
      updateInteractionFlags(pkg.id, {
        favorite_count: res.counts.favorite_count,
        save_count: res.counts.save_count,
        wish_count: res.counts.wish_count,
        ...(kind === 'favorite' ? { is_favorite: res.enabled } : {}),
        ...(kind === 'save' ? { is_saved: res.enabled } : {}),
        ...(kind === 'wish' ? { is_wished: res.enabled } : {}),
      });
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      const message = code === 'favorite_requires_ownership'
        ? 'Solo puedes dar favorito a paquetes que ya posees completos.'
        : code === 'favorite_locked_until_owned'
          ? 'El favorito se conserva hasta que vuelvas a poseer el paquete completo.'
          : code === 'wish_requires_not_owned'
            ? 'Este paquete ya está en tu inventario.'
            : 'No se pudo guardar la interacción del paquete.';
      toast(message, 'error');
      if (code === 'favorite_locked_until_owned' || code === 'favorite_requires_ownership') {
        await load().catch(() => undefined);
      }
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
    const permanentOwned = Boolean(item.permanent_owned ?? (item.owned && !item.is_trial));
    if (permanentOwned && !item.is_stackable) return;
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

  const addPackageToCart = (pkg: SkinPackage, openCart = false) => {
    if (pkg.owned) return;
    if (pkg.owned_arrow || pkg.owned_tail) {
      toast('Ya posees parte del paquete. Compra solo el artículo faltante desde el detalle.', 'error');
      return;
    }
    setCart((previous) => {
      if (previous.some((line) => line.item_id === pkg.id)) return previous;
      return [...previous, {
        item_id: pkg.id,
        quantity: 1,
        currency: 'BEATZ',
        added_at: new Date().toISOString(),
      }];
    });
    toast(`${pkg.name} añadido al carrito.`, 'success');
    if (openCart) setCartOpen(true);
  };

  const purchaseDirect = async (item: ShopItem, quantity: number, currencyValue: ShopCurrency): Promise<boolean> => {
    if (purchaseLockRef.current) return false;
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
      return false;
    }
    purchaseLockRef.current = true;
    const signature = `${item.id}:${quantity}:${safeCurrency}`;
    const previousAttempt = purchaseAttemptRef.current;
    const idempotencyKey = previousAttempt?.signature === signature ? previousAttempt.key : globalThis.crypto.randomUUID();
    purchaseAttemptRef.current = { signature, key: idempotencyKey };
    setPurchaseBusy(true);
    setPurchaseError('');
    setCheckoutBusy(true);
    setBusy(item.id);
    setError('');
    setPaymentStatus('');
    try {
      const result = await purchaseItem(item.id, idempotencyKey, { quantity, currency: safeCurrency, source: 'direct' });
      dispatchWalletUpdate(result.points);
      requestEconomyRefresh();
      setPaymentStatus(`${item.name}${quantity > 1 ? ` x${quantity}` : ''} añadido ${item.category === 'booster' ? 'al inventario' : 'a tu cuenta'}.`);
      toast(`${item.name}${quantity > 1 ? ` x${quantity}` : ''} ✓`, 'success');
      try {
        window.dispatchEvent(new Event('muzic:notifications-refresh'));
        window.dispatchEvent(new Event('ciszu:notifications-refresh'));
      } catch { /* sin window */ }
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
      setSelectedItem((current) => (current && current.id === item.id ? null : current));
      purchaseAttemptRef.current = null;
      // Refrescos en segundo plano: la compra ya está confirmada y el modal se cierra de inmediato.
      if (safeCurrency === 'COINS' || Number(result.total_coins ?? 0) > 0) void seasonCtx.refresh();
      void refreshWallet();
      void load();
      return true;
    } catch (cause) {
      const err = cause as Error & { payload?: Record<string, unknown> };
      const payload = err.payload ?? {};
      if (err.message === 'insufficient_points' || err.message === 'insufficient_coins') {
        const needCurrency: ShopCurrency = err.message === 'insufficient_coins' ? 'COINS' : 'BEATZ';
        const missing = Number(payload.missing ?? payload.missing_points ?? payload.missing_coins ?? 0);
        const totalRequired = Number(payload.required ?? payload.required_points ?? payload.required_coins ?? required);
        const balanceNow = Number(payload.balance ?? payload.balance_points ?? payload.balance_coins ?? 0);
        setQuantityState(null);
        setSelectedItem(null);
        setInsufficient({
          itemName: `${item.name}${quantity > 1 ? ` x${quantity}` : ''}`,
          needs: [{ currency: needCurrency, missing, required: totalRequired, balance: balanceNow }],
        });
        setPurchaseError('No tienes saldo suficiente para completar la compra.');
      } else if (err.message === 'already_owned') {
        setQuantityState(null);
        setSelectedItem(null);
        setPurchaseError('Ya posees este artículo.');
        toast('Ya posees este artículo.', 'error');
        void load();
      } else if (err.message === 'feature_locked_beta') {
        setPurchaseError('Los personajes están bloqueados durante la beta.');
        setError('Los personajes están bloqueados durante la beta.');
      } else {
        setPurchaseError('No se pudo completar la compra. Inténtalo de nuevo.');
        setError('No se pudo completar la compra.');
        toast('No se pudo completar la compra.', 'error');
      }
      return false;
    } finally {
      purchaseLockRef.current = false;
      setPurchaseBusy(false);
      setCheckoutBusy(false);
      setBusy(null);
    }
  };

  const handleBuyClick = (item: ShopItem, currencyValue: ShopCurrency = 'BEATZ'): Promise<void> => {
    if (purchaseLockRef.current) return Promise.resolve();
    const permanentOwned = Boolean(item.permanent_owned ?? (item.owned && !item.is_trial));
    if (permanentOwned && !item.is_stackable) return Promise.resolve();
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
        return Promise.resolve();
      }
    }
    if (item.is_stackable) {
      setPurchaseError('');
      setQuantityState({ item, mode: prefs.auto_cart_pay ? 'buy' : 'cart', currency: safeCurrency });
      return Promise.resolve();
    }
    if (!prefs.auto_cart_pay) {
      addToCart(item, 1, safeCurrency, true);
      return Promise.resolve();
    }
    return purchaseDirect(item, 1, safeCurrency).then(() => undefined);
  };

  const handleCartClick = (item: ShopItem, currencyValue: ShopCurrency = 'BEATZ', openCart = false) => {
    if (purchaseLockRef.current) return;
    const permanentOwned = Boolean(item.permanent_owned ?? (item.owned && !item.is_trial));
    if (permanentOwned && !item.is_stackable) return;
    const safeCurrency = currencyAllowed(item, currencyValue);
    if (item.is_stackable) {
      setPurchaseError('');
      setQuantityState({ item, mode: 'cart', currency: safeCurrency });
      return;
    }
    addToCart(item, 1, safeCurrency, openCart);
  };

  const handleQuantityConfirm = async (quantity: number, currencyValue: ShopCurrency): Promise<boolean> => {
    if (!quantityState || purchaseLockRef.current) return false;
    const { item, mode } = quantityState;
    if (mode === 'cart') {
      addToCart(item, quantity, currencyValue, true);
      setPurchaseError('');
      setQuantityState(null);
      return true;
    }
    return purchaseDirect(item, quantity, currencyValue);
  };

  // ── Prueba limitada / Ticket deseado ─────────────────────────────────────
  const openTrial = (item: ShopItem) => {
    if (['booster', 'bundle'].includes(item.category)) return;
    setTrialItemId(item.id);
  };

  const handleTrialClaim = async (item: ShopItem, tickets: number) => {
    setBusy(`trial:${item.id}`);
    try {
      const result = await claimShopTrial(item.id, Math.max(1, tickets));
      const hours = Number(result.hours_added ?? 0);
      toast(`Prueba de ${item.name} activa: +${hours} h.`, 'success');
      requestEconomyRefresh();
      await load();
    } catch (cause) {
      const code = (cause as Error & { code?: string }).code ?? '';
      const message = code === 'no_trial_tickets'
        ? 'No tienes tickets de prueba disponibles para este artículo.'
        : code === 'already_owned'
          ? 'Ya posees este artículo.'
          : cause instanceof Error && cause.message
            ? cause.message
            : 'No se pudo iniciar la prueba.';
      toast(message, 'error');
      if (code === 'already_owned') await load().catch(() => undefined);
    } finally {
      setBusy(null);
    }
  };

  const handleSelectWishTicket = async (item: ShopItem | null) => {
    const ok = await updatePref({ wish_ticket_item_id: item?.id ?? null });
    if (ok) toast(item ? `${item.name} elegido como objetivo del Ticket Deseado.` : 'Objetivo del Ticket Deseado eliminado.', 'success');
  };

  const activateWishTicket = async () => {
    if (busy) return;
    setBusy('wish_ticket');
    try {
      const targetId = prefs.wish_ticket_item_id ?? undefined;
      const result = await activateXpBooster('booster_wish_ticket', targetId);
      const targetName = result.item_name ?? 'Artículo';
      toast(`Ticket Deseado usado: ${targetName} en prueba limitada por 24 h.`, 'success');
      setListsKind(null);
      await load();
      requestEconomyRefresh();
      if (result.item_id) {
        try { await updatePref({ wish_ticket_item_id: null }); } catch { /* no bloquea */ }
        setTrialItemId(result.item_id);
      }
    } catch (cause) {
      const code = (cause as Error & { code?: string }).code ?? '';
      toast(
        code === 'booster_not_owned' ? 'No tienes Ticket Deseado en el inventario.'
          : code === 'no_wishes' ? 'Marca primero algún artículo como deseado.'
            : code === 'already_owned' ? 'Ya posees el artículo deseado.'
              : code === 'item_not_found' ? 'El artículo deseado ya no está disponible.'
                : 'No se pudo usar el Ticket Deseado.',
        'error',
      );
    } finally {
      setBusy(null);
    }
  };

  // ── Carrito y listas ─────────────────────────────────────────────────────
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
    const permanentOwned = Boolean(entry.item.permanent_owned ?? (entry.item.owned && !entry.item.is_trial));
    if (permanentOwned && !entry.item.is_stackable) return;
    const key = cartLineKey(entry.line);
    setSelectedForWish((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllWish = () => {
    const eligible = cartEntries.filter((entry) => entry.item.is_stackable || !(entry.item.permanent_owned ?? (entry.item.owned && !entry.item.is_trial)));
    setSelectedForWish((previous) => {
      const allSelected = eligible.length > 0 && eligible.every((entry) => previous.has(cartLineKey(entry.line)));
      if (allSelected) return new Set();
      return new Set(eligible.map((entry) => cartLineKey(entry.line)));
    });
  };

  const addSelectedToWishes = async () => {
    const selected = cartEntries.filter((entry) => !(entry.item.permanent_owned ?? (entry.item.owned && !entry.item.is_trial)) && selectedForWish.has(cartLineKey(entry.line)));
    if (selected.length === 0 || interactionBusy) return;
    setInteractionBusy('wish-batch');
    let added = 0;
    for (const entry of selected) {
      try {
        const res = await toggleShopInteraction(entry.item.id, 'wish', true);
        added += 1;
        updateInteractionFlags(entry.item.id, {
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

  const addSelectedToSaves = async () => {
    const selected = cartEntries.filter((entry) => (entry.item.is_stackable || !(entry.item.permanent_owned ?? (entry.item.owned && !entry.item.is_trial))) && selectedForWish.has(cartLineKey(entry.line)));
    if (selected.length === 0 || interactionBusy) return;
    setInteractionBusy('save-batch');
    let saved = 0;
    for (const entry of selected) {
      try {
        const res = await toggleShopInteraction(entry.item.id, 'save', true);
        saved += 1;
        updateInteractionFlags(entry.item.id, {
          is_saved: res.enabled,
          save_count: res.counts.save_count,
        });
      } catch {
        /* continúa con el resto */
      }
    }
    setSelectedForWish(new Set());
    setInteractionBusy(null);
    toast(saved > 0 ? `${saved} artículo(s) guardados para después.` : 'No se pudieron guardar los artículos.', saved > 0 ? 'success' : 'error');
  };

  const removeSelectedFromCart = () => {
    const selectedKeys = new Set(selectedForWish);
    if (selectedKeys.size === 0) return;
    const removed = cartEntries.filter((entry) => selectedKeys.has(cartLineKey(entry.line))).length;
    setCart((previous) => previous.filter((line) => !selectedKeys.has(cartLineKey(line))));
    setSelectedForWish(new Set());
    if (removed > 0) toast(`${removed} artículo(s) eliminados del carrito.`, 'success');
  };

  const checkoutCart = async () => {
    if (cartEntries.length === 0 || checkoutLockRef.current) return;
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
    checkoutLockRef.current = true;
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
      requestEconomyRefresh();
      setCart([]);
      setSelectedForWish(new Set());
      const parts: string[] = [];
      if (Number(result.total_points ?? 0) > 0) parts.push(`${Number(result.total_points).toLocaleString()} Beatz`);
      if (Number(result.total_coins ?? 0) > 0) parts.push(`${Number(result.total_coins).toLocaleString()} ${coinName}`);
      setPaymentStatus(`Compra completada · ${result.unit_count ?? cartTotals.units} unidad(es)${parts.length ? ` · ${parts.join(' + ')}` : ''}.`);
      toast('Compra completada.', 'success');
      try {
        window.dispatchEvent(new Event('muzic:notifications-refresh'));
        window.dispatchEvent(new Event('ciszu:notifications-refresh'));
      } catch { /* sin window */ }
      announceItemsGranted(cartEntries.flatMap((entry) => (
        entry.package
          ? entry.package.components.map((component) => ({
              id: component.id,
              slug: component.slug,
              name: component.name,
              description: component.description,
              category: component.category,
              rarity: component.rarity,
              asset_key: component.asset_key,
              metadata: component.metadata ?? null,
              quantity: 1,
            }))
          : [{
              id: entry.item.id,
              slug: entry.item.slug,
              name: entry.item.name,
              description: entry.item.description,
              category: entry.item.category,
              rarity: entry.item.rarity,
              asset_key: entry.item.asset_key,
              metadata: entry.item.metadata ?? null,
              quantity: entry.line.quantity,
            }]
      )));
      setCartOpen(false);
      // Refrescos en segundo plano para no retrasar la confirmación visual.
      if (Number(result.total_coins ?? 0) > 0 || result.currency === 'COINS' || result.currency === 'MIXED') void seasonCtx.refresh();
      void refreshWallet();
      void clearShopCart().catch(() => undefined);
      void load();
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
      } else if (err.message === 'already_owned' || err.message === 'package_partial') {
        toast('Algún artículo ya está en tu inventario; actualizamos el carrito.', 'error');
        await load();
      } else if (err.message === 'item_not_available' || err.message === 'package_not_found' || err.message === 'item_not_found') {
        toast('Un artículo del carrito ya no está disponible; actualizamos el carrito.', 'error');
        await load();
      } else {
        setError('No se pudo completar la compra.');
      }
    } finally {
      checkoutLockRef.current = false;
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

  const viewPackageInStore = (pkg: SkinPackage) => {
    setCartOpen(false);
    setListsKind(null);
    setSelectedItem(null);
    setTab(pkg.seasonal ? 'seasonal' : 'cosmetics');
    setOpenPackageSlug(null);
    window.setTimeout(() => {
      setOpenPackageSlug(pkg.slug);
      document.querySelector(`[data-skin-package="${pkg.slug}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 30);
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

  // ── Filtros, orden, agrupación y paginación ──────────────────────────────
  useEffect(() => {
    setCategoryFilter([]);
    setRarityFilter([]);
    setPageByGroup({});
  }, [tab]);

  useEffect(() => {
    setPageByGroup({});
  }, [query, categoryFilter, rarityFilter, sortBy, groupBy]);

  const baseItems = useMemo<ShopItem[]>(() => {
    if (tab === 'cosmetics') return items.filter((item) => item.category !== 'booster' && item.category !== 'character_skin' && !item.seasonal);
    if (tab === 'seasonal') return items.filter((item) => item.seasonal);
    if (tab === 'boosters') return items.filter((item) => item.category === 'booster');
    return [];
  }, [items, tab]);

  const categoryOptions = useMemo(() => {
    if (tab === 'boosters') {
      const present = new Set(baseItems.map((item) => boosterTypeOf(item)));
      const ordered = BOOSTER_TYPE_ORDER.filter((type) => present.has(type));
      for (const type of Array.from(present)) {
        if (!ordered.includes(type as (typeof BOOSTER_TYPE_ORDER)[number])) ordered.push(type as (typeof BOOSTER_TYPE_ORDER)[number]);
      }
      return ordered.map((type) => {
        const meta = BOOSTER_TYPE_META[type] ?? { label: type, color: '#fb923c' };
        return {
          id: type,
          label: meta.label,
          color: meta.color,
          icon: <BoosterTypeIcon type={type} size={13} />,
        };
      });
    }
    const present = new Set(baseItems.map((item) => item.category));
    return COSMETIC_CATEGORY_ORDER
      .filter((category) => present.has(category))
      .map((category) => {
        const meta = COSMETIC_CATEGORY_META[category] ?? { label: category, color: '#94a3b8' };
        return {
          id: category,
          label: meta.label,
          color: meta.color,
          icon: <CategoryIcon category={category} size={13} />,
        };
      });
  }, [baseItems, tab]);

  const rarityOptions = useMemo(
    () => RARITY_ORDER.map((rarity) => {
      const meta = COSMETIC_RARITY_META[rarity];
      return {
        id: rarity,
        label: meta.label,
        color: meta.color,
        icon: <RarityIcon rarity={rarity} size={13} />,
      };
    }),
    [],
  );

  const filteredItems = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = baseItems.filter((item) => {
      const matchesCategory = categoryFilter.length === 0 || (
        tab === 'boosters'
          ? categoryFilter.includes(boosterTypeOf(item))
          : categoryFilter.includes(item.category)
      );
      if (!matchesCategory) return false;
      if (rarityFilter.length > 0 && !rarityFilter.includes(item.rarity)) return false;
      if (!needle) return true;
      const categoryMeta = COSMETIC_CATEGORY_META[item.category] ?? { label: item.category };
      const rarityMeta = COSMETIC_RARITY_META[item.rarity] ?? { label: item.rarity };
      const boosterMeta = BOOSTER_TYPE_META[boosterTypeOf(item)];
      const haystack = [
        item.name,
        item.description,
        item.slug,
        item.asset_key,
        item.category,
        categoryMeta.label,
        rarityMeta.label,
        boosterMeta?.label ?? '',
        item.publisher?.name ?? '',
        item.author?.name ?? '',
      ].join(' ').toLowerCase();
      return haystack.includes(needle);
    });
    const weight = (rarity: string) => COSMETIC_RARITY_META[rarity]?.weight ?? 0;
    const priceOf = (item: ShopItem) => Number(item.effective_price_points ?? item.price_points ?? 0);
    return [...filtered].sort((a, b) => {
      if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
      if (sortBy === 'name-desc') return b.name.localeCompare(a.name);
      if (sortBy === 'rarity-desc') return weight(b.rarity) - weight(a.rarity) || a.name.localeCompare(b.name);
      if (sortBy === 'rarity-asc') return weight(a.rarity) - weight(b.rarity) || a.name.localeCompare(b.name);
      if (sortBy === 'price-desc') return priceOf(b) - priceOf(a) || a.name.localeCompare(b.name);
      if (sortBy === 'price-asc') return priceOf(a) - priceOf(b) || a.name.localeCompare(b.name);
      if (sortBy === 'acquired-desc') {
        const da = Date.parse(String((a as unknown as { created_at?: string }).created_at ?? '')) || 0;
        const db = Date.parse(String((b as unknown as { created_at?: string }).created_at ?? '')) || 0;
        return db - da || a.name.localeCompare(b.name);
      }
      if (tab === 'boosters') {
        const order = BOOSTER_TYPE_ORDER.indexOf(boosterTypeOf(a) as (typeof BOOSTER_TYPE_ORDER)[number]) - BOOSTER_TYPE_ORDER.indexOf(boosterTypeOf(b) as (typeof BOOSTER_TYPE_ORDER)[number]);
        return order || priceOf(a) - priceOf(b) || a.name.localeCompare(b.name);
      }
      const order = COSMETIC_CATEGORY_ORDER.indexOf(a.category as (typeof COSMETIC_CATEGORY_ORDER)[number]) - COSMETIC_CATEGORY_ORDER.indexOf(b.category as (typeof COSMETIC_CATEGORY_ORDER)[number]);
      return order || weight(b.rarity) - weight(a.rarity) || a.name.localeCompare(b.name);
    });
  }, [baseItems, categoryFilter, query, rarityFilter, sortBy, tab]);

  const hasActiveFilters = Boolean(query.trim()) || categoryFilter.length > 0 || rarityFilter.length > 0 || sortBy !== 'category' || groupBy !== 'type';
  const clearFilters = () => {
    setQuery('');
    setCategoryFilter([]);
    setRarityFilter([]);
    setSortBy('category');
    setGroupBy('type');
  };

  const groupMetaFor = useCallback((key: string) => {
    if (groupBy === 'rarity') {
      const meta = COSMETIC_RARITY_META[key] ?? { label: key, color: '#94a3b8' };
      return { label: meta.label, color: meta.color, icon: <RarityIcon rarity={key} size={14} /> };
    }
    if (tab === 'boosters') {
      const meta = BOOSTER_TYPE_META[key] ?? { label: key, color: '#fb923c' };
      return { label: meta.label, color: meta.color, icon: <BoosterTypeIcon type={key} size={14} /> };
    }
    const meta = COSMETIC_CATEGORY_META[key] ?? { label: key, color: '#94a3b8' };
    return { label: meta.label, color: meta.color, icon: <CategoryIcon category={key} size={14} /> };
  }, [groupBy, tab]);

  const trialItem = trialItemId
    ? items.find((item) => item.id === trialItemId)
      ?? skinPackages.flatMap((pkg) => pkg.components).find((component) => component.id === trialItemId)
      ?? null
    : null;

  if (!userId) {
    return (
      <div className="flex min-h-[20rem] flex-col items-center justify-center gap-4">
        <p className="text-[11px] font-black uppercase tracking-widest text-white/40">Inicia sesión para abrir la tienda.</p>
        <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/60">
          <ChevronLeftIcon size={12} />
          Volver
        </button>
      </div>
    );
  }

  const listItems = (kind: InteractionKind) => items.filter((item) => (
    kind === 'favorite' ? item.is_favorite : kind === 'save' ? item.is_saved : item.is_wished
  ));
  const listPackages = (kind: InteractionKind) => skinPackages.filter((pkg) => (
    kind === 'favorite' ? pkg.is_favorite : kind === 'save' ? pkg.is_saved : pkg.is_wished
  ));
  const listCounts = {
    favorite: items.filter((item) => item.is_favorite).length + skinPackages.filter((pkg) => pkg.is_favorite).length,
    save: items.filter((item) => item.is_saved).length + skinPackages.filter((pkg) => pkg.is_saved).length,
    wish: items.filter((item) => item.is_wished).length + skinPackages.filter((pkg) => pkg.is_wished).length,
  };

  const buySkinPackage = async (pkg: SkinPackage) => {
    if (purchaseLockRef.current) return;
    purchaseLockRef.current = true;
    setCheckoutBusy(true);
    setBusy(`package:${pkg.id}`);
    try {
      const result = await purchaseSkinPackage(pkg.id);
      setPaymentStatus(`${pkg.name} comprado: flecha y estela añadidas al inventario.`);
      toast(`${pkg.name} ✓`, 'success');
      try {
        window.dispatchEvent(new Event('muzic:notifications-refresh'));
        window.dispatchEvent(new Event('ciszu:notifications-refresh'));
      } catch { /* sin window */ }
      announceItemsGranted({
        name: pkg.name,
        slug: pkg.slug,
        description: pkg.description,
        category: 'bundle',
        rarity: pkg.rarity,
        asset_key: pkg.slug,
        quantity: 1,
      });
      requestEconomyRefresh();
      void load();
      void refreshWallet();
      void result;
    } catch (cause) {
      toast(cause instanceof Error && cause.message ? cause.message : 'No se pudo comprar el paquete.', 'error');
    } finally {
      purchaseLockRef.current = false;
      setCheckoutBusy(false);
      setBusy(null);
    }
  };

  const buySkinComponent = async (component: ShopItem) => {
    if (purchaseLockRef.current) return;
    purchaseLockRef.current = true;
    setCheckoutBusy(true);
    setBusy(component.id);
    try {
      await purchaseItem(component.id);
      setPaymentStatus(`${component.name} añadido a tu inventario.`);
      toast(`${component.name} ✓`, 'success');
      announceItemsGranted({
        id: component.id,
        slug: component.slug,
        name: component.name,
        description: component.description,
        category: component.category,
        rarity: component.rarity,
        asset_key: component.asset_key,
        metadata: component.metadata ?? null,
        quantity: 1,
      });
      requestEconomyRefresh();
      void load();
      void refreshWallet();
    } catch (cause) {
      toast(cause instanceof Error && cause.message ? cause.message : 'No se pudo comprar el artículo.', 'error');
    } finally {
      purchaseLockRef.current = false;
      setCheckoutBusy(false);
      setBusy(null);
    }
  };

  const equipSkinPackageAllLanes = async (pkg: SkinPackage) => {
    const { arrowAsset, tailAsset } = packageComponentKeys(pkg);
    const lane = { arrow: arrowAsset, tail: tailAsset, arrowPaletteId: null, tailPaletteId: null };
    const saved = await saveSkinStyle({ loadout: { lanes: [lane, lane, lane, lane] } });
    try { window.localStorage.setItem('muzic_arrow_skin', arrowAsset); } catch { /* noop */ }
    window.dispatchEvent(new CustomEvent('muzic-skin-style', { detail: saved }));
    window.dispatchEvent(new CustomEvent('muzic-arrow-skin', { detail: arrowAsset }));
    onEquipArrow(arrowAsset);
    setPaymentStatus(`${pkg.name} equipado en las 4 teclas.`);
    requestEconomyRefresh();
  };

  const renderCosmeticCard = (item: ShopItem, index = 0) => {
    const busyItem = busy === item.id || checkoutBusy;
    const disabledInteractions = interactionBusy !== null;
    const highlighted = highlightItemId === item.id;
    const categoryMeta = COSMETIC_CATEGORY_META[item.category] ?? { label: item.category, color: '#94a3b8' };
    const permanentOwned = Boolean(item.permanent_owned ?? (item.owned && !item.is_trial));
    const trialActive = Boolean(item.is_trial);
    const equippable = EQUIPPABLE_CATEGORIES.has(item.category);
    const previewable = !['booster', 'bundle'].includes(item.category);

    return (
      <article
        key={item.id}
        data-shop-item={item.id}
        className={`flex flex-col overflow-hidden rounded-2xl border bg-black/40 transition ${
          highlighted
            ? 'border-cyan-300/70 shadow-[0_0_35px_-8px_rgba(34,211,238,0.8)]'
            : trialActive
              ? 'border-cyan-300/35 shadow-[0_0_30px_-18px_rgba(34,211,238,0.8)]'
              : 'border-white/10 hover:border-white/25'
        }`}
        style={{ animation: `shopCardIn .32s ease-out ${Math.min(index * 0.025, 0.3)}s both` }}
      >
        <button type="button" onClick={() => setSelectedItem(item)} className="relative h-32 overflow-hidden border-b border-white/5 bg-gradient-to-br from-white/[0.05] via-transparent to-white/[0.02] text-left">
          <div className="absolute inset-0 opacity-60" style={{ background: `radial-gradient(circle at 70% 20%, ${categoryMeta.color}22, transparent 55%)` }} />
          <div className="relative h-full p-2">
            <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} />
          </div>
          <span
            className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest backdrop-blur-md"
            style={{ color: categoryMeta.color, borderColor: `${categoryMeta.color}66`, backgroundColor: `${categoryMeta.color}1a` }}
          >
            <CategoryIcon category={item.category} size={10} />
            {categoryMeta.label}
          </span>
          <div className="absolute right-2 top-2 flex flex-col items-end gap-1">
            <RarityBadge rarity={item.rarity} />
            {item.is_new && <span className="season-new-badge">{st('new')}</span>}
            {Boolean(item.trial_daily) && (
              <span className="rounded-full border border-cyan-300/50 bg-black/75 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200 backdrop-blur-md">
                Ticket de prueba hoy
              </span>
            )}
          </div>
          <div className="absolute bottom-2 left-2 right-2 flex flex-wrap items-center gap-1">
            {trialActive && item.trial_expires_at && <TrialCountdown expiresAt={item.trial_expires_at} />}
            {permanentOwned && (
              <span className="rounded-full border border-emerald-300/35 bg-black/70 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-300 backdrop-blur-md">
                En inventario{item.quantity && item.quantity > 1 ? ` x${item.quantity}` : ''}
              </span>
            )}
            {item.equippedSlot && (
              <span className="rounded-full border border-yellow-300/35 bg-black/70 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-yellow-200 backdrop-blur-md">
                Equipado
              </span>
            )}
            {item.is_stackable && (
              <span className="rounded-full border border-cyan-300/35 bg-black/70 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200 backdrop-blur-md">
                Acumulable
              </span>
            )}
          </div>
        </button>
        <div className="flex flex-1 flex-col p-3">
          <button type="button" onClick={() => setSelectedItem(item)} className="text-center">
            <h3 className="font-header text-base font-black leading-tight text-white transition hover:text-cyan-200">{item.name}</h3>
          </button>
          {showIds && <p className="mt-0.5 break-all text-center font-mono text-[7px] text-neon-cyan/60" title="ID del objeto">ID: {item.id}</p>}
          <p className="mt-1 text-center text-[9px] leading-relaxed text-white/45">{item.description}</p>
          <CreatorLine item={item} compact centered />
          <div className="mt-2 flex justify-center">
            <PriceDisplay item={item} season={seasonMeta} coinName={coinName} />
          </div>
          {item.limited_until && (
            <div className="mt-1.5 flex justify-center">
              <LimitedTimeTag until={item.limited_until} />
            </div>
          )}
          {trialActive && item.trial_expires_at && (
            <p className="mt-1.5 text-center text-[8px] font-black uppercase tracking-widest text-cyan-200">
              Objeto de prueba limitada
            </p>
          )}
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
            <InteractionButtons
              item={item}
              onToggle={(target, kind) => void toggleInteraction(target, kind)}
              disabled={disabledInteractions}
              compact
              centered
            />
            <ShopItemActionsMenu item={item} onInfo={() => setSelectedItem(item)} />
          </div>
          <div className="mt-auto pt-3">
            {permanentOwned && !item.is_stackable ? (
              equippable ? (
                <button
                  type="button"
                  disabled={busy !== null || Boolean(item.equippedSlot)}
                  onClick={() => void equip(item)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 py-2 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-cyan-300/45 hover:bg-cyan-300/10 disabled:cursor-default disabled:opacity-60"
                >
                  {busy === item.id ? 'Equipando…' : item.equippedSlot ? 'EQUIPADO' : 'EQUIPAR'}
                </button>
              ) : (
                <span className="block rounded-xl border border-white/10 bg-white/5 py-2 text-center text-[9px] font-black uppercase tracking-widest text-white/50">EN INVENTARIO</span>
              )
            ) : (
              <>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={busy !== null || checkoutBusy}
                    onClick={() => handleBuyClick(item)}
                    className="min-w-0 flex-1 rounded-xl border border-fuchsia-400/25 bg-gradient-to-r from-cyan-400/15 via-fuchsia-500/15 to-amber-300/10 py-2 text-[9px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-300/50 disabled:opacity-40"
                  >
                    {busyItem ? 'Comprando…' : prefs.auto_cart_pay ? 'COMPRAR' : 'AÑADIR AL CARRITO'}
                  </button>
                  {prefs.auto_cart_pay && (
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
                  )}
                </div>
                {trialActive && equippable && (
                  <button
                    type="button"
                    disabled={busy !== null || Boolean(item.equippedSlot)}
                    onClick={() => void equip(item)}
                    className="mt-1.5 w-full rounded-xl border border-cyan-300/35 bg-cyan-400/10 py-1.5 text-[8px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20 disabled:opacity-45"
                  >
                    {item.equippedSlot ? 'EQUIPADO EN PRUEBA' : 'EQUIPAR EN PRUEBA'}
                  </button>
                )}
                {previewable && !permanentOwned && (
                  <button
                    type="button"
                    disabled={busy !== null || checkoutBusy}
                    onClick={() => openTrial(item)}
                    className={`mt-1.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${
                      Number(item.trial_tickets ?? 0) > 0
                        ? 'border-cyan-300/45 bg-cyan-400/15 text-cyan-100 hover:bg-cyan-400/25'
                        : 'border-cyan-300/25 bg-cyan-400/[0.06] text-cyan-100/80 hover:border-cyan-300/45 hover:bg-cyan-400/10'
                    }`}
                  >
                    <PlayIcon size={11} />
                    {Number(item.trial_tickets ?? 0) > 0
                      ? `Probar · ${Number(item.trial_tickets)} ticket(s) · ${Number(item.trial_hours ?? 12)} h`
                      : 'Probar · vista previa'}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </article>
    );
  };

  const renderBoosterCard = (item: ShopItem, index = 0) => {
    const busyItem = busy === item.id || checkoutBusy;
    const highlighted = highlightItemId === item.id;
    const type = boosterTypeOf(item);
    const typeMeta = BOOSTER_TYPE_META[type] ?? BOOSTER_TYPE_META.booster;
    const categoryMeta = COSMETIC_CATEGORY_META.booster;
    const xp = isXpBooster(item);
    return (
      <article
        key={item.id}
        data-shop-item={item.id}
        className={`flex flex-col overflow-hidden rounded-2xl border transition ${highlighted ? 'border-cyan-300/70 shadow-[0_0_35px_-8px_rgba(34,211,238,0.8)]' : xp ? 'border-amber-300/25 bg-amber-400/[0.05]' : 'border-orange-400/25 bg-orange-500/[0.06]'}`}
        style={{ animation: `shopCardIn .32s ease-out ${Math.min(index * 0.025, 0.3)}s both` }}
      >
        <button type="button" onClick={() => setSelectedItem(item)} className="relative h-32 overflow-hidden border-b border-white/5 text-left">
          <div className="absolute inset-0 opacity-70" style={{ background: `radial-gradient(circle at 70% 20%, ${typeMeta.color}2e, transparent 55%)` }} />
          <div className="relative h-full p-2">
            <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} />
          </div>
          <span
            className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest backdrop-blur-md"
            style={{ color: typeMeta.color, borderColor: `${typeMeta.color}66`, backgroundColor: `${typeMeta.color}1a` }}
          >
            <BoosterTypeIcon type={type} size={11} /> {typeMeta.label}
          </span>
          <span className="absolute right-2 top-2">
            <RarityBadge rarity={item.rarity} />
          </span>
          {item.owned && (
            <span className="absolute bottom-2 right-2 rounded-full border border-emerald-300/30 bg-black/70 px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-emerald-300 backdrop-blur-md">
              En inventario: x{item.quantity ?? 1}
            </span>
          )}
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full border border-cyan-300/35 bg-black/70 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200 backdrop-blur-md">
            <CategoryIcon category="booster" size={9} /> Acumulable
          </span>
        </button>
        <div className="flex flex-1 flex-col p-3">
          <button type="button" onClick={() => setSelectedItem(item)} className="text-center">
            <h3 className="font-header text-base font-black leading-tight text-white transition hover:text-amber-100">{item.name}</h3>
          </button>
          {showIds && <p className="mt-0.5 break-all text-center font-mono text-[7px] text-neon-cyan/60" title="ID del objeto">ID: {item.id}</p>}
          <p className="mt-1 text-center text-[9px] leading-relaxed text-white/45">{item.description}</p>
          <CreatorLine item={item} compact centered />
          <div className="mt-2 flex justify-center">
            <PriceDisplay item={item} season={seasonMeta} coinName={coinName} />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
            <InteractionButtons item={item} onToggle={(target, kind) => void toggleInteraction(target, kind)} disabled={interactionBusy !== null} compact centered />
            <ShopItemActionsMenu item={item} onInfo={() => setSelectedItem(item)} />
          </div>
          <div className="mt-auto pt-3">
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={busy !== null || checkoutBusy}
                onClick={() => handleBuyClick(item)}
                className={`min-w-0 flex-1 rounded-xl border py-2 text-[9px] font-black uppercase tracking-widest transition disabled:opacity-40 ${xp ? 'border-amber-300/35 bg-amber-400/15 text-amber-100 hover:bg-amber-400/25' : 'border-orange-300/30 bg-orange-400/15 text-orange-100 hover:bg-orange-400/25'}`}
              >
                {busyItem ? 'Comprando…' : prefs.auto_cart_pay ? (item.owned ? 'Comprar más' : 'Comprar') : 'Añadir al carrito'}
              </button>
              {prefs.auto_cart_pay && (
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
              )}
            </div>
          </div>
        </div>
      </article>
    );
  };

  const renderCardForTab = (item: ShopItem, index: number) => {
    if (tab === 'boosters') return renderBoosterCard(item, index);
    if (tab === 'seasonal') {
      if (!seasonMeta) return null;
      return (
        <SeasonItemCard
          key={item.id}
          item={item}
          season={seasonMeta}
          autoCartPay={prefs.auto_cart_pay}
          busy={busy === item.id || busy === `trial:${item.id}` || checkoutBusy}
          onOpenInfo={setSelectedItem}
          onToggleInteraction={(target, kind) => void toggleInteraction(target, kind)}
          onBuy={(target, currencyValue) => {
            if (prefs.auto_cart_pay) handleBuyClick(target, currencyValue);
            else handleCartClick(target, currencyValue, true);
          }}
          onAddToCart={(target, currencyValue) => handleCartClick(target, currencyValue, true)}
          onEquip={(target) => void equip(target)}
          onTrial={openTrial}
          interactionBusy={interactionBusy !== null}
        />
      );
    }
    return renderCosmeticCard(item, index);
  };

  const renderGroupedList = () => {
    if (tab === 'seasonal' && !seasonMeta) {
      return <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-[10px] font-black uppercase tracking-widest text-white/35">Cargando temporada…</p>;
    }
    if (filteredItems.length === 0) {
      return (
        <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-[10px] font-black uppercase tracking-widest text-white/35">
          {baseItems.length === 0 ? 'No hay artículos disponibles en esta sección.' : 'No hay artículos con esos filtros.'}
        </p>
      );
    }
    if (groupBy === 'all') {
      const pageSize = 60;
      const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize));
      const page = Math.max(1, Math.min(pageCount, pageByGroup.all ?? 1));
      const slice = filteredItems.slice((page - 1) * pageSize, page * pageSize);
      return (
        <section className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {slice.map((item, index) => renderCardForTab(item, index))}
          </div>
          <Pagination
            page={page}
            pageCount={pageCount}
            onChange={(next) => setPageByGroup((previous) => ({ ...previous, all: next }))}
            label="Paginación de todos los artículos"
          />
        </section>
      );
    }
    const groups = new Map<string, ShopItem[]>();
    for (const item of filteredItems) {
      const key = groupBy === 'rarity'
        ? item.rarity
        : tab === 'boosters'
          ? boosterTypeOf(item)
          : item.category;
      const list = groups.get(key) ?? [];
      list.push(item);
      groups.set(key, list);
    }
    const orderedKeys = groupBy === 'rarity'
      ? [...RARITY_ORDER].filter((key) => groups.has(key))
      : tab === 'boosters'
        ? BOOSTER_TYPE_ORDER.filter((key) => groups.has(key))
        : COSMETIC_CATEGORY_ORDER.filter((key) => groups.has(key));
    const keys: string[] = [...orderedKeys];
    for (const key of groups.keys()) {
      if (!keys.includes(key)) keys.push(key);
    }
    return (
      <div className="space-y-6">
        {keys.filter((key) => groups.has(key)).map((key) => {
          const groupItems = groups.get(key) ?? [];
          const meta = groupMetaFor(key);
          const pageSize = 20;
          const pageCount = Math.max(1, Math.ceil(groupItems.length / pageSize));
          const page = Math.max(1, Math.min(pageCount, pageByGroup[key] ?? 1));
          const slice = groupItems.slice((page - 1) * pageSize, page * pageSize);
          return (
            <section key={key} data-shop-group={key} className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.2em]" style={{ borderColor: `${meta.color}55`, backgroundColor: `${meta.color}14`, color: meta.color }}>
                  {meta.icon}
                  {meta.label}
                  <span className="rounded-full bg-black/35 px-1.5 py-0.5 text-[7px] text-white/60">{groupItems.length}</span>
                </span>
                <span className="h-px flex-1 bg-gradient-to-r from-white/15 via-white/5 to-transparent" />
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {slice.map((item, index) => renderCardForTab(item, index))}
              </div>
              <Pagination
                page={page}
                pageCount={pageCount}
                onChange={(next) => setPageByGroup((previous) => ({ ...previous, [key]: next }))}
                compact
                label={`Paginación de ${meta.label}`}
              />
            </section>
          );
        })}
      </div>
    );
  };

  const tabButtons: Array<{ id: Tab; label: string; icon: ReactNode; badge?: ReactNode }> = [
    { id: 'cosmetics', label: 'Cosméticos', icon: <CategoryIcon category="arrow_skin" size={13} /> },
    { id: 'seasonal', label: 'Temporada', icon: seasonMeta ? <CurrencyIcon currency="COINS" season={seasonMeta} size={13} /> : <DiscountIcon size={13} />, badge: activeSeason?.isNew.store ? <span className="season-new-badge ml-1">{st('new')}</span> : null },
    { id: 'packages', label: 'Monedas', icon: <BeatzIcon size={14} /> },
    { id: 'boosters', label: 'Potenciadores', icon: <BoosterTypeIcon type="xp_booster" size={13} /> },
  ];

  return (
    <div className={`w-full max-w-6xl ${showStoreChip ? 'pb-28' : 'pb-10'}`}>
      <style>{`
        @keyframes shopCardIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      <AgeGateModal open={ageOpen} onClose={() => setAgeOpen(false)} onDeclared={() => { const pkg = packages.find((entry) => entry.id === pendingPackage); if (pkg) void buyPackage(pkg); }} />
      <ExpModal
        open={expOpen}
        onClose={() => setExpOpen(false)}
        name={appUser?.display_name}
        username={appUser?.username}
        level={profile?.level}
        xp={profile?.xp}
      />

      {/* Barra superior island sticky: todo en una fila. Los botones hacen scroll horizontal
          y el bloque de moneda/saldo queda fijo a la derecha (siempre visible). */}
      <div ref={topBarRef} className={`sticky z-40 ${showStoreChip ? 'mb-2' : 'mb-3'}`} style={{ top: stickyTop }}>
        <div className="rounded-2xl border border-white/10 bg-[#070711]/92 p-0.5 shadow-[0_18px_50px_-24px_rgba(217,70,239,0.8)] backdrop-blur-xl">
          <div className={`flex items-center gap-1 px-2 ${showStoreChip ? 'py-1.5' : 'py-2'}`}>
            <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={onBack}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-2.5 text-[8px] font-black uppercase tracking-widest text-white/60 transition hover:border-white/25 hover:text-white ${showStoreChip ? 'h-8' : 'h-9'}`}
                title="Volver"
              >
                <ChevronLeftIcon size={12} /> Volver
              </button>
              <span className="mx-0.5 h-6 w-px shrink-0 bg-white/10" />
              {tabButtons.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setTab(entry.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-[8px] font-black uppercase tracking-widest transition ${showStoreChip ? 'h-8' : 'h-9'} ${
                    tab === entry.id
                      ? 'bg-gradient-to-r from-fuchsia-500/25 via-purple-500/20 to-yellow-400/15 text-yellow-200 ring-1 ring-yellow-300/30'
                      : 'text-white/45 hover:bg-white/5 hover:text-white/80'
                  }`}
                  title={entry.label}
                >
                  {entry.icon}
                  {entry.label}
                  {entry.badge}
                </button>
              ))}
              <span className="mx-0.5 h-6 w-px shrink-0 bg-white/10" />

              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className={`relative grid shrink-0 place-items-center rounded-xl border border-fuchsia-300/30 bg-fuchsia-400/15 text-fuchsia-100 transition hover:border-fuchsia-200 hover:bg-fuchsia-400/25 ${showStoreChip ? 'h-8 w-8' : 'h-9 w-9'}`}
                title="Abrir carrito"
                aria-label={`Abrir carrito (${cartEntries.length} artículos)`}
              >
                <CartIcon size={15} />
                {cartEntries.length > 0 && (
                  <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full border border-black bg-fuchsia-400 px-0.5 text-[7px] font-black leading-none text-black">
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
                  className={`relative grid shrink-0 place-items-center rounded-xl border transition ${showStoreChip ? 'h-8 w-8' : 'h-9 w-9'} ${
                    kind === 'favorite'
                      ? 'border-rose-300/25 bg-rose-400/10 text-rose-200 hover:bg-rose-400/20'
                      : kind === 'save'
                        ? 'border-amber-300/25 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20'
                        : 'border-violet-300/25 bg-violet-400/10 text-violet-200 hover:bg-violet-400/20'
                  }`}
                >
                  <HeaderListIcon kind={kind} />
                  {listCounts[kind] > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 grid min-h-3.5 min-w-3.5 place-items-center rounded-full border border-black bg-white px-0.5 text-[6px] font-black leading-none text-black">
                      {listCounts[kind] > 99 ? '99+' : listCounts[kind]}
                    </span>
                  )}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setQuickModal('convert')}
                title={`${st('conversion')} · Convertir monedas`}
                aria-label="Convertir monedas"
                className={`grid shrink-0 place-items-center rounded-xl border border-cyan-300/25 bg-cyan-400/10 text-cyan-200 transition hover:bg-cyan-400/20 ${showStoreChip ? 'h-8 w-8' : 'h-9 w-9'}`}
              >
                <ConvertIcon size={14} />
              </button>
              <button
                type="button"
                onClick={() => setQuickModal('gifts')}
                title="Regalos"
                aria-label="Abrir regalos"
                className={`grid shrink-0 place-items-center rounded-xl border border-pink-300/25 bg-pink-400/10 text-pink-200 transition hover:bg-pink-400/20 ${showStoreChip ? 'h-8 w-8' : 'h-9 w-9'}`}
              >
                <GiftIcon size={14} />
              </button>
              <Link
                href="/settings?tab=billing"
                title="Facturación"
                aria-label="Ir a facturación"
                className={`grid shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-white/60 transition hover:border-cyan-300/35 hover:text-cyan-200 ${showStoreChip ? 'h-8 w-8' : 'h-9 w-9'}`}
              >
                <BillingIcon size={14} />
              </Link>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 pl-1">
              <ShopOptionSelect<CurrencyCode>
                value={currency}
                onChange={changeCurrency}
                ariaLabel="Moneda"
                triggerClassName={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-black/40 px-2.5 text-[9px] font-black uppercase tracking-widest text-white/80 transition hover:border-white/25 ${showStoreChip ? 'h-8' : 'h-9'}`}
                options={CURRENCIES.map((item) => ({
                  value: item.code,
                  label: item.code,
                  hint: item.label,
                  icon: <FlagIcon code={currencyFlag(item.code)} className="h-3.5 w-5" />,
                }))}
              />
              {showStoreChip && (
                <>
                  <SeasonCurrencyCounter compact />
                  <BeatzCounter points={walletPoints} loading={walletPoints === null} showPlus size="sm" onPlusClick={() => setTab('packages')} />
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {error && <p className="mb-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-[10px] text-rose-200">{error}</p>}
      {paymentStatus && <p className="mb-2 rounded-xl border border-cyan-300/25 bg-cyan-400/10 px-3 py-2 text-[10px] text-cyan-200">{paymentStatus}</p>}

      {tab === 'seasonal' && seasonMeta && (
        <div className="mb-3">
          <SeasonInfoBanner season={seasonMeta} balance={seasonBalance} />
        </div>
      )}
      {tab === 'boosters' && (
        <div className="mb-3 rounded-2xl border border-amber-300/25 bg-gradient-to-r from-amber-400/10 via-black/40 to-orange-500/10 p-3.5">
          <p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.25em] text-amber-200">
            <BoosterTypeIcon type="xp_booster" size={14} /> Potenciadores acumulables
          </p>
          <p className="mt-1 text-[10px] leading-relaxed text-white/50">
            Compra en la cantidad que quieras y actívalos cuando los necesites. Incluye el Ticket Deseado (24 h de prueba del artículo deseado que elijas) y el Ticket de Prueba para ampliar pruebas limitadas.
          </p>
        </div>
      )}

      {tab !== 'packages' && (
        <div
          className={`sticky z-30 space-y-2 rounded-2xl border border-white/10 bg-[#070711]/92 shadow-[0_18px_50px_-30px_rgba(34,211,238,0.45)] backdrop-blur-xl ${showStoreChip ? 'mb-2 p-2' : 'mb-3 p-3'}`}
          style={{ top: stickyTop + topBarHeight + (showStoreChip ? 4 : 8) }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35">
                <SearchIcon size={14} />
              </span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={`Buscar en ${tab === 'boosters' ? 'potenciadores' : tab === 'seasonal' ? 'temporada' : 'cosméticos'}…`}
                aria-label="Buscar artículos"
                className="h-10 w-full rounded-xl border border-white/10 bg-black/45 pl-9 pr-3 text-[11px] font-bold text-white outline-none placeholder:text-white/25 focus:border-cyan-300/60"
              />
            </div>
            <ShopMultiFilterDropdown
              label={tab === 'boosters' ? 'Tipo' : 'Categoría'}
              allLabel="Todos"
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={categoryOptions}
            />
            <ShopMultiFilterDropdown
              label="Rareza"
              allLabel="Todas"
              value={rarityFilter}
              onChange={setRarityFilter}
              options={rarityOptions}
            />
            <ShopSortDropdown value={sortBy} onChange={setSortBy} />
            <ShopGroupDropdown value={groupBy} onChange={setGroupBy} />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 text-[9px] font-black uppercase tracking-widest text-rose-200 transition hover:bg-rose-400/20"
              >
                <ClearIcon size={12} /> Limpiar filtros
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] font-black uppercase tracking-widest text-white/35">
            <span>
              Mostrando {filteredItems.length} de {baseItems.length} · {groupBy === 'all' ? 'todos los artículos' : groupBy === 'rarity' ? 'agrupado por rareza' : 'agrupado por tipo'}
            </span>
            <span className="hidden sm:inline text-white/25">Máximo 20 por sección · 60 en Todo</span>
          </div>
        </div>
      )}

      {tab === 'packages' && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {packages.filter((pkg) => pkg.kind !== 'season_coins').map((pkg) => {
              const baseCents = pkg.base_price_cents ?? pkg.price_cents;
              const effectiveCents = pkg.effective_price_cents ?? pkg.price_cents;
              const hasDiscount = effectiveCents < baseCents && pkg.discount;
              const badgeLabel = pkg.badge ?? 'Beatz';
              return (
                <div key={pkg.id} className="relative">
                <button type="button" disabled={!flags.crypto || busy !== null} onClick={() => void buyPackage(pkg)} className="w-full rounded-2xl border border-white/10 bg-black/40 p-4 text-left transition hover:border-fuchsia-400/40 disabled:opacity-50">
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
                  {showIds && <p className="break-all font-mono text-[7px] text-neon-cyan/60" title="ID del paquete">ID: {pkg.id}</p>}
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
                    <p className="mt-1 inline-flex items-center gap-1 text-[8px] leading-relaxed text-emerald-300/70">
                      <DiscountIcon size={10} /> -{pkg.discount.percent}% · {pkg.discount.state_label ?? pkg.discount.state}: {pkg.discount.reason}
                    </p>
                  )}
                  {!flags.crypto && <p className="mt-2 text-[8px] uppercase tracking-widest text-white/30">Cripto desactivado</p>}
                </button>
                <button type="button" onClick={() => void copyId(pkg.id)} className="absolute bottom-2 right-2 rounded-lg border border-white/10 bg-black/70 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/55 transition hover:text-white">
                  Copiar ID
                </button>
                </div>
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
                    <div key={pkg.id} className="relative">
                    <button
                      type="button"
                      disabled={!flags.crypto || busy !== null}
                      onClick={() => void buyPackage(pkg)}
                      className="w-full rounded-2xl border border-white/10 bg-black/40 p-4 text-left transition hover:border-cyan-300/40 disabled:opacity-50"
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
                      {showIds && <p className="break-all font-mono text-[7px] text-neon-cyan/60" title="ID del paquete">ID: {pkg.id}</p>}
                      <p className="text-[10px] text-white/40">
                        {hasDiscount ? (
                          <>
                            <span className="line-through opacity-60">{displayPrice(baseCents / 100)}</span>{' '}
                            <span className="font-bold text-emerald-300">{displayPrice(effectiveCents / 100)}</span>
                          </>
                        ) : displayPrice(effectiveCents / 100)}
                      </p>
                      {hasDiscount && pkg.discount && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[8px] leading-relaxed text-emerald-300/70">
                          <DiscountIcon size={10} /> -{pkg.discount.percent}% · {pkg.discount.state_label ?? pkg.discount.state}: {pkg.discount.reason}
                        </p>
                      )}
                      {!flags.crypto && <p className="mt-2 text-[8px] uppercase tracking-widest text-white/30">Cripto desactivado</p>}
                    </button>
                    <button type="button" onClick={() => void copyId(pkg.id)} className="absolute bottom-2 right-2 rounded-lg border border-white/10 bg-black/70 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/55 transition hover:text-white">
                      Copiar ID
                    </button>
                    </div>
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

      {(tab === 'cosmetics' || tab === 'seasonal') && (
        <div className="mb-6">
          <SkinPackagesStore
            packages={skinPackages}
            seasonMonth={activeSeason?.month ?? (new Date().getUTCMonth() + 1)}
            mode={tab === 'seasonal' ? 'seasonal' : 'cosmetics'}
            query={query}
            busy={busy !== null || checkoutBusy}
            initialSlug={openPackageSlug}
            autoCartPay={prefs.auto_cart_pay}
            interactionBusy={interactionBusy !== null}
            onBuyPackage={buySkinPackage}
            onBuyMissing={buySkinComponent}
            onEquipAll={equipSkinPackageAllLanes}
            onAddPackageToCart={addPackageToCart}
            onAddItemToCart={(item, openCart) => handleCartClick(item, 'BEATZ', openCart)}
            onTogglePackageInteraction={(pkg, kind) => togglePackageInteraction(pkg, kind)}
            onToggleItemInteraction={(item, kind) => toggleInteraction(item, kind)}
            onPreviewItem={(item) => openTrial(item)}
          />
        </div>
      )}

      {(tab === 'cosmetics' || tab === 'seasonal' || tab === 'boosters') && renderGroupedList()}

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
        season={seasonMeta}
        selectedForWish={selectedForWish}
        onToggleSelect={toggleSelectWish}
        onSelectAll={selectAllWish}
        onAddWishes={() => void addSelectedToWishes()}
        onAddSaves={() => void addSelectedToSaves()}
        onRemoveSelected={removeSelectedFromCart}
        onTogglePref={togglePref}
        onQuantity={updateCartQuantity}
        onRemove={removeCartEntry}
        onCurrencyChange={changeCartCurrency}
        onViewItem={viewItemInStore}
        onViewPackage={viewPackageInStore}
        onCheckout={() => void checkoutCart()}
        busy={checkoutBusy}
      />

      {quickModal === 'convert' && (
        <ShopModalShell onClose={() => setQuickModal(null)} maxWidth="max-w-4xl" ariaLabel="Convertir monedas" zIndex={340}>
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">Acción rápida</p>
              <h3 className="mt-1 font-header text-2xl font-black uppercase italic text-white">Convertir monedas</h3>
            </div>
            <button type="button" onClick={() => setQuickModal(null)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar">✕</button>
          </div>
          <SeasonConvertSection />
        </ShopModalShell>
      )}

      {quickModal === 'gifts' && (
        <ShopModalShell onClose={() => setQuickModal(null)} maxWidth="max-w-xl" ariaLabel="Regalos" zIndex={340}>
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.3em] text-pink-300">Acción rápida</p>
              <h3 className="mt-1 font-header text-2xl font-black uppercase italic text-white">Regalos</h3>
            </div>
            <button type="button" onClick={() => setQuickModal(null)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar">✕</button>
          </div>
          <div className="space-y-3 rounded-2xl border border-white/10 bg-black/40 p-4">
            <p className="inline-flex items-center gap-2 text-[8px] font-black uppercase tracking-widest text-pink-300">
              <GiftIcon size={13} /> Regalar Beatz
            </p>
            <p className="text-[10px] text-white/35">El emisor y el receptor deben ser mayores de 18 años y tener email verificado.</p>
            <input value={giftUser} onChange={(event) => setGiftUser(event.target.value)} placeholder="Usuario destino" className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] text-white outline-none placeholder:text-white/20" />
            <input value={giftAmount} onChange={(event) => setGiftAmount(event.target.value)} type="number" min="1" placeholder="Beatz" className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] text-white outline-none placeholder:text-white/20" />
            <input value={giftMessage} onChange={(event) => setGiftMessage(event.target.value)} maxLength={200} placeholder="Mensaje opcional" className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] text-white outline-none placeholder:text-white/20" />
            <button type="button" disabled={busy !== null || !giftUser || Number(giftAmount) < 1} onClick={() => void handleGift()} className="w-full rounded-xl border border-pink-300/40 bg-pink-500/25 py-2.5 text-[9px] font-black uppercase tracking-widest text-pink-50 transition hover:bg-pink-500/35 disabled:opacity-40">
              {busy === 'gift' ? 'Enviando…' : 'Enviar regalo'}
            </button>
          </div>
        </ShopModalShell>
      )}

      {quantityState && (
        <QuantityModal
          item={quantityState.item}
          mode={quantityState.mode}
          initialCurrency={quantityState.currency}
          balances={balances}
          coinName={coinName}
          season={seasonMeta}
          busy={purchaseBusy}
          error={purchaseError}
          onClose={() => { if (!purchaseLockRef.current) { setPurchaseError(''); setQuantityState(null); } }}
          onConfirm={handleQuantityConfirm}
          onInsufficient={openInsufficientForCurrency}
        />
      )}

      {insufficient && (
        <InsufficientModal
          needs={insufficient.needs}
          itemName={insufficient.itemName}
          coinName={coinName}
          season={seasonMeta}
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
            setQuickModal('convert');
          }}
        />
      )}

      {selectedItem && (
        <ItemDetailModal
          item={selectedItem}
          balances={balances}
          coinName={coinName}
          season={seasonMeta}
          autoCartPay={prefs.auto_cart_pay}
          busy={busy !== null || checkoutBusy || purchaseBusy}
          interactionBusy={interactionBusy !== null}
          onClose={() => { if (!purchaseLockRef.current) setSelectedItem(null); }}
          onBuy={(item, currencyValue) => {
            if (item.is_stackable) {
              setSelectedItem(null);
              return handleBuyClick(item, currencyValue);
            }
            return handleBuyClick(item, currencyValue);
          }}
          onAddToCart={(item, currencyValue) => {
            setSelectedItem(null);
            handleCartClick(item, currencyValue, true);
          }}
          onEquip={(item) => { setSelectedItem(null); void equip(item); }}
          onTrial={(item) => { setSelectedItem(null); openTrial(item); }}
          onToggleInteraction={(item, kind) => void toggleInteraction(item, kind)}
        />
      )}

      {trialItem && (
        <TrialPreviewModal
          item={trialItem}
          season={seasonMeta}
          tickets={Number(trialItem.trial_tickets ?? 0)}
          hours={Number(trialItem.trial_hours ?? 12)}
          trialExpiresAt={trialItem.is_trial ? trialItem.trial_expires_at ?? null : null}
          busy={busy === `trial:${trialItem.id}`}
          interactionBusy={interactionBusy !== null}
          onClaim={(tickets) => handleTrialClaim(trialItem, tickets)}
          onToggleInteraction={(target, kind) => void toggleInteraction(target, kind)}
          onOpenInfo={() => { setTrialItemId(null); setSelectedItem(trialItem); }}
          onClose={() => setTrialItemId(null)}
        />
      )}

      {listsKind && (
        <ListsModal
          kind={listsKind}
          items={listItems(listsKind)}
          packages={listPackages(listsKind)}
          season={seasonMeta}
          wishTicketId={prefs.wish_ticket_item_id ?? null}
          wishTicketCount={wishTicketCount}
          busy={busy === 'wish_ticket'}
          onClose={() => setListsKind(null)}
          onOpenItem={(item) => {
            setListsKind(null);
            viewItemInStore(item);
          }}
          onOpenPackage={(pkg) => {
            setListsKind(null);
            viewPackageInStore(pkg);
          }}
          onRemove={(item, kind) => void toggleInteraction(item, kind)}
          onRemovePackage={(pkg, kind) => void togglePackageInteraction(pkg, kind)}
          onSelectWishTicket={(item) => void handleSelectWishTicket(item)}
          onUseWishTicket={() => void activateWishTicket()}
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
            navigateInternal(target);
          }}
        />
      )}
    </div>
  );
}