/**
 * Códigos de canjeo PROMO / CC — backend compartido para las 4 webs.
 *
 * Las rutas de cada web son envoltorios mínimos:
 *   app/api/promo/[...path]/route.ts
 *
 * Endpoints (bajo /api/promo):
 *   GET  me                → recompensas activas, historial, código creador, telemetría
 *   POST redeem { code }   → canje atómico + entrega automática de recompensas
 *   POST creator-code      → quitar el código de creador activo
 *   POST request           → solicitud desde /contact (código de creador / cuenta CC)
 *   GET  staff?view=...    → panel staff (requiere rol admin+ y step-up)
 *   POST staff { action }  → crear/editar/expirar/reactivar/eliminar/aprobar/probar/etiquetar
 */

import { createHash, randomInt } from 'crypto';
import { createRateLimiter } from './rateLimit';
import {
  detectPromoBadWord,
  describePromoReward,
  isValidPromoCode,
  normalizePromoCategory,
  normalizePromoChannel,
  normalizePromoRewardType,
  promoCodeStatus,
  promoErrorMessage,
  PROMO_WEBSITE_LABELS,
  PROMO_WEBSITES,
  type PromoCategory,
  type PromoCodePublic,
  type PromoKind,
  type PromoReward,
  type PromoRewardType,
  type PromoWebsite,
} from './redemptionCodes';

export interface PromoAuthUser {
  userId: string;
  email?: string;
  token?: string;
}

export interface PromoRouteDeps {
  website: PromoWebsite;
  authenticate: (request: Request) => Promise<PromoAuthUser | null>;
  verifyStaffElevation: (userId: string, token: string | null) => boolean;
}

interface RestConfig {
  url: string;
  key: string;
}

interface RestResult {
  ok: boolean;
  status: number;
  data: unknown;
  text: string;
  headers: Headers;
}

interface PromoRow extends PromoCodePublic {
  [key: string]: unknown;
}

type JsonRecord = Record<string, unknown>;

const RANK: Record<string, number> = { owner: 100, admin: 50, mod: 30, bot: 30 };
const VALID_SITES = new Set<string>(PROMO_WEBSITES);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const redeeemLimiter = createRateLimiter({ windowMs: 60_000, max: 12 });
const requestLimiter = createRateLimiter({ windowMs: 60_000, max: 5 });
const staffLimiter = createRateLimiter({ windowMs: 60_000, max: 90 });

function json(body: JsonRecord, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function restConfig(): RestConfig | null {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) return null;
  return { url, key };
}

function ipOf(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'unknown';
}

function hashIp(request: Request): string {
  return createHash('sha256').update(`${ipOf(request)}|ciszu-promo`).digest('hex').slice(0, 32);
}

