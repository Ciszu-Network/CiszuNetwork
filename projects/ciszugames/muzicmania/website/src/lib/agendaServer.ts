import 'server-only';
import { adminClient } from '@/app/api/auth/2fa/_lib';
import {
  AGENDA_SYSTEMS,
  isAgendaEntryActive,
  localizedFromInput,
  type AgendaEntryPayload,
  type AgendaEntryPublic,
  type AgendaMode,
  type AgendaPreferences,
  type AgendaSource,
  type AgendaState,
  type AgendaSystem,
} from '@/lib/agenda';
import {
  SEASON_CONFIGS,
  buildActiveSeason,
  getSeasonConfigForMonth,
  getRecentSeasons,
  getUpcomingSeasons,
  seasonEndMs,
  seasonStartMs,
  toPublicSeason,
  type ActiveSeason,
  type LocalizedText,
  type PassRewardOverrideRow,
  type PublicSeasonSummary,
  type SeasonConfig,
  type SeasonCurrencyConfig,
  type SeasonDecorConfig,
  type SeasonItemConfig,
  type SeasonMissionConfig,
  type SeasonSongConfig,
} from '@/lib/seasons';

type Row = Record<string, any>;

interface AutoOverrideRow {
  id: string;
  year: number | null;
  month: number;
  system: AgendaSystem;
  enabled: boolean;
  starts_at: string | null;
  ends_at: string | null;
  indefinite: boolean;
  patch: Record<string, unknown> | null;
}

interface ManualRow {
  id: string;
  system: AgendaSystem;
  key: string;
  title: string;
  title_es: string;
  description: string;
  description_es: string;
  mode: AgendaMode;
  enabled: boolean;
  starts_at: string | null;
  ends_at: string | null;
  indefinite: boolean;
  priority: number;
  festivity: string | null;
  exclusive: boolean;
  payload: Record<string, unknown> | null;
}

interface AgendaSourceData {
  manual: ManualRow[];
  overrides: AutoOverrideRow[];
  preferences: AgendaPreferences;
}

function db(): any {
  return adminClient() as any;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function deepMerge<T>(base: T, patch: unknown): T {
  if (!isPlainObject(patch)) return (patch === undefined ? base : patch) as T;
  if (!isPlainObject(base)) return structuredClone(patch) as T;
  const result: Record<string, unknown> = structuredClone(base);
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    if (isPlainObject(value) && isPlainObject(result[key])) {
      result[key] = deepMerge(result[key], value);
    } else {
      result[key] = structuredClone(value);
    }
  }
  return result as T;
}

function toIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function parseDateMs(value: string | null | undefined): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function normalizePreferences(raw: unknown): AgendaPreferences {
  if (!isPlainObject(raw)) return { disabled_ids: [], disabled_systems: [] };
  const disabledIds = Array.isArray(raw.disabled_ids)
    ? raw.disabled_ids.filter((value): value is string => typeof value === 'string' && value.trim().length > 0).slice(0, 200)
    : [];
  const disabledSystems = Array.isArray(raw.disabled_systems)
    ? raw.disabled_systems.filter((value): value is AgendaSystem => AGENDA_SYSTEMS.includes(value as AgendaSystem))
    : [];
  return { disabled_ids: disabledIds, disabled_systems: disabledSystems };
}

function autoOverrideFor(
  overrides: AutoOverrideRow[],
  system: AgendaSystem,
  year: number,
  month: number,
): AutoOverrideRow | null {
  const exact = overrides.find((row) => row.system === system && row.month === month && row.year === year);
  if (exact) return exact;
  return overrides.find((row) => row.system === system && row.month === month && row.year === null) ?? null;
}

function autoKey(system: AgendaSystem, config: SeasonConfig, year: number): string {
  const ym = `${year}-${String(config.month).padStart(2, '0')}`;
  if (system === 'pass' || system === 'season') return ym;
  if (system === 'event') return `event_${config.slug}_${year}`;
  return `decoration_${config.slug}_${year}`;
}

