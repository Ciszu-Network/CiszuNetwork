/**
 * Envío SMTP de Gmail desde Cloudflare Workers usando `cloudflare:sockets`.
 *
 * El cliente basado en `node:net`/`node:tls` falla en workerd al hacer
 * STARTTLS (`Cannot call releaseLock() on a reader with outstanding read
 * promises`). `cloudflare:sockets` con TLS implícito en el puerto 465 evita el
 * upgrade y funciona en el runtime de Workers.
 */
// @ts-expect-error cloudflare:sockets es un módulo built-in de Workers
import { connect } from 'cloudflare:sockets';

interface SocketAddress { hostname: string; port: number }
interface SocketOptions { secureTransport?: 'off' | 'on' | 'starttls'; allowHalfOpen?: boolean }
interface WorkersSocket {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  close(): Promise<void>;
}
type ConnectFn = (address: string | SocketAddress, options?: SocketOptions) => WorkersSocket;
const cfConnect = connect as ConnectFn;

export interface WorkerSmtpResult {
  sent: boolean;
  via?: 'Gmail SMTP' | 'Resend' | 'Gmail' | 'Smailor';
  error?: string;
  dailyLimit?: boolean;
}

const HOST = 'smtp.gmail.com';
const PORT = 465;

function isGmailDailyLimit(text: string): boolean {
  return /5\.4\.5|daily user sending limit exceeded|daily limit exceeded/i.test(text || '');
}

export async function sendViaCloudflareSmtp(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<WorkerSmtpResult> {
  const user = process.env.GMAIL_SMTP_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) {
    return { sent: false, error: 'No hay credencial SMTP de Gmail (faltan GMAIL_SMTP_USER / GMAIL_APP_PASSWORD).' };
  }

  let socket: WorkersSocket | null = null;
  try {
    socket = cfConnect({ hostname: HOST, port: PORT }, { secureTransport: 'on' });
    const reader = socket.readable.getReader();
    const writer = socket.writable.getWriter();
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    let buffer = '';

    const readResponse = async (): Promise<{ code: number; text: string }> => {
      const lines: string[] = [];
      for (let guard = 0; guard < 200; guard += 1) {
        const idx = buffer.indexOf('\r\n');
        if (idx === -1) {
          const { value, done } = await reader.read();
          if (done) throw new Error('SMTP cerró la conexión inesperadamente.');
          buffer += decoder.decode(value, { stream: true });
          continue;
        }
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        lines.push(line);
        if (/^\d{3} /.test(line)) {
          return { code: Number(line.slice(0, 3)), text: lines.join('\n') };
        }
        if (!/^\d{3}-/.test(line)) {
          // Línea suelta sin código: seguir leyendo hasta encontrar la final.
          continue;
        }
      }
      throw new Error('Respuesta SMTP demasiado larga.');
    };

    const cmd = async (line: string) => {
      await writer.write(encoder.encode(`${line}\r\n`));
      const response = await readResponse();
      return response;
    };

    const fail = (what: string, r: { code: number; text: string }) => {
      if (isGmailDailyLimit(r.text)) {
        return Object.assign(new Error('daily_limit'), { dailyLimit: true });
      }
      return new Error(`SMTP ${what}: ${r.code} ${r.text.split('\n').pop()?.slice(0, 120) ?? ''}`);
    };

    let r = await readResponse();
    if (r.code !== 220) throw fail('saludo', r);
    r = await cmd('EHLO ciszu.network');
    if (r.code !== 250) throw fail('EHLO', r);
    r = await cmd('AUTH LOGIN');
    if (r.code !== 334) throw fail('AUTH', r);
    r = await cmd(btoa(unescape(encodeURIComponent(user))));
    if (r.code !== 334) throw fail('AUTH user', r);
    r = await cmd(btoa(unescape(encodeURIComponent(pass))));
    if (r.code !== 235) throw new Error(`SMTP AUTH: ${r.code} (App Password incorrecta o cuenta sin 2FA)`);
    r = await cmd(`MAIL FROM:<${user}>`);
    if (r.code !== 250) throw fail('MAIL FROM', r);
    r = await cmd(`RCPT TO:<${input.to}>`);
    if (r.code !== 250 && r.code !== 251) throw fail('RCPT TO', r);
    r = await cmd('DATA');
    if (r.code !== 354) throw fail('DATA', r);

    const boundary = `czb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const headers = [
      `From: Ciszu Network <${user}>`,
      `To: ${input.to}`,
      `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(input.subject)))}?=`,
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${Date.now().toString(36)}.${Math.random().toString(36).slice(2)}@ciszu.network>`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ].join('\r\n');
    const body = [
      `--${boundary}`,
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: 8bit',
      '',
      input.text,
      `--${boundary}`,
      'Content-Type: text/html; charset=UTF-8',
      'Content-Transfer-Encoding: 8bit',
      '',
      input.html,
      `--${boundary}--`,
      '',
    ].join('\r\n');
    const message = `${headers}\r\n\r\n${body}`;
    const stuffed = message
      .split('\r\n')
      .map((line) => (line.startsWith('.') ? `.${line}` : line))
      .join('\r\n');
    await writer.write(encoder.encode(`${stuffed}\r\n.\r\n`));
    r = await readResponse();
    if (r.code !== 250) throw fail('envío', r);
    await cmd('QUIT').catch(() => undefined);
    try { await writer.close(); } catch { /* ya cerrado */ }
    try { await socket.close(); } catch { /* noop */ }
    return { sent: true, via: 'Gmail SMTP' };
  } catch (err) {
    try { await socket?.close(); } catch { /* noop */ }
    const e = err as Error & { dailyLimit?: boolean };
    return {
      sent: false,
      error: e?.message ?? 'Fallo de red al enviar por SMTP.',
      ...(e?.dailyLimit ? { dailyLimit: true } : {}),
    };
  }
}
