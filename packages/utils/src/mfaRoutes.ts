import { getAuthTicket, isPrivilegedUser, markAuthTicket } from './authTickets';
import { isAllowedSiteOrigin } from './siteRouting';
/**
 * Handlers HTTP de autenticación por capas (CISZU ID).
 *
 * Se exportan como factories para que cada web monte su `route.ts` con una
 * sola línea y todas compartan exactamente el mismo comportamiento:
 *
 *   export const POST = authLogin('muzicmania');
 *
 * Son handlers Web API estándar (Request → Response), sin depender de Next.
 */

import { createRateLimiter } from './rateLimit';
import { Buffer } from 'node:buffer';
import { randomUUID } from 'node:crypto';
import {
  MFA_EMAIL_TTL_MS,
  MFA_MAX_ATTEMPTS,
  MFA_SMS_TTL_MS,
  RECOVERY_CODE_COUNT,
  factorLabel,
  formatRecoveryCode,
  isEmail,
  isPhoneLike,
  normalizeIdentifier,
  normalizeRecoveryCode,
  orderFactors,
  type MfaFactorType,
  type SiteAuthPolicy,
} from './mfaCore';
import {
  adminUser,
  consumeChallenge,
  consumeLoginTicket,
  createChallenge,
  createLoginTicket,
  decryptSecret,
  emailTwoFactorEnabled,
  encryptSecret,
  failChallenge,
  generateRecoveryCodes,
  getChallenge,
  getSitePolicy,
  hashOtp,
  hashRecoveryCode,
  issueEmailCode,
  listFactors,
  logAuthEvent,
  mfaConfigured,
  newTotpSecret,
  normalizePhone,
  peekLoginTicket,
  randomOtp,
  resolveIdentifier,
  secondFactorState,
  sendSmsCode,
  signInWithPassword,
  summarizeFactor,
  totpFor,
  totpQrSvg,
  verifyEmailCode,
  verifyOtp,
  verifyTotp,
  type MfaFactorRow,
  type MfaSession,
} from './mfaServer';

const SITE_NAMES: Record<string, string> = {
  ciszu: 'Ciszu Network',
  ciszukoantony: 'Ciszuko Antony',
  ciszubot: 'CiszuBot',
  muzicmania: 'MuzicMania',
};

const loginLimiter = createRateLimiter({ windowMs: 60_000, max: 12 });
const sensitiveLimiter = createRateLimiter({ windowMs: 60_000, max: 20 });
const verifyLimiter = createRateLimiter({ windowMs: 60_000, max: 30 });

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

