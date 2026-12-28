import { adminClient } from '../../auth/2fa/_lib';

export interface DeviceInfo {
  browser: string;
  os: string;
  deviceType: 'desktop' | 'mobile' | 'tablet';
}

/** Parsea el user agent sin librerías externas (mismo criterio que el cliente). */
export function parseUa(ua: string): DeviceInfo {
  // App móvil MuzicMania: UA propio MuzicManiaMobile/<version> (<plataforma>)
  const appMatch = ua.match(/MuzicManiaMobile\/([a-z0-9.\-]+)/i);
  const browser = appMatch
    ? `MuzicMania Mobile ${appMatch[1]}`
    : /Edg\//.test(ua)
      ? 'Microsoft Edge'
      : /OPR\//.test(ua)
        ? 'Opera'
        : /Chrome\//.test(ua)
          ? 'Google Chrome'
          : /Firefox\//.test(ua)
            ? 'Mozilla Firefox'
            : /Safari\//.test(ua)
              ? 'Safari'
              : 'Navegador';
  const os = /Windows/i.test(ua)
    ? 'Windows'
    : /Android/i.test(ua) || /MuzicManiaMobile\/[^\s]+\s*\(android\)/i.test(ua)
      ? 'Android'
      : /iPhone|iPad|iPod/i.test(ua) || /MuzicManiaMobile\/[^\s]+\s*\(ios\)/i.test(ua)
        ? 'iOS'
        : /Mac OS X/i.test(ua)
          ? 'macOS'
          : /Linux/i.test(ua)
            ? 'Linux'
            : 'Desconocido';
  const tabletUa = /iPad/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) || /\btablet\b/i.test(ua);
  const deviceType: DeviceInfo['deviceType'] = appMatch
    ? (tabletUa ? 'tablet' : 'mobile')
    : tabletUa
      ? 'tablet'
      : /Mobi|Android|iPhone|iPod/i.test(ua)
        ? 'mobile'
        : 'desktop';
  return { browser, os, deviceType };
}

/**
 * Registra (o actualiza) el dispositivo actual en internal.account_devices.
 * Si el dispositivo es nuevo, crea una notificación de seguridad para la
 * cuenta (la leen la web y el launcher).
 */
export async function recordDevice(input: {
  userId: string;
  site: string;
  ua: string | null;
  ip: string;
  country?: string;
  region?: string;
  city?: string;
}): Promise<{ newDevice: boolean }> {
  try {
    const admin = adminClient() as any;
    const info = parseUa(input.ua || '');
    const existing = await admin
      .schema('internal')
      .from('account_devices')
      .select('id')
      .eq('user_id', input.userId)
      .eq('site', input.site)
      .eq('browser', info.browser)
      .eq('os', info.os)
      .eq('device_type', info.deviceType)
      .maybeSingle();

    if (existing.data) {
      await admin
        .schema('internal')
        .from('account_devices')
        .update({
          ip: input.ip || null,
          country: input.country || null,
          region: input.region || null,
          city: input.city || null,
          last_seen: new Date().toISOString(),
        })
        .eq('id', (existing.data as { id: string }).id);
      return { newDevice: false };
    }

    await admin.schema('internal').from('account_devices').insert({
      user_id: input.userId,
      site: input.site,
      browser: info.browser,
      os: info.os,
      device_type: info.deviceType,
      ip: input.ip || null,
      country: input.country || null,
      region: input.region || null,
      city: input.city || null,
    });

    // Aviso de seguridad (lo lee el launcher vía /api/launcher/notifications).
    await admin
      .schema(input.site === 'muzicmania' ? 'muzicmania' : 'public')
      .from('notifications')
      .insert({
        user_id: input.userId,
        kind: 'security',
        title: 'Nuevo dispositivo',
        body: `${info.browser} · ${info.os} inició sesión en tu cuenta.`,
        href: '/settings?tab=devices',
        metadata: { device: info },
      })
      .catch(() => undefined);

    return { newDevice: true };
  } catch {
    // El registro de dispositivos nunca debe bloquear login/registro.
    return { newDevice: false };
  }
}

/** Cabeceras geo de Vercel + IP del request. */
export function requestDeviceContext(request: Request) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    '';
  return {
    ua: request.headers.get('user-agent'),
    ip,
    country: (request.headers.get('x-vercel-ip-country') || '').trim(),
    region: (request.headers.get('x-vercel-ip-country-region') || '').trim(),
    city: (request.headers.get('x-vercel-ip-city') || '').trim(),
  };
}
