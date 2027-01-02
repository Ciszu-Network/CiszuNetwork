import type { Track } from '@/data/tracks';
import type { ChartComplexity } from '@/data/levels';
import { albumCover, trackBanner, trackCover } from '@/utils/musicAssets';
import { COMPLEXITY_SPEEDS, clampTrackSpeed } from '@/lib/levels/speed';

export type AlbumGroup = 'official' | 'community';
export type AlbumSortKey = 'difficulty' | 'speed' | 'bpm' | 'alpha';
export type AlbumOrderMode = 'sorted' | 'random';

export interface UnlockRequirements {
  albums?: string[];
  tracks?: string[];
}

export interface UnlockInstruction {
  requirePremium?: boolean;
  minXp?: number;
  minLevel?: number;
  tags?: string[];
}

export interface UnlockContext {
  completedAlbums: string[];
  completedTracks: string[];
  profile: {
    premium?: boolean;
    xp?: number;
    level?: number;
    tags?: string[];
  } | null;
}

export interface UnlockCheck {
  unlocked: boolean;
  missingAlbums: string[];
  missingTracks: string[];
  missingInstructions: string[];
  reasons: string[];
}

export interface AlbumTrack extends Track {
  albumId?: string | null;
  albumKey?: string;
  albumCover?: string | null;
  official?: boolean;
  levelId?: string | null;
  artistUserId?: string | null;
  uploadedByName?: string;
  publishedAt?: string | null;
  availableComplexities?: Partial<Record<ChartComplexity, boolean>>;
  speeds?: Partial<Record<ChartComplexity, number>>;
  unlockByOrder?: boolean;
  unlockRequirements?: UnlockRequirements;
  unlockByInstruction?: UnlockInstruction;
}

export interface AlbumEntry {
  id: string;
  name: string;
  group: AlbumGroup;
  cover: string;
  banner: string;
  description: string;
  ownerId?: string | null;
  ownerName?: string;
  explicitOrder: boolean;
  unlockByOrder: boolean;
  unlockRequirements: UnlockRequirements;
  unlockByInstruction: UnlockInstruction;
  createdAt?: string | null;
  updatedAt?: string | null;
  tracks: AlbumTrack[];
}

export interface AlbumGauntletConfig {
  order: AlbumOrderMode;
  sortBy: AlbumSortKey;
  randomUniqueTrack: boolean;
  uniqueMultiplier: number;
  repeat: boolean;
  repeatMultiplier: number;
  discardedTrackIds: string[];
  complexityMode: 'global' | 'per-track';
  globalComplexity: ChartComplexity;
  perTrackComplexity: Record<string, ChartComplexity>;
}

export const DEFAULT_ALBUM_GAUNTLET_CONFIG: AlbumGauntletConfig = {
  order: 'sorted',
  sortBy: 'difficulty',
  randomUniqueTrack: true,
  uniqueMultiplier: 1.4,
  repeat: false,
  repeatMultiplier: 2,
  discardedTrackIds: [],
  complexityMode: 'global',
  globalComplexity: 'normal',
  perTrackComplexity: {},
};

export interface AlbumQueueItem {
  track: AlbumTrack;
  complexity: ChartComplexity;
  lap: number;
  multiplier: number;
  duplicateIndex: number;
}

export interface AlbumSanityStatus {
  sane: boolean;
  label: string;
  reasons: string[];
}

export const DIFFICULTY_ORDER: Record<string, number> = {
  Easy: 1,
  Normal: 2,
  Hard: 3,
  Convert: 4,
  Expert: 5,
  Unclassified: 0,
};

export function normalizeUnlockRequirements(raw: unknown): UnlockRequirements {
  if (!raw || typeof raw !== 'object') return { albums: [], tracks: [] };
  const value = raw as Record<string, unknown>;
  const clean = (input: unknown) => Array.isArray(input)
    ? Array.from(new Set(input.map((entry) => String(entry ?? '').trim()).filter(Boolean))).slice(0, 80)
    : [];
  return { albums: clean(value.albums), tracks: clean(value.tracks) };
}

