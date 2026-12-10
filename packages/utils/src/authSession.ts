import {
  consumeAuthTicket,
  getAuthTicket,
  isStaffUser,
  markAuthTicket,
  mintSessionToken,
} from './authTickets';

/** Rutas compartidas del ticket de sesión (previas al MFA). */

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function ticketFrom(request: Request): string {
  return (request.headers.get('x-auth-ticket') || '').trim();
}

/** Marca el MFA como completado (el gate llama aquí tras verificar el código). */
export function authSessionMfaOk(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const id = ticketFrom(request);
    const ticket = await getAuthTicket(id);
    if (!ticket) return json({ error: 'invalid_ticket' }, 401);
    if (ticket.site !== site) return json({ error: 'invalid_ticket' }, 401);
    await markAuthTicket(id, 'mfa_verified_at');
    return json({ success: true });
  };
}

/** Marca el captcha obligatorio (OAuth) como superado. */
export function authSessionCaptcha(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const id = ticketFrom(request);
    const ticket = await getAuthTicket(id);
    if (!ticket || ticket.site !== site) return json({ error: 'invalid_ticket' }, 401);
    await markAuthTicket(id, 'captcha_verified_at');
    return json({ success: true });
  };
}

/**
 * Canjea el ticket por una sesión de un solo uso. Exige:
 * - ticket válido y del sitio,
 * - staff verificado (si la cuenta es staff),
 * - captcha verificado (si el ticket es OAuth).
 * El MFA lo marca el gate tras verificar el código; sin ticket no hay sesión.
 */
export function authSessionComplete(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const id = ticketFrom(request);
    const ticket = await getAuthTicket(id);
    if (!ticket || ticket.site !== site) return json({ error: 'invalid_ticket' }, 401);
    if (ticket.requires_captcha && !ticket.captcha_verified_at) {
      return json({ error: 'captcha_pending' }, 403);
    }
    if ((await isStaffUser(ticket.user_id, site)) && !ticket.staff_verified_at) {
      return json({ error: 'staff_pending' }, 403);
    }
    const tokenHash = await mintSessionToken(ticket.email);
    if (!tokenHash) return json({ error: 'session_failed' }, 500);
    await consumeAuthTicket(id);
    return json({ tokenHash });
  };
}

/** Elevación de staff dentro del ticket: la marca el endpoint de elevate. */
export function authSessionStaffOk(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const id = ticketFrom(request);
    const ticket = await getAuthTicket(id);
    if (!ticket || ticket.site !== site) return json({ error: 'invalid_ticket' }, 401);
    await markAuthTicket(id, 'staff_verified_at');
    return json({ success: true });
  };
}
