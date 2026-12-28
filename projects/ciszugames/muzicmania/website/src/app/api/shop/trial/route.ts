import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';
import { expireTrials, trialMeta } from '@/lib/economy/trials';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });

const schema = z.object({
  item_id: z.string().uuid(),
  action: z.enum(['claim', 'grant_ticket']).optional().default('claim'),
  tickets: z.coerce.number().int().min(0).max(100).optional(),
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
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden usar pruebas limitadas.' }, { status: 403 });
  }
  await expireTrials(admin, user.userId);

  const { data: item } = await admin
    .schema('muzicmania')
    .from('shop_items')
    .select('id,name,slug,category,metadata,enabled')
    .eq('id', parsed.data.item_id)
    .maybeSingle();
  if (!item || item.enabled === false) return NextResponse.json({ error: 'item_not_found' }, { status: 404 });
  const meta = trialMeta(item.metadata as Record<string, unknown> | null);
  if (!meta.trialEnabled || !['arrow_skin', 'particle_skin', 'character_skin'].includes(String(item.category))) {
    return NextResponse.json({ error: 'trial_not_enabled' }, { status: 409 });
  }

  if (parsed.data.action === 'grant_ticket') {
    const { data, error } = await admin.schema('muzicmania').rpc('grant_trial_ticket_booster', {
      p_user_id: user.userId,
      p_item_id: item.id,
      p_count: 1,
    });
    if (error) {
      const message = String(error.message ?? '');
      if (message.includes('already_owned')) {
        return NextResponse.json({ error: 'already_owned', message: 'Ya posees este artículo.' }, { status: 409 });
      }
      if (message.includes('booster_not_owned')) {
        return NextResponse.json({ error: 'booster_not_owned', message: 'No tienes Ticket de Prueba en el inventario.' }, { status: 409 });
      }
      if (message.includes('ticket_limit_reached')) {
        return NextResponse.json({ error: 'ticket_limit_reached', message: 'Ya tienes el máximo de 100 tickets para este artículo.' }, { status: 409 });
      }
      if (message.includes('trial_not_enabled')) return NextResponse.json({ error: 'trial_not_enabled' }, { status: 409 });
      if (message.includes('item_not_found')) return NextResponse.json({ error: 'item_not_found' }, { status: 404 });
      console.error('[shop/trial] grant ticket failed', message.slice(0, 200));
      return NextResponse.json({ error: 'ticket_grant_failed' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, ...(data ?? {}) }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const { data: ticket } = await admin
    .schema('muzicmania')
    .from('shop_item_trial_tickets')
    .select('quantity,free_claimed')
    .eq('user_id', user.userId)
    .eq('item_id', item.id)
    .maybeSingle();
  const available = Number(ticket?.quantity ?? 0);
  const freeAvailable = !ticket?.freeClaimed && meta.trialFree;
  const requested = parsed.data.tickets ?? 0;

  if (requested === 0 && !freeAvailable) {
    return NextResponse.json({ error: 'no_trial_tickets', message: 'Ya usaste la prueba gratis. Necesitas tickets de prueba para ampliarla.' }, { status: 409 });
  }
  if (requested > 0 && available < requested) {
    return NextResponse.json({ error: 'no_trial_tickets', message: `Solo tienes ${available} ticket(s) de prueba para este artículo.` }, { status: 409 });
  }

  const { data, error } = await admin.schema('muzicmania').rpc('claim_item_trial', {
    p_user_id: user.userId,
    p_item_id: item.id,
    p_tickets: requested,
  });
  if (error) {
    const message = String(error.message ?? '');
    if (message.includes('already_owned')) {
      return NextResponse.json({ error: 'already_owned', message: 'Ya posees este artículo.' }, { status: 409 });
    }
    if (message.includes('no_trial_tickets')) {
      return NextResponse.json({ error: 'no_trial_tickets', message: 'No tienes tickets de prueba disponibles para este artículo.' }, { status: 409 });
    }
    if (message.includes('trial_not_enabled')) {
      return NextResponse.json({ error: 'trial_not_enabled' }, { status: 409 });
    }
    if (message.includes('item_not_found')) {
      return NextResponse.json({ error: 'item_not_found' }, { status: 404 });
    }
    console.error('[shop/trial] claim failed', message.slice(0, 200));
    return NextResponse.json({ error: 'trial_failed' }, { status: 500 });
  }
  return NextResponse.json({ ok: true, ...(data ?? {}) }, { headers: { 'Cache-Control': 'no-store' } });
}