export function normalizeUnlockInstruction(raw: unknown): UnlockInstruction {
  if (!raw || typeof raw !== 'object') return {};
  const value = raw as Record<string, unknown>;
  const result: UnlockInstruction = {};
  if (value.requirePremium === true) result.requirePremium = true;
  if (Number.isFinite(Number(value.minXp)) && Number(value.minXp) > 0) result.minXp = Math.round(Number(value.minXp));
  if (Number.isFinite(Number(value.minLevel)) && Number(value.minLevel) > 0) result.minLevel = Math.round(Number(value.minLevel));
  if (Array.isArray(value.tags)) {
    const tags = Array.from(new Set(value.tags.map((tag) => String(tag ?? '').trim().toLowerCase()).filter(Boolean))).slice(0, 30);
    if (tags.length > 0) result.tags = tags;
  }
  return result;
}

export function hasUnlockRequirement(requirements: UnlockRequirements | undefined): boolean {
  return Boolean((requirements?.albums?.length ?? 0) + (requirements?.tracks?.length ?? 0));
}

export function hasUnlockInstruction(instruction: UnlockInstruction | undefined): boolean {
  if (!instruction) return false;
  return Boolean(instruction.requirePremium || instruction.minXp || instruction.minLevel || (instruction.tags?.length ?? 0) > 0);
}

export function albumEntryKey(album: Pick<AlbumEntry, 'id' | 'group'>): string {
  if (album.group === 'official') return album.id.startsWith('official:') ? album.id : `official:${album.id}`;
  return album.id.startsWith('community:') ? album.id : `community:${album.id}`;
}

export function trackAlbumKey(track: Pick<AlbumTrack, 'id' | 'album' | 'albumId' | 'albumKey' | 'official'>): string {
  if (track.albumKey) return track.albumKey;
  const isCommunity = track.official === false || track.id.startsWith('community_');
  if (isCommunity) {
    if (track.albumId) return `community:${track.albumId}`;
    return `community:community-name:${track.album || 'Álbum no declarado'}`;
  }
  if (track.albumId) return `community:${track.albumId}`;
  return `official:${track.album || 'Sin álbum'}`;
}

export function buildAlbumEntries(
  tracks: AlbumTrack[],
  communityAlbums: Array<{
    id: string;
    name: string;
    description?: string;
    cover_url?: string | null;
    owner?: { display_name?: string | null; username?: string | null } | null;
    user_id?: string;
    explicit_order?: boolean;
    unlock_by_order?: boolean;
    unlock_requirements?: unknown;
    unlock_by_instruction?: unknown;
    created_at?: string;
    updated_at?: string;
  }>,
): AlbumEntry[] {
  const map = new Map<string, AlbumEntry>();
  const normalize = (value: string) => value.trim().toLowerCase();

  for (const album of communityAlbums) {
    if (!album?.id || !album.name?.trim()) continue;
    const key = `community:${album.id}`;
    map.set(key, {
      id: album.id,
      name: album.name.trim(),
      group: 'community',
      cover: album.cover_url || '',
      banner: album.cover_url || '',
      description: album.description || '',
      ownerId: album.user_id ?? null,
      ownerName: album.owner?.display_name || album.owner?.username || 'Comunidad',
      explicitOrder: album.explicit_order === true,
      unlockByOrder: album.unlock_by_order === true,
      unlockRequirements: normalizeUnlockRequirements(album.unlock_requirements),
      unlockByInstruction: normalizeUnlockInstruction(album.unlock_by_instruction),
      createdAt: album.created_at ?? null,
      updatedAt: album.updated_at ?? null,
      tracks: [],
    });
  }

  for (const track of tracks) {
    const key = trackAlbumKey(track);
    const isCommunity = key.startsWith('community:');
    const albumId = track.albumId || (isCommunity ? key.slice('community:'.length) : null);
    let entry = map.get(key);
    if (!entry) {
      const name = track.album?.trim() || 'Álbum no declarado';
      const existingName = Array.from(map.values()).find((item) => item.group === (isCommunity ? 'community' : 'official') && normalize(item.name) === normalize(name));
      if (existingName) {
        entry = existingName;
      } else {
        const isOfficial = track.official === true || !track.id.startsWith('community_');
        const cover = isOfficial
          ? albumCover(name)
          : (track.albumCover || track.cover_url || trackCover(track.id.replace(/^community_/, '')));
        entry = {
          id: isOfficial ? `official:${name}` : (albumId || `community-name:${name}`),
          name,
          group: isOfficial ? 'official' : 'community',
          cover,
          banner: isOfficial ? trackBanner(track.id) : (track.albumCover || cover),
          description: isOfficial ? `Álbum oficial de MuzicMania · ${name}` : '',
          ownerId: isOfficial ? 'muzicmania' : null,
          ownerName: isOfficial ? 'MuzicMania' : 'Comunidad',
          explicitOrder: false,
          unlockByOrder: false,
          unlockRequirements: { albums: [], tracks: [] },
          unlockByInstruction: {},
          tracks: [],
        };
        map.set(key, entry);
      }
    }
    if (!entry.tracks.some((item) => item.id === track.id)) {
      entry.tracks.push({ ...track, albumKey: albumEntryKey(entry) });
    }
  }

  return Array.from(map.values())
    .map((album) => ({
      ...album,
      cover: album.cover || album.tracks[0]?.albumCover || (album.group === 'official' ? albumCover(album.name) : album.tracks[0]?.cover_url || ''),
      banner: album.banner || album.tracks[0]?.albumCover || album.tracks[0]?.cover_url || album.cover,
    }))
    .filter((album) => album.tracks.length > 0)
    .sort((a, b) => {
      if (a.group !== b.group) return a.group === 'official' ? -1 : 1;
      return a.name.localeCompare(b.name, 'es');
    });
}

