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
import { resolveAgendaContext } from '@/lib/agendaServer';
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

export const SEASON_ENDING_NOTICE_WINDOW_MS = 12 * 60 * 60 * 1000;

export function isSeasonEndingWithinWindow(season: ActiveSeason, nowMs: number = Date.now()): boolean {
  const remainingMs = season.endMs - nowMs;
  return remainingMs > 0 && remainingMs <= SEASON_ENDING_NOTICE_WINDOW_MS;
}

function seasonEndingNotificationRow(userId: string, season: ActiveSeason, nowMs: number): Record<string, unknown> {
  const remainingMs = Math.max(0, season.endMs - nowMs);
  const hours = Math.max(1, Math.ceil(remainingMs / 3_600_000));
  const hourEn = hours === 1 ? 'hour' : 'hours';
  const hourEs = hours === 1 ? 'hora' : 'horas';
  return {
    user_id: userId,
    kind: 'system',
    title: `Season ending soon: ${season.name.en} ${season.year}`,
    body: `The ${season.name.en} ${season.year} season ends in about ${hours} ${hourEn}. Claim your pass rewards before it ends. / La temporada ${season.name.es} ${season.year} termina en unas ${hours} ${hourEs}. Reclama tus recompensas del pase antes de que termine.`,
    href: '/season-pass',
    metadata: {
      season_key: season.seasonKey,
      season_announcement: 'ending',
      url: '/season-pass',
      ends_at: season.endAt,
    },
  };
}

async function pushSeasonNotifications(db: any, rows: Array<Record<string, unknown>>): Promise<void> {
  if (!rows.length) return;
  try {
    const { sendMobilePush } = await import('./mobilePush');
    for (let i = 0; i < rows.length; i += 20) {
      const batch = rows.slice(i, i + 20);
      await Promise.allSettled(
        batch.map((row) => {
          const payload = row as { title?: string; body?: string; href?: string; kind?: string };
          return sendMobilePush(db as never, String(row.user_id), {
            title: String(payload.title ?? ''),
            body: String(payload.body ?? ''),
            href: typeof payload.href === 'string' ? payload.href : null,
            kind: typeof payload.kind === 'string' ? payload.kind : 'system',
          });
        }),
      );
    }
  } catch {
    /* el push móvil es opcional: nunca debe romper las notificaciones */
  }
}

const userSeasonEnsureLocks = new Map<string, Promise<void>>();

async function ensureSeasonNotificationsUnlocked(userId: string, season: ActiveSeason, nowMs: number): Promise<void> {
  try {
    const db = admin();
    const { data: allExisting } = await db
      .schema('muzicmania')
      .from('notifications')
      .select('metadata')
      .eq('user_id', userId)
      .contains('metadata', { season_key: season.seasonKey })
      .limit(30);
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
    if (!seen.has('ending') && isSeasonEndingWithinWindow(season, nowMs)) {
      rows.push(seasonEndingNotificationRow(userId, season, nowMs));
    }
    if (rows.length) {
      const { error } = await db.schema('muzicmania').from('notifications').insert(rows);
      if (!error) void pushSeasonNotifications(db, rows);
    }
  } catch {
    /* las notificaciones nunca deben romper la carga de la temporada */
  }
}

export async function ensureSeasonNotifications(
  userId: string,
  season: ActiveSeason,
  nowMs: number = Date.now(),
): Promise<void> {
  const lockKey = `${userId}:${season.seasonKey}`;
  const previous = userSeasonEnsureLocks.get(lockKey) ?? Promise.resolve();
  const run = previous.catch(() => undefined).then(() => ensureSeasonNotificationsUnlocked(userId, season, nowMs));
  const tracked = run.catch(() => undefined);
  userSeasonEnsureLocks.set(lockKey, tracked);
  try {
    await run;
  } finally {
    if (userSeasonEnsureLocks.get(lockKey) === tracked) userSeasonEnsureLocks.delete(lockKey);
  }
}

export interface SeasonEndingNotifyResult {
  seasonKey: string;
  seasonName: string;
  endingAt: string;
  hoursRemaining: number;
  eligible: number;
  alreadyNotified: number;
  notified: number;
  skipped?: 'outside_window';
  errors?: string[];
}

const seasonEndingFanOutLocks = new Map<string, Promise<SeasonEndingNotifyResult>>();

