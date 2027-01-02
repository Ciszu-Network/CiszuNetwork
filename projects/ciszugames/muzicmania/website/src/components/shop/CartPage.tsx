'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useToast } from '@ciszu/ui';
import { useAppStore } from '@/store/useAppStore';
import { usePageTitle } from '@/lib/usePageTitle';
import { useSeason } from '@/components/season/SeasonProvider';
import { useSeasonMeta } from './ShopUi';
import { useSeasonT } from '@/lib/seasonI18n';
import { localized } from '@/lib/seasons';
import { dispatchWalletUpdate, requestEconomyRefresh, useWalletBalance } from '@/lib/economy/useEconomy';
import { announceItemsGranted } from '@/lib/economy/itemGrantEvents';
import {
  checkoutShopCart,
  clearShopCart,
  fetchShopCart,
  fetchShopItems,
  fetchShopPreferences,
  fetchSkinPackages,
  saveShopCart,
  toggleShopInteraction,
  updateShopPreferences,
} from '@/lib/economy/client';
import type { ShopCartLine, ShopCurrency, ShopItem, ShopPreferences, SkinPackage } from '@/lib/economy/types';
import { packageAsShopItem } from '@/lib/skinPackages';
import CartDrawer, { type CartEntry } from './CartDrawer';
import { ConfirmModal, InsufficientModal, type InsufficientNeed } from './ShopModals';
import type { InteractionKind } from './ShopBits';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';

const DEFAULT_PREFS: ShopPreferences = {
  auto_cart_pay: true,
  cart_persist: true,
  show_favorites_public: true,
  show_saved_public: true,
  wish_ticket_item_id: null,
};

function cartLineKey(line: Pick<ShopCartLine, 'item_id' | 'currency'>) {
  return `${line.item_id}:${line.currency}`;
}
type InteractionFlagPatch = Pick<Partial<ShopItem>, 'favorite_count' | 'save_count' | 'wish_count' | 'is_favorite' | 'is_saved' | 'is_wished'>;

function ArrowLeftIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}
function BillingIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 4h16v16H4z" /><path d="M4 9h16M8 14h4M8 17h6" />
    </svg>
  );
}
function ShopIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h16l-1 12H5L4 8Z" /><path d="M8 8V6a4 4 0 0 1 8 0v2" />
    </svg>
  );
}
function LoginIcon({ size = 12 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 17l5-5-5-5M15 12H3M21 3v18" />
    </svg>
  );
}

