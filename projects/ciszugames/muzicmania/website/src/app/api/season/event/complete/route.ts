import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../../auth/2fa/_lib';
import { resolveAgendaContext } from '@/lib/agendaServer';
import { buildSeasonContext } from '@/lib/seasonServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });
const schema = z.object({
  event_key: z.string().trim().min(3).max(80),
  score: z.number().int().min(0).max(9_999_999).optional(),
  accuracy: z.number().min(0).max(100).optional(),
});

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });

  const resolved = await resolveAgendaContext(new Date(), user.userId);
  const season = resolved.season;
  const admin = adminClient() as any;

  // Un evento pasado ya completado se puede repetir desde la Library sin volver a otorgar recompensas.
  const { data: existingOther } = await admin.schema('muzicmania')
    .from('season_event_completions')
    .select('season_key,event_key,score,accuracy,rewards,completed_at')
    .eq('user_id', user.userId)
    .eq('event_key', parsed.data.event_key)
    .limit(1)
    .maybeSingle();
  const eventEntry = resolved.agenda.active.event.find((entry) => entry.key === parsed.data.event_key) ?? null;
  if (!eventEntry) {
    if (existingOther) {
      return NextResponse.json({ ok: true, already: true, replay: true, completion: existingOther }, { headers: { 'Cache-Control': 'no-store' } });
    }
    return NextResponse.json({ error: 'event_not_active' }, { status: 409 });
  }
  if (existingOther) {
    const context = await buildSeasonContext(user.userId);
    return NextResponse.json({ ok: true, already: true, replay: true, completion: existingOther, context }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const payload = eventEntry.payload ?? {};
  const rawTrackId = payload.track_id ?? payload.trackId ?? (payload.song && typeof payload.song === 'object' ? (payload.song as Record<string, unknown>).trackId : null);
  const eventTrackId = typeof rawTrackId === 'string' && rawTrackId.trim() ? rawTrackId.trim() : season.song.trackId;
  const rawRewards = (payload.eventRewards ?? payload.rewards ?? {}) as Record<string, unknown>;
  const baseRewards = season.eventRewards;
  const eventRewards = {
    xp: rawRewards.xp !== undefined ? Math.max(0, Number(rawRewards.xp) || 0) : baseRewards.xp,
    beatz: rawRewards.beatz !== undefined ? Math.max(0, Number(rawRewards.beatz) || 0) : baseRewards.beatz,
    coins: rawRewards.coins !== undefined ? Math.max(0, Number(rawRewards.coins) || 0) : baseRewards.coins,
    randomItems: Math.max(0, Math.min(20, Number(rawRewards.randomItems ?? rawRewards.random_items ?? baseRewards.randomItems) || 0)),
  };

  // La finalización real de la partida se valida contra la tabla de scores:
  // debe existir una puntuación ganada reciente en la canción del evento.
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { data: scoreRow } = await admin.schema('muzicmania')
    .from('scores')
    .select('id,score,accuracy,won,created_at')
    .eq('user_id', user.userId)
    .eq('track_id', eventTrackId)
    .eq('won', true)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!scoreRow) return NextResponse.json({ error: 'event_score_required' }, { status: 409 });

  // Elige artículos aleatorios del pool del evento (o de la temporada) que el usuario aún no posea.
  const ownedSlugs = new Set<string>();
  const { data: inventoryRows } = await admin.schema('muzicmania')
    .from('user_inventory')
    .select('shop_items(slug)')
    .eq('user_id', user.userId);
  for (const row of (inventoryRows ?? []) as Array<{ shop_items?: { slug?: string } | null }>) {
    if (row.shop_items?.slug) ownedSlugs.add(row.shop_items.slug);
  }
  // Los marcos/títulos equipados guardan el asset_key en el perfil; cuentan como poseídos.
  const { data: profileRow } = await admin.schema('muzicmania')
    .from('profiles')
    .select('profile_frame,equipped_title')
    .eq('id', user.userId)
    .maybeSingle();
  if (profileRow?.profile_frame) ownedSlugs.add(String(profileRow.profile_frame));
  if (profileRow?.equipped_title) ownedSlugs.add(String(profileRow.equipped_title));

  const eventItemSlugs = Array.isArray(payload.items)
    ? payload.items.map((item) => (typeof item === 'string' ? item : (item && typeof item === 'object' ? String((item as Record<string, unknown>).slug ?? '') : ''))).filter(Boolean)
    : [];
  const itemPool = eventItemSlugs.length > 0
    ? eventItemSlugs.map((slug) => ({ slug, assetKey: slug }))
    : season.items;
  const unowned = shuffle(itemPool.filter((item) => !ownedSlugs.has(item.assetKey) && !ownedSlugs.has(item.slug)));
  const chosen = unowned.slice(0, eventRewards.randomItems);

  const { data, error } = await admin.schema('muzicmania').rpc('season_complete_event', {
    p_user_id: user.userId,
    p_season_key: season.seasonKey,
    p_event_key: eventEntry.key,
    p_score: Number(scoreRow.score ?? parsed.data.score ?? 0),
    p_accuracy: Math.max(0, Math.min(100, Number(scoreRow.accuracy ?? parsed.data.accuracy ?? 0))),
    p_xp: eventRewards.xp,
    p_beatz: eventRewards.beatz,
    p_coins: eventRewards.coins,
    p_item_slugs: chosen.map((item) => item.slug),
  });

  if (error) {
    const message = String(error.message ?? '');
    if (message.includes('event_already_completed')) {
      const context = await buildSeasonContext(user.userId);
      return NextResponse.json({ ok: true, already: true, replay: true, context }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (message.includes('season_expired')) return NextResponse.json({ error: 'season_expired' }, { status: 409 });
    return NextResponse.json({ error: 'event_complete_failed' }, { status: 500 });
  }

  const result = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
  const grantedSlugs = Array.isArray(result?.items) ? (result?.items as unknown[]).filter((slug): slug is string => typeof slug === 'string' && slug.length > 0) : [];
  let granted_items: unknown[] = [];
  if (grantedSlugs.length > 0) {
    const { data: itemRows } = await admin
      .schema('muzicmania')
      .from('shop_items')
      .select('id,slug,name,description,category,rarity,asset_key,metadata')
      .in('slug', grantedSlugs);
    granted_items = Array.isArray(itemRows) ? itemRows : [];
  }
  const context = await buildSeasonContext(user.userId);
  return NextResponse.json({ ok: true, result, granted_items, context }, { headers: { 'Cache-Control': 'no-store' } });
}
