import 'server-only';
import { adminClient } from '@/app/api/auth/2fa/_lib';
import { getMuzicPremiumState } from '@/lib/premium/server';
import {
  buildActiveSeason,
  getSeasonForDate,
  getSeasonConfigForMonth,
  getUpcomingSeasons,
  getRecentSeasons,
  toPublicSeason,
  seasonLevelProgress,
  type ActiveSeason,
  type PublicSeasonSummary,
} from '@/lib/seasons';
import type {
  ProfileSeasonStats,
  SeasonContextResponse,
  SeasonEventCompletion,
  SeasonViewerState,
  SeasonWalletRow,
  NewsItem,
  SeasonEventOverride,
  PassRewardOverride,
} from '@/lib/seasonTypes';

function admin(): any {
  return adminClient() as any;
}

export async function isSeasonPromoFlagEnabled(): Promise<boolean> {
  try {
    const { data, error } = await admin()
      .schema('muzicmania')
      .from('feature_flags')
      .select('enabled')
      .eq('feature', 'season_auto_promocodes')
      .maybeSingle();
    if (error) return true;
    return data?.enabled !== false;
  } catch {
    return true;
  }
}

export async function ensureSeasonNotifications(userId: string, season: ActiveSeason): Promise<void> {
  try {
    const db = admin();
    const { data: allExisting } = await db
      .schema('muzicmania')
      .from('notifications')
      .select('metadata')
      .eq('user_id', userId)
      .contains('metadata', { season_key: season.seasonKey })
      .limit(20);
    const seen = new Set<string>();
    for (const row of allExisting ?? []) {
      const meta = (row as { metadata?: Record<string, unknown> } | null)?.metadata ?? {};
      if (typeof meta.season_announcement === 'string') seen.add(meta.season_announcement);
      if (typeof meta.changelog_announcement === 'string') seen.add(meta.changelog_announcement);
    }
    const rows: Array<Record<string, unknown>> = [];
    if (!seen.has('season')) {
      rows.push({
        user_id: userId,
        kind: 'system',
        title: `New season: ${season.name.en} ${season.year}`,
        body: `Season Pass ${season.name.en} ${season.year}, event, missions and seasonal decorations are live. Ends ${season.endAt.slice(0, 10)}.`,
        href: '/season-pass',
        metadata: { season_key: season.seasonKey, season_announcement: 'season', url: '/season-pass' },
      });
    }
    if (!seen.has('event')) {
      rows.push({
        user_id: userId,
        kind: 'system',
        title: `New event: Event ${season.name.en} ${season.year}`,
        body: 'A new single-song event is available. Complete it to unlock its level in the Library and earn random seasonal items.',
        href: '/events',
        metadata: { season_key: season.seasonKey, season_announcement: 'event', url: '/events' },
      });
    }
    if (!seen.has('missions')) {
      rows.push({
        user_id: userId,
        kind: 'system',
        title: `New seasonal missions: ${season.name.en} ${season.year}`,
        body: 'Daily, weekly and monthly missions for this season are now available with seasonal coin rewards.',
        href: '/missions',
        metadata: { season_key: season.seasonKey, season_announcement: 'missions', url: '/missions' },
      });
    }
    if (!seen.has('promo')) {
      rows.push({
        user_id: userId,
        kind: 'system',
        title: `Season promo code: ${season.promoCode}`,
        body: `Redeem ${season.promoCode} once before the season ends for +${season.promoRewards.xp} XP, +${season.promoRewards.beatz} Beatz and +${season.promoRewards.coins} ${season.currency.name.en}.`,
        href: '/events',
        metadata: { season_key: season.seasonKey, season_announcement: 'promo', promo_code: season.promoCode, url: '/events' },
      });
    }
    if (!seen.has('update')) {
      rows.push({
        user_id: userId,
        kind: 'system',
        title: 'MuzicMania update: Seasonal system',
        body: 'Season pass, monthly events, seasonal coins, promocodes, decorations and new achievements are here. Read the news carousel in the hub.',
        href: '/changelog',
        metadata: { season_key: season.seasonKey, season_announcement: 'update', url: '/changelog' },
      });
    }
    if (rows.length) {
      await db.schema('muzicmania').from('notifications').insert(rows);
      void import('./mobilePush')
        .then(({ sendMobilePush }) =>
          Promise.all(
            rows.map((row) => {
              const payload = row as { title?: string; body?: string; href?: string; kind?: string };
              return sendMobilePush(db as never, String(row.user_id), {
                title: String(payload.title ?? ''),
                body: String(payload.body ?? ''),
                href: typeof payload.href === 'string' ? payload.href : null,
                kind: typeof payload.kind === 'string' ? payload.kind : 'system',
              });
            }),
          ),
        )
        .catch(() => undefined);
    }
  } catch {
    /* las notificaciones nunca deben romper la carga de la temporada */
  }
}

