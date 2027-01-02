import { NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { createClient } from '@supabase/supabase-js';
import {
  anonymizeAccountProfiles,
  collectAccountBackup,
  revokeAccountSessions,
} from '@ciszunetwork/utils/account-lifecycle';
import { adminClient, authenticate } from '../../2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Solicitud de eliminación de cuenta (Danger Zone).
 *
 * La cuenta NO se borra: pasa a suspensión de 15 días (desindexada y
 * anonimizada públicamente en todas las webs), con respaldo en
 * `account_deletions.backup`. Exige contraseña (re-autenticación server-side),
 * username exacto repetido y la palabra ELIMINAR. El UUID y el correo quedan
 * vinculados para siempre.
 */
export async function POST(request: Request) {
  const user = await authenticate(request);
  if (!user) {
    return NextResponse.json({ success: false, error: 'No autorizado.' }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      password?: string;
      username?: string;
      username_confirm?: string;
      phrase?: string;
    };
    if (!body.password) {
      return NextResponse.json({ success: false, error: 'Falta la contraseña.' }, { status: 400 });
    }
    if ((body.phrase ?? '').trim().toUpperCase() !== 'ELIMINAR') {
      return NextResponse.json({ success: false, error: 'Escribe ELIMINAR para confirmar.' }, { status: 400 });
    }
    if (!body.username_confirm || body.username_confirm.trim().toLowerCase() !== (body.username ?? '').trim().toLowerCase()) {
      return NextResponse.json({ success: false, error: 'Repite tu nombre de usuario exacto para confirmar.' }, { status: 400 });
    }

    // Re-autenticación con la contraseña actual (cliente anónimo, server-side).
    const anon = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const auth = await anon.auth.signInWithPassword({ email: user.email, password: body.password });
    if (auth.error) {
      return NextResponse.json({ success: false, error: 'La contraseña no es correcta.' }, { status: 400 });
    }

    const admin = adminClient();
    const current = (await admin.auth.getUser(user.token)) as unknown as {
      data: { user: { user_metadata?: Record<string, unknown> | null } | null };
    };
    const metadata = current.data.user?.user_metadata ?? {};
    const storedUsername = typeof metadata.username === 'string' ? metadata.username : '';
    if (!storedUsername || (body.username ?? '').trim().toLowerCase() !== storedUsername.toLowerCase()) {
      return NextResponse.json({ success: false, error: 'El nombre de usuario no coincide.' }, { status: 400 });
    }

    const { data: existing } = await admin
      .from('account_deletions')
      .select('status, no_delete_until')
      .eq('user_id', user.userId)
      .maybeSingle();
    const previous = (existing ?? {}) as { status?: string; no_delete_until?: string };
    if (
      previous.status === 'recovered' &&
      previous.no_delete_until &&
      Date.parse(previous.no_delete_until) > Date.now()
    ) {
      return NextResponse.json(
        { success: false, error: 'Recuperaste tu cuenta hace poco: no puedes eliminarla de nuevo hasta que pasen 30 días.' },
        { status: 403 },
      );
    }

    const now = Date.now();
    const expiresAt = new Date(now + 15 * 24 * 60 * 60 * 1000).toISOString();

    // Respaldo completo antes de tocar nada.
    const profilesBackup = await collectAccountBackup(admin, user.userId);
    const backup = {
      display_name: metadata.display_name ?? null,
      username: storedUsername,
      avatar_url: null as string | null,
      account_metadata: metadata,
      removed_public_at: new Date(now).toISOString(),
      ...profilesBackup,
    };

    const { error: insertError } = await admin
      .from('account_deletions')
      .upsert(
        {
          user_id: user.userId,
          requested_at: new Date(now).toISOString(),
          expires_at: expiresAt,
          status: 'pending',
          recovered_at: null,
          no_delete_until: null,
          backup,
        },
        { onConflict: 'user_id' },
      );
    if (insertError) throw insertError;

    // Anonimización pública en todas las webs (respaldo permite restaurarla).
    const suffix = randomInt(0, 1_000_000_000_000).toString().padStart(12, '0');
    const deletedUsername = `deleted-account-${suffix}`;
    const { error: updateError } = await admin.auth.admin.updateUserById(user.userId, {
      data: { ...metadata, display_name: 'Deleted Account', username: deletedUsername },
    });
    if (updateError) throw updateError;

    await anonymizeAccountProfiles(admin, user.userId, deletedUsername);

    // Suspensión: cualquier sesión activa se invalida.
    await revokeAccountSessions(admin, user.userId);

    return NextResponse.json({ success: true, expiresAt });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : 'Error interno.' },
      { status: 500 },
    );
  }
}
