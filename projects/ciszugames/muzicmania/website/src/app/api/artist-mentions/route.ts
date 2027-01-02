import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 40 });
const schema = z.object({
  id: z.string().uuid().optional(),
  level_id: z.string().uuid().optional(),
  action: z.enum(['accept', 'reject', 'ignore', 'resend', 'revoke']),
});

const MENTION_TTL_MS = 7 * 24 * 60 * 60_000;

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const admin = adminClient() as any;
    const now = Date.now();
    const { data: rows } = await admin.schema('muzicmania').from('artist_mentions')
      .select('id,level_id,artist_user_id,publisher_user_id,status,created_at,responded_at')
      .eq('artist_user_id', user.userId)
      .order('created_at', { ascending: false })
      .limit(60);
    const list = (rows ?? []) as Array<Record<string, any>>;
    const expiredIds: string[] = [];
    for (const row of list) {
      if (row.status === 'pending' && row.created_at && now - Date.parse(String(row.created_at)) > MENTION_TTL_MS) {
        expiredIds.push(String(row.id));
        row.status = 'ignored';
        row.responded_at = row.responded_at ?? new Date().toISOString();
      }
    }
    if (expiredIds.length > 0) {
      await admin.schema('muzicmania').from('artist_mentions').update({ status: 'ignored', responded_at: new Date().toISOString() }).in('id', expiredIds);
    }
    const levelIds = Array.from(new Set(list.map((row) => String(row.level_id))));
    const publisherIds = Array.from(new Set(list.map((row) => String(row.publisher_user_id ?? '')).filter(Boolean)));
    const [levelsRes, profilesRes] = await Promise.all([
      levelIds.length > 0 ? admin.schema('muzicmania').from('custom_levels').select('id,title,cover_url,artist,album_id,status').in('id', levelIds) : Promise.resolve({ data: [] }),
      publisherIds.length > 0 ? admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url').in('id', publisherIds) : Promise.resolve({ data: [] }),
    ]);
    const levelMap = new Map<string, Record<string, any>>(((levelsRes.data ?? []) as Array<Record<string, any>>).map((row) => [String(row.id), row]));
    const profileMap = new Map<string, Record<string, any>>(((profilesRes.data ?? []) as Array<Record<string, any>>).map((row) => [String(row.id), row]));
    const albumIds = Array.from(new Set(Array.from(levelMap.values()).map((row) => row.album_id).filter(Boolean)));
    const albumMap = new Map<string, string>();
    if (albumIds.length > 0) {
      const { data: albums } = await admin.schema('muzicmania').from('community_albums').select('id,name').in('id', albumIds);
      for (const row of (albums ?? []) as Array<Record<string, any>>) albumMap.set(String(row.id), String(row.name ?? ''));
    }
    return NextResponse.json({
      mentions: list.map((row) => ({
        ...row,
        level: levelMap.get(String(row.level_id)) ?? null,
        album_name: levelMap.get(String(row.level_id))?.album_id ? albumMap.get(String(levelMap.get(String(row.level_id))!.album_id)) ?? null : null,
        publisher: row.publisher_user_id ? profileMap.get(String(row.publisher_user_id)) ?? null : null,
      })),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'artist_mentions_error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  try {
    const admin = adminClient() as any;
    if (parsed.data.action === 'revoke') {
      const levelId = parsed.data.level_id;
      if (!levelId) return NextResponse.json({ error: 'level_required' }, { status: 400 });
      const { data: level } = await admin.schema('muzicmania').from('custom_levels')
        .select('id,user_id,title,artist_user_id').eq('id', levelId).maybeSingle();
      if (!level) return NextResponse.json({ error: 'not_found' }, { status: 404 });
      if (String(level.user_id) !== user.userId) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
      const artistUserId = level.artist_user_id ? String(level.artist_user_id) : null;
      await admin.schema('muzicmania').from('custom_levels').update({ artist_user_id: null, updated_at: new Date().toISOString() }).eq('id', levelId);
      if (artistUserId) {
        await admin.schema('muzicmania').from('artist_mentions').update({ status: 'revoked', responded_at: new Date().toISOString() })
          .eq('level_id', levelId).eq('artist_user_id', artistUserId);
        try { await admin.schema('muzicmania').rpc('refresh_user_badges', { p_user: artistUserId }); } catch { /* noop */ }
        await admin.schema('muzicmania').from('notifications').insert({
          user_id: artistUserId,
          kind: 'social',
          title: 'Certificado de artista retirado',
          body: `El publicador retiró el crédito de artista de «${String(level.title ?? 'un nivel')}».`,
          href: '/profile',
          metadata: { level_id: levelId, mention: 'artist', action: 'revoked' },
        }).catch(() => undefined);
      }
      return NextResponse.json({ ok: true, status: 'revoked' });
    }

    if (parsed.data.action === 'resend') {
      const levelId = parsed.data.level_id;
      if (!levelId) return NextResponse.json({ error: 'level_required' }, { status: 400 });
      const { data: level } = await admin.schema('muzicmania').from('custom_levels')
        .select('id,user_id,title,artist_user_id').eq('id', levelId).maybeSingle();
      if (!level) return NextResponse.json({ error: 'not_found' }, { status: 404 });
      if (String(level.user_id) !== user.userId) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
      const artistUserId = level.artist_user_id ? String(level.artist_user_id) : null;
      if (!artistUserId) return NextResponse.json({ error: 'no_artist_linked' }, { status: 400 });
      const { data: existing } = await admin.schema('muzicmania').from('artist_mentions')
        .select('id,status').eq('level_id', levelId).eq('artist_user_id', artistUserId).maybeSingle();
      if (existing && existing.status === 'accepted') {
        return NextResponse.json({ ok: true, status: 'accepted', already: true });
      }
      if (existing) {
        await admin.schema('muzicmania').from('artist_mentions').update({
          status: 'pending', publisher_user_id: user.userId, created_at: new Date().toISOString(), responded_at: null,
        }).eq('id', existing.id);
      } else {
        await admin.schema('muzicmania').from('artist_mentions').insert({
          level_id: levelId, artist_user_id: artistUserId, publisher_user_id: user.userId, status: 'pending',
        });
      }
      await admin.schema('muzicmania').from('notifications').insert({
        user_id: artistUserId,
        kind: 'social',
        title: 'Mención de artista reenviada',
        body: `El publicador reenvió la solicitud de crédito de artista para «${String(level.title ?? 'un nivel')}».`,
        href: '/profile',
        metadata: { level_id: levelId, mention: 'artist', action: 'resend' },
      }).catch(() => undefined);
      return NextResponse.json({ ok: true, status: 'pending' });
    }

    const id = parsed.data.id;
    if (!id) return NextResponse.json({ error: 'id_required' }, { status: 400 });
    const { data: mention } = await admin.schema('muzicmania').from('artist_mentions')
      .select('id,level_id,artist_user_id,publisher_user_id,status,created_at').eq('id', id).maybeSingle();
    if (!mention) return NextResponse.json({ error: 'not_found' }, { status: 404 });
    if (String(mention.artist_user_id) !== user.userId) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    if (mention.status !== 'pending') return NextResponse.json({ error: 'already_answered', status: mention.status }, { status: 409 });
    if (mention.created_at && Date.now() - Date.parse(String(mention.created_at)) > MENTION_TTL_MS) {
      await admin.schema('muzicmania').from('artist_mentions').update({ status: 'ignored', responded_at: new Date().toISOString() }).eq('id', id);
      return NextResponse.json({ error: 'mention_expired' }, { status: 410 });
    }
    const nextStatus = parsed.data.action === 'accept' ? 'accepted' : 'ignored';
    await admin.schema('muzicmania').from('artist_mentions').update({
      status: nextStatus, responded_at: new Date().toISOString(),
    }).eq('id', id);
    if (nextStatus === 'accepted') {
      try { await admin.schema('muzicmania').rpc('refresh_user_badges', { p_user: user.userId }); } catch { /* noop */ }
    }
    if (mention.publisher_user_id && nextStatus === 'accepted') {
      const { data: level } = await admin.schema('muzicmania').from('custom_levels').select('title').eq('id', mention.level_id).maybeSingle();
      await admin.schema('muzicmania').from('notifications').insert({
        user_id: mention.publisher_user_id,
        kind: 'social',
        title: 'Mención de artista aceptada',
        body: `El artista aceptó el crédito en «${String(level?.title ?? 'tu nivel')}».`,
        href: '/play?phase=crear',
        metadata: { level_id: mention.level_id, mention: 'artist', action: 'accepted' },
      }).catch(() => undefined);
    }
    return NextResponse.json({ ok: true, status: nextStatus });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'artist_mention_error' }, { status: 500 });
  }
}
