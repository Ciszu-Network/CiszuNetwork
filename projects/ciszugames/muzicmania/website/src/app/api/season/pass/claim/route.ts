import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../../auth/2fa/_lib';
import { getMuzicPremiumState } from '@/lib/premium/server';
import { applyPassRewardOverrides, buildPassRewards, getSeasonForDate } from '@/lib/seasons';
import { buildSeasonContext } from '@/lib/seasonServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const schema = z.object({
  season_key: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  tier: z.enum(['free', 'premium']),
  level: z.number().int().min(1).max(100).optional(),
  all: z.boolean().optional(),
}).refine((value) => (value.all === true) !== (value.level !== undefined), {
  message: 'Indica level o all=true.',
});

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });

  const season = getSeasonForDate(new Date());
  if (parsed.data.season_key !== season.seasonKey) {
    return NextResponse.json({ error: 'season_expired' }, { status: 409 });
  }

  if (parsed.data.tier === 'premium') {
    let premium = false;
    try {
      const state = await getMuzicPremiumState(user.userId);
      premium = Boolean(state.entitlement?.hasPremium);
    } catch {
      premium = false;
    }
    if (!premium) return NextResponse.json({ error: 'premium_required', message: 'Premium is required for the premium track.' }, { status: 403 });
  }

  const admin = adminClient() as any;
  const tier = parsed.data.tier;
  const { data: overrideRows } = await admin
    .schema('muzicmania')
    .from('season_pass_overrides')
    .select('tier,level,patch')
    .eq('season_key', season.seasonKey);
  const rewards = applyPassRewardOverrides(
    buildPassRewards(season),
    Array.isArray(overrideRows) ? overrideRows as Array<{ tier: 'free' | 'premium'; level: number; patch: Record<string, unknown> }> : [],
  );

  const rewardPayload = (reward: { kind: string; coins?: number; beatz?: number; xp?: number; itemSlug?: string; label: { en: string } }) => ({
    kind: reward.kind,
    coins: reward.coins ?? 0,
    beatz: reward.beatz ?? 0,
    xp: reward.xp ?? 0,
    itemSlug: reward.itemSlug ?? null,
    label: reward.label.en,
  });

  const describeReward = (reward: { coins?: number; beatz?: number; xp?: number; itemSlug?: string }) => {
    const parts: string[] = [];
    if (Number(reward.coins ?? 0) > 0) parts.push(`+${Number(reward.coins ?? 0).toLocaleString()} ${season.currency.name.es}`);
    if (Number(reward.beatz ?? 0) > 0) parts.push(`+${Number(reward.beatz ?? 0).toLocaleString()} Beatz`);
    if (Number(reward.xp ?? 0) > 0) parts.push(`+${Number(reward.xp ?? 0).toLocaleString()} XP`);
    if (reward.itemSlug) parts.push(reward.itemSlug);
    return parts.join(' · ') || 'recompensa';
  };

  const notifyPassReward = async (title: string, body: string, metadata: Record<string, unknown>) => {
    try {
      await admin.schema('muzicmania').from('notifications').insert({
        user_id: user.userId,
        kind: 'achievement',
        title,
        body,
        href: '/season-pass',
        metadata: { action: 'season_pass_reward', ...metadata },
      });
    } catch {
      /* la notificación no debe romper el reclamo */
    }
  };

  // Carga los ítems realmente otorgados para que el cliente muestre modal + toast.
  const loadGrantedItems = async (slugs: string[]) => {
    const unique = [...new Set(slugs.filter(Boolean))];
    if (unique.length === 0) return [];
    const { data } = await admin
      .schema('muzicmania')
      .from('shop_items')
      .select('id,slug,name,description,category,rarity,asset_key,metadata')
      .in('slug', unique);
    return Array.isArray(data) ? data : [];
  };

  // Reclamar TODAS las recompensas disponibles de la pista elegida.
  if (parsed.data.all === true) {
    const [{ data: progress }, { data: claims }] = await Promise.all([
      admin.schema('muzicmania').from('season_progress').select('level').eq('user_id', user.userId).eq('season_key', season.seasonKey).maybeSingle(),
      admin.schema('muzicmania').from('season_pass_claims').select('level').eq('user_id', user.userId).eq('season_key', season.seasonKey).eq('tier', tier),
    ]);
    const currentLevel = Math.max(0, Math.min(100, Number(progress?.level ?? 0)));
    const claimedLevels = new Set(((claims ?? []) as Array<{ level?: number }>).map((entry) => Number(entry.level ?? 0)));
    let claimed = 0;
    let failed = 0;
    const grantedSlugs: string[] = [];
    const claimedRewards: Array<Record<string, unknown>> = [];
    for (const row of rewards) {
      if (row.level > currentLevel) break;
      const reward = tier === 'free' ? row.free : row.premium;
      if (!reward || claimedLevels.has(row.level)) continue;
      const { error } = await admin.schema('muzicmania').rpc('season_claim_pass', {
        p_user_id: user.userId,
        p_season_key: season.seasonKey,
        p_tier: tier,
        p_level: row.level,
        p_reward: rewardPayload(reward),
      });
      if (error) {
        const message = String(error.message ?? '');
        if (message.includes('pass_reward_already_claimed') || message.includes('pass_level_locked')) continue;
        failed += 1;
        continue;
      }
      claimed += 1;
      claimedLevels.add(row.level);
      if (reward.itemSlug) grantedSlugs.push(reward.itemSlug);
      claimedRewards.push({
        level: row.level,
        tier,
        label: `${tier === 'free' ? 'Ruta gratis' : 'Ruta premium'} · nivel ${row.level}`,
        reward: rewardPayload(reward),
        item_slug: reward.itemSlug ?? null,
        duplicate_item: false,
      });
      // Una notificación por cada recompensa obtenida (también en "Reclamar todo").
      await notifyPassReward(
        `Recompensa de pase · nivel ${row.level}`,
        `${tier === 'free' ? 'Ruta gratis' : 'Ruta premium'} · ${describeReward(reward)}`,
        { tier, season_key: season.seasonKey, level: row.level, reward_kind: reward.kind, item_slug: reward.itemSlug ?? null, batch: true },
      );
    }
    const granted_items = await loadGrantedItems(grantedSlugs);
    const context = await buildSeasonContext(user.userId);
    return NextResponse.json({ ok: true, claimed, failed, tier, granted_items, claimed_rewards: claimedRewards, context }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const level = parsed.data.level as number;
  const row = rewards.find((item) => item.level === level);
  const reward = tier === 'free' ? row?.free : row?.premium;
  if (!reward) return NextResponse.json({ error: 'invalid_level' }, { status: 400 });

  const { data, error } = await admin.schema('muzicmania').rpc('season_claim_pass', {
    p_user_id: user.userId,
    p_season_key: season.seasonKey,
    p_tier: tier,
    p_level: level,
    p_reward: rewardPayload(reward),
  });

  if (error) {
    const message = String(error.message ?? '');
    if (message.includes('pass_reward_already_claimed')) {
      return NextResponse.json({ error: 'already_claimed' }, { status: 409 });
    }
    if (message.includes('pass_level_locked')) {
      return NextResponse.json({ error: 'pass_level_locked' }, { status: 409 });
    }
    if (message.includes('season_expired')) {
      return NextResponse.json({ error: 'season_expired' }, { status: 409 });
    }
    if (message.includes('invalid_free_level') || message.includes('invalid_level') || message.includes('invalid_tier')) {
      return NextResponse.json({ error: 'invalid_level' }, { status: 400 });
    }
    return NextResponse.json({ error: 'claim_failed' }, { status: 500 });
  }

  const result = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null;
  const duplicateItem = Boolean(result?.duplicate_item);
  const grantedSlugs: string[] = [];
  if (reward.itemSlug && !duplicateItem) grantedSlugs.push(reward.itemSlug);
  await notifyPassReward(
    `Recompensa de pase · nivel ${level}`,
    `${tier === 'free' ? 'Ruta gratis' : 'Ruta premium'} · ${describeReward(reward)}${duplicateItem ? ' · artículo duplicado convertido en monedas' : ''}`,
    { tier, season_key: season.seasonKey, level, reward_kind: reward.kind, item_slug: reward.itemSlug ?? null },
  );
  const granted_items = await loadGrantedItems(grantedSlugs);
  const context = await buildSeasonContext(user.userId);
  return NextResponse.json({
    ok: true,
    result,
    reward_summary: {
      level,
      tier,
      label: `${tier === 'free' ? 'Ruta gratis' : 'Ruta premium'} · nivel ${level}`,
      reward: rewardPayload(reward),
      item_slug: reward.itemSlug ?? null,
      duplicate_item: duplicateItem,
    },
    granted_items,
    context,
  }, { headers: { 'Cache-Control': 'no-store' } });
}
