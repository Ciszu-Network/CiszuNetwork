/**
 * Tickets de sesión previos al MFA (server-only).
 *
 * `service/login` valida la contraseña y crea un ticket; NO emite sesión de
 * Supabase. El gate verifica 2FA/staff con `x-auth-ticket` y, al terminar,
 * `/api/auth/session/complete` canjea el ticket por un magiclink de un solo uso.
 */

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const TTL_MS = 15 * 60_000;

export interface AuthTicket {
  id: string;
  user_id: string;
  site: string;
  email: string;
  provider: string;
  requires_captcha: boolean;
  captcha_verified_at: string | null;
  mfa_verified_at: string | null;
  staff_verified_at: string | null;
  expires_at: string;
  used_at: string | null;
}

function headers(extra: Record<string, string> = {}) {
  return {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

export async function createAuthTicket(input: {
  userId: string;
  site: string;
  email: string;
  provider?: string;
  requiresCaptcha?: boolean;
}): Promise<string | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/auth_tickets`, {
      method: 'POST',
      headers: headers({ Prefer: 'return=representation', 'Accept-Profile': 'internal', 'Content-Profile': 'internal' }),
      body: JSON.stringify({
        user_id: input.userId,
        site: input.site,
        email: input.email.toLowerCase(),
        provider: input.provider || 'password',
        requires_captcha: input.requiresCaptcha === true,
        expires_at: new Date(Date.now() + TTL_MS).toISOString(),
      }),
    });
    if (!res.ok) return null;
    const rows = (await res.json().catch(() => [])) as Array<{ id?: string }>;
    return rows[0]?.id ?? null;
  } catch {
    return null;
  }
}

export async function getAuthTicket(id: string): Promise<AuthTicket | null> {
  if (!id) return null;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/auth_tickets?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,
      { headers: headers({ 'Accept-Profile': 'internal' }), cache: 'no-store' },
    );
    if (!res.ok) return null;
    const rows = (await res.json().catch(() => [])) as AuthTicket[];
    const ticket = rows[0];
    if (!ticket || ticket.used_at) return null;
    if (Date.parse(ticket.expires_at) < Date.now()) return null;
    return ticket;
  } catch {
    return null;
  }
}

export async function markAuthTicket(
  id: string,
  field: 'mfa_verified_at' | 'captcha_verified_at' | 'staff_verified_at',
): Promise<void> {
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/auth_tickets?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: headers({ Prefer: 'return=minimal', 'Content-Profile': 'internal' }),
      body: JSON.stringify({ [field]: new Date().toISOString() }),
    });
  } catch {
    // marcar es best-effort; el gate reintenta
  }
}

export async function consumeAuthTicket(id: string): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/auth_tickets?id=eq.${encodeURIComponent(id)}&used_at=is.null`,
      {
        method: 'PATCH',
        headers: headers({
          Prefer: 'return=representation',
          'Content-Profile': 'internal',
        }),
        body: JSON.stringify({ used_at: new Date().toISOString() }),
      },
    );
    if (!res.ok) return false;
    const rows = (await res.json().catch(() => [])) as unknown[];
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

/** Emite el magiclink de un solo uso para un usuario ya autenticado. */
export async function mintSessionToken(email: string): Promise<string | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/generate_link`, {
      method: 'POST',
      headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'magiclink', email }),
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => ({}))) as { hashed_token?: string; properties?: { hashed_token?: string } };
    return data.hashed_token || data.properties?.hashed_token || null;
  } catch {
    return null;
  }
}

/** ¿La cuenta es staff en esta web? */
export async function isStaffUser(userId: string, site: string): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(userId)}&website=eq.${encodeURIComponent(site)}&select=role&limit=1`,
      { headers: headers({ 'Accept-Profile': 'public' }), cache: 'no-store' },
    );
    if (!res.ok) return false;
    const rows = (await res.json().catch(() => [])) as Array<{ role?: string }>;
    const role = String(rows[0]?.role || '').toLowerCase();
    return ['owner', 'admin', 'mod', 'moderator', 'staff', 'ceo', 'supervisor', 'manager'].includes(role);
  } catch {
    return false;
  }
}

/**
 * ¿La cuenta es staff o de testing? Se usa para eximir del enfriamiento del
 * código 2FA. A diferencia de `isStaffUser`, mira todos los sitios: una cuenta
 * de testing puede tener el rol solo en la web principal.
 */
export async function isPrivilegedUser(userId: string): Promise<boolean> {
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(userId)}&select=role&limit=20`,
      { headers: headers({ 'Accept-Profile': 'public' }), cache: 'no-store' },
    );
    if (!res.ok) return false;
    const rows = (await res.json().catch(() => [])) as Array<{ role?: string }>;
    return rows.some((row) =>
      [
        'owner',
        'admin',
        'mod',
        'moderator',
        'staff',
        'ceo',
        'supervisor',
        'manager',
        'tester',
        'testing',
        'qa',
      ].includes(String(row.role || '').toLowerCase()),
    );
  } catch {
    return false;
  }
}
