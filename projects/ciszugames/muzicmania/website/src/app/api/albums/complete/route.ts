import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const schema = z.object({
  album_key: z.string().trim().min(2).max(180),
  album_id: z.string().uuid().nullable().optional(),
  album_name: z.string().trim().max(120).optional(),
  sanity: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  try {
    const admin = adminClient() as any;
    await admin.schema('muzicmania').from('album_completions').upsert({
      user_id: user.userId,
      album_key: parsed.data.album_key,
      album_id: parsed.data.album_id ?? null,
      album_name: parsed.data.album_name ?? '',
      completed_at: new Date().toISOString(),
    }, { onConflict: 'user_id,album_key' });
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'album_complete_failed' }, { status: 500 });
  }
}
