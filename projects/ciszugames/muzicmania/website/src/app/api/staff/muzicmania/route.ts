import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { adminClient, authenticate, verifyStaffElevation } from '../../auth/2fa/_lib';
import { isBotRequest } from '@/lib/botId';
import { resolveAgendaContext } from '@/lib/agendaServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STAFF_ROLES = new Set(['owner', 'admin', 'mod', 'staff']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function currentSeasonKey() {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

async function requireStaff(req: Request) {
  const user = await authenticate(req);
  if (!user) return { error: NextResponse.json({ success: false, error: 'No autorizado.' }, { status: 401 }) };
  const admin = adminClient() as any;
  const { data } = await admin
    .schema('public')
    .from('user_roles')
    .select('role')
    .eq('user_id', user.userId)
    .eq('website', 'muzicmania')
    .maybeSingle();
  const role = String(data?.role || '').toLowerCase();
  if (!STAFF_ROLES.has(role)) {
    return { error: NextResponse.json({ success: false, error: 'Sin permisos de staff de MuzicMania.' }, { status: 403 }) };
  }
  if (!verifyStaffElevation(user.userId, req.headers.get('x-staff-elevation'))) {
    return {
      error: NextResponse.json(
        {
          success: false,
          error: 'step_up_required',
          message: 'Necesitas una sesión step-up: genera una clave ELEV- en la devcon y verifícala en Configuración.',
        },
        { status: 401 },
      ),
    };
  }
  return { user, role, admin };
}

async function resolveUserId(admin: any, ref: string): Promise<string> {
  const raw = String(ref || '').trim().replace(/^@/, '');
  if (!raw) throw new Error('Indica el UUID o @usuario.');
  if (UUID_RE.test(raw)) return raw;
  const { data } = await admin
    .schema('muzicmania')
    .from('profiles')
    .select('id')
    .or(`username.ilike.${raw},email.ilike.${raw}`)
    .limit(1)
    .maybeSingle();
  if (!data?.id) throw new Error('Usuario no encontrado.');
  return String(data.id);
}

async function loadTarget(admin: any, userId: string) {
  const season = (await resolveAgendaContext(new Date(), null)).season;
  const [
    profileRes, walletRes, seasonWalletsRes, inventoryRes, tasksRes, progressRes,
    seasonProgressRes, claimsRes, catalogRes,
  ] = await Promise.all([
    admin.schema('muzicmania').from('profiles')
      .select('id,username,display_name,email,avatar_url,role,level,xp,exp,historical_xp,historical_level,season_decorations,badges,created_at')
      .eq('id', userId).maybeSingle(),
    admin.schema('muzicmania').from('wallets').select('points,lifetime_earned,lifetime_spent').eq('user_id', userId).maybeSingle(),
    admin.schema('muzicmania').from('season_wallets')
      .select('season_key,currency_key,balance,lifetime_earned,lifetime_spent').eq('user_id', userId).order('season_key', { ascending: false }),
    admin.schema('muzicmania').from('user_inventory')
      .select('item_id,acquired_via,quantity,equipped_slot,acquired_at,shop_items(id,slug,name,category,rarity,price_points)')
      .eq('user_id', userId),
    admin.schema('muzicmania').from('tasks')
      .select('key,title,description,cadence,metric,target,points,xp,reward_coins,reward_item_slug,season_month,enabled')
      .eq('enabled', true).order('sort_order'),
    admin.schema('muzicmania').from('task_progress')
      .select('task_key,period_key,progress,claimed_at').eq('user_id', userId).order('period_key', { ascending: false }).limit(300),
    admin.schema('muzicmania').from('season_progress').select('season_key,xp,level').eq('user_id', userId).order('season_key', { ascending: false }),
    admin.schema('muzicmania').from('season_pass_claims').select('season_key,tier,level,claimed_at').eq('user_id', userId).order('claimed_at', { ascending: false }).limit(200),
    admin.schema('muzicmania').from('shop_items').select('id,slug,name,category,rarity,price_points,enabled').eq('enabled', true).order('sort_order'),
  ]);
  return {
    season: { key: season.seasonKey, month: season.month, currency: season.currency.key, currencyName: season.currency.name },
    profile: profileRes.data ?? null,
    wallet: walletRes.data ?? { points: 0, lifetime_earned: 0, lifetime_spent: 0 },
    seasonWallets: seasonWalletsRes.data ?? [],
    inventory: inventoryRes.data ?? [],
    tasks: tasksRes.data ?? [],
    progress: progressRes.data ?? [],
    seasonProgress: seasonProgressRes.data ?? [],
    passClaims: claimsRes.data ?? [],
    catalog: catalogRes.data ?? [],
  };
}

