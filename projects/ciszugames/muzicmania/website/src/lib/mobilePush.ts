import { Buffer } from 'node:buffer';
import { createSign } from 'node:crypto';

interface ServiceAccount {
  client_email: string;
  private_key: string;
  project_id: string;
  token_uri?: string;
}

interface CachedToken {
  accessToken: string;
  expiresAt: number;
}

let cachedAccessToken: CachedToken | null = null;

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 || '';
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, 'base64').toString('utf8')) as ServiceAccount;
    if (!parsed.client_email || !parsed.private_key || !parsed.project_id) return null;
    return parsed;
  } catch {
    return null;
  }
}

function base64Url(value: string | Buffer): string {
  return Buffer.from(value).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

async function getAccessToken(account: ServiceAccount): Promise<string | null> {
  if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) return cachedAccessToken.accessToken;
  try {
    const now = Math.floor(Date.now() / 1000);
    const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claim = base64Url(JSON.stringify({
      iss: account.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: account.token_uri || 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }));
    const signer = createSign('RSA-SHA256');
    signer.update(`${header}.${claim}`);
    signer.end();
    const assertion = `${header}.${claim}.${base64Url(signer.sign(account.private_key))}`;
    const response = await fetch(account.token_uri || 'https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    const data = (await response.json().catch(() => null)) as { access_token?: string; expires_in?: number } | null;
    if (!response.ok || !data?.access_token) return null;
    const ttl = Math.max(300, Number(data.expires_in ?? 3600));
    cachedAccessToken = { accessToken: data.access_token, expiresAt: Date.now() + ttl * 1000 };
    return data.access_token;
  } catch {
    return null;
  }
}

export interface MobilePushResult {
  configured: boolean;
  sent: number;
  failed: number;
}

/** Envía una notificación push FCM HTTP v1 a todos los dispositivos registrados del usuario. */
export async function sendMobilePush(
  admin: any,
  userId: string,
  payload: { title: string; body: string; href?: string | null; kind?: string; data?: Record<string, string> },
): Promise<MobilePushResult> {
  const account = serviceAccount();
  if (!account) return { configured: false, sent: 0, failed: 0 };
  const { data: rows } = await admin.schema('muzicmania').from('mobile_push_tokens')
    .select('token,platform')
    .eq('user_id', userId)
    .limit(20);
  const tokens = Array.isArray(rows) ? rows as Array<{ token: string; platform?: string }> : [];
  if (tokens.length === 0) return { configured: true, sent: 0, failed: 0 };
  const accessToken = await getAccessToken(account);
  if (!accessToken) return { configured: true, sent: 0, failed: tokens.length };

  let sent = 0;
  let failed = 0;
  await Promise.all(tokens.map(async (row) => {
    const message: Record<string, unknown> = {
      token: row.token,
      notification: { title: payload.title, body: payload.body },
      data: {
        kind: payload.kind ?? 'system',
        href: payload.href ?? '',
        ...(payload.data ?? {}),
      },
      android: {
        priority: 'HIGH',
        notification: { channel_id: 'muzicmania', sound: 'default' },
      },
      apns: {
        payload: { aps: { sound: 'default', 'content-available': 1 } },
      },
    };
    try {
      const response = await fetch(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(account.project_id)}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      });
      if (response.ok) {
        sent += 1;
      } else {
        failed += 1;
        if (response.status === 404 || response.status === 400) {
          await admin.schema('muzicmania').from('mobile_push_tokens').delete().eq('token', row.token).catch(() => undefined);
        }
      }
    } catch {
      failed += 1;
    }
  }));
  return { configured: true, sent, failed };
}
