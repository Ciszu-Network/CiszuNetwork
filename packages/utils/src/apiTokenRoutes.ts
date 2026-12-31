/**
 * Handlers HTTP del sistema de API tokens personales (CISZU ID).
 *
 * Cada web monta sus rutas `/api/account/api-tokens` y
 * `/api/account/api-tokens/[id]` usando `createApiTokenHandlers(website)`.
 * La sesión web (Bearer de Supabase) gestiona los tokens; los tokens `czak...`
 * no pueden gestionar tokens (solo consumir las APIs permitidas por sus scopes).
 */

import { createRateLimiter } from './rateLimit';
import { availableFactorTypes, emailTwoFactorEnabled } from './mfaServer';
import { verifyMfaFactor, verifyWebauthnAssertion } from './mfaRoutes';
import {
  API_TOKEN_ALL,
  API_TOKEN_PREFIXES,
  API_TOKEN_SITE_CONFIG,
  apiScopeCatalog,
  apiTokenRest,
  apiTokenRestReady,
  generateApiToken,
  normalizeApiScopes,
  parseApiToken,
  type ApiTokenRow,
  type ApiTokenWebsite,
} from './apiTokens';

const createLimiter = createRateLimiter({ windowMs: 60_000, max: 20 });
const actionLimiter = createRateLimiter({ windowMs: 60_000, max: 60 });

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

function ipOf(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.headers.get('x-real-ip')?.trim()
    || 'unknown';
}

async function readBody<T extends Record<string, unknown>>(request: Request): Promise<T> {
  try {
    const parsed = (await request.json()) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as T) : ({} as T);
  } catch {
    return {} as T;
  }
}

interface SessionUser {
  userId: string;
  email: string;
}

async function sessionUserFrom(request: Request): Promise<SessionUser | null> {
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  if (!token || token.startsWith('czak') || parseApiToken(token)) return null;
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const user = (await res.json().catch(() => null)) as { id?: string; email?: string } | null;
    if (!user?.id) return null;
    return { userId: user.id, email: user.email ?? '' };
  } catch {
    return null;
  }
}

const EXPIRY_MS: Record<string, number> = {
  '1d': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
  '90d': 90 * 24 * 60 * 60 * 1000,
  '365d': 365 * 24 * 60 * 60 * 1000,
};

function resolveExpiry(input: unknown, allowNever: boolean): { ok: true; expiresAt: string | null } | { ok: false; error: string } {
  const raw = input === undefined || input === null || input === '' ? '1d' : String(input).trim().toLowerCase();
  if (raw === 'never') {
    if (!allowNever) return { ok: false, error: 'mfa_required_for_never' };
    return { ok: true, expiresAt: null };
  }
  const ms = EXPIRY_MS[raw];
  if (!ms) return { ok: false, error: 'invalid_expiry' };
  return { ok: true, expiresAt: new Date(Date.now() + ms).toISOString() };
}

interface MfaCheck {
  ok: boolean;
  status?: number;
  error?: string;
  detail?: string;
  type?: string;
}

