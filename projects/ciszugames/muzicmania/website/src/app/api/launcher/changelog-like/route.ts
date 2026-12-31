import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient } from '../../auth/2fa/_lib';
import { launcherSecret, verifyLauncherToken } from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const WEBSITE = 'muzicmania';
const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const ENTRY_RE = /^[\w.:-]{1,160}$/;

interface LikeRow {
  entry_id?: string | null;
  user_id?: string | null;
}

function launcherUserId(request: Request): string | null {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;
  const secret = launcherSecret();
  if (!secret) return null;
  return verifyLauncherToken(header.slice('Bearer '.length).trim(), secret);
}

function clientIp(request: Request) {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

async function loadLikes(admin: any, userId: string | null) {
  const { data } = await admin
    .schema('public')
    .from('changelog_likes')
    .select('entry_id, user_id')
    .eq('website', WEBSITE);
  const rows = (Array.isArray(data) ? data : []) as LikeRow[];
  const counts: Record<string, number> = {};
  const liked: string[] = [];
  for (const row of rows) {
    if (!row.entry_id) continue;
    counts[row.entry_id] = (counts[row.entry_id] || 0) + 1;
    if (userId && row.user_id === userId) liked.push(row.entry_id);
  }
  return { counts, liked };
}

export async function GET(request: NextRequest) {
  try {
    const admin = adminClient() as any;
    const userId = launcherUserId(request);
    const { counts, liked } = await loadLikes(admin, userId);
    return NextResponse.json(
      { success: true, counts, liked },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json({ success: false, counts: {}, liked: [] }, { status: 200 });
  }
}

export async function POST(request: NextRequest) {
  const userId = launcherUserId(request);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const rl = limiter.allow(clientIp(request));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limited' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetInMs / 1000)) } },
    );
  }
  const body = (await request.json().catch(() => null)) as { entry_id?: unknown; liked?: unknown } | null;
  const entryId = typeof body?.entry_id === 'string' ? body.entry_id.trim() : '';
  if (!entryId || entryId.length > 160 || !ENTRY_RE.test(entryId)) {
    return NextResponse.json({ error: 'invalid_entry' }, { status: 400 });
  }
  try {
    const admin = adminClient() as any;
    const schema = admin.schema('public');
    const { data: existing } = await schema
      .from('changelog_likes')
      .select('id')
      .eq('website', WEBSITE)
      .eq('entry_id', entryId)
      .eq('user_id', userId)
      .maybeSingle();
    const currentlyLiked = Boolean(existing);
    const nextLiked = typeof body?.liked === 'boolean' ? body.liked : !currentlyLiked;
    if (nextLiked && !currentlyLiked) {
      const { error } = await schema.from('changelog_likes').insert({
        website: WEBSITE,
        entry_id: entryId,
        user_id: userId,
      });
      if (error) {
        const code = String((error as { code?: string }).code || '');
        if (code !== '23505') return NextResponse.json({ error: 'like_failed' }, { status: 500 });
      }
    } else if (!nextLiked && currentlyLiked) {
      const { error } = await schema
        .from('changelog_likes')
        .delete()
        .eq('website', WEBSITE)
        .eq('entry_id', entryId)
        .eq('user_id', userId);
      if (error) return NextResponse.json({ error: 'unlike_failed' }, { status: 500 });
    }
    const { counts, liked } = await loadLikes(admin, userId);
    return NextResponse.json({ success: true, liked: nextLiked, count: counts[entryId] ?? 0, counts, likedIds: liked }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'like_failed' }, { status: 500 });
  }
}