function ipOf(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

function normalizeOriginCandidate(raw: string | null | undefined): string | null {
  const value = (raw || '').trim();
  if (!value) return null;
  const candidate =
    /^https?:\/\//i.test(value)
      ? value
      : /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(value)
        ? `http://${value}`
        : `https://${value}`;
  try {
    const url = new URL(candidate);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * Origen real del navegador para WebAuthn: primero el `Origin` enviado por el
 * navegador, luego el host publico (directo o reenviado por la fachada) y por
 * ultimo `WEBAUTHN_ORIGIN`. Solo se aceptan origenes conocidos del ecosistema
 * para que las passkeys funcionen en workers.dev, fachadas y dominio propio.
 */
function originOf(request: Request): string {
  const candidates: Array<string | null> = [normalizeOriginCandidate(request.headers.get('origin'))];
  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const hostCandidates = [forwardedHost, request.headers.get('host')].filter(Boolean) as string[];
  try {
    const requestUrl = new URL(request.url);
    hostCandidates.push(requestUrl.host);
  } catch {
    /* sin URL utilizable */
  }
  for (const host of hostCandidates) {
    const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
    const scheme = forwardedProto && /^https?$/i.test(forwardedProto) && !isLocal ? forwardedProto : isLocal ? 'http' : 'https';
    candidates.push(normalizeOriginCandidate(`${scheme}://${host}`));
  }
  candidates.push(normalizeOriginCandidate(process.env.WEBAUTHN_ORIGIN));
  for (const candidate of candidates) {
    if (candidate && isAllowedSiteOrigin(candidate)) return candidate;
  }
  return 'http://localhost:3000';
}

function rpIdOf(request: Request): string {
  const host = new URL(originOf(request)).hostname.toLowerCase();
  const configured = (process.env.WEBAUTHN_RP_ID || '').trim().toLowerCase();
  if (configured && (host === configured || host.endsWith(`.${configured}`))) return configured;
  return host;
}

function limited(request: Request, limiter = sensitiveLimiter): Response | null {
  const result = limiter.allow(ipOf(request));
  if (result.allowed) return null;
  return json(
    { success: false, error: 'Demasiados intentos. Espera un momento.' },
    429,
  );
}

async function readBody<T extends Record<string, unknown>>(request: Request): Promise<T | null> {
  try {
    const parsed = (await request.json()) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as T) : null;
  } catch {
    return null;
  }
}

async function authenticateBearer(
  request: Request,
): Promise<{ userId: string; email: string | null } | null> {
  const ticketId = (request.headers.get('x-auth-ticket') || '').trim();
  if (ticketId) {
    const ticket = await getAuthTicket(ticketId);
    if (ticket) return { userId: ticket.user_id, email: ticket.email };
  }
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  if (!token) return null;
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const res = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const user = (await res.json().catch(() => null)) as { id?: string; email?: string } | null;
  if (!user?.id) return null;
  return { userId: user.id, email: user.email ?? null };
}

function maskEmail(email: string | null): string | null {
  if (!email || !email.includes('@')) return null;
  const [name, domain] = email.split('@');
  const visible = name.slice(0, 2);
  return `${visible}${'•'.repeat(Math.max(2, name.length - 2))}@${domain}`;
}

/**
 * El ticket solo se marca como MFA verificado cuando el código lo validó el
 * servidor. Así `/session/complete` no puede saltarse la capa 2 llamando a un
 * endpoint de marcado desde el cliente.
 */
async function markMfaTicket(request: Request): Promise<void> {
  const ticketId = (request.headers.get('x-auth-ticket') || '').trim();
  if (ticketId) await markAuthTicket(ticketId, 'mfa_verified_at');
}

function guard(): Response | null {
  if (!mfaConfigured()) {
    return json(
      { success: false, error: 'La autenticación por capas no está configurada en este entorno.' },
      503,
    );
  }
  return null;
}

function factorsForUi(factors: MfaFactorRow[], emailEnabled: boolean) {
  const list = factors.map(summarizeFactor);
  if (emailEnabled && !list.some((f) => f.type === 'email')) {
    list.unshift({ id: 'email', type: 'email', kind: 'email', label: factorLabel('email') });
  }
  return list;
}

function publicPolicy(policy: SiteAuthPolicy) {
  return {
    site: policy.site,
    factorsEnabled: policy.factorsEnabled,
    requiredLevel: policy.requiredLevel,
    recoveryEnabled: policy.recoveryEnabled,
    rememberDays: policy.rememberDays,
  };
}

/* ------------------------------------------------------------------ */
/* Capa 1 — login por username, email o teléfono                       */
/* ------------------------------------------------------------------ */

export function authLogin(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const throttle = limited(request, loginLimiter);
    if (throttle) return throttle;

    const body = await readBody<{ identifier?: string; password?: string }>(request);
    const identifier = String(body?.identifier ?? '').trim();
    const password = String(body?.password ?? '');
    if (!identifier || !password) {
      return json({ success: false, error: 'Indica tu usuario y contraseña.' }, 400);
    }

    try {
      const resolved = await resolveIdentifier(site, identifier);
      if (!resolved?.email) {
        await logAuthEvent({ site, kind: 'password', result: 'unknown_identifier', ip: ipOf(request) });
        return json({ success: false, error: 'Credenciales inválidas.' }, 401);
      }

      let session: (MfaSession & { user: { id: string; email?: string } }) | null = null;
      try {
        session = await signInWithPassword(resolved.email, password);
      } catch (err) {
        const code = (err as { code?: string }).code;
        await logAuthEvent({
          userId: resolved.user_id,
          site,
          kind: 'password',
          result: code === 'invalid_credentials' ? 'bad_password' : 'error',
          ip: ipOf(request),
        });
        return json({ success: false, error: 'Credenciales inválidas.' }, 401);
      }

      const state = await secondFactorState(session.user.id, site);
      if (state.required) {
        const { ticket } = await createLoginTicket(session.user.id, site, {
          access_token: session.access_token,
          refresh_token: session.refresh_token,
          expires_at: session.expires_at,
        });
        await logAuthEvent({
          userId: session.user.id,
          site,
          kind: 'password',
          result: 'mfa_required',
          ip: ipOf(request),
          metadata: { factors: state.available },
        });
        return json({
          success: true,
          mfaRequired: true,
          ticket,
          factors: state.available.map((type) => ({ type, label: factorLabel(type) })),
          emailHint: maskEmail(resolved.email),
          policy: publicPolicy(state.policy),
        });
      }

      await logAuthEvent({ userId: session.user.id, site, kind: 'password', result: 'ok', ip: ipOf(request) });
      return json({
        success: true,
        mfaRequired: false,
        session: {
          access_token: session.access_token,
          refresh_token: session.refresh_token,
          expires_at: session.expires_at,
        },
        user: {
          id: session.user.id,
          email: resolved.email,
          username: resolved.username,
        },
      });
    } catch (err) {
      return json(
        { success: false, error: err instanceof Error ? err.message : 'No se pudo iniciar sesión.' },
        500,
      );
    }
  };
}

/* ------------------------------------------------------------------ */
/* Estado MFA para el panel y el gate                                  */
/* ------------------------------------------------------------------ */

export function mfaStatus(site: string) {
  return async function GET(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);

    try {
      const [policy, factors, emailEnabled] = await Promise.all([
        getSitePolicy(site),
        listFactors(user.userId, site),
        emailTwoFactorEnabled(user.userId, site),
      ]);
      const available = new Set<MfaFactorType>(factors.map((f) => f.type));
      if (emailEnabled) available.add('email');
      const ordered = orderFactors(policy, [...available]);
      const codes = await countRecoveryCodes(user.userId, site);
      return json({
        success: true,
        required: ordered.length > 0,
        available: ordered,
        factors: factorsForUi(factors, emailEnabled),
        policy: publicPolicy(policy),
        recoveryRemaining: codes,
        smsConfigured: Boolean(process.env.SMS_API_KEY),
        webauthnConfigured: true,
      });
    } catch (err) {
      return json(
        { success: false, error: err instanceof Error ? err.message : 'No se pudo leer el estado MFA.' },
        500,
      );
    }
  };
}

async function countRecoveryCodes(userId: string, site: string): Promise<number> {
  const base = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const res = await fetch(
    `${base}/rest/v1/recovery_codes?select=id&user_id=eq.${encodeURIComponent(userId)}&site=eq.${encodeURIComponent(site)}&used_at=is.null`,
    { headers: { apikey: key, Authorization: `Bearer ${key}`, 'Accept-Profile': 'internal' }, cache: 'no-store' },
  );
  if (!res.ok) return 0;
  const data = (await res.json().catch(() => [])) as unknown[];
  return Array.isArray(data) ? data.length : 0;
}

/* ------------------------------------------------------------------ */
/* TOTP                                                                */
/* ------------------------------------------------------------------ */