async function verifySecondFactor(
  website: ApiTokenWebsite,
  request: Request,
  userId: string,
  body: { mfa_type?: unknown; mfa_code?: unknown; mfa_challenge_id?: unknown; mfa_response?: unknown },
  required: boolean,
): Promise<MfaCheck> {
  const mfaSite = API_TOKEN_SITE_CONFIG[website].mfaSite;
  const [factors, emailEnabled] = await Promise.all([
    availableFactorTypes(userId, mfaSite).catch(() => []),
    emailTwoFactorEnabled(userId, mfaSite).catch(() => false),
  ]);
  const configured = factors.length > 0 || emailEnabled;
  const type = String(body.mfa_type || '').trim().toLowerCase();
  const code = String(body.mfa_code || '').trim();
  const challengeId = String(body.mfa_challenge_id || '').trim();
  const hasWebauthn = type === 'webauthn' && Boolean(challengeId) && body.mfa_response !== undefined && body.mfa_response !== null;
  if (!configured) {
    return { ok: false, status: 400, error: 'mfa_not_configured', detail: 'Activa la verificación en dos pasos antes de crear o renovar tokens.' };
  }
  if (!type || (!code && !hasWebauthn)) {
    return required
      ? { ok: false, status: 400, error: 'mfa_required' }
      : { ok: true, type: 'skip' };
  }
  const allowed = new Set<string>([...factors, ...(emailEnabled ? ['email'] : [])]);
  if (type !== 'recovery' && !allowed.has(type)) {
    return { ok: false, status: 400, error: 'mfa_not_available' };
  }
  if (type === 'webauthn') {
    const webauthnResult = await verifyWebauthnAssertion(mfaSite, userId, challengeId, body.mfa_response, request);
    if (!webauthnResult.ok) {
      return { ok: false, status: 401, error: 'mfa_invalid', detail: webauthnResult.error };
    }
    return { ok: true, type };
  }
  const result = await verifyMfaFactor(
    mfaSite,
    userId,
    type,
    code,
    challengeId,
    request,
  );
  if (!result.ok) {
    return { ok: false, status: 401, error: 'mfa_invalid', detail: result.error };
  }
  return { ok: true, type };
}

type TokenSnapshot = Pick<ApiTokenRow, 'name' | 'description' | 'scopes' | 'expires_at' | 'paused_at' | 'revoked_at'>;

function snapshotOf(row: ApiTokenRow): TokenSnapshot {
  return {
    name: row.name,
    description: row.description ?? '',
    scopes: Array.isArray(row.scopes) ? row.scopes : [],
    expires_at: row.expires_at ?? null,
    paused_at: row.paused_at ?? null,
    revoked_at: row.revoked_at ?? null,
  };
}

function publicToken(row: ApiTokenRow) {
  const now = Date.now();
  const status = row.revoked_at
    ? 'revoked'
    : row.paused_at
      ? 'paused'
      : row.expires_at && Date.parse(row.expires_at) <= now
        ? 'expired'
        : 'active';
  return {
    id: row.id,
    website: row.website,
    name: row.name,
    description: row.description ?? '',
    token_prefix: row.token_prefix,
    scopes: Array.isArray(row.scopes) ? row.scopes : [],
    expires_at: row.expires_at ?? null,
    paused_at: row.paused_at ?? null,
    revoked_at: row.revoked_at ?? null,
    last_used_at: row.last_used_at ?? null,
    last_used_ip: row.last_used_ip ?? null,
    use_count: Number(row.use_count ?? 0),
    created_mfa_type: row.created_mfa_type ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    status,
  };
}

const TOKEN_COLUMNS = 'id,user_id,website,name,description,token_prefix,scopes,expires_at,paused_at,revoked_at,last_used_at,last_used_ip,use_count,created_mfa_type,created_at,updated_at';

async function insertEvent(input: {
  tokenId: string;
  userId: string;
  website: ApiTokenWebsite;
  tokenName: string;
  tokenPrefix: string;
  action: string;
  actorUserId: string;
  request: Request;
  before?: TokenSnapshot | null;
  after?: TokenSnapshot | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await apiTokenRest('api_token_events', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        token_id: input.tokenId,
        user_id: input.userId,
        website: input.website,
        token_name: input.tokenName,
        token_prefix: input.tokenPrefix,
        action: input.action,
        actor_user_id: input.actorUserId,
        ip: ipOf(input.request),
        snapshot_before: input.before ?? null,
        snapshot_after: input.after ?? null,
        metadata: input.metadata ?? {},
      }),
    });
  } catch {
    /* el historial es best-effort; no invalida la operación principal */
  }
}

async function fetchTokenForUser(website: ApiTokenWebsite, userId: string, id: string): Promise<ApiTokenRow | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const res = await apiTokenRest(
    `api_tokens?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&website=eq.${encodeURIComponent(website)}&select=${TOKEN_COLUMNS}&limit=1`,
  );
  if (!res.ok) return null;
  const rows = (await res.json().catch(() => [])) as ApiTokenRow[];
  return rows[0] ?? null;
}

