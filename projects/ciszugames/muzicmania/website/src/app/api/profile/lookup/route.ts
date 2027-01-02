import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 120 });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PROFILE_COLUMNS = 'id,username,display_name,avatar_url,banner_url,banner_opacity,banner_zoom,bio,country,role,created_at,level,xp,high_score,games_played,accuracy,total_playtime_minutes,tracks_created,label_skin,label_skin_animated,profile_frame,equipped_title,social_links,email_verified';

function cleanQuery(value: string): string {
  return value.replace(/[%_(),]/g, ' ').trim().slice(0, 80);
}

/**
 * Resuelve una cuenta pública por UUID o por nombre de usuario/display name.
 * Devuelve `{ profile: null }` si el autor no está asociado a ninguna cuenta.
 */
export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ profile: null, error: 'rate_limited' }, { status: 429 });
  const userId = (req.nextUrl.searchParams.get('userId') || '').trim();
  const rawQuery = (req.nextUrl.searchParams.get('q') || '').trim().replace(/^@+/, '');
  try {
    const admin = adminClient() as any;
    let profile: Record<string, any> | null = null;
    if (UUID_RE.test(userId)) {
      const { data } = await admin.schema('muzicmania').from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle();
      profile = data ?? null;
    } else {
      const q = cleanQuery(rawQuery);
      if (q) {
        const { data: byUsername } = await admin.schema('muzicmania').from('profiles').select(PROFILE_COLUMNS).ilike('username', q).limit(1).maybeSingle();
        profile = byUsername ?? null;
        if (!profile) {
          const { data: byDisplay } = await admin.schema('muzicmania').from('profiles').select(PROFILE_COLUMNS).ilike('display_name', q).limit(1).maybeSingle();
          profile = byDisplay ?? null;
        }
      }
    }
    if (!profile) {
      return NextResponse.json({ profile: null }, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    const id = String(profile.id);
    const [{ data: otp }, { data: factors }, { data: roleRow }] = await Promise.all([
      admin.schema('public').from('two_factor_settings').select('enabled').eq('user_id', id).eq('website', 'muzicmania').maybeSingle(),
      admin.schema('internal').from('mfa_factors').select('id').eq('user_id', id).eq('site', 'muzicmania').not('confirmed_at', 'is', null).is('disabled_at', null).limit(1),
      admin.schema('public').from('user_roles').select('role').eq('user_id', id).eq('website', 'muzicmania').maybeSingle(),
    ]);
    const emailVerified = profile.email_verified === true;
    const has2fa = otp?.enabled === true || (Array.isArray(factors) && factors.length > 0);
    return NextResponse.json(
      {
        profile: {
          ...profile,
          role: roleRow?.role ? String(roleRow.role).toLowerCase() : (profile.role ? String(profile.role).toLowerCase() : null),
          verified: emailVerified && has2fa,
        },
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch {
    return NextResponse.json({ profile: null }, { status: 200, headers: { 'Cache-Control': 'private, no-store' } });
  }
}
