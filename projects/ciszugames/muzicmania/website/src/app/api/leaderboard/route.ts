import { NextRequest, NextResponse } from 'next/server';
import { adminClient, authenticate } from '../auth/2fa/_lib';
import { rankForLevel } from '@/lib/ranks';
import { TRACKS_DATA } from '@/data/tracks';
import { resolveAgendaContext } from '@/lib/agendaServer';
import { COMPLEXITY_SPEEDS, clampChartSpeed } from '@/lib/levels/speed';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SORTABLE = [
  'highest_score',
  'accuracy',
  'max_multiplier',
  'total_playtime_minutes',
  'xp',
  'season_xp',
  'season_level',
  'historical_xp',
  'historical_level',
  'wins',
  'losses',
  'username',
] as const;

const PERIODS_MS: Record<string, number | null> = {
  all: null,
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
  monthly: 30 * 24 * 60 * 60 * 1000,
  yearly: 365 * 24 * 60 * 60 * 1000,
};

const MODALITIES = new Set(['easy', 'normal', 'hard', 'expert', 'unclassified']);
const TRACK_IDS = new Set(TRACKS_DATA.map((track) => track.id));
const ALBUMS = new Set(TRACKS_DATA.map((track) => track.album));
const STAFF_ROLES = new Set(['owner', 'admin', 'mod', 'staff']);
const BOT_USERNAMES = new Set(['muzicmania', 'ciszubot', 'ciszunetwork', 'muzicmania_anticheat']);
const TEST_USERNAME_RE = /^(localtest|e2emx|prodmx|promo\.admin)/i;

function isStaffRole(role: string): boolean {
  return STAFF_ROLES.has(role.toLowerCase());
}

function toNumber(value: unknown): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

function badgeStyle(levels: unknown): string {
  if (!Array.isArray(levels)) return 'cyan';
  const style = (levels[levels.length - 1] as { style?: string } | undefined)?.style;
  return style || 'cyan';
}

