/**
 * Smailor — proveedor secundario de email.
 *
 * Smailor es un buzon compartido con API. El envio saliente (`/api/v1/send`)
 * exige un plan de pago y un remitente en un dominio propio verificado; las
 * direcciones @smailor.com no sirven para enviar. La entrega entrante
 * (`/api/widget/submit`) si acepta el buzon @smailor.com y se usa como
 * fallback cuando Resend/Gmail no pueden notificar al equipo.
 *
 * Env vars (nunca en el repo):
 *   SMAILOR_API_KEY        clave de API (Settings -> API & MCP)
 *   SMAILOR_INBOX          buzon que recibe los avisos, p. ej. ciszunetwork@smailor.com
 *   SMAILOR_FROM_ADDRESS   remitente saliente en dominio propio verificado
 *   SMAILOR_OUTBOUND       auto | 1 | 0  (auto = solo si el from es dominio propio)
 *   SMAILOR_BASE_URL       por defecto https://smailor.com
 */

export interface SmailorSendResult {
  ok: boolean;
  id?: string;
  remaining?: number;
  error?: string;
  code?: string;
}

const BASE = process.env.SMAILOR_BASE_URL || 'https://smailor.com';

function apiKey(): string {
  return process.env.SMAILOR_API_KEY || '';
}

function inbox(): string {
  return process.env.SMAILOR_INBOX || process.env.SMAILOR_ADDRESS || '';
}

function outboundFrom(): string {
  return process.env.SMAILOR_FROM_ADDRESS || '';
}

function isCustomDomain(address: string): boolean {
  const domain = address.split('@')[1]?.toLowerCase() ?? '';
  return Boolean(domain) && domain !== 'smailor.com' && !domain.endsWith('.smailor.com');
}

function outboundEnabled(from: string): boolean {
  const mode = (process.env.SMAILOR_OUTBOUND || 'auto').toLowerCase();
  if (mode === '0' || mode === 'false' || mode === 'off') return false;
  if (mode === '1' || mode === 'true' || mode === 'on') return true;
  return isCustomDomain(from);
}

async function post(path: string, body: Record<string, unknown>, idempotencyKey?: string): Promise<SmailorSendResult> {
  const key = apiKey();
  if (!key) return { ok: false, error: 'smailor_not_configured', code: 'not_configured' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(`${BASE}${path}`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify(body),
    });
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      return {
        ok: false,
        error: String(data.message ?? data.error ?? `smailor_http_${response.status}`),
        code: typeof data.error === 'string' ? data.error : undefined,
      };
    }
    return {
      ok: true,
      id: typeof data.id === 'string' ? data.id : typeof data.messageId === 'string' ? data.messageId : undefined,
      remaining: typeof data.remaining === 'number' ? data.remaining : undefined,
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'smailor_network_error' };
  } finally {
    clearTimeout(timer);
  }
}

/** Envio transaccional. Solo se intenta con un remitente de dominio propio verificado. */
export async function sendSmailorOutbound(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<SmailorSendResult> {
  const from = outboundFrom();
  if (!from || !isCustomDomain(from) || !outboundEnabled(from)) {
    return { ok: false, error: 'smailor_from_not_custom_domain', code: 'custom_domain_required' };
  }
  return post('/api/v1/send', {
    to: input.to,
    from,
    subject: input.subject,
    html: input.html,
    text: input.text,
    trackOpens: false,
    silent: true,
  });
}

/** Entrega un aviso en el buzon compartido de Smailor (no requiere dominio propio). */
export async function sendSmailorInbox(input: {
  from: string;
  name?: string;
  subject: string;
  message: string;
}): Promise<SmailorSendResult> {
  const to = inbox();
  if (!to) return { ok: false, error: 'smailor_inbox_not_configured', code: 'not_configured' };
  return post('/api/widget/submit', {
    to,
    from: input.from,
    name: input.name || input.from,
    subject: input.subject.slice(0, 998),
    message: input.message.slice(0, 100_000),
  });
}
