import 'server-only';

export type AlbumVisibility = 'open_public' | 'closed_public' | 'private';

export const ALBUM_VISIBILITY_VALUES: AlbumVisibility[] = ['open_public', 'closed_public', 'private'];

export interface CommunityAlbumRow {
  id: string;
  user_id: string;
  name: string;
  description: string;
  cover_url: string | null;
  visibility: AlbumVisibility;
  explicit_order?: boolean;
  unlock_by_order?: boolean;
  unlock_requirements?: { albums?: string[]; tracks?: string[] } | null;
  unlock_by_instruction?: { requirePremium?: boolean; minXp?: number; minLevel?: number; tags?: string[] } | null;
  created_at: string;
  updated_at: string;
}

export interface CommunityAlbumMemberRow {
  album_id: string;
  user_id: string;
  added_by: string | null;
  created_at: string;
}

export function isCommunityBucketUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value) return false;
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const prefix = base ? `${base}/storage/v1/object/public/muzicmania-community/` : '/storage/v1/object/public/muzicmania-community/';
  return value.startsWith(prefix) || value.startsWith('/storage/v1/object/public/muzicmania-community/');
}

export function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

const STAFF_ROLES = new Set(['owner', 'admin', 'mod', 'moderator', 'staff']);

export async function isMuzicStaff(admin: any, userId: string | null | undefined): Promise<boolean> {
  if (!userId) return false;
  try {
    const { data: roleRows } = await admin
      .schema('public')
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('website', 'muzicmania');
    for (const row of (roleRows ?? []) as Array<{ role?: string | null }>) {
      if (STAFF_ROLES.has(String(row.role || '').toLowerCase())) return true;
    }
  } catch {
    /* sigue comprobando profiles.role */
  }
  try {
    const { data: profile } = await admin
      .schema('muzicmania')
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle();
    if (profile?.role && STAFF_ROLES.has(String(profile.role).toLowerCase())) return true;
  } catch {
    /* sin perfil */
  }
  return false;
}

export async function getCommunityAlbum(admin: any, id: string): Promise<CommunityAlbumRow | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await admin
    .schema('muzicmania')
    .from('community_albums')
    .select('id,user_id,name,description,cover_url,visibility,explicit_order,unlock_by_order,unlock_requirements,unlock_by_instruction,created_at,updated_at')
    .eq('id', id)
    .maybeSingle();
  return (data as CommunityAlbumRow | null) ?? null;
}

export async function getAlbumMemberIds(admin: any, albumId: string): Promise<string[]> {
  const { data } = await admin
    .schema('muzicmania')
    .from('community_album_members')
    .select('user_id')
    .eq('album_id', albumId);
  return ((data ?? []) as Array<{ user_id?: string }>).map((row) => String(row.user_id)).filter(Boolean);
}

export async function canManageAlbum(admin: any, userId: string, album: CommunityAlbumRow): Promise<boolean> {
  if (album.user_id === userId) return true;
  return isMuzicStaff(admin, userId);
}

export async function canAddLevelToAlbum(admin: any, userId: string, album: CommunityAlbumRow): Promise<boolean> {
  if (album.user_id === userId) return true;
  if (await isMuzicStaff(admin, userId)) return true;
  if (album.visibility === 'open_public') return true;
  if (album.visibility === 'closed_public') {
    const { data } = await admin
      .schema('muzicmania')
      .from('community_album_members')
      .select('user_id')
      .eq('album_id', album.id)
      .eq('user_id', userId)
      .maybeSingle();
    return Boolean(data);
  }
  return false;
}

export async function canSeeAlbum(admin: any, userId: string | null | undefined, album: CommunityAlbumRow): Promise<boolean> {
  if (album.visibility !== 'private') return true;
  if (!userId) return false;
  if (album.user_id === userId) return true;
  return isMuzicStaff(admin, userId);
}

export async function profilesByIds(admin: any, ids: string[]): Promise<Map<string, { id: string; username: string | null; display_name: string | null; avatar_url: string | null }>> {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  const map = new Map<string, { id: string; username: string | null; display_name: string | null; avatar_url: string | null }>();
  if (unique.length === 0) return map;
  const { data } = await admin
    .schema('muzicmania')
    .from('profiles')
    .select('id,username,display_name,avatar_url')
    .in('id', unique);
  for (const row of (data ?? []) as Array<{ id: string; username: string | null; display_name: string | null; avatar_url: string | null }>) {
    map.set(String(row.id), row);
  }
  return map;
}

export function publicAlbum(
  row: CommunityAlbumRow,
  extra: {
    owner?: { id: string; username: string | null; display_name: string | null; avatar_url: string | null } | null;
    level_count?: number;
    member_count?: number;
    can_edit?: boolean;
    can_add?: boolean;
    is_member?: boolean;
    is_staff?: boolean;
  } = {},
) {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    description: row.description ?? '',
    cover_url: row.cover_url ?? null,
    visibility: row.visibility,
    explicit_order: row.explicit_order === true,
    unlock_by_order: row.unlock_by_order === true,
    unlock_requirements: row.unlock_requirements ?? { albums: [], tracks: [] },
    unlock_by_instruction: row.unlock_by_instruction ?? {},
    created_at: row.created_at,
    updated_at: row.updated_at,
    owner: extra.owner ?? null,
    level_count: Number(extra.level_count ?? 0),
    member_count: Number(extra.member_count ?? 0),
    can_edit: Boolean(extra.can_edit),
    can_add: Boolean(extra.can_add),
    is_member: Boolean(extra.is_member),
    is_staff: Boolean(extra.is_staff),
  };
}

export function visibilityLabel(visibility: AlbumVisibility): string {
  if (visibility === 'open_public') return 'Abierto / Público';
  if (visibility === 'closed_public') return 'Cerrado / Público';
  return 'Privado';
}

export function visibilityDescription(visibility: AlbumVisibility): string {
  if (visibility === 'open_public') return 'Cualquier usuario puede añadir niveles.';
  if (visibility === 'closed_public') return 'Solo el creador y los invitados selectos pueden añadir niveles.';
  return 'No aparece en la lista de niveles; solo lo ve su creador.';
}