function buildAutoEntry(
  system: AgendaSystem,
  year: number,
  month: number,
  override: AutoOverrideRow | null,
): AgendaEntryPublic | null {
  if (override && override.enabled === false) return null;
  const config = getSeasonConfigForMonth(month);
  const monthStart = seasonStartMs(year, month);
  const monthEnd = seasonEndMs(year, month);
  const startMs = parseDateMs(override?.starts_at) ?? monthStart;
  const endMs = override?.indefinite ? null : (parseDateMs(override?.ends_at) ?? monthEnd);
  const titleEn = system === 'event'
    ? `Event ${config.name.en} ${year}`
    : system === 'pass'
      ? `Season Pass ${config.name.en} ${year}`
      : system === 'decoration'
        ? config.decorations.label.en
        : `${config.name.en} ${year}`;
  const titleEs = system === 'event'
    ? `Evento ${config.name.es} ${year}`
    : system === 'pass'
      ? `Pase de temporada de ${config.name.es} ${year}`
      : system === 'decoration'
        ? config.decorations.label.es
        : `${config.name.es} ${year}`;
  const descEn = system === 'event'
    ? config.song.description.en
    : system === 'decoration'
      ? config.decorations.description.en
      : config.tagline.en;
  const descEs = system === 'event'
    ? config.song.description.es
    : system === 'decoration'
      ? config.decorations.description.es
      : config.tagline.es;
  return {
    id: `auto:${system}:${year}-${String(month).padStart(2, '0')}`,
    key: autoKey(system, config, year),
    system,
    source: 'auto',
    mode: 'adjacent',
    title: titleEn,
    titleEs: titleEs,
    description: descEn,
    descriptionEs: descEs,
    startsAt: new Date(startMs).toISOString(),
    endsAt: endMs === null ? null : new Date(Math.max(startMs, endMs)).toISOString(),
    indefinite: Boolean(override?.indefinite),
    priority: 0,
    festivity: config.slug,
    exclusive: false,
    payload: (override?.patch ?? {}) as AgendaEntryPayload,
    autoMonth: month,
    autoYear: year,
  };
}

function rowToEntry(row: ManualRow): AgendaEntryPublic {
  return {
    id: String(row.id),
    key: String(row.key),
    system: row.system,
    source: 'manual',
    mode: row.mode === 'replace' ? 'replace' : 'adjacent',
    title: String(row.title ?? ''),
    titleEs: String(row.title_es ?? row.title ?? ''),
    description: String(row.description ?? ''),
    descriptionEs: String(row.description_es ?? row.description ?? ''),
    startsAt: toIso(row.starts_at),
    endsAt: toIso(row.ends_at),
    indefinite: Boolean(row.indefinite),
    priority: Number(row.priority ?? 100),
    festivity: row.festivity ?? null,
    exclusive: Boolean(row.exclusive),
    payload: (isPlainObject(row.payload) ? row.payload : {}) as AgendaEntryPayload,
  };
}

function compareEntries(a: AgendaEntryPublic, b: AgendaEntryPublic): number {
  if (a.source !== b.source) return a.source === 'manual' ? -1 : 1;
  if (b.priority !== a.priority) return b.priority - a.priority;
  const aStart = parseDateMs(a.startsAt) ?? -Infinity;
  const bStart = parseDateMs(b.startsAt) ?? -Infinity;
  if (aStart !== bStart) return bStart - aStart;
  return a.key.localeCompare(b.key);
}

function compareUpcoming(a: AgendaEntryPublic, b: AgendaEntryPublic): number {
  const aStart = parseDateMs(a.startsAt) ?? 0;
  const bStart = parseDateMs(b.startsAt) ?? 0;
  if (aStart !== bStart) return aStart - bStart;
  if (a.source !== b.source) return a.source === 'manual' ? -1 : 1;
  return b.priority - a.priority;
}

function isDisabledEntry(entry: AgendaEntryPublic, preferences: AgendaPreferences): boolean {
  const disabledIds = preferences.disabled_ids ?? [];
  return disabledIds.includes(entry.id) || disabledIds.includes(entry.key)
    || Boolean(preferences.disabled_systems?.includes(entry.system));
}

