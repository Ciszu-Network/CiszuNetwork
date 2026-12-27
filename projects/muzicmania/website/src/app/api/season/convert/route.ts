import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { buildSeasonContext } from '@/lib/seasonServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const schema = z.object({
  direction: z.enum(['beatz_to_coins', 'coins_to_beatz']),
  amount: z.number().int().min(1).max(100_000),
  idempotency_key: z.string().trim().min(8).max(100).optional(),
});

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });

  const key = parsed.data.idempotency_key || `convert:${user.userId}:${randomUUID()}`;
  const admin = adminClient() as any;
  const { data, error } = await admin.schema('muzicmania').rpc('season_wallet_convert', {
    p_user_id: user.userId,
    p_direction: parsed.data.direction,
    p_amount: parsed.data.amount,
    p_idempotency_key: key,
  });
  if (error) {
    const message = String(error.message ?? '');
    if (message.includes('insufficient_points')) return NextResponse.json({ error: 'insufficient_points' }, { status: 409 });
    if (message.includes('insufficient_season_coins')) return NextResponse.json({ error: 'insufficient_season_coins' }, { status: 409 });
    if (message.includes('invalid_amount') || message.includes('invalid_direction')) {
      return NextResponse.json({ error: 'invalid_amount' }, { status: 400 });
    }
    return NextResponse.json({ error: 'convert_failed' }, { status: 500 });
  }
  const result = Array.isArray(data) ? data[0] : data;
  const context = await buildSeasonContext(user.userId);
  return NextResponse.json({ ok: true, result, context }, { headers: { 'Cache-Control': 'no-store' } });
}
