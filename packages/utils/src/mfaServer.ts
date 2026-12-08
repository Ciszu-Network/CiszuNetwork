/**
 * Servidor de autenticación por capas (CISZU ID).
 *
 * Este módulo es SERVER-ONLY: usa `node:crypto`, lee el service_role y firma
 * tickets. Nunca debe importarse desde un componente cliente.
 *
 * No depende de `@supabase/supabase-js`: habla con Supabase Auth y PostgREST
 * por HTTP, así que sirve igual en las 4 webs y en el launcher.
 */

import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  pbkdf2Sync,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import { parsePhoneNumberFromString } from 'libphonenumber-js';
import {
  MFA_EMAIL_TTL_MS,
  MFA_MAX_ATTEMPTS,
  MFA_TICKET_TTL_MS,
  MFA_TOTP_ISSUER,
  RECOVERY_CODE_ALPHABET,
  RECOVERY_CODE_COUNT,
  RECOVERY_CODE_HALF,
  DEFAULT_SITE_POLICY,
  factorLabel,
  formatRecoveryCode,
  normalizeRecoveryCode,
  orderFactors,
  requiresSecondFactor,
  type MfaFactorSummary,
  type MfaFactorType,
  type SiteAuthPolicy,
} from './mfaCore';

const SERVICE_ROLE = 'service_role';

export interface MfaSession {
  access_token: string;
  refresh_token: string;
  expires_at?: number;
}

export interface MfaTicketPayload {
  sub: string;
  site: string;
  ch: string;
  exp: number;
}

export interface StoredChallenge {
  id: string;
  user_id: string;
  site: string;
  factor_id: string | null;
  kind: string;
  challenge: string | null;
  payload: Record<string, unknown>;
  session_encrypted: string | null;
  attempts: number;
  expires_at: string;
  consumed_at: string | null;
}

