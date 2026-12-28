import { NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
const COOLDOWN_MS = 24 * 60 * 60 * 1000;

async function grab(admin: any, schema: string, table: string, apply: (query: any) => any) {
  try {
    const query = admin.schema(schema).from(table);
    const { data } = await apply(query);
    return data ?? null;
  } catch {
    return null;
  }
}

/**
 * Exportación de los datos del usuario (derecho de acceso/portabilidad).
 * Un archivo JSON por solicitud, con espera de 24 h entre solicitudes.
 */
export async function POST(request: Request) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const admin = adminClient() as any;
  const since = new Date(Date.now() - COOLDOWN_MS).toISOString();
  const { data: recent } = await admin
    .schema('internal')
    .from('auth_events')
    .select('id')
    .eq('user_id', user.userId)
    .eq('kind', 'data_request')
    .eq('result', 'ok')
    .gte('created_at', since)
    .limit(1);
  if (Array.isArray(recent) && recent.length > 0) {
    return NextResponse.json(
      { error: 'data_request_cooldown', retryAfterHours: 24 },
      { status: 429 },
    );
  }

  const [profile, scores, relations, notifications, chat, friendRequests, roles, privacy] =
    await Promise.all([
      grab(admin, 'muzicmania', 'profiles', (q) => q.select('*').eq('id', user.userId).maybeSingle()),
      grab(admin, 'muzicmania', 'scores', (q) => q.select('*').eq('user_id', user.userId).limit(5000)),
      grab(admin, 'muzicmania', 'user_relations', (q) => q.select('*').eq('user_id', user.userId).limit(5000)),
      grab(admin, 'muzicmania', 'notifications', (q) => q.select('*').eq('user_id', user.userId).limit(5000)),
      grab(admin, 'muzicmania', 'chat_messages', (q) => q.select('*').eq('sender_id', user.userId).limit(5000)),
      grab(admin, 'muzicmania', 'friend_requests', (q) =>
        q.select('*').or(`sender_id.eq.${user.userId},recipient_id.eq.${user.userId}`).limit(5000),
      ),
      grab(admin, 'public', 'user_roles', (q) => q.select('*').eq('user_id', user.userId)),
      grab(admin, 'public', 'account_privacy', (q) =>
        q.select('*').eq('user_id', user.userId).maybeSingle(),
      ),
    ]);

  const payload = {
    generatedAt: new Date().toISOString(),
    account: {
      id: user.userId,
      email: user.email,
    },
    profile,
    scores,
    relations,
    notifications,
    chatMessages: chat,
    friendRequests,
    roles,
    privacy,
    note: 'Este archivo contiene tus datos personales. No lo compartas ni lo publiques.',
  };

  await admin.schema('internal').from('auth_events').insert({
    user_id: user.userId,
    site: 'muzicmania',
    kind: 'data_request',
    result: 'ok',
    ip,
    metadata: { format: 'json' },
  });

  const filename = `ciszu-muzicmania-data-${user.userId.slice(0, 8)}-${new Date()
    .toISOString()
    .slice(0, 10)}.json`;
  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