export function mfaTotpStart(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const throttle = limited(request);
    if (throttle) return throttle;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    const body = await readBody<{ label?: string }>(request);
    const label = String(body?.label ?? 'Cuenta principal').slice(0, 60);

    try {
      const existing = (await listFactors(user.userId, site)).filter((f) => f.type === 'totp');
      if (existing.length > 0) {
        return json({ success: false, error: 'Ya tienes una app autenticadora activa.' }, 409);
      }
      const secret = newTotpSecret();
      const email = user.email || 'cuenta';
      const uri = totpFor(secret, `${site}:${email}`).toString();
      const qrSvg = await totpQrSvg(uri);

      const factor = await insertFactor({
        user_id: user.userId,
        site,
        type: 'totp',
        label,
        secret: encryptSecret(secret),
      });
      return json({ success: true, factorId: factor.id, secret, otpauthUrl: uri, qrSvg });
    } catch (err) {
      return json({ success: false, error: err instanceof Error ? err.message : 'Error TOTP.' }, 500);
    }
  };
}

export function mfaTotpConfirm(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    const body = await readBody<{ factorId?: string; code?: string }>(request);
    const factorId = String(body?.factorId ?? '');
    const code = String(body?.code ?? '');
    if (!factorId || !code) return json({ success: false, error: 'Falta el código.' }, 400);

    const factor = (await listFactors(user.userId, site)).find(
      (f) => f.id === factorId && f.type === 'totp',
    );
    if (!factor?.secret) return json({ success: false, error: 'Factor no encontrado.' }, 404);

    let secret = '';
    try {
      secret = decryptSecret(factor.secret);
    } catch {
      return json({ success: false, error: 'No se pudo leer el secreto TOTP.' }, 500);
    }
    if (!verifyTotp(secret, code, `${site}:${user.email || 'cuenta'}`)) {
      await logAuthEvent({ userId: user.userId, site, kind: 'totp_enroll', result: 'bad_code', ip: ipOf(request) });
      return json({ success: false, error: 'El código no es válido. Revisa la hora del dispositivo.' }, 400);
    }

    await patchFactor(factorId, { confirmed_at: new Date().toISOString(), last_used_at: new Date().toISOString() });
    const codes = await ensureRecoveryCodes(user.userId, site);
    await logAuthEvent({ userId: user.userId, site, kind: 'totp_enroll', result: 'ok', ip: ipOf(request) });
    return json({ success: true, recoveryCodes: codes });
  };
}

