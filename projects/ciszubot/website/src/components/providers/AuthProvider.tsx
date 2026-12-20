'use client';

import { useEffect, useRef } from 'react';
import type { Session, AuthChangeEvent } from '@supabase/supabase-js';
import { setGaUserId } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useAppStore, type AppUser, type DiscordIdentity } from '@/store';

interface DiscordSessionPayload {
  id: string;
  name: string | null;
  display_name?: string | null;
  avatar: string | null;
  provider: 'discord';
  username?: string | null;
}

function toDiscordIdentity(session: DiscordSessionPayload): DiscordIdentity {
  return {
    id: session.id,
    username: session.username ?? null,
    display_name: session.display_name ?? session.name ?? session.username ?? null,
    name: session.name ?? session.display_name ?? null,
    avatar: session.avatar ?? null,
  };
}

async function fetchDiscordSession(): Promise<DiscordSessionPayload | null> {
  try {
    const res = await fetch('/api/auth/session', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { session?: DiscordSessionPayload | null };
    return data.session ?? null;
  } catch {
    return null;
  }
}

async function syncDiscordAvatar(accessToken: string, discord: DiscordIdentity): Promise<void> {
  const cacheKey = 'ciszubot_discord_avatar_sync_v1';
  const signature = `${discord.id}:${discord.avatar ?? ''}`;
  try {
    if (window.sessionStorage.getItem(cacheKey) === signature) return;
  } catch {
    /* storage no disponible */
  }
  try {
    const res = await fetch('/api/auth/discord/sync-avatar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    });
    if (res.ok) {
      try {
        window.sessionStorage.setItem(cacheKey, signature);
      } catch {
        /* storage no disponible */
      }
    }
  } catch {
    /* best-effort */
  }
}

/**
 * AuthProvider — componente invisible que sincroniza la sesión global.
 * Se monta una vez en el RootLayout y resuelve la identidad del visitante:
 *  - Sesión CISZU ID (Supabase, schema ciszubot) vía supabase.auth.
 *  - Sesión de Discord (cookie HMAC httpOnly) vía `/api/auth/session`.
 * Prioridad: CISZU ID > Discord. Hidrata el store global (Zustand) en cada
 * montaje y escucha cambios futuros de auth para mantenerlo al día.
 *
 * Dual login: si coexisten CISZU ID y Discord, guarda la foto de Discord en
 * `ciszubot.profiles.avatar_url` (persiste al cerrar Discord y se actualiza en
 * cada dual login) y conserva ambas identidades en el store para que el header
 * muestre los datos de Discord priorizados (nunca el email).
 */
export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setUser, setIsHydrated } = useAppStore();
  const active = useRef(true);

  // Escape del gate de seguridad (login a medias): se cierra la sesión para
  // que el usuario no pueda seguir navegando sin completar 2FA/staff/OTP.
  useEffect(() => {
    const handler = () => {
      void supabase.auth.signOut();
    };
    window.addEventListener('ciszu-auth-escape', handler);
    return () => window.removeEventListener('ciszu-auth-escape', handler);
  }, []);

  useEffect(() => {
    active.current = true;

    const hydrateCiszuUser = async (session: Session) => {
      setGaUserId(session.user.id);
      const discordSession = await fetchDiscordSession();
      const discordIdentity = discordSession ? toDiscordIdentity(discordSession) : null;
      if (discordIdentity && session.access_token) {
        // Importante: sincronizar antes de leer el perfil para mostrar ya la
        // foto de Discord guardada en la cuenta CISZU ID.
        await syncDiscordAvatar(session.access_token, discordIdentity);
      }
      await syncSupabaseUser(session.user.id, session.user.email ?? '', discordIdentity);
    };

    const loadSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!active.current) return;

        if (session?.user) {
          await hydrateCiszuUser(session);
        } else {
          const discordSession = await fetchDiscordSession();
          if (!active.current) return;
          if (discordSession) {
            setGaUserId(discordSession.id);
            const discordIdentity = toDiscordIdentity(discordSession);
            setUser({
              id: discordSession.id,
              name: discordSession.name,
              avatar: discordSession.avatar,
              email: null,
              username: discordSession.username ?? discordSession.name ?? undefined,
              display_name: discordSession.display_name ?? discordSession.name ?? undefined,
              provider: 'discord',
              discord: discordIdentity,
            });
          } else {
            setGaUserId(null);
          }
        }
      } catch {
        // Red no disponible o endpoint caído: se queda sin sesión (invitado).
      } finally {
        if (active.current) setIsHydrated(true);
      }
    };

    void loadSession();
    // La detección de sesión en la URL puede terminar después del montaje.
    const retry = window.setInterval(async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        window.clearInterval(retry);
        await hydrateCiszuUser(data.session);
      }
    }, 1000);
    const stopRetry = window.setTimeout(() => window.clearInterval(retry), 12000);

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event: AuthChangeEvent, session: Session | null) => {
        if (!active.current) return;
        if ((event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'TOKEN_REFRESHED') && session?.user) {
          await hydrateCiszuUser(session);
        } else if (event === 'SIGNED_OUT') {
          setGaUserId(null);
          setUser(null);
        }
      },
    );

    return () => {
      active.current = false;
      window.clearInterval(retry);
      window.clearTimeout(stopRetry);
      subscription.unsubscribe();
    };
  }, [setUser, setIsHydrated]);

  async function syncSupabaseUser(
    userId: string,
    email: string,
    discord: DiscordIdentity | null,
  ) {
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('username, display_name, avatar_url, role')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.error('[AuthProvider] Error buscando perfil:', error);
      }

      // Sanitización defensiva: cuentas antiguas pueden tener el email como
      // username o un avatar roto; nunca mostrar eso tal cual.
      const rawUsername = (profile?.username ?? '').trim();
      const emailLocal = email.split('@')[0]?.toLowerCase() ?? '';
      const username = rawUsername && !rawUsername.includes('@') ? rawUsername : emailLocal;
      const rawDisplay = (profile?.display_name ?? '').trim();
      const displayName = rawDisplay && !rawDisplay.includes('@') ? rawDisplay : username;
      const avatarUrl = (profile?.avatar_url ?? '').trim();
      const profileAvatar = /^https?:\/\//.test(avatarUrl) ? avatarUrl : null;
      const user: AppUser = {
        id: userId,
        name: displayName,
        // En dual login, si el guardado en perfil aún no está disponible,
        // usa la foto de Discord mientras tanto (nunca un host roto).
        avatar: profileAvatar ?? discord?.avatar ?? null,
        email,
        username,
        display_name: displayName,
        provider: 'ciszu',
        discord,
      };
      setUser(user);
    } catch (err) {
      console.error('[AuthProvider] Error sincronizando usuario:', err);
    }
  }

  return <>{children}</>;
}
