import { Buffer } from 'node:buffer';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { notifySeasonEndingSoonAllUsers } from '@/lib/seasonServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });

/**
 * Fan-out del aviso "la temporada termina pronto" (<=12h) para todos los
 * usuarios activos. Se protege con Bearer:
 *   1. `SEASON_CRON_SECRET`, `CRON_SECRET` o `SPONSORSHIP_CRON_SECRET` si están configurados.
 *   2. Token derivado por HMAC-SHA256 de `SUPABASE_SERVICE_ROLE_KEY` (o
 *      `STAFF_ELEVATION_SECRET`) con contexto `ciszu-season-ending-notify`,
 *      igual que el patrón de `launcherSecret()`: no requiere configurar un
 *      secreto nuevo y el workflow `.github/workflows/season-ending-notify.yml`
 *      calcula el mismo token desde `SUPABASE_SERVICE_ROLE_KEY`.
 */
const DERIVED_TOKEN_CONTEXT = 'ciszu-season-ending-notify';

function derivedToken(secret: string): string {
  return createHmac('sha256', secret).update(DERIVED_TOKEN_CONTEXT).digest('hex');
}

function acceptedTokens(): string[] {
  const tokens = new Set<string>();
  for (const name of ['SEASON_CRON_SECRET', 'CRON_SECRET', 'SPONSORSHIP_CRON_SECRET']) {
    const value = process.env[name]?.trim();
    if (value) tokens.add(value);
  }
  for (const name of ['SUPABASE_SERVICE_ROLE_KEY', 'STAFF_ELEVATION_SECRET']) {
    const value = process.env[name];
    if (value) tokens.add(derivedToken(value));
  }
  return Array.from(tokens);
}

type AuthResult = 'ok' | 'missing' | 'invalid' | 'unconfigured';

function checkAuthorization(request: Request): AuthResult {
  const tokens = acceptedTokens();
  if (tokens.length === 0) return 'unconfigured';
  const header = request.headers.get('authorization');
  if (!header?.startsWith('Bearer ')) return 'missing';
  const provided = header.slice('Bearer '.length).trim();
  if (!provided) return 'missing';
  const providedBuf = Buffer.from(provided);
  let matched = false;
  for (const token of tokens) {
    const expectedBuf = Buffer.from(token);
    if (providedBuf.length === expectedBuf.length && timingSafeEqual(providedBuf, expectedBuf)) {
      matched = true;
    }
  }
  return matched ? 'ok' : 'invalid';
}

function clientIp(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

async function handle(request: NextRequest) {
  const auth = checkAuthorization(request);
  if (auth === 'unconfigured') {
    return NextResponse.json(
      { error: 'notify_secret_not_configured' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  if (auth !== 'ok') {
    return NextResponse.json(
      { error: 'unauthorized' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  const rl = limiter.allow(clientIp(request));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'rate_limited' },
      {
        status: 429,
        headers: {
          'Retry-After': String(Math.ceil(rl.resetInMs / 1000)),
          'Cache-Control': 'no-store',
        },
      },
    );
  }
  try {
    const result = await notifySeasonEndingSoonAllUsers(new Date());
    return NextResponse.json(
      { ok: true, ...result },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { error: 'season_ending_notify_failed' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}

export async function POST(request: NextRequest) {
  return handle(request);
}

export async function GET(request: NextRequest) {
  return handle(request);
}