async function enrichBadges(admin: any, rows: any[]) {
  if (!rows.length) return rows;
  const ids = rows.map((row) => row.id).filter(Boolean);
  if (!ids.length) return rows;

  const { data: userBadges } = await admin
    .schema('muzicmania')
    .from('user_badges')
    .select('user_id, badge_id, level, obtained_at')
    .in('user_id', ids)
    .order('level', { ascending: false })
    .order('obtained_at', { ascending: false });

  const badgeRows = (Array.isArray(userBadges) ? userBadges : []) as Array<{
    user_id: string;
    badge_id: string;
    level: number;
    obtained_at?: string | null;
  }>;
  if (!badgeRows.length) return rows.map((row) => ({ ...row, badges: [] }));

  const badgeIds = Array.from(new Set(badgeRows.map((badge) => badge.badge_id).filter(Boolean)));
  const { data: definitions } = await admin
    .schema('muzicmania')
    .from('badge_definitions')
    .select('id, name, icon, levels')
    .in('id', badgeIds);

  const definitionById = new Map<string, { id: string; name: string; icon: string; levels: unknown }>();
  for (const definition of (Array.isArray(definitions) ? definitions : []) as Array<{
    id: string;
    name: string;
    icon: string;
    levels: unknown;
  }>) {
    definitionById.set(definition.id, definition);
  }

  const byUser = new Map<string, any[]>();
  for (const badge of badgeRows) {
    const definition = definitionById.get(badge.badge_id);
    if (!definition) continue;
    const list = byUser.get(badge.user_id) ?? [];
    if (list.length < 3) {
      list.push({
        id: badge.badge_id,
        name: definition.name,
        icon: definition.icon,
        level: badge.level,
        style: badgeStyle(definition.levels),
      });
    }
    byUser.set(badge.user_id, list);
  }
  return rows.map((row) => ({ ...row, badges: byUser.get(row.id) ?? [] }));
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const page = Math.max(1, Number(sp.get('page') ?? '1') || 1);
  const pageSize = Math.min(50, Math.max(1, Number(sp.get('pageSize') ?? '10') || 10));
  const sortByRaw = sp.get('sortBy') ?? 'highest_score';
  const sortBy = (SORTABLE as readonly string[]).includes(sortByRaw) ? sortByRaw : 'highest_score';
  const sortDir = sp.get('sortDir') === 'asc' ? 'asc' : 'desc';
  const search = (sp.get('search') ?? '').slice(0, 40).replace(/\s+/g, '').replace(/^@/, '');
  const periodRaw = sp.get('period') ?? 'all';
  const period = periodRaw in PERIODS_MS ? periodRaw : 'all';

  // Filtro de modalidad (dificultad del nivel jugado).
  const modalityRaw = (sp.get('modality') ?? 'all').toLowerCase();
  const modality = MODALITIES.has(modalityRaw) ? modalityRaw : 'all';
  const speedRaw = (sp.get('speed') ?? 'all').toLowerCase();
  const speedFilter = ['slow', 'normal', 'fast'].includes(speedRaw) ? speedRaw : 'all';

  // Filtro de alcance: global (default) / álbum / track, con multi-selección.
  const scopeRaw = (sp.get('scope') ?? 'global').toLowerCase();
  const scope = scopeRaw === 'album' || scopeRaw === 'track' ? scopeRaw : 'global';
  const rawScopeValues = [...sp.getAll('value'), ...(sp.get('values') ?? '').split(',')]
    .map((value) => value.trim())
    .filter(Boolean);
  const uniqueScopeValues = Array.from(new Set(rawScopeValues)).slice(0, 30);
  const scopeFilter = scope !== 'global';

  try {
    const admin = adminClient() as any;

    // Resolver alcance incluyendo niveles y álbumes comunitarios (ids `community_<uuid>`
    // para tracks y nombres reales de álbum para álbumes).
    let allowedTrackIds: string[] | null = null;
    if (scope === 'track') {
      const communityLevelIds = uniqueScopeValues
        .filter((value) => value.startsWith('community_'))
        .map((value) => value.slice('community_'.length))
        .filter((value) => /^[0-9a-f-]{36}$/i.test(value));
      const existingCommunity = new Set<string>();
      if (communityLevelIds.length > 0) {
        const { data: levelRows } = await admin
          .schema('muzicmania')
          .from('custom_levels')
          .select('id,status,archived')
          .in('id', communityLevelIds);
        for (const row of (Array.isArray(levelRows) ? levelRows : []) as Array<{ id?: string; status?: string; archived?: boolean }>) {
          if (row.id && row.status === 'published' && !row.archived) existingCommunity.add(`community_${row.id}`);
        }
      }
      allowedTrackIds = uniqueScopeValues.filter((value) => TRACK_IDS.has(value) || existingCommunity.has(value));
    } else if (scope === 'album') {
      const officialAlbums = uniqueScopeValues.filter((value) => ALBUMS.has(value));
      const officialIds = TRACKS_DATA.filter((track) => officialAlbums.includes(track.album)).map((track) => track.id);
      const communityIds: string[] = [];
      const albumIds: string[] = [];
      const { data: albumRows } = await admin
        .schema('muzicmania')
        .from('community_albums')
        .select('id,name')
        .in('name', uniqueScopeValues.length > 0 ? uniqueScopeValues : ['__none__']);
      for (const album of (Array.isArray(albumRows) ? albumRows : []) as Array<{ id?: string }>) {
        if (album.id) albumIds.push(album.id);
      }
      const levelQueries: Array<Promise<{ data?: unknown }>> = [];
      if (albumIds.length > 0) {
        levelQueries.push(
          admin.schema('muzicmania').from('custom_levels').select('id').in('album_id', albumIds).eq('status', 'published').eq('archived', false),
        );
      }
      if (uniqueScopeValues.includes('Álbum no declarado')) {
        levelQueries.push(
          admin.schema('muzicmania').from('custom_levels').select('id').is('album_id', null).eq('status', 'published').eq('archived', false),
        );
      }
      const levelResults = await Promise.all(levelQueries);
      for (const result of levelResults) {
        for (const row of (Array.isArray(result?.data) ? result.data : []) as Array<{ id?: string }>) {
          if (row.id) communityIds.push(`community_${row.id}`);
        }
      }
      allowedTrackIds = Array.from(new Set([...officialIds, ...communityIds]));
    }
    const scopedBase = scopeFilter && Boolean(allowedTrackIds) && (allowedTrackIds as string[]).length > 0;
    const hasNoScopeResults =
      scopeFilter &&
      uniqueScopeValues.length > 0 &&
      allowedTrackIds !== null &&
      allowedTrackIds.length === 0;
    if (hasNoScopeResults) {
      return NextResponse.json({ data: [], count: 0 });
    }

    if (speedFilter !== 'all') {
      const speedComplexity: 'easy' | 'normal' | 'hard' = modality === 'easy' ? 'easy' : (modality === 'hard' || modality === 'expert') ? 'hard' : 'normal';
      const matchesSpeed = (value: number) => speedFilter === 'slow' ? value < 0.92 : speedFilter === 'normal' ? (value >= 0.92 && value <= 1.08) : value > 1.08;
      const speedTrackIds = TRACKS_DATA.filter((track) => matchesSpeed(COMPLEXITY_SPEEDS[speedComplexity])).map((track) => track.id);
      const { data: speedLevels } = await admin
        .schema('muzicmania')
        .from('custom_levels')
        .select('id,easy_speed:chart->variants->easy->>speed,normal_speed:chart->variants->normal->>speed,hard_speed:chart->variants->hard->>speed')
        .eq('status', 'published')
        .eq('archived', false)
        .limit(500);
      for (const level of (Array.isArray(speedLevels) ? speedLevels : []) as Array<{ id?: string; easy_speed?: unknown; normal_speed?: unknown; hard_speed?: unknown }>) {
        if (!level.id) continue;
        const variantSpeed = speedComplexity === 'easy' ? level.easy_speed : speedComplexity === 'hard' ? level.hard_speed : level.normal_speed;
        const value = clampChartSpeed(variantSpeed, COMPLEXITY_SPEEDS[speedComplexity]);
        if (matchesSpeed(value)) speedTrackIds.push(`community_${level.id}`);
      }
      allowedTrackIds = allowedTrackIds === null
        ? speedTrackIds
        : allowedTrackIds.filter((id) => speedTrackIds.includes(id));
    }
    const scoped = (scopeFilter || speedFilter !== 'all') && Boolean(allowedTrackIds) && (allowedTrackIds as string[]).length > 0;
    const noResultsFromCombined = (scopeFilter || speedFilter !== 'all') && allowedTrackIds !== null && allowedTrackIds.length === 0;
    if (noResultsFromCombined) return NextResponse.json({ data: [], count: 0 });

    const interval = PERIODS_MS[period];
    const since = interval ? new Date(Date.now() - interval).toISOString() : null;
    const modalityFilter = modality !== 'all';
    const filteredMode = Boolean(interval) || modalityFilter || scoped || scopedBase;
    const includeAll = !filteredMode;

    const viewer = await authenticate(req).catch(() => null);
    let viewerIsStaff = false;
    if (viewer?.userId) {
      const viewerRoleRes = await admin
        .schema('public')
        .from('user_roles')
        .select('role')
        .eq('user_id', viewer.userId)
        .eq('website', 'muzicmania')
        .maybeSingle();
      const viewerRole = String(viewerRoleRes?.data?.role ?? '').toLowerCase();
      viewerIsStaff = isStaffRole(viewerRole);
    }

    const accessibleProfilesReq = admin
      .schema('muzicmania')
      .from('profiles')
      .select(
        'id, username, display_name, avatar_url, level, created_at, total_playtime_minutes, tracks_created, games_played, xp, wins, losses, highest_score, high_score, accuracy, max_multiplier, role, email, historical_xp, historical_level',
      );

    const aggregatesReq = admin.schema('muzicmania').rpc('leaderboard_aggregates', {
      p_since: since,
      p_track_ids: scoped ? allowedTrackIds : null,
      p_difficulties: modalityFilter ? [modality] : null,
    });

    const [profilesRes, aggregatesRes] = await Promise.all([accessibleProfilesReq, aggregatesReq]);
    if (profilesRes?.error) {
      return NextResponse.json({ data: [], count: 0 }, { status: 500 });
    }
    if (aggregatesRes?.error) {
      return NextResponse.json({ data: [], count: 0 }, { status: 500 });
    }

    interface AggregateRow {
      user_id: string;
      games?: unknown;
      wins?: unknown;
      losses?: unknown;
      xp_gained?: unknown;
      best_score?: unknown;
      best_accuracy?: unknown;
      best_combo?: unknown;
      duration_seconds?: unknown;
    }

    const aggregateByUser = new Map<string, AggregateRow>();
    for (const row of (Array.isArray(aggregatesRes.data) ? aggregatesRes.data : []) as AggregateRow[]) {
      if (row.user_id) aggregateByUser.set(row.user_id, row);
    }

    const profileRows = (Array.isArray(profilesRes.data) ? profilesRes.data : []) as any[];
    const profileIds = profileRows.map((profile) => String(profile.id)).filter(Boolean);
    const season = (await resolveAgendaContext(new Date(), null)).season;
    const seasonProgressByUser = new Map<string, { xp: number; level: number }>();
    if (profileIds.length > 0) {
      const { data: seasonRows } = await admin
        .schema('muzicmania')
        .from('season_progress')
        .select('user_id, xp, level')
        .eq('season_key', season.seasonKey)
        .in('user_id', profileIds);
      for (const row of (Array.isArray(seasonRows) ? seasonRows : []) as Array<{ user_id?: string; xp?: unknown; level?: unknown }>) {
        if (row.user_id) {
          seasonProgressByUser.set(row.user_id, { xp: toNumber(row.xp), level: toNumber(row.level) });
        }
      }
    }

    const roleByUser = new Map<string, string>();
    const tagsByUser = new Map<string, Set<string>>();
    const premiumByUser = new Set<string>();

    if (profileIds.length > 0) {
      const [rolesRes, tagsRes, subsRes, controlsRes] = await Promise.all([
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
        admin
          .schema('pagos')
          .from('premium_subscriptions')
          .select('user_ref, status, current_period_end')
          .eq('website', 'muzicmania')
          .in('user_ref', profileIds),
        admin
          .schema('pagos')
          .from('premium_staff_controls')
          .select('user_ref, granted_plan')
          .eq('website', 'muzicmania')
          .in('user_ref', profileIds),
      ]);

      for (const row of (Array.isArray(rolesRes?.data) ? rolesRes.data : []) as Array<{ user_id?: string; role?: string }>) {
        if (row.user_id && row.role) roleByUser.set(row.user_id, row.role.toLowerCase());
      }
      for (const row of (Array.isArray(tagsRes?.data) ? tagsRes.data : []) as Array<{ user_id?: string; tag?: string }>) {
        if (!row.user_id || !row.tag) continue;
        const set = tagsByUser.get(row.user_id) ?? new Set<string>();
        set.add(row.tag.toLowerCase());
        tagsByUser.set(row.user_id, set);
      }
      const now = Date.now();
      for (const row of (Array.isArray(subsRes?.data) ? subsRes.data : []) as Array<{ user_ref?: string; status?: string; current_period_end?: string | null }>) {
        if (!row.user_ref) continue;
        const activeStatus = ['active', 'paid', 'trialing', 'beta'].includes(String(row.status || '').toLowerCase());
        const notExpired = !row.current_period_end || Date.parse(row.current_period_end) > now;
        if (activeStatus && notExpired) premiumByUser.add(String(row.user_ref));
      }
      for (const row of (Array.isArray(controlsRes?.data) ? controlsRes.data : []) as Array<{ user_ref?: string; granted_plan?: string | null }>) {
        if (row.user_ref && row.granted_plan) premiumByUser.add(String(row.user_ref));
      }
    }

    const searchNeedle = search.toLowerCase();
    const entries = profileRows
      .map((profile) => {
        const id = String(profile.id);
        const role = roleByUser.get(id) || String(profile.role ?? '').toLowerCase();
        const accountTags = tagsByUser.get(id) ?? new Set<string>();
        const email = String(profile.email ?? '').toLowerCase();
        const username = String(profile.username ?? '');
        const isBot =
          role === 'bot' ||
          BOT_USERNAMES.has(username.toLowerCase()) ||
          email.startsWith('bot+') ||
          accountTags.has('bot');
        const isAnticheat =
          username.toLowerCase() === 'muzicmania_anticheat' ||
          email.includes('anticheat') ||
          accountTags.has('anticheat');
        const isTest =
          accountTags.has('test') ||
          email.endsWith('@example.com') ||
          TEST_USERNAME_RE.test(username);
        const isPremium =
          premiumByUser.has(id) ||
          accountTags.has('premium') ||
          ['owner', 'admin', 'premium', 'vip', 'business'].includes(role);
        const tags: string[] = [];
        if (isStaffRole(role)) tags.push('staff');
        if (role === 'owner') tags.push('owner');
        else if (role === 'admin') tags.push('admin');
        else if (role === 'mod' || role === 'modder') tags.push('mod');
        if (isPremium) tags.push('premium');
        if (isBot) tags.push('bot');
        if (isAnticheat) tags.push('anticheat');
        if (isTest) tags.push('test');
        return {
          profile,
          id,
          username,
          role,
          tags,
          hidden: isBot || isAnticheat || isTest,
        };
      })
      .filter((item) => {
        if (item.hidden && !viewerIsStaff) return false;
        if (!searchNeedle) return true;
        const username = item.username.toLowerCase();
        const displayName = String(item.profile.display_name ?? '').toLowerCase();
        return username.includes(searchNeedle) || displayName.includes(searchNeedle);
      })
      .flatMap((item) => {
        const { profile, id, tags } = item;
        const aggregate = aggregateByUser.get(id);
        const periodGames = toNumber(aggregate?.games);
        if (!includeAll && periodGames <= 0) return [];
        const periodWins = toNumber(aggregate?.wins);
        const periodLosses = toNumber(aggregate?.losses);
        const periodXp = toNumber(aggregate?.xp_gained);
        const periodScore = toNumber(aggregate?.best_score);
        const periodAccuracy = toNumber(aggregate?.best_accuracy);
        const periodCombo = toNumber(aggregate?.best_combo);
        const periodMinutes = Math.round(toNumber(aggregate?.duration_seconds) / 60);
        const level = toNumber(profile.level) || 1;
        const seasonProgress = seasonProgressByUser.get(id);
        const seasonXp = toNumber(seasonProgress?.xp);
        const seasonLevel = toNumber(seasonProgress?.level);
        const historicalXp = toNumber(profile.historical_xp);
        const historicalLevel = toNumber(profile.historical_level);

        const entry = {
          id,
          username: item.username,
          display_name: String(profile.display_name ?? profile.username ?? ''),
          avatar_url: String(profile.avatar_url ?? ''),
          level,
          highest_score: filteredMode
            ? periodScore
            : Math.max(toNumber(profile.highest_score), toNumber(profile.high_score), periodScore),
          accuracy: filteredMode
            ? periodAccuracy
            : Math.max(toNumber(profile.accuracy), periodAccuracy),
          max_multiplier: filteredMode
            ? periodCombo
            : Math.max(toNumber(profile.max_multiplier), periodCombo),
          total_playtime_minutes: filteredMode
            ? periodMinutes
            : Math.max(toNumber(profile.total_playtime_minutes), periodMinutes),
          tracks_created: toNumber(profile.tracks_created),
          xp: filteredMode ? periodXp : Math.max(toNumber(profile.xp), periodXp),
          wins: filteredMode ? periodWins : Math.max(toNumber(profile.wins), periodWins),
          losses: filteredMode ? periodLosses : Math.max(toNumber(profile.losses), periodLosses),
          games_played: filteredMode ? periodGames : Math.max(toNumber(profile.games_played), periodGames),
          period_games: periodGames,
          period_xp: periodXp,
          season_xp: seasonXp,
          season_level: seasonLevel,
          historical_xp: historicalXp,
          historical_level: historicalLevel,
          current_season_key: season.seasonKey,
          period_wins: periodWins,
          period_losses: periodLosses,
          badges: [] as any[],
          tags,
          rankKey: rankForLevel(level).key,
          rankName: rankForLevel(level).name,
        };
        return [entry];
      });

    entries.sort((a, b) => {
      if (sortBy === 'username') {
        const cmp = a.username.toLowerCase().localeCompare(b.username.toLowerCase());
        return sortDir === 'asc' ? cmp : -cmp;
      }
      const aRecord = a as Record<string, unknown>;
      const bRecord = b as Record<string, unknown>;
      const cmp = toNumber(aRecord[sortBy]) - toNumber(bRecord[sortBy]);
      if (cmp !== 0) return sortDir === 'asc' ? cmp : -cmp;
      return a.username.toLowerCase().localeCompare(b.username.toLowerCase());
    });

    const offset = (page - 1) * pageSize;
    const pageEntries = entries.slice(offset, offset + pageSize);
    const data = await enrichBadges(admin, pageEntries);

    return NextResponse.json(
      { data, count: entries.length },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } },
    );
  } catch {
    return NextResponse.json({ data: [], count: 0 }, { status: 500 });
  }
}
