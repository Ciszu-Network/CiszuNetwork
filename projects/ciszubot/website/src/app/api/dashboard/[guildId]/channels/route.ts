import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUserId, isGuildAdmin, getGuildsForUser } from '@/lib/auth';
import { db, ciszubotSchema, eq, and } from '@/lib/db';
import { logAudit } from '@/lib/audit';
import { invalidateGuildInfoCache } from '@/lib/discordGuild';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createChannelSchema = z.object({
  name: z.string().trim().min(1).max(100),
  type: z.literal(2).optional(),
});

const limiter = createRateLimiter({ windowMs: 60_000, max: 15 });

async function authorize(guildId: string) {
  const userId = await getSessionUserId();
  if (!userId) return { error: NextResponse.json({ error: 'no_auth' }, { status: 401 }) };
  const guilds = await getGuildsForUser(userId);
  const guild = guilds.find((entry) => entry.id === guildId);
  if (!guild || !isGuildAdmin(guild)) {
    return { error: NextResponse.json({ error: 'forbidden' }, { status: 403 }) };
  }
  return { userId };
}

/**
 * Canales contador (stats del servidor):
 *  · POST: encola un `counter_create` en ciszubot.bot_actions. El bot crea el
 *    canal con su token y permisos reales (la web no necesita el token ni
 *    puede crear fuera de la cola).
 *  · GET ?action=<id>: consulta estado/resultado de la acción.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await params;
  const auth = await authorize(guildId);
  if (auth.error) return auth.error;

  const actionParam = new URL(req.url).searchParams.get('action');
  const actionId = Number(actionParam);
  if (!actionParam || !Number.isFinite(actionId) || actionId <= 0) {
    return NextResponse.json({ error: 'invalid_action' }, { status: 400 });
  }

  const actions = ciszubotSchema.botActions;
  const rows = await db
    .select({ processed: actions.processed, result: actions.result })
    .from(actions)
    .where(and(eq(actions.id, actionId), eq(actions.guildId, guildId)))
    .limit(1);

  const row = rows[0] ?? null;
  if (row?.processed) invalidateGuildInfoCache(guildId);
  return NextResponse.json(
    { action: row },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ guildId: string }> }) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = limiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const { guildId } = await params;
  const auth = await authorize(guildId);
  if (auth.error) return auth.error;
  const userId = auth.userId!;

  const parsed = await parseJsonBody(req, createChannelSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  }

  try {
    const actions = ciszubotSchema.botActions;
    const inserted = await db
      .insert(actions)
      .values({
        guildId,
        type: 'counter_create',
        channelId: '',
        content: JSON.stringify({ name: parsed.data.name }),
        createdBy: userId,
        source: 'dashboard',
      })
      .returning({ id: actions.id });
    const actionId = inserted[0]?.id ?? null;
    if (!actionId) return NextResponse.json({ error: 'db_error' }, { status: 500 });

    await logAudit({
      event: 'dashboard_channel_create',
      actorId: userId,
      actorName: null,
      target: guildId,
      ip,
      detail: { actionId, name: parsed.data.name, type: 2 },
    }).catch(() => undefined);

    return NextResponse.json({ ok: true, actionId }, { status: 202 });
  } catch {
    return NextResponse.json({ error: 'network_error' }, { status: 502 });
  }
}
