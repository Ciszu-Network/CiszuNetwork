/**
 * Limpieza perezosa de pruebas limitadas vencidas.
 * Se ejecuta al abrir inventario/tienda/equipar: elimina la fila de prueba,
 * limpia cosméticos de perfil si estaban equipados y notifica al usuario.
 */
export async function expireTrials(admin: any, userId?: string): Promise<number> {
  const nowIso = new Date().toISOString();
  let query = admin
    .schema('muzicmania')
    .from('user_inventory')
    .select('user_id,item_id,equipped_slot,acquired_via,trial_expires_at')
    .eq('acquired_via', 'limited_trial')
    .not('trial_expires_at', 'is', null)
    .lte('trial_expires_at', nowIso);
  if (userId) query = query.eq('user_id', userId);
  const { data: expired } = await query;
  const rows = (Array.isArray(expired) ? expired : []) as Array<{
    user_id: string;
    item_id: string;
    equipped_slot?: string | null;
    trial_expires_at?: string | null;
  }>;
  if (rows.length === 0) return 0;

  const itemIds = Array.from(new Set(rows.map((row) => String(row.item_id))));
  const { data: itemRows } = await admin
    .schema('muzicmania')
    .from('shop_items')
    .select('id,slug,name,category,asset_key')
    .in('id', itemIds);
  const items = new Map(
    ((Array.isArray(itemRows) ? itemRows : []) as Array<{
      id: string;
      slug: string;
      name: string;
      category: string;
      asset_key: string;
    }>).map((item) => [String(item.id), item]),
  );

  let expiredCount = 0;
  for (const row of rows) {
    const { data: deleted } = await admin
      .schema('muzicmania')
      .from('user_inventory')
      .delete()
      .eq('user_id', row.user_id)
      .eq('item_id', row.item_id)
      .eq('acquired_via', 'limited_trial')
      .select('item_id');
    if (!deleted || (Array.isArray(deleted) && deleted.length === 0)) continue;
    expiredCount += 1;
    const item = items.get(String(row.item_id));
    if (item && row.user_id) {
      if (item.category === 'profile_frame') {
        await admin
          .schema('muzicmania')
          .from('profiles')
          .update({ profile_frame: 'default' })
          .eq('id', row.user_id)
          .eq('profile_frame', item.asset_key);
      } else if (item.category === 'title') {
        await admin
          .schema('muzicmania')
          .from('profiles')
          .update({ equipped_title: null, label_skin: null, label_skin_animated: false })
          .eq('id', row.user_id)
          .eq('equipped_title', item.asset_key);
      }
      await admin
        .schema('muzicmania')
        .from('notifications')
        .insert({
          user_id: row.user_id,
          kind: 'commerce',
          title: 'Prueba limitada terminada',
          body: `La prueba limitada de ${item.name} terminó. Ya puedes volver a conseguirla en Twangies.`,
          href: `/shop?item=${encodeURIComponent(item.slug)}`,
          metadata: { item_id: item.id, item_slug: item.slug, action: 'trial_expired' },
        })
        .then(() => undefined)
        .catch(() => undefined);
    }
  }
  return expiredCount;
}

export function trialMeta(metadata: Record<string, unknown> | null | undefined): {
  trialEnabled: boolean;
  trialHours: number;
  trialFree: boolean;
} {
  const meta = metadata ?? {};
  const enabled = meta.trial_enabled === true;
  const rawHours = Number(meta.trial_hours ?? 12);
  const hours = Number.isFinite(rawHours) ? Math.max(1, Math.min(12, Math.floor(rawHours))) : 12;
  const free = meta.trial_free !== false;
  return { trialEnabled: enabled, trialHours: hours, trialFree: free };
}
