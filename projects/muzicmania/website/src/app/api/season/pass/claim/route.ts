import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../../auth/2fa/_lib';
import { getMuzicPremiumState } from '@/lib/premium/server';
import { buildPassRewards, getSeasonForDate } from '@/lib/seasons';
import { buildSeasonContext } from '@/lib/seasonServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const schema = z.object({
  season_key: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  tier: z.enum(['free', 'premium']),
  level: z.number().int().min(1).max(100),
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

  const rewards = buildPassRewards(season);
  const row = rewards.find((item) => item.level === parsed.data.level);
  const reward = parsed.data.tier === 'free' ? row?.free : row?.premium;
  if (!reward) return NextResponse.json({ error: 'invalid_level' }, { status: 400 });

  const admin = adminClient() as any;
  const { data, error } = await admin.schema('muzicmania').rpc('season_claim_pass', {
    p_user_id: user.userId,
    p_season_key: season.seasonKey,
    p_tier: parsed.data.tier,
    p_level: parsed.data.level,
    p_reward: {
      kind: reward.kind,
      coins: reward.coins ?? 0,
      beatz: reward.beatz ?? 0,
      xp: reward.xp ?? 0,
      itemSlug: reward.itemSlug ?? null,
      label: reward.label.en,
    },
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

  const result = Array.isArray(data) ? data[0] : data;
  const context = await buildSeasonContext(user.userId);
  return NextResponse.json({ ok: true, result, context }, { headers: { 'Cache-Control': 'no-store' } });
}