export interface MfaFactorRow {
  id: string;
  user_id: string;
  site: string;
  type: MfaFactorType;
  label: string | null;
  secret: string | null;
  credential_id: string | null;
  public_key: string | null;
  counter: number | string | null;
  transports: string[] | null;
  phone: string | null;
  confirmed_at: string | null;
  last_used_at: string | null;
  created_at: string;
  disabled_at: string | null;
}

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta ${name} para la autenticación MFA.`);
  return value;
}

function supabaseUrl(): string {
  return (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
}

function serviceKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || '';
}

function anonKey(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
}

export function mfaConfigured(): boolean {
  return Boolean(supabaseUrl() && serviceKey() && process.env.MFA_ENCRYPTION_KEY && process.env.MFA_TICKET_SECRET);
}

/* ------------------------------------------------------------------ */
/* Criptografía                                                        */
/* ------------------------------------------------------------------ */

function encryptionKey(): Buffer {
  const raw = env('MFA_ENCRYPTION_KEY');
  const key = Buffer.from(raw, 'base64');
  if (key.length !== 32) throw new Error('MFA_ENCRYPTION_KEY debe ser 32 bytes en base64.');
  return key;
}

/** AES-256-GCM: `iv.tag.ciphertext` en base64url. */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptSecret(sealed: string): string {
  const [ivPart, tagPart, dataPart] = sealed.split('.');
  if (!ivPart || !tagPart || !dataPart) throw new Error('Secreto MFA corrupto.');
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(ivPart, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(dataPart, 'base64url')), decipher.final()]).toString('utf8');
}

export function hashRecoveryCode(code: string): string {
  return createHmac('sha256', env('MFA_TICKET_SECRET'))
    .update(`recovery:${normalizeRecoveryCode(code)}`)
    .digest('hex');
}

export function generateRecoveryCodes(count = RECOVERY_CODE_COUNT): string[] {
  const codes: string[] = [];
  while (codes.length < count) {
    let raw = '';
    for (let i = 0; i < RECOVERY_CODE_HALF * 2; i += 1) {
      raw += RECOVERY_CODE_ALPHABET[randomInt(0, RECOVERY_CODE_ALPHABET.length)];
    }
    const formatted = formatRecoveryCode(raw);
    if (!codes.includes(formatted)) codes.push(formatted);
  }
  return codes;
}

/** Firma el ticket que pasa de la capa 1 a la capa 2. */
export function signMfaTicket(payload: MfaTicketPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', env('MFA_TICKET_SECRET')).update(body).digest('base64url'); // codeql[js/insufficient-password-hash]
  return `${body}.${sig}`;
}

export function verifyMfaTicket(token: string, site: string): MfaTicketPayload | null {
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', env('MFA_TICKET_SECRET')).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as MfaTicketPayload;
    if (payload.site !== site || !payload.sub || !payload.ch) return null;
    if (!Number.isFinite(payload.exp) || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Digest lento (PBKDF2-SHA512 210k) de un OTP de SMS; nunca un hash rápido. */
export function hashOtp(code: string, salt: string): string {
  const input = `${salt}:${code}`.toUpperCase();
  const saltBytes = randomBytes(16);
  const hash = pbkdf2Sync(input, saltBytes, 210_000, 32, 'sha512');
  return `pbkdf2$sha512$210000$${saltBytes.toString('base64url')}$${hash.toString('base64url')}`;
}

export function verifyOtp(code: string, salt: string, stored: string): boolean {
  const [scheme, digest, iterationsPart, saltPart, hashPart] = stored.split('$');
  if (scheme !== 'pbkdf2' || digest !== 'sha512' || !iterationsPart || !saltPart || !hashPart) return false;
  const iterations = Number(iterationsPart);
  if (!Number.isInteger(iterations) || iterations < 100_000) return false;
  const expected = Buffer.from(hashPart, 'base64url');
  const actual = pbkdf2Sync(
    `${salt}:${code}`.toUpperCase(),
    Buffer.from(saltPart, 'base64url'),
    iterations,
    expected.length,
    'sha512',
  );
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function randomOtp(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0');
}

/* ------------------------------------------------------------------ */
/* PostgREST                                                           */
/* ------------------------------------------------------------------ */

type Row = Record<string, unknown>;

function headersFor(profile: string): Record<string, string> {
  const key = serviceKey();
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    ...(profile === SERVICE_ROLE ? {} : { 'Accept-Profile': profile, 'Content-Profile': profile }),
  };
}

async function rest<T>(path: string, init: RequestInit = {}, profile = 'internal'): Promise<T> {
  const base = supabaseUrl();
  if (!base || !serviceKey()) throw new Error('Supabase no configurado.');
  const res = await fetch(`${base}/rest/v1/${path}`, {
    ...init,
    headers: { ...headersFor(profile), ...(init.headers as Record<string, string> | undefined) },
    cache: 'no-store',
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Supabase ${res.status}: ${text.slice(0, 400)}`);
  }
  return (text ? JSON.parse(text) : null) as T;
}

async function rpc<T>(name: string, args: Record<string, unknown>, profile = 'internal'): Promise<T> {
  return rest<T>(`rpc/${name}`, { method: 'POST', body: JSON.stringify(args) }, profile);
}

export async function resolveIdentifier(
  site: string,
  identifier: string,
): Promise<{ user_id: string; email: string | null; username: string | null; phone: string | null } | null> {
  const rows = await rpc<Row[]>('resolve_identifier', { p_site: site, p_identifier: identifier });
  const row = rows[0];
  if (!row) return null;
  return {
    user_id: String(row.user_id ?? ''),
    email: typeof row.email === 'string' ? row.email : null,
    username: typeof row.username === 'string' ? row.username : null,
    phone: typeof row.phone === 'string' ? row.phone : null,
  };
}