export function createApiTokenHandlers(website: ApiTokenWebsite) {
  if (!API_TOKEN_PREFIXES[website]) throw new Error('invalid_api_token_website');

  return {
    async list(request: Request): Promise<Response> {
      const rl = actionLimiter.allow(ipOf(request));
      if (!rl.allowed) return json({ success: false, error: 'rate_limited' }, 429);
      const user = await sessionUserFrom(request);
      if (!user) return json({ success: false, error: 'unauthorized' }, 401);
      if (!apiTokenRestReady()) return json({ success: false, error: 'tokens_unavailable' }, 500);
      const [tokensRes, eventsRes] = await Promise.all([
        apiTokenRest(
          `api_tokens?user_id=eq.${encodeURIComponent(user.userId)}&website=eq.${encodeURIComponent(website)}&select=${TOKEN_COLUMNS}&order=created_at.desc`,
        ),
        apiTokenRest(
          `api_token_events?user_id=eq.${encodeURIComponent(user.userId)}&website=eq.${encodeURIComponent(website)}&select=id,token_id,token_name,token_prefix,action,ip,metadata,created_at&order=created_at.desc&limit=40`,
        ),
      ]);
      const tokens = tokensRes.ok ? ((await tokensRes.json().catch(() => [])) as ApiTokenRow[]) : [];
      const events = eventsRes.ok ? await eventsRes.json().catch(() => []) : [];
      return json({
        success: true,
        website,
        prefix: API_TOKEN_PREFIXES[website],
        scopes: apiScopeCatalog(website),
        default_expiry: '1d',
        expiries: [
          { id: '1d', label: '1 día' },
          { id: '7d', label: '7 días' },
          { id: '30d', label: '30 días' },
          { id: '90d', label: '90 días' },
          { id: '365d', label: '1 año' },
          { id: 'never', label: 'Nunca (requiere 2FA)' },
        ],
        tokens: tokens.map(publicToken),
        events: Array.isArray(events) ? events : [],
      });
    },

    async create(request: Request): Promise<Response> {
      const rl = createLimiter.allow(ipOf(request));
      if (!rl.allowed) return json({ success: false, error: 'rate_limited' }, 429);
      const user = await sessionUserFrom(request);
      if (!user) return json({ success: false, error: 'unauthorized' }, 401);
      if (!apiTokenRestReady()) return json({ success: false, error: 'tokens_unavailable' }, 500);
      const body = await readBody<{
        name?: unknown; description?: unknown; scopes?: unknown; expires_in?: unknown;
        mfa_type?: unknown; mfa_code?: unknown; mfa_challenge_id?: unknown; mfa_response?: unknown;
      }>(request);
      const name = String(body.name ?? '').trim();
      const description = String(body.description ?? '').trim();
      if (name.length < 1 || name.length > 80) return json({ success: false, error: 'invalid_name' }, 400);
      if (description.length > 300) return json({ success: false, error: 'description_too_long' }, 400);
      const scopes = normalizeApiScopes(website, body.scopes);
      if (!scopes) return json({ success: false, error: 'invalid_scopes' }, 400);
      const expiry = resolveExpiry(body.expires_in, true);
      if (!expiry.ok) return json({ success: false, error: expiry.error }, 400);

      const mfa = await verifySecondFactor(website, request, user.userId, body, true);
      if (!mfa.ok) return json({ success: false, error: mfa.error, detail: mfa.detail }, mfa.status ?? 400);

      const existingRes = await apiTokenRest(
        `api_tokens?user_id=eq.${encodeURIComponent(user.userId)}&website=eq.${encodeURIComponent(website)}&select=id&limit=25`,
      );
      const existing = existingRes.ok ? ((await existingRes.json().catch(() => [])) as unknown[]) : [];
      if (existing.length >= 25) return json({ success: false, error: 'token_limit_reached' }, 409);

      let inserted: ApiTokenRow | null = null;
      let token = '';
      for (let attempt = 0; attempt < 3 && !inserted; attempt += 1) {
        const generated = generateApiToken(website);
        const res = await apiTokenRest('api_tokens', {
          method: 'POST',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({
            user_id: user.userId,
            website,
            name,
            description,
            token_prefix: generated.tokenPrefix,
            token_hash: generated.tokenHash,
            scopes,
            expires_at: expiry.expiresAt,
            created_mfa_type: mfa.type ?? null,
          }),
        });
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          if (text.includes('duplicate') || text.includes('23505')) continue;
          return json({ success: false, error: 'token_create_failed' }, 500);
        }
        const rows = (await res.json().catch(() => [])) as ApiTokenRow[];
        inserted = rows[0] ?? null;
        token = generated.token;
      }
      if (!inserted) return json({ success: false, error: 'token_create_failed' }, 500);

      await insertEvent({
        tokenId: inserted.id,
        userId: user.userId,
        website,
        tokenName: inserted.name,
        tokenPrefix: inserted.token_prefix,
        action: 'created',
        actorUserId: user.userId,
        request,
        before: null,
        after: snapshotOf(inserted),
        metadata: { expires_at: inserted.expires_at, scopes: inserted.scopes, mfa_type: mfa.type ?? null },
      });

      return json({
        success: true,
        token,
        tokenInfo: publicToken(inserted),
        warning: 'Guarda este token ahora: por seguridad solo se muestra una vez y no podrás volver a verlo.',
      }, 201);
    },

    async getItem(request: Request, id: string): Promise<Response> {
      const rl = actionLimiter.allow(ipOf(request));
      if (!rl.allowed) return json({ success: false, error: 'rate_limited' }, 429);
      const user = await sessionUserFrom(request);
      if (!user) return json({ success: false, error: 'unauthorized' }, 401);
      const token = await fetchTokenForUser(website, user.userId, id);
      if (!token) return json({ success: false, error: 'not_found' }, 404);
      const eventsRes = await apiTokenRest(
        `api_token_events?token_id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.userId)}&website=eq.${encodeURIComponent(website)}&select=id,action,ip,metadata,created_at&order=created_at.desc&limit=50`,
      );
      const events = eventsRes.ok ? await eventsRes.json().catch(() => []) : [];
      return json({ success: true, token: publicToken(token), events: Array.isArray(events) ? events : [] });
    },

    async patchItem(request: Request, id: string): Promise<Response> {
      const rl = actionLimiter.allow(ipOf(request));
      if (!rl.allowed) return json({ success: false, error: 'rate_limited' }, 429);
      const user = await sessionUserFrom(request);
      if (!user) return json({ success: false, error: 'unauthorized' }, 401);
      const current = await fetchTokenForUser(website, user.userId, id);
      if (!current) return json({ success: false, error: 'not_found' }, 404);
      const body = await readBody<{
        action?: unknown; name?: unknown; description?: unknown; scopes?: unknown; expires_in?: unknown;
        mfa_type?: unknown; mfa_code?: unknown; mfa_challenge_id?: unknown; mfa_response?: unknown;
      }>(request);
      const action = String(body.action ?? 'update').trim().toLowerCase();
      const before = snapshotOf(current);
      const update: Record<string, unknown> = { updated_at: new Date().toISOString() };
      let eventAction = action;
      const metadata: Record<string, unknown> = {};

      if (action === 'pause') {
        if (current.paused_at) return json({ success: false, error: 'already_paused' }, 409);
        update.paused_at = new Date().toISOString();
        eventAction = 'paused';
      } else if (action === 'resume') {
        if (!current.paused_at) return json({ success: false, error: 'not_paused' }, 409);
        update.paused_at = null;
        eventAction = 'resumed';
      } else if (action === 'renew') {
        const allowNever = body.expires_in !== undefined && String(body.expires_in).trim().toLowerCase() === 'never';
        if (allowNever) {
          const mfa = await verifySecondFactor(website, request, user.userId, body, true);
          if (!mfa.ok) return json({ success: false, error: mfa.error, detail: mfa.detail }, mfa.status ?? 400);
        }
        const expiry = resolveExpiry(body.expires_in ?? '1d', allowNever);
        if (!expiry.ok) return json({ success: false, error: expiry.error }, 400);
        update.expires_at = expiry.expiresAt;
        metadata.expires_in = String(body.expires_in ?? '1d');
        eventAction = 'renewed';
      } else if (action === 'rollback') {
        const eventRes = await apiTokenRest(
          `api_token_events?token_id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.userId)}&website=eq.${encodeURIComponent(website)}&snapshot_before=not.is.null&action=neq.created&select=id,action,snapshot_before,created_at&order=created_at.desc&limit=1`,
        );
        const eventRows = eventRes.ok ? ((await eventRes.json().catch(() => [])) as Array<{ snapshot_before?: TokenSnapshot | null; action?: string }>) : [];
        const snapshot = eventRows[0]?.snapshot_before;
        if (!snapshot) return json({ success: false, error: 'nothing_to_rollback' }, 409);
        update.name = String(snapshot.name ?? current.name);
        update.description = String(snapshot.description ?? '');
        update.scopes = Array.isArray(snapshot.scopes) ? snapshot.scopes : current.scopes;
        update.expires_at = snapshot.expires_at ?? null;
        update.paused_at = snapshot.paused_at ?? null;
        update.revoked_at = snapshot.revoked_at ?? null;
        eventAction = 'rollback';
        metadata.rolled_back_action = eventRows[0]?.action ?? null;
      } else if (action === 'update') {
        if (body.name !== undefined) {
          const name = String(body.name ?? '').trim();
          if (name.length < 1 || name.length > 80) return json({ success: false, error: 'invalid_name' }, 400);
          update.name = name;
        }
        if (body.description !== undefined) {
          const description = String(body.description ?? '').trim();
          if (description.length > 300) return json({ success: false, error: 'description_too_long' }, 400);
          update.description = description;
        }
        if (body.scopes !== undefined) {
          const scopes = normalizeApiScopes(website, body.scopes);
          if (!scopes) return json({ success: false, error: 'invalid_scopes' }, 400);
          update.scopes = scopes;
        }
        if (Object.keys(update).length <= 1) return json({ success: false, error: 'empty_update' }, 400);
        eventAction = 'updated';
      } else {
        return json({ success: false, error: 'invalid_action' }, 400);
      }

      const res = await apiTokenRest(`api_tokens?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(update),
      });
      if (!res.ok) return json({ success: false, error: 'token_update_failed' }, 500);
      const rows = (await res.json().catch(() => [])) as ApiTokenRow[];
      const updated = rows[0];
      if (!updated) return json({ success: false, error: 'token_update_failed' }, 500);
      await insertEvent({
        tokenId: id,
        userId: user.userId,
        website,
        tokenName: updated.name,
        tokenPrefix: updated.token_prefix,
        action: eventAction,
        actorUserId: user.userId,
        request,
        before,
        after: snapshotOf(updated),
        metadata,
      });
      return json({ success: true, token: publicToken(updated) });
    },

    async deleteItem(request: Request, id: string): Promise<Response> {
      const rl = actionLimiter.allow(ipOf(request));
      if (!rl.allowed) return json({ success: false, error: 'rate_limited' }, 429);
      const user = await sessionUserFrom(request);
      if (!user) return json({ success: false, error: 'unauthorized' }, 401);
      const current = await fetchTokenForUser(website, user.userId, id);
      if (!current) return json({ success: false, error: 'not_found' }, 404);
      const res = await apiTokenRest(`api_tokens?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } });
      if (!res.ok) return json({ success: false, error: 'token_delete_failed' }, 500);
      await insertEvent({
        tokenId: id,
        userId: user.userId,
        website,
        tokenName: current.name,
        tokenPrefix: current.token_prefix,
        action: 'deleted',
        actorUserId: user.userId,
        request,
        before: snapshotOf(current),
        after: null,
      });
      return json({ success: true });
    },
  };
}

export { API_TOKEN_ALL };
