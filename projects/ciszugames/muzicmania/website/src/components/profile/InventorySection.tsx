'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useToast, PromoCodeCard, HobbyGate, PROFILE_FRAMES, useOverlayPortalTarget, useDebugMode, BookPager } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { equipItem, unequipItem, updateStreakAction, activateXpBooster, fetchXpBoosterStatus, fetchShopPreferences, updateShopPreferences, fetchSkinPackages, fetchSkinStyle, saveSkinStyle, type XpBoosterStatus } from '@/lib/economy/client';
import { fetchShopInteractions, fetchShopItems, toggleShopInteraction } from '@/lib/economy/client';
import type { ShopItem, SkinPackage } from '@/lib/economy/types';
import SkinInventoryPanel from '@/components/inventory/SkinInventoryPanel';
import SkinPaletteStudio from '@/components/inventory/SkinPaletteStudio';
import SkinSetsPanel from '@/components/inventory/SkinSetsPanel';
import { InventoryIcon } from '@/components/inventory/InventoryIcons';
import {
  MAX_SKIN_SETS,
  defaultSkinLoadout,
  defaultSkinSet,
  maxSkinSets,
  sanitizeLoadout,
  sanitizePalettes,
  sanitizeSkinSets,
  type SkinLoadout,
  type SkinPalette,
  type SkinSet,
  type SkinSetPreferences,
} from '@/lib/skinPalettes';
import { usePremiumAccess } from '@/lib/premium/client';
import { freeSkinPackages } from '@/lib/skinPackages';
import { CreatorLine, InteractionButtons, PriceDisplay, RarityBadge, type InteractionKind } from '@/components/shop/ShopBits';
import { InventoryItemInfoModal } from '@/components/shop/ShopModals';
import {
  BoosterTypeIcon,
  CategoryIcon,
  CheckIcon,
  ClockIcon,
  EyeIcon,
  RarityIcon,
  ShopItemActionsMenu,
  ShopMultiFilterDropdown,
  ShopSortDropdown,
  TicketIcon,
  TrialCountdown,
  useSeasonMeta,
} from '@/components/shop/ShopUi';
import { boosterTypeOf } from '@/components/cosmetics/CosmeticVisual';
import { requestEconomyRefresh, useWalletBalance } from '@/lib/economy/useEconomy';
import { FREE_ARROW_SKINS, getSkinList } from '@/lib/arrowSkins';
import { FREE_PARTICLE_SKINS, getParticleSkinList } from '@/lib/particleSkins';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { CosmeticVisual, isXpBooster } from '@/components/cosmetics/CosmeticVisual';
import { useSeasonT } from '@/lib/seasonI18n';
import { isCreatedRecently, SEASON_NEW_WINDOWS } from '@/lib/seasons';
import { SeasonCurrencyCounter } from '@/components/season/SeasonUi';
import { useSeason } from '@/components/season/SeasonProvider';
import { InventoryValuePreviewModal, type InventoryValueRow, type InventoryValueTab } from '@/components/profile/InventoryValuePreviewModal';
import { DEFAULT_FRAME_ITEM, DEFAULT_LABEL_ITEM, isAnimatedCosmetic, isDefaultCosmetic, titleDefForItem } from '@/lib/cosmeticsCatalog';
import { PROFILE_COSMETIC_EVENT, emitProfileCosmetic, type ProfileCosmeticPatch } from '@/lib/profileCosmeticSync';
import { navigateInternal } from '@/lib/embedNav';

interface InventoryItem {
  item_id: string;
  equipped_slot?: string | null;
  acquired_via: string;
  acquired_at: string;
  quantity?: number;
  auto_use?: boolean;
  trial_expires_at?: string | null;
  synthetic?: boolean;
  item: {
    id: string;
    slug: string;
    name: string;
    description: string;
    category: string;
    rarity: string;
    price_points: number;
    asset_key: string;
    metadata?: Record<string, unknown> | null;
  };
}

const CATEGORY_ORDER = ['profile_frame', 'title', 'arrow_skin', 'tail_skin', 'particle_skin', 'profile_banner', 'bundle', 'booster'] as const;

const CATEGORY_META: Record<string, { label: string; color: string }> = {
  arrow_skin: { label: 'Arrow Skins', color: '#22d3ee' },
  tail_skin: { label: 'Estelas', color: '#2dd4bf' },
  particle_skin: { label: 'Partículas', color: '#a855f7' },
  character_skin: { label: 'Personajes', color: '#f472b6' },
  profile_banner: { label: 'Banners', color: '#60a5fa' },
  profile_frame: { label: 'Marcos', color: '#38bdf8' },
  title: { label: 'Skins de nombre', color: '#facc15' },
  bundle: { label: 'Bundles', color: '#34d399' },
  booster: { label: 'Potenciadores', color: '#fb923c' },
};

const RARITY_META: Record<string, { label: string; weight: number; color: string }> = {
  common: { label: 'Común', weight: 1, color: '#94a3b8' },
  rare: { label: 'Raro', weight: 2, color: '#38bdf8' },
  epic: { label: 'Épico', weight: 3, color: '#c084fc' },
  legendary: { label: 'Legendario', weight: 4, color: '#fbbf24' },
};

const INVENTORY_PAGE_SIZE = 9;

function ItemVisual({ entry, previewName }: { entry: InventoryItem; previewName?: string | null }) {
  return <CosmeticVisual item={entry.item} compact previewName={previewName} />;
}

interface StyleSnapshot {
  loadout: SkinLoadout;
  palettes: SkinPalette[];
  preferences: SkinSetPreferences;
}

function styleContentKey(input: { loadout: SkinLoadout; palettes: SkinPalette[] }): string {
  return JSON.stringify({
    loadout: sanitizeLoadout(input.loadout),
    palettes: sanitizePalettes(input.palettes),
  });
}

function setMatchesSnapshot(set: SkinSet, snapshot: StyleSnapshot): boolean {
  if (styleContentKey(set) !== styleContentKey(snapshot)) return false;
  if (set.preferences?.globalArrow && set.preferences.globalArrow !== snapshot.preferences.globalArrow) return false;
  if (set.preferences?.globalParticle && set.preferences.globalParticle !== snapshot.preferences.globalParticle) return false;
  return true;
}

function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function buildFreeItems(): InventoryItem[] {
  const entries: InventoryItem[] = [];
  const freeFrameBase = DEFAULT_FRAME_ITEM;
  entries.push({
    item_id: String(freeFrameBase.id),
    equipped_slot: null,
    acquired_via: 'default',
    acquired_at: '',
    synthetic: true,
    item: {
      id: String(freeFrameBase.id),
      slug: String(freeFrameBase.slug),
      name: String(freeFrameBase.name),
      description: String(freeFrameBase.description),
      category: 'profile_frame',
      rarity: 'common',
      price_points: 0,
      asset_key: String(freeFrameBase.asset_key),
      metadata: freeFrameBase.metadata ?? { default: true },
    },
  });
  entries.push({
    item_id: String(DEFAULT_LABEL_ITEM.id),
    equipped_slot: null,
    acquired_via: 'default',
    acquired_at: '',
    synthetic: true,
    item: {
      id: String(DEFAULT_LABEL_ITEM.id),
      slug: String(DEFAULT_LABEL_ITEM.slug),
      name: String(DEFAULT_LABEL_ITEM.name),
      description: String(DEFAULT_LABEL_ITEM.description),
      category: 'title',
      rarity: 'common',
      price_points: 0,
      asset_key: String(DEFAULT_LABEL_ITEM.asset_key),
      metadata: DEFAULT_LABEL_ITEM.metadata ?? { default: true },
    },
  });
  for (const skin of getSkinList()) {
    if (!FREE_ARROW_SKINS.has(skin.id)) continue;
    entries.push({
      item_id: `free-arrow-${skin.id}`,
      equipped_slot: null,
      acquired_via: skin.id === 'default' ? 'default' : 'free',
      acquired_at: '',
      synthetic: true,
      item: {
        id: `free-arrow-${skin.id}`,
        slug: `free_arrow_${skin.id}`,
        name: skin.id === 'default' ? 'Flecha clásica' : skin.name,
        description: skin.description,
        category: 'arrow_skin',
        rarity: 'common',
        price_points: 0,
        asset_key: skin.id,
        metadata: { free: true, default: skin.id === 'default' },
      },
    });
  }
  for (const skin of getParticleSkinList()) {
    if (!FREE_PARTICLE_SKINS.has(skin.id)) continue;
    entries.push({
      item_id: `free-particle-${skin.id}`,
      equipped_slot: null,
      acquired_via: skin.id === 'default' ? 'default' : 'free',
      acquired_at: '',
      synthetic: true,
      item: {
        id: `free-particle-${skin.id}`,
        slug: `free_particle_${skin.id}`,
        name: skin.id === 'default' ? 'Partículas clásicas' : `Partículas ${skin.name}`,
        description: skin.description,
        category: 'particle_skin',
        rarity: 'common',
        price_points: 0,
        asset_key: skin.id,
        metadata: { free: true, default: skin.id === 'default' },
      },
    });
  }
  // Marcos gratuitos heredados (siempre después del predeterminado blanco).
  for (const frame of PROFILE_FRAMES) {
    if (frame.premium || frame.id === 'default' || entries.some((entry) => entry.item.category === 'profile_frame' && entry.item.asset_key === frame.id)) continue;
    entries.push({
      item_id: `free-frame-${frame.id}`,
      equipped_slot: null,
      acquired_via: 'free',
      acquired_at: '',
      synthetic: true,
      item: {
        id: `free-frame-${frame.id}`,
        slug: `free_frame_${frame.id}`,
        name: frame.label,
        description: 'Marco gratuito incluido para todos.',
        category: 'profile_frame',
        rarity: 'common',
        price_points: 0,
        asset_key: frame.id,
        metadata: { free: true, frame_id: frame.id, colors: frame.colors ?? [], default: false },
      },
    });
  }
  return entries;
}

