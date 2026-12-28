export interface GrantedItemPayload {
  id?: string;
  slug?: string;
  name: string;
  description?: string;
  category?: string;
  rarity?: string;
  asset_key?: string;
  metadata?: Record<string, unknown> | null;
  quantity?: number;
}

export const ITEMS_GRANTED_EVENT = 'muzic:items-granted';

/** Anuncia al usuario (toast + modal + notificación ya creada en servidor) que obtuvo artículos. */
export function announceItemsGranted(items: GrantedItemPayload | Array<GrantedItemPayload> | null | undefined): void {
  if (typeof window === 'undefined') return;
  const list = (Array.isArray(items) ? items : items ? [items] : []).filter(
    (item): item is GrantedItemPayload => Boolean(item && typeof item.name === 'string' && item.name.trim()),
  );
  if (list.length === 0) return;
  try {
    window.dispatchEvent(new CustomEvent(ITEMS_GRANTED_EVENT, { detail: { items: list } }));
  } catch {
    /* sin window */
  }
}
