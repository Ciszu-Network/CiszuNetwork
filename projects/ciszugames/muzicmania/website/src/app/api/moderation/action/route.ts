import { NextResponse } from 'next/server';
import { isBotRequest } from '@/lib/botId';
import { adminClient, authenticate, verifyStaffElevation } from '../../auth/2fa/_lib';
import {
  applySanction,
  insertNotification,
  kickUserFromRooms,
  postSystemMessage,
  resolveProfileByIdentifier,
} from '@/lib/automodServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Jerarquía: owner > admin > mod = bot. Rango igual o mayor no se modera (el owner sí a owner). */
const RANK: Record<string, number> = { owner: 100, admin: 50, mod: 30, bot: 30 };
const SITE = 'muzicmania';
const ACTIONS = ['ban', 'mute', 'unban', 'unmute', 'warn', 'mute_chat', 'unmute_chat', 'room_kick', 'delete_review', 'edit_bio', 'revoke_sessions'] as const;
const CHAT_SCOPES = ['global', 'room', 'group', 'dm', 'blog', 'all'] as const;

/**
 * Acciones de moderación desde la web (vista de staff). Todo pasa por RBAC
 * (user_roles por website), jerarquía con protecciones (owner/bot solo owner)
 * y auditoría completa en `moderation_actions` (autor, fecha, motivo).
 * `edit_bio` y (a nivel operativo) los cambios de perfil requieren admin+.
 */
