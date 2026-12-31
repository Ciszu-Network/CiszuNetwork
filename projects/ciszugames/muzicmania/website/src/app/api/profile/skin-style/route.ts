import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';
import { expireTrials } from '@/lib/economy/trials';
import { getMuzicPremiumState } from '@/lib/premium/server';
import {
  clearMissingPaletteRefs,
  defaultSkinSet,
  maxPalettesPerScope,
  maxSkinSets,
  sanitizeLoadout,
  sanitizePalettes,
  sanitizeSkinSets,
  type SkinLoadout,
  type SkinPalette,
  type SkinSet,
} from '@/lib/skinPalettes';
import { FREE_ARROW_SKINS } from '@/lib/arrowSkins';
import { FREE_TAIL_SKINS } from '@/lib/tailSkins';
import { FREE_PARTICLE_SKINS } from '@/lib/particleSkins';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });

interface StyleState {
  palettes: SkinPalette[];
  loadout: SkinLoadout;
  sets: SkinSet[];
}

async function resolvePremium(userId: string): Promise<boolean> {
  try {
    const state = await getMuzicPremiumState(userId);
    return Boolean(state.entitlement?.hasPremium);
  } catch {
    return false;
  }
}

async function readStyle(admin: any, userId: string, premium: boolean): Promise<StyleState> {
  const { data } = await admin
    .schema('muzicmania')
    .from('profiles')
    .select('skin_palettes,skin_loadout,skin_sets')
    .eq('id', userId)
    .maybeSingle();
  const palettes = sanitizePalettes(data?.skin_palettes, { premium });
  const loadout = clearMissingPaletteRefs(sanitizeLoadout(data?.skin_loadout), palettes);
  const sets = sanitizeSkinSets(data?.skin_sets, { premium });
  return { palettes, loadout, sets };
}

function limitsFor(premium: boolean) {
  return {
    palettesPerScope: maxPalettesPerScope(premium),
    sets: maxSkinSets(premium),
    unlimitedPalettes: premium,
    unlimitedSets: premium,
  };
}

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const admin = adminClient() as any;
  if (await isBotAccount(admin, user.userId)) {
    return NextResponse.json(
      {
        palettes: [],
        loadout: sanitizeLoadout(null),
        sets: [defaultSkinSet()],
        premium: false,
        limits: limitsFor(false),
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  }
  const premium = await resolvePremium(user.userId);
  const style = await readStyle(admin, user.userId, premium);
  return NextResponse.json(
    { ...style, premium, limits: limitsFor(premium) },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}

export async function PATCH(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const admin = adminClient() as any;
  if (await isBotAccount(admin, user.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted' }, { status: 403 });
  }
  const body = (await req.json().catch(() => null)) as { palettes?: unknown; loadout?: unknown; sets?: unknown } | null;
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  if (body.palettes === undefined && body.loadout === undefined && body.sets === undefined) {
    return NextResponse.json({ error: 'empty_update' }, { status: 400 });
  }

  const [premiumRaw] = await Promise.all([
    resolvePremium(user.userId),
    expireTrials(admin, user.userId),
  ]);
  const premium = premiumRaw;
  const current = await readStyle(admin, user.userId, premium);

  const palettes = body.palettes !== undefined
    ? sanitizePalettes(body.palettes, { premium })
    : current.palettes;
  let loadout = body.loadout !== undefined ? sanitizeLoadout(body.loadout) : current.loadout;
  loadout = clearMissingPaletteRefs(loadout, palettes);
  const sets = body.sets !== undefined
    ? sanitizeSkinSets(body.sets, { premium })
    : current.sets;

  // Validar propiedad real de las skins asignadas por tecla (las gratuitas no
  // necesitan fila de inventario).
  const requestedArrow = new Set(loadout.lanes.map((lane) => lane.arrow).filter((id) => !FREE_ARROW_SKINS.has(id)));
  const requestedTail = new Set(loadout.lanes.map((lane) => lane.tail).filter((id) => !FREE_TAIL_SKINS.has(id)));
  const requestedParticle = new Set(loadout.lanes.map((lane) => lane.particle ?? '').filter((id) => id && !FREE_PARTICLE_SKINS.has(id)));
  if (requestedArrow.size > 0 || requestedTail.size > 0 || requestedParticle.size > 0) {
    const { data: inventory } = await admin
      .schema('muzicmania')
      .from('user_inventory')
      .select('item_id,quantity,acquired_via,shop_items(category,asset_key)')
      .eq('user_id', user.userId);
    const ownedArrow = new Set<string>();
    const ownedTail = new Set<string>();
    const ownedParticle = new Set<string>();
    for (const row of (inventory ?? []) as Array<any>) {
      if (Number(row.quantity ?? 0) <= 0 || String(row.acquired_via ?? '') === 'limited_trial') continue;
      if (row.shop_items?.category === 'arrow_skin') ownedArrow.add(String(row.shop_items.asset_key));
      if (row.shop_items?.category === 'tail_skin') ownedTail.add(String(row.shop_items.asset_key));
      if (row.shop_items?.category === 'particle_skin') ownedParticle.add(String(row.shop_items.asset_key));
    }
    for (const arrowId of requestedArrow) {
      if (!ownedArrow.has(arrowId)) return NextResponse.json({ error: 'skin_not_owned', field: 'arrow', asset_key: arrowId }, { status: 409 });
    }
    for (const tailId of requestedTail) {
      if (!ownedTail.has(tailId)) return NextResponse.json({ error: 'skin_not_owned', field: 'tail', asset_key: tailId }, { status: 409 });
    }
    for (const particleId of requestedParticle) {
      if (!ownedParticle.has(particleId)) return NextResponse.json({ error: 'skin_not_owned', field: 'particle', asset_key: particleId }, { status: 409 });
    }
  }

  const { error } = await admin
    .schema('muzicmania')
    .from('profiles')
    .update({
      ...(body.palettes !== undefined ? { skin_palettes: palettes } : {}),
      ...(body.loadout !== undefined ? { skin_loadout: loadout } : {}),
      ...(body.sets !== undefined ? { skin_sets: sets } : {}),
    })
    .eq('id', user.userId);
  if (error) return NextResponse.json({ error: 'skin_style_save_failed' }, { status: 500 });
  // El loadout por tecla reemplaza el equipado global antiguo de arrow/tail:
  // se limpia el slot heredado para que el juego no mezcle ambas fuentes.
  if (body.loadout !== undefined) {
    await admin
      .schema('muzicmania')
      .from('user_inventory')
      .update({ equipped_slot: null })
      .eq('user_id', user.userId)
      .in('equipped_slot', ['arrow_skin', 'tail_skin']);
  }
  return NextResponse.json(
    { palettes, loadout, sets, premium, limits: limitsFor(premium) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
