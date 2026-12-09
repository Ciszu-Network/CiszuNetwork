/**
 * Cuenta global CISZU ID: vínculos automáticos al registrarse.
 *
 * Server-only (requiere service role). Al completar el registro en cualquier
 * servicio se registran:
 *  - `internal.account_identifiers`: el email principal verificado.
 *  - `internal.account_links`: la relación auth user <-> cuenta de este sitio.
 *
 * Nunca desvincula ni sobrescribe datos: solo crea/actualiza el vínculo del
 * sitio actual y nunca debe bloquear el registro (todos los errores se tragan).
 */

export interface AccountLinksInput {
  site: string;
  userId: string;
  email?: string | null;
}

export async function ensureAccountLinks(admin: any, input: AccountLinksInput): Promise<void> {
  try {
    const now = new Date().toISOString();
    let username: string | null = null;
    let displayName: string | null = null;
    try {
      const { data } = await admin.auth.admin.getUserById(input.userId);
      const metadata = (data?.user?.user_metadata ?? {}) as Record<string, unknown>;
      username = typeof metadata.username === 'string' ? metadata.username : null;
      displayName = typeof metadata.display_name === 'string' ? metadata.display_name : null;
    } catch {
      // Sin metadata: el vínculo se crea igualmente con email.
    }

    if (input.email) {
      await admin
        .schema('internal')
        .from('account_identifiers')
        .upsert(
          {
            user_id: input.userId,
            site: input.site,
            kind: 'email',
            value: input.email,
            value_normalized: input.email.toLowerCase(),
            verified_at: now,
          },
          { onConflict: 'site,kind,value_normalized' },
        );
    }

    await admin
      .schema('internal')
      .from('account_links')
      .upsert(
        {
          auth_user_id: input.userId,
          site: input.site,
          site_user_id: input.userId,
          username,
          display_name: displayName,
          verified_at: now,
          verified_by: 'register_complete',
        },
        { onConflict: 'auth_user_id,site' },
      );
  } catch {
    // El vínculo es una mejora, nunca un requisito del registro.
  }
}