export async function signInWithPassword(
  email: string,
  password: string,
): Promise<MfaSession & { user: { id: string; email?: string } }> {
  const base = supabaseUrl();
  const key = anonKey() || serviceKey();
  const res = await fetch(`${base}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
    cache: 'no-store',
  });
  const json = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_at?: number;
    user?: { id?: string; email?: string };
    error?: string;
    error_description?: string;
    error_code?: string;
  };
  if (!res.ok || !json.access_token || !json.refresh_token || !json.user?.id) {
    const invalid = res.status === 400 || json.error_code === 'invalid_credentials';
    throw Object.assign(new Error(invalid ? 'invalid_credentials' : json.error_description || json.error || 'auth_error'), {
      code: invalid ? 'invalid_credentials' : 'auth_error',
      status: res.status,
    });
  }
  return {
    access_token: json.access_token,
    refresh_token: json.refresh_token,
    expires_at: json.expires_at,
    user: { id: json.user.id, email: json.user.email },
  };
}

export async function adminUser(userId: string): Promise<{ id: string; email: string | null } | null> {
  const base = supabaseUrl();
  const res = await fetch(`${base}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    headers: { apikey: serviceKey(), Authorization: `Bearer ${serviceKey()}` },
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const json = (await res.json().catch(() => null)) as { id?: string; email?: string } | null;
  if (!json?.id) return null;
  return { id: json.id, email: json.email ?? null };
}

/* ------------------------------------------------------------------ */
/* Políticas, factores y auditoría                                     */
/* ------------------------------------------------------------------ */

export async function getSitePolicy(site: string): Promise<SiteAuthPolicy> {
  const rows = await rest<Row[]>(
    `site_auth_policy?select=site,factors_enabled,required_level,priority,recovery_enabled,remember_days&site=eq.${encodeURIComponent(site)}&limit=1`,
  );
  const row = rows[0];
  if (!row) return { site, ...DEFAULT_SITE_POLICY };
  const enabled = (row.factors_enabled ?? {}) as Record<string, unknown>;
  return {
    site,
    factorsEnabled: {
      email: enabled.email !== false,
      totp: enabled.totp !== false,
      webauthn: enabled.webauthn !== false,
      sms: enabled.sms === true,
    },
    requiredLevel: (Number(row.required_level) === 1 ? 1 : Number(row.required_level) === 2 ? 2 : 0) as 0 | 1 | 2,
    priority: Array.isArray(row.priority)
      ? (row.priority as string[]).filter((v): v is MfaFactorType =>
          v === 'email' || v === 'totp' || v === 'webauthn' || v === 'sms',
        )
      : DEFAULT_SITE_POLICY.priority,
    recoveryEnabled: row.recovery_enabled !== false,
    rememberDays: Number(row.remember_days) >= 0 ? Number(row.remember_days) : 30,
  };
}

export async function listFactors(userId: string, site: string): Promise<MfaFactorRow[]> {
  return rest<MfaFactorRow[]>(
    `mfa_factors?select=*&user_id=eq.${encodeURIComponent(userId)}&site=eq.${encodeURIComponent(site)}&disabled_at=is.null&confirmed_at=not.is.null&order=created_at.asc`,
  );
}

export async function emailTwoFactorEnabled(userId: string, site: string): Promise<boolean> {
  const rows = await rest<Row[]>(
    `two_factor_settings?select=enabled&user_id=eq.${encodeURIComponent(userId)}&website=eq.${encodeURIComponent(site)}&limit=1`,
    {},
    'public',
  );
  return rows[0]?.enabled === true;
}

export async function availableFactorTypes(userId: string, site: string): Promise<MfaFactorType[]> {
  const types = new Set<MfaFactorType>();
  for (const factor of await listFactors(userId, site)) {
    if (factor.type === 'totp' || factor.type === 'webauthn' || factor.type === 'sms') types.add(factor.type);
  }
  if (await emailTwoFactorEnabled(userId, site)) types.add('email');
  return [...types];
}

export function summarizeFactor(factor: MfaFactorRow): MfaFactorSummary {
  const kind = factor.type === 'webauthn' && (factor.transports ?? []).includes('usb') ? 'security-key' : factor.type;
  return {
    id: factor.id,
    type: factor.type,
    kind,
    label: factor.label || factorLabel(factor.type, kind),
    createdAt: factor.created_at,
    lastUsedAt: factor.last_used_at,
  };
}

export async function logAuthEvent(input: {
  userId?: string | null;
  site: string;
  kind: string;
  result: string;
  ip?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await rest('auth_events', {
      method: 'POST',
      body: JSON.stringify({
        user_id: input.userId ?? null,
        site: input.site,
        kind: input.kind,
        result: input.result,
        ip: input.ip ?? null,
        user_agent: input.userAgent ?? null,
        metadata: input.metadata ?? {},
      }),
      headers: { Prefer: 'return=minimal' },
    });
  } catch {
    // La auditoría nunca debe tumbar el login.
  }
}

/* ------------------------------------------------------------------ */
/* Challenges y tickets                                                */
/* ------------------------------------------------------------------ */

export async function createChallenge(input: {
  userId: string;
  site: string;
  kind: string;
  factorId?: string | null;
  challenge?: string | null;
  payload?: Record<string, unknown>;
  ttlMs: number;
  session?: MfaSession | null;
}): Promise<StoredChallenge> {
  const rows = await rest<StoredChallenge[]>('mfa_challenges', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      user_id: input.userId,
      site: input.site,
      factor_id: input.factorId ?? null,
      kind: input.kind,
      challenge: input.challenge ?? null,
      payload: input.payload ?? {},
      session_encrypted: input.session ? encryptSecret(JSON.stringify(input.session)) : null,
      expires_at: new Date(Date.now() + input.ttlMs).toISOString(),
    }),
  });
  const challenge = rows[0];
  if (!challenge) throw new Error('No se pudo crear el reto MFA.');
  return challenge;
}

