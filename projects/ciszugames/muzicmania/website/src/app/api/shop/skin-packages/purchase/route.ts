import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';
import { expireTrials } from '@/lib/economy/trials';
import { resolveAgendaContext } from '@/lib/agendaServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const schema = z.object({
  package_id: z.string().uuid(),
  idempotency_key: z.string().trim().min(8).max(160).optional(),
});

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });

  const admin = adminClient() as any;
  if (await isBotAccount(admin, user.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden comprar paquetes de skins.' }, { status: 403 });
  }
  await expireTrials(admin, user.userId);

  const { data: pkg } = await admin
    .schema('muzicmania')
    .from('skin_packages')
    .select('id,slug,name,price_points,metadata,enabled')
    .eq('id', parsed.data.package_id)
    .maybeSingle();
  if (!pkg || pkg.enabled === false) return NextResponse.json({ error: 'package_not_found' }, { status: 404 });
  const meta = (pkg.metadata ?? {}) as Record<string, unknown>;
  const season = (await resolveAgendaContext(new Date(), user.userId)).season;
  if (meta.seasonal === true && Number(meta.season_month ?? 0) !== season.month && String(meta.season_slug ?? '') !== season.slug && String(meta.agenda_key ?? '') !== season.seasonKey) {
    return NextResponse.json({ error: 'item_not_available', message: 'Este paquete solo está disponible en su temporada.' }, { status: 409 });
  }

  const { data: componentRows } = await admin
    .schema('muzicmania')
    .from('skin_package_items')
    .select('role,shop_items(id,slug,category,asset_key)')
    .eq('package_id', parsed.data.package_id);
  const componentIds = ((componentRows ?? []) as Array<any>).map((row) => String(row.shop_items?.id ?? '')).filter(Boolean);
  const { data: invRows } = componentIds.length > 0
    ? await admin.schema('muzicmania').from('user_inventory')
      .select('item_id,quantity,acquired_via,trial_expires_at').eq('user_id', user.userId).in('item_id', componentIds)
    : { data: [] };
  const nowMs = Date.now();
  const ownedIds = new Set(
    ((invRows ?? []) as Array<any>)
      .filter((row) => Number(row.quantity ?? 0) > 0 && String(row.acquired_via ?? '') !== 'limited_trial')
      .map((row) => String(row.item_id)),
  );
  const missingIds = componentIds.filter((id) => !ownedIds.has(id));
  if (missingIds.length === 0) {
    return NextResponse.json({ error: 'already_owned', message: 'Ya posees todos los artículos de este paquete.' }, { status: 409 });
  }
  if (ownedIds.size > 0) {
    const missing = ((componentRows ?? []) as Array<any>)
      .filter((row) => missingIds.includes(String(row.shop_items?.id ?? '')))
      .map((row) => ({
        item_id: String(row.shop_items?.id),
        slug: String(row.shop_items?.slug ?? ''),
        category: String(row.shop_items?.category ?? ''),
        asset_key: String(row.shop_items?.asset_key ?? ''),
        role: String(row.role ?? ''),
      }));
    return NextResponse.json({
      error: 'package_partial',
      message: 'Ya posees parte del paquete. Compra únicamente el artículo que te falta.',
      missing,
    }, { status: 409 });
  }

  const { data, error } = await admin.schema('muzicmania').rpc('purchase_skin_package', {
    p_user_id: user.userId,
    p_package_id: parsed.data.package_id,
    p_idempotency_key: parsed.data.idempotency_key || `pkg:${user.userId}:${parsed.data.package_id}:${globalThis.crypto.randomUUID()}`,
  });
  if (error) {
    const message = String(error.message ?? '');
    if (message.includes('insufficient_points')) return NextResponse.json({ error: 'insufficient_points', message: 'No tienes Beatz suficientes para este paquete.' }, { status: 409 });
    if (message.includes('already_owned')) return NextResponse.json({ error: 'already_owned', message: 'Ya posees este paquete.' }, { status: 409 });
    if (message.includes('item_not_available')) return NextResponse.json({ error: 'item_not_available' }, { status: 409 });
    if (message.includes('package_not_found')) return NextResponse.json({ error: 'package_not_found' }, { status: 404 });
    console.error('[shop/skin-packages/purchase] failed', message.slice(0, 200));
    return NextResponse.json({ error: 'package_purchase_failed' }, { status: 500 });
  }
  const result = (Array.isArray(data) ? data[0] : data) ?? {};
  return NextResponse.json({ ...result, ok: true }, { headers: { 'Cache-Control': 'no-store' } });
}
