import { NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { serviceLogin } from '@ciszunetwork/utils/service-auth';
import { adminClient } from '../../2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
  const result = await serviceLogin(adminClient() as any, 'ciszukoantony', {
    email: String(body?.email || ''),
    password: String(body?.password || ''),
  });
  return NextResponse.json(result.body, { status: result.status });
}
