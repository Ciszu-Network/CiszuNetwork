import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { getSessionData } from '@/lib/auth';
import { adminClient, authenticate } from '../../2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });

function discordDefaultAvatar(id: string): string | null {
  const numeric = Number(id);
  if (!Number.isFinite(numeric)) return null;
  return `https://cdn.discordapp.com/embed/avatars/${Math.abs(Math.trunc(numeric)) % 5}.png`;
}

/**
 * Dual login (CISZU ID + Discord en CiszuBot): guarda la foto de Discord en el
 * perfil de la cuenta CISZU ID (`ciszubot.profiles.avatar_url`) para que
 * persista cuando se cierre la sesión de Discord y se actualice en cada dual
 * login. Requiere Bearer de Supabase + cookie de sesión Discord válidas.
 */
export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = limiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'rate_limited' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetInMs / 1000)) } },
    );
  }

  const user = await authenticate(request);
  if (!user) return NextResponse.json({ success: false, error: 'unauthorized' }, { status: 401 });

  const discordSession = await getSessionData();
  if (!discordSession) {
    return NextResponse.json({ success: false, error: 'no_discord_session' }, { status: 401 });
  }

  try {
    const admin = adminClient() as any;
    const { data: discordRow } = await admin
      .schema('ciszubot')
      .from('discord_users')
      .select('id, username, display_name, avatar_url')
      .eq('id', discordSession.id)
      .maybeSingle();

    const discordId = String(discordRow?.id ?? discordSession.id);
    const storedAvatar =
      typeof discordRow?.avatar_url === 'string' && discordRow.avatar_url.trim()
        ? discordRow.avatar_url.trim()
        : '';
    const sessionAvatar =
      typeof discordSession.avatar === 'string' && discordSession.avatar.trim()
        ? discordSession.avatar.trim()
        : '';
    const rawAvatar = storedAvatar || sessionAvatar;
    const avatarUrl = /^https?:\/\//i.test(rawAvatar) ? rawAvatar : discordDefaultAvatar(discordId);
    if (!avatarUrl) {
      return NextResponse.json({ success: false, error: 'avatar_unavailable' }, { status: 422 });
    }

    const { data: existing, error: existingError } = await admin
      .schema('ciszubot')
      .from('profiles')
      .select('id')
      .eq('id', user.userId)
      .maybeSingle();
    if (existingError) throw existingError;
    if (!existing) {
      return NextResponse.json({ success: false, error: 'profile_not_found' }, { status: 404 });
    }

    const { error: updateError } = await admin
      .schema('ciszubot')
      .from('profiles')
      .update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() })
      .eq('id', user.userId);
    if (updateError) throw updateError;

    return NextResponse.json({
      success: true,
      avatar_url: avatarUrl,
      discord_username: discordRow?.username ?? null,
      discord_display_name: discordRow?.display_name ?? null,
    });
  } catch {
    return NextResponse.json({ success: false, error: 'sync_failed' }, { status: 500 });
  }
}
