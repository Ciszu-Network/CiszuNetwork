import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate, optionalAuthenticate } from '../../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const favoriteSchema = z.object({ badge_ids: z.array(z.string().min(1).max(64)).max(3) });

function rarityOf(percent: number) {
  if (percent <= 0.5) return { key: 'mythic', label: 'Mítico' };
  if (percent <= 2) return { key: 'legendary', label: 'Legendaria' };
  if (percent <= 8) return { key: 'epic', label: 'Épico' };
  if (percent <= 20) return { key: 'rare', label: 'Raro' };
  if (percent <= 45) return { key: 'uncommon', label: 'Poco común' };
  return { key: 'common', label: 'Común' };
}

type Row = Record<string, any>;

function normalizeProviders(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw.map((value) => String(value ?? '').trim().toLowerCase()) : [];
  return list.filter((value) => value === 'google_play' || value === 'app_store');
}

function thresholdAt(def: Row, index: number): number {
  const thresholds = (Array.isArray(def.thresholds) ? def.thresholds : [])
    .map((value: unknown) => Number(value))
    .filter((value) => Number.isFinite(value));
  if (thresholds.length === 0) return Math.max(1, index + 1);
  if (index < thresholds.length) return thresholds[index];
  if (!def.infinite) return thresholds[thresholds.length - 1];
  const growth = Math.max(1.05, Number(def.growth ?? 1.5) || 1.5);
  let value = thresholds[thresholds.length - 1];
  for (let cursor = thresholds.length; cursor <= index; cursor += 1) {
    value = Math.ceil(Math.max(value + 1, value * growth));
  }
  return value;
}

function rewardForLevel(def: Row, level: number) {
  const raw = (def.rewards && typeof def.rewards === 'object' ? def.rewards : {}) as Row;
  const base = Number(raw.beatz ?? 50);
  const growth = Math.max(1, Number(raw.growth ?? def.growth ?? 1.5) || 1.5);
  const safeLevel = Math.max(1, Math.trunc(level) || 1);
  const beatz = Math.max(1, Math.round(base * Math.pow(growth, safeLevel - 1)));
  return {
    beatz,
    rarity: typeof raw.rarity === 'string' ? raw.rarity : 'common',
    ...(safeLevel === 1 && typeof raw.tag === 'string' && raw.tag.trim() ? { tag: raw.tag.trim().toLowerCase() } : {}),
    ...(raw.itemSlug ? { itemSlug: String(raw.itemSlug) } : {}),
    ...(Array.isArray(raw.itemSlugs) ? { itemSlugs: raw.itemSlugs.map(String) } : {}),
  };
}