export default function InventorySection({
  userId,
  profileName,
  isOwnProfile,
  onEquipArrow,
  embedded = false,
  initialCategory,
  editable = false,
}: {
  userId: string;
  profileName?: string | null;
  isOwnProfile: boolean;
  onEquipArrow?: (assetKey: string) => void;
  /** Compatibilidad: el tab PROMO se muestra siempre en el inventario propio. */
  showPromo?: boolean;
  embedded?: boolean;
  /** Filtro de categoría con el que abre el inventario (p. ej. 'booster'). */
  initialCategory?: string | null;
  /** Solo la página /inventory permite editar; perfil y modal son espejo/preview. */
  editable?: boolean;
}) {
  const canEdit = editable && isOwnProfile;
  const { toast } = useToast();
  const { t: st } = useSeasonT();
  const debug = useDebugMode();
  const showIds = debug.features.showIds;
  const overlayPortalTarget = useOverlayPortalTarget();
  const { points: walletPoints } = useWalletBalance(isOwnProfile ? userId : null);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'items' | 'favorites' | 'saves' | 'wishes' | 'promo'>('items');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string[]>(() => (initialCategory ? [initialCategory] : []));
  const [rarityFilter, setRarityFilter] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState('category');
  const [pages, setPages] = useState<Record<string, number>>({});
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [localArrowSkin, setLocalArrowSkin] = useState('default');
  const [localParticleSkin, setLocalParticleSkin] = useState('default');
  const [profileCosmetics, setProfileCosmetics] = useState<{ profile_frame?: string | null; equipped_title?: string | null; label_skin?: string | null; label_skin_animated?: boolean }>({});
  const [xpBooster, setXpBooster] = useState<XpBoosterStatus | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);
  const [shopLists, setShopLists] = useState<{ favorites: string[]; saves: string[]; wishes: string[] }>({ favorites: [], saves: [], wishes: [] });
  const [interactionCounts, setInteractionCounts] = useState<Record<string, { favorite_count: number; save_count: number; wish_count: number }>>({});
  const [shopLoading, setShopLoading] = useState(false);
  const [interactionBusy, setInteractionBusy] = useState<Set<string>>(() => new Set());
  const interactionBusyRef = useRef<Set<string>>(new Set());
  const [infoItem, setInfoItem] = useState<ShopItem | null>(null);
  const [valuePreviewOpen, setValuePreviewOpen] = useState(false);
  const [valuePreviewTab, setValuePreviewTab] = useState<InventoryValueTab>('BEATZ');
  const [valuePreviewToRestore, setValuePreviewToRestore] = useState<InventoryValueTab | null>(null);
  const [wishTicketTarget, setWishTicketTarget] = useState<string | null>(null);
  const [skinPackages, setSkinPackages] = useState<SkinPackage[]>([]);
  const [skinPalettes, setSkinPalettes] = useState<SkinPalette[]>([]);
  const [skinLoadout, setSkinLoadout] = useState<SkinLoadout>(() => defaultSkinLoadout());
  const [skinStudio, setSkinStudio] = useState<{ kind: 'arrow' | 'tail' | 'particle'; assetKey: string } | null>(null);
  const [skinSets, setSkinSets] = useState<SkinSet[]>(() => [defaultSkinSet()]);
  const [activeSetId, setActiveSetId] = useState('default');
  const [skinPremiumFromServer, setSkinPremiumFromServer] = useState(false);
  const [setsSaving, setSetsSaving] = useState(false);
  const [styleHistory, setStyleHistory] = useState<StyleSnapshot[]>([]);
  const [styleFuture, setStyleFuture] = useState<StyleSnapshot[]>([]);
  const [pendingSetApply, setPendingSetApply] = useState<string | null>(null);
  const [skinStyleLoaded, setSkinStyleLoaded] = useState(false);
  const [runtimeEmbedded, setRuntimeEmbedded] = useState(embedded);
  const [stickyTop, setStickyTop] = useState(embedded ? 88 : 12);
  const stickyBarRef = useRef<HTMLDivElement | null>(null);
  const loadoutRef = useRef<SkinLoadout>(skinLoadout);
  const palettesRef = useRef<SkinPalette[]>(skinPalettes);
  const setsRef = useRef<SkinSet[]>(skinSets);
  const activeSetIdRef = useRef(activeSetId);
  const localArrowRef = useRef(localArrowSkin);
  const localParticleRef = useRef(localParticleSkin);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const fieldVersionRef = useRef({ palettes: 0, loadout: 0, sets: 0 });
  const { hasPremium } = usePremiumAccess();
  const premium = hasPremium || skinPremiumFromServer;
  const seasonMeta = useSeasonMeta();
  const setLoadoutState = useCallback((next: SkinLoadout) => {
    loadoutRef.current = next;
    setSkinLoadout(next);
  }, []);
  const setPalettesState = useCallback((next: SkinPalette[]) => {
    palettesRef.current = next;
    setSkinPalettes(next);
  }, []);
  const setSetsState = useCallback((next: SkinSet[]) => {
    setsRef.current = next;
    setSkinSets(next);
  }, []);
  const setActiveSetState = useCallback((next: string) => {
    activeSetIdRef.current = next;
    setActiveSetId(next);
    try { window.localStorage.setItem('muzic_active_skin_set', next); } catch { /* storage no disponible */ }
  }, []);
  const currentPreferences = useMemo<SkinSetPreferences>(() => ({
    globalArrow: localArrowSkin,
    globalParticle: localParticleSkin,
  }), [localArrowSkin, localParticleSkin]);
  const preferencesRef = useRef<SkinSetPreferences>(currentPreferences);
  useEffect(() => {
    preferencesRef.current = currentPreferences;
    localArrowRef.current = localArrowSkin;
    localParticleRef.current = localParticleSkin;
  }, [currentPreferences, localArrowSkin, localParticleSkin]);
  useEffect(() => {
    loadoutRef.current = skinLoadout;
    palettesRef.current = skinPalettes;
    setsRef.current = skinSets;
    activeSetIdRef.current = activeSetId;
  }, [skinLoadout, skinPalettes, skinSets, activeSetId]);
  const { data: seasonContext } = useSeason();
  const seasonBalance = isOwnProfile && seasonContext?.viewer
    ? Number(seasonContext.viewer.wallet?.balance ?? 0)
    : null;

  const loadXpBooster = useCallback(async () => {
    if (!isOwnProfile) return;
    try {
      setXpBooster(await fetchXpBoosterStatus());
    } catch {
      /* el estado del potenciador no bloquea el inventario */
    }
  }, [isOwnProfile]);

  useEffect(() => {
    if (initialCategory) setCategoryFilter([initialCategory]);
  }, [initialCategory]);

  useEffect(() => {
    void loadXpBooster();
    const timer = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [loadXpBooster]);

  useEffect(() => {
    try {
      setLocalArrowSkin(window.localStorage.getItem('muzic_arrow_skin') || 'default');
      setLocalParticleSkin(window.localStorage.getItem('muzic_particle_skin') || 'default');
    } catch {
      /* storage no disponible */
    }
    const onArrow = (event: Event) => {
      const key = (event as CustomEvent<string>).detail;
      if (typeof key === 'string' && key) setLocalArrowSkin(key);
    };
    const onParticle = (event: Event) => {
      const key = (event as CustomEvent<string>).detail;
      if (typeof key === 'string' && key) setLocalParticleSkin(key);
    };
    window.addEventListener('muzic-arrow-skin', onArrow as EventListener);
    window.addEventListener('muzic-particle-skin', onParticle as EventListener);
    return () => {
      window.removeEventListener('muzic-arrow-skin', onArrow as EventListener);
      window.removeEventListener('muzic-particle-skin', onParticle as EventListener);
    };
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/inventory/${userId}`, { cache: 'no-store' });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error('No se pudo cargar el inventario.');
      const inventory = (Array.isArray(data.inventory) ? data.inventory : []) as InventoryItem[];
      setItems(inventory);
      if (data.profile && typeof data.profile === 'object') {
        const p = data.profile as {
          profile_frame?: string | null; equipped_title?: string | null; label_skin?: string | null; label_skin_animated?: boolean;
          skin_palettes?: unknown; skin_loadout?: unknown; skin_sets?: unknown;
        };
        setProfileCosmetics({
          profile_frame: p.profile_frame ?? 'default',
          equipped_title: p.equipped_title ?? null,
          label_skin: p.label_skin ?? null,
          label_skin_animated: Boolean(p.label_skin_animated),
        });
        if (!isOwnProfile) {
          const visitorPalettes = sanitizePalettes(p.skin_palettes, { premium: false });
          const visitorLoadout = sanitizeLoadout(p.skin_loadout);
          const visitorSets = sanitizeSkinSets(p.skin_sets, { premium: false });
          setPalettesState(visitorPalettes);
          setLoadoutState(visitorLoadout);
          setSetsState(visitorSets);
          const firstSet = visitorSets.find((set) => set.id === 'default')?.id ?? visitorSets[0]?.id ?? 'default';
          setActiveSetState(firstSet);
          setSkinStyleLoaded(true);
        }
      }
      if (isOwnProfile) {
        const rows = inventory.filter((row) => !row.synthetic);
        const realArrow = rows.find((row) => row.item.category === 'arrow_skin' && row.equipped_slot)?.item.asset_key;
        const realParticle = rows.find((row) => row.item.category === 'particle_skin' && row.equipped_slot)?.item.asset_key;
        try {
          if (realArrow) {
            setLocalArrowSkin(realArrow);
            window.localStorage.setItem('muzic_arrow_skin', realArrow);
          } else {
            const saved = window.localStorage.getItem('muzic_arrow_skin') || 'default';
            if (!FREE_ARROW_SKINS.has(saved as never)) {
              setLocalArrowSkin('default');
              window.localStorage.setItem('muzic_arrow_skin', 'default');
            }
          }
          if (realParticle) {
            setLocalParticleSkin(realParticle);
            window.localStorage.setItem('muzic_particle_skin', realParticle);
          } else {
            const saved = window.localStorage.getItem('muzic_particle_skin') || 'default';
            if (!FREE_PARTICLE_SKINS.has(saved)) {
              setLocalParticleSkin('default');
              window.localStorage.setItem('muzic_particle_skin', 'default');
            }
          }
        } catch {
          /* storage no disponible */
        }
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo cargar el inventario.', 'error');
    } finally {
      setLoading(false);
    }
  }, [isOwnProfile, userId, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadShopState = useCallback(async () => {
    setShopLoading(true);
    try {
      const [catalog, loadedPrefs, skinPkgData] = await Promise.all([
        fetchShopItems(),
        fetchShopPreferences().catch(() => null),
        fetchSkinPackages().catch(() => ({ packages: [] as SkinPackage[] })),
      ]);
      const combinedPackages = [...(skinPkgData.packages ?? []), ...freeSkinPackages()];
      const catalogById = new Map<string, ShopItem>();
      for (const item of catalog.items) catalogById.set(item.id, item);
      for (const pkg of combinedPackages) {
        for (const component of pkg.components ?? []) {
          if (!catalogById.has(component.id)) catalogById.set(component.id, component);
        }
      }
      setShopItems(Array.from(catalogById.values()));
      setSkinPackages(combinedPackages);
      setWishTicketTarget(loadedPrefs?.wish_ticket_item_id ?? null);
      const itemIds = [
        ...catalog.items.map((item) => item.id),
        ...combinedPackages.flatMap((pkg) => (pkg.components ?? []).map((component) => component.id)),
      ];
      const packageIds = combinedPackages.map((pkg) => pkg.id);
      const lists = await fetchShopInteractions({ itemIds, packageIds }).catch(() => ({
        favorites: [] as string[],
        saves: [] as string[],
        wishes: [] as string[],
        counts: {} as Record<string, { favorite_count: number; save_count: number; wish_count: number }>,
      }));
      let localSynthetic: { favorites: string[]; saves: string[]; wishes: string[] } = { favorites: [], saves: [], wishes: [] };
      try {
        const raw = window.localStorage.getItem('muzic_free_interactions');
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<{ favorites: string[]; saves: string[]; wishes: string[] }>;
          localSynthetic = {
            favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
            saves: Array.isArray(parsed.saves) ? parsed.saves : [],
            wishes: Array.isArray(parsed.wishes) ? parsed.wishes : [],
          };
        }
      } catch { /* storage no disponible */ }
      const mergeUnique = (a: string[], b: string[]) => Array.from(new Set([...(a ?? []), ...(b ?? [])]));
      setShopLists({
        favorites: mergeUnique(lists.favorites ?? [], localSynthetic.favorites),
        saves: mergeUnique(lists.saves ?? [], localSynthetic.saves),
        wishes: mergeUnique(lists.wishes ?? [], localSynthetic.wishes),
      });
      setInteractionCounts(lists.counts ?? {});
    } catch {
      /* las listas sociales no bloquean el inventario */
    } finally {
      setShopLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadShopState();
  }, [loadShopState]);

  const loadSkinStyle = useCallback(async () => {
    if (!isOwnProfile) return;
    try {
      const style = await fetchSkinStyle();
      const palettes = sanitizePalettes(style.palettes);
      const loadout = sanitizeLoadout(style.loadout);
      const sets = sanitizeSkinSets(style.sets);
      setPalettesState(palettes);
      setLoadoutState(loadout);
      setSetsState(sets);
      if (style.premium !== undefined) setSkinPremiumFromServer(Boolean(style.premium));
      let storedActive = 'default';
      try {
        storedActive = window.localStorage.getItem('muzic_active_skin_set') || 'default';
      } catch { /* storage no disponible */ }
      if (!sets.some((set) => set.id === storedActive)) {
        storedActive = sets.some((set) => set.id === 'default') ? 'default' : (sets[0]?.id ?? 'default');
      }
      setActiveSetState(storedActive);
      setStyleHistory([]);
      setStyleFuture([]);
    } catch {
      /* el estilo de skins no bloquea el inventario */
    } finally {
      setSkinStyleLoaded(true);
    }
  }, [isOwnProfile, setLoadoutState, setPalettesState, setSetsState, setActiveSetState]);

  useEffect(() => {
    void loadSkinStyle();
  }, [loadSkinStyle]);

  const applyPreferences = useCallback((next: SkinSetPreferences) => {
    if (next.globalArrow && next.globalArrow !== localArrowRef.current) {
      localArrowRef.current = next.globalArrow;
      setLocalArrowSkin(next.globalArrow);
      try { window.localStorage.setItem('muzic_arrow_skin', next.globalArrow); } catch { /* storage no disponible */ }
      window.dispatchEvent(new CustomEvent('muzic-arrow-skin', { detail: next.globalArrow }));
      onEquipArrow?.(next.globalArrow);
    }
    if (next.globalParticle && next.globalParticle !== localParticleRef.current) {
      localParticleRef.current = next.globalParticle;
      setLocalParticleSkin(next.globalParticle);
      try { window.localStorage.setItem('muzic_particle_skin', next.globalParticle); } catch { /* storage no disponible */ }
      window.dispatchEvent(new CustomEvent('muzic-particle-skin', { detail: next.globalParticle }));
    }
  }, [onEquipArrow]);

  const currentPreferencesRef = preferencesRef;

  const pushHistory = useCallback((snapshot: StyleSnapshot) => {
    setStyleHistory((previous) => [...previous.slice(-29), snapshot]);
    setStyleFuture([]);
  }, []);

  const enqueueSave = useCallback((payload: { palettes?: SkinPalette[]; loadout?: SkinLoadout; sets?: SkinSet[] }) => {
    const versions = {
      palettes: payload.palettes ? fieldVersionRef.current.palettes + 1 : fieldVersionRef.current.palettes,
      loadout: payload.loadout ? fieldVersionRef.current.loadout + 1 : fieldVersionRef.current.loadout,
      sets: payload.sets ? fieldVersionRef.current.sets + 1 : fieldVersionRef.current.sets,
    };
    if (payload.palettes) fieldVersionRef.current.palettes = versions.palettes;
    if (payload.loadout) fieldVersionRef.current.loadout = versions.loadout;
    if (payload.sets) fieldVersionRef.current.sets = versions.sets;
    const run = async () => {
      try {
        const saved = await saveSkinStyle(payload);
        if (payload.palettes && versions.palettes === fieldVersionRef.current.palettes) {
          setPalettesState(sanitizePalettes(saved.palettes ?? payload.palettes));
        }
        if (payload.loadout && versions.loadout === fieldVersionRef.current.loadout) {
          setLoadoutState(sanitizeLoadout(saved.loadout ?? payload.loadout));
        }
        if (payload.sets && versions.sets === fieldVersionRef.current.sets) {
          setSetsState(sanitizeSkinSets(saved.sets ?? payload.sets));
        }
        if (saved.premium !== undefined) setSkinPremiumFromServer(Boolean(saved.premium));
        if (payload.loadout && versions.loadout === fieldVersionRef.current.loadout) {
          const nextLoadout = saved.loadout ?? payload.loadout;
          try { window.localStorage.setItem('muzic_arrow_skin', nextLoadout.lanes[0]?.arrow ?? 'default'); } catch { /* storage no disponible */ }
        }
        if (payload.loadout || payload.palettes) {
          window.dispatchEvent(new CustomEvent('muzic-skin-style', {
            detail: { ...saved, loadout: loadoutRef.current, palettes: palettesRef.current },
          }));
        }
      } catch (error) {
        toast(error instanceof Error ? error.message : 'No se pudo guardar el estilo de skins.', 'error');
        await loadSkinStyle();
        throw error;
      }
    };
    const task = saveQueueRef.current.then(run, run);
    saveQueueRef.current = task.catch(() => undefined);
    return task;
  }, [loadSkinStyle, setLoadoutState, setPalettesState, setSetsState, toast]);

  const commitStyle = useCallback((
    patch: { loadout?: SkinLoadout; palettes?: SkinPalette[]; preferences?: SkinSetPreferences },
    options: { history?: boolean } = {},
  ): Promise<void> => {
    const previous: StyleSnapshot = {
      loadout: loadoutRef.current,
      palettes: palettesRef.current,
      preferences: currentPreferencesRef.current,
    };
    const nextLoadout = patch.loadout ?? previous.loadout;
    const nextPalettes = patch.palettes ?? previous.palettes;
    const nextPreferences = patch.preferences ?? previous.preferences;
    if (options.history !== false) pushHistory(previous);
    if (patch.loadout) setLoadoutState(nextLoadout);
    if (patch.palettes) setPalettesState(nextPalettes);
    if (patch.preferences) {
      currentPreferencesRef.current = nextPreferences;
      applyPreferences(nextPreferences);
    }
    // Los cambios se guardan como estado de trabajo del estilo, pero NO
    // sobrescriben automáticamente el conjunto activo (incluido Default).
    // El usuario debe pulsar «Guardar» para fijarlos en su conjunto; así
    // «Aplicar»/«Descartar» pueden restaurar el último guardado real.
    const payload: { loadout?: SkinLoadout; palettes?: SkinPalette[] } = {};
    if (patch.loadout) payload.loadout = nextLoadout;
    if (patch.palettes) payload.palettes = nextPalettes;
    if (!payload.loadout && !payload.palettes) return Promise.resolve();
    return enqueueSave(payload);
  }, [applyPreferences, enqueueSave, pushHistory, setLoadoutState, setPalettesState]);

  const activeSet = useMemo(
    () => skinSets.find((set) => set.id === activeSetId) ?? skinSets[0] ?? null,
    [activeSetId, skinSets],
  );
  const activeSetDirty = useMemo(() => {
    if (!skinStyleLoaded || !activeSet) return false;
    return !setMatchesSnapshot(activeSet, {
      loadout: skinLoadout,
      palettes: skinPalettes,
      preferences: currentPreferences,
    });
  }, [activeSet, currentPreferences, skinLoadout, skinPalettes, skinStyleLoaded]);

  const snapshotFromCurrent = useCallback((): StyleSnapshot => ({
    loadout: loadoutRef.current,
    palettes: palettesRef.current,
    preferences: currentPreferencesRef.current,
  }), [currentPreferencesRef]);

  const performApplySet = useCallback((setId: string): Promise<void> => {
    const targetSet = setsRef.current.find((set) => set.id === setId);
    if (!targetSet) return Promise.resolve();
    const nextLoadout = sanitizeLoadout(targetSet.loadout);
    const nextPalettes = sanitizePalettes(targetSet.palettes);
    const previous = snapshotFromCurrent();
    const nextPreferences: SkinSetPreferences = {
      ...currentPreferencesRef.current,
      ...(targetSet.preferences?.globalArrow ? { globalArrow: targetSet.preferences.globalArrow } : {}),
      ...(targetSet.preferences?.globalParticle ? { globalParticle: targetSet.preferences.globalParticle } : {}),
    };
    pushHistory(previous);
    setActiveSetState(setId);
    setLoadoutState(nextLoadout);
    setPalettesState(nextPalettes);
    currentPreferencesRef.current = nextPreferences;
    applyPreferences(nextPreferences);
    return enqueueSave({ loadout: nextLoadout, palettes: nextPalettes });
  }, [applyPreferences, enqueueSave, pushHistory, setActiveSetState, setLoadoutState, setPalettesState, snapshotFromCurrent]);

  const saveActiveSet = useCallback((): Promise<void> => {
    const currentSet = setsRef.current.find((set) => set.id === activeSetIdRef.current) ?? setsRef.current[0];
    if (!currentSet) return Promise.resolve();
    const nowIso = new Date().toISOString();
    const snapshot = snapshotFromCurrent();
    const updated: SkinSet = {
      ...currentSet,
      loadout: snapshot.loadout,
      palettes: snapshot.palettes,
      preferences: snapshot.preferences,
      updatedAt: nowIso,
    };
    const nextSets = setsRef.current.map((set) => (set.id === currentSet.id ? updated : set));
    setSetsState(nextSets);
    setSetsSaving(true);
    return enqueueSave({ sets: nextSets }).finally(() => setSetsSaving(false));
  }, [enqueueSave, setSetsState, snapshotFromCurrent]);

  const createSetFromBase = useCallback((
    base: Partial<SkinSet> | null,
    options: { activate?: boolean; name?: string } = {},
  ): SkinSet | null => {
    const limit = maxSkinSets(premium);
    if (setsRef.current.length >= limit) {
      toast(
        premium
          ? 'Se alcanzó el tope técnico de conjuntos.'
          : `Límite de ${MAX_SKIN_SETS} conjuntos del plan gratuito. Hazte Premium o compra Twangies para desbloquear conjuntos ilimitados.`,
        'error',
      );
      return null;
    }
    const nowIso = new Date().toISOString();
    const current = snapshotFromCurrent();
    const id = `set-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const nextSet: SkinSet = {
      id,
      name: (options.name?.trim() || base?.name?.trim() || `Conjunto ${setsRef.current.length + 1}`).slice(0, 40),
      loadout: sanitizeLoadout(base?.loadout ?? current.loadout),
      palettes: sanitizePalettes(base?.palettes ?? current.palettes),
      preferences: base?.preferences ?? current.preferences,
      createdAt: base?.createdAt ?? nowIso,
      updatedAt: nowIso,
    };
    const nextSets = [...setsRef.current, nextSet];
    setSetsState(nextSets);
    if (options.activate) setActiveSetState(id);
    void enqueueSave({ sets: nextSets }).catch(() => undefined);
    return nextSet;
  }, [enqueueSave, premium, setActiveSetState, setSetsState, snapshotFromCurrent, toast]);

  const handleCreateSet = useCallback(() => {
    const created = createSetFromBase(null, { activate: true });
    if (created) toast(`Conjunto «${created.name}» creado.`, 'success');
  }, [createSetFromBase, toast]);

  const handleApplySetClick = useCallback((setId: string) => {
    const target = setsRef.current.find((set) => set.id === setId);
    if (!target) return;
    const sameAsActive = activeSetIdRef.current === setId;
    if (sameAsActive) {
      // Aplicar el conjunto activo siempre restablece al último guardado
      // (descarta los cambios sin guardar actuales).
      void performApplySet(setId).catch(() => undefined);
      return;
    }
    if (activeSetDirty) {
      setPendingSetApply(setId);
      return;
    }
    void performApplySet(setId).catch(() => undefined);
  }, [activeSetDirty, performApplySet]);

  const handleRenameSet = useCallback((setId: string, name: string) => {
    const trimmed = name.trim().slice(0, 40);
    if (!trimmed) return;
    const nextSets = setsRef.current.map((set) => (
      set.id === setId ? { ...set, name: trimmed, updatedAt: new Date().toISOString() } : set
    ));
    setSetsState(nextSets);
    void enqueueSave({ sets: nextSets }).catch(() => undefined);
  }, [enqueueSave, setSetsState]);

  const handleDeleteSet = useCallback((setId: string) => {
    if (setId === 'default') {
      toast('El conjunto Default no se puede eliminar; puedes renombrarlo.', 'error');
      return;
    }
    const nextSets = setsRef.current.filter((set) => set.id !== setId);
    setSetsState(nextSets);
    void enqueueSave({ sets: nextSets }).catch(() => undefined);
    if (activeSetIdRef.current === setId) {
      void performApplySet('default').catch(() => undefined);
    }
    toast('Conjunto eliminado.', 'success');
  }, [enqueueSave, performApplySet, setSetsState, toast]);

  const handleCloneSet = useCallback((set: SkinSet) => {
    const created = createSetFromBase(set, { name: `${set.name} (copia)` });
    if (created) toast(`Conjunto clonado como «${created.name}».`, 'success');
  }, [createSetFromBase, toast]);

  const handlePasteSet = useCallback((snapshot: SkinSet) => {
    const created = createSetFromBase(snapshot, { name: `${snapshot.name || 'Conjunto'} (pegado)` });
    if (created) toast(`Conjunto pegado como «${created.name}».`, 'success');
  }, [createSetFromBase, toast]);

  const handleSaveCurrentSet = useCallback(() => {
    void saveActiveSet()
      .then(() => toast('Conjunto guardado.', 'success'))
      .catch(() => undefined);
  }, [saveActiveSet, toast]);

  const handleConfirmPendingSave = useCallback(() => {
    const target = pendingSetApply;
    if (!target) return;
    setPendingSetApply(null);
    void (async () => {
      try {
        await saveActiveSet();
        await performApplySet(target);
      } catch {
        /* el error ya se notificó y se recargó el estilo */
      }
    })();
  }, [pendingSetApply, performApplySet, saveActiveSet]);

  const handleConfirmPendingDiscard = useCallback(() => {
    const target = pendingSetApply;
    if (!target) return;
    setPendingSetApply(null);
    void performApplySet(target).catch(() => undefined);
  }, [pendingSetApply, performApplySet]);

  const handleUndoStyle = useCallback(() => {
    if (styleHistory.length === 0) return;
    const previous = styleHistory[styleHistory.length - 1];
    const current = snapshotFromCurrent();
    setStyleHistory((history) => history.slice(0, -1));
    setStyleFuture((future) => [current, ...future].slice(0, 30));
    void commitStyle({
      loadout: previous.loadout,
      palettes: previous.palettes,
      preferences: previous.preferences,
    }, { history: false }).catch(() => undefined);
  }, [commitStyle, snapshotFromCurrent, styleHistory]);

  const handleRedoStyle = useCallback(() => {
    if (styleFuture.length === 0) return;
    const next = styleFuture[0];
    const current = snapshotFromCurrent();
    setStyleFuture((future) => future.slice(1));
    setStyleHistory((history) => [...history.slice(-29), current]);
    void commitStyle({
      loadout: next.loadout,
      palettes: next.palettes,
      preferences: next.preferences,
    }, { history: false }).catch(() => undefined);
  }, [commitStyle, snapshotFromCurrent, styleFuture]);

  const handleCancelStyleChanges = useCallback(() => {
    const targetSet = setsRef.current.find((set) => set.id === activeSetIdRef.current);
    if (!targetSet) return;
    void performApplySet(targetSet.id).catch(() => undefined);
  }, [performApplySet]);

  useEffect(() => {
    if (!activeSetDirty) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const onClickGuard = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (!target || typeof target.closest !== 'function') return;
      const link = target.closest('a[href]') as HTMLAnchorElement | null;
      const closeButton = target.closest('button[aria-label="Cerrar inventario"]');
      if (!link && !closeButton) return;
      if (link) {
        const href = link.getAttribute('href') ?? '';
        if (!href || href.startsWith('#') || link.getAttribute('target') === '_blank') return;
      }
      const proceed = window.confirm('Tienes cambios sin guardar en este conjunto. Si sales ahora, no se guardarán en el conjunto. ¿Continuar?');
      if (!proceed) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClickGuard, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClickGuard, true);
    };
  }, [activeSetDirty]);

  useEffect(() => {
    const check = () => {
      if (typeof document === 'undefined') return;
      const body = document.body;
      const flag = body.dataset.muzicEmbed === '1'
        || body.dataset.muzicPresentation === 'game'
        || body.dataset.muzicPresentation === 'launcher'
        || body.classList.contains('mobile-app-mode');
      setRuntimeEmbedded(flag);
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-muzic-embed', 'data-muzic-presentation'] });
    return () => observer.disconnect();
  }, []);

  const hideDuplicateHeader = embedded || runtimeEmbedded;

  useEffect(() => {
    const compute = () => {
      if (typeof window === 'undefined') return;
      const el = stickyBarRef.current;
      if (!el) return;
      let scrollParent: HTMLElement | null = null;
      let node: HTMLElement | null = el.parentElement;
      while (node) {
        const style = window.getComputedStyle(node);
        if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) {
          scrollParent = node;
          break;
        }
        node = node.parentElement;
      }
      if (!scrollParent) {
        setStickyTop(hideDuplicateHeader ? 16 : 12);
        return;
      }
      let headerHeight = 0;
      let current: HTMLElement | null = el;
      while (current && current !== scrollParent) {
        const parent: HTMLElement | null = current.parentElement;
        if (!parent) break;
        for (const sibling of Array.from(parent.children)) {
          if (sibling === current) break;
          if (!(sibling instanceof HTMLElement)) continue;
          const style = window.getComputedStyle(sibling);
          if (style.position === 'sticky' || style.position === 'fixed') {
            const topValue = parseFloat(style.top);
            const rect = sibling.getBoundingClientRect();
            if ((!Number.isFinite(topValue) || topValue <= 8) && rect.height > 0 && rect.height < 300) {
              headerHeight = Math.max(headerHeight, Math.round(rect.height));
            }
          }
        }
        if (parent === scrollParent) break;
        current = parent;
      }
      setStickyTop(headerHeight > 0 ? headerHeight + 8 : 16);
    };
    compute();
    const timer = window.setTimeout(compute, 250);
    window.addEventListener('resize', compute);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', compute);
    };
  }, [embedded, hideDuplicateHeader, loading, activeTab, skinSets.length]);


  // Si el perfil equipa un marco/título desde el modal de personalización,
  // recarga el inventario para reflejar el estado equipado sin recargar la página.
  useEffect(() => {
    const onCosmetic = (event: Event) => {
      const detail = (event as CustomEvent<ProfileCosmeticPatch>).detail;
      if (detail) {
        setProfileCosmetics((current) => ({
          ...current,
          ...(detail.profile_frame !== undefined ? { profile_frame: detail.profile_frame } : {}),
          ...(detail.equipped_title !== undefined ? { equipped_title: detail.equipped_title } : {}),
          ...(detail.label_skin !== undefined ? { label_skin: detail.label_skin } : {}),
          ...(detail.label_skin_animated !== undefined ? { label_skin_animated: detail.label_skin_animated } : {}),
        }));
      }
      void load();
    };
    window.addEventListener(PROFILE_COSMETIC_EVENT, onCosmetic as EventListener);
    return () => window.removeEventListener(PROFILE_COSMETIC_EVENT, onCosmetic as EventListener);
  }, [load]);

  const freeItems = useMemo(() => buildFreeItems(), []);

  const entries = useMemo(() => {
    const taken = new Set(
      items
        .filter((entry) => !entry.synthetic)
        .map((entry) => `${entry.item.category}:${entry.item.asset_key}`),
    );
    const synths = freeItems.filter((entry) => !taken.has(`${entry.item.category}:${entry.item.asset_key}`));
    // Los personajes están bloqueados durante la beta y el ticket de prueba
    // genérico (que elegía artículo) quedó retirado del flujo actual.
    return [...items, ...synths].filter((entry) => (
      entry.item.category !== 'character_skin'
      && !(entry.item.category === 'booster' && boosterTypeOf(entry.item) === 'trial_ticket')
    ));
  }, [items, freeItems]);

  const isEquipped = useCallback((entry: InventoryItem) => {
    const category = entry.item.category;
    const assetKey = entry.item.asset_key;
    if (category === 'arrow_skin') {
      if (isOwnProfile) {
        if (skinLoadout.lanes.some((lane) => lane.arrow === assetKey)) return true;
        return skinLoadout.lanes.every((lane) => lane.arrow === 'default') && localArrowSkin === assetKey;
      }
      if (entry.synthetic && assetKey === 'default') {
        const hasRealEquipped = items.some((row) => row.item.category === 'arrow_skin' && Boolean(row.equipped_slot));
        return !hasRealEquipped;
      }
    }
    if (category === 'tail_skin') {
      if (isOwnProfile) return skinLoadout.lanes.some((lane) => lane.tail === assetKey);
    }
    if (category === 'particle_skin') {
      if (isOwnProfile) {
        if (skinLoadout.lanes.some((lane) => (lane.particle ?? '') === assetKey)) return true;
        const anyExplicit = skinLoadout.lanes.some((lane) => Boolean(lane.particle));
        return !anyExplicit && localParticleSkin === assetKey;
      }
      if (entry.synthetic && assetKey === 'default') {
        const hasRealEquipped = items.some((row) => row.item.category === 'particle_skin' && Boolean(row.equipped_slot));
        return !hasRealEquipped;
      }
    }
    if (category === 'profile_frame') {
      const active = profileCosmetics.profile_frame || 'default';
      if (entry.synthetic) return active === assetKey;
      return Boolean(entry.equipped_slot) || active === assetKey;
    }
    if (category === 'title') {
      const activeTitle = profileCosmetics.equipped_title || '';
      const activeSkin = profileCosmetics.label_skin || '';
      if (entry.synthetic) {
        if (assetKey === 'default') return !activeTitle && !activeSkin;
        return false;
      }
      return Boolean(entry.equipped_slot) || activeTitle === assetKey;
    }
    if (entry.synthetic) return false;
    return Boolean(entry.equipped_slot);
  }, [isOwnProfile, items, localArrowSkin, localParticleSkin, profileCosmetics, skinLoadout]);

  const inventoryValue = useMemo(
    () =>
      items
        .filter((entry) => !entry.synthetic)
        .reduce((sum, entry) => sum + Number(entry.item.price_points ?? 0) * Math.max(1, Number(entry.quantity ?? 1)), 0),
    [items],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = entries.filter((entry) => {
      // En el inventario propio editable las flechas/estelas se muestran agrupadas como paquetes.
      if (canEdit && (entry.item.category === 'arrow_skin' || entry.item.category === 'tail_skin')) return false;
      if (categoryFilter.length > 0 && !categoryFilter.includes(entry.item.category)) return false;
      if (rarityFilter.length > 0 && !rarityFilter.includes(entry.item.rarity)) return false;
      if (!needle) return true;
      const haystack = [
        entry.item.name,
        entry.item.description,
        entry.item.slug,
        entry.item.asset_key,
        entry.item.category,
        CATEGORY_META[entry.item.category]?.label ?? '',
        RARITY_META[entry.item.rarity]?.label ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
    const byCategory = (a: InventoryItem, b: InventoryItem) =>
      CATEGORY_ORDER.indexOf(a.item.category as (typeof CATEGORY_ORDER)[number]) -
      CATEGORY_ORDER.indexOf(b.item.category as (typeof CATEGORY_ORDER)[number]);
    return [...list].sort((a, b) => {
      const defaultDelta = Number(isDefaultCosmetic(b.item)) - Number(isDefaultCosmetic(a.item));
      if (defaultDelta !== 0 && sortBy === 'category') return defaultDelta;
      if (sortBy === 'name-asc') return a.item.name.localeCompare(b.item.name);
      if (sortBy === 'name-desc') return b.item.name.localeCompare(a.item.name);
      if (sortBy === 'rarity-desc' || sortBy === 'rarity-asc') {
        const diff = (RARITY_META[a.item.rarity]?.weight ?? 0) - (RARITY_META[b.item.rarity]?.weight ?? 0);
        return sortBy === 'rarity-desc' ? -diff || a.item.name.localeCompare(b.item.name) : diff || a.item.name.localeCompare(b.item.name);
      }
      if (sortBy === 'price-desc') return b.item.price_points - a.item.price_points || a.item.name.localeCompare(b.item.name);
      if (sortBy === 'price-asc') return a.item.price_points - b.item.price_points || a.item.name.localeCompare(b.item.name);
      if (sortBy === 'acquired-desc') return (Date.parse(b.acquired_at) || 0) - (Date.parse(a.acquired_at) || 0);
      return defaultDelta || byCategory(a, b) || a.item.name.localeCompare(b.item.name);
    });
  }, [canEdit, entries, query, categoryFilter, rarityFilter, sortBy]);

  const grouped = useMemo(() => {
    if (query.trim() || categoryFilter.length > 0 || rarityFilter.length > 0 || sortBy !== 'category') return null;
    const defaults = filtered.filter((entry) => isDefaultCosmetic(entry.item));
    const map = new Map<string, InventoryItem[]>();
    for (const entry of filtered) {
      if (isDefaultCosmetic(entry.item)) continue;
      const list = map.get(entry.item.category) ?? [];
      list.push(entry);
      map.set(entry.item.category, list);
    }
    const groups: Array<{ category: string; items: InventoryItem[] }> = [];
    if (defaults.length > 0) groups.push({ category: 'default', items: defaults });
    for (const category of CATEGORY_ORDER) {
      const items = map.get(category) ?? [];
      if (items.length > 0) groups.push({ category, items });
    }
    return groups;
  }, [categoryFilter, filtered, query, rarityFilter, sortBy]);

  const shopItemsById = useMemo(() => new Map(shopItems.map((item) => [item.id, item])), [shopItems]);
  const listItemsFor = useCallback(
    (kind: 'favorites' | 'saves' | 'wishes') => {
      const needle = query.trim().toLowerCase();
      const base = (shopLists[kind] ?? [])
        .map((id) => shopItemsById.get(id))
        .filter((item): item is ShopItem => Boolean(item))
        .filter((item) => {
          if (categoryFilter.length > 0 && !categoryFilter.includes(item.category)) return false;
          if (rarityFilter.length > 0 && !rarityFilter.includes(item.rarity)) return false;
          if (!needle) return true;
          return [
            item.name,
            item.description,
            item.slug,
            item.asset_key,
            item.category,
            CATEGORY_META[item.category]?.label ?? '',
            RARITY_META[item.rarity]?.label ?? '',
            item.publisher?.name ?? '',
            item.author?.name ?? '',
          ]
            .join(' ')
            .toLowerCase()
            .includes(needle);
        });
      const categoryRank = (category: string) => {
        const idx = CATEGORY_ORDER.indexOf(category as (typeof CATEGORY_ORDER)[number]);
        return idx === -1 ? CATEGORY_ORDER.length : idx;
      };
      return [...base].sort((a, b) => {
        if (sortBy === 'name-asc') return a.name.localeCompare(b.name);
        if (sortBy === 'name-desc') return b.name.localeCompare(a.name);
        if (sortBy === 'rarity-desc' || sortBy === 'rarity-asc') {
          const diff = (RARITY_META[a.rarity]?.weight ?? 0) - (RARITY_META[b.rarity]?.weight ?? 0);
          return sortBy === 'rarity-desc' ? -diff || a.name.localeCompare(b.name) : diff || a.name.localeCompare(b.name);
        }
        if (sortBy === 'price-desc') return Number(b.price_points ?? 0) - Number(a.price_points ?? 0) || a.name.localeCompare(b.name);
        if (sortBy === 'price-asc') return Number(a.price_points ?? 0) - Number(b.price_points ?? 0) || a.name.localeCompare(b.name);
        return categoryRank(a.category) - categoryRank(b.category) || a.name.localeCompare(b.name);
      });
    },
    [categoryFilter, query, rarityFilter, shopItemsById, shopLists, sortBy],
  );

  const hasActiveFilters = Boolean(query.trim()) || categoryFilter.length > 0 || rarityFilter.length > 0 || sortBy !== 'category';
  const clearFilters = () => {
    setQuery('');
    setCategoryFilter([]);
    setRarityFilter([]);
    setSortBy('category');
  };

  const patchProfileCosmetics = async (patch: ProfileCosmeticPatch) => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error('Inicia sesión para guardar.');
    const response = await fetch('/api/profile/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(patch),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error ?? 'profile_update_failed');
    return body.profile ?? patch;
  };

  const applyEquippedLocally = (
    category: string,
    assetKey: string,
    result?: (Awaited<ReturnType<typeof equipItem>> & { label_skin?: string | null; label_skin_animated?: boolean }) | null,
    metadata?: Record<string, unknown> | null,
  ) => {
    if (category === 'arrow_skin') {
      try { window.localStorage.setItem('muzic_arrow_skin', assetKey); } catch { /* storage no disponible */ }
      setLocalArrowSkin(assetKey);
      window.dispatchEvent(new CustomEvent('muzic-arrow-skin', { detail: assetKey }));
      onEquipArrow?.(assetKey);
    } else if (category === 'particle_skin') {
      try { window.localStorage.setItem('muzic_particle_skin', assetKey); } catch { /* storage no disponible */ }
      setLocalParticleSkin(assetKey);
      window.dispatchEvent(new CustomEvent('muzic-particle-skin', { detail: assetKey }));
    } else if (category === 'profile_frame') {
      const frame = result?.profile_frame ?? (assetKey || 'default');
      setProfileCosmetics((current) => ({ ...current, profile_frame: frame }));
      emitProfileCosmetic({ profile_frame: frame }, userId);
    } else if (category === 'title') {
      const title = assetKey === 'default' ? null : (result?.equipped_title ?? assetKey);
      const animated = title ? Boolean(result?.label_skin_animated ?? metadata?.animated ?? titleDefForItem({ category, asset_key: assetKey, metadata })?.animated) : false;
      setProfileCosmetics((current) => ({ ...current, equipped_title: title, label_skin: null, label_skin_animated: animated }));
      emitProfileCosmetic({ equipped_title: title, label_skin: null, label_skin_animated: animated }, userId);
    }
  };

  const setDefault = async (category: string) => {
    if (!isOwnProfile) return;
    setBusy(`default:${category}`);
    try {
      const result = await unequipItem(category);
      if (category === 'arrow_skin') applyEquippedLocally(category, 'default', result);
      else if (category === 'particle_skin') applyEquippedLocally(category, 'default', result);
      else if (category === 'profile_frame') applyEquippedLocally(category, 'default', result);
      else if (category === 'title') applyEquippedLocally(category, 'default', result);
      toast('Predeterminado equipado.', 'success');
      await load();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo restablecer.';
      toast(message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const toggleLabelAnimation = async (entry: InventoryItem) => {
    if (!isOwnProfile || entry.item.category !== 'title') return;
    const next = !profileCosmetics.label_skin_animated;
    setBusy(`anim:${entry.item_id}`);
    try {
      await patchProfileCosmetics({ label_skin_animated: next });
      setProfileCosmetics((current) => ({ ...current, label_skin_animated: next }));
      emitProfileCosmetic({ label_skin_animated: next }, userId);
      toast(`Animación ${next ? 'activada' : 'desactivada'}.`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo cambiar la animación.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const equip = async (entry: InventoryItem) => {
    if (!isOwnProfile) return;
    const category = entry.item.category;
    const assetKey = entry.item.asset_key;
    setBusy(entry.item_id);
    try {
      let result: (Awaited<ReturnType<typeof equipItem>> & { label_skin?: string | null; label_skin_animated?: boolean }) | null = null;
      if (!entry.synthetic) {
        result = await equipItem(entry.item_id);
      } else if (category === 'arrow_skin' || category === 'particle_skin') {
        if (assetKey === 'default') result = await unequipItem(category);
      } else if (category === 'profile_frame') {
        if (assetKey === 'default') {
          result = await unequipItem(category);
        } else {
          const updated = await patchProfileCosmetics({ profile_frame: assetKey });
          result = { ok: true, category, asset_key: assetKey, profile_frame: String(updated.profile_frame ?? assetKey) };
        }
      } else if (category === 'title') {
        if (assetKey === 'default') result = await unequipItem(category);
      }
      applyEquippedLocally(category, assetKey, result, entry.item.metadata ?? null);
      toast(`${entry.item.name} equipado.`, 'success');
      if (!entry.synthetic) await load();
      else if (category === 'arrow_skin' || category === 'particle_skin' || category === 'profile_frame' || category === 'title') await load();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo equipar.';
      toast(message === 'not_owned' ? 'No posees ese objeto.' : message === 'not_equippable' ? 'Ese objeto no se puede equipar.' : message === 'frame_not_owned' ? 'Ese marco no está en tu inventario.' : message === 'title_not_owned' ? 'Esa skin de nombre no está en tu inventario.' : 'No se pudo equipar.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const consumeBooster = async (entry: InventoryItem) => {
    const kind = boosterTypeOf(entry.item);
    setBusy(entry.item_id);
    try {
      if (kind === 'wish_ticket') {
        const result = await activateXpBooster(entry.item.slug, wishTicketTarget ?? undefined);
        toast(
          result.item_name
            ? `Ticket Deseado usado: ${result.item_name} en prueba limitada por 24 h.`
            : 'Ticket Deseado usado: prueba limitada por 24 h.',
          'success',
        );
        if (wishTicketTarget) {
          await updateShopPreferences({ wish_ticket_item_id: null }).catch(() => null);
          setWishTicketTarget(null);
        }
        requestEconomyRefresh();
        await load();
        await loadShopState();
        return;
      }
      if (isXpBooster(entry.item)) {
        const result = await activateXpBooster(entry.item.slug);
        if (result.status) setXpBooster(result.status);
        const minutes = Number(entry.item.metadata?.duration_minutes ?? 0);
        const label = minutes >= 60 ? `${Math.round(minutes / 60)} h` : `${minutes} min`;
        toast(`${entry.item.name} activado: x2 EXP durante ${label}.`, 'success');
      } else {
        await updateStreakAction({ action: 'use_booster', slug: entry.item.slug });
        toast(`${entry.item.name} usado.`, 'success');
      }
      requestEconomyRefresh();
      await load();
    } catch (error) {
      const code = (error as Error & { code?: string }).code ?? '';
      const message = error instanceof Error ? error.message : '';
      toast(
        code === 'booster_not_owned' || message === 'booster_not_owned' ? 'No tienes ese potenciador en el inventario.'
          : code === 'no_wishes' ? 'Marca primero algún artículo como deseado.'
            : code === 'already_owned' ? 'Ya posees el artículo deseado.'
              : message === 'streak_not_frozen' ? 'Tu racha no está congelada.'
                : 'No se pudo usar el potenciador.',
        'error',
      );
    } finally {
      setBusy(null);
    }
  };

  const activateWishTicketFromList = async () => {
    const booster = items.find((entry) => entry.item.category === 'booster' && boosterTypeOf(entry.item) === 'wish_ticket' && (entry.quantity ?? 0) > 0);
    if (!booster || busy) return;
    setBusy(booster.item_id);
    try {
      const result = await activateXpBooster(booster.item.slug, wishTicketTarget ?? undefined);
      toast(
        result.item_name
          ? `Ticket Deseado usado: ${result.item_name} en prueba limitada por 24 h.`
          : 'Ticket Deseado usado: prueba limitada por 24 h.',
        'success',
      );
      if (wishTicketTarget) {
        await updateShopPreferences({ wish_ticket_item_id: null }).catch(() => null);
        setWishTicketTarget(null);
      }
      requestEconomyRefresh();
      await load();
      await loadShopState();
    } catch (error) {
      const code = (error as Error & { code?: string }).code ?? '';
      toast(
        code === 'booster_not_owned' ? 'No tienes Ticket Deseado en el inventario.'
          : code === 'no_wishes' ? 'Marca primero algún artículo como deseado.'
            : code === 'already_owned' ? 'Ya posees el artículo deseado.'
              : 'No se pudo usar el Ticket Deseado.',
        'error',
      );
    } finally {
      setBusy(null);
    }
  };

  const selectWishTicketTarget = async (item: ShopItem | null) => {
    try {
      const next = await updateShopPreferences({ wish_ticket_item_id: item?.id ?? null });
      setWishTicketTarget(next.wish_ticket_item_id ?? null);
      toast(item ? `${item.name} elegido como objetivo del Ticket Deseado.` : 'Objetivo eliminado.', 'success');
    } catch {
      toast('No se pudo guardar el objetivo.', 'error');
    }
  };


  const toggleAuto = async (entry: InventoryItem) => {
    const next = !entry.auto_use;
    setBusy(entry.item_id);
    try {
      await updateStreakAction({ action: 'set_auto_use', slug: entry.item.slug, enabled: next });
      toast(`${entry.item.name}: autouso ${next ? 'activado' : 'desactivado'}.`, 'success');
      requestEconomyRefresh();
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo cambiar el autouso.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const isInteractionBusy = useCallback((itemId: string, kind: InteractionKind) => (
    interactionBusy.has(`${itemId}:${kind}`)
  ), [interactionBusy]);

  const markInteractionBusy = (key: string, busy: boolean) => {
    if (busy) interactionBusyRef.current.add(key);
    else interactionBusyRef.current.delete(key);
    setInteractionBusy(() => new Set(interactionBusyRef.current));
  };

  const toggleItemList = async (item: ShopItem, kind: InteractionKind) => {
    const busyKey = `${item.id}:${kind}`;
    if (interactionBusyRef.current.has(busyKey)) return;
    const listKey = kind === 'favorite' ? 'favorites' : kind === 'save' ? 'saves' : 'wishes';
    const flagKey = kind === 'favorite' ? 'is_favorite' : kind === 'save' ? 'is_saved' : 'is_wished';
    const countKey = kind === 'favorite' ? 'favorite_count' : kind === 'save' ? 'save_count' : 'wish_count';
    const successMessage = (enabled: boolean) => (
      kind === 'favorite'
        ? (enabled ? 'Añadido a favoritos.' : 'Quitado de favoritos.')
        : kind === 'save'
          ? (enabled ? 'Guardado para después.' : 'Quitado de guardados.')
          : (enabled ? 'Añadido a deseados.' : 'Quitado de deseados.')
    );

    if (!/^[0-9a-f-]{36}$/i.test(item.id)) {
      const current = shopLists[listKey] ?? [];
      const enabled = !current.includes(item.id);
      const nextList = enabled ? [...current, item.id] : current.filter((id) => id !== item.id);
      const nextMap = { ...shopLists, [listKey]: nextList };
      setShopLists(nextMap);
      setInteractionCounts((counts) => ({
        ...counts,
        [item.id]: {
          favorite_count: nextMap.favorites.includes(item.id) ? 1 : 0,
          save_count: nextMap.saves.includes(item.id) ? 1 : 0,
          wish_count: nextMap.wishes.includes(item.id) ? 1 : 0,
        },
      }));
      try {
        window.localStorage.setItem('muzic_free_interactions', JSON.stringify({
          favorites: nextMap.favorites.filter((id) => !/^[0-9a-f-]{36}$/i.test(id)),
          saves: nextMap.saves.filter((id) => !/^[0-9a-f-]{36}$/i.test(id)),
          wishes: nextMap.wishes.filter((id) => !/^[0-9a-f-]{36}$/i.test(id)),
        }));
      } catch { /* storage no disponible */ }
      toast(successMessage(enabled), 'success');
      return;
    }
    if (kind === 'favorite' && !item.owned) {
      toast('Solo puedes dar favorito a artículos que ya posees.', 'error');
      return;
    }
    if (kind === 'wish' && item.owned) {
      toast('Este artículo ya está en tu inventario.', 'error');
      return;
    }

    const wasActive = (shopLists[listKey] ?? []).includes(item.id) || Boolean(item[flagKey]);
    const desired = !wasActive;
    const previousCounts = interactionCounts[item.id] ?? {
      favorite_count: Number(item.favorite_count ?? 0),
      save_count: Number(item.save_count ?? 0),
      wish_count: Number(item.wish_count ?? 0),
    };
    markInteractionBusy(busyKey, true);
    // Actualización optimista inmediata (por item+kind, sin bloquear otros).
    setShopLists((previous) => {
      const next = new Set(previous[listKey] ?? []);
      if (desired) next.add(item.id);
      else next.delete(item.id);
      return { ...previous, [listKey]: Array.from(next) };
    });
    setInteractionCounts((previous) => {
      const base = previous[item.id] ?? previousCounts;
      return {
        ...previous,
        [item.id]: {
          ...base,
          [countKey]: Math.max(0, Number(base[countKey] ?? 0) + (desired ? 1 : -1)),
        },
      };
    });
    setShopItems((previous) => {
      const apply = (entry: ShopItem): ShopItem => {
        const baseCounts = {
          favorite_count: Number(entry.favorite_count ?? previousCounts.favorite_count ?? 0),
          save_count: Number(entry.save_count ?? previousCounts.save_count ?? 0),
          wish_count: Number(entry.wish_count ?? previousCounts.wish_count ?? 0),
        };
        return {
          ...entry,
          ...baseCounts,
          [countKey]: Math.max(0, Number(baseCounts[countKey] ?? 0) + (desired ? 1 : -1)),
          [flagKey]: desired,
        };
      };
      if (previous.some((entry) => entry.id === item.id)) return previous.map((entry) => (entry.id === item.id ? apply(entry) : entry));
      return [...previous, apply({ ...item, owned: true })];
    });

    try {
      const res = await toggleShopInteraction(item.id, kind, desired);
      setInteractionCounts((previous) => ({
        ...previous,
        [item.id]: {
          ...(previous[item.id] ?? res.counts),
          [countKey]: res.counts[countKey],
        },
      }));
      setShopItems((previous) => previous.map((entry) => (
        entry.id === item.id
          ? {
              ...entry,
              [countKey]: res.counts[countKey],
              [flagKey]: res.enabled,
            }
          : entry
      )));
      setShopLists((previous) => {
        const next = new Set(previous[listKey] ?? []);
        if (res.enabled) next.add(item.id);
        else next.delete(item.id);
        return { ...previous, [listKey]: Array.from(next) };
      });
      toast(successMessage(res.enabled), 'success');
    } catch (cause) {
      // Rollback del estado optimista.
      setShopLists((previous) => {
        const next = new Set(previous[listKey] ?? []);
        if (wasActive) next.add(item.id);
        else next.delete(item.id);
        return { ...previous, [listKey]: Array.from(next) };
      });
      setInteractionCounts((previous) => ({
        ...previous,
        [item.id]: {
          ...(previous[item.id] ?? previousCounts),
          [countKey]: previousCounts[countKey],
        },
      }));
      setShopItems((previous) => previous.map((entry) => (
        entry.id === item.id
          ? {
              ...entry,
              [countKey]: previousCounts[countKey],
              [flagKey]: wasActive,
            }
          : entry
      )));
      const code = cause instanceof Error ? cause.message : '';
      toast(
        code === 'favorite_requires_ownership'
          ? 'Solo puedes dar favorito a artículos que ya posees.'
          : code === 'favorite_locked_until_owned'
            ? 'El favorito se conserva: vuelve a conseguir el artículo para poder quitarlo.'
            : code === 'wish_requires_not_owned'
              ? 'Este artículo ya está en tu inventario.'
              : 'No se pudo guardar la interacción.',
        'error',
      );
    } finally {
      markInteractionBusy(busyKey, false);
    }
  };

  const listLabels = {
    favorites: { title: 'Favoritos', empty: 'Todavía no marcaste favoritos.' },
    saves: { title: 'Guardados', empty: 'No tienes artículos guardados para después.' },
    wishes: { title: 'Deseados', empty: 'Tu lista de deseados está vacía.' },
  } as const;

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedEntries = entries.filter((entry) => selected.has(entry.item_id));
  const selectedBoosters = selectedEntries.filter((entry) => entry.item.category === 'booster' && !isXpBooster(entry.item) && ['protector', 'reactivator'].includes(boosterTypeOf(entry.item)));

  const bulkAutoUse = async (enabled: boolean) => {
    if (selectedBoosters.length === 0) return;
    setBusy('bulk-auto');
    try {
      for (const entry of selectedBoosters) {
        await updateStreakAction({ action: 'set_auto_use', slug: entry.item.slug, enabled });
      }
      toast(`Autouso ${enabled ? 'activado' : 'desactivado'} en ${selectedBoosters.length} potenciador(es).`, 'success');
      requestEconomyRefresh();
      await load();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo actualizar el autouso.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const toCatalogItem = useCallback((entry: InventoryItem): ShopItem => {
    const counts = interactionCounts[entry.item.id];
    const existing = shopItemsById.get(entry.item.id);
    return {
      ...(existing ?? {}),
      id: entry.item.id,
      slug: entry.item.slug,
      name: entry.item.name,
      description: entry.item.description,
      category: entry.item.category as ShopItem['category'],
      rarity: entry.item.rarity as ShopItem['rarity'],
      price_points: entry.item.price_points,
      asset_key: entry.item.asset_key,
      metadata: entry.item.metadata ?? null,
      owned: true,
      permanent_owned: entry.acquired_via !== 'limited_trial',
      is_trial: entry.acquired_via === 'limited_trial',
      trial_expires_at: entry.trial_expires_at ?? null,
      quantity: entry.quantity ?? 1,
      equippedSlot: entry.equipped_slot,
      is_favorite: shopLists.favorites.includes(entry.item.id),
      is_saved: shopLists.saves.includes(entry.item.id),
      is_wished: shopLists.wishes.includes(entry.item.id),
      favorite_count: counts?.favorite_count ?? 0,
      save_count: counts?.save_count ?? 0,
      wish_count: counts?.wish_count ?? 0,
    } as ShopItem;
  }, [interactionCounts, shopItemsById, shopLists.favorites, shopLists.saves, shopLists.wishes]);

  const resolveCatalogShopItem = useCallback((item: ShopItem): ShopItem => {
    const catalog = shopItemsById.get(item.id);
    const counts = interactionCounts[item.id];
    const base = catalog ? { ...catalog, ...item } : item;
    return {
      ...base,
      publisher: item.publisher ?? catalog?.publisher ?? null,
      author: item.author ?? catalog?.author ?? null,
      owned: true,
      permanent_owned: true,
      is_favorite: shopLists.favorites.includes(item.id),
      is_saved: shopLists.saves.includes(item.id),
      is_wished: shopLists.wishes.includes(item.id),
      favorite_count: counts?.favorite_count ?? base.favorite_count ?? 0,
      save_count: counts?.save_count ?? base.save_count ?? 0,
      wish_count: counts?.wish_count ?? base.wish_count ?? 0,
    };
  }, [interactionCounts, shopItemsById, shopLists.favorites, shopLists.saves, shopLists.wishes]);

  const wishTicketCount = useMemo(
    () => items
      .filter((entry) => entry.item.category === 'booster' && boosterTypeOf(entry.item) === 'wish_ticket')
      .reduce((sum, entry) => sum + Number(entry.quantity ?? 0), 0),
    [items],
  );

  const valueRows = useMemo<InventoryValueRow[]>(
    () => items
      .filter((entry) => !entry.synthetic)
      .map((entry) => {
        const catalogItem = toCatalogItem(entry);
        const catalog = shopItemsById.get(entry.item.id);
        const metadata = (entry.item.metadata ?? {}) as Record<string, unknown>;
        const quantity = Math.max(1, Number(entry.quantity ?? 1));
        const beatsUnit = Math.max(0, Number(entry.item.price_points ?? 0));
        const rawCoins = catalog?.price_coins ?? metadata.price_coins;
        const coinsUnit = Number(rawCoins) > 0 ? Number(rawCoins) : 0;
        const seasonal = Boolean(catalog?.seasonal ?? metadata.seasonal === true);
        return {
          key: entry.item_id,
          item: {
            ...catalogItem,
            seasonal,
            price_coins: coinsUnit > 0 ? coinsUnit : catalogItem.price_coins ?? null,
          },
          quantity,
          beatsUnit,
          beatsValue: beatsUnit * quantity,
          coinsUnit,
          coinsValue: coinsUnit * quantity,
          seasonal,
          equipped: isEquipped(entry),
        };
      }),
    [items, toCatalogItem, shopItemsById, isEquipped],
  );

  const openValuePreview = (tab: InventoryValueTab) => {
    setValuePreviewTab(tab);
    setValuePreviewToRestore(null);
    setValuePreviewOpen(true);
  };

  const openInfoFromValuePreview = (item: ShopItem) => {
    setValuePreviewToRestore(valuePreviewTab);
    setValuePreviewOpen(false);
    setInfoItem(item);
  };

  const closeInfoItem = () => {
    setInfoItem(null);
    if (valuePreviewToRestore) {
      setValuePreviewTab(valuePreviewToRestore);
      setValuePreviewToRestore(null);
      setValuePreviewOpen(true);
    }
  };


  const renderCard = (entry: InventoryItem, index: number) => {
    const equipped = isEquipped(entry);
    const categoryMeta = CATEGORY_META[entry.item.category] ?? { label: entry.item.category, color: '#94a3b8' };
    const checked = selected.has(entry.item_id);
    const isBooster = entry.item.category === 'booster';
    const boosterKind = isBooster ? boosterTypeOf(entry.item) : '';
    const xpBoosterItem = isBooster && isXpBooster(entry.item);
    const supportsAuto = isBooster && !xpBoosterItem && boosterKind !== 'wish_ticket';
    const trialActive = entry.acquired_via === 'limited_trial' && Boolean(entry.trial_expires_at);
    const catalogItem = toCatalogItem(entry);
    const isSynthetic = Boolean(entry.synthetic);
    const isDefaultItem = isDefaultCosmetic(entry.item);
    const isAnimatedItem = isAnimatedCosmetic(entry.item);
    const titleDef = titleDefForItem(entry.item);
    const isEarnedOnly = Boolean(titleDef?.earned || entry.item.metadata?.hidden_from_shop === true || entry.item.metadata?.earned === true);
    const xpBoosterActive = xpBoosterItem && Boolean(xpBooster?.active && xpBooster.until && Date.parse(xpBooster.until) > clock);
    const acquiredRecently = isCreatedRecently(entry.acquired_at, SEASON_NEW_WINDOWS.inventoryDays, clock);
    const boosterMinutes = Number(entry.item.metadata?.duration_minutes ?? 0);
    const boosterDuration = boosterMinutes >= 60 ? `${Math.round(boosterMinutes / 60)} h` : boosterMinutes > 0 ? `${boosterMinutes} min` : '';
    const viewerOwned = isSynthetic ? true : (isOwnProfile || Boolean(shopItemsById.get(entry.item.id)?.owned));
    const interactionItem = {
      ...catalogItem,
      owned: viewerOwned,
      permanent_owned: viewerOwned && entry.acquired_via !== 'limited_trial',
      is_favorite: shopLists.favorites.includes(entry.item.id),
      is_saved: shopLists.saves.includes(entry.item.id),
      is_wished: shopLists.wishes.includes(entry.item.id),
    };
    const interactionKinds: InteractionKind[] = viewerOwned ? ['favorite', 'save'] : ['save', 'wish'];
    return (
      <article
        key={entry.item_id}
        className={`relative flex flex-col overflow-hidden rounded-2xl border bg-black/35 transition ${
          equipped
            ? 'border-yellow-300/45 shadow-[0_0_34px_-18px_rgba(253,224,71,0.8)]'
            : checked
              ? 'border-neon-cyan/50 shadow-[0_0_30px_-18px_rgba(34,211,238,0.8)]'
              : 'border-white/10 hover:border-white/25'
        }`}
        style={{ animation: `inventoryCardIn .35s ease-out ${Math.min(index * 0.025, 0.3)}s both` }}
      >
        <div className="relative h-28 overflow-hidden border-b border-white/5 bg-gradient-to-br from-white/[0.05] via-transparent to-white/[0.02]">
          <div className="absolute inset-0 opacity-60" style={{ background: `radial-gradient(circle at 70% 20%, ${categoryMeta.color}22, transparent 55%)` }} />
          <div className="relative h-full p-2">
            <ItemVisual entry={entry} previewName={profileName} />
          </div>
          <span
            className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest backdrop-blur-md"
            style={{ color: categoryMeta.color, borderColor: `${categoryMeta.color}66`, backgroundColor: `${categoryMeta.color}1a` }}
          >
            {isBooster ? <BoosterTypeIcon type={boosterKind} size={10} /> : <CategoryIcon category={entry.item.category} size={10} />}
            {categoryMeta.label}
          </span>
          {trialActive && (
            <span className="absolute right-2 top-2 rounded-full border border-cyan-300/50 bg-black/75 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200 backdrop-blur-md">
              Prueba limitada
            </span>
          )}
          {isDefaultItem && (
            <span className="absolute bottom-2 left-2 rounded-full border border-white/35 bg-white/15 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white backdrop-blur-md">
              Default
            </span>
          )}
          {!isDefaultItem && isAnimatedItem && (
            <span className="absolute bottom-2 left-2 rounded-full border border-fuchsia-300/45 bg-fuchsia-400/20 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-fuchsia-100 backdrop-blur-md">
              Animado
            </span>
          )}
          {acquiredRecently && !isDefaultItem && (
            <span className="season-new-badge absolute bottom-2 right-2">{st('new')}</span>
          )}
          {canEdit && isBooster && (
            <button
              type="button"
              role="checkbox"
              aria-checked={checked}
              aria-label={`Seleccionar ${entry.item.name}`}
              onClick={() => toggleSelect(entry.item_id)}
              className={`absolute right-2 top-2 grid h-5 w-5 place-items-center rounded-md border transition ${
                checked ? 'border-neon-cyan bg-neon-cyan text-black' : 'border-white/25 bg-black/45 text-transparent hover:border-white/50'
              }`}
            >
              <svg viewBox="0 0 24 24" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            </button>
          )}
          {isBooster && (
            <span className="absolute bottom-2 right-2 rounded-full border border-orange-300/35 bg-black/70 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-orange-200 backdrop-blur-md">
              x{entry.quantity ?? 1}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col p-3">
          <div className="flex flex-col items-center gap-1">
            <h3 className="text-center font-header text-[13px] font-black uppercase italic leading-tight tracking-tight text-white">{entry.item.name}</h3>
            {showIds && (
              <p className="max-w-full break-all text-center font-mono text-[7px] text-neon-cyan/60" title="ID del objeto">ID: {entry.item.id}</p>
            )}
            <RarityBadge rarity={entry.item.rarity} />
          </div>
          {trialActive && entry.trial_expires_at && (
            <div className="mt-2 flex flex-col items-center gap-1 rounded-xl border border-cyan-300/25 bg-cyan-400/[0.06] px-2 py-1.5">
              <span className="inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest text-cyan-200">
                <ClockIcon size={10} /> Objeto de prueba limitada
              </span>
              <TrialCountdown expiresAt={entry.trial_expires_at} onExpire={() => void load()} />
            </div>
          )}
          <p className="mt-1 text-center line-clamp-2 text-[9px] leading-relaxed text-white/45">{entry.item.description || 'Objeto del inventario de MuzicMania.'}</p>
          {entry.item.category === 'title' && (
            <p className="mt-1 text-[7px] font-black uppercase tracking-widest text-white/30">
              {isDefaultItem ? 'Blanco normal · sin animación' : `${titleDef?.earned === 'streak' ? 'Recompensa de racha' : titleDef?.earned === 'staff' ? 'Rango staff' : 'Skin de nombre'}${isAnimatedItem ? ' · animado' : ' · estático'}`}
            </p>
          )}
          <div className="mt-2 text-center text-[8px] font-black uppercase tracking-widest text-white/35">
            {isDefaultItem ? 'Incluido para todos · Predeterminado' : isSynthetic ? 'Incluido gratis' : (
              <span className="inline-flex items-center gap-1">
                <BeatzIcon size={11} /> Valor del objeto: {Number(entry.item.price_points ?? 0).toLocaleString('es-VE')} Beatz
                {isEarnedOnly ? ' · No se vende' : ''}
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            <InteractionButtons
              item={interactionItem}
              kinds={interactionKinds}
              compact
              centered
              busyKinds={interactionKinds.filter((kind) => isInteractionBusy(entry.item.id, kind))}
              onToggle={(shopItem, kind) => void toggleItemList(shopItem, kind)}
            />
            <ShopItemActionsMenu item={catalogItem} onInfo={() => setInfoItem(catalogItem)} />
          </div>
          <CreatorLine item={catalogItem} compact centered />
          {isBooster && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {xpBoosterItem ? (
                <>
                  <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${xpBoosterActive ? 'border-amber-300/45 bg-amber-300/15 text-amber-200' : 'border-orange-300/30 bg-orange-400/10 text-orange-200'}`}>
                    x2 EXP{boosterDuration ? ` · ${boosterDuration}` : ''}{xpBoosterActive ? ' · Activo' : ''}
                  </span>
                  <span className="text-[7px] font-bold uppercase tracking-widest text-white/30">Cantidad: {entry.quantity ?? 1}</span>
                </>
              ) : (
                <>
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${
                    supportsAuto && entry.auto_use ? 'border-emerald-300/40 bg-emerald-400/10 text-emerald-300' : 'border-white/10 bg-white/5 text-white/40'
                  }`}>
                    <BoosterTypeIcon type={boosterKind} size={10} />
                    {boosterKind === 'wish_ticket'
                      ? 'Ticket deseado · 24 h'
                      : `Autouso: ${entry.auto_use ? 'Activo' : 'Inactivo'}`}
                  </span>
                  <span className="text-[7px] font-bold uppercase tracking-widest text-white/30">Cantidad: {entry.quantity ?? 1}</span>
                </>
              )}
            </div>
          )}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
            {equipped ? (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-lg border border-yellow-300/35 bg-yellow-300/15 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-yellow-200">
                  <InventoryIcon name="check" size={10} /> Equipado
                </span>
                {canEdit && !isBooster && !isDefaultItem && (
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void setDefault(entry.item.category)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/55 transition hover:text-white disabled:opacity-40"
                  >
                    <InventoryIcon name="unequip" size={9} /> {busy === `default:${entry.item.category}` ? '…' : 'Predeterminado'}
                  </button>
                )}
                {canEdit && entry.item.category === 'title' && !isDefaultItem && (
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void toggleLabelAnimation(entry)}
                    className="rounded-lg border border-fuchsia-300/30 bg-fuchsia-400/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20 disabled:opacity-40"
                  >
                    {busy === `anim:${entry.item_id}` ? '…' : profileCosmetics.label_skin_animated ? 'Animación ON' : 'Animación OFF'}
                  </button>
                )}
              </span>
            ) : isSynthetic ? (
              <span className="text-[8px] font-black uppercase tracking-widest text-white/30">Incluido</span>
            ) : null}
            {canEdit && isBooster && (
              <div className="flex flex-1 flex-wrap items-center justify-end gap-1.5">
                <button
                  type="button"
                  disabled={busy !== null || (entry.quantity ?? 1) < 1}
                  onClick={() => void consumeBooster(entry)}
                  className={`rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${
                    xpBoosterItem
                      ? 'border-amber-300/40 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
                      : boosterKind === 'wish_ticket'
                        ? 'border-fuchsia-300/40 bg-fuchsia-400/15 text-fuchsia-100 hover:bg-fuchsia-400/25'
                        : 'border-orange-300/35 bg-orange-400/10 text-orange-200 hover:bg-orange-400/20'
                  }`}
                >
                  {busy === entry.item_id
                    ? '…'
                    : xpBoosterItem
                      ? 'Activar x2 EXP'
                      : boosterKind === 'wish_ticket'
                        ? 'Usar Ticket Deseado'
                        : 'Usar'}
                </button>
                {supportsAuto && (
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void toggleAuto(entry)}
                    className={`rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${
                      entry.auto_use
                        ? 'border-emerald-300/40 bg-emerald-400/15 text-emerald-200 hover:bg-emerald-400/25'
                        : 'border-white/10 bg-white/5 text-white/55 hover:border-orange-300/40 hover:text-orange-200'
                    }`}
                  >
                    {entry.auto_use ? 'Autouso ON' : 'Autouso OFF'}
                  </button>
                )}
              </div>
            )}
            {canEdit && !isBooster && !equipped && (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void equip(entry)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/70 transition hover:border-yellow-300/40 hover:text-yellow-200 disabled:opacity-40"
              >
                <InventoryIcon name="equip" size={10} /> {busy === entry.item_id ? 'Equipando…' : isDefaultItem ? 'Equipar default' : 'Equipar'}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  const activeListKind: 'favorites' | 'saves' | 'wishes' | null = activeTab === 'favorites' || activeTab === 'saves' || activeTab === 'wishes'
    ? activeTab
    : null;
  const isListView = isOwnProfile && activeListKind !== null;
  const activeListItems = activeListKind ? listItemsFor(activeListKind) : [];
  const activeListTotal = activeListKind
    ? (shopLists[activeListKind] ?? []).map((id) => shopItemsById.get(id)).filter(Boolean).length
    : 0;
  const isPromoView = canEdit && activeTab === 'promo';
  const flatPageCount = Math.max(1, Math.ceil(filtered.length / INVENTORY_PAGE_SIZE));
  const flatPage = Math.max(1, Math.min(flatPageCount, pages.flat ?? 1));
  const flatSlice = filtered.slice((flatPage - 1) * INVENTORY_PAGE_SIZE, flatPage * INVENTORY_PAGE_SIZE);
  useEffect(() => {
    setPages({});
  }, [query, categoryFilter, rarityFilter, sortBy, activeTab]);
  const inventoryValuePill = (
    <button
      type="button"
      onClick={() => openValuePreview('BEATZ')}
      aria-haspopup="dialog"
      className="group inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-yellow-300/20 bg-yellow-300/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-yellow-200 transition hover:border-yellow-300/50 hover:bg-yellow-300/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300/60"
      title="Suma del valor de los objetos de este inventario (no es tu saldo disponible). Click para ver el desglose por objeto."
    >
      <BeatzIcon size={12} /> Valor del inventario: {inventoryValue.toLocaleString('es-VE')} Beatz
      <EyeIcon size={11} className="opacity-45 transition group-hover:opacity-100" />
    </button>
  );
  const balancePill = isOwnProfile ? (
    <Link
      href="/settings?tab=billing"
      className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/35 bg-gradient-to-r from-blue-500/15 via-purple-500/15 to-fuchsia-500/15 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:border-fuchsia-300/70 hover:from-blue-500/25 hover:via-purple-500/25 hover:to-fuchsia-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-300/60"
      title="Ir a facturación"
      aria-label="Ver facturación y saldo de Beatz"
    >
      <BeatzIcon size={12} /> {walletPoints === null ? '…' : walletPoints.toLocaleString('es-VE')} Beatz
    </Link>
  ) : null;
  const seasonCurrencyPill = isOwnProfile ? (
    <span className="group relative inline-flex rounded-full">
      <SeasonCurrencyCounter compact />
      <button
        type="button"
        onClick={() => openValuePreview('COINS')}
        aria-haspopup="dialog"
        aria-label={`Ver el valor del inventario en ${seasonMeta?.currencyName ?? 'moneda de temporada'}`}
        title={`Ver desglose en ${seasonMeta?.currencyName ?? 'moneda de temporada'}`}
        className="absolute inset-0 z-10 cursor-pointer rounded-full transition group-hover:bg-white/[0.06] group-hover:ring-1 group-hover:ring-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-300/70"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-1 -top-1 z-20 grid h-3.5 w-3.5 place-items-center rounded-full border border-white/20 bg-black/90 text-white/70 opacity-0 transition group-hover:opacity-100"
      >
        <EyeIcon size={7} />
      </span>
    </span>
  ) : null;

  return (
    <section className={embedded ? 'space-y-4' : 'space-y-5 rounded-[2.5rem] border border-white/10 bg-white/[0.03] p-5 md:p-7'}>
      <style>{`
        @keyframes inventoryCardIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      {(!hideDuplicateHeader || !isOwnProfile) && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          {!hideDuplicateHeader && (
            <div>
              <h2 className="flex items-center gap-2 font-header text-2xl font-black uppercase italic tracking-tighter text-yellow-300">
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2}><path d="M4 7h16v13H4z" /><path d="M8 7V4h8v3" /><path d="M9 12h6" /></svg>
                Inventario
              </h2>
              <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-gray-500">El mismo inventario del juego, el perfil y Twangies · por categorías.</p>
            </div>
          )}
          {!isOwnProfile && (
            <div className="flex flex-wrap items-center gap-2 text-[9px] font-black uppercase tracking-widest">
              {inventoryValuePill}
            </div>
          )}
        </div>
      )}

      {isOwnProfile && xpBooster?.active && xpBooster.until && Date.parse(xpBooster.until) > clock && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/35 bg-gradient-to-r from-amber-400/15 via-orange-500/10 to-fuchsia-500/10 px-4 py-3">
          <p className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-amber-200">
            <svg viewBox="0 0 24 24" width={15} height={15} fill="currentColor" aria-hidden="true"><path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2z" /></svg>
            Potenciador x2 EXP activo
          </p>
          <p className="text-[9px] font-bold uppercase tracking-widest text-amber-100/70">
            Todas las partidas dan el doble de Ivoryexp hasta el {new Date(xpBooster.until).toLocaleString('es-VE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}.
          </p>
        </div>
      )}

      {isOwnProfile && (
        <div className="flex flex-wrap items-center gap-2 border-b border-white/5 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('items')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[9px] font-black uppercase tracking-widest transition ${
              activeTab === 'items' ? 'border border-yellow-300/35 bg-yellow-300/15 text-yellow-200' : 'border border-transparent text-white/40 hover:bg-white/5 hover:text-white/70'
            }`}
          >
            <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2}><path d="M4 7h16v13H4z" /><path d="M8 7V4h8v3" /></svg>
            Objetos ({entries.length} {entries.length === 1 ? 'objeto' : 'objetos'})
          </button>
          {([
            { id: 'favorites' as const, label: 'Favoritos', count: shopLists.favorites.length, color: 'border-rose-300/35 bg-rose-400/15 text-rose-200', icon: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z' },
            { id: 'saves' as const, label: 'Guardados', count: shopLists.saves.length, color: 'border-amber-300/35 bg-amber-400/15 text-amber-200', icon: 'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z' },
            { id: 'wishes' as const, label: 'Deseados', count: shopLists.wishes.length, color: 'border-fuchsia-300/35 bg-fuchsia-400/15 text-fuchsia-200', icon: 'M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2Z' },
          ]).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[9px] font-black uppercase tracking-widest transition ${
                activeTab === tab.id ? `border ${tab.color}` : 'border border-transparent text-white/40 hover:bg-white/5 hover:text-white/70'
              }`}
            >
              <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={tab.icon} /></svg>
              {tab.label} ({tab.count})
            </button>
          ))}
          {canEdit && (
            <button
              type="button"
              onClick={() => setActiveTab('promo')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[9px] font-black uppercase tracking-widest transition ${
                activeTab === 'promo' ? 'border border-fuchsia-300/35 bg-fuchsia-400/15 text-fuchsia-200' : 'border border-transparent text-white/40 hover:bg-white/5 hover:text-white/70'
              }`}
            >
              <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2}><path d="M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-7" /><path d="M2 7h20v5H2zM12 7v13M12 7H8.5A2.5 2.5 0 1 1 11 4.5L12 7zM12 7h3.5A2.5 2.5 0 1 0 13 4.5L12 7z" /></svg>
              Canjear código PROMO
            </button>
          )}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {inventoryValuePill}
            {balancePill}
            {seasonCurrencyPill}
          </div>
        </div>
      )}

      <div className={`grid gap-4 xl:items-start ${query.trim() || categoryFilter.length > 0 || rarityFilter.length > 0 ? 'xl:grid-cols-[minmax(0,1fr)]' : 'xl:grid-cols-[minmax(0,1fr)_320px]'}`}>
        <div className="min-w-0 space-y-5">
      {!isPromoView && (
        <div
          ref={stickyBarRef}
          style={{ top: stickyTop }}
          className="sticky z-30 space-y-3 rounded-2xl border border-white/10 bg-[#070a14]/85 p-3 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.9)] backdrop-blur-xl"
        >
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35">
                <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              </span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={isListView && activeListKind ? `Buscar en ${listLabels[activeListKind].title.toLowerCase()}…` : 'Buscar objeto, categoría, rareza o slug…'}
                aria-label={isListView && activeListKind ? `Buscar en ${listLabels[activeListKind].title}` : 'Buscar en el inventario'}
                className="h-10 w-full rounded-xl border border-white/10 bg-black/45 pl-9 pr-3 text-[11px] font-bold text-white outline-none placeholder:text-white/25 focus:border-neon-cyan/60"
              />
            </div>
            <ShopMultiFilterDropdown
              label="Categoría"
              allLabel="Todas"
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={CATEGORY_ORDER.map((category) => ({
                id: category,
                label: CATEGORY_META[category].label,
                color: CATEGORY_META[category].color,
                icon: <CategoryIcon category={category} size={13} />,
              }))}
            />
            <ShopMultiFilterDropdown
              label="Rareza"
              allLabel="Todas"
              value={rarityFilter}
              onChange={setRarityFilter}
              options={Object.entries(RARITY_META).map(([id, meta]) => ({
                id,
                label: meta.label,
                color: meta.color,
                icon: <RarityIcon rarity={id} size={13} />,
              }))}
            />
            <ShopSortDropdown value={sortBy} onChange={setSortBy} />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-rose-200 transition hover:bg-rose-400/20"
              >
                <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
                Limpiar filtros
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] font-black uppercase tracking-widest text-white/35">
            <span>
              {isListView
                ? `Mostrando ${activeListItems.length} de ${activeListTotal} · resultados filtrados`
                : `Mostrando ${filtered.length} de ${entries.length} · ${grouped ? 'agrupado por categoría' : 'resultados filtrados'}`}
            </span>
            {canEdit && activeTab === 'items' && (
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setSelected(new Set(filtered.filter((entry) => entry.item.category === 'booster').map((entry) => entry.item_id)))} className="text-white/50 underline decoration-white/20 underline-offset-2 hover:text-white">
                  Seleccionar potenciadores
                </button>
                {selected.size > 0 && (
                  <button type="button" onClick={() => setSelected(new Set())} className="text-white/50 underline decoration-white/20 underline-offset-2 hover:text-white">
                    Quitar selección
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {isListView && activeListKind ? (() => {
        const kind = activeListKind;
        const list = activeListItems;
        const labels = listLabels[kind];
        const toggleKinds: InteractionKind[] = kind === 'wishes' ? ['save', 'wish'] : ['favorite', 'save'];
        return (
          <div className="space-y-3">
            {kind === 'wishes' && canEdit && (
              <div className="rounded-2xl border border-fuchsia-400/25 bg-gradient-to-r from-fuchsia-500/10 via-purple-500/10 to-cyan-400/10 p-3">
                <p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.2em] text-fuchsia-200">
                  <TicketIcon size={14} /> Ticket Deseado · 24 h de prueba limitada
                </p>
                <p className="mt-1 text-[9px] leading-relaxed text-white/45">
                  Elige un deseo como objetivo o deja que se elija uno aleatorio. Necesitas tener un Ticket Deseado en tu inventario.
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-white/15 bg-black/35 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/55">
                    Tickets: {wishTicketCount}
                  </span>
                  <span className="rounded-full border border-emerald-300/30 bg-emerald-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-200">
                    {wishTicketTarget ? `Objetivo: ${shopItemsById.get(wishTicketTarget)?.name ?? 'Deseo seleccionado'}` : 'Objetivo: aleatorio'}
                  </span>
                  {wishTicketTarget && (
                    <button type="button" onClick={() => void selectWishTicketTarget(null)} className="text-[8px] font-black uppercase tracking-widest text-white/45 underline decoration-white/20 underline-offset-2 hover:text-white">
                      Quitar selección
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy !== null || wishTicketCount <= 0 || activeListTotal === 0}
                    onClick={() => void activateWishTicketFromList()}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-300/45 bg-fuchsia-500/20 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-50 transition hover:bg-fuchsia-500/30 disabled:opacity-35"
                  >
                    <TicketIcon size={12} /> {busy !== null ? 'Usando…' : 'Usar Ticket Deseado'}
                  </button>
                </div>
              </div>
            )}
            {shopLoading ? (
              <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-[10px] font-black uppercase tracking-widest text-white/35">Cargando {labels.title.toLowerCase()}…</p>
            ) : list.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center">
                <p className="text-[10px] font-black uppercase tracking-widest text-white/45">{activeListTotal === 0 ? labels.empty : 'Ningún artículo coincide con los filtros.'}</p>
                {activeListTotal > 0 && hasActiveFilters ? (
                  <button type="button" onClick={clearFilters} className="mt-3 inline-flex rounded-xl border border-white/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
                    Limpiar filtros
                  </button>
                ) : (
                  <Link href="/shop" className="mt-3 inline-flex rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20">
                    Explorar Twangies
                  </Link>
                )}
              </div>
            ) : (() => {
              const listPageSize = 9;
              const listPageCount = Math.max(1, Math.ceil(list.length / listPageSize));
              const listPageKey = `list-${kind}`;
              const listPage = Math.max(1, Math.min(listPageCount, pages[listPageKey] ?? 1));
              const listSlice = list.slice((listPage - 1) * listPageSize, listPage * listPageSize);
              return (
              <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {listSlice.map((item) => {
                  const selectedTarget = kind === 'wishes' && wishTicketTarget === item.id;
                  return (
                  <article key={item.id} className={`flex flex-col overflow-hidden rounded-2xl border transition ${selectedTarget ? 'border-emerald-300/55 bg-emerald-400/[0.06] shadow-[0_0_24px_-14px_rgba(52,211,153,0.8)]' : 'border-white/10 bg-black/35'}`}>
                    <div className="relative h-28 overflow-hidden border-b border-white/5 bg-gradient-to-br from-white/[0.05] via-transparent to-white/[0.02] p-2">
                      <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} compact previewName={profileName} />
                    </div>
                    <div className="flex flex-1 flex-col p-3">
                      <div className="flex flex-col items-center gap-1">
                        <h3 className="text-center font-header text-[13px] font-black uppercase italic leading-tight tracking-tight text-white">{item.name}</h3>
                        {showIds && (
                          <p className="max-w-full break-all text-center font-mono text-[7px] text-neon-cyan/60" title="ID del objeto">ID: {item.id}</p>
                        )}
                        <RarityBadge rarity={item.rarity} />
                        <p className="mt-1 text-center line-clamp-2 text-[9px] leading-relaxed text-white/45">{item.description || 'Objeto de MuzicMania.'}</p>
                        {kind === 'favorites' && !item.owned && (
                          <span className="mt-1 rounded-full border border-cyan-300/35 bg-cyan-400/10 px-2 py-0.5 text-center text-[7px] font-black uppercase tracking-widest text-cyan-100">
                            Favorito conservado · vuelve a tener el artículo para quitarlo
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex justify-center">
                        <PriceDisplay item={item} size="sm" season={seasonMeta} showDiscountReason={false} />
                      </div>
                      <CreatorLine item={item} compact centered />
                      <div className="mt-auto flex flex-wrap items-center justify-center gap-1.5 pt-3">
                        <Link
                          href={`/shop?item=${encodeURIComponent(item.slug)}`}
                          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/65 transition hover:border-cyan-300/40 hover:text-cyan-200"
                        >
                          Ver en tienda
                        </Link>
                        {kind === 'wishes' && canEdit && (
                          <button
                            type="button"
                            onClick={() => void selectWishTicketTarget(selectedTarget ? null : item)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest transition ${
                              selectedTarget
                                ? 'border-emerald-300/60 bg-emerald-400/20 text-emerald-100'
                                : 'border-white/10 text-white/50 hover:border-emerald-300/35 hover:text-emerald-200'
                            }`}
                          >
                            {selectedTarget && <CheckIcon size={10} />} {selectedTarget ? 'Elegido' : 'Elegir para Ticket'}
                          </button>
                        )}
                        <InteractionButtons
                          item={item}
                          kinds={toggleKinds}
                          compact
                          centered
                          busyKinds={toggleKinds.filter((toggleKind) => isInteractionBusy(item.id, toggleKind))}
                          onToggle={(shopItem, toggleKind) => void toggleItemList(shopItem, toggleKind)}
                        />
                        <ShopItemActionsMenu item={item} onInfo={() => setInfoItem(item)} />
                      </div>
                    </div>
                  </article>
                  );
                })}
              </div>
              <BookPager
                page={listPage}
                pageCount={listPageCount}
                onChange={(next) => setPages((previous) => ({ ...previous, [listPageKey]: next }))}
                label={`Paginación de ${labels.title.toLowerCase()}`}
                compact
              />
              </>
              );
            })()}
          </div>
        );
      })() : isPromoView ? (
        <div className="space-y-3">
          <p className="text-[10px] leading-relaxed text-white/40">
            Aquí solo se canjean códigos <strong className="text-white/70">PROMO</strong> (un uso por cuenta).
          </p>
          <HobbyGate feature="promo">
            <PromoCodeCard website="muzicmania" showHistory={false} />
          </HobbyGate>
        </div>
      ) : (
        <>
          {canEdit && activeTab === 'items' && (
            <SkinInventoryPanel
              entries={entries}
              packages={skinPackages}
              palettes={skinPalettes}
              loadout={skinLoadout}
              query={query}
              categoryFilter={categoryFilter}
              rarityFilter={rarityFilter}
              onChangeLoadout={(next) => { void commitStyle({ loadout: next }).catch(() => undefined); }}
              onChangePalettes={(next) => { void commitStyle({ palettes: next }).catch(() => undefined); }}
              onOpenStudio={(kind, assetKey) => setSkinStudio({ kind, assetKey })}
              resolveShopItem={resolveCatalogShopItem}
              onToggleInteraction={(shopItem, kind) => void toggleItemList(shopItem, kind)}
              isInteractionBusy={isInteractionBusy}
              onInfoItem={(item) => setInfoItem(item)}
            />
          )}

          {canEdit && selected.size > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-neon-cyan/25 bg-neon-cyan/[0.06] px-3 py-2.5">
              <span className="text-[10px] font-black uppercase tracking-widest text-neon-cyan">{selected.size} seleccionado(s)</span>
              {selectedEntries.length === 1 && selectedEntries[0].item.category !== 'booster' && !isEquipped(selectedEntries[0]) && (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void equip(selectedEntries[0])}
                  className="rounded-lg border border-neon-cyan/40 bg-neon-cyan/15 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan/25 disabled:opacity-40"
                >
                  Equipar seleccionado
                </button>
              )}
              {selectedBoosters.length > 0 && (
                <>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void bulkAutoUse(true)}
                    className="rounded-lg border border-emerald-300/35 bg-emerald-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-emerald-200 transition hover:bg-emerald-400/20 disabled:opacity-40"
                  >
                    Activar autouso ({selectedBoosters.length})
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void bulkAutoUse(false)}
                    className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/55 transition hover:text-white disabled:opacity-40"
                  >
                    Desactivar autouso ({selectedBoosters.length})
                  </button>
                </>
              )}
              {selectedEntries.length > 1 && selectedBoosters.length === 0 && (
                <span className="text-[8px] font-bold uppercase tracking-widest text-white/35">Selecciona 1 objeto para equiparlo.</span>
              )}
            </div>
          )}

          {loading ? (
            <div className="flex min-h-[180px] items-center justify-center">
              <span className="h-8 w-8 animate-spin rounded-full border-4 border-yellow-300/20 border-t-yellow-300" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 py-12 text-center">
              <p className="text-[10px] font-black uppercase tracking-widest text-white/50">
                {entries.length === 0 ? 'Sin objetos todavía' : 'Ningún objeto coincide con los filtros'}
              </p>
              <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-gray-600">
                {entries.length === 0 ? 'Compra en Twangies o gana recompensas para llenar el inventario.' : 'Prueba a limpiar los filtros o cambiar la búsqueda.'}
              </p>
              {isOwnProfile && hasActiveFilters ? (
                <button type="button" onClick={clearFilters} className="mt-4 rounded-xl border border-white/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
                  Limpiar filtros
                </button>
              ) : isOwnProfile ? (
                <Link href="/shop" className="mt-4 inline-block rounded-xl bg-yellow-300/15 px-5 py-2 text-[9px] font-black uppercase tracking-widest text-yellow-200">
                  Ir a Twangies
                </Link>
              ) : null}
            </div>
          ) : grouped ? (
            <div className="space-y-6">
              {grouped.map((group) => {
                const meta = group.category === 'default'
                  ? { label: 'Predeterminados · incluidos para todos', color: '#e5e7eb' }
                  : CATEGORY_META[group.category] ?? { label: group.category, color: '#94a3b8' };
                const groupPageKey = `group-${group.category}`;
                const groupPageCount = Math.max(1, Math.ceil(group.items.length / INVENTORY_PAGE_SIZE));
                const groupPage = Math.max(1, Math.min(groupPageCount, pages[groupPageKey] ?? 1));
                const groupSlice = group.items.slice((groupPage - 1) * INVENTORY_PAGE_SIZE, groupPage * INVENTORY_PAGE_SIZE);
                return (
                  <section key={group.category}>
                    <div className="mb-2.5 flex items-center gap-2" style={{ color: meta.color }}>
                      {group.category === 'default' ? null : <CategoryIcon category={group.category} size={15} />}
                      <h3 className="font-header text-xs font-black uppercase tracking-[0.22em]">{meta.label}</h3>
                      <span className="text-[9px] font-bold uppercase tracking-widest text-white/30">({group.items.length})</span>
                      {groupPageCount > 1 && <span className="ml-auto text-[8px] font-black uppercase tracking-widest text-white/30">Página {groupPage}/{groupPageCount}</span>}
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {groupSlice.map((entry, index) => renderCard(entry, index))}
                    </div>
                    <BookPager
                      page={groupPage}
                      pageCount={groupPageCount}
                      onChange={(next) => setPages((previous) => ({ ...previous, [groupPageKey]: next }))}
                      label={`Paginación de ${meta.label.toLowerCase()}`}
                      compact
                    />
                  </section>
                );
              })}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {flatSlice.map((entry, index) => renderCard(entry, index))}
              </div>
              <BookPager
                page={flatPage}
                pageCount={flatPageCount}
                onChange={(next) => setPages((previous) => ({ ...previous, flat: next }))}
                label="Paginación del inventario"
                compact
              />
            </>
          )}
        </>
      )}
        </div>

        <aside className={`min-w-0 xl:sticky xl:self-start ${query.trim() || categoryFilter.length > 0 || rarityFilter.length > 0 ? 'hidden' : ''}`} style={{ top: stickyTop }}>
            <SkinSetsPanel
              sets={skinSets}
              activeSetId={activeSetId}
              dirty={activeSetDirty}
              premium={premium}
              saving={setsSaving}
              readOnly={!canEdit}
              onApply={(set) => handleApplySetClick(set.id)}
              onSaveCurrent={handleSaveCurrentSet}
              onCreate={handleCreateSet}
              onRename={handleRenameSet}
              onDelete={handleDeleteSet}
              onClone={handleCloneSet}
              onPaste={handlePasteSet}
              onUndo={handleUndoStyle}
              onRedo={handleRedoStyle}
              onCancelChanges={handleCancelStyleChanges}
              canUndo={styleHistory.length > 0}
              canRedo={styleFuture.length > 0}
            />
          </aside>
      </div>

      <SkinPaletteStudio
        open={Boolean(skinStudio)}
        onClose={() => setSkinStudio(null)}
        previewKind={skinStudio?.kind ?? 'arrow'}
        previewAsset={skinStudio?.assetKey ?? 'default'}
        palettes={skinPalettes}
        onSave={async (palettes) => { await commitStyle({ palettes }); }}
        title={skinStudio ? `Editar paletas · ${skinStudio.assetKey}` : undefined}
        premium={premium}
      />

      {infoItem && (
        <InventoryItemInfoModal
          item={infoItem}
          zIndex={990}
          onClose={closeInfoItem}
          onOpenInShop={(item) => {
            navigateInternal(`/shop?item=${encodeURIComponent(item.slug)}`);
          }}
        />
      )}

      <InventoryValuePreviewModal
        open={valuePreviewOpen}
        tab={valuePreviewTab}
        onTabChange={setValuePreviewTab}
        rows={valueRows}
        seasonMeta={seasonMeta}
        seasonBalance={seasonBalance}
        previewName={profileName}
        canInteract={isOwnProfile}
        isInteractionBusy={isInteractionBusy}
        onClose={() => {
          setValuePreviewOpen(false);
          setValuePreviewToRestore(null);
        }}
        onToggleInteraction={(shopItem, kind) => {
          void toggleItemList(shopItem, kind);
        }}
        onInfo={openInfoFromValuePreview}
      />

      {pendingSetApply && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Cambios sin guardar en el conjunto"
        >
          <div className="w-full max-w-md rounded-2xl border border-amber-300/35 bg-[#070a14] p-5 shadow-2xl">
            <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-amber-300">
              <InventoryIcon name="warning" size={12} /> Cambios sin guardar
            </p>
            <h3 className="mt-1 font-header text-xl font-black uppercase italic tracking-tight text-white">
              ¿Cambiar de conjunto?
            </h3>
            <p className="mt-2 text-[10px] leading-relaxed text-white/55">
              Tienes cambios sin guardar en «{activeSet?.name ?? 'conjunto actual'}». Puedes guardarlos en este conjunto y aplicar el nuevo, descartarlos y aplicar el nuevo, o cancelar para seguir editando.
            </p>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingSetApply(null)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/60 transition hover:text-white"
              >
                <InventoryIcon name="x" size={11} /> Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmPendingDiscard}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300/35 bg-rose-400/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-rose-100 transition hover:bg-rose-400/20"
              >
                <InventoryIcon name="refresh" size={11} /> Descartar y aplicar
              </button>
              <button
                type="button"
                onClick={handleConfirmPendingSave}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300/45 bg-gradient-to-r from-cyan-400/20 via-fuchsia-500/20 to-amber-300/15 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white transition hover:border-fuchsia-300/60"
              >
                <InventoryIcon name="save" size={11} /> Guardar y aplicar
              </button>
            </div>
          </div>
        </div>,
        overlayPortalTarget ?? document.body,
      )}
    </section>
  );
}