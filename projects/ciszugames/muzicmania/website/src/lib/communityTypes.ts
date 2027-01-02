export type AlbumVisibility = 'open_public' | 'closed_public' | 'private';

export interface CommunityProfileMini {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

export interface CommunityAlbumSummary {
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
  owner: CommunityProfileMini | null;
  level_count: number;
  member_count: number;
  can_edit: boolean;
  can_add: boolean;
  is_member: boolean;
  is_staff: boolean;
}

export interface CommunityAlbumMember extends CommunityProfileMini {
  added_by?: string | null;
  created_at?: string;
}

export const ALBUM_VISIBILITY_OPTIONS: Array<{
  id: AlbumVisibility;
  label: string;
  short: string;
  description: string;
  style: string;
}> = [
  {
    id: 'open_public',
    label: 'Abierto / Público',
    short: 'ABIERTO',
    description: 'Cualquier usuario puede añadir niveles al álbum.',
    style: 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300',
  },
  {
    id: 'closed_public',
    label: 'Cerrado / Público',
    short: 'CERRADO',
    description: 'Solo el creador y los invitados selectos pueden añadir niveles.',
    style: 'border-amber-400/35 bg-amber-400/10 text-amber-300',
  },
  {
    id: 'private',
    label: 'Privado',
    short: 'PRIVADO',
    description: 'Oculto para el resto: solo lo ve su creador (y staff).',
    style: 'border-rose-400/35 bg-rose-400/10 text-rose-300',
  },
];

export function albumVisibilityMeta(visibility: string) {
  return ALBUM_VISIBILITY_OPTIONS.find((option) => option.id === visibility) ?? ALBUM_VISIBILITY_OPTIONS[1];
}

export function communityProfileName(profile?: CommunityProfileMini | null): string {
  if (!profile) return 'Usuario';
  return profile.display_name || (profile.username ? `@${profile.username}` : 'Usuario');
}