async function fetchBadgeData(userId: string, viewerId: string | null) {
  const sb = adminClient() as any;
  // Los triggers de la DB mantienen user_badges al día. No ejecutar el RPC de
  // refresco en cada GET: era una mutación + 5 consultas por visita al perfil.
  const [defsRes, mineRes, favRes, totalRes, ownersRes, claimsRes] = await Promise.all([
    sb.schema('muzicmania').from('badge_definitions').select('*'),
    sb.schema('muzicmania').from('user_badges').select('*').eq('user_id', userId),
    sb.schema('muzicmania').from('profile_favorite_badges').select('badge_ids').eq('user_id', userId).maybeSingle(),
    sb.schema('muzicmania').from('profiles').select('id', { count: 'exact', head: true }).is('deleted_at', null),
    sb.schema('muzicmania').from('user_badges').select('badge_id').gt('level', 0),
    sb.schema('muzicmania').from('achievement_claims').select('id,badge_id,level,rewards,status,created_at,claimed_at').eq('user_id', userId).order('level', { ascending: true }).limit(2000),
  ]);

  if (defsRes.error) throw new Error(defsRes.error.message);
  if (mineRes.error) throw new Error(mineRes.error.message);

  const defs = ((defsRes.data ?? []) as Row[]).sort((a, b) => Number(a.sort_order ?? 100) - Number(b.sort_order ?? 100) || String(a.category).localeCompare(String(b.category)) || String(a.name).localeCompare(String(b.name)));
  const mine = (mineRes.data ?? []) as Row[];
  const total = Number(totalRes.count ?? 0);
  const mineMap = new Map(mine.map((row) => [row.badge_id, row]));
  const owners = new Map<string, number>();
  for (const row of (ownersRes.data ?? []) as Row[]) {
    owners.set(row.badge_id, (owners.get(row.badge_id) ?? 0) + 1);
  }
  const isOwner = viewerId === userId;
  const allClaims = (claimsRes.data ?? []) as Row[];
  const claimsByBadge = new Map<string, Row[]>();
  for (const claim of allClaims) {
    const list = claimsByBadge.get(claim.badge_id) ?? [];
    list.push(claim);
    claimsByBadge.set(claim.badge_id, list);
  }

  const badges = defs
    .map((definition) => {
      const progress = mineMap.get(definition.id);
      const ownerCount = owners.get(definition.id) ?? 0;
      const percent = total > 0 ? (ownerCount / total) * 100 : 0;
      const level = Number(progress?.level ?? 0);
      const levels = Array.isArray(definition.levels) ? (definition.levels as Row[]) : [];
      const infinite = Boolean(definition.infinite);
      const maxLevel = infinite ? null : Math.max(1, Number(definition.max_level ?? Math.max(1, levels.length || 1)));
      const thresholds = (Array.isArray(definition.thresholds) ? definition.thresholds : []).map((value: unknown) => Number(value));
      let nextThreshold: number | null = null;
      if (maxLevel === null || level < maxLevel) {
        if (thresholds.length > 0) {
          const index = level === 0 && thresholds[0] === 0 && (maxLevel === null || thresholds.length > 1) ? 1 : level;
          nextThreshold = thresholdAt(definition, index);
        } else {
          nextThreshold = level + 1;
        }
      }
      const current = levels[Math.max(0, level - 1)] ?? null;
      const fallbackCurrent = levels[0] ?? {};
      const currentLevel = current ?? fallbackCurrent;
      const claims = (claimsByBadge.get(definition.id) ?? []).map((claim) => ({
        id: String(claim.id),
        level: Number(claim.level),
        status: String(claim.status),
        rewards: claim.rewards && typeof claim.rewards === 'object' ? claim.rewards : {},
        created_at: claim.created_at ?? null,
        claimed_at: claim.claimed_at ?? null,
      }));
      const pending = claims.filter((claim) => claim.status === 'pending');
      return {
        id: definition.id,
        category: definition.category,
        categoryIcon: definition.category_icon || 'medal',
        name: definition.name,
        description: definition.description,
        icon: definition.icon,
        kind: definition.kind,
        level,
        maxLevel,
        infinite,
        progress: Number(progress?.progress ?? 0),
        nextThreshold,
        obtainedAt: progress?.obtained_at ?? null,
        title: level > 0 ? String(current?.title ?? (level > 1 ? `${definition.name} · Nivel ${level}` : definition.name)) : definition.name,
        levelDescription: String(current?.description ?? definition.description),
        style: String(current?.style ?? 'cyan'),
        owners: ownerCount,
        total,
        percent,
        rarity: rarityOf(percent),
        levels,
        providers: normalizeProviders(definition.providers),
        rewards: definition.rewards && typeof definition.rewards === 'object' ? definition.rewards : {},
        currentReward: level > 0 ? rewardForLevel(definition, level) : null,
        nextReward: maxLevel === null || level < maxLevel ? rewardForLevel(definition, level + 1) : null,
        pending: isOwner ? pending.length : 0,
        pendingLevels: isOwner ? pending.map((claim) => claim.level) : [],
        claims: isOwner ? claims : [],
      };
    })
    .sort((a, b) => {
      if (a.level > 0 && b.level === 0) return -1;
      if (a.level === 0 && b.level > 0) return 1;
      return b.percent - a.percent || a.name.localeCompare(b.name);
    });

  const ownedIds = new Set(mine.map((row) => row.badge_id));
  const favoriteIds = ((favRes.data?.badge_ids ?? []) as string[]).filter((id) => ownedIds.has(id)).slice(0, 3);
  const pendingTotal = isOwner ? allClaims.filter((claim) => claim.status === 'pending').length : 0;
  const pendingByBadge: Record<string, number> = {};
  if (isOwner) {
    for (const claim of allClaims) {
      if (claim.status !== 'pending') continue;
      pendingByBadge[claim.badge_id] = (pendingByBadge[claim.badge_id] ?? 0) + 1;
    }
  }
  return {
    badges,
    favorites: favoriteIds,
    totalPlayers: total,
    pendingTotal,
    pendingByBadge,
    unlockedTotal: badges.filter((badge) => badge.level > 0).length,
    totalBadges: badges.length,
    viewerIsOwner: isOwner,
  };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(userId)) {
    return NextResponse.json({ error: 'invalid_user' }, { status: 400 });
  }
  try {
    const sb = adminClient() as any;
    if (await isBotAccount(sb, userId)) {
      return NextResponse.json({ badges: [], favorites: [], totalPlayers: 0, pendingTotal: 0, pendingByBadge: {}, unlockedTotal: 0, totalBadges: 0, bot: true }, { headers: { 'Cache-Control': 'private, no-store' } });
    }
    const viewer = await optionalAuthenticate(req);
    const viewerId = viewer.user?.userId ?? null;
    return NextResponse.json(await fetchBadgeData(userId, viewerId), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'badges_error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const user = await authenticate(req);
  if (!user || user.userId !== userId) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (await isBotAccount(adminClient() as any, userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no tienen logros.' }, { status: 403 });
  }
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const parsed = await parseJsonBody(req, favoriteSchema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });

  try {
    const sb = adminClient() as any;
    const ownedRes = await sb.schema('muzicmania').from('user_badges').select('badge_id').eq('user_id', userId).gt('level', 0);
    const allowed = new Set(((ownedRes.data ?? []) as Row[]).map((row) => row.badge_id));
    const badgeIds = parsed.data.badge_ids.filter((id) => allowed.has(id)).slice(0, 3);
    const { error } = await sb
      .schema('muzicmania')
      .from('profile_favorite_badges')
      .upsert({ user_id: userId, badge_ids: badgeIds, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true, badge_ids: badgeIds });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'badges_save_error' }, { status: 500 });
  }
}
