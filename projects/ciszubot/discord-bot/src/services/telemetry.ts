import { getSiteUrl } from './siteLinks';

export async function trackBotEvent(eventType: string, properties: Record<string, unknown> = {}): Promise<boolean> {
  try {
    const endpoint = process.env.TELEMETRY_ENDPOINT || getSiteUrl('muzicmania', '/api/telemetry/ingest');
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        events: [{
          event_id: crypto.randomUUID(),
          occurred_at: new Date().toISOString(),
          source: 'bot',
          app: 'ciszubot',
          event_type: eventType,
          device_id: 'discord-bot',
          session_id: 'discord-bot',
          os: 'linux',
          arch: 'x64',
          device_type: 'server',
          app_version: process.env.npm_package_version || '',
          is_official: true,
          consent: true,
          properties: { bot: true, ...properties },
        }],
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

