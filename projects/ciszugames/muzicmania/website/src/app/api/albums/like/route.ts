import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 40 });
const schema = z.object({ album_key: z.string().trim().min(2).max(180), liked: z.boolean().optional() });

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  try {
    const admin = adminClient() as any;
    const { data: existing } = await admin.schema('muzicmania').from('album_likes')
      .select('album_key').eq('user_id', user.userId).eq('album_key', parsed.data.album_key).maybeSingle();
    const desired = parsed.data.liked ?? !existing;
    if (desired) {
      await admin.schema('muzicmania').from('album_likes').upsert({ user_id: user.userId, album_key: parsed.data.album_key }, { onConflict: 'user_id,album_key' });
    } else {
      await admin.schema('muzicmania').from('album_likes').delete().eq('user_id', user.userId).eq('album_key', parsed.data.album_key);
    }
    const { count } = await admin.schema('muzicmania').from('album_likes').select('album_key', { count: 'exact', head: true }).eq('album_key', parsed.data.album_key);
    return NextResponse.json({ liked: desired, likes: Number(count ?? 0) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ liked: Boolean(parsed.data.liked), likes: 0 }, { headers: { 'Cache-Control': 'no-store' } });
  }
}