function todayUtcDate(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function startOfUtcDayIso(now = new Date()): string {
  return `${now.toISOString().slice(0, 10)}T00:00:00.000Z`;
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value.trim());
}

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function asString(value: unknown, max = 200): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function asInt(value: unknown, fallback: number): number {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

function asStringArray(value: unknown, opts: { upper?: boolean; lower?: boolean; max?: number } = {}): string[] {
  const raw: unknown[] = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(/[,\n;]+/)
      : [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    let v = item.trim();
    if (!v) continue;
    if (opts.upper) v = v.toUpperCase();
    if (opts.lower) v = v.toLowerCase();
    if (opts.max && v.length > opts.max) v = v.slice(0, opts.max);
    if (!out.includes(v)) out.push(v);
  }
  return out;
}

async function restFetch(
  config: RestConfig,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'HEAD',
  path: string,
  opts: { schema?: string; body?: unknown; prefer?: string; headers?: Record<string, string> } = {},
): Promise<RestResult> {
  const schema = opts.schema ?? 'public';
  const headers: Record<string, string> = {
    apikey: config.key,
    Authorization: `Bearer ${config.key}`,
    Accept: 'application/json',
    ...(method === 'GET' || method === 'HEAD' ? { 'Accept-Profile': schema } : { 'Content-Profile': schema }),
    ...(opts.prefer ? { Prefer: opts.prefer } : {}),
    ...(opts.headers ?? {}),
  };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  try {
    const res = await fetch(`${config.url}/rest/v1/${path}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
    });
    const text = await res.text().catch(() => '');
    let data: unknown = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    return { ok: res.ok, status: res.status, data, text, headers: res.headers };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      data: null,
      text: error instanceof Error ? error.message : 'network_error',
      headers: new Headers(),
    };
  }
}

function errorText(result: RestResult): string {
  const data = result.data;
  if (data && typeof data === 'object') {
    const rec = data as JsonRecord;
    if (typeof rec.message === 'string') return rec.message;
    if (typeof rec.error_description === 'string') return rec.error_description;
    if (typeof rec.error === 'string') return rec.error;
  }
  return result.text || `http_${result.status}`;
}

const RPC_ERROR_CODES = [
  'invalid_code',
  'invalid_site',
  'wrong_scope',
  'expired',
  'not_started',
  'account_filtered',
  'limit_reached',
  'already_redeemed',
  'daily_cooldown',
  'cc_store_only',
  'creator_code_active',
  'concurrency_limit',
  'not_approved',
  'already_has_item',
  'already_has_discount',
  'already_has_plan',
  'unauthorized',
] as const;

function rpcErrorCode(message: string): string {
  for (const code of RPC_ERROR_CODES) {
    if (message.includes(code)) return code;
  }
  return 'unknown';
}

async function countRows(
  config: RestConfig,
  schema: string,
  table: string,
  query: string,
  idColumn = 'id',
): Promise<number> {
  const res = await fetch(`${config.url}/rest/v1/${table}?select=${idColumn}&${query}`, {
    method: 'HEAD',
    headers: {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      Accept: 'application/json',
      'Accept-Profile': schema,
      Prefer: 'count=exact',
      Range: '0-0',
    },
    cache: 'no-store',
  });
  const range = res.headers.get('content-range') ?? '';
  const total = range.split('/')[1];
  const parsed = Number(total);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function getPromoRow(config: RestConfig, code: string): Promise<PromoRow | null> {
  const res = await restFetch(
    config,
    'GET',
    `promo_codes?select=*&code=eq.${encodeURIComponent(code)}&limit=1`,
  );
  if (!res.ok) return null;
  const rows = Array.isArray(res.data) ? (res.data as PromoRow[]) : [];
  return rows[0] ?? null;
}

async function listPromoRows(config: RestConfig, limit = 300): Promise<PromoRow[]> {
  const res = await restFetch(
    config,
    'GET',
    `promo_codes?select=*&order=created_at.desc&limit=${Math.max(1, Math.min(1000, limit))}`,
  );
  return res.ok && Array.isArray(res.data) ? (res.data as PromoRow[]) : [];
}

async function getProfile(
  config: RestConfig,
  schema: string,
  userId: string,
): Promise<{ username?: string | null; display_name?: string | null; country?: string | null; email?: string | null } | null> {
  if (!VALID_SITES.has(schema)) return null;
  const res = await restFetch(
    config,
    'GET',
    `profiles?select=username,display_name,country,email&id=eq.${encodeURIComponent(userId)}&limit=1`,
    { schema },
  );
  if (!res.ok || !Array.isArray(res.data)) return null;
  return (res.data[0] as { username?: string | null; display_name?: string | null; country?: string | null; email?: string | null }) ?? null;
}

async function getRole(config: RestConfig, userId: string, website: string): Promise<string> {
  const res = await restFetch(
    config,
    'GET',
    `user_roles?select=role&user_id=eq.${encodeURIComponent(userId)}&website=eq.${encodeURIComponent(website)}&limit=1`,
  );
  if (!res.ok || !Array.isArray(res.data)) return '';
  const row = res.data[0] as { role?: unknown } | undefined;
  return typeof row?.role === 'string' ? row.role : '';
}

async function writeAudit(
  config: RestConfig,
  entry: {
    code_id?: string | null;
    code?: string | null;
    action: string;
    actor_id?: string | null;
    actor_email?: string | null;
    actor_label?: string | null;
    actor_role?: string | null;
    actor_website?: string | null;
    details?: JsonRecord;
  },
): Promise<void> {
  await restFetch(config, 'POST', 'promo_code_audit', {
    prefer: 'return=minimal',
    body: {
      code_id: entry.code_id ?? null,
      code: entry.code ?? null,
      action: entry.action,
      actor_id: entry.actor_id ?? null,
      actor_email: entry.actor_email ?? null,
      actor_label: entry.actor_label ?? null,
      actor_role: entry.actor_role ?? null,
      actor_website: entry.actor_website ?? null,
      details: entry.details ?? {},
    },
  });
}

async function actorLabelFor(config: RestConfig, user: PromoAuthUser, website: string, role: string): Promise<string> {
  const profile = await getProfile(config, website, user.userId);
  const label = profile?.display_name || profile?.username || user.email || user.userId;
  return label || `staff ${role}`;
}

/* -------------------------------------------------------------------------- */
/* Validación / normalización                                                 */
/* -------------------------------------------------------------------------- */

interface NormalizedReward extends PromoReward {
  type: PromoRewardType;
  channel: string;
  params: JsonRecord;
}

function normalizeReward(
  raw: unknown,
  website: PromoWebsite,
  code: string,
  creatorLabel: string,
): { ok: true; reward: NormalizedReward } | { ok: false; error: string } {
  const rec = asRecord(raw);
  const type = normalizePromoRewardType(rec.type ?? rec.tipo);
  if (!type) return { ok: false, error: 'invalid_reward_type' };
  const params = asRecord(rec.params ?? rec.data);

  if (type === 'secret') {
    const channel = normalizePromoChannel(rec.channel, 'all');
    if (!channel) return { ok: false, error: 'invalid_reward_channel' };
    const next: JsonRecord = { ...params };
    next.variant = asString(next.variant, 60).toLowerCase().replace(/[^a-z0-9_-]/g, '') || code.toLowerCase();
    if (!asString(next.message, 240)) next.message = `Secreto desbloqueado: ${asString(next.channel_name, 80) || code}`;
    if (next.url !== undefined && next.url !== null && next.url !== '') {
      const url = asString(next.url, 300);
      if (!/^https?:\/\//i.test(url)) return { ok: false, error: 'invalid_reward_url' };
      next.url = url;
    } else {
      delete next.url;
    }
    if (next.channel_name !== undefined) next.channel_name = asString(next.channel_name, 80);
    return { ok: true, reward: { type, channel, params: next } };
  }

  if (type === 'beatz') {
    const channel = normalizePromoChannel(rec.channel, 'muzicmania');
    if (channel !== 'muzicmania') return { ok: false, error: 'invalid_reward_channel' };
    const amount = asInt(params.amount ?? params.points, 0);
    if (!Number.isInteger(amount) || amount < 1 || amount > 10_000_000) {
      return { ok: false, error: 'invalid_reward_amount' };
    }
    return { ok: true, reward: { type, channel: 'muzicmania', params: { ...params, amount } } };
  }

  if (type === 'item') {
    const channel = normalizePromoChannel(rec.channel, 'muzicmania');
    if (channel !== 'muzicmania') return { ok: false, error: 'invalid_reward_channel' };
    const itemId = asString(params.item_id, 64);
    const itemSlug = asString(params.item_slug ?? params.slug ?? params.item, 120);
    if (!itemSlug && !isUuid(itemId)) return { ok: false, error: 'invalid_reward_item' };
    const next: JsonRecord = { ...params };
    if (itemId && isUuid(itemId)) next.item_id = itemId.trim();
    if (itemSlug) next.item_slug = itemSlug;
    if (params.name !== undefined) next.name = asString(params.name, 80);
    return { ok: true, reward: { type, channel: 'muzicmania', params: next } };
  }

  if (type === 'discount') {
    const channel = normalizePromoChannel(rec.channel, 'all');
    if (!channel) return { ok: false, error: 'invalid_reward_channel' };
    const rawDiscountCode = asString(params.discount_code ?? params.discountCode ?? params.codigo ?? '', 40).toUpperCase();
    const rawDiscountId = asString(params.discount_id ?? params.discountId ?? '', 64).trim();
    const discountCode = rawDiscountCode ? rawDiscountCode.replace(/[^A-Z0-9_-]/g, '') : '';
    const discountId = isUuid(rawDiscountId) ? rawDiscountId : '';
    const percentRaw = params.percent ?? params.discount_percent;
    const percent = percentRaw !== undefined && percentRaw !== '' ? asInt(percentRaw, 0) : 0;
    if (discountCode && !/^[A-Z0-9_-]{2,40}$/.test(discountCode)) {
      return { ok: false, error: 'invalid_reward_discount' };
    }
    if (discountId || discountCode) {
      const next: JsonRecord = { ...params, percent: percent > 0 ? percent : null };
      if (discountCode) next.discount_code = discountCode;
      if (discountId) next.discount_id = discountId;
      delete next.discountId;
      if (params.applies_to !== undefined) next.applies_to = asString(params.applies_to, 80);
      if (percent < 0 || percent > 100) return { ok: false, error: 'invalid_reward_discount' };
      return { ok: true, reward: { type, channel, params: next } };
    }
    if (!Number.isInteger(percent) || percent < 1 || percent > 100) {
      return { ok: false, error: 'invalid_reward_discount' };
    }
    const next: JsonRecord = { ...params, percent };
    if (params.applies_to !== undefined) next.applies_to = asString(params.applies_to, 80);
    return { ok: true, reward: { type, channel, params: next } };
  }

  if (type === 'plan') {
    const explicitChannel = normalizePromoChannel(rec.channel, '');
    const channel =
      explicitChannel && explicitChannel !== 'all'
        ? explicitChannel
        : website === 'muzicmania' || website === 'ciszubot'
          ? website
          : '';
    if (!channel || (channel !== 'muzicmania' && channel !== 'ciszubot')) {
      return { ok: false, error: 'invalid_reward_channel' };
    }
    const plan = asString(params.plan ?? params.plan_id, 32).toLowerCase();
    if (!plan || !/^[a-z0-9_-]{2,32}$/.test(plan)) return { ok: false, error: 'invalid_reward_plan' };
    return { ok: true, reward: { type, channel, params: { ...params, plan } } };
  }

  if (type === 'creator') {
    const channel = normalizePromoChannel(rec.channel, 'all');
    if (!channel) return { ok: false, error: 'invalid_reward_channel' };
    const next: JsonRecord = { ...params };
    if (!asString(next.label, 80)) next.label = creatorLabel || code;
    return { ok: true, reward: { type, channel, params: next } };
  }

  const channel = normalizePromoChannel(rec.channel, 'all');
  if (!channel) return { ok: false, error: 'invalid_reward_channel' };
  return { ok: true, reward: { type: 'custom', channel, params } };
}

function validateUuidArray(value: unknown): { ok: boolean; value: string[] } {
  const list = asStringArray(value);
  for (const item of list) {
    if (!isUuid(item)) return { ok: false, value: [] };
  }
  return { ok: true, value: list.map((item) => item.trim()) };
}

function parseDateInput(value: unknown): { ok: boolean; value: string | null } {
  if (value === undefined || value === null || value === '') return { ok: true, value: null };
  if (typeof value !== 'string' && typeof value !== 'number') return { ok: false, value: null };
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return { ok: false, value: null };
  return { ok: true, value: date.toISOString() };
}

function generateRandomCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  // randomInt usa CSPRNG con muestreo por rechazo (sin sesgo de módulo).
  for (let i = 0; i < 8; i += 1) out += alphabet[randomInt(0, alphabet.length)];
  return out;
}

async function resolveCode(
  config: RestConfig,
  rawCode: unknown,
): Promise<{ ok: true; code: string } | { ok: false; status: number; error: string }> {
  if (rawCode !== undefined && rawCode !== null && String(rawCode).trim() !== '') {
    const code = isValidPromoCode(String(rawCode));
    if (!code) return { ok: false, status: 400, error: 'invalid_code_format' };
    if (detectPromoBadWord(code)) return { ok: false, status: 400, error: 'bad_word' };
    const existing = await getPromoRow(config, code);
    if (existing) return { ok: false, status: 409, error: 'code_exists' };
    return { ok: true, code };
  }
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const code = generateRandomCode();
    if (detectPromoBadWord(code)) continue;
    const existing = await getPromoRow(config, code);
    if (!existing) return { ok: true, code };
  }
  return { ok: false, status: 500, error: 'code_generation_failed' };
}

interface CodeInputContext {
  website: PromoWebsite;
  actor: PromoAuthUser;
  role: string;
  actorLabel: string;
  forceScopeWebsite: boolean;
}

async function buildCodeRow(
  config: RestConfig,
  body: JsonRecord,
  ctx: CodeInputContext,
): Promise<{ ok: true; row: JsonRecord } | { ok: false; status: number; error: string }> {
  const kindRaw = asString(body.kind, 20).toLowerCase();
  const kind: PromoKind = kindRaw === 'cc' || kindRaw.includes('cc') ? 'cc' : 'promo';
  const rawCategory = body.category ?? body.categoria;
  const category: PromoCategory = rawCategory === undefined || rawCategory === '' ? 'general' : normalizePromoCategory(rawCategory) ?? 'general';

  const description = asString(body.description, 500);
  const creatorUsername = asString(body.creatorUsername ?? body.creator_username, 80) || null;
  const creatorLabel = asString(body.creatorLabel ?? body.creator_label, 80) || creatorUsername;

  const rawRewards = body.rewards ?? body.recompensas;
  if (!Array.isArray(rawRewards) || rawRewards.length === 0) {
    return { ok: false, status: 400, error: 'rewards_required' };
  }
  if (rawRewards.length > 12) return { ok: false, status: 400, error: 'too_many_rewards' };

  const codeResult = await resolveCode(config, body.code);
  if (!codeResult.ok) return codeResult;

  const rewards: NormalizedReward[] = [];
  for (const raw of rawRewards) {
    const normalized = normalizeReward(raw, ctx.website, codeResult.code, creatorLabel || codeResult.code);
    if (!normalized.ok) return { ok: false, status: 400, error: normalized.error };
    rewards.push(normalized.reward);
  }
  const discountLinkError = await validateRewardDiscountLinks(config, rewards);
  if (discountLinkError) return { ok: false, status: 400, error: discountLinkError };

  // Alcance: la creación web (panel staff) solo puede tener alcance de ESA web.
  let scopeWebsites: string[];
  if (ctx.forceScopeWebsite) {
    scopeWebsites = [ctx.website];
  } else {
    const rawScope = asStringArray(body.scopeWebsites ?? body.scope_websites, { lower: true });
    if (rawScope.length === 0) scopeWebsites = ['all'];
    else {
      scopeWebsites = [];
      for (const s of rawScope) {
        const normalized = normalizePromoChannel(s, '');
        if (!normalized) return { ok: false, status: 400, error: 'invalid_scope' };
        if (!scopeWebsites.includes(normalized)) scopeWebsites.push(normalized);
      }
      if (scopeWebsites.includes('all')) scopeWebsites = ['all'];
    }
  }

  const startsParsed = parseDateInput(body.startsAt ?? body.starts_at);
  if (!startsParsed.ok) return { ok: false, status: 400, error: 'invalid_starts_at' };
  const startsAt = startsParsed.value ?? new Date().toISOString();

  const validityRaw = asInt(body.validityMinutes ?? body.validity_minutes, 0);
  const validityMinutes = validityRaw > 0 ? validityRaw : null;
  const expiresParsed = parseDateInput(body.expiresAt ?? body.expires_at);
  if (!expiresParsed.ok) return { ok: false, status: 400, error: 'invalid_expires_at' };
  let expiresAt = expiresParsed.value;
  if (!expiresAt && validityMinutes) {
    expiresAt = new Date(Date.parse(startsAt) + validityMinutes * 60_000).toISOString();
  }
  if (expiresAt && Date.parse(expiresAt) <= Date.now()) {
    return { ok: false, status: 400, error: 'expires_in_past' };
  }
  if (expiresAt && Date.parse(expiresAt) <= Date.parse(startsAt)) {
    return { ok: false, status: 400, error: 'invalid_expiry_window' };
  }

  const maxRedemptions = Math.max(0, asInt(body.maxRedemptions ?? body.max_redemptions, 0));
  if (maxRedemptions > 5_000_000) return { ok: false, status: 400, error: 'invalid_max_redemptions' };

  const dailyReset = kind === 'cc';
  const perAccountLimit = kind === 'cc' ? 1 : 1;
  const maxConcurrentAccounts =
    kind === 'cc' ? Math.max(0, asInt(body.maxConcurrentAccounts ?? body.max_concurrent_accounts, 0)) : 0;

  const allowedCountries = asStringArray(body.allowedCountries ?? body.allowed_countries, { upper: true, max: 8 });
  const blockedCountries = asStringArray(body.blockedCountries ?? body.blocked_countries, { upper: true, max: 8 });
  const allowedUserResult = validateUuidArray(body.allowedUserIds ?? body.allowed_user_ids);
  if (!allowedUserResult.ok) return { ok: false, status: 400, error: 'invalid_user_ids' };
  const blockedUserResult = validateUuidArray(body.blockedUserIds ?? body.blocked_user_ids);
  if (!blockedUserResult.ok) return { ok: false, status: 400, error: 'invalid_user_ids' };
  const requiredTags = asStringArray(body.requiredTags ?? body.required_tags, { lower: true, max: 32 });
  if (kind === 'cc' && !requiredTags.includes('cc')) requiredTags.push('cc');

  const roleRank = RANK[ctx.role] ?? 0;
  const autoApproved = roleRank >= 100;
  const nowIso = new Date().toISOString();

  const row: JsonRecord = {
    code: codeResult.code,
    kind,
    category,
    description,
    scope_websites: scopeWebsites,
    rewards,
    starts_at: startsAt,
    expires_at: expiresAt,
    validity_minutes: validityMinutes,
    max_redemptions: maxRedemptions,
    per_account_limit: perAccountLimit,
    daily_reset: dailyReset,
    max_concurrent_accounts: maxConcurrentAccounts,
    allowed_countries: allowedCountries,
    blocked_countries: blockedCountries,
    allowed_user_ids: allowedUserResult.value,
    blocked_user_ids: blockedUserResult.value,
    required_tags: requiredTags,
    creator_username: creatorUsername,
    creator_label: creatorLabel,
    created_by: ctx.actor.userId,
    created_by_email: ctx.actor.email ?? null,
    created_by_label: ctx.actorLabel,
    created_by_role: ctx.role,
    created_website: ctx.website,
    created_via: 'web_staff',
    created_at: nowIso,
    updated_at: nowIso,
    approval_status: autoApproved ? 'approved' : 'pending',
    approved_by: autoApproved ? ctx.actor.userId : null,
    approved_by_email: autoApproved ? ctx.actor.email ?? null : null,
    approved_at: autoApproved ? nowIso : null,
    approval_note: autoApproved ? null : 'Pendiente de aprobación por un superior (owner).',
    active: autoApproved,
    expired_at: null,
    expired_by: null,
    reactivated_at: null,
    reactivated_by: null,
    deleted_at: null,
    deleted_by: null,
    times_redeemed: 0,
  };
  return { ok: true, row };
}

/* -------------------------------------------------------------------------- */
/* Entrega de recompensas                                                     */
/* -------------------------------------------------------------------------- */

interface DeliverySummary {
  type: string;
  channel: string;
  label: string;
  amount?: number;
  balance?: number;
  item?: string;
  variant?: string;
  params?: JsonRecord;
}

async function upsertUserReward(
  config: RestConfig,
  payload: {
    user_id: string;
    code_id: string | null;
    redemption_id: string | null;
    type: string;
    channel: string;
    reward_key: string;
    params: JsonRecord;
    active?: boolean;
    expires_at?: string | null;
  },
): Promise<boolean> {
  const res = await restFetch(config, 'POST', 'promo_user_rewards?on_conflict=user_id,reward_key', {
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      ...payload,
      active: payload.active ?? true,
      expires_at: payload.expires_at ?? null,
      updated_at: new Date().toISOString(),
    },
  });
  return res.ok;
}

/** Comprueba si la cuenta ya posee una recompensa concreta (clave única user_id,reward_key). */
async function userRewardExists(
  config: RestConfig,
  userId: string,
  rewardKey: string,
): Promise<boolean> {
  const res = await restFetch(
    config,
    'GET',
    `promo_user_rewards?select=id&user_id=eq.${encodeURIComponent(userId)}&reward_key=eq.${encodeURIComponent(rewardKey)}&limit=1`,
  );
  return Boolean(res.ok && Array.isArray(res.data) && res.data.length > 0);
}

async function findDiscountForReward(
  config: RestConfig,
  params: JsonRecord,
  codeRow?: PromoRow,
  percent = 0,
): Promise<JsonRecord | null> {
  const rawId = asString(params.discount_id ?? params.discountId, 64).trim();
  const rawCode = asString(params.discount_code ?? params.discountCode ?? '', 40).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  let row: JsonRecord | null = null;
  if (isUuid(rawId)) {
    const byId = await restFetch(config, 'GET', `discounts?select=*&id=eq.${encodeURIComponent(rawId)}&limit=1`);
    if (byId.ok && Array.isArray(byId.data) && byId.data[0]) row = asRecord(byId.data[0]);
  }
  if (!row && rawCode) {
    const byCode = await restFetch(config, 'GET', `discounts?select=*&code=eq.${encodeURIComponent(rawCode)}&limit=1`);
    if (byCode.ok && Array.isArray(byCode.data) && byCode.data[0]) row = asRecord(byCode.data[0]);
  }
  if (row) return row;
  if (!codeRow || !rawCode) return null;
  // Permite enlazar un código de descuento particular que aún no exista:
  // se crea de forma determinista al entregar la recompensa.
  const nowIso = new Date().toISOString();
  const derivedCode = rawCode;
  const payload = {
    code: derivedCode,
    name: `Descuento particular ${derivedCode}`,
    description: `Descuento particular generado por la recompensa del código ${codeRow.code}.`,
    state: 'particular',
    reason: `Descuento particular otorgado por el código de canjeo ${codeRow.code}.`,
    percent: Math.max(1, Math.min(100, percent || 1)),
    scope_websites: Array.isArray(codeRow.scope_websites) ? codeRow.scope_websites : ['all'],
    target_types: ['all'],
    target_ids: [],
    conditions: {},
    starts_at: nowIso,
    expires_at: null,
    max_redemptions: 0,
    per_account_limit: 0,
    created_by: codeRow.created_by ?? null,
    created_by_email: codeRow.created_by_email ?? null,
    created_by_label: `Código ${codeRow.code}`,
    created_by_role: 'system',
    created_website: codeRow.created_website || 'global',
    created_via: 'promo_code',
    approval_status: 'approved',
    approved_by: codeRow.created_by ?? null,
    approved_by_email: codeRow.created_by_email ?? null,
    approved_at: nowIso,
    active: true,
    created_at: nowIso,
    updated_at: nowIso,
  };
  const insert = await restFetch(config, 'POST', 'discounts?on_conflict=code', {
    prefer: 'resolution=ignore-duplicates,return=representation',
    body: payload,
  });
  if (insert.ok && Array.isArray(insert.data) && insert.data[0]) return asRecord(insert.data[0]);
  const retry = await restFetch(config, 'GET', `discounts?select=*&code=eq.${encodeURIComponent(rawCode)}&limit=1`);
  if (retry.ok && Array.isArray(retry.data) && retry.data[0]) return asRecord(retry.data[0]);
  return null;
}

async function validateRewardDiscountLinks(config: RestConfig, rewards: NormalizedReward[]): Promise<string | null> {
  for (const reward of rewards) {
    if (reward.type !== 'discount') continue;
    const params = reward.params ?? {};
    const discountId = asString(params.discount_id, 64).trim();
    const discountCode = asString(params.discount_code, 40).trim().toUpperCase();
    if (!discountId && !discountCode) continue;
    if (discountCode && !/^[A-Z0-9_-]{2,40}$/.test(discountCode)) return 'invalid_reward_discount_link';
    if (discountId && !isUuid(discountId)) return 'invalid_reward_discount_link';
    const row = await findDiscountForReward(config, params);
    if (!row || row.deleted_at) {
      // Los vínculos explícitos (discount_code/discount_id) deben apuntar a un
      // descuento existente; el porcentaje inline legacy se convierte aparte en
      // un descuento particular determinista.
      return 'invalid_reward_discount_link';
    }
  }
  return null;
}

function discountTargetTypesFromLegacy(appliesTo: string): string[] {
  const value = appliesTo.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!value || value === 'all' || value === 'general' || value === 'todo') return ['all'];
  if (value.includes('premium') || value.includes('plan') || value.includes('suscrip')) return ['premium_plan'];
  if (value.includes('beatz') || value.includes('paquete') || value.includes('credito') || value.includes('points')) return ['points_package'];
  if (value.includes('tienda') || value.includes('item') || value.includes('articulo')) return ['shop_item'];
  if (value.includes('donacion') || value.includes('donation')) return ['donation'];
  return ['all'];
}

async function ensureInlineDiscount(
  config: RestConfig,
  codeRow: PromoRow,
  params: JsonRecord,
  percent: number,
  index: number,
): Promise<JsonRecord | null> {
  const derivedCode = `DISC-${codeRow.code}-${index + 1}`.toUpperCase().slice(0, 40);
  const existing = await restFetch(config, 'GET', `discounts?select=*&code=eq.${encodeURIComponent(derivedCode)}&limit=1`);
  if (existing.ok && Array.isArray(existing.data) && existing.data[0]) return asRecord(existing.data[0]);
  const appliesTo = asString(params.applies_to, 80);
  const nowIso = new Date().toISOString();
  const payload = {
    code: derivedCode,
    name: `Descuento particular ${derivedCode}`,
    description: `Descuento particular por recompensa del código ${codeRow.code}${appliesTo ? ` (${appliesTo})` : ''}.`,
    state: 'particular',
    reason: `Descuento particular otorgado por el código de canjeo ${codeRow.code}.`,
    percent: Math.max(1, Math.min(100, percent)),
    scope_websites: Array.isArray(codeRow.scope_websites) ? codeRow.scope_websites : ['all'],
    target_types: discountTargetTypesFromLegacy(appliesTo),
    target_ids: [],
    conditions: {},
    starts_at: nowIso,
    expires_at: null,
    max_redemptions: 0,
    per_account_limit: 0,
    created_by: codeRow.created_by ?? null,
    created_by_email: codeRow.created_by_email ?? null,
    created_by_label: `Código ${codeRow.code}`,
    created_by_role: 'system',
    created_website: codeRow.created_website || 'global',
    created_via: 'promo_code',
    approval_status: 'approved',
    approved_by: codeRow.created_by ?? null,
    approved_by_email: codeRow.created_by_email ?? null,
    approved_at: nowIso,
    active: true,
    created_at: nowIso,
    updated_at: nowIso,
  };
  const insert = await restFetch(config, 'POST', 'discounts?on_conflict=code', {
    prefer: 'resolution=ignore-duplicates,return=representation',
    body: payload,
  });
  if (insert.ok && Array.isArray(insert.data) && insert.data[0]) return asRecord(insert.data[0]);
  const retry = await restFetch(config, 'GET', `discounts?select=*&code=eq.${encodeURIComponent(derivedCode)}&limit=1`);
  if (retry.ok && Array.isArray(retry.data) && retry.data[0]) return asRecord(retry.data[0]);
  return null;
}

async function resolveItemByKey(
  config: RestConfig,
  params: JsonRecord,
): Promise<{ id: string; name: string; slug: string } | null> {
  const itemId = asString(params.item_id, 64);
  if (isUuid(itemId)) {
    const res = await restFetch(
      config,
      'GET',
      `shop_items?select=id,name,slug&id=eq.${encodeURIComponent(itemId)}&limit=1`,
      { schema: 'muzicmania' },
    );
    if (res.ok && Array.isArray(res.data) && res.data[0]) return res.data[0] as { id: string; name: string; slug: string };
  }
  const key = asString(params.item_slug ?? params.slug ?? params.item, 120);
  if (!key) return null;
  const safe = encodeURIComponent(key);
  const res = await restFetch(
    config,
    'GET',
    `shop_items?select=id,name,slug&or=(slug.eq.${safe},asset_key.eq.${safe})&limit=1`,
    { schema: 'muzicmania' },
  );
  if (res.ok && Array.isArray(res.data) && res.data[0]) return res.data[0] as { id: string; name: string; slug: string };
  return null;
}

async function deliverRewards(
  config: RestConfig,
  codeRow: PromoRow,
  redemptionId: string,
  userId: string,
): Promise<{ deliveries: DeliverySummary[]; balance: number | null; warnings: string[] }> {
  const rawRewards = Array.isArray(codeRow.rewards) ? codeRow.rewards : [];
  const deliveries: DeliverySummary[] = [];
  const warnings: string[] = [];
  let balance: number | null = null;
  let beatzIndex = 0;

  for (let index = 0; index < rawRewards.length; index += 1) {
    const reward = rawRewards[index] as PromoReward;
    const type = normalizePromoRewardType(reward?.type) ?? 'custom';
    const channel = normalizePromoChannel(reward?.channel, 'all') ?? 'all';
    const params = asRecord(reward?.params);
    const label = describePromoReward(reward);

    try {
      if (type === 'secret') {
        const variant = asString(params.variant, 60) || codeRow.code.toLowerCase();
        const rewardKey = `secret:${variant}`;
        // El secreto se entrega/rebota solo la primera vez que la cuenta lo obtiene.
        // Si ya existe, se mantiene activo en /api/promo/me para el botón manual
        // "Ver secreto", pero no se re-incluye en deliveries ni re-dispara el overlay.
        const alreadyOwned = await userRewardExists(config, userId, rewardKey);
        const ok = await upsertUserReward(config, {
          user_id: userId,
          code_id: codeRow.id,
          redemption_id: redemptionId,
          type: 'secret',
          channel,
          reward_key: rewardKey,
          params: {
            ...params,
            variant,
            code: codeRow.code,
            source_kind: codeRow.kind,
            unlocked_at: new Date().toISOString(),
          },
          active: true,
        });
        if (!ok) {
          warnings.push('secret_save_failed');
          await writeAudit(config, {
            code_id: codeRow.id,
            code: codeRow.code,
            action: 'reward_delivery_failed',
            actor_id: userId,
            actor_website: codeRow.created_website,
            details: { type, redemption_id: redemptionId },
          });
        }
        if (!alreadyOwned) {
          deliveries.push({
            type: 'secret',
            channel,
            label,
            variant,
            params: { ...params, variant, code: codeRow.code },
          });
        }
        continue;
      }

      if (type === 'beatz') {
        const amount = Math.max(0, asInt(params.amount ?? params.points, 0));
        if (amount <= 0) continue;
        beatzIndex += 1;
        const rpcBody = {
          p_user_id: userId,
          p_delta: amount,
          p_reason: 'promo_code',
          p_reference_type: 'promo_code_redemption',
          p_reference_id: redemptionId,
          p_idempotency_key: `promo:${redemptionId}:${beatzIndex}:${index}`,
          p_metadata: {
            code: codeRow.code,
            reward_index: index,
            channel,
          },
        };
        let rpc = await restFetch(config, 'POST', 'rpc/wallet_apply', { schema: 'muzicmania', body: rpcBody });
        if (!rpc.ok) {
          rpc = await restFetch(config, 'POST', 'rpc/wallet_apply', { schema: 'muzicmania', body: rpcBody });
        }
        if (rpc.ok) {
          const value = typeof rpc.data === 'number' ? rpc.data : Number(rpc.data);
          if (Number.isFinite(value)) balance = value;
          deliveries.push({
            type: 'beatz',
            channel: 'muzicmania',
            label,
            amount,
            ...(Number.isFinite(value) ? { balance: value } : {}),
            params: { amount },
          });
        } else {
          warnings.push('beatz_delivery_failed');
          await writeAudit(config, {
            code_id: codeRow.id,
            code: codeRow.code,
            action: 'reward_delivery_failed',
            actor_id: userId,
            actor_website: codeRow.created_website,
            details: { type, redemption_id: redemptionId, error: errorText(rpc).slice(0, 200) },
          });
        }
        continue;
      }

      if (type === 'item') {
        const item = await resolveItemByKey(config, params);
        if (item) {
          const existing = await restFetch(
            config,
            'GET',
            `user_inventory?select=item_id&user_id=eq.${encodeURIComponent(userId)}&item_id=eq.${encodeURIComponent(item.id)}&limit=1`,
            { schema: 'muzicmania' },
          );
          const has = existing.ok && Array.isArray(existing.data) && existing.data.length > 0;
          if (!has) {
            const insert = await restFetch(config, 'POST', 'user_inventory', {
              schema: 'muzicmania',
              prefer: 'return=minimal',
              body: {
                user_id: userId,
                item_id: item.id,
                acquired_via: 'promo_code',
                acquired_at: new Date().toISOString(),
              },
            });
            if (!insert.ok) warnings.push('item_delivery_failed');
          }
          await upsertUserReward(config, {
            user_id: userId,
            code_id: codeRow.id,
            redemption_id: redemptionId,
            type: 'item',
            channel: 'muzicmania',
            reward_key: `item:${item.id}:${codeRow.code}`,
            params: { ...params, item_id: item.id, item_slug: item.slug, name: item.name, code: codeRow.code },
          });
          deliveries.push({
            type: 'item',
            channel: 'muzicmania',
            label: `Artículo: ${item.name}`,
            item: item.name,
            params: { ...params, item_id: item.id, item_slug: item.slug, name: item.name },
          });
        } else {
          warnings.push('item_not_found');
          await writeAudit(config, {
            code_id: codeRow.id,
            code: codeRow.code,
            action: 'reward_delivery_failed',
            actor_id: userId,
            actor_website: codeRow.created_website,
            details: { type, redemption_id: redemptionId, error: 'item_not_found' },
          });
        }
        continue;
      }

      if (type === 'discount') {
        const legacyPercent = asInt(params.percent ?? params.discount_percent, 0);
        let discount = await findDiscountForReward(config, params, codeRow, legacyPercent);
        if (!discount && legacyPercent >= 1) {
          discount = await ensureInlineDiscount(config, codeRow, params, legacyPercent, index);
        }
        if (!discount || discount.deleted_at || discount.approval_status !== 'approved' || discount.active !== true) {
          warnings.push('discount_delivery_failed');
          await writeAudit(config, {
            code_id: codeRow.id,
            code: codeRow.code,
            action: 'reward_delivery_failed',
            actor_id: userId,
            actor_website: codeRow.created_website,
            details: { type, redemption_id: redemptionId, error: !discount ? 'discount_not_found' : 'discount_unavailable' },
          });
          continue;
        }
        const discountId = asString(discount.id, 64);
        const discountCode = asString(discount.code, 40).toUpperCase();
        const percent = Math.max(1, Math.min(100, Number(discount.percent) || legacyPercent || 1));
        const discountReason = asString(discount.reason, 500) || `Otorgado por el código ${codeRow.code}`;
        const discountState = asString(discount.state, 20) || 'particular';
        let expiresAt: string | null = null;
        if (typeof discount.expires_at === 'string' && discount.expires_at) expiresAt = discount.expires_at;
        else if (Number(discount.validity_minutes) > 0) {
          expiresAt = new Date(Date.now() + Number(discount.validity_minutes) * 60_000).toISOString();
        }
        const grant = await restFetch(config, 'POST', 'discount_grants?on_conflict=discount_id,user_ref', {
          prefer: 'resolution=merge-duplicates,return=minimal',
          body: {
            discount_id: discountId,
            discount_code: discountCode,
            user_id: userId,
            user_ref: userId,
            source: 'promo_code',
            source_code: codeRow.code,
            source_redemption_id: redemptionId,
            active: true,
            expires_at: expiresAt,
            granted_by: null,
            granted_by_label: `promo:${codeRow.code}`,
            granted_at: new Date().toISOString(),
            revoked_at: null,
            revoked_by: null,
            revoked_by_label: null,
            note: `Otorgado por el código de canjeo ${codeRow.code}`,
            metadata: { code_id: codeRow.id, redemption_id: redemptionId },
          },
        });
        if (!grant.ok) {
          warnings.push('discount_grant_failed');
          await writeAudit(config, {
            code_id: codeRow.id,
            code: codeRow.code,
            action: 'reward_delivery_failed',
            actor_id: userId,
            actor_website: codeRow.created_website,
            details: { type, redemption_id: redemptionId, error: errorText(grant).slice(0, 200) },
          });
        }
        const appliesTo = asString(params.applies_to, 80) || 'general';
        await upsertUserReward(config, {
          user_id: userId,
          code_id: codeRow.id,
          redemption_id: redemptionId,
          type: 'discount',
          channel,
          reward_key: `discount:${discountCode}:${codeRow.code}`,
          params: {
            ...params,
            percent,
            applies_to: appliesTo,
            discount_id: discountId,
            discount_code: discountCode,
            state: discountState,
            reason: discountReason,
            expires_at: expiresAt,
            code: codeRow.code,
          },
          active: true,
          expires_at: expiresAt,
        });
        deliveries.push({
          type: 'discount',
          channel,
          label: `Descuento ${percent}% (${discountCode}) · ${discountReason}`,
          params: {
            ...params,
            percent,
            applies_to: appliesTo,
            discount_id: discountId,
            discount_code: discountCode,
            state: discountState,
            reason: discountReason,
            expires_at: expiresAt,
          },
        });
        continue;
      }

      if (type === 'plan') {
        const plan = asString(params.plan ?? params.plan_id, 32).toLowerCase();
        const premiumWebsite = channel === 'ciszubot' ? 'ciszubot' : 'muzicmania';
        const existingRes = await restFetch(
          config,
          'GET',
          `premium_staff_controls?select=*&website=eq.${premiumWebsite}&user_ref=eq.${encodeURIComponent(userId)}&limit=1`,
          { schema: 'pagos' },
        );
        const existing = existingRes.ok && Array.isArray(existingRes.data) ? asRecord(existingRes.data[0]) : {};
        const nowIso = new Date().toISOString();
        const merged = {
          website: premiumWebsite,
          user_ref: userId,
          trial_disabled: existing.trial_disabled === true,
          premium_blocked: existing.premium_blocked === true,
          granted_plan: plan,
          granted_by: `promo:${codeRow.code}`,
          granted_at: nowIso,
          updated_at: nowIso,
          ...(existing.premium_blocked === true ? { premium_blocked: false } : {}),
        };
        const upsert = await restFetch(
          config,
          'POST',
          'premium_staff_controls?on_conflict=website,user_ref',
          { schema: 'pagos', prefer: 'resolution=merge-duplicates,return=minimal', body: merged },
        );
        if (!upsert.ok) warnings.push('plan_delivery_failed');
        await upsertUserReward(config, {
          user_id: userId,
          code_id: codeRow.id,
          redemption_id: redemptionId,
          type: 'plan',
          channel: premiumWebsite,
          reward_key: `plan:${premiumWebsite}:${plan}:${codeRow.code}`,
          params: { ...params, plan, website: premiumWebsite, code: codeRow.code },
        });
        deliveries.push({
          type: 'plan',
          channel: premiumWebsite,
          label: `Plan ${plan} (${premiumWebsite === 'ciszubot' ? 'CiszuBot' : 'MuzicMania'})`,
          params: { ...params, plan, website: premiumWebsite },
        });
        continue;
      }

      if (type === 'creator') {
        await upsertUserReward(config, {
          user_id: userId,
          code_id: codeRow.id,
          redemption_id: redemptionId,
          type: 'creator',
          channel,
          reward_key: `creator:${codeRow.code}`,
          params: { ...params, code: codeRow.code },
        });
        deliveries.push({
          type: 'creator',
          channel,
          label: describePromoReward(reward),
          params: { ...params, code: codeRow.code },
        });
        continue;
      }

      const customKey = asString(params.key ?? params.reward_key, 60) || String(index);
      await upsertUserReward(config, {
        user_id: userId,
        code_id: codeRow.id,
        redemption_id: redemptionId,
        type: 'custom',
        channel,
        reward_key: `custom:${codeRow.code}:${customKey}`,
        params: { ...params, code: codeRow.code },
      });
      deliveries.push({ type: 'custom', channel, label: describePromoReward(reward), params });
    } catch (error) {
      warnings.push(`reward_${type}_failed`);
      await writeAudit(config, {
        code_id: codeRow.id,
        code: codeRow.code,
        action: 'reward_delivery_failed',
        actor_id: userId,
        actor_website: codeRow.created_website,
        details: {
          type,
          redemption_id: redemptionId,
          error: error instanceof Error ? error.message.slice(0, 200) : 'unknown',
        },
      });
    }
  }

  return { deliveries, balance, warnings };
}

/* -------------------------------------------------------------------------- */
/* Endpoints de usuario                                                       */
/* -------------------------------------------------------------------------- */

async function handleMe(
  config: RestConfig,
  deps: PromoRouteDeps,
  user: PromoAuthUser,
): Promise<Response> {
  const today = todayUtcDate();
  const [rewardsRes, creatorRes, redemptionsRes, tagsRes, codesCount, redemptionsCount] = await Promise.all([
    restFetch(
      config,
      'GET',
      `promo_user_rewards?select=*&user_id=eq.${encodeURIComponent(user.userId)}&active=eq.true&order=created_at.desc&limit=100`,
    ),
    restFetch(
      config,
      'GET',
      `user_creator_codes?select=*&user_id=eq.${encodeURIComponent(user.userId)}&limit=1`,
    ),
    restFetch(
      config,
      'GET',
      `promo_code_redemptions?select=id,code,kind,category,website,rewards_snapshot,created_at&user_id=eq.${encodeURIComponent(user.userId)}&order=created_at.desc&limit=30`,
    ),
    restFetch(config, 'GET', `account_tags?select=tag,note,created_at&user_id=eq.${encodeURIComponent(user.userId)}`),
    countRows(config, 'public', 'promo_codes', `created_by=eq.${encodeURIComponent(user.userId)}`),
    countRows(config, 'public', 'promo_code_redemptions', `user_id=eq.${encodeURIComponent(user.userId)}`),
  ]);

  const now = Date.now();
  const rewards = (rewardsRes.ok && Array.isArray(rewardsRes.data) ? rewardsRes.data : [])
    .map((raw) => asRecord(raw))
    .filter((row) => !row.expires_at || Date.parse(String(row.expires_at)) > now)
    .map((row) => ({
      id: row.id,
      type: row.type,
      channel: row.channel,
      reward_key: row.reward_key,
      params: asRecord(row.params),
      active: row.active === true,
      expires_at: row.expires_at ?? null,
      created_at: row.created_at,
    }));

  const creatorRaw =
    creatorRes.ok && Array.isArray(creatorRes.data) ? asRecord(creatorRes.data[0]) : null;
  const creatorActive = creatorRaw && creatorRaw.active_date === today ? creatorRaw : null;

  const redemptions = (redemptionsRes.ok && Array.isArray(redemptionsRes.data) ? redemptionsRes.data : [])
    .map((raw) => asRecord(raw))
    .map((row) => ({
      id: row.id,
      code: row.code,
      kind: row.kind,
      category: row.category,
      website: row.website,
      created_at: row.created_at,
      rewards: Array.isArray(row.rewards_snapshot) ? row.rewards_snapshot : [],
    }));

  const tags = (tagsRes.ok && Array.isArray(tagsRes.data) ? tagsRes.data : [])
    .map((raw) => asRecord(raw))
    .map((row) => ({ tag: row.tag, note: row.note ?? null, created_at: row.created_at }));
  const ccValidated = tags.some((entry) => String(entry.tag).toLowerCase() === 'cc');
  // El código CC de la cuenta solo es válido durante su día UTC (24 h).
  const ccCodeActive = Boolean(creatorRaw && creatorRaw.active_date === today);

  return json({
    success: true,
    website: deps.website,
    rewards,
    secrets: rewards.filter((row) => row.type === 'secret'),
    creatorCode: creatorActive
      ? {
          code: creatorActive.code,
          code_id: creatorActive.code_id ?? null,
          creator_label: creatorActive.creator_label ?? null,
          active_date: creatorActive.active_date,
          source: creatorActive.source ?? 'promo',
        }
      : null,
    previousCreatorCode:
      creatorRaw && creatorRaw.active_date !== today && asString(creatorRaw.code, 20)
        ? { code: asString(creatorRaw.code, 20), active_date: creatorRaw.active_date }
        : null,
    ccAccount: ccValidated
      ? {
          validated: true,
          code: ccCodeActive ? asString(creatorRaw?.code, 20) || null : null,
          code_id: ccCodeActive ? creatorRaw?.code_id ?? null : null,
          creator_label: ccCodeActive ? creatorRaw?.creator_label ?? null : null,
          active_date: ccCodeActive ? creatorRaw?.active_date ?? null : null,
          source: ccCodeActive ? creatorRaw?.source ?? null : null,
        }
      : null,
    redemptions,
    tags,
    telemetry: {
      registeredCodes: codesCount,
      totalRedemptions: redemptionsCount,
    },
    scope: { website: deps.website, label: PROMO_WEBSITE_LABELS[deps.website] },
  });
}

async function handleRedeem(
  config: RestConfig,
  deps: PromoRouteDeps,
  request: Request,
  user: PromoAuthUser,
  forcedCode?: string,
): Promise<Response> {
  const rawBody = forcedCode ? null : ((await request.json().catch(() => null)) as JsonRecord | null);
  const code = isValidPromoCode(forcedCode ?? rawBody?.code);
  if (!code) {
    return json(
      {
        success: false,
        error: 'invalid_code',
        message: promoErrorMessage('invalid_code'),
      },
      400,
    );
  }
  const rawContext = asString(rawBody?.context ?? rawBody?.source, 24).toLowerCase();
  const context = rawContext === 'store' || rawContext === 'tienda' ? 'store' : 'promo';

  const profile = await getProfile(config, deps.website, user.userId);
  const username = profile?.username || profile?.display_name || null;
  const country = profile?.country ? String(profile.country).toUpperCase() : null;

  // Lectura previa solo para mensajes precisos (expiración relativa, etc.).
  const preRow = await getPromoRow(config, code);
  const errorCtx = {
    expiresAt: preRow?.expires_at ?? null,
    expiredAt: preRow?.expired_at ?? null,
    startsAt: preRow?.starts_at ?? null,
    timesRedeemed: preRow?.times_redeemed,
    maxRedemptions: preRow?.max_redemptions,
    country,
  };

  if (preRow) {
    if (detectPromoBadWord(code)) {
      return json({ success: false, error: 'invalid_code', message: promoErrorMessage('invalid_code') }, 400);
    }
    if (preRow.kind === 'cc' && !(deps.website === 'muzicmania' && context === 'store')) {
      return json(
        { success: false, error: 'cc_store_only', message: promoErrorMessage('cc_store_only') },
        403,
      );
    }
  }

  const rpc = await restFetch(config, 'POST', 'rpc/consume_promo_redemption', {
    body: {
      p_code: code,
      p_user_id: user.userId,
      p_site: deps.website,
      p_country: country,
      p_username: username,
      p_ip_hash: hashIp(request),
      p_context: context,
    },
  });

  if (!rpc.ok) {
    const rawMessage = errorText(rpc);
    const codeError = rpcErrorCode(rawMessage);
    const label = PROMO_WEBSITE_LABELS[deps.website];
    const message =
      codeError === 'wrong_scope'
        ? `${promoErrorMessage('wrong_scope')} Esta web es ${label}.`
        : promoErrorMessage(codeError, errorCtx);
    const status =
      codeError === 'unknown'
        ? 500
        : codeError === 'cc_store_only'
          ? 403
          : codeError === 'not_approved' || codeError === 'expired' || codeError === 'limit_reached' ||
              codeError === 'already_redeemed' || codeError === 'daily_cooldown' || codeError === 'concurrency_limit' ||
              codeError === 'account_filtered' || codeError === 'creator_code_active' || codeError === 'not_started' ||
              codeError === 'wrong_scope' || codeError === 'already_has_item' || codeError === 'already_has_discount' ||
              codeError === 'already_has_plan'
            ? 409
            : 400;
    return json(
      {
        success: false,
        error: codeError === 'unknown' ? 'redeem_failed' : codeError,
        message: codeError === 'unknown' ? 'No se pudo canjear el código. Intenta de nuevo.' : message,
      },
      status,
    );
  }

  const rawResult = rpc.data;
  const resultRecord = Array.isArray(rawResult) ? asRecord(rawResult[0]) : asRecord(rawResult);
  const redemption = asRecord(resultRecord.redemption);
  const codeRow = asRecord(resultRecord.code_row) as unknown as PromoRow;
  const redemptionId = typeof redemption.id === 'string' ? redemption.id : '';
  const rewards = Array.isArray(codeRow.rewards) ? (codeRow.rewards as PromoReward[]) : [];

  let deliveries: DeliverySummary[] = [];
  let balance: number | null = null;
  let warnings: string[] = [];
  if (redemptionId) {
    try {
      const delivered = await deliverRewards(config, codeRow, redemptionId, user.userId);
      deliveries = delivered.deliveries;
      balance = delivered.balance;
      warnings = delivered.warnings;
    } catch {
      warnings = ['delivery_failed'];
    }
  } else {
    warnings = ['redemption_missing'];
  }

  await writeAudit(config, {
    code_id: typeof codeRow.id === 'string' ? codeRow.id : null,
    code,
    action: 'redeemed',
    actor_id: user.userId,
    actor_email: user.email ?? null,
    actor_label: username || user.email || user.userId,
    actor_role: 'user',
    actor_website: deps.website,
    details: {
      redemption_id: redemptionId || null,
      kind: codeRow.kind ?? null,
      category: codeRow.category ?? null,
      scope_websites: codeRow.scope_websites ?? null,
      context,
      rewards: rewards.length,
      deliveries: deliveries.length,
      warnings,
    },
  });

  const secrets = deliveries.filter((entry) => entry.type === 'secret');
  return json({
    success: true,
    message: promoErrorMessage('successful'),
    code,
    kind: codeRow.kind,
    category: codeRow.category,
    description: codeRow.description ?? '',
    redemptionId,
    deliveries,
    secrets,
    balance,
    warnings,
    toasted: true,
  });
}

async function handleCreatorCodeClear(
  config: RestConfig,
  user: PromoAuthUser,
): Promise<Response> {
  const res = await restFetch(
    config,
    'DELETE',
    `user_creator_codes?user_id=eq.${encodeURIComponent(user.userId)}`,
    { prefer: 'return=minimal' },
  );
  if (!res.ok) return json({ success: false, error: 'clear_failed' }, 500);
  return json({ success: true, message: 'Código de creador eliminado. Ya puedes agregar otro.' });
}

async function handleCcCodeUpdate(
  config: RestConfig,
  user: PromoAuthUser,
  body: JsonRecord | null,
): Promise<Response> {
  const tagRes = await restFetch(
    config,
    'GET',
    `account_tags?select=tag&user_id=eq.${encodeURIComponent(user.userId)}&tag=eq.cc`,
  );
  const validated = tagRes.ok && Array.isArray(tagRes.data) && tagRes.data.length > 0;
  if (!validated) {
    return json(
      { success: false, error: 'cc_required', message: 'Solo las cuentas validadas CC pueden editar su código CC.' },
      403,
    );
  }
  const code = isValidPromoCode(body?.code);
  if (!code) {
    return json(
      {
        success: false,
        error: 'invalid_code',
        message: 'Escribe un código CC válido (2–20 caracteres, MAYÚSCULAS y números).',
      },
      400,
    );
  }
  const inUseRes = await restFetch(
    config,
    'GET',
    `user_creator_codes?select=user_id&code=eq.${encodeURIComponent(code)}&user_id=neq.${encodeURIComponent(user.userId)}&limit=1`,
  );
  if (inUseRes.ok && Array.isArray(inUseRes.data) && inUseRes.data.length > 0) {
    return json({ success: false, error: 'code_in_use', message: 'Ese código CC ya está en uso por otra cuenta.' }, 409);
  }
  const upsert = await restFetch(config, 'POST', 'user_creator_codes?on_conflict=user_id', {
    prefer: 'resolution=merge-duplicates,return=minimal',
    body: {
      user_id: user.userId,
      code,
      code_id: null,
      source: 'cc_account',
      creator_label: asString(body?.creator_label ?? body?.creatorLabel, 80) || null,
      active_date: todayUtcDate(),
      updated_at: new Date().toISOString(),
    },
  });
  if (!upsert.ok) {
    return json({ success: false, error: 'update_failed', message: 'No se pudo guardar tu código CC.' }, 500);
  }
  await writeAudit(config, {
    code_id: null,
    code,
    action: 'cc_code_updated',
    actor_id: user.userId,
    actor_email: user.email ?? null,
    actor_label: user.email || user.userId,
    actor_role: 'user',
    actor_website: 'global',
    details: { source: 'cc_account' },
  });
  return json({ success: true, code, message: 'Código CC actualizado.' });
}

async function handleCreatorCodeSet(
  config: RestConfig,
  deps: PromoRouteDeps,
  request: Request,
  user: PromoAuthUser,
): Promise<Response> {
  const body = (await request.json().catch(() => null)) as JsonRecord | null;
  const action = asString(body?.action, 20).toLowerCase();
  if (action === 'clear') return handleCreatorCodeClear(config, user);
  if (action === 'cc_update' || action === 'update_cc') return handleCcCodeUpdate(config, user, body);
  const code = isValidPromoCode(body?.code);
  if (!code) {
    return json(
      {
        success: false,
        error: 'invalid_code',
        message: 'Escribe un código de creador válido (2–20 caracteres, MAYÚSCULAS y números).',
      },
      400,
    );
  }
  const row = await getPromoRow(config, code);
  if (!row) {
    return json({ success: false, error: 'invalid_code', message: promoErrorMessage('invalid_code') }, 400);
  }
  if (row.category !== 'creator') {
    return json(
      {
        success: false,
        error: 'not_creator_code',
        message: 'Ese código no es de categoría creador. Canjéalo en el campo general de códigos PROMO/CC.',
      },
      400,
    );
  }
  return handleRedeem(config, deps, request, user, code);
}

/* -------------------------------------------------------------------------- */
/* Solicitudes de contacto                                                    */
/* -------------------------------------------------------------------------- */

async function handleRequest(
  config: RestConfig,
  deps: PromoRouteDeps,
  request: Request,
  user: PromoAuthUser | null,
): Promise<Response> {
  const body = (await request.json().catch(() => null)) as JsonRecord | null;
  const kind = asString(body?.kind, 30).toLowerCase();
  if (kind !== 'creator_code' && kind !== 'cc_account') {
    return json({ success: false, error: 'invalid_kind', message: 'Tipo de solicitud inválido.' }, 400);
  }
  const requesterName = asString(body?.name ?? body?.requester_name, 120);
  const requesterEmail = asString(body?.email ?? body?.requester_email, 180).toLowerCase();
  const creatorUsername = asString(body?.creator_username ?? body?.creatorUsername, 80);
  const creatorUrl = asString(body?.creator_url ?? body?.creatorUrl, 300);
  const reason = asString(body?.reason ?? body?.message, 1500);
  if (!requesterName || !requesterEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(requesterEmail)) {
    return json({ success: false, error: 'invalid_contact', message: 'Indica tu nombre y un correo válido.' }, 400);
  }
  if (reason.length < 10) {
    return json({ success: false, error: 'reason_too_short', message: 'Explica brevemente tu solicitud (mínimo 10 caracteres).' }, 400);
  }
  if (creatorUrl && !/^https?:\/\//i.test(creatorUrl)) {
    return json({ success: false, error: 'invalid_url', message: 'El enlace del creador debe iniciar con http(s)://.' }, 400);
  }

  const websiteProfile = user ? await getProfile(config, deps.website, user.userId) : null;
  const insert = await restFetch(config, 'POST', 'promo_code_requests', {
    prefer: 'return=representation',
    body: {
      website: deps.website,
      kind,
      user_id: user?.userId ?? null,
      requester_name: requesterName,
      requester_email: requesterEmail,
      creator_username: creatorUsername || websiteProfile?.username || null,
      creator_url: creatorUrl || null,
      reason,
      status: 'pending',
    },
  });
  if (!insert.ok) {
    return json({ success: false, error: 'request_failed', message: 'No se pudo registrar la solicitud.' }, 500);
  }
  const row = Array.isArray(insert.data) ? asRecord(insert.data[0]) : {};
  await writeAudit(config, {
    code_id: null,
    code: null,
    action: 'request_created',
    actor_id: user?.userId ?? null,
    actor_email: requesterEmail,
    actor_label: requesterName,
    actor_role: 'user',
    actor_website: deps.website,
    details: { request_id: row.id ?? null, kind },
  });
  return json({
    success: true,
    id: row.id ?? null,
    message:
      kind === 'cc_account'
        ? 'Solicitud enviada. Soporte revisará tu cuenta para validarla como CC.'
        : 'Solicitud enviada. El staff revisará tu propuesta de código de creador.',
  });
}

/* -------------------------------------------------------------------------- */
/* Panel staff                                                                */
/* -------------------------------------------------------------------------- */

interface StaffContext {
  config: RestConfig;
  deps: PromoRouteDeps;
  user: PromoAuthUser;
  role: string;
  rank: number;
  actorLabel: string;
}

async function requireStaff(
  config: RestConfig,
  deps: PromoRouteDeps,
  request: Request,
): Promise<{ ok: true; ctx: StaffContext } | { ok: false; response: Response }> {
  const user = await deps.authenticate(request);
  if (!user) {
    return { ok: false, response: json({ success: false, error: 'unauthorized', message: 'No autorizado.' }, 401) };
  }
  const role = await getRole(config, user.userId, deps.website);
  const rank = RANK[role] ?? 0;
  if (rank < 50) {
    return {
      ok: false,
      response: json(
        { success: false, error: 'forbidden', message: 'Solo admin u owner pueden gestionar códigos de canjeo.' },
        403,
      ),
    };
  }
  if (!deps.verifyStaffElevation(user.userId, request.headers.get('x-staff-elevation'))) {
    return {
      ok: false,
      response: json(
        {
          success: false,
          error: 'step_up_required',
          message: 'Necesitas una sesión step-up: genera una clave ELEV- en la devcon y verifícala en Configuración.',
        },
        401,
      ),
    };
  }
  const actorLabel = await actorLabelFor(config, user, deps.website, role);
  return { ok: true, ctx: { config, deps, user, role, rank, actorLabel } };
}

function publicCodeSummary(row: PromoRow): JsonRecord {
  return {
    id: row.id,
    code: row.code,
    kind: row.kind,
    category: row.category,
    description: row.description,
    status: promoCodeStatus(row),
    scope_websites: row.scope_websites,
    rewards: row.rewards,
    starts_at: row.starts_at,
    expires_at: row.expires_at,
    validity_minutes: row.validity_minutes,
    max_redemptions: row.max_redemptions,
    per_account_limit: row.per_account_limit,
    daily_reset: row.daily_reset,
    max_concurrent_accounts: row.max_concurrent_accounts,
    allowed_countries: row.allowed_countries,
    blocked_countries: row.blocked_countries,
    allowed_user_ids: row.allowed_user_ids,
    blocked_user_ids: row.blocked_user_ids,
    required_tags: row.required_tags,
    creator_username: row.creator_username,
    creator_label: row.creator_label,
    created_by: row.created_by,
    created_by_email: row.created_by_email,
    created_by_label: row.created_by_label,
    created_by_role: row.created_by_role,
    created_website: row.created_website,
    created_via: row.created_via,
    created_at: row.created_at,
    updated_at: row.updated_at,
    approval_status: row.approval_status,
    approved_by: row.approved_by,
    approved_by_email: row.approved_by_email,
    approved_at: row.approved_at,
    approval_note: row.approval_note,
    active: row.active,
    expired_at: row.expired_at,
    expired_by: row.expired_by,
    reactivated_at: row.reactivated_at,
    reactivated_by: row.reactivated_by,
    deleted_at: row.deleted_at,
    deleted_by: row.deleted_by,
    times_redeemed: row.times_redeemed,
  };
}

function buildTelemetry(rows: PromoRow[], pendingRequests: number, totalRedemptions: number): JsonRecord {
  const counts: Record<string, number> = { active: 0, expired: 0, pending: 0, rejected: 0, deleted: 0, scheduled: 0, inactive: 0 };
  const byCreator = new Map<string, { created_by: string; label: string; email: string | null; role: string; count: number }>();
  for (const row of rows) {
    const status = promoCodeStatus(row);
    counts[status] = (counts[status] ?? 0) + 1;
    const key = row.created_by || 'system';
    const current = byCreator.get(key);
    if (current) current.count += 1;
    else {
      byCreator.set(key, {
        created_by: key,
        label: row.created_by_label || row.created_by_email || 'sistema',
        email: row.created_by_email ?? null,
        role: row.created_by_role,
        count: 1,
      });
    }
  }
  return {
    totalCodes: rows.length,
    activeCodes: counts.active,
    expiredCodes: counts.expired,
    pendingCodes: counts.pending,
    rejectedCodes: counts.rejected,
    deletedCodes: counts.deleted,
    scheduledCodes: counts.scheduled,
    inactiveCodes: counts.inactive,
    pendingRequests,
    totalRedemptions,
    registeredByUser: [...byCreator.values()].sort((a, b) => b.count - a.count),
  };
}

async function handleStaffGet(
  ctx: StaffContext,
  url: URL,
): Promise<Response> {
  const { config, deps } = ctx;
  const view = (url.searchParams.get('view') || 'list').toLowerCase();

  if (view === 'detail') {
    const code = isValidPromoCode(url.searchParams.get('code'));
    if (!code) return json({ success: false, error: 'invalid_code' }, 400);
    const row = await getPromoRow(config, code);
    if (!row) return json({ success: false, error: 'not_found' }, 404);
    const [redemptionsRes, auditRes] = await Promise.all([
      restFetch(
        config,
        'GET',
        `promo_code_redemptions?select=*&code_id=eq.${encodeURIComponent(row.id)}&order=created_at.desc&limit=100`,
      ),
      restFetch(
        config,
        'GET',
        `promo_code_audit?select=*&code_id=eq.${encodeURIComponent(row.id)}&order=created_at.desc&limit=100`,
      ),
    ]);
    const codesByCreator = row.created_by
      ? await countRows(config, 'public', 'promo_codes', `created_by=eq.${encodeURIComponent(row.created_by)}`)
      : 0;
    return json({
      success: true,
      code: publicCodeSummary(row),
      detail: row,
      redemptions: redemptionsRes.ok && Array.isArray(redemptionsRes.data) ? redemptionsRes.data : [],
      audit: auditRes.ok && Array.isArray(auditRes.data) ? auditRes.data : [],
      creatorTelemetry: { registeredCodes: codesByCreator },
    });
  }

  if (view === 'requests') {
    const res = await restFetch(
      config,
      'GET',
      'promo_code_requests?select=*&order=created_at.desc&limit=200',
    );
    return json({
      success: true,
      website: deps.website,
      requests: res.ok && Array.isArray(res.data) ? res.data : [],
    });
  }

  const [rows, pendingRequests, totalRedemptions] = await Promise.all([
    listPromoRows(config),
    countRows(config, 'public', 'promo_code_requests', 'status=eq.pending'),
    countRows(config, 'public', 'promo_code_redemptions', 'id=not.is.null'),
  ]);
  const statusFilter = (url.searchParams.get('status') || '').toLowerCase();
  const filtered = statusFilter
    ? rows.filter((row) => promoCodeStatus(row) === statusFilter)
    : rows;
  return json({
    success: true,
    website: deps.website,
    viewer: { userId: ctx.user.userId, role: ctx.role, rank: ctx.rank, label: ctx.actorLabel },
    codes: filtered.map(publicCodeSummary),
    telemetry: buildTelemetry(rows, pendingRequests, totalRedemptions),
  });
}

async function handleStaffCreate(ctx: StaffContext, body: JsonRecord): Promise<Response> {
  const { config, deps, user, role, rank, actorLabel } = ctx;
  if (rank < 50) {
    return json({ success: false, error: 'forbidden', message: 'Sin permisos para crear códigos.' }, 403);
  }
  // Los admin (rank 50) tienen límite de 1 creación por día UTC; el owner (100) no tiene límite.
  if (rank < 100) {
    const createdToday = await countRows(
      config,
      'public',
      'promo_codes',
      `created_by=eq.${encodeURIComponent(user.userId)}&created_at=gte.${encodeURIComponent(startOfUtcDayIso())}`,
    );
    if (createdToday >= 1) {
      return json(
        {
          success: false,
          error: 'admin_daily_limit',
          message:
            'Los administradores solo pueden crear 1 código por día. Espera a mañana o pide al owner que lo cree.',
        },
        429,
      );
    }
  }
  const built = await buildCodeRow(config, body, {
    website: deps.website,
    actor: user,
    role,
    actorLabel,
    forceScopeWebsite: true,
  });
  if (!built.ok) {
    return json(
      { success: false, error: built.error, message: errorMessageForCode(built.error) },
      built.status,
    );
  }
  const insert = await restFetch(config, 'POST', 'promo_codes', {
    prefer: 'return=representation',
    body: built.row,
  });
  if (!insert.ok) {
    const raw = errorText(insert);
    if (raw.includes('duplicate key') || raw.includes('promo_codes_code_key')) {
      return json({ success: false, error: 'code_exists', message: errorMessageForCode('code_exists') }, 409);
    }
    return json(
      { success: false, error: 'create_failed', message: 'No se pudo crear el código.', detail: raw.slice(0, 200) },
      500,
    );
  }
  const row = Array.isArray(insert.data) ? (asRecord(insert.data[0]) as unknown as PromoRow) : ({} as PromoRow);
  await writeAudit(config, {
    code_id: typeof row.id === 'string' ? row.id : null,
    code: typeof row.code === 'string' ? row.code : String(built.row.code),
    action: 'created',
    actor_id: user.userId,
    actor_email: user.email ?? null,
    actor_label: actorLabel,
    actor_role: role,
    actor_website: deps.website,
    details: {
      kind: built.row.kind,
      category: built.row.category,
      scope_websites: built.row.scope_websites,
      rewards: built.row.rewards,
      expires_at: built.row.expires_at,
      max_redemptions: built.row.max_redemptions,
      approval_status: built.row.approval_status,
      supervisory_approval_required: built.row.approval_status === 'pending',
    },
  });
  return json(
    {
      success: true,
      code: publicCodeSummary(row),
      requiresApproval: built.row.approval_status === 'pending',
      message:
        built.row.approval_status === 'pending'
          ? 'Código creado en estado PENDIENTE. Un superior (owner) debe aprobarlo antes de que sea canjeable.'
          : 'Código creado y activo.',
    },
    201,
  );
}

function errorMessageForCode(code: string): string {
  const messages: Record<string, string> = {
    invalid_code_format: 'El código debe tener entre 2 y 20 caracteres, solo MAYÚSCULAS y números.',
    bad_word: 'El código contiene una palabra no permitida.',
    code_exists: 'Ese código ya existe. Elige otro valor único.',
    code_immutable: 'El valor del código no se puede cambiar después de crearlo.',
    rewards_required: 'Debes configurar al menos una recompensa.',
    too_many_rewards: 'Demasiadas recompensas (máximo 12).',
    invalid_reward_type: 'Tipo de recompensa inválido.',
    invalid_reward_channel: 'Canal de recompensa inválido para ese tipo.',
    invalid_reward_amount: 'Monto de Beatz inválido.',
    invalid_reward_item: 'El artículo requiere item_id o slug.',
    invalid_reward_discount: 'Porcentaje de descuento inválido (1-100).',
    invalid_reward_discount_link: 'El descuento vinculado no existe o el código de descuento es inválido.',
    invalid_reward_plan: 'Plan inválido.',
    invalid_reward_url: 'URL de recompensa inválida.',
    invalid_scope: 'Alcance de webs inválido.',
    invalid_starts_at: 'Fecha de inicio inválida.',
    invalid_expires_at: 'Fecha de expiración inválida.',
    expires_in_past: 'La fecha de expiración debe estar en el futuro.',
    invalid_expiry_window: 'La expiración debe ser posterior al inicio.',
    invalid_max_redemptions: 'Límite de canjes inválido.',
    invalid_user_ids: 'Lista de UUIDs inválida.',
    limit_below_usage: 'No puedes reducir el límite por debajo de los canjes ya alcanzados.',
    deleted_cannot_reactivate: 'Un código eliminado no puede reactivarse.',
    already_deleted: 'El código ya está eliminado.',
    not_found: 'Código no encontrado.',
    not_pending: 'El código no está pendiente de aprobación.',
    invalid_action: 'Acción inválida.',
    invalid_request: 'Solicitud inválida.',
    request_not_found: 'Solicitud no encontrada.',
    tag_invalid: 'Etiqueta inválida (2-32 caracteres, minúsculas/números/_-).',
    forbidden: 'Sin permisos para esta acción.',
    step_up_required: 'Necesitas una sesión step-up.',
    reactivation_date_required: 'Indica la nueva fecha de expiración (futura) para reactivar.',
    reactivation_date_past: 'La nueva fecha de expiración debe estar en el futuro.',
    admin_daily_limit: 'Límite diario de administrador alcanzado (1 por día).',
  };
  return messages[code] || 'No se pudo completar la operación.';
}

async function handleStaffUpdate(ctx: StaffContext, body: JsonRecord): Promise<Response> {
  const { config, deps, user, role, rank, actorLabel } = ctx;
  const code = isValidPromoCode(body.code);
  if (!code) return json({ success: false, error: 'invalid_code' }, 400);
  const existing = await getPromoRow(config, code);
  if (!existing) return json({ success: false, error: 'not_found', message: errorMessageForCode('not_found') }, 404);
  if (existing.deleted_at) {
    return json({ success: false, error: 'already_deleted', message: 'Un código eliminado no se puede editar.' }, 409);
  }
  if (rank < 100 && existing.created_by !== user.userId) {
    return json({ success: false, error: 'forbidden', message: 'Solo puedes editar códigos creados por ti; un owner puede editar cualquiera.' }, 403);
  }
  if (body.code !== undefined && isValidPromoCode(body.code) !== existing.code) {
    return json({ success: false, error: 'code_immutable', message: errorMessageForCode('code_immutable') }, 400);
  }

  const patch: JsonRecord = {};
  const changes: string[] = [];

  if ('description' in body) {
    patch.description = asString(body.description, 500);
    changes.push('description');
  }
  if ('category' in body) {
    const cat = normalizePromoCategory(body.category);
    if (!cat) return json({ success: false, error: 'invalid_category' }, 400);
    patch.category = cat;
    changes.push('category');
  }
  if ('expiresAt' in body || 'expires_at' in body) {
    const parsed = parseDateInput(body.expiresAt ?? body.expires_at);
    if (!parsed.ok) return json({ success: false, error: 'invalid_expires_at' }, 400);
    if (parsed.value && Date.parse(parsed.value) <= Date.now()) {
      return json({ success: false, error: 'expires_in_past', message: errorMessageForCode('expires_in_past') }, 400);
    }
    patch.expires_at = parsed.value;
    changes.push('expires_at');
  }
  if ('validityMinutes' in body || 'validity_minutes' in body) {
    const minutes = asInt(body.validityMinutes ?? body.validity_minutes, 0);
    if (minutes < 0) return json({ success: false, error: 'invalid_validity' }, 400);
    patch.validity_minutes = minutes > 0 ? minutes : null;
    changes.push('validity_minutes');
  }
  if ('maxRedemptions' in body || 'max_redemptions' in body) {
    const max = Math.max(0, asInt(body.maxRedemptions ?? body.max_redemptions, 0));
    if (max > 0 && max < existing.times_redeemed) {
      return json(
        {
          success: false,
          error: 'limit_below_usage',
          message: `${errorMessageForCode('limit_below_usage')} (${existing.times_redeemed} canjes ya alcanzados).`,
        },
        409,
      );
    }
    patch.max_redemptions = max;
    changes.push('max_redemptions');
  }
  if ('perAccountLimit' in body || 'per_account_limit' in body) {
    const per = Math.max(1, asInt(body.perAccountLimit ?? body.per_account_limit, existing.per_account_limit));
    if (per !== 1) {
      return json(
        {
          success: false,
          error: 'per_account_limit_fixed',
          message: 'Los códigos PROMO y CC admiten 1 canje por cuenta (los CC se renuevan cada 24 h).',
        },
        400,
      );
    }
    patch.per_account_limit = 1;
    changes.push('per_account_limit');
  }
  if ('maxConcurrentAccounts' in body || 'max_concurrent_accounts' in body) {
    const maxConc = Math.max(0, asInt(body.maxConcurrentAccounts ?? body.max_concurrent_accounts, 0));
    if (existing.kind === 'promo' && maxConc > 0) {
      return json({ success: false, error: 'promo_no_concurrency', message: 'Los límites de uso simultáneo son solo para códigos CC.' }, 400);
    }
    patch.max_concurrent_accounts = maxConc;
    changes.push('max_concurrent_accounts');
  }
  if ('allowedCountries' in body || 'allowed_countries' in body) {
    patch.allowed_countries = asStringArray(body.allowedCountries ?? body.allowed_countries, { upper: true, max: 8 });
    changes.push('allowed_countries');
  }
  if ('blockedCountries' in body || 'blocked_countries' in body) {
    patch.blocked_countries = asStringArray(body.blockedCountries ?? body.blocked_countries, { upper: true, max: 8 });
    changes.push('blocked_countries');
  }
  if ('allowedUserIds' in body || 'allowed_user_ids' in body) {
    const parsed = validateUuidArray(body.allowedUserIds ?? body.allowed_user_ids);
    if (!parsed.ok) return json({ success: false, error: 'invalid_user_ids' }, 400);
    patch.allowed_user_ids = parsed.value;
    changes.push('allowed_user_ids');
  }
  if ('blockedUserIds' in body || 'blocked_user_ids' in body) {
    const parsed = validateUuidArray(body.blockedUserIds ?? body.blocked_user_ids);
    if (!parsed.ok) return json({ success: false, error: 'invalid_user_ids' }, 400);
    patch.blocked_user_ids = parsed.value;
    changes.push('blocked_user_ids');
  }
  if ('requiredTags' in body || 'required_tags' in body) {
    const tags = asStringArray(body.requiredTags ?? body.required_tags, { lower: true, max: 32 });
    if (existing.kind === 'cc' && !tags.includes('cc')) tags.push('cc');
    patch.required_tags = tags;
    changes.push('required_tags');
  }
  if ('creatorUsername' in body || 'creator_username' in body) {
    patch.creator_username = asString(body.creatorUsername ?? body.creator_username, 80) || null;
    changes.push('creator_username');
  }
  if ('creatorLabel' in body || 'creator_label' in body) {
    patch.creator_label = asString(body.creatorLabel ?? body.creator_label, 80) || null;
    changes.push('creator_label');
  }
  if ('rewards' in body || 'recompensas' in body) {
    const rawRewards = body.rewards ?? body.recompensas;
    if (!Array.isArray(rawRewards) || rawRewards.length === 0) {
      return json({ success: false, error: 'rewards_required', message: errorMessageForCode('rewards_required') }, 400);
    }
    if (rawRewards.length > 12) return json({ success: false, error: 'too_many_rewards' }, 400);
    const rewards: NormalizedReward[] = [];
    for (const raw of rawRewards) {
      const normalized = normalizeReward(
        raw,
        deps.website,
        existing.code,
        asString(patch.creator_label ?? existing.creator_label, 80) || existing.code,
      );
      if (!normalized.ok) return json({ success: false, error: normalized.error, message: errorMessageForCode(normalized.error) }, 400);
      rewards.push(normalized.reward);
    }
    const discountLinkError = await validateRewardDiscountLinks(config, rewards);
    if (discountLinkError) {
      return json({ success: false, error: discountLinkError, message: errorMessageForCode(discountLinkError) }, 400);
    }
    patch.rewards = rewards;
    changes.push('rewards');
  }
  if ('startsAt' in body || 'starts_at' in body) {
    const parsed = parseDateInput(body.startsAt ?? body.starts_at);
    if (!parsed.ok || !parsed.value) return json({ success: false, error: 'invalid_starts_at' }, 400);
    patch.starts_at = parsed.value;
    changes.push('starts_at');
  }
  if ('kind' in body && asString(body.kind, 20).toLowerCase() !== existing.kind) {
    return json({ success: false, error: 'kind_immutable', message: 'El tipo PROMO/CC no se puede cambiar después de crear el código.' }, 400);
  }

  // La edición web conserva siempre el alcance de esta web.
  patch.scope_websites = [deps.website];
  if (JSON.stringify(patch.scope_websites) !== JSON.stringify(existing.scope_websites)) changes.push('scope_websites');

  if (changes.length === 0) {
    return json({ success: false, error: 'no_changes', message: 'No hay cambios para aplicar.' }, 400);
  }

  const nowIso = new Date().toISOString();
  patch.updated_at = nowIso;
  patch.updated_by = user.userId;
  patch.updated_by_email = user.email ?? null;

  if (rank < 100) {
    patch.approval_status = 'pending';
    patch.approved_by = null;
    patch.approved_by_email = null;
    patch.approved_at = null;
    patch.approval_note = 'Cambios de administrador pendientes de aprobación del owner.';
    patch.active = false;
  }

  const update = await restFetch(config, 'PATCH', `promo_codes?code=eq.${encodeURIComponent(code)}`, {
    prefer: 'return=representation',
    body: patch,
  });
  if (!update.ok) {
    return json({ success: false, error: 'update_failed', message: 'No se pudo actualizar el código.', detail: errorText(update).slice(0, 200) }, 500);
  }
  const row = Array.isArray(update.data) ? (asRecord(update.data[0]) as unknown as PromoRow) : ({} as PromoRow);
  await writeAudit(config, {
    code_id: existing.id,
    code,
    action: rank < 100 ? 'updated_pending_reapproval' : 'updated',
    actor_id: user.userId,
    actor_email: user.email ?? null,
    actor_label: actorLabel,
    actor_role: role,
    actor_website: deps.website,
    details: {
      changes,
      before: {
        expires_at: existing.expires_at,
        max_redemptions: existing.max_redemptions,
        per_account_limit: existing.per_account_limit,
        approval_status: existing.approval_status,
        active: existing.active,
      },
      after: {
        expires_at: patch.expires_at ?? existing.expires_at,
        max_redemptions: patch.max_redemptions ?? existing.max_redemptions,
        per_account_limit: patch.per_account_limit ?? existing.per_account_limit,
        approval_status: patch.approval_status ?? existing.approval_status,
        active: patch.active ?? existing.active,
      },
    },
  });
  return json({
    success: true,
    code: publicCodeSummary(row),
    requiresApproval: rank < 100,
    message:
      rank < 100
        ? 'Cambios guardados. El código vuelve a estado pendiente hasta que el owner lo apruebe.'
        : 'Código actualizado.',
  });
}

async function handleStaffAction(ctx: StaffContext, body: JsonRecord): Promise<Response> {
  const { config, deps, user, role, rank, actorLabel } = ctx;
  const action = asString(body.action, 40).toLowerCase();
  const auditBase = {
    actor_id: user.userId,
    actor_email: user.email ?? null,
    actor_label: actorLabel,
    actor_role: role,
    actor_website: deps.website,
  };

  if (action === 'create') return handleStaffCreate(ctx, body);
  if (action === 'update') return handleStaffUpdate(ctx, body);

  if (action === 'expire') {
    const code = isValidPromoCode(body.code);
    if (!code) return json({ success: false, error: 'invalid_code' }, 400);
    const existing = await getPromoRow(config, code);
    if (!existing) return json({ success: false, error: 'not_found', message: errorMessageForCode('not_found') }, 404);
    if (existing.deleted_at) return json({ success: false, error: 'already_deleted', message: 'El código está eliminado.' }, 409);
    const nowIso = new Date().toISOString();
    const update = await restFetch(config, 'PATCH', `promo_codes?code=eq.${encodeURIComponent(code)}`, {
      prefer: 'return=representation',
      body: { active: false, expired_at: nowIso, expired_by: user.userId, updated_at: nowIso },
    });
    if (!update.ok) return json({ success: false, error: 'expire_failed', message: 'No se pudo expirar el código.' }, 500);
    const row = Array.isArray(update.data) ? (asRecord(update.data[0]) as unknown as PromoRow) : ({} as PromoRow);
    await writeAudit(config, {
      ...auditBase,
      code_id: existing.id,
      code,
      action: 'expired',
      details: { previous_expires_at: existing.expires_at, expired_at: nowIso },
    });
    return json({ success: true, code: publicCodeSummary(row), message: `Código ${code} expirado manualmente.` });
  }

  if (action === 'reactivate') {
    const code = isValidPromoCode(body.code);
    if (!code) return json({ success: false, error: 'invalid_code' }, 400);
    const existing = await getPromoRow(config, code);
    if (!existing) return json({ success: false, error: 'not_found', message: errorMessageForCode('not_found') }, 404);
    if (existing.deleted_at) {
      return json(
        { success: false, error: 'deleted_cannot_reactivate', message: errorMessageForCode('deleted_cannot_reactivate') },
        409,
      );
    }
    if (existing.approval_status !== 'approved') {
      return json(
        { success: false, error: 'not_approved', message: 'Solo se puede reactivar un código aprobado (pendiente/rechazado requiere revisión).' },
        409,
      );
    }
    const parsed = parseDateInput(body.expiresAt ?? body.expires_at);
    if (!parsed.ok || !parsed.value) {
      return json(
        { success: false, error: 'reactivation_date_required', message: errorMessageForCode('reactivation_date_required') },
        400,
      );
    }
    if (Date.parse(parsed.value) <= Date.now()) {
      return json(
        { success: false, error: 'reactivation_date_past', message: errorMessageForCode('reactivation_date_past') },
        400,
      );
    }
    const nowIso = new Date().toISOString();
    const update = await restFetch(config, 'PATCH', `promo_codes?code=eq.${encodeURIComponent(code)}`, {
      prefer: 'return=representation',
      body: {
        active: true,
        expired_at: null,
        expired_by: null,
        expires_at: parsed.value,
        reactivated_at: nowIso,
        reactivated_by: user.userId,
        updated_at: nowIso,
      },
    });
    if (!update.ok) return json({ success: false, error: 'reactivate_failed', message: 'No se pudo reactivar el código.' }, 500);
    const row = Array.isArray(update.data) ? (asRecord(update.data[0]) as unknown as PromoRow) : ({} as PromoRow);
    await writeAudit(config, {
      ...auditBase,
      code_id: existing.id,
      code,
      action: 'reactivated',
      details: { new_expires_at: parsed.value, previous_expired_at: existing.expired_at },
    });
    return json({
      success: true,
      code: publicCodeSummary(row),
      message: `Código ${code} reactivado hasta ${new Date(parsed.value).toLocaleString('es-VE')}.`,
    });
  }

  if (action === 'delete') {
    if (rank < 100) {
      return json({ success: false, error: 'forbidden', message: 'Solo el owner puede eliminar (soft-delete) códigos.' }, 403);
    }
    const code = isValidPromoCode(body.code);
    if (!code) return json({ success: false, error: 'invalid_code' }, 400);
    const existing = await getPromoRow(config, code);
    if (!existing) return json({ success: false, error: 'not_found', message: errorMessageForCode('not_found') }, 404);
    if (existing.deleted_at) {
      return json({ success: true, code: publicCodeSummary(existing), message: 'El código ya estaba eliminado.' });
    }
    const nowIso = new Date().toISOString();
    const update = await restFetch(config, 'PATCH', `promo_codes?code=eq.${encodeURIComponent(code)}`, {
      prefer: 'return=representation',
      body: { deleted_at: nowIso, deleted_by: user.userId, active: false, updated_at: nowIso },
    });
    if (!update.ok) return json({ success: false, error: 'delete_failed', message: 'No se pudo eliminar el código.' }, 500);
    const row = Array.isArray(update.data) ? (asRecord(update.data[0]) as unknown as PromoRow) : ({} as PromoRow);
    await writeAudit(config, {
      ...auditBase,
      code_id: existing.id,
      code,
      action: 'deleted_soft',
      details: { deleted_at: nowIso, note: 'Soft-delete; los registros de creación y uso se conservan.' },
    });
    return json({
      success: true,
      code: publicCodeSummary(row),
      message: `Código ${code} eliminado (soft-delete). Los registros de uso se conservan.`,
    });
  }

  if (action === 'approve' || action === 'reject') {
    if (rank < 100) {
      return json({ success: false, error: 'forbidden', message: 'Solo un superior (owner) puede aprobar o rechazar códigos.' }, 403);
    }
    const code = isValidPromoCode(body.code);
    if (!code) return json({ success: false, error: 'invalid_code' }, 400);
    const existing = await getPromoRow(config, code);
    if (!existing) return json({ success: false, error: 'not_found', message: errorMessageForCode('not_found') }, 404);
    if (existing.deleted_at) return json({ success: false, error: 'already_deleted', message: 'El código está eliminado.' }, 409);
    if (existing.approval_status !== 'pending') {
      return json({ success: false, error: 'not_pending', message: errorMessageForCode('not_pending') }, 409);
    }
    const nowIso = new Date().toISOString();
    const note = asString(body.note ?? body.approval_note, 300) || null;
    const approve = action === 'approve';
    const update = await restFetch(config, 'PATCH', `promo_codes?code=eq.${encodeURIComponent(code)}`, {
      prefer: 'return=representation',
      body: {
        approval_status: approve ? 'approved' : 'rejected',
        approved_by: user.userId,
        approved_by_email: user.email ?? null,
        approved_at: nowIso,
        approval_note: note,
        active: approve,
        updated_at: nowIso,
      },
    });
    if (!update.ok) return json({ success: false, error: 'review_failed', message: 'No se pudo revisar el código.' }, 500);
    const row = Array.isArray(update.data) ? (asRecord(update.data[0]) as unknown as PromoRow) : ({} as PromoRow);
    await writeAudit(config, {
      ...auditBase,
      code_id: existing.id,
      code,
      action: approve ? 'approved' : 'rejected',
      details: {
        created_by: existing.created_by,
        created_by_label: existing.created_by_label,
        note,
      },
    });
    return json({
      success: true,
      code: publicCodeSummary(row),
      message: approve ? `Código ${code} aprobado y activo.` : `Código ${code} rechazado.`,
    });
  }

  if (action === 'tag_account') {
    const targetUserId = asString(body.userId ?? body.targetUserId, 64);
    if (!isUuid(targetUserId)) return json({ success: false, error: 'invalid_user' }, 400);
    const tag = asString(body.tag, 32).toLowerCase();
    if (!/^[a-z0-9_-]{2,32}$/.test(tag)) {
      return json({ success: false, error: 'tag_invalid', message: errorMessageForCode('tag_invalid') }, 400);
    }
    const tagAction = asString(body.tagAction ?? body.tag_action ?? 'add', 10).toLowerCase();
    if (!['add', 'remove'].includes(tagAction)) return json({ success: false, error: 'invalid_action' }, 400);
    if (tagAction === 'add') {
      const res = await restFetch(config, 'POST', 'account_tags?on_conflict=user_id,tag', {
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: {
          user_id: targetUserId,
          tag,
          created_by: user.userId,
          created_by_label: actorLabel,
          note: asString(body.note, 200) || null,
        },
      });
      if (!res.ok) return json({ success: false, error: 'tag_failed', message: errorText(res).slice(0, 160) }, 500);
    } else {
      const res = await restFetch(
        config,
        'DELETE',
        `account_tags?user_id=eq.${encodeURIComponent(targetUserId)}&tag=eq.${encodeURIComponent(tag)}`,
        { prefer: 'return=minimal' },
      );
      if (!res.ok) return json({ success: false, error: 'tag_failed', message: errorText(res).slice(0, 160) }, 500);
    }
    await writeAudit(config, {
      ...auditBase,
      code_id: null,
      code: null,
      action: tagAction === 'add' ? 'account_tag_added' : 'account_tag_removed',
      details: { target_user_id: targetUserId, tag },
    });
    return json({
      success: true,
      message: tagAction === 'add' ? `Etiqueta "${tag}" añadida a la cuenta.` : `Etiqueta "${tag}" retirada de la cuenta.`,
    });
  }

  if (action === 'request_review') {
    const requestId = asString(body.requestId, 64);
    if (!isUuid(requestId)) return json({ success: false, error: 'invalid_request', message: errorMessageForCode('invalid_request') }, 400);
    const decision = asString(body.decision, 20).toLowerCase();
    if (decision !== 'approve' && decision !== 'reject') return json({ success: false, error: 'invalid_action' }, 400);
    const found = await restFetch(
      config,
      'GET',
      `promo_code_requests?select=*&id=eq.${encodeURIComponent(requestId)}&limit=1`,
    );
    if (!found.ok || !Array.isArray(found.data) || !found.data[0]) {
      return json({ success: false, error: 'request_not_found', message: errorMessageForCode('request_not_found') }, 404);
    }
    const reqRow = asRecord(found.data[0]);
    let targetUserId = isUuid(reqRow.user_id) ? (reqRow.user_id as string) : null;
    if (!targetUserId && typeof reqRow.requester_email === 'string' && reqRow.requester_email) {
      // Búsqueda opcional en los perfiles de la web que originó la solicitud.
      const reqWebsite = asString(reqRow.website, 20);
      if (VALID_SITES.has(reqWebsite)) {
        const byEmail = await restFetch(
          config,
          'GET',
          `profiles?select=id&email=eq.${encodeURIComponent(reqRow.requester_email)}&limit=1`,
          { schema: reqWebsite },
        );
        if (byEmail.ok && Array.isArray(byEmail.data) && byEmail.data[0]) {
          const id = asRecord(byEmail.data[0]).id;
          if (isUuid(id)) targetUserId = id;
        }
      }
    }
    const approve = decision === 'approve';
    const note = asString(body.note, 300) || null;
    const tag = asString(body.tag, 32).toLowerCase() || 'cc';
    const nowIso = new Date().toISOString();
    const update = await restFetch(config, 'PATCH', `promo_code_requests?id=eq.${encodeURIComponent(requestId)}`, {
      prefer: 'return=representation',
      body: {
        status: approve ? 'approved' : 'rejected',
        reviewed_by: user.userId,
        reviewed_by_label: actorLabel,
        reviewed_at: nowIso,
        review_note: note,
        approved_tag: approve && reqRow.kind === 'cc_account' ? tag : null,
        ...(targetUserId && !reqRow.user_id ? { user_id: targetUserId } : {}),
      },
    });
    if (!update.ok) return json({ success: false, error: 'request_review_failed', message: 'No se pudo revisar la solicitud.' }, 500);
    if (approve && reqRow.kind === 'cc_account' && targetUserId) {
      await restFetch(config, 'POST', 'account_tags?on_conflict=user_id,tag', {
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: {
          user_id: targetUserId,
          tag,
          created_by: user.userId,
          created_by_label: actorLabel,
          note: `Validación CC por solicitud ${requestId}`,
        },
      });
    }
    await writeAudit(config, {
      ...auditBase,
      code_id: null,
      code: null,
      action: approve ? 'request_approved' : 'request_rejected',
      details: { request_id: requestId, kind: reqRow.kind, target_user_id: targetUserId, tag: approve ? tag : null, note },
    });
    return json({
      success: true,
      message: approve
        ? reqRow.kind === 'cc_account'
          ? `Solicitud aprobada. La cuenta quedó validada con la etiqueta "${tag}" (CC).`
          : 'Solicitud aprobada. Crea el código de creador en el panel y comunícaselo al solicitante.'
        : 'Solicitud rechazada.',
    });
  }

  if (action === 'test') {
    const code = isValidPromoCode(body.code);
    if (!code) return json({ success: false, error: 'invalid_code' }, 400);
    const targetUserId = isUuid(body.targetUserId) ? body.targetUserId.trim() : user.userId;
    const row = await getPromoRow(config, code);
    const checks: Array<{ key: string; ok: boolean; detail: string }> = [];
    if (!row) {
      return json({
        success: true,
        test: { code, website: deps.website, targetUserId, canRedeem: false, checks: [{ key: 'exists', ok: false, detail: 'El código no existe.' }] },
      });
    }
    const now = Date.now();
    const profile = await getProfile(config, deps.website, targetUserId);
    const country = profile?.country ? profile.country.toUpperCase() : '';
    checks.push({ key: 'exists', ok: true, detail: `Código ${row.kind.toUpperCase()} (${row.category}) creado por ${row.created_by_label}.` });
    checks.push({ key: 'not_deleted', ok: !row.deleted_at, detail: row.deleted_at ? 'Eliminado (soft-delete).' : 'No eliminado.' });
    checks.push({
      key: 'approved',
      ok: row.approval_status === 'approved',
      detail: row.approval_status === 'approved' ? 'Aprobado.' : `Estado: ${row.approval_status}.`,
    });
    const expired = Boolean(row.expired_at) || (row.expires_at && Date.parse(row.expires_at) <= now);
    checks.push({
      key: 'active_not_expired',
      ok: row.active && !expired,
      detail: !row.active
        ? 'Inactivo.'
        : expired
          ? `Expirado ${row.expires_at ? promoErrorMessage('expired', { expiresAt: row.expires_at, expiredAt: row.expired_at }) : 'manualmente'}.`
          : row.expires_at
            ? `Vigente hasta ${new Date(row.expires_at).toLocaleString('es-VE')}.`
            : 'Sin fecha de expiración.',
    });
    checks.push({
      key: 'starts',
      ok: !row.starts_at || Date.parse(row.starts_at) <= now,
      detail: row.starts_at && Date.parse(row.starts_at) > now ? `Comienza ${new Date(row.starts_at).toLocaleString('es-VE')}.` : 'Ya inició.',
    });
    const scope = Array.isArray(row.scope_websites) ? row.scope_websites : [];
    const ccStoreOk = row.kind !== 'cc' || (deps.website === 'muzicmania');
    checks.push({
      key: 'scope',
      ok: ccStoreOk && (scope.includes('all') || scope.includes(deps.website)),
      detail: `Alcance: ${scope.join(', ') || '—'} · web actual: ${deps.website}.${
        row.kind === 'cc' ? ' Los CC solo se canjean en la tienda de MuzicMania.' : ''
      }`,
    });
    const userIds = Array.isArray(row.allowed_user_ids) ? row.allowed_user_ids : [];
    const blockedIds = Array.isArray(row.blocked_user_ids) ? row.blocked_user_ids : [];
    let filtersOk = true;
    let filterDetail = 'Sin filtros de cuenta/country aplicables.';
    if (userIds.length > 0 && !userIds.includes(targetUserId)) {
      filtersOk = false;
      filterDetail = 'La cuenta no está en la lista de IDs permitidos.';
    } else if (blockedIds.includes(targetUserId)) {
      filtersOk = false;
      filterDetail = 'La cuenta está en la lista de IDs bloqueados.';
    } else if (Array.isArray(row.allowed_countries) && row.allowed_countries.length > 0 && !row.allowed_countries.map((c: string) => c.toUpperCase()).includes(country)) {
      filtersOk = false;
      filterDetail = `País ${country || 'desconocido'} no permitido (${row.allowed_countries.join(', ')}).`;
    } else if (Array.isArray(row.blocked_countries) && row.blocked_countries.map((c: string) => c.toUpperCase()).includes(country)) {
      filtersOk = false;
      filterDetail = `País ${country} bloqueado.`;
    }
    if (filtersOk && Array.isArray(row.required_tags) && row.required_tags.length > 0) {
      const tagsRes = await restFetch(
        config,
        'GET',
        `account_tags?select=tag&user_id=eq.${encodeURIComponent(targetUserId)}`,
      );
      const tags = (tagsRes.ok && Array.isArray(tagsRes.data) ? tagsRes.data : []).map((r) => String(asRecord(r).tag).toLowerCase());
      const missing = row.required_tags.filter((t: string) => !tags.includes(t.toLowerCase()));
      if (missing.length > 0) {
        filtersOk = false;
        filterDetail = `Faltan etiquetas requeridas: ${missing.join(', ')}.`;
      } else {
        filterDetail = `Etiquetas requeridas OK: ${row.required_tags.join(', ')}.`;
      }
    }
    checks.push({ key: 'filters', ok: filtersOk, detail: filterDetail });

    const totalRedemptions = await countRows(
      config,
      'public',
      'promo_code_redemptions',
      `code_id=eq.${encodeURIComponent(row.id)}`,
    );
    const limitOk = row.max_redemptions === 0 || totalRedemptions < row.max_redemptions;
    checks.push({
      key: 'max_redemptions',
      ok: limitOk,
      detail: row.max_redemptions === 0 ? `Sin límite (${totalRedemptions} canjes).` : `${totalRedemptions}/${row.max_redemptions} canjes.`,
    });

    const userRedemptionsRes = await restFetch(
      config,
      'GET',
      `promo_code_redemptions?select=id,created_at&code_id=eq.${encodeURIComponent(row.id)}&user_id=eq.${encodeURIComponent(targetUserId)}&order=created_at.desc&limit=50`,
    );
    const userRedemptions = userRedemptionsRes.ok && Array.isArray(userRedemptionsRes.data) ? userRedemptionsRes.data.map(asRecord) : [];
    const windowStart = now - 24 * 60 * 60 * 1000;
    const usedInWindow =
      row.kind === 'cc'
        ? userRedemptions.some((r) => Date.parse(String(r.created_at)) > windowStart)
          ? 1
          : 0
        : userRedemptions.length;
    const perLimit = row.kind === 'promo' ? 1 : 1;
    checks.push({
      key: 'per_account',
      ok: usedInWindow < perLimit,
      detail:
        row.kind === 'promo'
          ? usedInWindow > 0
            ? 'La cuenta ya canjeó este PROMO (no reutilizable).'
            : 'La cuenta no lo ha canjeado.'
          : `Canjes de la cuenta en las últimas 24 h: ${usedInWindow}/${perLimit} (cooldown rodante de 24 h).`,
    });
    checks.push({
      key: 'approval_and_site',
      ok: true,
      detail: 'La prueba es de escritorio: no consume el código ni entrega recompensas.',
    });
    await writeAudit(config, {
      ...auditBase,
      code_id: row.id,
      code,
      action: 'tested',
      details: { target_user_id: targetUserId, website: deps.website, can_redeem: checks.every((c) => c.ok) },
    });
    return json({
      success: true,
      test: {
        code,
        website: deps.website,
        targetUserId,
        canRedeem: checks.every((c) => c.ok),
        checks,
        summary: { kind: row.kind, category: row.category, maxRedemptions: row.max_redemptions, timesRedeemed: row.times_redeemed },
      },
    });
  }

  return json({ success: false, error: 'invalid_action', message: errorMessageForCode('invalid_action') }, 400);
}

/* -------------------------------------------------------------------------- */
/* Dispatcher                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Validación de origen (defensa CSRF).
 *
 * El backend se autentica con Bearer token (no cookies de sesión), por lo que
 * un sitio externo no puede obtener el token automáticamente. Aun así, las
 * acciones POST de staff exigen además mismo origen cuando el navegador envía
 * `Origin`/`Sec-Fetch-Site`. Los clientes no-navegador (devcon/CLI con token)
 * no mandan `Origin` y siguen funcionando. No existía un mecanismo CSRF previo
 * en estas rutas; esta comprobación de mismo origen es la protección aplicada.
 */
function isAllowedOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  const secFetchSite = (request.headers.get('sec-fetch-site') || '').trim().toLowerCase();
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') return false;
  if (!origin) return true;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  const reqUrl = new URL(request.url);
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = (forwardedHost || request.headers.get('host') || reqUrl.host).toLowerCase();
  const protoHeader = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  const proto = protoHeader || reqUrl.protocol.replace(':', '').toLowerCase();
  return parsed.host.toLowerCase() === host && parsed.protocol.toLowerCase() === `${proto}:`;
}

export async function handlePromoRequest(request: Request, deps: PromoRouteDeps): Promise<Response> {
  const config = restConfig();
  if (!config) {
    return json({ success: false, error: 'not_configured', message: 'Supabase no configurado.' }, 503);
  }
  const url = new URL(request.url);
  const marker = '/api/promo/';
  const index = url.pathname.indexOf(marker);
  const rawPath = index >= 0 ? url.pathname.slice(index + marker.length) : '';
  const path = rawPath.replace(/^\/+|\/+$/g, '').split('/')[0]?.toLowerCase() || '';
  const method = request.method.toUpperCase();

  // Defensa CSRF de mismo origen en todas las mutaciones (POST).
  if (method === 'POST' && !isAllowedOrigin(request)) {
    return json({ success: false, error: 'invalid_origin', message: 'Origen no permitido.' }, 403);
  }

  if (path === 'me') {
    if (method !== 'GET') return json({ success: false, error: 'method_not_allowed' }, 405);
    const user = await deps.authenticate(request);
    if (!user) {
      return json(
        { success: false, error: 'unauthorized', message: promoErrorMessage('unauthorized') },
        401,
      );
    }
    return handleMe(config, deps, user);
  }

  if (path === 'redeem') {
    if (method !== 'POST') return json({ success: false, error: 'method_not_allowed' }, 405);
    if (!redeeemLimiter.allow(ipOf(request)).allowed) {
      return json(
        { success: false, error: 'rate_limited', message: 'Demasiados intentos. Espera un momento antes de reintentar.' },
        429,
      );
    }
    const user = await deps.authenticate(request);
    if (!user) {
      return json(
        { success: false, error: 'unauthorized', message: promoErrorMessage('unauthorized') },
        401,
      );
    }
    return handleRedeem(config, deps, request, user);
  }

  if (path === 'creator-code') {
    if (method !== 'POST') return json({ success: false, error: 'method_not_allowed' }, 405);
    const user = await deps.authenticate(request);
    if (!user) {
      return json(
        { success: false, error: 'unauthorized', message: promoErrorMessage('unauthorized') },
        401,
      );
    }
    return handleCreatorCodeSet(config, deps, request, user);
  }

  if (path === 'request') {
    if (method !== 'POST') return json({ success: false, error: 'method_not_allowed' }, 405);
    if (!requestLimiter.allow(ipOf(request)).allowed) {
      return json(
        { success: false, error: 'rate_limited', message: 'Demasiadas solicitudes. Espera un momento.' },
        429,
      );
    }
    const user = await deps.authenticate(request).catch(() => null);
    return handleRequest(config, deps, request, user);
  }

  if (path === 'staff') {
    if (method !== 'GET' && method !== 'POST') {
      return json({ success: false, error: 'method_not_allowed' }, 405);
    }
    if (!staffLimiter.allow(ipOf(request)).allowed) {
      return json({ success: false, error: 'rate_limited', message: 'Demasiadas operaciones. Espera un momento.' }, 429);
    }
    // Autenticación staff (rol admin+ en esta web) + elevación step-up obligatoria.
    const auth = await requireStaff(config, deps, request);
    if (!auth.ok) return auth.response;
    if (method === 'GET') return handleStaffGet(auth.ctx, url);
    const body = (await request.json().catch(() => null)) as JsonRecord | null;
    if (!body) return json({ success: false, error: 'invalid_body', message: 'Cuerpo JSON inválido.' }, 400);
    return handleStaffAction(auth.ctx, body);
  }

  return json({ success: false, error: 'not_found', message: 'Ruta no encontrada.' }, 404);
}
