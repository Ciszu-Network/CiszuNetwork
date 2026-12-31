import { supabase } from '@/config/supabase';
import type { SeasonContextResponse } from '@/lib/seasonTypes';

async function authHeaders(): Promise<Record<string, string>> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function jsonFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = { ...(init.headers ?? {}), ...(await authHeaders()) };
  const res = await fetch(url, { ...init, headers, cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = typeof data?.error === 'string' ? data.error : `http_${res.status}`;
    const error = new Error(code) as Error & { code?: string; status?: number; payload?: unknown };
    error.code = code;
    error.status = res.status;
    error.payload = data;
    throw error;
  }
  return data as T;
}

export function fetchSeasonContext(): Promise<SeasonContextResponse> {
  return jsonFetch<SeasonContextResponse>('/api/season/context');
}

export function claimSeasonPassReward(input: { season_key: string; tier: 'free' | 'premium'; level: number }) {
  return jsonFetch<{ ok: boolean; result: Record<string, unknown>; reward_summary?: Record<string, unknown>; granted_items?: Array<Record<string, unknown>>; context: SeasonContextResponse }>('/api/season/pass/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function claimAllSeasonPassRewards(input: { season_key: string; tier: 'free' | 'premium' }) {
  return jsonFetch<{ ok: boolean; claimed: number; failed?: number; tier: 'free' | 'premium'; granted_items?: Array<Record<string, unknown>>; claimed_rewards?: Array<Record<string, unknown>>; context: SeasonContextResponse }>('/api/season/pass/claim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, all: true }),
  });
}

export function completeSeasonEvent(input: { event_key: string; score?: number; accuracy?: number }) {
  return jsonFetch<{ ok: boolean; already?: boolean; result?: Record<string, unknown>; completion?: Record<string, unknown>; granted_items?: Array<Record<string, unknown>>; context?: SeasonContextResponse }>('/api/season/event/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export function redeemSeasonPromo(code: string) {
  return jsonFetch<{ code: string; credited: number; balance: number; xp?: number; coins?: number; season_balance?: number; season_key?: string }>('/api/season/promo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
}

export function convertSeasonCoins(direction: 'beatz_to_coins' | 'coins_to_beatz', amount: number, idempotencyKey?: string) {
  return jsonFetch<{ ok: boolean; result: Record<string, unknown>; context: SeasonContextResponse }>('/api/season/convert', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ direction, amount, idempotency_key: idempotencyKey ?? globalThis.crypto.randomUUID() }),
  });
}

export function purchaseSeasonalItem(itemId: string, idempotencyKey?: string) {
  return jsonFetch<{ ok: boolean; result: Record<string, unknown>; context: SeasonContextResponse }>('/api/season/shop/purchase', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item_id: itemId, idempotency_key: idempotencyKey ?? globalThis.crypto.randomUUID() }),
  });
}

export function updateSeasonDecorations(enabled: boolean) {
  return jsonFetch<{ profile: Record<string, unknown> }>('/api/profile/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ season_decorations: enabled }),
  });
}

export function updateAgendaPreferences(preferences: { disabled_ids?: string[]; disabled_systems?: Array<'season' | 'pass' | 'event' | 'decoration'> }) {
  return jsonFetch<{ profile: Record<string, unknown> }>('/api/profile/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ agenda_preferences: preferences }),
  });
}
