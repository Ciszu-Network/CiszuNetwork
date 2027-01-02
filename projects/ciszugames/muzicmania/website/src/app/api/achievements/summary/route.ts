import { NextRequest, NextResponse } from 'next/server';
import { adminClient, authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const admin = adminClient() as any;
  const [defsRes, mineRes, claimsRes] = await Promise.all([
    admin.schema('muzicmania').from('badge_definitions').select('id', { count: 'exact', head: true }),
    admin.schema('muzicmania').from('user_badges').select('badge_id,level').eq('user_id', user.userId).gt('level', 0),
    admin.schema('muzicmania').from('achievement_claims').select('badge_id,level').eq('user_id', user.userId).eq('status', 'pending'),
  ]);
  const pending = (claimsRes.data ?? []) as Array<{ badge_id: string; level: number }>;
  const byBadge: Record<string, number> = {};
  for (const row of pending) byBadge[row.badge_id] = (byBadge[row.badge_id] ?? 0) + 1;
  return NextResponse.json({
    pendingTotal: pending.length,
    pendingByBadge: byBadge,
    unlockedTotal: (mineRes.data ?? []).length,
    totalBadges: Number(defsRes.count ?? 0),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