export function trackBaseComplexity(track: AlbumTrack): ChartComplexity {
  switch (track.difficulty) {
    case 'Easy': return 'easy';
    case 'Hard':
    case 'Convert':
    case 'Expert': return 'hard';
    default: return 'normal';
  }
}

export function resolveTrackComplexity(track: AlbumTrack, requested: ChartComplexity): ChartComplexity {
  const available = track.availableComplexities;
  if (!available) return requested === 'easy' || requested === 'hard' ? (track.difficulty === 'Easy' && requested === 'easy' ? 'easy' : requested) : 'normal';
  if (available[requested]) return requested;
  if (available.normal) return 'normal';
  if (available.easy) return 'easy';
  if (available.hard) return 'hard';
  return 'normal';
}

export function speedForAlbumTrack(track: AlbumTrack, complexity: ChartComplexity = 'normal'): number {
  const custom = track.speeds?.[complexity];
  if (typeof custom === 'number' && Number.isFinite(custom)) return custom;
  return COMPLEXITY_SPEEDS[complexity] ?? 1;
}

export function albumStats(album: AlbumEntry) {
  const tracks = album.tracks;
  const count = Math.max(1, tracks.length);
  const totalDuration = tracks.reduce((sum, track) => sum + Number(track.duration_sec || 0), 0);
  const avgDuration = totalDuration / count;
  const avgBpm = Math.round(tracks.reduce((sum, track) => sum + Number(track.bpm || 0), 0) / count);
  const avgStars = Math.round((tracks.reduce((sum, track) => sum + Number(track.stars || 0), 0) / count) * 10) / 10;
  const avgDifficultyScore = tracks.reduce((sum, track) => sum + (DIFFICULTY_ORDER[track.difficulty] ?? 0), 0) / count;
  const avgDifficulty = avgDifficultyScore <= 1.5 ? 'Easy'
    : avgDifficultyScore <= 2.4 ? 'Normal'
    : avgDifficultyScore <= 3.5 ? 'Hard'
    : avgDifficultyScore <= 4.5 ? 'Convert'
    : 'Expert';
  const avgSpeed = tracks.reduce((sum, track) => sum + speedForAlbumTrack(track, resolveTrackComplexity(track, 'normal')), 0) / count;
  const mostPopular = [...tracks].sort((a, b) => Number(b.plays || 0) - Number(a.plays || 0)).slice(0, 5);
  const totalLikes = tracks.reduce((sum, track) => sum + Number(track.likes || 0), 0);
  const totalPlays = tracks.reduce((sum, track) => sum + Number(track.plays || 0), 0);
  const totalMinutes = Math.floor(totalDuration / 60);
  const totalSeconds = totalDuration % 60;
  return {
    trackCount: tracks.length,
    totalDuration,
    totalDurationLabel: `${totalMinutes}:${String(Math.round(totalSeconds)).padStart(2, '0')}`,
    avgDuration,
    avgBpm,
    avgStars,
    avgDifficulty,
    avgSpeed,
    mostPopular,
    totalLikes,
    totalPlays,
  };
}

