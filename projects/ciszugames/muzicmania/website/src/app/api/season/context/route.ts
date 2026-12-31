import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { authenticate } from '../../auth/2fa/_lib';
import { buildSeasonContext } from '@/lib/seasonServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 120 });

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const user = await authenticate(req).catch(() => null);
  const context = await buildSeasonContext(user?.userId ?? null, { ensureNotifications: Boolean(user?.userId) });
  return NextResponse.json(context, { headers: { 'Cache-Control': 'no-store' } });
}
