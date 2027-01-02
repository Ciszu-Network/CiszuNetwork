/**
 * Ciclo de vida de la cuenta CISZU ID (server-only).
 *
 * Respaldo, anonimización pública, recuperación y reutilización del UUID tras
 * la suspensión de eliminación de 15 días. El UUID y el correo quedan ligados
 * para siempre: la cuenta nunca se borra de la base de datos.
 */

export const ACCOUNT_PROFILE_SCHEMAS = [
  'ciszunetwork',
  'ciszubot',
  'ciszukoantony',
  'muzicmania',
] as const;

export type AccountProfileSchema = (typeof ACCOUNT_PROFILE_SCHEMAS)[number];

const DELETED_BIO = 'Esta cuenta ha sido eliminada';

const BASE_RESTORE_KEYS = [
  'username',
  'display_name',
  'avatar_url',
  'banner_url',
  'bio',
  'country',
  'languages',
  'label_skin',
] as const;

const MUZICMANIA_RESTORE_KEYS = [
  'username',
  'display_name',
  'avatar_url',
  'banner_url',
  'bio',
  'status_message',
  'country',
  'languages',
  'social_links',
  'liked_songs',
  'first_name',
  'last_name',
  'phone',
  'birth_date',
  'label_skin',
  'profile_frame',
  'equipped_title',
  'banner_opacity',
  'banner_zoom',
  'show_online_status',
  'show_last_seen',
  'show_favorites_public',
  'show_saved_public',
  'show_published_levels_public',
  'show_artist_levels_public',
  'show_ranked_stats_public',
  'show_ranked_modes_public',
  'show_ranked_styles_public',
  'show_ranked_history_public',
  'deleted_at',
] as const;

function pickKnown(schema: AccountProfileSchema, row: Record<string, unknown>): Record<string, unknown> {
  const keys = schema === 'muzicmania' ? MUZICMANIA_RESTORE_KEYS : BASE_RESTORE_KEYS;
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    if (key in row) out[key] = row[key];
  }
  return out;
}

export interface AccountBackup {
  profiles: Partial<Record<AccountProfileSchema, Record<string, unknown>>>;
  removed_public_at?: string;
  [key: string]: unknown;
}

/** Captura el estado público actual de todos los perfiles de la cuenta. */
export async function collectAccountBackup(admin: any, userId: string): Promise<AccountBackup> {
  const profiles: Partial<Record<AccountProfileSchema, Record<string, unknown>>> = {};
  for (const schema of ACCOUNT_PROFILE_SCHEMAS) {
    try {
      const { data } = await admin
        .schema(schema)
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (data && typeof data === 'object') {
        profiles[schema] = data as Record<string, unknown>;
      }
    } catch {
      /* schema/perfil ausente no bloquea el respaldo de los demás */
    }
  }
  return { profiles };
}

/**
 * Anonimiza públicamente la cuenta: Deleted Account, username único, avatar y
 * personalización ocultos, bio de eliminada, historial/visibilidad apagados.
 * Los comentarios, reviews, records y puntuaciones se conservan.
 */
export async function anonymizeAccountProfiles(
  admin: any,
  userId: string,
  deletedUsername: string,
): Promise<void> {
  const now = new Date().toISOString();
  const baseMask = {
    display_name: 'Deleted Account',
    username: deletedUsername,
    avatar_url: null,
    banner_url: null,
    bio: DELETED_BIO,
    country: null,
    languages: null,
    updated_at: now,
  };

  const updates: Array<{ schema: AccountProfileSchema; patch: Record<string, unknown> }> = [
    { schema: 'ciszunetwork', patch: { ...baseMask, label_skin: null } },
    { schema: 'ciszubot', patch: { ...baseMask, label_skin: null } },
    { schema: 'ciszukoantony', patch: { ...baseMask } },
    {
      schema: 'muzicmania',
      patch: {
        ...baseMask,
        status_message: null,
        social_links: null,
        liked_songs: null,
        first_name: null,
        last_name: null,
        phone: null,
        birth_date: null,
        label_skin: null,
        label_skin_animated: false,
        profile_frame: null,
        equipped_title: null,
        show_online_status: false,
        show_last_seen: false,
        show_favorites_public: false,
        show_saved_public: false,
        show_published_levels_public: false,
        show_artist_levels_public: false,
        show_ranked_stats_public: false,
        show_ranked_modes_public: false,
        show_ranked_styles_public: false,
        show_ranked_history_public: false,
        deleted_at: now,
      },
    },
  ];

  let firstError: unknown = null;
  for (const { schema, patch } of updates) {
    const { error } = await admin.schema(schema).from('profiles').update(patch).eq('id', userId);
    if (error && !firstError) firstError = error;
  }
  if (firstError) throw firstError;
}

