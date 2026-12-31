import type { ShopCreator, ShopItem, SkinPackage } from '@/lib/economy/types';
import { FREE_ARROW_SKINS, getArrowSkin, getArrowSkinVisual } from '@/lib/arrowSkins';
import { FREE_TAIL_SKINS, getTailSkin, getTailSkinVisual } from '@/lib/tailSkins';
import { tailAssetId } from '@/lib/skinPalettes';

export function packageForArrow(arrowId: string): SkinPackage {
  const arrow = getArrowSkin(arrowId);
  const visual = getArrowSkinVisual(arrowId);
  const tailVisual = getTailSkinVisual(tailAssetId(arrowId));
  const arrowItem: ShopItem = {
    id: `free-arrow-${arrowId}`,
    slug: `free_arrow_${arrowId}`,
    name: arrow.name,
    description: arrow.description,
    category: 'arrow_skin',
    rarity: 'common',
    price_points: 0,
    asset_key: arrowId,
    metadata: { colors: visual.colors, shape: visual.shape, glow: visual.glow, free: true },
    owned: true,
    permanent_owned: true,
    equippedSlot: null,
  };
  const tailItem: ShopItem = {
    id: `free-tail-${arrowId}`,
    slug: `free_tail_${arrowId}`,
    name: `${arrow.name} · Estela`,
    description: `Estela de ${arrow.name}`,
    category: 'tail_skin',
    rarity: 'common',
    price_points: 0,
    asset_key: tailAssetId(arrowId),
    metadata: { colors: tailVisual.colors, shape: tailVisual.shape, pattern: tailVisual.pattern, free: true },
    owned: true,
    permanent_owned: true,
    equippedSlot: null,
  };
  return {
    id: `free-pkg-${arrowId}`,
    slug: `pkg_${arrowId}`,
    name: `${arrow.name} · Pack`,
    description: `${arrow.description} Incluye flecha y estela.`,
    rarity: 'common',
    price_points: 0,
    asset_key: arrowId,
    metadata: { arrow_asset: arrowId, tail_asset: tailAssetId(arrowId), colors: visual.colors, shape: visual.shape, free: true },
    components: [arrowItem, tailItem],
    owned: true,
    owned_arrow: true,
    owned_tail: true,
    free: true,
  };
}

export function freeSkinPackages(): SkinPackage[] {
  return Array.from(FREE_ARROW_SKINS).map((arrowId) => packageForArrow(arrowId));
}

const OFFICIAL_MUZICMANIA: ShopCreator = {
  id: null,
  name: 'MuzicMania',
  username: 'muzicmania',
  avatar_url: null,
  verified: true,
};

/**
 * Convierte un paquete en una forma compatible con ShopItem para reutilizar
 * CreatorLine, InteractionButtons, PriceDisplay y los items del carrito.
 */
export function packageAsShopItem(pkg: SkinPackage): ShopItem {
  const effective = Number(pkg.effective_price_points ?? pkg.price_points ?? 0);
  const list = Math.max(effective, Number(pkg.list_price_points ?? effective));
  return {
    id: pkg.id,
    slug: pkg.slug,
    name: pkg.name,
    description: pkg.description,
    category: 'bundle',
    rarity: pkg.rarity,
    price_points: effective,
    effective_price_points: effective,
    base_price_points: list,
    list_price_points: list,
    asset_key: pkg.asset_key,
    metadata: pkg.metadata ?? null,
    owned: Boolean(pkg.owned),
    permanent_owned: Boolean(pkg.owned),
    equippedSlot: null,
    seasonal: pkg.seasonal,
    season_month: pkg.season_month ?? null,
    season_slug: pkg.season_slug ?? null,
    favorite_count: Number(pkg.favorite_count ?? 0),
    save_count: Number(pkg.save_count ?? 0),
    wish_count: Number(pkg.wish_count ?? 0),
    is_favorite: Boolean(pkg.is_favorite),
    is_saved: Boolean(pkg.is_saved),
    is_wished: Boolean(pkg.is_wished),
    publisher: pkg.publisher ?? OFFICIAL_MUZICMANIA,
    author: pkg.author ?? OFFICIAL_MUZICMANIA,
  };
}

export function packageComponentKeys(pkg: SkinPackage): { arrowAsset: string; tailAsset: string } {
  const arrow = pkg.components.find((component) => component.category === 'arrow_skin');
  const tail = pkg.components.find((component) => component.category === 'tail_skin');
  const arrowAsset = String(arrow?.asset_key ?? pkg.metadata?.arrow_asset ?? pkg.asset_key ?? '');
  const tailAsset = String(tail?.asset_key ?? pkg.metadata?.tail_asset ?? (arrowAsset ? tailAssetId(arrowAsset) : ''));
  return { arrowAsset, tailAsset };
}

export function packageIsVisibleForSeason(pkg: SkinPackage, month: number): boolean {
  if (!pkg.seasonal) return true;
  return Number(pkg.season_month ?? 0) === month;
}

export function packageOwnedAssetKeys(pkg: SkinPackage): string[] {
  return pkg.components
    .filter((component) => component.permanent_owned ?? component.owned)
    .map((component) => String(component.asset_key));
}

export function freeTailFor(arrowId: string): string {
  const tailId = tailAssetId(arrowId);
  return FREE_TAIL_SKINS.has(tailId) ? tailId : tailId;
}

export function tailEntryFor(assetKey: string): { tailId: string; tailName: string } {
  const tail = getTailSkin(assetKey);
  return { tailId: tail.id, tailName: tail.name };
}