export default function CartPage() {
  usePageTitle('CART');
  const router = useRouter();
  const { toast } = useToast();
  const { user, isHydrated } = useAppStore();
  const userId = user?.id ?? null;
  const seasonCtx = useSeason();
  const seasonMeta = useSeasonMeta();
  const { lang } = useSeasonT();
  const activeSeason = seasonCtx.data?.season;
  const coinName = activeSeason ? localized(activeSeason.currency.name, lang) : 'monedas de temporada';
  const seasonBalance = Number(seasonCtx.data?.viewer?.wallet?.balance ?? 0);
  const seasonWalletKnown = Boolean(seasonCtx.data?.viewer);
  const { points: walletPoints, refresh: refreshWallet } = useWalletBalance(userId);

  const [items, setItems] = useState<ShopItem[]>([]);
  const [skinPackages, setSkinPackages] = useState<SkinPackage[]>([]);
  const [prefs, setPrefs] = useState<ShopPreferences>(DEFAULT_PREFS);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [cart, setCart] = useState<ShopCartLine[]>([]);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const checkoutLockRef = useRef(false);
  const [interactionBusy, setInteractionBusy] = useState<string | null>(null);
  const [selectedForWish, setSelectedForWish] = useState<Set<string>>(new Set());
  const [insufficient, setInsufficient] = useState<{ needs: InsufficientNeed[]; itemName?: string } | null>(null);
  const [persistConfirmOpen, setPersistConfirmOpen] = useState(false);

  const balances = useMemo(
    () => ({ points: walletPoints, coins: seasonWalletKnown ? seasonBalance : null }),
    [seasonBalance, seasonWalletKnown, walletPoints],
  );

  const loadItems = useCallback(async () => {
    const [catalog, skinData] = await Promise.all([
      fetchShopItems(),
      fetchSkinPackages().catch(() => ({ packages: [] as SkinPackage[] })),
    ]);
    setItems(catalog.items);
    setSkinPackages(skinData.packages ?? []);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    let alive = true;
    setLoading(true);
    setError('');
    (async () => {
      if (!userId) {
        setPrefs(DEFAULT_PREFS);
        setPrefsLoaded(true);
        setCart([]);
        setCartLoaded(true);
        if (alive) setLoading(false);
        return;
      }
      try {
        const [loadedPrefs, catalog, skinData] = await Promise.all([
          fetchShopPreferences().catch(() => null),
          fetchShopItems(),
          fetchSkinPackages().catch(() => ({ packages: [] as SkinPackage[] })),
        ]);
        if (!alive) return;
        setItems(catalog.items);
        setSkinPackages(skinData.packages ?? []);
        const next = loadedPrefs ?? DEFAULT_PREFS;
        setPrefs(next);
        setPrefsLoaded(true);
        if (next.cart_persist) {
          const data = await fetchShopCart().catch(() => ({ items: [], persist: true }));
          if (!alive) return;
          setCart(Array.isArray(data.items) ? data.items : []);
        } else {
          setCart([]);
        }
        setCartLoaded(true);
      } catch {
        if (alive) setError('No se pudo cargar el carrito. Intenta recargar la página.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [isHydrated, userId]);

  useEffect(() => {
    if (!userId || !prefsLoaded || !cartLoaded || !prefs.cart_persist) return;
    const timer = setTimeout(() => {
      void saveShopCart(cart);
    }, 500);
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

  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const skinPackagesById = useMemo(() => new Map(skinPackages.map((pkg) => [pkg.id, pkg])), [skinPackages]);
  const packageComponentsById = useMemo(
    () => new Map(skinPackages.flatMap((pkg) => pkg.components.map((component) => [component.id, component] as const))),
    [skinPackages],
  );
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

  const updateItemFlags = useCallback((itemId: string, patch: InteractionFlagPatch) => {
    setItems((previous) => previous.map((item) => (item.id === itemId ? { ...item, ...patch } : item)));
    setSkinPackages((previous) => previous.map((pkg) => {
      const isPkg = pkg.id === itemId;
      const hasComponent = pkg.components.some((component) => component.id === itemId);
      if (!isPkg && !hasComponent) return pkg;
      return {
        ...(isPkg ? { ...pkg, ...patch } : pkg),
        ...(hasComponent
          ? { components: pkg.components.map((component) => (component.id === itemId ? { ...component, ...patch } : component)) }
          : {}),
      };
    }));
  }, []);

  const toggleInteraction = async (item: ShopItem, kind: InteractionKind) => {
    if (interactionBusy) return;
    if (kind === 'favorite' && !item.owned) {
      toast(
        item.is_favorite
          ? 'El favorito se conserva hasta que vuelvas a poseer el artículo.'
          : 'Solo puedes dar favorito a artículos que ya posees.',
        'error',
      );
      if (item.is_favorite) await loadItems().catch(() => undefined);
      return;
    }
    setInteractionBusy(`${item.id}:${kind}`);
    try {
      const res = await toggleShopInteraction(item.id, kind);
      updateItemFlags(item.id, {
        favorite_count: res.counts.favorite_count,
        save_count: res.counts.save_count,
        wish_count: res.counts.wish_count,
        ...(kind === 'favorite' ? { is_favorite: res.enabled } : {}),
        ...(kind === 'save' ? { is_saved: res.enabled } : {}),
        ...(kind === 'wish' ? { is_wished: res.enabled } : {}),
      });
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      toast(
        code === 'favorite_locked_until_owned'
          ? 'El favorito se conserva hasta que vuelvas a poseer el artículo.'
          : code === 'favorite_requires_ownership'
            ? 'Solo puedes dar favorito a artículos que ya posees.'
            : 'No se pudo guardar la interacción.',
        'error',
      );
      if (code === 'favorite_locked_until_owned' || code === 'favorite_requires_ownership') {
        await loadItems().catch(() => undefined);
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

  const isSelectableCartEntry = (entry: CartEntry) => {
    const permanentOwned = Boolean(entry.item.permanent_owned ?? (entry.item.owned && !entry.item.is_trial));
    return entry.item.is_stackable || !permanentOwned;
  };

  const toggleSelectWish = (entry: CartEntry) => {
    if (!isSelectableCartEntry(entry)) return;
    const key = cartLineKey(entry.line);
    setSelectedForWish((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllWish = () => {
    const eligible = cartEntries.filter(isSelectableCartEntry);
    setSelectedForWish((previous) => {
      const allSelected = eligible.length > 0 && eligible.every((entry) => previous.has(cartLineKey(entry.line)));
      if (allSelected) return new Set();
      return new Set(eligible.map((entry) => cartLineKey(entry.line)));
    });
  };

  const addSelectedToWishes = async () => {
    const selected = cartEntries.filter((entry) => {
      const permanentOwned = Boolean(entry.item.permanent_owned ?? (entry.item.owned && !entry.item.is_trial));
      return !permanentOwned && selectedForWish.has(cartLineKey(entry.line));
    });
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

  const addSelectedToSaves = async () => {
    const selected = cartEntries.filter((entry) => isSelectableCartEntry(entry) && selectedForWish.has(cartLineKey(entry.line)));
    if (selected.length === 0 || interactionBusy) return;
    setInteractionBusy('save-batch');
    let saved = 0;
    for (const entry of selected) {
      try {
        const res = await toggleShopInteraction(entry.item.id, 'save', true);
        saved += 1;
        updateItemFlags(entry.item.id, {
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
    if (cartEntries.length === 0 || checkoutBusy || checkoutLockRef.current) return;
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
      // Refrescos en segundo plano: la compra ya está confirmada y no bloquean la UI.
      if (Number(result.total_coins ?? 0) > 0 || result.currency === 'COINS' || result.currency === 'MIXED') void seasonCtx.refresh();
      void refreshWallet();
      void clearShopCart().catch(() => undefined);
      void loadItems().catch(() => undefined);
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
        await loadItems().catch(() => undefined);
      } else if (err.message === 'item_not_available' || err.message === 'package_not_found' || err.message === 'item_not_found') {
        toast('Un artículo del carrito ya no está disponible; actualizamos el carrito.', 'error');
        await loadItems().catch(() => undefined);
      } else {
        setError('No se pudo completar la compra.');
      }
    } finally {
      checkoutLockRef.current = false;
      setCheckoutBusy(false);
    }
  };

  const viewItem = (item: ShopItem) => {
    const directPackage = skinPackages.find((pkg) => pkg.id === item.id || pkg.slug === item.slug);
    if (directPackage) {
      router.push(`/shop?item=${encodeURIComponent(directPackage.slug)}`);
      return;
    }
    const ownerPackage = skinPackages.find((pkg) => pkg.components.some((component) => component.id === item.id || component.slug === item.slug));
    if (ownerPackage) {
      router.push(`/shop?item=${encodeURIComponent(ownerPackage.slug)}`);
      return;
    }
    router.push(`/shop?item=${encodeURIComponent(item.slug)}`);
  };

  if (!isHydrated || loading) {
    return (
      <div className="flex min-h-[24rem] items-center justify-center">
        <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/40">Cargando carrito…</p>
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-white/10 bg-white/[0.03] p-8 text-center">
        <p className="text-[9px] font-black uppercase tracking-[0.35em] text-fuchsia-300">Twangies · Cart</p>
        <h1 className="mt-2 font-header text-3xl font-black uppercase italic text-white">Inicia sesión</h1>
        <p className="mt-2 text-[11px] leading-relaxed text-white/50">
          El carrito de Twangies se guarda en tu cuenta para conservar los artículos y confirmar compras con tus Beatz y monedas de temporada.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link href="/login" className="inline-flex items-center gap-2 rounded-xl border border-fuchsia-300/40 bg-fuchsia-400/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-fuchsia-100 hover:bg-fuchsia-400/25">
            <LoginIcon size={12} /> Iniciar sesión
          </Link>
          <Link href="/shop" className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
            <ShopIcon size={12} /> Ver tienda
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-fuchsia-600/20 blur-[120px]" />

      <header className="relative mb-8 text-center">
        <p className="text-[10px] font-black uppercase tracking-[0.35em] text-fuchsia-300">Twangies · Carrito</p>
        <h1 className="mt-2 font-header text-4xl font-black uppercase italic tracking-tight text-white">Mi carrito</h1>
        <p className="mx-auto mt-3 max-w-2xl text-[12px] leading-relaxed text-white/50">
          Revisa tus artículos, cambia cantidades y moneda, guarda deseados y confirma la compra juntos. Los cambios de esta página se sincronizan con la tienda y Facturación.
        </p>
        <div className="relative z-10 mt-4 flex flex-wrap items-center justify-center gap-2">
          <Link href="/shop" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/70 transition hover:border-fuchsia-300/40 hover:text-white">
            <ArrowLeftIcon size={12} /> Seguir comprando
          </Link>
          <Link href="/settings?tab=billing" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/70 transition hover:border-cyan-300/40 hover:text-cyan-100">
            <BillingIcon size={12} /> Facturación
          </Link>
          {walletPoints !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-yellow-300/25 bg-yellow-300/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-yellow-100">
              <BeatzIcon size={12} /> Saldo: {walletPoints.toLocaleString('es-VE')} Beatz
            </span>
          )}
        </div>
      </header>

      {paymentStatus && (
        <div className="relative mx-auto mb-4 max-w-4xl rounded-2xl border border-emerald-400/35 bg-emerald-400/10 px-4 py-3 text-center text-[10px] font-black uppercase tracking-widest text-emerald-100">
          {paymentStatus}
        </div>
      )}
      {error && (
        <div className="relative mx-auto mb-4 max-w-4xl rounded-2xl border border-rose-400/35 bg-rose-400/10 px-4 py-3 text-center text-[10px] font-black uppercase tracking-widest text-rose-100">
          {error}
        </div>
      )}

      <div className="relative">
        <CartDrawer
          inline
          open
          onClose={() => router.push('/shop')}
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
          onViewItem={viewItem}
          onViewPackage={(pkg) => router.push(`/shop?item=${encodeURIComponent(pkg.slug)}`)}
          onCheckout={() => void checkoutCart()}
          busy={checkoutBusy}
        />
      </div>

      {insufficient && (
        <InsufficientModal
          needs={insufficient.needs}
          itemName={insufficient.itemName}
          coinName={coinName}
          season={seasonMeta}
          onClose={() => setInsufficient(null)}
          onBuyPackages={() => {
            setInsufficient(null);
            router.push('/shop');
          }}
          onConvert={() => {
            setInsufficient(null);
            router.push('/shop');
          }}
        />
      )}

      {persistConfirmOpen && (
        <ConfirmModal
          title="Desactivar la memoria del carrito"
          description="Tienes artículos pendientes en el carrito. Si desactivas la memoria del carrito, se perderán al salir o recargar la página. ¿Quieres desactivarla y vaciar el carrito ahora?"
          confirmLabel="Desactivar y vaciar"
          danger
          onClose={() => setPersistConfirmOpen(false)}
          onConfirm={() => {
            setPersistConfirmOpen(false);
            void confirmPersistOff();
          }}
        />
      )}
    </div>
  );
}
