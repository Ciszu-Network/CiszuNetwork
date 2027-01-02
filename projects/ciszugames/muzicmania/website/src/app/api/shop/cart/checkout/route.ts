import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../../auth/2fa/_lib';
import { executeShopCheckout, resolveShopSeason } from '@/lib/economy/shopCheckout';
import { createPurchaseNotification } from '../../_lib/purchaseNotifications';
import { isBotAccount } from '@/lib/botAccounts';
import type { ShopCurrency } from '@/lib/economy/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });

const schema = z.object({
  items: z.array(z.object({
    item_id: z.string().uuid(),
    quantity: z.coerce.number().int().min(1).max(999).optional(),
    currency: z.enum(['BEATZ', 'COINS']).optional(),
  })).min(1).max(50),
  idempotency_key: z.string().trim().min(8).max(160).optional(),
});

interface PackageRow {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  rarity: string;
  price_points: number;
  asset_key: string;
  metadata: Record<string, unknown> | null;
  enabled: boolean | null;
}

interface CheckoutLine {
  item_id: string;
  quantity: number;
  currency: ShopCurrency;
}

function insufficientPointsBody(required: number, balance: number) {
  const missing = Math.max(0, required - balance);
  return {
    error: 'insufficient_points',
    currency: 'BEATZ',
    missing,
    missing_points: missing,
    balance,
    balance_points: balance,
    required,
    required_points: required,
    message: `Te faltan ${missing} Beatz para completar la compra.`,
  };
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });

  const admin = adminClient() as any;
  const idempotencyKey = parsed.data.idempotency_key || `cart:${user.userId}:${globalThis.crypto.randomUUID()}`;
  const rawLines: CheckoutLine[] = parsed.data.items.map((line) => ({
    item_id: line.item_id,
    quantity: line.quantity ?? 1,
    currency: (line.currency ?? 'BEATZ') as ShopCurrency,
  }));

  // Los paquetes de skins viven en skin_packages (no en shop_items): se detectan
  // por id para comprarlos con la RPC purchase_skin_package y combinarlos con
  // líneas normales si el carrito es mixto.
  const uniqueIds = Array.from(new Set(rawLines.map((line) => line.item_id)));
  const { data: packageRows } = await admin
    .schema('muzicmania')
    .from('skin_packages')
    .select('id,slug,name,description,rarity,price_points,asset_key,metadata,enabled')
    .in('id', uniqueIds);
  const packagesById = new Map<string, PackageRow>(
    ((packageRows ?? []) as PackageRow[]).map((pkg) => [String(pkg.id), pkg]),
  );

  const packageLinesRaw = rawLines.filter((line) => packagesById.has(line.item_id));
  const itemLines = rawLines.filter((line) => !packagesById.has(line.item_id));

  const packageLines: CheckoutLine[] = [];
  for (const line of packageLinesRaw) {
    const existing = packageLines.find((entry) => entry.item_id === line.item_id);
    if (existing) existing.quantity += line.quantity;
    else packageLines.push({ ...line });
  }

  const season = await resolveShopSeason();
  const validatedPackages: Array<{ pkg: PackageRow; price: number }> = [];
  let packageTotalPoints = 0;

  if (packageLines.length > 0 && await isBotAccount(admin, user.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden comprar paquetes de skins.' }, { status: 403 });
  }

  for (const line of packageLines) {
    const pkg = packagesById.get(line.item_id)!;
    if (line.quantity !== 1) {
      return NextResponse.json({ error: 'invalid_quantity', message: 'Los paquetes solo pueden comprarse de uno en uno.' }, { status: 400 });
    }
    if (line.currency !== 'BEATZ') {
      return NextResponse.json({ error: 'coins_not_allowed', message: 'Los paquetes de skins solo se compran con Beatz.' }, { status: 400 });
    }
    if (pkg.enabled === false) return NextResponse.json({ error: 'package_not_found' }, { status: 404 });
    const meta = (pkg.metadata ?? {}) as Record<string, unknown>;
    if (meta.seasonal === true && Number(meta.season_month ?? 0) !== season.month && String(meta.season_slug ?? '') !== season.slug && String(meta.agenda_key ?? '') !== season.seasonKey) {
      return NextResponse.json({ error: 'item_not_available', message: 'Este paquete solo está disponible en su temporada.' }, { status: 409 });
    }

    const { data: componentRows } = await admin
      .schema('muzicmania')
      .from('skin_package_items')
      .select('role,shop_items(id,slug,category,asset_key)')
      .eq('package_id', pkg.id);
    const componentIds = ((componentRows ?? []) as Array<Record<string, any>>)
      .map((row) => String(row.shop_items?.id ?? ''))
      .filter(Boolean);
    if (componentIds.length === 0) return NextResponse.json({ error: 'package_not_found' }, { status: 404 });

    const { data: invRows } = await admin
      .schema('muzicmania')
      .from('user_inventory')
      .select('item_id,quantity,acquired_via')
      .eq('user_id', user.userId)
      .in('item_id', componentIds);
    const permanentOwned = new Set(
      ((invRows ?? []) as Array<Record<string, any>>)
        .filter((row) => Number(row.quantity ?? 0) > 0 && String(row.acquired_via ?? '') !== 'limited_trial')
        .map((row) => String(row.item_id)),
    );
    const missingIds = componentIds.filter((id) => !permanentOwned.has(id));
    if (missingIds.length === 0) {
      return NextResponse.json({ error: 'already_owned', message: 'Ya posees este paquete completo.' }, { status: 409 });
    }
    if (missingIds.length < componentIds.length) {
      const missing = ((componentRows ?? []) as Array<Record<string, any>>)
        .filter((row) => missingIds.includes(String(row.shop_items?.id ?? '')))
        .map((row) => ({
          item_id: String(row.shop_items?.id ?? ''),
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

    const price = Number(pkg.price_points ?? 0);
    packageTotalPoints += price;
    validatedPackages.push({ pkg, price });
  }

  let itemBody: Record<string, any> = {};
  if (itemLines.length > 0) {
    if (validatedPackages.length > 0) {
      // Valida los artículos normales (propiedad, monedas, descuentos y saldo)
      // antes de cobrar nada; el saldo debe cubrir también los paquetes.
      const quote = await executeShopCheckout({
        admin,
        user: { userId: user.userId, email: user.email ?? null },
        lines: itemLines,
        source: 'cart',
        idempotencyKey,
        validateOnly: true,
      });
      if (quote.status !== 200) return NextResponse.json(quote.body, { status: quote.status });
      const quoteBody = quote.body as Record<string, any>;
      const walletPoints = Number(quoteBody.wallet_points ?? 0);
      const itemsRequired = Number(quoteBody.total_points ?? 0);
      if (itemsRequired + packageTotalPoints > walletPoints) {
        return NextResponse.json(insufficientPointsBody(itemsRequired + packageTotalPoints, walletPoints), { status: 409 });
      }
    }
    const result = await executeShopCheckout({
      admin,
      user: { userId: user.userId, email: user.email ?? null },
      lines: itemLines,
      source: 'cart',
      idempotencyKey,
    });
    if (result.status !== 200) return NextResponse.json(result.body, { status: result.status });
    itemBody = result.body as Record<string, any>;
  } else if (validatedPackages.length > 0) {
    const { data: wallet } = await admin
      .schema('muzicmania')
      .from('wallets')
      .select('points')
      .eq('user_id', user.userId)
      .maybeSingle();
    const walletPoints = Number(wallet?.points ?? 0);
    if (walletPoints < packageTotalPoints) {
      return NextResponse.json(insufficientPointsBody(packageTotalPoints, walletPoints), { status: 409 });
    }
  }

  let lastPackagePoints: number | null = null;
  const packageResultLines: Array<Record<string, unknown>> = [];
  const idempotencyTail = idempotencyKey.slice(-64);
  for (const entry of validatedPackages) {
    const rpcKey = `cart:${entry.pkg.id}:${idempotencyTail}`;
    const { data, error } = await admin.schema('muzicmania').rpc('purchase_skin_package', {
      p_user_id: user.userId,
      p_package_id: entry.pkg.id,
      p_idempotency_key: rpcKey,
    });
    if (error) {
      const message = String(error.message ?? '');
      if (message.includes('insufficient_points')) {
        return NextResponse.json({
          ...insufficientPointsBody(packageTotalPoints, Number(itemBody.points ?? 0)),
          message: 'No tienes Beatz suficientes para completar la compra.',
        }, { status: 409 });
      }
      if (message.includes('already_owned')) {
        return NextResponse.json({ error: 'already_owned', message: 'Ya posees este paquete.' }, { status: 409 });
      }
      if (message.includes('item_not_available')) {
        return NextResponse.json({ error: 'item_not_available' }, { status: 409 });
      }
      if (message.includes('package_not_found')) {
        return NextResponse.json({ error: 'package_not_found' }, { status: 404 });
      }
      console.error('[shop/cart/checkout] package purchase failed', message.slice(0, 200));
      return NextResponse.json({ error: 'package_purchase_failed' }, { status: 500 });
    }
    const rpcResult = (Array.isArray(data) ? data[0] : data) ?? {};
    lastPackagePoints = Number(rpcResult.points ?? lastPackagePoints ?? 0);
    packageResultLines.push({
      item_id: entry.pkg.id,
      slug: entry.pkg.slug,
      name: entry.pkg.name,
      description: entry.pkg.description ?? '',
      category: 'bundle',
      rarity: entry.pkg.rarity,
      asset_key: entry.pkg.asset_key,
      metadata: entry.pkg.metadata ?? null,
      quantity: 1,
      currency: 'BEATZ',
      unit_price_points: entry.price,
      unit_price_coins: 0,
      base_price_points: entry.price,
      discount: null,
    });
  }

  let body: Record<string, any>;
  if (validatedPackages.length === 0) {
    body = itemBody;
  } else if (itemLines.length === 0) {
    body = {
      ok: true,
      order_id: null,
      points: lastPackagePoints ?? 0,
      total_points: packageTotalPoints,
      total_coins: 0,
      item_count: packageResultLines.length,
      unit_count: packageResultLines.length,
      currency: 'BEATZ',
      created_at: new Date().toISOString(),
      idempotent: false,
      lines: packageResultLines,
    };
  } else {
    const itemTotalCoins = Number(itemBody.total_coins ?? 0);
    body = {
      ...itemBody,
      ok: true,
      points: lastPackagePoints ?? Math.max(0, Number(itemBody.points ?? 0) - packageTotalPoints),
      total_points: Number(itemBody.total_points ?? 0) + packageTotalPoints,
      total_coins: itemTotalCoins,
      item_count: Number(itemBody.item_count ?? itemLines.length) + packageResultLines.length,
      unit_count: Number(itemBody.unit_count ?? 0) + packageResultLines.length,
      currency: itemTotalCoins > 0 ? 'MIXED' : 'BEATZ',
      lines: [
        ...(Array.isArray(itemBody.lines) ? itemBody.lines : []),
        ...packageResultLines,
      ],
    };
  }

  const [notificationCreated] = await Promise.all([
    createPurchaseNotification({
      admin,
      userId: user.userId,
      orderId: body.order_id ?? null,
      lines: body.lines ?? [],
      source: 'cart',
      idempotent: Boolean(body.idempotent),
    }),
    admin.schema('muzicmania').from('shop_carts').delete().eq('user_id', user.userId).then(() => undefined).catch(() => undefined),
  ]);
  return NextResponse.json({ ...body, notification_created: notificationCreated }, { status: 200 });
}
