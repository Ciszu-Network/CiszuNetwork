'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useToast, PromoCodeCard, HobbyGate, PROFILE_FRAMES } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { equipItem, unequipItem, updateStreakAction, activateXpBooster, fetchXpBoosterStatus, type XpBoosterStatus } from '@/lib/economy/client';
import { fetchShopInteractions, fetchShopItems, toggleShopInteraction } from '@/lib/economy/client';
import type { ShopItem } from '@/lib/economy/types';
import { CreatorLine, InteractionButtons, PriceDisplay, RarityBadge, type InteractionKind } from '@/components/shop/ShopBits';
import { requestEconomyRefresh, useWalletBalance } from '@/lib/economy/useEconomy';
import { FREE_ARROW_SKINS, getSkinList } from '@/lib/arrowSkins';
import { FREE_PARTICLE_SKINS, getParticleSkinList } from '@/lib/particleSkins';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';
import { CosmeticVisual, isXpBooster } from '@/components/cosmetics/CosmeticVisual';
import { useSeasonT } from '@/lib/seasonI18n';
import { isCreatedRecently, SEASON_NEW_WINDOWS } from '@/lib/seasons';
import { DEFAULT_FRAME_ITEM, DEFAULT_LABEL_ITEM, isAnimatedCosmetic, isDefaultCosmetic, titleDefForItem } from '@/lib/cosmeticsCatalog';
import { PROFILE_COSMETIC_EVENT, emitProfileCosmetic, type ProfileCosmeticPatch } from '@/lib/profileCosmeticSync';