async function patchFactor(factorId: string, patch: Record<string, unknown>): Promise<void> {
  const base = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const res = await fetch(`${base}/rest/v1/mfa_factors?id=eq.${encodeURIComponent(factorId)}`, {
    method: 'PATCH',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Content-Profile': 'internal',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error('No se pudo actualizar el factor MFA.');
}

async function reauthenticate(userId: string, password: string): Promise<boolean> {
  const user = await adminUser(userId);
  if (!user?.email || !password) return false;
  try {
    await signInWithPassword(user.email, password);
    return true;
  } catch {
    return false;
  }
}

export function mfaDisableFactor(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    const body = await readBody<{ factorId?: string; password?: string }>(request);
    const factorId = String(body?.factorId ?? '');
    const password = String(body?.password ?? '');
    if (!factorId) return json({ success: false, error: 'Falta el factor.' }, 400);
    if (!(await reauthenticate(user.userId, password))) {
      return json({ success: false, error: 'Contraseña incorrecta.' }, 403);
    }
    try {
      await patchFactor(factorId, { disabled_at: new Date().toISOString() });
      await logAuthEvent({ userId: user.userId, site, kind: 'factor_disable', result: 'ok', ip: ipOf(request), metadata: { factorId } });
      return json({ success: true });
    } catch (err) {
      return json({ success: false, error: err instanceof Error ? err.message : 'Error.' }, 500);
    }
  };
}

/* ------------------------------------------------------------------ */
/* WebAuthn / passkey / llave USB                                      */
/* ------------------------------------------------------------------ */

/** Lee la pista del cliente sobre autenticador de plataforma (solo booleano). */
function platformHint(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

type WebauthnCredentialDescriptor = {
  id: string;
  transports: AuthenticatorTransportFuture[];
};

/**
 * Credenciales que se ofrecen al cliente. Si el dispositivo no tiene
 * autenticador de plataforma (p.ej. Linux/Opera GX), se omiten las credenciales
 * `internal` (Windows Hello/Touch ID locales de otro SO) y se dejan las
 * cross-platform (teléfono/QR, USB, NFC, BLE). Si no queda ninguna, se omite
 * `allowCredentials` para permitir el flujo discoverable del navegador.
 */
function webauthnCredentialsForClient(
  credentials: WebauthnCredentialDescriptor[],
  platformAvailable: boolean | undefined,
): { allowCredentials: WebauthnCredentialDescriptor[] | undefined; filtered: boolean } {
  if (platformAvailable !== false) return { allowCredentials: credentials, filtered: false };
  const crossPlatform = credentials.filter((credential) =>
    credential.transports.some((transport) =>
      transport === 'usb' || transport === 'nfc' || transport === 'ble' || transport === 'hybrid',
    ),
  );
  if (crossPlatform.length > 0) return { allowCredentials: crossPlatform, filtered: true };
  return { allowCredentials: undefined, filtered: true };
}

export function mfaWebauthnRegisterOptions(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const throttle = limited(request);
    if (throttle) return throttle;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    const body = await readBody<{ label?: string; kind?: string; platform_available?: unknown }>(request);
    const kind = body?.kind === 'security-key' ? 'security-key' : 'passkey';
    const label = String(body?.label ?? (kind === 'security-key' ? 'Llave USB' : 'Passkey')).slice(0, 60);
    const platformAvailable = platformHint(body?.platform_available);

    try {
      const existing = (await listFactors(user.userId, site)).filter((f) => f.type === 'webauthn');
      const options = await generateRegistrationOptionsFor({
        userId: user.userId,
        email: user.email || user.userId,
        rpId: rpIdOf(request),
        kind,
        existing,
        platformAvailable,
      });
      const challenge = await createChallenge({
        userId: user.userId,
        site,
        kind: 'webauthn-register',
        challenge: options.challenge,
        payload: { label, kind, rpId: rpIdOf(request), origin: originOf(request) },
        ttlMs: 5 * 60 * 1000,
      });
      return json({ success: true, challengeId: challenge.id, options });
    } catch (err) {
      return json({ success: false, error: err instanceof Error ? err.message : 'Error WebAuthn.' }, 500);
    }
  };
}

async function generateRegistrationOptionsFor(input: {
  userId: string;
  email: string;
  rpId: string;
  kind: string;
  existing: MfaFactorRow[];
  platformAvailable?: boolean;
}) {
  const { generateRegistrationOptions } = await import('@simplewebauthn/server');
  // Elegir automáticamente el attachment correcto:
  // - seguridad explícita: cross-platform (llave USB/NFC/BLE).
  // - passkey: platform si el cliente confirma autenticador de plataforma;
  //   cross-platform si confirma que no existe (Linux/Opera GX → teléfono/QR
  //   o llave USB); sin pista, dejar que el navegador elija (sin restricción).
  const authenticatorSelection =
    input.kind === 'security-key'
      ? { authenticatorAttachment: 'cross-platform' as const, userVerification: 'preferred' as const, residentKey: 'preferred' as const }
      : input.platformAvailable === true
        ? { authenticatorAttachment: 'platform' as const, userVerification: 'preferred' as const, residentKey: 'preferred' as const }
        : input.platformAvailable === false
          ? { authenticatorAttachment: 'cross-platform' as const, userVerification: 'preferred' as const, residentKey: 'preferred' as const }
          : { userVerification: 'preferred' as const, residentKey: 'preferred' as const };
  return generateRegistrationOptions({
    rpName: 'CISZU ID',
    rpID: input.rpId,
    userID: new TextEncoder().encode(input.userId),
    userName: input.email,
    userDisplayName: input.email,
    attestationType: 'none',
    excludeCredentials: input.existing
      .filter((f) => f.credential_id)
      .map((f) => ({
        id: String(f.credential_id),
        transports: (f.transports ?? []) as AuthenticatorTransportFuture[],
      })),
    authenticatorSelection,
  });
}

type AuthenticatorTransportFuture = 'ble' | 'cable' | 'hybrid' | 'internal' | 'nfc' | 'smart-card' | 'usb';

export function mfaWebauthnRegisterVerify(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    const body = await readBody<{ challengeId?: string; response?: unknown }>(request);
    const challengeId = String(body?.challengeId ?? '');
    if (!challengeId || !body?.response) return json({ success: false, error: 'Falta la respuesta WebAuthn.' }, 400);

    const challenge = await getChallenge(challengeId, user.userId, site, 'webauthn-register');
    if (!challenge?.challenge) return json({ success: false, error: 'El reto caducó. Inténtalo de nuevo.' }, 400);

    try {
      const { verifyRegistrationResponse } = await import('@simplewebauthn/server');
      const verification = await verifyRegistrationResponse({
        response: body.response as never,
        expectedChallenge: challenge.challenge,
        expectedOrigin: String(challenge.payload.origin ?? originOf(request)),
        expectedRPID: String(challenge.payload.rpId ?? rpIdOf(request)),
        requireUserVerification: false,
      });
      if (!verification.verified || !verification.registrationInfo) {
        await failChallenge(challenge.id, challenge.attempts);
        return json({ success: false, error: 'No se pudo verificar la credencial.' }, 400);
      }
      const credential = verification.registrationInfo.credential;
      const kind = String(challenge.payload.kind ?? 'passkey');
      const label = String(challenge.payload.label ?? 'Passkey');
      const publicKey = Buffer.from(credential.publicKey).toString('base64url');
      const transports = (credential.transports ?? []) as string[];

      await insertFactor({
        user_id: user.userId,
        site,
        type: 'webauthn',
        label,
        credential_id: credential.id,
        public_key: publicKey,
        counter: credential.counter,
        transports: kind === 'security-key' && !transports.includes('usb') ? [...transports, 'usb'] : transports,
        confirmed_at: new Date().toISOString(),
      });
      await consumeChallenge(challenge.id);
      await logAuthEvent({ userId: user.userId, site, kind: 'webauthn_enroll', result: 'ok', ip: ipOf(request) });
      return json({ success: true });
    } catch (err) {
      return json({ success: false, error: err instanceof Error ? err.message : 'Error WebAuthn.' }, 400);
    }
  };
}

async function insertFactor(row: Record<string, unknown>): Promise<{ id: string }> {
  const base = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const res = await fetch(`${base}/rest/v1/mfa_factors`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Content-Profile': 'internal',
      Prefer: 'return=representation',
    },
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error('No se pudo guardar el factor.');
  const inserted = (await res.json()) as Array<{ id: string }>;
  return { id: inserted[0]?.id ?? '' };
}

export function mfaWebauthnLoginOptions(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const body = await readBody<{ ticket?: string; platform_available?: unknown }>(request);
    const ticket = String(body?.ticket ?? '');
    const login = await peekLoginTicket(ticket, site);
    if (!login) return json({ success: false, error: 'El ticket caducó. Vuelve a iniciar sesión.' }, 401);

    const credentials = (await listFactors(login.userId, site)).filter(
      (f) => f.type === 'webauthn' && f.credential_id,
    );
    if (credentials.length === 0) return json({ success: false, error: 'No hay passkeys registradas.' }, 404);

    try {
      const { generateAuthenticationOptions } = await import('@simplewebauthn/server');
      const selected = webauthnCredentialsForClient(
        credentials.map((f) => ({
          id: String(f.credential_id),
          transports: (f.transports ?? []) as AuthenticatorTransportFuture[],
        })),
        platformHint(body?.platform_available),
      );
      const options = await generateAuthenticationOptions({
        rpID: rpIdOf(request),
        ...(selected.allowCredentials ? { allowCredentials: selected.allowCredentials } : {}),
        userVerification: 'preferred',
      });
      const challenge = await createChallenge({
        userId: login.userId,
        site,
        kind: 'webauthn-login',
        challenge: options.challenge,
        payload: { ticketId: login.challengeId, rpId: rpIdOf(request), origin: originOf(request) },
        ttlMs: 5 * 60 * 1000,
      });
      return json({ success: true, challengeId: challenge.id, options, platform_filtered: selected.filtered });
    } catch (err) {
      return json({ success: false, error: err instanceof Error ? err.message : 'Error WebAuthn.' }, 500);
    }
  };
}

