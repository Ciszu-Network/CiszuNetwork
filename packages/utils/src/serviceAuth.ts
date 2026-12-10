/**
 * Auth dinámico por servicio (CISZU ID).
 *
 * Cada web tiene su propia contraseña (PBKDF2-HMAC-SHA512, 210k iteraciones)
 * asociada al email con el que el usuario se registró EN ESA WEB. El email es
 * el único identificador compartido; ciszunetwork es la base.
 *
 * Prioridad de login:
 *   1. credencial del sitio  → 2. credencial de ciszunetwork (y se replica al
 *   sitio) → 3. contraseña histórica de Supabase (bootstrap para cuentas que
 *   existían antes de este sistema).
 *
 * Server-only: recibe el cliente admin y nunca devuelve hashes.
 */

import { pbkdf2Sync, randomBytes, timingSafeEqual } from 'node:crypto';
import { createAuthTicket } from './authTickets';

const ITERATIONS = 210_000;
const KEY_LEN = 32;

const SITE_SCHEMA: Record<string, string> = {
  ciszunetwork: 'ciszunetwork',
  muzicmania: 'muzicmania',
  ciszubot: 'ciszubot',
  ciszukoantony: 'ciszukoantony',
};

export function hashServicePassword(password: string): string {
  const salt = randomBytes(16);
  const derived = pbkdf2Sync(password, salt, ITERATIONS, KEY_LEN, 'sha512');
  return `pbkdf2$sha512$${ITERATIONS}$${salt.toString('base64url')}$${derived.toString('base64url')}`;
}