interface InventoryItem {
  item_id: string;
  equipped_slot: string | null;
  acquired_via: string;
  acquired_at: string;
  quantity?: number;
  auto_use?: boolean;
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

const CATEGORY_ORDER = ['profile_frame', 'title', 'arrow_skin', 'particle_skin', 'profile_banner', 'bundle', 'booster'] as const;

const CATEGORY_META: Record<string, { label: string; color: string }> = {
  arrow_skin: { label: 'Arrow Skins', color: '#22d3ee' },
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

function CategoryIcon({ category, size = 13 }: { category: string; size?: number }) {
  const common = {
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (category === 'arrow_skin') return <svg {...common}><path d="M12 3l7 8h-4v10H9V11H5l7-8z" /></svg>;
  if (category === 'particle_skin') return <svg {...common}><path d="M12 2l1.7 5.3L19 9l-5.3 1.7L12 16l-1.7-5.3L5 9l5.3-1.7L12 2z" /><circle cx="19" cy="17" r="1.5" /><circle cx="5" cy="18" r="1" /></svg>;
  if (category === 'character_skin') return <svg {...common}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" /></svg>;
  if (category === 'profile_frame') return <svg {...common}><circle cx="12" cy="12" r="7" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" /></svg>;
  if (category === 'profile_banner') return <svg {...common}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 15l5-4 4 3 4-5 5 6" /></svg>;
  if (category === 'title') return <svg {...common}><path d="M4 7h16M12 7v11M8 18h8" /></svg>;
  if (category === 'booster') return <svg {...common}><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4.1 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5z" /></svg>;
  return <svg {...common}><rect x="3" y="8" width="18" height="13" rx="2" /><path d="M12 8v13M3 12h18" /></svg>;
}

function ItemVisual({ entry, previewName }: { entry: InventoryItem; previewName?: string | null }) {
  return <CosmeticVisual item={entry.item} compact previewName={previewName} />;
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

function MultiFilterDropdown({
  label,
  options,
  value,
  onChange,
  allLabel,
}: {
  label: string;
  options: Array<{ id: string; label: string; color?: string }>;
  value: string[];
  onChange: (next: string[]) => void;
  allLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const handler = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const keyHandler = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', keyHandler);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', keyHandler);
    };
  }, [open]);

  const activeLabel = value.length === 0 ? allLabel : `${value.length} seleccionado(s)`;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2.5 text-[10px] font-black uppercase tracking-widest text-white/70 transition hover:border-white/25 hover:text-white"
      >
        <span className="text-white/35">{label}:</span>
        {activeLabel}
        <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2.5} className={`transition-transform ${open ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <div role="listbox" aria-label={label} className="absolute left-0 top-full z-40 mt-2 w-64 rounded-2xl border border-white/10 bg-[#0a0a14] p-2 shadow-2xl">
          <button
            type="button"
            onClick={() => onChange([])}
            className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[10px] font-bold uppercase tracking-wider transition ${value.length === 0 ? 'bg-white/10 text-white' : 'text-white/45 hover:bg-white/5 hover:text-white'}`}
          >
            <span className="h-2 w-2 rounded-full bg-white/40" />
            {allLabel}
          </button>
          {options.map((option) => {
            const active = value.includes(option.id);
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onChange(active ? value.filter((item) => item !== option.id) : [...value, option.id])}
                className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[10px] font-bold uppercase tracking-wider transition ${active ? 'bg-white/10 text-white' : 'text-white/45 hover:bg-white/5 hover:text-white'}`}
              >
                <span
                  className="grid h-4 w-4 shrink-0 place-items-center rounded border"
                  style={active ? { borderColor: option.color ?? '#22d3ee', backgroundColor: option.color ?? '#22d3ee' } : { borderColor: 'rgba(255,255,255,0.25)' }}
                >
                  {active && (
                    <svg viewBox="0 0 24 24" width={10} height={10} fill="none" stroke="#fff" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                  )}
                </span>
                <span className="truncate">{option.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SortDropdown({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);
  const options = [
    { id: 'category', label: 'Categoría y orden' },
    { id: 'name-asc', label: 'Nombre A → Z' },
    { id: 'name-desc', label: 'Nombre Z → A' },
    { id: 'rarity-desc', label: 'Rareza (mayor primero)' },
    { id: 'rarity-asc', label: 'Rareza (menor primero)' },
    { id: 'price-desc', label: 'Valor (mayor primero)' },
    { id: 'price-asc', label: 'Valor (menor primero)' },
    { id: 'acquired-desc', label: 'Adquirido (más reciente)' },
  ];
  useEffect(() => {
    if (!open) return;
    const handler = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);
  const active = options.find((option) => option.id === value) ?? options[0];
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2.5 text-[10px] font-black uppercase tracking-widest text-white/70 transition hover:border-white/25 hover:text-white"
      >
        <svg viewBox="0 0 24 24" width={13} height={13} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><path d="M3 6h18M6 12h12M9 18h6" /></svg>
        {active.label}
        <svg viewBox="0 0 24 24" width={12} height={12} fill="none" stroke="currentColor" strokeWidth={2.5} className={`transition-transform ${open ? 'rotate-180' : ''}`}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-64 rounded-2xl border border-white/10 bg-[#0a0a14] p-2 shadow-2xl">
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                onChange(option.id);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-[10px] font-bold uppercase tracking-wider transition ${value === option.id ? 'bg-white/10 text-white' : 'text-white/45 hover:bg-white/5 hover:text-white'}`}
            >
              {option.label}
              {value === option.id && (
                <svg viewBox="0 0 24 24" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="text-emerald-300"><path d="M20 6 9 17l-5-5" /></svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function InventorySection({
  userId,
  profileName,
  isOwnProfile,
  onEquipArrow,
  embedded = false,
  initialCategory,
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
}) {
  const { toast } = useToast();
  const { t: st } = useSeasonT();
  const { points: walletPoints } = useWalletBalance(isOwnProfile ? userId : null);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'items' | 'favorites' | 'saves' | 'wishes' | 'promo'>('items');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string[]>(() => (initialCategory ? [initialCategory] : []));
  const [rarityFilter, setRarityFilter] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState('category');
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
  const [interactionBusy, setInteractionBusy] = useState<string | null>(null);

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
    const timer = window.setInterval(() => setClock(Date.now()), 30_000);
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
        const p = data.profile as { profile_frame?: string | null; equipped_title?: string | null; label_skin?: string | null; label_skin_animated?: boolean };
        setProfileCosmetics({
          profile_frame: p.profile_frame ?? 'default',
          equipped_title: p.equipped_title ?? null,
          label_skin: p.label_skin ?? null,
          label_skin_animated: Boolean(p.label_skin_animated),
        });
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
    if (!isOwnProfile) return;
    setShopLoading(true);
    try {
      const [catalog, lists] = await Promise.all([fetchShopItems(), fetchShopInteractions()]);
      setShopItems(catalog.items);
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
  }, [isOwnProfile]);

  useEffect(() => {
    void loadShopState();
  }, [loadShopState]);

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
    // Los personajes están bloqueados durante la beta.
    return [...items, ...synths].filter((entry) => entry.item.category !== 'character_skin');
  }, [items, freeItems]);

  const isEquipped = useCallback((entry: InventoryItem) => {
    const category = entry.item.category;
    const assetKey = entry.item.asset_key;
    if (category === 'arrow_skin') {
      if (isOwnProfile) return localArrowSkin === assetKey;
      if (entry.synthetic && assetKey === 'default') {
        const hasRealEquipped = items.some((row) => row.item.category === 'arrow_skin' && Boolean(row.equipped_slot));
        return !hasRealEquipped;
      }
    }
    if (category === 'particle_skin') {
      if (isOwnProfile) return localParticleSkin === assetKey;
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
  }, [isOwnProfile, items, localArrowSkin, localParticleSkin, profileCosmetics]);

  const inventoryValue = useMemo(
    () =>
      items
        .filter((entry) => !entry.synthetic)
        .reduce((sum, entry) => sum + Number(entry.item.price_points ?? 0), 0),
    [items],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = entries.filter((entry) => {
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
  }, [entries, query, categoryFilter, rarityFilter, sortBy]);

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
      return (shopLists[kind] ?? [])
        .map((id) => shopItemsById.get(id))
        .filter((item): item is ShopItem => Boolean(item))
        .filter((item) => {
          if (!needle) return true;
          return [item.name, item.description, item.slug, item.category, item.rarity]
            .join(' ')
            .toLowerCase()
            .includes(needle);
        });
    },
    [query, shopItemsById, shopLists],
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
    setBusy(entry.item_id);
    try {
      if (isXpBooster(entry.item)) {
        const result = await activateXpBooster(entry.item.slug);
        setXpBooster(result.status);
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
      const message = error instanceof Error ? error.message : '';
      toast(
        message === 'booster_not_owned' ? 'No tienes ese potenciador en el inventario.'
          : message === 'streak_not_frozen' ? 'Tu racha no está congelada.'
            : 'No se pudo usar el potenciador.',
        'error',
      );
    } finally {
      setBusy(null);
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

  const toggleItemList = async (item: ShopItem, kind: InteractionKind) => {
    if (interactionBusy) return;
    if (!/^[0-9a-f-]{36}$/i.test(item.id)) {
      const key = kind === 'favorite' ? 'favorites' : kind === 'save' ? 'saves' : 'wishes';
      const current = shopLists[key] ?? [];
      const enabled = !current.includes(item.id);
      const nextMap = {
        favorites: shopLists.favorites ?? [],
        saves: shopLists.saves ?? [],
        wishes: shopLists.wishes ?? [],
        [key]: enabled ? [...current, item.id] : current.filter((id) => id !== item.id),
      };
      setShopLists(nextMap);
      setInteractionCounts((previous) => ({ ...previous, [item.id]: { favorite_count: nextMap.favorites.includes(item.id) ? 1 : 0, save_count: nextMap.saves.includes(item.id) ? 1 : 0, wish_count: nextMap.wishes.includes(item.id) ? 1 : 0 } }));
      try {
        window.localStorage.setItem('muzic_free_interactions', JSON.stringify({
          favorites: nextMap.favorites.filter((id) => !/^[0-9a-f-]{36}$/i.test(id)),
          saves: nextMap.saves.filter((id) => !/^[0-9a-f-]{36}$/i.test(id)),
          wishes: nextMap.wishes.filter((id) => !/^[0-9a-f-]{36}$/i.test(id)),
        }));
      } catch { /* storage no disponible */ }
      toast(enabled ? (kind === 'favorite' ? 'Añadido a favoritos.' : kind === 'save' ? 'Guardado para después.' : 'Añadido a deseados.') : (kind === 'favorite' ? 'Quitado de favoritos.' : kind === 'save' ? 'Quitado de guardados.' : 'Quitado de deseados.'), 'success');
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
    setInteractionBusy(`${item.id}:${kind}`);
    try {
      const res = await toggleShopInteraction(item.id, kind);
      setInteractionCounts((previous) => ({ ...previous, [item.id]: { ...res.counts } }));
      setShopItems((previous) => {
        const exists = previous.some((entry) => entry.id === item.id);
        const apply = (entry: ShopItem): ShopItem => (
          entry.id === item.id
            ? {
                ...entry,
                favorite_count: res.counts.favorite_count,
                save_count: res.counts.save_count,
                wish_count: res.counts.wish_count,
                ...(kind === 'favorite' ? { is_favorite: res.enabled } : {}),
                ...(kind === 'save' ? { is_saved: res.enabled } : {}),
                ...(kind === 'wish' ? { is_wished: res.enabled } : {}),
              }
            : entry
        );
        if (exists) return previous.map(apply);
        return [...previous, apply({ ...item, owned: true })];
      });
      setShopLists((previous) => {
        const key = kind === 'favorite' ? 'favorites' : kind === 'save' ? 'saves' : 'wishes';
        const next = new Set(previous[key] ?? []);
        if (res.enabled) next.add(item.id);
        else next.delete(item.id);
        return { ...previous, [key]: Array.from(next) };
      });
      toast(
        kind === 'favorite'
          ? (res.enabled ? 'Añadido a favoritos.' : 'Quitado de favoritos.')
          : kind === 'save'
            ? (res.enabled ? 'Guardado para después.' : 'Quitado de guardados.')
            : (res.enabled ? 'Añadido a deseados.' : 'Quitado de deseados.'),
        'success',
      );
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : '';
      toast(
        code === 'favorite_requires_ownership'
          ? 'Solo puedes dar favorito a artículos que ya posees.'
          : code === 'wish_requires_not_owned'
            ? 'Este artículo ya está en tu inventario.'
            : 'No se pudo guardar la interacción.',
        'error',
      );
    } finally {
      setInteractionBusy(null);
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
  const selectedBoosters = selectedEntries.filter((entry) => entry.item.category === 'booster' && !isXpBooster(entry.item));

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

  const renderCard = (entry: InventoryItem, index: number) => {
    const equipped = isEquipped(entry);
    const categoryMeta = CATEGORY_META[entry.item.category] ?? { label: entry.item.category, color: '#94a3b8' };
    const rarityMeta = RARITY_META[entry.item.rarity] ?? RARITY_META.common;
    const checked = selected.has(entry.item_id);
    const isBooster = entry.item.category === 'booster';
    const xpBoosterItem = isBooster && isXpBooster(entry.item);
    const isSynthetic = Boolean(entry.synthetic);
    const isDefaultItem = isDefaultCosmetic(entry.item);
    const isAnimatedItem = isAnimatedCosmetic(entry.item);
    const titleDef = titleDefForItem(entry.item);
    const xpBoosterActive = xpBoosterItem && Boolean(xpBooster?.active && xpBooster.until && Date.parse(xpBooster.until) > clock);
    const acquiredRecently = isCreatedRecently(entry.acquired_at, SEASON_NEW_WINDOWS.inventoryDays, clock);
    const boosterMinutes = Number(entry.item.metadata?.duration_minutes ?? 0);
    const boosterDuration = boosterMinutes >= 60 ? `${Math.round(boosterMinutes / 60)} h` : boosterMinutes > 0 ? `${boosterMinutes} min` : '';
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
            <CategoryIcon category={entry.item.category} size={10} />
            {categoryMeta.label}
          </span>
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
          {isOwnProfile && isBooster && (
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
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-header text-[13px] font-black uppercase italic leading-tight tracking-tight text-white">{entry.item.name}</h3>
            <span className="shrink-0 rounded-md border px-1.5 py-0.5 text-[7px] font-black uppercase tracking-widest" style={{ color: rarityMeta.color, borderColor: `${rarityMeta.color}55`, backgroundColor: `${rarityMeta.color}14` }}>
              {rarityMeta.label}
            </span>
          </div>
          <p className="mt-1 line-clamp-2 text-[9px] leading-relaxed text-white/45">{entry.item.description || 'Objeto del inventario de MuzicMania.'}</p>
          {entry.item.category === 'title' && (
            <p className="mt-1 text-[7px] font-black uppercase tracking-widest text-white/30">
              {isDefaultItem ? 'Blanco normal · sin animación' : `${titleDef?.earned === 'streak' ? 'Recompensa de racha' : titleDef?.earned === 'staff' ? 'Rango staff' : 'Skin de nombre'}${isAnimatedItem ? ' · animado' : ' · estático'}`}
            </p>
          )}
          <div className="mt-2 text-[8px] font-black uppercase tracking-widest text-white/35">
            {isDefaultItem ? 'Incluido para todos · Predeterminado' : isSynthetic ? 'Incluido gratis' : titleDef?.earned ? 'Ganado · no se vende' : `Valor del objeto: ${Number(entry.item.price_points ?? 0).toLocaleString('es-VE')} Beatz`}
          </div>
          {isOwnProfile && (() => {
            const isUuid = /^[0-9a-f-]{36}$/i.test(entry.item.id);
            if (isSynthetic && entry.item.category === 'bundle') return null;
            const counts = interactionCounts[entry.item.id];
            const catalogItem: ShopItem = shopItemsById.get(entry.item.id) ?? ({
              id: entry.item.id,
              slug: entry.item.slug,
              name: entry.item.name,
              description: entry.item.description,
              category: entry.item.category,
              rarity: entry.item.rarity,
              price_points: entry.item.price_points,
              currency: 'beatz',
              asset_key: entry.item.asset_key,
              metadata: entry.item.metadata ?? null,
              enabled: true,
              owned: true,
              is_favorite: shopLists.favorites.includes(entry.item.id),
              is_saved: shopLists.saves.includes(entry.item.id),
              is_wished: shopLists.wishes.includes(entry.item.id),
              favorite_count: counts?.favorite_count ?? 0,
              save_count: counts?.save_count ?? 0,
              wish_count: counts?.wish_count ?? 0,
            } as unknown as ShopItem);
            return (
              <div className="mt-2 flex items-center">
                <InteractionButtons
                  item={{
                    ...catalogItem,
                    owned: true,
                    is_favorite: shopLists.favorites.includes(entry.item.id),
                    is_saved: shopLists.saves.includes(entry.item.id),
                    is_wished: shopLists.wishes.includes(entry.item.id),
                  }}
                  kinds={['favorite', 'save']}
                  compact
                  disabled={interactionBusy !== null}
                  onToggle={(shopItem, kind) => void toggleItemList(shopItem, kind)}
                />
              </div>
            );
          })()}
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
                  <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${entry.auto_use ? 'border-emerald-300/40 bg-emerald-400/10 text-emerald-300' : 'border-white/10 bg-white/5 text-white/40'}`}>
                    Autouso: {entry.auto_use ? 'Activo' : 'Inactivo'}
                  </span>
                  <span className="text-[7px] font-bold uppercase tracking-widest text-white/30">Cantidad: {entry.quantity ?? 1}</span>
                </>
              )}
            </div>
          )}
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
            {equipped ? (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span className="rounded-lg border border-yellow-300/35 bg-yellow-300/15 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-yellow-200">Equipado</span>
                {isOwnProfile && !isBooster && !isDefaultItem && (
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void setDefault(entry.item.category)}
                    className="rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/55 transition hover:text-white disabled:opacity-40"
                  >
                    {busy === `default:${entry.item.category}` ? '…' : 'Predeterminado'}
                  </button>
                )}
                {isOwnProfile && entry.item.category === 'title' && !isDefaultItem && (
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
            {isOwnProfile && isBooster && (
              <div className="flex flex-1 flex-wrap items-center justify-end gap-1.5">
                <button
                  type="button"
                  disabled={busy !== null || (entry.quantity ?? 1) < 1}
                  onClick={() => void consumeBooster(entry)}
                  className={`rounded-lg border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${
                    xpBoosterItem
                      ? 'border-amber-300/40 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
                      : 'border-orange-300/35 bg-orange-400/10 text-orange-200 hover:bg-orange-400/20'
                  }`}
                >
                  {busy === entry.item_id ? '…' : xpBoosterItem ? 'Activar x2 EXP' : 'Usar'}
                </button>
                {!xpBoosterItem && (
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
            {isOwnProfile && !isBooster && !equipped && (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void equip(entry)}
                className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/70 transition hover:border-yellow-300/40 hover:text-yellow-200 disabled:opacity-40"
              >
                {busy === entry.item_id ? 'Equipando…' : isDefaultItem ? 'Equipar default' : 'Equipar'}
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <section className={embedded ? 'space-y-4' : 'space-y-5 rounded-[2.5rem] border border-white/10 bg-white/[0.03] p-5 md:p-7'}>
      <style>{`
        @keyframes inventoryCardIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-header text-2xl font-black uppercase italic tracking-tighter text-yellow-300">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2}><path d="M4 7h16v13H4z" /><path d="M8 7V4h8v3" /><path d="M9 12h6" /></svg>
            Inventario
          </h2>
          <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-gray-500">El mismo inventario del juego, el perfil y Twangies · por categorías.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[9px] font-black uppercase tracking-widest">
          <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1.5 text-white/50">{entries.length} objetos</span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-yellow-300/20 bg-yellow-300/10 px-3 py-1.5 text-yellow-200"
            title="Suma del valor de los objetos de este inventario (no es tu saldo disponible)."
          >
            <BeatzIcon size={12} /> Valor del inventario: {inventoryValue.toLocaleString('es-VE')} Beatz
          </span>
          {isOwnProfile && (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/35 bg-gradient-to-r from-blue-500/15 via-purple-500/15 to-fuchsia-500/15 px-3 py-1.5 text-fuchsia-100"
              title="Beatz disponibles ahora en tu cuenta."
            >
              <BeatzIcon size={12} /> Saldo actual: {walletPoints === null ? '…' : walletPoints.toLocaleString('es-VE')} Beatz
            </span>
          )}
        </div>
      </div>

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
            Objetos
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
        </div>
      )}

      {isOwnProfile && (activeTab === 'favorites' || activeTab === 'saves' || activeTab === 'wishes') ? (() => {
        const kind = activeTab;
        const list = listItemsFor(kind);
        const labels = listLabels[kind];
        const toggleKinds: InteractionKind[] = kind === 'wishes' ? ['save', 'wish'] : ['favorite', 'save'];
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/25 p-3">
              <div className="relative min-w-[220px] flex-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35">
                  <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                </span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={`Buscar en ${labels.title.toLowerCase()}…`}
                  aria-label={`Buscar en ${labels.title}`}
                  className="h-10 w-full rounded-xl border border-white/10 bg-black/45 pl-9 pr-3 text-[11px] font-bold text-white outline-none placeholder:text-white/25 focus:border-neon-cyan/60"
                />
              </div>
              <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/45">
                {list.length} artículo(s)
              </span>
            </div>
            {shopLoading ? (
              <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-[10px] font-black uppercase tracking-widest text-white/35">Cargando {labels.title.toLowerCase()}…</p>
            ) : list.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center">
                <p className="text-[10px] font-black uppercase tracking-widest text-white/45">{query.trim() ? 'Sin resultados en esta búsqueda.' : labels.empty}</p>
                <Link href="/shop" className="mt-3 inline-flex rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20">
                  Explorar Twangies
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.map((item) => (
                  <article key={item.id} className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-black/35">
                    <div className="relative h-28 overflow-hidden border-b border-white/5 bg-gradient-to-br from-white/[0.05] via-transparent to-white/[0.02] p-2">
                      <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} compact previewName={profileName} />
                    </div>
                    <div className="flex flex-1 flex-col p-3">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-header text-[13px] font-black uppercase italic leading-tight tracking-tight text-white">{item.name}</h3>
                        <RarityBadge rarity={item.rarity} />
                      </div>
                      <div className="mt-1.5">
                        <PriceDisplay item={item} size="sm" showDiscountReason={false} />
                      </div>
                      <CreatorLine item={item} compact />
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                        <Link
                          href={`/shop?item=${encodeURIComponent(item.slug)}`}
                          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/65 transition hover:border-cyan-300/40 hover:text-cyan-200"
                        >
                          Ver en tienda
                        </Link>
                        <InteractionButtons
                          item={item}
                          kinds={toggleKinds}
                          compact
                          disabled={interactionBusy !== null}
                          onToggle={(shopItem, toggleKind) => void toggleItemList(shopItem, toggleKind)}
                        />
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        );
      })() : isOwnProfile && activeTab === 'promo' ? (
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
          <div className="space-y-3 rounded-2xl border border-white/10 bg-black/25 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35">
                  <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                </span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Buscar objeto, categoría, rareza o slug…"
                  aria-label="Buscar en el inventario"
                  className="h-10 w-full rounded-xl border border-white/10 bg-black/45 pl-9 pr-3 text-[11px] font-bold text-white outline-none placeholder:text-white/25 focus:border-neon-cyan/60"
                />
              </div>
              <MultiFilterDropdown
                label="Categoría"
                allLabel="Todas"
                value={categoryFilter}
                onChange={setCategoryFilter}
                options={CATEGORY_ORDER.map((category) => ({ id: category, label: CATEGORY_META[category].label, color: CATEGORY_META[category].color }))}
              />
              <MultiFilterDropdown
                label="Rareza"
                allLabel="Todas"
                value={rarityFilter}
                onChange={setRarityFilter}
                options={Object.entries(RARITY_META).map(([id, meta]) => ({ id, label: meta.label, color: meta.color }))}
              />
              <SortDropdown value={sortBy} onChange={setSortBy} />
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
              <span>Mostrando {filtered.length} de {entries.length} · {grouped ? 'agrupado por categoría' : 'resultados filtrados'}</span>
              {isOwnProfile && (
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

          {isOwnProfile && selected.size > 0 && (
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
                return (
                  <section key={group.category}>
                    <div className="mb-2.5 flex items-center gap-2" style={{ color: meta.color }}>
                      {group.category === 'default' ? null : <CategoryIcon category={group.category} size={15} />}
                      <h3 className="font-header text-xs font-black uppercase tracking-[0.22em]">{meta.label}</h3>
                      <span className="text-[9px] font-bold uppercase tracking-widest text-white/30">({group.items.length})</span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {group.items.map((entry, index) => renderCard(entry, index))}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((entry, index) => renderCard(entry, index))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