export function mfaWebauthnLoginVerify(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const body = await readBody<{ ticket?: string; challengeId?: string; response?: unknown }>(request);
    const ticket = String(body?.ticket ?? '');
    const challengeId = String(body?.challengeId ?? '');
    const login = await peekLoginTicket(ticket, site);
    if (!login) return json({ success: false, error: 'El ticket caducó.' }, 401);
    const challenge = await getChallenge(challengeId, login.userId, site, 'webauthn-login');
    if (!challenge?.challenge) return json({ success: false, error: 'El reto caducó.' }, 400);
    if (String(challenge.payload.ticketId ?? '') !== login.challengeId) {
      return json({ success: false, error: 'El reto no corresponde a este ticket.' }, 400);
    }

    try {
      const response = body?.response as { id?: string } | undefined;
      const factor = (await listFactors(login.userId, site)).find(
        (f) => f.type === 'webauthn' && f.credential_id === response?.id,
      );
      if (!factor?.public_key) return json({ success: false, error: 'Credencial desconocida.' }, 404);

      const { verifyAuthenticationResponse } = await import('@simplewebauthn/server');
      const verification = await verifyAuthenticationResponse({
        response: body?.response as never,
        expectedChallenge: challenge.challenge,
        expectedOrigin: String(challenge.payload.origin ?? originOf(request)),
        expectedRPID: String(challenge.payload.rpId ?? rpIdOf(request)),
        credential: {
          id: String(factor.credential_id),
          publicKey: new Uint8Array(Buffer.from(factor.public_key, 'base64url')),
          counter: Number(factor.counter) || 0,
          transports: (factor.transports ?? []) as AuthenticatorTransportFuture[],
        },
        requireUserVerification: false,
      });
      if (!verification.verified) {
        await failChallenge(challenge.id, challenge.attempts);
        return json({ success: false, error: 'La passkey no se pudo verificar.' }, 400);
      }
      await patchFactor(factor.id, {
        counter: verification.authenticationInfo.newCounter,
        last_used_at: new Date().toISOString(),
      });
      await consumeChallenge(challenge.id);
      await logAuthEvent({ userId: login.userId, site, kind: 'webauthn_login', result: 'ok', ip: ipOf(request) });
      return json({ success: true, session: login.session, user: { id: login.userId } });
    } catch (err) {
      return json({ success: false, error: err instanceof Error ? err.message : 'Error WebAuthn.' }, 400);
    }
  };
}

/* ------------------------------------------------------------------ */
/* SMS                                                                 */
/* ------------------------------------------------------------------ */

export function mfaSmsStart(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const throttle = limited(request);
    if (throttle) return throttle;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    const body = await readBody<{ phone?: string }>(request);
    const phone = normalizePhone(String(body?.phone ?? ''));
    if (!phone) return json({ success: false, error: 'Teléfono inválido. Usa el formato internacional (+58 412 000 0000).' }, 400);

    const code = randomOtp();
    const salt = encryptSecret(String(Date.now()));
    try {
      const sent = await sendSmsCode(phone, code, SITE_NAMES[site] ?? site);
      if (!sent.sent) return json({ success: false, error: sent.error || 'No se pudo enviar el SMS.' }, 503);
      const challenge = await createChallenge({
        userId: user.userId,
        site,
        kind: 'sms-enroll',
        challenge: hashOtp(code, salt),
        payload: { phone, salt },
        ttlMs: MFA_SMS_TTL_MS,
      });
      await logAuthEvent({ userId: user.userId, site, kind: 'sms_enroll', result: 'sent', ip: ipOf(request) });
      return json({ success: true, challengeId: challenge.id, phone, expiresInMs: MFA_SMS_TTL_MS });
    } catch (err) {
      return json({ success: false, error: err instanceof Error ? err.message : 'Error SMS.' }, 500);
    }
  };
}

export function mfaSmsConfirm(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    const body = await readBody<{ challengeId?: string; code?: string; label?: string }>(request);
    const challengeId = String(body?.challengeId ?? '');
    const code = String(body?.code ?? '').replace(/\D/g, '');
    const challenge = await getChallenge(challengeId, user.userId, site, 'sms-enroll');
    if (!challenge) return json({ success: false, error: 'El código caducó. Pide otro.' }, 400);
    const phone = String(challenge.payload.phone ?? '');
    const salt = String(challenge.payload.salt ?? '');
    if (!(await verifyOtp(code, salt, challenge.challenge ?? ''))) {
      await failChallenge(challenge.id, challenge.attempts);
      return json({ success: false, error: 'Código incorrecto.' }, 400);
    }
    try {
      await insertFactor({
        user_id: user.userId,
        site,
        type: 'sms',
        label: String(body?.label ?? 'SMS'),
        phone,
        confirmed_at: new Date().toISOString(),
      });
      await upsertIdentifier(user.userId, site, 'phone', phone);
      await consumeChallenge(challenge.id);
      await logAuthEvent({ userId: user.userId, site, kind: 'sms_enroll', result: 'ok', ip: ipOf(request) });
      return json({ success: true });
    } catch (err) {
      return json({ success: false, error: err instanceof Error ? err.message : 'Error SMS.' }, 500);
    }
  };
}

async function upsertIdentifier(userId: string, site: string, kind: string, value: string): Promise<void> {
  const base = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  await fetch(`${base}/rest/v1/account_identifiers?on_conflict=site,kind,value_normalized`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Content-Profile': 'internal',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    },
    body: JSON.stringify({
      user_id: userId,
      site,
      kind,
      value,
      value_normalized: value,
      verified_at: new Date().toISOString(),
    }),
  });
}