export function verifyServicePassword(password: string, stored: string): boolean {
  const [scheme, digest, iterationsPart, saltPart, hashPart] = stored.split('$');
  if (scheme !== 'pbkdf2' || digest !== 'sha512' || !iterationsPart || !saltPart || !hashPart) return false;
  const iterations = Number(iterationsPart);
  if (!Number.isInteger(iterations) || iterations < 100_000) return false;
  try {
    const expected = Buffer.from(hashPart, 'base64url');
    const actual = pbkdf2Sync(password, Buffer.from(saltPart, 'base64url'), iterations, expected.length, 'sha512');
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

interface CredentialRow {
  user_id: string;
  site: string;
  email: string;
  email_normalized: string;
  password_hash: string;
}

export interface ServiceAuthResult {
  status: number;
  body: Record<string, unknown>;
}

async function findCredential(admin: any, site: string, emailNormalized: string): Promise<CredentialRow | null> {
  const { data } = await admin
    .schema('internal')
    .from('service_credentials')
    .select('user_id, site, email, email_normalized, password_hash')
    .eq('site', site)
    .eq('email_normalized', emailNormalized)
    .maybeSingle();
  return (data as CredentialRow | null) ?? null;
}

async function upsertCredential(
  admin: any,
  input: { userId: string; site: string; email: string; hash: string; update?: boolean },
): Promise<void> {
  const payload = {
    user_id: input.userId,
    site: input.site,
    email: input.email,
    email_normalized: input.email.toLowerCase(),
    password_hash: input.hash,
    updated_at: new Date().toISOString(),
  };
  if (input.update) {
    await admin
      .schema('internal')
      .from('service_credentials')
      .update({ password_hash: input.hash, updated_at: payload.updated_at })
      .eq('site', input.site)
      .eq('email_normalized', input.email.toLowerCase());
  } else {
    await admin
      .schema('internal')
      .from('service_credentials')
      .upsert(payload, { onConflict: 'site,email_normalized' });
  }
}

async function findProfileId(admin: any, site: string, emailNormalized: string): Promise<string | null> {
  const schema = SITE_SCHEMA[site] ?? 'ciszunetwork';
  const { data } = await admin
    .schema(schema)
    .from('profiles')
    .select('id')
    .ilike('email', emailNormalized)
    .maybeSingle();
  return (data as { id?: string } | null)?.id ?? null;
}

async function mintToken(admin: any, email: string): Promise<string | null> {
  const { data, error } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  if (error) return null;
  return data?.properties?.hashed_token ?? null;
}

/** El correo debe estar confirmado por el flujo de registro (C-XXX XXX). */
async function emailConfirmed(admin: any, userId: string): Promise<boolean> {
  try {
    const { data } = await admin.auth.admin.getUserById(userId);
    return Boolean(data?.user?.email_confirmed_at);
  } catch {
    return false;
  }
}

async function supabasePasswordValid(
  email: string,
  password: string,
  supabaseUrl?: string,
  anonKey?: string,
): Promise<boolean> {
  const url = (supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = anonKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  if (!url || !key) return false;
  try {
    const res = await fetch(`${url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Login del servicio: resuelve credencial por prioridad y emite un magiclink. */
export async function serviceLogin(
  admin: any,
  site: string,
  input: { email: string; password: string },
): Promise<ServiceAuthResult> {
  const email = input.email.trim().toLowerCase();
  if (!email.includes('@') || input.password.length < 1) {
    return { status: 400, body: { error: 'invalid_input' } };
  }

  const siteCredential = await findCredential(admin, site, email);
  if (siteCredential) {
    if (!verifyServicePassword(input.password, siteCredential.password_hash)) {
      return { status: 401, body: { error: 'invalid_credentials' } };
    }
    if (!(await emailConfirmed(admin, siteCredential.user_id))) {
      return { status: 403, body: { error: 'email_not_verified' } };
    }
    const ticket = await createAuthTicket({ userId: siteCredential.user_id, site, email, provider: 'password' });
    return ticket ? { status: 200, body: { ticket } } : { status: 500, body: { error: 'session_failed' } };
  }

  const baseCredential = await findCredential(admin, 'ciszunetwork', email);
  if (baseCredential) {
    if (!verifyServicePassword(input.password, baseCredential.password_hash)) {
      return { status: 401, body: { error: 'invalid_credentials' } };
    }
    if (!(await emailConfirmed(admin, baseCredential.user_id))) {
      return { status: 403, body: { error: 'email_not_verified' } };
    }
    await upsertCredential(admin, {
      userId: baseCredential.user_id,
      site,
      email,
      hash: baseCredential.password_hash,
    });
    const ticket = await createAuthTicket({ userId: baseCredential.user_id, site, email, provider: 'password' });
    return ticket ? { status: 200, body: { ticket } } : { status: 500, body: { error: 'session_failed' } };
  }

  // Bootstrap: cuentas anteriores a este sistema (contraseña en Supabase).
  if (!(await supabasePasswordValid(email, input.password))) {
    return { status: 401, body: { error: 'invalid_credentials' } };
  }
  const userId = await findProfileId(admin, site, email);
  if (!userId) return { status: 401, body: { error: 'invalid_credentials' } };
  if (!(await emailConfirmed(admin, userId))) {
    return { status: 403, body: { error: 'email_not_verified' } };
  }
  const hash = hashServicePassword(input.password);
  await upsertCredential(admin, { userId, site: 'ciszunetwork', email, hash });
  await upsertCredential(admin, { userId, site, email, hash });
  const ticket = await createAuthTicket({ userId: userId, site, email, provider: 'password' });
  return ticket ? { status: 200, body: { ticket } } : { status: 500, body: { error: 'session_failed' } };
}

/**
 * Registro del servicio. Si el email ya existe (en este u otro servicio) se
 * activa la cuenta de este servicio con la contraseña indicada; si no existe,
 * se crea la cuenta global (profiles vía trigger) y las credenciales de este
 * servicio y de ciszunetwork.
 */
export async function serviceRegister(
  admin: any,
  site: string,
  input: { email: string; password: string; username?: string; displayName?: string },
): Promise<ServiceAuthResult> {
  const email = input.email.trim().toLowerCase();
  if (!email.includes('@') || input.password.length < 8) {
    return { status: 400, body: { error: 'invalid_input' } };
  }
  if (await findCredential(admin, site, email)) {
    return { status: 409, body: { error: 'already_registered' } };
  }

  let userId = await findProfileId(admin, site, email);
  if (!userId) {
    const username = (input.username || email.split('@')[0]).trim().slice(0, 32);
    const { data, error } = await admin.auth.admin.createUser({
      email,
      email_confirm: false,
      user_metadata: {
        username,
        display_name: input.displayName || username,
      },
    });
    if (error || !data?.user) return { status: 409, body: { error: 'register_failed' } };
    userId = data.user.id;
  }
  if (!userId) return { status: 409, body: { error: 'register_failed' } };

  const hash = hashServicePassword(input.password);
  await upsertCredential(admin, { userId, site, email, hash });
  if (!(await findCredential(admin, 'ciszunetwork', email))) {
    await upsertCredential(admin, { userId, site: 'ciszunetwork', email, hash });
  }
  const token = await mintToken(admin, email);
  return token ? { status: 200, body: { tokenHash: token } } : { status: 500, body: { error: 'session_failed' } };
}

/** Cambio de contraseña del servicio (solo la credencial de esta web). */
export async function serviceChangePassword(
  admin: any,
  site: string,
  input: { userId: string; email: string; currentPassword?: string; newPassword: string },
): Promise<ServiceAuthResult> {
  if (input.newPassword.length < 8) return { status: 400, body: { error: 'weak_password' } };
  const email = input.email.trim().toLowerCase();
  const credential = await findCredential(admin, site, email);
  if (!credential) return { status: 404, body: { error: 'no_service_password' } };
  if (credential.user_id !== input.userId) return { status: 403, body: { error: 'forbidden' } };
  if (input.currentPassword && !verifyServicePassword(input.currentPassword, credential.password_hash)) {
    return { status: 400, body: { error: 'invalid_password' } };
  }
  const hash = hashServicePassword(input.newPassword);
  await upsertCredential(admin, { userId: input.userId, site, email, hash, update: true });
  return { status: 200, body: { success: true } };
}