async function runSeasonEndingFanOut(
  season: ActiveSeason,
  nowMs: number,
  base: { seasonKey: string; seasonName: string; endingAt: string; hoursRemaining: number },
): Promise<SeasonEndingNotifyResult> {
  const db = admin();
  const PAGE = 1000;
  const eligibleIds: string[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .schema('muzicmania')
      .from('profiles')
      .select('id,role')
      .is('deleted_at', null)
      .order('id', { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(String(error.message ?? 'profiles_load_failed'));
    const rows = (data ?? []) as Array<{ id?: string; role?: string | null }>;
    for (const row of rows) {
      if (!row.id) continue;
      if (String(row.role ?? 'user').toLowerCase() === 'bot') continue;
      eligibleIds.push(row.id);
    }
    if (rows.length < PAGE) break;
  }

  const existing = new Set<string>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .schema('muzicmania')
      .from('notifications')
      .select('user_id')
      .contains('metadata', { season_key: season.seasonKey, season_announcement: 'ending' })
      .range(from, from + PAGE - 1);
    if (error) throw new Error(String(error.message ?? 'notifications_load_failed'));
    const rows = (data ?? []) as Array<{ user_id?: string }>;
    for (const row of rows) {
      if (row.user_id) existing.add(row.user_id);
    }
    if (rows.length < PAGE) break;
  }

  const recipients = eligibleIds.filter((id) => !existing.has(id));
  const errors: string[] = [];
  const insertedRows: Array<Record<string, unknown>> = [];
  const INSERT_CHUNK = 200;
  for (let i = 0; i < recipients.length; i += INSERT_CHUNK) {
    const chunk = recipients.slice(i, i + INSERT_CHUNK);
    const rows = chunk.map((userId) => seasonEndingNotificationRow(userId, season, nowMs));
    const { error } = await db.schema('muzicmania').from('notifications').insert(rows);
    if (error) {
      errors.push(String(error.message ?? 'insert_failed'));
      continue;
    }
    insertedRows.push(...rows);
  }

  if (insertedRows.length) await pushSeasonNotifications(db, insertedRows);

  const result: SeasonEndingNotifyResult = {
    ...base,
    eligible: eligibleIds.length,
    alreadyNotified: eligibleIds.length - recipients.length,
    notified: insertedRows.length,
  };
  if (errors.length) result.errors = errors.slice(0, 5);
  return result;
}

export async function notifySeasonEndingSoonAllUsers(now: Date = new Date()): Promise<SeasonEndingNotifyResult> {
  const season = (await resolveAgendaContext(now, null)).season;
  const nowMs = now.getTime();
  const remainingMs = Math.max(0, season.endMs - nowMs);
  const base = {
    seasonKey: season.seasonKey,
    seasonName: season.name.en,
    endingAt: season.endAt,
    hoursRemaining: Math.ceil(remainingMs / 3_600_000),
  };
  if (!isSeasonEndingWithinWindow(season, nowMs)) {
    return { ...base, eligible: 0, alreadyNotified: 0, notified: 0, skipped: 'outside_window' };
  }
  const existingLock = seasonEndingFanOutLocks.get(season.seasonKey);
  if (existingLock) return existingLock;
  const run: Promise<SeasonEndingNotifyResult> = runSeasonEndingFanOut(season, nowMs, base).finally(() => {
    if (seasonEndingFanOutLocks.get(season.seasonKey) === run) {
      seasonEndingFanOutLocks.delete(season.seasonKey);
    }
  });
  seasonEndingFanOutLocks.set(season.seasonKey, run);
  return run;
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
  const currentCompletion = raw.completions.find((row) => row.season_key === season.seasonKey && row.event_key === season.eventKey)
    ?? raw.completions.find((row) => row.season_key === season.seasonKey)
    ?? null;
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
  const resolved = await resolveAgendaContext(now, userId);
  const season = resolved.season;
  const upcoming = resolved.upcomingSeasons;
  const recent = resolved.recentSeasons;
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
      await ensureSeasonNotifications(userId, season, now.getTime()).catch(() => undefined);
    }
  }

  const passRewardOverrides = resolved.passRewardOverrides.length > 0
    ? resolved.passRewardOverrides
    : studioContent.passRewardOverrides;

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
    passRewardOverrides,
    agenda: resolved.agenda,
  };
}

export async function getActiveSeasonOrThrow(): Promise<ActiveSeason> {
  return (await resolveAgendaContext(new Date(), null)).season;
}

export async function getProfileSeasonStats(userId: string): Promise<ProfileSeasonStats> {
  const resolved = await resolveAgendaContext(new Date(), userId);
  const season = resolved.season;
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
