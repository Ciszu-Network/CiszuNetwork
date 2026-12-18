import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { maybeNotifyStreakReminder, type StreakStatusShape } from '@/lib/economy/streakReminder';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 40 });

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('set_goal'), goal_days: z.number().int().min(2).max(100000).nullable() }),
  z.object({ action: z.literal('claim_double'), accept: z.boolean() }),
  z.object({ action: z.literal('use_booster'), slug: z.string().trim().min(1).max(60) }),
  z.object({ action: z.literal('set_auto_use'), slug: z.string().trim().min(1).max(60), enabled: z.boolean() }),
]);

function errorKey(message: string): string {
  const known = [
    'invalid_goal',
    'no_active_streak',
    'booster_not_owned',
    'streak_not_frozen',
    'invalid_booster',
  ];
  return known.find((key) => message.includes(key)) ?? 'streak_failed';
}

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const admin = adminClient() as any;
  const { data, error } = await admin.schema('muzicmania').rpc('streak_status', { p_user_id: user.userId });
  if (error) return NextResponse.json({ error: 'streak_load_failed' }, { status: 500 });
  const streak = (data ?? {}) as StreakStatusShape;
  await maybeNotifyStreakReminder(admin, user.userId, streak);
  return NextResponse.json({ success: true, streak }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, bodySchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });

  const admin = adminClient() as any;
  let result;
  if (parsed.data.action === 'set_goal') {
    result = await admin.schema('muzicmania').rpc('streak_set_goal', {
      p_user_id: user.userId,
      p_goal_days: parsed.data.goal_days,
    });
  } else if (parsed.data.action === 'claim_double') {
    result = await admin.schema('muzicmania').rpc('streak_claim_double', {
      p_user_id: user.userId,
      p_accept: parsed.data.accept,
    });
  } else if (parsed.data.action === 'use_booster') {
    result = await admin.schema('muzicmania').rpc('streak_use_booster', {
      p_user_id: user.userId,
      p_slug: parsed.data.slug,
    });
  } else {
    result = await admin.schema('muzicmania').rpc('streak_set_auto_use', {
      p_user_id: user.userId,
      p_slug: parsed.data.slug,
      p_enabled: parsed.data.enabled,
    });
  }

  if (result.error) {
    const message = String(result.error.message ?? '');
    const key = errorKey(message);
    return NextResponse.json(
      { error: key, message: key === 'booster_not_owned' ? 'No tienes ese potenciador en el inventario.' : key === 'streak_not_frozen' ? 'Tu racha no está congelada.' : 'No se pudo aplicar el cambio.' },
      { status: key === 'streak_failed' ? 500 : 409 },
    );
  }
  const streak = (result.data ?? {}) as StreakStatusShape;
  await maybeNotifyStreakReminder(admin, user.userId, streak);
  return NextResponse.json({ success: true, streak }, { headers: { 'Cache-Control': 'no-store' } });
}