export async function POST(request: Request) {
  if (await isBotRequest()) {
    return NextResponse.json({ error: 'Access denied' }, { status: 403 });
  }

  const user = await authenticate(request);
  if (!user) {
    return NextResponse.json({ success: false, error: 'No autorizado.' }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      targetId?: string;
      reason?: string;
      hours?: number;
      text?: string;
      category?: string;
      scope?: string;
      chatKey?: string;
      roomId?: string;
      groupId?: string;
    };
    const action = (body.action ?? '') as (typeof ACTIONS)[number];
    let targetId = (body.targetId ?? '').trim();
    const category = (body.category ?? '').trim().toLowerCase();
    const hasCategory = action === 'revoke_sessions' && Boolean(category);
    if (!ACTIONS.includes(action) || (!targetId && !hasCategory)) {
      return NextResponse.json({ success: false, error: 'Acción inválida.' }, { status: 400 });
    }

    const admin = adminClient() as any;

    // Permitir @username además del UUID desde panel staff/CLI.
    if (!hasCategory && targetId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId)) {
      const resolved = await resolveProfileByIdentifier(admin, targetId);
      if (!resolved?.id) {
        return NextResponse.json({ success: false, error: 'Usuario no encontrado.' }, { status: 404 });
      }
      targetId = String(resolved.id);
    }
    if (targetId === user.userId && !['unban', 'unmute', 'unmute_chat'].includes(action) && !hasCategory) {
      return NextResponse.json({ success: false, error: 'No puedes moderarte a ti mism@.' }, { status: 400 });
    }

    const actorRows = await admin
      .schema('public')
      .from('user_roles')
      .select('role')
      .eq('user_id', user.userId)
      .eq('website', SITE)
      .maybeSingle();
    const actorRole = (actorRows.data as { role?: string } | null)?.role ?? null;
    const actorRank = RANK[actorRole ?? ''] ?? 0;
    if (actorRank < 30) {
      return NextResponse.json({ success: false, error: 'Sin permisos de moderación.' }, { status: 403 });
    }

    // Step-up obligatorio: sesión de elevación temporal (código generado en devcon).
    if (!verifyStaffElevation(user.userId, request.headers.get('x-staff-elevation'))) {
      return NextResponse.json(
        {
          success: false,
          error: 'step_up_required',
          message: 'Necesitas una sesión step-up: genera una clave en la devcon y verifícala en Configuración.',
        },
        { status: 401 },
      );
    }

    const targetRows = await admin
      .schema('public')
      .from('user_roles')
      .select('role')
      .eq('user_id', targetId)
      .eq('website', SITE)
      .maybeSingle();
    const targetRole = (targetRows.data as { role?: string } | null)?.role ?? null;
    const targetRank = RANK[targetRole ?? ''] ?? 0;

    if (!hasCategory && (targetRole === 'bot' || targetRole === 'owner') && actorRank < 100) {
      return NextResponse.json(
        { success: false, error: 'Protegido: solo el owner puede moderar esta cuenta.' },
        { status: 403 },
      );
    }
    if (!hasCategory && targetRank >= actorRank && actorRank < 100) {
      return NextResponse.json(
        { success: false, error: 'No puedes moderar a un rango igual o superior.' },
        { status: 403 },
      );
    }
    if (action === 'edit_bio' && actorRank < 50) {
      return NextResponse.json(
        { success: false, error: 'Editar la bio requiere rango admin.' },
        { status: 403 },
      );
    }

    const reason = (body.reason ?? '').trim();
    const expiresAt =
      typeof body.hours === 'number' && body.hours > 0
        ? new Date(Date.now() + body.hours * 3600 * 1000).toISOString()
        : null;
    const actor = `staff:${user.email}`;

    // Alertas push (ntfy) y detección de anomalías: picos de acciones del actor.
    const notify = (text: string) => {
      const topic = process.env.NOTIFY_TOPIC;
      if (topic) void fetch(`https://ntfy.sh/${topic}`, { method: 'POST', body: text }).catch(() => {});
    };
    try {
      const recent = await admin
        .schema('public')
        .from('moderation_actions')
        .select('created_at')
        .eq('actor', actor)
        .order('created_at', { ascending: false })
        .limit(10);
      const recentRows = (recent.data as Array<{ created_at: string }> | null) ?? [];
      const last10 = recentRows.filter((r) => Date.now() - Date.parse(r.created_at) < 10 * 60 * 1000).length;
      if (last10 >= 6) {
        notify(`[ALERTA] ${SITE}: ${actor} supero el limite de acciones (${last10} en 10 min). Bloqueado.`);
        return NextResponse.json(
          { success: false, error: 'Demasiadas acciones seguidas. Espera unos minutos (quedó registrado).' },
          { status: 429 },
        );
      }
      if (last10 >= 3) {
        notify(`[aviso] ${SITE}: ${actor} acumula ${last10} acciones de moderación en 10 min.`);
      }
    } catch {
      /* la detección nunca debe bloquear una operación legítima por un fallo */
    }

    const logAction = async (details: Record<string, unknown> = {}) => {
      await admin.schema('public').from('moderation_actions').insert({
        website: SITE,
        target_user_id: targetId,
        actor,
        action,
        reason,
        details,
        expires_at: expiresAt,
      });
      notify(`[moderación] ${SITE}: ${action} sobre ${targetId} por ${actor}${reason ? ' · ' + reason : ''}`);
    };

    if (action === 'warn') {
      if (!reason) {
        return NextResponse.json({ success: false, error: 'El aviso exige un motivo.' }, { status: 400 });
      }
      const profile = await resolveProfileByIdentifier(admin, targetId);
      const handle = profile?.username ? `@${profile.username}` : 'el usuario';
      await insertNotification(admin, targetId, {
        title: 'Aviso de moderación',
        body: `Recibiste un aviso de ${actor}. Motivo: ${reason}. Puedes revisar las normas y apelar en /appeal.`,
        href: '/appeal',
        metadata: { action: 'warn', actor, staff: true, appealable: true },
      });
      await postSystemMessage(admin, {
        scope: 'global',
        content: `Moderación dio un aviso a ${handle}. Motivo: ${reason}.`,
        metadata: { action: 'warn', target_user_id: targetId, actor },
      });
      await logAction({ actor, staff: true });
      return NextResponse.json({ success: true, action: 'warn' });
    }

    if (action === 'mute_chat') {
      if (!reason) {
        return NextResponse.json({ success: false, error: 'El mute del chat exige un motivo.' }, { status: 400 });
      }
      const scope = String(body.scope ?? 'global') as (typeof CHAT_SCOPES)[number];
      if (!CHAT_SCOPES.includes(scope)) {
        return NextResponse.json({ success: false, error: 'Scope inválido: usa global, room, group, dm, blog o all.' }, { status: 400 });
      }
      const result = await applySanction(admin, {
        userId: targetId,
        kind: 'mute_chat',
        scope,
        chatKey: body.chatKey ?? (scope === 'room' && body.roomId ? `room:${body.roomId}` : scope === 'group' && body.groupId ? `group:${body.groupId}` : scope === 'global' ? 'global' : scope === 'blog' ? 'blog' : null),
        roomId: body.roomId ?? null,
        groupId: body.groupId ?? null,
        hours: body.hours && body.hours > 0 ? body.hours : null,
        reason,
        actor,
        source: 'manual',
        trigger: 'staff_panel',
        metadata: { staff: true, email: user.email },
      });
      return NextResponse.json({ success: true, moderation: result });
    }

    if (action === 'unmute_chat') {
      const now = new Date().toISOString();
      const scope = body.scope && (CHAT_SCOPES as readonly string[]).includes(body.scope) ? body.scope : null;
      let query = admin.schema('muzicmania').from('chat_restrictions')
        .update({ lifted_at: now, lifted_by: actor })
        .eq('user_id', targetId)
        .is('lifted_at', null);
      if (scope && scope !== 'all') query = query.eq('scope', scope);
      const lift = await query;
      if (lift.error) throw new Error(lift.error.message);
      const muteScopes = scope && scope !== 'all'
        ? [`chat:${scope}`]
        : ['chat:global', 'chat:all', 'chat:room', 'chat:group', 'chat:dm', 'chat:blog'];
      const sanctionsUpdate = await admin.schema('public').from('sanctions')
        .update({ expires_at: now })
        .eq('user_id', targetId)
        .eq('type', 'mute')
        .in('scope', muteScopes);
      if (sanctionsUpdate.error) throw new Error(sanctionsUpdate.error.message);
      await insertNotification(admin, targetId, {
        title: 'Silencio de chat levantado',
        body: `Moderación (${actor}) levantó tu silencio de chat.`,
        href: '/appeal',
        metadata: { action: 'unmute_chat', actor, staff: true },
      });
      await logAction({ actor, scope: scope ?? 'all', staff: true });
      return NextResponse.json({ success: true });
    }

    if (action === 'room_kick') {
      if (!reason) {
        return NextResponse.json({ success: false, error: 'La expulsión de sala exige un motivo.' }, { status: 400 });
      }
      const result = await applySanction(admin, {
        userId: targetId,
        kind: 'room_kick',
        roomId: body.roomId ?? null,
        reason,
        actor,
        source: 'manual',
        trigger: 'staff_panel',
        metadata: { staff: true, email: user.email },
      });
      return NextResponse.json({ success: true, moderation: result });
    }

    if (action === 'ban' || action === 'mute') {
      if (!reason) {
        return NextResponse.json({ success: false, error: 'La sanción exige un motivo.' }, { status: 400 });
      }
      const ins = await admin.schema('public').from('sanctions').insert({
        user_id: targetId,
        type: action,
        scope: 'global',
        reason,
        actor,
        expires_at: expiresAt,
      });
      if (ins.error) throw ins.error;
      const profile = await resolveProfileByIdentifier(admin, targetId);
      const handle = profile?.username ? `@${profile.username}` : 'el usuario';
      const durationText = expiresAt ? `hasta ${new Date(expiresAt).toLocaleString('es-VE')}` : 'permanente';
      const title = action === 'ban' ? 'Cuenta baneada por moderación' : 'Cuenta silenciada por moderación';
      await insertNotification(admin, targetId, {
        title,
        body: `${action === 'ban' ? 'Tu cuenta fue baneada' : 'Tu cuenta fue silenciada'} (${durationText}). Motivo: ${reason}. Aplicado por: ${actor}. Puedes apelar en /appeal.`,
        href: '/appeal',
        metadata: { action, actor, expires_at: expiresAt, appealable: true, staff: true },
      });
      if (action === 'ban') {
        await kickUserFromRooms(admin, targetId, { actor, reason, username: profile?.username ?? null });
      }
      await postSystemMessage(admin, {
        scope: 'global',
        content: `Moderación ${action === 'ban' ? 'baneó' : 'silenci\u00f3'} a ${handle} (${durationText}). Motivo: ${reason}. Apelable en /appeal.`,
        metadata: { action, target_user_id: targetId, actor, expires_at: expiresAt },
      });
      await logAction({ actor, staff: true, expires_at: expiresAt });
      return NextResponse.json({ success: true });
    }

    if (action === 'unban' || action === 'unmute') {
      const type = action === 'unban' ? 'ban' : 'mute';
      const upd = await admin
        .schema('public')
        .from('sanctions')
        .update({ expires_at: new Date().toISOString() })
        .eq('user_id', targetId)
        .eq('type', type);
      if (upd.error) throw upd.error;
      if (action === 'unmute') {
        await admin.schema('muzicmania').from('chat_restrictions')
          .update({ lifted_at: new Date().toISOString(), lifted_by: `staff:${user.email}` })
          .eq('user_id', targetId)
          .is('lifted_at', null);
      }
      await logAction({ actor, staff: true });
      return NextResponse.json({ success: true });
    }

    if (action === 'delete_review') {
      const del = await admin.schema(SITE).from('reviews').delete().eq('user_id', targetId);
      if (del.error) throw del.error;
      await logAction({ all: true });
      return NextResponse.json({ success: true });
    }

    if (action === 'edit_bio') {
      const text = (body.text ?? '').trim();
      const upd = await admin.schema(SITE).from('profiles').update({ bio: text || null }).eq('id', targetId);
      if (upd.error) {
        throw new Error('Esta web no tiene campo bio o falló la edición: ' + upd.error.message);
      }
      await logAction({ text });
      return NextResponse.json({ success: true });
    }

    if (action === 'revoke_sessions') {
      // Contención por seguridad: revoca TODAS las sesiones/refresh tokens del
      // objetivo (la función RPC corre como definer y solo la ejecuta el service role).
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      const revokeOne = async (userId: string): Promise<number> => {
        if (!supabaseUrl || !serviceKey) return 0;
        const res = await fetch(`${supabaseUrl}/rest/v1/rpc/revoke_user_sessions`, {
          method: 'POST',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ p_user_id: userId }),
        });
        if (res.ok) {
          const value = await res.json().catch(() => 0);
          return typeof value === 'number' ? value : 0;
        }
        return 0;
      };

      // Cierre remoto por categoría (solo admin+): revoca las sesiones de
      // todos los usuarios de un grupo de roles en esta web.
      if (hasCategory) {
        if (actorRank < 50) {
          return NextResponse.json(
            { success: false, error: 'Cerrar sesiones por categoría requiere rango admin.' },
            { status: 403 },
          );
        }
        const CATEGORY_ROLES: Record<string, string[]> = {
          mods: ['mod'],
          admins: ['admin'],
          staff: ['mod', 'admin'],
          bots: ['bot'],
        };
        const roles = CATEGORY_ROLES[category];
        if (!roles) {
          return NextResponse.json(
            { success: false, error: 'Categoría inválida: usa mods, admins, staff o bots.' },
            { status: 400 },
          );
        }
        const { data: categoryRows, error: categoryError } = await (admin
          .schema('public') as any)
          .from('user_roles')
          .select('user_id, role')
          .eq('website', SITE)
          .in('role', roles)
          .limit(200);
        if (categoryError) throw categoryError;
        const targets = ((categoryRows as Array<{ user_id: string; role: string }> | null) ?? [])
          .filter((row) => {
            if (row.role === 'bot' || row.role === 'owner') return false;
            const rowRank = RANK[row.role] ?? 0;
            return actorRank >= 100 || rowRank < actorRank;
          })
          .slice(0, 100);
        let revoked = 0;
        for (const row of targets) {
          revoked += await revokeOne(row.user_id);
          // Auditoría por usuario afectado (target_user_id es uuid not null).
          try {
            await admin.schema('public').from('moderation_actions').insert({
              website: SITE,
              target_user_id: row.user_id,
              actor,
              action,
              reason: `categoria:${category}`,
              details: { category, roles },
            });
          } catch {
            // la auditoría nunca debe bloquear la revocación
          }
        }
        notify(
          `[moderación] ${SITE}: revoke_sessions categoría=${category} roles=${roles.join(',')} afectados=${targets.length} por ${actor}`,
        );
        return NextResponse.json({ success: true, revoked, affected: targets.length });
      }

      const revoked = await revokeOne(targetId);
      await logAction({ revoked });
      return NextResponse.json({ success: true, revoked });
    }

    return NextResponse.json({ success: false, error: 'Acción no soportada.' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Error interno.' },
      { status: 500 },
    );
  }
}
