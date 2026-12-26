import { NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { serviceRegister } from '@ciszunetwork/utils/service-auth';
import { adminClient } from '../../2fa/_lib';
import { analyzeText, analysisReason } from '@/lib/automod';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 10 });

export async function POST(request: Request) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const body = (await request.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
    username?: string;
    displayName?: string;
  };
  for (const value of [body?.username, body?.displayName]) {
    if (typeof value !== 'string' || !value.trim()) continue;
    const analysis = analyzeText(value);
    if (analysis.harmWeight > 0 || analysis.forbiddenLinks.length > 0) {
      return NextResponse.json(
        { error: 'automod_blocked', message: `Automod bloqueó este nombre: ${analysisReason(analysis)}. Elige otro.` },
        { status: 422 },
      );
    }
  }
  const result = await serviceRegister(adminClient() as any, 'muzicmania', {
    email: String(body?.email || ''),
    password: String(body?.password || ''),
    username: body?.username,
    displayName: body?.displayName,
  });
  return NextResponse.json(result.body, { status: result.status });
}
