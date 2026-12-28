import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const schema = z.object({
  slug: z.string().trim().min(1).max(60),
  item_id: z.string().uuid().optional(),
});

function statusFrom(until: unknown) {
  const ts = typeof until === 'string' ? Date.parse(until) : NaN;
  const active = Number.isFinite(ts) && ts > Date.now();
  return {
    active,
    multiplier: active ? 2 : 1,
    until: active && typeof until === 'string' ? until : null,
    remainingMs: active ? Math.max(0, ts - Date.now()) : 0,
  };
}

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const admin = adminClient() as any;
  const { data, error } = await admin
    .schema('muzicmania')
    .from('profiles')
    .select('xp_booster_until')
    .eq('id', user.userId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'xp_booster_load_failed' }, { status: 500 });
  return NextResponse.json(statusFrom(data?.xp_booster_until), { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });

  const admin = adminClient() as any;
  if (await isBotAccount(admin, user.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden usar potenciadores.' }, { status: 403 });
  }

  const { data: boosterItem } = await admin
    .schema('muzicmania')
    .from('shop_items')
    .select('id,category,metadata')
    .eq('slug', parsed.data.slug)
    .maybeSingle();
  const isWishTicket = String((boosterItem?.metadata as Record<string, unknown> | null)?.booster_type ?? '') === 'wish_ticket'
    || parsed.data.slug === 'booster_wish_ticket' || parsed.data.slug === 'wish_ticket';
  if (isWishTicket) {
    const { data: wishData, error: wishError } = await admin.schema('muzicmania').rpc('activate_wish_ticket', {
      p_user_id: user.userId,
      p_item_id: parsed.data.item_id ?? null,
    });
    if (wishError) {
      const message = String(wishError.message ?? '');
      if (message.includes('booster_not_owned')) {
        return NextResponse.json({ error: 'booster_not_owned', message: 'No tienes Ticket Deseado en el inventario.' }, { status: 409 });
      }
      if (message.includes('no_wishes')) {
        return NextResponse.json({ error: 'no_wishes', message: 'Marca primero algún artículo como deseado.' }, { status: 409 });
      }
      if (message.includes('already_owned')) {
        return NextResponse.json({ error: 'already_owned', message: 'Ya posees ese artículo.' }, { status: 409 });
      }
      if (message.includes('item_not_found')) {
        return NextResponse.json({ error: 'item_not_found', message: 'El artículo deseado ya no está disponible.' }, { status: 404 });
      }
      console.error('[economy/booster] wish ticket failed', message.slice(0, 200));
      return NextResponse.json({ error: 'wish_ticket_failed' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, kind: 'wish_ticket', ...(wishData ?? {}) }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const { data, error } = await admin.schema('muzicmania').rpc('activate_xp_booster', {
    p_user_id: user.userId,
    p_slug: parsed.data.slug,
  });
  if (error) {
    const message = String(error.message ?? '');
    if (message.includes('booster_not_owned')) {
      return NextResponse.json({ error: 'booster_not_owned', message: 'No tienes ese potenciador en el inventario.' }, { status: 409 });
    }
    if (message.includes('invalid_booster')) {
      return NextResponse.json({ error: 'invalid_booster', message: 'Ese objeto no es un potenciador x2 EXP válido.' }, { status: 400 });
    }
    console.error('[economy/booster] activate failed', message.slice(0, 200));
    return NextResponse.json({ error: 'xp_booster_failed' }, { status: 500 });
  }

  const payload = (data ?? {}) as { until?: string; name?: string; added_minutes?: number };
  return NextResponse.json({
    ok: true,
    status: statusFrom(payload.until),
    booster: { name: payload.name, added_minutes: payload.added_minutes },
  }, { headers: { 'Cache-Control': 'no-store' } });
}