export function albumSanityStatus(album: AlbumEntry, config: AlbumGauntletConfig): AlbumSanityStatus {
  const reasons: string[] = [];
  if (config.discardedTrackIds.length > 0) reasons.push('Descarte de tracks activo: los récords online no se registran.');
  if (config.repeat) reasons.push('Modo repetición activo: sin XP, logros ni récords online.');
  if (config.order === 'random' && !config.randomUniqueTrack) reasons.push('Track no único en modo aleatorio: se desactivan XP, logros y récords online.');
  if (album.explicitOrder && config.order === 'random') reasons.push('Este álbum usa orden explícito y no admite orden aleatorio.');
  return {
    sane: reasons.length === 0,
    label: reasons.length === 0 ? 'Sana · XP, logros y récords activos' : 'Con ventajas · solo modo local',
    reasons,
  };
}

export function sortedAlbumTracks(album: AlbumEntry, sortBy: AlbumSortKey, dir: 'asc' | 'desc' = 'asc'): AlbumTrack[] {
  const factor = dir === 'asc' ? 1 : -1;
  const list = [...album.tracks];
  if (album.explicitOrder) return list;
  return list.sort((a, b) => {
    if (sortBy === 'alpha') return a.name.localeCompare(b.name, 'es') * factor;
    if (sortBy === 'bpm') return (Number(a.bpm) - Number(b.bpm)) * factor;
    if (sortBy === 'difficulty') {
      const diff = (DIFFICULTY_ORDER[a.difficulty] ?? 0) - (DIFFICULTY_ORDER[b.difficulty] ?? 0);
      if (diff !== 0) return diff * factor;
      return Number(a.stars || 0) - Number(b.stars || 0) * factor;
    }
    const speedDiff = speedForAlbumTrack(a, resolveTrackComplexity(a, 'normal')) - speedForAlbumTrack(b, resolveTrackComplexity(b, 'normal'));
    if (speedDiff !== 0) return speedDiff * factor;
    return a.name.localeCompare(b.name, 'es') * factor;
  });
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function sanitizeAlbumConfig(album: AlbumEntry, config: Partial<AlbumGauntletConfig> | null | undefined): AlbumGauntletConfig {
  const merged: AlbumGauntletConfig = {
    ...DEFAULT_ALBUM_GAUNTLET_CONFIG,
    ...(config ?? {}),
    discardedTrackIds: Array.isArray(config?.discardedTrackIds) ? config!.discardedTrackIds.filter((id) => album.tracks.some((track) => track.id === id)) : [],
    perTrackComplexity: config?.perTrackComplexity && typeof config.perTrackComplexity === 'object' ? { ...config.perTrackComplexity } : {},
  };
  if (album.explicitOrder) merged.order = 'sorted';
  merged.uniqueMultiplier = Math.max(1.05, Math.min(4, Number(merged.uniqueMultiplier) || 1.4));
  merged.repeatMultiplier = Math.max(1.05, Math.min(4, Number(merged.repeatMultiplier) || 2));
  merged.globalComplexity = merged.globalComplexity === 'easy' || merged.globalComplexity === 'hard' ? merged.globalComplexity : 'normal';
  return merged;
}

export function buildAlbumQueue(
  album: AlbumEntry,
  configInput: Partial<AlbumGauntletConfig> | null | undefined,
  options: { lap?: number; allowedTrackIds?: string[] | null } = {},
): AlbumQueueItem[] {
  const lap = Math.max(0, Math.floor(options.lap ?? 0));
  const config = sanitizeAlbumConfig(album, configInput);
  const discarded = new Set(config.discardedTrackIds);
  const pool = album.tracks.filter((track) => !discarded.has(track.id) && (!options.allowedTrackIds || options.allowedTrackIds.includes(track.id)));
  const usable = pool.length > 0 ? pool : album.tracks.filter((track) => !discarded.has(track.id));
  if (usable.length === 0) return [];

  let ordered: AlbumTrack[];
  if (album.explicitOrder) {
    ordered = [...usable].sort((a, b) => album.tracks.findIndex((track) => track.id === a.id) - album.tracks.findIndex((track) => track.id === b.id));
  } else if (config.order === 'random') {
    ordered = config.randomUniqueTrack
      ? shuffle(usable)
      : Array.from({ length: usable.length }, () => usable[Math.floor(Math.random() * usable.length)]);
  } else {
    ordered = sortedAlbumTracks({ ...album, tracks: usable }, config.sortBy, 'asc');
  }

  const lapMultiplier = config.repeat ? Math.pow(config.repeatMultiplier, lap) : 1;
  const seen = new Map<string, number>();
  return ordered.map((track) => {
    const occurrences = seen.get(track.id) ?? 0;
    seen.set(track.id, occurrences + 1);
    const uniqueMultiplier = occurrences > 0 && config.order === 'random' && !config.randomUniqueTrack
      ? Math.pow(config.uniqueMultiplier, occurrences)
      : 1;
    const requested = config.complexityMode === 'per-track'
      ? (config.perTrackComplexity[track.id] ?? 'normal')
      : config.globalComplexity;
    return {
      track,
      complexity: resolveTrackComplexity(track, requested),
      lap,
      multiplier: Number(clampTrackSpeed(lapMultiplier * uniqueMultiplier).toFixed(2)),
      duplicateIndex: occurrences,
    };
  });
}

export function buildFullAlbumQueue(album: AlbumEntry, configInput: Partial<AlbumGauntletConfig> | null | undefined, maxLaps = 3): AlbumQueueItem[] {
  const config = sanitizeAlbumConfig(album, configInput);
  const laps = config.repeat ? Math.max(1, maxLaps) : 1;
  const result: AlbumQueueItem[] = [];
  for (let lap = 0; lap < laps; lap += 1) result.push(...buildAlbumQueue(album, config, { lap }));
  return result;
}

export function loadAlbumConfig(albumId: string): AlbumGauntletConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`muzic_album_gauntlet:${albumId}`);
    if (!raw) return null;
    return JSON.parse(raw) as AlbumGauntletConfig;
  } catch {
    return null;
  }
}