export async function GET(req: Request) {
  if (await isBotRequest()) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
  const auth = await requireStaff(req);
  if ('error' in auth) return auth.error;
  const url = new URL(req.url);
  const ref = url.searchParams.get('userId') || url.searchParams.get('q') || '';
  if (!ref) {
    const season = (await resolveAgendaContext(new Date(), null)).season;
    const admin = auth.admin;
    const [{ data: catalog }, { data: recent }] = await Promise.all([
      admin.schema('muzicmania').from('shop_items').select('id,slug,name,category,rarity,price_points,enabled').eq('enabled', true).order('sort_order'),
      admin.schema('muzicmania').from('profiles').select('id,username,display_name,email,role,level,xp').order('updated_at', { ascending: false }).limit(12),
    ]);
    return NextResponse.json({ success: true, season: { key: season.seasonKey, currencyName: season.currency.name }, catalog: catalog ?? [], recentProfiles: recent ?? [] });
  }
  try {
    const userId = await resolveUserId(auth.admin, ref);
    const data = await loadTarget(auth.admin, userId);
    if (!data.profile) return NextResponse.json({ success: false, error: 'Perfil no encontrado.' }, { status: 404 });
    return NextResponse.json({ success: true, ...data });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Error al consultar.' }, { status: 400 });
  }
}

