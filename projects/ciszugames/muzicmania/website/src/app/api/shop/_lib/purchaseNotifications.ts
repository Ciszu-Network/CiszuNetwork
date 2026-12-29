export interface PurchaseNotificationLine {
  item_id?: string;
  slug?: string;
  name?: string;
  category?: string;
  quantity?: number;
  currency?: string;
}

/**
 * Crea la notificación persistente de compra en `muzicmania.notifications`
 * (kind `commerce`). Es idempotente por `order_id` y nunca bloquea la compra
 * si falla el insert.
 */
export async function createPurchaseNotification(opts: {
  admin: any;
  userId: string;
  orderId: string | null | undefined;
  lines: PurchaseNotificationLine[];
  source: 'direct' | 'cart';
  idempotent?: boolean;
}): Promise<boolean> {
  const { admin, userId, orderId, lines, source, idempotent } = opts;
  if (idempotent) return false;
  if (!Array.isArray(lines) || lines.length === 0) return false;
  try {
    if (orderId) {
      const { data: existing } = await admin
        .schema('muzicmania')
        .from('notifications')
        .select('id')
        .eq('user_id', userId)
        .eq('kind', 'commerce')
        .contains('metadata', { order_id: orderId })
        .limit(1);
      if (Array.isArray(existing) && existing.length > 0) return false;
    }

    const itemIds = Array.from(new Set(lines.map((line) => String(line.item_id ?? '')).filter(Boolean)));
    let itemMap = new Map<string, {
      id: string;
      slug: string;
      name: string;
      description: string | null;
      category: string;
      rarity: string;
      asset_key: string;
      metadata: Record<string, unknown> | null;
    }>();
    if (itemIds.length > 0) {
      const { data: rows } = await admin
        .schema('muzicmania')
        .from('shop_items')
        .select('id,slug,name,description,category,rarity,asset_key,metadata')
        .in('id', itemIds);
      itemMap = new Map(
        ((Array.isArray(rows) ? rows : []) as Array<{
          id: string;
          slug: string;
          name: string;
          description: string | null;
          category: string;
          rarity: string;
          asset_key: string;
          metadata: Record<string, unknown> | null;
        }>).map((row) => [String(row.id), row]),
      );
    }

    const enriched = lines.map((line) => {
      const row = itemMap.get(String(line.item_id ?? ''));
      const quantity = Math.max(1, Math.trunc(Number(line.quantity) || 1));
      return {
        id: row?.id ?? String(line.item_id ?? ''),
        slug: row?.slug ?? String(line.slug ?? ''),
        name: row?.name ?? String(line.name ?? 'Artículo'),
        description: row?.description ?? '',
        category: row?.category ?? String(line.category ?? 'title'),
        rarity: row?.rarity ?? 'common',
        asset_key: row?.asset_key ?? (row?.slug ?? String(line.slug ?? 'default')),
        metadata: row?.metadata ?? null,
        quantity,
      };
    });

    const primary = enriched[0];
    if (!primary || !primary.slug || !primary.name) return false;
    const totalUnits = enriched.reduce((sum, entry) => sum + entry.quantity, 0);
    const names = enriched.map((entry) => `${entry.name}${entry.quantity > 1 ? ` x${entry.quantity}` : ''}`);
    const title = enriched.length === 1
      ? `Compraste ${primary.name}${primary.quantity > 1 ? ` x${primary.quantity}` : ''}`
      : `Compra completada · ${enriched.length} artículo(s)`;
    const body = enriched.length === 1
      ? `${primary.name} ya está en tu inventario. Puedes equiparlo desde tu perfil.`
      : `Recibiste: ${names.join(', ')}. Ya están en tu inventario y disponibles para equipar.`;

    const metadata: Record<string, unknown> = {
      order_id: orderId ?? null,
      purchase: true,
      source,
      item_id: primary.id,
      item_slug: primary.slug,
      item_name: primary.name,
      description: primary.description,
      category: primary.category,
      rarity: primary.rarity,
      asset_key: primary.asset_key,
      quantity: primary.quantity,
      total_units: totalUnits,
      metadata: primary.metadata,
      items: enriched.map((entry) => ({
        item_id: entry.id,
        item_slug: entry.slug,
        item_name: entry.name,
        category: entry.category,
        rarity: entry.rarity,
        asset_key: entry.asset_key,
        quantity: entry.quantity,
      })),
    };

    const { error } = await admin
      .schema('muzicmania')
      .from('notifications')
      .insert({
        user_id: userId,
        kind: 'commerce',
        title,
        body,
        href: '/inventory',
        metadata,
      });
    if (error) {
      console.error('[shop] purchase notification insert failed', { userId, orderId, message: String(error.message ?? '').slice(0, 200) });
      return false;
    }
    return true;
  } catch (error) {
    console.error('[shop] purchase notification failed', { userId, orderId, message: error instanceof Error ? error.message.slice(0, 200) : 'unknown' });
    return false;
  }
}
