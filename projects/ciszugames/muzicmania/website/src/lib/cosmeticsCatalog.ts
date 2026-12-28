import {
  DEFAULT_LABEL_SKIN_ID,
  DEFAULT_PROFILE_FRAME_ID,
  EARNED_LABEL_SKINS,
  PROFILE_FRAMES,
  PROFILE_TITLES,
  STAFF_LABEL_SKINS,
  STREAK_LABEL_SKINS,
  getProfileTitle,
  type ProfileTitleDef,
} from '@ciszu/ui';

export interface CosmeticLikeItem {
  id?: string;
  slug?: string;
  name?: string;
  description?: string;
  category?: string;
  asset_key?: string;
  rarity?: string;
  metadata?: Record<string, unknown> | null;
}

export const DEFAULT_ITEM_NAMES = {
  frame: 'Marco predeterminado',
  label: 'Apariencia predeterminada',
  arrow: 'Flecha clásica',
  particle: 'Partículas clásicas',
} as const;

export const DEFAULT_FRAME_ITEM: CosmeticLikeItem = {
  id: 'free-frame-default',
  slug: 'free_frame_default',
  name: DEFAULT_ITEM_NAMES.frame,
  description: 'Marco blanco clásico. Se usa automáticamente cuando no equipas otro marco.',
  category: 'profile_frame',
  rarity: 'common',
  asset_key: DEFAULT_PROFILE_FRAME_ID,
  metadata: { default: true, frame_id: DEFAULT_PROFILE_FRAME_ID, colors: ['#ffffff', '#e5e7eb', '#ffffff'], free: true },
};

export const DEFAULT_LABEL_ITEM: CosmeticLikeItem = {
  id: 'free-title-default',
  slug: 'free_title_default',
  name: DEFAULT_ITEM_NAMES.label,
  description: 'Nombre blanco clásico, sin animación. Es la apariencia por defecto para todos.',
  category: 'title',
  rarity: 'common',
  asset_key: DEFAULT_LABEL_SKIN_ID,
  metadata: { default: true, colors: ['#ffffff'], style: 'solid', animated: false, free: true },
};

export function isDefaultCosmetic(item?: CosmeticLikeItem | null): boolean {
  if (!item) return false;
  if (item.id === DEFAULT_FRAME_ITEM.id || item.id === DEFAULT_LABEL_ITEM.id) return true;
  if (item.id?.startsWith('free-')) {
    if (item.category === 'arrow_skin' && item.asset_key === 'default') return true;
    if (item.category === 'particle_skin' && item.asset_key === 'default') return true;
    if (item.category === 'profile_frame' && (item.asset_key === DEFAULT_PROFILE_FRAME_ID || item.asset_key === 'default')) return true;
    if (item.category === 'title' && (item.asset_key === DEFAULT_LABEL_SKIN_ID || item.asset_key === 'default')) return true;
  }
  if (item.category === 'profile_frame' && item.asset_key === DEFAULT_PROFILE_FRAME_ID) return true;
  if (item.category === 'title' && (item.asset_key === DEFAULT_LABEL_SKIN_ID || item.asset_key === 'default')) return true;
  if (item.category === 'arrow_skin' && item.asset_key === 'default') return true;
  if (item.category === 'particle_skin' && item.asset_key === 'default') return true;
  return Boolean(item.metadata?.default);
}

export function isEarnedOnlyCosmetic(item?: CosmeticLikeItem | null): boolean {
  if (!item) return false;
  if (item.metadata?.hidden_from_shop === true || item.metadata?.earned === true || item.metadata?.grant) return true;
  return Boolean(getProfileTitle(item.asset_key)?.earned);
}

export function isAnimatedCosmetic(item?: CosmeticLikeItem | null): boolean {
  if (!item) return false;
  if (item.metadata?.animated === true) return true;
  if (item.category === 'title') return Boolean(getProfileTitle(item.asset_key)?.animated) || item.asset_key === 'rainbow';
  return false;
}

export function titleDefForItem(item?: CosmeticLikeItem | null): ProfileTitleDef | undefined {
  if (!item) return undefined;
  return getProfileTitle(item.asset_key) ?? getProfileTitle(item.slug);
}

export const EARNED_COSMETIC_IDS = {
  frames: PROFILE_FRAMES.filter((frame) => frame.earned).map((frame) => frame.id),
  labels: EARNED_LABEL_SKINS.map((title) => title.id),
  staffLabels: STAFF_LABEL_SKINS.map((title) => title.id),
  streakLabels: STREAK_LABEL_SKINS.map((title) => title.id),
};

export const DEFAULT_FRAME_IDS = new Set<string>([
  DEFAULT_PROFILE_FRAME_ID,
  ...PROFILE_FRAMES.filter((frame) => !frame.premium && frame.id !== DEFAULT_PROFILE_FRAME_ID).map((frame) => frame.id),
  ...PROFILE_TITLES.filter((title) => title.earned).map((title) => title.id),
]);

/** Metadatos normalizados para previsualizar un título/estilo de nombre en inventario. */
export function labelSkinMetadata(assetKey: string): Record<string, unknown> | null {
  const def = getProfileTitle(assetKey);
  if (!def) return null;
  return {
    colors: def.colors,
    style: def.style,
    animated: Boolean(def.animated),
    frame_id: def.id,
    label: def.label,
    earned: def.earned ?? true,
  };
}
