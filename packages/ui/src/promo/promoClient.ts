'use client';

import type { PromoWebsite } from '@ciszunetwork/utils/redemption-codes';

const AUTH_KEY_RE = /(^|-)auth-token$/;

/** Lee el access_token de Supabase desde localStorage/sessionStorage (mismo patrón que DebugProvider). */
export function readPromoAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index) ?? '';
        if (!key.startsWith('sb-') || !AUTH_KEY_RE.test(key)) continue;
        const parsed = JSON.parse(storage.getItem(key) ?? '{}') as {
          access_token?: string;
          currentSession?: { access_token?: string };
        };
        const token = parsed.access_token ?? parsed.currentSession?.access_token;
        if (token) return token;
      }
    } catch {
      /* almacenamiento bloqueado */
    }
  }
  return null;
}

export function normalizePromoSite(site: string | undefined | null): PromoWebsite {
  const raw = String(site || '').trim().toLowerCase();
  if (raw === 'ciszu' || raw === 'network' || raw === 'ciszunetwork') return 'ciszunetwork';
  if (raw === 'bot' || raw === 'ciszubot') return 'ciszubot';
  if (raw === 'antony' || raw === 'ciszukoantony') return 'ciszukoantony';
  if (raw === 'muzic' || raw === 'muzicmania') return 'muzicmania';
  return 'ciszunetwork';
}

export async function resolvePromoToken(
  getToken?: () => Promise<string | null>,
): Promise<string | null> {
  if (getToken) {
    try {
      const token = await getToken();
      if (token) return token;
    } catch {
      /* continúa con almacenamiento */
    }
  }
  return readPromoAuthToken();
}

export async function promoApiFetch(
  path: string,
  init: RequestInit = {},
  getToken?: () => Promise<string | null>,
): Promise<Response> {
  const token = await resolvePromoToken(getToken);
  const headers = new Headers(init.headers ?? {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  return fetch(path, { ...init, headers, cache: 'no-store' });
}

export interface PromoSecretPayload {
  variant: string;
  channelName: string;
  message: string;
  url: string | null;
  code: string | null;
}

export function normalizeSecretFromAny(raw: unknown): PromoSecretPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const outer = raw as Record<string, unknown>;
  const inner = (outer.params && typeof outer.params === 'object' ? outer.params : outer) as Record<string, unknown>;
  const variantRaw = String(inner.variant ?? outer.variant ?? '').trim().toLowerCase();
  const variant = variantRaw || 'secret';
  const channelName =
    String(inner.channel_name ?? inner.channelName ?? outer.channel_name ?? '').trim() ||
    (variant.includes('antony') ? 'Ciszuko Antony' : variant.includes('ciszu') ? 'Ciszu Network' : 'Ciszu Network');
  const message =
    String(inner.message ?? outer.message ?? outer.label ?? '').trim() || `Secreto desbloqueado: ${channelName}`;
  const urlRaw = String(inner.url ?? outer.url ?? '').trim();
  const url = /^https?:\/\//i.test(urlRaw) ? urlRaw : null;
  const codeRaw = String(inner.code ?? outer.code ?? '').trim();
  return {
    variant,
    channelName,
    message,
    url,
    code: codeRaw || null,
  };
}

export const PROMO_SECRET_EVENT = 'ciszu:promo-secret';

export function dispatchPromoSecret(secret: PromoSecretPayload): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(PROMO_SECRET_EVENT, { detail: secret }));
}