/** Restaura los perfiles desde el respaldo al recuperar la cuenta. */
export async function restoreAccountProfiles(
  admin: any,
  userId: string,
  backup: AccountBackup | null | undefined,
): Promise<void> {
  const profiles = backup?.profiles ?? {};
  const now = new Date().toISOString();
  for (const schema of ACCOUNT_PROFILE_SCHEMAS) {
    const row = profiles[schema];
    if (!row) continue;
    const patch = pickKnown(schema, row);
    if (Object.keys(patch).length === 0) continue;
    patch.updated_at = now;
    if (schema === 'muzicmania') patch.deleted_at = null;
    const { error } = await admin.schema(schema).from('profiles').update(patch).eq('id', userId);
    if (error) throw error;
  }
}

/**
 * Reutiliza el UUID de una cuenta eliminada (status `expired`) para un nuevo
 * registro: conserva el UUID y el contenido, reemplaza los datos personales
 * por los nuevos y limpia la anonimización.
 */
export async function resetReclaimedProfiles(
  admin: any,
  userId: string,
  input: { username: string; displayName: string; email: string },
): Promise<void> {
  const now = new Date().toISOString();
  const basePatch = {
    username: input.username,
    display_name: input.displayName,
    email: input.email,
    avatar_url: null,
    banner_url: null,
    bio: null,
    country: null,
    languages: null,
    updated_at: now,
  };
  const updates: Array<{ schema: AccountProfileSchema; patch: Record<string, unknown> }> = [
    { schema: 'ciszunetwork', patch: { ...basePatch, label_skin: null } },
    { schema: 'ciszubot', patch: { ...basePatch, label_skin: null } },
    { schema: 'ciszukoantony', patch: { ...basePatch } },
    {
      schema: 'muzicmania',
      patch: {
        ...basePatch,
        status_message: null,
        social_links: null,
        liked_songs: null,
        first_name: null,
        last_name: null,
        phone: null,
        birth_date: null,
        label_skin: null,
        label_skin_animated: false,
        profile_frame: null,
        equipped_title: null,
        show_online_status: true,
        show_last_seen: true,
        show_favorites_public: true,
        show_saved_public: true,
        show_published_levels_public: true,
        show_artist_levels_public: true,
        show_ranked_stats_public: true,
        show_ranked_modes_public: true,
        show_ranked_styles_public: true,
        show_ranked_history_public: true,
        deleted_at: null,
      },
    },
  ];
  let firstError: unknown = null;
  for (const { schema, patch } of updates) {
    const { error } = await admin.schema(schema).from('profiles').update(patch).eq('id', userId);
    if (error && !firstError) firstError = error;
  }
  if (firstError) throw firstError;
}

/** Revoca todas las sesiones/refresh tokens de un usuario (RPC definer). */
export async function revokeAccountSessions(admin: any, userId: string): Promise<number> {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (supabaseUrl && serviceKey) {
    try {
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
        if (typeof value === 'number') return value;
      }
    } catch {
      /* best-effort */
    }
  }
  try {
    const result = await admin.rpc('revoke_user_sessions', { p_user_id: userId });
    return typeof result?.data === 'number' ? result.data : 0;
  } catch {
    return 0;
  }
}