export function saveAlbumConfig(albumId: string, config: AlbumGauntletConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`muzic_album_gauntlet:${albumId}`, JSON.stringify(config));
  } catch {
    /* storage no disponible */
  }
}

export function checkUnlockRequirements(requirements: UnlockRequirements | undefined, context: UnlockContext): UnlockCheck {
  const completedAlbums = new Set(context.completedAlbums.map((value) => value.trim().toLowerCase()));
  const completedTracks = new Set(context.completedTracks.map((value) => value.trim().toLowerCase()));
  const missingAlbums = (requirements?.albums ?? []).filter((value) => !completedAlbums.has(value.trim().toLowerCase()));
  const missingTracks = (requirements?.tracks ?? []).filter((value) => !completedTracks.has(value.trim().toLowerCase()));
  return {
    unlocked: missingAlbums.length === 0 && missingTracks.length === 0,
    missingAlbums,
    missingTracks,
    missingInstructions: [],
    reasons: [
      ...missingAlbums.map((value) => `Álbum: ${value}`),
      ...missingTracks.map((value) => `Track: ${value}`),
    ],
  };
}

export function checkUnlockInstruction(instruction: UnlockInstruction | undefined, context: UnlockContext): UnlockCheck {
  const missing: string[] = [];
  if (!instruction) return { unlocked: true, missingAlbums: [], missingTracks: [], missingInstructions: [], reasons: [] };
  const profile = context.profile;
  if (instruction.requirePremium && !profile?.premium) missing.push('Requiere cuenta Premium activa');
  if (instruction.minXp && Number(profile?.xp ?? 0) < Number(instruction.minXp)) missing.push(`Requiere ${Number(instruction.minXp).toLocaleString('es-VE')} XP`);
  if (instruction.minLevel && Number(profile?.level ?? 0) < Number(instruction.minLevel)) missing.push(`Requiere nivel ${instruction.minLevel} de cuenta`);
  if (instruction.tags?.length) {
    const owned = new Set((profile?.tags ?? []).map((tag) => String(tag).toLowerCase()));
    const missingTags = instruction.tags.filter((tag) => !owned.has(String(tag).toLowerCase()));
    if (missingTags.length) missing.push(`Requiere etiqueta: ${missingTags.join(', ')}`);
  }
  return {
    unlocked: missing.length === 0,
    missingAlbums: [],
    missingTracks: [],
    missingInstructions: missing,
    reasons: missing,
  };
}