interface RawViewer {
  profile: { season_decorations?: boolean; historical_xp?: number; historical_level?: number; xp?: number; level?: number } | null;
  progressRow: { xp?: number; level?: number } | null;
  claims: Array<{ tier: 'free' | 'premium'; level: number; claimed_at: string }>;
  completions: SeasonEventCompletion[];
  promoRow: { code?: string } | null;
  walletRows: SeasonWalletRow[];
}

async function loadRawViewer(userId: string, season: ActiveSeason): Promise<RawViewer> {
  const db = admin();
  const [profileRes, progressRes, claimsRes, completionsRes, promoRes, walletRes] = await Promise.all([
    db.schema('muzicmania').from('profiles')
      .select('season_decorations,historical_xp,historical_level,xp,level')
      .eq('id', userId).maybeSingle(),
    db.schema('muzicmania').from('season_progress')
      .select('xp,level').eq('user_id', userId).eq('season_key', season.seasonKey).maybeSingle(),
    db.schema('muzicmania').from('season_pass_claims')
      .select('tier,level,claimed_at').eq('user_id', userId).eq('season_key', season.seasonKey),
    db.schema('muzicmania').from('season_event_completions')
      .select('season_key,event_key,score,accuracy,rewards,completed_at')
      .eq('user_id', userId).order('completed_at', { ascending: false }),
    db.schema('muzicmania').from('season_promo_redemptions')
      .select('code').eq('user_id', userId).eq('season_key', season.seasonKey).maybeSingle(),
    db.schema('muzicmania').from('season_wallets')
      .select('season_key,currency_key,balance,lifetime_earned,lifetime_spent,updated_at')
      .eq('user_id', userId).order('season_key', { ascending: false }),
  ]);
  return {
    profile: profileRes.data ?? null,
    progressRow: progressRes.data ?? null,
    claims: (claimsRes.data ?? []) as RawViewer['claims'],
    completions: (completionsRes.data ?? []) as SeasonEventCompletion[],
    promoRow: promoRes.data ?? null,
    walletRows: (walletRes.data ?? []) as SeasonWalletRow[],
  };
}

function buildViewerState(raw: RawViewer, season: ActiveSeason, premium: boolean): SeasonViewerState {
  const xp = Number(raw.progressRow?.xp ?? 0);
  const lvl = seasonLevelProgress(xp);
  const currentWallet = raw.walletRows.find((row) => row.season_key === season.seasonKey) ?? null;
  const currentCompletion = raw.completions.find((row) => row.season_key === season.seasonKey) ?? null;
  return {
    progress: {
      xp,
      level: lvl.level,
      currentXp: lvl.currentXp,
      percent: lvl.percent,
      isMax: lvl.isMax,
    },
    historical: {
      xp: Number(raw.profile?.historical_xp ?? 0),
      level: Number(raw.profile?.historical_level ?? 0),
    },
    passClaims: raw.claims.map((claim) => ({ tier: claim.tier, level: Number(claim.level), claimed_at: claim.claimed_at })),
    eventCompleted: Boolean(currentCompletion),
    eventCompletion: currentCompletion,
    eventCompletions: raw.completions,
    promoRedeemed: Boolean(raw.promoRow),
    wallet: currentWallet
      ? {
          season_key: currentWallet.season_key,
          currency_key: currentWallet.currency_key,
          balance: Number(currentWallet.balance ?? 0),
          lifetime_earned: Number(currentWallet.lifetime_earned ?? 0),
          lifetime_spent: Number(currentWallet.lifetime_spent ?? 0),
          updated_at: currentWallet.updated_at ?? null,
        }
      : null,
    wallets: raw.walletRows.map((row) => ({
      season_key: row.season_key,
      currency_key: row.currency_key,
      balance: Number(row.balance ?? 0),
      lifetime_earned: Number(row.lifetime_earned ?? 0),
      lifetime_spent: Number(row.lifetime_spent ?? 0),
      updated_at: row.updated_at ?? null,
    })),
    premium,
    decorations: raw.profile?.season_decorations !== false,
    legacy: {
      xp: Number(raw.profile?.xp ?? 0),
      level: Number(raw.profile?.level ?? 1),
    },
    completedEventCount: raw.completions.length,
  };
}