export async function getChallenge(id: string, userId: string, site: string, kind: string): Promise<StoredChallenge | null> {
  const rows = await rest<StoredChallenge[]>(
    `mfa_challenges?select=*&id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}&site=eq.${encodeURIComponent(site)}&kind=eq.${encodeURIComponent(kind)}&limit=1`,
  );
  const challenge = rows[0];
  if (!challenge) return null;
  if (challenge.consumed_at) return null;
  if (Date.parse(challenge.expires_at) < Date.now()) return null;
  if (challenge.attempts >= MFA_MAX_ATTEMPTS) return null;
  return challenge;
}

export async function consumeChallenge(id: string): Promise<void> {
  await rest(`mfa_challenges?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ consumed_at: new Date().toISOString() }),
  });
}

export async function failChallenge(id: string, attempts: number): Promise<void> {
  await rest(`mfa_challenges?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ attempts: attempts + 1 }),
  });
}

/** Crea el ticket de capa 2 guardando la sesión cifrada en el reto. */
export async function createLoginTicket(
  userId: string,
  site: string,
  session: MfaSession,
): Promise<{ ticket: string; challengeId: string }> {
  const challenge = await createChallenge({
    userId,
    site,
    kind: 'login',
    ttlMs: MFA_TICKET_TTL_MS,
    session,
  });
  const ticket = signMfaTicket({
    sub: userId,
    site,
    ch: challenge.id,
    exp: Date.now() + MFA_TICKET_TTL_MS,
  });
  return { ticket, challengeId: challenge.id };
}

/** Lee el ticket sin consumirlo (para encadenar un reto de WebAuthn). */
export async function peekLoginTicket(
  ticket: string,
  site: string,
): Promise<{ userId: string; session: MfaSession; challengeId: string } | null> {
  const payload = verifyMfaTicket(ticket, site);
  if (!payload) return null;
  const challenge = await getChallenge(payload.ch, payload.sub, site, 'login');
  if (!challenge?.session_encrypted) return null;
  const session = JSON.parse(decryptSecret(challenge.session_encrypted)) as MfaSession;
  return { userId: payload.sub, session, challengeId: payload.ch };
}

/** Valida el ticket y devuelve la sesión, consumiéndolo (un solo uso). */
export async function consumeLoginTicket(
  ticket: string,
  site: string,
): Promise<{ userId: string; session: MfaSession } | null> {
  const payload = verifyMfaTicket(ticket, site);
  if (!payload) return null;
  const challenge = await getChallenge(payload.ch, payload.sub, site, 'login');
  if (!challenge?.session_encrypted) return null;
  const session = JSON.parse(decryptSecret(challenge.session_encrypted)) as MfaSession;
  if (!session.access_token || !session.refresh_token) return null;
  await consumeChallenge(challenge.id);
  return { userId: payload.sub, session };
}

