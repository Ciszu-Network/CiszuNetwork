import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, firstZodMessage, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });

function safeId(value: string): string {
  return value.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '').toLowerCase().slice(0, 60);
}

function platformAchievementId(platform: 'android' | 'ios', badgeId: string): string {
  const safe = safeId(badgeId);
  if (platform === 'ios') {
    const prefix = (process.env.MOBILE_ACHIEVEMENT_IOS_PREFIX || 'com.ciszunetwork.muzicmania.achievement').replace(/\.+$/, '');
    return `${prefix}.${safe}`;
  }
  const prefix = (process.env.MOBILE_ACHIEVEMENT_ANDROID_PREFIX || 'mz_').replace(/_+$/, '');
  return `${prefix}_${safe}`;
}

/**
 * Logros públicos de MuzicMania para el perfil y servicios del sistema
 * (Google Play Games en Android, Game Center en iOS). Los logros base son los
 * badges de MuzicMania; la tabla mobile_achievements registra los desbloqueos
 * reportados por la app.
 */
export async function GET(request: NextRequest) {
  const userId = request.nextUrl.searchParams.get('userId');
  const platformParam = (request.nextUrl.searchParams.get('platform') || 'android').toLowerCase();
  const platform = platformParam === 'ios' ? 'ios' : 'android';
  if (!userId) return NextResponse.json({ error: 'user_required' }, { status: 400 });
  const admin = adminClient() as any;

  try {
    const [{ data: profile }, { data: privacy }] = await Promise.all([
      admin.schema('muzicmania').from('profiles').select('id, username, display_name').eq('id', userId).maybeSingle(),
      admin.schema('public').from('account_privacy').select('visibility').eq('user_id', userId).maybeSingle(),
    ]);
    if (!profile) return NextResponse.json({ error: 'profile_not_found' }, { status: 404 });
    if (((privacy as { visibility?: string } | null)?.visibility || 'public') !== 'public') {
      return NextResponse.json({ achievements: [], private: true, platform, platformService: platform === 'ios' ? 'game_center' : 'play_games' }, { headers: { 'Cache-Control': 'no-store' } });
    }

    const [{ data: definitions }, { data: userBadges }, { data: synced }] = await Promise.all([
      admin.schema('muzicmania').from('badge_definitions').select('id, name, description, icon, category, kind, style, levels').order('name', { ascending: true }),
      admin.schema('muzicmania').from('user_badges').select('badge_id, level, obtained_at').eq('user_id', userId),
      admin.schema('muzicmania').from('mobile_achievements').select('achievement_key, platform_achievement_id, unlocked_at, platform').eq('user_id', userId).eq('platform', platform),
    ]);

    const owned = new Map<string, { level: number; obtained_at: string | null }>();
    for (const row of (userBadges ?? []) as Array<{ badge_id: string; level: number; obtained_at: string | null }>) {
      if (Number(row.level ?? 0) > 0) owned.set(String(row.badge_id), { level: Number(row.level), obtained_at: row.obtained_at ?? null });
    }
    const syncedMap = new Map<string, string>();
    for (const row of (synced ?? []) as Array<{ achievement_key: string; unlocked_at: string }>) {
      syncedMap.set(String(row.achievement_key), row.unlocked_at);
    }

    const defs = Array.isArray(definitions) && definitions.length > 0
      ? definitions
      : Array.from(owned.keys()).map((id) => ({ id, name: id, description: '', icon: 'medal', category: 'general', kind: 'standard', style: 'cyan', levels: [] }));
    const achievements = defs.map((badge: Record<string, unknown>) => {
      const id = String(badge.id);
      const levels = Array.isArray(badge.levels) ? badge.levels : [];
      const ownedRow = owned.get(id);
      const level = ownedRow?.level ?? 0;
      return {
        id,
        key: safeId(id),
        name: String(badge.name || id),
        description: String(badge.description || ''),
        icon: String(badge.icon || 'medal'),
        category: String(badge.category || 'general'),
        style: String(badge.style || 'cyan'),
        level,
        maxLevel: Math.max(1, levels.length || 1),
        unlocked: level > 0 || syncedMap.has(id),
        unlockedAt: syncedMap.get(id) || ownedRow?.obtained_at || null,
        platformId: platformAchievementId(platform, id),
      };
    });

    return NextResponse.json({
      userId,
      platform,
      platformService: platform === 'ios' ? 'game_center' : 'play_games',
      configured: false,
      publicVisible: true,
      total: achievements.length,
      unlocked: achievements.filter((item: { unlocked: boolean }) => item.unlocked).length,
      achievements,
    }, { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'achievements_error' }, { status: 500 });
  }
}

const syncSchema = z.object({
  platform: z.enum(['android', 'ios']),
  achievements: z.array(z.object({
    id: z.string().min(1).max(120),
    unlockedAt: z.string().optional(),
    platformAchievementId: z.string().max(200).optional(),
  })).max(200),
});

/** Registra desbloqueos reportados por la app móvil (Google Play Games / Game Center). */
export async function POST(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(request, syncSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  }
  const admin = adminClient() as any;
  const rows = parsed.data.achievements.map((item) => ({
    user_id: user.userId,
    platform: parsed.data.platform,
    achievement_key: item.id,
    platform_achievement_id: item.platformAchievementId || platformAchievementId(parsed.data.platform, item.id),
    unlocked_at: item.unlockedAt && !Number.isNaN(Date.parse(item.unlockedAt)) ? new Date(item.unlockedAt).toISOString() : new Date().toISOString(),
  }));
  if (rows.length === 0) return NextResponse.json({ ok: true, synced: 0 });
  const { error } = await admin.schema('muzicmania').from('mobile_achievements')
    .upsert(rows, { onConflict: 'user_id,platform,achievement_key' });
  if (error) return NextResponse.json({ error: 'sync_failed' }, { status: 500 });
  return NextResponse.json({ ok: true, synced: rows.length }, { headers: { 'Cache-Control': 'no-store' } });
}