export async function POST(req: Request) {
  if (await isBotRequest()) return NextResponse.json({ error: 'Access denied' }, { status: 403 });
  const auth = await requireStaff(req);
  if ('error' in auth) return auth.error;
  const admin = auth.admin;
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = String(body.action || '').trim();
    const userId = await resolveUserId(admin, String(body.userId || body.userRef || ''));
    const reason = String(body.reason || `staff:${auth.role}:${(auth.user as { email?: string }).email || auth.user.userId}`).slice(0, 180);
    const seasonKey = String(body.seasonKey || currentSeasonKey());
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(seasonKey)) throw new Error('seasonKey inválida.');

    const ensureProfile = async () => {
      const { data } = await admin.schema('muzicmania').from('profiles').select('id').eq('id', userId).maybeSingle();
      if (!data?.id) throw new Error('El usuario no tiene perfil en MuzicMania.');
    };
    await ensureProfile();

    let result: Record<string, unknown> = { ok: true, action, userId };
    if (action === 'wallet_adjust') {
      const delta = Math.trunc(Number(body.delta));
      if (!Number.isFinite(delta) || delta === 0) throw new Error('Cantidad de Beatz inválida.');
      const key = `staff:beatz:${userId}:${auth.user.userId}:${randomUUID()}`;
      const { data, error } = await admin.schema('muzicmania').rpc('wallet_apply', {
        p_user_id: userId, p_delta: delta, p_reason: reason, p_reference_type: 'staff_panel',
        p_reference_id: auth.user.userId, p_idempotency_key: key, p_metadata: { actor: auth.user.userId, source: 'staff_panel' },
      });
      if (error) throw new Error(String(error.message || 'No se pudo ajustar Beatz.'));
      result = { ...result, points: Number(data ?? 0) };
    } else if (action === 'season_adjust') {
      const delta = Math.trunc(Number(body.delta));
      if (!Number.isFinite(delta) || delta === 0) throw new Error('Cantidad de monedas inválida.');
      const key = `staff:coins:${userId}:${seasonKey}:${auth.user.userId}:${randomUUID()}`;
      const { data, error } = await admin.schema('muzicmania').rpc('season_wallet_apply', {
        p_user_id: userId, p_amount: delta, p_reason: reason, p_reference_type: 'staff_panel',
        p_reference_id: auth.user.userId, p_idempotency_key: key, p_metadata: { actor: auth.user.userId, source: 'staff_panel' }, p_season_key: seasonKey,
      });
      if (error) throw new Error(String(error.message || 'No se pudo ajustar la moneda de temporada.'));
      result = { ...result, seasonKey, balance: Number(data ?? 0) };
    } else if (action === 'add_season_xp') {
      const amount = Math.max(0, Math.trunc(Number(body.amount)));
      if (!amount) throw new Error('Cantidad de XP inválida.');
      const { data, error } = await admin.schema('muzicmania').rpc('award_xp', {
        p_user_id: userId, p_amount: amount, p_reason: reason, p_idempotency_key: `staff:xp:${userId}:${auth.user.userId}:${randomUUID()}`,
      });
      if (error) throw new Error(String(error.message || 'No se pudo otorgar XP.'));
      result = { ...result, xp: data };
    } else if (action === 'set_level' || action === 'reset_level') {
      if (action === 'reset_level') {
        await admin.schema('muzicmania').from('season_progress').delete().eq('user_id', userId).eq('season_key', seasonKey);
        result = { ...result, seasonKey, reset: true };
      } else {
        const level = Math.max(0, Math.min(100, Math.trunc(Number(body.level))));
        if (!Number.isFinite(level)) throw new Error('Nivel inválido.');
        const xp = level * 50;
        const { error } = await admin.schema('muzicmania').from('season_progress').upsert({
          user_id: userId, season_key: seasonKey, xp, level, updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,season_key' });
        if (error) throw new Error(String(error.message || 'No se pudo fijar el nivel de temporada.'));
        result = { ...result, seasonKey, level, xp };
      }
    } else if (action === 'set_profile_level') {
      const level = Math.max(1, Math.min(999, Math.trunc(Number(body.level))));
      if (!Number.isFinite(level)) throw new Error('Nivel inválido.');
      const xp = Math.round(Math.pow(level - 1, 2) * 100);
      const { error } = await admin.schema('muzicmania').from('profiles').update({ level, xp, exp: xp }).eq('id', userId);
      if (error) throw new Error(String(error.message || 'No se pudo fijar el nivel de perfil.'));
      result = { ...result, level, xp };
    } else if (action === 'reset_profile_progress') {
      const { error } = await admin.schema('muzicmania').from('profiles').update({ level: 1, xp: 0, exp: 0 }).eq('id', userId);
      if (error) throw new Error(String(error.message || 'No se pudo reiniciar el progreso.'));
      result = { ...result, reset: true };
    } else if (action === 'reset_season_claims') {
      const { error } = await admin.schema('muzicmania').from('season_pass_claims').delete().eq('user_id', userId).eq('season_key', seasonKey);
      if (error) throw new Error(String(error.message || 'No se pudieron reiniciar los reclamos.'));
      result = { ...result, seasonKey, reset: true };
    } else if (action === 'grant_item' || action === 'remove_item') {
      const slug = String(body.itemSlug || '').trim();
      if (!slug) throw new Error('Selecciona un artículo.');
      const { data: item } = await admin.schema('muzicmania').from('shop_items').select('id,slug,name').eq('slug', slug).maybeSingle();
      if (!item?.id) throw new Error('Artículo no encontrado.');
      if (action === 'remove_item') {
        await admin.schema('muzicmania').from('user_inventory').delete().eq('user_id', userId).eq('item_id', item.id);
        result = { ...result, removed: slug };
      } else {
        const quantity = Math.max(1, Math.trunc(Number(body.quantity) || 1));
        const { error } = await admin.schema('muzicmania').from('user_inventory').upsert({
          user_id: userId, item_id: item.id, acquired_via: 'staff_grant', quantity,
        }, { onConflict: 'user_id,item_id' });
        if (error) throw new Error(String(error.message || 'No se pudo otorgar el artículo.'));
        result = { ...result, granted: { slug: item.slug, name: item.name, quantity } };
      }
    } else if (action === 'complete_mission' || action === 'reset_mission' || action === 'claim_mission' || action === 'complete_all_missions') {
      const tasks = action === 'complete_all_missions'
        ? ((await admin.schema('muzicmania').from('tasks').select('key,cadence,target,reward_item_slug').eq('enabled', true)).data ?? [])
        : ((await admin.schema('muzicmania').from('tasks').select('key,cadence,target,reward_item_slug').eq('key', String(body.taskKey || '')).limit(1)).data ?? []);
      if (tasks.length === 0) throw new Error('Misión no encontrada.');
      const today = new Date().toISOString().slice(0, 10);
      const periodOf = (cadence: string) => {
        if (cadence === 'weekly') {
          const d = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()));
          const day = d.getUTCDay() || 7;
          d.setUTCDate(d.getUTCDate() + 4 - day);
          const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
          const week = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
          return `${d.getUTCFullYear()}-${String(week).padStart(2, '0')}`;
        }
        return cadence === 'monthly' ? today.slice(0, 7) : today;
      };
      let completed = 0;
      for (const task of tasks as Array<{ key: string; cadence: string; target: number }>) {
        const period = periodOf(task.cadence);
        if (action === 'reset_mission' || action === 'complete_all_missions') {
          await admin.schema('muzicmania').from('task_progress').delete().eq('user_id', userId).eq('task_key', task.key).eq('period_key', period);
          if (action === 'reset_mission') continue;
        }
        if (action === 'claim_mission') {
          const { error } = await admin.schema('muzicmania').rpc('claim_task', { p_user_id: userId, p_task_key: task.key });
          if (error) throw new Error(String(error.message || 'No se pudo reclamar la misión.'));
          completed += 1;
          continue;
        }
        const progress = Math.max(0, Math.trunc(Number(body.progress) || Number(task.target) || 1));
        const { error } = await admin.schema('muzicmania').from('task_progress').upsert({
          user_id: userId, task_key: task.key, period_key: period, progress, claimed_at: null,
        }, { onConflict: 'user_id,task_key,period_key' });
        if (error) throw new Error(String(error.message || 'No se pudo actualizar la misión.'));
        completed += 1;
      }
      result = { ...result, missions: completed };
    } else if (action === 'toggle_decorations') {
      const enabled = Boolean(body.enabled);
      const { error } = await admin.schema('muzicmania').from('profiles').update({ season_decorations: enabled }).eq('id', userId);
      if (error) throw new Error(String(error.message || 'No se pudo cambiar decoraciones.'));
      result = { ...result, decorations: enabled };
    } else if (action === 'add_badge' || action === 'remove_badge') {
      const badge = String(body.badge || '').trim();
      if (!badge) throw new Error('Indica el badge.');
      const { data: profile } = await admin.schema('muzicmania').from('profiles').select('badges').eq('id', userId).maybeSingle();
      const current = new Set<string>(Array.isArray(profile?.badges) ? profile.badges.map(String) : []);
      if (action === 'add_badge') current.add(badge); else current.delete(badge);
      const { error } = await admin.schema('muzicmania').from('profiles').update({ badges: Array.from(current) }).eq('id', userId);
      if (error) throw new Error(String(error.message || 'No se pudieron actualizar los badges.'));
      result = { ...result, badges: Array.from(current) };
    } else if (action === 'notify_user') {
      const title = String(body.title || '').trim();
      const message = String(body.body || '').trim();
      if (!title || !message) throw new Error('Título y mensaje de notificación requeridos.');
      const { error } = await admin.schema('muzicmania').from('notifications').insert({
        user_id: userId, kind: String(body.kind || 'system'), title, body: message,
        href: String(body.href || '/notifications'), metadata: { source: 'staff_panel', actor: auth.user.userId },
      });
      if (error) throw new Error(String(error.message || 'No se pudo enviar la notificación.'));
      void import('@/lib/mobilePush')
        .then(({ sendMobilePush }) =>
          sendMobilePush(admin as never, userId, {
            title,
            body: message,
            href: String(body.href || '/notifications'),
            kind: String(body.kind || 'system'),
          }),
        )
        .catch(() => undefined);
      result = { ...result, notified: true };
    } else if (action === 'grant_premium') {
      const plan = String(body.plan || 'vip');
      const { error } = await admin.schema('pagos').from('premium_staff_controls').upsert({
        user_ref: userId, site: 'muzicmania', granted_plan: plan, granted_by: `staff:${(auth.user as { email?: string }).email || auth.user.userId}`,
        granted_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      }, { onConflict: 'user_ref,site' });
      if (error) throw new Error(String(error.message || 'No se pudo otorgar Premium (revisa el panel Premium).'));
      result = { ...result, plan };
    } else {
      throw new Error('Acción desconocida: ' + action);
    }

    const data = await loadTarget(admin, userId);
    return NextResponse.json({ success: true, result, ...data });
  } catch (error) {
    return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Error al aplicar la acción.' }, { status: 400 });
  }
}