/** ¿La capa 2 sigue pendiente para esta cuenta en este sitio? */
export async function secondFactorState(
  userId: string,
  site: string,
): Promise<{ required: boolean; available: MfaFactorType[]; policy: SiteAuthPolicy }> {
  const [policy, available] = await Promise.all([getSitePolicy(site), availableFactorTypes(userId, site)]);
  return {
    required: requiresSecondFactor(policy, available),
    available: orderFactors(policy, available),
    policy,
  };
}

/* ------------------------------------------------------------------ */
/* TOTP                                                               */
/* ------------------------------------------------------------------ */

export function newTotpSecret(): string {
  return new OTPAuth.Secret({ size: 20 }).base32;
}

export function totpFor(secret: string, label: string): OTPAuth.TOTP {
  return new OTPAuth.TOTP({
    issuer: MFA_TOTP_ISSUER,
    label,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(secret),
  });
}

export function verifyTotp(secret: string, token: string, label: string): boolean {
  const clean = token.replace(/\s/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  const delta = totpFor(secret, label).validate({ token: clean, window: 1 });
  return delta !== null;
}

export async function totpQrSvg(uri: string): Promise<string> {
  return QRCode.toString(uri, { type: 'svg', margin: 1, width: 220, color: { dark: '#000000', light: '#ffffff' } });
}

/* ------------------------------------------------------------------ */
/* Email OTP (reutiliza `two_factor_codes`, único por sitio)           */
/* ------------------------------------------------------------------ */

export async function issueEmailCode(userId: string, site: string, email: string): Promise<{ sent: boolean; error?: string }> {
  const { sendBrandedEmail, twoFactorEmail } = await import('./emailBranding');
  const { generateAuthCode } = await import('./authCodes');
  const code = generateAuthCode();
  const expiresAt = new Date(Date.now() + MFA_EMAIL_TTL_MS).toISOString();
  await rest(
    'two_factor_codes',
    {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        user_id: userId,
        website: site,
        code,
        expires_at: expiresAt,
        resends: 0,
        last_sent_at: new Date().toISOString(),
        attempts: 0,
        used: false,
      }),
    },
    'public',
  );
  const mail = twoFactorEmail({
    siteKey: site,
    siteName: site,
    code,
    expiresInMinutes: Math.round(MFA_EMAIL_TTL_MS / 60000),
    maxAttempts: MFA_MAX_ATTEMPTS,
  });
  const result = await sendBrandedEmail({ to: email, subject: mail.subject, html: mail.html, text: mail.text });
  return { sent: result.sent, error: result.error };
}

export async function verifyEmailCode(userId: string, site: string, code: string): Promise<boolean> {
  const rows = await rest<Row[]>(
    `two_factor_codes?select=id,code,attempts,used,expires_at&user_id=eq.${encodeURIComponent(userId)}&website=eq.${encodeURIComponent(site)}&order=created_at.desc&limit=1`,
    {},
    'public',
  );
  const row = rows[0];
  if (!row || row.used === true) return false;
  if (Date.parse(String(row.expires_at)) < Date.now()) return false;
  const attempts = Number(row.attempts) || 0;
  if (attempts >= MFA_MAX_ATTEMPTS) return false;
  if (String(row.code).replace(/\s/g, '') !== code.replace(/\s/g, '')) {
    await rest(
      `two_factor_codes?id=eq.${encodeURIComponent(String(row.id))}`,
      { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ attempts: attempts + 1 }) },
      'public',
    );
    return false;
  }
  await rest(
    `two_factor_codes?id=eq.${encodeURIComponent(String(row.id))}`,
    { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ used: true }) },
    'public',
  );
  return true;
}

/* ------------------------------------------------------------------ */
/* SMS                                                                */
/* ------------------------------------------------------------------ */

export function normalizePhone(phone: string): string | null {
  const parsed = parsePhoneNumberFromString(phone.trim());
  if (!parsed?.isValid()) return null;
  return parsed.number;
}

export async function sendSmsCode(phone: string, code: string, siteName: string): Promise<{ sent: boolean; error?: string }> {
  const { sendSms } = await import('./sms');
  return sendSms({
    to: phone,
    text: `${siteName}: tu código de verificación es ${code}. Caduca en 5 minutos.`,
  });
}
