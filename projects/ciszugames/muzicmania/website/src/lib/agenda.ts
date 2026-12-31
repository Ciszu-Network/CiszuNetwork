import type { LocalizedText } from '@/lib/seasons';

export type AgendaSystem = 'season' | 'pass' | 'event' | 'decoration';
export type AgendaMode = 'replace' | 'adjacent';
export type AgendaSource = 'auto' | 'manual';

export const AGENDA_SYSTEMS: AgendaSystem[] = ['season', 'pass', 'event', 'decoration'];

export const AGENDA_SYSTEM_LABELS: Record<AgendaSystem, { es: string; en: string }> = {
  season: { es: 'Temporada', en: 'Season' },
  pass: { es: 'Pase', en: 'Pass' },
  event: { es: 'Evento', en: 'Event' },
  decoration: { es: 'Decoración', en: 'Decoration' },
};

export interface AgendaEntryPayload {
  slug?: string;
  track_id?: string;
  trackId?: string;
  cover_url?: string | null;
  banner_url?: string | null;
  rewards?: Record<string, unknown>;
  eventRewards?: Record<string, unknown>;
  items?: unknown[];
  colors?: Record<string, unknown>;
  currency?: Record<string, unknown>;
  song?: Record<string, unknown>;
  decorations?: Record<string, unknown>;
  passRewardOverrides?: Array<{ tier?: string; level?: number; patch?: Record<string, unknown> }>;
  pass_reward_overrides?: Array<{ tier?: string; level?: number; patch?: Record<string, unknown> }>;
  missions?: unknown[];
  promoPrefix?: string;
  promoRewards?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface AgendaEntryPublic {
  id: string;
  key: string;
  system: AgendaSystem;
  source: AgendaSource;
  mode: AgendaMode;
  title: string;
  titleEs: string;
  description: string;
  descriptionEs: string;
  startsAt: string | null;
  endsAt: string | null;
  indefinite: boolean;
  priority: number;
  festivity: string | null;
  exclusive: boolean;
  payload: AgendaEntryPayload;
  active?: boolean;
  disabled?: boolean;
  autoMonth?: number;
  autoYear?: number;
}

export interface AgendaPreferences {
  disabled_ids?: string[];
  disabled_systems?: AgendaSystem[];
}

export interface AgendaState {
  now: string;
  active: Record<AgendaSystem, AgendaEntryPublic[]>;
  available: Record<AgendaSystem, AgendaEntryPublic[]>;
  upcoming: AgendaEntryPublic[];
  preferences: AgendaPreferences;
}

export function localizedAgendaText(en: string, es: string, lang?: string | null): string {
  if (String(lang ?? 'es').toLowerCase().startsWith('es')) return es || en;
  return en || es;
}

export function agendaEntryTitle(entry: Pick<AgendaEntryPublic, 'title' | 'titleEs'>, lang?: string | null): string {
  return localizedAgendaText(entry.title, entry.titleEs, lang);
}

export function agendaSystemLabel(system: AgendaSystem, lang?: string | null): string {
  const label = AGENDA_SYSTEM_LABELS[system] ?? { es: system, en: system };
  return String(lang ?? 'es').toLowerCase().startsWith('es') ? label.es : label.en;
}

export function agendaModeLabel(mode: AgendaMode, lang?: string | null): string {
  const es = String(lang ?? 'es').toLowerCase().startsWith('es');
  if (mode === 'replace') return es ? 'Reemplazo' : 'Replace';
  return es ? 'Adyacente' : 'Adjacent';
}

export function isAgendaEntryActive(entry: Pick<AgendaEntryPublic, 'startsAt' | 'endsAt'>, nowMs: number = Date.now()): boolean {
  if (entry.startsAt) {
    const start = Date.parse(entry.startsAt);
    if (Number.isFinite(start) && start > nowMs) return false;
  }
  if (entry.endsAt) {
    const end = Date.parse(entry.endsAt);
    if (Number.isFinite(end) && end < nowMs) return false;
  }
  return true;
}

export function localizedFromInput(value: unknown, fallback?: LocalizedText): LocalizedText {
  if (typeof value === 'string' && value.trim()) return { en: value.trim(), es: value.trim() };
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const en = typeof obj.en === 'string' && obj.en.trim() ? obj.en.trim() : typeof obj.es === 'string' && obj.es.trim() ? obj.es.trim() : '';
    const es = typeof obj.es === 'string' && obj.es.trim() ? obj.es.trim() : en;
    if (en) return { en, es };
  }
  return fallback ?? { en: '', es: '' };
}
