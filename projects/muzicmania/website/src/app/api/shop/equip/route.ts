import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const schema = z.object({ item_id: z.string().uuid() });

function logFailure(stage: string, details: Record<string, string>) {
  console.error(`[shop/equip] ${stage}`, details);
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });

  const admin = adminClient() as any;
  if (await isBotAccount(admin, user.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden equipar cosméticos.' }, { status: 403 });
  }
  const { data: item } = await admin
    .schema('muzicmania')
    .from('shop_items')
    .select('id,category,asset_key,name')
    .eq('id', parsed.data.item_id)
    .maybeSingle();

  const { error } = await admin.schema('muzicmania').rpc('equip_item', {
    p_user_id: user.userId,
    p_item_id: parsed.data.item_id,
  });
  if (error) {
    const message = typeof error.message === 'string' ? error.message : '';
    if (message.includes('not_owned')) return NextResponse.json({ error: 'not_owned' }, { status: 409 });
    if (message.includes('not_equippable')) return NextResponse.json({ error: 'not_equippable', message: 'Este objeto no se puede equipar.' }, { status: 409 });
    logFailure('rpc failed', { userId: user.userId, message: message.slice(0, 200) });
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }

  const category = item?.category ? String(item.category) : null;
  let profileFrame: string | null | undefined;
  let equippedTitle: string | null | undefined;
  if (category === 'profile_frame') profileFrame = String(item?.asset_key ?? 'muzicmania');
  if (category === 'title') equippedTitle = String(item?.asset_key ?? '');

  return NextResponse.json({
    ok: true,
    category,
    asset_key: item?.asset_key ?? null,
    name: item?.name ?? null,
    ...(category === 'profile_frame' ? { profile_frame: profileFrame } : {}),
    ...(category === 'title' ? { equipped_title: equippedTitle } : {}),
  });
}
