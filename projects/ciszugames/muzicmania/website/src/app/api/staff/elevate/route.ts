import { markAuthTicket } from '@ciszunetwork/utils/auth-tickets';
import { isBotRequest } from '@/lib/botId';
import { NextResponse } from 'next/server';
import { verifyStaffCode } from '@ciszunetwork/utils/staff-codes';
import { adminClient, authenticate, signStaffElevation } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Duración por defecto de la sesión de elevación (step-up). */
const DEFAULT_SESSION_MINUTES = 45;
/** Rango permitido: 5 min – 8 h (la consola la configura en internal.staff_settings). */
const MIN_SESSION_MINUTES = 5;
const MAX_SESSION_MINUTES = 480;

async function sessionMinutes(admin: ReturnType<typeof adminClient>): Promise<number> {
  try {
    const { data } = await admin
      .schema('internal')
      .from('staff_settings')
      .select('value')
      .eq('key', 'elevation_minutes')
      .maybeSingle();
    const parsed = Number((data as { value?: string } | null)?.value);
    if (!Number.isFinite(parsed)) return DEFAULT_SESSION_MINUTES;
    return Math.min(MAX_SESSION_MINUTES, Math.max(MIN_SESSION_MINUTES, Math.round(parsed)));
  } catch {
    return DEFAULT_SESSION_MINUTES;
  }
}

/**
 * Step-up de staff: valida un código de un solo uso (generado en la devcon,
 * hash en `staff_elevations`) y emite una sesión de elevación temporal firmada
 * (HMAC, sin estado) que habilita las acciones de moderación durante 45 min.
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
    const body = (await request.json().catch(() => ({}))) as { code?: string };
    const code = (body.code ?? '').trim();
    if (code.length < 8) {
      return NextResponse.json({ success: false, error: 'Código inválido.' }, { status: 400 });
    }

    const admin = adminClient();
    const { data: rows } = await admin
      .schema('public')
      .from('staff_elevations')
      .select('id, code_hash, expires_at, used_at')
      .eq('user_id', user.userId)
      .order('created_at', { ascending: false })
      .limit(5);

    const now = Date.now();
    const list =
      (rows as Array<{ id: string; code_hash: string; expires_at: string; used_at: string | null }> | null) ?? [];
    let match: (typeof list)[number] | null = null;
    for (const r of list) {
      if (r.used_at || !(Date.parse(r.expires_at) > now)) continue;
      if (await verifyStaffCode(code, r.code_hash)) {
        match = r;
        break;
      }
    }
    if (!match) {
      return NextResponse.json(
        { success: false, error: 'Código step-up inválido, expirado o ya usado.' },
        { status: 400 },
      );
    }

    await admin
      .schema('public')
      .from('staff_elevations')
      .update({ used_at: new Date(now).toISOString() })
      .eq('id', match.id);

    const expMs = now + (await sessionMinutes(admin)) * 60 * 1000;
    const token = signStaffElevation(user.userId, expMs);
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Step-up no configurado en esta web.' },
        { status: 500 },
      );
    }

    const ticketId = (request.headers.get('x-auth-ticket') || '').trim();
    if (ticketId) await markAuthTicket(ticketId, 'staff_verified_at');

    // Cosmético de rango staff: se otorga/desbloquea la primera vez que se
    // valida un step-up key. El primer anuncio devuelve los artículos para
    // mostrar el modal/toast de obtención.
    let grantedItems: unknown[] = [];
    try {
      const { data: roleRow } = await admin
        .schema('public')
        .from('user_roles')
        .select('role')
        .eq('user_id', user.userId)
        .eq('website', 'muzicmania')
        .maybeSingle();
      const role = String((roleRow as { role?: string } | null)?.role ?? '').toLowerCase();
      const rankLevel = role === 'owner' ? 4 : role === 'admin' ? 3 : role === 'mod' || role === 'modder' ? 2 : role === 'staff' ? 1 : 0;
      if (rankLevel > 0) {
        const { data: granted } = await (admin as any).schema('muzicmania').rpc('grant_earned_cosmetics', {
          p_user_id: user.userId,
          p_grant: 'staff',
          p_value: rankLevel,
        });
        if (Array.isArray(granted)) grantedItems = granted;
        else if (granted && typeof granted === 'object') grantedItems = [granted];
      }
    } catch {
      /* el step-up no debe fallar si el cosmético no se puede otorgar */
    }
    return NextResponse.json({ success: true, token, expiresAt: new Date(expMs).toISOString(), granted_items: grantedItems });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Error interno.' },
      { status: 500 },
    );
  }
}
