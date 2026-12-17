import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient } from '../../auth/2fa/_lib';
import { TRACKS_DATA } from '@/data/tracks';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const trackLimiter = createRateLimiter({ windowMs: 60_000, max: 80 });
const TRACK_IDS = new Set(TRACKS_DATA.map((track) => track.id));

/** Registra una reproducción real del track (contador atómico en BD). */
export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!trackLimiter.allow(ip).allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const body = (await request.json().catch(() => null)) as { track_id?: unknown } | null;
  const trackId = typeof body?.track_id === 'string' ? body.track_id.trim() : '';
  if (!TRACK_IDS.has(trackId)) {
    return NextResponse.json({ error: 'invalid_track' }, { status: 400 });
  }

  try {
    const admin = adminClient() as any;
    const { data, error } = await admin
      .schema('muzicmania')
      .rpc('record_track_play', { p_track_id: trackId });
    if (error) {
      return NextResponse.json({ error: 'play_failed' }, { status: 500 });
    }
    const row = Array.isArray(data) ? data[0] : data;
    return NextResponse.json(
      {
        success: true,
        plays: Math.max(0, Number(row?.play_count) || 0),
        likes: Math.max(0, Number(row?.like_count) || 0),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json({ error: 'play_failed' }, { status: 500 });
  }
}
