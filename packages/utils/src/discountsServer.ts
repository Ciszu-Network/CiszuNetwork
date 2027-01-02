/**
 * Descuentos globales y particulares — backend compartido de las 4 webs.
 *
 * Endpoints montados por cada web en app/api/discounts/[...path]/route.ts:
 *   POST quote   → cotiza descuentos aplicables a una lista de artículos/servicios.
 *   GET  active  → descuentos vigentes para la cuenta/web actual (globales y particulares).
 *   GET  staff   → panel staff (list/detail) con rol staff y step-up.
 *   POST staff   → override global por cuenta (desactivar/reactivar), grant/revoke particular.
 *
 * Las tiendas/checkouts importan las funciones server-side para calcular y
 * registrar el uso del descuento de forma atómica con el RPC SQL.
 */

import { createRateLimiter } from './rateLimit';
import {
  buildDiscountQuote,
  discountErrorMessage,
  discountMatchesTarget,
  discountStatus,
  normalizeDiscountConditions,
  normalizeDiscountTargetType,
  DISCOUNT_STATE_LABELS,
  isValidDiscountCode,
  describeDiscountScope,
  describeDiscountTargets,
  type DiscountPublic,
  type DiscountQuote,
  type DiscountTargetInput,
} from './discounts';

export type DiscountWebsite = 'ciszunetwork' | 'ciszubot' | 'ciszukoantony' | 'muzicmania';

export interface DiscountAuthUser {
  userId: string;
  email?: string;
  token?: string;
}

export interface DiscountResolvedUser {
  userId?: string | null;
  userRef?: string | null;
  email?: string | null;
}

export interface DiscountRouteDeps {
  website: DiscountWebsite;
  authenticate: (request: Request) => Promise<DiscountAuthUser | null>;
  verifyStaffElevation: (userId: string, token: string | null) => boolean;
  /** Resuelve la cuenta de la web (CiszuBot usa Discord ID como userRef). */
  resolveUser?: (request: Request) => Promise<DiscountResolvedUser | null>;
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

type JsonRecord = Record<string, unknown>;
export type DiscountRow = DiscountPublic & JsonRecord;

interface DiscountCandidate extends DiscountRow {
  _matchesTarget: boolean;
}

const WEBSITES = new Set<string>(['ciszunetwork', 'ciszubot', 'ciszukoantony', 'muzicmania']);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RANK: Record<string, number> = { owner: 100, admin: 50, mod: 30, bot: 30 };
const quoteLimiter = createRateLimiter({ windowMs: 60_000, max: 120 });
const activeLimiter = createRateLimiter({ windowMs: 60_000, max: 120 });
const staffLimiter = createRateLimiter({ windowMs: 60_000, max: 90 });

const RPC_ERROR_CODES = [
  'invalid_discount',
  'not_approved',
  'wrong_scope',
  'expired',
  'not_started',
  'discount_disabled_user',
  'discount_not_granted',
  'discount_limit_reached',
  'discount_per_account_limit',
  'target_not_eligible',
  'invalid_amount',
  'invalid_site',
  'unauthorized',
] as const;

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

function asRecord(value: unknown): JsonRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function asString(value: unknown, max = 200): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function asStringArray(value: unknown, opts: { upper?: boolean; lower?: boolean } = {}): string[] {
  const raw: unknown[] = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[,\n;]+/) : [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    let v = item.trim();
    if (!v) continue;
    if (opts.upper) v = v.toUpperCase();
    if (opts.lower) v = v.toLowerCase();
    if (!out.includes(v)) out.push(v);
  }
  return out;
}

