import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUserId, isGuildAdmin, getGuildsForUser } from '@/lib/auth';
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

interface DiscordChannel {
  id: string;
  name: string;
  type: number;
  parent_id?: string | null;
  position?: number;
  nsfw?: boolean;
}

/**
 * Crea un canal de voz en el servidor usando el token del bot.
 * El dashboard lo usa para los contadores de stats: el canal aparece al
 * instante en la UI (se invalida la caché de 60s de fetchGuildInfo).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ guildId: string }> }) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = limiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }

  const { guildId } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: 'no_auth' }, { status: 401 });

  const guilds = await getGuildsForUser(userId);
  const guild = guilds.find((entry) => entry.id === guildId);
  if (!guild || !isGuildAdmin(guild)) {
    return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  }

  const parsed = await parseJsonBody(req, createChannelSchema);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });
  }

  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return NextResponse.json({ error: 'bot_token_missing' }, { status: 503 });

  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${guildId}/channels`, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: parsed.data.name,
        type: 2,
      }),
      cache: 'no-store',
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { message?: string; code?: number } | null;
      const status = res.status === 429 ? 429 : res.status === 403 ? 403 : 502;
      return NextResponse.json(
        { error: 'discord_error', status: res.status, code: body?.code ?? null, message: body?.message ?? null },
        { status },
      );
    }
    const created = (await res.json()) as DiscordChannel;
    invalidateGuildInfoCache(guildId);
    await logAudit({
      event: 'dashboard_channel_create',
      actorId: userId,
      actorName: null,
      target: guildId,
      ip,
      detail: { channelId: created.id, name: created.name, type: created.type },
    }).catch(() => undefined);
    return NextResponse.json({
      ok: true,
      channel: {
        id: created.id,
        name: created.name,
        type: created.type,
        parentId: created.parent_id ?? null,
        position: created.position ?? 0,
        nsfw: Boolean(created.nsfw),
      },
    });
  } catch {
    return NextResponse.json({ error: 'network_error' }, { status: 502 });
  }
}