export function combineUnlockChecks(...checks: UnlockCheck[]): UnlockCheck {
  return {
    unlocked: checks.every((check) => check.unlocked),
    missingAlbums: Array.from(new Set(checks.flatMap((check) => check.missingAlbums))),
    missingTracks: Array.from(new Set(checks.flatMap((check) => check.missingTracks))),
    missingInstructions: Array.from(new Set(checks.flatMap((check) => check.missingInstructions))),
    reasons: Array.from(new Set(checks.flatMap((check) => check.reasons))),
  };
}

export interface UnlockGraphNode {
  key: string;
  requirements?: UnlockRequirements;
}

/** Detecta dependencias circulares entre tracks/álbumes (bloquea guardados incoherentes). */
export function findUnlockCycles(nodes: UnlockGraphNode[]): string[][] {
  const byKey = new Map<string, UnlockGraphNode>();
  const alias = new Map<string, string>();
  const normalize = (value: string) => value.trim().toLowerCase();
  for (const node of nodes) {
    byKey.set(node.key, node);
    const [kind, ...rest] = node.key.split(':');
    const value = rest.join(':');
    alias.set(normalize(node.key), node.key);
    alias.set(normalize(value), node.key);
    alias.set(`${normalize(kind)}:${normalize(value)}`, node.key);
    if (normalize(kind) === 'album') {
      alias.set(`community:${normalize(value)}`, node.key);
      alias.set(normalize(`album:community:${value}`), node.key);
    }
    if (normalize(kind) === 'track') {
      alias.set(`community_${normalize(value)}`, node.key);
      alias.set(normalize(`track:community:${value}`), node.key);
    }
  }
  const edges = new Map<string, string[]>();
  for (const node of nodes) {
    const targets: string[] = [];
    const reqs = node.requirements ?? {};
    for (const album of reqs.albums ?? []) {
      const target = alias.get(normalize(album))
        ?? alias.get(normalize(`album:${album}`))
        ?? Array.from(byKey.keys()).find((key) => key.startsWith('album:') && normalize(key.slice(6)) === normalize(album));
      if (target) targets.push(target);
    }
    for (const track of reqs.tracks ?? []) {
      const target = alias.get(normalize(track))
        ?? alias.get(normalize(`track:${track}`))
        ?? Array.from(byKey.keys()).find((key) => key.startsWith('track:') && normalize(key.slice(6)) === normalize(track));
      if (target) targets.push(target);
    }
    edges.set(node.key, targets);
  }
  const cycles: string[][] = [];
  const state = new Map<string, 0 | 1 | 2>();
  const stack: string[] = [];
  const visit = (key: string) => {
    const current = state.get(key) ?? 0;
    if (current === 1) {
      const start = stack.indexOf(key);
      if (start >= 0) cycles.push([...stack.slice(start), key]);
      return;
    }
    if (current === 2) return;
    state.set(key, 1);
    stack.push(key);
    for (const next of edges.get(key) ?? []) visit(next);
    stack.pop();
    state.set(key, 2);
  };
  for (const key of byKey.keys()) visit(key);
  return cycles;
}