async function restFetch(
  config: RestConfig,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'HEAD',
  path: string,
  opts: { schema?: string; body?: unknown; prefer?: string } = {},
): Promise<RestResult> {
  const schema = opts.schema ?? 'public';
  const headers: Record<string, string> = {
    apikey: config.key,
    Authorization: `Bearer ${config.key}`,
    Accept: 'application/json',
    ...(method === 'GET' || method === 'HEAD' ? { 'Accept-Profile': schema } : { 'Content-Profile': schema }),
    ...(opts.prefer ? { Prefer: opts.prefer } : {}),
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

function rpcDiscountError(message: string): string {
  for (const code of RPC_ERROR_CODES) {
    if (message.includes(code)) return code;
  }
  return 'discount_failed';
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

async function listDiscountRows(config: RestConfig): Promise<DiscountRow[]> {
  const res = await restFetch(config, 'GET', 'discounts?select=*&order=created_at.desc&limit=500');
  if (!res.ok || !Array.isArray(res.data)) return [];
  return (res.data as JsonRecord[]).map((row) => {
    const raw = asRecord(row);
    return {
      ...raw,
      percent: Number(raw.percent) || 0,
      scope_websites: Array.isArray(raw.scope_websites) ? raw.scope_websites : ['all'],
      target_types: Array.isArray(raw.target_types) ? raw.target_types : ['all'],
      target_ids: Array.isArray(raw.target_ids) ? raw.target_ids : [],
      conditions: normalizeDiscountConditions(raw.conditions),
      allowed_countries: Array.isArray(raw.allowed_countries) ? raw.allowed_countries : [],
      blocked_countries: Array.isArray(raw.blocked_countries) ? raw.blocked_countries : [],
      allowed_user_ids: Array.isArray(raw.allowed_user_ids) ? raw.allowed_user_ids : [],
      blocked_user_ids: Array.isArray(raw.blocked_user_ids) ? raw.blocked_user_ids : [],
      required_tags: Array.isArray(raw.required_tags) ? raw.required_tags : [],
    } as unknown as DiscountRow;
  });
}

async function getDiscountRowByCode(config: RestConfig, code: string): Promise<DiscountRow | null> {
  const res = await restFetch(
    config,
    'GET',
    `discounts?select=*&code=eq.${encodeURIComponent(code.toUpperCase())}&limit=1`,
  );
  if (!res.ok || !Array.isArray(res.data) || !res.data[0]) return null;
  const raw = asRecord(res.data[0]);
  return {
    ...raw,
    percent: Number(raw.percent) || 0,
    target_types: Array.isArray(raw.target_types) ? raw.target_types : ['all'],
    target_ids: Array.isArray(raw.target_ids) ? raw.target_ids : [],
    conditions: normalizeDiscountConditions(raw.conditions),
  } as unknown as DiscountRow;
}

/* -------------------------------------------------------------------------- */
/* Contexto de cuenta y resolución de descuentos                              */
/* -------------------------------------------------------------------------- */

export async function resolveDiscountUser(
  deps: DiscountRouteDeps,
  request: Request,
): Promise<DiscountResolvedUser | null> {
  if (deps.resolveUser) {
    try {
      const resolved = await deps.resolveUser(request);
      if (resolved && (resolved.userId || resolved.userRef)) return resolved;
    } catch {
      /* continúa con Bearer */
    }
  }
  const auth = await deps.authenticate(request).catch(() => null);
  if (!auth) return null;
  return { userId: auth.userId, userRef: auth.userId, email: auth.email ?? null };
}

async function loadUserContext(
  config: RestConfig,
  website: DiscountWebsite,
  user: DiscountResolvedUser | null | undefined,
): Promise<{
  country: string | null;
  tags: string[];
  grants: Array<{ discount_id: string; expires_at?: string | null; active?: boolean }>;
  overrides: Array<{ discount_id: string; website?: string; disabled?: boolean }>;
}> {
  if (!user || (!user.userId && !user.userRef)) {
    return { country: null, tags: [], grants: [], overrides: [] };
  }
  const userId = user.userId && UUID_RE.test(user.userId) ? user.userId.trim() : null;
  const ref = (user.userRef || user.userId || '').trim();
  const profileId = userId ?? (ref && UUID_RE.test(ref) ? ref : null);

  const tasks: Array<Promise<unknown>> = [];
  tasks.push(
    profileId && WEBSITES.has(website)
      ? restFetch(config, 'GET', `profiles?select=country&id=eq.${encodeURIComponent(profileId)}&limit=1`, { schema: website }).then(
          (res) => {
            if (!res.ok || !Array.isArray(res.data) || !res.data[0]) return null;
            const country = asString(asRecord(res.data[0]).country, 8).toUpperCase();
            return { country };
          },
        )
      : Promise.resolve(null),
    userId
      ? restFetch(config, 'GET', `account_tags?select=tag&user_id=eq.${encodeURIComponent(userId)}`).then((res) => {
          if (!res.ok || !Array.isArray(res.data)) return { tags: [] };
          return { tags: res.data.map((row) => asString(asRecord(row).tag, 32).toLowerCase()).filter(Boolean) };
        })
      : Promise.resolve(null),
    ref
      ? restFetch(config, 'GET', `discount_grants?select=discount_id,expires_at,active&user_ref=eq.${encodeURIComponent(ref)}&active=eq.true&limit=500`).then(
          (res) => (res.ok && Array.isArray(res.data) ? res.data.map(asRecord) : []),
        )
      : Promise.resolve([]),
    userId && userId !== ref
      ? restFetch(config, 'GET', `discount_grants?select=discount_id,expires_at,active&user_id=eq.${encodeURIComponent(userId)}&active=eq.true&limit=500`).then(
          (res) => (res.ok && Array.isArray(res.data) ? res.data.map(asRecord) : []),
        )
      : Promise.resolve([]),
    ref
      ? restFetch(config, 'GET', `discount_overrides?select=discount_id,website,disabled&user_ref=eq.${encodeURIComponent(ref)}&disabled=eq.true&limit=500`).then(
          (res) => (res.ok && Array.isArray(res.data) ? res.data.map(asRecord) : []),
        )
      : Promise.resolve([]),
    userId && userId !== ref
      ? restFetch(config, 'GET', `discount_overrides?select=discount_id,website,disabled&user_ref=eq.${encodeURIComponent(userId)}&disabled=eq.true&limit=500`).then(
          (res) => (res.ok && Array.isArray(res.data) ? res.data.map(asRecord) : []),
        )
      : Promise.resolve([]),
  );

  const [profileRes, tagsRes, grantsRef, grantsId, overridesRef, overridesId] = (await Promise.all(tasks)) as [
    { country?: string } | null,
    { tags?: string[] } | null,
    JsonRecord[],
    JsonRecord[],
    JsonRecord[],
    JsonRecord[],
  ];

  const grants = [...grantsRef, ...grantsId].map((row) => ({
    discount_id: asString(row.discount_id, 64),
    expires_at: typeof row.expires_at === 'string' ? row.expires_at : null,
    active: row.active !== false,
  }));
  const overrides = [...overridesRef, ...overridesId].map((row) => ({
    discount_id: asString(row.discount_id, 64),
    website: asString(row.website, 32) || 'global',
    disabled: row.disabled !== false,
  }));

  return {
    country: profileRes?.country || null,
    tags: Array.isArray(tagsRes?.tags) ? tagsRes.tags : [],
    grants: grants.filter((g) => g.discount_id),
    overrides: overrides.filter((o) => o.discount_id),
  };
}

export async function resolveDiscountCandidates(opts: {
  website: DiscountWebsite;
  user?: DiscountResolvedUser | null;
  now?: number;
}): Promise<DiscountCandidate[]> {
  const config = restConfig();
  if (!config) return [];
  const now = opts.now ?? Date.now();
  const user = opts.user ?? null;
  const [allRows, ctx] = await Promise.all([
    listDiscountRows(config),
    loadUserContext(config, opts.website, user),
  ]);
  const userId = user?.userId && UUID_RE.test(user.userId) ? user.userId.trim() : null;
  const userRef = (user?.userRef || user?.userId || '').trim();
  const identificationValues = new Set<string>();
  if (userRef) identificationValues.add(userRef.toLowerCase());
  if (userId) identificationValues.add(userId.toLowerCase());

  const activeGlobals = allRows.filter((row) => {
    if (row.approval_status !== 'approved') return false;
    if (row.state !== 'global') return false;
    if (discountStatus(row, now) !== 'active') return false;
    if (!(row.scope_websites.includes('all') || row.scope_websites.includes(opts.website))) return false;
    return true;
  });
  const activeParts = allRows.filter((row) => {
    if (row.approval_status !== 'approved') return false;
    if (row.state !== 'particular') return false;
    if (discountStatus(row, now) !== 'active') return false;
    if (!(row.scope_websites.includes('all') || row.scope_websites.includes(opts.website))) return false;
    if (!userRef && !userId) return false;
    return ctx.grants.some(
      (grant) =>
        grant.discount_id === row.id &&
        (!grant.expires_at || Date.parse(grant.expires_at) > now),
    );
  });

  const disabledGlobalIds = new Set(
    ctx.overrides
      .filter((override) => override.disabled && (override.website === opts.website || override.website === 'global'))
      .map((override) => override.discount_id),
  );

  const maxChecks = new Map<string, number>();
  const perChecks = new Map<string, number>();

  const eligible: DiscountRow[] = [];
  for (const row of [...activeGlobals, ...activeParts]) {
    if (row.state === 'global' && disabledGlobalIds.has(row.id)) continue;

    const allowedCountries = row.allowed_countries.map((c) => c.toUpperCase());
    const blockedCountries = row.blocked_countries.map((c) => c.toUpperCase());
    const country = ctx.country ? ctx.country.toUpperCase() : '';
    if (allowedCountries.length > 0 && (!country || !allowedCountries.includes(country))) continue;
    if (blockedCountries.length > 0 && country && blockedCountries.includes(country)) continue;

    const allowedIds = row.allowed_user_ids.map((id) => String(id).toLowerCase());
    const blockedIds = row.blocked_user_ids.map((id) => String(id).toLowerCase());
    if (blockedIds.length > 0 && [...identificationValues].some((value) => blockedIds.includes(value))) continue;
    if (allowedIds.length > 0 && ![...identificationValues].some((value) => allowedIds.includes(value))) continue;

    if (row.required_tags.length > 0) {
      const tags = new Set(ctx.tags.map((t) => t.toLowerCase()));
      if (!row.required_tags.every((tag) => tags.has(tag.toLowerCase()))) continue;
    }

    if (row.max_redemptions > 0) {
      let total = maxChecks.get(row.id);
      if (total === undefined) {
        total = await countRows(config, 'public', 'discount_usages', `discount_id=eq.${encodeURIComponent(row.id)}`);
        maxChecks.set(row.id, total);
      }
      if (total >= row.max_redemptions) continue;
    }
    if (row.per_account_limit > 0) {
      if (!userRef && !userId) continue;
      let count = perChecks.get(row.id);
      if (count === undefined) {
        let query = `discount_id=eq.${encodeURIComponent(row.id)}`;
        if (userRef && userId && userRef !== userId) {
          query += `&or=${encodeURIComponent(`(user_ref.eq.${userRef},user_id.eq.${userId})`)}`;
        } else if (userId) {
          query += `&or=${encodeURIComponent(`(user_ref.eq.${userId},user_id.eq.${userId})`)}`;
        } else {
          query += `&user_ref=eq.${encodeURIComponent(userRef)}`;
        }
        count = await countRows(config, 'public', 'discount_usages', query);
        perChecks.set(row.id, count);
      }
      if (count >= row.per_account_limit) continue;
    }
    eligible.push(row);
  }

  eligible.sort((a, b) => {
    const percentDiff = Number(b.percent) - Number(a.percent);
    if (percentDiff !== 0) return percentDiff;
    if (a.state !== b.state) return a.state === 'particular' ? -1 : 1;
    return Date.parse(b.created_at) - Date.parse(a.created_at);
  });

  return eligible.map((row) => ({ ...row, _matchesTarget: true })) as DiscountCandidate[];
}

export interface DiscountQuoteTarget extends DiscountTargetInput {
  key?: string;
  currency?: string | null;
  metadata?: Record<string, unknown> | null;
}

export function quoteDiscountTarget(candidates: DiscountCandidate[], target: DiscountQuoteTarget): DiscountQuote {
  const chosen =
    candidates.find((candidate) => discountMatchesTarget(candidate, target)) ?? null;
  return buildDiscountQuote(target, chosen, chosen ? Number(chosen.percent) : 0);
}

export async function quoteDiscountForTarget(opts: {
  website: DiscountWebsite;
  user?: DiscountResolvedUser | null;
  target: DiscountQuoteTarget;
  candidates?: DiscountCandidate[];
  now?: number;
}): Promise<{ quote: DiscountQuote; candidates: DiscountCandidate[] }> {
  const candidates = opts.candidates ?? (await resolveDiscountCandidates({ website: opts.website, user: opts.user, now: opts.now }));
  return { quote: quoteDiscountTarget(candidates, opts.target), candidates };
}

export async function consumeDiscountUsage(opts: {
  website: DiscountWebsite;
  user: DiscountResolvedUser | null | undefined;
  target: DiscountQuoteTarget;
  quote: DiscountQuote;
  orderId?: string | null;
  metadata?: Record<string, unknown> | null;
}): Promise<{ ok: true; usage: JsonRecord; discount: JsonRecord | null } | { ok: false; error: string; message: string }> {
  const config = restConfig();
  if (!config) return { ok: false, error: 'not_configured', message: 'Supabase no configurado.' };
  if (!opts.quote.applied) return { ok: true, usage: {}, discount: null };
  const user = opts.user ?? null;
  const userId = user?.userId && UUID_RE.test(user.userId) ? user.userId.trim() : null;
  const userRef = (user?.userRef || user?.userId || '').trim();
  if (!userId && !userRef) {
    return { ok: false, error: 'unauthorized', message: discountErrorMessage('unauthorized') };
  }
  const rpc = await restFetch(config, 'POST', 'rpc/consume_discount_usage', {
    body: {
      p_discount_id: opts.quote.applied.id,
      p_user_id: userId,
      p_user_ref: userRef,
      p_website: opts.website,
      p_target_type: opts.target.target_type ?? 'custom',
      p_target_id: opts.target.target_id ?? opts.target.target_key ?? opts.target.target_slug ?? null,
      p_order_id: opts.orderId ?? null,
      p_original: opts.quote.base_amount,
      p_final: opts.quote.final_amount,
      p_currency: opts.quote.currency,
      p_percent: opts.quote.percent,
      p_metadata: {
        ...(opts.metadata ?? {}),
        target_slug: opts.target.target_slug ?? null,
        identifiers: opts.target.identifiers ?? [],
      },
    },
  });
  if (!rpc.ok) {
    const code = rpcDiscountError(errorText(rpc));
    return { ok: false, error: code, message: discountErrorMessage(code, 'No se pudo aplicar el descuento.') };
  }
  const result = Array.isArray(rpc.data) ? asRecord(rpc.data[0]) : asRecord(rpc.data);
  return {
    ok: true,
    usage: asRecord(result.usage),
    discount: result.discount ? asRecord(result.discount) : null,
  };
}

/* -------------------------------------------------------------------------- */
/* Helpers de staff                                                           */
/* -------------------------------------------------------------------------- */

async function writeDiscountAudit(
  config: RestConfig,
  entry: {
    discount_id?: string | null;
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
  await restFetch(config, 'POST', 'discount_audit', {
    prefer: 'return=minimal',
    body: {
      discount_id: entry.discount_id ?? null,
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

async function getRole(config: RestConfig, userId: string, website: string): Promise<string> {
  const res = await restFetch(
    config,
    'GET',
    `user_roles?select=role&user_id=eq.${encodeURIComponent(userId)}&website=eq.${encodeURIComponent(website)}&limit=1`,
  );
  if (!res.ok || !Array.isArray(res.data) || !res.data[0]) return '';
  return asString(asRecord(res.data[0]).role, 32).toLowerCase();
}

async function actorLabelFor(config: RestConfig, user: DiscountAuthUser, website: string): Promise<string> {
  const res = await restFetch(
    config,
    'GET',
    `profiles?select=display_name,username,email&id=eq.${encodeURIComponent(user.userId)}&limit=1`,
    { schema: website },
  );
  if (res.ok && Array.isArray(res.data) && res.data[0]) {
    const row = asRecord(res.data[0]);
    const label = asString(row.display_name, 80) || asString(row.username, 80) || asString(row.email, 120);
    if (label) return label;
  }
  return user.email || user.userId;
}

interface StaffContext {
  config: RestConfig;
  deps: DiscountRouteDeps;
  user: DiscountAuthUser;
  role: string;
  rank: number;
  actorLabel: string;
}

async function requireDiscountStaff(
  config: RestConfig,
  deps: DiscountRouteDeps,
  request: Request,
): Promise<{ ok: true; ctx: StaffContext } | { ok: false; response: Response }> {
  const user = await deps.authenticate(request);
  if (!user) return { ok: false, response: json({ success: false, error: 'unauthorized', message: 'No autorizado.' }, 401) };
  const role = await getRole(config, user.userId, deps.website);
  const rank = RANK[role] ?? 0;
  if (rank < 30) {
    return {
      ok: false,
      response: json({ success: false, error: 'forbidden', message: 'Sin permisos de staff para descuentos.' }, 403),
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
  const actorLabel = await actorLabelFor(config, user, deps.website);
  return { ok: true, ctx: { config, deps, user, role, rank, actorLabel } };
}

function publicDiscountSummary(row: DiscountRow): JsonRecord {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    state: row.state,
    state_label: DISCOUNT_STATE_LABELS[row.state] ?? row.state,
    reason: row.reason,
    percent: row.percent,
    status: discountStatus(row),
    scope_websites: row.scope_websites,
    target_types: row.target_types,
    target_ids: row.target_ids,
    conditions: row.conditions,
    starts_at: row.starts_at,
    expires_at: row.expires_at,
    validity_minutes: row.validity_minutes,
    max_redemptions: row.max_redemptions,
    per_account_limit: row.per_account_limit,
    allowed_countries: row.allowed_countries,
    blocked_countries: row.blocked_countries,
    allowed_user_ids: row.allowed_user_ids,
    blocked_user_ids: row.blocked_user_ids,
    required_tags: row.required_tags,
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
    times_used: row.times_used,
  };
}

function parseDate(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') return null;
  const date = new Date(String(raw));
  if (!Number.isFinite(date.getTime())) return null;
  return date.toISOString();
}

/* -------------------------------------------------------------------------- */
/* Cotización                                                                 */
/* -------------------------------------------------------------------------- */

function sanitizeQuoteItem(raw: unknown): DiscountQuoteTarget | null {
  const rec = asRecord(raw);
  const amount = Number(rec.amount);
  if (!Number.isFinite(amount) || amount < 0 || amount > 1_000_000_000) return null;
  const targetType = normalizeDiscountTargetType(rec.target_type ?? 'custom');
  if (!targetType) return null;
  const identifiers = asStringArray(rec.identifiers).slice(0, 20);
  const metadata = asRecord(rec.metadata);
  const currency = asString(rec.currency ?? 'USD', 8).toUpperCase() || 'USD';
  return {
    key: asString(rec.key, 80) || undefined,
    target_type: targetType,
    target_id: asString(rec.target_id, 120) || null,
    target_slug: asString(rec.target_slug, 120) || null,
    target_key: asString(rec.target_key, 160) || null,
    identifiers,
    amount,
    currency,
    metadata,
  };
}

async function handleQuote(deps: DiscountRouteDeps, request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as JsonRecord | null;
  if (!body) return json({ success: false, error: 'invalid_body', message: 'Cuerpo JSON inválido.' }, 400);
  const rawItems = Array.isArray(body.items) ? body.items : [body];
  if (rawItems.length === 0 || rawItems.length > 60) {
    return json({ success: false, error: 'invalid_items', message: 'Envía entre 1 y 60 artículos a cotizar.' }, 400);
  }
  const items = rawItems.map(sanitizeQuoteItem);
  if (items.some((item) => item === null)) {
    return json({ success: false, error: 'invalid_item', message: 'Artículo de cotización inválido.' }, 400);
  }
  const user = await resolveDiscountUser(deps, request);
  const candidates = await resolveDiscountCandidates({ website: deps.website, user });
  const quotes = (items as DiscountQuoteTarget[]).map((item) => quoteDiscountTarget(candidates, item));
  return json({
    success: true,
    website: deps.website,
    resolved: Boolean(user),
    quotes,
    quote: quotes[0],
    available: candidates.length,
  });
}

async function handleActive(deps: DiscountRouteDeps, request: Request): Promise<Response> {
  const user = await resolveDiscountUser(deps, request);
  const candidates = await resolveDiscountCandidates({ website: deps.website, user });
  return json({
    success: true,
    website: deps.website,
    resolved: Boolean(user),
    discounts: candidates.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      state: row.state,
      state_label: DISCOUNT_STATE_LABELS[row.state] ?? row.state,
      percent: Number(row.percent),
      reason: row.reason,
      expires_at: row.expires_at ?? null,
      scope_websites: row.scope_websites,
      target_types: row.target_types,
      target_ids: row.target_ids,
      conditions: row.conditions,
      description: row.description,
    })),
  });
}

/* -------------------------------------------------------------------------- */
/* Staff                                                                      */
/* -------------------------------------------------------------------------- */

async function handleStaffGet(ctx: StaffContext, url: URL): Promise<Response> {
  const { config, deps } = ctx;
  const view = (url.searchParams.get('view') || 'list').toLowerCase();
  if (view === 'detail') {
    const code = isValidDiscountCode(url.searchParams.get('code')) ?? '';
    if (!code) return json({ success: false, error: 'invalid_code' }, 400);
    const row = await getDiscountRowByCode(config, code);
    if (!row) return json({ success: false, error: 'not_found', message: 'Descuento no encontrado.' }, 404);
    const [grantsRes, overridesRes, usagesRes, auditRes] = await Promise.all([
      restFetch(config, 'GET', `discount_grants?select=*&discount_id=eq.${encodeURIComponent(row.id)}&order=granted_at.desc&limit=200`),
      restFetch(config, 'GET', `discount_overrides?select=*&discount_id=eq.${encodeURIComponent(row.id)}&order=updated_at.desc&limit=200`),
      restFetch(config, 'GET', `discount_usages?select=*&discount_id=eq.${encodeURIComponent(row.id)}&order=created_at.desc&limit=100`),
      restFetch(config, 'GET', `discount_audit?select=*&code=eq.${encodeURIComponent(row.code)}&order=created_at.desc&limit=100`),
    ]);
    return json({
      success: true,
      website: deps.website,
      discount: publicDiscountSummary(row),
      detail: row,
      grants: grantsRes.ok && Array.isArray(grantsRes.data) ? grantsRes.data : [],
      overrides: overridesRes.ok && Array.isArray(overridesRes.data) ? overridesRes.data : [],
      usages: usagesRes.ok && Array.isArray(usagesRes.data) ? usagesRes.data : [],
      audit: auditRes.ok && Array.isArray(auditRes.data) ? auditRes.data : [],
    });
  }
  const rows = await listDiscountRows(config);
  const now = Date.now();
  const counts: Record<string, number> = { active: 0, expired: 0, pending: 0, rejected: 0, deleted: 0, scheduled: 0, inactive: 0 };
  for (const row of rows) {
    const status = discountStatus(row, now);
    counts[status] = (counts[status] ?? 0) + 1;
  }
  const totalUsages = await countRows(config, 'public', 'discount_usages', 'id=not.is.null');
  const activeGrants = await countRows(config, 'public', 'discount_grants', 'active=eq.true', 'discount_id');
  const disabledOverrides = await countRows(config, 'public', 'discount_overrides', 'disabled=eq.true', 'discount_id');
  const statusFilter = (url.searchParams.get('status') || '').toLowerCase();
  const filtered = statusFilter ? rows.filter((row) => discountStatus(row, now) === statusFilter) : rows;
  return json({
    success: true,
    website: deps.website,
    viewer: { userId: ctx.user.userId, role: ctx.role, rank: ctx.rank, label: ctx.actorLabel },
    discounts: filtered.map(publicDiscountSummary),
    telemetry: {
      totalDiscounts: rows.length,
      activeDiscounts: counts.active,
      expiredDiscounts: counts.expired,
      pendingDiscounts: counts.pending,
      globalDiscounts: rows.filter((row) => row.state === 'global').length,
      particularDiscounts: rows.filter((row) => row.state === 'particular').length,
      totalUsages,
      activeGrants,
      disabledOverrides,
    },
  });
}

async function handleStaffPost(ctx: StaffContext, body: JsonRecord): Promise<Response> {
  const { config, deps, user, role, actorLabel, rank } = ctx;
  const action = asString(body.action, 40).toLowerCase();
  const code = isValidDiscountCode(body.code);
  if (!code) return json({ success: false, error: 'invalid_code', message: 'Código de descuento inválido.' }, 400);
  const row = await getDiscountRowByCode(config, code);
  if (!row) return json({ success: false, error: 'not_found', message: 'Descuento no encontrado.' }, 404);
  if (row.deleted_at) return json({ success: false, error: 'already_deleted', message: 'El descuento está eliminado.' }, 409);
  const userRef = asString(body.userRef ?? body.user_ref, 120);
  const userIdRaw = asString(body.userId ?? body.user_id, 64);
  const userId = UUID_RE.test(userIdRaw) ? userIdRaw : null;
  const websiteRaw = asString(body.website, 32).toLowerCase();
  const overrideWebsite = websiteRaw && (websiteRaw === 'global' || WEBSITES.has(websiteRaw)) ? websiteRaw : deps.website;

  if (action === 'set_user_override') {
    if (!userRef && !userId) {
      return json({ success: false, error: 'missing_user', message: 'Indica la cuenta (UUID o Discord ID).' }, 400);
    }
    if (row.state !== 'global') {
      return json({ success: false, error: 'not_global', message: 'Solo los descuentos globales se desactivan por cuenta; para un particular revócalo.' }, 400);
    }
    const disabled = body.disabled !== false;
    const note = asString(body.note, 300) || null;
    const targetRef = userRef || userId || '';
    if (overrideWebsite !== deps.website && overrideWebsite !== 'global') {
      return json({ success: false, error: 'invalid_website', message: 'No puedes gestionar overrides de otra web desde este panel.' }, 400);
    }
    const upsert = await restFetch(config, 'POST', 'discount_overrides?on_conflict=discount_id,website,user_ref', {
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: {
        discount_id: row.id,
        website: deps.website,
        user_ref: targetRef,
        user_id: userId,
        disabled,
        note,
        updated_by: user.userId,
        updated_by_label: actorLabel,
        updated_at: new Date().toISOString(),
      },
    });
    if (!upsert.ok) {
      return json({ success: false, error: 'override_failed', message: errorText(upsert).slice(0, 200) }, 500);
    }
    await writeDiscountAudit(config, {
      discount_id: row.id,
      code: row.code,
      action: disabled ? 'override_disabled' : 'override_enabled',
      actor_id: user.userId,
      actor_email: user.email ?? null,
      actor_label: actorLabel,
      actor_role: role,
      actor_website: deps.website,
      details: { target_ref: targetRef, website: deps.website, note },
    });
    return json({
      success: true,
      message: disabled
        ? `Descuento ${row.code} desactivado para la cuenta ${targetRef} en ${deps.website}.`
        : `Descuento ${row.code} reactivado para la cuenta ${targetRef} en ${deps.website}.`,
    });
  }

  if (action === 'grant' || action === 'revoke') {
    if (rank < 50) {
      return json({ success: false, error: 'forbidden', message: 'Otorgar o revocar descuentos particulares requiere admin+.' }, 403);
    }
    if (!userRef && !userId) {
      return json({ success: false, error: 'missing_user', message: 'Indica la cuenta (UUID o Discord ID).' }, 400);
    }
    if (row.state !== 'particular') {
      return json({ success: false, error: 'not_particular', message: 'Solo se otorgan/revocan descuentos particulares; los globales se desactivan por cuenta.' }, 400);
    }
    const targetRef = userRef || userId || '';
    if (action === 'grant') {
      let expiresAt: string | null = null;
      if (body.expiresAt !== undefined && body.expiresAt !== null && body.expiresAt !== '') {
        expiresAt = parseDate(body.expiresAt);
        if (!expiresAt) return json({ success: false, error: 'invalid_expires_at' }, 400);
        if (Date.parse(expiresAt) <= Date.now()) return json({ success: false, error: 'expires_in_past', message: 'La expiración debe ser futura.' }, 400);
      }
      const note = asString(body.note, 300) || null;
      const upsert = await restFetch(config, 'POST', 'discount_grants?on_conflict=discount_id,user_ref', {
        prefer: 'resolution=merge-duplicates,return=minimal',
        body: {
          discount_id: row.id,
          discount_code: row.code,
          user_id: userId,
          user_ref: targetRef,
          source: 'manual_panel',
          active: true,
          expires_at: expiresAt,
          granted_by: user.userId,
          granted_by_label: actorLabel,
          granted_at: new Date().toISOString(),
          revoked_at: null,
          revoked_by: null,
          revoked_by_label: null,
          note,
        },
      });
      if (!upsert.ok) return json({ success: false, error: 'grant_failed', message: errorText(upsert).slice(0, 200) }, 500);
      await writeDiscountAudit(config, {
        discount_id: row.id,
        code: row.code,
        action: 'granted',
        actor_id: user.userId,
        actor_email: user.email ?? null,
        actor_label: actorLabel,
        actor_role: role,
        actor_website: deps.website,
        details: { target_ref: targetRef, user_id: userId, expires_at: expiresAt, note, source: 'manual_panel' },
      });
      return json({ success: true, message: `Descuento particular ${row.code} otorgado a ${targetRef}.` });
    }

    const patch = await restFetch(
      config,
      'PATCH',
      `discount_grants?discount_id=eq.${encodeURIComponent(row.id)}&user_ref=eq.${encodeURIComponent(targetRef)}&active=eq.true`,
      {
        prefer: 'return=representation',
        body: {
          active: false,
          revoked_at: new Date().toISOString(),
          revoked_by: user.userId,
          revoked_by_label: actorLabel,
          note: asString(body.note, 300) || null,
        },
      },
    );
    if (!patch.ok) return json({ success: false, error: 'revoke_failed', message: errorText(patch).slice(0, 200) }, 500);
    await writeDiscountAudit(config, {
      discount_id: row.id,
      code: row.code,
      action: 'revoked',
      actor_id: user.userId,
      actor_email: user.email ?? null,
      actor_label: actorLabel,
      actor_role: role,
      actor_website: deps.website,
      details: { target_ref: targetRef, note: asString(body.note, 300) || null },
    });
    return json({ success: true, message: `Descuento particular ${row.code} revocado a ${targetRef}.` });
  }

  return json({ success: false, error: 'invalid_action', message: 'Acción inválida.' }, 400);
}

/* -------------------------------------------------------------------------- */
/* Dispatcher                                                                 */
/* -------------------------------------------------------------------------- */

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

export async function handleDiscountRequest(request: Request, deps: DiscountRouteDeps): Promise<Response> {
  const config = restConfig();
  if (!config) return json({ success: false, error: 'not_configured', message: 'Supabase no configurado.' }, 503);
  const url = new URL(request.url);
  const marker = '/api/discounts/';
  const index = url.pathname.indexOf(marker);
  const rawPath = index >= 0 ? url.pathname.slice(index + marker.length) : '';
  const path = rawPath.replace(/^\/+|\/+$/g, '').split('/')[0]?.toLowerCase() || '';
  const method = request.method.toUpperCase();

  if (method === 'POST' && !isAllowedOrigin(request)) {
    return json({ success: false, error: 'invalid_origin', message: 'Origen no permitido.' }, 403);
  }

  if (path === 'quote') {
    if (method !== 'POST') return json({ success: false, error: 'method_not_allowed' }, 405);
    if (!quoteLimiter.allow(ipOf(request)).allowed) {
      return json({ success: false, error: 'rate_limited', message: 'Demasiadas cotizaciones. Espera un momento.' }, 429);
    }
    return handleQuote(deps, request);
  }

  if (path === 'active') {
    if (method !== 'GET') return json({ success: false, error: 'method_not_allowed' }, 405);
    if (!activeLimiter.allow(ipOf(request)).allowed) {
      return json({ success: false, error: 'rate_limited', message: 'Demasiadas solicitudes. Espera un momento.' }, 429);
    }
    return handleActive(deps, request);
  }

  if (path === 'staff') {
    if (method !== 'GET' && method !== 'POST') return json({ success: false, error: 'method_not_allowed' }, 405);
    if (!staffLimiter.allow(ipOf(request)).allowed) {
      return json({ success: false, error: 'rate_limited', message: 'Demasiadas operaciones. Espera un momento.' }, 429);
    }
    const auth = await requireDiscountStaff(config, deps, request);
    if (!auth.ok) return auth.response;
    if (method === 'GET') return handleStaffGet(auth.ctx, url);
    const body = (await request.json().catch(() => null)) as JsonRecord | null;
    if (!body) return json({ success: false, error: 'invalid_body', message: 'Cuerpo JSON inválido.' }, 400);
    return handleStaffPost(auth.ctx, body);
  }

  return json({ success: false, error: 'not_found', message: 'Ruta no encontrada.' }, 404);
}

/** Helpers opcionales para depurar/eliminar la advertencia de import no usado. */
export function describeDiscountForAdmin(row: DiscountRow): string {
  return `${row.code} · ${row.percent}% · ${row.state} · ${row.reason} · ${describeDiscountScope(row.scope_websites)} · ${describeDiscountTargets(row.target_types, row.target_ids)}`;
}