function resolveSystemEntries(
  autoEntry: AgendaEntryPublic | null,
  manualActive: AgendaEntryPublic[],
  preferences: AgendaPreferences,
): { available: AgendaEntryPublic[]; active: AgendaEntryPublic[] } {
  const replace = manualActive.filter((entry) => entry.mode === 'replace');
  const base: AgendaEntryPublic[] = replace.length > 0
    ? [...replace]
    : [
        ...(autoEntry ? [autoEntry] : []),
        ...manualActive.filter((entry) => entry.mode !== 'replace'),
      ];
  const available = base
    .map((entry) => ({ ...entry, active: true, disabled: isDisabledEntry(entry, preferences) }))
    .sort(compareEntries);
  const active = available.filter((entry) => !entry.disabled);
  return { available, active };
}

async function loadAgendaSourceData(userId: string | null): Promise<AgendaSourceData> {
  const client = db();
  try {
    const [manualRes, overrideRes, prefRes] = await Promise.all([
      client.schema('muzicmania').from('agenda_entries').select('*').order('priority', { ascending: false }).limit(500),
      client.schema('muzicmania').from('agenda_auto_overrides').select('*').limit(1000),
      userId
        ? client.schema('muzicmania').from('profiles').select('agenda_preferences').eq('id', userId).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    return {
      manual: ((manualRes?.data ?? []) as ManualRow[]).filter((row) => AGENDA_SYSTEMS.includes(row.system) && row.enabled),
      overrides: (overrideRes?.data ?? []) as AutoOverrideRow[],
      preferences: normalizePreferences(prefRes?.data?.agenda_preferences),
    };
  } catch {
    return { manual: [], overrides: [], preferences: { disabled_ids: [], disabled_systems: [] } };
  }
}

function emptyAgendaRecord<T>(value: T): Record<AgendaSystem, T> {
  return { season: value, pass: value, event: value, decoration: value };
}

export async function buildAgendaState(
  now: Date = new Date(),
  userId: string | null = null,
  sourceData?: AgendaSourceData,
): Promise<AgendaState> {
  const data = sourceData ?? await loadAgendaSourceData(userId);
  const nowMs = now.getTime();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const manualEntries = data.manual.map(rowToEntry);
  const activeManual = manualEntries.filter((entry) => isAgendaEntryActive(entry, nowMs));

  const active = emptyAgendaRecord<AgendaEntryPublic[]>([]);
  const available = emptyAgendaRecord<AgendaEntryPublic[]>([]);
  for (const system of AGENDA_SYSTEMS) {
    const override = autoOverrideFor(data.overrides, system, year, month);
    const autoEntryRaw = buildAutoEntry(system, year, month, override);
    const autoEntry = autoEntryRaw && isAgendaEntryActive(autoEntryRaw, nowMs) ? autoEntryRaw : null;
    const resolved = resolveSystemEntries(
      autoEntry,
      activeManual.filter((entry) => entry.system === system),
      data.preferences,
    );
    active[system] = resolved.active;
    available[system] = resolved.available;
  }

  // Próximos: manuales habilitadas + calendario automático de los próximos 6 meses.
  const upcoming: AgendaEntryPublic[] = [];
  const horizonMs = nowMs + 366 * 86_400_000;
  for (const entry of manualEntries) {
    const end = parseDateMs(entry.endsAt);
    const start = parseDateMs(entry.startsAt);
    if (end !== null && end < nowMs) continue;
    if (start !== null && start > horizonMs) continue;
    const entryActive = isAgendaEntryActive(entry, nowMs);
    upcoming.push({
      ...entry,
      active: entryActive,
      disabled: isDisabledEntry(entry, data.preferences),
    });
  }
  for (let offset = 0; offset <= 6; offset += 1) {
    const cursor = new Date(Date.UTC(year, month - 1 + offset, 1));
    const y = cursor.getUTCFullYear();
    const m = cursor.getUTCMonth() + 1;
    for (const system of AGENDA_SYSTEMS) {
      const override = autoOverrideFor(data.overrides, system, y, m);
      const autoEntry = buildAutoEntry(system, y, m, override);
      if (!autoEntry) continue;
      const end = parseDateMs(autoEntry.endsAt);
      if (end !== null && end < nowMs) continue;
      upcoming.push({
        ...autoEntry,
        active: isAgendaEntryActive(autoEntry, nowMs),
        disabled: isDisabledEntry(autoEntry, data.preferences),
      });
    }
  }

  return {
    now: now.toISOString(),
    active,
    available,
    upcoming: upcoming.sort(compareUpcoming).slice(0, 120),
    preferences: data.preferences,
  };
}

function normalizeSong(raw: unknown, fallback: SeasonSongConfig): SeasonSongConfig {
  if (!isPlainObject(raw)) return fallback;
  const result: SeasonSongConfig = { ...fallback };
  if (typeof raw.trackId === 'string' && raw.trackId.trim()) result.trackId = raw.trackId.trim();
  if (typeof raw.track_id === 'string' && raw.track_id.trim()) result.trackId = raw.track_id.trim();
  if (typeof raw.title === 'string' || isPlainObject(raw.title)) result.title = localizedFromInput(raw.title, result.title);
  if (typeof raw.artist === 'string' && raw.artist.trim()) result.artist = raw.artist.trim();
  if (raw.bpm !== undefined && Number.isFinite(Number(raw.bpm))) result.bpm = Number(raw.bpm);
  if (raw.bars !== undefined && Number.isFinite(Number(raw.bars))) result.bars = Number(raw.bars);
  if (typeof raw.difficulty === 'string' && ['Easy', 'Normal', 'Hard', 'Convert', 'Expert', 'Unclassified'].includes(raw.difficulty)) {
    result.difficulty = raw.difficulty as SeasonSongConfig['difficulty'];
  }
  if (raw.description !== undefined) result.description = localizedFromInput(raw.description, result.description);
  return result;
}

function normalizeDecoration(raw: unknown, fallback: SeasonDecorConfig): SeasonDecorConfig {
  if (!isPlainObject(raw)) return fallback;
  const result: SeasonDecorConfig = {
    ...fallback,
    kind: typeof raw.kind === 'string' && raw.kind.trim() ? raw.kind.trim() as SeasonDecorConfig['kind'] : fallback.kind,
    symbols: Array.isArray(raw.symbols) && raw.symbols.length > 0 ? raw.symbols.map(String).slice(0, 12) : fallback.symbols,
    label: raw.label !== undefined ? localizedFromInput(raw.label, fallback.label) : fallback.label,
    description: raw.description !== undefined ? localizedFromInput(raw.description, fallback.description) : fallback.description,
    logoAccessory: typeof raw.logoAccessory === 'string' && raw.logoAccessory.trim()
      ? raw.logoAccessory.trim() as SeasonDecorConfig['logoAccessory']
      : (typeof raw.logo_accessory === 'string' && raw.logo_accessory.trim()
        ? raw.logo_accessory.trim() as SeasonDecorConfig['logoAccessory']
        : fallback.logoAccessory),
    logoAccessoryLabel: raw.logoAccessoryLabel !== undefined || raw.logo_accessory_label !== undefined
      ? localizedFromInput(raw.logoAccessoryLabel ?? raw.logo_accessory_label, fallback.logoAccessoryLabel)
      : fallback.logoAccessoryLabel,
  };
  return result;
}

function normalizeItems(raw: unknown, fallback: SeasonItemConfig[], entry: AgendaEntryPublic | null): SeasonItemConfig[] {
  if (!Array.isArray(raw)) return fallback;
  const baseBySlug = new Map(fallback.map((item) => [item.slug, item]));
  return raw.map((rawItem, index) => {
    if (typeof rawItem === 'string') {
      const existing = baseBySlug.get(rawItem);
      if (existing) return existing;
      return {
        assetKey: rawItem,
        slug: rawItem,
        name: { en: rawItem, es: rawItem },
        description: { en: '', es: '' },
        category: 'profile_frame',
        rarity: 'rare',
        acquisition: 'pass_premium',
        passLevel: 1 + index,
        priceBeatz: 1000,
        priceCoins: 100,
      } as SeasonItemConfig;
    }
    if (!isPlainObject(rawItem)) return fallback[index] ?? fallback[0];
    const slug = typeof rawItem.slug === 'string' && rawItem.slug.trim() ? rawItem.slug.trim() : `agenda_item_${index + 1}`;
    const base = baseBySlug.get(slug);
    const category = typeof rawItem.category === 'string' && rawItem.category.trim()
      ? rawItem.category.trim() as SeasonItemConfig['category']
      : base?.category ?? 'profile_frame';
    const rarity = typeof rawItem.rarity === 'string' && ['rare', 'epic', 'legendary'].includes(rawItem.rarity)
      ? rawItem.rarity as SeasonItemConfig['rarity']
      : base?.rarity ?? 'rare';
    const acquisition = rawItem.acquisition === 'pass_free' || rawItem.acquisition === 'pass_premium'
      ? rawItem.acquisition
      : base?.acquisition ?? 'pass_premium';
    return {
      assetKey: typeof rawItem.assetKey === 'string' ? rawItem.assetKey : (typeof rawItem.asset_key === 'string' ? rawItem.asset_key : base?.assetKey ?? slug),
      slug,
      name: rawItem.name !== undefined ? localizedFromInput(rawItem.name, base?.name ?? { en: slug, es: slug }) : base?.name ?? { en: slug, es: slug },
      description: rawItem.description !== undefined
        ? localizedFromInput(rawItem.description, base?.description ?? { en: '', es: '' })
        : base?.description ?? { en: '', es: '' },
      category,
      rarity,
      acquisition,
      passLevel: Number.isFinite(Number(rawItem.passLevel ?? rawItem.pass_level)) ? Number(rawItem.passLevel ?? rawItem.pass_level) : base?.passLevel ?? 1 + index,
      priceBeatz: Number.isFinite(Number(rawItem.priceBeatz ?? rawItem.price_beatz)) ? Number(rawItem.priceBeatz ?? rawItem.price_beatz) : base?.priceBeatz ?? 1000,
      priceCoins: Number.isFinite(Number(rawItem.priceCoins ?? rawItem.price_coins)) ? Number(rawItem.priceCoins ?? rawItem.price_coins) : base?.priceCoins ?? 100,
    };
  });
}

function normalizeMissions(raw: unknown, fallback: SeasonMissionConfig[]): SeasonMissionConfig[] {
  if (!Array.isArray(raw)) return fallback;
  return raw.filter(isPlainObject).map((item, index) => ({
    key: typeof item.key === 'string' ? item.key : `agenda_mission_${index + 1}`,
    cadence: item.cadence === 'daily' || item.cadence === 'weekly' || item.cadence === 'monthly' ? item.cadence : 'daily',
    metric: typeof item.metric === 'string' ? item.metric : 'play_song',
    target: Math.max(1, Number(item.target) || 1),
    title: localizedFromInput(item.title, { en: `Mission ${index + 1}`, es: `Misión ${index + 1}` }),
    description: localizedFromInput(item.description, { en: '', es: '' }),
    points: Math.max(0, Number(item.points) || 0),
    xp: Math.max(0, Number(item.xp) || 0),
    coins: Math.max(0, Number(item.coins) || 0),
  }));
}

function applyPayloadToConfig(
  base: SeasonConfig,
  entry: AgendaEntryPublic | null,
  system: AgendaSystem,
  year: number,
): SeasonConfig {
  if (!entry) return base;
  const patch = (isPlainObject(entry.payload) ? entry.payload : {}) as AgendaEntryPayload;
  const result = structuredClone(base);
  const manual = entry.source === 'manual';

  if (patch.name !== undefined) result.name = localizedFromInput(patch.name, result.name);
  else if (manual && entry.title && (system === 'season' || system === 'pass' || system === 'event')) {
    result.name = localizedFromInput({ en: entry.title, es: entry.titleEs || entry.title }, result.name);
  }
  if (patch.tagline !== undefined) result.tagline = localizedFromInput(patch.tagline, result.tagline);
  else if (manual && entry.description && (system === 'season' || system === 'pass' || system === 'event')) {
    result.tagline = localizedFromInput({ en: entry.description, es: entry.descriptionEs || entry.description }, result.tagline);
  }
  if (patch.slug !== undefined && typeof patch.slug === 'string' && /^[a-z0-9_\-]{2,40}$/i.test(patch.slug.trim())) {
    result.slug = patch.slug.trim();
    result.id = patch.slug.trim() as SeasonConfig['id'];
  }
  if (patch.colors !== undefined && isPlainObject(patch.colors)) result.colors = deepMerge(result.colors, patch.colors);
  if (patch.currency !== undefined && isPlainObject(patch.currency)) result.currency = deepMerge(result.currency, patch.currency);
  if (patch.promoPrefix !== undefined && typeof patch.promoPrefix === 'string' && patch.promoPrefix.trim()) {
    result.promoPrefix = patch.promoPrefix.trim().toUpperCase();
  }
  if (patch.promoRewards !== undefined && isPlainObject(patch.promoRewards)) result.promoRewards = deepMerge(result.promoRewards, patch.promoRewards);
  if (patch.disclaimer !== undefined && isPlainObject(patch.disclaimer)) result.disclaimer = deepMerge(result.disclaimer, patch.disclaimer);
  if (patch.missions !== undefined) result.missions = normalizeMissions(patch.missions, result.missions);
  if (patch.items !== undefined) result.items = normalizeItems(patch.items, result.items, entry);

  // Evento: song / rewards / portada / nombre
  if (system === 'event' || patch.song !== undefined) {
    const songPatch = isPlainObject(patch.song) ? { ...patch.song } : {};
    if (patch.track_id !== undefined) songPatch.trackId = patch.track_id;
    if (patch.trackId !== undefined) songPatch.trackId = patch.trackId;
    if (patch.song_title !== undefined) songPatch.title = patch.song_title;
    if (patch.artist !== undefined) songPatch.artist = patch.artist;
    if (patch.bpm !== undefined) songPatch.bpm = patch.bpm;
    if (patch.bars !== undefined) songPatch.bars = patch.bars;
    if (patch.difficulty !== undefined) songPatch.difficulty = patch.difficulty;
    if (patch.song_description !== undefined) songPatch.description = patch.song_description;
    else if (manual && entry.description && songPatch.description === undefined) {
      songPatch.description = { en: entry.description, es: entry.descriptionEs || entry.description };
    }
    result.song = normalizeSong(songPatch, result.song);
    const rawRewards = patch.eventRewards ?? patch.rewards;
    if (isPlainObject(rawRewards)) {
      const current = result.eventRewards;
      const randomRaw = rawRewards.randomItems ?? rawRewards.random_items;
      result.eventRewards = {
        xp: rawRewards.xp !== undefined ? Math.max(0, Number(rawRewards.xp) || 0) : current.xp,
        beatz: rawRewards.beatz !== undefined ? Math.max(0, Number(rawRewards.beatz) || 0) : current.beatz,
        coins: rawRewards.coins !== undefined ? Math.max(0, Number(rawRewards.coins) || 0) : current.coins,
        randomItems: randomRaw !== undefined ? Math.max(0, Math.min(20, Number(randomRaw) || 0)) : current.randomItems,
      };
    }
  }

  // Decoración
  if (system === 'decoration' || patch.decorations !== undefined) {
    const decoPatch = isPlainObject(patch.decorations)
      ? patch.decorations
      : {
          kind: patch.kind,
          symbols: patch.symbols,
          label: patch.label,
          description: patch.description_deco ?? patch.decoration_description,
          logoAccessory: patch.logoAccessory ?? patch.logo_accessory,
          logoAccessoryLabel: patch.logoAccessoryLabel ?? patch.logo_accessory_label,
        };
    result.decorations = normalizeDecoration(decoPatch, result.decorations);
  }

  // Un pase puede reutilizar la moneda de la temporada si no define una.
  if (system === 'pass' && patch.currency === undefined && isPlainObject(patch.currency_config)) {
    result.currency = deepMerge(result.currency, patch.currency_config);
  }

  return result;
}

function collectPassOverrides(entries: Array<AgendaEntryPublic | null>): PassRewardOverrideRow[] {
  const out: PassRewardOverrideRow[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    if (!entry) continue;
    const payload = isPlainObject(entry.payload) ? entry.payload : {};
    const rawList = payload.passRewardOverrides ?? payload.pass_reward_overrides;
    if (!Array.isArray(rawList)) continue;
    for (const raw of rawList) {
      if (!isPlainObject(raw)) continue;
      const tier = raw.tier === 'free' || raw.tier === 'premium' ? raw.tier : null;
      const level = Number(raw.level);
      if (!tier || !Number.isFinite(level) || level < 1 || level > 100) continue;
      const key = `${tier}:${level}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ tier, level: Math.trunc(level), patch: isPlainObject(raw.patch) ? raw.patch : {} });
    }
  }
  return out;
}

function resolveWindow(entry: AgendaEntryPublic | null, year: number, month: number): { startMs: number; endMs: number } {
  const monthStart = seasonStartMs(year, month);
  const monthEnd = seasonEndMs(year, month);
  if (!entry) return { startMs: monthStart, endMs: monthEnd };
  const startMs = parseDateMs(entry.startsAt) ?? monthStart;
  const parsedEnd = parseDateMs(entry.endsAt);
  const endMs = parsedEnd ?? (entry.indefinite ? Date.UTC(year + 10, month - 1, 1, 0, 0, 0, 0) - 1 : monthEnd);
  return { startMs, endMs: Math.max(startMs + 1000, endMs) };
}

export interface ResolvedAgendaContext {
  now: Date;
  season: ActiveSeason;
  agenda: AgendaState;
  passRewardOverrides: PassRewardOverrideRow[];
  passActive: boolean;
  eventActive: boolean;
  upcomingSeasons: PublicSeasonSummary[];
  recentSeasons: PublicSeasonSummary[];
}

export async function resolveAgendaContext(
  now: Date = new Date(),
  userId: string | null = null,
): Promise<ResolvedAgendaContext> {
  const sourceData = await loadAgendaSourceData(userId);
  const agenda = await buildAgendaState(now, userId, sourceData);
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const primarySeason = agenda.active.season[0] ?? null;
  const primaryPass = agenda.active.pass[0] ?? null;
  const primaryEvent = agenda.active.event[0] ?? null;
  const primaryDecoration = agenda.active.decoration[0] ?? null;

  let config = structuredClone(getSeasonConfigForMonth(month));
  config = applyPayloadToConfig(config, primarySeason, 'season', year);
  config = applyPayloadToConfig(config, primaryPass, 'pass', year);
  config = applyPayloadToConfig(config, primaryEvent, 'event', year);
  config = applyPayloadToConfig(config, primaryDecoration, 'decoration', year);

  const baseActive = buildActiveSeason(config, year);
  const passWindow = resolveWindow(primaryPass, year, month);
  const eventWindow = resolveWindow(primaryEvent, year, month);
  const decorationWindow = resolveWindow(primaryDecoration, year, month);
  const seasonWindow = resolveWindow(primarySeason, year, month);

  const composeTitle = (entry: AgendaEntryPublic | null, fallback: LocalizedText, payloadKey: string): LocalizedText => {
    if (!entry) return fallback;
    const payload = isPlainObject(entry.payload) ? entry.payload : {};
    const explicit = payload[payloadKey];
    if (explicit !== undefined) return localizedFromInput(explicit, fallback);
    if (entry.source === 'auto') return fallback;
    return localizedFromInput({ en: entry.title || fallback.en, es: entry.titleEs || entry.title || fallback.es }, fallback);
  };

  const eventCover = primaryEvent
    ? (typeof primaryEvent.payload.cover_url === 'string' ? primaryEvent.payload.cover_url : typeof primaryEvent.payload.coverUrl === 'string' ? primaryEvent.payload.coverUrl : null)
    : null;
  const eventBanner = primaryEvent
    ? (typeof primaryEvent.payload.banner_url === 'string' ? primaryEvent.payload.banner_url : typeof primaryEvent.payload.bannerUrl === 'string' ? primaryEvent.payload.bannerUrl : null)
    : null;

  const season: ActiveSeason = {
    ...baseActive,
    seasonKey: primaryPass?.key ?? baseActive.seasonKey,
    eventKey: primaryEvent?.key ?? baseActive.eventKey,
    promoCode: `${config.promoPrefix}${year}`.toUpperCase(),
    startAt: new Date(seasonWindow.startMs).toISOString(),
    endAt: new Date(seasonWindow.endMs).toISOString(),
    startMs: seasonWindow.startMs,
    endMs: seasonWindow.endMs,
    eventTitle: composeTitle(primaryEvent, baseActive.eventTitle, 'eventTitle'),
    passTitle: composeTitle(primaryPass, baseActive.passTitle, 'passTitle'),
    eventCoverUrl: eventCover,
    eventBannerUrl: eventBanner,
    passStartMs: passWindow.startMs,
    passEndMs: passWindow.endMs,
    eventStartMs: eventWindow.startMs,
    eventEndMs: eventWindow.endMs,
    decorationStartMs: decorationWindow.startMs,
    decorationEndMs: decorationWindow.endMs,
  };

  const passOverrides = collectPassOverrides([primaryPass, primarySeason]);
  const legacyRows = await (async () => {
    try {
      const { data } = await db()
        .schema('muzicmania')
        .from('season_pass_overrides')
        .select('tier,level,patch')
        .eq('season_key', season.seasonKey);
      return (Array.isArray(data) ? data : []) as PassRewardOverrideRow[];
    } catch {
      return [];
    }
  })();
  const mergedOverrides = [...passOverrides];
  for (const row of legacyRows) {
    if (row.tier !== 'free' && row.tier !== 'premium') continue;
    const level = Number(row.level);
    if (!Number.isFinite(level) || level < 1 || level > 100) continue;
    const existingIndex = mergedOverrides.findIndex((entry) => entry.tier === row.tier && entry.level === Math.trunc(level));
    if (existingIndex >= 0) continue;
    mergedOverrides.push({ tier: row.tier, level: Math.trunc(level), patch: isPlainObject(row.patch) ? row.patch : {} });
  }

  return {
    now,
    season,
    agenda,
    passRewardOverrides: mergedOverrides,
    passActive: Boolean(primaryPass),
    eventActive: Boolean(primaryEvent),
    upcomingSeasons: getUpcomingSeasons(now, 6).map((item) => toPublicSeason(item, now.getTime())),
    recentSeasons: getRecentSeasons(now, 6).map((item) => toPublicSeason(item, now.getTime())),
  };
}

export async function resolvePublicSeason(now: Date = new Date()): Promise<PublicSeasonSummary> {
  const resolved = await resolveAgendaContext(now, null);
  return toPublicSeason(resolved.season, now.getTime());
}

export async function resolveAgendaSeasonForContext(
  now: Date = new Date(),
  userId: string | null = null,
): Promise<ResolvedAgendaContext> {
  return resolveAgendaContext(now, userId);
}

export function seasonFallbackForMonth(month: number, year: number): ActiveSeason {
  return buildActiveSeason(getSeasonConfigForMonth(month), year);
}

export function allAgendaAutoDefinitions(year: number): Array<{ system: AgendaSystem; key: string; config: SeasonConfig }> {
  return AGENDA_SYSTEMS.map((system) => {
    const config = getSeasonConfigForMonth(1);
    return { system, key: autoKey(system, config, year), config };
  });
}

export { SEASON_CONFIGS };
