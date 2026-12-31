import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient } from '../../auth/2fa/_lib';
import {
  computeGlobalRank,
  type LeaderboardRankProfile,
} from '@/lib/leaderboardRank';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 120 });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Posición global real de un perfil usando la misma lógica que
 * `/api/leaderboard` (mismo filtrado de bots/anticheat/tests y orden por
 * defecto). Devuelve `{ rank, total, score }`; `rank` es null si el perfil
 * no existe o no participa en el ranking público.
 */
export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) {
    return NextResponse.json(
      { rank: null, total: 0, score: null, error: 'rate_limited' },
      { status: 429 },
    );
  }

  const userId = (req.nextUrl.searchParams.get('userId') || '').trim();
  if (!UUID_RE.test(userId)) {
    return NextResponse.json(
      { rank: null, total: 0, score: null, error: 'invalid_user' },
      { status: 400 },
    );
  }

  try {
    const admin = adminClient() as any;

    const profilesRes = await admin
      .schema('muzicmania')
      .from('profiles')
      .select('id, username, role, email, highest_score, high_score, xp, deleted_at')
      .is('deleted_at', null);
    if (profilesRes?.error) throw new Error(profilesRes.error.message);

    const profileRows = (Array.isArray(profilesRes.data) ? profilesRes.data : []) as Array<Record<string, unknown>>;
    const profileIds = profileRows
      .map((row) => String(row.id ?? ''))
      .filter(Boolean);

    let roleRows: Array<{ user_id?: string; role?: string }> = [];
    let tagRows: Array<{ user_id?: string; tag?: string }> = [];
    if (profileIds.length > 0) {
      const [rolesRes, tagsRes] = await Promise.all([
        admin
          .schema('public')
          .from('user_roles')
          .select('user_id, role')
          .eq('website', 'muzicmania')
          .in('user_id', profileIds),
        admin
          .schema('public')
          .from('account_tags')
          .select('user_id, tag')
          .in('user_id', profileIds),
      ]);
      roleRows = (Array.isArray(rolesRes?.data) ? rolesRes.data : []) as Array<{ user_id?: string; role?: string }>;
      tagRows = (Array.isArray(tagsRes?.data) ? tagsRes.data : []) as Array<{ user_id?: string; tag?: string }>;
    }

    const roleByUser = new Map<string, string>();
    for (const row of roleRows) {
      if (row.user_id && row.role) {
        roleByUser.set(String(row.user_id), String(row.role).toLowerCase());
      }
    }

    const tagsByUser = new Map<string, Set<string>>();
    for (const row of tagRows) {
      if (!row.user_id || !row.tag) continue;
      const id = String(row.user_id);
      const set = tagsByUser.get(id) ?? new Set<string>();
      set.add(String(row.tag).toLowerCase());
      tagsByUser.set(id, set);
    }

    const profiles: LeaderboardRankProfile[] = profileRows.map((row) => ({
      id: String(row.id ?? ''),
      username: String(row.username ?? ''),
      role: row.role == null ? null : String(row.role),
      email: row.email == null ? null : String(row.email),
      highest_score: row.highest_score,
      high_score: row.high_score,
      xp: row.xp,
      deleted_at: row.deleted_at == null ? null : String(row.deleted_at),
    }));

    const result = computeGlobalRank(profiles, roleByUser, tagsByUser, userId);

    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' },
    });
  } catch {
    return NextResponse.json(
      { rank: null, total: 0, score: null, error: 'rank_load_failed' },
      { status: 500 },
    );
  }
}
