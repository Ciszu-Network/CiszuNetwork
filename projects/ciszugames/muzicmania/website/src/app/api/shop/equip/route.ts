import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';
import { expireTrials } from '@/lib/economy/trials';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const CATEGORIES = ['arrow_skin', 'tail_skin', 'particle_skin', 'profile_frame', 'title', 'profile_banner'] as const;
const schema = z.object({
  item_id: z.string().uuid().optional(),
  category: z.enum(CATEGORIES).optional(),
}).refine((value) => Boolean(value.item_id) !== Boolean(value.category), { message: 'Indica item_id o category, no ambos.' });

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
  await expireTrials(admin, user.userId);
  if (await isBotAccount(admin, user.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden equipar cosméticos.' }, { status: 403 });
  }
  // Volver al cosmético gratuito/predeterminado: limpia el slot de esa categoría.
  if (parsed.data.category) {
    const category = parsed.data.category;
    if (category === 'profile_frame' || category === 'title' || category === 'arrow_skin' || category === 'tail_skin' || category === 'particle_skin' || category === 'profile_banner') {
      const { data: categoryItems } = await admin
        .schema('muzicmania')
        .from('shop_items')
        .select('id')
        .eq('category', category);
      const ids = ((categoryItems ?? []) as Array<{ id?: string }>).map((row) => String(row.id ?? '')).filter(Boolean);
      let query = admin.schema('muzicmania').from('user_inventory').update({ equipped_slot: null }).eq('user_id', user.userId);
      query = ids.length > 0 ? query.in('item_id', ids) : query.eq('equipped_slot', category);
      const { error: clearError } = await query;
      if (clearError) return NextResponse.json({ error: 'internal_error' }, { status: 500 });
      if (category === 'profile_frame') {
        await admin.schema('muzicmania').from('profiles').update({ profile_frame: 'default' }).eq('id', user.userId);
      } else if (category === 'title') {
        await admin.schema('muzicmania').from('profiles').update({ equipped_title: null, label_skin: null, label_skin_animated: false }).eq('id', user.userId);
      }
      return NextResponse.json({
        ok: true,
        category,
        asset_key: 'default',
        name: 'Predeterminado',
        ...(category === 'profile_frame' ? { profile_frame: 'default' } : {}),
        ...(category === 'title' ? { equipped_title: null, label_skin: null, label_skin_animated: false } : {}),
      });
    }
  }
  if (!parsed.data.item_id) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  const { data: item } = await admin
    .schema('muzicmania')
    .from('shop_items')
    .select('id,category,asset_key,name,metadata')
    .eq('id', parsed.data.item_id)
    .maybeSingle();
  if (item?.category === 'character_skin') {
    return NextResponse.json({ error: 'feature_locked_beta', message: 'Los personajes están bloqueados durante la beta.' }, { status: 403 });
  }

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
  let labelAnimated: boolean | undefined;
  if (category === 'profile_frame') profileFrame = String(item?.asset_key ?? 'default');
  if (category === 'title') {
    equippedTitle = String(item?.asset_key ?? '');
    const animated = Boolean((item?.metadata as Record<string, unknown> | null)?.animated);
    labelAnimated = animated;
    await admin.schema('muzicmania').from('profiles').update({
      equipped_title: equippedTitle,
      label_skin: null,
      label_skin_animated: animated,
    }).eq('id', user.userId);
  }

  return NextResponse.json({
    ok: true,
    category,
    asset_key: item?.asset_key ?? null,
    name: item?.name ?? null,
    metadata: item?.metadata ?? null,
    ...(category === 'profile_frame' ? { profile_frame: profileFrame } : {}),
    ...(category === 'title' ? { equipped_title: equippedTitle, label_skin: null, label_skin_animated: labelAnimated } : {}),
  });
}
