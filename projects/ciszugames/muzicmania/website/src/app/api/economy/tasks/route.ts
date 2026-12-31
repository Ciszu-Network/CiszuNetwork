import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { taskPeriod } from '@/lib/economy/tasks';
import { isSeasonContentNew, seasonLevelProgress } from '@/lib/seasons';
import { resolveAgendaContext } from '@/lib/agendaServer';
import { maybeNotifyStreakReminder, type StreakStatusShape } from '@/lib/economy/streakReminder';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });
const schema = z.object({ task_key: z.string().trim().min(1).max(40) });

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const admin = adminClient() as any;
  const season = (await resolveAgendaContext(new Date(), user.userId)).season;
  const [tasksResult, progressResult, profileResult, streakResult, seasonProgressResult] = await Promise.all([
    admin.schema('muzicmania').from('tasks').select('key,title,description,cadence,metric,target,points,xp,sort_order,season_month,reward_coins,reward_item_slug,target_user_ids,starts_at,ends_at,min_level,max_level').eq('enabled', true).order('sort_order'),
    admin.schema('muzicmania').from('task_progress').select('task_key,period_key,progress,claimed_at').eq('user_id', user.userId),
    admin.schema('muzicmania').from('profiles').select('xp,level,historical_xp,historical_level').eq('id', user.userId).maybeSingle(),
    admin.schema('muzicmania').rpc('streak_status', { p_user_id: user.userId }),
    admin.schema('muzicmania').from('season_progress').select('xp,level').eq('user_id', user.userId).eq('season_key', season.seasonKey).maybeSingle(),
  ]);
  if (tasksResult.error || progressResult.error) return NextResponse.json({ error: 'tasks_load_failed' }, { status: 500 });

  const streak = ((streakResult?.data ?? {}) as StreakStatusShape) || null;
  const multiplier = Math.max(1, Number(streak?.multiplier ?? 1));
  await maybeNotifyStreakReminder(admin, user.userId, streak);

  const progress = new Map<string, any>((progressResult.data ?? []).map((row: any) => [`${row.task_key}:${row.period_key}`, row]));
  const missionIsNew = isSeasonContentNew(season, 'mission');
  const nowMs = Date.now();
  const profileLevel = Number((profileResult.data as { level?: number } | null)?.level ?? 1);
  const visibleTasks = (tasksResult.data ?? []).filter((task: any) => {
    if (task.season_month && Number(task.season_month) !== season.month) return false;
    const targets = Array.isArray(task.target_user_ids) ? task.target_user_ids.map(String) : [];
    if (targets.length > 0 && !targets.includes(user.userId)) return false;
    if (task.starts_at && Date.parse(String(task.starts_at)) > nowMs) return false;
    if (task.ends_at && Date.parse(String(task.ends_at)) < nowMs) return false;
    if (task.min_level && profileLevel < Number(task.min_level)) return false;
    if (task.max_level && profileLevel > Number(task.max_level)) return false;
    return true;
  });
  const tasks = visibleTasks.map((task: any) => {
    const period = taskPeriod(task.cadence);
    const row = progress.get(`${task.key}:${period}`);
    const rewardCoins = Number(task.reward_coins ?? 0);
    return {
      ...task,
      period,
      points: Number(task.points),
      xp: Number(task.xp),
      reward_coins: rewardCoins,
      effective_coins: rewardCoins * multiplier,
      seasonal: Boolean(task.season_month),
      is_new: Boolean(task.season_month) && missionIsNew,
      effective_points: Number(task.points) * multiplier,
      effective_xp: Number(task.xp) * multiplier,
      progress: Number(row?.progress ?? 0),
      claimed: Boolean(row?.claimed_at),
      complete: Number(row?.progress ?? 0) >= Number(task.target),
    };
  });
  const sxp = Number(seasonProgressResult?.data?.xp ?? 0);
  const slvl = seasonLevelProgress(sxp);

  return NextResponse.json({
    tasks,
    profile: profileResult.data ?? { xp: 0, level: 1 },
    season: {
      season_key: season.seasonKey,
      month: season.month,
      currency_key: season.currency.key,
      currency_name: season.currency.name,
      xp: sxp,
      level: slvl.level,
      current_xp: slvl.currentXp,
      percent: slvl.percent,
    },
    daily: null,
    streak,
    multiplier,
  }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });

  const admin = adminClient() as any;
  const { data: taskDef } = await admin
    .schema('muzicmania')
    .from('tasks')
    .select('key,title,description,cadence,metric,reward_item_slug,points,xp,reward_coins,season_month')
    .eq('key', parsed.data.task_key)
    .maybeSingle();
  const { data, error } = await admin.schema('muzicmania').rpc('claim_task', {
    p_user_id: user.userId,
    p_task_key: parsed.data.task_key,
  });
  if (error) {
    const message = typeof error.message === 'string' ? error.message : '';
    if (message.includes('task_incomplete')) return NextResponse.json({ error: 'task_incomplete' }, { status: 409 });
    if (message.includes('task_not_found')) return NextResponse.json({ error: 'task_not_found' }, { status: 404 });
    return NextResponse.json({ error: 'task_claim_failed' }, { status: 500 });
  }
  const row = (Array.isArray(data) ? data[0] : data) as
    | { points?: number; xp?: number; coins?: number; already?: boolean }
    | null;
  const already = Boolean(row?.already);
  let grantedItem: Record<string, unknown> | null = null;
  const rewardItemSlug = typeof taskDef?.reward_item_slug === 'string' ? taskDef.reward_item_slug.trim() : '';
  if (!already && rewardItemSlug) {
    const { data: item } = await admin
      .schema('muzicmania')
      .from('shop_items')
      .select('id,slug,name,description,category,rarity,asset_key,metadata')
      .eq('slug', rewardItemSlug)
      .maybeSingle();
    if (item?.id) {
      await admin.schema('muzicmania').from('user_inventory').upsert({
        user_id: user.userId,
        item_id: item.id,
        acquired_via: 'mission',
        quantity: 1,
      }, { onConflict: 'user_id,item_id' });
      grantedItem = item as Record<string, unknown>;
    }
  }
  const awardedPoints = already ? 0 : Math.max(0, Number(row?.points ?? 0));
  const awardedXp = already ? 0 : Math.max(0, Number(row?.xp ?? 0));
  const awardedCoins = already ? 0 : Math.max(0, Number(row?.coins ?? 0));
  const season = (await resolveAgendaContext(new Date(), user.userId)).season;
  if (!already && (awardedPoints > 0 || awardedXp > 0 || awardedCoins > 0 || grantedItem)) {
    const summary: string[] = [];
    if (awardedPoints > 0) summary.push(`+${awardedPoints.toLocaleString('es-VE')} Beatz`);
    if (awardedXp > 0) summary.push(`+${awardedXp.toLocaleString('es-VE')} EXP`);
    if (awardedCoins > 0) summary.push(`+${awardedCoins.toLocaleString('es-VE')} ${season.currency.name.es}`);
    if (grantedItem?.name) summary.push(String(grantedItem.name));
    const title = `Misión reclamada · ${String(taskDef?.title ?? parsed.data.task_key)}`;
    const body = summary.join(' · ') || 'Recompensa de misión';
    try {
      await admin.schema('muzicmania').from('notifications').insert({
        user_id: user.userId,
        kind: 'achievement',
        title,
        body,
        href: '/missions',
        metadata: {
          action: 'mission_reward',
          task_key: parsed.data.task_key,
          cadence: String(taskDef?.cadence ?? ''),
          period: taskPeriod((taskDef?.cadence ?? 'daily') as 'daily' | 'weekly' | 'monthly'),
          beatz: awardedPoints,
          xp: awardedXp,
          coins: awardedCoins,
          item_slug: grantedItem?.slug ?? null,
        },
      });
    } catch {
      /* la notificación nunca bloquea el reclamo */
    }
    void import('@/lib/mobilePush')
      .then(({ sendMobilePush }) => sendMobilePush(admin, user.userId, {
        title,
        body,
        href: '/missions',
        kind: 'achievement',
      }))
      .catch(() => undefined);
  }
  return NextResponse.json({
    task: row,
    already,
    granted_item: grantedItem,
    claim: already ? null : {
      task_key: parsed.data.task_key,
      title: String(taskDef?.title ?? parsed.data.task_key),
      cadence: String(taskDef?.cadence ?? 'daily'),
      points: awardedPoints,
      xp: awardedXp,
      coins: awardedCoins,
      season_key: season.seasonKey,
      currency_name: season.currency.name.es,
      currency_color: season.currency.color,
      currency_icon: season.currency.icon,
    },
  });
}
