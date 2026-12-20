import { NextResponse } from 'next/server';
import { getSessionData } from '@/lib/auth';
import { db, ciszubotSchema, eq } from '@/lib/db';

export const runtime = 'nodejs';

/**
 * Expone la sesión de Discord (cookie HMAC httpOnly) para el cliente.
 * No revela secretos: solo devuelve id/nombre/avatar. Lo usa el AuthProvider
 * para sincronizar la sesión Discord con el store global del navbar.
 */
export async function GET() {
  const session = await getSessionData();
  let discordUsername: string | null = null;
  let discordDisplayName: string | null = null;
  let discordAvatar: string | null = null;
  if (session) {
    const rows = await db
      .select({
        username: ciszubotSchema.discordUsers.username,
        displayName: ciszubotSchema.discordUsers.displayName,
        avatarUrl: ciszubotSchema.discordUsers.avatarUrl,
      })
      .from(ciszubotSchema.discordUsers)
      .where(eq(ciszubotSchema.discordUsers.id, session.id))
      .limit(1);
    discordUsername = rows[0]?.username ?? null;
    discordDisplayName = rows[0]?.displayName ?? null;
    discordAvatar = rows[0]?.avatarUrl ?? null;
  }
  return NextResponse.json(
    {
      session: session
        ? {
            id: session.id,
            name: discordDisplayName ?? session.name,
            display_name: discordDisplayName ?? discordUsername ?? session.name,
            avatar: discordAvatar ?? session.avatar,
            username: discordUsername,
            provider: 'discord' as const,
          }
        : null,
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}