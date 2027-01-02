import { NextRequest, NextResponse } from 'next/server';
import { adminClient, authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const roomId = url.searchParams.get('room_id');
  if (!roomId || !/^[0-9a-f-]{36}$/i.test(roomId)) return NextResponse.json({ error: 'invalid_room' }, { status: 400 });
  try {
    const admin = adminClient() as any;
    const { data } = await admin.schema('muzicmania').from('ranked_matches')
      .select('id,room_id,season_key,mode_key,style,winner_user_id,loser_user_ids,points_delta,created_at')
      .eq('room_id', roomId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!data) return NextResponse.json({ ranked: null }, { headers: { 'Cache-Control': 'no-store' } });
    const delta = (data.points_delta ?? {}) as Record<string, any>;
    const byUser = delta.byUser && typeof delta.byUser === 'object' ? delta.byUser : {};
    return NextResponse.json({
      ranked: {
        matchId: data.id,
        seasonKey: data.season_key,
        modeKey: data.mode_key,
        style: data.style,
        tie: Boolean(delta.tie),
        flagged: Boolean(delta.flagged),
        createdAt: data.created_at,
        byUser,
      },
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'ranked_result_error' }, { status: 500 });
  }
}
