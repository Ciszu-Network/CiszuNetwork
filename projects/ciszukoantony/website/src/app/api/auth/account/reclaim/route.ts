import { NextResponse } from 'next/server';
import { hashPbkdf2 } from '@ciszunetwork/utils/pbkdf2';
import { resetReclaimedProfiles } from '@ciszunetwork/utils/account-lifecycle';
import { adminClient } from '../../2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SITE = 'ciszukoantony';

/**
 * Reutiliza el correo de una cuenta ELIMINADA (status 'expired') para crear
 * una cuenta nueva.
 *
 * El UUID y el correo quedan vinculados para siempre: en vez de crear otro
 * usuario se REEMPLAZAN los datos de ese UUID con los del nuevo registro
 * (nombre/username nuevos; el contenido permanece) y se limpian los datos
 * personales antiguos. El cliente muestra antes el disclaimer de "correo de
 * cuenta eliminada".
 *
 * Estados devueltos: `none` (seguir signUp normal), `active` (usar login),
 * `pending` (suspensión: recuperar desde login), `banned` (sanción vigente)
 * o `reclaimed` (datos reemplazados: iniciar sesión con la contraseña nueva
 * y completar la verificación C-XXX XXX).
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      password?: string;
      username?: string;
      display_name?: string;
    };
    const email = (body.email ?? '').trim().toLowerCase();
    if (!email || !body.password) {
      return NextResponse.json({ success: false, state: 'invalid' }, { status: 400 });
    }

    const admin = adminClient();

    // Ban por IP: si el origen está sancionado no se permite re-crear cuentas.
    const requestIp = (request.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim() ?? '';
    if (requestIp) {
      const [ipRow, ipSanction] = await Promise.all([
        admin.schema('public').from('banned_ips').select('ip, expires_at').eq('ip', requestIp).maybeSingle(),
        admin
          .schema('public')
          .from('sanctions')
          .select('id, expires_at')
          .eq('type', 'ban')
          .eq('ip', requestIp)
          .limit(1)
          .maybeSingle(),
      ]);
      const nowIp = Date.now();
      const activeIp = (row: { expires_at?: string | null } | null) =>
        !!row && (!row.expires_at || Date.parse(row.expires_at) > nowIp);
      if (
        activeIp(ipRow as { expires_at?: string | null } | null) ||
        activeIp(ipSanction as { expires_at?: string | null } | null)
      ) {
        return NextResponse.json({ success: false, state: 'banned' });
      }
    }

    const { data: profile } = await admin
      .schema('ciszunetwork')
      .from('profiles')
      .select('id')
      .ilike('email', email)
      .maybeSingle();
    const userId = (profile as { id?: string } | null)?.id;
    if (!userId) return NextResponse.json({ success: false, state: 'none' });

    const { data: deletion } = await admin
      .schema('public')
      .from('account_deletions')
      .select('status')
      .eq('user_id', userId)
      .maybeSingle();
    const status = (deletion as { status?: string } | null)?.status;
    if (status === 'pending') return NextResponse.json({ success: false, state: 'pending' });
    if (status !== 'expired') return NextResponse.json({ success: false, state: 'active' });

    const { data: bans } = await admin
      .schema('public')
      .from('sanctions')
      .select('expires_at')
      .eq('user_id', userId)
      .eq('type', 'ban');
    const activeBan = ((bans as Array<{ expires_at?: string | null }> | null) ?? []).some(
      (b) => !b.expires_at || Date.parse(b.expires_at) > Date.now(),
    );
    if (activeBan) return NextResponse.json({ success: false, state: 'banned' });

    try {
      const { data: acBans } = await admin
        .schema('anticheat')
        .from('sanctions')
        .select('expires_at, type')
        .eq('user_id', userId)
        .eq('type', 'ban');
      const activeAcBan = ((acBans as Array<{ expires_at?: string | null }> | null) ?? []).some(
        (b) => !b.expires_at || Date.parse(b.expires_at) > Date.now(),
      );
      if (activeAcBan) return NextResponse.json({ success: false, state: 'banned' });
    } catch {
      /* sin schema anticheat en esta web */
    }

    const username = (body.username ?? '').trim().toLowerCase();
    const displayName = (body.display_name ?? '').trim() || username;
    if (username.length < 3) return NextResponse.json({ success: false, state: 'invalid' }, { status: 400 });

    const { error: updateError } = await admin.auth.admin.updateUserById(userId, {
      password: body.password,
      email_confirm: true,
      data: { username, display_name: displayName },
    });
    if (updateError) throw updateError;

    await resetReclaimedProfiles(admin, userId, { username, displayName, email });

    // Credenciales de servicio nuevas (la contraseña vieja quedó invalidada).
    const hash = hashPbkdf2(body.password);
    const nowIso = new Date().toISOString();
    for (const site of Array.from(new Set([SITE, 'ciszunetwork']))) {
      const { error: credError } = await admin
        .schema('internal')
        .from('service_credentials')
        .upsert(
          {
            user_id: userId,
            site,
            email,
            email_normalized: email,
            password_hash: hash,
            updated_at: nowIso,
          },
          { onConflict: 'site,email_normalized' },
        );
      if (credError) throw credError;
    }

    await admin
      .schema('public')
      .from('account_deletions')
      .update({
        status: 'recovered',
        recovered_at: nowIso,
        no_delete_until: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        backup: null,
      })
      .eq('user_id', userId);

    return NextResponse.json({ success: true, state: 'reclaimed' });
  } catch (err) {
    return NextResponse.json(
      { success: false, state: 'error', error: err instanceof Error ? err.message : 'Error interno.' },
      { status: 500 },
    );
  }
}
