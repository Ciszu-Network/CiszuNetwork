import { notifyLauncherProfile } from '@ciszu/ui';

export const PROFILE_COSMETIC_EVENT = 'muzic-profile-cosmetic';
export const PROFILE_COSMETIC_STORAGE_KEY = 'muzic_profile_cosmetics_v1';

export interface ProfileCosmeticPatch {
  profile_frame?: string | null;
  equipped_title?: string | null;
  label_skin?: string | null;
  label_skin_animated?: boolean;
}

export function cacheProfileCosmetics(patch: ProfileCosmeticPatch, userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const key = userId ? `${PROFILE_COSMETIC_STORAGE_KEY}:${userId}` : PROFILE_COSMETIC_STORAGE_KEY;
    const previous = JSON.parse(window.localStorage.getItem(key) ?? '{}') as Record<string, unknown>;
    window.localStorage.setItem(key, JSON.stringify({ ...previous, ...patch }));
  } catch {
    /* storage no disponible */
  }
}

export function readCachedProfileCosmetics(userId?: string | null): ProfileCosmeticPatch | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = userId ? `${PROFILE_COSMETIC_STORAGE_KEY}:${userId}` : PROFILE_COSMETIC_STORAGE_KEY;
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as ProfileCosmeticPatch) : null;
  } catch {
    return null;
  }
}

/** Aplica un cambio de cosmético al instante en web/play/perfil/launcher. */
export function emitProfileCosmetic(patch: ProfileCosmeticPatch, userId?: string | null): void {
  if (typeof window === 'undefined') return;
  cacheProfileCosmetics(patch, userId);
  try {
    window.dispatchEvent(new CustomEvent(PROFILE_COSMETIC_EVENT, { detail: { category: 'profile_cosmetics', ...patch } }));
  } catch {
    /* sin window */
  }
  notifyLauncherProfile({
    ...(patch.label_skin !== undefined ? { label_skin: patch.label_skin } : {}),
    ...(patch.label_skin_animated !== undefined ? { label_skin_animated: patch.label_skin_animated } : {}),
    ...(patch.profile_frame !== undefined ? { profile_frame: patch.profile_frame } : {}),
    ...(patch.equipped_title !== undefined ? { equipped_title: patch.equipped_title } : {}),
  });
}