async function loadStudioContent(seasonKey: string): Promise<{
  news: NewsItem[];
  eventOverrides: SeasonEventOverride[];
  passRewardOverrides: PassRewardOverride[];
}> {
  const db = admin();
  const now = new Date().toISOString();
  try {
    const [newsRes, eventsRes, passRes] = await Promise.all([
      db.schema('muzicmania').from('news_items')
        .select('id,title,description,banner_url,changelog_slug,href,kind,starts_at,ends_at,enabled')
        .eq('enabled', true).order('created_at', { ascending: false }).limit(20),
      db.schema('muzicmania').from('season_event_overrides')
        .select('id,season_key,event_key,title,description,banner_url,track_id,rewards,starts_at,ends_at,enabled')
        .eq('enabled', true).eq('season_key', seasonKey).order('created_at', { ascending: false }).limit(12),
      db.schema('muzicmania').from('season_pass_overrides')
        .select('tier,level,patch').eq('season_key', seasonKey).order('level', { ascending: true }),
    ]);
    const withinWindow = (row: { starts_at?: string | null; ends_at?: string | null }) =>
      (!row.starts_at || row.starts_at <= now) && (!row.ends_at || row.ends_at >= now);
    return {
      news: ((newsRes.data ?? []) as Array<Record<string, unknown>>).filter(withinWindow).map((row) => ({
        id: String(row.id), title: String(row.title ?? ''), description: String(row.description ?? ''),
        banner_url: (row.banner_url as string | null) ?? null, changelog_slug: (row.changelog_slug as string | null) ?? null,
        href: (row.href as string | null) ?? null, kind: (row.kind as string | null) ?? 'news',
        starts_at: (row.starts_at as string | null) ?? null, ends_at: (row.ends_at as string | null) ?? null,
      })).filter((row) => row.title),
      eventOverrides: ((eventsRes.data ?? []) as Array<Record<string, unknown>>).filter(withinWindow).map((row) => ({
        id: String(row.id), season_key: String(row.season_key), event_key: (row.event_key as string | null) ?? null,
        title: String(row.title ?? ''), description: String(row.description ?? ''), banner_url: (row.banner_url as string | null) ?? null,
        track_id: (row.track_id as string | null) ?? null, rewards: (row.rewards as Record<string, unknown> | null) ?? null,
        starts_at: (row.starts_at as string | null) ?? null, ends_at: (row.ends_at as string | null) ?? null,
      })),
      passRewardOverrides: ((passRes.data ?? []) as Array<Record<string, unknown>>)
        .filter((row) => row.tier === 'free' || row.tier === 'premium')
        .map((row) => ({ tier: row.tier as 'free' | 'premium', level: Number(row.level), patch: (row.patch as Record<string, unknown>) ?? {} })),
    };
  } catch {
    return { news: [], eventOverrides: [], passRewardOverrides: [] };
  }
}

export async function buildSeasonContext(
  userId: string | null,
  options: { ensureNotifications?: boolean; now?: Date } = {},
): Promise<SeasonContextResponse> {
  const now = options.now ?? new Date();
  const season = getSeasonForDate(now);
  const upcoming = getUpcomingSeasons(now, 6).map((item) => toPublicSeason(item, now.getTime()));
  const recent = getRecentSeasons(now, 6).map((item) => toPublicSeason(item, now.getTime()));
  const [promoEnabled, studioContent] = await Promise.all([
    isSeasonPromoFlagEnabled(),
    loadStudioContent(season.seasonKey),
  ]);

  let viewer: SeasonViewerState | null = null;
  if (userId) {
    const [raw, premium] = await Promise.all([
      loadRawViewer(userId, season),
      getMuzicPremiumState(userId)
        .then((state) => Boolean(state.entitlement?.hasPremium))
        .catch(() => false),
    ]);
    viewer = buildViewerState(raw, season, premium);
    if (options.ensureNotifications) {
      void ensureSeasonNotifications(userId, season);
    }
  }

  return {
    nowMs: now.getTime(),
    season: toPublicSeason(season, now.getTime()),
    upcoming,
    recent,
    viewer,
    flags: {
      promoCodesEnabled: promoEnabled,
      decorationsDefault: viewer ? viewer.decorations : true,
    },
    news: studioContent.news,
    eventOverrides: studioContent.eventOverrides,
    passRewardOverrides: studioContent.passRewardOverrides,
  };
}

export async function getActiveSeasonOrThrow(): Promise<ActiveSeason> {
  return getSeasonForDate(new Date());
}

export async function getProfileSeasonStats(userId: string): Promise<ProfileSeasonStats> {
  const season = getSeasonForDate(new Date());
  const raw = await loadRawViewer(userId, season);
  const xp = Number(raw.progressRow?.xp ?? 0);
  const lvl = seasonLevelProgress(xp);
  return {
    season: toPublicSeason(season),
    progress: { xp, level: lvl.level, currentXp: lvl.currentXp, percent: lvl.percent, isMax: lvl.isMax },
    historical: {
      xp: Number(raw.profile?.historical_xp ?? 0),
      level: Number(raw.profile?.historical_level ?? 0),
    },
    wallets: raw.walletRows,
    eventCompletions: raw.completions,
    passRewardsClaimed: {
      free: raw.claims.filter((claim) => claim.tier === 'free').length,
      premium: raw.claims.filter((claim) => claim.tier === 'premium').length,
    },
  };
}

export function publicSeasonForConfig(month: number, year: number): PublicSeasonSummary {
  return toPublicSeason(buildActiveSeason(getSeasonConfigForMonth(month), year));
}

export function toSeasonPublic(season: ActiveSeason): PublicSeasonSummary {
  return toPublicSeason(season);
}