export function mfaSmsLoginStart(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const throttle = limited(request, verifyLimiter);
    if (throttle) return throttle;
    const body = await readBody<{ ticket?: string }>(request);
    const login = await peekLoginTicket(String(body?.ticket ?? ''), site);
    if (!login) return json({ success: false, error: 'El ticket caducó.' }, 401);
    const factor = (await listFactors(login.userId, site)).find((f) => f.type === 'sms' && f.phone);
    if (!factor?.phone) return json({ success: false, error: 'No hay teléfono verificado.' }, 404);

    const code = randomOtp();
    const salt = encryptSecret(String(Date.now()));
    const sent = await sendSmsCode(factor.phone, code, SITE_NAMES[site] ?? site);
    if (!sent.sent) return json({ success: false, error: sent.error || 'No se pudo enviar el SMS.' }, 503);
    const challenge = await createChallenge({
      userId: login.userId,
      site,
      kind: 'sms-login',
      challenge: hashOtp(code, salt),
      payload: { salt, ticketId: login.challengeId },
      ttlMs: MFA_SMS_TTL_MS,
    });
    return json({ success: true, challengeId: challenge.id, phoneHint: `••••${factor.phone.slice(-4)}`, expiresInMs: MFA_SMS_TTL_MS });
  };
}

/* ------------------------------------------------------------------ */
/* Email OTP para el flujo con ticket (launcher)                       */
/* ------------------------------------------------------------------ */

export function mfaEmailStart(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const throttle = limited(request, verifyLimiter);
    if (throttle) return throttle;
    const body = await readBody<{ ticket?: string }>(request);
    const login = await peekLoginTicket(String(body?.ticket ?? ''), site);
    if (!login) return json({ success: false, error: 'El ticket caducó.' }, 401);
    if (!(await emailTwoFactorEnabled(login.userId, site))) {
      return json({ success: false, error: 'El OTP por email no está activo en esta cuenta.' }, 400);
    }
    const user = await adminUser(login.userId);
    if (!user?.email) return json({ success: false, error: 'La cuenta no tiene email.' }, 400);
    const sent = await issueEmailCode(login.userId, site, user.email);
    if (!sent.sent) return json({ success: false, error: sent.error || 'No se pudo enviar el correo.' }, 503);
    return json({ success: true, emailHint: maskEmail(user.email), expiresInMs: MFA_EMAIL_TTL_MS });
  };
}

/* ------------------------------------------------------------------ */
/* Códigos de recuperación                                             */
/* ------------------------------------------------------------------ */

async function ensureRecoveryCodes(userId: string, site: string): Promise<string[] | null> {
  const base = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    'Content-Profile': 'internal',
  };
  const existing = await fetch(
    `${base}/rest/v1/recovery_codes?select=id&user_id=eq.${encodeURIComponent(userId)}&site=eq.${encodeURIComponent(site)}&used_at=is.null`,
    { headers: { ...headers, Prefer: 'return=minimal' }, cache: 'no-store' },
  );
  if (existing.ok) {
    const rows = (await existing.json()) as unknown[];
    if (rows.length > 0) return null;
  }
  return generateRecoveryBatch(userId, site);
}

async function generateRecoveryBatch(userId: string, site: string): Promise<string[]> {
  const base = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  await fetch(
    `${base}/rest/v1/recovery_codes?user_id=eq.${encodeURIComponent(userId)}&site=eq.${encodeURIComponent(site)}`,
    { method: 'DELETE', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Profile': 'internal' } },
  );
  const codes = generateRecoveryCodes();
  const batchId = randomUUID();
  const rows = codes.map((code) => ({
    user_id: userId,
    site,
    batch_id: batchId,
    code_hash: hashRecoveryCode(code),
  }));
  const res = await fetch(`${base}/rest/v1/recovery_codes`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Content-Profile': 'internal',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify(rows),
  });
  if (!res.ok) throw new Error('No se pudieron guardar los códigos de recuperación.');
  return codes;
}

export function mfaRecoveryGenerate(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const throttle = limited(request);
    if (throttle) return throttle;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    const body = await readBody<{ password?: string }>(request);
    if (!(await reauthenticate(user.userId, String(body?.password ?? '')))) {
      return json({ success: false, error: 'Contraseña incorrecta.' }, 403);
    }
    try {
      const codes = await generateRecoveryBatch(user.userId, site);
      await logAuthEvent({ userId: user.userId, site, kind: 'recovery_generate', result: 'ok', ip: ipOf(request) });
      return json({ success: true, codes, count: codes.length });
    } catch (err) {
      return json({ success: false, error: err instanceof Error ? err.message : 'Error.' }, 500);
    }
  };
}

export function mfaRecoveryStatus(site: string) {
  return async function GET(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    return json({ success: true, remaining: await countRecoveryCodes(user.userId, site) });
  };
}

/* ------------------------------------------------------------------ */
/* Verificación de capa 2 (dispatcher con ticket)                      */
/* ------------------------------------------------------------------ */

export function mfaVerify(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const throttle = limited(request, verifyLimiter);
    if (throttle) return throttle;
    const body = await readBody<{
      ticket?: string;
      type?: string;
      code?: string;
      challengeId?: string;
    }>(request);
    const ticket = String(body?.ticket ?? '');
    const type = String(body?.type ?? '');
    const code = String(body?.code ?? '').trim();
    const challengeId = String(body?.challengeId ?? '');

    const login = await peekLoginTicket(ticket, site);
    if (!login) return json({ success: false, error: 'El ticket caducó. Vuelve a iniciar sesión.' }, 401);

    try {
      const ok = await verifyMfaFactor(site, login.userId, type, code, challengeId, request);
      if (!ok.ok) {
        await logAuthEvent({
          userId: login.userId,
          site,
          kind: `mfa_${type}`,
          result: 'bad_code',
          ip: ipOf(request),
        });
        return json({ success: false, error: ok.error || 'Código incorrecto.' }, 400);
      }

      // Consumir el ticket de login y entregar la sesión.
      const session = await consumeLoginTicket(ticket, site);
      if (!session) return json({ success: false, error: 'El ticket ya se usó.' }, 401);
      await logAuthEvent({ userId: login.userId, site, kind: `mfa_${type}`, result: 'ok', ip: ipOf(request) });
      return json({ success: true, session: session.session, user: { id: login.userId } });
    } catch (err) {
      return json({ success: false, error: err instanceof Error ? err.message : 'Error de verificación.' }, 500);
    }
  };
}

