import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const schema = z.object({
  kind: z.enum(['easter_egg', 'library_listen']),
  reference: z.string().trim().min(1).max(120),
});

/** Registra eventos de actividad usados por logros (Easter eggs, biblioteca). */
export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  const admin = adminClient() as any;
  try {
    await admin.schema('muzicmania').from('activity_events').upsert({
      user_id: user.userId,
      kind: parsed.data.kind,
      reference_id: parsed.data.reference,
    }, { onConflict: 'user_id,kind,reference_id', ignoreDuplicates: true });
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200, headers: { 'Cache-Control': 'no-store' } });
  }
}
