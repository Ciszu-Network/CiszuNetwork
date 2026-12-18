import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const WEBSITE = 'muzicmania';
const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });

interface LikeRow {
  entry_id?: string | null;
  user_id?: string | null;
}

/**
 * Likes persistidos del changelog de MuzicMania (`public.changelog_likes`).
 * La misma fuente alimenta el home, el índice y el detalle de entrada.
 */
export async function GET(request: NextRequest) {
  try {
    const admin = adminClient() as any;
    const { data } = await admin
      .schema('public')
      .from('changelog_likes')
      .select('entry_id, user_id')
      .eq('website', WEBSITE);

    const rows = (Array.isArray(data) ? data : []) as LikeRow[];
    const counts: Record<string, number> = {};
    for (const row of rows) {
      if (!row.entry_id) continue;
      counts[row.entry_id] = (counts[row.entry_id] || 0) + 1;
    }

    let liked: string[] = [];
    const hasAuth = Boolean(request.headers.get('authorization'));
    const user = hasAuth ? await authenticate(request).catch(() => null) : null;
    if (user) {
      const { data: mine } = await admin
        .schema('public')
        .from('changelog_likes')
        .select('entry_id')
        .eq('website', WEBSITE)
        .eq('user_id', user.userId);
      liked = ((Array.isArray(mine) ? mine : []) as LikeRow[])
        .map((row) => row.entry_id)
        .filter((value): value is string => typeof value === 'string');
    }

    return NextResponse.json(
      { success: true, counts, liked },
      { headers: { 'Cache-Control': user ? 'private, no-store' : 'public, s-maxage=120, stale-while-revalidate=600' } },
    );
  } catch {
    return NextResponse.json({ success: false, counts: {}, liked: [] }, { status: 200 });
  }
}

export async function POST(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as
    | { entry_id?: unknown; liked?: unknown }
    | null;
  const entryId = typeof body?.entry_id === 'string' ? body.entry_id.trim() : '';
  if (!entryId || entryId.length > 160) {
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
      .eq('user_id', user.userId)
      .maybeSingle();

    const currentlyLiked = Boolean(existing);
    const nextLiked = typeof body?.liked === 'boolean' ? body.liked : !currentlyLiked;

    if (nextLiked && !currentlyLiked) {
      const { error } = await schema.from('changelog_likes').insert({
        website: WEBSITE,
        entry_id: entryId,
        user_id: user.userId,
      });
      if (error) {
        const code = String((error as { code?: string }).code || '');
        if (code !== '23505') {
          return NextResponse.json({ error: 'like_failed' }, { status: 500 });
        }
      }
    } else if (!nextLiked && currentlyLiked) {
      const { error } = await schema
        .from('changelog_likes')
        .delete()
        .eq('website', WEBSITE)
        .eq('entry_id', entryId)
        .eq('user_id', user.userId);
      if (error) {
        return NextResponse.json({ error: 'unlike_failed' }, { status: 500 });
      }
    }

    const { data: entryRows } = await schema
      .from('changelog_likes')
      .select('id')
      .eq('website', WEBSITE)
      .eq('entry_id', entryId);
    const count = Array.isArray(entryRows) ? entryRows.length : 0;

    return NextResponse.json(
      { success: true, liked: nextLiked, count },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json({ error: 'like_failed' }, { status: 500 });
  }
}