export async function verifyMfaFactor(
  site: string,
  userId: string,
  type: string,
  code: string,
  challengeId: string,
  request: Request,
): Promise<{ ok: boolean; error?: string }> {
  if (type === 'totp') {
    const factor = (await listFactors(userId, site)).find((f) => f.type === 'totp' && f.secret);
    if (!factor?.secret) return { ok: false, error: 'No hay TOTP configurado.' };
    const user = await adminUser(userId);
    let secret = '';
    try {
      secret = decryptSecret(factor.secret);
    } catch {
      return { ok: false, error: 'No se pudo leer el secreto.' };
    }
    if (!verifyTotp(secret, code, `${site}:${user?.email || 'cuenta'}`)) {
      return { ok: false, error: 'Código TOTP incorrecto.' };
    }
    await patchFactor(factor.id, { last_used_at: new Date().toISOString() });
    return { ok: true };
  }

  if (type === 'email') {
    const ok = await verifyEmailCode(userId, site, code);
    return ok ? { ok: true } : { ok: false, error: 'Código de email incorrecto o caducado.' };
  }

  if (type === 'sms') {
    const challenge = await getChallenge(challengeId, userId, site, 'sms-login');
    if (!challenge) return { ok: false, error: 'El código SMS caducó. Pide otro.' };
    const salt = String(challenge.payload.salt ?? '');
    if (!(await verifyOtp(code.replace(/\D/g, ''), salt, challenge.challenge ?? ''))) {
      await failChallenge(challenge.id, challenge.attempts);
      return { ok: false, error: 'Código SMS incorrecto.' };
    }
    await consumeChallenge(challenge.id);
    void request;
    return { ok: true };
  }

  if (type === 'recovery') {
    const normalized = normalizeRecoveryCode(code);
    if (normalized.length !== 10) return { ok: false, error: 'Código de recuperación inválido.' };
    const base = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
    const headers = {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      'Accept-Profile': 'internal',
      'Content-Profile': 'internal',
    };
    const hash = hashRecoveryCode(normalized);
    const found = await fetch(
      `${base}/rest/v1/recovery_codes?select=id&user_id=eq.${encodeURIComponent(userId)}&site=eq.${encodeURIComponent(site)}&code_hash=eq.${hash}&used_at=is.null&limit=1`,
      { headers, cache: 'no-store' },
    );
    const rows = found.ok ? ((await found.json()) as Array<{ id: string }>) : [];
    if (!rows[0]) return { ok: false, error: 'Código de recuperación ya usado o inexistente.' };
    await fetch(`${base}/rest/v1/recovery_codes?id=eq.${encodeURIComponent(rows[0].id)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ used_at: new Date().toISOString() }),
    });
    return { ok: true };
  }

  return { ok: false, error: 'Método de verificación no soportado.' };
}

/* ------------------------------------------------------------------ */
/* Verificación con sesión ya creada (gate de las webs)                */
/* ------------------------------------------------------------------ */

export function mfaTotpVerify(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    if (!(await isPrivilegedUser(user.userId))) {
      const throttle = limited(request, verifyLimiter);
      if (throttle) return throttle;
    }
    const body = await readBody<{ code?: string }>(request);
    const result = await verifyMfaFactor(site, user.userId, 'totp', String(body?.code ?? ''), '', request);
    await logAuthEvent({
      userId: user.userId,
      site,
      kind: 'mfa_totp',
      result: result.ok ? 'ok' : 'bad_code',
      ip: ipOf(request),
    });
    if (result.ok) {
      await markMfaTicket(request);
      return json({ success: true });
    }
    return json({ success: false, error: result.error }, 400);
  };
}

export function mfaRecoveryVerify(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    if (!(await isPrivilegedUser(user.userId))) {
      const throttle = limited(request, verifyLimiter);
      if (throttle) return throttle;
    }
    const body = await readBody<{ code?: string }>(request);
    const result = await verifyMfaFactor(site, user.userId, 'recovery', String(body?.code ?? ''), '', request);
    await logAuthEvent({
      userId: user.userId,
      site,
      kind: 'mfa_recovery',
      result: result.ok ? 'ok' : 'bad_code',
      ip: ipOf(request),
    });
    if (result.ok) {
      await markMfaTicket(request);
      return json({ success: true, remaining: await countRecoveryCodes(user.userId, site) });
    }
    return json({ success: false, error: result.error }, 400);
  };
}

export function mfaSmsChallenge(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const throttle = limited(request, verifyLimiter);
    if (throttle) return throttle;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    const factor = (await listFactors(user.userId, site)).find((f) => f.type === 'sms' && f.phone);
    if (!factor?.phone) return json({ success: false, error: 'No hay teléfono verificado.' }, 404);
    const code = randomOtp();
    const salt = encryptSecret(String(Date.now()));
    const sent = await sendSmsCode(factor.phone, code, SITE_NAMES[site] ?? site);
    if (!sent.sent) return json({ success: false, error: sent.error || 'No se pudo enviar el SMS.' }, 503);
    const challenge = await createChallenge({
      userId: user.userId,
      site,
      kind: 'sms-login',
      challenge: hashOtp(code, salt),
      payload: { salt },
      ttlMs: MFA_SMS_TTL_MS,
    });
    return json({
      success: true,
      challengeId: challenge.id,
      phoneHint: `••••${factor.phone.slice(-4)}`,
      expiresInMs: MFA_SMS_TTL_MS,
    });
  };
}

export function mfaSmsVerify(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    if (!(await isPrivilegedUser(user.userId))) {
      const throttle = limited(request, verifyLimiter);
      if (throttle) return throttle;
    }
    const body = await readBody<{ challengeId?: string; code?: string }>(request);
    const result = await verifyMfaFactor(
      site,
      user.userId,
      'sms',
      String(body?.code ?? ''),
      String(body?.challengeId ?? ''),
      request,
    );
    if (result.ok) {
      await markMfaTicket(request);
      return json({ success: true });
    }
    return json({ success: false, error: result.error }, 400);
  };
}

export function mfaWebauthnAssertOptions(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    const body = await readBody<{ platform_available?: unknown }>(request);
    const credentials = (await listFactors(user.userId, site)).filter(
      (f) => f.type === 'webauthn' && f.credential_id,
    );
    if (credentials.length === 0) return json({ success: false, error: 'No hay passkeys registradas.' }, 404);
    const selected = webauthnCredentialsForClient(
      credentials.map((f) => ({
        id: String(f.credential_id),
        transports: (f.transports ?? []) as AuthenticatorTransportFuture[],
      })),
      platformHint(body?.platform_available),
    );
    const { generateAuthenticationOptions } = await import('@simplewebauthn/server');
    const options = await generateAuthenticationOptions({
      rpID: rpIdOf(request),
      ...(selected.allowCredentials ? { allowCredentials: selected.allowCredentials } : {}),
      userVerification: 'preferred',
    });
    const challenge = await createChallenge({
      userId: user.userId,
      site,
      kind: 'webauthn-assert',
      challenge: options.challenge,
      payload: { rpId: rpIdOf(request), origin: originOf(request) },
      ttlMs: 5 * 60 * 1000,
    });
    return json({ success: true, challengeId: challenge.id, options, platform_filtered: selected.filtered });
  };
}

export async function verifyWebauthnAssertion(
  site: string,
  userId: string,
  challengeId: string,
  response: unknown,
  request: Request,
): Promise<{ ok: boolean; error?: string; status?: number }> {
  const challenge = await getChallenge(challengeId, userId, site, 'webauthn-assert');
  if (!challenge?.challenge) return { ok: false, status: 400, error: 'El reto caducó.' };
  const responseId = (response as { id?: string } | null)?.id;
  const factor = (await listFactors(userId, site)).find(
    (f) => f.type === 'webauthn' && f.credential_id === responseId,
  );
  if (!factor?.public_key) return { ok: false, status: 404, error: 'Credencial desconocida.' };
  try {
    const { verifyAuthenticationResponse } = await import('@simplewebauthn/server');
    const verification = await verifyAuthenticationResponse({
      response: response as never,
      expectedChallenge: challenge.challenge,
      expectedOrigin: String(challenge.payload.origin ?? originOf(request)),
      expectedRPID: String(challenge.payload.rpId ?? rpIdOf(request)),
      credential: {
        id: String(factor.credential_id),
        publicKey: new Uint8Array(Buffer.from(factor.public_key, 'base64url')),
        counter: Number(factor.counter) || 0,
        transports: (factor.transports ?? []) as AuthenticatorTransportFuture[],
      },
      requireUserVerification: false,
    });
    if (!verification.verified) {
      await failChallenge(challenge.id, challenge.attempts);
      return { ok: false, status: 400, error: 'La passkey no se pudo verificar.' };
    }
    await patchFactor(factor.id, {
      counter: verification.authenticationInfo.newCounter,
      last_used_at: new Date().toISOString(),
    });
    await consumeChallenge(challenge.id);
    return { ok: true };
  } catch (err) {
    return { ok: false, status: 400, error: err instanceof Error ? err.message : 'Error WebAuthn.' };
  }
}

export function mfaWebauthnAssertVerify(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const stop = guard();
    if (stop) return stop;
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    const body = await readBody<{ challengeId?: string; response?: { id?: string } }>(request);
    const result = await verifyWebauthnAssertion(
      site,
      user.userId,
      String(body?.challengeId ?? ''),
      body?.response,
      request,
    );
    if (!result.ok) return json({ success: false, error: result.error }, result.status ?? 400);
    await markMfaTicket(request);
    return json({ success: true });
  };
}

/* ------------------------------------------------------------------ */
/* Estado de staff para el step-up del login web                       */
/* ------------------------------------------------------------------ */

const STAFF_ROLE_SET = new Set([
  'admin',
  'owner',
  'mod',
  'moderator',
  'staff',
  'ceo',
  'supervisor',
  'manager',
]);

export function authStaffStatus(site: string) {
  // Los roles viven en `public.user_roles.website`; la web principal usa
  // `ciszunetwork` aunque su ticket/política se llame `ciszu`.
  const website = site === 'ciszu' ? 'ciszunetwork' : site;
  return async function GET(request: Request): Promise<Response> {
    const user = await authenticateBearer(request);
    if (!user) return json({ success: false, error: 'No autorizado.' }, 401);
    try {
      const base = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
      const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
      const res = await fetch(
        `${base}/rest/v1/user_roles?select=role&user_id=eq.${encodeURIComponent(user.userId)}&website=eq.${encodeURIComponent(website)}`,
        {
          headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            'Accept-Profile': 'public',
          },
          cache: 'no-store',
        },
      );
      const rows = res.ok ? ((await res.json()) as Array<{ role?: string }>) : [];
      const role = rows
        .map((row) => String(row.role || '').toLowerCase())
        .find((value) => STAFF_ROLE_SET.has(value));
      return json({ success: true, staff: Boolean(role), role: role || '' });
    } catch {
      return json({ success: true, staff: false, role: '' });
    }
  };
}

/** Utilidades compartidas por las rutas de cada web. */
export const mfaInternals = {
  factorLabel,
  formatRecoveryCode,
  isEmail,
  isPhoneLike,
  normalizeIdentifier,
  MFA_MAX_ATTEMPTS,
  RECOVERY_CODE_COUNT,
};
