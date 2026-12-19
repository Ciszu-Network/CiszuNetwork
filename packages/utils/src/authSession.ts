import {
  consumeAuthTicket,
  getAuthTicket,
  isStaffUser,
  markAuthTicket,
  mintSessionToken,
} from './authTickets';
import { availableFactorTypes, emailTwoFactorEnabled } from './mfaServer';
import { verifyRecaptchaToken } from './recaptcha';
import { allowedHostnamesFromSiteUrl } from './recaptchaRoute';
import { siteWorkerOrigin } from './siteRouting';

const CAPTCHA_V2_SECRETS: Record<string, string | undefined> = {
  muzicmania: process.env.RECAPTCHA_SECRET_KEY_V2_MUZIC,
  ciszunetwork: process.env.RECAPTCHA_SECRET_KEY_V2_CISZU,
  ciszubot: process.env.RECAPTCHA_SECRET_KEY_V2_CISZUBOT,
  ciszukoantony: process.env.RECAPTCHA_SECRET_KEY_V2_CISZUKOANTONY,
};

const SITE_URLS: Record<string, string> = {
  muzicmania: siteWorkerOrigin('muzicmania'),
  ciszunetwork: siteWorkerOrigin('ciszunetwork'),
  ciszubot: siteWorkerOrigin('ciszubot'),
  ciszukoantony: siteWorkerOrigin('ciszukoantony'),
};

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

/** Verifica el captcha en el servidor y lo marca en el ticket (OAuth). */
export function authSessionCaptcha(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const id = ticketFrom(request);
    const ticket = await getAuthTicket(id);
    if (!ticket || ticket.site !== site) return json({ error: 'invalid_ticket' }, 401);

    const body = (await request.json().catch(() => ({}))) as { v2Token?: string };
    const token = typeof body.v2Token === 'string' ? body.v2Token.trim() : '';
    if (!token) return json({ error: 'captcha_required' }, 400);

    const secret = CAPTCHA_V2_SECRETS[site] || '';
    if (!secret) return json({ error: 'captcha_not_configured' }, 503);

    const extra = (process.env.RECAPTCHA_ALLOWED_HOSTNAMES || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    const verification = await verifyRecaptchaToken(token, secret, {
      allowedHostnames: allowedHostnamesFromSiteUrl(
        process.env.NEXT_PUBLIC_SITE_URL || SITE_URLS[site],
        extra,
      ),
    });
    if (!verification.success) {
      return json({ error: verification.message || 'captcha_failed', reason: verification.reason }, 403);
    }

    await markAuthTicket(id, 'captcha_verified_at');
    return json({ success: true });
  };
}

/** Datos mínimos del ticket para la pantalla de verificación (sin secretos). */
export function authSessionTicketInfo(site: string) {
  return async function GET(request: Request): Promise<Response> {
    const id = ticketFrom(request);
    const ticket = await getAuthTicket(id);
    if (!ticket || ticket.site !== site) return json({ error: 'invalid_ticket' }, 401);
    return json({
      success: true,
      email: ticket.email,
      provider: ticket.provider,
      requiresCaptcha: ticket.requires_captcha,
      mfaVerified: Boolean(ticket.mfa_verified_at),
    });
  };
}

/**
 * Canjea el ticket por una sesión de un solo uso. Exige:
 * - ticket válido y del sitio,
 * - staff verificado (si la cuenta es staff),
 * - captcha verificado (si el ticket es OAuth),
 * - MFA verificado (si la cuenta tiene algún segundo factor).
 * Los marcadores los escriben los endpoints de verificación del servidor
 * (código, TOTP, passkey, SMS, recovery, captcha y ELEV), nunca el cliente.
 */
export function authSessionComplete(site: string) {
  return async function POST(request: Request): Promise<Response> {
    const id = ticketFrom(request);
    const ticket = await getAuthTicket(id);
    if (!ticket || ticket.site !== site) return json({ error: 'invalid_ticket' }, 401);
    if (ticket.requires_captcha && !ticket.captcha_verified_at) {
      return json({ error: 'captcha_pending' }, 403);
    }
    const hasSecondFactor = await (async () => {
      try {
        return (
          (await emailTwoFactorEnabled(ticket.user_id, site)) ||
          (await availableFactorTypes(ticket.user_id, site)).length > 0
        );
      } catch {
        return null;
      }
    })();
    if (hasSecondFactor === null) return json({ error: 'mfa_unavailable' }, 503);
    if (hasSecondFactor && !ticket.mfa_verified_at) {
      return json({ error: 'mfa_pending' }, 403);
    }
    if ((await isStaffUser(ticket.user_id, site)) && !ticket.staff_verified_at) {
      return json({ error: 'staff_pending' }, 403);
    }
    // Consumo atómico: evita que dos peticiones simultáneas canjeen el mismo
    // ticket por dos sesiones.
    if (!(await consumeAuthTicket(id))) return json({ error: 'invalid_ticket' }, 401);
    const tokenHash = await mintSessionToken(ticket.email);
    if (!tokenHash) return json({ error: 'session_failed' }, 500);
    return json({ tokenHash });
  };
}
